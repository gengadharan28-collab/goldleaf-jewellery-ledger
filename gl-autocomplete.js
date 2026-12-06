// Goldleaf Universal Advanced Live Autocomplete Engine (v2.32.0)
// Replaces all native browser <datalist> black popups across the entire software
// and powers rich live search for Tags, Products, Lots, Suppliers, Counters, Parties & Ledgers.
(function () {
  if (window.__glAutocompleteInstalled) return;
  window.__glAutocompleteInstalled = true;

  const esc = s => String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const num = v => { const x = Number(v); return Number.isFinite(x) ? x : 0; };
  const fmtWt = v => num(v).toFixed(3);
  const fmtMoney = v => '₹' + Math.round(num(v)).toLocaleString('en-IN');

  const PRODUCT_LIST_IDS = new Set(['rcQuoteProdList', 'rcProductNames', 'rbReturnProdList', 'rvProdDl']);
  const TAG_LIST_IDS = new Set(['rcQuoteTagDatalist', 'rvBtTags']);
  const LOT_LIST_IDS = new Set(['rvLotEntries']);

  const POPOVER_ID = 'glAcPopover';
  let activeInput = null;
  let activeKind = null;
  let activeItems = [];
  let activeIndex = -1;
  let pointerStartY = 0;

  function injectStyles() {
    if (document.getElementById('glAcStyles')) return;
    const st = document.createElement('style');
    st.id = 'glAcStyles';
    st.textContent = `
      #${POPOVER_ID} {
        position: fixed;
        z-index: 2147483640;
        background: var(--white, #ffffff);
        color: var(--ink, #13251c);
        border: 1px solid var(--line, #dcd5c5);
        border-radius: 11px;
        box-shadow: 0 14px 36px rgba(15, 46, 32, 0.18), 0 2px 6px rgba(15, 46, 32, 0.06);
        overflow: hidden;
        display: flex;
        flex-direction: column;
        font-family: inherit;
        box-sizing: border-box;
        animation: glAcIn 110ms cubic-bezier(0.22, 1, 0.36, 1) both;
      }
      #${POPOVER_ID}[hidden] { display: none !important; }
      html[data-theme="dark"] #${POPOVER_ID} {
        background: #14231c;
        color: #eef5f0;
        border-color: rgba(255, 255, 255, 0.14);
        box-shadow: 0 18px 42px rgba(0, 0, 0, 0.56);
      }
      @keyframes glAcIn {
        from { opacity: 0; transform: translateY(-4px) scale(0.99); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }
      .gl-ac-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 6px 10px;
        background: var(--erp-soft, #f7f4ec);
        border-bottom: 1px solid var(--line, #e6dfd0);
        font-size: 11px;
        font-weight: 700;
        color: var(--muted, #5c6c63);
        flex-shrink: 0;
        letter-spacing: 0.01em;
      }
      html[data-theme="dark"] .gl-ac-head {
        background: #0f1b15;
        border-color: rgba(255, 255, 255, 0.09);
        color: #9cb4a6;
      }
      .gl-ac-head-l { display: inline-flex; align-items: center; gap: 6px; min-width: 0; }
      .gl-ac-cnt {
        display: inline-flex; align-items: center; padding: 1px 6px; border-radius: 999px;
        background: rgba(15, 76, 50, 0.1); color: #0f4c32; font-size: 10.5px; font-weight: 700;
      }
      html[data-theme="dark"] .gl-ac-cnt { background: rgba(16, 185, 129, 0.18); color: #6ee7b7; }
      .gl-ac-kbd { font-size: 10px; opacity: 0.72; font-weight: 600; white-space: nowrap; }
      @media (max-width: 640px) { .gl-ac-kbd { display: none; } }
      .gl-ac-list {
        overflow-y: auto;
        overflow-x: hidden;
        padding: 4px;
        flex: 1 1 auto;
        overscroll-behavior: contain;
        -webkit-overflow-scrolling: touch;
      }
      .gl-ac-opt {
        display: flex;
        flex-direction: column;
        gap: 3px;
        width: 100%;
        text-align: left;
        padding: 7px 9px;
        margin: 0;
        border: 0;
        border-left: 3px solid transparent;
        border-radius: 7px;
        background: transparent;
        color: inherit;
        cursor: pointer;
        font: inherit;
        box-sizing: border-box;
        transition: background-color 90ms ease, border-color 90ms ease;
      }
      .gl-ac-opt + .gl-ac-opt { margin-top: 1px; }
      .gl-ac-opt:hover,
      .gl-ac-opt.is-active {
        background: var(--erp-soft, #eef5f0);
        border-left-color: #0f4c32;
      }
      html[data-theme="dark"] .gl-ac-opt:hover,
      html[data-theme="dark"] .gl-ac-opt.is-active {
        background: rgba(16, 185, 129, 0.15);
        border-left-color: #34d399;
      }
      .gl-ac-opt.is-muted { opacity: 0.68; }
      .gl-ac-row1 {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        min-width: 0;
        width: 100%;
      }
      .gl-ac-main {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
        flex: 1 1 auto;
      }
      .gl-ac-code {
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        font-size: 11.5px;
        font-weight: 800;
        padding: 1.5px 6px;
        border-radius: 5px;
        background: rgba(15, 76, 50, 0.11);
        color: #0f4c32;
        white-space: nowrap;
        flex-shrink: 0;
      }
      html[data-theme="dark"] .gl-ac-code { background: rgba(52, 211, 153, 0.18); color: #6ee7b7; }
      .gl-ac-title {
        font-size: 12.8px;
        font-weight: 700;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        min-width: 0;
      }
      .gl-ac-badges {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        flex-shrink: 0;
      }
      .gl-ac-pill {
        font-size: 10px;
        font-weight: 700;
        padding: 1.5px 6px;
        border-radius: 999px;
        white-space: nowrap;
        line-height: 1.35;
      }
      .gl-ac-pill.gold { background: #fef3c7; color: #92400e; }
      .gl-ac-pill.silver { background: #e2e8f0; color: #334155; }
      .gl-ac-pill.plat { background: #e0f2fe; color: #075985; }
      .gl-ac-pill.stock { background: #dcfce7; color: #166534; }
      .gl-ac-pill.sold { background: #fee2e2; color: #991b1b; }
      .gl-ac-pill.warn { background: #ffedd5; color: #9a3412; }
      .gl-ac-pill.grp { background: rgba(15, 76, 50, 0.08); color: #1f4f3b; }
      html[data-theme="dark"] .gl-ac-pill.gold { background: rgba(217, 119, 6, 0.25); color: #fcd34d; }
      html[data-theme="dark"] .gl-ac-pill.silver { background: rgba(148, 163, 184, 0.22); color: #cbd5e1; }
      html[data-theme="dark"] .gl-ac-pill.plat { background: rgba(56, 189, 248, 0.2); color: #7dd3fc; }
      html[data-theme="dark"] .gl-ac-pill.stock { background: rgba(22, 163, 74, 0.24); color: #86efac; }
      html[data-theme="dark"] .gl-ac-pill.sold { background: rgba(220, 38, 38, 0.24); color: #fca5a5; }
      html[data-theme="dark"] .gl-ac-pill.warn { background: rgba(234, 88, 12, 0.25); color: #fdba74; }
      html[data-theme="dark"] .gl-ac-pill.grp { background: rgba(255, 255, 255, 0.09); color: #c7d9ce; }
      .gl-ac-row2 {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        font-size: 11.2px;
        color: var(--muted, #5c6c63);
        line-height: 1.3;
        min-width: 0;
      }
      html[data-theme="dark"] .gl-ac-row2 { color: #9cb4a6; }
      .gl-ac-meta {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        min-width: 0;
        flex: 1 1 auto;
      }
      .gl-ac-price {
        font-weight: 800;
        color: #0f4c32;
        white-space: nowrap;
        flex-shrink: 0;
        font-size: 11.5px;
      }
      html[data-theme="dark"] .gl-ac-price { color: #6ee7b7; }
      .gl-ac-dot {
        width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; display: inline-block;
      }
      .gl-ac-hl {
        background: #fef08a;
        color: #13251c;
        border-radius: 2px;
        padding: 0 1px;
        font-weight: 800;
      }
      html[data-theme="dark"] .gl-ac-hl {
        background: rgba(212, 175, 55, 0.38);
        color: #ffffff;
      }
      .gl-ac-empty {
        padding: 14px 12px;
        text-align: center;
        font-size: 12px;
        color: var(--muted, #627068);
      }
      html[data-theme="dark"] .gl-ac-empty { color: #9cb4a6; }
    `;
    document.head.appendChild(st);
  }

  function highlight(text, tokens) {
    const raw = String(text ?? '');
    if (!raw || !tokens || !tokens.length) return esc(raw);
    const escapedTokens = tokens
      .map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .filter(Boolean);
    if (!escapedTokens.length) return esc(raw);
    try {
      const re = new RegExp('(' + escapedTokens.join('|') + ')', 'gi');
      return raw.split(re).map((part, idx) => (idx % 2 === 1 ? '<mark class="gl-ac-hl">' + esc(part) + '</mark>' : esc(part))).join('');
    } catch (_) {
      return esc(raw);
    }
  }

  function getBranchDocs(kind) {
    try {
      if (typeof window.rcDocs === 'function') return window.rcDocs(kind) || [];
      if (typeof db !== 'undefined' && Array.isArray(db.retailDocuments)) {
        const list = db.retailDocuments.filter(d => d && (d.kind === kind || d.type === kind));
        return typeof window.glFilterByBranch === 'function' ? window.glFilterByBranch(list, kind) : list;
      }
    } catch (_) {}
    return [];
  }

  function isExcludedInput(el) {
    if (!el || el.tagName !== 'INPUT') return true;
    if (el.disabled || el.readOnly) return true;
    const t = String(el.type || 'text').toLowerCase();
    if (!['text', 'search', ''].includes(t)) return true;
    if (el.id === 'rcQuoteCustInput' || el.id === 'rcTagCode' || el.id === 'erpNavSearch') return true;
    if (el.hasAttribute('data-gl-no-ac')) return true;
    // Exclude Tag Creation / Edit form's own brand-new Tag Code field
    if (el.name === 'tagCode' && el.closest('form[onsubmit*="rcSaveTag"], #rcTagBatchForm')) return true;
    return false;
  }

  function upgradeInput(el) {
    if (!el || el.tagName !== 'INPUT') return;
    if (isExcludedInput(el)) return;
    const listAttr = el.getAttribute('list');
    if (listAttr) {
      el.dataset.glList = listAttr;
      el.removeAttribute('list');
      el.setAttribute('autocomplete', 'off');
    }
  }

  window.glAcUpgradeInputs = function (root) {
    try {
      (root || document).querySelectorAll('input[list]').forEach(upgradeInput);
    } catch (_) {}
  };

  function classifyInput(el) {
    if (isExcludedInput(el)) return null;
    upgradeInput(el);
    const listId = el.dataset.glList || el.getAttribute('list') || '';
    const onchangeAttr = String(el.getAttribute('onchange') || '');

    // Tag lookup inputs across the entire software
    if (el.id === 'rcQuoteTagInput') {
      return { kind: 'tag', listId, autoLoadQuote: true, multi: false, preferSold: false };
    }
    if (el.dataset.q === 'tagCode' || el.dataset.item === 'tagCode') {
      return { kind: 'tag', listId, autoLoadQuote: false, multi: false, preferSold: false };
    }
    if (el.name === 'tagCodes' || listId === 'rvBtTags') {
      return { kind: 'tag', listId, autoLoadQuote: false, multi: true, preferSold: false };
    }
    if (el.name === 'tagCode' && onchangeAttr.includes('rbReturnSoldTagPicked')) {
      return { kind: 'tag', listId, autoLoadQuote: false, multi: false, preferSold: true };
    }
    if (TAG_LIST_IDS.has(listId)) {
      return { kind: 'tag', listId, autoLoadQuote: false, multi: false, preferSold: false };
    }

    // Product lookup inputs
    if (PRODUCT_LIST_IDS.has(listId) || el.name === 'mProduct' || el.dataset.q === 'product') {
      return { kind: 'product', listId };
    }

    // Lot Entry lookup
    if (LOT_LIST_IDS.has(listId)) {
      return { kind: 'lot', listId };
    }

    // Any other <input list="..."> across the entire software
    if (listId && document.getElementById(listId)) {
      return { kind: 'datalist', listId };
    }
    return null;
  }

  function activeQueryToken(el, cfg) {
    const raw = String(el?.value || '');
    if (!cfg?.multi) return raw.trim();
    const parts = raw.split(',');
    return String(parts[parts.length - 1] || '').trim();
  }

  function estimateTagPrice(tag, prodMap) {
    const p = prodMap.get(String(tag.product || '').toLowerCase());
    const metal = tag.metalType || p?.metalType || (/silver/i.test(String(tag.product || '') + ' ' + String(tag.group || '')) ? 'Silver' : 'Gold');
    const purity = num(tag.purity || p?.purity || (metal === 'Silver' ? 92.5 : 91.6));
    const net = num(tag.netWeight ?? Math.max(0, num(tag.grossWeight) - num(tag.lessWeight)));
    let rate = num(tag.rate);
    if (rate <= 0 && typeof window.rcRateForMetal === 'function') {
      try { rate = num(window.rcRateForMetal(metal, purity, p?.rateType, p?.manualRate)); } catch (_) {}
    }
    if (num(tag.totalAmount) > 0) return num(tag.totalAmount);
    if (rate <= 0 || net <= 0) return 0;
    const wst = num(tag.wastage ?? p?.wastage ?? 0);
    const wstMode = String(tag.wastageMode || p?.wastageMode || 'percent').toLowerCase();
    const effWt = ['g', 'gm', 'gram', 'grams'].includes(wstMode) ? (net + wst) : (net * (1 + wst / 100));
    const mcRate = num(tag.makingRate ?? p?.makingRate ?? 0);
    const mcMode = String(tag.makingMode || p?.makingMode || 'piece').toLowerCase();
    const pcs = Math.max(1, num(tag.pieces || 1));
    const mc = mcMode === 'gram' ? (mcRate * net) : mcMode === 'percent' ? (effWt * rate * mcRate / 100) : mcMode === 'fixed' ? mcRate : (mcRate * pcs);
    return effWt * rate + mc + num(tag.stoneCharge || tag.stoneAmount || 0);
  }

  function metalMeta(metalRaw, purityRaw, prodName) {
    const hint = (String(metalRaw || '') + ' ' + String(prodName || '')).toLowerCase();
    const isSilver = hint.includes('silver');
    const isPlat = hint.includes('plat');
    const p = num(purityRaw);
    if (isSilver) return { cls: 'silver', dot: '#64748b', label: p > 0 ? ('Silver ' + p + '%') : 'Silver' };
    if (isPlat) return { cls: 'plat', dot: '#0284c7', label: p > 0 ? ('Pt ' + p + '%') : 'Platinum' };
    const karat = p >= 99 ? '24K' : p >= 90 ? '22K' : p >= 74 ? '18K' : p >= 57 ? '14K' : (p > 0 && p <= 24 ? p + 'K' : '22K');
    return { cls: 'gold', dot: '#c5941c', label: karat };
  }

  window.glAcSearchTags = function (query, opts = {}) {
    const tags = getBranchDocs('retail-tagging').filter(t => t && t.tagCode);
    const prods = getBranchDocs('retail-product');
    const prodMap = new Map(prods.map(p => [String(p.name || '').toLowerCase(), p]));
    const q = String(query || '').trim().toLowerCase();
    const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
    const preferSold = !!opts.preferSold;
    const excludeCodes = new Set((opts.excludeCodes || []).map(c => String(c || '').toLowerCase()));

    const scored = [];
    for (const t of tags) {
      const code = String(t.tagCode || '');
      const codeL = code.toLowerCase();
      if (excludeCodes.has(codeL)) continue;
      const status = String(t.status || 'In stock');
      const isInStock = status.toLowerCase() === 'in stock' || (status.toLowerCase() === 'partially sold' && Number(t.netWeight ?? t.grossWeight) > 0.0005);
      const isSold = status.toLowerCase() === 'sold' || status.toLowerCase() === 'partially sold';

      // When query is empty: show only In stock (or Sold for Sales Return)
      if (!tokens.length) {
        if (preferSold ? !isSold : !isInStock) continue;
      }

      const hay = [
        code, t.product, t.group, t.model, t.huid,
        t.counter, t.tray, t.location, t.lotEntry,
        t.metalType, t.soldBillNo,
        fmtWt(t.grossWeight), fmtWt(t.netWeight)
      ].filter(Boolean).join(' ').toLowerCase();

      if (tokens.length && !tokens.every(tok => hay.includes(tok))) continue;

      let score = 0;
      if (preferSold ? isSold : isInStock) score += 200;
      else if (isInStock) score += 80;
      if (q) {
        if (codeL === q) score += 500;
        else if (codeL.startsWith(q)) score += 320;
        else if (codeL.includes(q)) score += 210;
        else if (String(t.huid || '').toLowerCase().startsWith(q)) score += 190;
        else if (String(t.product || '').toLowerCase().startsWith(q)) score += 160;
        else score += 90;
      }

      const mm = metalMeta(t.metalType, t.purity, t.product);
      const gross = num(t.grossWeight);
      const net = num(t.netWeight ?? Math.max(0, gross - num(t.lessWeight)));
      const estAmt = estimateTagPrice(t, prodMap);

      scored.push({
        value: code,
        score,
        tag: t,
        code,
        product: String(t.product || 'Jewellery'),
        group: String(t.group || ''),
        huid: String(t.huid || ''),
        counter: [t.counter, t.tray, t.location].filter(Boolean).join(' · '),
        gross,
        net,
        pcs: Math.max(1, num(t.pieces || 1)),
        status,
        isInStock,
        isSold,
        soldBillNo: String(t.soldBillNo || ''),
        metal: mm,
        estAmt
      });
    }

    scored.sort((a, b) => b.score - a.score || a.code.localeCompare(b.code));
    return { items: scored.slice(0, 40), total: scored.length, tokens };
  };

  window.glAcSearchProducts = function (query, listId) {
    const prods = getBranchDocs('retail-product');
    const tags = getBranchDocs('retail-tagging').filter(t => t && String(t.status || 'In stock').toLowerCase() === 'in stock');
    const stockStats = new Map();
    for (const t of tags) {
      const k = String(t.product || '').trim().toLowerCase();
      if (!k) continue;
      const cur = stockStats.get(k) || { count: 0, wt: 0 };
      cur.count += 1;
      cur.wt += num(t.netWeight ?? t.grossWeight);
      stockStats.set(k, cur);
    }

    const byName = new Map();
    for (const p of prods) {
      const name = String(p?.name || '').trim();
      if (!name) continue;
      byName.set(name.toLowerCase(), {
        value: name,
        name,
        group: String(p.group || ''),
        metalType: String(p.metalType || ''),
        purity: num(p.purity || 0),
        wastage: num(p.wastage || 0),
        wastageMode: String(p.wastageMode || 'percent'),
        makingRate: num(p.makingRate || 0),
        makingMode: String(p.makingMode || 'piece'),
        hsn: String(p.hsn || p.hsnCode || '')
      });
    }

    // Merge any additional options from the linked <datalist>
    if (listId) {
      const dl = document.getElementById(listId);
      if (dl) {
        dl.querySelectorAll('option').forEach(opt => {
          const val = String(opt.value || opt.textContent || '').trim();
          if (!val) return;
          const k = val.toLowerCase();
          if (!byName.has(k)) {
            byName.set(k, { value: val, name: val, group: '', metalType: '', purity: 0, wastage: 0, wastageMode: 'percent', makingRate: 0, makingMode: 'piece', hsn: '' });
          }
        });
      }
    }

    const q = String(query || '').trim().toLowerCase();
    const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
    const scored = [];
    for (const [k, p] of byName.entries()) {
      const hay = [p.name, p.group, p.metalType, p.hsn].filter(Boolean).join(' ').toLowerCase();
      if (tokens.length && !tokens.every(tok => hay.includes(tok))) continue;
      let score = 0;
      const st = stockStats.get(k) || { count: 0, wt: 0 };
      if (st.count > 0) score += 60;
      if (q) {
        if (k === q) score += 400;
        else if (k.startsWith(q)) score += 260;
        else if (k.includes(q)) score += 160;
        else score += 80;
      }
      scored.push({
        ...p,
        score,
        stockCount: st.count,
        stockWt: st.wt,
        metal: metalMeta(p.metalType, p.purity, p.name)
      });
    }
    scored.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
    return { items: scored.slice(0, 40), total: scored.length, tokens };
  };

  function searchLots(query, listId) {
    const lots = getBranchDocs('retail-lot');
    const tags = getBranchDocs('retail-tagging');
    const usedWt = new Map();
    for (const t of tags) {
      const k = String(t.lotEntry || '').trim().toLowerCase();
      if (k) usedWt.set(k, (usedWt.get(k) || 0) + num(t.grossWeight));
    }
    const q = String(query || '').trim().toLowerCase();
    const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
    const byNo = new Map();
    for (const l of lots) {
      const no = String(l.entryNo || l.lotNo || l.documentNo || '').trim();
      if (!no) continue;
      const gross = num(l.grossWeight || l.weight || l.totalWeight);
      const rem = Math.max(0, gross - (usedWt.get(no.toLowerCase()) || 0));
      byNo.set(no.toLowerCase(), {
        value: no,
        no,
        supplier: String(l.ledgerName || l.supplier || ''),
        product: String(l.product || l.metalType || l.ornament || 'Gold'),
        date: String(l.date || l.createdAt || '').slice(0, 10),
        gross,
        rem,
        pcs: num(l.pieces || l.qty || 0)
      });
    }
    if (listId) {
      const dl = document.getElementById(listId);
      dl?.querySelectorAll('option').forEach(opt => {
        const val = String(opt.value || opt.textContent || '').trim();
        if (val && !byNo.has(val.toLowerCase())) {
          byNo.set(val.toLowerCase(), { value: val, no: val, supplier: String(opt.textContent || '').trim() !== val ? String(opt.textContent || '').trim() : '', product: '', date: '', gross: 0, rem: 0, pcs: 0 });
        }
      });
    }
    const items = [];
    for (const lot of byNo.values()) {
      const hay = [lot.no, lot.supplier, lot.product, lot.date].join(' ').toLowerCase();
      if (tokens.length && !tokens.every(tok => hay.includes(tok))) continue;
      items.push(lot);
    }
    items.sort((a, b) => (b.rem > 0 ? 1 : 0) - (a.rem > 0 ? 1 : 0) || String(b.date).localeCompare(String(a.date)));
    return { items: items.slice(0, 35), total: items.length, tokens };
  }

  function searchDatalist(query, listId) {
    const dl = listId ? document.getElementById(listId) : null;
    const raw = [];
    const seen = new Set();
    if (dl) {
      dl.querySelectorAll('option').forEach(opt => {
        const val = String(opt.value || opt.textContent || '').trim();
        if (!val) return;
        const k = val.toLowerCase();
        if (seen.has(k)) return;
        seen.add(k);
        const label = String(opt.label || opt.textContent || '').trim();
        raw.push({ value: val, sub: label && label !== val ? label : '' });
      });
    }
    const q = String(query || '').trim().toLowerCase();
    const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
    const matched = raw.filter(it => !tokens.length || tokens.every(tok => (it.value + ' ' + it.sub).toLowerCase().includes(tok)));
    matched.sort((a, b) => {
      if (!q) return 0;
      const aS = a.value.toLowerCase().startsWith(q) ? 1 : 0;
      const bS = b.value.toLowerCase().startsWith(q) ? 1 : 0;
      return bS - aS || a.value.localeCompare(b.value);
    });
    return { items: matched.slice(0, 40), total: matched.length, tokens };
  }

  function ensurePopover() {
    injectStyles();
    let pop = document.getElementById(POPOVER_ID);
    if (!pop) {
      pop = document.createElement('div');
      pop.id = POPOVER_ID;
      pop.hidden = true;
      pop.setAttribute('role', 'listbox');
      pop.addEventListener('pointerdown', e => {
        const btn = e.target?.closest?.('.gl-ac-opt');
        if (!btn) return;
        pointerStartY = e.clientY || 0;
        if (e.pointerType !== 'touch') e.preventDefault();
      });
      pop.addEventListener('click', e => {
        const btn = e.target?.closest?.('.gl-ac-opt');
        if (!btn) return;
        e.preventDefault();
        e.stopPropagation();
        const idx = Number(btn.dataset.acIdx);
        if (Number.isInteger(idx) && activeItems[idx]) selectItem(activeItems[idx]);
      });
      document.body.appendChild(pop);
    }
    return pop;
  }

  window.glAcClose = function () {
    const pop = document.getElementById(POPOVER_ID);
    if (pop) {
      pop.hidden = true;
      pop.innerHTML = '';
    }
    activeInput = null;
    activeKind = null;
    activeItems = [];
    activeIndex = -1;
  };

  function reposition() {
    const pop = document.getElementById(POPOVER_ID);
    if (!pop || pop.hidden || !activeInput || !document.body.contains(activeInput)) return;
    const rect = activeInput.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) { window.glAcClose(); return; }
    const vw = window.innerWidth || 1024;
    const vh = window.innerHeight || 768;
    const minW = activeKind?.kind === 'tag' ? 390 : activeKind?.kind === 'product' ? 320 : activeKind?.kind === 'lot' ? 330 : 230;
    const width = Math.min(vw - 16, Math.max(rect.width, minW));
    let left = rect.left;
    if (left + width > vw - 8) left = vw - width - 8;
    if (left < 8) left = 8;

    const spaceBelow = vh - rect.bottom - 10;
    const spaceAbove = rect.top - 10;
    const openAbove = spaceBelow < 185 && spaceAbove > spaceBelow;
    const maxH = Math.max(130, Math.min(320, (openAbove ? spaceAbove : spaceBelow) - 6));

    pop.style.width = Math.round(width) + 'px';
    pop.style.left = Math.round(left) + 'px';
    pop.style.maxHeight = Math.round(maxH) + 'px';
    if (openAbove) {
      pop.style.top = 'auto';
      pop.style.bottom = Math.round(vh - rect.top + 5) + 'px';
    } else {
      pop.style.bottom = 'auto';
      pop.style.top = Math.round(rect.bottom + 5) + 'px';
    }
  }

  function setActiveIndex(idx) {
    const pop = document.getElementById(POPOVER_ID);
    if (!pop || !activeItems.length) { activeIndex = -1; return; }
    activeIndex = ((idx % activeItems.length) + activeItems.length) % activeItems.length;
    pop.querySelectorAll('.gl-ac-opt').forEach((btn, i) => {
      const on = i === activeIndex;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
      if (on) btn.scrollIntoView({ block: 'nearest' });
    });
  }

  function selectItem(item) {
    const inp = activeInput;
    const cfg = activeKind;
    if (!inp || !cfg || !item) return;

    if (cfg.multi) {
      const existing = String(inp.value || '').split(',').map(s => s.trim()).filter(Boolean);
      const rawEndsWithComma = /,\s*$/.test(String(inp.value || ''));
      if (!rawEndsWithComma && existing.length) existing.pop();
      if (!existing.some(c => c.toLowerCase() === item.value.toLowerCase())) existing.push(item.value);
      inp.value = existing.join(', ') + ', ';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      inp.dispatchEvent(new Event('change', { bubbles: true }));
      // Keep open for multi-tag picking
      renderForInput(inp, cfg);
      inp.focus({ preventScroll: true });
      return;
    }

    inp.value = item.value;
    window.glAcClose();
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    inp.dispatchEvent(new Event('change', { bubbles: true }));

    if (cfg.autoLoadQuote && typeof window.rcQuoteLoadTag === 'function') {
      try { window.rcQuoteLoadTag(); } catch (_) {}
    }
  }

  function renderOptionHtml(kind, item, idx, tokens) {
    const isAct = idx === activeIndex;
    if (kind === 'tag') {
      const statusCls = item.isInStock ? 'stock' : item.isSold ? 'sold' : 'warn';
      const metaParts = [
        'Grs ' + fmtWt(item.gross) + 'g',
        'Net ' + fmtWt(item.net) + 'g',
        item.pcs > 1 ? (item.pcs + ' pcs') : '1 pc'
      ];
      if (item.huid) metaParts.push('HUID ' + item.huid);
      if (item.counter) metaParts.push(item.counter);
      if (item.isSold && item.soldBillNo) metaParts.push('Bill ' + item.soldBillNo);
      return '<button type="button" class="gl-ac-opt' + (isAct ? ' is-active' : '') + (!item.isInStock && !activeKind?.preferSold ? ' is-muted' : '') + '" role="option" aria-selected="' + isAct + '" data-ac-idx="' + idx + '">'
        + '<div class="gl-ac-row1">'
        + '<span class="gl-ac-main"><span class="gl-ac-code">' + highlight(item.code, tokens) + '</span><span class="gl-ac-title">' + highlight(item.product, tokens) + '</span></span>'
        + '<span class="gl-ac-badges"><span class="gl-ac-pill ' + item.metal.cls + '">' + esc(item.metal.label) + '</span><span class="gl-ac-pill ' + statusCls + '">' + esc(item.status) + '</span></span>'
        + '</div>'
        + '<div class="gl-ac-row2"><span class="gl-ac-meta">' + highlight(metaParts.join(' · '), tokens) + '</span>'
        + (item.estAmt > 0 ? '<span class="gl-ac-price">' + esc(fmtMoney(item.estAmt)) + '</span>' : '')
        + '</div></button>';
    }

    if (kind === 'product') {
      const metaParts = [];
      if (item.purity > 0) metaParts.push('Purity ' + item.purity + '%');
      if (item.wastage > 0) metaParts.push('Wst ' + item.wastage + (['g', 'gm', 'gram', 'grams'].includes(item.wastageMode) ? 'g' : '%'));
      if (item.makingRate > 0) metaParts.push('MC ₹' + item.makingRate + (item.makingMode === 'gram' ? '/g' : item.makingMode === 'percent' ? '%' : item.makingMode === 'fixed' ? ' fix' : '/pc'));
      if (item.hsn) metaParts.push('HSN ' + item.hsn);
      return '<button type="button" class="gl-ac-opt' + (isAct ? ' is-active' : '') + '" role="option" aria-selected="' + isAct + '" data-ac-idx="' + idx + '">'
        + '<div class="gl-ac-row1">'
        + '<span class="gl-ac-main"><span class="gl-ac-dot" style="background:' + item.metal.dot + '"></span><span class="gl-ac-title">' + highlight(item.name, tokens) + '</span></span>'
        + '<span class="gl-ac-badges">'
        + (item.group ? '<span class="gl-ac-pill grp">' + highlight(item.group, tokens) + '</span>' : '')
        + '<span class="gl-ac-pill ' + item.metal.cls + '">' + esc(item.metal.label) + '</span>'
        + '</span></div>'
        + (metaParts.length || item.stockCount > 0
          ? '<div class="gl-ac-row2"><span class="gl-ac-meta">' + esc(metaParts.join(' · ') || 'Product Master') + '</span>'
            + (item.stockCount > 0 ? '<span class="gl-ac-price">' + item.stockCount + ' tags · ' + fmtWt(item.stockWt) + 'g</span>' : '')
            + '</div>'
          : '')
        + '</button>';
    }

    if (kind === 'lot') {
      const meta = [item.supplier, item.product, item.date].filter(Boolean).join(' · ');
      return '<button type="button" class="gl-ac-opt' + (isAct ? ' is-active' : '') + '" role="option" aria-selected="' + isAct + '" data-ac-idx="' + idx + '">'
        + '<div class="gl-ac-row1">'
        + '<span class="gl-ac-main"><span class="gl-ac-code">' + highlight(item.no, tokens) + '</span><span class="gl-ac-title">' + highlight(item.product || 'Lot Entry', tokens) + '</span></span>'
        + (item.rem > 0 ? '<span class="gl-ac-pill stock">Bal ' + fmtWt(item.rem) + 'g</span>' : (item.gross > 0 ? '<span class="gl-ac-pill grp">' + fmtWt(item.gross) + 'g</span>' : ''))
        + '</div>'
        + (meta ? '<div class="gl-ac-row2"><span class="gl-ac-meta">' + highlight(meta, tokens) + '</span></div>' : '')
        + '</button>';
    }

    return '<button type="button" class="gl-ac-opt' + (isAct ? ' is-active' : '') + '" role="option" aria-selected="' + isAct + '" data-ac-idx="' + idx + '">'
      + '<div class="gl-ac-row1"><span class="gl-ac-main"><span class="gl-ac-title">' + highlight(item.value, tokens) + '</span></span></div>'
      + (item.sub ? '<div class="gl-ac-row2"><span class="gl-ac-meta">' + highlight(item.sub, tokens) + '</span></div>' : '')
      + '</button>';
  }

  function renderForInput(inp, cfg) {
    const query = activeQueryToken(inp, cfg);
    let res;
    let headerLabel = 'Suggestions';
    let headerIcon = '🔎';

    if (cfg.kind === 'tag') {
      // Suppress "Available Stock Tags" popup on tag scan/search boxes — scanned codes auto-enter cleanly!
      if (!cfg.preferSold) {
        window.glAcClose();
        return;
      }
      const alreadyPicked = cfg.multi
        ? String(inp.value || '').split(',').map(s => s.trim()).filter(Boolean).slice(0, /,\s*$/.test(inp.value) ? undefined : -1)
        : [];
      res = window.glAcSearchTags(query, { preferSold: cfg.preferSold, excludeCodes: alreadyPicked });
      headerIcon = '🏷';
      headerLabel = 'Sold Tags (Return)';
    } else if (cfg.kind === 'product') {
      res = window.glAcSearchProducts(query, cfg.listId);
      headerIcon = '💍';
      headerLabel = 'Products';
    } else if (cfg.kind === 'lot') {
      res = searchLots(query, cfg.listId);
      headerIcon = '📦';
      headerLabel = 'Lot Entries';
    } else {
      res = searchDatalist(query, cfg.listId);
      headerIcon = '✨';
      headerLabel = 'Suggestions';
    }

    // For empty generic datalist with 0 options, don't show an empty box
    if (!res.items.length && !query && cfg.kind === 'datalist') {
      window.glAcClose();
      return;
    }

    const pop = ensurePopover();
    activeInput = inp;
    activeKind = cfg;
    activeItems = res.items;
    activeIndex = res.items.length ? 0 : -1;

    const listHtml = res.items.length
      ? res.items.map((it, idx) => renderOptionHtml(cfg.kind, it, idx, res.tokens)).join('')
      : '<div class="gl-ac-empty">'
        + (cfg.kind === 'tag'
          ? (query ? ('No matching tag found for “' + esc(query) + '”') : 'No tags available in stock')
          : (query ? ('No saved match for “' + esc(query) + '” — you can continue typing') : 'No saved options yet'))
        + '</div>';

    pop.innerHTML =
      '<div class="gl-ac-head">'
      + '<span class="gl-ac-head-l"><span>' + headerIcon + '</span><span>' + esc(headerLabel) + '</span><span class="gl-ac-cnt">' + res.total + '</span></span>'
      + '<span class="gl-ac-kbd">↑↓ · Enter · Esc</span>'
      + '</div>'
      + '<div class="gl-ac-list">' + listHtml + '</div>';

    pop.hidden = false;
    reposition();
  }

  // Event delegation across entire software
  document.addEventListener('focusin', e => {
    const el = e.target;
    const cfg = classifyInput(el);
    if (!cfg) {
      if (activeInput && el !== activeInput && !el?.closest?.('#' + POPOVER_ID)) window.glAcClose();
      return;
    }
    renderForInput(el, cfg);
  }, true);

  document.addEventListener('input', e => {
    const el = e.target;
    const cfg = classifyInput(el);
    if (!cfg) return;
    renderForInput(el, cfg);
  }, true);

  document.addEventListener('mousedown', e => {
    const el = e.target;
    if (el?.closest?.('#' + POPOVER_ID)) return;
    if (el && el.tagName === 'INPUT') {
      const cfg = classifyInput(el);
      if (cfg && el === document.activeElement) {
        renderForInput(el, cfg);
        return;
      }
      if (cfg) return;
    }
    if (activeInput) window.glAcClose();
  }, true);

  document.addEventListener('keydown', e => {
    const pop = document.getElementById(POPOVER_ID);
    if (!pop || pop.hidden || !activeInput || e.target !== activeInput) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (activeItems.length) setActiveIndex(activeIndex + 1);
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (activeItems.length) setActiveIndex(activeIndex - 1);
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      window.glAcClose();
      return;
    }
    if (e.key === 'Tab') {
      window.glAcClose();
      return;
    }
    if (e.key === 'Enter') {
      if (activeItems.length && activeIndex >= 0 && activeItems[activeIndex]) {
        e.preventDefault();
        e.stopImmediatePropagation();
        selectItem(activeItems[activeIndex]);
      } else {
        window.glAcClose();
      }
    }
  }, true);

  window.addEventListener('resize', reposition, { passive: true });
  window.addEventListener('scroll', reposition, { capture: true, passive: true });

  // Strip native list="..." attributes automatically as views render so Chrome never opens ugly black datalist boxes
  const startObserver = () => {
    window.glAcUpgradeInputs(document);
    if (typeof MutationObserver !== 'undefined' && document.body) {
      let raf = 0;
      const mo = new MutationObserver(() => {
        if (raf) return;
        raf = requestAnimationFrame(() => {
          raf = 0;
          window.glAcUpgradeInputs(document);
          if (activeInput && !document.body.contains(activeInput)) window.glAcClose();
        });
      });
      mo.observe(document.body, { childList: true, subtree: true });
    }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startObserver);
  else startObserver();
})();
