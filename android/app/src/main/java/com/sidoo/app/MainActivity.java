package com.sidoo.app;

import android.graphics.Color;
import android.os.Bundle;
import android.os.SystemClock;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.core.splashscreen.SplashScreen;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {

    /** Longest the launch logo may stay if the app screen never reports ready. */
    private static final long LAUNCH_LOGO_LIMIT_MS = 4000;

    private volatile boolean appScreenReady = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Keep the launch logo on screen until the app screen has loaded, so no plain black screen shows.
        SplashScreen launchScreen = SplashScreen.installSplashScreen(this);
        final long shownAt = SystemClock.uptimeMillis();
        launchScreen.setKeepOnScreenCondition(
            () -> !appScreenReady && SystemClock.uptimeMillis() - shownAt < LAUNCH_LOGO_LIMIT_MS
        );

        registerPlugin(SidooVoicePlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        if (getBridge() == null) {
            appScreenReady = true;
            return;
        }
        getBridge().getWebView().setBackgroundColor(Color.BLACK);
        getBridge().addWebViewListener(
            new WebViewListener() {
                @Override
                public void onPageLoaded(WebView webView) {
                    appScreenReady = true;
                }
            }
        );
    }
}
