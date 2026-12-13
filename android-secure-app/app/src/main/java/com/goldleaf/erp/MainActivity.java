package com.goldleaf.erp;

import android.Manifest;
import android.annotation.SuppressLint;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothClass;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothSocket;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.graphics.Typeface;
import android.hardware.display.DisplayManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.util.Base64;
import android.util.TypedValue;
import android.view.Display;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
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
import java.io.ByteArrayOutputStream;
import java.io.OutputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Date;
import java.util.Enumeration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Executor;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.function.Consumer;

public class MainActivity extends AppCompatActivity {
    private static final String GOLDLEAF_URL = "https://gengadharan28-collab.github.io/goldleaf-jewellery-ledger/index.html";
    private static final int REQ_PERMS = 101;
    private static final int REQ_BT_PERMS = 102;
    private static final int REQ_WEB_PERM = 103;
    private static final int REQ_MIC_DIRECT = 104;
    private static final int REQ_NOTIF_PERM = 105;
    private static final int APK_VERSION_CODE = 12;
    private boolean micPromptedOnce = false;
    private static final UUID SPP_UUID = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB");
    private WebView webView;
    private PermissionRequest pendingWebPermissionRequest;
    private ValueCallback<Uri[]> pendingFilePathCallback;
    private ActivityResultLauncher<Intent> fileChooserLauncher;
    private View blackoutShield;
    private DisplayManager displayManager;
    private DisplayManager.DisplayListener displayListener;
    private BroadcastReceiver btDiscoveryReceiver;
    private final Map<String, String[]> btDiscovered = new LinkedHashMap<>();
    private Object screenCaptureCallbackObj;
    private Object screenRecordingCallbackObj;
    private volatile boolean screenProtectionActive = true;
    private volatile boolean osRecordingActive = false;
    private volatile boolean virtualDisplayActive = false;
    private volatile boolean activityResumed = false;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final Runnable clearFlashRunnable = () -> updateNativeBlackout();
    private final Runnable securityHeartbeatRunnable = new Runnable() {
        @Override
        public void run() {
            if (!activityResumed) return;
            applyNativeSecureFlags(screenProtectionActive);
            checkCaptureDisplays();
            mainHandler.postDelayed(this, 900);
        }
    };

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Layer 1 & 2: Universal OS-Level Screenshot, Screen Recording & Recent-Apps Block
        // Works across Samsung One UI, Xiaomi HyperOS/MIUI, Vivo/iQOO, Oppo/Realme/OnePlus, Motorola, Pixel, Nothing
        applyNativeSecureFlags(true);
        super.onCreate(savedInstanceState);

        fileChooserLauncher = registerForActivityResult(
            new ActivityResultContracts.StartActivityForResult(),
            result -> {
                ValueCallback<Uri[]> cb = pendingFilePathCallback;
                pendingFilePathCallback = null;
                if (cb == null) return;
                Uri[] uris = null;
                if (result.getResultCode() == RESULT_OK && result.getData() != null) {
                    Intent data = result.getData();
                    if (data.getClipData() != null) {
                        int count = data.getClipData().getItemCount();
                        uris = new Uri[count];
                        for (int i = 0; i < count; i++) {
                            uris[i] = data.getClipData().getItemAt(i).getUri();
                        }
                    } else if (data.getData() != null) {
                        uris = new Uri[]{ data.getData() };
                    }
                }
                cb.onReceiveValue(uris);
            }
        );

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

        // Native pure-black shield overlay (instant blackout if any OEM Screen Recorder / Cast / Virtual Display activates)
        blackoutShield = new View(this);
        blackoutShield.setBackgroundColor(Color.BLACK);
        blackoutShield.setClickable(true);
        blackoutShield.setFocusable(true);
        blackoutShield.setVisibility(View.GONE);
        root.addView(blackoutShield, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        ));

        splashOverlay = buildSplashOverlay();
        root.addView(splashOverlay, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        ));
        mainHandler.postDelayed(this::hideSplashOverlay, 1500);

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
        s.setUserAgentString(s.getUserAgentString() + " GoldleafAPK/" + APK_VERSION_CODE);
        try {
            android.content.SharedPreferences sp = getSharedPreferences("gl_apk_meta", MODE_PRIVATE);
            if (sp.getInt("last_apk_code", 0) < APK_VERSION_CODE) {
                webView.clearCache(true);
                sp.edit().putInt("last_apk_code", APK_VERSION_CODE).apply();
            }
        } catch (Exception ignored) {}
        webView.addJavascriptInterface(new BiometricBridge(), "GoldleafBiometric");
        webView.addJavascriptInterface(new SecurityBridge(), "GoldleafSecurity");
        webView.addJavascriptInterface(new BluetoothBridge(), "GoldleafBluetooth");
        webView.addJavascriptInterface(new PermissionsBridge(), "GoldleafPermissions");
        webView.addJavascriptInterface(new NotificationsBridge(), "GoldleafNotifications");
        webView.addJavascriptInterface(new LanBridge(), "GoldleafLan");
        webView.addJavascriptInterface(new Object() {
            @android.webkit.JavascriptInterface
            public void openSettings() {
                runOnUiThread(() -> {
                    try { startActivity(new Intent(android.provider.Settings.ACTION_ACCESSIBILITY_SETTINGS)); } catch (Throwable ignored) {}
                });
            }
            @android.webkit.JavascriptInterface
            public void arm() {
                GoldleafWaAutoSendService.armForNextSend();
            }
        }, "GoldleafWaAutoSend");
        webView.addJavascriptInterface(new Object() {
            @android.webkit.JavascriptInterface
            public void fetchAllContacts() {
                runOnUiThread(() -> requestAndReadPhoneContacts());
            }
        }, "GoldleafContacts");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String urlLower = uri.toString().toLowerCase(Locale.ROOT);
                String host = uri.getHost() != null ? uri.getHost().toLowerCase(Locale.ROOT) : "";
                // Always hand off APK updates, WhatsApp, tel, mailto to native Android apps
                if (urlLower.contains(".apk") || "whatsapp".equals(uri.getScheme()) || host.contains("whatsapp.com") || host.contains("wa.me") || "tel".equals(uri.getScheme()) || "mailto".equals(uri.getScheme())) {
                    if ("whatsapp".equals(uri.getScheme()) || host.contains("whatsapp.com") || host.contains("wa.me")) {
                        GoldleafWaAutoSendService.armForNextSend();
                    }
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

            @Override
            public void onPageCommitVisible(WebView view, String url) {
                super.onPageCommitVisible(view, url);
                hideSplashOverlay();
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                hideSplashOverlay();
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                runOnUiThread(() -> {
                    String[] res = request.getResources();
                    List<String> needed = new ArrayList<>();
                    if (res != null) {
                        for (String r : res) {
                            if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r)
                                && ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                                needed.add(Manifest.permission.RECORD_AUDIO);
                            }
                            if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r)
                                && ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
                                needed.add(Manifest.permission.CAMERA);
                            }
                        }
                    }
                    if (needed.isEmpty()) {
                        try {
                            request.grant(res);
                        } catch (Exception ignored) {}
                    } else {
                        if (pendingWebPermissionRequest != null) {
                            try { pendingWebPermissionRequest.deny(); } catch (Exception ignored) {}
                        }
                        if (needed.contains(Manifest.permission.RECORD_AUDIO)) {
                            micPromptedOnce = true;
                        }
                        pendingWebPermissionRequest = request;
                        ActivityCompat.requestPermissions(MainActivity.this, needed.toArray(new String[0]), REQ_WEB_PERM);
                    }
                });
            }

            @Override
            public void onPermissionRequestCanceled(PermissionRequest request) {
                runOnUiThread(() -> {
                    if (pendingWebPermissionRequest == request) {
                        pendingWebPermissionRequest = null;
                    }
                });
            }

            @Override
            public boolean onShowFileChooser(WebView webView, ValueCallback<Uri[]> filePathCallback, FileChooserParams fileChooserParams) {
                if (pendingFilePathCallback != null) {
                    try { pendingFilePathCallback.onReceiveValue(null); } catch (Exception ignored) {}
                    pendingFilePathCallback = null;
                }
                pendingFilePathCallback = filePathCallback;
                try {
                    String[] accepts = fileChooserParams != null ? fileChooserParams.getAcceptTypes() : null;
                    String mime = "*/*";
                    if (accepts != null && accepts.length > 0 && accepts[0] != null && !accepts[0].trim().isEmpty()) {
                        mime = accepts[0].trim();
                    }
                    Intent pick = new Intent(Intent.ACTION_GET_CONTENT);
                    pick.addCategory(Intent.CATEGORY_OPENABLE);
                    pick.setType(mime);
                    if (fileChooserParams != null && fileChooserParams.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) {
                        pick.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                    }
                    fileChooserLauncher.launch(Intent.createChooser(pick, mime.startsWith("image") ? "Choose QR / Photo from Gallery" : "Choose File"));
                    return true;
                } catch (Exception ex) {
                    pendingFilePathCallback = null;
                    return false;
                }
            }
        });

        GoldleafAlertService.ensureChannels(this);
        setupDisplayMonitor();
        webView.loadUrl(GOLDLEAF_URL);
        handleIntentRoute(getIntent());
    }

    private LinearLayout buildSplashOverlay() {
        float dp = getResources().getDisplayMetrics().density;
        LinearLayout container = new LinearLayout(this);
        container.setOrientation(LinearLayout.VERTICAL);
        container.setGravity(Gravity.CENTER);
        GradientDrawable bg = new GradientDrawable(
            GradientDrawable.Orientation.TL_BR,
            new int[]{ Color.parseColor("#184231"), Color.parseColor("#0F2E20"), Color.parseColor("#081911") }
        );
        container.setBackground(bg);

        ImageView icon = new ImageView(this);
        icon.setImageResource(R.drawable.ic_splash_emblem);
        icon.setScaleType(ImageView.ScaleType.FIT_CENTER);
        int iconPx = Math.round(136 * dp);
        LinearLayout.LayoutParams iconLp = new LinearLayout.LayoutParams(iconPx, iconPx);
        iconLp.bottomMargin = Math.round(18 * dp);
        container.addView(icon, iconLp);

        TextView brand = new TextView(this);
        brand.setText("GOLDLEAF");
        brand.setTextColor(Color.parseColor("#FDF2D0"));
        brand.setTextSize(TypedValue.COMPLEX_UNIT_SP, 24);
        brand.setTypeface(Typeface.SERIF, Typeface.BOLD);
        brand.setLetterSpacing(0.18f);
        brand.setGravity(Gravity.CENTER);
        container.addView(brand);

        TextView sub = new TextView(this);
        sub.setText("JEWELLERY ATELIER \u2022 ERP");
        sub.setTextColor(Color.parseColor("#D4AF37"));
        sub.setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f);
        sub.setTypeface(Typeface.SANS_SERIF, Typeface.BOLD);
        sub.setLetterSpacing(0.20f);
        sub.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams subLp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT
        );
        subLp.topMargin = Math.round(6 * dp);
        container.addView(sub, subLp);
        return container;
    }

    private void hideSplashOverlay() {
        if (!splashVisible) return;
        splashVisible = false;
        View ov = splashOverlay;
        splashOverlay = null;
        if (ov != null) {
            ov.animate().alpha(0f).setDuration(180).withEndAction(() -> {
                ViewGroup parent = (ViewGroup) ov.getParent();
                if (parent != null) parent.removeView(ov);
                tryShowPendingBiometric();
                scheduleDeferredPermissions();
            }).start();
        } else {
            tryShowPendingBiometric();
            scheduleDeferredPermissions();
        }
    }

    private void scheduleDeferredPermissions() {
        if (permsScheduled) return;
        permsScheduled = true;
        mainHandler.postDelayed(() -> {
            if (isFinishing() || pendingBioCb != null) return;
            if (webView == null) {
                requestAppPermissions();
                return;
            }
            webView.evaluateJavascript(
                "(function(){return !document.getElementById('glPinLockOverlay')&&!window._glBioPromptBusy;})()",
                val -> {
                    if ("true".equals(val)) requestAppPermissions();
                    else permsScheduled = false;
                }
            );
        }, 1250);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleIntentRoute(intent);
    }

    private void handleIntentRoute(Intent intent) {
        if (intent == null || webView == null) return;
        String route = intent.getStringExtra("gl_route");
        if (route == null || route.trim().isEmpty()) return;
        String escRoute = route.replace("\\", "\\\\").replace("'", "\\'");
        String js = "(function(){var r='" + escRoute + "';if(typeof window.platformOpen==='function'&&window.goldleafContext&&window.goldleafContext.is_super_admin){platformOpen(r);}else if(typeof window.go==='function'){go(r);}})();";
        webView.postDelayed(() -> {
            if (webView != null) webView.evaluateJavascript(js, null);
        }, 700);
    }

    private void applyNativeSecureFlags(boolean enabled) {
        try {
            if (enabled) {
                getWindow().setFlags(
                    WindowManager.LayoutParams.FLAG_SECURE,
                    WindowManager.LayoutParams.FLAG_SECURE
                );
                getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
            } else {
                getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
            }
            View decor = getWindow().getDecorView();
            if (decor != null) decor.setFilterTouchesWhenObscured(enabled);
            if (webView != null) webView.setFilterTouchesWhenObscured(enabled);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                setRecentsScreenshotEnabled(!enabled);
            }
        } catch (Exception ignored) {}
    }

    private void setupDisplayMonitor() {
        try {
            displayManager = (DisplayManager) getSystemService(Context.DISPLAY_SERVICE);
            if (displayManager == null) return;
            displayListener = new DisplayManager.DisplayListener() {
                @Override public void onDisplayAdded(int displayId) { checkCaptureDisplays(); }
                @Override public void onDisplayRemoved(int displayId) { checkCaptureDisplays(); }
                @Override public void onDisplayChanged(int displayId) { checkCaptureDisplays(); }
            };
            displayManager.registerDisplayListener(displayListener, mainHandler);
            checkCaptureDisplays();
        } catch (Exception ignored) {}
    }

    private void checkCaptureDisplays() {
        boolean detected = false;
        String matchedName = "";
        try {
            if (displayManager != null) {
                List<Display> allDisplays = new ArrayList<>();
                Display[] std = displayManager.getDisplays();
                if (std != null) {
                    for (Display d : std) if (d != null) allDisplays.add(d);
                }
                Display[] pres = displayManager.getDisplays(DisplayManager.DISPLAY_CATEGORY_PRESENTATION);
                if (pres != null) {
                    for (Display d : pres) if (d != null) allDisplays.add(d);
                }
                for (Display d : allDisplays) {
                    if (d.getDisplayId() == Display.DEFAULT_DISPLAY) continue;
                    int flags = d.getFlags();
                    String name = d.getName() != null ? d.getName().toLowerCase(Locale.ROOT) : "";
                    boolean lacksSecureFlag = (flags & Display.FLAG_SECURE) == 0;
                    boolean isPresentationOrVirtual = lacksSecureFlag
                        || (flags & Display.FLAG_PRESENTATION) != 0
                        || (flags & Display.FLAG_PRIVATE) != 0
                        || name.contains("record")
                        || name.contains("virtual")
                        || name.contains("mirror")
                        || name.contains("cast")
                        || name.contains("wfd")
                        || name.contains("wifi")
                        || name.contains("scrcpy")
                        || name.contains("capture")
                        || name.contains("smart")
                        || name.contains("dex")
                        || name.contains("overlay")
                        || name.contains("miui")
                        || name.contains("oplus")
                        || name.contains("vivo");
                    if (isPresentationOrVirtual) {
                        detected = true;
                        matchedName = (d.getName() != null && !d.getName().isEmpty()) ? d.getName() : ("Display#" + d.getDisplayId());
                        break;
                    }
                }
            }
        } catch (Exception ignored) {}
        boolean prev = virtualDisplayActive;
        virtualDisplayActive = detected;
        updateNativeBlackout();
        if (detected && !prev && screenProtectionActive) {
            notifyWebSecurityEvent("Screen Recording / Casting Blocked", "Detected external/virtual capture display (" + matchedName + ") on " + Build.MANUFACTURER + " " + Build.MODEL);
        }
    }

    private void updateNativeBlackout() {
        runOnUiThread(() -> {
            if (blackoutShield == null) return;
            boolean shouldBlock = screenProtectionActive && (osRecordingActive || virtualDisplayActive);
            blackoutShield.setVisibility(shouldBlock ? View.VISIBLE : View.GONE);
            if (webView != null) {
                webView.setVisibility(shouldBlock ? View.INVISIBLE : View.VISIBLE);
            }
        });
    }

    private void flashNativeBlackout(long ms) {
        if (!screenProtectionActive) return;
        runOnUiThread(() -> {
            if (blackoutShield != null) blackoutShield.setVisibility(View.VISIBLE);
            if (webView != null) webView.setVisibility(View.INVISIBLE);
            mainHandler.removeCallbacks(clearFlashRunnable);
            mainHandler.postDelayed(clearFlashRunnable, ms);
        });
    }

    private void notifyWebSecurityEvent(String eventType, String detail) {
        if (webView == null) return;
        String t = (eventType == null ? "" : eventType).replace("\\", "\\\\").replace("'", "\\'");
        String d = (detail == null ? "" : detail).replace("\\", "\\\\").replace("'", "\\'").replace("\n", " ");
        String js = "if(window.glTriggerSecurityPinLock){window.glTriggerSecurityPinLock('" + t + "','" + d + "','CRITICAL');}else if(window.glReportSecurityEvent){window.glReportSecurityEvent('" + t + "','" + d + "','CRITICAL',{silentLocal:true,lockScreen:true});}";
        webView.post(() -> webView.evaluateJavascript(js, null));
    }

    @Override
    public void onAttachedToWindow() {
        super.onAttachedToWindow();
        applyNativeSecureFlags(screenProtectionActive);
    }

    @Override
    protected void onStart() {
        super.onStart();
        applyNativeSecureFlags(screenProtectionActive);
        registerAndroid14And15CaptureGuards();
        checkCaptureDisplays();
    }

    @Override
    protected void onResume() {
        super.onResume();
        activityResumed = true;
        // Re-assert FLAG_SECURE on every resume + 900ms heartbeat (critical for Samsung One UI / Xiaomi HyperOS / Oppo / Vivo)
        applyNativeSecureFlags(screenProtectionActive);
        checkCaptureDisplays();
        mainHandler.removeCallbacks(securityHeartbeatRunnable);
        mainHandler.postDelayed(securityHeartbeatRunnable, 900);
    }

    @Override
    protected void onPause() {
        activityResumed = false;
        mainHandler.removeCallbacks(securityHeartbeatRunnable);
        super.onPause();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            applyNativeSecureFlags(screenProtectionActive);
            checkCaptureDisplays();
            mainHandler.postDelayed(this::tryShowPendingBiometric, 90);
        }
    }

    @Override
    protected void onStop() {
        unregisterAndroid14And15CaptureGuards();
        super.onStop();
    }

    @Override
    protected void onDestroy() {
        try {
            if (displayManager != null && displayListener != null) {
                displayManager.unregisterDisplayListener(displayListener);
            }
        } catch (Exception ignored) {}
        try {
            if (btDiscoveryReceiver != null) {
                unregisterReceiver(btDiscoveryReceiver);
                btDiscoveryReceiver = null;
            }
        } catch (Exception ignored) {}
        super.onDestroy();
    }

    private void registerAndroid14And15CaptureGuards() {
        // Layer 4: Android 14+ (API 34+) Native Screenshot Capture Detection (Samsung One UI 6+, Pixel, Xiaomi, Vivo, Oppo)
        if (Build.VERSION.SDK_INT >= 34) {
            try {
                if (screenCaptureCallbackObj == null) {
                    android.app.Activity.ScreenCaptureCallback cb = () -> {
                        if (screenProtectionActive) {
                            flashNativeBlackout(180);
                            notifyWebSecurityEvent("Screenshot Blocked (Android OS)", "OS screenshot attempt blocked on " + Build.MANUFACTURER + " " + Build.MODEL);
                        }
                    };
                    screenCaptureCallbackObj = cb;
                    registerScreenCaptureCallback(getMainExecutor(), cb);
                }
            } catch (Exception ignored) {}
        }
        // Layer 5: Android 15+ (API 35+) Live Screen Recording Detection (blocks Samsung/OEM Screen Recorder live!)
        if (Build.VERSION.SDK_INT >= 35) {
            try {
                if (screenRecordingCallbackObj == null) {
                    Consumer<Integer> recCb = state -> {
                        boolean rec = (state != null && state == WindowManager.SCREEN_RECORDING_STATE_VISIBLE);
                        osRecordingActive = rec;
                        updateNativeBlackout();
                        if (rec && screenProtectionActive) {
                            notifyWebSecurityEvent("Screen Recording Blocked (Android 15)", "Live screen recording blocked on " + Build.MANUFACTURER + " " + Build.MODEL);
                        }
                    };
                    screenRecordingCallbackObj = recCb;
                    int initialState = getWindowManager().addScreenRecordingCallback(getMainExecutor(), recCb);
                    osRecordingActive = (initialState == WindowManager.SCREEN_RECORDING_STATE_VISIBLE);
                    updateNativeBlackout();
                }
            } catch (Exception ignored) {}
        }
    }

    private void unregisterAndroid14And15CaptureGuards() {
        if (Build.VERSION.SDK_INT >= 34 && screenCaptureCallbackObj != null) {
            try {
                unregisterScreenCaptureCallback((android.app.Activity.ScreenCaptureCallback) screenCaptureCallbackObj);
            } catch (Exception ignored) {}
            screenCaptureCallbackObj = null;
        }
        if (Build.VERSION.SDK_INT >= 35 && screenRecordingCallbackObj != null) {
            try {
                @SuppressWarnings("unchecked")
                Consumer<Integer> recCb = (Consumer<Integer>) screenRecordingCallbackObj;
                getWindowManager().removeScreenRecordingCallback(recCb);
            } catch (Exception ignored) {}
            screenRecordingCallbackObj = null;
        }
    }

    private void requestAppPermissions() {
        // Avoid requesting RECORD_AUDIO at cold boot because BiometricPrompt lock screen can auto-dismiss it
        // on Android 11-15 and lock it into "Don't ask again". Mic is requested cleanly on tap via GoldleafPermissions.
        List<String> req = new ArrayList<>();
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
            req.add(Manifest.permission.CAMERA);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                req.add(Manifest.permission.POST_NOTIFICATIONS);
            }
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.READ_MEDIA_IMAGES) != PackageManager.PERMISSION_GRANTED) {
                req.add(Manifest.permission.READ_MEDIA_IMAGES);
            }
        } else {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.READ_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
                req.add(Manifest.permission.READ_EXTERNAL_STORAGE);
            }
        }
        if (!req.isEmpty()) {
            ActivityCompat.requestPermissions(this, req.toArray(new String[0]), REQ_PERMS);
        }
    }

    private void dispatchMicPermResult(final boolean granted, final boolean needsSettings) {
        if (webView == null) return;
        final String js = "window.__glNativeMicCallback && window.__glNativeMicCallback(" + (granted ? "true" : "false") + ", " + (needsSettings ? "true" : "false") + ");";
        webView.post(() -> webView.evaluateJavascript(js, null));
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, @NonNull String[] permissions, @NonNull int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == 9412) {
            if (grantResults.length > 0 && grantResults[0] == android.content.pm.PackageManager.PERMISSION_GRANTED) {
                readPhoneContactsAsync();
            } else if (webView != null) {
                webView.post(() -> webView.evaluateJavascript("window.glOnAndroidContactsError && window.glOnAndroidContactsError('Contacts permission denied.');", null));
            }
            return;
        }
        if (requestCode == REQ_MIC_DIRECT) {
            boolean granted = ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
            boolean needsSettings = !granted && !ActivityCompat.shouldShowRequestPermissionRationale(this, Manifest.permission.RECORD_AUDIO);
            dispatchMicPermResult(granted, needsSettings);
            return;
        }
        if (requestCode == REQ_WEB_PERM && pendingWebPermissionRequest != null) {
            PermissionRequest pr = pendingWebPermissionRequest;
            pendingWebPermissionRequest = null;
            List<String> grantedResources = new ArrayList<>();
            boolean wantedAudio = false;
            String[] wanted = pr.getResources();
            if (wanted != null) {
                for (String r : wanted) {
                    if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r)) {
                        wantedAudio = true;
                        if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                            grantedResources.add(r);
                        }
                    } else if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r)) {
                        if (ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                            grantedResources.add(r);
                        }
                    } else {
                        grantedResources.add(r);
                    }
                }
            }
            boolean micOk = ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
            boolean needsSettings = wantedAudio && !micOk && !ActivityCompat.shouldShowRequestPermissionRationale(this, Manifest.permission.RECORD_AUDIO);
            runOnUiThread(() -> {
                try {
                    if (!grantedResources.isEmpty()) {
                        pr.grant(grantedResources.toArray(new String[0]));
                    } else {
                        pr.deny();
                    }
                } catch (Exception ignored) {}
            });
            if (wantedAudio) {
                dispatchMicPermResult(micOk, needsSettings);
            }
        }
    }

    private BluetoothAdapter getBtAdapter() {
        try {
            BluetoothManager bm = (BluetoothManager) getSystemService(Context.BLUETOOTH_SERVICE);
            if (bm != null && bm.getAdapter() != null) return bm.getAdapter();
        } catch (Exception ignored) {}
        try {
            return BluetoothAdapter.getDefaultAdapter();
        } catch (Exception ignored) {}
        return null;
    }

    private boolean hasBtConnectPerm() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            return ContextCompat.checkSelfPermission(this, Manifest.permission.BLUETOOTH_CONNECT) == PackageManager.PERMISSION_GRANTED;
        }
        return true;
    }

    private boolean hasBtScanPerm() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            return ContextCompat.checkSelfPermission(this, Manifest.permission.BLUETOOTH_SCAN) == PackageManager.PERMISSION_GRANTED;
        }
        return true;
    }

    private static String escJson(String s) {
        if (s == null) return "";
        return s.replace("\\", "\\\\").replace("\"", "\\\"").replace("\n", " ").replace("\r", " ");
    }

    private static boolean isLikelyPrinterDevice(String name, BluetoothDevice dev) {
        String n = name != null ? name.toLowerCase(Locale.ROOT) : "";
        if (n.contains("seznik") || n.contains("ld08") || n.contains("detong") || n.contains("dothan")
            || n.contains("dp2") || n.contains("dp3") || n.contains("dtp") || n.contains("weprint")
            || n.contains("newyes") || n.contains("print") || n.contains("thermal")
            || n.contains("label") || n.contains("barcode") || n.contains("pos") || n.contains("mtp")
            || n.contains("rpp") || n.contains("xp-") || n.contains("xprinter") || n.contains("rugtek")
            || n.contains("everycom") || n.contains("shreyans") || n.contains("tvs") || n.contains("tsc")
            || n.contains("goojprt") || n.contains("bixolon") || n.contains("niimbot") || n.contains("phomemo")
            || n.contains("munbyn") || n.contains("rongta") || n.contains("zebra") || n.contains("citizen")
            || n.contains("epson") || n.contains("bt-") || n.contains("pt-") || n.contains("hprt")
            || n.contains("hoin") || n.contains("sunmi") || n.contains("godex") || n.contains("argox")
            || n.contains("urovo") || n.contains("gprinter")) {
            return true;
        }
        try {
            BluetoothClass bc = dev != null ? dev.getBluetoothClass() : null;
            if (bc != null && bc.getMajorDeviceClass() == BluetoothClass.Device.Major.IMAGING) return true;
        } catch (Exception ignored) {}
        return false;
    }

    private class BluetoothBridge {
        @JavascriptInterface
        public boolean isSupported() {
            return getBtAdapter() != null;
        }

        @JavascriptInterface
        public boolean isEnabled() {
            BluetoothAdapter ad = getBtAdapter();
            return ad != null && ad.isEnabled();
        }

        @JavascriptInterface
        public boolean hasPermission() {
            return hasBtConnectPerm();
        }

        @JavascriptInterface
        public void requestPermissions() {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    ActivityCompat.requestPermissions(MainActivity.this, new String[]{
                        Manifest.permission.BLUETOOTH_CONNECT,
                        Manifest.permission.BLUETOOTH_SCAN
                    }, REQ_BT_PERMS);
                }
            });
        }

        @JavascriptInterface
        public void openBluetoothSettings() {
            runOnUiThread(() -> {
                try {
                    startActivity(new Intent(Settings.ACTION_BLUETOOTH_SETTINGS));
                } catch (Exception ignored) {}
            });
        }

        @SuppressLint("MissingPermission")
        @JavascriptInterface
        public String listDevicesJson() {
            BluetoothAdapter ad = getBtAdapter();
            if (ad == null) return "{\"ok\":false,\"error\":\"NO_ADAPTER\",\"devices\":[]}";
            if (!hasBtConnectPerm()) return "{\"ok\":false,\"error\":\"NO_PERMISSION\",\"devices\":[]}";
            if (!ad.isEnabled()) return "{\"ok\":false,\"error\":\"BT_OFF\",\"devices\":[]}";
            StringBuilder sb = new StringBuilder();
            sb.append("{\"ok\":true,\"devices\":[");
            boolean first = true;
            Map<String, Boolean> seen = new LinkedHashMap<>();
            try {
                Set<BluetoothDevice> bonded = ad.getBondedDevices();
                if (bonded != null) {
                    for (BluetoothDevice d : bonded) {
                        if (d == null || d.getAddress() == null) continue;
                        String addr = d.getAddress();
                        String nm = d.getName() != null && !d.getName().trim().isEmpty() ? d.getName().trim() : ("BT-" + addr);
                        boolean likely = isLikelyPrinterDevice(nm, d);
                        seen.put(addr, true);
                        if (!first) sb.append(",");
                        first = false;
                        sb.append("{\"name\":\"").append(escJson(nm)).append("\",\"address\":\"").append(escJson(addr))
                          .append("\",\"paired\":true,\"isPrinter\":").append(likely ? "true" : "false").append("}");
                    }
                }
            } catch (Exception ignored) {}
            synchronized (btDiscovered) {
                for (Map.Entry<String, String[]> en : btDiscovered.entrySet()) {
                    String addr = en.getKey();
                    if (seen.containsKey(addr)) continue;
                    String[] info = en.getValue();
                    if (!first) sb.append(",");
                    first = false;
                    sb.append("{\"name\":\"").append(escJson(info[0])).append("\",\"address\":\"").append(escJson(addr))
                      .append("\",\"paired\":false,\"isPrinter\":").append("1".equals(info[1]) ? "true" : "false").append("}");
                }
            }
            sb.append("]}");
            return sb.toString();
        }

        @SuppressLint("MissingPermission")
        @JavascriptInterface
        public boolean startDiscovery() {
            BluetoothAdapter ad = getBtAdapter();
            if (ad == null || !ad.isEnabled() || !hasBtConnectPerm() || !hasBtScanPerm()) {
                requestPermissions();
                return false;
            }
            runOnUiThread(() -> {
                try {
                    if (btDiscoveryReceiver == null) {
                        btDiscoveryReceiver = new BroadcastReceiver() {
                            @Override
                            public void onReceive(Context context, Intent intent) {
                                String action = intent != null ? intent.getAction() : "";
                                if (BluetoothDevice.ACTION_FOUND.equals(action)) {
                                    BluetoothDevice dev = intent.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE);
                                    if (dev != null && dev.getAddress() != null) {
                                        String nm = null;
                                        try { nm = dev.getName(); } catch (Exception ignored) {}
                                        if (nm == null || nm.trim().isEmpty()) return;
                                        boolean likely = isLikelyPrinterDevice(nm, dev);
                                        synchronized (btDiscovered) {
                                            btDiscovered.put(dev.getAddress(), new String[]{ nm.trim(), likely ? "1" : "0" });
                                        }
                                        if (webView != null) {
                                            webView.post(() -> webView.evaluateJavascript("window.__glNativeBtFound && window.__glNativeBtFound();", null));
                                        }
                                    }
                                }
                            }
                        };
                        IntentFilter f = new IntentFilter(BluetoothDevice.ACTION_FOUND);
                        f.addAction(BluetoothAdapter.ACTION_DISCOVERY_FINISHED);
                        registerReceiver(btDiscoveryReceiver, f);
                    }
                    if (ad.isDiscovering()) ad.cancelDiscovery();
                    ad.startDiscovery();
                } catch (Exception ignored) {}
            });
            return true;
        }

        @SuppressLint("MissingPermission")
        @JavascriptInterface
        public void printBase64(final String address, final String base64Data, final String callbackId) {
            new Thread(() -> {
                BluetoothSocket sock = null;
                try {
                    BluetoothAdapter ad = getBtAdapter();
                    if (ad == null) { dispatchBtResult(callbackId, false, "Bluetooth not available"); return; }
                    if (!hasBtConnectPerm()) { dispatchBtResult(callbackId, false, "Grant Nearby Devices permission"); return; }
                    if (!ad.isEnabled()) { dispatchBtResult(callbackId, false, "Turn ON Bluetooth on phone"); return; }
                    if (ad.isDiscovering()) { try { ad.cancelDiscovery(); } catch (Exception ignored) {} }
                    BluetoothDevice dev = ad.getRemoteDevice(address);
                    byte[] payload = Base64.decode(base64Data, Base64.DEFAULT);
                    try {
                        sock = dev.createRfcommSocketToServiceRecord(SPP_UUID);
                        sock.connect();
                    } catch (Exception primaryEx) {
                        if (sock != null) { try { sock.close(); } catch (Exception ignored) {} }
                        sock = dev.createInsecureRfcommSocketToServiceRecord(SPP_UUID);
                        sock.connect();
                    }
                    OutputStream os = sock.getOutputStream();
                    int chunk = 256;
                    for (int off = 0; off < payload.length; off += chunk) {
                        int len = Math.min(chunk, payload.length - off);
                        os.write(payload, off, len);
                        os.flush();
                        Thread.sleep(15);
                    }
                    Thread.sleep(260);
                    dispatchBtResult(callbackId, true, "Printed via Bluetooth SPP");
                } catch (Exception ex) {
                    dispatchBtResult(callbackId, false, ex.getMessage() != null ? ex.getMessage() : "Bluetooth print failed");
                } finally {
                    if (sock != null) { try { sock.close(); } catch (Exception ignored) {} }
                }
            }).start();
        }
    }

    private void dispatchBtResult(final String callbackId, final boolean ok, final String message) {
        if (webView == null) return;
        final String escId = (callbackId == null ? "" : callbackId).replace("\\", "\\\\").replace("'", "\\'");
        final String escMsg = (message == null ? "" : message).replace("\\", "\\\\").replace("'", "\\'").replace("\n", " ").replace("\r", " ");
        final String js = "window.__glNativeBtCallback && window.__glNativeBtCallback('" + escId + "', " + (ok ? "true" : "false") + ", '" + escMsg + "');";
        webView.post(() -> webView.evaluateJavascript(js, null));
    }

    private class SecurityBridge {
        @JavascriptInterface
        public void setScreenProtection(final boolean enabled) {
            screenProtectionActive = enabled;
            runOnUiThread(() -> {
                applyNativeSecureFlags(enabled);
                updateNativeBlackout();
            });
        }

        @JavascriptInterface
        public String getProtectionInfo() {
            return "brand=" + Build.MANUFACTURER + ";model=" + Build.MODEL + ";sdk=" + Build.VERSION.SDK_INT + ";secure=" + screenProtectionActive;
        }
    }

    private View splashOverlay;
    private boolean splashVisible = true;
    private boolean permsScheduled = false;
    private String pendingBioTitle = null;
    private String pendingBioSub = null;
    private String pendingBioCb = null;

    private void tryShowPendingBiometric() {
        if (pendingBioCb == null || splashVisible || !hasWindowFocus() || isFinishing()) return;
        String t = pendingBioTitle, sub = pendingBioSub, cb = pendingBioCb;
        pendingBioTitle = null; pendingBioSub = null; pendingBioCb = null;
        launchBiometricPromptNow(t, sub, cb);
    }

    private void launchBiometricPromptNow(final String title, final String subtitle, final String callbackId) {
        try {
            BiometricManager bm = BiometricManager.from(MainActivity.this);
            int authMask = BiometricManager.Authenticators.BIOMETRIC_STRONG | BiometricManager.Authenticators.BIOMETRIC_WEAK;
            if (bm.canAuthenticate(authMask) != BiometricManager.BIOMETRIC_SUCCESS) {
                dispatchBioResult(callbackId, false, "UNAVAILABLE");
                return;
            }
            Executor executor = ContextCompat.getMainExecutor(MainActivity.this);
            BiometricPrompt prompt = new BiometricPrompt(MainActivity.this, executor,
                new BiometricPrompt.AuthenticationCallback() {
                    @Override
                    public void onAuthenticationSucceeded(@NonNull BiometricPrompt.AuthenticationResult result) {
                        super.onAuthenticationSucceeded(result);
                        dispatchBioResult(callbackId, true, "OK");
                        scheduleDeferredPermissions();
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
                .setAllowedAuthenticators(authMask)
                .build();
            prompt.authenticate(info);
        } catch (Exception ex) {
            dispatchBioResult(callbackId, false, ex.getMessage() != null ? ex.getMessage() : "ERROR");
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
                if (!isAvailable()) {
                    dispatchBioResult(callbackId, false, getStatus());
                    return;
                }
                if (splashVisible || !hasWindowFocus()) {
                    pendingBioTitle = title;
                    pendingBioSub = subtitle;
                    pendingBioCb = callbackId;
                    mainHandler.postDelayed(() -> {
                        if (pendingBioCb != null && !splashVisible && hasWindowFocus()) {
                            tryShowPendingBiometric();
                        }
                    }, 300);
                    return;
                }
                pendingBioTitle = null; pendingBioSub = null; pendingBioCb = null;
                launchBiometricPromptNow(title, subtitle, callbackId);
            });
        }
    }

    private class PermissionsBridge {
        @JavascriptInterface
        public String getStatus() {
            boolean mic = ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
            boolean cam = ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED;
            boolean gal = Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                ? (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.READ_MEDIA_IMAGES) == PackageManager.PERMISSION_GRANTED)
                : (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.READ_EXTERNAL_STORAGE) == PackageManager.PERMISSION_GRANTED);
            boolean micNeedsSettings = !mic && micPromptedOnce && !ActivityCompat.shouldShowRequestPermissionRationale(MainActivity.this, Manifest.permission.RECORD_AUDIO);
            return "{\"apkVersion\":" + APK_VERSION_CODE
                + ",\"mic\":" + (mic ? "true" : "false")
                + ",\"camera\":" + (cam ? "true" : "false")
                + ",\"gallery\":" + (gal ? "true" : "false")
                + ",\"micNeedsSettings\":" + (micNeedsSettings ? "true" : "false") + "}";
        }

        @JavascriptInterface
        public void requestMicrophone() {
            runOnUiThread(() -> {
                if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                    dispatchMicPermResult(true, false);
                    return;
                }
                micPromptedOnce = true;
                ActivityCompat.requestPermissions(MainActivity.this, new String[]{ Manifest.permission.RECORD_AUDIO }, REQ_MIC_DIRECT);
            });
        }

        @JavascriptInterface
        public void requestAllMedia() {
            runOnUiThread(() -> {
                List<String> req = new ArrayList<>();
                if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                    micPromptedOnce = true;
                    req.add(Manifest.permission.RECORD_AUDIO);
                }
                if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
                    req.add(Manifest.permission.CAMERA);
                }
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.READ_MEDIA_IMAGES) != PackageManager.PERMISSION_GRANTED) {
                        req.add(Manifest.permission.READ_MEDIA_IMAGES);
                    }
                } else {
                    if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.READ_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
                        req.add(Manifest.permission.READ_EXTERNAL_STORAGE);
                    }
                }
                if (!req.isEmpty()) {
                    ActivityCompat.requestPermissions(MainActivity.this, req.toArray(new String[0]), REQ_MIC_DIRECT);
                } else {
                    dispatchMicPermResult(true, false);
                }
            });
        }

        @JavascriptInterface
        public void openAppSettings() {
            runOnUiThread(() -> {
                try {
                    Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                    i.setData(Uri.fromParts("package", getPackageName(), null));
                    i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(i);
                } catch (Exception ignored) {}
            });
        }
    }

    private class NotificationsBridge {
        @JavascriptInterface
        public boolean hasPermission() {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                    return false;
                }
            }
            return androidx.core.app.NotificationManagerCompat.from(MainActivity.this).areNotificationsEnabled();
        }

        @JavascriptInterface
        public void requestPermission() {
            runOnUiThread(() -> {
                try {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                        && ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                        ActivityCompat.requestPermissions(MainActivity.this, new String[]{ Manifest.permission.POST_NOTIFICATIONS }, REQ_NOTIF_PERM);
                        return;
                    }
                    if (!androidx.core.app.NotificationManagerCompat.from(MainActivity.this).areNotificationsEnabled()) {
                        openNotificationSettings();
                    }
                } catch (Exception ignored) {}
            });
        }

        @JavascriptInterface
        public void openNotificationSettings() {
            runOnUiThread(() -> {
                try {
                    Intent i;
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
                        i.putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName());
                    } else {
                        i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                        i.setData(Uri.fromParts("package", getPackageName(), null));
                    }
                    i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(i);
                } catch (Exception ignored) {}
            });
        }

        @JavascriptInterface
        public void showNotification(final String title, final String body, final String tag, final String route, final boolean critical) {
            try {
                GoldleafAlertService.postNativeNotification(MainActivity.this, title, body, tag, route, critical);
            } catch (Exception ignored) {}
        }

        @JavascriptInterface
        public void syncSessionForAlerts(final String supabaseUrl, final String anonKey, final String accessToken, final boolean isSuperAdmin, final String userEmail) {
            try {
                android.content.SharedPreferences sp = getSharedPreferences(GoldleafAlertService.PREFS_NAME, MODE_PRIVATE);
                sp.edit()
                    .putString("supabase_url", supabaseUrl == null ? "" : supabaseUrl)
                    .putString("supabase_key", anonKey == null ? "" : anonKey)
                    .putString("access_token", accessToken == null ? "" : accessToken)
                    .putBoolean("is_super_admin", isSuperAdmin)
                    .putString("user_email", userEmail == null ? "" : userEmail)
                    .apply();
                Intent svc = new Intent(MainActivity.this, GoldleafAlertService.class);
                if (isSuperAdmin && accessToken != null && !accessToken.isEmpty()) {
                    ContextCompat.startForegroundService(MainActivity.this, svc);
                } else {
                    stopService(svc);
                }
            } catch (Exception ignored) {}
        }

        @JavascriptInterface
        public void clearSessionForAlerts() {
            try {
                getSharedPreferences(GoldleafAlertService.PREFS_NAME, MODE_PRIVATE)
                    .edit()
                    .remove("access_token")
                    .putBoolean("is_super_admin", false)
                    .apply();
                stopService(new Intent(MainActivity.this, GoldleafAlertService.class));
            } catch (Exception ignored) {}
        }
    }

    private static boolean isPrivateLanIp(String ip) {
        if (ip == null) return false;
        String clean = ip.trim();
        String[] parts = clean.split("\\.");
        if (parts.length != 4) return false;
        try {
            int b0 = Integer.parseInt(parts[0]);
            int b1 = Integer.parseInt(parts[1]);
            int b2 = Integer.parseInt(parts[2]);
            int b3 = Integer.parseInt(parts[3]);
            if (b0 < 0 || b0 > 255 || b1 < 0 || b1 > 255 || b2 < 0 || b2 > 255 || b3 < 0 || b3 > 255) return false;
            if (b0 == 10) return true;
            if (b0 == 192 && b1 == 168) return true;
            if (b0 == 172 && b1 >= 16 && b1 <= 31) return true;
        } catch (Exception ignored) {}
        return false;
    }

    private static boolean probeTcpPort(String ip, int port, int timeoutMs) {
        if (!isPrivateLanIp(ip) || port < 1 || port > 65535) return false;
        Socket sock = new Socket();
        try {
            sock.connect(new InetSocketAddress(ip.trim(), port), timeoutMs);
            return sock.isConnected();
        } catch (Exception ignored) {
            return false;
        } finally {
            try { sock.close(); } catch (Exception ignored) {}
        }
    }

    private static List<String> getLocalLanSubnets() {
        List<String> prefixes = new ArrayList<>();
        try {
            Enumeration<NetworkInterface> nics = NetworkInterface.getNetworkInterfaces();
            while (nics != null && nics.hasMoreElements()) {
                NetworkInterface nic = nics.nextElement();
                if (nic == null || !nic.isUp() || nic.isLoopback()) continue;
                Enumeration<InetAddress> addrs = nic.getInetAddresses();
                while (addrs != null && addrs.hasMoreElements()) {
                    InetAddress addr = addrs.nextElement();
                    if (!(addr instanceof Inet4Address)) continue;
                    String ip = addr.getHostAddress();
                    if (!isPrivateLanIp(ip)) continue;
                    int dot = ip.lastIndexOf('.');
                    if (dot > 0) {
                        String pfx = ip.substring(0, dot);
                        if (!prefixes.contains(pfx)) prefixes.add(pfx);
                    }
                }
            }
        } catch (Exception ignored) {}
        return prefixes;
    }

    private static void sendLanRawBytes(String ip, int port, byte[] raw) throws Exception {
        if (!isPrivateLanIp(ip)) throw new IllegalArgumentException("Enter a valid private LAN / Wi-Fi IP address (e.g. 192.168.1.100).");
        if (port < 1 || port > 65535) port = 9100;
        if (raw == null || raw.length == 0) throw new IllegalArgumentException("Empty print data.");
        Socket sock = new Socket();
        try {
            sock.setTcpNoDelay(true);
            sock.setSoTimeout(8000);
            sock.connect(new InetSocketAddress(ip.trim(), port), 2200);
            OutputStream os = sock.getOutputStream();
            int chunk = 4096;
            for (int off = 0; off < raw.length; off += chunk) {
                int len = Math.min(chunk, raw.length - off);
                os.write(raw, off, len);
            }
            os.flush();
            Thread.sleep(120);
        } finally {
            try { sock.close(); } catch (Exception ignored) {}
        }
    }

    private void dispatchLanCallback(final String callbackId, final String jsonPayload) {
        if (webView == null || callbackId == null || callbackId.isEmpty()) return;
        final String escId = callbackId.replace("\\", "\\\\").replace("'", "\\'");
        final String js = "window.__glNativeLanCallback && window.__glNativeLanCallback('" + escId + "', " + jsonPayload + ");";
        webView.post(() -> webView.evaluateJavascript(js, null));
    }

    private class LanBridge {
        @JavascriptInterface
        public boolean isSupported() {
            return true;
        }

        @JavascriptInterface
        public void scanSubnetAsync(final int portArg, final String callbackId) {
            new Thread(() -> {
                int port = (portArg >= 1 && portArg <= 65535) ? portArg : 9100;
                List<String> subnets = getLocalLanSubnets();
                final List<String> foundIps = Collections.synchronizedList(new ArrayList<>());
                for (int s = 0; s < subnets.size() && s < 3; s++) {
                    final String prefix = subnets.get(s);
                    ExecutorService pool = Executors.newFixedThreadPool(48);
                    for (int h = 1; h <= 254; h++) {
                        final String candidate = prefix + "." + h;
                        pool.execute(() -> {
                            if (probeTcpPort(candidate, port, 240)) {
                                foundIps.add(candidate);
                            }
                        });
                    }
                    pool.shutdown();
                    try { pool.awaitTermination(4500, TimeUnit.MILLISECONDS); } catch (Exception ignored) {}
                }
                Collections.sort(foundIps);
                StringBuilder sb = new StringBuilder();
                sb.append("{\"ok\":true,\"lanSupport\":true,\"subnets\":[");
                for (int i = 0; i < subnets.size(); i++) {
                    if (i > 0) sb.append(",");
                    sb.append("\"").append(escJson(subnets.get(i))).append("\"");
                }
                sb.append("],\"printers\":[");
                for (int i = 0; i < foundIps.size(); i++) {
                    if (i > 0) sb.append(",");
                    String ip = foundIps.get(i);
                    String label = "LAN PRINTER (" + ip + (port != 9100 ? (":" + port) : "") + ")";
                    sb.append("{\"name\":\"").append(escJson(label))
                      .append("\",\"ip\":\"").append(escJson(ip))
                      .append("\",\"lanIp\":\"").append(escJson(ip))
                      .append("\",\"lanPort\":").append(port)
                      .append(",\"port\":\"").append(escJson(ip)).append(":").append(port)
                      .append("\",\"connectionType\":\"LAN / Wi-Fi\",\"online\":true,\"isLan\":true,\"jobCount\":0}");
                }
                sb.append("]}");
                dispatchLanCallback(callbackId, sb.toString());
            }).start();
        }

        @JavascriptInterface
        public void checkPortAsync(final String ip, final int portArg, final String callbackId) {
            new Thread(() -> {
                int port = (portArg >= 1 && portArg <= 65535) ? portArg : 9100;
                boolean on = probeTcpPort(ip, port, 650);
                String json = "{\"ok\":true,\"online\":" + (on ? "true" : "false")
                    + ",\"ip\":\"" + escJson(ip == null ? "" : ip.trim()) + "\",\"port\":" + port + "}";
                dispatchLanCallback(callbackId, json);
            }).start();
        }

        @JavascriptInterface
        public void printRawBase64Async(final String ip, final int portArg, final String base64Data, final String callbackId) {
            new Thread(() -> {
                int port = (portArg >= 1 && portArg <= 65535) ? portArg : 9100;
                try {
                    byte[] raw = Base64.decode(base64Data, Base64.DEFAULT);
                    sendLanRawBytes(ip, port, raw);
                    dispatchLanCallback(callbackId, "{\"ok\":true,\"message\":\"Printed on LAN " + escJson(ip) + ":" + port + "\"}");
                } catch (Exception ex) {
                    String err = ex.getMessage() != null ? ex.getMessage() : "LAN print failed";
                    dispatchLanCallback(callbackId, "{\"ok\":false,\"error\":\"" + escJson(err) + "\"}");
                }
            }).start();
        }

        @JavascriptInterface
        public void printTestSlipAsync(final String ip, final int portArg, final String shopName, final String callbackId) {
            new Thread(() -> {
                int port = (portArg >= 1 && portArg <= 65535) ? portArg : 9100;
                try {
                    String cleanShop = (shopName == null || shopName.trim().isEmpty()) ? "GOLDLEAF ERP" : shopName.trim();
                    String nowTxt = new SimpleDateFormat("dd-MMM-yyyy hh:mm:ss a", Locale.US).format(new Date());
                    ByteArrayOutputStream bos = new ByteArrayOutputStream();
                    bos.write(new byte[]{ 0x1B, 0x40, 0x1B, 0x61, 0x01, 0x1B, 0x45, 0x01 });
                    String body = cleanShop.toUpperCase(Locale.ROOT) + "\r\n"
                        + "DIRECT LAN / WI-FI PRINTER READY\r\n"
                        + "--------------------------------\r\n"
                        + "Endpoint : " + ip.trim() + ":" + port + "\r\n"
                        + "Time     : " + nowTxt + "\r\n"
                        + "--------------------------------\r\n\r\n\r\n\r\n";
                    bos.write(body.getBytes(StandardCharsets.US_ASCII));
                    bos.write(new byte[]{ 0x1D, 0x56, 0x42, 0x00 });
                    sendLanRawBytes(ip, port, bos.toByteArray());
                    dispatchLanCallback(callbackId, "{\"ok\":true,\"message\":\"LAN Test Slip printed on " + escJson(ip) + ":" + port + "\"}");
                } catch (Exception ex) {
                    String err = ex.getMessage() != null ? ex.getMessage() : "LAN test print failed";
                    dispatchLanCallback(callbackId, "{\"ok\":false,\"error\":\"" + escJson(err) + "\"}");
                }
            }).start();
        }
    }

    private void dispatchBioResult(final String callbackId, final boolean ok, final String message) {
        if (webView == null) return;
        final String escId = (callbackId == null ? "" : callbackId).replace("\\", "\\\\").replace("'", "\\'");
        final String escMsg = (message == null ? "" : message).replace("\\", "\\\\").replace("'", "\\'").replace("\n", " ").replace("\r", " ");
        final String js = "window.__glNativeBioCallback && window.__glNativeBioCallback('" + escId + "', " + (ok ? "true" : "false") + ", '" + escMsg + "');";
        webView.post(() -> webView.evaluateJavascript(js, null));
    }

    private void requestAndReadPhoneContacts() {
        if (androidx.core.content.ContextCompat.checkSelfPermission(this, android.Manifest.permission.READ_CONTACTS)
                != android.content.pm.PackageManager.PERMISSION_GRANTED) {
            androidx.core.app.ActivityCompat.requestPermissions(this, new String[]{ android.Manifest.permission.READ_CONTACTS }, 9412);
            return;
        }
        readPhoneContactsAsync();
    }

    private void readPhoneContactsAsync() {
        new Thread(() -> {
            try {
                java.util.LinkedHashMap<String, java.util.List<String>> byName = new java.util.LinkedHashMap<>();
                android.database.Cursor c = getContentResolver().query(
                    android.provider.ContactsContract.CommonDataKinds.Phone.CONTENT_URI,
                    new String[]{
                        android.provider.ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME,
                        android.provider.ContactsContract.CommonDataKinds.Phone.NUMBER
                    },
                    null, null,
                    android.provider.ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME + " ASC"
                );
                if (c != null) {
                    int iName = c.getColumnIndex(android.provider.ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME);
                    int iNum = c.getColumnIndex(android.provider.ContactsContract.CommonDataKinds.Phone.NUMBER);
                    while (c.moveToNext()) {
                        String name = iName >= 0 ? c.getString(iName) : "";
                        String rawNum = iNum >= 0 ? c.getString(iNum) : "";
                        if (name == null) name = "";
                        name = name.trim();
                        if (name.isEmpty() || rawNum == null) continue;
                        String digits = rawNum.replaceAll("\\D+", "");
                        if (digits.length() > 10) digits = digits.substring(digits.length() - 10);
                        if (digits.length() != 10) continue;
                        java.util.List<String> nums = byName.get(name);
                        if (nums == null) { nums = new java.util.ArrayList<>(); byName.put(name, nums); }
                        if (!nums.contains(digits)) nums.add(digits);
                    }
                    c.close();
                }
                org.json.JSONArray arr = new org.json.JSONArray();
                for (java.util.Map.Entry<String, java.util.List<String>> en : byName.entrySet()) {
                    org.json.JSONObject obj = new org.json.JSONObject();
                    obj.put("name", en.getKey());
                    obj.put("phone", en.getValue().get(0));
                    obj.put("alternatePhone", en.getValue().size() > 1 ? en.getValue().get(1) : "");
                    arr.put(obj);
                }
                final String b64 = android.util.Base64.encodeToString(arr.toString().getBytes(StandardCharsets.UTF_8), android.util.Base64.NO_WRAP);
                if (webView != null) {
                    webView.post(() -> webView.evaluateJavascript("window.glOnAndroidContactsLoaded && window.glOnAndroidContactsLoaded('" + b64 + "');", null));
                }
            } catch (Throwable ex) {
                final String msg = (ex.getMessage() != null ? ex.getMessage() : "Could not read contacts").replace("'", "");
                if (webView != null) {
                    webView.post(() -> webView.evaluateJavascript("window.glOnAndroidContactsError && window.glOnAndroidContactsError('" + msg + "');", null));
                }
            }
        }).start();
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
