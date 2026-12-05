package com.goldleaf.erp;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import androidx.annotation.NonNull;
import androidx.appcompat.app.AppCompatActivity;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import java.util.concurrent.Executor;

public class MainActivity extends AppCompatActivity {
    private static final String GOLDLEAF_URL = "https://gengadharan28-collab.github.io/goldleaf-jewellery-ledger/index.html";
    private static final int REQ_PERMS = 101;
    private WebView webView;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // 100% OS-LEVEL SCREENSHOT, SCREEN RECORDING & RECENT-APPS THUMBNAIL BLOCK
        getWindow().setFlags(
            WindowManager.LayoutParams.FLAG_SECURE,
            WindowManager.LayoutParams.FLAG_SECURE
        );
        super.onCreate(savedInstanceState);

        // Disable Chrome remote WebView DevTools inspection
        WebView.setWebContentsDebuggingEnabled(false);

        // Status bar light icons on Goldleaf emerald background
        WindowInsetsControllerCompat controller = new WindowInsetsControllerCompat(getWindow(), getWindow().getDecorView());
        controller.setAppearanceLightStatusBars(false);
        controller.setAppearanceLightNavigationBars(false);

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor("#0F2E20"));
        webView = new WebView(this);
        root.addView(webView, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        ));
        setContentView(root);

        // Auto-fit every phone's notch, camera cutout, status bar, nav bar & keyboard (Android 7 - Android 15+)
        ViewCompat.setOnApplyWindowInsetsListener(root, (v, windowInsets) -> {
            Insets bars = windowInsets.getInsets(
                WindowInsetsCompat.Type.systemBars()
                | WindowInsetsCompat.Type.displayCutout()
                | WindowInsetsCompat.Type.ime()
            );
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            return WindowInsetsCompat.CONSUMED;
        });
        ViewCompat.requestApplyInsets(root);

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setUserAgentString(s.getUserAgentString() + " GoldleafAPK/3");
        webView.addJavascriptInterface(new BiometricBridge(), "GoldleafBiometric");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String urlLower = uri.toString().toLowerCase();
                String host = uri.getHost() != null ? uri.getHost().toLowerCase() : "";
                // Always hand off APK updates, WhatsApp, tel, mailto to native Android apps
                if (urlLower.contains(".apk") || host.contains("whatsapp.com") || "tel".equals(uri.getScheme()) || "mailto".equals(uri.getScheme())) {
                    startActivity(new Intent(Intent.ACTION_VIEW, uri));
                    return true;
                }
                // Keep Goldleaf & Supabase inside secure WebView
                if (host.endsWith("gengadharan28-collab.github.io") || host.endsWith("supabase.co") || host.endsWith("goldleaf.app")) {
                    return false;
                }
                startActivity(new Intent(Intent.ACTION_VIEW, uri));
                return true;
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                runOnUiThread(() -> request.grant(request.getResources()));
            }
        });

        requestAppPermissions();
        webView.loadUrl(GOLDLEAF_URL);
    }

    private void requestAppPermissions() {
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                ActivityCompat.requestPermissions(this, new String[]{
                    Manifest.permission.CAMERA,
                    Manifest.permission.POST_NOTIFICATIONS
                }, REQ_PERMS);
            } else {
                ActivityCompat.requestPermissions(this, new String[]{Manifest.permission.CAMERA}, REQ_PERMS);
            }
        }
    }

    private class BiometricBridge {
        private int allowedAuth() {
            return BiometricManager.Authenticators.BIOMETRIC_STRONG
                | BiometricManager.Authenticators.BIOMETRIC_WEAK;
        }

        @JavascriptInterface
        public boolean isAvailable() {
            BiometricManager bm = BiometricManager.from(MainActivity.this);
            return bm.canAuthenticate(allowedAuth()) == BiometricManager.BIOMETRIC_SUCCESS;
        }

        @JavascriptInterface
        public String getStatus() {
            BiometricManager bm = BiometricManager.from(MainActivity.this);
            int res = bm.canAuthenticate(allowedAuth());
            if (res == BiometricManager.BIOMETRIC_SUCCESS) return "AVAILABLE";
            if (res == BiometricManager.BIOMETRIC_ERROR_NONE_ENROLLED) return "NONE_ENROLLED";
            if (res == BiometricManager.BIOMETRIC_ERROR_NO_HARDWARE) return "NO_HARDWARE";
            if (res == BiometricManager.BIOMETRIC_ERROR_HW_UNAVAILABLE) return "HW_UNAVAILABLE";
            return "UNAVAILABLE";
        }

        @JavascriptInterface
        public void authenticate(final String title, final String subtitle, final String callbackId) {
            runOnUiThread(() -> {
                try {
                    if (!isAvailable()) {
                        dispatchBioResult(callbackId, false, getStatus());
                        return;
                    }
                    Executor executor = ContextCompat.getMainExecutor(MainActivity.this);
                    BiometricPrompt prompt = new BiometricPrompt(MainActivity.this, executor,
                        new BiometricPrompt.AuthenticationCallback() {
                            @Override
                            public void onAuthenticationSucceeded(@NonNull BiometricPrompt.AuthenticationResult result) {
                                super.onAuthenticationSucceeded(result);
                                dispatchBioResult(callbackId, true, "OK");
                            }

                            @Override
                            public void onAuthenticationError(int errorCode, @NonNull CharSequence errString) {
                                super.onAuthenticationError(errorCode, errString);
                                dispatchBioResult(callbackId, false, errString != null ? errString.toString() : "CANCELLED");
                            }

                            @Override
                            public void onAuthenticationFailed() {
                                super.onAuthenticationFailed();
                            }
                        });
                    String safeTitle = (title != null && !title.trim().isEmpty()) ? title.trim() : "Goldleaf Fingerprint Unlock";
                    String safeSub = (subtitle != null && !subtitle.trim().isEmpty()) ? subtitle.trim() : "Touch your fingerprint sensor";
                    BiometricPrompt.PromptInfo info = new BiometricPrompt.PromptInfo.Builder()
                        .setTitle(safeTitle)
                        .setSubtitle(safeSub)
                        .setNegativeButtonText("Use PIN")
                        .setAllowedAuthenticators(allowedAuth())
                        .build();
                    prompt.authenticate(info);
                } catch (Exception ex) {
                    dispatchBioResult(callbackId, false, ex.getMessage() != null ? ex.getMessage() : "ERROR");
                }
            });
        }
    }

    private void dispatchBioResult(final String callbackId, final boolean ok, final String message) {
        if (webView == null) return;
        final String escId = (callbackId == null ? "" : callbackId).replace("\\", "\\\\").replace("'", "\\'");
        final String escMsg = (message == null ? "" : message).replace("\\", "\\\\").replace("'", "\\'").replace("\n", " ").replace("\r", " ");
        final String js = "window.__glNativeBioCallback && window.__glNativeBioCallback('" + escId + "', " + (ok ? "true" : "false") + ", '" + escMsg + "');";
        webView.post(() -> webView.evaluateJavascript(js, null));
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }
}
