package app.playhof.hof;

import android.content.Context;
import android.content.res.AssetManager;
import android.net.ConnectivityManager;
import android.net.LinkAddress;
import android.net.LinkProperties;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.RouteInfo;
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
import java.util.LinkedHashSet;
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
 *
 * Phones have several networks at once: the one with the hotspot goes out over mobile data, and one on a Wi-Fi without
 * internet does too. So the card goes to every network's own address, to the router (the phone with the hotspot) and
 * straight back to every phone heard, because some hotspots drop broadcasts.
 */
@CapacitorPlugin(name = "HofLan")
public class HofLanPlugin extends Plugin {
    private static final int BEACON_PORT = 8788;

    private Server server;
    private final Map<String, Server.Socket> sockets = new ConcurrentHashMap<>();
    private final AtomicInteger nextId = new AtomicInteger(1);
    private volatile String info = "{}";
    private volatile boolean beaconOn, discoverOn;
    private final Map<InetAddress, Long> heard = new ConcurrentHashMap<>();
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
            String ip = localIp(addresses(wifiNetwork()));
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
        while (beaconOn && Thread.currentThread() == beacon) {
            Network wifi = wifiNetwork();
            byte[] data = info.getBytes(StandardCharsets.UTF_8);
            java.util.Set<InetAddress> targets = targets(wifi);
            shout(null, data, targets); // reaches the phones on this phone's hotspot
            if (wifi != null) shout(wifi, data, targets); // and the Wi-Fi, also when mobile data is the way out
            try { Thread.sleep(1000); } catch (InterruptedException e) { return; }
        }
    }

    private static void shout(Network via, byte[] data, java.util.Set<InetAddress> targets) {
        try (DatagramSocket socket = new DatagramSocket()) {
            socket.setBroadcast(true);
            if (via != null) via.bindSocket(socket);
            for (InetAddress target : targets) {
                try { socket.send(new DatagramPacket(data, data.length, target, BEACON_PORT)); } catch (IOException | RuntimeException ignored) { /* not on this network */ }
            }
        } catch (IOException | RuntimeException ignored) { /* the next one comes in a second */ }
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
                if (heard.size() < 64) heard.put(p.getAddress(), System.currentTimeMillis());
                JSObject ev = new JSObject();
                ev.put("ip", p.getAddress().getHostAddress());
                ev.put("info", new String(p.getData(), 0, p.getLength(), StandardCharsets.UTF_8));
                notifyListeners("room", ev);
            } catch (IOException e) {
                if (!discoverOn) return;
            }
        }
    }

    /**
     * The game's own connection to a room at `ip`: over the Wi-Fi even when that has no internet and mobile data is the way out.
     * Called again without `ip` as soon as it is made; an open connection keeps its network.
     */
    @PluginMethod
    public void useWifi(PluginCall call) {
        try {
            ConnectivityManager cm = connectivity();
            Network wifi = wifiNetwork();
            LinkProperties lp = wifi == null || wifi.equals(cm.getActiveNetwork()) ? null : cm.getLinkProperties(wifi);
            String ip = call.getString("ip", null);
            boolean on = false;
            if (ip != null && lp != null && ip.matches("[0-9.]+")) {
                byte[] to = InetAddress.getByName(ip).getAddress();
                for (LinkAddress a : lp.getLinkAddresses()) on |= sameNet(a.getAddress().getAddress(), to, a.getPrefixLength());
            }
            cm.bindProcessToNetwork(on ? wifi : null);
        } catch (IOException | RuntimeException ignored) { /* the normal way out then */ }
        call.resolve();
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

    private ConnectivityManager connectivity() {
        return (ConnectivityManager) getContext().getApplicationContext().getSystemService(Context.CONNECTIVITY_SERVICE);
    }

    /** The Wi-Fi this phone is connected to, with or without internet. Its own hotspot is not one. */
    @SuppressWarnings("deprecation") // the replacement needs a callback kept open all the time
    private Network wifiNetwork() {
        try {
            ConnectivityManager cm = connectivity();
            for (Network n : cm.getAllNetworks()) {
                NetworkCapabilities c = cm.getNetworkCapabilities(n);
                if (c != null && c.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) && !c.hasTransport(NetworkCapabilities.TRANSPORT_VPN)) return n;
            }
        } catch (RuntimeException ignored) { }
        return null;
    }

    /** The addresses that others can reach, the best first: the hotspot's, then the Wi-Fi's, then anything local. */
    private List<String> addresses(Network wifi) {
        LinkedHashSet<String> hotspot = new LinkedHashSet<>(), station = new LinkedHashSet<>(), rest = new LinkedHashSet<>();
        try {
            LinkProperties lp = wifi == null ? null : connectivity().getLinkProperties(wifi);
            if (lp != null) for (LinkAddress a : lp.getLinkAddresses()) station.add(a.getAddress().getHostAddress());
        } catch (RuntimeException ignored) { }
        for (NetworkInterface ni : interfaces()) {
            try {
                if (!ni.isUp() || ni.isLoopback()) continue;
                String name = ni.getName() == null ? "" : ni.getName();
                for (InetAddress a : Collections.list(ni.getInetAddresses())) {
                    if (!(a instanceof Inet4Address) || !a.isSiteLocalAddress() || station.contains(a.getHostAddress())) continue;
                    (name.matches("(wlan|ap|swlan|softap|wifi|eth|rndis|usb|bt-pan).*") ? hotspot : rest).add(a.getHostAddress());
                }
            } catch (Exception ignored) { }
        }
        List<String> out = new ArrayList<>(hotspot);
        out.addAll(station);
        out.addAll(rest);
        return out;
    }

    static String localIp(List<String> addresses) {
        for (String a : addresses) if (a.matches("[0-9.]+")) return a;
        return null;
    }

    private java.util.Set<InetAddress> targets(Network wifi) {
        java.util.Set<InetAddress> out = new LinkedHashSet<>();
        for (NetworkInterface ni : interfaces()) {
            try {
                if (!ni.isUp() || ni.isLoopback()) continue;
                // Hotspot interfaces do not always know their broadcast address: it is worked out from the network's size.
                for (InterfaceAddress ia : ni.getInterfaceAddresses()) if (ia.getAddress() instanceof Inet4Address && ia.getAddress().isSiteLocalAddress()) out.add(broadcast(ia.getAddress(), ia.getNetworkPrefixLength()));
            } catch (Exception ignored) { }
        }
        try {
            out.add(InetAddress.getByName("255.255.255.255"));
            LinkProperties lp = wifi == null ? null : connectivity().getLinkProperties(wifi);
            if (lp != null) for (RouteInfo r : lp.getRoutes()) if (r.isDefaultRoute() && r.getGateway() instanceof Inet4Address) out.add(r.getGateway());
        } catch (Exception ignored) { }
        long now = System.currentTimeMillis();
        heard.values().removeIf((at) -> now - at > 10000);
        out.addAll(heard.keySet());
        return out;
    }

    static InetAddress broadcast(InetAddress address, int prefix) throws java.net.UnknownHostException {
        byte[] b = address.getAddress();
        for (int i = prefix; i < b.length * 8; i++) b[i / 8] |= (byte) (128 >> (i % 8));
        return InetAddress.getByAddress(b);
    }

    static boolean sameNet(byte[] a, byte[] b, int prefix) {
        if (a.length != b.length) return false;
        for (int i = 0; i < prefix; i++) if (((a[i / 8] ^ b[i / 8]) & (128 >> (i % 8))) != 0) return false;
        return true;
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
