/* Unified Retail Stock & Tagging Module:
 * Brings Lot Entry, Tagging, Sold Tags, Issue/Receipt/Metal/Stock Journal Vouchers,
 * 5 Stock Verification workflows (By Group, By Product, By Counter, RFID, RFID Audit),
 * 4 Reorder workflows (Entry By Weight, Entry By Size, Entry By Default, Weight Range),
 * 4 Gift Item workflows (Gift Item, Gift Purchase Item, Gift Item Lot Entry, Gift Item Tagging),
 * and Opening Stock under ONE single Stock & Tagging roof.
 */
const RV_TABS = [
  ['group-list','By Product Group'],
  ['group-create','Product Group Create'],
  ['product-list','By Product'],
  ['product-create','Product Create'],
  ['counter-list','By Counter'],
  ['counter-create','Counter Create'],
  ['rfid-list','RFID Verification'],
  ['rfid-audit','RFID Audit']
];

const RV_ROOF_SECTIONS = [
  {
    heading: 'Tagging & Movement',
    items: [
      ['lot-entry', 'Lot Entry'],
      ['tagging', 'Tagging'],
      ['sold', 'Sold Tags']
    ]
  },
  {
    heading: 'Vouchers',
    items: [
      ['issue-voucher', 'Issue Voucher'],
      ['receipt-voucher', 'Receipt Voucher'],
      ['metal-voucher', 'Metal Voucher'],
      ['stock-journal', 'Stock Journal'],
      ['branch-transfer', 'Branch Transfer']
    ]
  },
  {
    heading: 'Verification',
    items: [
      ['verify-group', 'By Product Group'],
      ['verify-product', 'By Product'],
      ['verify-counter', 'By Counter'],
      ['verify-rfid', 'RFID Stock Verification'],
      ['verify-audit', 'RFID Verification Audit']
    ]
  },
  {
    heading: 'Re-order',
    items: [
      ['reorder-weight', 'Entry By Weight'],
      ['reorder-size', 'Entry By Size'],
      ['reorder-default', 'Entry By Default'],
      ['weight-range', 'Weight Range']
    ]
  },
  {
    heading: 'Gift Items & Opening',
    items: [
      ['gift-item', 'Gift Item'],
      ['gift-purchase', 'Gift Purchase Item'],
      ['gift-lot', 'Gift Item Lot Entry'],
      ['gift-tagging', 'Gift Item Tagging'],
      ['opening-stock', 'Opening Stock']
    ]
  }
];

let rvTab = 'group-list', rvDraft = null, rvSearch = '', rvDate = '', rvRfidFrom = '', rvRfidTo = '';
let rvStockPage = 'tagging';
let rvTagTab = 'tagging', rvSoldSearch = '', rvSoldDate = '';
let rvTagShowCreate = false, rvTagListSearch = '', rvTagListTagNo = '', rvTagListProduct = '', rvTagListGrossWt = '', rvTagListFrom = '', rvTagListTo = '', rvTagListGroup = '', rvTagListMetal = '', rvTagListStatus = '', rvTagListPrintStatus = '', rvTagHiddenCols = new Set(['Di.Carat','Di.Pcs','Reference 1']), rvSelectedTagIds = new Set();
let rvVoucherState = { showForm: false, editId: '', search: '', from: '', to: '', metal: '', showCancel: false, detailMode: false, hiddenCols: new Set() };
let rvReorderState = { showForm: false, editId: '', search: '', group: '' };
let rvGiftState = { showForm: false, editId: '', search: '', from: '', to: '', prefillLotId: '' };

const rvToday = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const rvCustomDocs = kind => (db.retailDocuments || []).filter(d => d && (d.kind === kind || d.type === kind));
const rvRows = () => rvCustomDocs('retail-stock-verification');
const rvRound3 = v => Math.round((Number(v) || 0) * 1000) / 1000;
window.rvTagAllowsPartial = function(tag) {
  if (!tag) return false;
  if (tag.allowPartialSale || tag.isPartialSale || tag.isPacketTag) return true;
  const pName = String(tag.product || '').trim().toLowerCase();
  if (!pName) return false;
  const prod = (typeof rcDocs === 'function' ? rcDocs('retail-product') : []).find(p => p.id === tag.productId || String(p.name || '').trim().toLowerCase() === pName);
  return !!(prod && (prod.isAllowPartialSales || prod.isPartialSaleProduct));
};
window.rvTagRemaining = function(tag, excludeSaleId = '') {
  if (!tag) return { isPartial: false, origPieces: 0, origGross: 0, origLess: 0, origNet: 0, soldPieces: 0, soldGross: 0, soldNet: 0, remPieces: 0, remGross: 0, remLess: 0, remNet: 0, sales: [] };
  const isPartial = window.rvTagAllowsPartial(tag);
  const origPieces = Math.max(1, Math.round(Number(tag.origPieces ?? tag.pieces) || 1));
  const origGross = rvRound3(Number(tag.origGrossWeight ?? tag.grossWeight) || 0);
  const origLess = rvRound3(Number(tag.origLessWeight ?? tag.lessWeight) || 0);
  const origNet = rvRound3(tag.origNetWeight !== undefined ? Number(tag.origNetWeight) : Math.max(0, origGross - origLess));
  const code = String(tag.tagCode || '').trim().toLowerCase();
  let soldPieces = 0, soldGross = 0, soldNet = 0;
  const salesList = [];
  if (code) {
    for (const s of (db.sales || [])) {
      if (!s || s.accountType !== 'customer' || (excludeSaleId && s.id === excludeSaleId)) continue;
      for (const it of (s.invoiceItems || [])) {
        if (String(it.tagCode || '').trim().toLowerCase() !== code) continue;
        const p = Math.max(1, Math.round(Number(it.pieces) || 1));
        const g = rvRound3(Number(it.grossWeight || it.weight) || 0);
        const nt = rvRound3(Number(it.netWeight || it.weight) || 0);
        soldPieces += p; soldGross = rvRound3(soldGross + g); soldNet = rvRound3(soldNet + nt);
        salesList.push({ saleId: s.id, billNo: s.documentNo || s.id.slice(0, 8), when: s.when || s.createdAt || '', itemId: it.id || '', pieces: p, grossWeight: g, netWeight: nt, amount: Number(it.subtotal || it.lineAmount || 0) });
      }
    }
    for (const ret of (db.payments || [])) {
      if (!ret || ret.accountType !== 'customer' || ret.retailKind !== 'return') continue;
      if (String(ret.tagCode || '').trim().toLowerCase() !== code) continue;
      const rp = Math.max(0, Math.round(Number(ret.returnPieces) || (Number(ret.returnWeight) > 0 ? 1 : 0)));
      const rg = rvRound3(Number(ret.grossWeight || ret.returnWeight) || 0);
      const rnt = rvRound3(Number(ret.returnWeight) || 0);
      soldPieces = Math.max(0, soldPieces - rp);
      soldGross = rvRound3(Math.max(0, soldGross - rg));
      soldNet = rvRound3(Math.max(0, soldNet - rnt));
    }
  }
  const remGross = rvRound3(Math.max(0, origGross - soldGross));
  const remNet = rvRound3(Math.max(0, origNet - soldNet));
  const remLess = rvRound3(Math.max(0, remGross - remNet));
  const rawRemPcs = Math.max(0, origPieces - soldPieces);
  const fullySold = !isPartial
    ? (salesList.length > 0 && soldNet > 0.0005)
    : (remNet <= 0.0005 || (origPieces > 1 && rawRemPcs <= 0));
  const remPieces = fullySold ? 0 : (origPieces > 1 ? Math.max(1, rawRemPcs) : 1);
  return { isPartial, origPieces, origGross, origLess, origNet, soldPieces, soldGross, soldNet, remPieces, remGross, remLess, remNet, fullySold, sales: salesList };
};
window.rvRecomputeTagBalance = function(tag) {
  if (!tag || tag.supplierReturnId) return tag;
  const stLower = String(tag.status || 'In stock').toLowerCase();
  if (/transit|issued|removed|returned/.test(stLower)) return tag;
  const info = window.rvTagRemaining(tag, '');
  const now = new Date().toISOString();
  if (info.isPartial || tag.origGrossWeight !== undefined || info.sales.length > 0) {
    if (tag.origPieces === undefined) tag.origPieces = info.origPieces;
    if (tag.origGrossWeight === undefined) tag.origGrossWeight = info.origGross;
    if (tag.origLessWeight === undefined) tag.origLessWeight = info.origLess;
    if (tag.origNetWeight === undefined) tag.origNetWeight = info.origNet;
  }
  if (info.isPartial) {
    tag.allowPartialSale = true;
    tag.soldPieces = info.soldPieces;
    tag.soldGrossWeight = info.soldGross;
    tag.soldNetWeight = info.soldNet;
    tag.partialSaleCount = info.sales.length;
    tag.partialSales = info.sales;
    if (info.fullySold) {
      tag.status = 'Sold';
      tag.pieces = info.origPieces;
      tag.grossWeight = info.origGross;
      tag.lessWeight = info.origLess;
      tag.netWeight = info.origNet;
      const last = info.sales[info.sales.length - 1];
      tag.soldBySaleId = last?.saleId || tag.soldBySaleId || '';
      tag.soldBillNo = last?.billNo || tag.soldBillNo || '';
      tag.soldAt = last?.when || tag.soldAt || '';
    } else if (info.sales.length > 0 && (info.soldPieces > 0 || info.soldNet > 0.0005)) {
      tag.status = 'Partially Sold';
      tag.pieces = info.remPieces;
      tag.grossWeight = info.remGross;
      tag.lessWeight = info.remLess;
      tag.netWeight = info.remNet;
      tag.soldBySaleId = '';
      tag.soldBillNo = info.sales.map(x => x.billNo).join(', ');
      tag.soldAt = info.sales[info.sales.length - 1]?.when || '';
    } else {
      tag.status = 'In stock';
      tag.pieces = info.origPieces;
      tag.grossWeight = info.origGross;
      tag.lessWeight = info.origLess;
      tag.netWeight = info.origNet;
      tag.soldBySaleId = '';
      tag.soldBillNo = '';
      tag.soldAt = '';
    }
    if (typeof window.rcCalcTagTotal === 'function') {
      tag.totalAmount = window.rcCalcTagTotal(tag);
    }
    tag.updatedAt = now;
  } else {
    if (info.sales.length > 0 && info.soldNet > 0.0005) {
      const last = info.sales[info.sales.length - 1];
      tag.status = 'Sold';
      tag.soldBySaleId = last.saleId;
      tag.soldBillNo = last.billNo;
      tag.soldAt = last.when;
      tag.updatedAt = now;
    } else if (tag.soldBySaleId) {
      tag.status = 'In stock';
      tag.soldBySaleId = '';
      tag.soldBillNo = '';
      tag.soldAt = '';
      tag.updatedAt = now;
    }
  }
  return tag;
};
window.rvSyncAllPartialTags = function() {
  const tags = typeof rcAllDocs === 'function' ? rcAllDocs('retail-tagging') : (db.retailDocuments || []).filter(d => d && (d.kind === 'retail-tagging' || d.type === 'retail-tagging'));
  for (const t of tags) {
    if (window.rvTagAllowsPartial(t) || t.partialSaleCount > 0 || t.origGrossWeight !== undefined) {
      window.rvRecomputeTagBalance(t);
    }
  }
};
window.rvIsTagSellable = function(t) {
  if (!t || t.supplierReturnId) return false;
  const st = String(t.status || 'In stock');
  if (st === 'In stock') return true;
  if (/partial/i.test(st)) return (Number(t.netWeight ?? t.grossWeight) || 0) > 0.0005 && (Number(t.pieces) || 0) > 0;
  return false;
};
const rvTags = () => rcDocs('retail-tagging').filter(t => window.rvIsTagSellable(t));
const rvNum = x => Number(x) || 0;
const rvWeight = t => rvNum(t.grossWeight || t.weight);
const rvQty = t => (t.pieces !== undefined && t.pieces !== null && t.pieces !== '') ? rvNum(t.pieces) : 1;
const rvStats = a => ({ tags: a.length, qty: a.reduce((s, t) => s + rvQty(t), 0), weight: a.reduce((s, t) => s + rvWeight(t), 0) });
const rvF = x => rvNum(x).toFixed(3);
const rvDateText = x => String(x || '').slice(0, 10);

function rvProductGroups() {
  return [...new Set([...rvCustomDocs('retail-product-group').map(x => x.name), ...rcDocs('retail-product').map(x => x.group), ...rcDocs('retail-tagging').map(x => x.group)].filter(Boolean))].sort();
}
function rvProducts(group) {
  return [...new Set([...rcDocs('retail-product').filter(x => !group || x.group === group).map(x => x.name), ...rcDocs('retail-tagging').filter(x => !group || x.group === group).map(x => x.product)].filter(Boolean))].sort();
}
function rvCounters() {
  const fromMasters = rvCustomDocs('retail-master-item').filter(m => m.masterCat === 'Branches & Counters').map(m => m.name);
  return [...new Set([...fromMasters, ...rcDocs('retail-tagging').map(x => x.counter || x.location)].filter(Boolean))].sort();
}
function rvOptions(a, selected = '', placeholder = 'Select') {
  return '<option value="">' + placeholder + '</option>' + a.map(x => '<option value="' + esc(x) + '" ' + (String(x) === String(selected) ? 'selected' : '') + '>' + esc(x) + '</option>').join('');
}
function rvCsvDownload(filename, lines) {
  const csv = lines.map(a => a.map(x => '"' + String(x ?? '').replaceAll('"', '""') + '"').join(',')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function rvSaveCustomDoc(kind, row, msg) {
  if (!Array.isArray(db.retailDocuments)) db.retailDocuments = [];
  const now = new Date().toISOString();
  const clean = Object.assign({}, row);
  if (!clean.id) delete clean.id;
  const saved = Object.assign({ id: crypto.randomUUID(), type: kind, accountType: 'customer', createdAt: row.createdAt || now }, clean, { type: kind, updatedAt: now });
  if (typeof RC_SQL_KINDS !== 'undefined' && RC_SQL_KINDS.has(kind)) saved.kind = kind;
  else delete saved.kind;
  const i = db.retailDocuments.findIndex(x => x && x.id === saved.id);
  const prevDoc = i >= 0 ? JSON.parse(JSON.stringify(db.retailDocuments[i])) : null;
  if (i < 0) db.retailDocuments.unshift(saved); else db.retailDocuments[i] = saved;
  window.glPushRecordChange?.({
    module: msg || 'Stock Record',
    action: prevDoc ? 'Edited' : 'Created',
    docNo: saved.voucherNo || saved.documentNo || saved.name || saved.product || saved.id.slice(0, 8),
    partyName: saved.party || saved.supplier || saved.counter || saved.group || '',
    partyLabel: 'Details',
    oldWt: prevDoc ? rvNum(prevDoc.weight || prevDoc.grossWeight || prevDoc.netWeight) : null,
    newWt: rvNum(saved.weight || saved.grossWeight || saved.netWeight),
    oldAmt: prevDoc ? rvNum(prevDoc.amount || prevDoc.totalAmount) : null,
    newAmt: rvNum(saved.amount || saved.totalAmount),
    route: 'Stock & Tagging',
    undo: { collection: 'retailDocuments', id: saved.id, actionType: prevDoc ? 'restore' : 'remove', prevRecord: prevDoc }
  });
  const p = save();
  rvRefreshStockHub();
  if (typeof rcSaveStatus === 'function') rcSaveStatus(p, msg); else say(msg + ' saved.');
  return saved;
}
window.rvDeleteCustomDoc = async function(id, label = 'Record') {
  if (!(await glModalConfirm('Delete this ' + label.toLowerCase() + '?'))) return;
  const prevDoc = (db.retailDocuments || []).find(x => x && x.id === id);
  const prevSnap = prevDoc ? JSON.parse(JSON.stringify(prevDoc)) : null;
  if (!Array.isArray(db.deletedRetailDocumentIds)) db.deletedRetailDocumentIds = [];
  if (id && !db.deletedRetailDocumentIds.includes(String(id))) db.deletedRetailDocumentIds.push(String(id));
  db.retailDocuments = (db.retailDocuments || []).filter(x => x && x.id !== id);
  save();
  if (prevSnap) {
    window.glPushRecordChange?.({
      module: label || 'Stock Record',
      action: 'Deleted',
      docNo: prevSnap.voucherNo || prevSnap.documentNo || prevSnap.name || prevSnap.product || String(id).slice(0, 8),
      partyName: prevSnap.party || prevSnap.supplier || prevSnap.counter || '',
      partyLabel: 'Details',
      newWt: rvNum(prevSnap.weight || prevSnap.grossWeight),
      newAmt: rvNum(prevSnap.amount || prevSnap.totalAmount),
      route: 'Stock & Tagging',
      undo: { collection: 'retailDocuments', id, actionType: 'restore', prevRecord: prevSnap }
    });
  }
  rvRefreshStockHub();
  say(label + ' deleted.');
};

// ======================== TAG INVENTORY LISTS PANEL (INSIDE TAGGING) ========================
function rvSyncBulkTagUi() {
  const n = rvSelectedTagIds.size;
  const btn = document.getElementById('rvBulkPrintBtn');
  if (btn) btn.textContent = '🖨 Print Selected QR (' + n + ')';
  const bar = document.getElementById('rvBulkActionBar');
  if (bar) bar.style.display = n > 0 ? 'flex' : 'none';
  const cnt = document.getElementById('rvBulkSelCount');
  if (cnt) cnt.textContent = n + ' selected:';
}
window.rvToggleSelectTag = function(id, checked) {
  if (checked) rvSelectedTagIds.add(id); else rvSelectedTagIds.delete(id);
  rvSyncBulkTagUi();
};
window.rvToggleSelectAllTags = function(checked) {
  document.querySelectorAll('input[data-rv-tag-chk]').forEach(chk => {
    chk.checked = checked;
    if (checked) rvSelectedTagIds.add(chk.dataset.rvTagChk); else rvSelectedTagIds.delete(chk.dataset.rvTagChk);
  });
  rvSyncBulkTagUi();
};
function rvClearSelectedTagsUi() {
  rvSelectedTagIds.clear();
  document.querySelectorAll('input[data-rv-tag-chk]').forEach(c => { c.checked = false; });
  const selAll = document.getElementById('rvTagSelectAllChk');
  if (selAll) selAll.checked = false;
  rvSyncBulkTagUi();
}
window.rvTagFilterLive = function(field, inp) {
  const pos = typeof inp?.selectionStart === 'number' ? inp.selectionStart : null;
  const val = String(inp?.value || '');
  if (field === 'tag') rvTagListTagNo = val;
  else if (field === 'product') rvTagListProduct = val;
  else if (field === 'gross') rvTagListGrossWt = val;
  else rvTagListSearch = val;
  rvRefreshStockHub();
  const next = document.querySelector('[data-rv-filter="' + field + '"]');
  if (next) {
    next.focus();
    if (pos !== null && typeof next.setSelectionRange === 'function') {
      try { next.setSelectionRange(pos, pos); } catch (_) {}
    }
  }
};
window.rvTagSortDir = window.rvTagSortDir || 'asc';
window.rvTagSortBy = window.rvTagSortBy || 'tag-asc';
window.rvToggleTagSortDir = function() {
  window.rvTagSortDir = window.rvTagSortDir === 'desc' ? 'asc' : 'desc';
  window.rvTagSortBy = window.rvTagSortDir === 'desc' ? 'tag-desc' : 'tag-asc';
  rvRefreshStockHub();
};
window.rvSetTagSortBy = function(mode) {
  window.rvTagSortBy = mode || 'tag-asc';
  window.rvTagSortDir = mode === 'tag-desc' ? 'desc' : 'asc';
  rvRefreshStockHub();
};
function rvSortTagRows(list) {
  const arr = [...(list || [])];
  const mode = window.rvTagSortBy || (window.rvTagSortDir === 'desc' ? 'tag-desc' : 'tag-asc');
  const cmpTag = (a, b) => String(a.tagCode || '').localeCompare(String(b.tagCode || ''), undefined, { numeric: true, sensitivity: 'base' });
  if (mode === 'tag-desc') return arr.sort((a, b) => -cmpTag(a, b));
  if (mode === 'latest') return arr.sort((a, b) => String(b.createdAt || b.tagDate || '').localeCompare(String(a.createdAt || a.tagDate || '')) || -cmpTag(a, b));
  if (mode === 'gross-asc') return arr.sort((a, b) => (rvNum(a.grossWeight) - rvNum(b.grossWeight)) || cmpTag(a, b));
  if (mode === 'gross-desc') return arr.sort((a, b) => (rvNum(b.grossWeight) - rvNum(a.grossWeight)) || cmpTag(a, b));
  if (mode === 'product-asc') return arr.sort((a, b) => String(a.product || '').localeCompare(String(b.product || ''), undefined, { sensitivity: 'base' }) || cmpTag(a, b));
  if (mode === 'lot-asc') return arr.sort((a, b) => String(a.lotEntry || '').localeCompare(String(b.lotEntry || ''), undefined, { numeric: true, sensitivity: 'base' }) || cmpTag(a, b));
  return arr.sort(cmpTag);
}
window.rvMarkTagsPrinted = function(tags) {
  try {
    const nowIso = new Date().toISOString();
    const ids = [];
    (tags || []).forEach(t => {
      if (t) {
        t.lastPrintedAt = nowIso;
        t.printCount = (Number(t.printCount) || 0) + 1;
        if (t.id) ids.push(t.id);
      }
    });
    if (ids.length) {
      try { localStorage.setItem('gl_last_printed_tag_ids', JSON.stringify([...new Set(ids)])); } catch (_) {}
    }
    if (typeof save === 'function') save();
  } catch (_) {}
};
function rvGetLastPrintedIds() {
  try {
    const raw = JSON.parse(localStorage.getItem('gl_last_printed_tag_ids') || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch (_) { return []; }
}
function rvDispatchTagsPrint(list, copies = 1) {
  const base = (list || []).filter(Boolean);
  if (!base.length) return;
  const c = Math.max(1, Math.min(20, Math.round(Number(copies) || 1)));
  const expanded = c === 1 ? base : base.flatMap(t => Array.from({ length: c }, () => t));
  const afterPrint = () => {
    rvMarkTagsPrinted(base);
    rvClearSelectedTagsUi();
    rvRefreshStockHub();
  };
  if (window.glDispatchTagPrintItems) {
    window.glDispatchTagPrintItems(expanded, { isTestRow: false, fromSelectedQr: true }).then(res => {
      if (!res || !res.handled) {
        if (window.rcPrintTagBatch) window.rcPrintTagBatch(expanded, { skipUnified: true });
      }
      afterPrint();
    });
    return;
  }
  if (window.rcPrintTagBatch) window.rcPrintTagBatch(expanded);
  afterPrint();
}
// Ensure single-row Print button also marks the tag as Printed & updates printCount
if (typeof window.rcPrintOneTag === 'function' && !window.rcPrintOneTag._rvWrapped) {
  const _origPrintOne = window.rcPrintOneTag;
  window.rcPrintOneTag = function(id) {
    const t = rcDocs('retail-tagging').find(z => z.id === id);
    const out = _origPrintOne(id);
    if (t) { rvMarkTagsPrinted([t]); rvRefreshStockHub(); }
    return out;
  };
  window.rcPrintOneTag._rvWrapped = true;
}
window.rvPrintUnprintedTags = function() {
  const all = rcDocs('retail-tagging')
    .filter(t => t && !t.lastPrintedAt && String(t.status || 'In stock') !== 'Sold')
    .sort((a, b) => String(a.tagCode || '').localeCompare(String(b.tagCode || ''), undefined, { numeric: true, sensitivity: 'base' }));
  if (!all.length) return say('All tags are already printed! Use Quick Select or Reprint Last Batch to reprint.');
  rvDispatchTagsPrint(all, 1);
};
window.rvPrintTagRange = function() {
  const ans = prompt('Print Tag Range directly (e.g. 10-25 or GL-0010 to GL-0025):');
  if (!ans) return;
  const nums = ans.match(/\d+/g);
  if (!nums || nums.length < 2) return say('Enter start and end numbers, e.g. 10-25');
  const lo = Math.min(Number(nums[0]), Number(nums[1]));
  const hi = Math.max(Number(nums[0]), Number(nums[1]));
  const picks = rcDocs('retail-tagging')
    .filter(t => {
      const m = String(t.tagCode || '').match(/(\d+)$/);
      const v = m ? Number(m[1]) : -1;
      return v >= lo && v <= hi;
    })
    .sort((a, b) => String(a.tagCode || '').localeCompare(String(b.tagCode || ''), undefined, { numeric: true, sensitivity: 'base' }));
  if (!picks.length) return say('No tags found in range ' + lo + '–' + hi + '.');
  rvDispatchTagsPrint(picks, 1);
};
window.rvReprintLastBatch = function() {
  const ids = rvGetLastPrintedIds();
  if (!ids.length) return say('No previous print batch found yet.');
  const byId = new Map(rcDocs('retail-tagging').map(t => [t.id, t]));
  const batch = ids.map(id => byId.get(id)).filter(Boolean);
  if (!batch.length) return say('Last printed tags are no longer available.');
  rvDispatchTagsPrint(batch, 1);
};
window.rvPrintSelectedCopies = function() {
  const all = rcDocs('retail-tagging');
  const byId = new Map(all.map(t => [t.id, t]));
  const selected = [...rvSelectedTagIds].map(id => byId.get(id)).filter(Boolean);
  if (!selected.length) return say('Select one or more tags in the table first.');
  const ans = prompt('How many copies per tag? (1 to 20)', '2');
  if (!ans) return;
  const copies = Math.max(1, Math.min(20, parseInt(ans, 10) || 1));
  rvDispatchTagsPrint(selected, copies);
};
window.rvBulkSetPrintedFlag = function(markPrinted) {
  if (!rvSelectedTagIds.size) return say('Select at least one tag first.');
  const nowIso = new Date().toISOString();
  let count = 0;
  for (const t of rcDocs('retail-tagging')) {
    if (rvSelectedTagIds.has(t.id)) {
      if (markPrinted) {
        t.lastPrintedAt = t.lastPrintedAt || nowIso;
        t.printCount = Math.max(1, Number(t.printCount) || 0);
      } else {
        t.lastPrintedAt = '';
        t.printCount = 0;
      }
      count++;
    }
  }
  rvSelectedTagIds.clear();
  save();
  rvRefreshStockHub();
  say((markPrinted ? 'Marked ' : 'Reset to New/Unprinted: ') + count + ' tag(s).');
};
window.rvExportSelectedTagsCsv = function() {
  if (!rvSelectedTagIds.size) return say('Select one or more tags first.');
  const sel = rcDocs('retail-tagging')
    .filter(t => rvSelectedTagIds.has(t.id))
    .sort((a, b) => String(a.tagCode || '').localeCompare(String(b.tagCode || ''), undefined, { numeric: true, sensitivity: 'base' }));
  const lines = [['Tag Code','Date','Lot','Product','Group','Metal','Pcs','Gross g','Less g','Net g','Purity %','Rate','Total','HUID','Counter','Printed','Status']];
  sel.forEach(t => lines.push([t.tagCode, t.tagDate || '', t.lotEntry || '', t.product || '', t.group || '', t.metalType || 'Gold', rvQty(t), rvF(t.grossWeight), rvF(t.lessWeight), rvF(t.netWeight), t.purity || '', t.rate || 0, t.totalAmount || 0, t.huid || '', t.counter || t.location || '', t.lastPrintedAt ? ('Yes (' + (t.printCount || 1) + ')') : 'New', t.status || 'In stock']));
  rvCsvDownload('selected-tags-' + sel.length + '.csv', lines);
};
window.rvBulkDeleteSelectedTags = async function() {
  if (!rvSelectedTagIds.size) return say('Select at least one tag first.');
  const all = rcDocs('retail-tagging');
  const blocked = all.filter(tag => rvSelectedTagIds.has(tag.id) && (tag.supplierReturnId || tag.supplierPartialReturnId || tag.soldBySaleId || (tag.partialSales && tag.partialSales.length) || tag.transferId));
  if (blocked.length) return say('Cannot delete ' + blocked.length + ' tag(s) linked to sales, transfers, or supplier returns. Deselect them first.');
  if (!(await glModalConfirm('Delete ' + rvSelectedTagIds.size + ' selected tag(s)? This cannot be undone easily.'))) return;
  const idsToDel = new Set(rvSelectedTagIds);
  if (!Array.isArray(db.deletedRetailDocumentIds)) db.deletedRetailDocumentIds = [];
  idsToDel.forEach(id => { if (id && !db.deletedRetailDocumentIds.includes(String(id))) db.deletedRetailDocumentIds.push(String(id)); });
  db.retailDocuments = (db.retailDocuments || []).filter(d => !(d && idsToDel.has(d.id)));
  rvSelectedTagIds.clear();
  save();
  rvRefreshStockHub();
  say('Deleted ' + idsToDel.size + ' tag(s).');
};
window.rvSelectQuickTags = function(mode) {
  const all = rcDocs('retail-tagging').sort((a, b) => String(a.tagCode || '').localeCompare(String(b.tagCode || ''), undefined, { numeric: true, sensitivity: 'base' }));
  let picks = [];
  if (mode === 'unprinted') {
    picks = all.filter(t => !t.lastPrintedAt && String(t.status || 'In stock') !== 'Sold');
  } else if (mode === 'lastbatch') {
    const byTime = [...all].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    const latestMs = byTime[0]?.createdAt ? Date.parse(byTime[0].createdAt) : 0;
    if (latestMs) {
      picks = all.filter(t => t.createdAt && Math.abs(latestMs - Date.parse(t.createdAt)) <= 180000);
    } else if (byTime[0]) {
      picks = [byTime[0]];
    }
  } else if (mode === 'today') {
    const today = rvToday();
    picks = all.filter(t => String(t.tagDate || String(t.createdAt || '').slice(0, 10)) === today);
  } else if (mode === 'yesterday') {
    const d = new Date(Date.now() - 86400000 - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    picks = all.filter(t => String(t.tagDate || String(t.createdAt || '').slice(0, 10)) === d);
  } else if (mode === 'last5' || mode === 'last10' || mode === 'last20' || mode === 'last50') {
    const n = Number(mode.replace('last', '')) || 10;
    const newest = [...all].sort((a, b) => String(b.createdAt || b.tagDate || '').localeCompare(String(a.createdAt || a.tagDate || '')) || String(b.tagCode || '').localeCompare(String(a.tagCode || ''), undefined, { numeric: true })).slice(0, n);
    picks = newest.sort((a, b) => String(a.tagCode || '').localeCompare(String(b.tagCode || ''), undefined, { numeric: true, sensitivity: 'base' }));
  } else if (mode === 'range') {
    const ans = prompt('Enter Tag Number range (e.g. 120-135 or GL-0120 to GL-0135):');
    if (!ans) return;
    const nums = ans.match(/\d+/g);
    if (!nums || nums.length < 2) return say('Enter start and end numbers, e.g. 120-135');
    const lo = Math.min(Number(nums[0]), Number(nums[1]));
    const hi = Math.max(Number(nums[0]), Number(nums[1]));
    picks = all.filter(t => {
      const m = String(t.tagCode || '').match(/(\d+)$/);
      const v = m ? Number(m[1]) : -1;
      return v >= lo && v <= hi;
    });
  } else if (mode === 'lot') {
    const lots = [...new Set(all.map(t => String(t.lotEntry || '').trim()).filter(Boolean))];
    const ans = prompt('Enter Lot No to select all its tags' + (lots.length ? ' (e.g. ' + lots.slice(-4).join(', ') + ')' : '') + ':', lots[lots.length - 1] || '');
    if (!ans) return;
    const q = ans.trim().toLowerCase();
    picks = all.filter(t => String(t.lotEntry || '').trim().toLowerCase() === q);
  } else if (mode === 'visible') {
    const visIds = [...document.querySelectorAll('input[data-rv-tag-chk]')].map(el => el.dataset.rvTagChk);
    rvSelectedTagIds.clear();
    visIds.forEach(id => rvSelectedTagIds.add(id));
    rvRefreshStockHub();
    return say('Selected all ' + visIds.length + ' visible tag(s).');
  } else if (mode === 'invert') {
    const visIds = [...document.querySelectorAll('input[data-rv-tag-chk]')].map(el => el.dataset.rvTagChk);
    visIds.forEach(id => { if (rvSelectedTagIds.has(id)) rvSelectedTagIds.delete(id); else rvSelectedTagIds.add(id); });
    rvRefreshStockHub();
    return say('Inverted selection (' + rvSelectedTagIds.size + ' selected).');
  }
  rvSelectedTagIds.clear();
  picks.forEach(t => rvSelectedTagIds.add(t.id));
  rvRefreshStockHub();
  say('Selected ' + picks.length + ' tag(s). Click Print QR to print.');
};
window.rvPrintSelectedTags = function() {
  const all = rcDocs('retail-tagging');
  // Preserve exact selection order (so selecting 2 tags -> 1 row of 2-Up; selecting 4 tags -> 2 rows of 2-Up automatically!)
  const byId = new Map(all.map(t => [t.id, t]));
  const selected = [...rvSelectedTagIds].map(id => byId.get(id)).filter(Boolean);
  if (!selected.length) return say('Select one or more tags in the table first.');
  rvDispatchTagsPrint(selected, 1);
};
window.rvExportTagsCsv = function() {
  const lines = [['Tag Code','Date','Lot','Product','Group','Metal','Pcs','Gross g','Less g','Net g','Purity %','Rate','Total','HUID','Counter','Status']];
  rcDocs('retail-tagging').forEach(t => lines.push([t.tagCode, t.tagDate || '', t.lotEntry || '', t.product || '', t.group || '', t.metalType || 'Gold', rvQty(t), rvF(t.grossWeight), rvF(t.lessWeight), rvF(t.netWeight), t.purity || '', t.rate || 0, t.totalAmount || 0, t.huid || '', t.counter || t.location || '', t.status || 'In stock']));
  rvCsvDownload('tagged-inventory.csv', lines);
};

window.rvToggleTagCreate = function(open, silent = false) {
  rvTagShowCreate = !!open;
  if (!open && typeof rcTagEdit !== 'undefined') rcTagEdit = '';
  if (!silent) rvRefreshStockHub();
};
window.rvToggleTagCol = function(col, checked) {
  if (checked) rvTagHiddenCols.delete(col); else rvTagHiddenCols.add(col);
  rvRefreshStockHub();
  document.getElementById('rvTagColPicker')?.setAttribute('open', '');
};

window.rvRenderTagInventoryPanel = function(rawRows) {
  window.rvSyncAllPartialTags();
  const rows = rvSortTagRows(rawRows);
  const groups = rvProductGroups();
  const filtered = rows.filter(t => {
    const d = String(t.tagDate || t.createdAt || '').slice(0, 10);
    if (rvTagListFrom && d < rvTagListFrom) return false;
    if (rvTagListTo && d > rvTagListTo) return false;
    if (rvTagListGroup && t.group !== rvTagListGroup) return false;
    if (rvTagListMetal && (t.metalType || 'Gold') !== rvTagListMetal) return false;
    if (rvTagListStatus && (t.status || 'In stock') !== rvTagListStatus) return false;
    if (rvTagListPrintStatus === 'unprinted' && t.lastPrintedAt) return false;
    if (rvTagListPrintStatus === 'printed' && !t.lastPrintedAt) return false;
    if (rvTagListTagNo) {
      const qTag = rvTagListTagNo.trim().toLowerCase();
      if (!String(t.tagCode || '').toLowerCase().includes(qTag)) return false;
    }
    if (rvTagListProduct) {
      const qProd = rvTagListProduct.trim().toLowerCase();
      if (!String(t.product || '').toLowerCase().includes(qProd)) return false;
    }
    if (rvTagListGrossWt) {
      const qGrs = rvTagListGrossWt.trim().toLowerCase();
      const grsStr = (rvF(t.grossWeight) + ' ' + String(t.grossWeight ?? '')).toLowerCase();
      if (!grsStr.includes(qGrs)) return false;
    }
    if (rvTagListSearch) {
      const q = rvTagListSearch.toLowerCase();
      const hay = [t.tagCode, t.product, t.group, t.lotEntry, t.huid, t.supplier, t.counter, t.tray, t.location, t.reference1, rvF(t.grossWeight)].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  const totPcs = filtered.reduce((s, t) => s + rvQty(t), 0);
  const totGross = filtered.reduce((s, t) => s + rvNum(t.grossWeight), 0);
  const totNet = filtered.reduce((s, t) => s + rvNum(t.netWeight), 0);
  const totValue = filtered.reduce((s, t) => s + rvNum(t.totalAmount), 0);

  const allCols = ['Tag Date','Tag No','Lot No','Product','Model','Group','Metal','Qty','Grs Wt','Net Wt','Wst','MC','Rate/G','Sales Value','Product Size','Di.Pcs','Di.Carat','HUID','Counter','Tray','Reference 1','Status'];
  const keepIdx = allCols.map((c, i) => !rvTagHiddenCols.has(c) ? i : -1).filter(i => i >= 0);
  const colPicker = '<details id="rvTagColPicker" style="position:relative;display:inline-block"><summary class="gl-dt-btn" style="padding:5px 10px;font-size:12px;cursor:pointer;white-space:nowrap">Display Columns (' + keepIdx.length + '/' + allCols.length + ')</summary><div style="position:absolute;right:0;z-index:40;min-width:210px;max-height:260px;overflow:auto;padding:10px;border:1px solid var(--line,#ccc);border-radius:8px;background:var(--white,#fff);box-shadow:0 8px 24px rgba(0,0,0,.14);display:grid;gap:5px">'
    + allCols.map(c => '<label style="font-size:12px;display:flex;align-items:center;gap:6px"><input type="checkbox" ' + (!rvTagHiddenCols.has(c) ? 'checked' : '') + ' onchange="rvToggleTagCol(\'' + esc(c) + '\',this.checked)"> ' + esc(c) + '</label>').join('')
    + '</div></details>';

  const bulkBar = '<div id="rvBulkActionBar" style="display:' + (rvSelectedTagIds.size > 0 ? 'flex' : 'none') + ';flex-wrap:wrap;gap:6px;align-items:center;padding:8px 10px;margin-bottom:8px;border:1px solid #d4af37;border-radius:9px;background:#fdf8ea"><b id="rvBulkSelCount">' + rvSelectedTagIds.size + ' selected:</b>'
    + '<button type="button" onclick="rvPrintSelectedCopies()" style="border-color:#0f4c32;color:#0f4c32;font-weight:700">📋 Print Copies (2x/3x)</button>'
    + '<button type="button" onclick="rvBulkSetPrintedFlag(true)" title="Mark selected tags as already printed">✅ Mark Printed</button>'
    + '<button type="button" onclick="rvBulkSetPrintedFlag(false)" title="Put selected tags back in New/Unprinted queue">🔄 Mark New</button>'
    + '<select id="rvBulkStatusSel" style="min-height:32px;height:32px;padding:2px 8px"><option value="">Change Status...</option><option value="In stock">In stock</option><option value="Reserved">Reserved</option><option value="Removed">Removed</option></select>'
    + '<button type="button" onclick="rvBulkUpdateTagStatus()">Apply Status</button>'
    + '<input id="rvBulkCounterIn" placeholder="Move to Counter / Tray" style="min-height:32px;height:32px;padding:2px 8px;max-width:165px">'
    + '<button type="button" onclick="rvBulkMoveTagCounter()">Move</button>'
    + '<button type="button" onclick="rvExportSelectedTagsCsv()">📊 Export Selected</button>'
    + '<button type="button" class="rb-delete-btn" onclick="rvBulkDeleteSelectedTags()">🗑 Delete Selected</button>'
    + '<button type="button" onclick="rvSelectedTagIds.clear();rvRefreshStockHub()">Clear</button></div>';

  const nonTagProds = new Set(rcDocs('retail-product').filter(p => p.isNonTagItem).map(p => String(p.name || '').trim().toLowerCase()));
  const pendingLots = (window.rvLots ? window.rvLots() : rcDocs('retail-lot')).map(l => {
    const taggableItems = (l.items || []).filter(x => !nonTagProds.has(String(x.product || '').trim().toLowerCase()));
    const lTags = rows.filter(t => String(t.lotEntry || '').trim().toLowerCase() === String(l.entryNo || '').trim().toLowerCase());
    const totQty = taggableItems.reduce((a, x) => a + (Number(x.qty ?? x.pieces) || 0), 0);
    const totWt = taggableItems.reduce((a, x) => a + (Number(x.weight ?? x.grossWeight) || 0), 0);
    const tagQty = lTags.reduce((a, t) => a + (Number(t.origPieces ?? t.pieces) || 1), 0);
    const tagWt = lTags.reduce((a, t) => a + (Number(t.origGrossWeight ?? t.grossWeight) || 0), 0);
    const remQty = Math.max(0, totQty - tagQty);
    const remWt = Math.max(0, totWt - tagWt);
    return { lot: l, remQty, remWt };
  }).filter(x => x.lot.status !== 'Closed' && (x.remQty > 0 || x.remWt > 0.001));
  const pendingLotBar = pendingLots.length
    ? '<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:8px 10px;margin:0 0 10px;border:1px solid var(--line);border-radius:10px;background:var(--soft)"><strong style="font-size:12.5px">📦 Pending Lots to Tag (' + pendingLots.length + '):</strong>'
      + pendingLots.slice(0, 8).map(x => '<button type="button" class="gl-dt-btn" style="padding:4px 9px;font-size:12px" onclick="rvGenerateTagsFromLot(\'' + esc(x.lot.id) + '\')">＋ ' + esc(x.lot.entryNo) + (x.lot.ledgerName ? ' · ' + esc(x.lot.ledgerName) : '') + ' (' + x.remQty + ' pcs · ' + rvF(x.remWt) + 'g)</button>').join('')
      + '</div>'
    : '';

  const unprintedCount = rows.filter(t => t && !t.lastPrintedAt && String(t.status || 'In stock') !== 'Sold').length;
  const lastBatchCount = rvGetLastPrintedIds().length;
  const sortMode = window.rvTagSortBy || 'tag-asc';
  return '<section class="panel"><div class="rc-section-title" style="flex-wrap:wrap;gap:8px"><div><h2>Tagging :: Lists (' + filtered.length + ' of ' + rows.length + ' · ' + totPcs + ' pcs · Net ' + rvF(totNet) + ' g)</h2><p class="muted">Sorted cleanly in Tag No order (1, 2, 3…). Use 1-Click Print New, Print Range, Reprint Last Batch, or Quick Select.</p></div>'
    + '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">'
    + (unprintedCount ? '<button type="button" onclick="rvPrintUnprintedTags()" style="background:linear-gradient(135deg,#0f4c32,#15803d);color:#fff;border:1.5px solid #d4af37;font-weight:800">🖨 Print New / Unprinted (' + unprintedCount + ')</button>' : '')
    + '<button type="button" id="rvBulkPrintBtn" onclick="rvPrintSelectedTags()">🖨 Print QR (' + rvSelectedTagIds.size + ')</button>'
    + '<button type="button" onclick="rvPrintTagRange()" title="Type a Tag No range like 10-25 to print immediately">🔢 Print Range</button>'
    + (lastBatchCount ? '<button type="button" onclick="rvReprintLastBatch()" title="Reprint the exact last printed batch (' + lastBatchCount + ' tags)">🔁 Reprint Last (' + lastBatchCount + ')</button>' : '')
    + '<select onchange="if(this.value){rvSelectQuickTags(this.value);this.value=\'\'}" style="min-height:36px;padding:4px 8px;border-radius:8px;border:1px solid var(--line);font-size:12px;font-weight:700;color:#0f4c32"><option value="">☑ Quick Select…</option><option value="unprinted">🆕 New / Unprinted (' + unprintedCount + ')</option><option value="lastbatch">⚡ Last Entered Batch</option><option value="today">📅 Today\'s Tags</option><option value="yesterday">📅 Yesterday\'s Tags</option><option value="last5">🕒 Last 5 Tags</option><option value="last10">🕒 Last 10 Tags</option><option value="last20">🕒 Last 20 Tags</option><option value="last50">🕒 Last 50 Tags</option><option value="range">🔢 Tag No Range (e.g. 120-135)</option><option value="lot">📦 By Lot No…</option><option value="visible">👁 All Visible / Filtered</option><option value="invert">🔄 Invert Selection</option></select>'
    + '<select onchange="rvSetTagSortBy(this.value)" title="Sort Tag List" style="min-height:36px;padding:4px 8px;border-radius:8px;border:1px solid var(--line);font-size:12px;font-weight:700">'
      + '<option value="tag-asc"' + (sortMode === 'tag-asc' ? ' selected' : '') + '>↕ Tag No: 1 → 9</option>'
      + '<option value="tag-desc"' + (sortMode === 'tag-desc' ? ' selected' : '') + '>↕ Tag No: 9 → 1</option>'
      + '<option value="latest"' + (sortMode === 'latest' ? ' selected' : '') + '>🆕 Latest Entry First</option>'
      + '<option value="gross-asc"' + (sortMode === 'gross-asc' ? ' selected' : '') + '>⚖ Gross Wt: Low → High</option>'
      + '<option value="gross-desc"' + (sortMode === 'gross-desc' ? ' selected' : '') + '>⚖ Gross Wt: High → Low</option>'
      + '<option value="product-asc"' + (sortMode === 'product-asc' ? ' selected' : '') + '>📦 Product A → Z</option>'
      + '<option value="lot-asc"' + (sortMode === 'lot-asc' ? ' selected' : '') + '>🏷 Lot No Order</option>'
    + '</select>'
    + colPicker + '<button type="button" onclick="rvExportTagsCsv()">Export CSV</button><button type="button" onclick="rvToggleTagCreate(true);setTimeout(()=>window.rcOpenTagSizeMatrixModal&&rcOpenTagSizeMatrixModal(),30)" style="border-color:#0f4c32;color:#0f4c32;background:#ecfdf5;font-weight:750">📐 Size Matrix</button><button type="button" class="primary" onclick="rvToggleTagCreate(true)">＋ Create</button></div></div>'
    + pendingLotBar
    + bulkBar
    + '<div class="rv-filters">'
    + '<label>Tag No<input type="search" data-rv-filter="tag" value="' + esc(rvTagListTagNo) + '" oninput="rvTagFilterLive(\'tag\',this)" placeholder="Tag No"></label>'
    + '<label>Product<input type="search" data-rv-filter="product" value="' + esc(rvTagListProduct) + '" oninput="rvTagFilterLive(\'product\',this)" placeholder="Product"></label>'
    + '<label>Gross Wt (g)<input type="search" inputmode="decimal" data-rv-filter="gross" value="' + esc(rvTagListGrossWt) + '" oninput="rvTagFilterLive(\'gross\',this)" placeholder="e.g. 12.500"></label>'
    + '<label>Search<input type="search" data-rv-filter="all" value="' + esc(rvTagListSearch) + '" oninput="rvTagFilterLive(\'all\',this)" placeholder="HUID, Lot, Tray"></label>'
    + '<label>From<input type="date" value="' + esc(rvTagListFrom) + '" onchange="rvTagListFrom=this.value;rvRefreshStockHub()"></label>'
    + '<label>To<input type="date" value="' + esc(rvTagListTo) + '" onchange="rvTagListTo=this.value;rvRefreshStockHub()"></label>'
    + '<label>Group<select onchange="rvTagListGroup=this.value;rvRefreshStockHub()">' + rvOptions(groups, rvTagListGroup, 'All Groups') + '</select></label>'
    + '<label>Metal<select onchange="rvTagListMetal=this.value;rvRefreshStockHub()">' + rvOptions(['Gold','Silver','Diamond','Platinum','Gift Item','Other'], rvTagListMetal, 'All Metals') + '</select></label>'
    + '<label>Status<select onchange="rvTagListStatus=this.value;rvRefreshStockHub()">' + rvOptions(['In stock','Partially Sold','Reserved','Sold','Issued','In-Transit','Removed','Returned to supplier'], rvTagListStatus, 'All Status') + '</select></label>'
    + '<label>Print<select onchange="rvTagListPrintStatus=this.value;rvRefreshStockHub()"><option value="">All Print</option><option value="unprinted"' + (rvTagListPrintStatus === 'unprinted' ? ' selected' : '') + '>🆕 New / Unprinted</option><option value="printed"' + (rvTagListPrintStatus === 'printed' ? ' selected' : '') + '>✅ Printed Only</option></select></label>'
    + '<button type="button" onclick="rvTagListSearch=rvTagListTagNo=rvTagListProduct=rvTagListGrossWt=rvTagListFrom=rvTagListTo=rvTagListGroup=rvTagListMetal=rvTagListStatus=rvTagListPrintStatus=\'\';rvRefreshStockHub()">Reset</button>'
    + '</div>'
    + (filtered.length ? '<div class="rv-table-wrap"><table class="rv-table"><thead><tr><th><input type="checkbox" id="rvTagSelectAllChk" title="Select all" onchange="rvToggleSelectAllTags(this.checked)"></th>'
      + keepIdx.map(i => '<th>' + esc(allCols[i]) + '</th>').join('') + '<th>Actions</th></tr></thead><tbody>'
      + filtered.map(t => {
        const isPartialActive = String(t.status || '') === 'Partially Sold' && Number(t.origPieces || 0) > 0;
        const qtyCell = isPartialActive ? ('<b>' + rvQty(t) + '</b> <small class="muted">/ ' + rvNum(t.origPieces) + '</small>') : rvQty(t);
        const grossCell = isPartialActive ? (rvF(t.grossWeight) + ' <small class="muted">/ ' + rvF(t.origGrossWeight) + '</small>') : rvF(t.grossWeight);
        const netCell = isPartialActive ? ('<b>' + rvF(t.netWeight) + '</b> <small class="muted">/ ' + rvF(t.origNetWeight) + '</small>') : ('<b>' + rvF(t.netWeight) + '</b>');
        const statusCell = isPartialActive
          ? '<span style="padding:2px 7px;border-radius:999px;background:#fef3c7;color:#92400e;font-size:10.5px;font-weight:700;white-space:nowrap">Partially Sold (' + rvNum(t.soldPieces) + ' sold)</span>'
          : esc(t.status || 'In stock');
        const printBadge = !t.lastPrintedAt && String(t.status || 'In stock') !== 'Sold'
          ? ' <span style="padding:1px 5px;border-radius:999px;background:#dcfce7;color:#166534;font-size:9.5px;font-weight:800;vertical-align:middle">NEW</span>'
          : (t.lastPrintedAt ? ' <span title="Printed ' + (t.printCount || 1) + ' time(s)" style="padding:1px 5px;border-radius:999px;background:#f1f5f9;color:#475569;font-size:9.5px;font-weight:700;vertical-align:middle">✓' + ((t.printCount || 1) > 1 ? '×' + t.printCount : '') + '</span>' : '');
        const cells = [
          esc(t.tagDate || '—'), '<b>' + esc(t.tagCode) + '</b>' + printBadge, esc(t.lotEntry || '—'), esc(t.product), esc(t.model || '—'), esc(t.group || '—'),
          esc(t.metalType || 'Gold'), qtyCell, grossCell, netCell,
          (t.wastage || 0) + (t.wastageMode === 'grams' ? 'g' : '%'), rateMoney(t.makingRate || 0),
          rateMoney(t.rate), '<b>' + rateMoney(t.totalAmount) + '</b>', esc(t.size || '—'),
          n(t.stonePieces || 0), rvF(t.stoneCarat || 0), esc(t.huid || '—'), esc(t.counter || '—'), esc(t.tray || '—'), esc(t.reference1 || '—'), statusCell
        ];
        return '<tr><td><input type="checkbox" data-rv-tag-chk="' + esc(t.id) + '" ' + (rvSelectedTagIds.has(t.id) ? 'checked' : '') + ' onchange="rvToggleSelectTag(\'' + esc(t.id) + '\',this.checked)"></td>'
          + keepIdx.map(i => '<td>' + cells[i] + '</td>').join('')
          + '<td style="white-space:nowrap"><button type="button" onclick="rcEditTag(\'' + esc(t.id) + '\')">Edit</button> <button type="button" onclick="rcPrintOneTag(\'' + esc(t.id) + '\')">Print</button> <button type="button" onclick="rcDuplicateTag(\'' + esc(t.id) + '\')">Copy</button> <button type="button" class="rb-delete-btn" onclick="rcDeleteTag(\'' + esc(t.id) + '\')">Delete</button></td></tr>';
      }).join('')
      + '</tbody><tfoot><tr><th></th>' + keepIdx.map(i => {
        const col = allCols[i];
        if (col === 'Tag Date' || col === 'Tag No') return i === keepIdx[0] ? '<th>TOTAL (' + filtered.length + ')</th>' : '<th></th>';
        if (col === 'Qty') return '<th>' + totPcs + '</th>';
        if (col === 'Grs Wt') return '<th>' + rvF(totGross) + '</th>';
        if (col === 'Net Wt') return '<th>' + rvF(totNet) + '</th>';
        if (col === 'Sales Value') return '<th>' + rateMoney(totValue) + '</th>';
        return '<th></th>';
      }).join('') + '<th></th></tr></tfoot></table></div>' : '<p class="rv-no-tags">No tags match these filters. Click <b>＋ Create</b> to build a tag batch.</p>')
    + '</section>';
};
window.rvBulkUpdateTagStatus = function() {
  const st = document.getElementById('rvBulkStatusSel')?.value;
  if (!st) return say('Choose a target status first.');
  if (!rvSelectedTagIds.size) return say('Select at least one tag.');
  if(rcDocs('retail-tagging').some(tag=>rvSelectedTagIds.has(tag.id)&&(tag.supplierReturnId||tag.supplierPartialReturnId||tag.soldBySaleId||(tag.partialSales&&tag.partialSales.length)||tag.transferId)))return say('Deselect tags with active sales, transfers or supplier returns.');
  let count = 0;
  const now = new Date().toISOString();
  for (const t of rcDocs('retail-tagging')) {
    if (rvSelectedTagIds.has(t.id)) { t.status = st; t.updatedAt = now; count++; }
  }
  rvSelectedTagIds.clear();
  save(); rvRefreshStockHub();
  say('Updated status to "' + st + '" for ' + count + ' tag(s).');
};
window.rvBulkMoveTagCounter = function() {
  const val = String(document.getElementById('rvBulkCounterIn')?.value || '').trim();
  if (!val) return say('Enter a Counter or Tray name to move selected tags.');
  if (!rvSelectedTagIds.size) return say('Select at least one tag.');
  if(rcDocs('retail-tagging').some(tag=>rvSelectedTagIds.has(tag.id)&&(tag.supplierReturnId||tag.supplierPartialReturnId||tag.soldBySaleId||(tag.partialSales&&tag.partialSales.length)||tag.transferId)))return say('Deselect tags with active sales, transfers or supplier returns.');
  let count = 0;
  const now = new Date().toISOString();
  for (const t of rcDocs('retail-tagging')) {
    if (rvSelectedTagIds.has(t.id)) { t.counter = val; t.updatedAt = now; count++; }
  }
  rvSelectedTagIds.clear();
  save(); rvRefreshStockHub();
  say('Moved ' + count + ' tag(s) to "' + val + '".');
};

// ======================== STOCK VERIFICATION (5 WORKFLOWS) ========================
function rvScope(row) {
  return Array.isArray(row.stock) ? row.stock : rvTags().filter(t => (row.scope === 'group' ? t.group === row.group : row.scope === 'product' ? t.group === row.group && t.product === row.product : row.scope === 'counter' ? ((t.counter || t.location) === row.counter && (!row.group || t.group === row.group) && (!row.product || t.product === row.product)) : true));
}
function rvSnapshot(row) {
  row.stock = rvTags().filter(t => (row.scope === 'group' ? t.group === row.group : row.scope === 'product' ? t.group === row.group && t.product === row.product : row.scope === 'counter' ? ((t.counter || t.location) === row.counter && (!row.group || t.group === row.group) && (!row.product || t.product === row.product)) : true)).map(t => ({ id: t.id, tagCode: t.tagCode, rfidUid: t.rfidUid || '', product: t.product, group: t.group, counter: t.counter, location: t.location, huid: t.huid, pieces: rvQty(t), grossWeight: rvWeight(t) }));
}
function rvMarked(row) { const ids = new Set(row.verifiedIds || []); return rvScope(row).filter(t => ids.has(t.id)); }
function rvSummary(row) {
  const available = rvScope(row), verified = rvMarked(row), missing = available.filter(t => !(row.verifiedIds || []).includes(t.id));
  return { available: rvStats(available), verified: rvStats(verified), missing: rvStats(missing), invalid: (row.invalidCodes || []).length, scanned: (row.scans || []).length };
}
function rvCard(label, x) { return '<div class="rv-stat"><small>' + label + '</small><b>' + x.tags + ' tags · ' + x.qty + ' pcs</b><span>' + rvF(x.weight) + ' g</span></div>'; }

window.rvDeleteSession = function(id) {
  rvDeleteCustomDoc(id, 'Stock verification session');
};

function rvList(scope) {
  const rows = rvRows().filter(x => x.scope === scope && (!rvDate || rvDateText(x.date) === rvDate) && (!rvSearch || [x.group, x.product, x.counter, x.name].join(' ').toLowerCase().includes(rvSearch.toLowerCase()))).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  const title = scope === 'group' ? 'Stock Verification By Product Group' : scope === 'product' ? 'Stock Verification By Product' : 'Stock Verification By Counter';
  const body = rows.map(r => {
    const s = rvSummary(r), name = r.scope === 'counter' ? (r.counter || 'Unassigned counter') : (r.group || 'All groups') + (r.product ? ' / ' + r.product : '');
    return '<tr><td><b>' + esc(name) + '</b><small>' + esc(rvDateText(r.date)) + '</small></td><td>' + s.available.tags + ' / ' + s.available.qty + ' / ' + rvF(s.available.weight) + '</td><td>' + s.verified.tags + ' / ' + s.verified.qty + ' / ' + rvF(s.verified.weight) + '</td><td>' + s.invalid + '</td><td>' + s.missing.tags + ' / ' + s.missing.qty + ' / ' + rvF(s.missing.weight) + '</td><td><span class="rv-status">' + esc(r.status || 'In progress') + '</span></td><td style="white-space:nowrap"><button type="button" onclick="rvEdit(\'' + esc(r.id) + '\')">Open</button> <button type="button" class="rb-delete-btn" onclick="rvDeleteSession(\'' + esc(r.id) + '\')">Delete</button></td></tr>';
  }).join('');
  return '<section class="panel"><div class="rc-section-title"><div><h2>' + title + ' :: Lists</h2><p class="muted">Available, verified, invalid and missing stock · Count / Qty / Weight g</p></div><button class="primary" type="button" onclick="rvOpen(\'' + scope + '-create\')">＋ Create</button></div><div class="rv-filters"><label>Search<input type="search" value="' + esc(rvSearch) + '" onchange="rvSearch=this.value;rvRefreshBody()" placeholder="Group, product or counter"></label><label>Verify date<input type="date" value="' + esc(rvDate) + '" onchange="rvDate=this.value;rvRefreshBody()"></label><button type="button" onclick="rvSearch=rvDate=\'\';rvRefreshBody()">Reset</button><button type="button" onclick="rvExport(\'' + scope + '\')">CSV</button><button type="button" onclick="window.print()">Print / PDF</button></div><div class="rv-table-wrap"><table class="rv-table"><thead><tr><th>Scope / date</th><th>Available (Cnt/Qty/Wt)</th><th>Verified (Cnt/Qty/Wt)</th><th>Invalid</th><th>Missing (Cnt/Qty/Wt)</th><th>Status</th><th>Action</th></tr></thead><tbody>' + (body || '<tr><td colspan="7" class="rv-empty">No verification sessions yet. Click ＋ Create to start.</td></tr>') + '</tbody></table></div><p class="rv-hint">' + rows.length + ' session(s). Verification records audit physical tags against stock.</p></section>';
}

window.rvOpenCameraScan = function() {
  if (typeof window.openQrScanner === 'function') {
    window.openQrScanner({
      title: 'Scan Tag / QR for Verification',
      onScan: code => {
        const inp = document.getElementById('rvScan');
        if (inp) { inp.value = code; rvScan(); }
      }
    });
  } else say('Enter or scan tag code in the input box.');
};

function rvCreate(scope) {
  const r = rvDraft || { scope, date: rvToday(), verifiedIds: [], invalidCodes: [], scans: [], status: 'In progress' }, available = rvScope(r), verified = rvMarked(r), verSet = new Set(r.verifiedIds || []), missing = available.filter(t => !verSet.has(t.id)), s = rvSummary(r), group = rvProductGroups(), products = rvProducts(r.group), counters = rvCounters();
  const select = '<div class="rv-fields"><label>Verify date *<input id="rvDateInput" type="date" value="' + esc(rvDateText(r.date)) + '" onchange="rvField(\'date\',this.value)"></label>' + (scope !== 'rfid' && scope !== 'audit' ? '<label>Product group<select id="rvGroup" onchange="rvField(\'group\',this.value)">' + rvOptions(group, r.group, 'Select group') + '</select></label>' : '') + (scope === 'product' || scope === 'counter' ? '<label>Product<select onchange="rvField(\'product\',this.value)">' + rvOptions(products, r.product, 'Select product') + '</select></label>' : '') + (scope === 'counter' ? '<label>Counter *<select onchange="rvField(\'counter\',this.value)">' + rvOptions(counters, r.counter, 'Select counter') + '</select></label>' : '') + (scope === 'audit' ? '<label>Audit name *<input value="' + esc(r.name || '') + '" oninput="rvField(\'name\',this.value)" placeholder="e.g. Morning stock audit"></label>' : '') + '<label>Status<select onchange="rvField(\'status\',this.value)">' + ['In progress','Completed'].map(x => '<option ' + (r.status === x ? 'selected' : '') + '>' + x + '</option>').join('') + '</select></label></div>';
  const rows = (a, checked) => a.map(t => '<tr><td>' + esc(t.tagCode || '') + '</td><td>' + esc(t.product || '') + '</td><td>' + esc(t.huid || '—') + '</td><td>' + rvQty(t) + '</td><td>' + rvF(rvWeight(t)) + '</td><td>' + (checked ? '<button type="button" onclick="rvUnscan(\'' + esc(t.id) + '\')">Undo</button>' : '—') + '</td></tr>').join('');
  const tbl = (title, a, checked) => '<section class="rv-list"><div class="rc-section-title"><h3>' + title + '</h3><strong>' + a.length + ' tags · ' + rvStats(a).qty + ' pcs · ' + rvF(rvStats(a).weight) + ' g</strong></div>' + (a.length ? '<div class="rv-table-wrap"><table class="rv-table"><thead><tr><th>Tag No</th><th>Product Name</th><th>HUID</th><th>Qty</th><th>Weight g</th><th></th></tr></thead><tbody>' + rows(a, checked) + '</tbody></table></div>' : '<p class="rv-no-tags">No tags found in this selection.</p>') + '</section>';
  return '<section class="panel rv-create"><div class="rc-section-title"><div><h2>Stock Verification :: ' + (scope === 'audit' ? 'RFID Audit' : scope === 'rfid' ? 'RFID Session' : 'Create') + '</h2><p class="muted">' + (scope === 'group' ? 'By product group' : scope === 'product' ? 'By product' : scope === 'counter' ? 'By counter' : scope === 'rfid' ? 'RFID reader / keyboard scan' : 'Audit all tagged stock') + ' · Scan tag code, HUID or RFID UID to verify.</p></div><button type="button" onclick="rvOpen(\'' + (scope === 'audit' ? 'rfid-audit' : scope === 'rfid' ? 'rfid-list' : scope + '-list') + '\')">← Back to Lists</button></div>' + select + '<div class="rv-scan" style="display:flex;gap:8px;align-items:flex-end;flex-wrap:wrap"><label style="flex:1;min-width:220px">Enter or scan tag code / HUID / RFID<input id="rvScan" autocomplete="off" placeholder="Scan or type a tag, then press Enter" onkeydown="if(event.key===\'Enter\'){event.preventDefault();rvScan()}"></label><button type="button" onclick="rvOpenCameraScan()">📷 Scan QR</button><button type="button" class="primary" onclick="rvScan()">Verify tag</button></div><div class="rv-summary">' + rvCard('Available', s.available) + rvCard('Verified', s.verified) + rvCard('Missing', s.missing) + '<div class="rv-stat"><small>Invalid scans</small><b>' + s.invalid + '</b><span>' + s.scanned + ' total scans</span></div></div>' + (r.invalidCodes?.length ? '<p class="rv-invalid">Invalid: ' + esc(r.invalidCodes.join(', ')) + '</p>' : '') + tbl('Missing / Unscanned tags', missing, false) + tbl('Verified tags', verified, true) + tbl('Available tags', available, false) + '<div class="rv-actions"><button type="button" onclick="rvSave(false)">Save progress</button><button type="button" class="primary" onclick="rvSave(true)">Complete verification</button><button type="button" onclick="window.print()">Print / PDF</button></div></section>';
}

function rvRfidList(audit) {
  const rows = rvRows().filter(x => x.scope === (audit ? 'audit' : 'rfid') && (!rvRfidFrom || x.date >= rvRfidFrom) && (!rvRfidTo || x.date <= rvRfidTo)).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  return '<section class="panel"><div class="rc-section-title"><div><h2>' + (audit ? 'RFID Stock Verification Audit :: Lists' : 'RFID Stock Verification :: Lists') + '</h2><p class="muted">' + (audit ? 'Audit name, status, scan times and tag totals' : 'Scan sessions with available, scanned and verified tag totals') + '</p></div><button class="primary" type="button" onclick="rvStart(\'' + (audit ? 'audit' : 'rfid') + '\')">＋ New ' + (audit ? 'audit' : 'session') + '</button></div><div class="rv-filters"><label>From date<input type="date" value="' + esc(rvRfidFrom) + '" onchange="rvRfidFrom=this.value;rvRefreshBody()"></label><label>To date<input type="date" value="' + esc(rvRfidTo) + '" onchange="rvRfidTo=this.value;rvRefreshBody()"></label><button type="button" onclick="rvRfidFrom=rvRfidTo=\'\';rvRefreshBody()">Reset</button><button type="button" onclick="rvExport(\'' + (audit ? 'audit' : 'rfid') + '\')">CSV</button><button type="button" onclick="window.print()">Print / PDF</button></div><div class="rv-table-wrap"><table class="rv-table"><thead><tr>' + (audit ? '<th>Audit name</th><th>Status</th>' : '') + '<th>Date</th><th>First scan</th><th>Last scan</th><th>Available</th><th>Scanned</th><th>Verified</th><th>Action</th></tr></thead><tbody>' + (rows.map(r => { const s = rvSummary(r), scans = r.scans || []; return '<tr>' + (audit ? '<td><b>' + esc(r.name || '—') + '</b></td><td>' + esc(r.status || 'In progress') + '</td>' : '') + '<td>' + esc(rvDateText(r.date)) + '</td><td>' + esc(scans[0]?.at?.slice(11, 16) || '—') + '</td><td>' + esc(scans.at(-1)?.at?.slice(11, 16) || '—') + '</td><td>' + s.available.tags + '</td><td>' + s.scanned + '</td><td>' + s.verified.tags + '</td><td style="white-space:nowrap"><button type="button" onclick="rvEdit(\'' + esc(r.id) + '\')">Open</button> <button type="button" class="rb-delete-btn" onclick="rvDeleteSession(\'' + esc(r.id) + '\')">Delete</button></td></tr>'; }).join('') || '<tr><td class="rv-empty" colspan="' + (audit ? 9 : 7) + '">No sessions yet. Click ＋ New to start.</td></tr>') + '</tbody></table></div></section>';
}

function rvVerificationBody() {
  const scope = rvTab.split('-')[0];
  if (rvTab.endsWith('create')) return rvCreate(scope);
  if (rvTab === 'rfid-list') return rvDraft?.scope === 'rfid' ? rvCreate('rfid') : rvRfidList(false);
  if (rvTab === 'rfid-audit') return rvDraft?.scope === 'audit' ? rvCreate('audit') : rvRfidList(true);
  return rvList(scope);
}
window.rvView = function() {
  const top = '<section class="panel rv-top"><div class="rc-section-title"><div><h2>Stock Verification</h2><p class="muted">Scan tagged stock and compare it with available inventory.</p></div><span>Retail stock</span></div><nav class="rv-tabs" aria-label="Stock verification views">' + RV_TABS.map(([k, v]) => '<button type="button" class="' + (rvTab === k ? 'active' : '') + '" onclick="rvOpen(\'' + k + '\')">' + esc(v) + '</button>').join('') + '</nav></section>';
  return top + rvVerificationBody();
};
window.rvRefreshBody = function() { rvRefreshStockHub(); };
window.rvOpen = function(tab) {
  if (!RV_TABS.some(x => x[0] === tab)) return;
  rvTab = tab; rvDraft = null;
  if (tab.startsWith('group')) rvStockPage = 'verify-group';
  else if (tab.startsWith('product')) rvStockPage = 'verify-product';
  else if (tab.startsWith('counter')) rvStockPage = 'verify-counter';
  else if (tab === 'rfid-list') rvStockPage = 'verify-rfid';
  else if (tab === 'rfid-audit') rvStockPage = 'verify-audit';
  rvRefreshStockHub();
  window.scrollTo?.(0, 0);
};
window.rvStart = function(scope) { rvDraft = { scope, date: rvToday(), verifiedIds: [], invalidCodes: [], scans: [], status: 'In progress' }; rvSnapshot(rvDraft); rvTab = scope === 'audit' ? 'rfid-audit' : 'rfid-list'; rvRefreshStockHub(); };
window.rvEdit = function(id) { const r = rvRows().find(x => x.id === id); if (!r) return; rvDraft = structuredClone(r); rvTab = r.scope === 'audit' ? 'rfid-audit' : r.scope === 'rfid' ? 'rfid-list' : r.scope + '-create'; rvRefreshStockHub(); };
window.rvField = function(key, value) {
  if (!rvDraft) rvDraft = { scope: rvTab.split('-')[0], date: rvToday(), verifiedIds: [], invalidCodes: [], scans: [], status: 'In progress' };
  if (['group','product','counter'].includes(key) && (rvDraft.scans || []).length) { say('Start a new session to change the scope after scanning.'); rvRefreshStockHub(); return; }
  rvDraft[key] = value;
  if (key === 'group') rvDraft.product = '';
  if (['group','product','counter'].includes(key)) { rvSnapshot(rvDraft); rvRefreshStockHub(); }
};
window.rvScan = function() {
  const input = document.getElementById('rvScan'), code = String(input?.value || '').trim();
  if (!code) return;
  const r = rvDraft || { scope: rvTab.split('-')[0], date: document.getElementById('rvDateInput')?.value || rvToday(), group: document.getElementById('rvGroup')?.value || '', verifiedIds: [], invalidCodes: [], scans: [], status: 'In progress' };
  rvDraft = r;
  if (!r.stock) rvSnapshot(r);
  if (r.scope === 'group' && !r.group || r.scope === 'product' && (!r.group || !r.product) || r.scope === 'counter' && !r.counter) return say('Select a verification scope before scanning.');
  const t = rvScope(r).find(x => [x.tagCode, x.huid, x.rfidUid].some(y => String(y || '').toLowerCase() === code.toLowerCase()));
  if ((r.scans || []).some(x => x.code.toLowerCase() === code.toLowerCase())) return say('This tag was already scanned.');
  r.scans.push({ code, at: new Date().toISOString(), tagId: t?.id || '' });
  if (t) r.verifiedIds.push(t.id); else r.invalidCodes.push(code);
  rvRefreshStockHub();
  document.getElementById('rvScan')?.focus();
  say(t ? 'Tag verified: ' + code : 'Tag not found in selected stock: ' + code);
};
window.rvUnscan = function(id) { if (!rvDraft) return; rvDraft.verifiedIds = (rvDraft.verifiedIds || []).filter(x => x !== id); rvDraft.scans = (rvDraft.scans || []).filter(x => x.tagId !== id); rvRefreshStockHub(); };
window.rvSave = async function(complete) {
  const r = rvDraft;
  if (!r) return say('Select a scope or scan a tag first.');
  if (r.scope === 'group' && !r.group) return say('Select a product group.');
  if (r.scope === 'product' && (!r.group || !r.product)) return say('Select a group and product.');
  if (r.scope === 'counter' && !r.counter) return say('Select a counter.');
  if (r.scope === 'audit' && !String(r.name || '').trim()) return say('Enter an audit name.');
  if (complete && !(await glModalConfirm('Complete this verification session?'))) return;
  if (!r.stock) rvSnapshot(r);
  const now = new Date().toISOString();
  const saved = { ...r, id: r.id || crypto.randomUUID(), kind: 'retail-stock-verification', accountType: 'customer', status: complete ? 'Completed' : r.status || 'In progress', createdAt: r.createdAt || now, updatedAt: now };
  const i = db.retailDocuments.findIndex(x => x.id === saved.id);
  if (i < 0) db.retailDocuments.push(saved); else db.retailDocuments[i] = saved;
  const verifiedSet = new Set(saved.verifiedIds || []);
  if (verifiedSet.size) {
    (db.retailDocuments || []).forEach(doc => {
      if (doc && (doc.kind === 'retail-tagging' || doc.type === 'retail-tagging') && verifiedSet.has(doc.id)) {
        doc.lastVerifiedAt = now;
        doc.scanCount = (Number(doc.scanCount) || 0) + 1;
        doc.updatedAt = now;
      }
    });
  }
  rvDraft = null;
  rvTab = saved.scope === 'audit' ? 'rfid-audit' : saved.scope === 'rfid' ? 'rfid-list' : saved.scope + '-list';
  const pending = save();
  rvRefreshStockHub();
  rcSaveStatus(pending, 'Stock verification');
};
window.rvExport = function(scope) {
  const rows = rvRows().filter(x => x.scope === scope), lines = [['Date','Scope','Group','Product','Counter','Available tags','Available qty','Available weight g','Verified tags','Verified qty','Verified weight g','Invalid','Missing tags','Missing qty','Missing weight g','Status']];
  rows.forEach(r => { const s = rvSummary(r); lines.push([r.date, r.scope, r.group || '', r.product || '', r.counter || '', s.available.tags, s.available.qty, rvF(s.available.weight), s.verified.tags, s.verified.qty, rvF(s.verified.weight), s.invalid, s.missing.tags, s.missing.qty, rvF(s.missing.weight), r.status]); });
  rvCsvDownload('stock-verification-' + scope + '.csv', lines);
};

// ======================== STOCK VOUCHERS (ISSUE / RECEIPT / METAL / STOCK JOURNAL) ========================
const rvDetailedVoucher = kind => ['retail-issue-voucher','retail-receipt-voucher'].includes(kind);
function rvVoucherLineMarkup(item = {}){
  const input = (name,label,value,attrs='') => '<input name="'+name+'" aria-label="'+label+'" value="'+esc(value??'')+'" '+attrs+'>';
  const grams='type="number" min="0" step=".001" style="width:75px"';
  const money='type="number" min="0" step=".01" style="width:85px"';
  return '<tr class="rv-voucher-item">'
    + '<td>'+input('tagCode','Tag or HUID',item.tagCode,'onchange="rvVoucherLookup(this,this.value)" style="width:110px"')
    + '<button type="button" title="Scan tag" aria-label="Scan tag" onclick="rvVoucherScan(this)">⌗</button></td>'
    + '<td>'+input('product','Product',item.product,'list="rvProdDl" required style="width:130px"')+'</td>'
    + '<td><select name="metal" aria-label="Metal">'+['Gold','Silver','Diamond','Platinum','Other'].map(m=>'<option '+(m===(item.metal||'Gold')?'selected':'')+'>'+m+'</option>').join('')+'</select></td>'
    + '<td>'+input('alloy','Alloy',item.alloy,'style="width:75px"')+'</td>'
    + '<td>'+input('pieces','Pieces',item.pieces??1,'type="number" min="1" step="1" required style="width:58px"')+'</td>'
    + '<td>'+input('grossWt','Gross weight',item.grossWt,grams+' required')+'</td>'
    + '<td>'+input('stoneWt','Stone weight',item.stoneWt??0,grams)+'</td>'
    + '<td>'+input('lessWt','Other less weight',item.lessWt??0,grams)+'</td>'
    + '<td><output data-net>'+rvF(item.netWt??Math.max(0,rvNum(item.grossWt)-rvNum(item.lessWt)-rvNum(item.stoneWt)))+'</output></td>'
    + '<td>'+input('purity','Touch percent',item.purity??91.6,'type="number" min="0" max="100" step=".001" required style="width:75px"')+'</td>'
    + '<td><output data-pure>'+rvF(item.pureWt||0)+'</output></td>'
    + '<td>'+input('wastage','Wastage percent',item.wastage??0,'type="number" min="0" step=".001" style="width:75px"')+'</td>'
    + '<td>'+input('rate','Metal rate',item.rate??0,money)+'</td>'
    + '<td>'+input('making','Making charge',item.making??0,money)+'</td>'
    + '<td>'+input('stoneCharge','Stone charge',item.stoneCharge??0,money)+'</td>'
    + '<td>'+input('diamondPcs','Diamond pieces',item.diamondPcs??0,'type="number" min="0" step="1" style="width:62px"')+'</td>'
    + '<td>'+input('diamondCt','Diamond carats',item.diamondCt??0,grams)+'</td>'
    + '<td>'+input('diamondCharge','Diamond charge',item.diamondCharge??0,money)+'</td>'
    + '<td>'+input('otherCharge','Other item charge',item.otherCharge??0,money)+'</td>'
    + '<td><output data-line-amount>'+rateMoney(item.charges??item.otherCharge??0)+'</output></td>'
    + '<td>'+input('itemRemarks','Item remarks',item.itemRemarks,'style="width:110px"')+'</td>'
    + '<td><button type="button" aria-label="Remove item" onclick="rvVoucherRemoveLine(this)">×</button></td></tr>';
}
function rvVoucherItem(row){
  const val = name => row.querySelector('[name="'+name+'"]').value.trim();
  const item = Object.fromEntries(['tagCode','product','metal','alloy','itemRemarks'].map(name=>[name,val(name)]));
  for(const name of ['pieces','grossWt','stoneWt','lessWt','purity','wastage','rate','making','stoneCharge','diamondPcs','diamondCt','diamondCharge','otherCharge']){
    item[name]=rvNum(val(name));
  }
  item.netWt=Number(Math.max(0,item.grossWt-item.lessWt-item.stoneWt).toFixed(3));
  item.pureWt=Number((item.netWt*item.purity/100).toFixed(3));
  item.charges=Number((item.netWt*(1+item.wastage/100)*item.rate+item.making+item.stoneCharge+item.diamondCharge+item.otherCharge).toFixed(2));
  return item;
}
function rvVoucherSettlement(items, values){
  const subtotal=Number(items.reduce((sum,item)=>sum+item.charges,0).toFixed(2));
  const hallmark=rvNum(values.hallmark), labour=rvNum(values.labour);
  const discount=rvNum(values.discount), tcs=rvNum(values.tcs), tds=rvNum(values.tds);
  const cgst=rvNum(values.cgst), sgst=rvNum(values.sgst), igst=rvNum(values.igst);
  const roundOff=rvNum(values.roundOff);
  const charges=Number((subtotal+hallmark+labour-discount+cgst+sgst+igst+tcs-tds+roundOff).toFixed(2));
  return {subtotal,hallmark,labour,discount,cgst,sgst,igst,tcs,tds,roundOff,charges};
}
window.rvVoucherRefreshTotals = form => {
  const output=form.querySelector('[data-voucher-total]');
  if(!output) return;
  const items=[...form.querySelectorAll('.rv-voucher-item')].map(row=>{
    const item=rvVoucherItem(row);
    row.querySelector('[data-net]').textContent=rvF(item.netWt);
    row.querySelector('[data-pure]').textContent=rvF(item.pureWt);
    row.querySelector('[data-line-amount]').textContent=rateMoney(item.charges);
    return item;
  });
  const charges=rvVoucherSettlement(items,Object.fromEntries(new FormData(form))).charges;
  output.textContent=rateMoney(charges);
  const paymentSummary=form.querySelector('[data-voucher-payments]');
  if(paymentSummary){
    const paid=rvVoucherPayments(form).reduce((total,payment)=>total+payment.amount,0);
    paymentSummary.textContent='Paid '+rateMoney(paid)+' · Balance '+rateMoney(charges-paid);
  }
};
window.rvVoucherAddLine = button => {
  button.form.querySelector('.rv-voucher-items').insertAdjacentHTML('beforeend',rvVoucherLineMarkup());
  rvVoucherRefreshTotals(button.form);
};
window.rvVoucherRemoveLine = button => {
  const row=button.closest('tr'), form=button.form;
  if(row.parentElement.children.length===1) return say('Keep at least one voucher item.');
  row.remove();
  rvVoucherRefreshTotals(form);
};
window.rvVoucherLookup = (field,code) => {
  const clean=String(code||'').trim();
  if(!clean) return;
  const tag=rcDocs('retail-tagging').find(item=>[item.tagCode,item.huid].some(id=>String(id||'').trim().toLowerCase()===clean.toLowerCase()));
  if(!tag) return say('Tag not found. You can enter the item manually.');
  const row=field.closest('tr');
  const values={tagCode:tag.tagCode,product:tag.product,metal:tag.metalType,pieces:rvQty(tag),grossWt:tag.grossWeight,stoneWt:tag.stoneWeight,lessWt:tag.lessWeight,touch:tag.purity,wastage:tag.wastage,rate:tag.rate,makingRate:tag.makingRate,diamondPcs:tag.stonePieces,diamondCt:tag.stoneCarat,stoneCharge:tag.stoneCharge};
  for(const [name,value] of Object.entries(values)){
    const el=row.querySelector('[name="'+name+'"]');
    if(el && value!==undefined && value!==null) el.value=value;
  }
  rvVoucherRefreshTotals(field.form);
};
window.rvVoucherScan = button => {
  if(typeof window.openQrScanner!=='function') return say('Enter the tag code in the item row.');
  const field=button.closest('tr').querySelector('[name="tagCode"]');
  window.openQrScanner({title:'Scan voucher item tag',onScan:code=>{
    if(!field.isConnected) return;
    field.value=code;
    rvVoucherLookup(field,code);
  }});
};
function rvVoucherPaymentMarkup(payment = {}){
  return '<tr class="rv-voucher-payment">'
    + '<td><select name="paymentType" aria-label="Payment type">'+['Cash','Bank Transfer','UPI','Card','Cheque'].map(type=>'<option '+(type===payment.type?'selected':'')+'>'+type+'</option>').join('')+'</select></td>'
    + '<td><input name="paymentAccount" aria-label="Cash or bank account" value="'+esc(payment.account||'')+'"></td>'
    + '<td><input name="paymentAmount" aria-label="Payment amount" type="number" min=".01" step=".01" required value="'+esc(payment.amount??'')+'"></td>'
    + '<td><input name="paymentReference" aria-label="Payment reference" value="'+esc(payment.reference||'')+'"></td>'
    + '<td><button type="button" aria-label="Remove payment" onclick="rvVoucherRemovePayment(this)">×</button></td></tr>';
}
function rvVoucherPayments(form){
  return [...form.querySelectorAll('.rv-voucher-payment')].map(row=>{
    const get=name=>row.querySelector('[name="'+name+'"]').value.trim();
    return {type:get('paymentType'),account:get('paymentAccount'),amount:rvNum(get('paymentAmount')),reference:get('paymentReference')};
  });
}
window.rvVoucherAddPayment = button => {
  button.form.querySelector('.rv-voucher-payments').insertAdjacentHTML('beforeend',rvVoucherPaymentMarkup());
  rvVoucherRefreshTotals(button.form);
};
window.rvVoucherRemovePayment = button => {
  const form=button.form;
  button.closest('tr').remove();
  rvVoucherRefreshTotals(form);
};
function rvVoucherReferenceOptions(kind){
  if(kind==='retail-receipt-voucher'){
    return rcDocs('retail-lot').filter(lot=>lot.id && lot.entryNo)
      .map(lot=>({id:lot.id,number:lot.entryNo,detail:lot.ledgerName||''}));
  }
  return (typeof rpDocs==='function'?rpDocs('old-purchase'):[]).filter(purchase=>purchase.id && purchase.documentNo)
    .map(purchase=>({id:purchase.id,number:purchase.documentNo,detail:purchase.date||''}));
}
function rvVoucherReferenceMarkup(kind, savedId, savedNumber){
  const isReceipt=kind==='retail-receipt-voucher';
  const name=isReceipt?'lotId':'oldJewelPurchaseId';
  const label=isReceipt?'Lot Entry':'Old Jewel Purchase';
  const records=rvVoucherReferenceOptions(kind);
  const option=record=>'<option value="'+esc(record.id)+'" '+(record.id===savedId?'selected':'')+'>'
    +esc([record.number,record.detail].filter(Boolean).join(' · '))+'</option>';
  const unavailable=savedId&&!records.some(record=>record.id===savedId)
    ? option({id:savedId,number:savedNumber||'Previously linked record',detail:'Unavailable'}) : '';
  return '<label>Link '+label+'<select name="'+name+'" aria-label="Link '+label+'">'
    +'<option value="">Select '+label+'</option>'+unavailable+records.map(option).join('')+'</select></label>';
}
function rvVoucherDetailedFields(kind, record, products){
  const ed=record||{};
  const number=(name,label)=>'<label>'+label+'<input type="number" min="0" step=".01" name="'+name+'" value="'+esc(ed[name]??0)+'"></label>';
  const ref=(name,label)=>'<label>'+label+'<input name="'+name+'" value="'+esc(ed[name]||'')+'"></label>';
  const isReceipt=kind==='retail-receipt-voucher';
  return (isReceipt
    ? '<label>Issue voucher<select name="issueVoucherId"><option value="">Select issue voucher</option>'
      + rvCustomDocs('retail-issue-voucher').filter(v=>!v.cancelled||v.id===ed.issueVoucherId)
        .map(v=>'<option value="'+esc(v.id)+'" '+(v.id===ed.issueVoucherId?'selected':'')+'>'+esc(v.voucherNo||v.id)+'</option>').join('')
      + '</select></label>'+rvVoucherReferenceMarkup(kind,ed.lotId,ed.lotReference)+ref('lotReference','Lot number / manual reference')
    : rvVoucherReferenceMarkup(kind,ed.oldJewelPurchaseId,ed.oldJewelReference)+ref('oldJewelReference','Old jewel purchase number / manual reference'))
    + ref('voucherReference','Reference')
    + '<label><input type="checkbox" name="suspense" '+(ed.suspense?'checked':'')+'> Suspense transaction</label>'
    + '<datalist id="rvProdDl">'+products.map(p=>'<option value="'+esc(p)+'">').join('')+'</datalist>'
    + '<section class="rc-wide"><div class="rc-section-title"><h3>Voucher items</h3><button type="button" onclick="rvVoucherAddLine(this)">+ Item</button></div>'
    + '<div class="table" style="max-width:100%;overflow-x:auto"><table style="width:max-content;min-width:100%;white-space:nowrap"><thead><tr>'
    + ['Tag / Scan','Product','Metal','Alloy','Pcs','Gross g','Stone g','Other less g','Net g','Touch %','Pure g','Wastage %','Rate ₹/g','Making ₹','Stone ₹','Dia pcs','Dia ct','Diamond ₹','Other ₹','Total ₹','Remarks','Actions'].map(label=>'<th>'+label+'</th>').join('')
    + '</tr></thead><tbody class="rv-voucher-items">'+(ed.items?.length?ed.items:[{...ed,otherCharge:Math.max(0,rvNum(ed.charges))}]).map(rvVoucherLineMarkup).join('')+'</tbody></table></div></section>'
    + number('hallmark','Hallmark charge ₹')+number('labour','Labour charge ₹')+number('discount','Discount ₹')
    + number('tcs','TCS ₹')+number('tds','TDS ₹')
    + (isReceipt ? number('cgst','CGST ₹')+number('sgst','SGST ₹')+number('igst','IGST ₹')
      + '<label>Round-off adjustment ₹<input type="number" step=".01" name="roundOff" value="'+esc(ed.roundOff??0)+'"></label>' : '')
    + '<strong>Net amount <output data-voucher-total>'+rateMoney(ed.charges||0)+'</output></strong>'
    + (isReceipt ? '<section class="rc-wide"><div class="rc-section-title"><h3>Payments</h3><button type="button" onclick="rvVoucherAddPayment(this)">+ Payment</button></div>'
      + '<div class="table" style="max-width:100%;overflow-x:auto"><table><thead><tr><th>Type</th><th>Cash / Bank</th><th>Amount</th><th>Reference</th><th>Actions</th></tr></thead>'
      + '<tbody class="rv-voucher-payments">'+(ed.payments||[]).map(rvVoucherPaymentMarkup).join('')+'</tbody></table></div>'
      + '<output data-voucher-payments>'+esc('Paid '+rateMoney(ed.paid||0)+' · Balance '+rateMoney(rvNum(ed.charges)-rvNum(ed.paid)))+'</output></section>' : '');
}

window.rvSaveStockVoucher = function(e, kind, prefix, label) {
  e.preventDefault(); const f = e.target; if (!f.reportValidity()) return;
  const v = Object.fromEntries(new FormData(f));
  const old = rvVoucherState.editId ? rvCustomDocs(kind).find(x => x.id === rvVoucherState.editId) : null;
  const detailed = rvDetailedVoucher(kind);
  const items = detailed ? [...f.querySelectorAll('.rv-voucher-item')].map(rvVoucherItem) : [];
  if(detailed && (!items.length || items.some(item=>!item.product || item.grossWt < item.lessWt+item.stoneWt))){
    return say('Enter each product and make sure deductions do not exceed its gross weight.');
  }
  const sum = name => Number(items.reduce((total,item)=>total+item[name],0).toFixed(3));
  const payments = kind==='retail-receipt-voucher' ? rvVoucherPayments(f) : [];
  const paid = Number(payments.reduce((total,payment)=>total+payment.amount,0).toFixed(2));
  const referenceId = String(kind==='retail-receipt-voucher' ? v.lotId||'' : v.oldJewelPurchaseId||'');
  const reference = detailed && referenceId ? rvVoucherReferenceOptions(kind).find(record=>record.id===referenceId) : null;
  const detail = detailed ? {
    items, payments, paid, ...rvVoucherSettlement(items,v), suspense:v.suspense==='on',
    issueVoucherId:String(v.issueVoucherId||''),
    lotId:kind==='retail-receipt-voucher'?referenceId:'',
    lotReference:kind==='retail-receipt-voucher' ? reference?.number || String(v.lotReference||'').trim() : '',
    oldJewelPurchaseId:kind==='retail-issue-voucher'?referenceId:'',
    oldJewelReference:kind==='retail-issue-voucher' ? reference?.number || String(v.oldJewelReference||'').trim() : '',
    voucherReference:String(v.voucherReference||'').trim(),
    product:items.map(item=>item.product).join(', '), metal:items[0].metal,
    tagCode:items.map(item=>item.tagCode).filter(Boolean).join(', '),
    pieces:sum('pieces'), grossWt:sum('grossWt'), lessWt:sum('lessWt')+sum('stoneWt'),
    netWt:sum('netWt'), pureWt:sum('pureWt'), purity:sum('netWt')?Number((sum('pureWt')/sum('netWt')*100).toFixed(3)):0
  } : {};
  rvVoucherState.showForm = false;
  rvVoucherState.editId = '';
  const savedVoucherNo = String(v.voucherNo || '').trim() || old?.voucherNo || (prefix + '-' + Date.now().toString(36).toUpperCase().slice(-5));
  const savedDate = v.date || rvToday();
  const savedParty = String(v.party || '').trim() || 'Goldsmith / Counter';
  if (detailed && items.length) {
    const nowIso = new Date().toISOString();
    const codes = new Set(items.map(it => String(it.tagCode || '').trim().toLowerCase()).filter(Boolean));
    if (codes.size) {
      (db.retailDocuments || []).forEach(doc => {
        if (!doc || (doc.kind !== 'retail-tagging' && doc.type !== 'retail-tagging')) return;
        const c = String(doc.tagCode || '').trim().toLowerCase();
        if (!codes.has(c)) return;
        if (kind === 'retail-issue-voucher') {
          doc.status = 'Issued';
          doc.issuedOn = savedDate;
          doc.issuedVoucherNo = savedVoucherNo;
          doc.issuedParty = savedParty;
          doc.updatedAt = nowIso;
        } else if (kind === 'retail-receipt-voucher') {
          doc.status = 'In stock';
          doc.receivedOn = savedDate;
          doc.issuedVoucherNo = '';
          doc.updatedAt = nowIso;
        }
      });
    }
  }
  rvSaveCustomDoc(kind, {
    id: old?.id || undefined,
    createdAt: old?.createdAt,
    voucherNo: savedVoucherNo,
    date: savedDate,
    party: savedParty,
    team: String(v.team || '').trim(),
    counter: String(v.counter || '').trim(),
    tagCode: String(v.tagCode || '').trim(),
    huid: String(v.huid || '').trim(),
    hsn: String(v.hsn || '7113').trim(),
    direction: v.direction || label,
    metal: v.metal || 'Gold',
    product: String(v.product || '').trim() || 'Ornament',
    pieces: rvNum(v.pieces || 1),
    grossWt: rvNum(v.grossWt),
    lessWt: rvNum(v.lessWt),
    netWt: rvNum(v.netWt || Math.max(0, rvNum(v.grossWt) - rvNum(v.lessWt))),
    purity: rvNum(v.purity || 91.6),
    pureWt: Number((rvNum(v.netWt || Math.max(0, rvNum(v.grossWt) - rvNum(v.lessWt))) * rvNum(v.purity || 91.6) / 100).toFixed(3)),
    targetProduct: String(v.targetProduct || '').trim(),
    targetWt: rvNum(v.targetWt),
    charges: rvNum(v.charges),
    remarks: String(v.remarks || '').trim(),
    cancelled: old?.cancelled || false,
    cancelReason: old?.cancelReason || '',
    ...detail
  }, label);
};

window.rvCancelStockVoucher = async function(kind, id, label) {
  const r = rvCustomDocs(kind).find(x => x.id === id);
  if (!r) return;
  const reason = await glModalPrompt('Enter cancellation reason for ' + r.voucherNo + ':', r.cancelReason || 'Cancelled by user');
  if (reason === null) return;
  if (kind === 'retail-issue-voucher') {
    const nowIso = new Date().toISOString();
    const codes = new Set((r.items || []).map(it => String(it.tagCode || '').trim().toLowerCase()).filter(Boolean));
    (db.retailDocuments || []).forEach(doc => {
      if (doc && (doc.kind === 'retail-tagging' || doc.type === 'retail-tagging') && codes.has(String(doc.tagCode || '').trim().toLowerCase()) && doc.status === 'Issued') {
        doc.status = 'In stock';
        doc.issuedVoucherNo = '';
        doc.updatedAt = nowIso;
      }
    });
  }
  rvSaveCustomDoc(kind, Object.assign({}, r, { cancelled: true, cancelReason: reason.trim() || 'Cancelled' }), label + ' cancelled');
};

window.rvToggleVoucherCol = function(col, checked) {
  if (checked) rvVoucherState.hiddenCols.delete(col); else rvVoucherState.hiddenCols.add(col);
  rvRefreshStockHub();
  document.getElementById('rvVchColPicker')?.setAttribute('open', '');
};

window.rvPrintStockVoucher = function(kind, id, title) {
  const r = rvCustomDocs(kind).find(x => x.id === id);
  if (!r) return;
  const rows = (r.items?.length?r.items:[r]).map(item=>[item.product||'Jewellery',item.metal||'Gold',String(item.pieces||1),rvF(item.grossWt)+' g',rvF(item.netWt)+' g',(item.purity??91.6)+'%',rvF(item.pureWt)+' g',rateMoney(item.charges||0)]);
  if (r.targetProduct) rows.push(['Output: ' + r.targetProduct, r.metal || 'Gold', '—', '—', rvF(r.targetWt) + ' g', '—', '—', '—']);
  const detailed = rvDetailedVoucher(kind);
  const receipt = kind==='retail-receipt-voucher';
  const issue = receipt && r.issueVoucherId ? rvCustomDocs('retail-issue-voucher').find(x=>x.id===r.issueVoucherId) : null;
  const details = [r.direction, r.counter ? 'Counter: '+r.counter : '', r.team ? 'Team: '+r.team : '',
    issue ? 'Issue Voucher: '+issue.voucherNo : '',
    r.lotReference ? 'Lot: '+r.lotReference : '',
    r.oldJewelReference ? 'Old Jewel Purchase: '+r.oldJewelReference : '',
    r.voucherReference ? 'Reference: '+r.voucherReference : '',
    r.suspense ? 'Suspense transaction' : '', r.remarks].filter(Boolean).join(' · ');
  const totals = [['Net Weight',rvF(r.netWt)+' g',true],['Pure Weight',rvF(r.pureWt)+' g']];
  if(detailed && r.items?.length){
    totals.push(['Item subtotal',rateMoney(r.subtotal)]);
    for(const [field,label,sign] of [['hallmark','Hallmark',1],['labour','Labour',1],['discount','Discount',-1],['cgst','CGST',1],['sgst','SGST',1],['igst','IGST',1],['tcs','TCS',1],['tds','TDS',-1],['roundOff','Round-off',1]]){
      if(rvNum(r[field])) totals.push([label,rateMoney(sign*rvNum(r[field]))]);
    }
  }
  totals.push(['Net Amount',rateMoney(r.charges||0),true]);
  if(receipt && Array.isArray(r.payments)){
    for(const [index,payment] of r.payments.entries()){
      totals.push(['Payment '+(index+1)+' · '+(payment.type||'Other')+(payment.reference?' · Ref '+payment.reference:''),rateMoney(payment.amount)]);
    }
    const paid=Number(r.payments.reduce((total,payment)=>total+rvNum(payment.amount),0).toFixed(2));
    totals.push(['Total Paid',rateMoney(paid)],['Balance',rateMoney(Number((rvNum(r.charges)-paid).toFixed(2))),true]);
  }
  pdfPrintModel({
    kind: 'ledger', retail: true, title: title.toUpperCase(),
    entityLabel: 'Ledger / Counter', entityName: r.party || 'Counter',
    entityDetails: details,
    reference: r.voucherNo, date: r.date,
    heads: ['Product','Metal','Pcs','Gross Wt','Net Wt','Touch %','Pure Wt','Net Amount ₹'],
    rows,
    totals
  }, 'retail', 'classic');
};

window.rvExportVouchers = function(kind, name) {
  const lines = [['Date','Voucher No','Direction','Ledger','Team','Counter','Metal','Product','Qty','Gross g','Net g','Purity %','Pure g','Net Amount','Remarks','Status','Cancel Reason']];
  const detailed = rvDetailedVoucher(kind);
  if(detailed) lines[0].push('Issue Voucher','Lot Reference','Old Jewel Purchase','Reference','Suspense','Item Subtotal','Hallmark','Labour','Discount','TCS','TDS','CGST','SGST','IGST','Round-off','Payment Count','Paid','Balance');
  const issues = kind==='retail-receipt-voucher' ? new Map(rvCustomDocs('retail-issue-voucher').map(issue=>[issue.id,issue.voucherNo])) : new Map();
  const safe = value => typeof value==='string' && /^(?:\s*[=+@-]|[\t\r\n])/.test(value) ? "'"+value : value;
  rvCustomDocs(kind).forEach(r => {
    const line = [r.date, r.voucherNo, r.direction || '', r.party || '', r.team || '', r.counter || '', r.metal || '', r.product || '', r.pieces || 1, rvF(r.grossWt), rvF(r.netWt), r.purity || '', rvF(r.pureWt), r.charges || 0, r.remarks || '', r.cancelled ? 'Cancelled' : 'Active', r.cancelReason || ''];
    if(detailed){
      const receipt = kind==='retail-receipt-voucher';
      const payments = receipt && Array.isArray(r.payments) ? r.payments : [];
      const paid = Number(payments.reduce((total,payment)=>total+rvNum(payment.amount),0).toFixed(2));
      line.push(issues.get(r.issueVoucherId)||'',r.lotReference||'',r.oldJewelReference||'',r.voucherReference||'',
        r.suspense?'Yes':'No',r.subtotal??'',r.hallmark??'',r.labour??'',r.discount??'',r.tcs??'',r.tds??'',
        receipt?r.cgst??'':'',receipt?r.sgst??'':'',receipt?r.igst??'':'',receipt?r.roundOff??'':'',
        receipt?payments.length:'',receipt?paid:'',receipt?Number((rvNum(r.charges)-paid).toFixed(2)):'');
    }
    lines.push(line.map(safe));
  });
  rvCsvDownload(name + '.csv', lines);
};

function rvVoucherView(kind, title, prefix) {
  const all = rvCustomDocs(kind).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  const prods = rvProducts(''), counters = rvCounters();
  const teams = rvCustomDocs('retail-master-item').filter(m => m.masterCat === 'Employees & Teams').map(m => m.name);
  const parties = [...new Set([...(db.retailSuppliers || []).map(s => s.name), ...counters, ...teams].filter(Boolean))];
  const isJournal = kind === 'retail-stock-journal', isMetal = kind === 'retail-metal-voucher';

  if (rvVoucherState.showForm || rvVoucherState.editId) {
    const ed = rvVoucherState.editId ? all.find(x => x.id === rvVoucherState.editId) : null;
    return '<section class="panel"><div class="rc-section-title"><div><h2>' + esc(title) + ' :: ' + (ed ? 'Edit (' + esc(ed.voucherNo) + ')' : 'Create') + '</h2><p class="muted">Track smith, karigar, counter, bullion and jobwork stock movements.</p></div><button type="button" onclick="rvVoucherState.showForm=false;rvVoucherState.editId=\'\';rvRefreshStockHub()">← Back to Lists</button></div>'
      + '<form class="rc-grid" oninput="rvVoucherRefreshTotals(this)" onsubmit="rvSaveStockVoucher(event,\'' + kind + '\',\'' + prefix + '\',\'' + title + '\')">'
      + '<label>Voucher No.<input name="voucherNo" placeholder="Auto" value="' + esc(ed?.voucherNo || '') + '"></label>'
      + '<label>Date *<input type="date" name="date" required value="' + esc(ed?.date || rvToday()) + '"></label>'
      + (isMetal ? '<label>Direction<select name="direction"><option ' + (ed?.direction !== 'Metal Receipt' ? 'selected' : '') + '>Metal Issue</option><option ' + (ed?.direction === 'Metal Receipt' ? 'selected' : '') + '>Metal Receipt</option></select></label>' : '')
      + '<label>' + (kind.includes('issue') ? 'Ledger / Issue To' : kind.includes('receipt') ? 'Ledger / Received From' : isJournal ? 'Counter / Workshop' : 'Ledger / Visitor') + ' *<input name="party" required list="rvPartiesDl" value="' + esc(ed?.party || '') + '" placeholder="Ledger, smith or counter"><datalist id="rvPartiesDl">' + parties.map(p => '<option value="' + esc(p) + '">').join('') + '</datalist></label>'
      + '<label>Counter<input name="counter" list="rvCtrDl" value="' + esc(ed?.counter || '') + '" placeholder="Counter"><datalist id="rvCtrDl">' + counters.map(c => '<option value="' + esc(c) + '">').join('') + '</datalist></label>'
      + '<label>Team / Staff<input name="team" list="rvTeamDl" value="' + esc(ed?.team || '') + '" placeholder="Team / employee"><datalist id="rvTeamDl">' + teams.map(t => '<option value="' + esc(t) + '">').join('') + '</datalist></label>'
      + (rvDetailedVoucher(kind) ? rvVoucherDetailedFields(kind,ed,prods)
      : (
        '<label>Ornament / Metal<select name="metal">' + ['Gold','Silver','Diamond','Platinum'].map(m => '<option ' + (ed?.metal === m ? 'selected' : '') + '>' + m + '</option>').join('') + '</select></label>'
      + '<label>' + (isJournal ? 'Source Product' : 'Product / Bullion') + ' *<input name="product" required list="rvProdDl" value="' + esc(ed?.product || '') + '" placeholder="Select or type"><datalist id="rvProdDl">' + prods.map(p => '<option value="' + esc(p) + '">').join('') + '</datalist></label>'
      + (isMetal ? '<label>Tag Code<input name="tagCode" value="' + esc(ed?.tagCode || '') + '"></label><label>HUID<input name="huid" value="' + esc(ed?.huid || '') + '"></label><label>HSN<input name="hsn" value="' + esc(ed?.hsn || '7113') + '"></label>' : '')
      + '<label>Total Qty<input type="number" name="pieces" min="1" step="1" value="' + (ed?.pieces || 1) + '"></label>'
      + '<label>Gross Weight (g) *<input type="number" name="grossWt" min=".001" step=".001" required value="' + (ed?.grossWt ?? '') + '" oninput="const f=this.form;if(f&&!f.netWt.dataset.manual)f.netWt.value=Math.max(0,Number(this.value||0)-Number(f.lessWt.value||0)).toFixed(3)"></label>'
      + '<label>Less / Stone Wt (g)<input type="number" name="lessWt" min="0" step=".001" value="' + (ed?.lessWt || 0) + '" oninput="const f=this.form;if(f&&!f.netWt.dataset.manual)f.netWt.value=Math.max(0,Number(f.grossWt.value||0)-Number(this.value||0)).toFixed(3)"></label>'
      + '<label>Net Weight (g) *<input type="number" name="netWt" min=".001" step=".001" required value="' + (ed?.netWt ?? '') + '" oninput="this.dataset.manual=\'1\'"></label>'
      + '<label>Touch / Purity %<input type="number" name="purity" min="1" max="100" step=".01" value="' + (ed?.purity || 91.6) + '"></label>'
      + (isJournal ? '<label>Target Product / Output<input name="targetProduct" list="rvProdDl" value="' + esc(ed?.targetProduct || '') + '" placeholder="Converted product"></label><label>Target Output Wt (g)<input type="number" name="targetWt" step=".001" value="' + (ed?.targetWt || '') + '"></label>' : '')
      + '<label>Net Amount / Charges ₹<input type="number" name="charges" min="0" step=".01" value="' + (ed?.charges || 0) + '"></label>'
      ))
      + '<label class="rc-wide">Remarks / Reference<input name="remarks" value="' + esc(ed?.remarks || '') + '"></label>'
      + '<div class="rc-actions rc-wide"><button type="button" onclick="rvVoucherState.showForm=false;rvVoucherState.editId=\'\';rvRefreshStockHub()">Cancel</button> <button class="primary" type="submit">Save ' + esc(title) + '</button></div></form></section>';
  }

  const list = all.filter(r => {
    if (!rvVoucherState.showCancel && r.cancelled) return false;
    if (rvVoucherState.from && r.date < rvVoucherState.from) return false;
    if (rvVoucherState.to && r.date > rvVoucherState.to) return false;
    if (rvVoucherState.metal && r.metal !== rvVoucherState.metal) return false;
    if (rvVoucherState.search) {
      const q = rvVoucherState.search.toLowerCase();
      if (![r.voucherNo, r.party, r.team, r.counter, r.product, r.tagCode, r.huid, r.lotReference, r.oldJewelReference, r.voucherReference, r.remarks].join(' ').toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const isDetail = !!rvVoucherState.detailMode;
  const heads = isDetail
    ? ['Voucher No','Date','Ledger','Tag Code','Product','Metal','Pcs','Gross Wt','Net Wt','Pure Wt','Amount','Remarks','Actions']
    : isMetal
    ? ['No','Date','Ornament Type','Tag Code','Product','HUID','HSN','Qty','Gross Wt','Pure Wt','Reference','Updated On','Actions']
    : isJournal
    ? ['Stock Journal No','Stock Journal Date','Counter Name','Type','Product','Total Gross Weight','Target Output','Updated On','Remarks','Actions']
    : ['Voucher No','Date','Ledger','Team','Counter','Total Qty','Gross Wt','Pure Wt','Net Amount','Remarks','Cancel Reason','Updated On','Actions'];

  const keepIdx = heads.map((h, i) => !rvVoucherState.hiddenCols.has(h) ? i : -1).filter(i => i >= 0);
  const colPicker = '<details id="rvVchColPicker" style="position:relative;display:inline-block"><summary class="gl-dt-btn" style="padding:5px 10px;font-size:12px;cursor:pointer;white-space:nowrap">Display Columns (' + keepIdx.length + '/' + heads.length + ')</summary><div style="position:absolute;right:0;z-index:40;min-width:205px;max-height:250px;overflow:auto;padding:10px;border:1px solid var(--line,#ccc);border-radius:8px;background:var(--white,#fff);box-shadow:0 8px 24px rgba(0,0,0,.14);display:grid;gap:5px">'
    + heads.map(h => '<label style="font-size:12px;display:flex;align-items:center;gap:6px"><input type="checkbox" ' + (!rvVoucherState.hiddenCols.has(h) ? 'checked' : '') + ' onchange="rvToggleVoucherCol(\'' + esc(h) + '\',this.checked)"> ' + esc(h) + '</label>').join('')
    + '</div></details>';

  const rowsHtml = list.flatMap(r => {
    const acts = '<span style="white-space:nowrap"><button type="button" onclick="rvVoucherState.editId=\'' + esc(r.id) + '\';rvVoucherState.showForm=true;rvRefreshStockHub()">Edit</button> <button type="button" onclick="rvPrintStockVoucher(\'' + kind + '\',\'' + esc(r.id) + '\',\'' + esc(title) + '\')">Print</button> '
      + (!r.cancelled ? '<button type="button" onclick="rvCancelStockVoucher(\'' + kind + '\',\'' + esc(r.id) + '\',\'' + esc(title) + '\')">Cancel</button> ' : '')
      + '<button type="button" class="rb-delete-btn" onclick="rvDeleteCustomDoc(\'' + esc(r.id) + '\',\'' + esc(title) + '\')">Delete</button></span>';
    if (isDetail) {
      const lineItems = (Array.isArray(r.items) && r.items.length) ? r.items : [{ tagCode: r.tagCode, product: r.product, metal: r.metal, pieces: r.pieces, grossWt: r.grossWt, netWt: r.netWt, pureWt: r.pureWt, amount: r.charges, remarks: r.remarks }];
      return lineItems.map(it => {
        const cells = ['<b>' + esc(r.voucherNo) + '</b>', esc(r.date), esc(r.party || r.counter || '—'), esc(it.tagCode || '—'), esc(it.product || '—'), esc(it.metal || r.metal || 'Gold'), it.pieces || 1, rvF(it.grossWt) + ' g', rvF(it.netWt ?? it.grossWt) + ' g', '<b>' + rvF(it.pureWt) + ' g</b>', rateMoney(it.totalAmt ?? it.amount ?? 0), esc(it.remarks || r.remarks || '—'), acts];
        return '<tr>' + keepIdx.map(i => '<td>' + cells[i] + '</td>').join('') + '</tr>';
      });
    }
    const cells = isMetal
      ? ['<b>' + esc(r.voucherNo) + '</b>', esc(r.date), esc(r.metal), esc(r.tagCode || '—'), esc(r.product), esc(r.huid || '—'), esc(r.hsn || '7113'), r.pieces || 1, rvF(r.grossWt) + ' g', rvF(r.pureWt) + ' g', esc(r.remarks || '—'), esc(String(r.updatedAt || '').slice(0, 10)), acts]
      : isJournal
      ? ['<b>' + esc(r.voucherNo) + '</b>', esc(r.date), esc(r.counter || r.party), esc(r.direction || 'Jobwork'), esc(r.product), '<b>' + rvF(r.grossWt) + ' g</b>', esc((r.targetProduct || '—') + ' (' + rvF(r.targetWt) + ' g)'), esc(String(r.updatedAt || '').slice(0, 10)), esc(r.remarks || '—'), acts]
      : ['<b>' + esc(r.voucherNo) + '</b>', esc(r.date), esc(r.party), esc(r.team || '—'), esc(r.counter || '—'), r.pieces || 1, rvF(r.grossWt) + ' g', '<b>' + rvF(r.pureWt) + ' g</b>', rateMoney(r.charges), esc(r.remarks || '—'), esc(r.cancelReason || '—'), esc(String(r.updatedAt || '').slice(0, 10)), acts];
    return ['<tr>' + keepIdx.map(i => '<td>' + cells[i] + '</td>').join('') + '</tr>'];
  }).join('');

  return '<section class="panel"><div class="rc-section-title" style="flex-wrap:wrap;gap:8px"><div><h2>' + esc(title) + ' :: ' + (rvVoucherState.detailMode ? 'Detail Lists' : 'Lists') + ' (' + list.length + ')</h2><p class="muted">Manage ' + esc(title.toLowerCase()) + ' records with team/counter tracking, cancellation, print and CSV export.</p></div>'
    + '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center"><button type="button" class="' + (rvVoucherState.detailMode ? 'primary' : '') + '" onclick="rvVoucherState.detailMode=!rvVoucherState.detailMode;rvRefreshStockHub()">Detail Lists</button>' + colPicker + '<button type="button" onclick="rvExportVouchers(\'' + kind + '\',\'' + prefix.toLowerCase() + '-vouchers\')">Export CSV</button><button type="button" onclick="window.print()">Print</button><button type="button" class="primary" onclick="rvVoucherState.editId=\'\';rvVoucherState.showForm=true;rvRefreshStockHub()">＋ Create</button></div></div>'
    + '<div class="rv-filters"><label>Search<input type="search" value="' + esc(rvVoucherState.search) + '" onchange="rvVoucherState.search=this.value;rvRefreshStockHub()" placeholder="Ledger, voucher no, product"></label><label>From<input type="date" value="' + esc(rvVoucherState.from) + '" onchange="rvVoucherState.from=this.value;rvRefreshStockHub()"></label><label>To<input type="date" value="' + esc(rvVoucherState.to) + '" onchange="rvVoucherState.to=this.value;rvRefreshStockHub()"></label><label>Metal<select onchange="rvVoucherState.metal=this.value;rvRefreshStockHub()">' + rvOptions(['Gold','Silver','Diamond','Platinum'], rvVoucherState.metal, 'All') + '</select></label><label style="display:inline-flex;align-items:center;gap:6px;min-width:auto;padding-bottom:6px"><input type="checkbox" ' + (rvVoucherState.showCancel ? 'checked' : '') + ' onchange="rvVoucherState.showCancel=this.checked;rvRefreshStockHub()"> Show Cancel</label><button type="button" onclick="rvVoucherState.search=rvVoucherState.from=rvVoucherState.to=rvVoucherState.metal=\'\';rvVoucherState.showCancel=false;rvVoucherState.hiddenCols.clear();rvRefreshStockHub()">Reset</button></div>'
    + (list.length ? '<div class="rv-table-wrap"><table class="rv-table"><thead><tr>' + keepIdx.map(i => '<th>' + esc(heads[i]) + '</th>').join('') + '</tr></thead><tbody>' + rowsHtml + '</tbody></table></div>' : '<p class="rv-no-tags">No ' + esc(title.toLowerCase()) + ' records yet. Click ＋ Create to add one.</p>') + '</section>';
}

// ======================== REORDER WORKFLOWS (4 DEDICATED PAGES) ========================
window.rvSaveWeightRange = function(e) {
  e.preventDefault(); const f = e.target; if (!f.reportValidity()) return;
  const v = Object.fromEntries(new FormData(f));
  const fromWt = rvNum(v.fromWt), toWt = rvNum(v.toWt);
  if (toWt <= fromWt) return say('To Weight must be greater than From Weight.');
  const old = rvReorderState.editId ? rvCustomDocs('retail-weight-range').find(x => x.id === rvReorderState.editId) : null;
  rvReorderState.showForm = false; rvReorderState.editId = '';
  rvSaveCustomDoc('retail-weight-range', {
    id: old?.id || undefined, createdAt: old?.createdAt,
    label: String(v.label || '').trim() || (fromWt + 'g - ' + toWt + 'g'),
    productGroup: v.productGroup || 'All Groups',
    product: String(v.product || '').trim(),
    fromWt, toWt,
    status: v.status || 'Active'
  }, 'Weight range');
};

window.rvSaveReorderRule = function(e, fixedMode) {
  e.preventDefault(); const f = e.target; if (!f.reportValidity()) return;
  const v = Object.fromEntries(new FormData(f));
  const mode = fixedMode || v.mode || 'Entry By Default';
  const old = rvReorderState.editId ? rvCustomDocs('retail-reorder-rule').find(x => x.id === rvReorderState.editId) : null;
  rvReorderState.showForm = false; rvReorderState.editId = '';
  rvSaveCustomDoc('retail-reorder-rule', {
    id: old?.id || undefined, createdAt: old?.createdAt,
    mode,
    productGroup: v.productGroup || 'General',
    product: String(v.product || '').trim(),
    size: String(v.size || '').trim() || 'Standard',
    weightRange: String(v.weightRange || '').trim() || 'All Weights',
    fromWt: rvNum(v.fromWt),
    toWt: rvNum(v.toWt),
    reorderQty: rvNum(v.reorderQty || 2),
    reorderWt: rvNum(v.reorderWt || 10),
    maxQty: rvNum(v.maxQty || 0),
    remarks: String(v.remarks || '').trim()
  }, mode);
};

function rvWeightRangePage() {
  const all = rvCustomDocs('retail-weight-range');
  const groups = rvProductGroups(), prods = rvProducts('');
  if (rvReorderState.showForm || rvReorderState.editId) {
    const ed = rvReorderState.editId ? all.find(x => x.id === rvReorderState.editId) : null;
    return '<section class="panel"><div class="rc-section-title"><div><h2>Weight Range :: ' + (ed ? 'Edit' : 'Create') + '</h2><p class="muted">Define weight slabs used in Reorder Entry By Weight and Weight-wise Stock Reports.</p></div><button type="button" onclick="rvReorderState.showForm=false;rvReorderState.editId=\'\';rvRefreshStockHub()">← Back to Lists</button></div>'
      + '<form class="rc-grid" onsubmit="rvSaveWeightRange(event)">'
      + '<label>Product Group<select name="productGroup">' + rvOptions(groups, ed?.productGroup || '', 'All Groups') + '</select></label>'
      + '<label>Product (optional)<input name="product" list="rvProdDl" value="' + esc(ed?.product || '') + '" placeholder="All products in group"><datalist id="rvProdDl">' + prods.map(p => '<option value="' + esc(p) + '">').join('') + '</datalist></label>'
      + '<label>From Weight (g) *<input type="number" name="fromWt" min="0" step=".001" required value="' + (ed?.fromWt ?? 0) + '"></label>'
      + '<label>To Weight (g) *<input type="number" name="toWt" min=".001" step=".001" required value="' + (ed?.toWt ?? 5) + '"></label>'
      + '<label>Range Label<input name="label" value="' + esc(ed?.label || '') + '" placeholder="Auto (e.g. 0g - 5g)"></label>'
      + '<label>Status<select name="status"><option ' + (ed?.status !== 'Inactive' ? 'selected' : '') + '>Active</option><option ' + (ed?.status === 'Inactive' ? 'selected' : '') + '>Inactive</option></select></label>'
      + '<div class="rc-actions rc-wide"><button type="button" onclick="rvReorderState.showForm=false;rvReorderState.editId=\'\';rvRefreshStockHub()">Cancel</button> <button type="submit" class="primary">Save Weight Range</button></div></form></section>';
  }
  const filtered = all.filter(r => (!rvReorderState.group || r.productGroup === rvReorderState.group) && (!rvReorderState.search || [r.label, r.productGroup, r.product].join(' ').toLowerCase().includes(rvReorderState.search.toLowerCase())));
  return '<section class="panel"><div class="rc-section-title"><div><h2>Weight Range Mapping :: Lists (' + filtered.length + ')</h2><p class="muted">Configure weight slabs (From g – To g) for inventory reorder planning.</p></div><button type="button" class="primary" onclick="rvReorderState.editId=\'\';rvReorderState.showForm=true;rvRefreshStockHub()">＋ Create</button></div>'
    + '<div class="rv-filters"><label>Search<input type="search" value="' + esc(rvReorderState.search) + '" onchange="rvReorderState.search=this.value;rvRefreshStockHub()" placeholder="Range or product"></label><label>Group<select onchange="rvReorderState.group=this.value;rvRefreshStockHub()">' + rvOptions(groups, rvReorderState.group, 'All Groups') + '</select></label><button type="button" onclick="rvReorderState.search=rvReorderState.group=\'\';rvRefreshStockHub()">Reset</button></div>'
    + (filtered.length ? table(['Range Label','Product Group','Product','From Weight g','To Weight g','Status','Actions'], filtered.map(r => [
      '<b>' + esc(r.label) + '</b>', esc(r.productGroup || 'All Groups'), esc(r.product || 'All'), rvF(r.fromWt) + ' g', rvF(r.toWt) + ' g', esc(r.status || 'Active'),
      '<button type="button" onclick="rvReorderState.editId=\'' + esc(r.id) + '\';rvReorderState.showForm=true;rvRefreshStockHub()">Edit</button> <button type="button" class="rb-delete-btn" onclick="rvDeleteCustomDoc(\'' + esc(r.id) + '\',\'Weight range\')">Delete</button>'
    ])) : '<p class="rv-no-tags">No weight ranges created yet. Click ＋ Create to add slabs like 1g–3g, 3g–6g, 6g–12g.</p>') + '</section>';
}

function rvReorderModePage(mode, reportName) {
  const all = rvCustomDocs('retail-reorder-rule').filter(r => (r.mode || 'Entry By Default') === mode);
  const groups = rvProductGroups(), prods = rvProducts('');
  const ranges = rvCustomDocs('retail-weight-range');
  const inStockTags = rvTags();

  const liveAvailable = r => {
    const matching = inStockTags.filter(t => {
      if (r.productGroup && r.productGroup !== 'General' && t.group !== r.productGroup) return false;
      if (r.product && String(t.product || '').toLowerCase() !== r.product.toLowerCase()) return false;
      if (mode === 'Entry By Size' && r.size && r.size !== 'Standard' && String(t.size || '').toLowerCase() !== r.size.toLowerCase()) return false;
      if (mode === 'Entry By Weight' && (r.fromWt > 0 || r.toWt > 0)) {
        const w = rvWeight(t);
        if (w < r.fromWt || (r.toWt > 0 && w > r.toWt)) return false;
      }
      return true;
    });
    return { qty: matching.reduce((s, t) => s + rvQty(t), 0), wt: matching.reduce((s, t) => s + rvWeight(t), 0) };
  };

  if (rvReorderState.showForm || rvReorderState.editId) {
    const ed = rvReorderState.editId ? all.find(x => x.id === rvReorderState.editId) : null;
    return '<section class="panel"><div class="rc-section-title"><div><h2>Reorder :: ' + esc(mode) + ' · ' + (ed ? 'Edit' : 'Create') + '</h2><p class="muted">Set minimum pieces and weight thresholds to flag stock shortfalls automatically.</p></div><button type="button" onclick="rvReorderState.showForm=false;rvReorderState.editId=\'\';rvRefreshStockHub()">← Back to Lists</button></div>'
      + '<form class="rc-grid" onsubmit="rvSaveReorderRule(event,\'' + esc(mode) + '\')">'
      + '<label>Product Group *<select name="productGroup" required>' + rvOptions(groups, ed?.productGroup || '', 'Select Group') + '</select></label>'
      + '<label>Product Name *<input name="product" required list="rvProdDl" value="' + esc(ed?.product || '') + '" placeholder="Product name"><datalist id="rvProdDl">' + prods.map(p => '<option value="' + esc(p) + '">').join('') + '</datalist></label>'
      + (mode === 'Entry By Size' ? '<label>Product Size *<input name="size" required value="' + esc(ed?.size || '') + '" placeholder="e.g. 16 In, 18 In, 2.4"></label>' : '')
      + (mode === 'Entry By Weight' ? '<label>Weight Range Slab<input name="weightRange" list="rvRangeDl" value="' + esc(ed?.weightRange || '') + '" placeholder="e.g. 2g - 5g"><datalist id="rvRangeDl">' + ranges.map(r => '<option value="' + esc(r.label) + '">').join('') + '</datalist></label><label>From Wt (g)<input type="number" name="fromWt" min="0" step=".001" value="' + (ed?.fromWt || 0) + '"></label><label>To Wt (g)<input type="number" name="toWt" min="0" step=".001" value="' + (ed?.toWt || 0) + '"></label>' : '')
      + '<label>Reorder Min Qty (Pcs) *<input type="number" name="reorderQty" min="1" step="1" value="' + (ed?.reorderQty || 2) + '" required></label>'
      + '<label>Reorder Min Weight (g) *<input type="number" name="reorderWt" min=".001" step=".001" value="' + (ed?.reorderWt || 10) + '" required></label>'
      + '<label>Remarks<input name="remarks" value="' + esc(ed?.remarks || '') + '"></label>'
      + '<div class="rc-actions rc-wide"><button type="button" onclick="rvReorderState.showForm=false;rvReorderState.editId=\'\';rvRefreshStockHub()">Cancel</button> <button class="primary" type="submit">Save Reorder Rule</button></div></form></section>';
  }

  const filtered = all.filter(r => (!rvReorderState.group || r.productGroup === rvReorderState.group) && (!rvReorderState.search || [r.productGroup, r.product, r.size, r.weightRange].join(' ').toLowerCase().includes(rvReorderState.search.toLowerCase())));
  const specCol = mode === 'Entry By Size' ? 'Size' : mode === 'Entry By Weight' ? 'Weight Range' : 'Scope';

  return '<section class="panel"><div class="rc-section-title"><div><h2>Reorder :: ' + esc(mode) + ' (' + filtered.length + ')</h2><p class="muted">Live stock vs minimum reorder level with automatic shortfall calculation.</p></div>'
    + '<div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" onclick="go(\'Reports\');if(window.rarOpen)rarOpen(\'' + esc(reportName) + '\')">📊 ' + esc(reportName) + '</button><button type="button" class="primary" onclick="rvReorderState.editId=\'\';rvReorderState.showForm=true;rvRefreshStockHub()">＋ Create</button></div></div>'
    + '<div class="rv-filters"><label>Search<input type="search" value="' + esc(rvReorderState.search) + '" onchange="rvReorderState.search=this.value;rvRefreshStockHub()" placeholder="Product or group"></label><label>Group<select onchange="rvReorderState.group=this.value;rvRefreshStockHub()">' + rvOptions(groups, rvReorderState.group, 'All Groups') + '</select></label><button type="button" onclick="rvReorderState.search=rvReorderState.group=\'\';rvRefreshStockHub()">Reset</button></div>'
    + (filtered.length ? table(['Product Group','Product',specCol,'Min Qty','Available Qty','Shortfall Qty','Min Wt g','Available Wt g','Status','Actions'], filtered.map(r => {
      const av = liveAvailable(r);
      const shortQty = Math.max(0, rvNum(r.reorderQty) - av.qty);
      const specVal = mode === 'Entry By Size' ? r.size : mode === 'Entry By Weight' ? (r.weightRange || (r.fromWt + 'g–' + r.toWt + 'g')) : 'Default';
      return [
        esc(r.productGroup), '<b>' + esc(r.product) + '</b>', esc(specVal),
        r.reorderQty, av.qty, shortQty > 0 ? '<b style="color:#b91c1c">' + shortQty + ' pcs</b>' : '0',
        rvF(r.reorderWt) + ' g', rvF(av.wt) + ' g',
        shortQty > 0 || av.wt < rvNum(r.reorderWt) ? '<span class="rco-badge rco-badge-cancel">Reorder Needed</span>' : '<span class="rco-badge rco-badge-open">Sufficient</span>',
        '<button type="button" onclick="rvReorderState.editId=\'' + esc(r.id) + '\';rvReorderState.showForm=true;rvRefreshStockHub()">Edit</button> <button type="button" class="rb-delete-btn" onclick="rvDeleteCustomDoc(\'' + esc(r.id) + '\',\'Reorder rule\')">Delete</button>'
      ];
    })) : '<p class="rv-no-tags">No ' + esc(mode.toLowerCase()) + ' rules yet. Click ＋ Create to configure minimum stock levels.</p>') + '</section>';
}

// ======================== GIFT ITEMS (4 CONNECTED PAGES) ========================
function rvGiftMasters() {
  return rvCustomDocs('retail-gift-entry').filter(r => (r.entryType || 'Gift Item Master') === 'Gift Item Master');
}
function rvGiftPurchases() {
  return rvCustomDocs('retail-gift-entry').filter(r => r.entryType === 'Gift Purchase Item');
}
function rvGiftLots() {
  return rvCustomDocs('retail-gift-entry').filter(r => r.entryType === 'Gift Item Lot Entry');
}
function rvGiftTags() {
  return rvCustomDocs('retail-gift-entry').filter(r => r.entryType === 'Gift Item Tagging');
}
function rvGiftStockForName(name) {
  const key = String(name || '').trim().toLowerCase();
  const openQty = rvGiftMasters().filter(m => String(m.name || '').trim().toLowerCase() === key).reduce((s, m) => s + rvNum(m.qty), 0);
  const purQty = rvGiftPurchases().filter(p => String(p.name || '').trim().toLowerCase() === key).reduce((s, p) => s + rvNum(p.qty), 0);
  const issuedQty = rvGiftTags().filter(t => String(t.name || '').trim().toLowerCase() === key && t.status === 'Issued').reduce((s, t) => s + rvNum(t.qty || 1), 0);
  return { openQty, purQty, issuedQty, available: openQty + purQty - issuedQty };
}

window.rvSaveGiftItemEntry = function(e, fixedType) {
  e.preventDefault(); const f = e.target; if (!f.reportValidity()) return;
  const v = Object.fromEntries(new FormData(f));
  const entryType = fixedType || v.entryType || 'Gift Item Master';
  const old = rvGiftState.editId ? rvCustomDocs('retail-gift-entry').find(x => x.id === rvGiftState.editId) : null;
  const prefix = entryType === 'Gift Item Master' ? 'GFT' : entryType === 'Gift Purchase Item' ? 'GPUR' : entryType === 'Gift Item Lot Entry' ? 'GLOT' : 'GTAG';
  rvGiftState.showForm = false; rvGiftState.editId = ''; rvGiftState.prefillLotId = '';
  rvSaveCustomDoc('retail-gift-entry', {
    id: old?.id || undefined, createdAt: old?.createdAt,
    entryType,
    code: String(v.code || '').trim() || old?.code || (prefix + '-' + Date.now().toString(36).toUpperCase().slice(-5)),
    date: v.date || rvToday(),
    name: String(v.name || '').trim(),
    category: v.category || 'Complimentary Gift',
    supplier: String(v.supplier || '').trim(),
    lotCode: String(v.lotCode || '').trim(),
    qty: rvNum(v.qty || 1),
    weight: rvNum(v.weight),
    rate: rvNum(v.rate),
    gstPercent: rvNum(v.gstPercent),
    amount: rvNum(v.amount || (rvNum(v.qty || 1) * rvNum(v.rate) * (1 + rvNum(v.gstPercent) / 100))),
    status: v.status || old?.status || 'In stock',
    issuedTo: String(v.issuedTo || old?.issuedTo || '').trim(),
    remarks: String(v.remarks || '').trim()
  }, entryType);
};

window.rvTagFromGiftLot = function(lotId) {
  rvGiftState.prefillLotId = lotId;
  rvGiftState.editId = '';
  rvGiftState.showForm = true;
  rvStockOpen('gift-tagging');
};

window.rvIssueGiftTag = async function(tagId) {
  const tag = rvGiftTags().find(t => t.id === tagId);
  if (!tag) return;
  const custDefault = (db.customers || [])[0]?.name || 'Walk-in Customer';
  const recipient = await glModalPrompt('Issue gift tag ' + tag.code + ' (' + tag.name + ') to customer:', tag.issuedTo || custDefault);
  if (recipient === null) return;
  rvSaveCustomDoc('retail-gift-entry', Object.assign({}, tag, { status: 'Issued', issuedTo: recipient.trim() || 'Customer', issuedDate: rvToday() }), 'Gift tag issued');
};

function rvGiftWorkflowPage(pageKey) {
  const typeMap = {
    'gift-item': ['Gift Item Master', 'Gift Item :: Lists', 'Gift Stock Report'],
    'gift-purchase': ['Gift Purchase Item', 'Gift Purchase Item :: Lists', 'Gift Stock Report'],
    'gift-lot': ['Gift Item Lot Entry', 'Gift Item Lot Entry :: Lists', 'Gift Stock Report'],
    'gift-tagging': ['Gift Item Tagging', 'Gift Item Tagging :: Lists', 'Gift Issued Report']
  };
  const [entryType, heading, repTarget] = typeMap[pageKey] || typeMap['gift-item'];
  const all = rvCustomDocs('retail-gift-entry').filter(r => (r.entryType || 'Gift Item Master') === entryType).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  const masters = rvGiftMasters();
  const lots = rvGiftLots();
  const suppliers = (db.retailSuppliers || []).map(s => s.name);

  if (rvGiftState.showForm || rvGiftState.editId) {
    const ed = rvGiftState.editId ? all.find(x => x.id === rvGiftState.editId) : null;
    const preLot = (!ed && rvGiftState.prefillLotId) ? lots.find(l => l.id === rvGiftState.prefillLotId) : null;
    const itemNameVal = ed?.name || preLot?.name || '';
    const masterMatch = masters.find(m => m.name === itemNameVal);
    return '<section class="panel"><div class="rc-section-title"><div><h2>' + esc(entryType) + ' :: ' + (ed ? 'Edit (' + esc(ed.code) + ')' : 'Create') + '</h2><p class="muted">Connected gift inventory workflow from Item Master → Purchase → Lot → Gift Tagging.</p></div><button type="button" onclick="rvGiftState.showForm=false;rvGiftState.editId=\'\';rvGiftState.prefillLotId=\'\';rvRefreshStockHub()">← Back to Lists</button></div>'
      + '<form class="rc-grid" onsubmit="rvSaveGiftItemEntry(event,\'' + esc(entryType) + '\')">'
      + '<label>' + (pageKey === 'gift-item' ? 'Item Code' : pageKey === 'gift-purchase' ? 'Purchase Invoice No.' : pageKey === 'gift-lot' ? 'Gift Lot No.' : 'Gift Tag / Barcode') + '<input name="code" placeholder="Auto" value="' + esc(ed?.code || '') + '"></label>'
      + '<label>Date *<input type="date" name="date" required value="' + esc(ed?.date || rvToday()) + '"></label>'
      + '<label>Gift Item Name *<input name="name" required list="rvGiftNamesDl" value="' + esc(itemNameVal) + '" placeholder="e.g. Silver Coin 2g, Velvet Box, Silk Bag"><datalist id="rvGiftNamesDl">' + masters.map(m => '<option value="' + esc(m.name) + '">').join('') + '</datalist></label>'
      + (pageKey === 'gift-item' ? '<label>Category<select name="category">' + ['Complimentary Gift','Silver Coin','Gold Coin','Jewellery Box / Pouch','Promo Voucher Article'].map(c => '<option ' + (ed?.category === c ? 'selected' : '') + '>' + c + '</option>').join('') + '</select></label>' : '')
      + (pageKey === 'gift-purchase' || pageKey === 'gift-lot' ? '<label>Supplier<input name="supplier" list="rvGiftSupDl" value="' + esc(ed?.supplier || '') + '" placeholder="Supplier name"><datalist id="rvGiftSupDl">' + suppliers.map(s => '<option value="' + esc(s) + '">').join('') + '</datalist></label>' : '')
      + (pageKey === 'gift-tagging' ? '<label>Gift Lot Reference<select name="lotCode"><option value="">No lot link</option>' + lots.map(l => '<option value="' + esc(l.code) + '" ' + ((ed?.lotCode || preLot?.code) === l.code ? 'selected' : '') + '>' + esc(l.code + ' · ' + l.name) + '</option>').join('') + '</select></label>' : '')
      + '<label>' + (pageKey === 'gift-item' ? 'Opening Stock Qty' : 'Quantity (Pcs) *') + '<input type="number" name="qty" min="' + (pageKey === 'gift-item' ? '0' : '1') + '" step="1" value="' + (ed?.qty ?? preLot?.qty ?? 1) + '" required></label>'
      + '<label>Weight (g)<input type="number" name="weight" min="0" step=".001" value="' + (ed?.weight ?? preLot?.weight ?? masterMatch?.weight ?? 0) + '"></label>'
      + '<label>Rate / Unit ₹<input type="number" name="rate" min="0" step=".01" value="' + (ed?.rate ?? masterMatch?.rate ?? 0) + '" oninput="const f=this.form;if(f?.amount)f.amount.value=(Number(f.qty.value||1)*Number(this.value||0)*(1+Number(f.gstPercent?.value||0)/100)).toFixed(2)"></label>'
      + (pageKey === 'gift-purchase' ? '<label>GST %<input type="number" name="gstPercent" min="0" step=".01" value="' + (ed?.gstPercent || 0) + '" oninput="const f=this.form;if(f?.amount)f.amount.value=(Number(f.qty.value||1)*Number(f.rate.value||0)*(1+Number(this.value||0)/100)).toFixed(2)"></label>' : '')
      + '<label>Total Amount ₹<input type="number" name="amount" min="0" step=".01" value="' + (ed?.amount || 0) + '"></label>'
      + (pageKey === 'gift-tagging' ? '<label>Status<select name="status"><option ' + (ed?.status !== 'Issued' ? 'selected' : '') + '>In stock</option><option ' + (ed?.status === 'Issued' ? 'selected' : '') + '>Issued</option></select></label><label>Issued To Customer<input name="issuedTo" value="' + esc(ed?.issuedTo || '') + '" placeholder="Optional customer"></label>' : '')
      + '<label class="rc-wide">Remarks<input name="remarks" value="' + esc(ed?.remarks || '') + '"></label>'
      + '<div class="rc-actions rc-wide"><button type="button" onclick="rvGiftState.showForm=false;rvGiftState.editId=\'\';rvGiftState.prefillLotId=\'\';rvRefreshStockHub()">Cancel</button> <button class="primary" type="submit">Save ' + esc(entryType) + '</button></div></form></section>';
  }

  const filtered = all.filter(r => {
    if (rvGiftState.from && r.date < rvGiftState.from) return false;
    if (rvGiftState.to && r.date > rvGiftState.to) return false;
    if (rvGiftState.search && ![r.code, r.name, r.supplier, r.lotCode, r.issuedTo, r.remarks].join(' ').toLowerCase().includes(rvGiftState.search.toLowerCase())) return false;
    return true;
  });

  let tbl = '<p class="rv-no-tags">No ' + esc(entryType.toLowerCase()) + ' records yet. Click ＋ Create to add one.</p>';
  if (filtered.length) {
    if (pageKey === 'gift-item') {
      tbl = table(['Code','Gift Item Name','Category','Opening Qty','Purchased','Issued','Available Stock','Unit Rate ₹','Actions'], filtered.map(r => {
        const st = rvGiftStockForName(r.name);
        return ['<b>' + esc(r.code) + '</b>', '<b>' + esc(r.name) + '</b>', esc(r.category || 'Complimentary Gift'), r.qty, st.purQty, st.issuedQty, '<b>' + st.available + ' pcs</b>', rateMoney(r.rate),
          '<button type="button" onclick="rvGiftState.editId=\'' + esc(r.id) + '\';rvGiftState.showForm=true;rvRefreshStockHub()">Edit</button> <button type="button" class="rb-delete-btn" onclick="rvDeleteCustomDoc(\'' + esc(r.id) + '\',\'Gift item\')">Delete</button>'];
      }));
    } else if (pageKey === 'gift-purchase') {
      tbl = table(['Date','Invoice No','Supplier','Gift Item','Qty','Weight g','Rate ₹','GST %','Total ₹','Actions'], filtered.map(r => [
        esc(r.date), '<b>' + esc(r.code) + '</b>', esc(r.supplier || '—'), '<b>' + esc(r.name) + '</b>', r.qty, rvF(r.weight) + ' g', rateMoney(r.rate), (r.gstPercent || 0) + '%', '<b>' + rateMoney(r.amount) + '</b>',
        '<button type="button" onclick="rvGiftState.editId=\'' + esc(r.id) + '\';rvGiftState.showForm=true;rvRefreshStockHub()">Edit</button> <button type="button" class="rb-delete-btn" onclick="rvDeleteCustomDoc(\'' + esc(r.id) + '\',\'Gift purchase\')">Delete</button>'
      ]));
    } else if (pageKey === 'gift-lot') {
      const tags = rvGiftTags();
      tbl = table(['Date','Lot No','Supplier','Gift Item','Lot Qty','Tagged Qty','Pending Qty','Weight g','Actions'], filtered.map(r => {
        const tQty = tags.filter(t => t.lotCode === r.code).reduce((s, t) => s + rvNum(t.qty || 1), 0);
        return [esc(r.date), '<b>' + esc(r.code) + '</b>', esc(r.supplier || '—'), '<b>' + esc(r.name) + '</b>', r.qty, tQty, Math.max(0, r.qty - tQty), rvF(r.weight) + ' g',
          '<button type="button" class="primary" onclick="rvTagFromGiftLot(\'' + esc(r.id) + '\')">＋ Tag Lot</button> <button type="button" onclick="rvGiftState.editId=\'' + esc(r.id) + '\';rvGiftState.showForm=true;rvRefreshStockHub()">Edit</button> <button type="button" class="rb-delete-btn" onclick="rvDeleteCustomDoc(\'' + esc(r.id) + '\',\'Gift lot\')">Delete</button>'];
      }));
    } else {
      tbl = table(['Date','Gift Tag','Lot Ref','Gift Item','Qty','Weight g','Value ₹','Status','Issued To','Actions'], filtered.map(r => [
        esc(r.date), '<b>' + esc(r.code) + '</b>', esc(r.lotCode || '—'), '<b>' + esc(r.name) + '</b>', r.qty, rvF(r.weight) + ' g', rateMoney(r.amount || r.rate),
        r.status === 'Issued' ? '<span class="rco-badge rco-badge-cancel">Issued</span>' : '<span class="rco-badge rco-badge-open">In stock</span>',
        esc(r.issuedTo || '—'),
        (r.status !== 'Issued' ? '<button type="button" class="primary" onclick="rvIssueGiftTag(\'' + esc(r.id) + '\')">🎁 Issue</button> ' : '')
        + '<button type="button" onclick="if(window.rcPrintTagBatch)rcPrintTagBatch([{tagCode:\'' + esc(r.code) + '\',product:\'' + esc(r.name) + '\',metalType:\'Gift\',grossWeight:' + rvNum(r.weight) + ',netWeight:' + rvNum(r.weight) + ',rate:0}])">Print QR</button> '
        + '<button type="button" onclick="rvGiftState.editId=\'' + esc(r.id) + '\';rvGiftState.showForm=true;rvRefreshStockHub()">Edit</button> <button type="button" class="rb-delete-btn" onclick="rvDeleteCustomDoc(\'' + esc(r.id) + '\',\'Gift tag\')">Delete</button>'
      ]));
    }
  }

  return '<section class="panel"><div class="rc-section-title"><div><h2>' + esc(heading) + ' (' + filtered.length + ')</h2><p class="muted">Track complimentary gifts, silver coins, inward lots and issued customer gift tags.</p></div>'
    + '<div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" onclick="go(\'Reports\');if(window.rarOpen)rarOpen(\'' + esc(repTarget) + '\')">📊 ' + esc(repTarget) + '</button><button type="button" class="primary" onclick="rvGiftState.editId=\'\';rvGiftState.showForm=true;rvRefreshStockHub()">＋ Create</button></div></div>'
    + '<div class="rv-filters"><label>Search<input type="search" value="' + esc(rvGiftState.search) + '" onchange="rvGiftState.search=this.value;rvRefreshStockHub()" placeholder="Code, gift item or supplier"></label><label>From<input type="date" value="' + esc(rvGiftState.from) + '" onchange="rvGiftState.from=this.value;rvRefreshStockHub()"></label><label>To<input type="date" value="' + esc(rvGiftState.to) + '" onchange="rvGiftState.to=this.value;rvRefreshStockHub()"></label><button type="button" onclick="rvGiftState.search=rvGiftState.from=rvGiftState.to=\'\';rvRefreshStockHub()">Reset</button></div>'
    + tbl + '</section>';
}

// ======================== SOLD TAGS ========================
function rvSaleTagEntries() {
  const list = [];
  const brOk = s => typeof window.glMatchesActiveBranch === 'function' ? window.glMatchesActiveBranch(s) : true;
  (db.sales || []).filter(s => s && s.accountType === 'customer' && brOk(s)).forEach(s => (s.invoiceItems || []).forEach(item => {
    const code = String(item.tagCode || '').trim().toLowerCase();
    if (code) list.push({ code, sale: s, item });
  }));
  return list;
}
function rvSoldRows() {
  window.rvSyncAllPartialTags();
  const entries = rvSaleTagEntries(), tags = rcDocs('retail-tagging'), tagByCode = new Map(), seenCodes = new Set(), rows = [];
  tags.forEach(t => tagByCode.set(String(t.tagCode || '').trim().toLowerCase(), t));
  entries.forEach(({ code, sale, item }) => {
    seenCodes.add(code);
    const t = tagByCode.get(code);
    const soldRowTag = {
      id: t?.id || '',
      tagCode: t?.tagCode || item.tagCode,
      product: t?.product || item.product,
      group: t?.group || item.productGroup || '—',
      metalType: t?.metalType || item.metalType || 'Gold',
      pieces: rvNum(item.pieces) || 1,
      grossWeight: rvNum(item.grossWeight || item.weight),
      netWeight: rvNum(item.netWeight || item.weight),
      huid: t?.huid || item.huid || '',
      totalAmount: rvNum(item.subtotal || item.lineAmount),
      status: t?.status || 'Sold',
      isPartialRem: t && String(t.status || '') === 'Partially Sold' ? (rvQty(t) + ' pcs / ' + rvF(t.netWeight) + ' g left') : ''
    };
    rows.push({ tag: soldRowTag, sale, item });
  });
  tags.forEach(t => {
    const code = String(t.tagCode || '').trim().toLowerCase();
    if (t.status === 'Sold' && !seenCodes.has(code) && !t.returnedByReturnId) {
      rows.push({ tag: t, sale: null, item: null });
    }
  });
  return rows;
}
window.rvRestoreManualSoldTag = async function(tagId) {
  const t = rcDocs('retail-tagging').find(x => x.id === tagId);
  if (!t) return;
  const info = window.rvTagRemaining(t, '');
  if (info.sales.length > 0) return say('Tag ' + t.tagCode + ' is linked to active sales bill(s). Edit or delete those bills first.');
  if (!(await glModalConfirm('Return tag ' + t.tagCode + ' to In Stock?'))) return;
  t.status = 'In stock'; t.soldBySaleId = ''; t.soldBillNo = ''; t.soldAt = '';
  if (t.origPieces !== undefined) { t.pieces = t.origPieces; t.grossWeight = t.origGrossWeight; t.lessWeight = t.origLessWeight; t.netWeight = t.origNetWeight; }
  t.soldPieces = 0; t.soldGrossWeight = 0; t.soldNetWeight = 0; t.partialSaleCount = 0; t.partialSales = [];
  t.updatedAt = new Date().toISOString();
  save(); rvRefreshStockHub(); say('Tag ' + t.tagCode + ' returned to stock.');
};
function rvSoldView() {
  const all = rvSoldRows();
  const rows = all.filter(x => {
    const s = [x.tag.tagCode, x.tag.product, x.tag.group, x.sale?.documentNo].join(' ').toLowerCase();
    return (!rvSoldSearch || s.includes(rvSoldSearch.toLowerCase())) && (!rvSoldDate || rvDateText(x.sale?.when || x.tag.soldAt) === rvSoldDate);
  });
  const total = rvStats(rows.map(x => x.tag));
  const amount = rows.reduce((a, x) => a + rvNum(x.item?.subtotal || x.item?.lineAmount || x.tag.totalAmount), 0);
  return '<section class="panel"><div class="rc-section-title"><div><h2>Sold Tags :: Lists</h2><p class="muted">Full &amp; partial tag sales linked to saved retail sales bills and manually marked Sold tags.</p></div><span>' + rows.length + ' sold entries</span></div><div class="rv-summary rv-sold-summary">' + rvCard('Sold tags', total) + '<div class="rv-stat"><small>Sales value</small><b>₹ ' + amount.toLocaleString('en-IN', { maximumFractionDigits: 2 }) + '</b><span>Recorded bills</span></div></div><div class="rv-filters"><label>Search<input type="search" value="' + esc(rvSoldSearch) + '" onchange="rvSoldSearch=this.value;rvRefreshStockHub()" placeholder="Tag, product or bill"></label><label>Sale date<input type="date" value="' + esc(rvSoldDate) + '" onchange="rvSoldDate=this.value;rvRefreshStockHub()"></label><button type="button" onclick="rvSoldSearch=rvSoldDate=\'\';rvRefreshStockHub()">Reset</button><button type="button" onclick="rvSoldExport()">CSV</button><button type="button" onclick="window.print()">Print / PDF</button></div>'
    + (rows.length ? '<div class="rv-table-wrap"><table class="rv-table"><thead><tr><th>Tag</th><th>Product</th><th>Group</th><th>Metal</th><th>Sold Qty</th><th>Sold Gross g</th><th>Sold Net g</th><th>HUID</th><th>Bill / Date</th><th>Sale Value ₹</th><th>Action</th></tr></thead><tbody>'
      + rows.map(x => '<tr><td><b>' + esc(x.tag.tagCode || '—') + '</b>' + (x.tag.isPartialRem ? '<div style="font-size:10px;color:#0f4c32;font-weight:700">' + esc(x.tag.isPartialRem) + '</div>' : '') + '</td><td>' + esc(x.tag.product || '—') + '</td><td>' + esc(x.tag.group || '—') + '</td><td>' + esc(x.tag.metalType || '—') + '</td><td>' + rvQty(x.tag) + '</td><td>' + rvF(rvWeight(x.tag)) + '</td><td>' + rvF(x.tag.netWeight) + '</td><td>' + esc(x.tag.huid || '—') + '</td><td>' + esc(x.sale?.documentNo || x.tag.soldBillNo || 'Manual') + '<small>' + esc(rvDateText(x.sale?.when || x.tag.soldAt)) + '</small></td><td>' + rvNum(x.item?.subtotal || x.item?.lineAmount || x.tag.totalAmount).toLocaleString('en-IN', { maximumFractionDigits: 2 }) + '</td><td>' + (x.sale?.id ? '<button type="button" onclick="rbEdit(\'' + esc(x.sale.id) + '\')">Open Bill</button>' : (x.tag.id ? '<button type="button" onclick="rvRestoreManualSoldTag(\'' + esc(x.tag.id) + '\')">Restore</button>' : '—')) + '</td></tr>').join('')
      + '</tbody><tfoot><tr><th>TOTAL · ' + rows.length + '</th><th colspan="3"></th><th>' + total.qty + '</th><th>' + rvF(total.weight) + '</th><th>' + rvF(rows.reduce((a, x) => a + rvNum(x.tag.netWeight), 0)) + '</th><th colspan="2"></th><th>₹ ' + amount.toLocaleString('en-IN', { maximumFractionDigits: 2 }) + '</th><th></th></tr></tfoot></table></div>' : '<p class="rv-no-tags">No sold tags found for these filters.</p>') + '</section>';
}

window.rvSyncSoldTags = function(previous, sale) {
  const affected = new Set([
    ...(previous?.invoiceItems || []).map(x => String(x.tagCode || '').trim().toLowerCase()),
    ...(sale?.invoiceItems || []).map(x => String(x.tagCode || '').trim().toLowerCase())
  ].filter(Boolean));
  if (!affected.size) return;
  const allTags = typeof rcAllDocs === 'function' ? rcAllDocs('retail-tagging') : rcDocs('retail-tagging');
  for (const tag of allTags) {
    if (tag.supplierReturnId) continue;
    const code = String(tag.tagCode || '').trim().toLowerCase();
    if (affected.has(code)) {
      window.rvRecomputeTagBalance(tag);
    }
  }
};
window.rvSoldExport = function() {
  const lines = [['Tag','Product','Group','Metal','Qty','Gross g','Net g','HUID','Bill','Sale date','Sale value']];
  for (const x of rvSoldRows()) lines.push([x.tag.tagCode, x.tag.product, x.tag.group, x.tag.metalType, rvQty(x.tag), rvF(rvWeight(x.tag)), rvF(x.tag.netWeight), x.tag.huid, x.sale?.documentNo || x.tag.soldBillNo, rvDateText(x.sale?.when || x.tag.soldAt), rvNum(x.item?.subtotal || x.item?.lineAmount || x.tag.totalAmount)]);
  rvCsvDownload('sold-tags.csv', lines);
};

// ======================== UNIFIED STOCK & TAGGING ROOF ========================
window.rvSyncInitialStockSection = function(section, subTab = '') {
  if (subTab) {
    rvStockOpen(subTab, true);
    return;
  }
  if (section === 'Lot Entry') rvStockPage = 'lot-entry';
  else if (section === 'Stock Verification') { rvStockPage = 'verify-group'; rvTab = 'group-list'; rvDraft = null; }
  else if (section === 'Tagging') rvStockPage = 'tagging';
};

function rvVisibleRoofSections() {
  const mbOn = typeof window.glShopHasFeature === 'function' ? window.glShopHasFeature('multi_branch') : false;
  const mbTransferOn = mbOn && (typeof window.glShopMultiBranchConfig !== 'function' || window.glShopMultiBranchConfig().branchTransfer !== false);
  const rfidOn = typeof window.glShopHasFeature !== 'function' || window.glShopHasFeature('rfid_verification');
  const giftOn = typeof window.glShopHasFeature !== 'function' || window.glShopHasFeature('gift_items');
  const visible = RV_ROOF_SECTIONS.map(sec => {
    if (sec.heading === 'Verification' && !rfidOn) return null;
    const items = sec.items.filter(([k]) => (k !== 'branch-transfer' || mbTransferOn) && (giftOn || !['gift-item', 'gift-purchase', 'gift-lot', 'gift-tagging'].includes(k)));
    return items.length ? { heading: sec.heading, items } : null;
  }).filter(Boolean);
  return visible.length ? visible : RV_ROOF_SECTIONS;
}

window.rvStockSidebarSubmenuHtml = function() {
  const activeRoof = ['Stock & Tagging','Tagging','Lot Entry','Stock Verification'].includes(page);
  return rvVisibleRoofSections().map(sec => '<div class="gl-flyout-sec"><div class="rga-sidebar-sub-head">' + esc(sec.heading) + '</div>'
    + sec.items.map(([key, label]) => '<button type="button" class="' + (activeRoof && rvStockPage === key ? 'active' : '') + '" onclick="rvStockOpen(\'' + esc(key) + '\')"><span>' + esc(label) + '</span></button>').join('')
    + '</div>'
  ).join('');
};

window.rvStockOpen = function(key, silent = false) {
  if (!silent && typeof rbCanLeave === 'function' && !rbCanLeave()) return;
  rvStockPage = key;
  if (key === 'tagging' && !rcTagEdit && !window.__rvKeepTagCreate) rvTagShowCreate = false;
  rvVoucherState.showForm = false; rvVoucherState.editId = '';
  rvReorderState.showForm = false; rvReorderState.editId = '';
  if (!rvGiftState.prefillLotId) { rvGiftState.showForm = false; rvGiftState.editId = ''; }
  if (key === 'verify-group') { rvTab = 'group-list'; rvDraft = null; }
  else if (key === 'verify-product') { rvTab = 'product-list'; rvDraft = null; }
  else if (key === 'verify-counter') { rvTab = 'counter-list'; rvDraft = null; }
  else if (key === 'verify-rfid') { rvTab = 'rfid-list'; rvDraft = null; }
  else if (key === 'verify-audit') { rvTab = 'rfid-audit'; rvDraft = null; }
  if (silent) return;
  workspaceMode = 'retail';
  localStorage.setItem('goldleaf-workspace-mode', 'retail');
  window.rcStockSidebarOpen = false;
  if (!['Stock & Tagging','Tagging','Lot Entry','Stock Verification'].includes(page)) {
    page = 'Stock & Tagging';
    render();
  } else {
    page = 'Stock & Tagging';
    if (typeof render === 'function') {
      render();
    } else {
      rvRefreshStockHub();
    }
  }
  window.scrollTo?.(0, 0);
};

window.rvUnifiedStockScreen = function() {
  window.rvSyncAllPartialTags();
  const allLots = window.rvLots ? window.rvLots() : [];
  const inStock = rvTags();
  const inStockWt = inStock.reduce((s, t) => s + rvNum(t.netWeight || t.grossWeight), 0);
  const soldCount = rvSoldRows().length;
  const verCount = rvRows().length;

  const sectionsToShow = rvVisibleRoofSections();
  if (!sectionsToShow.some(s => s.items.some(([k]) => k === rvStockPage))) rvStockPage = sectionsToShow[0].items[0][0];
  const activeSec = sectionsToShow.find(s => s.items.some(([k]) => k === rvStockPage)) || sectionsToShow[0];
  const roofNav = '<div class="rga-compact-roof" role="navigation" aria-label="Stock and Tagging sections">'
    + '<div class="rga-roof-top"><div class="rga-roof-cats">'
    + sectionsToShow.map(sec => '<button type="button" class="rga-roof-cat-btn ' + (sec.heading === activeSec.heading ? 'active' : '') + '" onclick="rvStockOpen(\'' + esc(sec.items[0][0]) + '\')">' + esc(sec.heading) + '</button>').join('')
    + '</div><div class="rga-roof-inline-kpis">'
    + '<span class="rga-inline-kpi">In-Stock <b>' + inStock.length + ' (' + rvF(inStockWt) + ' g)</b></span>'
    + '<span class="rga-inline-kpi">Open Lots <b>' + allLots.filter(l => (l.status || 'Open') === 'Open').length + '/' + allLots.length + '</b></span>'
    + '<span class="rga-inline-kpi">Sold <b>' + soldCount + '</b></span>'
    + '<span class="rga-inline-kpi">Audits <b>' + verCount + '</b></span>'
    + '</div></div>'
    + '<div class="rga-roof-pills">'
    + activeSec.items.map(([key, label]) => '<button type="button" class="' + (rvStockPage === key ? 'active' : '') + '" onclick="rvStockOpen(\'' + esc(key) + '\')">' + esc(label) + '</button>').join('')
    + '</div></div>';

  let content = '';
  if (rvStockPage === 'lot-entry') content = window.rvLotView ? window.rvLotView() : '';
  else if (rvStockPage === 'tagging') {
    const showCreate = rvTagShowCreate || (typeof rcTagEdit !== 'undefined' && !!rcTagEdit);
    content = showCreate ? rcTaggingView() : window.rvRenderTagInventoryPanel(rcDocs('retail-tagging').sort((a, b) => {
      const cmp = String(a.tagCode || '').localeCompare(String(b.tagCode || ''), undefined, { numeric: true, sensitivity: 'base' });
      return window.rvTagSortDir === 'desc' ? -cmp : cmp;
    }));
  }
  else if (rvStockPage === 'sold') content = rvSoldView();
  else if (rvStockPage === 'issue-voucher') content = rvVoucherView('retail-issue-voucher', 'Issue Voucher', 'ISS');
  else if (rvStockPage === 'receipt-voucher') content = rvVoucherView('retail-receipt-voucher', 'Receipt Voucher', 'RCV');
  else if (rvStockPage === 'metal-voucher') content = rvVoucherView('retail-metal-voucher', 'Metal Voucher', 'MTL');
  else if (rvStockPage === 'stock-journal') content = rvVoucherView('retail-stock-journal', 'Stock Journal', 'JRN');
  else if (rvStockPage === 'branch-transfer') content = rvBranchTransferView();
  else if (rvStockPage.startsWith('verify-')) content = rvVerificationBody();
  else if (rvStockPage === 'reorder-weight') content = rvReorderModePage('Entry By Weight', 'Reorder Report By Weight');
  else if (rvStockPage === 'reorder-size') content = rvReorderModePage('Entry By Size', 'Reorder Report By Size');
  else if (rvStockPage === 'reorder-default') content = rvReorderModePage('Entry By Default', 'Reorder Report By Default');
  else if (rvStockPage === 'weight-range') content = rvWeightRangePage();
  else if (rvStockPage.startsWith('gift-')) content = rvGiftWorkflowPage(rvStockPage);
  else if (rvStockPage === 'opening-stock') {
    content = (window.rcOpeningView ? rcOpeningView('stock') : '') + (window.rgaLooseOpeningView ? rgaLooseOpeningView() : '');
  } else content = window.rvLotView ? window.rvLotView() : '';

  return roofNav + content;
};

// ======================== INTER-BRANCH STOCK TRANSFER ========================
window.rvSaveBranchTransfer = async function(e) {
  e.preventDefault();
  const f = e.target, v = Object.fromEntries(new FormData(f));
  const fromBranchId = String(v.fromBranchId || '').trim(), toBranchId = String(v.toBranchId || '').trim();
  if (!fromBranchId || !toBranchId) return say('Select both From Branch and To Branch.');
  if (fromBranchId === toBranchId) return say('From Branch and To Branch must be different.');
  const cfg = typeof window.rgaGetAppConfig === 'function' ? window.rgaGetAppConfig() : ((db.retailDocuments || []).find(d => d && d.kind === 'retail-app-config') || {});
  if (cfg.otpBranchIssue) {
    if (typeof window.glRequireOtp === 'function' && cfg.otpMasterEnabled) {
      if (!(await window.glRequireOtp('otpBranchIssue', 'Branch Transfer Dispatch', fromBranchId + ' → ' + toBranchId))) return;
    } else {
      const otp = await glModalPrompt('Branch Issued OTP is enabled. Enter manager approval OTP / PIN to dispatch transfer:', '', { isPin: true, title: 'Manager OTP Approval' });
      if (!otp || !otp.trim()) return say('Branch transfer cancelled (OTP required).');
    }
  }
  const brs = window.glBranches ? window.glBranches() : [];
  const fromBr = brs.find(b => b.id === fromBranchId) || { id: fromBranchId, name: fromBranchId };
  const toBr = brs.find(b => b.id === toBranchId) || { id: toBranchId, name: toBranchId };
  const tagCodes = String(v.tagCodes || '').split(/[,\s]+/).map(s => s.trim()).filter(Boolean);
  const allTagsPool = typeof rcAllDocs === 'function' ? rcAllDocs('retail-tagging') : rcDocs('retail-tagging');
  const matchedTags = tagCodes.map(c => allTagsPool.find(t => String(t.tagCode || '').toLowerCase() === c.toLowerCase())).filter(Boolean);
  const badTag = matchedTags.find(t => !window.rvIsTagSellable(t));
  if (badTag) return say('Tag ' + badTag.tagCode + ' is not available in stock (' + badTag.status + ').');
  const totalPcs = matchedTags.length ? matchedTags.reduce((s, t) => s + rvQty(t), 0) : rvNum(v.loosePcs || 0);
  const totalWt = matchedTags.length ? matchedTags.reduce((s, t) => s + rvNum(t.netWeight || t.grossWeight), 0) : rvNum(v.looseWt || 0);
  if (totalPcs <= 0 && totalWt <= 0) return say('Enter at least one Tag Code or Loose Weight to transfer.');
  const now = new Date().toISOString();
  const doc = {
    id: crypto.randomUUID(), kind: 'retail-branch-transfer', accountType: 'customer',
    transferNo: String(v.transferNo || '').trim() || ('BT-' + Date.now().toString(36).toUpperCase().slice(-6)),
    date: v.date || rvToday(),
    fromBranchId: fromBr.id, fromBranchName: fromBr.name, fromBranchCode: fromBr.code || '',
    toBranchId: toBr.id, toBranchName: toBr.name, toBranchCode: toBr.code || '',
    metal: v.metal || 'Gold',
    tagIds: matchedTags.map(t => t.id),
    tagCodes: matchedTags.map(t => t.tagCode),
    totalPcs, totalWt: Number(totalWt.toFixed(3)),
    remarks: String(v.remarks || '').trim(),
    status: 'In-Transit', createdAt: now, updatedAt: now
  };
  matchedTags.forEach(t => {
    t.preTransferStatus = t.status || 'In stock';
    t.status = 'In-Transit';
    t.transferId = doc.id;
    t.transferToBranchId = toBr.id;
    t.updatedAt = now;
  });
  db.retailDocuments.push(doc);
  save();
  window.glPushRecordChange?.({
    module: 'Branch Transfer',
    action: 'Dispatched',
    docNo: doc.transferNo,
    partyName: doc.fromBranchName + ' → ' + doc.toBranchName,
    partyLabel: 'Route',
    newWt: doc.totalWt,
    extra: doc.tagCodes?.length ? (doc.tagCodes.length + ' tag(s)') : (doc.totalPcs + ' pcs'),
    route: 'Stock & Tagging'
  });
  rvRefreshStockHub();
  say('Branch Transfer ' + doc.transferNo + ' dispatched (' + doc.fromBranchName + ' → ' + doc.toBranchName + ').');
};
window.rvReceiveBranchTransfer = async function(id) {
  const tr = rvCustomDocs('retail-branch-transfer').find(x => x.id === id);
  if (!tr || tr.status !== 'In-Transit') return;
  if (!(await glModalConfirm('Accept Branch Transfer ' + tr.transferNo + ' into ' + tr.toBranchName + '?'))) return;
  const now = new Date().toISOString();
  tr.status = 'Received';
  tr.receivedAt = now;
  tr.updatedAt = now;
  const allTagsPool = typeof rcAllDocs === 'function' ? rcAllDocs('retail-tagging') : (db.retailDocuments || []).filter(d => d && (d.kind === 'retail-tagging' || d.type === 'retail-tagging'));
  (tr.tagIds || []).forEach(tid => {
    const t = allTagsPool.find(x => x.id === tid);
    if (t) {
      t.status = t.preTransferStatus || 'In stock';
      t.preTransferStatus = '';
      t.branchId = tr.toBranchId;
      t.branchName = tr.toBranchName;
      if (tr.toBranchCode) t.branchCode = tr.toBranchCode;
      t.location = tr.toBranchName;
      t.transferId = '';
      t.transferToBranchId = '';
      t.updatedAt = now;
    }
  });
  save();
  rvRefreshStockHub();
  say('Branch Transfer ' + tr.transferNo + ' received at ' + tr.toBranchName + '.');
};
window.rvCancelBranchTransfer = async function(id) {
  const tr = rvCustomDocs('retail-branch-transfer').find(x => x.id === id);
  if (!tr || tr.status !== 'In-Transit') return;
  if (!(await glModalConfirm('Cancel In-Transit transfer ' + tr.transferNo + ' and return tags to ' + tr.fromBranchName + '?'))) return;
  const now = new Date().toISOString();
  tr.status = 'Cancelled';
  tr.updatedAt = now;
  const allTagsPool = typeof rcAllDocs === 'function' ? rcAllDocs('retail-tagging') : (db.retailDocuments || []).filter(d => d && (d.kind === 'retail-tagging' || d.type === 'retail-tagging'));
  (tr.tagIds || []).forEach(tid => {
    const t = allTagsPool.find(x => x.id === tid);
    if (t) {
      t.status = t.preTransferStatus || 'In stock';
      t.preTransferStatus = '';
      t.branchId = tr.fromBranchId;
      t.branchName = tr.fromBranchName;
      if (tr.fromBranchCode) t.branchCode = tr.fromBranchCode;
      t.location = tr.fromBranchName;
      t.transferId = '';
      t.transferToBranchId = '';
      t.updatedAt = now;
    }
  });
  save();
  rvRefreshStockHub();
  say('Branch Transfer ' + tr.transferNo + ' cancelled.');
};
function rvBranchTransferView() {
  const brs = window.glBranches ? window.glBranches() : [];
  const brOpts = (sel) => '<option value="">Select branch</option>' + brs.map(b => '<option value="' + esc(b.id) + '" ' + (b.id === sel ? 'selected' : '') + '>' + esc(b.name) + (b.code ? ' (' + esc(b.code) + ')' : '') + '</option>').join('');
  const list = rvCustomDocs('retail-branch-transfer').sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  const inStockCodes = rvTags().map(t => t.tagCode).slice(0, 60);
  return '<section class="panel"><div class="rc-section-title"><div><h2>🚚 Inter-Branch Stock Transfer (' + list.length + ')</h2><p class="muted">Dispatch tags or loose metal from one branch to another (In-Transit → Receive). Honors Branch Issued OTP if enabled in Settings.</p></div>'
    + '<button type="button" onclick="if(window.rgaOpenSetting){go(\'Settings\');rgaOpenSetting(\'Branch\',\'Branch\')}">Manage Branches</button></div>'
    + '<form onsubmit="rvSaveBranchTransfer(event)" class="rc-grid" style="margin-bottom:14px">'
    + '<label>Transfer No<input name="transferNo" placeholder="Auto (BT-...)"></label>'
    + '<label>Date *<input name="date" type="date" required value="' + rvToday() + '"></label>'
    + '<label>From Branch *<select name="fromBranchId" required>' + brOpts(window.glActiveBranchId !== '__ALL__' ? window.glActiveBranchId : (brs[0]?.id || '')) + '</select></label>'
    + '<label>To Branch *<select name="toBranchId" required>' + brOpts(brs[1]?.id || '') + '</select></label>'
    + '<label>Metal<select name="metal">' + rvOptions(['Gold','Silver','Diamond','Platinum'], 'Gold', '') + '</select></label>'
    + '<label>Tag Codes (comma/space separated)<input name="tagCodes" list="rvBtTags" placeholder="e.g. GL-0001, GL-0002"><datalist id="rvBtTags">' + inStockCodes.map(c => '<option value="' + esc(c) + '">').join('') + '</datalist></label>'
    + '<label>Or Loose Pcs<input name="loosePcs" type="number" min="0" step="1" value="0"></label>'
    + '<label>Or Loose Net Wt (g)<input name="looseWt" type="number" min="0" step=".001" value="0"></label>'
    + '<label class="rc-wide">Remarks / Courier / Carrier<input name="remarks" placeholder="Hand delivery / security seal no."></label>'
    + '<div class="rc-actions rc-wide"><button type="submit" class="primary">🚚 Dispatch Branch Transfer</button></div></form>'
    + (list.length ? '<div class="rv-table-wrap"><table class="rv-table"><thead><tr><th>Date</th><th>Transfer No</th><th>From Branch</th><th>To Branch</th><th>Metal</th><th>Tags / Pcs</th><th>Net Wt g</th><th>Status</th><th>Actions</th></tr></thead><tbody>'
      + list.map(tr => '<tr><td>' + esc(tr.date) + '</td><td><b>' + esc(tr.transferNo) + '</b></td><td>' + esc(tr.fromBranchName) + '</td><td><b>' + esc(tr.toBranchName) + '</b></td><td>' + esc(tr.metal) + '</td><td>' + (tr.tagCodes?.length ? esc(tr.tagCodes.join(', ')) : (tr.totalPcs + ' pcs')) + '</td><td><b>' + rvF(tr.totalWt) + ' g</b></td><td><span class="rco-badge ' + (tr.status === 'Received' ? 'rco-badge-open' : tr.status === 'Cancelled' ? 'rco-badge-cancel' : 'rco-badge-wait') + '">' + esc(tr.status) + '</span></td><td style="white-space:nowrap">'
        + (tr.status === 'In-Transit' ? '<button type="button" class="primary" onclick="rvReceiveBranchTransfer(\'' + esc(tr.id) + '\')">✓ Receive</button> <button type="button" class="rb-delete-btn" onclick="rvCancelBranchTransfer(\'' + esc(tr.id) + '\')">Cancel</button>' : '—')
        + '</td></tr>').join('')
      + '</tbody></table></div>' : '<p class="empty">No inter-branch stock transfers yet. Create a second branch in Settings → Branch to dispatch transfers.</p>')
    + '</section>';
}

// Backward-compatible aliases
window.rvTaggingScreen = window.rvUnifiedStockScreen;
window.rvRefreshStockHub = function() {
  const el = document.querySelector('.rc-content') || document.getElementById('app');
  if (el) el.innerHTML = window.rvUnifiedStockScreen();
};
window.rvRefreshTagging = window.rvRefreshStockHub;
window.rvTagOpen = function(tab) {
  const map = { 'reorder-entry': 'reorder-default', 'gift-items': 'gift-item' };
  window.rvStockOpen(map[tab] || tab);
};

if (typeof page !== 'undefined' && ['Stock Verification','Tagging','Lot Entry','Stock & Tagging'].includes(page) && typeof render === 'function') render();
