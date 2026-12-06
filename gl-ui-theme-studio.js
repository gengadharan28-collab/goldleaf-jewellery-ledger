// Goldleaf Universal UI Appearance, Font, Size, Weight & Colour Studio (v2.38.77)
// Gives every showroom owner complete live customization of Fonts, Sizes, Boldness/Case,
// Page Background, Card Surface, Sidebar, Top Header, Label Colour, Value Colour & Accent Colour
// across the ENTIRE Goldleaf ERP software — strictly @media screen so physical Bills/Tags/PDFs stay crisp!
(function () {
  'use strict';

  const STORAGE_GLOBAL_KEY = 'goldleaf_ui_theme_studio_v1';

  const FONT_OPTIONS = [
    { id: 'inter', label: 'Inter / Segoe UI (Goldleaf Default)', stack: 'Inter, "Segoe UI", Arial, sans-serif' },
    { id: 'segoe', label: 'Segoe UI (Windows Crisp Sans)', stack: '"Segoe UI", Tahoma, Arial, sans-serif' },
    { id: 'system', label: 'Modern System UI (Clean Geometric)', stack: 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif' },
    { id: 'arial', label: 'Arial / Helvetica (Classic Sharp)', stack: 'Arial, Helvetica, sans-serif' },
    { id: 'verdana', label: 'Verdana (Wide High-Visibility)', stack: 'Verdana, Geneva, Tahoma, sans-serif' },
    { id: 'tahoma', label: 'Tahoma (Compact Ledger Sans)', stack: 'Tahoma, "Segoe UI", Geneva, sans-serif' },
    { id: 'trebuchet', label: 'Trebuchet MS (Showroom Humanist)', stack: '"Trebuchet MS", "Segoe UI", sans-serif' },
    { id: 'bahnschrift', label: 'Bahnschrift / DIN (Tabular Figures)', stack: 'Bahnschrift, "DIN Alternate", "Segoe UI", Arial, sans-serif' },
    { id: 'georgia', label: 'Georgia (Traditional Jewellery Serif)', stack: 'Georgia, Cambria, "Times New Roman", serif' },
    { id: 'mono', label: 'Consolas / Monospace (Accounting Ledger)', stack: 'Consolas, "Lucida Console", ui-monospace, monospace' }
  ];

  const THEME_PRESETS = {
    rateboard: {
      name: '⭐ Goldleaf Rate Board (Default)',
      dark: false,
      pageBg: '#f8f6f1',
      cardBg: '#fffefa',
      softBg: '#f4f0e6',
      sidebarBg: '#f1ece1',
      topbarBg: '#fffdf8',
      labelColor: '#7b5f24',
      valueColor: '#143d2b',
      accentColor: '#0f4c32',
      positiveColor: '#059669',
      borderColor: '#e4ded0'
    },
    crisp_white: {
      name: '🤍 Pure Crisp White',
      dark: false,
      pageBg: '#f3f6f8',
      cardBg: '#ffffff',
      softBg: '#f8fafc',
      sidebarBg: '#eef2f6',
      topbarBg: '#ffffff',
      labelColor: '#6b5320',
      valueColor: '#0f291e',
      accentColor: '#0f4c32',
      positiveColor: '#059669',
      borderColor: '#dce3ea'
    },
    royal_ivory: {
      name: '🏛 Royal Heritage Ivory',
      dark: false,
      pageBg: '#f4ede0',
      cardBg: '#fffdf7',
      softBg: '#efe5d2',
      sidebarBg: '#ebe1cd',
      topbarBg: '#fcf8ef',
      labelColor: '#8a5a19',
      valueColor: '#1a3628',
      accentColor: '#184d35',
      positiveColor: '#047857',
      borderColor: '#dfd2b7'
    },
    soft_mint: {
      name: '🌿 Soft Mint Showroom',
      dark: false,
      pageBg: '#edf5f0',
      cardBg: '#ffffff',
      softBg: '#e4f0e9',
      sidebarBg: '#e3efe8',
      topbarBg: '#f9fcfa',
      labelColor: '#6e5623',
      valueColor: '#0d3826',
      accentColor: '#0d5c3b',
      positiveColor: '#059669',
      borderColor: '#cfe0d6'
    },
    exec_navy: {
      name: '🔷 Executive Slate & Navy',
      dark: false,
      pageBg: '#f1f5f9',
      cardBg: '#ffffff',
      softBg: '#f8fafc',
      sidebarBg: '#e8eef5',
      topbarBg: '#ffffff',
      labelColor: '#475569',
      valueColor: '#0f172a',
      accentColor: '#1e3a8a',
      positiveColor: '#0284c7',
      borderColor: '#cbd5e1'
    },
    warm_rose: {
      name: '🌸 Bridal Rose & Gold',
      dark: false,
      pageBg: '#faf3f0',
      cardBg: '#ffffff',
      softBg: '#f6ebe6',
      sidebarBg: '#f3e5df',
      topbarBg: '#fffcfb',
      labelColor: '#8c4a27',
      valueColor: '#2d1810',
      accentColor: '#7c2d12',
      positiveColor: '#059669',
      borderColor: '#e7d5cc'
    },
    midnight: {
      name: '🌙 Midnight Luxury (Dark)',
      dark: true,
      pageBg: '#141a17',
      cardBg: '#1d2622',
      softBg: '#17201c',
      sidebarBg: '#111714',
      topbarBg: '#19221e',
      labelColor: '#e0b95b',
      valueColor: '#f6f2e8',
      accentColor: '#10b981',
      positiveColor: '#34d399',
      borderColor: '#2d3b34'
    }
  };

  function defaultAppearanceConfig() {
    const p = THEME_PRESETS.rateboard;
    return {
      enabled: false,
      preset: 'rateboard',
      fontId: 'inter',
      uiZoomPct: 100,
      labelSizePx: 11,
      bodySizePx: 13.5,
      valueSizePx: 17,
      headingSizePx: 19,
      labelWeight: 600,
      bodyWeight: 600,
      valueWeight: 700,
      labelCase: 'uppercase',
      tabularNums: true,
      customColors: false,
      pageBg: p.pageBg,
      cardBg: p.cardBg,
      softBg: p.softBg,
      sidebarBg: p.sidebarBg,
      topbarBg: p.topbarBg,
      labelColor: p.labelColor,
      valueColor: p.valueColor,
      accentColor: p.accentColor,
      positiveColor: p.positiveColor,
      borderColor: p.borderColor
    };
  }

  function shopStorageKey() {
    try {
      const sid = (typeof goldleafContext !== 'undefined' && goldleafContext?.shop_id) || window.goldleafContext?.shop_id || '';
      return sid ? (STORAGE_GLOBAL_KEY + ':' + sid) : STORAGE_GLOBAL_KEY;
    } catch (_) {
      return STORAGE_GLOBAL_KEY;
    }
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

  function sanitizeAppearance(raw) {
    const d = defaultAppearanceConfig();
    const s = (raw && typeof raw === 'object') ? raw : {};
    const preset = THEME_PRESETS[s.preset] ? s.preset : 'rateboard';
    const fontId = FONT_OPTIONS.some(f => f.id === s.fontId) ? s.fontId : d.fontId;
    const allowedWeights = [400, 500, 600, 700, 800];
    const lw = Number(s.labelWeight);
    const bw = Number(s.bodyWeight);
    const vw = Number(s.valueWeight);
    const pageBg = cleanHex(s.pageBg, d.pageBg);
    const cardBg = cleanHex(s.cardBg, d.cardBg);
    return {
      enabled: !!s.enabled,
      preset,
      fontId,
      uiZoomPct: Math.round(clampNum(s.uiZoomPct, 85, 125, d.uiZoomPct)),
      labelSizePx: Number(clampNum(s.labelSizePx, 9.5, 14, d.labelSizePx).toFixed(1)),
      bodySizePx: Number(clampNum(s.bodySizePx, 12, 17, d.bodySizePx).toFixed(1)),
      valueSizePx: Number(clampNum(s.valueSizePx, 14, 24, d.valueSizePx).toFixed(1)),
      headingSizePx: Number(clampNum(s.headingSizePx, 16, 26, d.headingSizePx).toFixed(1)),
      labelWeight: allowedWeights.includes(lw) ? lw : d.labelWeight,
      bodyWeight: allowedWeights.includes(bw) ? bw : d.bodyWeight,
      valueWeight: allowedWeights.includes(vw) ? vw : d.valueWeight,
      labelCase: s.labelCase === 'none' ? 'none' : 'uppercase',
      tabularNums: s.tabularNums !== false,
      customColors: !!s.customColors,
      pageBg,
      cardBg,
      softBg: cleanHex(s.softBg, blendHex(pageBg, cardBg, 0.35)),
      sidebarBg: cleanHex(s.sidebarBg, d.sidebarBg),
      topbarBg: cleanHex(s.topbarBg, d.topbarBg),
      labelColor: cleanHex(s.labelColor, d.labelColor),
      valueColor: cleanHex(s.valueColor, d.valueColor),
      accentColor: cleanHex(s.accentColor, d.accentColor),
      positiveColor: cleanHex(s.positiveColor, d.positiveColor),
      borderColor: cleanHex(s.borderColor, d.borderColor)
    };
  }

  function getAppearanceConfig() {
    let raw = null;
    try {
      if (typeof db !== 'undefined' && db?.pdfSettings?.retail?.uiThemeStudio) {
        raw = db.pdfSettings.retail.uiThemeStudio;
      }
    } catch (_) {}
    if (!raw) {
      try {
        raw = JSON.parse(localStorage.getItem(shopStorageKey()) || localStorage.getItem(STORAGE_GLOBAL_KEY) || 'null');
      } catch (_) {}
    }
    return sanitizeAppearance(raw);
  }

  function persistAppearanceConfig(cfg, syncCloud = false) {
    const clean = sanitizeAppearance(cfg);
    try {
      const json = JSON.stringify(clean);
      localStorage.setItem(STORAGE_GLOBAL_KEY, json);
      localStorage.setItem(shopStorageKey(), json);
    } catch (_) {}
    try {
      if (typeof db !== 'undefined' && db) {
        const curRetail = (typeof pdfConfig === 'function' ? pdfConfig('retail') : (db.pdfSettings?.retail || {}));
        db.pdfSettings = Object.assign({}, db.pdfSettings || {}, {
          retail: Object.assign({}, curRetail, {
            uiThemeStudio: clean,
            updatedAt: syncCloud ? new Date().toISOString() : (curRetail?.updatedAt || new Date().toISOString())
          })
        });
        if (syncCloud && typeof save === 'function') save();
      }
    } catch (_) {}
    applyAppearanceToDom(clean);
    return clean;
  }

  function applyAppearanceToDom(cfgIn) {
    const cfg = sanitizeAppearance(cfgIn || getAppearanceConfig());
    const root = document.documentElement;
    let styleEl = document.getElementById('glUiThemeStudioLiveCss');
    if (!cfg.enabled) {
      if (styleEl) styleEl.textContent = '';
      ['--gl-ui-font','--gl-ui-label-size','--gl-ui-body-size','--gl-ui-value-size','--gl-ui-heading-size','--gl-ui-label-weight','--gl-ui-body-weight','--gl-ui-value-weight','--gl-ui-label-case','--gl-ui-num-variant','--gl-ui-label-color','--gl-ui-value-color','--gl-ui-accent','--gl-ui-positive'].forEach(k => root.style.removeProperty(k));
      return;
    }
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'glUiThemeStudioLiveCss';
      document.head.appendChild(styleEl);
    }

    const fontObj = FONT_OPTIONS.find(f => f.id === cfg.fontId) || FONT_OPTIONS[0];
    const scale = cfg.uiZoomPct / 100;
    const lblSz = (cfg.labelSizePx * scale).toFixed(2) + 'px';
    const bodySz = (cfg.bodySizePx * scale).toFixed(2) + 'px';
    const valSz = (cfg.valueSizePx * scale).toFixed(2) + 'px';
    const headSz = (cfg.headingSizePx * scale).toFixed(2) + 'px';
    const numVar = cfg.tabularNums ? 'tabular-nums' : 'normal';
    const accentText = hexLuminance(cfg.accentColor) > 0.58 ? '#0b1912' : '#ffffff';
    const sideDark = hexLuminance(cfg.sidebarBg) < 0.34;
    const sideInk = sideDark ? '#f4f0e6' : cfg.valueColor;
    const sideMuted = sideDark ? '#e0b95b' : cfg.labelColor;
    const sideHover = sideDark ? blendHex(cfg.sidebarBg, '#ffffff', 0.12) : blendHex(cfg.sidebarBg, cfg.accentColor, 0.11);
    const sideActive = sideDark ? blendHex(cfg.sidebarBg, '#ffffff', 0.18) : blendHex(cfg.sidebarBg, cfg.accentColor, 0.16);
    const softDerived = blendHex(cfg.pageBg, cfg.cardBg, 0.35);

    root.style.setProperty('--gl-ui-font', fontObj.stack);
    root.style.setProperty('--gl-ui-label-size', lblSz);
    root.style.setProperty('--gl-ui-body-size', bodySz);
    root.style.setProperty('--gl-ui-value-size', valSz);
    root.style.setProperty('--gl-ui-heading-size', headSz);
    root.style.setProperty('--gl-ui-label-weight', String(cfg.labelWeight));
    root.style.setProperty('--gl-ui-body-weight', String(cfg.bodyWeight));
    root.style.setProperty('--gl-ui-value-weight', String(cfg.valueWeight));
    root.style.setProperty('--gl-ui-label-case', cfg.labelCase);
    root.style.setProperty('--gl-ui-num-variant', numVar);

    if (cfg.customColors) {
      root.style.setProperty('--gl-ui-label-color', cfg.labelColor);
      root.style.setProperty('--gl-ui-value-color', cfg.valueColor);
      root.style.setProperty('--gl-ui-accent', cfg.accentColor);
      root.style.setProperty('--gl-ui-positive', cfg.positiveColor);
      const wantDark = hexLuminance(cfg.pageBg) < 0.25;
      if (wantDark && root.getAttribute('data-theme') !== 'dark') {
        root.setAttribute('data-theme', 'dark');
      } else if (!wantDark && root.getAttribute('data-theme') === 'dark' && cfg.preset !== 'midnight') {
        root.setAttribute('data-theme', 'light');
      }
    } else {
      ['--gl-ui-label-color','--gl-ui-value-color','--gl-ui-accent','--gl-ui-positive'].forEach(k => root.style.removeProperty(k));
    }

    const colorCss = cfg.customColors ? `
      :root, html[data-theme="light"], html[data-theme="dark"] {
        --paper: ${cfg.pageBg} !important;
        --white: ${cfg.cardBg} !important;
        --erp-soft: ${softDerived} !important;
        --mint: ${softDerived} !important;
        --ink: ${cfg.valueColor} !important;
        --muted: ${cfg.labelColor} !important;
        --green: ${cfg.accentColor} !important;
        --green-2: ${cfg.labelColor} !important;
        --line: ${cfg.borderColor} !important;
      }
      html body[data-erp] {
        background: ${cfg.pageBg} !important;
        color: ${cfg.valueColor} !important;
      }
      html body[data-erp][data-erp] .side.side {
        background: ${cfg.sidebarBg} !important;
        border-right: 1px solid ${cfg.borderColor} !important;
        color: ${sideInk} !important;
      }
      html body[data-erp][data-erp] .side.side .brand,
      html body[data-erp][data-erp] .side.side .erp-brand-name,
      html body[data-erp][data-erp] .side.side .nav > button:not(.more-button) {
        color: ${sideInk} !important;
      }
      html body[data-erp][data-erp] .side.side .brand small,
      html body[data-erp][data-erp] .side.side .erp-side-caption,
      html body[data-erp][data-erp] .side.side .nav-icon {
        color: ${sideMuted} !important;
      }
      html body[data-erp][data-erp] .side.side .nav > button:hover {
        background: ${sideHover} !important;
        color: ${sideInk} !important;
      }
      html body[data-erp][data-erp] .side.side .nav > button.active {
        background: ${sideActive} !important;
        color: ${sideInk} !important;
        box-shadow: inset 3.5px 0 0 ${cfg.accentColor} !important;
      }
      html body[data-erp][data-erp] #erpWorkbar#erpWorkbar.erp-workbar {
        background: ${cfg.topbarBg} !important;
        border-bottom: 1px solid ${cfg.borderColor} !important;
      }
      html body[data-erp] .panel,
      html body[data-erp] .card,
      html body[data-erp] .top,
      html body[data-erp] .rc-v2c-shell-card,
      html body[data-erp] .rco-section-card,
      html body[data-erp] .retail-modal:not(#pdfPrintArea *):not(#rcTagPrintSheet *) {
        background: ${cfg.cardBg} !important;
        border-color: ${cfg.borderColor} !important;
        color: ${cfg.valueColor} !important;
      }
      html body[data-erp] button.primary,
      html body[data-erp] .primary,
      html body[data-erp] .gl-icon-act.primary,
      html body[data-erp] .gl-set-rail-btn.active,
      html body[data-erp] .rc-quote-mode-btn.active {
        background: ${cfg.accentColor} !important;
        border-color: ${cfg.accentColor} !important;
        color: ${accentText} !important;
      }
      html body[data-erp] .erp-rate-chip {
        background: ${cfg.cardBg} !important;
        border-color: ${cfg.borderColor} !important;
      }
      html body[data-erp] .erp-rate-chip small { color: ${cfg.labelColor} !important; }
      html body[data-erp] .erp-rate-chip b { color: ${cfg.valueColor} !important; }
    ` : '';

    styleEl.textContent = `
      @media screen {
        html body[data-erp],
        html body[data-erp] button:not(#pdfPrintArea *, #rcTagPrintSheet *, .gl-pdf *),
        html body[data-erp] input:not(#pdfPrintArea *, #rcTagPrintSheet *, .gl-pdf *),
        html body[data-erp] select:not(#pdfPrintArea *, #rcTagPrintSheet *, .gl-pdf *),
        html body[data-erp] textarea:not(#pdfPrintArea *, #rcTagPrintSheet *, .gl-pdf *),
        html body[data-erp] .card b:not(#pdfPrintArea *, #rcTagPrintSheet *, .gl-pdf *),
        html body[data-erp] .top h1,
        html body[data-erp] .rb-header h1,
        html body[data-erp] .panel h2:not(#pdfPrintArea *, #rcTagPrintSheet *, .gl-pdf *),
        html body[data-erp] .panel h3:not(#pdfPrintArea *, #rcTagPrintSheet *, .gl-pdf *) {
          font-family: ${fontObj.stack} !important;
        }
        html body[data-erp] {
          font-size: ${bodySz} !important;
        }
        /* Software-wide Field Headings, Card Labels & Table Column Headers */
        html body[data-erp] #app :is(.field > label, label.field > span:first-child, .rco-field > span:first-child, .rp-detail-field > span:first-child, .card > label, .eyebrow, .table thead th, table thead th):not(#pdfPrintArea *, #rcTagPrintSheet *, .gl-pdf, .gl-pdf *) {
          font-size: ${lblSz} !important;
          font-weight: ${cfg.labelWeight} !important;
          text-transform: ${cfg.labelCase} !important;
          letter-spacing: ${cfg.labelCase === 'uppercase' ? '0.045em' : '0'} !important;
          ${cfg.customColors ? `color: ${cfg.labelColor} !important;` : ''}
        }
        /* Software-wide Inputs, Selects, Table Cells & Values */
        html body[data-erp] #app :is(input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]), select, .table tbody td, table tbody td):not(#pdfPrintArea *, #rcTagPrintSheet *, .gl-pdf, .gl-pdf *, .gl-ths-cpair *) {
          font-size: ${bodySz} !important;
          font-weight: ${cfg.bodyWeight} !important;
          font-variant-numeric: ${numVar} !important;
          ${cfg.customColors ? `color: ${cfg.valueColor} !important;` : ''}
        }
        /* Software-wide Page Titles & Card Totals */
        html body[data-erp] #app :is(.top h1, .rb-header h1, .retail-title h1):not(#pdfPrintArea *, #rcTagPrintSheet *, .gl-pdf *) {
          font-size: ${headSz} !important;
          font-weight: ${cfg.valueWeight} !important;
          ${cfg.customColors ? `color: ${cfg.valueColor} !important;` : ''}
        }
        html body[data-erp] #app :is(.card > b, .retail-summary-grid b):not(#pdfPrintArea *, #rcTagPrintSheet *, .gl-pdf *) {
          font-size: ${valSz} !important;
          font-weight: ${cfg.valueWeight} !important;
          font-variant-numeric: ${numVar} !important;
          ${cfg.customColors ? `color: ${cfg.valueColor} !important;` : ''}
        }
        ${colorCss}
      }
    `;
  }

  let _studioDraft = null;

  function escHtml(v) {
    return String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }

  function colorFieldHtml(key, label, val) {
    return '<div class="gl-ths-citem">'
      + '<span class="gl-ths-lbl">' + escHtml(label) + '</span>'
      + '<div class="gl-ths-cpair">'
      + '<input type="color" value="' + escHtml(val) + '" aria-label="' + escHtml(label) + '" oninput="glAppearanceSetColor(\'' + key + '\', this.value)">'
      + '<input type="text" maxlength="7" value="' + escHtml(val.toUpperCase()) + '" aria-label="' + escHtml(label) + ' Hex" onchange="glAppearanceSetColor(\'' + key + '\', this.value)">'
      + '</div></div>';
  }

  window.glBuildAppearanceStudioHtml = function () {
    _studioDraft = sanitizeAppearance(_studioDraft || getAppearanceConfig());
    const d = _studioDraft;
    const weightOpts = [
      [400, '400 · Normal (Light)'],
      [500, '500 · Medium'],
      [600, '600 · Semi-Bold (Rate Board)'],
      [700, '700 · Bold'],
      [800, '800 · Extra-Bold']
    ];
    const fontSelOpts = FONT_OPTIONS.map(f => '<option value="' + f.id + '" ' + (d.fontId === f.id ? 'selected' : '') + '>' + escHtml(f.label) + '</option>').join('');
    const mkWeightOpts = (cur) => weightOpts.map(([w, lbl]) => '<option value="' + w + '" ' + (Number(cur) === w ? 'selected' : '') + '>' + lbl + '</option>').join('');
    const presetBtns = Object.entries(THEME_PRESETS).map(([id, p]) => {
      const isAct = d.preset === id && (id !== 'rateboard' || !d.customColors || d.pageBg === p.pageBg);
      return '<button type="button" class="gl-ths-preset' + (isAct ? ' active' : '') + '" onclick="glAppearanceApplyPreset(\'' + id + '\')">'
        + '<span class="gl-ths-swatches"><i style="background:' + p.pageBg + '"></i><i style="background:' + p.labelColor + '"></i><i style="background:' + p.accentColor + '"></i></span>'
        + '<span>' + escHtml(p.name) + '</span></button>';
    }).join('');

    const curFont = (FONT_OPTIONS.find(f => f.id === d.fontId) || FONT_OPTIONS[0]).stack;
    const prevLblColor = d.customColors ? d.labelColor : '#7b5f24';
    const prevValColor = d.customColors ? d.valueColor : '#143d2b';
    const prevPageBg = d.customColors ? d.pageBg : '#f8f6f1';
    const prevCardBg = d.customColors ? d.cardBg : '#fffefa';
    const prevAccent = d.customColors ? d.accentColor : '#0f4c32';
    const prevBorder = d.customColors ? d.borderColor : '#e4ded0';

    return '<section class="panel gl-ths-wrap">'
      + '<style id="glThsScopedCss">'
      + '.gl-ths-wrap{display:grid;gap:14px}'
      + '.gl-ths-top{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;padding-bottom:10px;border-bottom:1px solid var(--line,#e4ded0)}'
      + '.gl-ths-top h3{margin:0;font-size:17px;font-weight:700}'
      + '.gl-ths-top p{margin:3px 0 0;font-size:12px;color:var(--muted,#627068)}'
      + '.gl-ths-acts{display:flex;flex-wrap:wrap;gap:8px;align-items:center}'
      + '.gl-ths-presets{display:flex;flex-wrap:wrap;gap:7px}'
      + '.gl-ths-preset{display:inline-flex;align-items:center;gap:7px;min-height:34px;padding:5px 11px;border-radius:9px;border:1px solid var(--line,#d8cfbe);background:var(--white,#fff);font-size:12px;font-weight:600;cursor:pointer}'
      + '.gl-ths-preset.active{border-color:#0f4c32;box-shadow:0 0 0 1.5px #0f4c32}'
      + '.gl-ths-swatches{display:inline-flex;gap:2px}.gl-ths-swatches i{width:11px;height:11px;border-radius:50%;border:1px solid rgba(0,0,0,.18);display:inline-block}'
      + '.gl-ths-preview{padding:12px;border-radius:11px;border:1px solid ' + prevBorder + ';background:' + prevPageBg + ';font-family:' + escHtml(curFont) + '}'
      + '.gl-ths-pgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:9px;align-items:center}'
      + '.gl-ths-pcard{padding:9px 11px;border-radius:9px;background:' + prevCardBg + ';border:1px solid ' + prevBorder + '}'
      + '.gl-ths-sec{padding:12px;border-radius:11px;border:1px solid var(--line,#e4ded0);background:var(--erp-soft,#f8f6f0);display:grid;gap:10px}'
      + '.gl-ths-sec h4{margin:0;font-size:13.5px;font-weight:700}'
      + '.gl-ths-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(205px,1fr));gap:10px}'
      + '.gl-ths-f{display:flex;flex-direction:column;gap:4px;min-width:0}'
      + '.gl-ths-lbl{font-size:11px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:var(--muted,#7b5f24)}'
      + '.gl-ths-range{display:flex;align-items:center;gap:8px}'
      + '.gl-ths-range input[type="range"]{flex:1;min-width:0;padding:0;height:6px;accent-color:#0f4c32}'
      + '.gl-ths-range b{min-width:44px;text-align:right;font-size:12.5px;font-variant-numeric:tabular-nums}'
      + '.gl-ths-cgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:9px}'
      + '.gl-ths-citem{display:flex;flex-direction:column;gap:4px;padding:7px 9px;border-radius:8px;background:var(--white,#fff);border:1px solid var(--line,#e4ded0)}'
      + '.gl-ths-cpair{display:flex;align-items:center;gap:6px}'
      + '.gl-ths-cpair input[type="color"]{width:36px!important;min-width:36px!important;height:30px!important;min-height:30px!important;padding:2px!important;border-radius:6px!important;border:1px solid var(--line,#c8c0b0)!important;cursor:pointer!important;background:#fff!important}'
      + '.gl-ths-cpair input[type="color"]::-webkit-color-swatch-wrapper{padding:0!important}'
      + '.gl-ths-cpair input[type="color"]::-webkit-color-swatch{border:0!important;border-radius:4px!important}'
      + '.gl-ths-cpair input[type="text"]{flex:1;min-width:0;height:30px;min-height:30px;padding:3px 7px;font-family:Consolas,monospace;font-size:12.5px;font-weight:600}'
      + '</style>'

      + '<div class="gl-ths-top">'
      + '<div><h3>🎨 Software Fonts, Sizes, Styles &amp; Colours</h3><p>Customize font family, text sizes, boldness, background colour &amp; accent colours across the entire Goldleaf ERP (Bills, Tags &amp; PDFs always print clean black-on-white).</p></div>'
      + '<div class="gl-ths-acts">'
      + '<button type="button" onclick="glAppearanceResetDefault()">↺ Reset Default</button>'
      + '<button type="button" class="primary" onclick="glAppearanceSaveShop()">💾 Save for Entire Software</button>'
      + '</div></div>'

      // 1-Click Theme Presets
      + '<div><div class="gl-ths-lbl" style="margin-bottom:6px">1 · Quick Theme Presets (1-Click)</div><div class="gl-ths-presets">' + presetBtns + '</div></div>'

      // Live Sample Preview Strip
      + '<div class="gl-ths-preview">'
      + '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap">'
      + '<span style="font-size:var(--gl-ui-label-size,' + d.labelSizePx + 'px);font-weight:var(--gl-ui-label-weight,' + d.labelWeight + ');text-transform:var(--gl-ui-label-case,' + d.labelCase + ');letter-spacing:.05em;color:' + prevLblColor + '">Live Software Preview · Sample Cards &amp; Controls</span>'
      + '<button type="button" style="min-height:30px;padding:4px 12px;border-radius:7px;border:0;background:' + prevAccent + ';color:#fff;font-size:12px;font-weight:600;font-family:' + escHtml(curFont) + '">✓ Primary Action</button>'
      + '</div>'
      + '<div class="gl-ths-pgrid">'
      + '<div class="gl-ths-pcard"><div style="font-size:var(--gl-ui-label-size,' + d.labelSizePx + 'px);font-weight:var(--gl-ui-label-weight,' + d.labelWeight + ');text-transform:var(--gl-ui-label-case,' + d.labelCase + ');letter-spacing:.05em;color:' + prevLblColor + '">22K Gold Rate</div><div style="font-size:var(--gl-ui-value-size,' + d.valueSizePx + 'px);font-weight:var(--gl-ui-value-weight,' + d.valueWeight + ');color:' + prevValColor + ';margin-top:2px;font-variant-numeric:' + (d.tabularNums ? 'tabular-nums' : 'normal') + '">₹ 11,550 / g</div></div>'
      + '<div class="gl-ths-pcard"><div style="font-size:var(--gl-ui-label-size,' + d.labelSizePx + 'px);font-weight:var(--gl-ui-label-weight,' + d.labelWeight + ');text-transform:var(--gl-ui-label-case,' + d.labelCase + ');letter-spacing:.05em;color:' + prevLblColor + '">Net Payable</div><div style="font-size:var(--gl-ui-value-size,' + d.valueSizePx + 'px);font-weight:var(--gl-ui-value-weight,' + d.valueWeight + ');color:' + (d.customColors ? d.positiveColor : '#059669') + ';margin-top:2px;font-variant-numeric:' + (d.tabularNums ? 'tabular-nums' : 'normal') + '">₹ 3,73,208.59</div></div>'
      + '<div class="gl-ths-pcard"><div style="font-size:var(--gl-ui-label-size,' + d.labelSizePx + 'px);font-weight:var(--gl-ui-label-weight,' + d.labelWeight + ');text-transform:var(--gl-ui-label-case,' + d.labelCase + ');letter-spacing:.05em;color:' + prevLblColor + '">Sample Input Field</div><input readonly value="Ananya Sharma · 98401 23456" style="margin-top:3px;width:100%;box-sizing:border-box;min-height:30px;height:30px;padding:3px 8px;font-size:var(--gl-ui-body-size,' + d.bodySizePx + 'px);font-weight:var(--gl-ui-body-weight,' + d.bodyWeight + ');color:' + prevValColor + ';background:' + prevCardBg + ';border:1px solid ' + prevBorder + ';border-radius:6px"></div>'
      + '</div></div>'

      // Section 2: Font Family, Sizes & Styles
      + '<div class="gl-ths-sec"><h4>2 · Font Family, Sizes &amp; Boldness Style</h4><div class="gl-ths-grid">'
      + '<label class="gl-ths-f"><span class="gl-ths-lbl">Software Font Family</span><select onchange="glAppearanceUpdate(\'fontId\', this.value, true)">' + fontSelOpts + '</select></label>'
      + '<label class="gl-ths-f"><span class="gl-ths-lbl">Overall Screen Zoom (%)</span><div class="gl-ths-range"><input type="range" min="85" max="125" step="1" value="' + d.uiZoomPct + '" oninput="glAppearanceUpdate(\'uiZoomPct\', this.value, false);this.nextElementSibling.textContent=this.value+\'%\'" onchange="glAppearanceUpdate(\'uiZoomPct\', this.value, true)"><b>' + d.uiZoomPct + '%</b></div></label>'
      + '<label class="gl-ths-f"><span class="gl-ths-lbl">Heading / Label Size (px)</span><div class="gl-ths-range"><input type="range" min="9.5" max="14" step="0.5" value="' + d.labelSizePx + '" oninput="glAppearanceUpdate(\'labelSizePx\', this.value, false);this.nextElementSibling.textContent=this.value+\'px\'" onchange="glAppearanceUpdate(\'labelSizePx\', this.value, true)"><b>' + d.labelSizePx + 'px</b></div></label>'
      + '<label class="gl-ths-f"><span class="gl-ths-lbl">Input &amp; Table Text Size (px)</span><div class="gl-ths-range"><input type="range" min="12" max="17" step="0.5" value="' + d.bodySizePx + '" oninput="glAppearanceUpdate(\'bodySizePx\', this.value, false);this.nextElementSibling.textContent=this.value+\'px\'" onchange="glAppearanceUpdate(\'bodySizePx\', this.value, true)"><b>' + d.bodySizePx + 'px</b></div></label>'
      + '<label class="gl-ths-f"><span class="gl-ths-lbl">Total / Card Value Size (px)</span><div class="gl-ths-range"><input type="range" min="14" max="24" step="0.5" value="' + d.valueSizePx + '" oninput="glAppearanceUpdate(\'valueSizePx\', this.value, false);this.nextElementSibling.textContent=this.value+\'px\'" onchange="glAppearanceUpdate(\'valueSizePx\', this.value, true)"><b>' + d.valueSizePx + 'px</b></div></label>'
      + '<label class="gl-ths-f"><span class="gl-ths-lbl">Page Title Size (px)</span><div class="gl-ths-range"><input type="range" min="16" max="26" step="1" value="' + d.headingSizePx + '" oninput="glAppearanceUpdate(\'headingSizePx\', this.value, false);this.nextElementSibling.textContent=this.value+\'px\'" onchange="glAppearanceUpdate(\'headingSizePx\', this.value, true)"><b>' + d.headingSizePx + 'px</b></div></label>'
      + '<label class="gl-ths-f"><span class="gl-ths-lbl">Heading / Label Boldness</span><select onchange="glAppearanceUpdate(\'labelWeight\', Number(this.value), true)">' + mkWeightOpts(d.labelWeight) + '</select></label>'
      + '<label class="gl-ths-f"><span class="gl-ths-lbl">Input &amp; Table Boldness</span><select onchange="glAppearanceUpdate(\'bodyWeight\', Number(this.value), true)">' + mkWeightOpts(d.bodyWeight) + '</select></label>'
      + '<label class="gl-ths-f"><span class="gl-ths-lbl">Amount / Value Boldness</span><select onchange="glAppearanceUpdate(\'valueWeight\', Number(this.value), true)">' + mkWeightOpts(d.valueWeight) + '</select></label>'
      + '<label class="gl-ths-f"><span class="gl-ths-lbl">Heading Letter Case</span><select onchange="glAppearanceUpdate(\'labelCase\', this.value, true)"><option value="uppercase" ' + (d.labelCase === 'uppercase' ? 'selected' : '') + '>UPPERCASE (Rate Board Style)</option><option value="none" ' + (d.labelCase === 'none' ? 'selected' : '') + '>Normal Case (As Typed)</option></select></label>'
      + '<label class="gl-ths-f"><span class="gl-ths-lbl">Number Alignment</span><select onchange="glAppearanceUpdate(\'tabularNums\', this.value===\'true\', true)"><option value="true" ' + (d.tabularNums ? 'selected' : '') + '>Tabular Aligned Digits (Recommended)</option><option value="false" ' + (!d.tabularNums ? 'selected' : '') + '>Standard Proportional Digits</option></select></label>'
      + '</div></div>'

      // Section 3: Custom Background & Software Colours
      + '<div class="gl-ths-sec">'
      + '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">'
      + '<h4>3 · Background &amp; Entire Software Colours</h4>'
      + '<label style="display:inline-flex;align-items:center;gap:7px;font-size:12.5px;font-weight:600;cursor:pointer"><input type="checkbox" ' + (d.customColors ? 'checked' : '') + ' onchange="glAppearanceUpdate(\'customColors\', this.checked, true)"> <span>Apply Custom Colours Software-Wide</span></label>'
      + '</div>'
      + '<div class="gl-ths-cgrid">'
      + colorFieldHtml('pageBg', 'Page Background', d.pageBg)
      + colorFieldHtml('cardBg', 'Card / Box Background', d.cardBg)
      + colorFieldHtml('sidebarBg', 'Left Menu Background', d.sidebarBg)
      + colorFieldHtml('topbarBg', 'Top Rate Bar Background', d.topbarBg)
      + colorFieldHtml('labelColor', 'Heading / Label Colour', d.labelColor)
      + colorFieldHtml('valueColor', 'Main Value / Text Colour', d.valueColor)
      + colorFieldHtml('accentColor', 'Primary Button / Accent', d.accentColor)
      + colorFieldHtml('positiveColor', 'Amount Highlight Colour', d.positiveColor)
      + colorFieldHtml('borderColor', 'Border / Grid Line Colour', d.borderColor)
      + '</div></div>'
      + '</section>';
  };

  window.glAppearanceUpdate = function (key, val, rerenderPanel) {
    const cur = sanitizeAppearance(_studioDraft || getAppearanceConfig());
    cur.enabled = true;
    cur[key] = val;
    _studioDraft = sanitizeAppearance(cur);
    persistAppearanceConfig(_studioDraft, false);
    if (rerenderPanel && typeof render === 'function') render();
  };

  window.glAppearanceSetColor = function (key, rawVal) {
    const hex = cleanHex(rawVal, '');
    if (!hex) return;
    const cur = sanitizeAppearance(_studioDraft || getAppearanceConfig());
    cur.enabled = true;
    cur.customColors = true;
    cur[key] = hex;
    _studioDraft = sanitizeAppearance(cur);
    persistAppearanceConfig(_studioDraft, false);
    if (typeof render === 'function') render();
  };

  window.glAppearanceApplyPreset = function (presetId) {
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
      labelColor: p.labelColor,
      valueColor: p.valueColor,
      accentColor: p.accentColor,
      positiveColor: p.positiveColor,
      borderColor: p.borderColor
    });
    _studioDraft = sanitizeAppearance(cur);
    persistAppearanceConfig(_studioDraft, true);
    if (typeof say === 'function') say('Applied theme preset: ' + p.name);
    if (typeof render === 'function') render();
  };

  window.glAppearanceSaveShop = function () {
    const cur = sanitizeAppearance(_studioDraft || getAppearanceConfig());
    cur.enabled = true;
    _studioDraft = persistAppearanceConfig(cur, true);
    if (typeof window.glRecordActivity === 'function') {
      try { window.glRecordActivity('Appearance & Theme Updated', 'Font: ' + cur.fontId + ' · Zoom: ' + cur.uiZoomPct + '% · Bg: ' + cur.pageBg); } catch (_) {}
    }
    if (typeof say === 'function') say('✓ Saved Fonts, Sizes & Colours across the entire software!');
    if (typeof render === 'function') render();
  };

  window.glAppearanceResetDefault = function () {
    const def = defaultAppearanceConfig();
    _studioDraft = persistAppearanceConfig(def, true);
    if (document.documentElement.getAttribute('data-theme') === 'dark') {
      document.documentElement.setAttribute('data-theme', 'light');
    }
    if (typeof say === 'function') say('Reset software fonts, sizes & colours to Goldleaf Default.');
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
