package app.playhof.hof;

import android.net.ConnectivityManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** The game's side of HofUpdate: src/hof-update-1.0.js asks, tells that it runs, and starts the new version. */
@CapacitorPlugin(name = "HofUpdate")
public class HofUpdatePlugin extends Plugin {
    @PluginMethod
    public void check(PluginCall call) {
        new Thread(() -> {
            try {
                ConnectivityManager net = getContext().getSystemService(ConnectivityManager.class);
                HofUpdate.Result r = MainActivity.update.check(net != null && net.isActiveNetworkMetered());
                JSObject out = new JSObject();
                out.put("state", r.state);
                out.put("bytes", r.bytes);
                call.resolve(out);
            } catch (Exception e) { call.reject(String.valueOf(e.getMessage())); }
        }, "hof-update").start();
    }

    @PluginMethod
    public void ok(PluginCall call) {
        try { MainActivity.update.ok(); call.resolve(); } catch (Exception e) { call.reject(String.valueOf(e.getMessage())); }
    }

    /** The page reloads itself after this. */
    @PluginMethod
    public void apply(PluginCall call) {
        MainActivity.update.start(MainActivity.build);
        call.resolve();
    }
}
