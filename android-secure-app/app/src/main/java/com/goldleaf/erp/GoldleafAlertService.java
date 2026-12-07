package com.goldleaf.erp;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.graphics.Color;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import androidx.core.app.NotificationCompat;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.Set;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import org.json.JSONArray;
import org.json.JSONObject;

public class GoldleafAlertService extends Service {
    public static final String PREFS_NAME = "gl_alert_cfg";
    public static final String CHANNEL_BG_ID = "goldleaf_bg_monitor";
    public static final String CHANNEL_BREACH_ID = "goldleaf_security_breach";
    private static final int NOTIF_BG_ID = 41001;

    private ScheduledExecutorService scheduler;

    @Override
    public void onCreate() {
        super.onCreate();
        ensureChannels(this);
        Notification bg = buildBgNotification();
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                startForeground(NOTIF_BG_ID, bg, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);
            } else {
                startForeground(NOTIF_BG_ID, bg);
            }
        } catch (Exception ex) {
            stopSelf();
            return;
        }
        scheduler = Executors.newSingleThreadScheduledExecutor();
        scheduler.scheduleWithFixedDelay(this::pollAlertsSafely, 4, 15, TimeUnit.SECONDS);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        SharedPreferences sp = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        if (!sp.getBoolean("is_super_admin", false) || sp.getString("access_token", "").isEmpty()) {
            stopSelf();
            return START_NOT_STICKY;
        }
        return START_STICKY;
    }

    @Override
    public void onTimeout(int startId, int fgsType) {
        stopSelf();
    }

    @Override
    public void onDestroy() {
        if (scheduler != null) {
            scheduler.shutdownNow();
            scheduler = null;
        }
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    public static void ensureChannels(Context ctx) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        NotificationChannel bg = new NotificationChannel(
            CHANNEL_BG_ID,
            "Goldleaf Background Security Monitor",
            NotificationManager.IMPORTANCE_MIN
        );
        bg.setDescription("Keeps Goldleaf Super Admin security breach monitoring active in background");
        bg.setShowBadge(false);
        nm.createNotificationChannel(bg);

        NotificationChannel breach = new NotificationChannel(
            CHANNEL_BREACH_ID,
            "Goldleaf Security Breach & Critical Alerts",
            NotificationManager.IMPORTANCE_HIGH
        );
        breach.setDescription("Instant high-priority Android notifications when a shop triggers a security alert");
        breach.enableLights(true);
        breach.setLightColor(Color.RED);
        breach.enableVibration(true);
        breach.setVibrationPattern(new long[]{0, 260, 120, 260});
        breach.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(breach);
    }

    public static void postNativeNotification(Context ctx, String title, String body, String tag, String route, boolean critical) {
        ensureChannels(ctx);
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        Intent tapIntent = new Intent(ctx, MainActivity.class);
        tapIntent.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        if (route != null && !route.isEmpty()) tapIntent.putExtra("gl_route", route);

        int reqCode = tag != null ? Math.abs(tag.hashCode()) : (int) System.currentTimeMillis();
        PendingIntent pi = PendingIntent.getActivity(
            ctx,
            reqCode,
            tapIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        String chId = CHANNEL_BREACH_ID;
        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, chId)
            .setSmallIcon(critical ? android.R.drawable.ic_dialog_alert : android.R.drawable.ic_dialog_info)
            .setContentTitle(title != null && !title.isEmpty() ? title : "Goldleaf Security Alert")
            .setContentText(body != null ? body : "")
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body != null ? body : ""))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(critical ? NotificationCompat.CATEGORY_ALARM : NotificationCompat.CATEGORY_MESSAGE)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setColor(Color.parseColor("#DC2626"))
            .setAutoCancel(true)
            .setContentIntent(pi);

        if (critical) {
            b.setDefaults(Notification.DEFAULT_SOUND | Notification.DEFAULT_VIBRATE | Notification.DEFAULT_LIGHTS);
        }

        int nid = 42000 + (reqCode % 5000);
        nm.notify(nid, b.build());
    }

    private Notification buildBgNotification() {
        Intent tap = new Intent(this, MainActivity.class);
        tap.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        tap.putExtra("gl_route", "Audit & security");
        PendingIntent pi = PendingIntent.getActivity(
            this, 41001, tap, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        return new NotificationCompat.Builder(this, CHANNEL_BG_ID)
            .setSmallIcon(android.R.drawable.ic_lock_idle_lock)
            .setContentTitle("Goldleaf Security Monitor Active")
            .setContentText("Listening for real-time shop security breach alerts")
            .setPriority(NotificationCompat.PRIORITY_MIN)
            .setOngoing(true)
            .setContentIntent(pi)
            .build();
    }

    private void pollAlertsSafely() {
        PowerManager.WakeLock wl = null;
        try {
            SharedPreferences sp = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
            boolean isSuper = sp.getBoolean("is_super_admin", false);
            String url = sp.getString("supabase_url", "");
            String key = sp.getString("supabase_key", "");
            String tok = sp.getString("access_token", "");
            if (!isSuper || url.isEmpty() || key.isEmpty() || tok.isEmpty()) return;

            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            if (pm != null) {
                wl = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "Goldleaf:AlertPoll");
                wl.acquire(5000);
            }

            URL endpoint = new URL(url.replaceAll("/+$", "") + "/rest/v1/rpc/goldleaf_admin_list_security_alerts");
            HttpURLConnection conn = (HttpURLConnection) endpoint.openConnection();
            conn.setRequestMethod("POST");
            conn.setConnectTimeout(6000);
            conn.setReadTimeout(8000);
            conn.setDoOutput(true);
            conn.setRequestProperty("apikey", key);
            conn.setRequestProperty("Authorization", "Bearer " + tok);
            conn.setRequestProperty("Content-Type", "application/json");
            byte[] payload = "{\"p_limit\":5}".getBytes(StandardCharsets.UTF_8);
            try (OutputStream os = conn.getOutputStream()) {
                os.write(payload);
            }

            int code = conn.getResponseCode();
            if (code == 401 || code == 403) {
                sp.edit().remove("access_token").apply();
                stopSelf();
                return;
            }
            if (code < 200 || code >= 300) return;

            StringBuilder sb = new StringBuilder();
            try (BufferedReader br = new BufferedReader(new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8))) {
                String line;
                while ((line = br.readLine()) != null) sb.append(line);
            }
            conn.disconnect();

            JSONArray arr = new JSONArray(sb.toString());
            if (arr.length() == 0) return;

            String seenCsv = sp.getString("seen_alert_ids", "");
            Set<String> seen = new LinkedHashSet<>();
            if (!seenCsv.isEmpty()) {
                for (String id : seenCsv.split(",")) {
                    if (!id.trim().isEmpty()) seen.add(id.trim());
                }
            }

            boolean firstSeed = seen.isEmpty();
            for (int i = arr.length() - 1; i >= 0; i--) {
                JSONObject row = arr.optJSONObject(i);
                if (row == null) continue;
                String id = row.optString("id", "");
                if (id.isEmpty() || seen.contains(id)) continue;
                seen.add(id);
                boolean ack = row.optBoolean("acknowledged", false);
                if (!ack && !firstSeed) {
                    String ev = row.optString("event_type", "Security Breach");
                    String shop = row.optString("shop_name", "Shop");
                    String user = row.optString("user_email", "");
                    String detail = row.optString("detail", "");
                    String body = shop + (user.isEmpty() ? "" : (" (" + user + ")")) + (detail.isEmpty() ? "" : (" · " + detail));
                    postNativeNotification(this, "🚨 Goldleaf Breach: " + ev, body, "breach-" + id, "Audit & security", true);
                }
            }

            // Cap stored IDs to newest 30
            StringBuilder out = new StringBuilder();
            int skip = Math.max(0, seen.size() - 30);
            int idx = 0;
            for (String s : seen) {
                if (idx++ < skip) continue;
                if (out.length() > 0) out.append(',');
                out.append(s);
            }
            sp.edit().putString("seen_alert_ids", out.toString()).apply();
        } catch (Exception ignored) {
        } finally {
            if (wl != null && wl.isHeld()) {
                try { wl.release(); } catch (Exception ignored) {}
            }
        }
    }
}
