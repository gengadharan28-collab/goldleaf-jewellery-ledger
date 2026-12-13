package com.goldleaf.erp;

import android.accessibilityservice.AccessibilityService;
import android.os.Handler;
import android.os.Looper;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;
import java.util.List;

/**
 * Goldleaf ERP — Opt-in 1-Click WhatsApp Auto-Send Accessibility Service.
 * Only activates for 15 seconds when armed by Goldleaf ERP launching a whatsapp:// link,
 * so normal personal WhatsApp usage is never affected.
 */
public class GoldleafWaAutoSendService extends AccessibilityService {
    private static volatile long armedUntilMs = 0L;
    private static volatile long lastSentMs = 0L;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    public static void armForNextSend() {
        armedUntilMs = System.currentTimeMillis() + 15000L;
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {
        if (event == null) return;
        long now = System.currentTimeMillis();
        if (now > armedUntilMs || (now - lastSentMs) < 1800L) return;

        CharSequence pkgCs = event.getPackageName();
        String pkg = pkgCs != null ? pkgCs.toString() : "";
        if (!"com.whatsapp".equals(pkg) && !"com.whatsapp.w4b".equals(pkg)) return;

        AccessibilityNodeInfo root = getRootInActiveWindow();
        if (root == null) return;

        try {
            AccessibilityNodeInfo sendBtn = findSendButton(root, pkg);
            if (sendBtn != null && sendBtn.isEnabled()) {
                armedUntilMs = 0L;
                lastSentMs = now;
                sendBtn.performAction(AccessibilityNodeInfo.ACTION_CLICK);
                // Return to Goldleaf ERP so visibilitychange auto-launches next recipient
                mainHandler.postDelayed(() -> performGlobalAction(GLOBAL_ACTION_BACK), 650L);
                mainHandler.postDelayed(() -> performGlobalAction(GLOBAL_ACTION_BACK), 1150L);
            }
        } catch (Throwable ignored) {
        } finally {
            try { root.recycle(); } catch (Throwable ignored) {}
        }
    }

    private AccessibilityNodeInfo findSendButton(AccessibilityNodeInfo root, String pkg) {
        String[] ids = new String[] { pkg + ":id/send", "com.whatsapp:id/send", "com.whatsapp.w4b:id/send" };
        for (String id : ids) {
            List<AccessibilityNodeInfo> nodes = root.findAccessibilityNodeInfosByViewId(id);
            if (nodes != null && !nodes.isEmpty()) return nodes.get(0);
        }
        List<AccessibilityNodeInfo> byText = root.findAccessibilityNodeInfosByText("Send");
        if (byText != null) {
            for (AccessibilityNodeInfo n : byText) {
                if (n != null && n.isClickable()) return n;
            }
        }
        return null;
    }

    @Override
    public void onInterrupt() {}
}
