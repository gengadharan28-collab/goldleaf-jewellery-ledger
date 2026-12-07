// Goldleaf Universal UI Appearance, Font, Style, Size, Layout & Colour Studio (v2.38.79)
// Compact side-by-side studio on Mobile (2-col) and Desktop (3/4/5-col) with 20 fonts,
// separate Heading font, full font styles (boldness, italic/small-caps, case, letter-spacing,
// line-height, crispness), 6 size sliders, corner roundness, density, shadows, zebra rows,
// 10 presets & 12 live colour pickers — applied universally across ALL ERP pages (strictly @media screen).
(function () {
  'use strict';

  const STORAGE_GLOBAL_KEY = 'goldleaf_ui_theme_studio_v1';
  const STORAGE_DEVICE_V2_PREFIX = 'goldleaf_ui_theme_device_v2';
  const STORAGE_DEVICE_PREFIX = 'goldleaf_ui_theme_device_v3';
  const DEVICE_INSTANCE_KEY = 'goldleaf_device_instance_id_v1';
  const CUSTOM_PRESETS_KEY = 'goldleaf_ui_theme_custom_presets_v2';
  const LOGIN_THEME_CACHE_PREFIX = 'goldleaf_ui_theme_login_cache_v3';

  function getDeviceInstanceId() {
    try {
      let id = localStorage.getItem(DEVICE_INSTANCE_KEY);
      if (!id || !/^[a-z0-9_-]{6,48}$/i.test(id)) {
        id = 'dev_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
        localStorage.setItem(DEVICE_INSTANCE_KEY, id);
      }
      return id;
    } catch (_) {
      return 'dev_local';
    }
  }

  // Strict platform split: 'app' (Android APK / Mobile App / Phone) vs 'desktop' (Desktop / Laptop Browser)
  function getPlatformKind() {
    try {
      if (window.__glForcePlatformKind === 'app' || window.__glForcePlatformKind === 'desktop') {
        return window.__glForcePlatformKind;
      }
      const ua = String(navigator?.userAgent || '');
      if (/GoldleafAPK\/|; wv\)|Android|iPhone|iPad|iPod|Mobile/i.test(ua)) return 'app';
      if (typeof window !== 'undefined' && window.innerWidth <= 760 && Number(navigator?.maxTouchPoints || 0) > 0) return 'app';
    } catch (_) {}
    return 'desktop';
  }
  window.glGetAppearancePlatformKind = getPlatformKind;

  function getShopId() {
    try {
      return String((typeof goldleafContext !== 'undefined' && goldleafContext?.shop_id) || window.goldleafContext?.shop_id || 'local').trim() || 'local';
    } catch (_) { return 'local'; }
  }

  function getUserId() {
    try {
      const uid = (typeof session !== 'undefined' && (session?.user?.id || session?.user?.email))
        || window.session?.user?.id || window.session?.user?.email
        || (localStorage.getItem('goldleaf_demo_active') === '1' ? 'demo' : 'local');
      return String(uid || 'local').trim().toLowerCase().replace(/[^a-z0-9._@-]/g, '_');
    } catch (_) { return 'local'; }
  }

  function getUserDisplay() {
    try {
      const email = (typeof session !== 'undefined' && session?.user?.email) || window.session?.user?.email || '';
      if (email) return email;
      if (localStorage.getItem('goldleaf_demo_active') === '1') return 'Demo Admin';
    } catch (_) {}
    return 'Current User';
  }

  function getDeviceInfo() {
    const plat = getPlatformKind();
    try {
      const ua = String(navigator?.userAgent || '');
      if (/GoldleafAPK\/|; wv\)/i.test(ua)) return { id: 'app', platform: 'app', icon: '📱', label: 'This Android App (APK)' };
      if (plat === 'app') return { id: 'mobile', platform: 'app', icon: '📱', label: 'This Mobile Device' };
    } catch (_) {}
    return { id: 'desktop', platform: 'desktop', icon: '💻', label: 'This Desktop' };
  }

  function isAdminUser() {
    try {
      const ctx = (typeof goldleafContext !== 'undefined' && goldleafContext) || window.goldleafContext || null;
      if (ctx) {
        if (ctx.is_super_admin === true) return true;
        if (window.glLoginRole === 'staff') return false;
        const r = String(ctx.role || '').trim().toLowerCase();
        if (r === 'owner' || r === 'admin' || r === 'shop_admin') return true;
        if (!r) return true; // Demo or legacy owner context without explicit member role
        // Staff / team member login ('user' | 'staff'): allow ONLY if explicitly assigned an Admin role in retail-user / Login Users docs
        const email = String((typeof session !== 'undefined' && session?.user?.email) || window.session?.user?.email || '').trim().toLowerCase();
        if (email && typeof db !== 'undefined' && Array.isArray(db?.retailDocuments)) {
          const uDoc = db.retailDocuments.find(x => x && (
            (x.kind === 'retail-user' && String(x.email || '').trim().toLowerCase() === email) ||
            ((x.kind === 'retail-master-item' || x.type === 'retail-master-item') && x.masterCat === 'Login Users' && String(x.code || '').trim().toLowerCase() === email)
          ));
          if (uDoc && /admin|owner/i.test(String(uDoc.role || uDoc.subGroup || uDoc.description || ''))) return true;
        }
        return false;
      }
      if (localStorage.getItem('goldleaf_demo_active') === '1') {
        return window.glLoginRole !== 'staff';
      }
    } catch (_) {}
    return false;
  }

  // Shop-wide studio gate (Admin + module enabled) vs Personal Device / Downloaded APK access (always allowed for this device!)
  function canManageShopAppearance() {
    try {
      const modAllowed = typeof window.glShopHasFeature === 'function'
        ? window.glShopHasFeature('theme_studio') === true
        : false;
      if (!modAllowed) return false;
      return isAdminUser() === true;
    } catch (_) {
      return false;
    }
  }
  function canAccessDeviceAppearance() {
    return true;
  }
  function canAccessAppearanceStudio() {
    return canAccessDeviceAppearance();
  }
  window.glCanAccessDeviceAppearance = canAccessDeviceAppearance;
  window.glCanManageShopAppearance = canManageShopAppearance;
  window.glCanAccessAppearanceStudio = canAccessDeviceAppearance;
  window.glIsAppearanceAdminUser = isAdminUser;

  const FONT_OPTIONS = [
    { id: 'inter', group: 'Modern Sans', label: 'Inter / Segoe UI (Default)', stack: 'Inter, "Segoe UI", Arial, sans-serif' },
    { id: 'segoe', group: 'Modern Sans', label: 'Segoe UI (Windows Crisp)', stack: '"Segoe UI", Tahoma, Arial, sans-serif' },
    { id: 'system', group: 'Modern Sans', label: 'System Modern UI', stack: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif' },
    { id: 'arial', group: 'Modern Sans', label: 'Arial / Helvetica', stack: 'Arial, Helvetica, sans-serif' },
    { id: 'calibri', group: 'Modern Sans', label: 'Calibri / Clean Office', stack: 'Calibri, "Segoe UI", Candara, Arial, sans-serif' },
    { id: 'verdana', group: 'High-Readability', label: 'Verdana (Wide Clear)', stack: 'Verdana, Geneva, Tahoma, sans-serif' },
    { id: 'tahoma', group: 'High-Readability', label: 'Tahoma (Compact Ledger)', stack: 'Tahoma, "Segoe UI", Geneva, sans-serif' },
    { id: 'trebuchet', group: 'High-Readability', label: 'Trebuchet MS (Showroom)', stack: '"Trebuchet MS", "Segoe UI", sans-serif' },
    { id: 'candara', group: 'High-Readability', label: 'Candara (Soft Humanist)', stack: 'Candara, "Segoe UI", Optima, Arial, sans-serif' },
    { id: 'franklin', group: 'Display & Geometric', label: 'Franklin Gothic (Strong)', stack: '"Franklin Gothic Medium", "Arial Narrow", Arial, sans-serif' },
    { id: 'century', group: 'Display & Geometric', label: 'Century Gothic (Geometric)', stack: '"Century Gothic", "Apple Gothic", "Segoe UI", sans-serif' },
    { id: 'bahnschrift', group: 'Display & Geometric', label: 'Bahnschrift / DIN (Tabular)', stack: 'Bahnschrift, "DIN Alternate", "Segoe UI", Arial, sans-serif' },
    { id: 'rounded', group: 'Display & Geometric', label: 'Rounded UI (Soft Friendly)', stack: 'ui-rounded, "Hiragino Maru Gothic ProN", "Segoe UI", Arial, sans-serif' },
    { id: 'tamil', group: 'Bilingual Tamil + EN', label: 'Nirmala UI (Tamil + EN Crisp)', stack: '"Nirmala UI", "Noto Sans Tamil", Latha, "Segoe UI", sans-serif' },
    { id: 'georgia', group: 'Luxury Serif', label: 'Georgia (Jewellery Serif)', stack: 'Georgia, Cambria, "Times New Roman", serif' },
    { id: 'cambria', group: 'Luxury Serif', label: 'Cambria (Editorial Serif)', stack: 'Cambria, Georgia, "Times New Roman", serif' },
    { id: 'palatino', group: 'Luxury Serif', label: 'Palatino / Book Antiqua', stack: '"Palatino Linotype", "Book Antiqua", Palatino, Georgia, serif' },
    { id: 'garamond', group: 'Luxury Serif', label: 'Garamond (Royal Heritage)', stack: 'Garamond, "Hoefler Text", Georgia, serif' },
    { id: 'times', group: 'Luxury Serif', label: 'Times New Roman (Formal)', stack: '"Times New Roman", Times, Georgia, serif' },
    { id: 'mono', group: 'Accounting Mono', label: 'Consolas / Monospace', stack: 'Consolas, "Lucida Console", ui-monospace, SFMono-Regular, monospace' }
  ];

  const THEME_PRESETS = {
    rateboard: {
      name: 'Rate Board',
      dark: false,
      pageBg: '#f8f6f1',
      cardBg: '#fffefa',
      softBg: '#f3eee2',
      sidebarBg: '#f1ece1',
      topbarBg: '#fffdf8',
      inputBg: '#ffffff',
      labelColor: '#7b5f24',
      valueColor: '#143d2b',
      accentColor: '#0f4c32',
      positiveColor: '#059669',
      dangerColor: '#b91c1c',
      borderColor: '#e4ded0'
    },
    crisp_white: {
      name: 'Crisp White',
      dark: false,
      pageBg: '#f3f6f8',
      cardBg: '#ffffff',
      softBg: '#f1f5f9',
      sidebarBg: '#eef2f6',
      topbarBg: '#ffffff',
      inputBg: '#ffffff',
      labelColor: '#6b5320',
      valueColor: '#0f291e',
      accentColor: '#0f4c32',
      positiveColor: '#059669',
      dangerColor: '#dc2626',
      borderColor: '#dce3ea'
    },
    royal_ivory: {
      name: 'Heritage Ivory',
      dark: false,
      pageBg: '#f4ede0',
      cardBg: '#fffdf7',
      softBg: '#efe5d2',
      sidebarBg: '#ebe1cd',
      topbarBg: '#fcf8ef',
      inputBg: '#fffefb',
      labelColor: '#8a5a19',
      valueColor: '#1a3628',
      accentColor: '#184d35',
      positiveColor: '#047857',
      dangerColor: '#b91c1c',
      borderColor: '#dfd2b7'
    },
    soft_mint: {
      name: 'Soft Mint',
      dark: false,
      pageBg: '#edf5f0',
      cardBg: '#ffffff',
      softBg: '#e2efe7',
      sidebarBg: '#e3efe8',
      topbarBg: '#f9fcfa',
      inputBg: '#ffffff',
      labelColor: '#6e5623',
      valueColor: '#0d3826',
      accentColor: '#0d5c3b',
      positiveColor: '#059669',
      dangerColor: '#b91c1c',
      borderColor: '#cfe0d6'
    },
    exec_navy: {
      name: 'Exec Navy',
      dark: false,
      pageBg: '#f1f5f9',
      cardBg: '#ffffff',
      softBg: '#e8eef7',
      sidebarBg: '#e5ecf6',
      topbarBg: '#ffffff',
      inputBg: '#ffffff',
      labelColor: '#475569',
      valueColor: '#0f172a',
      accentColor: '#1e3a8a',
      positiveColor: '#0284c7',
      dangerColor: '#dc2626',
      borderColor: '#cbd5e1'
    },
    warm_rose: {
      name: 'Bridal Rose',
      dark: false,
      pageBg: '#faf3f0',
      cardBg: '#ffffff',
      softBg: '#f5e8e2',
      sidebarBg: '#f3e5df',
      topbarBg: '#fffcfb',
      inputBg: '#ffffff',
      labelColor: '#8c4a27',
      valueColor: '#2d1810',
      accentColor: '#7c2d12',
      positiveColor: '#059669',
      dangerColor: '#be123c',
      borderColor: '#e7d5cc'
    },
    champagne_gold: {
      name: 'Champagne',
      dark: false,
      pageBg: '#fbf7ec',
      cardBg: '#fffdf8',
      softBg: '#f6edd5',
      sidebarBg: '#f4ead1',
      topbarBg: '#fffcf3',
      inputBg: '#ffffff',
      labelColor: '#8c6414',
      valueColor: '#261e0c',
      accentColor: '#9a6b12',
      positiveColor: '#0f766e',
      dangerColor: '#b91c1c',
      borderColor: '#e6d7b2'
    },
    royal_sapphire: {
      name: 'Sapphire',
      dark: false,
      pageBg: '#eef4fb',
      cardBg: '#ffffff',
      softBg: '#e1ecfa',
      sidebarBg: '#162844',
      topbarBg: '#ffffff',
      inputBg: '#ffffff',
      labelColor: '#3b5a8a',
      valueColor: '#0f1e36',
      accentColor: '#1d4ed8',
      positiveColor: '#059669',
      dangerColor: '#dc2626',
      borderColor: '#c9daf0'
    },
    sandstone: {
      name: 'Sandstone',
      dark: false,
      pageBg: '#f2efe9',
      cardBg: '#fcfbf8',
      softBg: '#e9e4da',
      sidebarBg: '#26231f',
      topbarBg: '#faf8f4',
      inputBg: '#ffffff',
      labelColor: '#7a5c2e',
      valueColor: '#24201a',
      accentColor: '#5c4623',
      positiveColor: '#047857',
      dangerColor: '#b91c1c',
      borderColor: '#dad3c5'
    },
    midnight: {
      name: 'Midnight Dark',
      dark: true,
      pageBg: '#141a17',
      cardBg: '#1d2622',
      softBg: '#24302b',
      sidebarBg: '#101613',
      topbarBg: '#19221e',
      inputBg: '#151e1a',
      labelColor: '#e0b95b',
      valueColor: '#f6f2e8',
      accentColor: '#10b981',
      positiveColor: '#34d399',
      dangerColor: '#f87171',
      borderColor: '#2f3f37'
    }
  };

  function defaultAppearanceConfig(platformKind) {
    const plat = platformKind || getPlatformKind();
    const isApp = plat === 'app';
    const p = THEME_PRESETS.rateboard;
    return {
      enabled: true,
      preset: 'rateboard',
      fontId: 'inter',
      headingFontId: 'same',
      uiZoomPct: 100,
      labelSizePx: isApp ? 10.5 : 11,
      bodySizePx: isApp ? 12.5 : 13.5,
      valueSizePx: isApp ? 15.5 : 17,
      headingSizePx: isApp ? 17 : 19,
      btnSizePx: isApp ? 12 : 13,
      step3PillSizePx: isApp ? 11.5 : 12.5,
      step3HeadingSizePx: isApp ? 12 : 13,
      step3InputSizePx: isApp ? 12.5 : 13,
      labelWeight: 600,
      bodyWeight: 600,
      valueWeight: 700,
      labelStyle: 'normal',
      bodyStyle: 'normal',
      labelCase: 'uppercase',
      labelSpacing: '0.05em',
      lineHeight: '1.35',
      tabularNums: true,
      textCrisp: 'crisp',
      radiusPx: 10,
      density: 'standard',
      shadowMode: 'soft',
      tableZebra: false,
      customColors: false,
      pageBg: p.pageBg,
      cardBg: p.cardBg,
      softBg: p.softBg,
      sidebarBg: p.sidebarBg,
      topbarBg: p.topbarBg,
      inputBg: p.inputBg,
      labelColor: p.labelColor,
      valueColor: p.valueColor,
      accentColor: p.accentColor,
      positiveColor: p.positiveColor,
      dangerColor: p.dangerColor,
      borderColor: p.borderColor
    };
  }

  function deviceStorageKey(platformKind) {
    const plat = platformKind || getPlatformKind();
    return STORAGE_DEVICE_PREFIX + ':' + getShopId() + ':' + getUserId() + ':' + plat + ':' + getDeviceInstanceId();
  }

  function loginCacheKey(platformKind) {
    const plat = platformKind || getPlatformKind();
    return LOGIN_THEME_CACHE_PREFIX + ':' + plat;
  }

  function customPresetsStorageKey(platformKind) {
    const plat = platformKind || getPlatformKind();
    return CUSTOM_PRESETS_KEY + ':' + getShopId() + ':' + getUserId() + ':' + plat;
  }

  function getCustomPresets() {
    const uid = getUserId();
    let userList = [];
    let shopList = [];
    try {
      const parsed = JSON.parse(localStorage.getItem(customPresetsStorageKey()) || 'null');
      if (Array.isArray(parsed)) userList = parsed;
    } catch (_) {}
    try {
      const retail = typeof db !== 'undefined' ? db?.pdfSettings?.retail : null;
      if (retail && retail.uiThemeCustomPresetsByUser && Array.isArray(retail.uiThemeCustomPresetsByUser[uid])) {
        if (!userList.length) userList = retail.uiThemeCustomPresetsByUser[uid];
      }
      if (retail && Array.isArray(retail.uiThemeCustomPresets)) {
        shopList = retail.uiThemeCustomPresets;
      }
    } catch (_) {}
    const merged = [];
    const seen = new Set();
    const pushItem = (p, isShop) => {
      if (!p || typeof p !== 'object' || !p.id || !p.name || !p.config) return;
      const cleanId = String(p.id).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'p1';
      if (seen.has(cleanId)) return;
      seen.add(cleanId);
      merged.push({
        id: cleanId,
        name: String(p.name).trim().slice(0, 28) || 'My Preset',
        scope: isShop ? 'shop' : (p.scope || 'user'),
        config: sanitizeAppearance(p.config)
      });
    };
    userList.forEach(p => pushItem(p, false));
    shopList.forEach(p => pushItem(p, true));
    return merged.slice(0, 16);
  }

  function saveCustomPresets(list, syncCloud = true, scope = 'user') {
    const uid = getUserId();
    const cleanList = (Array.isArray(list) ? list : []).slice(0, 16).map(p => ({
      id: String(p.id).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || ('p' + Date.now()),
      name: String(p.name).trim().slice(0, 28) || 'My Preset',
      scope: p.scope || scope,
      config: sanitizeAppearance(p.config)
    }));
    const personalList = cleanList.filter(p => p.scope !== 'shop');
    try {
      localStorage.setItem(customPresetsStorageKey(), JSON.stringify(personalList));
    } catch (_) {}
    try {
      if (typeof db !== 'undefined' && db) {
        const curRetail = (typeof pdfConfig === 'function' ? pdfConfig('retail') : (db.pdfSettings?.retail || {}));
        const byUser = Object.assign({}, curRetail?.uiThemeCustomPresetsByUser || {});
        byUser[uid] = personalList;
        const patch = {
          uiThemeCustomPresetsByUser: byUser,
          updatedAt: syncCloud ? new Date().toISOString() : (curRetail?.updatedAt || new Date().toISOString())
        };
        if (scope === 'shop' && isAdminUser()) {
          patch.uiThemeCustomPresets = cleanList.filter(p => p.scope === 'shop');
        }
        db.pdfSettings = Object.assign({}, db.pdfSettings || {}, {
          retail: Object.assign({}, curRetail, patch)
        });
        if (syncCloud && typeof save === 'function') save();
      }
    } catch (_) {}
    return cleanList;
  }

  function clampNum(val, min, max, fallback) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }

  function cleanHex(val, fallback) {
    const s = String(val || '').trim();
    return /^#[0-9a-fA-F]{6}$/.test(s) ? s.toLowerCase() : fallback;
  }

  function hexLuminance(hex) {
    const h = cleanHex(hex, '#ffffff').slice(1);
    const r = parseInt(h.slice(0, 2), 16) / 255;
    const g = parseInt(h.slice(2, 4), 16) / 255;
    const b = parseInt(h.slice(4, 6), 16) / 255;
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  function blendHex(hexA, hexB, ratio) {
    const a = cleanHex(hexA, '#f8f6f1').slice(1);
    const b = cleanHex(hexB, '#ffffff').slice(1);
    const mix = (i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - ratio) + parseInt(b.slice(i, i + 2), 16) * ratio);
    return '#' + [mix(0), mix(2), mix(4)].map(v => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('');
  }

  function sanitizeAppearance(raw, platformKind) {
    const d = defaultAppearanceConfig(platformKind);
    const s = (raw && typeof raw === 'object') ? raw : {};
    const preset = (THEME_PRESETS[s.preset] || (typeof s.preset === 'string' && s.preset.startsWith('custom:'))) ? s.preset : 'rateboard';
    const fontId = FONT_OPTIONS.some(f => f.id === s.fontId) ? s.fontId : d.fontId;
    const headingFontId = (s.headingFontId === 'same' || FONT_OPTIONS.some(f => f.id === s.headingFontId)) ? s.headingFontId : 'same';
    const allowedWeights = [300, 400, 500, 600, 700, 800, 900];
    const lw = Number(s.labelWeight);
    const bw = Number(s.bodyWeight);
    const vw = Number(s.valueWeight);
    const allowedCases = ['uppercase', 'capitalize', 'none', 'lowercase'];
    const allowedStyles = ['normal', 'italic', 'small-caps'];
    const allowedSpacings = ['0em', '0.02em', '0.05em', '0.09em'];
    const allowedLines = ['1.2', '1.35', '1.5', '1.65'];
    const allowedRadius = [4, 8, 10, 14, 18];
    const allowedDensity = ['compact', 'standard', 'comfortable'];
    const allowedShadow = ['flat', 'soft', 'elevated'];
    const allowedCrisp = ['antialiased', 'crisp', 'sharp_edge', 'ultra_sharp', 'laser_crisp'];
    const pageBg = cleanHex(s.pageBg, d.pageBg);
    const cardBg = cleanHex(s.cardBg, d.cardBg);
    const rad = Number(s.radiusPx);

    return {
      enabled: true,
      preset,
      fontId,
      headingFontId,
      uiZoomPct: Math.round(clampNum(s.uiZoomPct, 85, 125, d.uiZoomPct)),
      labelSizePx: Number(clampNum(s.labelSizePx, 9.5, 14.5, d.labelSizePx).toFixed(1)),
      bodySizePx: Number(clampNum(s.bodySizePx, 11.5, 17, d.bodySizePx).toFixed(1)),
      valueSizePx: Number(clampNum(s.valueSizePx, 14, 26, d.valueSizePx).toFixed(1)),
      headingSizePx: Number(clampNum(s.headingSizePx, 16, 28, d.headingSizePx).toFixed(1)),
      btnSizePx: Number(clampNum(s.btnSizePx, 11, 16, d.btnSizePx).toFixed(1)),
      step3PillSizePx: Number(clampNum(s.step3PillSizePx, 10, 24, d.step3PillSizePx).toFixed(1)),
      step3HeadingSizePx: Number(clampNum(s.step3HeadingSizePx, 10.5, 24, d.step3HeadingSizePx).toFixed(1)),
      step3InputSizePx: Number(clampNum(s.step3InputSizePx, 11, 22, d.step3InputSizePx).toFixed(1)),
      labelWeight: allowedWeights.includes(lw) ? lw : d.labelWeight,
      bodyWeight: allowedWeights.includes(bw) ? bw : d.bodyWeight,
      valueWeight: allowedWeights.includes(vw) ? vw : d.valueWeight,
      labelStyle: allowedStyles.includes(s.labelStyle) ? s.labelStyle : d.labelStyle,
      bodyStyle: s.bodyStyle === 'italic' ? 'italic' : 'normal',
      labelCase: allowedCases.includes(s.labelCase) ? s.labelCase : d.labelCase,
      labelSpacing: allowedSpacings.includes(s.labelSpacing) ? s.labelSpacing : d.labelSpacing,
      lineHeight: allowedLines.includes(String(s.lineHeight)) ? String(s.lineHeight) : d.lineHeight,
      tabularNums: s.tabularNums !== false,
      textCrisp: allowedCrisp.includes(s.textCrisp) ? s.textCrisp : d.textCrisp,
      radiusPx: allowedRadius.includes(rad) ? rad : d.radiusPx,
      density: allowedDensity.includes(s.density) ? s.density : d.density,
      shadowMode: allowedShadow.includes(s.shadowMode) ? s.shadowMode : d.shadowMode,
      tableZebra: !!s.tableZebra,
      customColors: !!s.customColors,
      pageBg,
      cardBg,
      softBg: cleanHex(s.softBg, blendHex(pageBg, cardBg, 0.35)),
      sidebarBg: cleanHex(s.sidebarBg, d.sidebarBg),
      topbarBg: cleanHex(s.topbarBg, d.topbarBg),
      inputBg: cleanHex(s.inputBg, hexLuminance(cardBg) < 0.25 ? blendHex(cardBg, '#000000', 0.22) : '#ffffff'),
      labelColor: cleanHex(s.labelColor, d.labelColor),
      valueColor: cleanHex(s.valueColor, d.valueColor),
      accentColor: cleanHex(s.accentColor, d.accentColor),
      positiveColor: cleanHex(s.positiveColor, d.positiveColor),
      dangerColor: cleanHex(s.dangerColor, d.dangerColor),
      borderColor: cleanHex(s.borderColor, d.borderColor)
    };
  }

  function writeLoginThemeCache(cfg, meta = {}, platformKind) {
    try {
      const plat = platformKind || getPlatformKind();
      const clean = sanitizeAppearance(cfg, plat);
      localStorage.setItem(loginCacheKey(plat), JSON.stringify({
        config: clean,
        platform: plat,
        savedAt: Number(meta.savedAt) || Date.now(),
        broadcastId: String(meta.broadcastId || '')
      }));
    } catch (_) {}
  }

  // STRICT Platform- & Device-Isolated Resolution:
  // 1) 'desktop' ONLY reads Desktop device/user/shop slots. Saving on Desktop NEVER affects Mobile/APK.
  // 2) 'app' (Android APK / Mobile) ONLY reads Mobile/APK device/user/shop slots. Saving on Mobile/APK NEVER affects Desktop.
  // 3) Any device with its own saved 'device' scope setting ALWAYS keeps its own setting (never overwritten by another device!).
  function readAppearanceResolution(platformKind) {
    const plat = platformKind || getPlatformKind();
    const isApp = plat === 'app';
    const uid = getUserId();
    const hasSession = !!((typeof session !== 'undefined' && session?.user) || window.session?.user || localStorage.getItem('goldleaf_demo_active') === '1');
    let deviceEntry = null;
    let userEntry = null;
    let shopEntry = null;

    if (hasSession) {
      try {
        const rawDev = JSON.parse(localStorage.getItem(deviceStorageKey(plat)) || 'null');
        if (rawDev && typeof rawDev === 'object') {
          deviceEntry = rawDev.config ? rawDev : { config: rawDev, savedAt: Number(rawDev.savedAt) || 1, scope: 'device' };
        } else if (!isApp) {
          // One-time Desktop-only fallback from v2 ONLY if explicitly saved on Desktop (never cross-contaminate Mobile/APK)
          const legacyKey = STORAGE_DEVICE_V2_PREFIX + ':' + getShopId() + ':' + uid;
          const legDev = JSON.parse(localStorage.getItem(legacyKey) || 'null');
          if (legDev && typeof legDev === 'object' && legDev.device === 'desktop' && legDev.scope === 'device') {
            deviceEntry = legDev.config ? legDev : { config: legDev, savedAt: Number(legDev.savedAt) || 1, scope: 'device' };
          }
        }
      } catch (_) {}

      try {
        const retail = typeof db !== 'undefined' ? db?.pdfSettings?.retail : null;
        if (retail) {
          const userMap = isApp ? retail.uiThemeAppByUser : (retail.uiThemeDesktopByUser || retail.uiThemeByUser);
          const uRaw = userMap && userMap[uid];
          if (uRaw && typeof uRaw === 'object') {
            userEntry = uRaw.config ? uRaw : { config: uRaw, savedAt: Number(uRaw.savedAt) || 1, scope: 'user' };
          }
          // STRICT: Mobile/APK ONLY reads uiThemeAppShopDefault; Desktop ONLY reads uiThemeDesktopShopDefault (or legacy Desktop uiThemeShopDefault)
          const sRaw = isApp
            ? retail.uiThemeAppShopDefault
            : (retail.uiThemeDesktopShopDefault || retail.uiThemeShopDefault || retail.uiThemeStudio);
          if (sRaw && typeof sRaw === 'object') {
            shopEntry = sRaw.config ? sRaw : {
              config: sRaw,
              savedAt: Number(sRaw.savedAt) || 1,
              shopBroadcastAt: Number(sRaw.shopBroadcastAt) || 0,
              broadcastId: String(sRaw.broadcastId || ''),
              scope: 'shop'
            };
          }
        }
      } catch (_) {}
    }

    // Priority 1: Explicit 'device' customization on THIS specific Mobile/APK or THIS specific Desktop ALWAYS wins!
    if (deviceEntry && deviceEntry.scope === 'device') {
      const resolved = sanitizeAppearance(deviceEntry.config, plat);
      writeLoginThemeCache(resolved, { savedAt: Number(deviceEntry.savedAt) || 0 }, plat);
      return { config: resolved, scope: 'device', platform: plat, savedAt: Number(deviceEntry.savedAt) || 0 };
    }

    // Priority 2: User account setting for THIS platform ('app' vs 'desktop')
    if (userEntry && (!shopEntry || (Number(userEntry.savedAt) || 0) >= (Number(shopEntry.shopBroadcastAt) || 0))) {
      const resolved = sanitizeAppearance(userEntry.config, plat);
      writeLoginThemeCache(resolved, { savedAt: Number(userEntry.savedAt) || 0 }, plat);
      return { config: resolved, scope: 'user', platform: plat, savedAt: Number(userEntry.savedAt) || 0 };
    }

    // Priority 3: Platform-specific Shop Default (Desktop Shop Default for uncustomized Desktops; APK Shop Default for uncustomized APKs)
    if (shopEntry) {
      const resolved = sanitizeAppearance(shopEntry.config, plat);
      writeLoginThemeCache(resolved, { savedAt: Number(shopEntry.savedAt) || 0, broadcastId: shopEntry.broadcastId }, plat);
      return { config: resolved, scope: 'shop', platform: plat, savedAt: Number(shopEntry.savedAt) || 0 };
    }

    if (deviceEntry) {
      const resolved = sanitizeAppearance(deviceEntry.config, plat);
      return { config: resolved, scope: deviceEntry.scope || 'device', platform: plat, savedAt: Number(deviceEntry.savedAt) || 0 };
    }

    // Priority 4: Platform-scoped Login Screen / Cold Boot cache
    try {
      const loginCache = JSON.parse(localStorage.getItem(loginCacheKey(plat)) || 'null');
      if (loginCache && typeof loginCache === 'object') {
        const cfgObj = loginCache.config || loginCache;
        return { config: sanitizeAppearance(cfgObj, plat), scope: 'login_cache', platform: plat, savedAt: Number(loginCache.savedAt) || 0 };
      }
    } catch (_) {}

    if (!isApp) {
      try {
        const legacy = JSON.parse(localStorage.getItem(STORAGE_GLOBAL_KEY) || 'null');
        if (legacy && typeof legacy === 'object') {
          return { config: sanitizeAppearance(legacy, plat), scope: 'device', platform: plat, savedAt: 0 };
        }
      } catch (_) {}
    }
    return { config: defaultAppearanceConfig(plat), scope: 'default', platform: plat, savedAt: 0 };
  }

  function getAppearanceConfig(platformKind) {
    return readAppearanceResolution(platformKind).config;
  }

  // Scope:
  // - 'device' (DEFAULT): THIS specific Desktop OR THIS specific Mobile/APK ONLY (stored strictly in localStorage for this device + platform)
  // - 'user': My user account on THIS platform ONLY ('desktop' vs 'app')
  // - 'shop': Shop-wide default for THIS platform ONLY ('desktop' vs 'app' — Admin only, never touches the other platform!)
  function persistAppearanceConfig(cfg, scope = 'device', opts = {}) {
    const plat = opts.platform || getPlatformKind();
    const isApp = plat === 'app';
    const clean = sanitizeAppearance(cfg, plat);
    const now = Date.now();
    const uid = getUserId();
    const targetScope = (scope === 'shop' && !canManageShopAppearance()) ? (scope === 'shop' ? 'device' : (scope || 'device')) : (scope || 'device');
    const curRetail = (typeof db !== 'undefined' && db) ? (typeof pdfConfig === 'function' ? pdfConfig('retail') : (db.pdfSettings?.retail || {})) : {};
    const shopSlotKey = isApp ? 'uiThemeAppShopDefault' : 'uiThemeDesktopShopDefault';
    const userSlotKey = isApp ? 'uiThemeAppByUser' : 'uiThemeDesktopByUser';
    const curShopEntry = curRetail?.[shopSlotKey] || null;
    const forceAll = opts.forceAll !== false;
    const nextBroadcastId = targetScope === 'shop'
      ? (forceAll
          ? ('bc_' + plat + '_' + now + '_' + Math.random().toString(36).slice(2, 7))
          : String(curShopEntry?.broadcastId || ''))
      : String(curShopEntry?.broadcastId || '');

    // Save to THIS device's platform-isolated localStorage slot
    try {
      const devRec = {
        config: clean,
        savedAt: now,
        scope: targetScope,
        platform: plat,
        adoptedBroadcastId: nextBroadcastId,
        device: getDeviceInfo().id,
        deviceInstanceId: getDeviceInstanceId(),
        userId: uid
      };
      localStorage.setItem(deviceStorageKey(plat), JSON.stringify(devRec));
    } catch (_) {}
    writeLoginThemeCache(clean, { savedAt: now, broadcastId: nextBroadcastId }, plat);

    // Cloud sync ONLY for platform-isolated 'user' or 'shop' scope (never when saving for 'device'!)
    if (targetScope === 'user' || targetScope === 'shop') {
      try {
        if (typeof db !== 'undefined' && db) {
          const patch = { updatedAt: new Date(now).toISOString() };
          if (targetScope === 'user') {
            const byUser = Object.assign({}, curRetail?.[userSlotKey] || {});
            byUser[uid] = {
              config: clean,
              savedAt: now,
              scope: 'user',
              platform: plat,
              adoptedBroadcastId: nextBroadcastId,
              updatedBy: getUserDisplay()
            };
            patch[userSlotKey] = byUser;
          } else if (targetScope === 'shop') {
            patch[shopSlotKey] = {
              config: clean,
              savedAt: now,
              platform: plat,
              shopBroadcastAt: forceAll ? now : (Number(curShopEntry?.shopBroadcastAt) || 0),
              broadcastId: nextBroadcastId,
              scope: 'shop',
              updatedBy: getUserDisplay()
            };
          }
          db.pdfSettings = Object.assign({}, db.pdfSettings || {}, {
            retail: Object.assign({}, curRetail, patch)
          });
          if (typeof save === 'function') {
            const saveRes = save();
            if (targetScope === 'shop') {
              Promise.resolve(saveRes).finally(() => {
                try { window.glNotifyShopRealtime?.(); } catch (_) {}
              });
            }
          }
        }
      } catch (_) {}
    }

    if (plat === getPlatformKind()) {
      applyAppearanceToDom(clean);
    }
    return clean;
  }

  function getFontStack(id) {
    return (FONT_OPTIONS.find(f => f.id === id) || FONT_OPTIONS[0]).stack;
  }

  const PRINT_EX = '#pdfPrintArea *, #rcTagPrintSheet *, .gl-pdf, .gl-pdf *, .pdf-thermal-estimate-80 *, .pdf-thermal-estimate-grid-80 *, .pdf-thermal-estimate-58 *, canvas, #glFormatDesignerPageRoot, #glFormatDesignerPageRoot *, #glTdSaveNameModal, #glTdSaveNameModal *';
  const STUDIO_EX = PRINT_EX + ', .gl-ths-ctrl *, .gl-ths-cpair *';

  function applyAppearanceToDom(cfgIn) {
    const cfg = sanitizeAppearance(cfgIn || getAppearanceConfig());
    const root = document.documentElement;
    let styleEl = document.getElementById('glUiThemeStudioLiveCss');
    const allVars = [
      '--gl-ui-font', '--gl-ui-heading-font', '--gl-ui-label-size', '--gl-ui-body-size',
      '--gl-ui-value-size', '--gl-ui-heading-size', '--gl-ui-sec-size', '--gl-ui-btn-size',
      '--gl-ui-step3-pill-size', '--gl-ui-step3-input-size', '--gl-ui-step3-label-size',
      '--gl-ui-label-weight', '--gl-ui-body-weight', '--gl-ui-value-weight',
      '--gl-ui-label-style', '--gl-ui-label-variant', '--gl-ui-body-style',
      '--gl-ui-label-case', '--gl-ui-label-spacing', '--gl-ui-line-height',
      '--gl-ui-num-variant', '--gl-ui-radius', '--gl-ui-label-color',
      '--gl-ui-value-color', '--gl-ui-accent', '--gl-ui-positive', '--gl-ui-danger',
      '--gl-ui-page-bg', '--gl-ui-card-bg', '--gl-ui-soft-bg', '--gl-ui-input-bg', '--gl-ui-border',
      '--gl-ths-prev-page', '--gl-ths-prev-card', '--gl-ths-prev-soft', '--gl-ths-prev-inp',
      '--gl-ths-prev-lbl', '--gl-ths-prev-val', '--gl-ths-prev-acc', '--gl-ths-prev-acc-txt',
      '--gl-ths-prev-pos', '--gl-ths-prev-dan', '--gl-ths-prev-bdr'
    ];

    if (!cfg.enabled) {
      root.removeAttribute('data-gl-theme-active');
      if (styleEl) styleEl.textContent = '';
      allVars.forEach(k => root.style.removeProperty(k));
      return;
    }

    root.setAttribute('data-gl-theme-active', '1');
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'glUiThemeStudioLiveCss';
      document.head.appendChild(styleEl);
    } else if (styleEl.parentNode === document.head && document.head.lastElementChild !== styleEl) {
      // Keep universal studio stylesheet last in <head> so source-order ties always win!
      document.head.appendChild(styleEl);
    }

    const isAppPlat = getPlatformKind() === 'app';
    const mainStack = getFontStack(cfg.fontId);
    const headStack = cfg.headingFontId === 'same' ? mainStack : getFontStack(cfg.headingFontId);
    const scale = cfg.uiZoomPct / 100;
    const lblSz = (cfg.labelSizePx * scale).toFixed(2) + 'px';
    const bodySz = (cfg.bodySizePx * scale).toFixed(2) + 'px';
    const valSz = (cfg.valueSizePx * scale).toFixed(2) + 'px';
    const headSz = (cfg.headingSizePx * scale).toFixed(2) + 'px';
    const secSz = Math.max(13.5, cfg.headingSizePx * 0.78 * scale).toFixed(2) + 'px';
    const btnSz = (cfg.btnSizePx * scale).toFixed(2) + 'px';
    const step3PillSz = (cfg.step3PillSizePx * scale).toFixed(2) + 'px';
    const step3HeadSz = (cfg.step3HeadingSizePx * scale).toFixed(2) + 'px';
    const step3InputSz = (cfg.step3InputSizePx * scale).toFixed(2) + 'px';
    const step3LblSz = Math.max(10, cfg.step3HeadingSizePx * 0.86 * scale).toFixed(2) + 'px';
    // On Mobile / Android APK ('app'), apply the APK's own slider sizes 1:1 directly (no Desktop 0.92x carryover!)
    const mobScale = isAppPlat ? scale : (scale * 0.94);
    const mobLblSz = Math.max(9.5, cfg.labelSizePx * mobScale).toFixed(2) + 'px';
    const mobBodySz = Math.max(11, cfg.bodySizePx * mobScale).toFixed(2) + 'px';
    const mobValSz = Math.max(13, cfg.valueSizePx * mobScale).toFixed(2) + 'px';
    const mobHeadSz = Math.max(15, cfg.headingSizePx * mobScale).toFixed(2) + 'px';
    const mobSecSz = Math.max(12.5, cfg.headingSizePx * 0.76 * mobScale).toFixed(2) + 'px';
    const mobBtnSz = Math.max(10.5, cfg.btnSizePx * mobScale).toFixed(2) + 'px';
    const mobStep3PillSz = Math.max(10, cfg.step3PillSizePx * mobScale).toFixed(2) + 'px';
    const mobStep3HeadSz = Math.max(10.5, cfg.step3HeadingSizePx * mobScale).toFixed(2) + 'px';
    const mobStep3InputSz = Math.max(11, cfg.step3InputSizePx * mobScale).toFixed(2) + 'px';
    const mobStep3LblSz = Math.max(10, cfg.step3HeadingSizePx * 0.86 * mobScale).toFixed(2) + 'px';
    const numVar = cfg.tabularNums ? 'tabular-nums' : 'normal';
    const lblFontStyle = cfg.labelStyle === 'italic' ? 'italic' : 'normal';
    const lblFontVariant = cfg.labelStyle === 'small-caps' ? 'small-caps' : 'normal';
    const radCard = cfg.radiusPx + 'px';
    const radCtrl = Math.min(cfg.radiusPx, 10) + 'px';

    const shadowVal = cfg.shadowMode === 'flat'
      ? 'none'
      : cfg.shadowMode === 'elevated'
        ? '0 8px 24px rgba(15, 35, 25, 0.11)'
        : '0 2px 8px rgba(15, 35, 25, 0.05)';

    const densityCss = cfg.density === 'compact'
      ? `
        html[data-gl-theme-active="1"] body[data-erp][data-erp] #app#app :is(.panel, .rco-section-card, .card):not(${STUDIO_EX}) { padding: 10px 11px !important; }
        html[data-gl-theme-active="1"] body[data-erp][data-erp] #app#app :is(table, .table):not(${PRINT_EX}) :is(th, td) { padding-top: 5px !important; padding-bottom: 5px !important; }
        html[data-gl-theme-active="1"] body[data-erp][data-erp] #app#app .erp-metric { min-height: 64px !important; padding: 9px 11px !important; }
      `
      : cfg.density === 'comfortable'
        ? `
          html[data-gl-theme-active="1"] body[data-erp][data-erp] #app#app :is(.panel, .rco-section-card, .card):not(${STUDIO_EX}) { padding: 18px 18px !important; }
          html[data-gl-theme-active="1"] body[data-erp][data-erp] #app#app :is(table, .table):not(${PRINT_EX}) :is(th, td) { padding-top: 10px !important; padding-bottom: 10px !important; }
          html[data-gl-theme-active="1"] body[data-erp][data-erp] #app#app .erp-metric { min-height: 92px !important; padding: 15px 16px !important; }
        `
        : '';

    const crispMap = {
      antialiased: '-webkit-font-smoothing: antialiased !important; -moz-osx-font-smoothing: grayscale !important; text-rendering: optimizeLegibility !important; -webkit-text-stroke: 0px transparent !important;',
      crisp: '-webkit-font-smoothing: subpixel-antialiased !important; text-rendering: geometricPrecision !important; -webkit-text-stroke: 0px transparent !important;',
      sharp_edge: '-webkit-font-smoothing: subpixel-antialiased !important; text-rendering: geometricPrecision !important; -webkit-text-stroke: 0.12px currentColor !important;',
      ultra_sharp: '-webkit-font-smoothing: subpixel-antialiased !important; text-rendering: geometricPrecision !important; -webkit-text-stroke: 0.22px currentColor !important; text-shadow: 0 0 0.01px currentColor !important;',
      laser_crisp: '-webkit-font-smoothing: subpixel-antialiased !important; text-rendering: geometricPrecision !important; -webkit-text-stroke: 0.32px currentColor !important; text-shadow: 0 0 0.01px currentColor !important;'
    };
    const crispCss = crispMap[cfg.textCrisp] || crispMap.crisp;

    root.style.setProperty('--gl-ui-font', mainStack);
    root.style.setProperty('--gl-ui-heading-font', headStack);
    root.style.setProperty('--gl-ui-label-size', lblSz);
    root.style.setProperty('--gl-ui-body-size', bodySz);
    root.style.setProperty('--gl-ui-value-size', valSz);
    root.style.setProperty('--gl-ui-heading-size', headSz);
    root.style.setProperty('--gl-ui-sec-size', secSz);
    root.style.setProperty('--gl-ui-btn-size', btnSz);
    root.style.setProperty('--gl-ui-step3-pill-size', step3PillSz);
    root.style.setProperty('--gl-ui-step3-heading-size', step3HeadSz);
    root.style.setProperty('--gl-ui-step3-input-size', step3InputSz);
    root.style.setProperty('--gl-ui-step3-label-size', step3LblSz);
    root.style.setProperty('--gl-ui-label-weight', String(cfg.labelWeight));
    root.style.setProperty('--gl-ui-body-weight', String(cfg.bodyWeight));
    root.style.setProperty('--gl-ui-value-weight', String(cfg.valueWeight));
    root.style.setProperty('--gl-ui-label-style', lblFontStyle);
    root.style.setProperty('--gl-ui-label-variant', lblFontVariant);
    root.style.setProperty('--gl-ui-body-style', cfg.bodyStyle);
    root.style.setProperty('--gl-ui-label-case', cfg.labelCase);
    root.style.setProperty('--gl-ui-label-spacing', cfg.labelSpacing);
    root.style.setProperty('--gl-ui-line-height', cfg.lineHeight);
    root.style.setProperty('--gl-ui-num-variant', numVar);
    root.style.setProperty('--gl-ui-radius', radCard);
    // Live Sticky Preview surface variables (update 60fps during slider/color drags without re-rendering DOM!)
    const prevAcc = cfg.customColors ? cfg.accentColor : '#0f4c32';
    root.style.setProperty('--gl-ths-prev-page', cfg.customColors ? cfg.pageBg : '#f8f6f1');
    root.style.setProperty('--gl-ths-prev-card', cfg.customColors ? cfg.cardBg : '#fffefa');
    root.style.setProperty('--gl-ths-prev-soft', cfg.customColors ? cfg.softBg : '#f3eee2');
    root.style.setProperty('--gl-ths-prev-inp', cfg.customColors ? cfg.inputBg : '#ffffff');
    root.style.setProperty('--gl-ths-prev-lbl', cfg.customColors ? cfg.labelColor : '#7b5f24');
    root.style.setProperty('--gl-ths-prev-val', cfg.customColors ? cfg.valueColor : '#143d2b');
    root.style.setProperty('--gl-ths-prev-acc', prevAcc);
    root.style.setProperty('--gl-ths-prev-acc-txt', hexLuminance(prevAcc) > 0.56 ? '#0b1912' : '#ffffff');
    root.style.setProperty('--gl-ths-prev-pos', cfg.customColors ? cfg.positiveColor : '#059669');
    root.style.setProperty('--gl-ths-prev-dan', cfg.customColors ? cfg.dangerColor : '#b91c1c');
    root.style.setProperty('--gl-ths-prev-bdr', cfg.customColors ? cfg.borderColor : '#e4ded0');

    if (cfg.customColors) {
      root.style.setProperty('--gl-ui-label-color', cfg.labelColor);
      root.style.setProperty('--gl-ui-value-color', cfg.valueColor);
      root.style.setProperty('--gl-ui-accent', cfg.accentColor);
      root.style.setProperty('--gl-ui-positive', cfg.positiveColor);
      root.style.setProperty('--gl-ui-danger', cfg.dangerColor);
      root.style.setProperty('--gl-ui-page-bg', cfg.pageBg);
      root.style.setProperty('--gl-ui-card-bg', cfg.cardBg);
      root.style.setProperty('--gl-ui-soft-bg', cfg.softBg);
      root.style.setProperty('--gl-ui-input-bg', cfg.inputBg);
      root.style.setProperty('--gl-ui-border', cfg.borderColor);

      const wantDark = hexLuminance(cfg.pageBg) < 0.25;
      if (wantDark && root.getAttribute('data-theme') !== 'dark') {
        root.setAttribute('data-theme', 'dark');
      } else if (!wantDark && root.getAttribute('data-theme') === 'dark') {
        root.setAttribute('data-theme', 'light');
      }
      root.style.backgroundColor = cfg.pageBg;
      try { document.querySelector?.('meta[name="theme-color"]')?.setAttribute?.('content', cfg.pageBg); } catch (_) {}
    } else {
      ['--gl-ui-label-color', '--gl-ui-value-color', '--gl-ui-accent', '--gl-ui-positive', '--gl-ui-danger', '--gl-ui-page-bg', '--gl-ui-card-bg', '--gl-ui-soft-bg', '--gl-ui-input-bg', '--gl-ui-border'].forEach(k => root.style.removeProperty(k));
      root.style.removeProperty('background-color');
      try {
        const isDark = root.getAttribute('data-theme') === 'dark';
        document.querySelector?.('meta[name="theme-color"]')?.setAttribute?.('content', isDark ? '#171a19' : '#f8f6f1');
      } catch (_) {}
    }

    const accentText = hexLuminance(cfg.accentColor) > 0.56 ? '#0b1912' : '#ffffff';
    const sideDark = hexLuminance(cfg.sidebarBg) < 0.34;
    const sideInk = sideDark ? '#f4f0e6' : cfg.valueColor;
    const sideMuted = sideDark ? '#e0b95b' : cfg.labelColor;
    const sideHover = sideDark ? blendHex(cfg.sidebarBg, '#ffffff', 0.12) : blendHex(cfg.sidebarBg, cfg.accentColor, 0.11);
    const sideActive = sideDark ? blendHex(cfg.sidebarBg, '#ffffff', 0.18) : blendHex(cfg.sidebarBg, cfg.accentColor, 0.16);
    const topDark = hexLuminance(cfg.topbarBg) < 0.34;
    const topInk = topDark ? '#f4f0e6' : cfg.valueColor;
    const posCardBg = blendHex(cfg.cardBg, cfg.positiveColor, 0.09);
    const posCardBdr = blendHex(cfg.borderColor, cfg.positiveColor, 0.45);
    const zebraBg = cfg.customColors ? cfg.softBg : (root.getAttribute('data-theme') === 'dark' ? 'rgba(255,255,255,0.035)' : '#f8f5ee');

    const zebraCss = cfg.tableZebra ? `
      html[data-gl-theme-active="1"] body[data-erp][data-erp] #app#app :is(table, .table):not(${PRINT_EX}) tbody tr:nth-child(even) > td {
        background-color: ${zebraBg} !important;
      }
    ` : '';

    const P = 'html[data-gl-theme-active="1"] body[data-erp][data-erp]';
    const A = P + ' #app#app#app#app';
    const M = P + ' :is(.retail-modal.retail-modal.retail-modal, #rcMultiTagModal#rcMultiTagModal#rcMultiTagModal#rcMultiTagModal)';

    const colorCss = cfg.customColors ? `
      :root, html[data-theme="light"], html[data-theme="dark"] {
        --paper: ${cfg.pageBg} !important;
        --white: ${cfg.cardBg} !important;
        --erp-soft: ${cfg.softBg} !important;
        --erp-soft-2: ${cfg.softBg} !important;
        --mint: ${cfg.softBg} !important;
        --ink: ${cfg.valueColor} !important;
        --muted: ${cfg.labelColor} !important;
        --green: ${cfg.accentColor} !important;
        --green-2: ${cfg.labelColor} !important;
        --erp-accent: ${cfg.accentColor} !important;
        --erp-danger: ${cfg.dangerColor} !important;
        --line: ${cfg.borderColor} !important;
      }
      ${P},
      ${P}.gl-auth-active,
      ${P} #app#app.main {
        background: ${cfg.pageBg} !important;
        color: ${cfg.valueColor} !important;
      }
      /* Login / Sign-up / Super Admin Auth Card */
      ${P}.gl-auth-active .c2-auth-card {
        background: ${cfg.cardBg} !important;
        border-color: ${cfg.borderColor} !important;
        color: ${cfg.valueColor} !important;
      }
      ${P}.gl-auth-active .c2-rate-bar,
      ${P}.gl-auth-active .c2-tabs,
      ${P}.gl-auth-active .c2-live-pill {
        background: ${cfg.softBg} !important;
        border-color: ${cfg.borderColor} !important;
        color: ${cfg.labelColor} !important;
      }
      ${P}.gl-auth-active .c2-rate-items b,
      ${P}.gl-auth-active .c2-title {
        color: ${cfg.valueColor} !important;
      }
      ${P}.gl-auth-active .c2-sub,
      ${P}.gl-auth-active .c2-label,
      ${P}.gl-auth-active .c2-tab:not(.active),
      ${P}.gl-auth-active .c2-links {
        color: ${cfg.labelColor} !important;
        border-color: ${cfg.borderColor} !important;
      }
      ${P}.gl-auth-active .c2-tab.active,
      ${P}.gl-auth-active .c2-btn {
        background: ${cfg.accentColor} !important;
        border-color: ${cfg.accentColor} !important;
        color: ${accentText} !important;
      }
      ${P}.gl-auth-active .c2-links a {
        color: ${cfg.accentColor} !important;
      }
      ${P}.gl-auth-active .c2-msg {
        color: ${cfg.dangerColor} !important;
      }
      /* Left Sidebar */
      ${P} .side.side {
        background: ${cfg.sidebarBg} !important;
        border-right: 1px solid ${cfg.borderColor} !important;
        color: ${sideInk} !important;
      }
      ${P} .side.side .brand,
      ${P} .side.side .erp-brand-name,
      ${P} .side.side .nav > button:not(.more-button) {
        color: ${sideInk} !important;
      }
      ${P} .side.side .brand small,
      ${P} .side.side .erp-side-caption,
      ${P} .side.side .nav-icon {
        color: ${sideMuted} !important;
      }
      ${P} .side.side .nav > button:hover {
        background: ${sideHover} !important;
        color: ${sideInk} !important;
      }
      ${P} .side.side .nav > button.active {
        background: ${sideActive} !important;
        color: ${sideInk} !important;
        box-shadow: inset 3.5px 0 0 ${cfg.accentColor} !important;
      }
      /* Expanded Left Sidebar Submenus (Accounts, Stock & Tagging, Reports) */
      ${P} .side.side .rga-sidebar-sub {
        background: ${sideDark ? 'rgba(255,255,255,0.06)' : blendHex(cfg.sidebarBg, cfg.accentColor, 0.05)} !important;
        border-left-color: ${cfg.accentColor} !important;
      }
      ${P} .side.side .rga-sidebar-sub-head {
        color: ${sideMuted} !important;
      }
      ${P} .side.side .rga-sidebar-sub button {
        color: ${sideInk} !important;
        background: transparent !important;
      }
      ${P} .side.side .rga-sidebar-sub button:hover {
        background: ${sideHover} !important;
        color: ${sideInk} !important;
      }
      ${P} .side.side .rga-sidebar-sub button.active {
        background: ${cfg.accentColor} !important;
        color: ${accentText} !important;
      }
      /* Sidebar Footer, Search, Mode Switch & Install Button */
      ${P} .side.side .erp-side-search {
        background: ${sideDark ? 'rgba(255,255,255,0.1)' : cfg.inputBg} !important;
        border-color: ${sideDark ? 'rgba(255,255,255,0.22)' : cfg.borderColor} !important;
      }
      ${P} .side.side .erp-side-search input {
        color: ${sideInk} !important;
        background: transparent !important;
      }
      ${P} .side.side .erp-side-search input::placeholder {
        color: ${sideDark ? 'rgba(244,240,230,0.68)' : cfg.labelColor} !important;
      }
      ${P} .side.side .erp-side-mode-nav {
        background: ${sideDark ? 'rgba(255,255,255,0.1)' : cfg.softBg} !important;
        border-color: ${sideDark ? 'rgba(255,255,255,0.18)' : cfg.borderColor} !important;
      }
      ${P} .side.side .erp-side-mode-nav button:not(.active) {
        color: ${sideInk} !important;
        background: transparent !important;
      }
      ${P} .side.side .foot,
      ${P} .side.side .erp-side-install-btn {
        background: ${sideDark ? 'rgba(255,255,255,0.08)' : cfg.cardBg} !important;
        border-color: ${sideDark ? 'rgba(255,255,255,0.18)' : cfg.borderColor} !important;
        color: ${sideInk} !important;
      }
      /* Sidebar EN / தமிழ் Language Switcher */
      ${P} .side.side [data-gl-lang] {
        color: ${sideInk} !important;
      }
      ${P} .side.side [data-gl-lang].gl-lang-active,
      ${P} .side.side [data-gl-lang][style*="25, 71, 53"],
      ${P} .side.side [data-gl-lang][style*="#194735"] {
        background: ${cfg.accentColor} !important;
        color: ${accentText} !important;
      }
      /* Top Rate & Workbar */
      ${P} #erpWorkbar#erpWorkbar.erp-workbar {
        background: ${cfg.topbarBg} !important;
        border-bottom: 1px solid ${cfg.borderColor} !important;
        color: ${topInk} !important;
      }
      ${P} #erpWorkbar#erpWorkbar .erp-icon-button:not(.erp-sidebar-toggle) {
        color: ${topInk} !important;
      }
      ${P} #erpWorkbar#erpWorkbar #erpSidebarToggle.erp-sidebar-toggle {
        background: ${cfg.accentColor} !important;
        border-color: ${cfg.accentColor} !important;
        color: ${accentText} !important;
      }
      ${P} #erpWorkbar#erpWorkbar .erp-page-tab {
        background: ${cfg.softBg} !important;
        color: ${cfg.valueColor} !important;
        border-color: ${cfg.borderColor} !important;
      }
      ${P} #erpWorkbar#erpWorkbar .erp-rate-chip {
        background: ${cfg.cardBg} !important;
        border-color: ${cfg.borderColor} !important;
      }
      ${P} #erpWorkbar#erpWorkbar .erp-rate-chip small { color: ${cfg.labelColor} !important; }
      ${P} #erpWorkbar#erpWorkbar .erp-rate-chip b { color: ${cfg.valueColor} !important; }

      /* Cards, Panels, Sections, Table Rows & Modals across EVERY page (All 16+ Screens) */
      ${P} #app#app :is(.panel, .card, .top, .erp-metric, .erp-metric-balance, .erp-hub-actions > button, .rc-v2c-shell-card, .rco-section-card, .gl-set-hub-tile, .gl-set-rail, .gl-set-rail-head, .gl-product-card, .rga-compact-roof, .rc-quote-meta-card, .rc-totals > div, .rc-v2c-2box-totals, .rc-2box-card, .rc-chit-card, .rc-chit-details-panel, .rc-advance-collection-card, .rc-pos-payment-card, #rcOldGoldDropdown, .rc-master-form > label, .rc-tag-batch-meta, .rc-tag-row, .rc-tag-preview-grid article, .rb-direct-collection-panel, .rb-contact, .rb-item-scroll, #glSalesReturnPanel.rc-sales-return-dropdown):not(${PRINT_EX}),
      ${P} #app#app :is(table, .table):not(${PRINT_EX}) tbody tr,
      ${P} #app#app :is(table, .table):not(${PRINT_EX}) tbody td,
      ${P} #customerSaleForm#customerSaleForm > .panel,
      ${P} #customerSaleForm#customerSaleForm .rb-settlement > .panel,
      ${P} #rpDocumentForm#rpDocumentForm > .panel,
      ${P} #rcEstimateForm#rcEstimateForm.rc-est-v2c .rc-v2c-shell-card,
      ${P} #rcEstimateForm#rcEstimateForm.rc-est-v2c .rc-totals.rc-v2c-totals > div,
      ${P} .retail-modal:not(${PRINT_EX}),
      ${P} #rcMultiTagModal#rcMultiTagModal .rc-multitag-table tbody tr,
      ${P} #rcMultiTagModal#rcMultiTagModal .rc-multitag-table tbody td,
      ${P} #glProfilePopover {
        background: ${cfg.cardBg} !important;
        border-color: ${cfg.borderColor} !important;
        color: ${cfg.valueColor} !important;
      }

      /* Soft Header / Table Head / Toolbar / Pill Surfaces */
      ${P} #app#app :is(table thead th, .table thead th, .rc-acc-head, .rb-section-head, .rco-toolbar, .gl-dt-bar, .rc-v2c-hist-head, .gl-ths-sec, .rc-mtab-bar, .rc-quote-mode-tabs.rc-switch-pill-track, .rc-og-list-foot, .rb-collection-highlight-badge, #rbChitBenefitRow, #glSalesReturnPanel .gl-applied-sr-box):not(${PRINT_EX}),
      ${P} #rcMultiTagModal#rcMultiTagModal .rc-multitag-table thead tr,
      ${P} #rcMultiTagModal#rcMultiTagModal .rc-multitag-table thead th,
      ${P} #rcEstimateForm#rcEstimateForm.rc-est-v2c .rc-acc-head,
      ${P} #rcEstimateForm#rcEstimateForm.rc-est-v2c .rc-acc-step,
      ${P} #rcEstimateForm#rcEstimateForm.rc-est-v2c #rcQuoteTable#rcQuoteTable .rc-q-idx-badge,
      ${P} .rc-quotation-history.rc-v2c-hist-card .gl-dt-pill,
      ${P} .rc-quotation-history.rc-v2c-hist-card table td .pill,
      ${P} #rbItemsTable#rbItemsTable th,
      ${P} #rpItemsTable#rpItemsTable th {
        background: ${cfg.softBg} !important;
        border-color: ${cfg.borderColor} !important;
      }
      ${P} #rcEstimateForm#rcEstimateForm.rc-est-v2c .rc-acc-step,
      ${P} #rcEstimateForm#rcEstimateForm.rc-est-v2c #rcQuoteTable#rcQuoteTable .rc-q-idx-badge,
      ${P} .rc-quotation-history.rc-v2c-hist-card .gl-dt-pill,
      ${P} .rc-quotation-history.rc-v2c-hist-card table td .pill {
        color: ${cfg.labelColor} !important;
      }

      /* Secondary / Neutral Buttons across ALL Pages */
      ${P} #app#app :is(button:not(.primary):not(.gl-icon-act):not(.active):not(.gl-ng-scan-qr-pill):not(.gl-scan-btn):not(.gl-scan-btn-embedded):not(.rp-row-qr-btn):not(.gl-ths-preset-del), .rc-pos-pill:not(.active), .rc-old-gold-btn, .gl-dt-btn, .rga-roof-pills button:not(.active)):not(${PRINT_EX}) {
        background: ${cfg.cardBg} !important;
        border-color: ${cfg.borderColor} !important;
        color: ${cfg.valueColor} !important;
      }
      ${P} #app#app :is(button:not(.primary):not(.gl-icon-act):not(.active):not(.gl-ng-scan-qr-pill):not(.gl-ths-preset-del):hover, .gl-set-rail-btn:not(.active):hover):not(${PRINT_EX}) {
        background: ${cfg.softBg} !important;
      }
      ${P} #rcEstimateForm#rcEstimateForm.rc-est-v2c .rc-mtab.active {
        border-bottom-color: ${cfg.accentColor} !important;
        color: ${cfg.valueColor} !important;
      }

      /* Input, Select & Textarea Surfaces across ALL Pages (incl. Tag/Manual/Multi & Modals) */
      ${P} #app#app :is(input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]), select, textarea):not(${PRINT_EX}),
      ${P} .retail-modal:not(${PRINT_EX}) :is(input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]), select, textarea),
      ${P} #rcEstimateForm#rcEstimateForm.rc-est-v2c .rc-v2c-tag-searchbox,
      ${P} #customerSaleForm#customerSaleForm :is(input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]), select, textarea),
      ${P} #rpDocumentForm#rpDocumentForm :is(input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]), select, textarea),
      ${P} #rcEstimateForm#rcEstimateForm.rc-est-v2c :is(input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]), select, textarea) {
        background: ${cfg.inputBg} !important;
        border-color: ${cfg.borderColor} !important;
        color: ${cfg.valueColor} !important;
      }
      ${P} #rcEstimateForm#rcEstimateForm.rc-est-v2c .rc-v2c-tag-sico {
        color: ${cfg.labelColor} !important;
      }
      ${P} #app#app :is(input, select, textarea):focus:not(${PRINT_EX}) {
        border-color: ${cfg.accentColor} !important;
      }

      ${P} #app#app .rb-tag-field-unified {
        border-color: ${cfg.borderColor} !important;
        background: ${cfg.inputBg} !important;
      }
      /* Primary Buttons, Active Tabs, Roof Pills, Scan QR, Modal Headers, Toast & Switches (preserve Quotation History circular .gl-icon-act semantic colors!) */
      ${P} :is(button.primary:not(.gl-icon-act), .primary:not(.gl-icon-act), .gl-set-rail-btn.active, .rc-quote-mode-btn.active, .rb-tabs > button.active, .rga-roof-cat-btn.active, .rga-roof-pills button.active, .gl-ng-scan-qr-pill, .gl-scan-btn, .gl-scan-btn-embedded, .rp-row-qr-btn, .business-mode button.active, .erp-side-mode-nav button.active, #glMyProfileNav button.is-active, #glProfilePopover .gl-pm-ico:hover, .retail-modal-backdrop > .retail-modal > .retail-modal-head, .gl-qrate-head, .gl-cust-add-head, #toast:not(:empty)):not(${PRINT_EX}) {
        background: ${cfg.accentColor} !important;
        border-color: ${cfg.accentColor} !important;
        color: ${accentText} !important;
      }
      ${P} :is(.retail-modal-backdrop > .retail-modal > .retail-modal-head, .gl-qrate-head, .gl-cust-add-head) :is(h2, p, span, div) {
        color: ${accentText} !important;
      }
      ${P} input[type="checkbox"]:not(.gl-raw-cb):not(${PRINT_EX}):checked,
      ${P} #rcEstimateForm#rcEstimateForm.rc-est-v2c .rc-totals.rc-v2c-totals input[type="checkbox"].rc-gst-card-sw:checked {
        background: ${cfg.accentColor} !important;
      }
      ${P} input[type="range"]:not(${PRINT_EX}) {
        accent-color: ${cfg.accentColor} !important;
      }
      ${P} #rcEstimateForm#rcEstimateForm.rc-est-v2c #rcBalanceBox#rcBalanceBox.rc-v2c-net-bar,
      ${P} #rcEstimateForm#rcEstimateForm.rc-est-v2c .rc-v2c-net-bar {
        background: ${cfg.accentColor} !important;
        border-color: ${cfg.accentColor} !important;
        color: ${accentText} !important;
      }
      ${P} #rcEstimateForm#rcEstimateForm.rc-est-v2c #rcBalanceBox#rcBalanceBox .rc-v2c-net-kicker,
      ${P} #rcEstimateForm#rcEstimateForm.rc-est-v2c #rcBalanceBox#rcBalanceBox .rc-v2c-net-kicker span,
      ${P} #rcEstimateForm#rcEstimateForm.rc-est-v2c #rcBalanceBox#rcBalanceBox .rc-v2c-net-amt {
        color: ${accentText} !important;
      }

      ${P} #rcEstimateForm#rcEstimateForm.rc-est-v2c .rc-totals.rc-v2c-totals > div:has(> #rcFinal),
      ${P} #rcEstimateForm#rcEstimateForm.rc-est-v2c .rc-totals.rc-v2c-totals > div:has(> #rcBalanceDue),
      ${P} #rcEstimateForm#rcEstimateForm.rc-est-v2c .rc-totals.rc-v2c-totals .rc-gst-total-card.is-gst-on,
      ${P} .rc-quotation-history.rc-v2c-hist-card table tbody tr:has(.rc-hist-tot-lbl) > td {
        background: ${posCardBg} !important;
        border-color: ${posCardBdr} !important;
      }

      /* Positive / Amount Highlight & Danger / Alert Colours */
      ${P} #app#app :is(.rc-tv-em, .rc-q-lineamount, .rc-2box-net b, .rc-2box-sub-val, .rc-acc-head b, .rc-hist-tot-amt, .rb-line-amount, .rb-balance-paid b, .rc-gst-total-card.is-gst-on .rc-gst-card-state):not(${PRINT_EX}),
      ${P} #rcEstimateForm#rcEstimateForm.rc-est-v2c .rc-totals.rc-v2c-totals b.rc-tv-em,
      ${P} #rcEstimateForm#rcEstimateForm.rc-est-v2c #rcQuoteTable#rcQuoteTable .rc-q-lineamount {
        color: ${cfg.positiveColor} !important;
      }
      ${P} #app#app :is(.erp-metric-balance > b, .rb-balance-due b, .rco-badge-cancel, .rb-delete-btn:not(.gl-icon-act)):not(${PRINT_EX}),
      ${P} #customerSaleForm#customerSaleForm .rb-balance.rb-balance-due > b,
      ${P} #customerSaleForm#customerSaleForm .rb-balance.rb-balance-due #saleBalanceAmount {
        color: ${cfg.dangerColor} !important;
      }
      ${P} #app#app :is(table td, .table td):not(${PRINT_EX}) {
        border-color: ${cfg.borderColor} !important;
      }
    ` : '';

    styleEl.textContent = `
      @media screen {
        /* 1. Universal Font Family, Line Height & Text Crispness across ENTIRE Software + Login Screen + Modals */
        ${P},
        ${P}.gl-auth-active .c2-auth-card :is(p, span, div, label, a, button, input, select, textarea, b, strong, small),
        ${A} :is(p, span, div, label, a, li, button, input, select, textarea, th, td, b, strong, small, code, output):not(${PRINT_EX}),
        ${P} .side.side :is(button, span, small, input, a),
        ${P} #erpWorkbar#erpWorkbar :is(button, span, small, b),
        ${M}:not(${PRINT_EX}) :is(p, span, div, label, a, li, button, input, select, textarea, th, td, b, strong, small, code, output) {
          font-family: ${mainStack} !important;
          ${crispCss}
        }
        ${P} {
          font-size: ${bodySz} !important;
          line-height: ${cfg.lineHeight} !important;
        }

        /* 2. Universal Heading / Page Title & Login Title Font, Size & Boldness */
        ${P}.gl-auth-active .c2-auth-card .c2-title,
        ${A} :is(h1, .top h1, .rb-header h1, .retail-title h1):not(${PRINT_EX}) {
          font-family: ${headStack} !important;
          font-size: ${headSz} !important;
          font-weight: ${cfg.valueWeight} !important;
          font-style: ${lblFontStyle} !important;
          ${cfg.customColors ? `color: ${cfg.valueColor} !important;` : ''}
        }
        ${A} :is(h2, h3, .panel h2, .panel h3, .rb-section-head h2, .erp-panel-heading h2, .rc-section-title, .rc-acc-head, .rc-acc-head > span:first-child, .rc-v2c-hist-head > b, .rco-section-card h3, .gl-set-hub-cat h3, .retail-modal-head h2, .release-note h3):not(${STUDIO_EX}),
        ${M}:not(${PRINT_EX}) :is(h2, h3, .retail-modal-head h2),
        ${P} #customerSaleForm#customerSaleForm#customerSaleForm#customerSaleForm .rb-section-head h2,
        ${P} #rcEstimateForm#rcEstimateForm#rcEstimateForm#rcEstimateForm.rc-est-v2c .rc-acc-head,
        ${P} #rcEstimateForm#rcEstimateForm#rcEstimateForm#rcEstimateForm.rc-est-v2c .rc-acc-head > span:first-child {
          font-family: ${headStack} !important;
          font-size: ${secSz} !important;
          font-weight: ${cfg.valueWeight} !important;
          ${cfg.customColors ? `color: ${cfg.valueColor} !important;` : ''}
        }
        ${P} .side.side .erp-brand-name {
          font-family: ${headStack} !important;
        }

        /* 3. Universal Field Labels, Column Headers, #1/#2 Item Badges & Mobile ::before Labels, History Pills & Login Labels */
        ${P}.gl-auth-active .c2-auth-card :is(.c2-sub, .c2-label, .c2-rate-bar, .c2-live-pill, .c2-links),
        ${A} :is(.field > label, label.field > span:first-child, .rco-field > span:first-child, .rp-detail-field > span:first-child, .rb-field > span, .rb-field label, .rc-grid label, .rc-master-form > label, .gl-cust-add-field > span, .card > label, .eyebrow, .erp-metric > span, .erp-period-tag, .gl-dt-fitem, .gl-dt-pill, .pill:not(label), .badge, .rco-badge, .gl-set-rail-cat-lbl, .rga-inline-kpi small, .table thead th, table thead th, .table thead th *, table thead th *, .rc-quote-meta-lbl, .rc-v2c-manual-grid label > span, .rc-totals .rc-tk, .rc-2box-stat small, .rc-2box-sub-lbl, .rc-og-label-text, .rc-pos-labels-row > span, .rc-v2c-hist-head > span, .rc-hist-tot-lbl, .rc-q-idx-badge, .rb-index, .rb-index-badge, .rc-tag-row label > span, .rc-tag-row .rc-index):not(${STUDIO_EX}),
        ${A} :is(table, .table):not(${PRINT_EX}) :is(tbody td::before, tfoot td::before),
        ${M}:not(${PRINT_EX}) :is(thead th, thead th *, tbody td::before, tfoot td::before, .rc-multitag-tools label, .field > label, .gl-dt-fitem, .gl-dt-pill, .pill:not(label), .badge, .rco-badge),
        ${P} #customerSaleForm#customerSaleForm#customerSaleForm#customerSaleForm :is(.rb-field > span, .rb-field label, .rb-total-row > span, #rbItemsTable th, #rbItemsTable .rb-index, #rbItemsTable .rb-index-badge, #rbItemsTable tr > td::before, tr.rb-item-details .rb-detail-grid .rb-field > span, tr.rb-item-details .rb-detail-grid label > span, #saleBalanceLabel),
        ${P} #rpDocumentForm#rpDocumentForm#rpDocumentForm#rpDocumentForm :is(.rp-detail-field > span, #rpItemsTable th, #rpItemsTable .rb-index, #rpItemsTable .rb-index-badge, #rpItemsTable tr > td::before, tr.rp-item-detail-row .rp-detail-field > span, #rpBalanceLabel),
        ${P} #rcEstimateForm#rcEstimateForm#rcEstimateForm#rcEstimateForm.rc-est-v2c :is(.rc-quote-meta-lbl, .rc-v2c-manual-grid label > span, .rc-totals.rc-v2c-totals .rc-tk, .rc-2box-stat small, .rc-2box-sub-lbl, .rc-og-label-text, .rc-pos-labels-row > span, .rc-acc-step, #rcQuoteTable th, #rcQuoteTable .rc-q-idx-badge, #rcQuoteTable tr.rc-quote-row > td::before, #rcQuoteTable .rc-quote-tfoot td::before, #rcOldGoldDropdown th, #rcOldGoldDropdown tr.rc-og-table-row td::before) {
          font-family: ${mainStack} !important;
          font-size: ${lblSz} !important;
          font-weight: ${cfg.labelWeight} !important;
          font-style: ${lblFontStyle} !important;
          font-variant: ${lblFontVariant} !important;
          text-transform: ${cfg.labelCase} !important;
          letter-spacing: ${cfg.labelSpacing} !important;
          ${cfg.customColors ? `color: ${cfg.labelColor} !important;` : ''}
        }

        /* 4. Universal Inputs, Dropdowns, #1/#2 Item Details (Tag/Manual/Multi) & ALL History Table Cells + Inner Spans/Bold/Code */
        ${P}.gl-auth-active .c2-auth-card :is(.c2-input, input:not([type="hidden"]), textarea, .c2-rate-items b, .c2-msg),
        ${A} :is(input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]), select, textarea, output, .table tbody td, table tbody td, .table tfoot td, table tfoot td, .rc-v2c-cust-opt, .rc-v2c-multi-bar > span, .gl-dt-search, .gl-dt-fitem input, .gl-dt-fitem select, .release-note p, .release-note li):not(${STUDIO_EX}),
        ${A} :is(table, .table):not(${PRINT_EX}) :is(tbody td, tfoot td) :is(b, strong, span:not(.pill):not(.badge):not(.rco-badge):not(.rc-q-idx-badge):not(.rb-index-badge):not(.rc-hist-tot-lbl), div:not(.gl-icon-act-bar):not(.rb-history-actions):not(.rc-history-actions):not(.rco-row-actions):not(.rco-compact-actions):not(.platform-row-actions), small, code, a, output):not(.gl-icon-act):not(.gl-icon-act *),
        ${M}:not(${PRINT_EX}) :is(input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]), select, textarea, output, tbody td, tfoot td, .gl-dt-search, .gl-dt-fitem input, .gl-dt-fitem select),
        ${M}:not(${PRINT_EX}) :is(tbody td, tfoot td) :is(b, strong, span:not(.pill):not(.badge):not(.rco-badge), div:not(.gl-icon-act-bar):not(.rb-history-actions):not(.rc-history-actions):not(.rco-row-actions):not(.rco-compact-actions), small, code, a, output):not(.gl-icon-act):not(.gl-icon-act *),
        ${P} #customerSaleForm#customerSaleForm#customerSaleForm#customerSaleForm :is(input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]), select, textarea, output, #rbItemsTable td, #rbItemsTable td input, #rbItemsTable td select, #rbItemsTable td output, #rbItemsTable .rb-line-amount, tr.rb-item-details input, tr.rb-item-details select, tr.rb-item-details output),
        ${P} #rpDocumentForm#rpDocumentForm#rpDocumentForm#rpDocumentForm :is(input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]), select, textarea, output, #rpItemsTable td, #rpItemsTable td input, #rpItemsTable td select, #rpItemsTable td output, tr.rp-item-detail-row input, tr.rp-item-detail-row select, tr.rp-item-detail-row output),
        ${P} #rcEstimateForm#rcEstimateForm#rcEstimateForm#rcEstimateForm.rc-est-v2c :is(input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]), select, textarea, output, .rc-v2c-multi-bar > span, #rcQuoteTable td, #rcQuoteTable td input, #rcQuoteTable td select, #rcQuoteTable .rc-q-ratetax, #rcQuoteTable .rc-q-purity-na, #rcQuoteTable .rc-quote-tfoot td, #rcQuoteTable .rc-quote-tfoot b, #rcOldGoldDropdown td, #rcOldGoldDropdown tr.rc-og-table-row td, #rcOldGoldDropdown .rc-og-net-output) {
          font-family: ${mainStack} !important;
          font-size: ${bodySz} !important;
          font-weight: ${cfg.bodyWeight} !important;
          font-style: ${cfg.bodyStyle} !important;
          line-height: ${cfg.lineHeight} !important;
          font-variant-numeric: ${numVar} !important;
          ${cfg.customColors ? `color: ${cfg.valueColor} !important;` : ''}
        }
        /* Keep #1/#2 Item Row Inputs & History Filter Inputs Tall Enough for Larger Font Sizes (Zero Vertical Clipping!) */
        ${P} #rcEstimateForm#rcEstimateForm#rcEstimateForm#rcEstimateForm.rc-est-v2c #rcQuoteTable td :is(input:not([type="checkbox"]):not([type="radio"]), select),
        ${P} #customerSaleForm#customerSaleForm#customerSaleForm#customerSaleForm #rbItemsTable td :is(input:not([type="checkbox"]):not([type="radio"]), select),
        ${P} #rpDocumentForm#rpDocumentForm#rpDocumentForm#rpDocumentForm #rpItemsTable td :is(input:not([type="checkbox"]):not([type="radio"]), select),
        ${A} .rc-tag-row :is(input:not([type="checkbox"]):not([type="radio"]), select) {
          height: auto !important;
          min-height: max(30px, calc(${bodySz} * 1.85 + 4px)) !important;
        }
        ${P} #rcEstimateForm#rcEstimateForm#rcEstimateForm#rcEstimateForm.rc-est-v2c #rcQuoteTable .rc-q-lineamount,
        ${A} :is(table, .table):not(${PRINT_EX}) :is(b.rc-hist-tot-amt, .rb-line-amount),
        ${M}:not(${PRINT_EX}) :is(b.rc-hist-tot-amt, .rb-line-amount) {
          font-size: calc(${bodySz} * 1.06) !important;
          font-weight: ${cfg.valueWeight} !important;
          ${cfg.customColors ? `color: ${cfg.positiveColor} !important;` : ''}
        }
        ${A} :is(table, .table):not(${PRINT_EX}) tbody td :is(b, strong):not(.rc-hist-tot-amt):not(.rc-q-lineamount),
        ${M}:not(${PRINT_EX}) tbody td :is(b, strong):not(.rc-hist-tot-amt) {
          font-weight: ${cfg.valueWeight} !important;
        }

        /* 5. Universal KPI Numbers, Card Totals & Financial Amounts across EVERY Page */
        ${A} :is(.card > b, .erp-metric > b, .retail-summary-grid b, .rga-inline-kpi b, .rb-total-row b, .rb-balance > b, #saleBalanceAmount, #rpBalanceValue, .rc-totals b, .rc-2box-stat b, .rc-2box-sub-val):not(${STUDIO_EX}),
        ${M}:not(${PRINT_EX}) :is(.card > b, .rga-inline-kpi b),
        ${P} #customerSaleForm#customerSaleForm#customerSaleForm#customerSaleForm :is(.rb-total-row b, .rb-balance > b, #saleBalanceAmount),
        ${P} #rcEstimateForm#rcEstimateForm#rcEstimateForm#rcEstimateForm.rc-est-v2c .rc-totals.rc-v2c-totals b {
          font-size: ${valSz} !important;
          font-weight: ${cfg.valueWeight} !important;
          font-variant-numeric: ${numVar} !important;
          ${cfg.customColors ? `color: ${cfg.valueColor} !important;` : ''}
        }
        ${P} #rcEstimateForm#rcEstimateForm#rcEstimateForm#rcEstimateForm.rc-est-v2c .rc-v2c-net-amt {
          font-size: calc(${valSz} * 1.15) !important;
          font-weight: ${cfg.valueWeight} !important;
        }

        /* 6. Universal Sidebar Menu, Submenu, Tabs, Login Buttons & History Toolbar Buttons */
        ${P}.gl-auth-active .c2-auth-card :is(.c2-tab, .c2-btn),
        ${P} .side.side .nav > button:not(.more-button),
        ${P} .side.side .rga-sidebar-sub button,
        ${P} #erpWorkbar#erpWorkbar .erp-page-tab,
        ${M}:not(${PRINT_EX}) :is(button:not(.gl-icon-act), .gl-dt-btn),
        ${A} :is(button:not(.gl-icon-act), .gl-set-rail-btn, .gl-set-hub-tile b, .rb-tabs > button, .rc-mtab, .rc-quote-mode-btn, .rc-pos-pill, .rga-roof-cat-btn, .rga-roof-pills button, .gl-dt-btn):not(${STUDIO_EX}),
        ${P} #rcEstimateForm#rcEstimateForm#rcEstimateForm#rcEstimateForm.rc-est-v2c .rc-quote-mode-tabs .rc-quote-mode-btn {
          font-family: ${mainStack} !important;
          font-size: ${btnSz} !important;
        }

        /* 6B. Exact Uniform Quotation History Action Icon Size Across ENTIRE Platform — #app + ALL Modals (30px desktop / 28px mobile) */
        ${P} :is(#app#app#app#app, .retail-modal.retail-modal.retail-modal) :is(table td, .gl-icon-act-bar, .rb-history-actions, .rc-history-actions, .rco-row-actions, .rco-compact-actions, .platform-row-actions, .rc-quotation-history) button.gl-icon-act:not(.gl-icon-act-lg):not(${PRINT_EX}) {
          display: inline-flex !important;
          width: 30px !important;
          min-width: 30px !important;
          max-width: 30px !important;
          height: 30px !important;
          min-height: 30px !important;
          max-height: 30px !important;
          flex: 0 0 30px !important;
          border-radius: 999px !important;
          border: 0 !important;
          padding: 0 !important;
          margin: 0 !important;
          color: #ffffff !important;
        }
        ${P} :is(#app#app#app#app, .retail-modal.retail-modal.retail-modal) :is(table td, .gl-icon-act-bar, .rb-history-actions, .rc-history-actions, .rco-row-actions, .rco-compact-actions, .platform-row-actions, .rc-quotation-history) button.gl-icon-act:not(.gl-icon-act-lg):not(${PRINT_EX}) svg {
          width: 15px !important;
          height: 15px !important;
          fill: #ffffff !important;
        }

        /* 6C. Dedicated Billing & Estimation Step 3 (Old Gold · Return · Chit · Paid · Discount) Buttons, Accordion Header, Dropdown Headings & Drawer Fields (6-ID specificity beats universal btn/label rules!) */
        ${A} #rcEstimateForm#rcEstimateForm.rc-est-v2c #rcAccPay .rc-pos-pills-bar .rc-pos-pill,
        ${A} #rcEstimateForm#rcEstimateForm.rc-est-v2c #rcAccPay .rc-pos-pills-bar .rc-pos-pill :is(span, b, strong),
        ${A} #customerSaleForm#customerSaleForm .rb-settlement .rb-adjustment-grid > button,
        ${A} #customerSaleForm#customerSaleForm .rb-settlement .rb-adjustment-grid > button :is(span, b, strong) {
          font-family: ${mainStack} !important;
          font-size: ${step3PillSz} !important;
          line-height: 1.25 !important;
        }
        ${A} #rcEstimateForm#rcEstimateForm.rc-est-v2c #rcAccPay .rc-pos-pills-bar .rc-pos-pill,
        ${A} #customerSaleForm#customerSaleForm .rb-settlement .rb-adjustment-grid > button {
          min-height: max(28px, calc(${step3PillSz} * 2.15)) !important;
          height: auto !important;
          padding: 4px 11px !important;
        }
        ${A} #rcEstimateForm#rcEstimateForm.rc-est-v2c #rcAccPay :is(.rc-og-new-type-btn, #rcUseRemainingDiscount, #glSalesReturnPanel .rb-quote-return-actions button) {
          font-family: ${mainStack} !important;
          font-size: max(10.5px, calc(${step3PillSz} * 0.84)) !important;
          min-height: max(22px, calc(${step3PillSz} * 1.55)) !important;
          height: auto !important;
          padding: 2px 8px !important;
        }
        ${A} #rcEstimateForm#rcEstimateForm.rc-est-v2c .rc-split-right .rc-acc-head,
        ${A} #rcEstimateForm#rcEstimateForm.rc-est-v2c .rc-split-right .rc-acc-head > span:first-child,
        ${A} #rcEstimateForm#rcEstimateForm.rc-est-v2c .rc-acc-head:has(+ #rcAccPay),
        ${A} #rcEstimateForm#rcEstimateForm.rc-est-v2c .rc-acc-head:has(+ #rcAccPay) > span:first-child,
        ${A} #rcEstimateForm#rcEstimateForm.rc-est-v2c #rcAccPay :is(#rcPosDrawer_oldgold, #rcOldGoldDropdown, #glSalesReturnPanel, #rcPosDrawer_chit, #rcPosDrawer_advance, #rcPosDrawer_discount) :is(.rc-og-head-title, .rc-old-gold-credit-pill, .rc-old-gold-credit-pill b, .rc-adj-card-title, .rc-pos-payment-title, .rc-pos-payment-title b, .rc-old-gold-dropdown-head strong, .rc-old-gold-dropdown-head b, .rc-v2c-disc-foot, .rc-v2c-disc-foot b, .rb-return-head, .rb-return-title, .gl-sr-head, h3, h4),
        ${A} #glSalesReturnPanel#glSalesReturnPanel :is(.rc-old-gold-dropdown-head strong, .rc-old-gold-dropdown-head b, .rb-return-head, .rb-return-title, .gl-sr-head, h3, h4, header b),
        ${A} #customerSaleForm#customerSaleForm .rb-settlement :is(h2, h3, h4, .rb-section-head h2, .rb-panel-title, .rc-old-gold-dropdown-head strong, #rbOldGoldSummaryBanner b) {
          font-family: ${headStack} !important;
          font-size: ${step3HeadSz} !important;
          font-weight: 700 !important;
        }
        ${A} #rcEstimateForm#rcEstimateForm.rc-est-v2c #rcAccPay :is(#rcPosDrawer_oldgold, #rcOldGoldDropdown, #glSalesReturnPanel, #rcPosDrawer_chit, #rcPosDrawer_advance, #rcPosDrawer_discount) :is(.rc-og-label-text, .rc-adj-label, .rc-pos-labels-row > span, .rb-field > span, label > span, th),
        ${A} #glSalesReturnPanel#glSalesReturnPanel :is(.rb-field > span, label > span, th),
        ${A} #customerSaleForm#customerSaleForm .rb-settlement :is(.rb-field > span, .rb-direct-collection-panel .rb-field > span, .rb-discount-controls .rb-field > span) {
          font-size: ${step3LblSz} !important;
          line-height: 1.2 !important;
        }
        ${A} #rcEstimateForm#rcEstimateForm.rc-est-v2c #rcAccPay .rc-og-ratebook-tag {
          font-size: max(10px, calc(${step3LblSz} * 0.9)) !important;
          min-height: 22px !important;
          height: auto !important;
          padding: 1px 5px !important;
        }
        ${A} #rcEstimateForm#rcEstimateForm.rc-est-v2c #rcAccPay :is(#rcPosDrawer_oldgold, #rcOldGoldDropdown, #glSalesReturnPanel, #rcPosDrawer_chit, #rcPosDrawer_advance, #rcPosDrawer_discount) :is(input:not([type="checkbox"]):not([type="radio"]):not([type="hidden"]), select:not(.rc-og-ratebook-tag), output, .rc-og-input:not(.rc-og-ratebook-tag), .rc-adj-input, td),
        ${A} #customerSaleForm#customerSaleForm .rb-settlement :is(.rb-direct-collection-panel input, .rb-direct-collection-panel select, .rb-direct-collection-panel b, .rb-discount-controls input, .rb-discount-controls select, #rbOldGoldSummaryBanner span),
        ${A} :is(#oldGoldPanel#oldGoldPanel, #rbChitPanel#rbChitPanel, #rbCollectionsPanel#rbCollectionsPanel, #rbAdvancesPanel#rbAdvancesPanel) :is(input:not([type="checkbox"]):not([type="radio"]), select, output, .exchange-total b) {
          font-family: ${mainStack} !important;
          font-size: ${step3InputSz} !important;
          min-height: max(30px, calc(${step3InputSz} * 1.9 + 4px)) !important;
          height: auto !important;
        }

        /* 7. Equal Uniform Responsive Scale on Mobile / Android APK (<= 760px) across ALL Pages, #1/#2 Items, History & Modals */
        @media (max-width: 760px) {
          html[data-gl-theme-active="1"][data-gl-theme-active="1"] {
            --gl-ui-label-size: ${mobLblSz} !important;
            --gl-ui-body-size: ${mobBodySz} !important;
            --gl-ui-value-size: ${mobValSz} !important;
            --gl-ui-heading-size: ${mobHeadSz} !important;
            --gl-ui-sec-size: ${mobSecSz} !important;
            --gl-ui-btn-size: ${mobBtnSz} !important;
            --gl-ui-step3-pill-size: ${mobStep3PillSz} !important;
            --gl-ui-step3-heading-size: ${mobStep3HeadSz} !important;
            --gl-ui-step3-input-size: ${mobStep3InputSz} !important;
            --gl-ui-step3-label-size: ${mobStep3LblSz} !important;
          }
          ${P} { font-size: ${mobBodySz} !important; }
          ${P}.gl-auth-active .c2-auth-card .c2-title,
          ${A} :is(h1, .top h1, .rb-header h1, .retail-title h1):not(${PRINT_EX}) { font-size: ${mobHeadSz} !important; }
          ${A} :is(h2, h3, .panel h2, .panel h3, .rb-section-head h2, .erp-panel-heading h2, .rc-section-title, .rc-acc-head, .rc-acc-head > span:first-child, .rc-v2c-hist-head > b, .rco-section-card h3, .gl-set-hub-cat h3, .retail-modal-head h2, .release-note h3):not(${STUDIO_EX}),
          ${M}:not(${PRINT_EX}) :is(h2, h3, .retail-modal-head h2),
          ${P} #customerSaleForm#customerSaleForm#customerSaleForm#customerSaleForm .rb-section-head h2,
          ${P} #rcEstimateForm#rcEstimateForm#rcEstimateForm#rcEstimateForm.rc-est-v2c .rc-acc-head,
          ${P} #rcEstimateForm#rcEstimateForm#rcEstimateForm#rcEstimateForm.rc-est-v2c .rc-acc-head > span:first-child { font-size: ${mobSecSz} !important; }
          ${P}.gl-auth-active .c2-auth-card :is(.c2-sub, .c2-label, .c2-rate-bar, .c2-live-pill, .c2-links),
          ${A} :is(.field > label, label.field > span:first-child, .rco-field > span:first-child, .rp-detail-field > span:first-child, .rb-field > span, .rb-field label, .rc-grid label, .rc-master-form > label, .gl-cust-add-field > span, .card > label, .eyebrow, .erp-metric > span, .erp-period-tag, .gl-dt-fitem, .gl-dt-pill, .pill:not(label), .badge, .rco-badge, .gl-set-rail-cat-lbl, .rga-inline-kpi small, .table thead th, table thead th, .table thead th *, table thead th *, .rc-quote-meta-lbl, .rc-v2c-manual-grid label > span, .rc-totals .rc-tk, .rc-2box-stat small, .rc-2box-sub-lbl, .rc-og-label-text, .rc-pos-labels-row > span, .rc-v2c-hist-head > span, .rc-hist-tot-lbl, .rc-q-idx-badge, .rb-index, .rb-index-badge, .rc-tag-row label > span, .rc-tag-row .rc-index):not(${STUDIO_EX}),
          ${A} :is(table, .table):not(${PRINT_EX}) :is(tbody td::before, tfoot td::before),
          ${M}:not(${PRINT_EX}) :is(thead th, thead th *, tbody td::before, tfoot td::before, .rc-multitag-tools label, .field > label, .gl-dt-fitem, .gl-dt-pill, .pill:not(label), .badge, .rco-badge),
          ${P} #customerSaleForm#customerSaleForm#customerSaleForm#customerSaleForm :is(.rb-field > span, .rb-field label, .rb-total-row > span, #rbItemsTable th, #rbItemsTable .rb-index, #rbItemsTable .rb-index-badge, #rbItemsTable tr > td::before, tr.rb-item-details .rb-detail-grid .rb-field > span, tr.rb-item-details .rb-detail-grid label > span, #saleBalanceLabel),
          ${P} #rpDocumentForm#rpDocumentForm#rpDocumentForm#rpDocumentForm :is(.rp-detail-field > span, #rpItemsTable th, #rpItemsTable .rb-index, #rpItemsTable .rb-index-badge, #rpItemsTable tr > td::before, tr.rp-item-detail-row .rp-detail-field > span, #rpBalanceLabel),
          ${P} #rcEstimateForm#rcEstimateForm#rcEstimateForm#rcEstimateForm.rc-est-v2c :is(.rc-quote-meta-lbl, .rc-v2c-manual-grid label > span, .rc-totals.rc-v2c-totals .rc-tk, .rc-2box-stat small, .rc-2box-sub-lbl, .rc-og-label-text, .rc-pos-labels-row > span, .rc-acc-step, #rcQuoteTable th, #rcQuoteTable .rc-q-idx-badge, #rcQuoteTable tr.rc-quote-row > td::before, #rcQuoteTable .rc-quote-tfoot td::before, #rcOldGoldDropdown th, #rcOldGoldDropdown tr.rc-og-table-row td::before) { font-size: ${mobLblSz} !important; }
          ${P}.gl-auth-active .c2-auth-card :is(.c2-input, input:not([type="hidden"]), textarea, .c2-rate-items b, .c2-msg),
          ${A} :is(input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]), select, textarea, output, .table tbody td, table tbody td, .table tfoot td, table tfoot td, .rc-v2c-cust-opt, .rc-v2c-multi-bar > span, .gl-dt-search, .gl-dt-fitem input, .gl-dt-fitem select, .release-note p, .release-note li):not(${STUDIO_EX}),
          ${A} :is(table, .table):not(${PRINT_EX}) :is(tbody td, tfoot td) :is(b, strong, span:not(.pill):not(.badge):not(.rco-badge):not(.rc-q-idx-badge):not(.rb-index-badge):not(.rc-hist-tot-lbl), div:not(.gl-icon-act-bar):not(.rb-history-actions):not(.rc-history-actions):not(.rco-row-actions):not(.rco-compact-actions):not(.platform-row-actions), small, code, a, output):not(.gl-icon-act):not(.gl-icon-act *),
          ${M}:not(${PRINT_EX}) :is(input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]), select, textarea, output, tbody td, tfoot td, .gl-dt-search, .gl-dt-fitem input, .gl-dt-fitem select),
          ${M}:not(${PRINT_EX}) :is(tbody td, tfoot td) :is(b, strong, span:not(.pill):not(.badge):not(.rco-badge), div:not(.gl-icon-act-bar):not(.rb-history-actions):not(.rc-history-actions):not(.rco-row-actions):not(.rco-compact-actions), small, code, a, output):not(.gl-icon-act):not(.gl-icon-act *),
          ${P} #customerSaleForm#customerSaleForm#customerSaleForm#customerSaleForm :is(input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]), select, textarea, output, #rbItemsTable td, #rbItemsTable td input, #rbItemsTable td select, #rbItemsTable td output, #rbItemsTable .rb-line-amount, tr.rb-item-details input, tr.rb-item-details select, tr.rb-item-details output),
          ${P} #rpDocumentForm#rpDocumentForm#rpDocumentForm#rpDocumentForm :is(input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]), select, textarea, output, #rpItemsTable td, #rpItemsTable td input, #rpItemsTable td select, #rpItemsTable td output, tr.rp-item-detail-row input, tr.rp-item-detail-row select, tr.rp-item-detail-row output),
          ${P} #rcEstimateForm#rcEstimateForm#rcEstimateForm#rcEstimateForm.rc-est-v2c :is(input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]), select, textarea, output, .rc-v2c-multi-bar > span, #rcQuoteTable td, #rcQuoteTable td input, #rcQuoteTable td select, #rcQuoteTable .rc-q-ratetax, #rcQuoteTable .rc-q-purity-na, #rcQuoteTable .rc-quote-tfoot td, #rcQuoteTable .rc-quote-tfoot b, #rcOldGoldDropdown td, #rcOldGoldDropdown tr.rc-og-table-row td, #rcOldGoldDropdown .rc-og-net-output) { font-size: ${mobBodySz} !important; }
          ${P} #rcEstimateForm#rcEstimateForm#rcEstimateForm#rcEstimateForm.rc-est-v2c #rcQuoteTable td :is(input:not([type="checkbox"]):not([type="radio"]), select),
          ${P} #customerSaleForm#customerSaleForm#customerSaleForm#customerSaleForm #rbItemsTable td :is(input:not([type="checkbox"]):not([type="radio"]), select),
          ${P} #rpDocumentForm#rpDocumentForm#rpDocumentForm#rpDocumentForm #rpItemsTable td :is(input:not([type="checkbox"]):not([type="radio"]), select),
          ${A} .rc-tag-row :is(input:not([type="checkbox"]):not([type="radio"]), select) {
            height: auto !important;
            min-height: max(32px, calc(${mobBodySz} * 1.9 + 4px)) !important;
          }
          ${P} #rcEstimateForm#rcEstimateForm#rcEstimateForm#rcEstimateForm.rc-est-v2c #rcQuoteTable .rc-q-lineamount,
          ${A} :is(table, .table):not(${PRINT_EX}) :is(b.rc-hist-tot-amt, .rb-line-amount),
          ${M}:not(${PRINT_EX}) :is(b.rc-hist-tot-amt, .rb-line-amount) { font-size: calc(${mobBodySz} * 1.06) !important; }
          ${A} :is(.card > b, .erp-metric > b, .retail-summary-grid b, .rga-inline-kpi b, .rb-total-row b, .rb-balance > b, #saleBalanceAmount, #rpBalanceValue, .rc-totals b, .rc-2box-stat b, .rc-2box-sub-val):not(${STUDIO_EX}),
          ${M}:not(${PRINT_EX}) :is(.card > b, .rga-inline-kpi b),
          ${P} #customerSaleForm#customerSaleForm#customerSaleForm#customerSaleForm :is(.rb-total-row b, .rb-balance > b, #saleBalanceAmount),
          ${P} #rcEstimateForm#rcEstimateForm#rcEstimateForm#rcEstimateForm.rc-est-v2c .rc-totals.rc-v2c-totals b { font-size: ${mobValSz} !important; }
          ${P} #rcEstimateForm#rcEstimateForm#rcEstimateForm#rcEstimateForm.rc-est-v2c .rc-v2c-net-amt { font-size: calc(${mobValSz} * 1.15) !important; }
          ${P}.gl-auth-active .c2-auth-card :is(.c2-tab, .c2-btn),
          ${P} .side.side .nav > button:not(.more-button),
          ${P} .side.side .rga-sidebar-sub button,
          ${P} #erpWorkbar#erpWorkbar .erp-page-tab,
          ${M}:not(${PRINT_EX}) :is(button:not(.gl-icon-act), .gl-dt-btn),
          ${A} :is(button:not(.gl-icon-act), .gl-set-rail-btn, .gl-set-hub-tile b, .rb-tabs > button, .rc-mtab, .rc-quote-mode-btn, .rc-pos-pill, .rga-roof-cat-btn, .rga-roof-pills button, .gl-dt-btn):not(${STUDIO_EX}),
          ${P} #rcEstimateForm#rcEstimateForm#rcEstimateForm#rcEstimateForm.rc-est-v2c .rc-quote-mode-tabs .rc-quote-mode-btn { font-size: ${mobBtnSz} !important; }
          ${A} #rcEstimateForm#rcEstimateForm.rc-est-v2c #rcAccPay .rc-pos-pills-bar .rc-pos-pill,
          ${A} #rcEstimateForm#rcEstimateForm.rc-est-v2c #rcAccPay .rc-pos-pills-bar .rc-pos-pill :is(span, b, strong),
          ${A} #customerSaleForm#customerSaleForm .rb-settlement .rb-adjustment-grid > button,
          ${A} #customerSaleForm#customerSaleForm .rb-settlement .rb-adjustment-grid > button :is(span, b, strong) {
            font-size: ${mobStep3PillSz} !important;
          }
          ${A} #rcEstimateForm#rcEstimateForm.rc-est-v2c #rcAccPay .rc-pos-pills-bar .rc-pos-pill,
          ${A} #customerSaleForm#customerSaleForm .rb-settlement .rb-adjustment-grid > button {
            min-height: max(28px, calc(${mobStep3PillSz} * 2.2)) !important;
            height: auto !important;
          }
          ${A} #rcEstimateForm#rcEstimateForm.rc-est-v2c #rcAccPay :is(.rc-og-new-type-btn, #rcUseRemainingDiscount, #glSalesReturnPanel .rb-quote-return-actions button) {
            font-size: max(10px, calc(${mobStep3PillSz} * 0.84)) !important;
            min-height: max(22px, calc(${mobStep3PillSz} * 1.55)) !important;
            height: auto !important;
          }
          ${A} #rcEstimateForm#rcEstimateForm.rc-est-v2c .rc-split-right .rc-acc-head,
          ${A} #rcEstimateForm#rcEstimateForm.rc-est-v2c .rc-split-right .rc-acc-head > span:first-child,
          ${A} #rcEstimateForm#rcEstimateForm.rc-est-v2c .rc-acc-head:has(+ #rcAccPay),
          ${A} #rcEstimateForm#rcEstimateForm.rc-est-v2c .rc-acc-head:has(+ #rcAccPay) > span:first-child,
          ${A} #rcEstimateForm#rcEstimateForm.rc-est-v2c #rcAccPay :is(#rcPosDrawer_oldgold, #rcOldGoldDropdown, #glSalesReturnPanel, #rcPosDrawer_chit, #rcPosDrawer_advance, #rcPosDrawer_discount) :is(.rc-og-head-title, .rc-old-gold-credit-pill, .rc-old-gold-credit-pill b, .rc-adj-card-title, .rc-pos-payment-title, .rc-pos-payment-title b, .rc-old-gold-dropdown-head strong, .rc-old-gold-dropdown-head b, .rc-v2c-disc-foot, .rc-v2c-disc-foot b, .rb-return-head, .rb-return-title, .gl-sr-head, h3, h4),
          ${A} #glSalesReturnPanel#glSalesReturnPanel :is(.rc-old-gold-dropdown-head strong, .rc-old-gold-dropdown-head b, .rb-return-head, .rb-return-title, .gl-sr-head, h3, h4, header b),
          ${A} #customerSaleForm#customerSaleForm .rb-settlement :is(h2, h3, h4, .rb-section-head h2, .rb-panel-title, .rc-old-gold-dropdown-head strong, #rbOldGoldSummaryBanner b) {
            font-size: ${mobStep3HeadSz} !important;
          }
          ${A} #rcEstimateForm#rcEstimateForm.rc-est-v2c #rcAccPay :is(#rcPosDrawer_oldgold, #rcOldGoldDropdown, #glSalesReturnPanel, #rcPosDrawer_chit, #rcPosDrawer_advance, #rcPosDrawer_discount) :is(.rc-og-label-text, .rc-adj-label, .rc-pos-labels-row > span, .rb-field > span, label > span, th),
          ${A} #glSalesReturnPanel#glSalesReturnPanel :is(.rb-field > span, label > span, th),
          ${A} #customerSaleForm#customerSaleForm .rb-settlement :is(.rb-field > span, .rb-direct-collection-panel .rb-field > span, .rb-discount-controls .rb-field > span) {
            font-size: ${mobStep3LblSz} !important;
          }
          ${A} #rcEstimateForm#rcEstimateForm.rc-est-v2c #rcAccPay .rc-og-ratebook-tag {
            font-size: max(10px, calc(${mobStep3LblSz} * 0.9)) !important;
            min-height: 22px !important;
            height: auto !important;
          }
          ${A} #rcEstimateForm#rcEstimateForm.rc-est-v2c #rcAccPay :is(#rcPosDrawer_oldgold, #rcOldGoldDropdown, #glSalesReturnPanel, #rcPosDrawer_chit, #rcPosDrawer_advance, #rcPosDrawer_discount) :is(input:not([type="checkbox"]):not([type="radio"]):not([type="hidden"]), select:not(.rc-og-ratebook-tag), output, .rc-og-input:not(.rc-og-ratebook-tag), .rc-adj-input, td),
          ${A} #customerSaleForm#customerSaleForm .rb-settlement :is(.rb-direct-collection-panel input, .rb-direct-collection-panel select, .rb-direct-collection-panel b, .rb-discount-controls input, .rb-discount-controls select) {
            font-size: ${mobStep3InputSz} !important;
            min-height: max(32px, calc(${mobStep3InputSz} * 1.95 + 4px)) !important;
            height: auto !important;
          }
          ${P} :is(#app#app#app#app, .retail-modal.retail-modal.retail-modal) :is(table td, .gl-icon-act-bar, .rb-history-actions, .rc-history-actions, .rco-row-actions, .rco-compact-actions, .platform-row-actions, .rc-quotation-history) button.gl-icon-act:not(.gl-icon-act-lg):not(${PRINT_EX}) { width: 28px !important; min-width: 28px !important; max-width: 28px !important; height: 28px !important; min-height: 28px !important; max-height: 28px !important; flex: 0 0 28px !important; }
          ${P} :is(#app#app#app#app, .retail-modal.retail-modal.retail-modal) :is(table td, .gl-icon-act-bar, .rb-history-actions, .rc-history-actions, .rco-row-actions, .rco-compact-actions, .platform-row-actions, .rc-quotation-history) button.gl-icon-act:not(.gl-icon-act-lg):not(${PRINT_EX}) svg { width: 14px !important; height: 14px !important; }
        }

        /* 8. Universal Corner Roundness & Card Shadow Depth */
        ${P}.gl-auth-active .c2-auth-card,
        ${A} :is(.panel, .card, .erp-metric, .erp-hub-actions > button, .rc-v2c-shell-card, .rco-section-card, .gl-set-hub-tile, .gl-set-rail, .gl-product-card, .rga-compact-roof, .retail-modal):not(${PRINT_EX}) {
          border-radius: ${radCard} !important;
          box-shadow: ${shadowVal} !important;
        }
        ${P}.gl-auth-active .c2-auth-card :is(.c2-input, input:not([type="hidden"]), textarea, .c2-btn),
        ${A} :is(input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]), select, textarea, button:not(.gl-icon-act)):not(${STUDIO_EX}) {
          border-radius: ${radCtrl} !important;
        }

        ${densityCss}
        ${zebraCss}
        ${colorCss}
      }
    `;
  }

  let _studioDraft = null;

  function escHtml(v) {
    return String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }

  function buildFontOptsHtml(selectedId, includeSame) {
    let out = includeSame ? '<option value="same" ' + (selectedId === 'same' ? 'selected' : '') + '>Same as Main Font</option>' : '';
    const groups = {};
    FONT_OPTIONS.forEach(f => { (groups[f.group] = groups[f.group] || []).push(f); });
    Object.entries(groups).forEach(([grp, items]) => {
      out += '<optgroup label="' + escHtml(grp) + '">';
      items.forEach(f => {
        out += '<option value="' + f.id + '" ' + (selectedId === f.id ? 'selected' : '') + '>' + escHtml(f.label) + '</option>';
      });
      out += '</optgroup>';
    });
    return out;
  }

  function colorFieldHtml(key, label, val) {
    return '<div class="gl-ths-citem gl-ths-ctrl">'
      + '<span class="gl-ths-lbl">' + escHtml(label) + '</span>'
      + '<div class="gl-ths-cpair">'
      + '<input type="color" value="' + escHtml(val) + '" aria-label="' + escHtml(label) + '" oninput="glAppearanceSetColor(\'' + key + '\', this.value)">'
      + '<input type="text" maxlength="7" value="' + escHtml(val.toUpperCase()) + '" aria-label="' + escHtml(label) + ' Hex" onchange="glAppearanceSetColor(\'' + key + '\', this.value)">'
      + '</div></div>';
  }

  function rangeFieldHtml(key, label, min, max, step, val, suffix) {
    return '<div class="gl-ths-f gl-ths-ctrl">'
      + '<span class="gl-ths-lbl">' + escHtml(label) + '</span>'
      + '<div class="gl-ths-range">'
      + '<input type="range" data-gl-ths-key="' + escHtml(key) + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '" aria-label="' + escHtml(label) + ' Slider" oninput="if(this.nextElementSibling)this.nextElementSibling.value=this.value;glAppearanceUpdate(\'' + key + '\', this.value, false)" onchange="if(this.nextElementSibling)this.nextElementSibling.value=this.value;glAppearanceUpdate(\'' + key + '\', this.value, true)">'
      + '<input type="number" data-gl-ths-key="' + escHtml(key) + '" class="gl-ths-num" min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '" inputmode="decimal" aria-label="' + escHtml(label) + ' Value" oninput="glAppearanceSetNum(\'' + key + '\', this.value, ' + min + ', ' + max + ', this, false)" onchange="glAppearanceSetNum(\'' + key + '\', this.value, ' + min + ', ' + max + ', this, true)">'
      + '<span class="gl-ths-unit">' + escHtml(suffix) + '</span>'
      + '</div></div>';
  }

  function requireStudioAccess() {
    if (canAccessAppearanceStudio()) return true;
    const modOn = typeof window.glShopHasFeature === 'function' && window.glShopHasFeature('theme_studio') === true;
    if (typeof say === 'function') {
      say(modOn
        ? 'Only Shop Admin can customize Fonts, Sizes & Colours.'
        : 'Enable "Fonts, Sizes & Colours" in Super Admin → Shops & access first.');
    }
    return false;
  }

  window.glBuildAppearanceStudioHtml = function () {
    if (!canAccessAppearanceStudio()) {
      const modOn = typeof window.glShopHasFeature === 'function' && window.glShopHasFeature('theme_studio') === true;
      return '<section class="panel" style="border-left:4px solid #d4af37">'
        + '<h2 style="margin-top:0">🔒 Fonts, Sizes &amp; Colours — Access Restricted</h2>'
        + '<p>' + (modOn
          ? 'Only the <b>Shop Admin</b> account can customize fonts, sizes &amp; colours for this showroom. Staff accounts inherit the showroom theme automatically.'
          : 'This module must be enabled in <b>Super Admin → Shops &amp; access → Fonts, Sizes &amp; Colours</b>. Once enabled by Super Admin, it works exclusively for the Shop Admin.') + '</p>'
        + '</section>';
    }
    _studioDraft = sanitizeAppearance(_studioDraft || getAppearanceConfig());
    const d = _studioDraft;

    const lblWeightOpts = [[300, '300 · Light'], [400, '400 · Regular'], [500, '500 · Medium'], [600, '600 · Semi-Bold'], [700, '700 · Bold'], [800, '800 · Extra-Bold']];
    const bodyWeightOpts = [[400, '400 · Regular'], [500, '500 · Medium'], [600, '600 · Semi-Bold'], [700, '700 · Bold']];
    const valWeightOpts = [[500, '500 · Medium'], [600, '600 · Semi-Bold'], [700, '700 · Bold'], [800, '800 · Extra-Bold'], [900, '900 · Black']];
    const mkOpts = (list, cur) => list.map(([v, lbl]) => '<option value="' + v + '" ' + (String(cur) === String(v) ? 'selected' : '') + '>' + lbl + '</option>').join('');

    const customPresets = getCustomPresets();
    const builtInBtns = Object.entries(THEME_PRESETS).map(([id, p]) => {
      const isAct = d.preset === id && (id !== 'rateboard' || !d.customColors || d.pageBg === p.pageBg);
      return '<button type="button" class="gl-ths-preset gl-ths-ctrl' + (isAct ? ' active' : '') + '" onclick="glAppearanceApplyPreset(\'' + id + '\')">'
        + '<span class="gl-ths-swatches"><i style="background:' + p.sidebarBg + '"></i><i style="background:' + p.accentColor + '"></i></span>'
        + '<span class="gl-ths-pname">' + escHtml(p.name) + '</span></button>';
    }).join('');
    const customBtns = customPresets.map(cp => {
      const cid = 'custom:' + cp.id;
      const isAct = d.preset === cid;
      const cc = cp.config || {};
      return '<div class="gl-ths-preset-wrap gl-ths-ctrl' + (isAct ? ' active' : '') + '">'
        + '<button type="button" class="gl-ths-preset gl-ths-preset-custom gl-ths-ctrl' + (isAct ? ' active' : '') + '" onclick="glAppearanceApplyPreset(\'' + escHtml(cid) + '\')">'
        + '<span class="gl-ths-swatches"><i style="background:' + escHtml(cc.sidebarBg || '#f1ece1') + '"></i><i style="background:' + escHtml(cc.accentColor || '#0f4c32') + '"></i></span>'
        + '<span class="gl-ths-pname">★ ' + escHtml(cp.name) + '</span></button>'
        + '<button type="button" class="gl-ths-preset-del gl-ths-ctrl" title="Delete saved preset" aria-label="Delete ' + escHtml(cp.name) + '" onclick="glAppearanceDeleteCustomPreset(\'' + escHtml(cp.id) + '\', event)">×</button>'
        + '</div>';
    }).join('');
    const presetBtns = builtInBtns + customBtns;
    const totalPresetCount = Object.keys(THEME_PRESETS).length + customPresets.length;

    const mainStack = getFontStack(d.fontId);
    const headStack = d.headingFontId === 'same' ? mainStack : getFontStack(d.headingFontId);
    const pPage = d.customColors ? d.pageBg : '#f8f6f1';
    const pCard = d.customColors ? d.cardBg : '#fffefa';
    const pSoft = d.customColors ? d.softBg : '#f3eee2';
    const pInp = d.customColors ? d.inputBg : '#ffffff';
    const pLbl = d.customColors ? d.labelColor : '#7b5f24';
    const pVal = d.customColors ? d.valueColor : '#143d2b';
    const pAcc = d.customColors ? d.accentColor : '#0f4c32';
    const pPos = d.customColors ? d.positiveColor : '#059669';
    const pDan = d.customColors ? d.dangerColor : '#b91c1c';
    const pBdr = d.customColors ? d.borderColor : '#e4ded0';
    const pAccTxt = hexLuminance(pAcc) > 0.56 ? '#0b1912' : '#ffffff';
    const pLblStyle = d.labelStyle === 'italic' ? 'italic' : 'normal';
    const pLblVar = d.labelStyle === 'small-caps' ? 'small-caps' : 'normal';

    const resInfo = readAppearanceResolution();
    const devInfo = getDeviceInfo();
    const isAppPlat = devInfo.platform === 'app';
    const adminFlag = isAdminUser();
    const shopStudioFlag = canManageShopAppearance();
    const isSticky = window.__glThsStickyPreview !== false;
    const platBadgeText = isAppPlat
      ? '📱 Mobile / Android App Mode — Isolated from Desktop'
      : '💻 Desktop Mode — Isolated from Mobile / APK';
    const activeScopeText = resInfo.scope === 'shop'
      ? (isAppPlat ? '📱 Shop APK Default' : '💻 Shop Desktop Default')
      : resInfo.scope === 'user'
        ? ('👤 My ' + (isAppPlat ? 'App' : 'Desktop') + ' Account')
        : resInfo.scope === 'device'
          ? (devInfo.icon + ' ' + devInfo.label + ' Only')
          : ('⭐ Goldleaf ' + (isAppPlat ? 'App' : 'Desktop') + ' Default');

    return '<section class="panel gl-ths-wrap">'
      + '<style id="glThsScopedCss">'
      + '.gl-set-shell,.gl-set-content,#app .gl-ths-wrap.panel{overflow:visible!important}'
      + '.gl-ths-wrap{display:grid;gap:10px;padding:12px!important;min-width:0;box-sizing:border-box;position:relative}'
      + '.gl-ths-top{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;padding-bottom:8px;border-bottom:1px solid var(--line,#e4ded0)}'
      + '.gl-ths-top h3{margin:0;font-size:15.5px;font-weight:700;line-height:1.2}'
      + '.gl-ths-top p{margin:2px 0 0;font-size:11px;color:var(--muted,#627068);line-height:1.3}'
      + '.gl-ths-acts{display:flex;flex-wrap:wrap;gap:6px;align-items:center}'
      + '.gl-ths-acts button{min-height:32px!important;height:32px!important;padding:4px 10px!important;font-size:12px!important;font-weight:700!important;white-space:nowrap}'
      + '.gl-ths-sec{padding:9px 10px;border-radius:10px;border:1px solid var(--line,#e4ded0);background:var(--erp-soft,#f7f4ec);display:grid;gap:7px;min-width:0}'
      + '.gl-ths-sec-head{display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap}'
      + '.gl-ths-sec h4{margin:0;font-size:12.5px;font-weight:700;letter-spacing:.01em}'
      + '.gl-ths-step3-box{padding:8px 9px;border-radius:9px;border:1.5px solid rgba(182,137,40,.5);background:rgba(255,251,235,.72);display:grid;gap:6px}'
      + 'html[data-theme="dark"] .gl-ths-step3-box{background:rgba(42,35,20,.6);border-color:rgba(212,175,55,.4)}'
      /* 1. Compact Multi-Col Theme Presets */
      + '#app .gl-ths-wrap .gl-ths-presets{display:grid;grid-template-columns:repeat(auto-fill,minmax(122px,1fr));gap:5px}'
      + '#app .gl-ths-wrap .gl-ths-preset{display:flex!important;align-items:center!important;justify-content:flex-start!important;gap:6px!important;min-height:31px!important;height:31px!important;padding:3px 8px!important;border-radius:8px!important;border:1px solid var(--line,#d8cfbe);background:var(--white,#fff);color:var(--ink,#143d2b);font-size:11.5px!important;font-weight:600!important;cursor:pointer;min-width:0;text-align:left;white-space:nowrap!important}'
      + '#app .gl-ths-wrap .gl-ths-preset .gl-ng-ico{display:none!important}'
      + '#app .gl-ths-wrap .gl-ths-preset.active{border-color:var(--green,#0f4c32)!important;box-shadow:0 0 0 1.5px var(--green,#0f4c32)!important}'
      + '#app .gl-ths-wrap .gl-ths-pname{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;flex:1;font-size:11.5px!important}'
      + '#app .gl-ths-wrap .gl-ths-swatches{display:inline-flex;gap:2px;flex-shrink:0}#app .gl-ths-wrap .gl-ths-swatches i{width:10px;height:10px;border-radius:50%;border:1px solid rgba(0,0,0,.22);display:inline-block}'
      + '#app .gl-ths-wrap .gl-ths-preset-wrap{display:flex;align-items:center;min-width:0;border-radius:8px;border:1px solid var(--line,#d8cfbe);background:var(--white,#fff);overflow:hidden}'
      + '#app .gl-ths-wrap .gl-ths-preset-wrap.active{border-color:var(--green,#0f4c32)!important;box-shadow:0 0 0 1.5px var(--green,#0f4c32)!important}'
      + '#app .gl-ths-wrap .gl-ths-preset-custom{border:0!important;box-shadow:none!important;flex:1;min-width:0;border-radius:0!important;padding-right:4px!important}'
      + '#app .gl-ths-wrap .gl-ths-preset-del{width:22px!important;min-width:22px!important;height:31px!important;min-height:31px!important;padding:0!important;border:0!important;border-left:1px solid var(--line,#e4ded0)!important;border-radius:0!important;background:transparent!important;color:var(--erp-danger,#b91c1c)!important;font-size:13px!important;font-weight:700!important;cursor:pointer;flex-shrink:0}'
      + '#app .gl-ths-wrap .gl-ths-savebar{display:flex;align-items:center;gap:6px;margin-top:2px;min-width:0}'
      + '#app .gl-ths-wrap .gl-ths-savebar input{flex:1;min-width:0;height:30px!important;min-height:30px!important;padding:3px 8px!important;font-size:11.5px!important;font-weight:600!important;border-radius:7px!important}'
      + '#app .gl-ths-wrap .gl-ths-savebar button{flex:0 0 auto;height:30px!important;min-height:30px!important;padding:3px 10px!important;font-size:11.5px!important;font-weight:700!important;border-radius:7px!important;white-space:nowrap}'
      /* Sticky Live Software Preview (stays pinned at top as user scrolls down through Fonts, Step 3 Sizes & Colours!) */
      + '.gl-ths-preview{padding:9px 10px;border-radius:var(--gl-ui-radius,' + d.radiusPx + 'px);border:1.5px solid var(--gl-ths-prev-bdr,' + pBdr + ');background:var(--gl-ths-prev-page,' + pPage + ');font-family:var(--gl-ui-font,' + escHtml(mainStack) + ');display:grid;gap:6px;min-width:0;overflow:hidden;transition:box-shadow .16s ease}'
      + '.gl-ths-preview.is-sticky{position:sticky;top:calc(var(--erp-toolbar,58px) + 4px);z-index:65;box-shadow:0 10px 26px rgba(10,25,18,.16)}'
      + '.gl-ths-pbar{display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap}'
      + '.gl-ths-pgrid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;align-items:stretch}'
      + '.gl-ths-pcard{padding:6px 8px;border-radius:var(--gl-ui-radius,' + d.radiusPx + 'px);background:var(--gl-ths-prev-card,' + pCard + ');border:1px solid var(--gl-ths-prev-bdr,' + pBdr + ');min-width:0;overflow:hidden;display:flex;flex-direction:column;justify-content:center}'
      + '.gl-ths-step3-prev{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:5px 8px;padding:5px 8px;border-radius:8px;background:var(--gl-ths-prev-card,' + pCard + ');border:1px dashed var(--gl-ths-prev-bdr,' + pBdr + ')}'
      + '.gl-ths-step3-pills{display:inline-flex;flex-wrap:wrap;gap:4px;align-items:center}'
      + '.gl-ths-step3-pill-sample{display:inline-flex;align-items:center;gap:3px;padding:3px 8px;border-radius:999px;border:1px solid var(--gl-ths-prev-bdr,' + pBdr + ');background:var(--gl-ths-prev-soft,' + pSoft + ');color:var(--gl-ths-prev-val,' + pVal + ');font-size:var(--gl-ui-step3-pill-size,' + d.step3PillSizePx + 'px)!important;font-weight:700;line-height:1.2;white-space:nowrap}'
      + '.gl-ths-step3-inp-sample{display:inline-flex;align-items:center;gap:4px;font-size:var(--gl-ui-step3-label-size,11px)!important;font-weight:700;color:var(--gl-ths-prev-lbl,' + pLbl + ')}'
      + '.gl-ths-step3-inp-sample input{width:78px!important;min-width:0!important;padding:2px 6px!important;border-radius:6px!important;border:1px solid var(--gl-ths-prev-bdr,' + pBdr + ')!important;background:var(--gl-ths-prev-inp,' + pInp + ')!important;color:var(--gl-ths-prev-val,' + pVal + ')!important;font-size:var(--gl-ui-step3-input-size,' + d.step3InputSizePx + 'px)!important;font-weight:700!important;height:auto!important;min-height:26px!important;text-align:right}'
      /* Compact Side-by-Side Control Grids */
      + '#app .gl-ths-wrap .gl-ths-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px 7px;min-width:0}'
      + '#app .gl-ths-wrap .gl-ths-cgrid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;min-width:0}'
      + '#app .gl-ths-wrap .gl-ths-f{display:flex;flex-direction:column;gap:3px;min-width:0;padding:5px 7px;border-radius:8px;background:var(--white,#fff);border:1px solid var(--line,#e4ded0)}'
      + '#app .gl-ths-wrap .gl-ths-lbl{font-size:10px!important;font-weight:700!important;letter-spacing:.04em!important;text-transform:uppercase!important;color:var(--muted,#7b5f24);line-height:1.15;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
      + '#app .gl-ths-wrap #glThsBillingStep3Sec .gl-ths-lbl,#app .gl-ths-wrap .gl-ths-step3-box .gl-ths-lbl{white-space:normal!important;overflow:visible!important;text-overflow:clip!important;line-height:1.25!important}'
      + '#app .gl-ths-wrap .gl-ths-f select{width:100%!important;min-width:0!important;height:31px!important;min-height:31px!important;max-height:31px!important;padding:2px 22px 2px 7px!important;font-size:11.5px!important;font-weight:600!important;line-height:1.2!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important;border-radius:6px!important}'
      + '#app .gl-ths-wrap .gl-ths-range{display:flex;align-items:center;gap:4px;min-height:31px;min-width:0}'
      + '#app .gl-ths-wrap .gl-ths-range input[type="range"]{flex:1;min-width:0;padding:0!important;height:5px!important;min-height:5px!important;border:0!important;background:transparent!important;accent-color:var(--green,#0f4c32);cursor:pointer}'
      + '#app .gl-ths-wrap .gl-ths-range input.gl-ths-num{width:46px!important;min-width:46px!important;max-width:46px!important;flex:0 0 46px!important;height:26px!important;min-height:26px!important;padding:1px 4px!important;text-align:right;font-size:11.5px!important;font-weight:700!important;font-variant-numeric:tabular-nums;border-radius:5px!important}'
      + '#app .gl-ths-wrap .gl-ths-unit{font-size:10px!important;font-weight:700!important;color:var(--muted,#7b5f24);flex:0 0 auto;min-width:13px}'
      /* Colour Pickers */
      + '#app .gl-ths-wrap .gl-ths-citem{display:flex;flex-direction:column;gap:3px;padding:5px 7px;border-radius:8px;background:var(--white,#fff);border:1px solid var(--line,#e4ded0);min-width:0}'
      + '#app .gl-ths-wrap .gl-ths-cpair{display:flex;align-items:center;gap:4px;min-width:0}'
      + '#app .gl-ths-wrap .gl-ths-cpair input[type="color"]{width:28px!important;min-width:28px!important;height:27px!important;min-height:27px!important;padding:1.5px!important;border-radius:5px!important;border:1px solid var(--line,#c8c0b0)!important;cursor:pointer!important;background:#fff!important;flex:0 0 28px!important}'
      + '#app .gl-ths-wrap .gl-ths-cpair input[type="color"]::-webkit-color-swatch-wrapper{padding:0!important}'
      + '#app .gl-ths-wrap .gl-ths-cpair input[type="color"]::-webkit-color-swatch{border:0!important;border-radius:3px!important}'
      + '#app .gl-ths-wrap .gl-ths-cpair input[type="text"]{flex:1;min-width:0;width:100%;height:27px!important;min-height:27px!important;padding:2px 5px!important;font-family:Consolas,monospace!important;font-size:11px!important;font-weight:700!important;text-transform:uppercase;border-radius:5px!important}'
      + '.gl-ths-scope{font-size:10.5px;color:var(--muted,#627068);background:var(--white,#fff);border:1px dashed var(--line,#d8cfbe);border-radius:8px;padding:6px 9px;line-height:1.35}'
      /* Tablet / Compact Laptop */
      + '@media(max-width:1320px){#app .gl-ths-wrap .gl-ths-grid{grid-template-columns:repeat(3,minmax(0,1fr))}#app .gl-ths-wrap .gl-ths-cgrid{grid-template-columns:repeat(3,minmax(0,1fr))}.gl-ths-pgrid{grid-template-columns:repeat(2,minmax(0,1fr))}}'
      /* Mobile / Android APK: STRICT Side-by-Side 2-Column Compact Grid */
      + '@media(max-width:760px){.gl-ths-preview.is-sticky{top:6px;z-index:75}}'
      + '@media(max-width:680px){'
      + '.gl-ths-wrap{padding:8px!important;gap:8px}'
      + '.gl-ths-top{flex-direction:column;align-items:stretch;gap:6px}'
      + '.gl-ths-acts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));width:100%}'
      + '.gl-ths-acts button{width:100%;font-size:11.5px!important;padding:4px 6px!important}'
      + '.gl-ths-sec{padding:7px!important;gap:6px}'
      + '#app .gl-ths-wrap .gl-ths-presets{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:5px!important}'
      + '.gl-ths-pgrid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:5px!important}'
      + '#app .gl-ths-wrap .gl-ths-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:5px!important}'
      + '#app .gl-ths-wrap .gl-ths-cgrid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:5px!important}'
      + '#app .gl-ths-wrap .gl-ths-f,#app .gl-ths-wrap .gl-ths-citem{padding:5px!important}'
      + '#app .gl-ths-wrap .gl-ths-lbl{font-size:9.5px!important}'
      + '#app .gl-ths-wrap .gl-ths-f select{font-size:11px!important;height:30px!important;min-height:30px!important;padding:2px 18px 2px 5px!important}'
      + '#app .gl-ths-wrap .gl-ths-range input.gl-ths-num{width:44px!important;min-width:44px!important;max-width:44px!important;flex:0 0 44px!important;height:24px!important;min-height:24px!important;font-size:10.5px!important;padding:1px 3px!important}'
      + '#app .gl-ths-wrap .gl-ths-unit{font-size:9.5px!important}'
      + '#app .gl-ths-wrap .gl-ths-cpair input[type="color"]{width:24px!important;min-width:24px!important;flex:0 0 24px!important;height:25px!important;min-height:25px!important}'
      + '#app .gl-ths-wrap .gl-ths-cpair input[type="text"]{font-size:10.5px!important;height:25px!important;min-height:25px!important;padding:1px 4px!important}'
      + '}'
      + '.gl-ths-scope-bar{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px;padding:6px 9px;border-radius:8px;background:var(--white,#fff);border:1px solid var(--line,#dfd8c8);font-size:11px;font-weight:600}'
      + '.gl-ths-scope-bar .gl-ths-pill{display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:999px;background:var(--erp-soft,#f3eee2);border:1px solid var(--line,#dfd8c8);font-size:10.5px;font-weight:700}'
      + '</style>'
      + '<div class="gl-ths-top">'
      + '<div><h3>🎨 ' + (isAppPlat ? 'Application (Mobile / APK) Fonts &amp; Sizes Studio' : 'Desktop Fonts, Styles, Sizes &amp; Colours Studio') + '</h3>'
      + '<p>' + (isAppPlat
        ? 'Changes made on this Mobile / APK apply <b>ONLY to this Mobile / APK</b> — Desktop fonts &amp; sizes stay 100% untouched.'
        : 'Changes made on this Desktop apply <b>ONLY to this Desktop</b> — Mobile / Android APK fonts &amp; sizes stay 100% untouched.') + '</p></div>'
      + '<div class="gl-ths-acts gl-ths-ctrl">'
      + '<button type="button" onclick="glOpenAppearanceResetModal()">↺ Reset</button>'
      + '<button type="button" class="primary" onclick="glAppearanceSaveWithScope(\'device\')">💾 Save for ' + escHtml(devInfo.label) + '</button>'
      + (shopStudioFlag ? '<button type="button" onclick="glOpenAppearanceSaveModal()" title="More save options (Account / Platform Shop Default)">⋯ More</button>' : '')
      + '</div></div>'
      + '<div class="gl-ths-scope-bar">'
      + '<span><b>' + escHtml(platBadgeText) + '</b> · 👤 ' + escHtml(getUserDisplay()) + '</span>'
      + '<span class="gl-ths-pill">Active: ' + escHtml(activeScopeText) + '</span>'
      + '</div>'

      /* Sticky Live Sample Preview Strip (Pinned at top while scrolling down through Fonts, Step 3 & Colours!) */
      + '<div id="glThsLivePreviewBox" class="gl-ths-preview' + (isSticky ? ' is-sticky' : '') + '">'
      + '<div class="gl-ths-pbar">'
      + '<span style="font-family:var(--gl-ui-heading-font,' + escHtml(headStack) + ');font-size:var(--gl-ui-label-size,' + d.labelSizePx + 'px);font-weight:var(--gl-ui-label-weight,' + d.labelWeight + ');font-style:var(--gl-ui-label-style,' + pLblStyle + ');font-variant:var(--gl-ui-label-variant,' + pLblVar + ');text-transform:var(--gl-ui-label-case,' + d.labelCase + ');letter-spacing:var(--gl-ui-label-spacing,' + d.labelSpacing + ');color:var(--gl-ths-prev-lbl,' + pLbl + ')">📌 Live Software Preview (Stays Visible While Scrolling)</span>'
      + '<div class="gl-ths-ctrl" style="display:inline-flex;gap:5px;align-items:center">'
      + '<button type="button" onclick="glToggleThsStickyPreview()" style="min-height:24px!important;height:24px!important;padding:1px 8px!important;border-radius:999px!important;font-size:10.5px!important;font-weight:700!important;cursor:pointer">' + (isSticky ? '📌 Sticky ON' : '📍 Pin Preview') + '</button>'
      + '<span style="padding:2px 7px;border-radius:999px;background:var(--gl-ths-prev-soft,' + pSoft + ');border:1px solid var(--gl-ths-prev-bdr,' + pBdr + ');color:var(--gl-ths-prev-dan,' + pDan + ');font-size:10.5px;font-weight:700">Due Alert</span>'
      + '<button type="button" style="min-height:25px!important;height:25px!important;padding:2px 9px!important;border-radius:' + Math.min(d.radiusPx, 10) + 'px!important;border:0!important;background:var(--gl-ths-prev-acc,' + pAcc + ')!important;color:var(--gl-ths-prev-acc-txt,' + pAccTxt + ')!important;font-size:var(--gl-ui-btn-size,' + d.btnSizePx + 'px)!important;font-weight:600!important;font-family:var(--gl-ui-font,' + escHtml(mainStack) + ')!important">✓ Primary</button>'
      + '</div></div>'
      + '<div class="gl-ths-pgrid">'
      + '<div class="gl-ths-pcard"><div style="font-size:var(--gl-ui-label-size,' + d.labelSizePx + 'px);font-weight:var(--gl-ui-label-weight,' + d.labelWeight + ');font-style:var(--gl-ui-label-style,' + pLblStyle + ');font-variant:var(--gl-ui-label-variant,' + pLblVar + ');text-transform:var(--gl-ui-label-case,' + d.labelCase + ');letter-spacing:var(--gl-ui-label-spacing,' + d.labelSpacing + ');color:var(--gl-ths-prev-lbl,' + pLbl + ')">22K Gold Rate</div><div style="font-family:var(--gl-ui-heading-font,' + escHtml(headStack) + ');font-size:var(--gl-ui-value-size,' + d.valueSizePx + 'px);font-weight:var(--gl-ui-value-weight,' + d.valueWeight + ');color:var(--gl-ths-prev-val,' + pVal + ');margin-top:1px;font-variant-numeric:var(--gl-ui-num-variant,tabular-nums)">₹ 11,550 / g</div></div>'
      + '<div class="gl-ths-pcard"><div style="font-size:var(--gl-ui-label-size,' + d.labelSizePx + 'px);font-weight:var(--gl-ui-label-weight,' + d.labelWeight + ');font-style:var(--gl-ui-label-style,' + pLblStyle + ');font-variant:var(--gl-ui-label-variant,' + pLblVar + ');text-transform:var(--gl-ui-label-case,' + d.labelCase + ');letter-spacing:var(--gl-ui-label-spacing,' + d.labelSpacing + ');color:var(--gl-ths-prev-lbl,' + pLbl + ')">Net Payable</div><div style="font-size:var(--gl-ui-value-size,' + d.valueSizePx + 'px);font-weight:var(--gl-ui-value-weight,' + d.valueWeight + ');color:var(--gl-ths-prev-pos,' + pPos + ');margin-top:1px;font-variant-numeric:var(--gl-ui-num-variant,tabular-nums)">₹ 3,73,208</div></div>'
      + '<div class="gl-ths-pcard"><div style="font-size:var(--gl-ui-label-size,' + d.labelSizePx + 'px);font-weight:var(--gl-ui-label-weight,' + d.labelWeight + ');font-style:var(--gl-ui-label-style,' + pLblStyle + ');font-variant:var(--gl-ui-label-variant,' + pLblVar + ');text-transform:var(--gl-ui-label-case,' + d.labelCase + ');letter-spacing:var(--gl-ui-label-spacing,' + d.labelSpacing + ');color:var(--gl-ths-prev-lbl,' + pLbl + ')">Customer Input</div><input readonly value="Ananya · 98401" style="margin-top:2px;width:100%;box-sizing:border-box;min-height:26px!important;height:26px!important;padding:2px 6px!important;font-size:var(--gl-ui-body-size,' + d.bodySizePx + 'px)!important;font-weight:var(--gl-ui-body-weight,' + d.bodyWeight + ')!important;font-style:var(--gl-ui-body-style,' + d.bodyStyle + ')!important;color:var(--gl-ths-prev-val,' + pVal + ')!important;background:var(--gl-ths-prev-inp,' + pInp + ')!important;border:1px solid var(--gl-ths-prev-bdr,' + pBdr + ')!important;border-radius:' + Math.min(d.radiusPx, 10) + 'px!important"></div>'
      + '<div class="gl-ths-pcard" style="background:var(--gl-ths-prev-soft,' + pSoft + ')"><div style="font-size:var(--gl-ui-label-size,' + d.labelSizePx + 'px);font-weight:var(--gl-ui-label-weight,' + d.labelWeight + ');font-style:var(--gl-ui-label-style,' + pLblStyle + ');font-variant:var(--gl-ui-label-variant,' + pLblVar + ');text-transform:var(--gl-ui-label-case,' + d.labelCase + ');letter-spacing:var(--gl-ui-label-spacing,' + d.labelSpacing + ');color:var(--gl-ths-prev-lbl,' + pLbl + ')">Table Row Sample</div><div style="font-size:var(--gl-ui-body-size,' + d.bodySizePx + 'px);font-weight:var(--gl-ui-body-weight,' + d.bodyWeight + ');font-style:var(--gl-ui-body-style,' + d.bodyStyle + ');color:var(--gl-ths-prev-val,' + pVal + ');margin-top:2px;line-height:var(--gl-ui-line-height,' + d.lineHeight + ');font-variant-numeric:var(--gl-ui-num-variant,tabular-nums)">916 Ring · 8.450 g</div></div>'
      + '</div>'
      + '<div class="gl-ths-step3-prev">'
      + '<div class="gl-ths-step3-pills"><b style="font-size:10px;text-transform:uppercase;color:var(--gl-ths-prev-lbl,' + pLbl + ');margin-right:2px">Billing / Step 3:</b>'
      + '<span class="gl-ths-step3-pill-sample">🪙 Old ▾</span>'
      + '<span class="gl-ths-step3-pill-sample">↩ Return ▾</span>'
      + '<span class="gl-ths-step3-pill-sample">💎 Chit ▾</span>'
      + '<span class="gl-ths-step3-pill-sample">💰 Paid ▾</span>'
      + '<span class="gl-ths-step3-pill-sample">🏷️ Disc ▾</span></div>'
      + '<div style="display:inline-flex;gap:8px;flex-wrap:wrap;align-items:center">'
      + '<b style="font-size:var(--gl-ui-step3-heading-size,' + d.step3HeadingSizePx + 'px);color:var(--gl-ths-prev-val,' + pVal + ')">Old Exchange · Chit Plan · Payment</b>'
      + '<span class="gl-ths-step3-inp-sample">Wt <input readonly value="8.450 g"></span>'
      + '<span class="gl-ths-step3-inp-sample">Paid ₹ <input readonly value="25,000"></span>'
      + '</div></div>'
      + '</div>'

      /* Dedicated Billing & Estimation Step 3 Section (Old Gold · Return · Chit · Paid · Discount Dropdown Headings & Fields) */
      + '<div id="glThsBillingStep3Sec" class="gl-ths-sec" style="border:1.5px solid #d4af37;background:linear-gradient(135deg,rgba(212,175,55,0.08),rgba(15,76,50,0.04))">'
      + '<div class="gl-ths-sec-head"><h4 style="color:#8a5a19">🧾 Billing &amp; Estimation (Step 3) · Old Gold, Return, Chit, Paid &amp; Discount Dropdown Sizes</h4><span class="gl-ths-lbl">Billing / Quotation Step 3</span></div>'
      + '<div class="gl-ths-grid" style="grid-template-columns:repeat(3,minmax(0,1fr))">'
      + rangeFieldHtml('step3PillSizePx', 'Step 3 Buttons (Old ▾ / Return ▾ / Chit ▾ / Paid ▾ / Disc ▾)', 10, 24, 0.5, d.step3PillSizePx, 'px')
      + rangeFieldHtml('step3HeadingSizePx', 'Step 3 & Dropdown Headings (Old Exchange / Return / Chit / Paid / Disc)', 10.5, 24, 0.5, d.step3HeadingSizePx, 'px')
      + rangeFieldHtml('step3InputSizePx', 'Dropdown Values & Inputs (Weight / Touch / Rate / Paid ₹ / Disc ₹)', 11, 22, 0.5, d.step3InputSizePx, 'px')
      + '</div></div>'

      /* Section 1: Quick Theme Presets + Save My Custom Preset */
      + '<div class="gl-ths-sec"><div class="gl-ths-sec-head"><h4>1 · Quick Theme Presets (1-Click)</h4><span class="gl-ths-lbl">' + totalPresetCount + ' Presets' + (customPresets.length ? ' · ' + customPresets.length + ' Saved' : '') + '</span></div>'
      + '<div class="gl-ths-presets">' + presetBtns + '</div>'
      + '<div class="gl-ths-savebar gl-ths-ctrl">'
      + '<input id="glThsPresetNameInput" type="text" maxlength="28" placeholder="Name your current fonts &amp; colours (e.g. Showroom Gold)…" onkeydown="if(event.key===\'Enter\'){event.preventDefault();glAppearanceSaveCustomPreset();}">'
      + '<button type="button" class="primary" onclick="glAppearanceSaveCustomPreset()">+ Save Preset</button>'
      + '</div></div>'

      /* Section 2: Font Family & Style Options (12 Options, Side-by-Side) */
      + '<div class="gl-ths-sec"><div class="gl-ths-sec-head"><h4>2 · Font Family &amp; Typography Style (All Options)</h4><span class="gl-ths-lbl">20 Fonts · 12 Style Controls</span></div>'
      + '<div class="gl-ths-grid">'
      + '<label class="gl-ths-f gl-ths-ctrl"><span class="gl-ths-lbl">Main Software Font</span><select onchange="glAppearanceUpdate(\'fontId\', this.value, true)">' + buildFontOptsHtml(d.fontId, false) + '</select></label>'
      + '<label class="gl-ths-f gl-ths-ctrl"><span class="gl-ths-lbl">Heading / Title Font</span><select onchange="glAppearanceUpdate(\'headingFontId\', this.value, true)">' + buildFontOptsHtml(d.headingFontId, true) + '</select></label>'
      + '<label class="gl-ths-f gl-ths-ctrl"><span class="gl-ths-lbl">Heading Boldness</span><select onchange="glAppearanceUpdate(\'labelWeight\', Number(this.value), true)">' + mkOpts(lblWeightOpts, d.labelWeight) + '</select></label>'
      + '<label class="gl-ths-f gl-ths-ctrl"><span class="gl-ths-lbl">Input &amp; Table Bold</span><select onchange="glAppearanceUpdate(\'bodyWeight\', Number(this.value), true)">' + mkOpts(bodyWeightOpts, d.bodyWeight) + '</select></label>'
      + '<label class="gl-ths-f gl-ths-ctrl"><span class="gl-ths-lbl">Amount / KPI Bold</span><select onchange="glAppearanceUpdate(\'valueWeight\', Number(this.value), true)">' + mkOpts(valWeightOpts, d.valueWeight) + '</select></label>'
      + '<label class="gl-ths-f gl-ths-ctrl"><span class="gl-ths-lbl">Heading Style</span><select onchange="glAppearanceUpdate(\'labelStyle\', this.value, true)">' + mkOpts([['normal', 'Normal'], ['italic', 'Italic'], ['small-caps', 'Small-Caps']], d.labelStyle) + '</select></label>'
      + '<label class="gl-ths-f gl-ths-ctrl"><span class="gl-ths-lbl">Body / Input Style</span><select onchange="glAppearanceUpdate(\'bodyStyle\', this.value, true)">' + mkOpts([['normal', 'Normal (Crisp)'], ['italic', 'Italic']], d.bodyStyle) + '</select></label>'
      + '<label class="gl-ths-f gl-ths-ctrl"><span class="gl-ths-lbl">Heading Case</span><select onchange="glAppearanceUpdate(\'labelCase\', this.value, true)">' + mkOpts([['uppercase', 'UPPERCASE'], ['capitalize', 'Title Case'], ['none', 'Normal Case'], ['lowercase', 'lowercase']], d.labelCase) + '</select></label>'
      + '<label class="gl-ths-f gl-ths-ctrl"><span class="gl-ths-lbl">Letter Spacing</span><select onchange="glAppearanceUpdate(\'labelSpacing\', this.value, true)">' + mkOpts([['0em', 'Tight (0)'], ['0.02em', 'Balanced'], ['0.05em', 'Rate Board'], ['0.09em', 'Wide Luxury']], d.labelSpacing) + '</select></label>'
      + '<label class="gl-ths-f gl-ths-ctrl"><span class="gl-ths-lbl">Line Spacing</span><select onchange="glAppearanceUpdate(\'lineHeight\', this.value, true)">' + mkOpts([['1.2', 'Compact (1.2)'], ['1.35', 'Standard (1.35)'], ['1.5', 'Airy (1.5)'], ['1.65', 'Relaxed (1.65)']], d.lineHeight) + '</select></label>'
      + '<label class="gl-ths-f gl-ths-ctrl"><span class="gl-ths-lbl">Digit Alignment</span><select onchange="glAppearanceUpdate(\'tabularNums\', this.value===\'true\', true)">' + mkOpts([['true', 'Tabular Aligned'], ['false', 'Proportional']], String(d.tabularNums)) + '</select></label>'
      + '<label class="gl-ths-f gl-ths-ctrl"><span class="gl-ths-lbl">Text Crispness</span><select onchange="glAppearanceUpdate(\'textCrisp\', this.value, true)">' + mkOpts([['antialiased', 'Smooth (Soft)'], ['crisp', 'Clear Subpixel'], ['sharp_edge', 'Sharp HD (+0.12)'], ['ultra_sharp', 'Ultra-Sharp (+0.22)'], ['laser_crisp', 'Max Laser (+0.32)']], d.textCrisp) + '</select></label>'
      + '</div></div>'

      /* Section 3: Sizes, Zoom, Step 3 (Old/Return/Chit/Paid/Discount) & UI Layout Style */
      + '<div class="gl-ths-sec"><div class="gl-ths-sec-head"><h4>3 · Text Sizes, Zoom, Step 3 &amp; UI Layout Style</h4><span class="gl-ths-lbl">Live Sliders + Step 3 Controls</span></div>'
      + '<div class="gl-ths-grid">'
      + rangeFieldHtml('uiZoomPct', 'Screen Zoom', 85, 125, 1, d.uiZoomPct, '%')
      + rangeFieldHtml('labelSizePx', 'Heading / Label', 9.5, 14.5, 0.5, d.labelSizePx, 'px')
      + rangeFieldHtml('bodySizePx', 'Input & Table', 11.5, 17, 0.5, d.bodySizePx, 'px')
      + rangeFieldHtml('valueSizePx', 'Amount / KPI', 14, 26, 0.5, d.valueSizePx, 'px')
      + rangeFieldHtml('headingSizePx', 'Page Title', 16, 28, 1, d.headingSizePx, 'px')
      + rangeFieldHtml('btnSizePx', 'Menu & Buttons', 11, 16, 0.5, d.btnSizePx, 'px')
      + '<label class="gl-ths-f gl-ths-ctrl"><span class="gl-ths-lbl">Corner Roundness</span><select onchange="glAppearanceUpdate(\'radiusPx\', Number(this.value), true)">' + mkOpts([[4, 'Sharp (4px)'], [8, 'Crisp (8px)'], [10, 'Standard (10px)'], [14, 'Rounded (14px)'], [18, 'Soft Pill (18px)']], d.radiusPx) + '</select></label>'
      + '<label class="gl-ths-f gl-ths-ctrl"><span class="gl-ths-lbl">Layout Density</span><select onchange="glAppearanceUpdate(\'density\', this.value, true)">' + mkOpts([['compact', 'Ultra-Compact'], ['standard', 'Standard'], ['comfortable', 'Comfortable']], d.density) + '</select></label>'
      + '<label class="gl-ths-f gl-ths-ctrl"><span class="gl-ths-lbl">Card Shadow</span><select onchange="glAppearanceUpdate(\'shadowMode\', this.value, true)">' + mkOpts([['flat', 'Flat (No Shadow)'], ['soft', 'Soft Subtle'], ['elevated', 'Elevated Depth']], d.shadowMode) + '</select></label>'
      + '<label class="gl-ths-f gl-ths-ctrl"><span class="gl-ths-lbl">Table Row Stripe</span><select onchange="glAppearanceUpdate(\'tableZebra\', this.value===\'true\', true)">' + mkOpts([['false', 'Off (Clean)'], ['true', 'Subtle Zebra']], String(d.tableZebra)) + '</select></label>'
      + '</div>'
      + '<div class="gl-ths-step3-box">'
      + '<div class="gl-ths-sec-head"><h4 style="color:#8a5a19">Billing / Step 3 · Old Gold, Return, Chit, Paid &amp; Discount (Quick Mirror)</h4><span class="gl-ths-lbl">Synced with Billing Section above</span></div>'
      + '<div class="gl-ths-grid" style="grid-template-columns:repeat(3,minmax(0,1fr))">'
      + rangeFieldHtml('step3PillSizePx', 'Step 3 Buttons (Old ▾ / Return ▾ / Chit ▾ / Paid ▾ / Disc ▾)', 10, 24, 0.5, d.step3PillSizePx, 'px')
      + rangeFieldHtml('step3HeadingSizePx', 'Step 3 & Dropdown Headings (Old Exchange / Return / Chit / Paid / Disc)', 10.5, 24, 0.5, d.step3HeadingSizePx, 'px')
      + rangeFieldHtml('step3InputSizePx', 'Dropdown Values & Inputs (Weight / Touch / Rate / Paid ₹ / Disc ₹)', 11, 22, 0.5, d.step3InputSizePx, 'px')
      + '</div></div>'
      + '</div>'

      /* Section 4: 12 Universal Background & Entire Software Colour Pickers */
      + '<div class="gl-ths-sec"><div class="gl-ths-sec-head">'
      + '<h4>4 · Background &amp; Entire Software Colours (12 Controls)</h4>'
      + '<label style="display:inline-flex;align-items:center;gap:6px;font-size:11.5px;font-weight:700;cursor:pointer"><input type="checkbox" ' + (d.customColors ? 'checked' : '') + ' onchange="glAppearanceUpdate(\'customColors\', this.checked, true)"> <span>Enable Custom Colours</span></label>'
      + '</div>'
      + '<div class="gl-ths-cgrid">'
      + colorFieldHtml('pageBg', 'Page Background', d.pageBg)
      + colorFieldHtml('cardBg', 'Card / Panel Bg', d.cardBg)
      + colorFieldHtml('softBg', 'Table Head / Soft', d.softBg)
      + colorFieldHtml('sidebarBg', 'Left Menu Bg', d.sidebarBg)
      + colorFieldHtml('topbarBg', 'Top Rate Bar Bg', d.topbarBg)
      + colorFieldHtml('inputBg', 'Input Box Bg', d.inputBg)
      + colorFieldHtml('labelColor', 'Heading / Label', d.labelColor)
      + colorFieldHtml('valueColor', 'Main Value / Text', d.valueColor)
      + colorFieldHtml('accentColor', 'Primary Accent', d.accentColor)
      + colorFieldHtml('positiveColor', 'Amount Highlight', d.positiveColor)
      + colorFieldHtml('dangerColor', 'Alert / Danger', d.dangerColor)
      + colorFieldHtml('borderColor', 'Border / Grid Line', d.borderColor)
      + '</div></div>'

      + '<div class="gl-ths-scope"><b>✓ Universal Scope:</b> Applies automatically across Dashboard, Sales, Purchase, Estimation / Quotation, Stock &amp; Tagging, Order Tracking, CRM, Customers, Suppliers, Accounts, Cost Structure, Products, Jewel Loan, Rate Book, Reports &amp; Settings — on Website, Mobile &amp; Android App. Thermal Bills, A4 PDFs &amp; Barcode/QR Labels always stay clean black-on-white.</div>'
      + '</section>';
  };

  function rerenderStudioPreservingScroll() {
    if (typeof render !== 'function') return;
    const sy = typeof window !== 'undefined' ? (window.scrollY || window.pageYOffset || 0) : 0;
    const appEl = typeof document !== 'undefined' ? document.getElementById('app') : null;
    const appTop = appEl ? appEl.scrollTop : 0;
    render();
    if (typeof window !== 'undefined') window.scrollTo(0, sy);
    const appElAfter = typeof document !== 'undefined' ? document.getElementById('app') : null;
    if (appElAfter && appTop > 0) appElAfter.scrollTop = appTop;
  }

  window.glToggleThsStickyPreview = function () {
    window.__glThsStickyPreview = window.__glThsStickyPreview === false ? true : false;
    const box = document.getElementById('glThsLivePreviewBox');
    if (box) box.classList.toggle('is-sticky', window.__glThsStickyPreview !== false);
    rerenderStudioPreservingScroll();
  };

  window.glAppearanceUpdate = function (key, val, rerenderPanel) {
    if (!requireStudioAccess()) return;
    const cur = sanitizeAppearance(_studioDraft || getAppearanceConfig());
    cur.enabled = true;
    cur[key] = val;
    _studioDraft = sanitizeAppearance(cur);
    persistAppearanceConfig(_studioDraft, 'device');
    try {
      const synced = String(_studioDraft[key] ?? '');
      document.querySelectorAll('.gl-ths-wrap [data-gl-ths-key="' + key + '"]').forEach(el => {
        if (el !== document.activeElement && String(el.value) !== synced) el.value = synced;
      });
    } catch (_) {}
    if (rerenderPanel) rerenderStudioPreservingScroll();
  };

  window.glAppearanceSetNum = function (key, rawVal, min, max, inputEl, commit) {
    const str = String(rawVal ?? '').trim();
    if (!commit && (str === '' || str === '-' || str.endsWith('.'))) return;
    const n = Number(str);
    if (!Number.isFinite(n)) return;
    if (!commit && (n < min || n > max)) return;
    const clamped = Math.max(min, Math.min(max, n));
    if (inputEl) {
      if (commit) inputEl.value = String(clamped);
      const slider = inputEl.previousElementSibling;
      if (slider && slider.type === 'range') slider.value = String(clamped);
    }
    window.glAppearanceUpdate(key, clamped, !!commit);
  };

  window.glAppearanceSetColor = function (key, rawVal) {
    if (!requireStudioAccess()) return;
    const hex = cleanHex(rawVal, '');
    if (!hex) return;
    const cur = sanitizeAppearance(_studioDraft || getAppearanceConfig());
    cur.enabled = true;
    cur.customColors = true;
    cur[key] = hex;
    _studioDraft = sanitizeAppearance(cur);
    persistAppearanceConfig(_studioDraft, 'device');
    const pair = typeof document !== 'undefined' ? document.activeElement?.closest?.('.gl-ths-cpair') : null;
    if (pair) {
      const txt = pair.querySelector('input[type="text"]');
      const col = pair.querySelector('input[type="color"]');
      if (txt && document.activeElement !== txt) txt.value = hex.toUpperCase();
      if (col && document.activeElement !== col) col.value = hex;
      const customChk = document.querySelector('.gl-ths-wrap input[type="checkbox"][onchange*="customColors"]');
      if (customChk) customChk.checked = true;
    } else {
      rerenderStudioPreservingScroll();
    }
  };

  window.glAppearanceApplyPreset = function (presetId) {
    if (!requireStudioAccess()) return;
    const dev = getDeviceInfo();
    if (typeof presetId === 'string' && presetId.startsWith('custom:')) {
      const cid = presetId.slice(7);
      const found = getCustomPresets().find(x => x.id === cid);
      if (!found) return;
      const next = sanitizeAppearance(Object.assign({}, found.config, { enabled: true, preset: presetId }));
      _studioDraft = persistAppearanceConfig(next, 'device');
      if (typeof say === 'function') say('Applied "' + found.name + '" on ' + dev.label + '. Click Save Theme to sync.');
      if (typeof render === 'function') render();
      return;
    }
    const p = THEME_PRESETS[presetId];
    if (!p) return;
    const cur = sanitizeAppearance(_studioDraft || getAppearanceConfig());
    Object.assign(cur, {
      enabled: true,
      preset: presetId,
      customColors: true,
      pageBg: p.pageBg,
      cardBg: p.cardBg,
      softBg: p.softBg,
      sidebarBg: p.sidebarBg,
      topbarBg: p.topbarBg,
      inputBg: p.inputBg,
      labelColor: p.labelColor,
      valueColor: p.valueColor,
      accentColor: p.accentColor,
      positiveColor: p.positiveColor,
      dangerColor: p.dangerColor,
      borderColor: p.borderColor
    });
    _studioDraft = sanitizeAppearance(cur);
    persistAppearanceConfig(_studioDraft, 'device');
    if (typeof say === 'function') say('Applied "' + p.name + '" on ' + dev.label + '. Click Save Theme to apply to Account / Shop.');
    if (typeof render === 'function') render();
  };

  window.glAppearanceSaveCustomPreset = function (nameOverride) {
    if (!requireStudioAccess()) return;
    const inp = typeof document !== 'undefined' ? document.getElementById('glThsPresetNameInput') : null;
    const list = getCustomPresets();
    const rawName = String(nameOverride !== undefined ? nameOverride : (inp?.value || '')).trim();
    const name = rawName || ('My Theme ' + (list.length + 1));
    const cur = sanitizeAppearance(_studioDraft || getAppearanceConfig());
    const snap = Object.assign({}, cur, { enabled: true, customColors: true });
    const existingIdx = list.findIndex(p => p.name.toLowerCase() === name.toLowerCase());
    let id;
    if (existingIdx >= 0) {
      id = list[existingIdx].id;
      list[existingIdx] = { id, name, scope: 'user', config: Object.assign({}, snap, { preset: 'custom:' + id }) };
    } else {
      id = 'my_' + Date.now().toString(36);
      list.push({ id, name, scope: 'user', config: Object.assign({}, snap, { preset: 'custom:' + id }) });
    }
    saveCustomPresets(list, true, 'user');
    _studioDraft = persistAppearanceConfig(Object.assign({}, snap, { preset: 'custom:' + id }), 'device');
    if (typeof say === 'function') say('✓ Saved your personal preset "' + name + '"!');
    if (typeof render === 'function') render();
  };

  window.glAppearanceDeleteCustomPreset = function (customId, ev) {
    if (ev && typeof ev.stopPropagation === 'function') ev.stopPropagation();
    if (!requireStudioAccess()) return;
    const list = getCustomPresets();
    const target = list.find(p => p.id === customId);
    const nextList = list.filter(p => p.id !== customId);
    saveCustomPresets(nextList, true, target?.scope === 'shop' ? 'shop' : 'user');
    if (_studioDraft && _studioDraft.preset === 'custom:' + customId) {
      _studioDraft.preset = 'rateboard';
      persistAppearanceConfig(_studioDraft, 'device');
    }
    if (typeof say === 'function') say('Removed saved preset' + (target ? ': ' + target.name : '.'));
    if (typeof render === 'function') render();
  };

  function closeScopeModal() {
    document.getElementById('glAppearanceScopeModal')?.remove();
  }

  window.glOpenAppearanceSaveModal = function () {
    if (!requireStudioAccess()) return;
    closeScopeModal();
    const dev = getDeviceInfo();
    const isAppPlat = dev.platform === 'app';
    const platName = isAppPlat ? 'Mobile / Android APK' : 'Desktop';
    const admin = canManageShopAppearance();
    const userLbl = getUserDisplay();
    const bd = document.createElement('div');
    bd.id = 'glAppearanceScopeModal';
    bd.className = 'retail-modal-backdrop';
    bd.style.cssText = 'position:fixed;inset:0;z-index:2147482600;display:grid;place-items:center;padding:14px;background:rgba(10,20,16,.56);backdrop-filter:blur(3px)';
    bd.onclick = (e) => { if (e.target === bd) closeScopeModal(); };
    bd.innerHTML = '<div class="retail-modal" role="dialog" aria-modal="true" aria-label="Save Theme Scope" style="width:min(450px,100%);border-radius:14px;overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,.35)">'
      + '<div class="retail-modal-head" style="display:flex;align-items:center;justify-content:space-between;padding:12px 15px"><div><h2 style="margin:0;font-size:15px">💾 Save ' + platName + ' Fonts &amp; Sizes</h2><p style="margin:2px 0 0;font-size:11.5px;opacity:.9">Strictly isolated to ' + platName + ' — never alters ' + (isAppPlat ? 'Desktop' : 'Mobile / APK') + '!</p></div><button type="button" onclick="document.getElementById(\'glAppearanceScopeModal\')?.remove()" style="min-height:28px;height:28px;width:28px;padding:0;border-radius:8px;cursor:pointer">✕</button></div>'
      + '<div style="padding:13px 15px;display:grid;gap:8px">'
      + '<button type="button" class="primary" onclick="glAppearanceSaveWithScope(\'device\')" style="display:grid;gap:2px;text-align:left;padding:10px 12px;border-radius:10px;cursor:pointer">'
      + '<b style="font-size:13px">' + dev.icon + ' ' + escHtml(dev.label) + ' Only (Recommended)</b>'
      + '<small style="font-size:11px;opacity:.9">Saves ONLY on this specific ' + platName + ' screen. Other mobiles &amp; other desktops stay 100% untouched.</small>'
      + '</button>'
      + '<button type="button" onclick="glAppearanceSaveWithScope(\'user\')" style="display:grid;gap:2px;text-align:left;padding:10px 12px;border-radius:10px;cursor:pointer">'
      + '<b style="font-size:13px">👤 My ' + platName + ' Login (' + escHtml(userLbl) + ')</b>'
      + '<small style="font-size:11px;opacity:.8">Saves to your account for ' + platName + ' only (' + (isAppPlat ? 'Desktop' : 'Mobile / APK') + ' stays separate).</small>'
      + '</button>'
      + (admin
        ? '<div style="border-top:1px dashed var(--line,#d8cfbe);margin:2px 0"></div>'
          + '<button type="button" onclick="glAppearanceSaveWithScope(\'shop\')" style="display:grid;gap:2px;text-align:left;padding:10px 12px;border-radius:10px;cursor:pointer">'
          + '<b style="font-size:13px">' + dev.icon + ' Shop ' + platName + ' Default (Admin)</b>'
          + '<small style="font-size:11px;opacity:.85">Sets default ONLY for uncustomized ' + platName + ' devices in this shop. Never alters ' + (isAppPlat ? 'Desktop' : 'Mobile / APK') + ' or personally customized devices.</small>'
          + '</button>'
        : '')
      + '</div></div>';
    document.body.appendChild(bd);
  };

  window.glAppearanceSaveWithScope = function (scope) {
    if (!requireStudioAccess()) return;
    const forceAll = document.getElementById('glThsForceAllChk')?.checked !== false;
    closeScopeModal();
    const dev = getDeviceInfo();
    const isAppPlat = dev.platform === 'app';
    const platName = isAppPlat ? 'Mobile / APK' : 'Desktop';
    const cur = sanitizeAppearance(_studioDraft || getAppearanceConfig());
    cur.enabled = true;
    const effScope = (scope === 'shop' && !canManageShopAppearance()) ? 'device' : (scope || 'device');
    _studioDraft = persistAppearanceConfig(cur, effScope, { forceAll });
    const labelMap = {
      device: dev.label + ' only (' + (isAppPlat ? 'Desktop untouched' : 'Mobile/APK untouched') + ')',
      user: 'your ' + platName + ' account (' + getUserDisplay() + ') only',
      shop: 'Shop ' + platName + ' Default (' + (isAppPlat ? 'Desktop untouched' : 'Mobile/APK untouched') + ')'
    };
    if (effScope === 'shop' && typeof window.glRecordActivity === 'function') {
      try { window.glRecordActivity('Shop ' + platName + ' Appearance Updated', 'Scope: ' + labelMap[effScope] + ' · Font: ' + cur.fontId + ' · Zoom: ' + cur.uiZoomPct + '%'); } catch (_) {}
    }
    if (typeof say === 'function') say('✓ Saved Fonts & Sizes for ' + (labelMap[effScope] || dev.label) + '!');
    rerenderStudioPreservingScroll();
  };

  window.glOpenAppearanceResetModal = function () {
    if (!requireStudioAccess()) return;
    if (!isAdminUser()) {
      window.glAppearanceResetDefault('device');
      return;
    }
    closeScopeModal();
    const dev = getDeviceInfo();
    const bd = document.createElement('div');
    bd.id = 'glAppearanceScopeModal';
    bd.className = 'retail-modal-backdrop';
    bd.style.cssText = 'position:fixed;inset:0;z-index:2147482600;display:grid;place-items:center;padding:14px;background:rgba(10,20,16,.56);backdrop-filter:blur(3px)';
    bd.onclick = (e) => { if (e.target === bd) closeScopeModal(); };
    bd.innerHTML = '<div class="retail-modal" role="dialog" aria-modal="true" aria-label="Reset Theme Scope" style="width:min(410px,100%);border-radius:14px;overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,.35)">'
      + '<div class="retail-modal-head" style="display:flex;align-items:center;justify-content:space-between;padding:12px 15px"><div><h2 style="margin:0;font-size:15px">↺ Reset to Goldleaf Default</h2><p style="margin:2px 0 0;font-size:11.5px;opacity:.9">Choose whether to reset only this device or the entire shop</p></div><button type="button" onclick="document.getElementById(\'glAppearanceScopeModal\')?.remove()" style="min-height:28px;height:28px;width:28px;padding:0;border-radius:8px;cursor:pointer">✕</button></div>'
      + '<div style="padding:13px 15px;display:grid;gap:8px">'
      + '<button type="button" onclick="glAppearanceResetDefault(\'device\')" style="display:grid;gap:2px;text-align:left;padding:10px 12px;border-radius:10px;cursor:pointer"><b style="font-size:13px">' + dev.icon + ' Reset ' + escHtml(dev.label) + ' Only</b><small style="font-size:11px;opacity:.8">Restores default Goldleaf Rate Board look on this device only.</small></button>'
      + '<button type="button" onclick="glAppearanceResetDefault(\'user\')" style="display:grid;gap:2px;text-align:left;padding:10px 12px;border-radius:10px;cursor:pointer"><b style="font-size:13px">👤 Reset Only My User Account</b><small style="font-size:11px;opacity:.8">Clears your personal user theme across your devices.</small></button>'
      + '<button type="button" class="primary" onclick="glAppearanceResetDefault(\'shop\')" style="display:grid;gap:2px;text-align:left;padding:10px 12px;border-radius:10px;cursor:pointer"><b style="font-size:13px">🏢 Reset Entire Shop to Default</b><small style="font-size:11px;opacity:.92">Restores Goldleaf Default across all shop users &amp; devices.</small></button>'
      + '</div></div>';
    document.body.appendChild(bd);
  };

  window.glAppearanceSaveShop = function () {
    window.glOpenAppearanceSaveModal();
  };

  window.glAppearanceResetDefault = function (scope) {
    if (!requireStudioAccess()) return;
    closeScopeModal();
    const effScope = (scope === 'shop' && !isAdminUser()) ? 'device' : (scope || 'device');
    const def = defaultAppearanceConfig();
    _studioDraft = persistAppearanceConfig(def, effScope, { forceAll: effScope === 'shop' });
    if (document.documentElement.getAttribute('data-theme') === 'dark') {
      document.documentElement.setAttribute('data-theme', 'light');
    }
    const dev = getDeviceInfo();
    const msg = effScope === 'shop'
      ? 'Reset Entire Shop fonts, styles, sizes & colours to Goldleaf Default.'
      : effScope === 'user'
        ? 'Reset your user account theme to Goldleaf Default.'
        : ('Reset ' + dev.label + ' to Goldleaf Default (other users unchanged).');
    if (typeof say === 'function') say(msg);
    if (typeof render === 'function') render();
  };

  window.glApplySavedAppearance = function () {
    applyAppearanceToDom(getAppearanceConfig());
  };

  // Apply immediately at script load (zero flash!) and re-sync after Cloud boot
  applyAppearanceToDom(getAppearanceConfig());
  window.addEventListener('goldleaf-boot-finished', () => {
    _studioDraft = null;
    applyAppearanceToDom(getAppearanceConfig());
  });
})();
