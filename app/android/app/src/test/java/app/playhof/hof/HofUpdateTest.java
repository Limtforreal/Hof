package app.playhof.hof;

import static org.junit.Assert.*;

import com.sun.net.httpserver.HttpServer;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileNotFoundException;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import org.junit.After;
import org.junit.Before;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

/** A small site, a small APK, and everything that can go wrong between them. */
public class HofUpdateTest {
    @Rule public TemporaryFolder tmp = new TemporaryFolder();
    private final Map<String, String> apk = new TreeMap<>(), site = new TreeMap<>();
    private final List<String> asked = new ArrayList<>();
    private HttpServer http;
    private HofUpdate u;

    private static void publish(Map<String, String> to, int version, int needs, String... files) throws IOException {
        for (int i = 0; i < files.length; i += 2) to.put(files[i], files[i + 1]);
        StringBuilder s = new StringBuilder("hof " + version + " " + needs);
        for (Map.Entry<String, String> f : to.entrySet()) {
            if (f.getKey().equals(HofUpdate.LIST)) continue;
            byte[] b = f.getValue().getBytes(StandardCharsets.UTF_8);
            s.append("\n").append(HofUpdate.hash(b)).append(" ").append(b.length).append(" ").append(f.getKey().substring(1));
        }
        to.put(HofUpdate.LIST, s.toString());
    }

    @Before public void open() throws IOException {
        http = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        http.createContext("/", (x) -> {
            String path = x.getRequestURI().getPath(), text = site.get(path);
            asked.add(path);
            byte[] b = (text == null ? "gone" : text).getBytes(StandardCharsets.UTF_8);
            x.sendResponseHeaders(text == null ? 404 : 200, b.length);
            x.getResponseBody().write(b);
            x.close();
        });
        http.start();
        publish(apk, 10, 1, "/index.html", "page 10", "/src/a.js", "a 10", "/assets/big one.glb", "model");
        publish(site, 10, 1, "/index.html", "page 10", "/src/a.js", "a 10", "/assets/big one.glb", "model");
        launch();
    }

    @After public void close() { http.stop(0); }

    private void launch() { launch("apk1"); }

    private void launch(String build) {
        u = new HofUpdate(new File(tmp.getRoot(), "hof"), (p) -> {
            if (!apk.containsKey(p)) throw new FileNotFoundException(p);
            return new ByteArrayInputStream(apk.get(p).getBytes(StandardCharsets.UTF_8));
        }, "http://127.0.0.1:" + http.getAddress().getPort());
        u.start(build);
    }

    private String seen(String path) throws IOException {
        File f = u.route(path);
        return f == null ? apk.get(path) : new String(Files.readAllBytes(f.toPath()), StandardCharsets.UTF_8);
    }

    private String check() throws IOException { return u.check(false).state; }

    @Test public void onlyWhatChangedIsDownloadedAndUsedFromTheNextStart() throws IOException {
        assertEquals("current", check());
        publish(site, 11, 1, "/src/a.js", "a 11", "/assets/new.webp", "picture");
        asked.clear();
        assertEquals("ready", check());
        assertEquals(java.util.Arrays.asList(HofUpdate.LIST, "/assets/new.webp", "/src/a.js"), sorted());
        assertEquals("not in the middle of the game", "a 10", seen("/src/a.js"));
        assertEquals("nothing twice", "ready", check());
        launch();
        assertEquals("a 11", seen("/src/a.js"));
        assertEquals("picture", seen("/assets/new.webp"));
        assertNull("unchanged files stay in the APK", u.route("/assets/big one.glb"));
        u.ok();
        assertEquals("current", check());
        for (int i = 0; i < 5; i++) launch();
        assertEquals("a 11", seen("/src/a.js"));
    }

    private List<String> sorted() { List<String> l = new ArrayList<>(asked); java.util.Collections.sort(l, (a, b) -> a.equals(HofUpdate.LIST) ? -1 : b.equals(HofUpdate.LIST) ? 1 : a.compareTo(b)); return l; }

    @Test public void aVersionThatDoesNotStartIsDroppedForTheLastGoodOne() throws IOException {
        publish(site, 11, 1, "/src/a.js", "a 11");
        check(); launch(); u.ok();
        publish(site, 12, 1, "/src/a.js", "broken");
        assertEquals("ready", check());
        launch(); assertEquals("broken", seen("/src/a.js"));
        launch(); assertEquals("a second chance: the player may have closed it", "broken", seen("/src/a.js"));
        launch(); assertEquals("a 11", seen("/src/a.js"));
        assertEquals("never again", "current", check());
        launch(); assertEquals("a 11", seen("/src/a.js"));
        publish(site, 13, 1, "/src/a.js", "a 13");
        assertEquals("ready", check());
        launch(); assertEquals("a 13", seen("/src/a.js"));
    }

    @Test public void aBrokenFirstUpdateFallsBackToTheApk() throws IOException {
        publish(site, 11, 1, "/index.html", "broken");
        check(); launch(); launch(); launch();
        assertEquals("page 10", seen("/index.html"));
        assertEquals("current", check());
    }

    @Test public void aCutOrMixedDownloadChangesNothing() throws IOException {
        publish(site, 11, 1, "/src/a.js", "a 11", "/src/b.js", "b 11");
        site.put("/src/b.js", "b 12"); // the site moved on while downloading
        try { check(); fail(); } catch (IOException expected) { }
        site.remove("/src/b.js");
        try { check(); fail(); } catch (IOException expected) { }
        launch(); assertEquals("a 10", seen("/src/a.js"));
        site.put("/src/b.js", "b 11");
        asked.clear();
        assertEquals("ready", check());
        assertFalse("goes on where it stopped", asked.contains("/src/a.js"));
        site.put(HofUpdate.LIST, "<html>sign in to this Wi-Fi</html>");
        try { check(); fail(); } catch (IOException expected) { }
        launch(); assertEquals("b 11", seen("/src/b.js"));
    }

    @Test public void lostFilesFallBack() throws IOException {
        publish(site, 11, 1, "/src/a.js", "a 11");
        check(); launch(); u.ok();
        for (File f : new File(tmp.getRoot(), "hof/files").listFiles()) assertTrue(f.delete());
        launch(); assertEquals("a 10", seen("/src/a.js"));
        assertEquals("ready", check());
        launch(); assertEquals("a 11", seen("/src/a.js"));
    }

    @Test public void aNewApkStartsClean() throws IOException {
        publish(site, 11, 1, "/src/a.js", "a 11");
        check(); launch(); u.ok();
        publish(apk, 12, 1, "/src/a.js", "a 12");
        launch("apk2"); assertEquals("a 12", seen("/src/a.js"));
        assertEquals("the site is behind this APK", "current", check());
        assertEquals("old files are gone", 0, new File(tmp.getRoot(), "hof/files").list().length);
    }

    @Test public void needsANewApkOrWifi() throws IOException {
        publish(site, 11, HofUpdate.NATIVE + 1, "/src/a.js", "a 11");
        assertEquals("app", check());
        launch(); assertEquals("a 10", seen("/src/a.js"));
        char[] big = new char[(int) HofUpdate.METERED_MAX + 1]; java.util.Arrays.fill(big, 'x');
        publish(site, 12, 1, "/src/a.js", new String(big));
        assertEquals("wifi", u.check(true).state);
        assertEquals("ready", u.check(false).state);
    }
}
