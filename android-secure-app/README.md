# Goldleaf ERP — Secure Android APK (`FLAG_SECURE`)

This native Android project wraps **Goldleaf Jewellery ERP** with Android's OS-level **`FLAG_SECURE`** protection so Android itself blocks:
- All hardware screenshots (`Power + Volume Down`)
- Screen recording & screen mirroring / casting
- Recent Apps switcher preview thumbnails
- Remote WebView DevTools inspection (`setWebContentsDebuggingEnabled(false)`)

## How to Build the `.apk` (2 Minutes in Android Studio)
1. Install **Android Studio** (includes JDK 17 & Android SDK automatically).
2. Open this folder: `C:\Users\admin\.gemini\antigravity\scratch\goldleaf-android-secure`.
3. Wait for Gradle Sync, then click **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
4. Share the generated `app-debug.apk` (or signed `app-release.apk`) with your jewellery showroom clients.

> **Auto-Updating**: Because the app loads your live Goldleaf ERP web app over HTTPS, every future web update automatically appears inside the Android APK without needing to rebuild!
