package app.playhof.hof;

import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.WebSettings;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.ProcessedRoute;
import java.io.File;

// HOF runs full screen in landscape: system bars hidden (a swipe shows them briefly), the screen stays on during
// play, and game audio may start without an extra tap.
public class MainActivity extends BridgeActivity {
    static HofUpdate update;
    static String build;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Game files newer than the ones inside the APK (HofUpdate). In files/: Capacitor serves nothing from outside it; res/xml keeps them out of the phone's backup.
        build = BuildConfig.VERSION_NAME + " " + BuildConfig.VERSION_CODE;
        update = new HofUpdate(new File(getFilesDir(), "hof"), (path) -> getApplicationContext().getAssets().open("public" + path), BuildConfig.UPDATE_URL);
        update.start(build);
        bridgeBuilder.setRouteProcessor(MainActivity::route);
        registerPlugin(HofUpdatePlugin.class);
        registerPlugin(HofLanPlugin.class); // local Wi-Fi host and room discovery
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        if (getBridge() != null && getBridge().getWebView() != null) {
            WebSettings settings = getBridge().getWebView().getSettings();
            settings.setMediaPlaybackRequiresUserGesture(false);
        }
        hideSystemBars();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars();
    }

    /** Capacitor asks with a base path only for the start page, which it opens by itself; every other file goes through its file route. */
    private static ProcessedRoute route(String basePath, String path) {
        ProcessedRoute r = new ProcessedRoute();
        File newer = update.route(path);
        boolean page = !basePath.isEmpty();
        r.setPath(newer == null ? basePath + path : page ? newer.getPath() : Bridge.CAPACITOR_FILE_START + newer.getPath());
        r.setAsset(newer == null || !page);
        return r;
    }

    private void hideSystemBars() {
        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        controller.hide(WindowInsetsCompat.Type.systemBars());
        controller.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
    }
}
