package app.playhof.hof;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.IOException;
import java.net.CookieHandler;
import java.net.CookieManager;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.HashMap;
import java.util.Map;

/** For check-updates.mjs: one installed app (its own HofUpdate, the list inside its APK) updates from a site. Args: site, work folder, list files. */
public class CheckUpdates {
    public static void main(String[] args) throws Exception {
        System.setProperty("http.agent", "Dalvik/2.1.0 (Linux; U; Android 13)"); // what Android sends; Capacitor keeps the cookies there
        boolean fine = true;
        for (int i = 2; i < args.length; i++) for (boolean mobile : new boolean[] { true, false }) fine &= one(args[0], new File(args[1]), new File(args[i]), mobile);
        System.exit(fine ? 0 : 1);
    }

    private static boolean one(String site, File work, File list, boolean mobile) throws Exception {
        CookieHandler.setDefault(new CookieManager());
        String inside = new String(Files.readAllBytes(list.toPath()), StandardCharsets.UTF_8), steps = "", wrong = "";
        File dir = new File(work, list.getName() + mobile);
        HofUpdate.Bundled apk = (p) -> new ByteArrayInputStream(inside.getBytes(StandardCharsets.UTF_8));
        HofUpdate u = new HofUpdate(dir, apk, site);
        u.start("apk");
        long t = System.nanoTime();
        // The page asks again after an error and after "wifi"; 4 times is at most two starts of the app. On a bad line it takes more.
        int asks = Integer.getInteger("asks", 4);
        for (int i = 0; i < asks; i++) {
            String s;
            try { s = ask(u, mobile); } catch (IOException e) { s = "kept"; if (asks == 4 && !e.getMessage().contains("end-of-list")) wrong = e.getMessage(); }
            steps += (i == 0 ? "" : " > ") + s;
            if (s.equals("ready") || s.equals("current") || s.equals("app")) break;
        }
        t = (System.nanoTime() - t) / 1000000;
        long bytes = 0;
        for (File f : new File(dir, "files").listFiles()) bytes += f.length();
        // The app starts again: every file of the site's version must be there, whole. Twice more after the game said it runs.
        Map<String, String> was = lines(inside);
        HttpURLConnection c = (HttpURLConnection) new URL(site + HofUpdate.LIST).openConnection();
        c.setRequestProperty("User-Agent", "check");
        String now = new String(c.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
        for (int n = 0; n < 2 && wrong.isEmpty(); n++) {
            u = new HofUpdate(dir, apk, site);
            u.start("apk");
            for (Map.Entry<String, String> f : lines(now).entrySet()) {
                File got = u.route(f.getKey());
                String h = got == null ? was.get(f.getKey()) : HofUpdate.hash(Files.readAllBytes(got.toPath()));
                if (!f.getValue().equals(h)) { wrong = (got == null ? "old " : "broken ") + f.getKey(); break; }
            }
            u.ok();
        }
        boolean ok = wrong.isEmpty() && (steps.endsWith("ready") || steps.endsWith("current"));
        System.out.printf("%s %-5s %-6s %6.1f MB  %s%s%n", ok ? "ok  " : "FAIL", list.getName(), mobile ? "mobile" : "wifi", bytes / 1048576.0, steps, wrong.isEmpty() ? "" : "  (" + wrong + ")");
        for (File f : new File(dir, "files").listFiles()) f.delete();
        return ok;
    }

    /** Apps up to 1.0.238 are told whether the network costs money; newer ones do not ask. */
    private static String ask(HofUpdate u, boolean mobile) throws Exception {
        try {
            for (java.lang.reflect.Method m : HofUpdate.class.getDeclaredMethods())
                if (m.getName().equals("check")) return ((HofUpdate.Result) (m.getParameterCount() == 1 ? m.invoke(u, mobile) : m.invoke(u))).state;
        } catch (java.lang.reflect.InvocationTargetException e) { if (e.getCause() instanceof IOException) throw (IOException) e.getCause(); throw e; }
        throw new IllegalStateException("no check()");
    }

    private static Map<String, String> lines(String list) {
        Map<String, String> m = new HashMap<>();
        for (String l : list.split("\n")) { String[] f = l.split(" ", 3); if (f[0].length() == 32) m.put("/" + f[2], f[0]); }
        return m;
    }
}
