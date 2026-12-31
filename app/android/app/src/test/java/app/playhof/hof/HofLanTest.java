package app.playhof.hof;

import static org.junit.Assert.*;

import java.net.InetAddress;
import java.util.Arrays;
import org.junit.Test;

/** Where the room card goes and which address is shown. */
public class HofLanTest {
    private static InetAddress ip(String s) throws Exception { return InetAddress.getByName(s); }

    @Test public void broadcastFollowsTheSizeOfTheNetwork() throws Exception {
        assertEquals(ip("192.168.43.255"), HofLanPlugin.broadcast(ip("192.168.43.1"), 24));
        assertEquals(ip("172.20.10.15"), HofLanPlugin.broadcast(ip("172.20.10.2"), 28)); // an iPhone's hotspot
        assertEquals(ip("10.1.255.255"), HofLanPlugin.broadcast(ip("10.1.2.3"), 16));
    }

    @Test public void onlyAddressesOfTheWifiGoOverIt() throws Exception {
        byte[] me = ip("172.20.10.2").getAddress();
        assertTrue(HofLanPlugin.sameNet(me, ip("172.20.10.1").getAddress(), 28));
        assertFalse(HofLanPlugin.sameNet(me, ip("172.20.10.17").getAddress(), 28));
        assertFalse(HofLanPlugin.sameNet(ip("::1").getAddress(), me, 28));
    }

    @Test public void theFirstPlainAddressIsShown() {
        assertEquals("192.168.43.1", HofLanPlugin.localIp(Arrays.asList("fe80::1%wlan0", "192.168.43.1", "10.77.5.9")));
        assertNull(HofLanPlugin.localIp(Arrays.asList()));
    }
}
