/* Retail Lot Entry: Connects incoming product/group quantities to generated tags under Stock & Tagging. */
let rvLotTab = 'list', rvLotEdit = '', rvLotSearch = '', rvLotFrom = '', rvLotTo = '', rvLotStatusFilter = '';
let rvLotDetailMode = false, rvLotHiddenCols = new Set();
const rvLots = () => rcDocs('retail-lot');
window.rvLots = rvLots;

window.rvPostOpeningLot = function(button) {
  if (!session || !goldleafContext?.has_access || workspaceMode !== 'retail') return;
  const opening = rcDocs('retail-shop-opening').find(row => row.id === button.dataset.openingId);
  const product = rcDocs('retail-product').find(row => row.id === button.parentElement.querySelector('select')?.value);
  if (!opening || !['Finished jewellery','Other stock'].includes(opening.category) || !product?.group) return say('Select a product with a product group.');
  if (rvLots().some(lot => lot.openingId === opening.id)) return say('This opening entry already has a lot.');
  const qty = rvLotNumber(opening.pieces), weight = rvLotNumber(opening.weight);
  if (!Number.isInteger(qty) || qty < 1 || weight <= 0) return say('Enter positive pieces and weight in the opening entry first.');
  const entryNo = 'OB-' + opening.id.slice(0, 8).toUpperCase();
  const existing = rvLotTags({ entryNo });
  if (existing.length) return say('This opening lot number is already used by tags.');
  const now = new Date().toISOString();
  db.retailDocuments.push({
    id: 'opening-lot-' + opening.id, kind: 'retail-lot', accountType: 'customer', openingId: opening.id,
    entryNo, date: opening.when, ledgerName: 'Opening stock', entryType: 'By Product', rowCount: 1,
    remarks: opening.notes || '', status: 'Open', createdAt: now, updatedAt: now,
    items: [{ group: product.group, product: product.name, qty, weight, touch: rvLotNumber(opening.purity), rate: 0, wastage: 0, mc: 0, amount: rvLotNumber(opening.amount) }]
  });
  let pending;
  try { pending = save(); } catch (error) { pending = Promise.reject(error); }
  rvLotRefresh();
  rcSaveStatus(pending, 'Opening stock lot');
};

const rvLotToday = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const rvLotNumber = x => Number(x) || 0;
const rvLotFixed = x => rvLotNumber(x).toFixed(3);
const rvLotMoney = x => '₹ ' + rvLotNumber(x).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function rvLotTags(lot) {
  return rcDocs('retail-tagging').filter(t => String(t.lotEntry || '').trim().toLowerCase() === String(lot.entryNo || '').trim().toLowerCase());
}
function rvLotTotals(lot) {
  const rows = lot.items || [], tags = rvLotTags(lot);
  return {
    qty: rows.reduce((a, x) => a + rvLotNumber(x.qty), 0),
    weight: rows.reduce((a, x) => a + rvLotNumber(x.weight), 0),
    amount: rows.reduce((a, x) => a + rvLotNumber(x.amount), 0),
    tags: tags.length,
    tagQty: tags.reduce((a, x) => a + (rvLotNumber(x.origPieces ?? x.pieces) || 1), 0),
    tagWeight: tags.reduce((a, x) => a + rvLotNumber(x.origGrossWeight ?? x.grossWeight), 0)
  };
}

window.rvNormalizeTouchToPurity = function(rawTouch, metalType = 'Gold', fallbackPurity = 0) {
  const t = rvLotNumber(rawTouch);
  const m = String(metalType || 'Gold').toLowerCase();
  if (t > 0 && t <= 24) {
    const k = Math.round(t * 10) / 10;
    if (k === 24) return 99.9;
    if (k === 22) return 91.6;
    if (k === 20) return 83.3;
    if (k === 18) return 75;
    if (k === 14) return 58.5;
    return Number(((t / 24) * 100).toFixed(2));
  }
  if (t > 24 && t <= 100) return t;
  if (rvLotNumber(fallbackPurity) > 0) return rvLotNumber(fallbackPurity);
  if (m === 'silver') return 92.5;
  if (m === 'diamond') return 75;
  if (m === 'platinum') return 95;
  return 92;
};

window.rvGenerateTagsFromLot = async function(lotId) {
  const lot = rvLots().find(l => l.id === lotId);
  if (!lot) return say('Lot not found.');
  const totals = rvLotTotals(lot);
  const remQty = Math.max(0, totals.qty - totals.tagQty);
  if (remQty <= 0 && !(await glModalConfirm('All pieces in lot ' + lot.entryNo + ' are already tagged. Create additional tags for this lot anyway?'))) return;
  const products = rcDocs('retail-product');
  const groups = rcDocs('retail-product-group');
  const models = rcDocs('retail-model');
  const linkedPurchase = lot.purchaseId ? (db.retailDocuments || []).find(d => d && (d.kind === 'purchase' || d.type === 'purchase') && d.id === lot.purchaseId) : null;
  const existingLotTags = rcDocs('retail-tagging').filter(t => String(t.lotEntry || '').trim().toLowerCase() === String(lot.entryNo || '').trim().toLowerCase());
  const tagItems = [];
  let createdMasterProd = false;

  for (const it of (lot.items || [])) {
    const purchItem = (linkedPurchase?.items || []).find(pi =>
      (it.productId && pi.productId && pi.productId === it.productId) ||
      (it.product && String(pi.product || '').trim().toLowerCase() === String(it.product || '').trim().toLowerCase())
    ) || (linkedPurchase?.items?.length === 1 ? linkedPurchase.items[0] : null);

    const grpName = String(it.group || purchItem?.productGroup || '').trim();
    const grpDoc = groups.find(g => String(g.name || '').trim().toLowerCase() === grpName.toLowerCase());
    let p = (it.productId && products.find(z => z.id === it.productId))
      || (it.product && products.find(z => String(z.name || '').trim().toLowerCase() === String(it.product || '').trim().toLowerCase()))
      || (it.product && products.find(z => String(z.productCode || '').trim().toLowerCase() === String(it.product || '').trim().toLowerCase()))
      || (grpName && products.filter(z => String(z.group || '').trim().toLowerCase() === grpName.toLowerCase()).length === 1
          ? products.find(z => String(z.group || '').trim().toLowerCase() === grpName.toLowerCase())
          : null);

    const inferredName = String(p?.name || it.product || purchItem?.product || grpName || '').trim();
    const rawMetalHint = String(it.metalType || purchItem?.ornamentMetal || p?.metalType || grpDoc?.metalType || purchItem?.metal || '').trim();
    const textHint = (grpName + ' ' + inferredName).toLowerCase();
    const metalType = ['Gold','Silver','Diamond','Platinum','Alloy','Stone','Gift Item','Other'].includes(rawMetalHint)
      ? (rawMetalHint === 'Gold' && textHint.includes('diamond') ? 'Diamond' : rawMetalHint)
      : (textHint.includes('diamond') ? 'Diamond' : (textHint.includes('silver') ? 'Silver' : (textHint.includes('platinum') ? 'Platinum' : 'Gold')));

    const purityPct = window.rvNormalizeTouchToPurity(it.touch || purchItem?.purity, metalType, p?.purity);

    // If Lot / Purchase has a product name (or group) not yet in Retail Product Master, auto-register it so Product dropdown is NEVER blank!
    if (!p && inferredName) {
      const nowIso = new Date().toISOString();
      p = {
        id: 'prod-auto-' + inferredName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + Date.now().toString(36).slice(-4),
        kind: 'retail-product',
        type: 'retail-product',
        accountType: 'customer',
        group: grpName || grpDoc?.name || metalType,
        name: inferredName,
        printName: String(it.printName || purchItem?.description || inferredName).trim(),
        metalType,
        unit: 'piece',
        purity: purityPct,
        ornamentPurity: rvLotNumber(it.ornamentPurity || it.touch || purchItem?.purity) || purityPct,
        wastageMode: (it.wastageMode || purchItem?.wastageMode) === 'grams' ? 'grams' : 'percent',
        wastage: rvLotNumber(it.wastage ?? purchItem?.wastage ?? 0),
        makingMode: ['fixed','piece','gram','percent','percent-gram'].includes(it.makingMode || purchItem?.makingMode) ? (it.makingMode || purchItem?.makingMode) : 'piece',
        makingRate: rvLotNumber(it.mc ?? purchItem?.makingRate ?? 0),
        hsn: grpDoc?.hsn || '7113',
        size: String(it.size || purchItem?.size || '').trim(),
        huid: String(it.huid || purchItem?.huid || '').trim(),
        stoneType: it.stoneType || ((rvLotNumber(it.stoneCarat || purchItem?.diamondCarats) > 0 || metalType === 'Diamond') ? 'diamond' : (rvLotNumber(it.stoneCharge || purchItem?.stoneAmount) > 0 ? 'stone' : 'none')),
        stonePieces: rvLotNumber(it.stonePieces ?? purchItem?.stonePieces ?? 0),
        stoneCarat: rvLotNumber(it.stoneCarat ?? purchItem?.diamondCarats ?? 0),
        stoneCharge: rvLotNumber(it.stoneCharge ?? purchItem?.stoneAmount ?? purchItem?.diamondAmount ?? 0),
        createdAt: nowIso,
        updatedAt: nowIso
      };
      db.retailDocuments.push(p);
      products.push(p);
      createdMasterProd = true;
    }

    if (p && p.isNonTagItem) continue;
    const effGroup = grpName || p?.group || grpDoc?.name || metalType;
    const effProdName = p?.name || inferredName;
    const alreadyForLine = existingLotTags.filter(t =>
      String(t.group || '').trim().toLowerCase() === String(effGroup || '').trim().toLowerCase() &&
      (lot.entryType === 'By Product Group' || String(t.product || '').trim().toLowerCase() === String(effProdName || '').trim().toLowerCase())
    );
    const taggedQtyLine = alreadyForLine.reduce((s, t) => s + (rvLotNumber(t.origPieces ?? t.pieces) || 1), 0);
    const taggedWtLine = alreadyForLine.reduce((s, t) => s + rvLotNumber(t.origGrossWeight ?? t.grossWeight), 0);
    const totalLineQty = Math.max(1, rvLotNumber(it.qty || purchItem?.pieces) || 1);
    const remLineQty = remQty > 0 ? Math.max(0, totalLineQty - taggedQtyLine) : totalLineQty;
    if (remLineQty <= 0) continue;
    const totalLineWt = rvLotNumber(it.weight || purchItem?.grossWeight || purchItem?.netWeight);
    const remLineWt = Math.max(0, totalLineWt - taggedWtLine);
    const baseWt = remQty > 0 && remLineWt > 0 ? remLineWt : totalLineWt;

    const totalLineLess = rvLotNumber(it.lessWeight ?? purchItem?.lessWeight ?? purchItem?.stoneWeight ?? 0);
    const totalStonePcs = rvLotNumber(it.stonePieces ?? purchItem?.stonePieces ?? (p?.stonePieces ? p.stonePieces * totalLineQty : 0));
    const totalStoneCt = rvLotNumber(it.stoneCarat ?? purchItem?.diamondCarats ?? (p?.stoneCarat ? p.stoneCarat * totalLineQty : 0));
    const totalStoneChg = rvLotNumber(it.stoneCharge ?? purchItem?.stoneAmount ?? purchItem?.diamondAmount ?? (p?.stoneCharge ? p.stoneCharge * totalLineQty : 0));
    const shareRatio = totalLineQty > 0 ? (remLineQty / totalLineQty) : 1;

    const mdl = (it.model && models.find(m => String(m.name || '').toLowerCase() === String(it.model).toLowerCase()))
      || (p?.id && models.find(m => m.productId === p.id))
      || models.find(m => String(m.productName || '').toLowerCase() === String(effProdName || '').toLowerCase())
      || null;

    const liveRate = (typeof window.rcRateForMetal === 'function' ? rvLotNumber(window.rcRateForMetal(metalType, purityPct, p?.rateType, p?.manualRate)) : 0)
      || rvLotNumber(it.sellRate)
      || rvLotNumber(it.rate);
    const costRate = rvLotNumber(it.purchaseRate || it.rate || purchItem?.rate) || 0;
    const ornPurity = rvLotNumber(it.ornamentPurity || it.touch || purchItem?.purity || p?.ornamentPurity) || purityPct;
    const stoneTypeVal = it.stoneType || p?.stoneType || ((totalStoneCt > 0 || metalType === 'Diamond') ? 'diamond' : ((totalStoneChg > 0 || totalLineLess > 0) ? 'stone' : 'none'));
    const baseCommon = {
      productId: p?.id || '',
      product: effProdName,
      group: effGroup,
      metalType,
      model: String(it.model || mdl?.name || '').trim(),
      printName: String(it.printName || p?.printName || mdl?.printName || effProdName || '').trim(),
      purity: purityPct,
      ornamentPurity: ornPurity,
      purchaseRate: costRate,
      rate: liveRate,
      huid: String(it.huid || purchItem?.huid || p?.huid || '').trim(),
      size: String(it.size || purchItem?.size || p?.size || '').trim(),
      color: String(it.color || p?.color || '').trim(),
      section: String(it.section || p?.section || '').trim(),
      location: String(it.location || lot.location || p?.location || '').trim(),
      reference1: String(it.reference1 || linkedPurchase?.documentNo || linkedPurchase?.reference || '').trim(),
      remarks: String(it.remarks || lot.remarks || '').trim(),
      stoneType: stoneTypeVal,
      status: 'In stock'
    };

    const isBulkPartial = !!(p && (p.isAllowPartialSales || p.isPartialSaleProduct));
    if (isBulkPartial) {
      const bulkLess = Number((totalLineLess * shareRatio).toFixed(3));
      const bulkNet = Number(Math.max(0, baseWt - bulkLess).toFixed(3));
      const slab = typeof window.rcsLookupSlab === 'function' ? window.rcsLookupSlab(effProdName, baseWt) : null;
      const slabWst = rvLotNumber(slab?.wst ?? slab?.wastageVal);
      const slabWstMode = slab ? ((slab.wstType === 'GM' || slab.wastageType === 'grams') ? 'grams' : 'percent') : '';
      const slabMc = rvLotNumber(slab?.mc ?? slab?.mcVal);
      const slabMcMode = slab ? (slab.mcType === 'Per Gram' ? 'gram' : slab.mcType === '%' ? 'percent' : slab.mcType === '% Per Gram' ? 'percent-gram' : (slab.mcType ? 'fixed' : (slab.mcType || ''))) : '';
      const wstVal = rvLotNumber(it.wastage) || slabWst || rvLotNumber(p?.wastage) || 0;
      const wstMode = it.wastageMode || slabWstMode || p?.wastageMode || 'percent';
      const mcVal = rvLotNumber(it.mc) || slabMc || rvLotNumber(p?.makingRate) || 0;
      const mcMode = it.makingMode || slabMcMode || p?.makingMode || (mcVal > 0 ? 'piece' : 'fixed');
      tagItems.push(Object.assign({}, baseCommon, {
        pieces: remLineQty,
        grossWeight: Number(baseWt.toFixed(3)),
        lessWeight: bulkLess,
        netWeight: bulkNet,
        wastage: wstVal,
        wastageMode: wstMode === 'grams' ? 'grams' : 'percent',
        makingRate: mcVal,
        makingMode: mcMode,
        stonePieces: Math.round(totalStonePcs * shareRatio),
        stoneCarat: Number((totalStoneCt * shareRatio).toFixed(3)),
        stoneCharge: Number((totalStoneChg * shareRatio).toFixed(2)),
        allowPartialSale: true
      }));
      continue;
    }

    const count = Math.max(1, Math.min(100, remLineQty));
    const perPieceWt = remLineQty > 0 ? (baseWt / remLineQty) : baseWt;
    const perPieceLess = totalLineQty > 0 ? (totalLineLess / totalLineQty) : 0;
    const perPieceStnPcs = totalLineQty > 0 ? Math.round(totalStonePcs / totalLineQty) : 0;
    const perPieceStnCt = totalLineQty > 0 ? Number((totalStoneCt / totalLineQty).toFixed(3)) : 0;
    const perPieceStnChg = totalLineQty > 0 ? Number((totalStoneChg / totalLineQty).toFixed(2)) : 0;
    let allocatedWt = 0;
    for (let k = 0; k < count; k++) {
      const wt = (count === remLineQty && k === count - 1)
        ? Number(Math.max(0.001, baseWt - allocatedWt).toFixed(3))
        : Number(perPieceWt.toFixed(3));
      allocatedWt += wt;
      const lss = Number(Math.min(wt, perPieceLess).toFixed(3));
      const nt = Number(Math.max(0, wt - lss).toFixed(3));
      const slab = typeof window.rcsLookupSlab === 'function' ? window.rcsLookupSlab(effProdName, wt) : null;
      const slabWst = rvLotNumber(slab?.wst ?? slab?.wastageVal);
      const slabWstMode = slab ? ((slab.wstType === 'GM' || slab.wastageType === 'grams') ? 'grams' : 'percent') : '';
      const slabMc = rvLotNumber(slab?.mc ?? slab?.mcVal);
      const slabMcMode = slab ? (slab.mcType === 'Per Gram' ? 'gram' : slab.mcType === '%' ? 'percent' : slab.mcType === '% Per Gram' ? 'percent-gram' : (slab.mcType ? 'fixed' : '')) : '';
      const wstVal = rvLotNumber(it.wastage) || slabWst || rvLotNumber(p?.wastage) || rvLotNumber(mdl?.maxWastage || mdl?.minWastage) || 0;
      const wstMode = it.wastageMode || slabWstMode || p?.wastageMode || 'percent';
      const rawItMc = rvLotNumber(it.mc);
      const itMcPerRow = (rawItMc > 0 && (it.makingMode === 'fixed' || (!it.makingMode && !p?.makingMode)) && totalLineQty > 1)
        ? Number((rawItMc / totalLineQty).toFixed(2))
        : rawItMc;
      const mcVal = itMcPerRow || slabMc || rvLotNumber(p?.makingRate) || rvLotNumber(mdl?.makingRate) || 0;
      const mcMode = it.makingMode || slabMcMode || p?.makingMode || mdl?.makingMode || (mcVal > 0 ? 'piece' : 'fixed');
      tagItems.push(Object.assign({}, baseCommon, {
        pieces: 1,
        grossWeight: wt,
        lessWeight: lss,
        netWeight: nt,
        wastage: wstVal,
        wastageMode: wstMode === 'grams' ? 'grams' : 'percent',
        makingRate: mcVal,
        makingMode: mcMode,
        stonePieces: perPieceStnPcs || rvLotNumber(p?.stonePieces || 0),
        stoneCarat: perPieceStnCt || rvLotNumber(p?.stoneCarat || 0),
        stoneCharge: perPieceStnChg || rvLotNumber(p?.stoneCharge || 0)
      }));
    }
  }
  if (createdMasterProd && typeof save === 'function') {
    try { save(); } catch (_) {}
  }
  rcTagEdit = '';
  window.__rvKeepTagCreate = true;
  window.__rcTagPreserveBatch = tagItems.length ? tagItems : [{}];
  window.__rcTagPreserveMeta = {
    lotEntry: lot.entryNo,
    supplier: lot.ledgerName || '',
    counter: lot.counter || '',
    tray: lot.tray || ''
  };
  if (window.rvToggleTagCreate) window.rvToggleTagCreate(true, true);
  if (window.rvStockOpen) window.rvStockOpen('tagging');
  else if (window.rcOpenStandalone) window.rcOpenStandalone('Tagging');
  window.__rvKeepTagCreate = false;
  setTimeout(() => {
    const f = document.getElementById('rcTagBatchForm');
    if (!f) return;
    if (f.elements.lotEntry && !f.elements.lotEntry.value) f.elements.lotEntry.value = lot.entryNo;
    if (f.elements.supplier && !f.elements.supplier.value) f.elements.supplier.value = lot.ledgerName || '';
    if (f.elements.counter && !f.elements.counter.value && lot.counter) f.elements.counter.value = lot.counter;
    if (f.elements.tray && !f.elements.tray.value && lot.tray) f.elements.tray.value = lot.tray;
    const box = document.getElementById('rcTagRows');
    if (box) {
      if (window.rcAutoFillTagCodes) window.rcAutoFillTagCodes();
      box.querySelectorAll('.rc-tag-row').forEach(r => window.rcTagCalcRow?.(r));
    }
    f.scrollIntoView({ behavior: 'smooth', block: 'start' });
    say('Loaded lot ' + lot.entryNo + ' (' + tagItems.length + ' tag rows) with all product & rate details.');
  }, 40);
};

window.rvLotDeleteRow = async function(id) {
  const lot = rvLots().find(l => l.id === id);
  if (!lot) return;
  const linked = rvLotTags(lot);
  if (linked.length) return say('Lot ' + lot.entryNo + ' has ' + linked.length + ' linked tag(s). Delete or unlink those tags first.');
  if (!(await glModalConfirm('Delete lot entry ' + lot.entryNo + '?'))) return;
  const prevLot = JSON.parse(JSON.stringify(lot));
  if (!Array.isArray(db.deletedRetailDocumentIds)) db.deletedRetailDocumentIds = [];
  if (!db.deletedRetailDocumentIds.includes(String(id))) db.deletedRetailDocumentIds.push(String(id));
  db.retailDocuments = (db.retailDocuments || []).filter(x => x && x.id !== id);
  if (rvLotEdit === id) { rvLotEdit = ''; rvLotTab = 'list'; }
  save();
  const lt = rvLotTotals(prevLot);
  window.glPushRecordChange?.({ module: 'Lot Entry', action: 'Deleted', docNo: lot.entryNo, partyName: lot.ledgerName || '', partyLabel: 'Ledger', newWt: lt.weight, newAmt: lt.amount, route: 'Lot Entry', undo: { collection: 'retailDocuments', id, actionType: 'restore', prevRecord: prevLot } });
  rvLotRefresh();
  say('Lot ' + lot.entryNo + ' deleted.');
};

window.rvToggleLotCol = function(col, checked) {
  if (checked) rvLotHiddenCols.delete(col); else rvLotHiddenCols.add(col);
  rvLotRefresh();
  document.getElementById('rvLotColPicker')?.setAttribute('open', '');
};

function rvLotColFilteredTable(heads, rows, footRow) {
  const keep = heads.map((h, idx) => !rvLotHiddenCols.has(h) ? idx : -1).filter(i => i >= 0);
  const fHeads = keep.map(i => heads[i]);
  const fRows = rows.map(r => keep.map(i => r[i]));
  const colMenu = '<details id="rvLotColPicker" style="position:relative;display:inline-block"><summary class="gl-dt-btn" style="padding:5px 10px;font-size:12px;cursor:pointer;white-space:nowrap">Display Columns (' + fHeads.length + '/' + heads.length + ')</summary><div style="position:absolute;right:0;z-index:40;min-width:210px;max-height:260px;overflow:auto;padding:10px;border:1px solid var(--line,#ccc);border-radius:8px;background:var(--white,#fff);box-shadow:0 8px 24px rgba(0,0,0,.14);display:grid;gap:5px">'
    + heads.map(h => '<label style="font-size:12px;display:flex;align-items:center;gap:6px;min-width:0"><input type="checkbox" ' + (!rvLotHiddenCols.has(h) ? 'checked' : '') + ' onchange="rvToggleLotCol(\'' + esc(h) + '\',this.checked)"> ' + esc(h) + '</label>').join('')
    + '</div></details>';
  const tbl = fRows.length ? '<div class="rv-table-wrap"><table class="rv-table"><thead><tr>' + fHeads.map(h => '<th>' + esc(h) + '</th>').join('') + '</tr></thead><tbody>'
    + fRows.map(r => '<tr>' + r.map(c => '<td>' + c + '</td>').join('') + '</tr>').join('')
    + (footRow ? '</tbody><tfoot><tr>' + keep.map(i => '<th>' + (footRow[i] ?? '') + '</th>').join('') + '</tr></tfoot>' : '</tbody>')
    + '</table></div>' : '<p class="rv-no-tags">No lot entries found. Click ＋ Create to record incoming jewellery lots.</p>';
  return { colMenu, tbl };
}

function rvLotList() {
  const rows = rvLots().filter(l => {
    const q = [l.entryNo, l.ledgerName, l.remarks, ...(l.items || []).map(i => i.group + ' ' + i.product)].join(' ').toLowerCase();
    return (!rvLotSearch || q.includes(rvLotSearch.toLowerCase()))
      && (!rvLotFrom || l.date >= rvLotFrom)
      && (!rvLotTo || l.date <= rvLotTo)
      && (!rvLotStatusFilter || (l.status || 'Open') === rvLotStatusFilter);
  }).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  const qty = rows.reduce((a, l) => a + rvLotTotals(l).qty, 0);
  const weight = rows.reduce((a, l) => a + rvLotTotals(l).weight, 0);
  const tagQty = rows.reduce((a, l) => a + rvLotTotals(l).tagQty, 0);
  const tagWeight = rows.reduce((a, l) => a + rvLotTotals(l).tagWeight, 0);

  let heads, dataRows, footRow;
  if (rvLotDetailMode) {
    heads = ['Entry No','Entry Date','Ledger','Product Group','Product Name','Qty','Weight','Touch %','Rate','Wastage %','MC','Amount ₹','Status','Actions'];
    dataRows = rows.flatMap(l => (l.items || [{}]).map(it => [
      '<b>' + esc(l.entryNo) + '</b>', esc(l.date), esc(l.ledgerName), esc(it.group || '—'), '<b>' + esc(it.product || '—') + '</b>',
      rvLotNumber(it.qty), rvLotFixed(it.weight), rvLotNumber(it.touch) ? rvLotNumber(it.touch) + '%' : '—',
      rvLotMoney(it.rate), rvLotNumber(it.wastage) + '%', rvLotMoney(it.mc), rvLotMoney(it.amount), esc(l.status || 'Open'),
      '<button type="button" class="primary" onclick="rvGenerateTagsFromLot(\'' + esc(l.id) + '\')">＋ Tag</button>'
    ]));
    footRow = ['TOTAL (' + dataRows.length + ' items)','','','','',qty,rvLotFixed(weight),'','','','','','',''];
  } else {
    heads = ['Entry No','Entry Date','Ledger','Qty','Weight','Total Tags','Total Tag Qty','Total Tag Wt','Difference Qty','Difference Wt','Amount ₹','Reference Object','Remarks','Updated On','Status','Actions'];
    dataRows = rows.map(l => {
      const t = rvLotTotals(l);
      return [
        '<b>' + esc(l.entryNo) + '</b>', esc(l.date), esc(l.ledgerName), t.qty, rvLotFixed(t.weight),
        t.tags, t.tagQty, rvLotFixed(t.tagWeight), t.qty - t.tagQty, rvLotFixed(t.weight - t.tagWeight),
        rvLotMoney(t.amount), esc(l.openingId ? 'Opening Stock' : (l.entryType || 'Lot')), esc(l.remarks || '—'),
        esc(String(l.updatedAt || l.createdAt || '').slice(0, 10)), esc(l.status || 'Open'),
        '<span style="white-space:nowrap"><button type="button" class="primary" onclick="rvGenerateTagsFromLot(\'' + esc(l.id) + '\')">＋ Tag Lot</button> '
        + (!l.openingId ? '<button type="button" onclick="rvLotEditRow(\'' + esc(l.id) + '\')">Edit</button> ' : '')
        + '<button type="button" class="rb-delete-btn" onclick="rvLotDeleteRow(\'' + esc(l.id) + '\')">Delete</button></span>'
      ];
    });
    footRow = ['TOTAL · ' + rows.length,'','',qty,rvLotFixed(weight),'',tagQty,rvLotFixed(tagWeight),(qty - tagQty),rvLotFixed(weight - tagWeight),'','','','','',''];
  }

  const { colMenu, tbl } = rvLotColFilteredTable(heads, dataRows, footRow);

  return '<section class="panel"><div class="rc-section-title" style="flex-wrap:wrap;gap:8px"><div><h2>Lot Entry :: ' + (rvLotDetailMode ? 'Detail Lists' : 'Lists') + ' (' + rows.length + ')</h2><p class="muted">Compare entered lots with generated tags, import from Purchase Inward, or click ＋ Tag Lot.</p></div>'
    + '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center"><button type="button" onclick="rvOpenImportPurchaseToLot()">📥 Import Purchase</button><button type="button" class="' + (rvLotDetailMode ? 'primary' : '') + '" onclick="rvLotDetailMode=!rvLotDetailMode;rvLotHiddenCols.clear();rvLotRefresh()">' + (rvLotDetailMode ? 'Summary Lists' : 'Detail Lists') + '</button>' + colMenu + '<button type="button" onclick="rvLotExport()">Export CSV</button><button type="button" onclick="window.print()">Print</button><button class="primary" type="button" onclick="rvLotOpen(\'create\')">＋ Create</button></div></div>'
    + '<div class="rv-filters"><label>Search<input type="search" value="' + esc(rvLotSearch) + '" onchange="rvLotSearch=this.value;rvLotRefresh()" placeholder="Entry no, ledger or product"></label><label>From date<input type="date" value="' + esc(rvLotFrom) + '" onchange="rvLotFrom=this.value;rvLotRefresh()"></label><label>To date<input type="date" value="' + esc(rvLotTo) + '" onchange="rvLotTo=this.value;rvLotRefresh()"></label><label>Status<select onchange="rvLotStatusFilter=this.value;rvLotRefresh()"><option value="">All</option><option ' + (rvLotStatusFilter === 'Open' ? 'selected' : '') + '>Open</option><option ' + (rvLotStatusFilter === 'Closed' ? 'selected' : '') + '>Closed</option></select></label><button type="button" onclick="rvLotSearch=rvLotFrom=rvLotTo=rvLotStatusFilter=\'\';rvLotHiddenCols.clear();rvLotRefresh()">Reset</button></div>'
    + tbl + '</section>';
}
function rvPurchaseLotAvailability(purchase,existingIds){
  if(existingIds.has(purchase.id))return {message:'Lot already created'};
  const items=purchase.items||[];
  const remaining=items.map(item=>({item,limit:item.id?rpReturnLimit(purchase.id,item.id):null}));
  if(remaining.some(({limit})=>limit&&limit.used.weight>0&&limit.available>0)){
    return {message:'Partial return · record the remaining physical weight and pieces in Lot Entry'};
  }
  const eligible=remaining.filter(({limit})=>!limit||limit.available>0).map(({item})=>item);
  return eligible.length?{items:eligible}:{message:'No stock remaining to import'};
}
window.rvOpenImportPurchaseToLot = function() {
  document.getElementById('rvImportPurchModal')?.remove();
  const purchases = (db.retailDocuments || []).filter(d => d && d.kind === 'purchase' && (d.items || []).length).sort((a, b) => String(b.when || b.createdAt || '').localeCompare(String(a.when || a.createdAt || '')));
  const existingIds = new Set(rvLots().map(l => l.purchaseId).filter(Boolean));
  const body = purchases.length
    ? table(['Bill No', 'Date', 'Supplier', 'Items', 'Remaining net g', 'Item subtotal ₹', 'Action'], purchases.map(p => {
        const sup = (db.retailSuppliers || []).find(s => s.id === p.supplierId)?.name || '—';
        const available=rvPurchaseLotAvailability(p,existingIds);
        const items=available.items||[];
        return ['<b>' + esc(p.documentNo || p.id.slice(0, 8)) + '</b>', esc(String(p.when || '').slice(0, 10)), esc(sup),
          items.length, rvLotFixed(items.reduce((sum,item)=>sum+rvLotNumber(item.netWeight),0)),
          rvLotMoney(items.reduce((sum,item)=>sum+rvLotNumber(item.subtotal),0)),
          available.message?esc(available.message):'<button type="button" class="primary" onclick="rvApplyPurchaseToLot(\''+esc(p.id)+'\')">Create Lot</button>'];
      }))
    : '<p class="empty">No saved Purchase Inward entries found yet.</p>';
  document.body.insertAdjacentHTML('beforeend', rbModal('rvImportPurchModal', 'Import Purchase Inward to Lot Entry', '<p class="hint">Create a Lot Entry from the eligible items remaining on a purchase.</p>' + body));
  rbDialog('rvImportPurchModal');
};
window.rvApplyPurchaseToLot = function(purchaseId) {
  const p = (db.retailDocuments || []).find(d => d && d.kind==='purchase' && d.id === purchaseId);
  if (!p) return say('Purchase entry not found.');
  const available=rvPurchaseLotAvailability(p,new Set(rvLots().map(lot=>lot.purchaseId)));
  if(available.message)return say(available.message);
  const sup = (db.retailSuppliers || []).find(s => s.id === p.supplierId)?.name || 'Supplier';
  const prods = rcDocs('retail-product');
  const groups = rcDocs('retail-product-group');
  const items = available.items.map(it => {
    const prod = prods.find(z => (it.productId && z.id === it.productId) || String(z.name || '').toLowerCase() === String(it.product || '').toLowerCase());
    const grpName = it.productGroup || prod?.group || (String(it.product || '').toLowerCase().includes('diamond') ? 'Diamond Jewellery' : (it.metal || 'Gold'));
    const grpDoc = groups.find(g => String(g.name || '').toLowerCase() === String(grpName || '').toLowerCase());
    const metalType = it.ornamentMetal || prod?.metalType || grpDoc?.metalType || (String(grpName + ' ' + (it.product || '')).toLowerCase().includes('diamond') ? 'Diamond' : (it.metal || 'Gold'));
    const stnChg = rvLotNumber(it.stoneAmount) + rvLotNumber(it.diamondAmount);
    return {
      group: grpName,
      product: prod?.name || it.product || 'Jewellery',
      productId: prod?.id || it.productId || '',
      metalType,
      printName: prod?.printName || it.description || prod?.name || it.product || '',
      qty: rvLotNumber(it.pieces) || 1,
      weight: rvLotNumber(it.grossWeight || it.netWeight),
      lessWeight: rvLotNumber(it.lessWeight || it.stoneWeight || 0),
      netWeight: rvLotNumber(it.netWeight || Math.max(0, rvLotNumber(it.grossWeight) - rvLotNumber(it.lessWeight || it.stoneWeight))),
      touch: rvLotNumber(it.purity || prod?.purity),
      ornamentPurity: rvLotNumber(it.purity || prod?.ornamentPurity || prod?.purity),
      purchaseRate: rvLotNumber(it.rate),
      rate: rvLotNumber(it.rate),
      wastage: rvLotNumber(it.wastage || prod?.wastage),
      wastageMode: it.wastageMode || prod?.wastageMode || 'percent',
      mc: rvLotNumber(it.makingRate || prod?.makingRate || it.makingTotal),
      makingMode: it.makingMode || prod?.makingMode || 'piece',
      huid: String(it.huid || prod?.huid || '').trim(),
      size: String(it.size || prod?.size || '').trim(),
      stoneType: prod?.stoneType || ((rvLotNumber(it.diamondCarats || it.stoneCarat) > 0 || metalType === 'Diamond') ? 'diamond' : (stnChg > 0 ? 'stone' : 'none')),
      stonePieces: rvLotNumber(it.stonePieces || prod?.stonePieces || 0),
      stoneCarat: rvLotNumber(it.diamondCarats || it.stoneCarat || prod?.stoneCarat || 0),
      stoneCharge: stnChg || rvLotNumber(prod?.stoneCharge || 0),
      reference1: String(p.documentNo || p.reference || '').trim(),
      amount: rvLotNumber(it.subtotal)
    };
  });
  const now = new Date().toISOString();
  const entryNo = 'LOT-' + String(p.documentNo || Date.now().toString(36)).replace(/[^A-Za-z0-9-]/g, '').slice(-10).toUpperCase();
  const baseId='purchase-lot:'+p.id;
  const deleted=new Set(db.deletedRetailDocumentIds||[]);
  let lotId=baseId;
  for(let revision=2;deleted.has(lotId);revision++)lotId=baseId+':'+revision;
  const lot = {
    id: lotId, kind: 'retail-lot', accountType: 'customer', purchaseId: p.id,
    entryNo: rvLots().some(l => l.entryNo === entryNo) ? entryNo + '-' + Math.floor(Math.random() * 90 + 10) : entryNo,
    date: String(p.when || rvLotToday()).slice(0, 10), ledgerName: sup, entryType: 'By Product',
    rowCount: items.length, remarks: 'Imported from Purchase ' + (p.documentNo || ''), status: 'Open',
    items, createdAt: now, updatedAt: now
  };
  db.retailDocuments.push(lot);
  rbDialog('rvImportPurchModal', false);
  const pending = save();
  rvLotTab = 'list'; rvLotEdit = '';
  rvLotRefresh();
  rcSaveStatus(pending, 'Lot ' + lot.entryNo + ' imported from Purchase');
};
function rvLotInput(label, key, value, type = 'text', extra = '') { return '<label>' + label + '<input data-lot="' + key + '" type="' + type + '" value="' + esc(value ?? '') + '" ' + extra + '></label>'; }
function rvLotRow(x = {}, i = 0) {
  const groups = rvProductGroups(), products = rvProducts(x.group), options = (xs, v) => '<option value="">Select</option>' + xs.map(a => '<option ' + (a === v ? 'selected' : '') + '>' + esc(a) + '</option>').join('');
  const metals = ['Gold', 'Silver', 'Diamond', 'Platinum', 'Alloy', 'Stone', 'Gift Item', 'Other'];
  const mVal = x.metalType || (String(x.group || x.product || '').toLowerCase().includes('diamond') ? 'Diamond' : (String(x.group || x.product || '').toLowerCase().includes('silver') ? 'Silver' : 'Gold'));
  return '<div class="rv-lot-row" data-lot-row><div class="rv-lot-row-head"><b>No. ' + (i + 1) + '</b><button type="button" class="rb-delete-btn" onclick="rvLotRemove(this)">Remove</button></div><div class="rv-lot-fields"><label>Ornament / metal<select data-lot="metalType">' + metals.map(m => '<option value="' + esc(m) + '" ' + (m === mVal ? 'selected' : '') + '>' + esc(m) + '</option>').join('') + '</select></label><label>Product group *<select data-lot="group" required onchange="rvLotGroup(this)">' + options(groups, x.group) + '</select></label><label>Product name<select data-lot="product" onchange="rvLotProductChanged(this)">' + options(products, x.product) + '</select></label>' + rvLotInput('Qty *', 'qty', x.qty || 1, 'number', 'min="1" step="1" required oninput="rvLotCalc()"') + rvLotInput('Weight g *', 'weight', x.weight || '', 'number', 'min="0" step=".001" required oninput="rvLotCalc()"') + rvLotInput('Less g', 'lessWeight', x.lessWeight || 0, 'number', 'min="0" step=".001" oninput="rvLotCalc()"') + rvLotInput('Touch %', 'touch', x.touch || '', 'number', 'min="0" max="100" step=".01" oninput="rvLotCalc()"') + rvLotInput('Rate ₹/g', 'rate', x.rate || '', 'number', 'min="0" step=".01" oninput="rvLotCalc()"') + rvLotInput('Wastage %', 'wastage', x.wastage || 0, 'number', 'min="0" max="100" step=".01" oninput="rvLotCalc()"') + rvLotInput('MC ₹', 'mc', x.mc || 0, 'number', 'min="0" step=".01" oninput="rvLotCalc()"') + rvLotInput('Amount ₹', 'amount', x.amount || '', 'number', 'min="0" step=".01" oninput="this.dataset.manual=\'1\';rvLotCalc()"') + '</div></div>';
}
function rvLotForm() {
  const x = rvLots().find(l => l.id === rvLotEdit) || {}, items = x.items?.length ? x.items : [{}];
  const ledgers = [...new Set([...(db.retailSuppliers || []).map(s => s.name), ...rcDocs('purchase').map(p => (typeof rpSupplier === 'function' ? rpSupplier(p.supplierId)?.name : '') || p.supplier || p.ledgerName), ...rcDocs('retail-purchase').map(p => p.supplier || p.ledgerName), ...rvLots().map(l => l.ledgerName)].filter(Boolean))];
  return '<section class="panel"><div class="rc-section-title"><div><h2>Lot Entry :: ' + (x.id ? 'Edit' : 'Create') + '</h2><p class="muted">Enter incoming stock by product or group, then save or generate item tags.</p></div><div style="display:flex;gap:6px"><button type="button" onclick="rvLotCalc()">Display</button><button type="button" onclick="rvLotOpen(\'list\')">← Back</button></div></div><form id="rvLotForm" onsubmit="rvLotSave(event)"><input name="id" type="hidden" value="' + esc(x.id || '') + '"><div class="rv-fields"><label>Entry no *<input name="entryNo" required value="' + esc(x.entryNo || 'LOT-' + Date.now().toString(36).toUpperCase()) + '"></label><label>Entry date *<input name="date" type="date" required value="' + esc(x.date || rvLotToday()) + '"></label><label>Ledger Name *<input name="ledgerName" list="rvLotLedgers" required value="' + esc(x.ledgerName || '') + '" placeholder="Supplier / ledger"><datalist id="rvLotLedgers">' + ledgers.map(v => '<option value="' + esc(v) + '">').join('') + '</datalist></label><label>Type<select name="entryType" onchange="rvLotType(this)"><option ' + (x.entryType !== 'By Product Group' ? 'selected' : '') + '>By Product</option><option ' + (x.entryType === 'By Product Group' ? 'selected' : '') + '>By Product Group</option></select></label><label>No of Rows<input name="rowCount" type="number" min="1" step="1" value="' + items.length + '" onchange="rvLotRowCount(this)"></label><label>Status<select name="status"><option ' + (x.status !== 'Closed' ? 'selected' : '') + '>Open</option><option ' + (x.status === 'Closed' ? 'selected' : '') + '>Closed</option></select></label><label class="rv-wide">Remarks<input name="remarks" value="' + esc(x.remarks || '') + '"></label></div><div id="rvLotRows">' + items.map(rvLotRow).join('') + '</div><div class="rv-actions"><button type="button" onclick="rvLotAdd()">＋ Add row</button><button type="submit" class="primary">' + (x.id ? 'Save changes' : 'Save') + '</button></div><div class="rv-lot-totals"><span>Items <b id="rvLotItems">' + items.length + '</b></span><span>Total Qty <b id="rvLotQty">0</b></span><span>Total Weight <b id="rvLotWeight">0.000 g</b></span><span>Total Amount <b id="rvLotAmount">₹ 0.00</b></span></div></form></section>';
}
window.rvLotView = function() {
  return rvLotTab === 'list' ? rvLotList() + (window.rcOpeningView ? '<details class="panel"><summary style="font-weight:750;cursor:pointer">Opening Stock to Lot</summary>' + rcOpeningView('stock') + '</details>' : '') : rvLotForm();
};
window.rvLotRefresh = function() {
  if (window.rvRefreshStockHub && (page === 'Stock & Tagging' || page === 'Lot Entry')) {
    window.rvRefreshStockHub();
    if (rvLotTab === 'create') rvLotCalc();
    return;
  }
  const root = document.querySelector('.rc-content');
  if (root) { root.innerHTML = rvLotView(); if (rvLotTab === 'create') rvLotCalc(); }
};
window.rvLotOpen = function(tab) { if (!['list','create'].includes(tab)) return; rvLotTab = tab; rvLotEdit = ''; rvLotRefresh(); window.scrollTo?.(0, 0); };
window.rvLotEditRow = function(id) { if (rvLots().some(lot => lot.id === id && lot.openingId)) return say('This lot was posted from Opening Stock.'); rvLotEdit = id; rvLotTab = 'create'; rvLotRefresh(); };
window.rvLotAdd = function() { const box = document.getElementById('rvLotRows'); box.insertAdjacentHTML('beforeend', rvLotRow({}, box.children.length)); document.querySelector('#rvLotForm [name="rowCount"]').value = box.children.length; rvLotCalc(); };
window.rvLotRemove = function(btn) { const box = document.getElementById('rvLotRows'); if (box.children.length === 1) return say('Keep at least one item.'); btn.closest('[data-lot-row]').remove(); [...box.children].forEach((e, i) => e.querySelector('.rv-lot-row-head b').textContent = 'No. ' + (i + 1)); document.querySelector('#rvLotForm [name="rowCount"]').value = box.children.length; rvLotCalc(); };
window.rvLotRowCount = function(input) { const count = Math.max(1, Math.min(100, rvLotNumber(input.value) || 1)), box = document.getElementById('rvLotRows'); while (box.children.length < count) rvLotAdd(); while (box.children.length > count) box.lastElementChild.remove(); input.value = box.children.length; rvLotCalc(); };
window.rvLotGroup = function(select) {
  const row = select.closest('[data-lot-row]'), prod = row.querySelector('[data-lot="product"]');
  const grpDoc = rcDocs('retail-product-group').find(g => String(g.name || '').toLowerCase() === String(select.value || '').toLowerCase());
  const mSel = row.querySelector('[data-lot="metalType"]');
  if (mSel && grpDoc?.metalType) mSel.value = grpDoc.metalType;
  const list = rvProducts(select.value);
  prod.innerHTML = '<option value="">Select</option>' + list.map(x => '<option>' + esc(x) + '</option>').join('');
  if (list.length === 1) { prod.value = list[0]; window.rvLotProductChanged(prod); return; }
  rvLotCalc();
};
window.rvLotProductChanged = function(select) {
  const row = select.closest('[data-lot-row]');
  if (!row) return;
  const p = rcDocs('retail-product').find(z => String(z.name || '').toLowerCase() === String(select.value || '').toLowerCase());
  if (p) {
    const mSel = row.querySelector('[data-lot="metalType"]');
    if (mSel && p.metalType) mSel.value = p.metalType;
    const gSel = row.querySelector('[data-lot="group"]');
    if (gSel && p.group && !gSel.value) gSel.value = p.group;
    const tIn = row.querySelector('[data-lot="touch"]');
    if (tIn && !rvLotNumber(tIn.value) && rvLotNumber(p.purity) > 0) tIn.value = p.purity;
    const wIn = row.querySelector('[data-lot="wastage"]');
    if (wIn && !rvLotNumber(wIn.value) && rvLotNumber(p.wastage) > 0) wIn.value = p.wastage;
    const mcIn = row.querySelector('[data-lot="mc"]');
    if (mcIn && !rvLotNumber(mcIn.value) && rvLotNumber(p.makingRate) > 0) mcIn.value = p.makingRate;
    const rIn = row.querySelector('[data-lot="rate"]');
    if (rIn && !rvLotNumber(rIn.value) && typeof window.rcRateForMetal === 'function') {
      const liveR = rvLotNumber(window.rcRateForMetal(p.metalType || mSel?.value || 'Gold', p.purity || 92, p.rateType, p.manualRate));
      if (liveR > 0) rIn.value = liveR.toFixed(2);
    }
  }
  rvLotCalc();
};
window.rvLotType = function(select) { document.querySelectorAll('#rvLotRows [data-lot="product"]').forEach(e => { e.required = select.value === 'By Product'; }); rvLotCalc(); };
window.rvLotCalc = function() {
  const rows = [...document.querySelectorAll('#rvLotRows [data-lot-row]')], v = (row, key) => rvLotNumber(row.querySelector('[data-lot="' + key + '"]')?.value);
  let qty = 0, weight = 0, amount = 0;
  for (const row of rows) {
    qty += v(row, 'qty'); weight += v(row, 'weight');
    const a = row.querySelector('[data-lot="amount"]');
    if (a && !a.dataset.manual && !(rvLotEdit && a.value)) { a.value = ((v(row, 'weight') * (1 + v(row, 'wastage') / 100) * v(row, 'rate')) + v(row, 'mc')).toFixed(2); }
    amount += v(row, 'amount');
  }
  for (const [id, text] of [['rvLotItems', rows.length], ['rvLotQty', qty], ['rvLotWeight', rvLotFixed(weight) + ' g'], ['rvLotAmount', rvLotMoney(amount)]]) {
    const e = document.getElementById(id); if (e) e.textContent = text;
  }
};
window.rvLotSave = async function(event) {
  event.preventDefault();
  const f = event.target, d = Object.fromEntries(new FormData(f)), old = rvLots().find(l => l.id === d.id), items = [...f.querySelectorAll('[data-lot-row]')].map((row, idx) => {
    const get = k => row.querySelector('[data-lot="' + k + '"]')?.value || '';
    const prevIt = old?.items?.[idx] || {};
    const p = rcDocs('retail-product').find(z => String(z.name || '').toLowerCase() === String(get('product') || '').toLowerCase());
    const wt = rvLotNumber(get('weight')), lss = rvLotNumber(get('lessWeight'));
    return Object.assign({}, prevIt, {
      metalType: get('metalType') || p?.metalType || prevIt.metalType || 'Gold',
      group: get('group'),
      product: get('product'),
      productId: p?.id || prevIt.productId || '',
      qty: rvLotNumber(get('qty')),
      weight: wt,
      lessWeight: lss,
      netWeight: Number(Math.max(0, wt - lss).toFixed(3)),
      touch: rvLotNumber(get('touch')),
      rate: rvLotNumber(get('rate')),
      wastage: rvLotNumber(get('wastage')),
      mc: rvLotNumber(get('mc')),
      amount: rvLotNumber(get('amount'))
    });
  });
  if (!d.entryNo?.trim() || !d.ledgerName?.trim() || !d.date) return say('Enter entry number, date and ledger name.');
  if (rvLots().some(l => l.id !== d.id && String(l.entryNo).toLowerCase() === d.entryNo.trim().toLowerCase())) return say('That lot entry number already exists.');
  if (items.some(x => !x.group || d.entryType === 'By Product' && !x.product || x.qty < 1 || x.weight <= 0 || x.touch > 100 || x.wastage > 100)) return say('Complete the group, product, quantity, weight and valid percentages for each row.');
  if (d.id && !(await glModalConfirm('Save changes to this lot entry?'))) return;
  const prevLot = old ? JSON.parse(JSON.stringify(old)) : null, now = new Date().toISOString();
  const lot = { ...(old || {}), id: d.id || crypto.randomUUID(), kind: 'retail-lot', accountType: 'customer', entryNo: d.entryNo.trim(), date: d.date, ledgerName: d.ledgerName.trim(), entryType: d.entryType, rowCount: items.length, remarks: d.remarks || '', status: d.status || 'Open', items, createdAt: old?.createdAt || now, updatedAt: now };
  const i = db.retailDocuments.findIndex(x => x.id === lot.id);
  if (i < 0) db.retailDocuments.push(lot); else db.retailDocuments[i] = lot;
  const ltNew = rvLotTotals(lot), ltOld = prevLot ? rvLotTotals(prevLot) : null;
  window.glPushRecordChange?.({ module: 'Lot Entry', action: prevLot ? 'Edited' : 'Created', docNo: lot.entryNo, partyName: lot.ledgerName, partyLabel: 'Ledger', oldWt: ltOld ? ltOld.weight : null, newWt: ltNew.weight, oldAmt: ltOld ? ltOld.amount : null, newAmt: ltNew.amount, extra: items.length + ' row(s)', route: 'Lot Entry', undo: { collection: 'retailDocuments', id: lot.id, actionType: prevLot ? 'restore' : 'remove', prevRecord: prevLot } });
  rvLotTab = 'list'; rvLotEdit = '';
  const pending = save();
  rvLotRefresh();
  rcSaveStatus(pending, 'Lot entry');
};
window.rvLotExport = function() {
  const lines = [['Entry no','Date','Ledger','Qty','Weight g','Tags','Tag qty','Tag wt g','Difference qty','Difference wt g','Amount','Status']];
  for (const lot of rvLots()) {
    const t = rvLotTotals(lot);
    lines.push([lot.entryNo, lot.date, lot.ledgerName, t.qty, rvLotFixed(t.weight), t.tags, t.tagQty, rvLotFixed(t.tagWeight), t.qty - t.tagQty, rvLotFixed(t.weight - t.tagWeight), t.amount, lot.status]);
  }
  const csv = lines.map(a => a.map(x => '"' + String(x ?? '').replaceAll('"', '""') + '"').join(',')).join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })); a.download = 'lot-entries.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
if (typeof page !== 'undefined' && (page === 'Lot Entry' || page === 'Stock & Tagging') && typeof render === 'function') render();
