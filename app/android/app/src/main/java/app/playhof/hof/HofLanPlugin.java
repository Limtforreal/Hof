package app.playhof.hof;

import android.content.Context;
import android.content.res.AssetManager;
import android.net.wifi.WifiManager;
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
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Local Wi-Fi play with no internet. The hosting phone runs one small server on port 8787:
 *  - HTTP: the game files bundled in the APK, so a browser on the same Wi-Fi can open http://PHONE-IP:8787 and play;
 *  - WebSocket (/ws): one socket per player; frames go to the game's JavaScript host through the plugin bridge.
 * The room card is broadcast over UDP (port 8788) every second so other phones with the app list it.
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

    // ------------------------------------------------------------------ hosting
    @PluginMethod
    public void startHost(PluginCall call) {
        int port = call.getInt("port", 8787);
        try {
            stopServer();
            server = new Server(port, getContext().getAssets());
            server.start(0, true); // no read timeout: game sockets stay open for the whole match
            beaconOn = true;
            beacon = new Thread(this::beaconLoop, "hof-beacon");
            beacon.setDaemon(true);
            beacon.start();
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
        if (s != null) {
            try { s.send(call.getString("data", "")); } catch (IOException ignored) { }
        }
        call.resolve();
    }

    @PluginMethod
    public void kick(PluginCall call) {
        Server.Socket s = sockets.remove(call.getString("id", ""));
        if (s != null) {
            try { s.close(NanoWSD.WebSocketFrame.CloseCode.NormalClosure, "bye", false); } catch (IOException ignored) { }
        }
        call.resolve();
    }

    @PluginMethod
    public void stopHost(PluginCall call) {
        stopServer();
        call.resolve();
    }

    @PluginMethod
    public void address(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("ip", localIp());
        call.resolve(ret);
    }

    private void stopServer() {
        beaconOn = false;
        for (Server.Socket s : sockets.values()) {
            try { s.close(NanoWSD.WebSocketFrame.CloseCode.GoingAway, "host left", false); } catch (IOException ignored) { }
        }
        sockets.clear();
        if (server != null) { server.stop(); server = null; }
    }

    private void beaconLoop() {
        try (DatagramSocket socket = new DatagramSocket()) {
            socket.setBroadcast(true);
            while (beaconOn) {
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
                InputStream in = assets.open("public" + uri);
                Response r = newChunkedResponse(Response.Status.OK, mime(uri), in);
                r.addHeader("Cache-Control", "no-cache");
                return r;
            } catch (IOException e) {
                return newFixedLengthResponse(Response.Status.NOT_FOUND, "text/plain", "not found");
            }
        }

        class Socket extends WebSocket {
            final String id = "p" + nextId.getAndIncrement();

            Socket(IHTTPSession handshake) {
                super(handshake);
            }

            @Override
            protected void onOpen() {
                sockets.put(id, this);
                JSObject ev = new JSObject();
                ev.put("id", id);
                ev.put("state", "open");
                notifyListeners("peer", ev);
            }

            @Override
            protected void onClose(WebSocketFrame.CloseCode code, String reason, boolean initiatedByRemote) {
                sockets.remove(id);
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
