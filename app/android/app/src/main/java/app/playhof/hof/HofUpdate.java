package app.playhof.hof;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URI;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;

/**
 * New game files without a new APK. The site publishes a list of every game file (src/app-files.list); only the files
 * that differ from the ones inside the APK are downloaded, and they are served in their place from the next start on.
 *
 * In `dir`: `next` (downloaded, waits for a start), `active` (in use), `good` (the last one the game really started
 * with), `tries`, `bad` (one that did not start: never again), and `files/HASH`. Each of the first three is a whole list.
 * An update that fails to start the game twice is dropped for the last good one, or for the files inside the APK.
 * No Android classes here, so HofUpdateTest runs on a plain JVM.
 */
final class HofUpdate {
    /** What this app can do for the game. Raise it, and the second number in app/scripts/files.mjs, when the game needs a new APK. */
    static final int NATIVE = 1;
    static final String LIST = "/src/app-files.list";
    /** Bigger downloads wait for Wi-Fi. */
    static final long METERED_MAX = 30L << 20;
    private static final int TRIES = 2;

    interface Bundled { InputStream open(String path) throws IOException; }

    static final class Result {
        final String state; // current | ready | app | wifi
        final long bytes;
        Result(String state, long bytes) { this.state = state; this.bytes = bytes; }
    }

    /** One published list: "hof VERSION NATIVE", then "HASH SIZE PATH" for every file. */
    private static final class Files {
        final String text;
        int version, needs;
        final Map<String, String> hash = new LinkedHashMap<>();
        final Map<String, Long> size = new HashMap<>();

        Files(String text) throws IOException {
            this.text = text;
            String[] lines = text.split("\n");
            try {
                String[] head = lines[0].split(" ");
                if (!head[0].equals("hof")) throw new IOException("not a file list");
                version = Integer.parseInt(head[1]);
                needs = Integer.parseInt(head[2]);
                for (int i = 1; i < lines.length; i++) {
                    String[] f = lines[i].split(" ", 3);
                    if (!f[0].matches("[0-9a-f]{32}") || f[2].contains("..") || f[2].startsWith("/")) throw new IOException("bad line " + i);
                    hash.put("/" + f[2], f[0]);
                    size.put(f[0], Long.parseLong(f[1]));
                }
            } catch (RuntimeException e) { throw new IOException("bad file list", e); }
            if (!hash.containsKey("/index.html")) throw new IOException("list without the game");
        }
    }

    private final File dir, blobs;
    private final Bundled bundled;
    private final String site;
    private final Object checking = new Object();
    private Files inside;
    private volatile Map<String, File> routes = Collections.emptyMap();

    HofUpdate(File dir, Bundled bundled, String site) {
        this.dir = dir;
        this.blobs = new File(dir, "files");
        this.bundled = bundled;
        this.site = site;
    }

    /** The newer copy of a game file, or null when the one inside the APK is right. */
    File route(String path) { return routes.get(path); }

    /** Before the page loads. `build` is the APK's own version: a new APK starts clean, it is newer than any update. */
    synchronized void start(String build) {
        try {
            blobs.mkdirs();
            if (!build.equals(read("build"))) {
                for (String f : new String[] { "next", "active", "good", "tries", "bad" }) new File(dir, f).delete();
                write("build", build);
            }
            if (read("next") != null) {
                new File(dir, "tries").delete();
                move("next", "active");
            }
            String active = read("active");
            if (active != null && !active.equals(read("good"))) {
                String t = read("tries");
                int tries = t == null ? 1 : Integer.parseInt(t) + 1;
                if (tries > TRIES) {
                    write("bad", active);
                    back();
                    active = read("active");
                } else write("tries", String.valueOf(tries));
            }
            if (active == null || !use(active)) {
                if (active != null) back();
                active = read("active");
                if (active == null || !use(active)) {
                    new File(dir, "active").delete();
                    routes = Collections.emptyMap();
                }
            }
        } catch (IOException | RuntimeException e) {
            new File(dir, "active").delete();
            routes = Collections.emptyMap();
        }
    }

    /** The game runs: this is the version to come back to. */
    synchronized void ok() throws IOException {
        String active = read("active");
        if (active == null || active.equals(read("good"))) return;
        write("good", active);
        new File(dir, "tries").delete();
    }

    /** Looks for a newer game and downloads what changed. Slow: never on the main thread. */
    Result check(boolean metered) throws IOException {
        synchronized (checking) {
            Files now = new Files(new String(get(LIST, 1 << 20), StandardCharsets.UTF_8));
            String active = read("active"), next = read("next");
            if (now.text.equals(next)) return new Result("ready", 0);
            Files mine = active == null ? inside() : new Files(active);
            // An older list is a site that is behind this app (a test build), or a bad update taken back by a newer number.
            if (now.text.equals(mine.text) || now.version < mine.version || now.text.equals(read("bad"))) { tidy(); return new Result("current", 0); }
            if (now.needs > NATIVE) return new Result("app", 0);
            Map<String, String> want = new LinkedHashMap<>();
            long bytes = 0;
            for (Map.Entry<String, String> f : now.hash.entrySet()) {
                if (f.getValue().equals(inside().hash.get(f.getKey())) || want.containsKey(f.getValue()) || have(now, f.getValue())) continue;
                want.put(f.getValue(), f.getKey());
                bytes += now.size.get(f.getValue());
            }
            if (metered && bytes > METERED_MAX) return new Result("wifi", bytes);
            for (Map.Entry<String, String> f : want.entrySet()) {
                byte[] data = get(f.getValue(), now.size.get(f.getKey()));
                if (!f.getKey().equals(hash(data))) throw new IOException("changed while downloading: " + f.getValue());
                save(new File(blobs, f.getKey()), data);
            }
            write("next", now.text);
            return new Result("ready", bytes);
        }
    }

    private Files inside() throws IOException {
        if (inside == null) try (InputStream in = bundled.open(LIST)) { inside = new Files(new String(all(in, 1 << 20), StandardCharsets.UTF_8)); }
        return inside;
    }

    private boolean have(Files list, String hash) { return new File(blobs, hash).length() == list.size.get(hash); }

    private boolean use(String text) throws IOException {
        Files list = new Files(text);
        Map<String, File> to = new HashMap<>();
        for (Map.Entry<String, String> f : list.hash.entrySet()) {
            if (f.getValue().equals(inside().hash.get(f.getKey()))) continue;
            if (!have(list, f.getValue())) return false;
            to.put(f.getKey(), new File(blobs, f.getValue()));
        }
        routes = to;
        return true;
    }

    private void back() throws IOException {
        String active = read("active"), good = read("good");
        new File(dir, "tries").delete();
        if (good == null || good.equals(active)) { new File(dir, "active").delete(); new File(dir, "good").delete(); } else write("active", good);
    }

    private void tidy() throws IOException {
        Set<String> used = new HashSet<>();
        for (String f : new String[] { "next", "active", "good" }) { String t = read(f); if (t != null) used.addAll(new Files(t).hash.values()); }
        File[] all = blobs.listFiles();
        if (all != null) for (File f : all) if (!used.contains(f.getName())) f.delete();
    }

    private byte[] get(String path, long max) throws IOException {
        HttpURLConnection c;
        try { c = (HttpURLConnection) new URL(site + new URI(null, null, path, null).getRawPath()).openConnection(); } catch (java.net.URISyntaxException e) { throw new IOException(e); }
        c.setConnectTimeout(15000);
        c.setReadTimeout(20000);
        c.setUseCaches(false);
        try {
            if (c.getResponseCode() != 200) throw new IOException("HTTP " + c.getResponseCode() + " " + path);
            try (InputStream in = c.getInputStream()) { return all(in, max); }
        } finally { c.disconnect(); }
    }

    private static byte[] all(InputStream in, long max) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] b = new byte[65536];
        for (int n; (n = in.read(b)) > 0; ) { out.write(b, 0, n); if (out.size() > max) throw new IOException("too big"); }
        return out.toByteArray();
    }

    static String hash(byte[] data) throws IOException {
        try {
            StringBuilder s = new StringBuilder();
            byte[] d = MessageDigest.getInstance("SHA-256").digest(data);
            for (int i = 0; i < 16; i++) s.append(String.format("%02x", d[i]));
            return s.toString();
        } catch (java.security.NoSuchAlgorithmException e) { throw new IOException(e); }
    }

    private String read(String name) {
        File f = new File(dir, name);
        if (!f.exists()) return null;
        try (InputStream in = new FileInputStream(f)) { return new String(all(in, 1 << 20), StandardCharsets.UTF_8); } catch (IOException e) { return null; }
    }

    private void write(String name, String text) throws IOException { save(new File(dir, name), text.getBytes(StandardCharsets.UTF_8)); }

    private void move(String from, String to) throws IOException { if (!new File(dir, from).renameTo(new File(dir, to))) throw new IOException("rename " + from); }

    /** Whole or not at all, also when the phone dies in the middle. */
    private static void save(File to, byte[] data) throws IOException {
        File part = new File(to.getPath() + ".part");
        try (FileOutputStream out = new FileOutputStream(part)) { out.write(data); out.getFD().sync(); }
        if (!part.renameTo(to)) throw new IOException("rename " + to.getName());
    }
}
