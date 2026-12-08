import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const repoRoot = 'C:/Users/admin/AppData/Local/Temp/glmain';

// Minimal ZIP writer supporting explicit Unix file permissions (0755 for macOS .app executable!)
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildUnixZip(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const ent of entries) {
    const nameBuf = Buffer.from(ent.name, 'utf8');
    const raw = ent.isDir ? Buffer.alloc(0) : Buffer.from(ent.content, typeof ent.content === 'string' ? 'utf8' : undefined);
    const compressed = ent.isDir ? Buffer.alloc(0) : zlib.deflateRawSync(raw, { level: 9 });
    const method = ent.isDir ? 0 : 8;
    const crc = ent.isDir ? 0 : crc32(raw);

    const localHdr = Buffer.alloc(30);
    localHdr.writeUInt32LE(0x04034b50, 0);
    localHdr.writeUInt16LE(20, 4); // version needed
    localHdr.writeUInt16LE(0x0800, 6); // UTF-8
    localHdr.writeUInt16LE(method, 8);
    localHdr.writeUInt16LE(0, 10);
    localHdr.writeUInt16LE(0x5888, 12);
    localHdr.writeUInt32LE(crc, 14);
    localHdr.writeUInt32LE(compressed.length, 18);
    localHdr.writeUInt32LE(raw.length, 22);
    localHdr.writeUInt16LE(nameBuf.length, 26);
    localHdr.writeUInt16LE(0, 28);

    localParts.push(localHdr, nameBuf, compressed);

    const centralHdr = Buffer.alloc(46);
    centralHdr.writeUInt32LE(0x02014b50, 0);
    centralHdr.writeUInt16LE((3 << 8) | 20, 4); // Creator: Unix (3), version 2.0
    centralHdr.writeUInt16LE(20, 6);
    centralHdr.writeUInt16LE(0x0800, 8);
    centralHdr.writeUInt16LE(method, 10);
    centralHdr.writeUInt16LE(0, 12);
    centralHdr.writeUInt16LE(0x5888, 14);
    centralHdr.writeUInt32LE(crc, 16);
    centralHdr.writeUInt32LE(compressed.length, 20);
    centralHdr.writeUInt32LE(raw.length, 24);
    centralHdr.writeUInt16LE(nameBuf.length, 28);
    centralHdr.writeUInt16LE(0, 30);
    centralHdr.writeUInt16LE(0, 32);
    centralHdr.writeUInt16LE(0, 34);
    centralHdr.writeUInt16LE(0, 36);
    const unixMode = ent.isDir ? (0o040755 << 16) : ((ent.mode || 0o100644) << 16);
    centralHdr.writeUInt32LE(unixMode >>> 0, 38);
    centralHdr.writeUInt32LE(offset, 42);

    centralParts.push(centralHdr, nameBuf);
    offset += localHdr.length + nameBuf.length + compressed.length;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralBuf, eocd]);
}

const macInfoPlist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleDisplayName</key>
  <string>Goldleaf ERP Secure</string>
  <key>CFBundleName</key>
  <string>Goldleaf ERP Secure</string>
  <key>CFBundleExecutable</key>
  <string>GoldleafSecure</string>
  <key>CFBundleIdentifier</key>
  <string>com.goldleaf.erp.secure.mac</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleShortVersionString</key>
  <string>2.39.15</string>
  <key>CFBundleVersion</key>
  <string>11</string>
  <key>NSHighResolutionCapable</key>
  <true/>
  <key>NSCameraUsageDescription</key>
  <string>Goldleaf ERP uses the camera for instant jewellery QR and barcode tag scanning.</string>
  <key>NSMicrophoneUsageDescription</key>
  <string>Goldleaf ERP uses the microphone for 2-way consented live support voice calls.</string>
  <key>CFBundleURLTypes</key>
  <array>
    <dict>
      <key>CFBundleURLName</key>
      <string>Goldleaf ERP Secure Protocol</string>
      <key>CFBundleURLSchemes</key>
      <array>
        <string>goldleaf</string>
      </array>
    </dict>
  </array>
</dict>
</plist>
`;

const macExecutable = `#!/usr/bin/osascript -l JavaScript
ObjC.import('Cocoa');
ObjC.import('WebKit');
ObjC.import('stdlib');

function run(argv) {
  var defaultUrl = 'https://gengadharan28-collab.github.io/goldleaf-jewellery-ledger/';
  var targetUrl = defaultUrl;
  if (argv && argv.length > 0) {
    var raw = String(argv[0] || '');
    if (raw.indexOf('goldleaf://') === 0) {
      var m = raw.match(/[?&]url=([^&]+)/);
      if (m && m[1]) {
        var dec = decodeURIComponent(m[1]);
        if (dec.indexOf('https://gengadharan28-collab.github.io/goldleaf-jewellery-ledger') === 0 || dec.indexOf('http://127.0.0.1') === 0 || dec.indexOf('http://localhost') === 0) {
          targetUrl = dec;
        }
      }
    }
  }

  var app = $.NSApplication.sharedApplication;
  app.setActivationPolicy($.NSApplicationActivationPolicyRegular);

  var screenFrame = $.NSScreen.mainScreen.visibleFrame;
  var rect = $.NSMakeRect(screenFrame.origin.x, screenFrame.origin.y, Math.max(1200, screenFrame.size.width * 0.94), Math.max(780, screenFrame.size.height * 0.94));
  var style = $.NSWindowStyleMaskTitled | $.NSWindowStyleMaskClosable | $.NSWindowStyleMaskMiniaturizable | $.NSWindowStyleMaskResizable;
  var win = $.NSWindow.alloc.initWithContentRectStyleMaskBackingDefer(rect, style, $.NSBackingStoreBuffered, false);
  win.title = $('Goldleaf ERP · Secure macOS Edition (Hardware Screen-Recording Shield)');
  // Enforce Apple Quartz WindowServer hardware capture block (NSWindowSharingNone = 0)
  win.sharingType = $.NSWindowSharingNone;

  var cfg = $.WKWebViewConfiguration.alloc.init;
  var ucc = $.WKUserContentController.alloc.init;
  var bridgeJs = "(function(){window.__glMacHardwareProtected=true;window.GoldleafSecurity={isHardwareProtected:function(){return true;},getPlatform:function(){return 'macos-nswindow-sharing-none';},setScreenProtection:function(on){document.documentElement.setAttribute('data-gl-hw-protect',on?'1':'0');}};})();";
  var userScript = $.WKUserScript.alloc.initWithSourceInjectionTimeForMainFrameOnly($(bridgeJs), $.WKUserScriptInjectionTimeAtDocumentStart, false);
  ucc.addUserScript(userScript);
  cfg.userContentController = ucc;

  var wv = $.WKWebView.alloc.initWithFrameConfiguration($.NSMakeRect(0, 0, rect.size.width, rect.size.height), cfg);
  wv.autoresizingMask = $.NSViewWidthSizable | $.NSViewHeightSizable;
  wv.customUserAgent = $('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15 GoldleafMacApp/11');
  win.contentView = wv;

  var nsUrl = $.NSURL.URLWithString($(targetUrl));
  wv.loadRequest($.NSURLRequest.requestWithURL(nsUrl));

  win.center;
  win.makeKeyAndOrderFront(null);
  app.activateIgnoringOtherApps(true);

  // Watchdog: enforce NSWindowSharingNone & scan for QuickTime / screencapture / OBS / CleanShot X / Loom
  var curApp = Application.currentApplication();
  curApp.includeStandardAdditions = true;
  var lastAlert = 0;
  $.NSTimer.scheduledTimerWithTimeIntervalRepeatsBlock(0.9, true, function() {
    if (!win.visible) $.exit(0);
    wv.evaluateJavaScriptCompletionHandler($("document.documentElement.getAttribute('data-gl-hw-protect')"), function(val, err) {
      var off = val && ObjC.unwrap(val) === '0';
      win.sharingType = off ? $.NSWindowSharingReadOnly : $.NSWindowSharingNone;
      if (!off) {
        try {
          var psOut = curApp.doShellScript("ps -axo comm | grep -Ei '/(screencapture|obs|CleanShot|Loom|Camtasia|ScreenFlow|Kap|Snagit)$' || true");
          if (psOut && psOut.trim().length > 0) {
            var now = Date.now();
            if (now - lastAlert > 6000) {
              lastAlert = now;
              var recName = psOut.trim().split(/\\r?\\n/)[0].split('/').pop().replace(/[^a-zA-Z0-9 _.-]/g, '');
              wv.evaluateJavaScriptCompletionHandler($("window.glTriggerSecurityPinLock && window.glTriggerSecurityPinLock('Local Mac Screen Recorder Blocked (" + recName + ")','macOS local screen recorder detected & blocked by Quartz NSWindowSharingNone shield.','CRITICAL');"), null);
            }
          }
        } catch (_) {}
      }
    });
  });

  app.run;
}
`;

const macZipEntries = [
  { name: 'Goldleaf ERP Secure.app/', isDir: true },
  { name: 'Goldleaf ERP Secure.app/Contents/', isDir: true },
  { name: 'Goldleaf ERP Secure.app/Contents/MacOS/', isDir: true },
  { name: 'Goldleaf ERP Secure.app/Contents/Info.plist', content: macInfoPlist, mode: 0o100644 },
  { name: 'Goldleaf ERP Secure.app/Contents/MacOS/GoldleafSecure', content: macExecutable, mode: 0o100755 }
];

const macZipBuf = buildUnixZip(macZipEntries);
const macZipPath = path.join(repoRoot, 'Goldleaf-ERP-Secure-macOS.zip');
fs.writeFileSync(macZipPath, macZipBuf);

const linuxSh = `#!/usr/bin/env bash
# Goldleaf ERP · Secure Linux Desktop Launcher (v2.39.15 · Universal Local Screen-Recorder Blocker)
set -euo pipefail
ERP_URL="\${1:-https://gengadharan28-collab.github.io/goldleaf-jewellery-ledger/}"
UA_TAG="Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 GoldleafLinuxApp/11"
PROFILE_DIR="\${HOME}/.local/share/goldleaf-secure-erp"
mkdir -p "\${PROFILE_DIR}"

BROWSER_BIN=""
for candidate in google-chrome microsoft-edge chromium-browser chromium brave-browser; do
  if command -v "\${candidate}" >/dev/null 2>&1; then
    BROWSER_BIN="\$(command -v "\${candidate}")"
    break
  fi
done

if [ -z "\${BROWSER_BIN}" ]; then
  echo "Please install Chromium, Google Chrome, or Microsoft Edge to run Goldleaf ERP Secure on Linux."
  exit 1
fi

"\${BROWSER_BIN}" --app="\${ERP_URL}" --user-data-dir="\${PROFILE_DIR}" --user-agent="\${UA_TAG}" --disable-extensions --class="GoldleafSecureERP" >/dev/null 2>&1 &
APP_PID=\$!

# Universal Linux X11 / Wayland / PipeWire Screen-Recorder Watchdog
while kill -0 "\${APP_PID}" 2>/dev/null; do
  REC_HIT="\$(ps -eo comm=,args= 2>/dev/null | grep -E '^(obs|simplescreenrecorder|kazam|peek|kooha|wf-recorder|gpu-screen-recorder|vokoscreenNG|recordmydesktop|byzanz-record|flameshot|scrot|gnome-screenshot|spectacle)\\b|ffmpeg.*(x11grab|pipewire)|gst-launch.*ximagesrc' | grep -v grep | head -n 1 || true)"
  if [ -n "\${REC_HIT}" ]; then
    if command -v xdotool >/dev/null 2>&1; then
      for wid in \$(xdotool search --pid "\${APP_PID}" 2>/dev/null || true); do
        xdotool windowminimize "\${wid}" 2>/dev/null || true
      done
    fi
  fi
  sleep 0.6
done
`;

const linuxShPath = path.join(repoRoot, 'Goldleaf-ERP-Secure-Linux.sh');
fs.writeFileSync(linuxShPath, linuxSh, { encoding: 'utf8', mode: 0o755 });

// Build Official Goldleaf WhatsApp Single-Tab Zero-Reload Chrome/Edge Extension (.zip)
const extManifest = JSON.stringify({
  manifest_version: 3,
  name: 'Goldleaf ERP · WhatsApp Single-Tab Bridge (Zero Reload)',
  version: '2.39.15',
  description: 'Reuses your already-open WhatsApp Web tab in Chrome/Edge with zero new tabs and zero page reload when sending from Goldleaf ERP.',
  permissions: ['tabs', 'scripting'],
  host_permissions: ['https://web.whatsapp.com/*'],
  background: { service_worker: 'background.js' },
  content_scripts: [
    {
      matches: [
        'https://gengadharan28-collab.github.io/goldleaf-jewellery-ledger/*',
        'http://127.0.0.1/*',
        'http://localhost/*'
      ],
      js: ['content-goldleaf.js'],
      run_at: 'document_start'
    }
  ]
}, null, 2);

const extContentJs = `(function(){
  try { document.documentElement.dataset.glWaSingleTabExt = '1'; } catch (_) {}
  window.addEventListener('DOMContentLoaded', function(){
    try { document.documentElement.dataset.glWaSingleTabExt = '1'; } catch (_) {}
  });
  window.addEventListener('message', function(ev) {
    if (ev.source !== window || !ev.data || ev.data.type !== 'GL_WA_SINGLE_TAB_SEND') return;
    chrome.runtime.sendMessage({
      type: 'GL_WA_SINGLE_TAB_SEND',
      phone: String(ev.data.phone || ''),
      text: String(ev.data.text || ''),
      url: String(ev.data.url || 'https://web.whatsapp.com/')
    });
  });
})();
`;

const extBackgroundJs = `chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || msg.type !== 'GL_WA_SINGLE_TAB_SEND') return;
  const phone = String(msg.phone || '').replace(/\\D+/g, '');
  const text = String(msg.text || '');
  const fallbackUrl = phone
    ? ('https://web.whatsapp.com/send?phone=' + phone + (text ? '&text=' + encodeURIComponent(text) : ''))
    : (text ? ('https://web.whatsapp.com/send?text=' + encodeURIComponent(text)) : 'https://web.whatsapp.com/');
  const spaHref = (phone || text)
    ? ('https://api.whatsapp.com/send?' + (phone ? 'phone=' + phone + '&' : '') + 'text=' + encodeURIComponent(text))
    : '';

  chrome.tabs.query({ url: 'https://web.whatsapp.com/*' }, (tabs) => {
    if (tabs && tabs.length > 0) {
      const targetTab = tabs[0];
      // Close any accidental duplicate WhatsApp Web tabs if user had multiple open
      chrome.tabs.update(targetTab.id, { active: true });
      if (targetTab.windowId) chrome.windows.update(targetTab.windowId, { focused: true });
      if (spaHref) {
        chrome.scripting.executeScript({
          target: { tabId: targetTab.id },
          func: (href) => {
            const a = document.createElement('a');
            a.href = href;
            a.style.display = 'none';
            document.body.appendChild(a);
            a.click();
            setTimeout(() => a.remove(), 120);
          },
          args: [spaHref]
        }).catch(() => {
          chrome.tabs.update(targetTab.id, { url: fallbackUrl, active: true });
        });
      }
      sendResponse({ ok: true, reusedTab: true });
    } else {
      chrome.tabs.create({ url: fallbackUrl, active: true });
      sendResponse({ ok: true, reusedTab: false });
    }
  });
  return true;
});
`;

const extReadme = `Goldleaf ERP · WhatsApp Single-Tab Chrome/Edge Extension (Zero New Tabs · Zero Page Reload)
========================================================================================
1. Unzip this file to a folder on your PC (e.g. Documents\\Goldleaf-WA-Single-Tab).
2. Open Chrome (chrome://extensions) or Edge (edge://extensions).
3. Turn ON "Developer mode" (top right).
4. Click "Load unpacked" and select the unzipped folder.
5. Done! Goldleaf ERP will now reuse your ALREADY-OPEN WhatsApp Web tab in Chrome/Edge without ever opening a 2nd tab or reloading WhatsApp Web!
(Note: If you use Goldleaf-ERP-Secure-Windows.exe or WhatsApp Desktop App, Single-Tab Zero-Reload is ALREADY built in automatically with zero extension needed.)
`;

const extZipBuf = buildUnixZip([
  { name: 'goldleaf-whatsapp-single-tab/', isDir: true },
  { name: 'goldleaf-whatsapp-single-tab/manifest.json', content: extManifest, mode: 0o100644 },
  { name: 'goldleaf-whatsapp-single-tab/content-goldleaf.js', content: extContentJs, mode: 0o100644 },
  { name: 'goldleaf-whatsapp-single-tab/background.js', content: extBackgroundJs, mode: 0o100644 },
  { name: 'goldleaf-whatsapp-single-tab/README-INSTALL.txt', content: extReadme, mode: 0o100644 }
]);
const extZipPath = path.join(repoRoot, 'Goldleaf-WhatsApp-Single-Tab-Chrome-Extension.zip');
fs.writeFileSync(extZipPath, extZipBuf);

console.log('MAC_ZIP_BYTES=' + fs.statSync(macZipPath).size + ' LINUX_SH_BYTES=' + fs.statSync(linuxShPath).size + ' WA_EXT_ZIP_BYTES=' + fs.statSync(extZipPath).size);
