// Authoritative Goldleaf Software Update Engine & Release Center (v2.13.0)
(function () {
  const CURRENT_VERSION = '2.39.64';
  const CURRENT_BUILD = 'goldleaf-shell-v2775';
  const CURRENT_DATE = '13 Dec 2026';
  const APK_UPDATE_URL = 'https://github.com/gengadharan28-collab/goldleaf-jewellery-ledger/raw/main/Goldleaf-ERP-v14.apk';

  function getInstalledApkCode() {
    try {
      const ua = navigator.userAgent || '';
      const m = ua.match(/GoldleafAPK\/(\d+)/i);
      const raw = Number(window.GoldleafSecurity?.getAppVersionCode?.() || (m ? parseInt(m[1], 10) : 0) || ((/; wv\)/i.test(ua) && /Android/i.test(ua)) ? 1 : 0));
      if (window.GoldleafContacts) return Math.max(14, raw);
      if (window.GoldleafWaAutoSend) return Math.max(13, raw);
      return raw;
    } catch (_) {}
    return 0;
  }

  function isApkUpdateNeeded() {
    // Only prompt a native APK shell download if no web ERP update is pending AND remote apkVersionCode is explicitly newer.
    // Never let native APK download hijack or block in-app web ERP updates (v2.38.x)!
    const installed = getInstalledApkCode();
    if (!installed) return false;
    const remoteCode = Number(updateState.remoteRelease?.apkVersionCode || 0);
    return remoteCode > installed;
  }

  window.glCheckAppUpdateStatus = async function () {
    const box = document.getElementById('glAppUpdateVerifyBox');
    if (box) {
      box.style.display = 'block';
      box.innerHTML = '<span style="color:#0f4c32;font-weight:700">⏳ Checking live server version &amp; APK build…</span>';
    }
    try {
      const resp = await fetch('./version.json?t=' + Date.now(), { cache: 'no-store' });
      const remote = await resp.json();
      updateState.remoteRelease = remote;
      const ua = navigator.userAgent || '';
      const isAndroidApk = !!(window.GoldleafSecurity || window.GoldleafBluetooth || /GoldleafAndroid/i.test(ua));
      const isMobile = /Android|iPhone|iPad/i.test(ua);
      const platform = isAndroidApk ? 'Android App (APK)' : (window.matchMedia?.('(display-mode: standalone)').matches ? (isMobile ? 'Mobile App' : 'Windows Desktop App') : (isMobile ? 'Mobile Browser' : 'Web Browser'));
      const webUpToDate = !remote.version || compareVersions(remote.version, CURRENT_VERSION) <= 0;
      const rawApkCode = Number(window.GoldleafSecurity?.getAppVersionCode?.() || (ua.match(/GoldleafAPK\/(\d+)/i)?.[1]) || 0);
      const localApkCode = window.GoldleafWaAutoSend ? Math.max(13, rawApkCode) : rawApkCode;
      const remoteApkCode = Number(remote.apkVersionCode || 14);
      const apkIsLatest = isAndroidApk && (localApkCode >= remoteApkCode);
      const apkBadge = isAndroidApk
        ? (apkIsLatest
            ? '<span style="display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:999px;background:#dcfce7;color:#166534;font-size:11px;font-weight:800">✓ Latest (v' + localApkCode + ')</span>'
            : '<span style="display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:999px;background:#fef3c7;color:#92400e;font-size:11px;font-weight:800">↑ Update v' + (localApkCode || 12) + ' → v' + remoteApkCode + '</span>')
        : '<span style="display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:999px;background:#f1f5f9;color:#475569;font-size:11px;font-weight:700">Server APK v' + remoteApkCode + '</span>';
      const webBadge = webUpToDate
        ? '<span style="display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:999px;background:#dcfce7;color:#166534;font-size:11px;font-weight:800">✓ Up to Date (v' + esc(CURRENT_VERSION) + ')</span>'
        : '<span style="display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:999px;background:#fef3c7;color:#92400e;font-size:11px;font-weight:800">↑ v' + esc(remote.version) + ' Ready</span>';
      if (box) {
        box.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:7px;padding-bottom:5px;border-bottom:1px solid #e2ddd2">'
          + '<b style="font-size:12px;color:#0f4c32">🛡️ Live App Verification</b>'
          + '<span style="font-size:10.5px;color:#64748b">Checked ' + new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) + ' <button type="button" onclick="this.closest(\'#glAppUpdateVerifyBox\').style.display=\'none\'" style="margin-left:6px;border:none;background:none;color:#64748b;cursor:pointer;font-weight:800">✕</button></span></div>'
          + '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:7px">'
          + '<div style="padding:7px 9px;border-radius:8px;background:#fff;border:1px solid #e4ddd0;display:flex;justify-content:space-between;align-items:center;gap:6px"><span style="font-size:10.5px;font-weight:700;color:#64748b">Platform</span><b style="font-size:11.5px;color:#0f4c32">' + esc(platform) + '</b></div>'
          + '<div style="padding:7px 9px;border-radius:8px;background:#fff;border:1px solid #e4ddd0;display:flex;justify-content:space-between;align-items:center;gap:6px"><span style="font-size:10.5px;font-weight:700;color:#64748b">Software</span>' + webBadge + '</div>'
          + '<div style="padding:7px 9px;border-radius:8px;background:#fff;border:1px solid #e4ddd0;display:flex;justify-content:space-between;align-items:center;gap:6px"><span style="font-size:10.5px;font-weight:700;color:#64748b">Android APK</span>' + apkBadge + '</div>'
          + '</div>';
      }
      if (typeof window.say === 'function') window.say(webUpToDate ? ('✅ App is up to date (v' + CURRENT_VERSION + ').') : ('⚠️ New update v' + remote.version + ' available — tap Force Refresh App.'));
    } catch (err) {
      if (box) box.innerHTML = '<span style="color:#b91c1c;font-weight:700">✕ Could not reach server (check internet connection).</span>';
    }
  };

  window.glDownloadApkUpdate = function () {
    // Use github.com raw URL + top-level location navigation (NO target=_blank, NO a.download)
    // so BOTH Android APK v1 and v2 WebViewClient.shouldOverrideUrlLoading immediately fire Intent.ACTION_VIEW -> Chrome download!
    const baseUrl = updateState.remoteRelease?.apkUrl || APK_UPDATE_URL;
    const url = baseUrl.includes('?') ? baseUrl : (baseUrl + '?v=' + encodeURIComponent(updateState.remoteRelease?.apkVersion || CURRENT_VERSION));
    const isAndroidWebView = /GoldleafAPK\/|; wv\)/i.test(navigator.userAgent || '');
    if (typeof window.say === 'function') {
      window.say('Opening download for Goldleaf Secure Android App v11… Tap the downloaded APK to update in-place.');
    }
    if (isAndroidWebView) {
      window.location.href = url;
      return;
    }
    try {
      const a = document.createElement('a');
      a.href = url;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => a.remove(), 500);
    } catch (_) {
      window.location.href = url;
    }
  };

  window.GOLDLEAF_VERSION = CURRENT_VERSION;
  window.GL_APP_VERSION = CURRENT_VERSION;
  window.GL_BUILD_ID = CURRENT_BUILD;
  window.GL_RELEASE_DATE = CURRENT_DATE;
  window.glPendingWorker = null;
  window.glUpdateAvailable = false;
  try { localStorage.setItem('gl_last_promoted_version', CURRENT_VERSION); } catch (_) {}

  const GL_RELEASES = [
    {
      version: '2.39.25',
      date: '12 Dec 2026',
      category: 'Platform & Print',
      title: 'Floating Flyout Nav · WhatsApp Auto-Send · Tag Size Preview & Customer CSV',
      notes: [
        'Applied Floating Flyout Card navigation across Stock & Tagging, Accounts, and Reports with full Tamil dropdown translations.',
        'Fixed Tag Format Designer live Size (Sz) reflection, fixed QR/text overlap with 1-click Fix Overlap, Safe Margin guide, 1x-3x Zoom, and live stock tag stepper.',
        'Added Customer Register Format CSV download & bulk upload, Top-Bar Tag search + auto-unselect after print, and Print Helper v2.39.25 Bluetooth COM fix.'
      ]
    },
    {
      version: '2.39.17',
      date: '08 Dec 2026',
      tag: 'Current',
      category: 'Instant PIN Unlock & Versioned Apps',
      title: 'PIN auto-opens instantly with no reveal eye + Goldleaf-ERP-v12.apk / Goldleaf-ERP-Windows-v12.exe',
      notes: ['PIN screens on all platforms unlock automatically as soon as the correct PIN is typed, with no password reveal eye icon.','Android and Windows downloads are now named with version v11.']
    },
    {
      version: '2.39.16',
      date: '08 Dec 2026',
      tag: 'Previous',
      category: 'Clean Secure App Launch & Single-Tab WhatsApp Studio',
      title: 'Minimal Secure App Open / Download UI + Shop Outgoing WhatsApp Sender Manager + Single-Tab Zero-Reload WhatsApp Dispatch',
      notes: [
        'Streamlined web Secure App prompts across Windows, Android, macOS, and Linux to show only clean Open Installed App and Download Secure App buttons with zero technical details.',
        'Added Shop Outgoing WhatsApp Sender Number & QR Device Link manager plus built-in Single-Tab Zero-Reload WhatsApp Web dispatch.'
      ]
    },
    {
      version: '2.39.15',
      date: '08 Dec 2026',
      tag: 'Previous',
      category: 'Universal Cross-OS Hardware Anti-Recording & Shop WhatsApp Sender Manager',
      title: 'Windows DWM WDA_MONITOR Secure .exe + macOS Quartz .app + Linux Shield + Browser/PWA Gate + Shop Outgoing WhatsApp Sender Number & QR Link',
      notes: [
        'Shipped native Goldleaf-ERP-Secure-Windows.exe enforcing Windows Kernel SetWindowDisplayAffinity(WDA_MONITOR) + 30+ Local Recorder Watchdog so Windows Snipping Tool (Video & Snip), OBS, Xbox Game Bar, ShareX, Zoom & AnyDesk record 100% pure black screen.',
        'Shipped Goldleaf-ERP-Secure-macOS.zip (Quartz NSWindowSharingNone) and Goldleaf-ERP-Secure-Linux.sh, upgraded Web Install App across all OSes, and enforced Universal Browser & Web-Installed PWA Shield Gate whenever Screen Protection is ON.',
        'Added Section 1 (Shop Outgoing WhatsApp Sender Number & Device Link) in Settings -> WhatsApp Integration with Primary & Secondary counter numbers, active sender switcher, 1-click WhatsApp Web QR / Desktop App connection, self-test verification & {senderPhone} template tag.'
      ]
    },
    {
      version: '2.39.13',
      date: '08 Dec 2026',
      tag: 'Previous',
      category: 'Lightning WhatsApp PDF & Message Format Studio',
      title: 'Zero-CDN Native Binary PDF Engine (<120ms) + 0ms Message Dispatch + Editable WhatsApp Format Studio with 17 Presets',
      notes: [
        'Replaced external html2pdf CDN & multi-MB PNG encoding with an instant local binary JPEG-to-PDF 1.4 muxer, warm render frame & speculative background PDF pre-building (~60–120ms, ~80 KB PDF).',
        'Added 0ms synchronous WhatsApp verification modal, warm single-tab WhatsApp Web reuse, native WhatsApp Desktop/Phone App (whatsapp://) fast launch & 1-click Quotation send modes.',
        'Added interactive WhatsApp Message Format Designer under Settings -> WhatsApp Integration across 4 tabs (4-Digit Verification, Estimation/Quotation, Sales Bill, Chit) with 17 preset formats, tag chips & real-time green WhatsApp bubble preview.'
      ]
    },
    {
      version: '2.39.12',
      date: '08 Dec 2026',
      tag: 'Previous',
      category: 'Per-Shop WhatsApp Module & Estimation Integration',
      title: 'Super Admin Per-Shop WhatsApp Module Control + Settings Integration + Estimation/Sales/Chit WhatsApp Action Sync',
      notes: [
        'Added a dedicated opt-in WhatsApp Module toggle in Super Admin -> Shops & access & Create Shop so WhatsApp icons and Settings appear strictly for shops granted WhatsApp access.',
        'Added Settings -> Print & Messages -> WhatsApp Integration form (Meta Cloud API / Sender Webhook + Zero-Setup WhatsApp Web pre-filled mode + 4-digit check preview).',
        'Upgraded Estimation/Quotation Customer, Action Bar, Modal Slip & History WhatsApp buttons to handle 4-digit customer mobile verification, missing-phone quick entry, SMS/Letter & PDF link/download fallback cleanly.'
      ]
    },
    {
      version: '2.39.11',
      date: '08 Dec 2026',
      tag: 'Previous',
      category: 'Security PIN Lock, Built-in OTP & South India Bill Formats',
      title: 'Instant PIN Lockscreen on Capture + Single-Admin AI Shield + Built-in App OTP + Designer Top Toasts + South India A4/A5/POS Presets',
      notes: [
        'Replaced local screenshot alert popups with immediate 0ms PIN Lockscreen locking across Web, PWA, and Android APK v10, plus complete Single-Admin AI Agent & automation shield.',
        'Fixed Built-in In-App OTP Master Toggle & action rules under OTP & Security and OTP Approvals & History so Sales Bill Edit, Tag Edit, Chit Edit, Chit Settlement, Discount/Zero VA/Credit/Branch OTPs fire reliably.',
        'Upgraded top toast notifications across Desktop & Mobile with designer glass/champagne styling and smooth auto-fade.',
        'Added all 7 print-safe South India A4 (Royal Heritage Type 1, Wide Ledger Type 2, Boutique Type 3) & A5 (Full-Page Royal Heritage Portrait, Express Slip, Town Wide, Pre-Printed Voucher) formats with Logo/Header/QR uploads, pre-printed header gap, Rate/PAN/HMK/HSN toggles & unified A4/A5/POS/Quotation dropdown in Format Designer.'
      ]
    },
    {
      version: '2.39.10',
      date: '08 Dec 2026',
      tag: 'Previous',
      category: 'PIN Screen Goldleaf Branding',
      title: 'Goldleaf Crest Logo & Platform Brand Header on Screen Lock PIN Page',
      notes: [
        'Replaced the padlock emoji and shop/admin name on the Screen Lock PIN overlay and Set/Change PIN modals with the royal Goldleaf crest logo and GOLDLEAF JEWELLERY ERP brand banner across all platform roles (Super Admin, Shop Admin, Staff & Mobile APK).'
      ]
    },
    {
      version: '2.39.09',
      date: '08 Dec 2026',
      tag: 'Previous',
      category: 'Super Admin UX & Quotation History Colors',
      title: 'Professional Vector Icons & Compact Super Admin Alignment + Color-Coded Collected / Balance Due / Excess & Detailed Quotation Dropdown',
      notes: [
        'Replaced all Super Admin sidebar, workbar, KPI card, accordion, profile modal, and action glyphs with unified stroke SVG icons, clickable Dashboard KPI drill-downs, quick status filter chips, and uniform compact 35px entry field alignment.',
        'Added distinct color coding in Quotation History and Estimation summary tiles for Collected (Emerald), Balance Due (Crimson), and Excess (Indigo), plus an itemized Total breakdown inside the + Quotation History dropdown.'
      ]
    },
    {
      version: '2.39.08',
      date: '07 Dec 2026',
      tag: 'Previous',
      category: 'Platform & Security',
      title: 'Platform-Wide Zero Refresh Auto-Update, High Alert + Per-Admin Screen Protection, Per-Shop Update Control, Software Sales Suite & Android APK v9 Breach Push Alerts',
      notes: [
        'Frozen automatic updates on browser Refresh across Shop ERP, Admin & Super Admin: passive polls only read version.json without calling reg.update(), super-admin.html is cached cleanly, and per-shop Software Updates OFF hides & blocks updates for disabled shops.',
        'Added High Alert Master Screen Protection + per-admin/shop default-ON Screen Protection toggles, Software Sales Lite preset / Lock Sales Delete / Trial Watermark / Daily Offer Image Popup, Quotation Return Collected-vs-Bill share cap, and Android Notification Bar + 15s background Breach Alert service (APK v9).'
      ]
    },
    {
      version: '2.39.07',
      date: '07 Dec 2026',
      tag: 'Previous',
      category: '1-Click Customer Quotation Auto-Expand for Return',
      title: 'Auto-Expanded Single Customer Quotation Items in Quotation Return + Guided Step 1 Customer Focus Button',
      notes: [
        'When a Step 1 customer has 1 previous saved quotation, opening ↩ Q.Return now automatically expands its original items ready for 1-tap return without an extra card click.',
        'When Step 1 customer is left blank, added a 1-click "↑ Select Customer in Step 1" button inside Quotation Return so staff never accidentally browses unrelated customers\' bills.'
      ]
    },
    {
      version: '2.39.06',
      date: '07 Dec 2026',
      tag: 'Previous',
      category: 'Strict Customer-Scoped Quotation Return Picker',
      title: 'Scoped Quotation Return Strictly to the Selected Step 1 Customer (Zero Cross-Customer Leakage)',
      notes: [
        'Quotation Return now strictly filters both the picker cards and dropdown to only the customer selected or typed in Step 1 (matching customer ID, 10-digit mobile/phone, or exact non-conflicting name), displaying all of that customer\'s past quotations without an 8-card cap.',
        'Eliminated unrelated other-customer quotations when a customer has 0 previous quotations or when Step 1 is blank, and added a 1-click self-edit Return button when viewing that customer\'s only saved quotation.'
      ]
    },
    {
      version: '2.39.05',
      date: '07 Dec 2026',
      tag: 'Previous',
      category: 'Manual Update Control & Zero Auto-Update on Screen Refresh',
      title: 'Prevented Automatic Updates on Screen Refresh + Added Update Now / Update Later Prompt That Hides Top-Bar Indicator on Defer',
      notes: [
        'Locked the Service Worker to strict cache-first waiting mode so hitting browser Refresh (F5 / Reload) keeps users cleanly on their active version without silently pulling or activating newer releases.',
        'Changed the top-bar Update pill and Update Center install button to always open the Update Now / Update Later dialog instead of updating on a single click; selecting Update Later stays on the current version and hides the top-bar Update indicator across reloads.'
      ]
    },
    {
      version: '2.39.04',
      date: '07 Dec 2026',
      tag: 'Previous',
      category: 'Tag Label Alignment Fix & Quotation Return Card Layout Polish',
      title: 'Fixed Product Name Left-Alignment Under QR/Barcode on Portrait/Multi-Column Tags & Fixed Quotation Return Drawer Card Overlap',
      notes: [
        'Fixed Portrait and multi-column barcode/QR tag rendering so short and long product names (such as SALANGAI, 3MUTHU, and Metti Sample) start flush directly below the QR/Tag Code left edge across existing saved layouts, Free Drag, and Auto layouts.',
        'Fixed Quotation Return picker card flex-shrinking/overlap and typography overrides inside Estimation Step 3, restoring crisp 3-line cards and high-contrast Find button styling across desktop and mobile.'
      ]
    },
    {
      version: '2.39.03',
      date: '07 Dec 2026',
      tag: 'Previous',
      category: 'Zero-Typing Visual Quotation Return Picker & 1-Click History Return',
      title: 'Upgraded Quotation Return with Clickable Quotation Cards, Auto Customer Filter, Today/7-Day Chips, Live Multi-Field Search, QR Scan & History Row ↩ Shortcut',
      notes: [
        'Eliminated the need to look up or type Quotation Numbers (Q-...) in Quotation Return: opening ↩ Q.Return immediately displays clickable recent Quotation cards with Customer name, Mobile, Quote #, Item names/weights/tags, Amount, Date, and Partial/Returned status badges.',
        'Added automatic Step 1 Customer filtering, 1-tap Today / 7 Days / All filter chips, instant multi-field search (Customer, Mobile, Product, Tag Code, HUID, or Quote #), Tag/Quote QR scanner trigger, and a 1-click ↩ Return button directly on every Quotation History row.'
      ]
    },
    {
      version: '2.39.02',
      date: '07 Dec 2026',
      tag: 'Previous',
      category: 'Dedicated Quotation Return (JewelGrow GST Model) + Full Sales Return End-to-End Audit',
      title: 'Added Dedicated Quotation Return Inside Estimation/Quotation (Separate from Sales Return) + Complete Sales Return Workflow & GSTR/Accounts Audit',
      notes: [
        'Added dedicated Quotation Return drawer inside Estimation Step 3 (↩ Q.Return): lookup by Quotation No or picker, inspect all original quotation items with Taxable + CGST/SGST breakdown, choose full or partial weight return with per-row GST inclusion toggle matching JewelGrow, block double-returns, persist across multi-tab switch and Convert to Sales Bill, and print cleanly on 80mm Options A/B/C/D & Modal View.',
        'Kept Sales Return inside Sales Entry strictly for Sales Bills and completed full end-to-end audit fixes: Quick Bill No lookup, auto-syncing GST reversal flag with source bill (GST ON vs No-GST), staged multi-row double-return prevention, IGST/CGST/SGST accuracy in GSTR1/HSN Return reports, and Quotation Return tracking in Estimation Register.'
      ]
    },
    {
      version: '2.39.01',
      date: '07 Dec 2026',
      tag: 'Previous',
      category: '80mm Quotation Option D (Exact Estimation History Modal View · 13px Crisp Regular) Preset in POS Bill Designer & Print Templates',
      title: 'Added Quotation Option D (Modal View · 13px Crisp Regular) as 4th 80mm Preset Across POS Bill Designer, Print Templates & Direct Thermal Print',
      notes: [
        'Added Quotation Option D (Modal View · 13px) alongside Options A, B (+1), and C (+2) in POS Bill Designer and Settings -> Print & PDF Templates with 1-click activation.',
        'Reproduces the classic Estimation History Eye Icon Modal View slip 100% identically: crisp 400 regular weight with 0.16px stroke, left-aligned 6-column CSS grid (GROSS / LESS / NET / WST / RATE | MC) and 13px body proportions across Preview, Browser Print and Citizen CT-D150 Direct Print.'
      ]
    },
    {
      version: '2.39.00',
      date: '07 Dec 2026',
      tag: 'Previous',
      category: 'Product/Tag Advanced Toggle Wiring & Format Designer Sync + Products Master 100% JewelGrow End-to-End Parity',
      title: 'Full Product & Tag Advanced Toggle Integration with Print & Label Format Designer, Plus Complete Products Master End-to-End Parity',
      notes: [
        'Wired all Product Advanced Behaviour, Sales Hide, Print Hide, Rate Add (% / Rs), Min Rate/Touch/MC, Sales Max Less, HUID Mandatory, Zero Value, Repair Product & Diamond Pcs switches end-to-end across Tag Label Printing, Bill/Quotation Printing, Sales Entry, Estimation and Tagging.',
        'Synced Print & Label Format Designer (Tag Designer + Bill Designer + Print & PDF Templates) with new Stone Chg, Other Charges, Value Added (VA), Model Name and Respect Product Advanced Print-Hide Flags switches, preserving exact 80mm Option A/B/C 6-column equal spacing.',
        'Upgraded Products Master (Product Group, Product, Model) to 100% JewelGrow parity: duplicate-name & circular-parent guards, rename cascades across Groups/Products/Models/Tags/Cost Structures, Prev/Next/Create/Edit/Delete detail views, and live duplicate-toggle syncing.'
      ]
    },
    {
      version: '2.38.93',
      date: '07 Dec 2026',
      tag: 'Previous',
      category: 'Zero-Clip 72mm/80mm Option A Print (LAN/USB/BT), Tagging Size Dropdown & Quick Size Matrix (5-12) + Full Gold/Silver Hierarchy PDF',
      title: 'Fixed Zero-Clip Full-Width 72mm/80mm Option A Print Across LAN/USB/Bluetooth, Added Tagging Size Dropdown + Quick Size Matrix (5-12 & Chains) & Expanded Step-by-Step PDF Manual',
      notes: [
        'Eliminated 12px horizontal padding clipping inside 80mm Option A receipt rasterization and locked 80mm routing so LAN, USB, Bluetooth and Browser prints render 100% edge-to-edge 72mm printable width with zero right-side cutting and no Print Helper update required.',
        'Added smart Product Size dropdown (auto-loading Kolusu sizes 5, 5.5 ... 12 and Chain sizes 16–30 in from Product Group) plus a 1-click Quick Size Matrix in Tagging to enter 20–50 pieces of a single size or multiple sizes instantly.',
        'Expanded the Step-by-Step PDF Manual (Page 8 / Step 7) with complete Gold Chains (Kerala Chain, Machine Chain + sizes) and Silver Kolusu (Bombay Kolusu, Kal Kolusu + sizes 5 to 12) hierarchy and bulk size-wise entry workflows.'
      ]
    },
    {
      version: '2.38.92',
      date: '07 Dec 2026',
      tag: 'Previous',
      category: '1:1 80mm Option A Preview & All-Brand Print, Universal Staff+Admin Board Rate Sync & Silver Kolusu PDF Guide',
      title: 'Fixed 348px 1:1 Option A Preview in Print & PDF Templates + Bill Designer, Universal All-Brand 80mm Print, Staff+Admin Real-Time Board Rate Sync & Silver Kolusu Manual Guidance',
      notes: [
        'Locked 348px Option A 80mm slip geometry across Quotation History Eye Icon Modal View, Print & PDF Templates Preview, POS Bill Designer and Universal All-Brand 80mm Thermal Printers (Citizen, Epson, Rugtek, Everycom, TVSE, Xprinter, Browser Print) with zero shrinking.',
        'Enabled universal Board Rate updates across Admin, Staff and all shop logins (Top Bar Quick Rate Modal + Rate Book) with immediate Cloud shopRates sync and live top-bar refresh across every open laptop, desktop and Android APK.',
        'Completed Sample C (Silver Kolusu / Multi-Piece Single Barcode Partial Sales) written step-by-step guidance across Product Master, Model, Cost Structure, Purchase and Tagging in the Step-by-Step PDF User Manual.'
      ]
    },
    {
      version: '2.38.91',
      date: '07 Dec 2026',
      tag: 'Previous',
      category: 'Locked 80mm Option A Parity, Separate Desktop vs Mobile/APK Fonts (Sticky Preview + Step 3), Head Office Dashboard & Full Purchase/PDF',
      title: '1:1 Locked 80mm Option A Across Modal + POS Designer + Print, Independent Desktop vs Mobile/APK Fonts with Sticky Preview & Step 3 Sliders, Head Office All-Branch Dashboard & Full-Page Purchase/PDF',
      notes: [
        'Locked the confirmed Option A 80mm Quotation format 1:1 across Eye Icon Modal View, POS Bill Designer (80mm POS) and Direct Thermal Print (immune to A4/A5 CSS & Photo Match), and isolated Bluetooth Tag Label printers (e.g. LD0801 / Seznik) strictly to Tag Labels.',
        'Separated Desktop vs Mobile / Android APK font & size settings per device (available to all downloaded APK users for their own screen), pinned the Live Software Preview sticky at the top while scrolling, and added dedicated Step 3 (Old Gold, Return, Chit, Paid & Discount) button & field size sliders.',
        'Built a comprehensive Head Office · All Branches Dashboard (Overview, Branches Scorecard, Received Amount Payment Matrix & Analytics) and fixed full-page Purchase Entry scrolling + uncropped A4 Step-by-Step PDF Manual screenshots.'
      ]
    },
    {
      version: '2.38.90',
      date: '07 Dec 2026',
      tag: 'Previous',
      category: 'Step-by-Step Illustrated Tamil + English PDF Guide, 4-Card Product/Model/Cost-Structure Bar & Sample Slabs',
      title: 'Added Illustrated Step-by-Step PDF User Manual (Product, Model, Code, Cost Structure, Settings & Purchase) + 4-Card Workflow Bar',
      notes: [
        'Generated and embedded a complete bilingual (தமிழ் + English) A4 PDF User Guide with live screenshots and filled sample entries covering Settings & Rate Book, Product Group, Product Master & SKU, Model & Code, Cost Structure Weight Slabs, Supplier & Purchase Inward Entry, and Lot -> Tag -> Estimation.',
        'Added 4. Cost Structure directly into the Products top workflow bar alongside 1-click Download Step-by-Step PDF Guide buttons and seeded matching sample Model (MDL-DR101) & Cost Structure weight slabs.'
      ]
    },
    {
      version: '2.38.89',
      date: '07 Dec 2026',
      tag: 'Previous',
      category: 'Tag Scanner & Load Bar, Lot-to-Tag Auto-Fill, Tag Edit Sync, Diamond Ring Sample & Photo-to-Format Designer',
      title: 'Restored Tag Scanner + Load Tag Bar, Full Lot Auto-Load, Tag Edit Persistence, Sample Diamond Ring Workflow & Upload Sample Photo for Bills & Barcode Labels',
      notes: [
        'Restored the embedded QR/Barcode Scanner icon + ＋ Load Tag button in Estimation Tag Entry (fixing scanner icon overwrite), auto-populated all Ornament, Product Group, Product, Purity, Live Rate, Wastage, MC, HUID & Diamond/Stone fields when clicking any Lot, fixed edited tags (e.g. GL-0003) reverting to old weights on Save Tag Batch, and seeded an end-to-end 18K Certified Diamond Ring Purchase -> Lot -> Tag -> Sample Estimation.',
        'Added Upload Existing Bill Photo (Option C) in Bill Format Designer and Match Existing Barcode / Tag Photo in Tag Label Designer — automatically detecting paper/label dimensions, 1-Up/2-Up/Rat-Tail layout, QR/1D placement, table borders, header alignment & brand color, with Side-by-Side and Ghost Trace Overlay live preview.'
      ]
    },
    {
      version: '2.38.88',
      date: '07 Dec 2026',
      tag: 'Previous',
      category: 'Test 1 Row == Print Selected QR Parity, Super Admin Format Designer Gate, Defaults Hub & True A4/A5 Logo/Header Drag',
      title: '100% Identical Test 1 Row & Print Selected QR (2/4/N) Alignment + Super Admin Format Gate, Permanent Presets & True A4/A5 Logo/Header Drag',
      notes: [
        'Unified Stock & Tagging Print Selected QR (2/4/N), Single Print, Save & Print Tag, and Format Designer Test 1 Row into glDispatchTagPrintItems across all 4 channels (Bluetooth, USB, LAN, Wi-Fi), locked template font-slot sizing for Silver/non-HUID tags, stabilized 2-Up head crop centering, and preserved exact selection order for multi-row batching.',
        'Added Super Admin module switch for Print & Label Format Designer while preserving saved Tag/Bill formats permanently even when access is turned off, isolated Format Designer from global Fonts/Sizes/Colours, compacted the Settings left rail with 1-click collapse, added true A4/A5/POS live preview with draggable Logo & Full Header Banner upload, and added Settings -> Defaults (GST, Billing & Entry).'
      ]
    },
    {
      version: '2.38.87',
      date: '07 Dec 2026',
      tag: 'Previous',
      category: 'Universal All-Brand Bluetooth Label Engine, APK Theme Sync, Full Font Sizing & Super Admin Gate',
      title: 'Universal 5-Protocol Bluetooth Label Compatibility Across All Printer Brands & Label Sizes + APK Theme Sync & Super Admin Gate',
      notes: [
        'Added 0 Slit (0.2mm) quick pill & touching-sticker auto-fit tip in Tag Designer so kiss-cut 2-Up rolls print Tag 2 with the exact same 4-side margins as Tag 1, removed the gray 48mm head dead-zone tint when zero ink clips so Tag 1 & Tag 2 display equal pure-white space in Live 1:1 Preview, and wired the ⬆⬇⬅➡ 4-side gap bar directly to Outer Box / Round Box margins.',
        'Added clock-skew-proof broadcastId + Realtime/pullCloud theme sync for Android APK & counter screens, applied font family & font sizes across all Tag/Manual/Multi #1/#2 item details, all History tables/modals & the Login screen, and added a separate Super Admin module switch (Fonts, Sizes & Colours) that enables customization exclusively for Shop Admin.'
      ]
    },
    {
      version: '2.38.85',
      date: '07 Dec 2026',
      tag: 'Previous',
      category: '1:1 Tag Preview ↔ Print 4-Side Space Parity Across All Label Sizes',
      title: 'Eliminated Seznik Left/Top Print Drift, 1-Up Gap Margin Overflow & Head-Width Mismatches Across All Rotations',
      notes: [
        'Removed the asymmetric -5 dot Seznik head crop shift so Left-aligned / Free Layout stickers map 1:1 from Nozzle 0 without cramping Sticker 1 Left margins, and added safe -4 dot optical gap Y-stop compensation so printed Top/Bottom whitespace matches Live 1:1 Preview across 1-Up and 2/3-Up labels.',
        'Fixed 1-Up Gap/Black-mark labels so Left/Right/Top/Bottom margins stay fixed inside physical die-cut dimensions across 0°/90°/180°/270°, prevented 1:1 horizontal/vertical squashing on wide 1-Up stickers (e.g. 50×25) over 48mm heads, fixed Offset X on narrow multi-column labels, and added a Live 48mm Printhead Overhang warning + 1-click Fit in Head action inside Tag Designer.'
      ]
    },
    {
      version: '2.38.84',
      date: '07 Dec 2026',
      tag: 'Previous',
      category: '100% Complete Platform-Wide Quotation History Action Icon Parity',
      title: 'All 5 Sales History Action Icons + 100% Exact Quotation History Icon Size, Shape & Semantic Colours Across Every Screen (Desktop & Mobile)',
      notes: [
        'Restored the hidden Slate 80mm POS Print icon on Sales History, Purchase History, Supplier Ledger & CRM Orders (now all 5 Sales History icons — Blue Edit, Purple View PDF, Slate Print 80mm, Green WhatsApp & Red Delete — display identically to Quotation History).',
        'Fixed pale-pink .rb-delete-btn and green .primary View color overrides, fixed gl-vue-shell.js data-gl-ico="1" collision, expanded icon coverage across Accounts/Ledger (Customer/Supplier/Sub-Group/Allow/Deny/PIN/Hours/Lock/Logout), Purchase Inward items, Orders, Repairs, Wholesale/Customer Ledger, Chit & Admin tables, and eliminated mobile CSS button stretching so every table icon is locked to 30×30px (desktop) / 28×28px (mobile).'
      ]
    },
    {
      version: '2.38.83',
      date: '07 Dec 2026',
      tag: 'Previous',
      category: '100% Identical Quotation History Action Icons Across Sales, Purchase & All Modals',
      title: 'Exact Same 30×30px Quotation History Action Icons Across Sales History, Purchase History & Every Table Platform-Wide',
      notes: [
        'Upgraded Sales History (inline + View All modal), Sales Return / Receipt / Advance histories, Sales item rows, Purchase History (Edit, View PDF, Print 80mm, Create Lot, Start Return, Cancel, Delete), Supplier Register & Supplier Ledger modals to use the exact same circular Quotation History SVG action icons (Blue Edit, Purple View, Slate Print, Green WhatsApp, Orange Return/Convert, Emerald Tag, Red Delete).',
        'Fixed the global iconifier to cover ALL modal tables (.retail-modal) as well as #app tables, fixed red-on-red .rb-delete-btn color override, and locked uniform 30×30px (desktop) / 28×28px (mobile) circular white-SVG icon sizing across every page.'
      ]
    },
    {
      version: '2.38.82',
      date: '07 Dec 2026',
      tag: 'Previous',
      category: 'Per-User / Per-Device Theme Scope + Uniform Quotation Action Icons Platform-Wide',
      title: 'Per-User & Per-Device/App Fonts & Themes (With Admin Scope Choice) + Exact Same Action Icons Across All Pages',
      notes: [
        'Each user and each device/app (Desktop, Mobile Browser, Android APK) now saves its own independent Font, Size, Style & Theme without overwriting anyone else.',
        'When Admin saves or resets a theme, a clear Save Scope popup asks whether to apply to: This Device / App Only, Only My User Account, or Entire Shop (All Users & Devices). Staff users automatically save strictly to their own device/app or personal account.',
        'Unified table Actions columns across every single screen in Goldleaf ERP (Retail & Wholesale) to use the exact same circular Quotation History SVG action icons (32×32px desktop / 28×28px mobile, identical color-coded circles).'
      ]
    },
    {
      version: '2.38.81',
      date: '07 Dec 2026',
      tag: 'Previous',
      category: 'Save Custom Quick Theme Presets + 100% All-Element Theme Engine',
      title: 'Save Your Own Custom Quick Theme Presets + Complete End-to-End Quick Theme Coverage Across All 16+ Screens',
      notes: [
        'Added "+ Save Preset" directly inside Quick Theme Presets (Settings -> Fonts, Sizes & Colours) so you can save unlimited personal presets (storing fonts, styles, sizes, crispness, shape & all 12 colours) with Cloud sync & 1-click switch/delete.',
        'Added synced draggable slider + direct numeric entry boxes for all 6 size/zoom controls, plus 5 progressive Text Crispness levels (Smooth -> Clear Subpixel -> Sharp HD -> Ultra-Sharp -> Max Laser Crisp).',
        'Completed 100% Quick Theme coverage across every remaining element on all 16+ screens: Estimation Balance Due bar, modal headers, toast notifications, table rows, secondary buttons, badges/pills, Scan QR pills, sidebar search/install/footer/language switcher, expanded submenus & browser theme-color.'
      ]
    },
    {
      version: '2.38.80',
      date: '07 Dec 2026',
      tag: 'Previous',
      category: 'Equal Cross-Platform Typography Across All 16+ Pages + Compact Mobile/Web Studio',
      title: '100% Equal Fonts & Sizes Across Every Page (Desktop, Mobile & App) + Full 16-Page Theme Contrast Polish',
      notes: [
        'Enabled uniform Rate Board typography by default across EVERY ERP screen (19px Page Titles, 15px Section Headings, 11px Labels/Headers, 13.5px Inputs/Tables, 17px KPIs, 13px Buttons/Nav on Desktop; equal 0.92x scale across every screen on Mobile).',
        'Fixed every minor item caught in the 16-page audit: dark-sidebar submenu contrast (Accounts, Stock & Tagging, Reports), top menu button, EN/தமிழ் switcher, active roof pills, Scan QR pills, non-truncating preset pills & crisp single-line Studio dropdowns.'
      ]
    },
    {
      version: '2.38.79',
      date: '07 Dec 2026',
      tag: 'Previous',
      category: 'Compact Side-by-Side Universal Fonts, Styles & Colours Studio',
      title: 'Compact Side-by-Side Theme Studio (Mobile + Web) with 20 Fonts, Full Style Controls & Universal Page Coverage',
      notes: [
        'Redesigned Settings -> Fonts, Sizes & Colours into a dense side-by-side layout on both Mobile (strict 2-column grid down to 340px) and Desktop (3/4/5-column compact grids).',
        'Expanded to 20 grouped font families (including Tamil+English Nirmala UI & luxury serifs), separate Heading/Title Font, Heading/Body Italic & Small-Caps styles, Letter Spacing, Line Height, Text Crispness, 6 size sliders, Corner Roundness, Layout Density, Card Shadow Depth, Table Zebra Striping, 10 one-click presets & 12 colour pickers.',
        'Upgraded the universal CSS engine to cover every single ERP screen end-to-end (Dashboard, Sales Entry, Purchase Entry, Estimation / Quotation, Stock & Tagging, Order Tracking, CRM, Customers, Suppliers, Accounts, Cost Structure, Products, Jewel Loan, Rate Book, Reports & Settings) while keeping thermal bills, PDFs and barcode tags strictly black-on-white.'
      ]
    },
    {
      version: '2.38.78',
      date: '06 Dec 2026',
      tag: 'Previous',
      category: 'End-to-End Rate Board Estimation + GST Card Switch + Software Fonts & Colours Studio',
      title: 'Complete Rate Board Estimation UI, Embedded GST Card Switch & Software-Wide Font / Colour Studio',
      notes: [
        'Restyled the entire Estimation / Quotation screen end-to-end in crisp Light-mode Rate Board hierarchy (gold-brown 600 headings + dark-green 700 tabular values across Page Header, Customer Tabs, Step 1/2/3 drawers, Tag/Manual/Multi items, Totals Grid, Balance Due bar & Quotation History).',
        'Moved the GST ON/OFF toggle switch directly inside the GST (3%) card with a live ON/OFF state badge, eliminating the floating switch above Quotation Notes.',
        'Added Settings -> Shop & App -> Fonts, Sizes & Colours studio with 1-click showroom presets, 10 font families, screen zoom, label/input/value font sizes & boldness controls, and 9 custom software-wide background/surface/text/accent colour pickers (screen-only so printed Bills, PDFs & Tags stay clean black-on-white).'
      ]
    },
    {
      version: '2.38.76',
      date: '06 Dec 2026',
      tag: 'Previous',
      category: 'Estimation Rate Board Typography',
      title: 'Clear Rate Board-Style Fonts Across Estimation / Quotation',
      notes: [
        'Every Estimation / Quotation label now uses the header Rate Board style: small gold-brown uppercase heading on top with a bold dark-green value below (Customer & Quotation details, item table headers, Gross / Stn / Net, Old Exchange, Payment, totals cards, Balance Due bar and Quotation History).',
        'Added Step 1 / Step 2 / Step 3 chips to section headings and highlighted Net Payable & Balance Due cards, with matching dark theme and phone sizes.'
      ]
    },
    {
      version: '2.38.75',
      date: '06 Dec 2026',
      tag: 'Previous',
      category: 'Continuous Zero-Stutter Seznik BLE + Official V2 Page Order',
      title: 'Zero Mid-Label Stop & Smooth Continuous Seznik Printing',
      notes: [
        'Replaced fixed 8ms/20B timer delays (~1.3 KB/s motor starvation) and the 30ms ff03 kill-switch with a rolling ~4.6 KB/s byte-clock pacer, 240B warm buffer start, proper ff03 [0x01, 0x01] credit parsing, and transient write retries.',
        'Fixed DothanTech V2 header sequence so 0x20 StartPage strictly precedes 0x27 PageWidth (with pre-latched 0x42/0x45 Gap settings) and mapped default UI 1..3 ips Speed cleanly to 0x44=0 continuous mode across all 31 tag formats.'
      ]
    },
    {
      version: '2.38.74',
      date: '06 Dec 2026',
      tag: 'Previous',
      category: 'Single-Press Gap Latch + Batch Print QR Fix',
      title: 'Cold Single-Press Die-Cut Alignment & Stock Print QR Auto-Reconnect',
      notes: [
        'Latched DothanTech GapType (0x42), GapLength (0x45), and PageWidth (0x27) BEFORE StartPage (0x20) with 120ms wakeup settle & 700ms inter-row gap pause so the very first Print QR press lands dead-on inside the die-cut sticker instead of printing across the gap.',
        'Ensured Stock & Tagging -> Print QR auto-reconnects to saved Bluetooth label printers cleanly after Chrome reloads.'
      ]
    },
    {
      version: '2.38.73',
      date: '06 Dec 2026',
      tag: 'Previous',
      category: 'Batch Print QR BLE Flow + Compact Single-Row Gap Bar',
      title: 'Zero-Stall Seznik Batch BLE Streaming & Compact Single-Row 4-Side Gap Bar',
      notes: [
        'Fixed ff03 status notification stall in Chrome Web Bluetooth batch printing (Stock -> Print QR 2+ tags), added serialized BLE queue + 380ms inter-row gap feed pause, and linked Settings Test Print directly to live retail-tagging stock items.',
        'Compacted the Live 4-Side Top/Bot/Left/Right mm Gap bar + Center button onto a single crisp horizontal line directly below Preview.'
      ]
    },
    {
      version: '2.38.72',
      date: '06 Dec 2026',
      tag: 'Previous',
      category: '1:1 Test Print == Stock Print Parity + Tag Designer',
      title: 'Unified Tag Designer Test Print & Settings Test Print == Stock & Tagging Print Tags',
      notes: [
        'Unified Tag Designer Test 1 Row and Settings -> Printer -> Test to use the exact same Bluetooth/USB/LAN pipeline and live stock tag rows as Stock & Tagging -> Print Tags.'
      ]
    },
    {
      version: '2.38.69',
      date: '06 Dec 2026',
      tag: 'Previous',
      category: 'Tag Designer Group Move + Free Edge Drag + 4-Side Live Gap',
      title: 'Shift+Click Group Multi-Select, Free Edge Drag Unlock, Non-Overlapping Font Resize & Live 4-Side Gap Readout',
      notes: [
        'Added true Group Multi-Select (Shift+Click / Ctrl+Click across 0°/90°/180°/270° and 1/2/3-Up slots) with soft amber highlight tint (no green square box) so grouped elements drag and arrow-nudge together while plain single tap switches to moving 1 element.',
        'Unlocked Free Drag edge limits to 0.25mm (removing the 3mm clamp wall), fixed screen-aligned Up/Down/Left/Right nudging + keyboard arrow keys, prevented font resize overlaps via downstream push, guarded Custom Width/Height typing, and added live 4-side Top/Bottom/Left/Right mm edge gap readouts & Balance below Preview.'
      ]
    },
    {
      version: '2.38.68',
      date: '06 Dec 2026',
      tag: 'Previous',
      category: 'Seznik BLE Print + Stock Tag Entry Sync',
      title: 'Seznik BLE Non-Squashing Paced Printing, Full Gap Align & Stock/Tag Display Preview Sync',
      notes: [
        'Switched Seznik/DeTong BLE transfers to writeWithoutResponse (20B @ 5ms = ~4.0 KB/s) with ff03 flow-credit support, Speed 0x44=0, HeatControl 0x25, and 0-dot base Y bias — preventing top QR/text vertical crushing and Click-1 drops.',
        'Fixed full-height Gap Alignment calibration, fixed missing cols ReferenceError in batch Bluetooth & USB/LAN/Wi-Fi tag printers, and synced Label Format Designer edits straight to Stock & Tag Entry Display/Print Preview.'
      ]
    },
    {
      version: '2.38.67',
      date: '06 Dec 2026',
      tag: 'Previous',
      category: 'Header Rate UI + Seznik Print Alignment',
      title: 'Compact Header Gold/Silver Rate Pill (Web & Mobile) & Seznik 25×15 Left/Right, Offset X & Top-Cutoff Fix',
      notes: [
        'Compact Header Rate Pill: Removed extra horizontal gap between 24K / 22K / SILVER in the top header bar and enlarged rate number typography cleanly on both Desktop (17px bold) and Mobile/APK (13px bold stacked micro-label).',
        'Fixed 25×15 mm 2-Up Seznik Alignment: Made Left/Right margins adjust each sticker independently without breaking 27.0mm pitch, enabled true horizontal Offset X window shifting on Seznik/DeTong, added safe top margin (-3 dot gap bias + 9-dot safe pad), sent Speed 0x44, and switched Web Bluetooth BLE writes to 20-byte MTU-safe chunks to eliminate dropped/smeared top lines.'
      ]
    },
    {
      version: '2.38.66',
      date: '06 Dec 2026',
      tag: 'Previous',
      category: 'Per-Element 90° Rotation & Inspector Polish',
      title: 'Per-Element 90° Rotation (↻ 0°/90°/180°/270°), Auto-Mode Exact Inspector Dimensions & X/Y Undo/Redo',
      notes: [
        'Added a dedicated Per-Element Rotate button (↻ 0° -> 90° -> 180° -> 270°) in the Tag Designer Field Inspector so ANY selected field (Product, Weights, Tag Code, QR Code, 1D Barcode, Shop Name, HUID) rotates independently with live preview & 1:1 thermal output.',
        'Populated real W×H mm & X/Y mm coordinates inside Auto/Preset Inspector mode (fixing —×— mm on QR/Barcode) and added X/Y & Size Undo/Redo history tracking.'
      ]
    },
    {
      version: '2.38.65',
      date: '06 Dec 2026',
      tag: 'Current',
      category: 'Exact Seznik WYSIWYG, Dual-Tag QR Styles & A-to-Z Designer Polish',
      title: 'Physical Seznik Alignment Centering, Zero Text Truncation, 4 Distinct Dual-Tag QR Styles & Full Tag Designer Polish',
      notes: [
        'Fixed Metti Sample & GW:80.000g mid-word truncation inside compact 2-Up tags, added -6 dot gap-sensor pull-up & -3 dot printhead alignment bias so printed top/bottom & left/right margins match Live Preview 1:1.',
        'Upgraded Classic / Curved / Dots / Soft Eye QR styles so all 4 are unmistakably distinct and update identically on BOTH side-by-side tags down to compact 1.15px modules.',
        'Fixed clipped dimension digits (25/15/58), subtab truncation, preview horizontal scrollbar, and preset pill syncing across the entire Tag / Barcode Designer.'
      ]
    },
    {
      version: '2.38.47',
      date: '06 Dec 2026',
      tag: 'Current',
      category: 'Locked Option A Quotation / Estimation Format (1:1 Parity)',
      title: 'Locked Option A 80mm Quotation / Estimation Slip Across 👁️ Eye Icon Modal View, Format Designer Live Preview & Print/PDF',
      notes: [
        'Locked the confirmed Option A 80mm Quotation / Estimation format (crisp non-bold Consolas stacked GROSS/LESS/NET/WST/RATE/MC columns, Stone Charges line, Old Exchange & DD/MM/YYYY Estimate Validity) across Eye Icon Modal View, Format Designer Live Preview, and Print/PDF.',
        'Added a dedicated Quotation / Estimation (Option A) vs Sales Bill switcher inside Settings -> Print & Label Format Designer so live column/darkness/font previews match Eye Icon Modal View 1:1.',
        'Fixed Print/PDF preview modal width for 80mm Option A quotations (348px crisp slip instead of stretching to 794px A4 width).'
      ]
    },
    {
      version: '2.38.44',
      date: '06 Dec 2026',
      tag: 'Previous',
      category: 'Android APK v8 Native Mic Bridge & 1-Tap Permission Fix',
      title: 'Android APK v8 (Native GoldleafPermissions Mic Bridge, Biometric-Safe Prompt, Auto Cache Flush & 1-Tap Phone Mic Settings)',
      notes: [
        'Released Secure Android APK v8 (versionCode 8): added native GoldleafPermissions bridge to request RECORD_AUDIO directly BEFORE WebView getUserMedia (eliminating BiometricPrompt startup collision and Android 11-15 auto-deny), auto-clears stale WebView HTTP cache on upgrade, and adds 1-tap Open Phone Mic Settings if Android OS had previously blocked Microphone.',
        'Added live Android APK & Microphone diagnostics + 1-click Allow / Test Mic button inside Settings -> Live Support Call (2-Way) and clear diagnostic popup on mic errors.'
      ]
    },
    {
      version: '2.38.43',
      date: '06 Dec 2026',
      tag: 'Previous',
      category: '58mm 2-Tag (50×25 Sideways 90° & 25×50) Tag Designer',
      title: '50×25 mm 2-Up Sideways 90° on 58mm Roll (2×25×50 = 52×50mm), Independent Each Tag W / Row W Split & Clean 1/Row ↔ 2/Row Switching',
      notes: [
        'Added automatic 90° Per-Tag Sideways Slot Fit (↻ 90° Fit) and dedicated 50 × 25 mm · 2 Tags Sideways 90° (2/row · 58mm roll) + 25 × 50 mm · 2 Tags Vertical Upright (2/row · 58mm roll) presets so two full 50×25mm labels fit cleanly side-by-side inside a 58mm roll (2×25mm + 2mm gap = 52×50mm ✓).',
        'Separated Each Tag W (mm) from live 2-way synced Total Row W (mm) on 2/Row & 3/Row so entering 25×50 or 50×25 never shrinks to 12mm or silently swaps height, and switching 2/Row -> 1/Row always preserves one exact single tag (e.g. 50×25mm or 25×50mm).',
        'Fixed preset roll-width auto-selection (58mm/80mm/104mm), 1-click → Roll Width suggestion on overflow, and per-tag Swap W/H on both 1/Row and 2/Row.'
      ]
    },
    {
      version: '2.38.42',
      date: '06 Dec 2026',
      tag: 'Previous',
      category: 'Android APK v7 (Mic + Gallery) & Tag Orientation',
      title: 'Android APK v7 (Microphone + Gallery QR Upload + Runtime Permissions), Call Auto-End Timer & 25x50mm Portrait Auto-Align',
      notes: [
        'Released Secure Android APK v7 (versionCode 7): added RECORD_AUDIO, MODIFY_AUDIO_SETTINGS, READ_MEDIA_IMAGES & READ_EXTERNAL_STORAGE permissions, runtime WebChromeClient.onPermissionRequest audio/camera prompt, and native Gallery onShowFileChooser for QR photo uploads.',
        'Enabled microphone=(self) in index.html Permissions-Policy so 2-Way Consented Support Voice Calls work seamlessly across Web & Android APK, with a configurable Call Auto-End Duration Timer (1m / 5m / 15m / 30m / 1h / Manual).',
        'Added automatic Landscape <-> Portrait layout realignment + 1-click Swap W/H button in Tag Designer so switching to vertical 25x50mm tags aligns cleanly every time.'
      ]
    },
    {
      version: '2.38.41',
      date: '06 Dec 2026',
      tag: 'Released',
      category: '1-Click Direct Update & Tag Studio Polish',
      title: '1-Click Direct Header Update + Zero-Overflow Tag Studio Inspector + Zero Console Errors on Scanner',
      notes: [
        'Clicking the top-bar "⚡ Update" button now applies the latest Goldleaf ERP build directly in 1 click (no extra confirmation popup step needed).',
        'Fixed the Bold (B) button wrap inside Tag Designer Field Inspector so every single control stays 100% inside the card on all screen widths.',
        'Hardened QR Scanner promise return so opening the scanner without a webcam produces zero console errors.'
      ]
    },
    {
      version: '2.38.40',
      date: '06 Dec 2026',
      tag: 'Released',
      category: 'Compact Tag Studio & UI Polish',
      title: 'Compact Side-by-Side Tag Studio, Pixel-Exact Free Drag, Zero-Scroll Update Modal & Header Profile Fix',
      notes: [
        'Redesigned Tag / Barcode Label Designer into an ultra-compact single-screen side-by-side workspace with 4 tidy tabs (Size & Roll, Style & Lines, Fields, Printer) pinned right beside the Live Interactive Preview — zero horizontal overflow on Remove, Reset, or Font controls.',
        'Fixed Enable Free Drag so it captures the exact live grid layout pixel-for-pixel with zero shift or double font scaling, and added a 1-click Header Line ON/OFF toggle right beside the preview.',
        'Redesigned the Update Ready popup into a compact zero-scroll single-screen modal with Later and Update Now visible immediately.',
        'Fixed the garbled checkmark text on the top "Update successful" banner (replaced with crisp vector SVG) and centered the top-right User Profile button with proper header breathing room.'
      ]
    },
    {
      version: '2.38.39',
      date: '06 Dec 2026',
      tag: 'Released',
      category: 'Universal Barcode Printer Suite',
      title: 'Full Global Barcode Printer Controls (203/300 DPI, Speed, Tear/Peel/Cut, Sensor Calibrate, QR Density, Code 39, Mirror) + Bill Multi-Page Break & Sample Test Print',
      notes: [
        'Global Barcode Printer Hardware Controls in Tag Designer: 203 DPI (8 dot/mm) & 300 DPI (12 dot/mm HD micro-tag) head resolution, Print Speed (1–6 ips for TSPL/ZPL/CPCL), Post-Print Handling (Tear-Off / Peel-Off Dispenser / Auto-Cutter), Feed Direction (Normal / Reverse 180°), Mirror Print (horizontal flip for clear/reverse tags), QR Density/ECC (L for largest bold dots on 15×15mm tags / M / H), 1D Barcode Symbology (Code 128 & Code 39), and 1-click Hardware Auto-Calibrate Sensor (GAPDETECT / ~JC / GAP-SENSE).',
        'A4 / A5 / 80mm / 58mm Bill Designer: Added Dynamic Multi-Page Break & Overflow Handling (Smart Auto Break repeating headers & keeping rows/totals/signatures intact, Compact Fit-to-Page, Continuous Roll Flow) plus 1-click 🧪 Test Print 1 Sample button matching the exact live preview.'
      ]
    },
    {
      version: '2.38.38',
      date: '06 Dec 2026',
      tag: 'Previous',
      category: 'Print & Label Density Control',
      title: 'Print Darkness (1–15) Control Added Across A4, A5, 80mm, 58mm Bills & Tag Labels with Live Preview',
      notes: [
        'Added a live Print Darkness (1–15: Light / Soft / Standard Crisp / Dark Bold / Extra Dark Max) slider with +/- nudge & quick Std/Dark pills inside Settings -> Format Designer -> A4 / A5 / 80mm / 58mm Bill Designer.',
        'Wired Print Darkness directly into actual A4 & A5 laser/inkjet print stylesheets (ink darkness, crisp text stroke, border density, and custom page margins) AND into 80mm / 58mm thermal receipt rendering & Bluetooth ESC/POS rasterization.',
        'Upgraded Tag / Label Format Designer with a prominent Label Print Darkness (1–15) slider & +/- control that updates both the Interactive Live Preview canvas (live ink weight/stroke) and monochrome burn thresholds across DeTong/Seznik, TSPL, CPCL, ZPL, ESC/POS, USB, and Browser tag printing.'
      ]
    },
    {
      version: '2.38.37',
      date: '06 Dec 2026',
      tag: 'Previous',
      category: 'Format Designer & Instant QR Scanner',
      title: 'Full-Page Pro Format Designer (Multi-Select, 1-Click Align, Exact Test Print & Font Sync) + Google-Pay-Class Instant QR Scanner (Barhopper + C++ WASM)',
      notes: [
        'Full-Page Print & Label Format Designer: Opens directly as a full normal page inside Settings (no modal popup!) with sticky Top & Bottom Save Tag/Bill Format bars, inline Quick Search, and straight aligned input rows.',
        'Pixel-Exact Free Drag & Zero Overwriting: Enabling Free Drag preserves 100% of the exact rendered Auto layout, font & sizes with dual-axis scaling so Single (1-Up), Double (2-Up) & Triple (3-Up) stay identically mirrored and straight across without missing or chopped letters.',
        'Pro Alignment, Multi-Select, Remove & Typography: 1-Click Neat Left / Center / Right & Tag Above Product, Multi-Select chips & Shift+Click, Key-Object Align (L/C/R/T/M/B), Space Evenly V/H, 1mm Snap Grid, Cyan Smart Guides, explicit Remove button (or Delete key), Undo/Redo (Ctrl+Z / Ctrl+Y), active per-field Typography display + 1-click "All Fields" single-font unification.',
        'Exact Test 1 Row (Safe) Binding: Clicking Test 1 Row now prints the EXACT product name, tag code, weights, HUID, font, and layout currently set in the Interactive Live Preview.',
        'Google-Pay-Class Instant-Catch QR / Tag Scanner (v3.1): Powered by 60fps Hardware BarcodeDetector (Google Barhopper / ML Kit) + local native C++ WebAssembly ZXing-C++ engine (5–15ms/frame across Android WebView, iOS & Desktop), completely stripped of clutter (no manual Type input, no Use Tag button, no raw camera2 dropdown), auto-selects the primary rear autofocus zoom lens (skips secondary camera2 4 / depth / ultra-wide sensors on Oppo Reno & multi-lens phones), and adds a clean Camera Lens & Zoom selector inside Settings -> App & Rules.'
      ]
    },
    {
      version: '2.38.36',
      date: '06 Dec 2026',
      tag: 'Previous',
      category: 'Biometrics & Security',
      title: 'Instant Silent Fingerprint Unlock Across All Platforms + Guaranteed Direct Windows Sensor Priority',
      notes: [
        'Removed post-unlock "Unlocked with Fingerprint" popups & notifications across Windows, Android APK, and Mobile Web — touching your finger or entering PIN now unlocks silently and instantaneously.',
        'Hardened Windows Direct Sensor priority: always probes Goldleaf Helper v2.38.10 (127.0.0.1:17655) live before falling back, auto-upgrades legacy WebAuthn passkey entries to NATIVE_WIN_BIO on first direct unlock, and never pops up Windows Hello / Passkey prompts when Direct Sensor is registered.'
      ]
    },
    {
      version: '2.38.35',
      date: '06 Dec 2026',
      tag: 'Previous',
      category: 'Print, Label Studio & Security',
      title: 'Zero-Flicker Pro Label & Bill Format Designer + Turbo Windows Fingerprint (Helper v2.38.10) + Screen Limit & Delete Popup Fix',
      notes: [
        'Pro Tag Label Designer (exclusively inside Settings -> Format Designer & Settings -> Printer): Choose QR / 1D Barcode first, 58mm / 80mm / 104mm Roll Width, Left & Right Outer Margins (mm), Middle Barcode Gap (mm), Auto-Fit to Roll, Single / Double (2-Up) / Triple (3-Up) with compulsory QR auto-fit, 9 Indian Jewellery Rat-Tail / Butterfly / Dumbbell Folding Tag presets, Continuous Lot Batch Copies & Skip-Slot Offset, Curated Universal Thermal Fonts only, Click-to-Resize/Drag on ANY field (Shop Name, Tag Code, Product, Weights, HUID, QR, Barcode) + direct X/Y/Size numeric entry, and Exclusive Printer Lock Toggle Switch.',
        'Interactive A4 / A5 / 80mm / 58mm Bill Format Designer: Click any section directly in the Live Preview to inspect exact mm/pt dimensions and adjust margins, font scale, total scale, lines & colors in-place with zero flickering, zero scroll jump, and smooth transitions.',
        'Turbo Windows Direct Fingerprint Unlock (Helper v2.38.10): Pre-warmed parallel WinBio session, instant 0ms post-match HTTP unlock response before driver teardown, real visible emerald-gold top focus strip for WbioSrvc, and blur-curtain exemption on Lock Screen.',
        'Fixed Web App Screen Limit ("Check Free Slot") false lockouts by switching to persistent per-device ID + 1-click "Switch to This Screen" takeover for your own stale slot.',
        'Delete / Action popups now appear immediately right on the website (not hidden in Notification Bell — Bell logs actual record Changes, OTP, Announcements & Print only).',
        'Hardened Android Chrome Installed Shortcut (PWA) Screen Protection gate guiding users to the official Secure Android APK v6, plus 1-tap Latest Android APK Download icon in Update History.'
      ]
    },
    {
      version: '2.38.9',
      date: '05 Dec 2026',
      tag: 'Previous',
      category: 'Estimation & Customer UX',
      title: 'Compact Old Exchange & Uncongested Return Layouts · Balance Due Highlight · Smart Customer Add Modal',
      notes: [
        'Compacted the Old Exchange drawer with all 5 action icons locked on one single line and auto-save/auto-close on both Save (💾) and Close (✕).',
        'Redesigned the Sales Return drawer layout to eliminate congestion with clean spacing, full-width wide controls, and balanced single-row action buttons.',
        'Updated the bottom highlighted emerald bar on Estimation / Quotation to highlight Balance Due (and ✓ Balance Settled when paid/settled) instead of Net Payable.',
        'Upgraded the Add Customer modal with a clean modern 2-column emerald-gold design (Name, Phone, City, Address, Notes) that automatically pre-fills any phone number or name typed in the Customer Search box.'
      ]
    },
    {
      version: '2.38.7',
      date: '05 Dec 2026',
      tag: 'Previous',
      category: 'Notifications & Estimation',
      title: 'Dedicated Print Tab in Notification Bell Panel & Manual Entry Quantity (Qty) Field',
      notes: [
        'Added a dedicated 🖨️ Print tab inside the Notification Bell Panel (All, Announcements, Changes, OTP & Alerts, 🖨️ Print) with automatic routing of LAN/USB/Mobile Cloud/Bluetooth print alerts out of Changes & OTP Alerts plus 1-click Printer Settings & Clear Print shortcuts.',
        'Added a Quantity (Qty / Pcs) field inside Estimation / Quotation Manual Entry and inline editable Qty in the Estimation items table, multiplying per-piece making charges and displaying (×Qty) on 80mm thermal receipts & Modal View.'
      ]
    },
    {
      version: '2.38.5',
      date: '05 Dec 2026',
      tag: 'Previous',
      category: 'Sales & POS Print',
      title: 'Unified OLD EXCHANGE Sequence, Zero Balance Settled Row & +1 Crisp 80mm Darkness (USB + LAN + Settings)',
      notes: [
        'Unified centered OLD EXCHANGE heading (showing selected Old Gold / Old Silver category) and exact totals sequence across Estimation, Quotation, Sales Bill & Print/PDF Settings Preview: Old exchange first -> Items total -> GST 3% -> Purchase value -> Discount -> Net Payable -> Collected -> Excess returned -> ✓ Balance settled (₹ 0.00).',
        'Applied confirmed +1 minute darker 80mm 203-DPI (544-dot) crisp thermal print clarity across Direct LAN, USB, Mobile Cloud -> LAN, and Browser Print with zero line wrapping on rupee amounts.'
      ]
    },
    {
      version: '2.38.4',
      date: '05 Dec 2026',
      tag: 'Previous',
      category: 'Platform & Security',
      title: '1-Tap Working Update Button (Web & Android APK) + Crisp 1:1 Citizen LAN Printing',
      notes: [
        'Fixed dead Update button on Desktop Web, Mobile Web & Android APK: removed hidden ghost modal lock after clicking Later, stopped APK download from hijacking in-app web updates, and cleared stale Service Worker shell caches before atomic cache-busted reload.',
        'Crisp 1:1 native 203-DPI (544-dot) Citizen CT-D150 LAN & USB thermal printing with uniform 13px GROSS/LESS/NET/WST/RATE/MC headings and clean double dividers.',
        'Added Screen Lock PIN Idle Timeout (Settings -> App), software-wide emerald Toggle Switches, Order/Repair Gallery + Live Camera attachments, and Mobile 360px compact spacing.'
      ]
    },
    {
      version: '2.24.10',
      date: '05 Dec 2026',
      tag: 'Current',
      category: 'Purchase',
      title: 'Purchase register exports and payment shortcuts',
      notes: [
        'Start Cash, Bank, UPI, Card or Cheque payments with the method already selected.',
        'Export filtered registers and review item-level Purchase Return details.',
        'See the supplier balance at the document date and filter payments by ledger group or bill link.'
      ]
    },
    {
      version: '2.24.9',
      date: '05 Dec 2026',
      tag: 'Previous',
      category: 'Purchase',
      title: 'Partial supplier returns from multi-piece tags',
      notes: ['Return selected measured pieces from a plain multi-piece tag and keep its remainder in available stock.']
    },
    {
      version: '2.24.8',
      date: '05 Dec 2026',
      tag: 'Previous',
      category: 'Purchase',
      title: 'Multi-item tagged supplier returns',
      notes: ['Set and check whole tag weights on every item in a supplier return.']
    },
    {
      version: '2.24.7',
      date: '05 Dec 2026',
      tag: 'Previous',
      category: 'Purchase',
      title: 'Tagged supplier returns',
      notes: ['Return whole tags from an original purchase lot and exclude them from available stock.']
    },
    {
      version: '2.24.6',
      date: '05 Dec 2026',
      tag: 'Previous',
      category: 'Purchase',
      title: 'Purchase to Lot stock checks',
      notes: ['Lot Entry imports eligible stock once and excludes fully returned items.']
    },
    {
      version: '2.24.5',
      date: '05 Dec 2026',
      tag: 'Previous',
      category: 'Purchase',
      title: 'Direct supplier returns',
      notes: ['Enter a supplier return without an original bill, including amounts, GST, refunds, history and vouchers.']
    },
    {
      version: '2.24.4',
      date: '05 Dec 2026',
      tag: 'Previous',
      category: 'Purchase',
      title: 'Purchase voucher cancellation',
      notes: ['Cancel eligible vouchers, keep the original for review, and use Show cancelled only to find them.']
    },
    {
      version: '2.24.3',
      date: '05 Dec 2026',
      tag: 'Previous',
      category: 'Purchase',
      title: 'Purchase Bills and linked returns',
      notes: [
        'Add bill items by row count and use date filters, references and pagination in Bill History.',
        'Start a linked return from Purchase History and review refund and unsettled credit in Return History.'
      ]
    },
    {
      version: '2.24.0',
      date: '04 Dec 2026',
      tag: 'Previous',
      category: 'Print & Smooth UI',
      title: 'Switch Pill Compact Estimation UI (2-Box Totals + 4×2 Inline Grid)',
      notes: [
        'Upgraded Tag / Manual / Multi entry modes to SVG Switch Pills with tight Search Tag spacing.',
        'Combined Gross, Stone, Net weights (Left) and Items Subtotal (Right) into one compact 2-box ribbon, and packed all 8 bill totals cleanly with dark high-contrast typography.',
        'Includes the verified v2.23.3 zero-flicker background sync fix across Desktop & Mobile.'
      ]
    },
    {
      version: '2.23.3',
      date: '04 Dec 2026',
      tag: 'Previous',
      category: 'Print & Smooth UI',
      title: 'Zero-Loop Background Sync & High-Contrast Estimation Typography',
      notes: [
        'Stopped the ~45s background pullCloud/render reset caused by jewel_loan_enabled context mismatch, keeping open sidebars, forms, and unsaved Q-numbers rock steady on Desktop & Mobile.',
        'Cached direct table RLS skip in sessionStorage so HTTP 403 ledger probes never repeat after boot.',
        'Upgraded Estimation / Quotation typography to crisp high-contrast dark ink across labels, inputs, tables, and totals.'
      ]
    },
    {
      version: '2.23.2',
      date: '04 Dec 2026',
      tag: 'Previous',
      category: 'Print & Smooth UI',
      title: 'Print Routing Layout Grid, Dark Print Cards & Crisp Tag Row Alignment',
      notes: [
        'Fixed overlap in Settings Shop Printer Routing grid and darkened Print Settings panels in Dark Theme.',
        'Expanded Estimation Tag column width so full barcode tags display cleanly and fixed Totals g-weight descender clipping.',
        'Cached shop profile lookups on 403/RLS responses to stop repeated background shop queries.'
      ]
    },
    {
      version: '2.23.1',
      date: '04 Dec 2026',
      tag: 'Previous',
      category: 'Purchase',
      title: 'Supplier Payment History controls',
      notes: ['Filter by payment, creation or update date, payment method, account or voucher direction.']
    },
    {
      version: '2.23.0',
      date: '04 Dec 2026',
      tag: 'Previous',
      category: 'Print & Smooth UI',
      title: 'Per-Admin 80mm/A4 Printer Routing, Ultra-Compact Tag Table & Zero-Flash Boot/Sync',
      notes: [
        'Added per-shop Admin Print Routing in Settings (Auto / Browser 80mm / Universal Print Bridge + Windows Printer Detect) keeping Sri Renuka Citizen CT-D150 80mm exact.',
        'Fixed the background 403 ledger polling burst, boot double-render flash, premature 250ms reveal, and APK native-popup blur flashes.',
        'Compacted Desktop & Mobile Estimation Tag mode columns (Tag, Grs g, Stn g, Net g) and removed opacity fade-in flicker.'
      ]
    },
    {
      version: '2.22.7',
      date: '04 Dec 2026',
      tag: 'Previous',
      category: 'Purchase',
      title: 'Purchase ornament filter and report download',
      notes: ['Filter Purchase History by ornament and download detail and date reports directly as PDFs.']
    },
    {
      version: '2.22.6',
      date: '04 Dec 2026',
      tag: 'Previous',
      category: 'Purchase',
      title: 'Purchase History dates and pagination',
      notes: ['Filter by purchase, creation or update date and choose how many rows to display.']
    },
    {
      version: '2.22.5',
      date: '04 Dec 2026',
      tag: 'Previous',
      category: 'Purchase',
      title: 'Payment History PDF buttons',
      notes: ['Voucher previews now open above Payment History so the Download, Print and Close buttons can be used.']
    },
    {
      version: '2.22.4',
      date: '04 Dec 2026',
      tag: 'Previous',
      category: 'Purchase',
      title: 'Cash advance allocation voucher',
      notes: ['Advance allocation vouchers show the source advance, destination bill and applied amount in a dedicated layout.']
    },
    {
      version: '2.22.3',
      date: '04 Dec 2026',
      tag: 'Previous',
      category: 'Purchase',
      title: 'Supplier advance records',
      notes: ['Track saved advance allocations by source advance, destination bill and amount in history, vouchers and the supplier ledger.']
    },
    {
      version: '2.22.2',
      date: '04 Dec 2026',
      tag: 'Previous',
      category: 'Purchase',
      title: 'Supplier advance allocation',
      notes: ['See the available supplier advance and remaining bill balance before applying an allocation.']
    },
    {
      version: '2.22.1',
      date: '04 Dec 2026',
      tag: 'Previous',
      category: 'Suppliers',
      title: 'Supplier columns on mobile',
      notes: ['Apply Columns now hides the selected columns even in mobile table layouts.']
    },
    {
      version: '2.22.0',
      date: '04 Dec 2026',
      tag: 'Previous',
      category: 'Architecture & Smooth UI',
      title: 'Vue 3 KeepAlive Multi-Customer Tabs & Smooth Zero-Flicker Page Transitions',
      notes: [
        'Powered Multi-Customer Estimation tabs with Vue 3 reactive KeepAlive state, preserving live inputs, Old Gold, Chit, and scroll position across smooth tab switches without full-page rebuilds.',
        'Added GPU-composited page-to-page slide/fade transitions and synchronous pre-paint icon & Tamil translation normalization to eliminate screen blinking.',
        'Completed 100% dark mode across mobile Saved Old Gold headers/action bars and brightened dark-mode summary label contrast.'
      ]
    },
    {
      version: '2.21.20',
      date: '04 Dec 2026',
      tag: 'Previous',
      category: 'Super Admin',
      title: 'Screen protection toggle',
      notes: ['Super Admin can turn screen protection on or off for Goldleaf ERP shops from Audit & security.']
    },
    {
      version: '2.21.17',
      date: '04 Dec 2026',
      tag: 'Previous',
      category: 'Suppliers',
      title: 'Supplier Register and update status',
      notes: [
        'Filter suppliers by creation date or supplier fields, sort results, choose visible columns and navigate pages.',
        'Update Center now reports the installed release after the supplier register update.'
      ]
    },
    {
      version: '2.21.13',
      date: '04 Dec 2026',
      tag: 'Previous',
      category: 'Estimation & Sync',
      title: 'Zero-Blink Mode Switch, Realtime Cloud Delta Sync, Single Customer Search & Complete Dark Mode',
      notes: [
        'Replaced full-page re-renders on Tag / Manual / Multi switching with smooth in-place CSS transitions, and eliminated redundant background sync & access-check re-renders.',
        'Unified the Customer field into a single type-ahead autocomplete input (by Name or Phone, no separate dropdown) with duplicate customer name & phone validation.',
        'Applied uniform 14.5px normal-weight (no bold) typography across Desktop & Mobile, fixed Mobile Pure ₹/g clipping, darkened Saved Old Gold & Chit panels, and aligned Conversion Analysis Net Weight.'
      ]
    },
    {
      version: '2.21.12',
      date: '04 Dec 2026',
      tag: 'Previous',
      category: 'Estimation & Reports',
      title: 'Estimation 14.5px Typography, Uniform Round Icons, Mobile Dark Mode & Reports Sync',
      notes: [
        'Enforced uniform 14.5px font size across all Estimation / Quotation inputs, labels, tables, totals, pills, and Quotation History on Website & Mobile.',
        'Kept Tag / Manual / Multi strictly aligned on one horizontal row with QR Scan & Add icons and standardized all action buttons into uniform 30px circles.',
        'Fixed all mobile dark-mode white-box surfaces, 390px field clipping, clean New Customer Tab switching, and Estimation / Quotation Register & Conversion Analysis report queries.'
      ]
    },
    {
      version: '2.21.11',
      date: '04 Dec 2026',
      tag: 'Previous',
      category: 'Estimation & Billing',
      title: 'Exact 2C+ Accordion Parity (Unified Split-Pane Cards, Inline Chit & Mobile Micro-Cards)',
      notes: [
        'Replaced remaining nested .panel cards, scattered banners, and tall mobile item boxes with unified 2C+ Split-Pane cards matching the live preview 1-to-1.',
        'Added inline Chit drawer in Section 3, compact Tag/Manual/Multi icon-only action buttons, unified Totals grid, emerald Net Payable bar, and Light/Dark theme parity.',
        'Preserved Quotation History single-line rows, 80mm thermal slip printout, and complete Accounts/Reports isolation until Estimate conversion.'
      ]
    },
    {
      version: '2.21.10',
      date: '04 Dec 2026',
      tag: 'Previous',
      category: 'Estimation & Billing',
      title: 'Estimation 2C+ Accordion Full Cleanup & Responsive Website/Mobile Cutover',
      notes: [
        'Removed legacy pre-2C+ Estimation cards, bulky headers, duplicate Old Gold banners, and overriding CSS rules in entry-compact/retail-mobile-polish.',
        'Applied complete 2C+ Accordion collapsible pills/drawers, compact Totals grid, emerald Net Payable bar, and circular icon-only action buttons across Desktop Split-Pane & Mobile (Light/Dark).',
        'Verified Quotation History single-line rows, 80mm thermal slip printout, and complete Accounts/Reports isolation until Estimate conversion.'
      ]
    },
    {
      version: '2.21.9',
      date: '04 Dec 2026',
      tag: 'Previous',
      category: 'Purchases & Reports',
      title: 'Filtered purchase totals and linked stock lots',
      notes: [
        'Purchase history shows totals for matching entries and protects linked stock lots from deletion or financial edits.'
      ]
    },
    {
      version: '2.21.7',
      date: '04 Dec 2026',
      tag: 'Previous',
      category: 'Estimation & Billing',
      title: 'Estimation 2C+ Accordion Polish, Multi-Tab Draft Persistence & Excess Conversion Sync',
      notes: [
        'Auto-expands collapsed accordion or meta panels if required customer/date/rate fields need attention on Save, View, or Print.',
        'Preserves complete draft state (items, Old Gold, GST, discount, round-off, collections, excess return mode) across Multi-Customer Counter Tabs and keeps dark-mode totals high-contrast.',
        'Caps converted overpaid estimation collections cleanly on Retail Sales conversion while recording Excess Return details so Sales, Accounts, Cashbook, and Reports stay 100% accurate.'
      ]
    },
    {
      version: '2.21.6',
      date: '04 Dec 2026',
      tag: 'Previous',
      category: 'Purchases & Reports',
      title: 'Purchase detail and date reports + counter/product filters',
      notes: [
        'Added Purchase detail/date reports, CSV export, print/PDF preview, and Purchase history filters by counter, product, and product group.'
      ]
    },
    {
      version: '2.21.0',
      date: '04 Dec 2026',
      tag: 'Previous',
      category: 'Estimation & Billing',
      title: 'Estimation 2C+ Accordion, Multi-Customer Tabs, Website Splitter & Excess Return Mode',
      notes: [
        'Added Multi-Customer Counter Tabs (+ New Customer Tab) on the Estimation / Quotation page so staff can serve multiple customers in parallel.',
        'Added 2C+ Collapsible Accordion sections & Draggable Website Split-Pane (Left: Customer & Items, Right: Old Gold, Return, Chit, GST & Payments, Bottom: Full-Width Quotation History).',
        'Added Excess / Change Return Mode (Cash, GPay / UPI, Bank Transfer, Keep as Advance + Ref) when Paid exceeds Net Payable, including 80mm thermal slip printout.'
      ]
    },
    {
      version: '2.20.4',
      date: '04 Dec 2026',
      tag: 'Previous',
      category: 'Security & Privacy',
      title: 'Super Admin Concurrent Screen Limit Lock & Extra Screen Subscription Gate',
      notes: [
        'Enforced strict server-side concurrent screen limits (website + Android APK) based on Super Admin Max Users / Active Screens.',
        'Any extra screen beyond the allowed count displays an Extra Screen Subscription Needed notice with active device list and 1-click subscription request.',
        'Added live open screen monitoring and 1-click Force Disconnect controls in Super Admin (Shops & access + Users & seats).'
      ]
    },
    {
      version: '2.20.3',
      date: '04 Dec 2026',
      tag: 'Previous',
      category: 'Mobile & Android',
      title: 'Android App Auto-Fit Notch Fix + 1-Click In-App APK Update',
      notes: [
        'Fixed Android 15 Edge-to-Edge top notch / camera cutout overlap so headers, status bar, gesture bar, and keyboard auto-fit cleanly on every Android phone.',
        'Added 1-click In-App Android APK Update inside the Update Popup and Update Center so existing APK users can tap Update directly inside the app.'
      ]
    },
    {
      version: '2.20.2',
      date: '03 Dec 2026',
      tag: 'Previous',
      category: 'Header & Rates',
      title: 'Display Silver Board Rate in Header & Login Page Rate Bar',
      notes: [
        'Updated top header bar and login page rate strip to show Silver Board Rate (with fallback to pure silver rate only if board rate is blank).'
      ]
    },
    {
      version: '2.17.7',
      date: '03 Dec 2026',
      tag: 'Previous',
      category: 'Rates & Super Admin',
      title: 'Flexible Shared Rate Sync: Auto-Sync + Manual Override When ON, Full Manual When OFF',
      notes: [
        'When Super Admin enables Live Shared Rate for a shop, Super Admin rates auto-update the shop Login Page, Header, Rate Book, and Billing — while still allowing the shop admin to save manual rate overrides anytime (or click Sync Super Admin Rate).',
        'When Super Admin turns Live Shared Rate OFF for a shop, Super Admin rates never overwrite that shop; it operates exclusively on its own manual rates everywhere including its Login Page.'
      ]
    },
    {
      version: '2.17.6',
      date: '03 Dec 2026',
      tag: 'Previous',
      category: 'Security & Privacy',
      title: 'Security Shield: Screenshot Deterrence, Anti-Mirroring & AI Crawler Lock',
      notes: [
        'Added Goldleaf Security Shield (gl-security-shield.js) across ERP and Customer Branded App: blocks PrintScreen / DevTools / View-Source / Save-Page shortcuts, disables right-click & drag-copy outside inputs, masks screen on tab hide, and blocks third-party iframe mirroring.',
        'Added robots.txt and strict noindex/noarchive/nosnippet meta tags to block web scrapers and AI crawling/mirroring bots.'
      ]
    },
    {
      version: '2.17.5',
      date: '03 Dec 2026',
      tag: 'Previous',
      category: 'PDF & Print Alignment',
      title: 'Wrapped PDF Headings, Single-Line Data Cells & Auto-Fit Purchase Columns',
      notes: [
        'Configured PDF table headings (th) to wrap neatly while keeping all data cells (td) strictly single-line with zero wrapping.',
        'Auto-fit Purchase Voucher PDF columns by hiding empty zero-value optional columns so every column fits inside A4 without right-edge clipping.'
      ]
    },
    {
      version: '2.17.4',
      date: '03 Dec 2026',
      tag: 'Previous',
      category: 'PDF & Print Alignment',
      title: 'Single-Line Zero-Wrap PDF Tables & Direct Supplier Ledger PDF Preview',
      notes: [
        'Enforced single-line non-wrapping table headers and cells across Purchase Invoice and Supplier Ledger PDFs for crisp horizontal alignment.',
        'Updated Supplier Ledger View PDF button to open directly in the PDF preview modal so you can inspect before printing or downloading.'
      ]
    },
    {
      version: '2.17.3',
      date: '03 Dec 2026',
      tag: 'Previous',
      category: 'Suppliers & Purchase Ledger',
      title: 'Clickable Reference PDF Links & Dedicated Print/PDF Actions on Supplier Ledger',
      notes: [
        'Made every Purchase / Payment Reference number (e.g. PURCHASE-MX74OQXK) in Supplier Ledger & Statement a clickable link that immediately opens its PDF preview.',
        'Added dedicated PDF and Print buttons to each transaction row Actions column as well as the Supplier Ledger toolbar and footer.'
      ]
    },
    {
      version: '2.17.2',
      date: '03 Dec 2026',
      tag: 'Previous',
      category: 'Customer App & Digi Chit',
      title: 'End-to-End Two-Way Customer Branded App Sync (Digi Gold, Digi Silver & Chit)',
      notes: [
        'Customer Branded App (sri-renuga-savings.html): Added inline Pay / Contribute Now forms on every active Digi Gold, Digi Silver & Chit passbook (quick-amount pills, live Board Rate weight calculation, UPI/Bank UTR ref), Join New Plan enrollment requests, and My Requests status tracking.',
        'Goldleaf ERP (Chit -> App Requests): Added a dedicated Customer App Approval Inbox where staff can Approve & Post customer Digi Gold, Digi Silver & Chit payments or enrollments in 1 click directly into Chit Mapping and Chit Entry.',
        'Included secure Supabase SQL migration (supabase_sri_renuga_two_way_sync.sql) with RLS-protected customer request storage and staff approval RPCs.'
      ]
    },
    {
      version: '2.17.1',
      date: '03 Dec 2026',
      tag: 'Previous',
      category: 'Settings Hub',
      title: 'Unified 8-Category Retail Settings Hub (All 29 Modules Directly Inside Settings)',
      notes: [
        'Moved all 29 Retail ERP settings modules directly into the main Settings page organized into 8 searchable categories: Shop & App (6), Business & Users (6), Rules & Audit (6), Print & Messages (1), Sales Setup (1), Jewel Loan Setup (2), Product Setup (2), and Accounts Setup (5).',
        'Includes App & Cash Limits, Printer, Lock Dates, Account/Shop Profile, Reference Numbers, OTP Controls, Branch, Employees, Login Users, Roles, Team, Counter, Activities, User Logins, Wrong Login History, Upload History, Thresholds, Lookups, Print Footer Templates, Repair Services, Jewel Loan Schemes & Doc Charges, Ornament Purity, Cost Structure, Groups, Tax Groups, Other Charges, Expense Types, and Voucher Types.'
      ]
    },
    {
      version: '2.17.0',
      date: '03 Dec 2026',
      tag: 'Previous',
      category: 'Super Admin & Security',
      title: 'Enterprise Super Admin Console: Granular Modules, Roles & Permissions, and Audit & Security',
      notes: [
        'Shops & Access: Added search/status filter bar, CSV export, per-shop Branch Limit, and Granular ERP Module Entitlements (Products, Chit, Stock & Tagging, Purchase & Suppliers, Accounts, Reports & GST, CRM & Vouchers, Orders & Repairs).',
        'Roles & Permissions: Added full Role builder with Clone From, Administrator Access, 13 module switches, and 9 action/security controls (including 5-minute edit window, OTP approval, and PII UnMask).',
        'Audit & Security: Added Platform Security & Session Policy (wrong-login lockout, idle auto-lock, password length, high-value OTP, single-device login) and searchable Admin Activity Audit Log with CSV export.'
      ]
    },
    {
      version: '2.16.9',
      date: '03 Dec 2026',
      tag: 'Previous',
      category: 'CRM & Settings',
      title: 'CRM CSV Exports & Complete Enterprise Retail Settings Hub (14 Master Tabs)',
      notes: [
        'CRM: Added Export CSV across Call Logs, Feedback, Campaigns, and Feedback Questions alongside full Leads, Visitors, Calendar, and Gift Voucher workflows.',
        'Retail Settings & Shop Masters: Expanded from 7 to 14 synced configuration tabs — adding App & Rules (cash limits, e-way limit, thermal size, mandatory references), OTP & Security (10 approval toggles), Numbering & Thresholds, Print Footer Templates, Voucher Types, Repair Services, and Lookups & Dropdowns.'
      ]
    },
    {
      version: '2.16.8',
      date: '03 Dec 2026',
      tag: 'Previous',
      category: 'Accounts & Reports',
      title: 'Accounts Ledger Statement Filters, Ledger Controls & Favorite Reports Hub',
      notes: [
        'Accounts -> Ledger Lists: Added Only Primary and Show OB filters alongside Inc. 0 Balance, Show Disabled, and Include Customers & Suppliers.',
        'Accounts -> Ledger Create & Statement: Added Skip Received Cash Validation, Mobile Catalogue Enabled, Reset button, and Statement Date Range, Narration Search, Skip Opening Balance, Skip Advance, and Show Running Balance controls.',
        'Reports Hub (32 Categories, 128 Reports): Added ★ Favorite / Pinned Reports toggles for 1-click access to your most-used reports.'
      ]
    },
    {
      version: '2.16.7',
      date: '03 Dec 2026',
      tag: 'Previous',
      category: 'Retail ERP Modules',
      title: 'Complete Field-by-Field Parity: Products, Chit, Stock & Tagging, and Suppliers',
      notes: [
        'Products: Added Is Parent, Product Count & E-Commerce flags on Product Group; Item Type, Tag Print Name, Default Qty, Only Special & Show Disabled filters, plus collapsible Advanced Jewellery, 12 Behaviour Switches, Less Configs, Sales/Print Hide Flags, Valuation (FIFO/LIFO/STANDARD), GST %, and E-Commerce Info on Product Master; Show in Print & Show Disabled on Model Master.',
        'Chit: Added Background Color & Join Name Needed on Group; Code Prefix/Suffix, One-Time Investment, Allow Metal Adjustment & No-Matured on Type; Rate Type, Transaction Ledger, Assignee, Agent & Gift/Card/GST/App flags on Mapping; Attend By, Agent & Collection Type on Entry.',
        'Suppliers: Added Tax Group, Reset button on Create, and UnMask / Mask privacy toggle on Supplier View alongside Bank/UPI & Ledger Statement.'
      ]
    },
    {
      version: '2.16.6',
      date: '03 Dec 2026',
      tag: 'Previous',
      category: 'Retail ERP Modules',
      title: 'Complete Jewellery ERP Upgrades: Products, Chit, Stock & Tagging, and Suppliers',
      notes: [
        'Products (Group, Product, Model): Added search/filter bars, CSV export, safe delete with linked-record checks, Parent Group & HSN auto-inheritance, Default Counter/Tray, HUID mandatory flag, Live Available Tag Stock, and Model default MC.',
        'Chit Management: Added automatic instalment/dues/maturity/passbook number calculation, real Cash/Bank ledgers on entries, 1-click Collect Due, WhatsApp updates & receipts, CSV export, and Chit Reports (11) shortcut.',
        'Stock & Tagging + Lot Entry: Added 1-click Import Purchase to Lot (up to 100 tags per batch), Model/Color/Section/Purchase Rate on Tagging Create, and Bulk Status/Counter actions + TOTAL footer on Tagging Lists.',
        'Suppliers: Added Bank & UPI details, Linked Customer, live Cash/Gold/Silver balance KPI strip & table columns, chronological Ledger & Statement tab, CSV export, safe delete, and unified Purchase modal sync.'
      ]
    },
    {
      version: '2.16.4',
      date: '03 Dec 2026',
      tag: 'Previous',
      category: 'Purchase & Inventory',
      title: 'Compact 10-Digit Purchase Inward Item Details Card & Column Sizing',
      notes: [
        'Compacted Purchase Inward More Item Details card to a crisp 10-digit-sized 4-column grid with tight 31px inputs and reduced spacing.',
        'Sized Purchase Inward table numeric columns cleanly for 10-digit values so more columns fit on screen at once.'
      ]
    },
    {
      version: '2.16.3',
      date: '03 Dec 2026',
      tag: 'Previous',
      category: 'Purchase & Accounts',
      title: 'Purchase Payment Accounts & Supplier Statement Reconciliation',
      notes: [
        'Connected purchase payment accounts, cheque/card details, and supplier ledger reconciliation to Cashbook and Bankbook.'
      ]
    },
    {
      version: '2.16.1',
      date: '02 Dec 2026',
      tag: 'Previous',
      category: 'Purchase & Inventory',
      title: 'Purchase Inward Item Details Alignment, Full-Width Table & Settlement Polish',
      notes: [
        'Expanded Purchase Inward items table to full form width with balanced column widths, inline HUID/Tag QR scan icon button, and right-aligned tabular numerals.',
        'Added explicit labels and a viewport-contained 4-column card grid to More Item Details (Product Group, Model, HSN, Status, Stone, Diamond, Discount, GST, Lot & Remarks).',
        'Aligned GST split, RCM/ITC checkboxes, Round-off controls, and Inward Payout / Bullion Settlement headers without overlap or wrapping.',
        'Refined mobile Purchase Inward item cards with accurate data labels and clean 2-column detail layout.'
      ]
    },
    {
      version: '2.16.0',
      date: '28 Nov 2026',
      tag: 'Previous',
      category: 'Counter & Angular Engine',
      title: 'Angular v22 Universal Icons, Advanced Macro QR Scanner, Estimation & Old Gold Fixes',
      notes: [
        'Enlarged website header board rate display (24K, 22K, Silver) with clean medium-thick tabular numerals (no heavy bold).',
        'Fixed Estimation Manual Mode & Quick Tag first-item calculation so Items Subtotal, GST, Purchase Value & Net Estimate Payable update immediately.',
        'Added live Purchase Value − Old Gold = Total Amount breakdown on Old Gold save/done and standardized uniform 13.5px typography across Estimation, Quotation & Sales Entry.',
        'Added Angular v22 contextual vector icons across all ERP pages and upgraded the QR/Barcode scanner with Batch Mode, lens selector, glare filter, 5-pass photo decode & live Tag/HUID search.'
      ]
    },
    {
      version: '2.15.0',
      date: '28 Nov 2026',
      tag: 'SSR',
      category: 'Platform & Security',
      title: 'Angular Universal (@angular/ssr v22.3) Pre-Rendered Shell & Zero-Flicker Hydration',
      notes: [
        'Enabled Angular Universal (@angular/ssr v22.3.0) static pre-rendering with non-destructive Client Hydration (provideClientHydration + withEventReplay) and critical CSS inlining.',
        'Pre-rendered the complete ERP App Shell (#erpWorkbar, sidebar search/caption, and layout grid) directly in index.html and consolidated all stylesheets into <head> so page refreshes have 0.000 layout shift and zero FOUC.',
        'Made workbar and sidebar button updates idempotent (diff-checked) so background cloud syncs never blink or repaint navigation icons.'
      ]
    },
    {
      version: '2.14.3',
      date: '28 Nov 2026',
      tag: 'Performance',
      category: 'Platform & Security',
      title: 'Zero-Flicker Cloud Session Boot, Static Navigation Bar & Clean Update State',
      notes: [
        'Added synchronous 0ms Supabase session + context hydration before first paint so signed-in Shop Admin and Super Admin refreshes never flash gl-auth-active or rebuild the navigation bar.',
        'Locked sidebar state on frame 0 without slide transitions and restricted ⚡ Update badge strictly to newer server releases.'
      ]
    },
    {
      version: '2.14.2',
      date: '28 Nov 2026',
      tag: 'Fix',
      category: 'Platform & Security',
      title: 'Zero-Flicker Navigation Bar on Refresh & Accurate Update Indicator',
      notes: [
        'Locked sidebar collapsed/expanded and theme state on frame 0 with boot transition suppression so the navigation bar never slides or animates during page refresh.',
        'Removed background refresh progress bar noise and fixed false-positive Update indicator so ⚡ Update only appears when a genuinely newer version exists on the server.',
        'Included Jewel Loan Shop Admin RLS permission fix & instant module open.'
      ]
    },
    {
      version: '2.14.1',
      date: '28 Nov 2026',
      tag: 'Fix',
      category: 'Chit & Jewel Loan',
      title: 'Jewel Loan Shop Member RLS Permission Fix & Instant Open',
      notes: [
        'Replaced direct goldleaf_shop_members queries inside Jewel Loan RLS policies with SECURITY DEFINER helpers (goldleaf_is_shop_member & goldleaf_has_jewel_loan_access) to eliminate permission denied errors.',
        'Added SECURITY DEFINER cloud RPCs for Jewel Loan access verification, draft listing, and draft creation with instant zero-delay module opening.'
      ]
    },
    {
      version: '2.14.0',
      date: '28 Nov 2026',
      tag: 'Major',
      category: 'Platform & Security',
      title: 'Angular v22.3 Dynamic Runtime, Instant Refresh Hydration & Zero-Lag Hot Updates',
      notes: [
        'Upgraded Zoneless Angular v22.3 shell with background asset pre-warming, live top edge sync/progress bar, offline/online auto-sync indicator, and instant hot-swap updates without cache-wipe lag.',
        'Added single-pass boot render coalescing, local Supabase SDK hosting, English i18n fast-path, and instant optimistic shop/admin hydration so refreshes open in < 50ms while syncing cloud changes silently in the background.',
        'Upgraded Service Worker to Instant App-Shell first with background revalidation across desktop, Android, iOS, and installed PWA.'
      ]
    },
    {
      version: '2.13.9',
      date: '28 Nov 2026',
      tag: 'Feature',
      category: 'Chit & Jewel Loan',
      title: 'Super Admin Jewel Loan & Auction Toggle + Cloud RPC Fix',
      notes: [
        'Fixed Super Admin Jewel Loan & Auction toggle reverting to OFF due to missing updated_at column and added trusted goldleaf_admin_set_loan_access cloud RPC.',
        'Expanded Super Admin Allowed Workspaces & Modules row to full width with full-card clickable switches so all 4 toggles turn ON/OFF cleanly on desktop & mobile.',
        'Included jewel_loan_enabled directly in shop context & admin shop list for zero-delay Retail sidebar rendering.'
      ]
    },
    {
      version: '2.13.8',
      date: '28 Nov 2026',
      tag: 'Feature',
      category: 'Sales, Accounts & Reports',
      title: 'Complete End-to-End Sales Return Workflow, Ledgers & GST Reports',
      notes: [
        'Live real-time Sales Return deduction in Sales Entry & Quotation: selecting an Original Bill, Sold Tag / HUID, or Direct Return immediately reduces Net Payable and Remaining Balance.',
        'Automatic stock restoration: returned Sold Tags revert to In Stock automatically (or create Lot Stock for untagged returns) and support Customer Credit vs Cash/Bank Refund settlement.',
        'Full double-entry accounting & GST integration across Customer Ledger, DayBook, Cashbook/Bankbook, Trial Balance, Profit & Loss, Balance Sheet, GSTR1 9B CR/DR, HSN Return Summary, and Sales Return Abstract.'
      ]
    },
    {
      version: '2.13.5',
      date: '28 Nov 2026',
      tag: 'Feature',
      category: 'Chit & Jewel Loan',
      title: 'Jewel Loan & Auction Cloud Access & Sidebar Navigation Fix',
      notes: [
        'Provisioned cloud Jewel Loan access & drafts tables with Shop Admin / Staff RLS policies so enabling Jewel Loan & Auction in Super Admin immediately unlocks the module.',
        'Styled and anchored Jewel Loan & Auction cleanly inside the Retail sidebar (right below Chit) with instant focus-sync and Save Access persistence.',
        'Fixed the + Sales Return button inside Estimation / Quotation and Sales Bill.'
      ]
    },
    {
      version: '2.13.0',
      date: '26 Nov 2026',
      tag: 'Major',
      category: 'Platform & Security',
      title: 'Modern Software Update Center & Complete ERP Suite',
      notes: [
        'Replaced legacy Update History patching with a unified live Update Center featuring real-time version.json + Service Worker polling, atomic cache-busting updates, and instant cache diagnostics.',
        'Completed the 32-category / 129-report Reports Hub with an expandable Reports sidebar menu, 10 domain filter pills, and safe early-boot routing.',
        'Fixed Demo mode data loading in Jewel Loan and unified Cost Structure navigation ordering.'
      ]
    },
    {
      version: '2.12.9',
      date: '26 Nov 2026',
      tag: 'Major',
      category: 'Sales & POS Print',
      title: 'High-Darkness Thermal & PDF Printing + Sales Bill Delete',
      notes: [
        'Increased thermal POS (80mm / 58mm) and PDF print darkness with 3x raster scaling, crisp monochrome stroke darkening, and table-free Estimation layouts.',
        'Added Delete action on Sales Bills (Retail & Wholesale) with automatic Stock Tag status restoration, Chit passbook reversal, and Payment sync.'
      ]
    },
    {
      version: '2.12.8',
      date: '25 Nov 2026',
      tag: 'Major',
      category: 'Accounts',
      title: 'Dedicated Accounts & Unified Stock & Tagging Modules',
      notes: [
        'Organized Accounts under its own expandable sidebar roof with Ledger Statements, Account Groups, Save-All Opening Balances, Day Book, Trial Balance, P&L, and Vouchers.',
        'Unified all 21 Stock & Tagging workflows under one roof including Lot Entry, Tagging, Detail Lists, Display Columns, Stock Vouchers, Stock Verification, Reorder Alerts, and Gift Vouchers.'
      ]
    },
    {
      version: '2.12.0',
      date: '21 Nov 2026',
      tag: 'Feature',
      category: 'Chit & Jewel Loan',
      title: 'Jewel Loan Module, Chit Passbooks & Scheme Maturity',
      notes: [
        'Added Jewel Loan pledged-item workflow, interest calculation, partial/full redemption, and loan register reports.',
        'Expanded Chit Schemes with automated installment schedules, bonus rules, passbook printing, and bill settlement integration.'
      ]
    },
    {
      version: '2.11.0',
      date: '16 Nov 2026',
      tag: 'Feature',
      category: 'Sales & POS Print',
      title: 'Thermal 80mm / 58mm Direct Print & QR Scanner',
      notes: [
        'Added direct thermal printer helper with clean monochrome typography, UPI QR payment block, and auto-cut spacing.',
        'Integrated camera & USB barcode/QR tag scanner directly inside Retail Sales Entry and Estimation.'
      ]
    },
    {
      version: '2.10.90',
      date: '16 Nov 2026',
      tag: 'Feature',
      category: 'Stock & Tagging',
      title: 'Stock Verification, Lot Entry & Tagging Workflows',
      notes: [
        'Added barcode/QR batch Stock Verification with missing/matched counters and audit snapshots.',
        'Added Lot Entry inward tracking with gross/stone/net weight splits and direct Tag generation.'
      ]
    },
    {
      version: '2.10.75',
      date: '15 Nov 2026',
      tag: 'Feature',
      category: 'Reports & GST',
      title: 'GST Tax Reports, Trade Summaries & Drill-Down Tables',
      notes: [
        'Added interactive drill-down data tables with CSV/PDF export across sales, purchases, and tax registers.',
        'Added GSTR-1 / HSN / Old Gold purchase summary views with separate gold gram and rupee totals.'
      ]
    },
    {
      version: '2.8.7',
      date: '7 Nov 2026',
      tag: 'UI',
      category: 'Platform & Security',
      title: 'Retail & Wholesale ERP Shell, Sidebar Search & Dark Mode',
      notes: [
        'Introduced the collapsible ERP sidebar with quick page search, shortcut toolbar, and Retail/Wholesale workspace switcher.',
        'Added full Dark / Night theme support and protected unsaved invoice forms from background refreshes.'
      ]
    },
    {
      version: '2.6.0',
      date: '6 Nov 2026',
      tag: 'Core',
      category: 'Sales & POS Print',
      title: 'Two-Step Customer Sales, Old Gold Exchange & Rate Book',
      notes: [
        'Added multi-item Old Gold Exchange with testing purity calculation, making charges, and optional GST toggle.',
        'Added daily Retail Rate Book (24K, 22K, 18K, 14K, Silver) with AM/PM slot reminders.'
      ]
    }
  ];

  const RELEASE_CATEGORIES = [
    'All Releases',
    'Platform & Security',
    'Reports & GST',
    'Accounts',
    'Stock & Tagging',
    'Sales & POS Print',
    'Chit & Jewel Loan'
  ];

  const updateState = {
    status: 'idle', // idle | checking | up-to-date | update-available | offline | error
    lastCheckedAt: null,
    remoteRelease: null,
    swState: 'checking',
    search: '',
    category: 'All Releases'
  };

  function compareVersions(a, b) {
    const pa = String(a || '0').replace(/^v/i, '').split('.').map(x => parseInt(x, 10) || 0);
    const pb = String(b || '0').replace(/^v/i, '').split('.').map(x => parseInt(x, 10) || 0);
    const len = Math.max(pa.length, pb.length);
    for (let i = 0; i < len; i++) {
      const da = pa[i] || 0;
      const db = pb[i] || 0;
      if (da > db) return 1;
      if (da < db) return -1;
    }
    return 0;
  }

  function hasPendingServiceWorker() {
    const w = window.glPendingWorker || window.glSwRegistration?.waiting;
    return !!(w && w.state === 'installed');
  }

  function isRemoteNewer(remote) {
    if (!remote) return false;
    if (remote.version && compareVersions(remote.version, CURRENT_VERSION) > 0) return true;
    if (remote.build && remote.build !== CURRENT_BUILD && remote.version === CURRENT_VERSION) return true;
    return false;
  }

  function getPendingTargetVersion() {
    return String(updateState.remoteRelease?.version || '').trim();
  }

  window.glIsUpdateDeferred = function (remote) {
    try {
      const deferredVer = String(localStorage.getItem('gl_deferred_update_version') || '').trim();
      if (!deferredVer) return false;
      const targetVer = String((remote || updateState.remoteRelease)?.version || '').trim();
      if (targetVer) return deferredVer === targetVer;
      return deferredVer === '__pending__' || compareVersions(deferredVer, CURRENT_VERSION) >= 0;
    } catch (_) {
      return false;
    }
  };

  window.glIsShopUpdatesEnabled = function () {
    try {
      if (typeof goldleafContext !== 'undefined' && goldleafContext?.is_super_admin) return true;
      if (typeof window.glShopHasFeature === 'function') return window.glShopHasFeature('app_updates') !== false;
    } catch (_) {}
    return true;
  };

  window.glIsUpdatePending = function () {
    if (!window.glIsShopUpdatesEnabled()) return false;
    if (isRemoteNewer(updateState.remoteRelease)) return true;
    if (!updateState.remoteRelease && hasPendingServiceWorker()) return true;
    return false;
  };

  window.glShouldShowUpdatePill = function () {
    if (!window.glIsShopUpdatesEnabled()) return false;
    return window.glIsUpdatePending() && !window.glIsUpdateDeferred(updateState.remoteRelease);
  };

  function getActiveReleaseBannerData() {
    const remote = updateState.remoteRelease;
    if (remote && isRemoteNewer(remote)) {
      return {
        version: remote.version || CURRENT_VERSION,
        title: remote.title || 'New Goldleaf Update Available',
        releasedAt: remote.releasedAt || CURRENT_DATE,
        highlights: Array.isArray(remote.highlights) && remote.highlights.length
          ? remote.highlights
          : GL_RELEASES[0].notes
      };
    }
    const latest = GL_RELEASES[0];
    return {
      version: CURRENT_VERSION,
      title: latest.title,
      releasedAt: latest.date,
      highlights: latest.notes
    };
  }

  function ensureUpdateStyles() {
    if (document.getElementById('glUpdateUiStyles')) return;
    const style = document.createElement('style');
    style.id = 'glUpdateUiStyles';
    style.textContent = `
      @keyframes glFadeIn { from { opacity: 0; } to { opacity: 1; } }
      @keyframes glPopIn { from { opacity: 0; transform: translateY(8px) scale(.98); } to { opacity: 1; transform: translateY(0) scale(1); } }
      @keyframes glSpin { to { transform: rotate(360deg); } }
      #glUpdateModal { animation: glFadeIn .16s ease-out; backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px); padding: 12px; box-sizing: border-box; }
      #glUpdateModal .gl-update-modal-card { animation: glPopIn .18s ease-out; width: min(392px, calc(100vw - 24px)); max-width: 392px; max-height: calc(100dvh - 24px); display: flex; flex-direction: column; overflow: hidden; box-sizing: border-box; }
      #glUpdateModal .gl-update-modal-body { overflow: hidden; }
      .gl-update-overlay { position: fixed; inset: 0; z-index: 20000; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; background: rgba(10, 31, 21, 0.94); color: #f3ead9; font-family: system-ui, -apple-system, sans-serif; animation: glFadeIn .16s ease-out; backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); padding: 24px; text-align: center; }
      .gl-update-spinner { width: 38px; height: 38px; border-radius: 50%; border: 3px solid rgba(243, 234, 217, 0.22); border-top-color: #10b981; animation: glSpin .75s linear infinite; }
    `;
    document.head.appendChild(style);
  }

  function showApplyingOverlay(titleText, subText) {
    ensureUpdateStyles();
    let overlay = document.getElementById('glApplyingUpdateOverlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'glApplyingUpdateOverlay';
      overlay.className = 'gl-update-overlay';
      overlay.setAttribute('role', 'status');
      overlay.setAttribute('aria-live', 'polite');
      document.body.appendChild(overlay);
    }
    overlay.innerHTML = '<div class="gl-update-spinner" aria-hidden="true"></div>'
      + '<div style="font-size:16px;font-weight:750;letter-spacing:-0.2px">' + esc(titleText || 'Updating Goldleaf ERP…') + '</div>'
      + '<div style="font-size:12.5px;color:#c9c0b1;max-width:300px;line-height:1.45">' + esc(subText || 'Applying the latest version cleanly. Your records are safe.') + '</div>';
  }

  window.glCloseUpdatePrompt = function () {
    const modal = document.getElementById('glUpdateModal');
    if (modal) modal.remove();
  };

  window.glDismissUpdate = function () {
    try {
      const deferVer = getPendingTargetVersion() || '__pending__';
      localStorage.setItem('gl_deferred_update_version', deferVer);
      localStorage.setItem('gl_update_snooze', String(Date.now()));
    } catch (_) {}
    window.glCloseUpdatePrompt();
    if (typeof window.glUpdatePillVisibility === 'function') window.glUpdatePillVisibility(false);
    if (typeof window.erpSyncUpdatePill === 'function') window.erpSyncUpdatePill();
    if (typeof window.say === 'function') window.say('Update Later selected · Staying on v' + CURRENT_VERSION + '.');
  };

  window.glShowUpdatePrompt = function (reason = 'loaded') {
    if (reason !== 'manual') {
      const justAt = Number(sessionStorage.getItem('gl_just_updated_at') || 0);
      if (justAt && (Date.now() - justAt) < 20000) return;
    }
    if (!window.glIsShopUpdatesEnabled()) {
      if (typeof window.say === 'function') window.say('Software updates are paused for this shop by Super Admin.');
      return;
    }
    ensureUpdateStyles();
    const info = getActiveReleaseBannerData();
    const existing = document.getElementById('glUpdateModal');
    if (existing) {
      const isHidden = existing.classList.contains('hidden') || existing.style.display === 'none';
      if (!isHidden && existing.dataset.version === String(info.version) && existing.dataset.reason === String(reason)) return;
      existing.remove();
    }

    const shortHighlights = (Array.isArray(info.highlights) ? info.highlights : []).slice(0, 2).map(text => {
      const clean = String(text || '').replace(/\s+/g, ' ').trim();
      return '<div style="display:flex;align-items:center;gap:6px;font-size:11px;color:var(--ink,#1e293b);line-height:1.3;min-width:0">'
        + '<span style="width:5px;height:5px;border-radius:50%;background:#10b981;flex:0 0 5px"></span>'
        + '<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;flex:1">' + esc(clean) + '</span>'
        + '</div>';
    }).join('');

    const html = '<div id="glUpdateModal" class="retail-modal-backdrop" data-version="' + esc(info.version) + '" data-reason="' + esc(reason) + '" role="dialog" aria-modal="true" style="z-index:10000;display:flex;align-items:center;justify-content:center">'
      + '<section class="retail-modal gl-update-modal-card" style="padding:0;border-radius:14px;box-shadow:0 18px 44px rgba(0,0,0,0.42);border:1px solid #8a7043">'
      + '<div style="background:linear-gradient(135deg,#133726,#0a1f15);color:#fff;padding:11px 14px;display:flex;align-items:center;justify-content:space-between;gap:8px;border-bottom:1px solid rgba(212,175,55,0.28)">'
      + '<div style="display:flex;align-items:center;gap:9px;min-width:0">'
      + '<span style="width:28px;height:28px;border-radius:8px;background:linear-gradient(135deg,#10b981,#059669);display:inline-grid;place-items:center;color:#fff;box-shadow:0 2px 8px rgba(16,185,129,0.35);flex-shrink:0" aria-hidden="true"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5"/><polyline points="5 12 12 5 19 12"/></svg></span>'
      + '<div style="min-width:0">'
      + '<h2 style="margin:0;font-size:14.5px;color:#f5edd9;font-weight:750;letter-spacing:-0.15px;line-height:1.2">' + (reason === 'waiting' || isRemoteNewer(updateState.remoteRelease) ? 'New Update Ready' : 'Goldleaf ERP Updated') + '</h2>'
      + '<p style="margin:1px 0 0;font-size:10.8px;color:#c9c0b1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">v' + esc(info.version) + ' · ' + esc(info.releasedAt) + '</p>'
      + '</div>'
      + '</div>'
      + '<button type="button" onclick="glDismissUpdate()" style="background:transparent;border:0;color:#f3ead9;font-size:18px;cursor:pointer;min-height:28px;height:28px;width:28px;padding:0;line-height:1;flex-shrink:0" aria-label="Close">✕</button>'
      + '</div>'
      + '<div class="gl-update-modal-body" style="padding:12px 14px 11px;font-size:12px;line-height:1.4;background:var(--white,#fff);color:var(--ink,#172a21)">'
      + '<div style="background:linear-gradient(135deg,#f0fdf4,#e8f5e9);border:1px solid #bbf7d0;border-radius:9px;padding:8px 10px;margin-bottom:9px">'
      + '<b style="font-size:12px;color:#065f46;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;line-height:1.3">' + esc(info.title) + '</b>'
      + '<span style="display:block;margin-top:2px;font-size:10.8px;color:#047857">Updates cleanly — all local &amp; cloud records stay 100% safe.</span>'
      + '</div>'
      + (shortHighlights ? '<div style="display:grid;gap:4px;margin-bottom:11px;padding:0 2px">' + shortHighlights + '</div>' : '')
      + '<div class="gl-update-modal-actions" style="display:grid;grid-template-columns:1fr 1.35fr;gap:8px;align-items:center">'
      + '<button type="button" class="gl-update-not-now-btn" onclick="glDismissUpdate()" style="min-height:36px;height:36px;padding:0 12px;font-size:12px;font-weight:650;border-radius:9px;border:1px solid var(--line,#cbd5e1);background:#f8fafc;color:var(--ink,#334155);cursor:pointer">Update Later</button>'
      + '<button type="button" class="primary gl-update-now-btn" onclick="glApplyUpdate()" style="min-height:36px;height:36px;padding:0 14px;font-size:12.2px;font-weight:750;border-radius:9px;background:linear-gradient(135deg,#059669,#047857);border:1px solid #059669;color:#fff;cursor:pointer;box-shadow:0 3px 10px rgba(5,150,105,0.28)">⚡ Update Now</button>'
      + '</div>'
      + '<div style="text-align:center;margin-top:7px">'
      + '<button type="button" onclick="glCloseUpdatePrompt();go(\'Update History\')" style="background:transparent;border:0;color:var(--gold,#9a7432);font-size:10.8px;font-weight:650;min-height:22px;height:auto;padding:2px 6px;cursor:pointer;text-decoration:underline">View full details in Update History</button>'
      + '</div>'
      + '</div>'
      + '</section>'
      + '</div>';
    document.body.insertAdjacentHTML('beforeend', html);
    if (typeof window.erpSyncUpdatePill === 'function') window.erpSyncUpdatePill();
  };

  window.glApplyUpdate = async function () {
    if (!window.glIsShopUpdatesEnabled()) {
      if (typeof window.say === 'function') window.say('Updates are paused for this shop by Super Admin.');
      return;
    }
    const targetVer = updateState.remoteRelease?.version || CURRENT_VERSION;
    try {
      localStorage.setItem('gl_last_promoted_version', targetVer);
      localStorage.removeItem('gl_deferred_update_version');
      localStorage.removeItem('gl_update_snooze');
      sessionStorage.setItem('gl_update_success_banner', targetVer);
    } catch (_) {}

    const waitingWorker = window.glPendingWorker || window.glSwRegistration?.waiting || null;
    window.glUpdateAvailable = false;
    if (typeof window.glUpdatePillVisibility === 'function') window.glUpdatePillVisibility(false);
    if (typeof window.glCloseUpdatePrompt === 'function') window.glCloseUpdatePrompt();

    showApplyingOverlay('Updating to v' + targetVer + '…', 'Clearing old cached files and loading the latest version cleanly.');

    // Always purge stale shell caches & register/update/activate Service Worker ONLY on explicit Update Now
    try {
      await Promise.race([
        (async () => {
          if ('caches' in window) {
            const keys = await caches.keys().catch(() => []);
            await Promise.all(keys.map(k => caches.delete(k).catch(() => {})));
          }
          if ('serviceWorker' in navigator) {
            let reg = window.glSwRegistration || await navigator.serviceWorker.getRegistration('./').catch(() => null);
            if (!reg) {
              reg = await navigator.serviceWorker.register('./service-worker.js', { scope: './', updateViaCache: 'none' }).catch(() => null);
            }
            const w = waitingWorker || reg?.waiting;
            if (reg?.active) { try { reg.active.postMessage({ type: 'CLEAR_CACHES' }); } catch (_) {} }
            if (w) { try { w.postMessage({ type: 'SKIP_WAITING' }); } catch (_) {} }
            if (reg) await reg.update().catch(() => {});
            if (reg?.waiting) { try { reg.waiting.postMessage({ type: 'SKIP_WAITING' }); } catch (_) {} }
          }
        })(),
        new Promise(r => setTimeout(r, 1800))
      ]);
    } catch (_) {}

    try { sessionStorage.setItem('gl_just_updated_at', String(Date.now())); } catch (_) {}
    const url = new URL(window.location.href);
    url.searchParams.set('gl_fresh', '1');
    url.searchParams.set('_upd', String(Date.now()));
    window.location.replace(url.toString());
  };

  window.glForceHardRefresh = async function () {
    try {
      localStorage.removeItem('gl_deferred_update_version');
      sessionStorage.setItem('gl_just_updated_at', String(Date.now()));
    } catch (_) {}
    showApplyingOverlay('Refreshing Goldleaf ERP…', 'Loading latest build…');
    try {
      await Promise.race([
        (async () => {
          if ('serviceWorker' in navigator) {
            const reg = await navigator.serviceWorker.getRegistration('./').catch(() => null);
            if (reg?.waiting) { try { reg.waiting.postMessage({ type: 'SKIP_WAITING' }); } catch (_) {} }
            if (reg?.active) { try { reg.active.postMessage({ type: 'CLEAR_CACHES' }); } catch (_) {} }
          }
          if ('caches' in window) {
            const keys = await caches.keys().catch(() => []);
            await Promise.all(keys.map(k => caches.delete(k).catch(() => {})));
          }
        })(),
        new Promise(r => setTimeout(r, 350))
      ]);
    } catch (_) {}
    try { sessionStorage.setItem('gl_update_success_banner', updateState.remoteRelease?.version || CURRENT_VERSION); } catch (_) {}
    const url = new URL(window.location.href);
    url.searchParams.set('gl_fresh', '1');
    url.searchParams.set('_upd', String(Date.now()));
    window.location.replace(url.toString());
  };

  async function detectSwStatus() {
    if (!('serviceWorker' in navigator)) {
      updateState.swState = 'Not supported';
      return;
    }
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) window.glSwRegistration = reg;
      if (!reg) updateState.swState = 'Not registered';
      else if (reg.waiting) updateState.swState = 'Update waiting to install';
      else if (reg.installing) updateState.swState = 'Installing update...';
      else if (reg.active) updateState.swState = 'Active · Offline ready';
      else updateState.swState = 'Standby';
    } catch (e) {
      updateState.swState = 'Unavailable';
    }
  }

  function isUpdateHistoryPage() {
    return (typeof page !== 'undefined' && page === 'Update History') || !!document.getElementById('glReleaseTimeline');
  }

  window.glCheckForUpdate = async function (manual = false) {
    if (!manual) {
      const justAt = Number(sessionStorage.getItem('gl_just_updated_at') || 0);
      if (justAt && (Date.now() - justAt) < 20000) return;
    }
    if (!window.glIsShopUpdatesEnabled()) {
      window.glUpdateAvailable = false;
      window.glPendingWorker = null;
      updateState.status = 'up-to-date';
      if (typeof window.erpSyncUpdatePill === 'function') window.erpSyncUpdatePill();
      if (manual && typeof window.say === 'function') window.say('Software updates are currently managed by Super Admin.');
      if (isUpdateHistoryPage()) render();
      return;
    }
    if (updateState.status === 'checking') return;
    if (!navigator.onLine) {
      updateState.status = 'offline';
      updateState.lastCheckedAt = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      if (manual && typeof window.say === 'function') window.say('You are offline. Connect to internet to check for updates.');
      if (isUpdateHistoryPage()) render();
      return;
    }

    updateState.status = 'checking';
    if (manual && isUpdateHistoryPage()) render();

    try {
      const res = await fetch('./version.json?t=' + Date.now(), { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        updateState.remoteRelease = data;
        if (isRemoteNewer(data)) {
          window.glUpdateAvailable = true;
          updateState.status = 'update-available';
        } else {
          window.glUpdateAvailable = false;
          window.glPendingWorker = null;
          updateState.status = 'up-to-date';
          try { localStorage.removeItem('gl_deferred_update_version'); } catch (_) {}
        }
      } else {
        window.glUpdateAvailable = false;
        updateState.status = 'up-to-date';
      }
    } catch (e) {
      updateState.status = 'error';
    }

    await detectSwStatus();
    updateState.lastCheckedAt = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    if (typeof window.erpSyncUpdatePill === 'function') window.erpSyncUpdatePill();

    if (manual) {
      if (updateState.status === 'update-available') {
        window.glShowUpdatePrompt('waiting');
      } else if (updateState.status === 'up-to-date' && typeof window.say === 'function') {
        window.say('You are on the latest Goldleaf version (v' + CURRENT_VERSION + ').');
      }
    }
    if (isUpdateHistoryPage()) render();
  };

  window.glSetUpdateFilter = function (category) {
    updateState.category = category || 'All Releases';
    if (isUpdateHistoryPage()) render();
  };

  window.glSetUpdateSearch = function (val) {
    updateState.search = String(val || '');
    const list = document.getElementById('glReleaseTimeline');
    if (list) list.innerHTML = renderReleaseCards();
  };

  function renderReleaseCards() {
    const q = updateState.search.trim().toLowerCase();
    const filtered = GL_RELEASES.filter(rel => {
      if (updateState.category !== 'All Releases' && rel.category !== updateState.category) return false;
      if (!q) return true;
      return (rel.version + ' ' + rel.title + ' ' + rel.category + ' ' + rel.notes.join(' ')).toLowerCase().includes(q);
    });

    if (!filtered.length) {
      return '<div class="empty">No release notes match your search or filter.</div>';
    }

    return filtered.map(rel => {
      const isCurrent = rel.version === CURRENT_VERSION;
      const badgeBg = isCurrent ? 'background:#059669;color:#fff' : 'background:var(--mint,#eef2ef);color:var(--green,#133726)';
      return '<article class="release-note gl-release-card" style="padding:14px 16px;margin:0 0 12px;border:1px solid var(--line);border-radius:12px;background:var(--white)">'
        + '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px">'
        + '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">'
        + '<span style="padding:3px 9px;border-radius:999px;font-size:11px;font-weight:750;' + badgeBg + '">v' + esc(rel.version) + (isCurrent ? ' · Current' : '') + '</span>'
        + '<span style="font-size:11.5px;color:var(--muted);font-weight:600">' + esc(rel.date) + '</span>'
        + '<span style="padding:2px 8px;border-radius:6px;font-size:10.5px;border:1px solid var(--line);color:var(--muted)">' + esc(rel.category) + '</span>'
        + '</div>'
        + '</div>'
        + '<h3 style="margin:4px 0 6px;font-size:15px;color:var(--ink)">' + esc(rel.title) + '</h3>'
        + '<ul style="margin:0;padding-left:18px;color:var(--muted);line-height:1.65;font-size:13px">'
        + rel.notes.map(n => '<li>' + esc(n) + '</li>').join('')
        + '</ul>'
        + '</article>';
    }).join('');
  }

  window.updateHistoryView = function () {
    const shopUpdatesOn = window.glIsShopUpdatesEnabled();
    const updateReady = shopUpdatesOn && window.glIsUpdatePending();
    const statusText = !shopUpdatesOn
      ? 'Updates Managed by Super Admin'
      : updateState.status === 'checking'
        ? 'Checking server for updates...'
        : updateReady
          ? 'Update available (v' + esc(updateState.remoteRelease?.version || CURRENT_VERSION) + ')'
          : updateState.status === 'offline'
            ? 'Offline mode'
            : 'Up to date · Running latest release';
    const statusBadgeColor = !shopUpdatesOn ? '#475569' : updateReady ? '#b45309' : updateState.status === 'offline' ? '#64748b' : '#059669';

    return header('Software Update Center & complete release timeline.')
      + '<section class="panel gl-update-hero" style="border:1px solid var(--line)">'
      + '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:14px">'
      + '<div>'
      + '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px">'
      + '<span style="padding:4px 10px;border-radius:999px;font-size:11px;font-weight:750;background:' + statusBadgeColor + ';color:#fff">' + esc(statusText) + '</span>'
      + '<span style="font-size:11.5px;color:var(--muted)">' + (updateState.lastCheckedAt ? 'Last checked: ' + esc(updateState.lastCheckedAt) : 'Auto-checks on load & focus') + '</span>'
      + '</div>'
      + '<h2 style="margin:0 0 4px">Goldleaf ERP v' + esc(CURRENT_VERSION) + '</h2>'
      + '<p class="muted" style="margin:0">Build <code>' + esc(CURRENT_BUILD) + '</code> · Released ' + esc(CURRENT_DATE) + ' · Angular <code>v' + esc(window.glAngularVersion || '22.3') + '</code> · SW: ' + esc(updateState.swState) + '</p>'
      + '</div>'
      + '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">'
      + (updateReady ? '<button type="button" class="primary" onclick="glShowUpdatePrompt(\'waiting\')">⚡ Install Update Now (v' + esc(updateState.remoteRelease?.version || CURRENT_VERSION) + ')</button>' : '')
      + (shopUpdatesOn ? '<button type="button" class="' + (updateReady ? '' : 'primary') + '" onclick="glCheckForUpdate(true)" ' + (updateState.status === 'checking' ? 'disabled' : '') + '>' + (updateState.status === 'checking' ? 'Checking…' : '↻ Check for Updates') + '</button>' : '')
      + ('<button type="button" onclick="glForceHardRefresh()" title="Clears cached shell files and reloads fresh from server">⚡ Force Refresh App</button>')
      + '<button type="button" onclick="glDownloadApkUpdate()" title="Download Latest Secure Android APK (v' + esc(updateState.remoteRelease?.apkVersion || CURRENT_VERSION) + ' · Build ' + esc(updateState.remoteRelease?.apkVersionCode || 14) + ')" style="display:inline-flex;align-items:center;gap:6px;background:linear-gradient(135deg,#0f3d28,#196846);color:#fdf2d0;border:1.5px solid #d4af37;font-weight:800">📲 Latest Android APK (v' + esc(updateState.remoteRelease?.apkVersionCode || 14) + ')</button>'
      + '<button type="button" onclick="glCheckAppUpdateStatus()" title="Verify live if your installed App & APK are on the latest version" style="display:inline-flex;align-items:center;gap:5px;border:1.5px solid #0f4c32;background:#ecfdf5;color:#0f4c32;font-weight:800">🔍 Check App Status</button>'
      + '</div>'
      + '</div>'
      + '<div id="glAppUpdateVerifyBox" style="display:none;margin-top:10px;padding:10px 12px;border-radius:9px;border:1px solid #cbd5ce;background:#f8faf9"></div>'
      + '</section>'
      + '<section class="panel">'
      + '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px">'
      + '<h2 style="margin:0">Release Timeline</h2>'
      + '<input type="search" placeholder="Search updates (e.g. Reports, Accounts, Thermal)…" value="' + esc(updateState.search) + '" oninput="glSetUpdateSearch(this.value)" style="min-width:240px;max-width:340px;min-height:36px;padding:6px 10px;border-radius:8px;border:1px solid var(--line)">'
      + '</div>'
      + '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:14px">'
      + RELEASE_CATEGORIES.map(cat => '<button type="button" class="' + (updateState.category === cat ? 'primary' : '') + '" style="min-height:32px;padding:4px 10px;font-size:11.5px;border-radius:999px" onclick="glSetUpdateFilter(\'' + esc(cat) + '\')">' + esc(cat) + '</button>').join('')
      + '</div>'
      + '<div id="glReleaseTimeline">' + renderReleaseCards() + '</div>'
      + '</section>';
  };

  window.appVersionFooter = function () {
    return '<div class="app-version"><span>Goldleaf v' + CURRENT_VERSION + ' · ' + CURRENT_DATE + '</span><button type="button" onclick="go(\'Update History\')">Update Center</button></div>';
  };

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', event => {
      if (event.data?.type === 'SW_ACTIVATED') {
        window.glPendingWorker = null;
        detectSwStatus();
        if (typeof window.erpSyncUpdatePill === 'function') window.erpSyncUpdatePill();
      }
    });
  }

  if (typeof window.erpSyncUpdatePill === 'function') window.erpSyncUpdatePill();

  window.addEventListener('load', () => {
    detectSwStatus();
    setTimeout(() => {
      if (navigator.onLine) window.glCheckForUpdate(false);
    }, 2500);
  });
})();
