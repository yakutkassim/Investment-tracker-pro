package __PKG__;

import android.app.AlertDialog;
import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.Toast;

import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.BridgeActivity;

import java.util.Locale;

public class MainActivity extends BridgeActivity {
    private boolean locked = false;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SecureVaultPlugin.class);
        super.onCreate(savedInstanceState);

        Window w = getWindow();
        w.getDecorView().setBackgroundColor(Color.parseColor("#070B14"));
        w.setStatusBarColor(Color.parseColor("#070B14"));
        w.setNavigationBarColor(Color.parseColor("#070B14"));
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(w, w.getDecorView());
        c.setAppearanceLightStatusBars(false);
        c.setAppearanceLightNavigationBars(false);
        if (SecurityConfig.BLOCK_SCREENSHOTS) {
            w.setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE);
        }

        hardenWebView();

        SecurityGuard.Result r = SecurityGuard.scan(this);
        if (r.blocked()) { lockDown(); return; }
        if (!r.warnings.isEmpty()) {
            Toast.makeText(this, isSwahili()
                    ? "Tahadhari: mazingira ya simu hayako salama kabisa."
                    : "Warning: this device environment is not fully secure.", Toast.LENGTH_LONG).show();
        }
        SecurityGuard.startWatchdog(this);
    }

    @Override
    public void onResume() {
        super.onResume();
        if (!locked && SecurityGuard.scan(this).blocked()) lockDown();
    }

    private boolean isSwahili() {
        return "sw".equals(Locale.getDefault().getLanguage());
    }

    private void hardenWebView() {
        try {
            WebView.setWebContentsDebuggingEnabled(false);
            if (getBridge() == null || getBridge().getWebView() == null) return;
            WebSettings s = getBridge().getWebView().getSettings();
            s.setAllowFileAccess(false);
            s.setAllowFileAccessFromFileURLs(false);
            s.setAllowUniversalAccessFromFileURLs(false);
            s.setGeolocationEnabled(false);
            s.setJavaScriptCanOpenWindowsAutomatically(false);
        } catch (Throwable ignored) { }
    }

    /** Stops the web content, shows a message and closes the app. Safe to call from any thread. */
    void lockDown() {
        runOnUiThread(() -> {
            if (locked) return;
            locked = true;
            try {
                if (getBridge() != null && getBridge().getWebView() != null) {
                    WebView wv = getBridge().getWebView();
                    wv.stopLoading();
                    wv.loadUrl("about:blank");
                    wv.setVisibility(View.GONE);
                }
            } catch (Throwable ignored) { }
            boolean sw = isSwahili();
            try {
                new AlertDialog.Builder(this)
                        .setTitle(sw ? "Tahadhari ya usalama" : "Security alert")
                        .setMessage(sw
                                ? "Programu hii imebadilishwa au inaendeshwa katika mazingira yasiyo salama. Kwa usalama wako itafungwa."
                                : "This app was modified or is running in an unsafe environment. For your safety it will close.")
                        .setCancelable(false)
                        .setPositiveButton("OK", (d, which) -> {
                            finishAndRemoveTask();
                            android.os.Process.killProcess(android.os.Process.myPid());
                        })
                        .show();
            } catch (Throwable t) {
                finishAndRemoveTask();
                android.os.Process.killProcess(android.os.Process.myPid());
            }
        });
    }
}
