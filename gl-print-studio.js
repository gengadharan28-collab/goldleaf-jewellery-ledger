/* ============================================================================
   GOLDLEAF ERP — UNIFIED PRINT & FORMAT STUDIO HUB (Option 1 · v2.39.44)
   Combines Print PDF Defaults + Format Designer Presets into 1 clear 3-tab hub
   while keeping 100% of existing Tag & Bill Advanced Designers intact!
   ============================================================================ */
(function () {
  if (window.__glPrintStudioLoaded) return;
  window.__glPrintStudioLoaded = true;

  let studioTab = 'sales'; // 'sales' | 'est' | 'tag'

  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  const SALES_FORMATS = [
    { id: 'classic', name: 'A4 Classic', sub: 'Standard GST Tax Invoice' },
    { id: 'detailed', name: 'A4 Detailed', sub: 'Full Wt / Wst / MC / HSN' },
    { id: 'compact-a5-p', name: 'A5 Half Slip', sub: 'Compact Showroom Bill' },
    { id: 'thermal-80', name: '80mm Thermal POS', sub: '3-Inch Counter Receipt' },
    { id: 'thermal-58', name: '58mm Mini POS', sub: '2-Inch Compact Roll' }
  ];

  const EST_FORMATS = [
    { id: 'thermal-estimate-80', name: '80mm Thermal Estimate', sub: 'Fast 3-Inch Counter Slip', kind: 'est' },
    { id: 'thermal-estimate-58', name: '58mm Mini Estimate', sub: '2-Inch Bluetooth Roll', kind: 'est' },
    { id: 'compact-a5-p', name: 'A5 Chit Receipt', sub: 'Monthly Chit Slip', kind: 'chit' }
  ];

  function getRetailCfg() {
    try { return typeof window.pdfConfig === 'function' ? window.pdfConfig('retail') : {}; } catch (_) { return {}; }
  }

  function getActiveSalesTpl() {
    const c = getRetailCfg();
    if (c.billDesign && c.billDesign.docType !== 'estimate' && c.billDesign.paperFormat) return c.billDesign.paperFormat;
    return c.template || 'classic';
  }

  function getActiveEstTpl() {
    const c = getRetailCfg();
    return c.estimateTemplate || 'thermal-estimate-80';
  }

  function getActiveChitTpl() {
    const c = getRetailCfg();
    return c.chitTemplate || 'compact-a5-p';
  }

  function getTagPresets() {
    try {
      const dp = window.goldleafDirectPrint;
      if (dp && typeof dp.getSavedTagPresets === 'function') {
        const list = dp.getSavedTagPresets();
        if (Array.isArray(list) && list.length) return list;
      }
      const raw = JSON.parse(localStorage.getItem('goldleaf_tag_saved_presets_v1') || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch (_) { return []; }
  }

  function getActiveTagSummary() {
    try {
      const dp = window.goldleafDirectPrint;
      const cfg = (dp && typeof dp.getTagConfig === 'function') ? dp.getTagConfig() : (window._glTagDesignerDraft || {});
      const name = cfg.presetName || cfg.name || 'Custom Tag';
      const w = cfg.widthMm || 25, h = cfg.heightMm || 12.5, cols = cfg.columns || 2;
      return name + ' (' + w + '×' + h + 'mm · ' + cols + '-Up)';
    } catch (_) { return 'Tag / Barcode Layout'; }
  }

  function persistRetailCfgPatch(patch) {
    try {
      if (typeof db !== 'undefined' && db) {
        if (!db.pdfSettings) db.pdfSettings = {};
        const cur = getRetailCfg();
        const next = Object.assign({}, cur, patch, { updatedAt: new Date().toISOString() });
        db.pdfSettings.retail = next;
        try { if (typeof window.glWritePdfMirror === 'function') window.glWritePdfMirror('retail', next); } catch (_) {}
        try {
          const sid = String((typeof goldleafContext !== 'undefined' && goldleafContext?.shop_id) || 'local');
          localStorage.setItem('goldleaf_pdf_settings_v1:' + sid + ':retail', JSON.stringify(next));
        } catch (_) {}
        if (typeof save === 'function') save();
      }
    } catch (_) {}
  }

  window.glStudioSetTab = function (t) {
    studioTab = t;
    rerenderStudioHost();
  };

  window.glStudioSetSalesDefault = function (tplId) {
    const cur = getRetailCfg();
    const bd = Object.assign({}, cur.billDesign || {}, { docType: 'sales', paperFormat: tplId });
    persistRetailCfgPatch({ template: tplId, billDesign: bd });
    const f = SALES_FORMATS.find(x => x.id === tplId);
    if (typeof say === 'function') say('✓ Active Sales Bill Default set to: ' + (f ? f.name : tplId));
    rerenderStudioHost();
  };

  window.glStudioSetEstDefault = function (tplId, kind) {
    if (kind === 'chit') {
      persistRetailCfgPatch({ chitTemplate: tplId });
      if (typeof say === 'function') say('✓ Active Chit Receipt Default updated!');
    } else {
      persistRetailCfgPatch({ estimateTemplate: tplId });
      const f = EST_FORMATS.find(x => x.id === tplId);
      if (typeof say === 'function') say('✓ Active Estimation Default set to: ' + (f ? f.name : tplId));
    }
    rerenderStudioHost();
  };

  window.glStudioApplyTagPreset = function (idx) {
    try {
      const presets = getTagPresets();
      const p = presets[idx];
      if (!p) return;
      if (typeof window.glTagDesignerLoadPresetById === 'function' && p.id) {
        window.glTagDesignerLoadPresetById(p.id);
      } else if (window.goldleafDirectPrint && typeof window.goldleafDirectPrint.saveTagConfig === 'function' && p.config) {
        window.goldleafDirectPrint.saveTagConfig(p.config);
      }
      if (typeof say === 'function') say('✓ Active Tag Format set to: ' + (p.name || 'Preset'));
      rerenderStudioHost();
    } catch (_) {}
  };

  window.glStudioJumpAdvanced = function (mode) {
    try {
      if (mode === 'tag') {
        const tagTab = document.querySelector('[onclick*="glFormatDesignerSetTab(\'tag\')"], [data-fd-tab="tag"]');
        if (tagTab) tagTab.click();
      } else {
        const billTab = document.querySelector('[onclick*="glFormatDesignerSetTab(\'bill\')"], [data-fd-tab="bill"]');
        if (billTab) billTab.click();
      }
      const target = document.getElementById('glTagPreviewCanvas') || document.querySelector('.gl-td-shell, .gl-bd-shell');
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (_) {}
  };

  function buildStudioHtml() {
    const actSalesId = getActiveSalesTpl();
    const actEstId = getActiveEstTpl();
    const actChitId = getActiveChitTpl();
    const salesObj = SALES_FORMATS.find(x => x.id === actSalesId) || { name: actSalesId };
    const estObj = EST_FORMATS.find(x => x.id === actEstId) || { name: actEstId };
    const tagSum = getActiveTagSummary();
    const presets = getTagPresets();

    const tabBtn = (id, lbl) => '<button type="button" onclick="glStudioSetTab(\'' + id + '\')" style="padding:6px 13px;border-radius:999px;border:1.5px solid ' + (studioTab === id ? '#0f4c32;background:linear-gradient(135deg,#0f4c32,#146342);color:#fff' : '#d6cfc0;background:#fff;color:#475569') + ';font-size:11.5px;font-weight:750;cursor:pointer">' + lbl + '</button>';

    let bodyHtml = '';
    if (studioTab === 'sales') {
      bodyHtml = '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:7px">'
        + SALES_FORMATS.map(f => {
            const isAct = f.id === actSalesId;
            return '<div onclick="glStudioSetSalesDefault(\'' + f.id + '\')" style="position:relative;cursor:pointer;padding:9px 10px;border-radius:10px;border:1.5px solid ' + (isAct ? '#0f4c32;background:#ecfdf5' : '#e4ddd0;background:#faf9f5') + '">'
              + (isAct ? '<span style="position:absolute;top:5px;right:6px;font-size:9px;font-weight:800;padding:1px 6px;border-radius:999px;background:#0f4c32;color:#fff">ACTIVE</span>' : '')
              + '<b style="display:block;font-size:12px;color:#0f4c32">' + esc(f.name) + '</b>'
              + '<small style="font-size:10.5px;color:#64748b">' + esc(f.sub) + '</small></div>';
          }).join('')
        + '</div>'
        + '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px"><small style="color:#64748b">Click any card to instantly set as your active Sales Bill PDF &amp; Print format.</small>'
        + '<button type="button" onclick="glStudioJumpAdvanced(\'bill\')" style="padding:5px 11px;border-radius:8px;border:1px solid #d4af37;background:#fffdf2;color:#92400e;font-size:11px;font-weight:750;cursor:pointer">🎨 Customize in Advanced Bill Designer ↓</button></div>';
    } else if (studioTab === 'est') {
      bodyHtml = '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:7px">'
        + EST_FORMATS.map(f => {
            const isAct = (f.kind === 'chit') ? (f.id === actChitId) : (f.id === actEstId);
            return '<div onclick="glStudioSetEstDefault(\'' + f.id + '\',\'' + f.kind + '\')" style="position:relative;cursor:pointer;padding:9px 10px;border-radius:10px;border:1.5px solid ' + (isAct ? '#0f4c32;background:#ecfdf5' : '#e4ddd0;background:#faf9f5') + '">'
              + (isAct ? '<span style="position:absolute;top:5px;right:6px;font-size:9px;font-weight:800;padding:1px 6px;border-radius:999px;background:#0f4c32;color:#fff">ACTIVE</span>' : '')
              + '<b style="display:block;font-size:12px;color:#0f4c32">' + esc(f.name) + '</b>'
              + '<small style="font-size:10.5px;color:#64748b">' + esc(f.sub) + '</small></div>';
          }).join('')
        + '</div>'
        + '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px"><small style="color:#64748b">Click any card to set as active Estimation / Chit format.</small>'
        + '<button type="button" onclick="glStudioJumpAdvanced(\'bill\')" style="padding:5px 11px;border-radius:8px;border:1px solid #d4af37;background:#fffdf2;color:#92400e;font-size:11px;font-weight:750;cursor:pointer">🎨 Customize in Advanced Designer ↓</button></div>';
    } else {
      bodyHtml = (presets.length
        ? '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(155px,1fr));gap:7px">'
          + presets.map((p, idx) => '<div onclick="glStudioApplyTagPreset(' + idx + ')" style="cursor:pointer;padding:9px 10px;border-radius:10px;border:1.5px solid #e4ddd0;background:#faf9f5"><b style="display:block;font-size:12px;color:#0f4c32">⭐ ' + esc(p.name || ('Preset ' + (idx + 1))) + '</b><small style="font-size:10.5px;color:#64748b">' + esc((p.config?.widthMm || 25) + '×' + (p.config?.heightMm || 12.5) + 'mm · ' + (p.config?.columns || 2) + '-Up') + '</small></div>').join('')
          + '</div>'
        : '<div style="font-size:11.5px;color:#64748b;padding:6px 0">Your active tag layout: <b>' + esc(tagSum) + '</b>. Save named presets inside the Tag Designer below to switch in 1 click here!</div>')
        + '<div style="display:flex;justify-content:flex-end"><button type="button" onclick="glStudioJumpAdvanced(\'tag\')" style="padding:5px 11px;border-radius:8px;border:1px solid #d4af37;background:#fffdf2;color:#92400e;font-size:11px;font-weight:750;cursor:pointer">🎨 Open Full Tag Drag &amp; Drop Designer ↓</button></div>';
    }

    return '<section id="glUnifiedPrintStudioHub" class="panel" style="margin:0 0 12px;padding:13px;border:1.5px solid #0f4c32;border-radius:13px;background:#ffffff;display:grid;gap:10px;box-shadow:0 3px 12px rgba(15,76,50,.07)">'
      + '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">'
      + '<div><h2 style="margin:0;color:#0f4c32;font-size:15px">✨ Unified Print &amp; Format Studio (Quick Defaults Hub)</h2>'
      + '<small style="color:#64748b">1-Click Active Defaults for Sales Bill, Estimation &amp; Tag Labels · Full Advanced Designer stays below</small></div>'
      + '<div style="display:flex;gap:5px;flex-wrap:wrap">' + tabBtn('sales', '🧾 Sales Bill') + tabBtn('est', '📋 Estimation / Chit') + tabBtn('tag', '🏷️ Tag / Barcode') + '</div></div>'
      + '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(195px,1fr));gap:7px">'
      + '<div onclick="glStudioSetTab(\'sales\')" style="cursor:pointer;padding:7px 10px;border-radius:9px;border:1px solid #d7e6dc;border-left:3.5px solid #0f4c32;background:#f4fbf6;display:flex;justify-content:space-between;align-items:center"><div><small style="font-size:9.5px;color:#64748b;font-weight:700">SALES BILL</small><div style="font-size:12px;font-weight:800;color:#0f4c32">' + esc(salesObj.name) + '</div></div><span style="font-size:9.5px;background:#dcfce7;color:#166534;padding:2px 6px;border-radius:999px;font-weight:800">✓ Active</span></div>'
      + '<div onclick="glStudioSetTab(\'est\')" style="cursor:pointer;padding:7px 10px;border-radius:9px;border:1px solid #d7e6dc;border-left:3.5px solid #0f4c32;background:#f4fbf6;display:flex;justify-content:space-between;align-items:center"><div><small style="font-size:9.5px;color:#64748b;font-weight:700">ESTIMATION</small><div style="font-size:12px;font-weight:800;color:#0f4c32">' + esc(estObj.name) + '</div></div><span style="font-size:9.5px;background:#dcfce7;color:#166534;padding:2px 6px;border-radius:999px;font-weight:800">✓ Active</span></div>'
      + '<div onclick="glStudioSetTab(\'tag\')" style="cursor:pointer;padding:7px 10px;border-radius:9px;border:1px solid #d7e6dc;border-left:3.5px solid #0f4c32;background:#f4fbf6;display:flex;justify-content:space-between;align-items:center"><div><small style="font-size:9.5px;color:#64748b;font-weight:700">TAG / BARCODE</small><div style="font-size:12px;font-weight:800;color:#0f4c32">' + esc(tagSum) + '</div></div><span style="font-size:9.5px;background:#dcfce7;color:#166534;padding:2px 6px;border-radius:999px;font-weight:800">✓ Active</span></div>'
      + '</div>'
      + bodyHtml
      + '</section>';
  }

  function rerenderStudioHost() {
    const existing = document.getElementById('glUnifiedPrintStudioHub');
    if (!existing) return;
    const tmp = document.createElement('div');
    tmp.innerHTML = buildStudioHtml();
    existing.replaceWith(tmp.firstElementChild);
  }

  function injectStudioIfPrintPage() {
    try {
      const appEl = document.getElementById('app');
      if (!appEl || document.getElementById('glUnifiedPrintStudioHub')) return;
      const designerRoot = appEl.querySelector('.gl-td-shell, .gl-bd-shell, #glTagPreviewCanvas, .pdf-choice');
      if (!designerRoot) return;
      const container = designerRoot.closest('section.panel') || designerRoot.parentElement;
      if (!container || !container.parentElement) return;
      const tmp = document.createElement('div');
      tmp.innerHTML = buildStudioHtml();
      container.parentElement.insertBefore(tmp.firstElementChild, container);
    } catch (_) {}
  }

  const hookRender = () => {
    if (typeof window.render !== 'function' || window.__glPrintStudioHooked) return;
    window.__glPrintStudioHooked = true;
    const orig = window.render;
    window.render = function () {
      const out = orig.apply(this, arguments);
      setTimeout(injectStudioIfPrintPage, 80);
      return out;
    };
  };

  hookRender();
  window.addEventListener('DOMContentLoaded', () => { hookRender(); setTimeout(injectStudioIfPrintPage, 400); });
  setInterval(injectStudioIfPrintPage, 1500);
})();
