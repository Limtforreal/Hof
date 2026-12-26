package app.playhof.hof;

import android.content.Context;
import android.content.res.AssetManager;
import android.net.wifi.WifiManager;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import fi.iki.elonen.NanoHTTPD;
import fi.iki.elonen.NanoWSD;
import java.io.IOException;
import java.io.InputStream;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InterfaceAddress;
import java.net.NetworkInterface;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Local Wi-Fi play with no internet. The hosting phone runs one small server on port 8787:
 *  - HTTP: the game files bundled in the APK, so a browser on the same Wi-Fi can open http://PHONE-IP:8787 and play;
 *  - WebSocket (/ws): one socket per player; frames go to the game's JavaScript host through the plugin bridge.
 * The room card is broadcast over UDP (port 8788) every second so other phones with the app list it. In the menus the
 * same broadcast only says that this phone is here, so players on one Wi-Fi see each other before anybody hosts.
 */
@CapacitorPlugin(name = "HofLan")
public class HofLanPlugin extends Plugin {
    private static final int BEACON_PORT = 8788;

    private Server server;
    private final Map<String, Server.Socket> sockets = new ConcurrentHashMap<>();
    private final AtomicInteger nextId = new AtomicInteger(1);
    private volatile String info = "{}";
    private volatile boolean beaconOn, discoverOn;
    private Thread beacon, discover;
    private DatagramSocket discoverSocket;
    private WifiManager.MulticastLock multicastLock;
    private WifiManager.WifiLock wifiLock;

    // ------------------------------------------------------------------ hosting
    @PluginMethod
    public void startHost(PluginCall call) {
        int port = call.getInt("port", 8787);
        try {
            stopServer();
            server = new Server(port, getContext().getAssets());
            server.start(0, true); // no read timeout: game sockets stay open for the whole match
            setBeacon(true);
            lockWifi(true);
            String ip = localIp();
            JSObject ret = new JSObject();
            ret.put("ip", ip);
            ret.put("port", port);
            ret.put("url", ip == null ? null : "http://" + ip + ":" + port);
            call.resolve(ret);
        } catch (IOException e) {
            call.reject("Could not start the Wi-Fi host: " + e.getMessage());
        }
    }

    @PluginMethod
    public void setInfo(PluginCall call) {
        info = call.getString("info", "{}");
        call.resolve();
    }

    @PluginMethod
    public void send(PluginCall call) {
        Server.Socket s = sockets.get(call.getString("id", ""));
        if (s != null) s.post(call.getString("data", ""), Boolean.TRUE.equals(call.getBoolean("fast", false)));
        call.resolve();
    }

    @PluginMethod
    public void kick(PluginCall call) {
        Server.Socket s = sockets.remove(call.getString("id", ""));
        if (s != null) s.hangUp();
        call.resolve();
    }

    @PluginMethod
    public void stopHost(PluginCall call) {
        stopServer();
        call.resolve();
    }

    /** "This phone is here", without a room. */
    @PluginMethod
    public void startBeacon(PluginCall call) {
        info = call.getString("info", "{}");
        setBeacon(true);
        call.resolve();
    }

    @PluginMethod
    public void stopBeacon(PluginCall call) {
        setBeacon(false);
        call.resolve();
    }

    private synchronized void setBeacon(boolean on) {
        beaconOn = on;
        if (!on) { if (beacon != null) beacon.interrupt(); beacon = null; return; }
        if (beacon != null && beacon.isAlive()) return;
        beacon = new Thread(this::beaconLoop, "hof-beacon");
        beacon.setDaemon(true);
        beacon.start();
    }

    /** Wi-Fi power saving holds packets back for up to a few hundred milliseconds; not while this phone runs a match. */
    private void lockWifi(boolean on) {
        try {
            if (!on) { if (wifiLock != null && wifiLock.isHeld()) wifiLock.release(); wifiLock = null; return; }
            WifiManager wifi = (WifiManager) getContext().getApplicationContext().getSystemService(Context.WIFI_SERVICE);
            if (wifi == null || wifiLock != null) return;
            wifiLock = wifi.createWifiLock(Build.VERSION.SDK_INT >= 29 ? WifiManager.WIFI_MODE_FULL_LOW_LATENCY : WifiManager.WIFI_MODE_FULL_HIGH_PERF, "hof-host");
            wifiLock.setReferenceCounted(false);
            wifiLock.acquire();
        } catch (RuntimeException ignored) { /* only smoothness is lost */ }
    }

    private void stopServer() {
        setBeacon(false);
        lockWifi(false);
        for (Server.Socket s : sockets.values()) s.hangUp();
        sockets.clear();
        if (server != null) { server.stop(); server = null; }
    }

    private void beaconLoop() {
        try (DatagramSocket socket = new DatagramSocket()) {
            socket.setBroadcast(true);
            while (beaconOn && Thread.currentThread() == beacon) {
                byte[] data = info.getBytes(StandardCharsets.UTF_8);
                for (InetAddress target : broadcastTargets()) {
                    try { socket.send(new DatagramPacket(data, data.length, target, BEACON_PORT)); } catch (IOException ignored) { }
                }
                Thread.sleep(1000);
            }
        } catch (Exception ignored) { }
    }

    // ------------------------------------------------------------------ discovery
    @PluginMethod
    public void startDiscovery(PluginCall call) {
        stopDiscoveryInternal();
        try {
            WifiManager wifi = (WifiManager) getContext().getApplicationContext().getSystemService(Context.WIFI_SERVICE);
            if (wifi != null) {
                multicastLock = wifi.createMulticastLock("hof-discovery");
                multicastLock.setReferenceCounted(false);
                multicastLock.acquire();
            }
            discoverSocket = new DatagramSocket(null);
            discoverSocket.setReuseAddress(true);
            discoverSocket.setBroadcast(true);
            discoverSocket.bind(new java.net.InetSocketAddress(BEACON_PORT));
            discoverOn = true;
            discover = new Thread(this::discoverLoop, "hof-discovery");
            discover.setDaemon(true);
            discover.start();
            call.resolve();
        } catch (IOException e) {
            call.reject("Wi-Fi discovery unavailable: " + e.getMessage());
        }
    }

    @PluginMethod
    public void stopDiscovery(PluginCall call) {
        stopDiscoveryInternal();
        call.resolve();
    }

    private void stopDiscoveryInternal() {
        discoverOn = false;
        if (discoverSocket != null) { discoverSocket.close(); discoverSocket = null; }
        if (multicastLock != null && multicastLock.isHeld()) multicastLock.release();
    }

    private void discoverLoop() {
        byte[] buf = new byte[2048];
        while (discoverOn && discoverSocket != null) {
            try {
                DatagramPacket p = new DatagramPacket(buf, buf.length);
                discoverSocket.receive(p);
                JSObject ev = new JSObject();
                ev.put("ip", p.getAddress().getHostAddress());
                ev.put("info", new String(p.getData(), 0, p.getLength(), StandardCharsets.UTF_8));
                notifyListeners("room", ev);
            } catch (IOException e) {
                if (!discoverOn) return;
            }
        }
    }

    @Override
    protected void handleOnDestroy() {
        stopServer();
        stopDiscoveryInternal();
    }

    // ------------------------------------------------------------------ network helpers
    private static List<NetworkInterface> interfaces() {
        try { return Collections.list(NetworkInterface.getNetworkInterfaces()); } catch (Exception e) { return new ArrayList<>(); }
    }

    /** The phone's Wi-Fi (or hotspot) address, preferring wlan/ap interfaces over mobile data. */
    static String localIp() {
        String fallback = null;
        for (NetworkInterface ni : interfaces()) {
            try {
                if (!ni.isUp() || ni.isLoopback()) continue;
            } catch (Exception e) { continue; }
            String name = ni.getName() == null ? "" : ni.getName();
            for (InetAddress a : Collections.list(ni.getInetAddresses())) {
                if (!(a instanceof Inet4Address) || !a.isSiteLocalAddress()) continue;
                if (name.startsWith("wlan") || name.startsWith("ap") || name.startsWith("swlan") || name.startsWith("eth")) return a.getHostAddress();
                if (fallback == null) fallback = a.getHostAddress();
            }
        }
        return fallback;
    }

    private static List<InetAddress> broadcastTargets() {
        List<InetAddress> out = new ArrayList<>();
        for (NetworkInterface ni : interfaces()) {
            try {
                if (!ni.isUp() || ni.isLoopback()) continue;
                for (InterfaceAddress ia : ni.getInterfaceAddresses()) if (ia.getBroadcast() != null) out.add(ia.getBroadcast());
            } catch (Exception ignored) { }
        }
        try { out.add(InetAddress.getByName("255.255.255.255")); } catch (Exception ignored) { }
        return out;
    }

    private static String mime(String path) {
        String p = path.toLowerCase();
        if (p.endsWith(".html")) return "text/html; charset=utf-8";
        if (p.endsWith(".js") || p.endsWith(".mjs")) return "text/javascript; charset=utf-8";
        if (p.endsWith(".css")) return "text/css; charset=utf-8";
        if (p.endsWith(".json")) return "application/json";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".jpg") || p.endsWith(".jpeg")) return "image/jpeg";
        if (p.endsWith(".webp")) return "image/webp";
        if (p.endsWith(".ktx2")) return "image/ktx2";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".glb")) return "model/gltf-binary";
        if (p.endsWith(".gltf")) return "model/gltf+json";
        if (p.endsWith(".woff2")) return "font/woff2";
        if (p.endsWith(".wasm")) return "application/wasm";
        if (p.endsWith(".mp3")) return "audio/mpeg";
        if (p.endsWith(".ogg")) return "audio/ogg";
        if (p.endsWith(".wav")) return "audio/wav";
        if (p.endsWith(".env") || p.endsWith(".hdr") || p.endsWith(".bin")) return "application/octet-stream";
        return "application/octet-stream";
    }

    // ------------------------------------------------------------------ the server
    private class Server extends NanoWSD {
        private final AssetManager assets;

        Server(int port, AssetManager assets) {
            super(port);
            this.assets = assets;
        }

        /** Small packets go out at once instead of waiting to be bundled. */
        @Override
        protected ClientHandler createClientHandler(java.net.Socket accepted, InputStream in) {
            try { accepted.setTcpNoDelay(true); } catch (IOException ignored) { }
            return super.createClientHandler(accepted, in);
        }

        @Override
        protected WebSocket openWebSocket(IHTTPSession handshake) {
            return new Socket(handshake);
        }

        @Override
        protected Response serveHttp(IHTTPSession session) {
            String uri = session.getUri();
            if (uri == null || uri.equals("/") || uri.isEmpty()) uri = "/index.html";
            if (uri.contains("..")) return newFixedLengthResponse(Response.Status.FORBIDDEN, "text/plain", "forbidden");
            try {
                java.io.File newer = MainActivity.update.route(uri); // the players on this Wi-Fi get the same version as the host
                InputStream in = newer != null ? new java.io.FileInputStream(newer) : assets.open("public" + uri);
                Response r = newChunkedResponse(Response.Status.OK, mime(uri), in);
                r.addHeader("Cache-Control", "no-cache");
                return r;
            } catch (IOException e) {
                return newFixedLengthResponse(Response.Status.NOT_FOUND, "text/plain", "not found");
            }
        }

        class Socket extends WebSocket {
            final String id = "p" + nextId.getAndIncrement();

            // Each player has a writer of their own: a phone that stops reading must not hold up everyone else.
            private final LinkedBlockingQueue<String> out = new LinkedBlockingQueue<>(400);
            private Thread writer;

            Socket(IHTTPSession handshake) {
                super(handshake);
            }

            void post(String data, boolean fast) {
                if (fast && out.size() > 12) return; // positions that would only arrive late
                if (!out.offer(data)) hangUp();
            }

            private void writeLoop() {
                try { while (isOpen()) send(out.take()); } catch (InterruptedException ignored) { } catch (IOException e) { hangUp(); }
            }

            /** Closing also writes, so it can wait for a stuck line too. */
            void hangUp() {
                new Thread(() -> { try { close(WebSocketFrame.CloseCode.GoingAway, "bye", false); } catch (IOException ignored) { } }, "hof-hangup").start();
            }

            @Override
            protected void onOpen() {
                sockets.put(id, this);
                writer = new Thread(this::writeLoop, "hof-writer-" + id);
                writer.setDaemon(true);
                writer.start();
                JSObject ev = new JSObject();
                ev.put("id", id);
                ev.put("state", "open");
                notifyListeners("peer", ev);
            }

            @Override
            protected void onClose(WebSocketFrame.CloseCode code, String reason, boolean initiatedByRemote) {
                sockets.remove(id);
                if (writer == null) return; // told already
                writer.interrupt();
                writer = null;
                JSObject ev = new JSObject();
                ev.put("id", id);
                ev.put("state", "closed");
                notifyListeners("peer", ev);
            }

            @Override
            protected void onMessage(WebSocketFrame message) {
                JSObject ev = new JSObject();
                ev.put("id", id);
                ev.put("data", message.getTextPayload());
                notifyListeners("message", ev);
            }

            @Override
            protected void onPong(WebSocketFrame pong) { }

            @Override
            protected void onException(IOException exception) { }
        }
    }
}
