// Retail-only estimation, product master, tagging and chit workflows.
const RC_SECTIONS=['Bill','Sales Return','Receipt','Advance Amount','Metal Weight Advance'];
const RC_VERSION='2.24.2';
let rcSection=RC_SECTIONS.includes(localStorage.getItem('goldleaf-retail-section'))&&localStorage.getItem('goldleaf-retail-section')!=='Sales Return'?localStorage.getItem('goldleaf-retail-section'):'Bill',rcChitTab='Group',rcProductEdit='',rcTagEdit='',rcEstimateEdit='';
let rcOldGoldItems=[],rcOldGoldEditId='',rcOldGoldFormLocked=false,rcOldGoldSyncedQuoteId=null;

const RC_DEFAULT_OLD_GOLD_TYPES=[
  { name: 'Old Gold', metal: 'Gold', touch: 91.6, rateSource: 'rateBook' },
  { name: '916 Hallmark Gold', metal: 'Gold', touch: 91.6, rateSource: 'rateBook' },
  { name: 'KDM / Non-Hallmark Gold', metal: 'Gold', touch: 85, rateSource: 'rateBook' },
  { name: 'Pure Gold (24K)', metal: 'Gold', touch: 100, rateSource: 'rateBook' },
  { name: 'Old Silver', metal: 'Silver', touch: 80, rateSource: 'rateBook' }
];

function rcOldGoldTypesKey(){
  const sid = (typeof goldleafContext !== 'undefined' && goldleafContext?.shop_id) || 'default';
  return 'goldleaf-oldgold-types:' + sid;
}

function rcGetCustomOldGoldTypes(){
  let custom = [];
  if(Array.isArray(db?.oldGoldTypes) && db.oldGoldTypes.length){
    custom = db.oldGoldTypes.slice();
  } else {
    try {
      const raw = JSON.parse(localStorage.getItem(rcOldGoldTypesKey()) || '[]');
      if(Array.isArray(raw)) custom = raw;
    } catch(e){}
  }
  return custom;
}

function rcSaveCustomOldGoldTypes(list){
  try {
    localStorage.setItem(rcOldGoldTypesKey(), JSON.stringify(list));
  } catch(e){}
  if(typeof db === 'object' && db){
    db.oldGoldTypes = list;
  }
  if(typeof save === 'function') save();
}

function rcGetAllOldGoldTypesForSettings(){
  const custom = rcGetCustomOldGoldTypes();
  const list = [];
  for(const def of RC_DEFAULT_OLD_GOLD_TYPES){
    const customMatch = custom.find(c => String(c.name || '').toLowerCase() === def.name.toLowerCase());
    if(customMatch){
      if(!customMatch.deleted){
        list.push({
          name: customMatch.name,
          metal: customMatch.metal === 'Silver' ? 'Silver' : 'Gold',
          touch: n(customMatch.touch) > 0 ? n(customMatch.touch) : def.touch,
          rateSource: customMatch.rateSource === 'cashRate' ? 'cashRate' : (def.rateSource || 'rateBook'),
          isBuiltin: true,
          isCustomized: true,
          deleted: false
        });
      }
    } else {
      list.push({
        name: def.name,
        metal: def.metal,
        touch: def.touch,
        rateSource: def.rateSource || 'rateBook',
        isBuiltin: true,
        isCustomized: false,
        deleted: false
      });
    }
  }
  for(const c of custom){
    if(c && c.name && !c.deleted && !RC_DEFAULT_OLD_GOLD_TYPES.some(d => d.name.toLowerCase() === String(c.name).trim().toLowerCase())){
      list.push({
        name: String(c.name).trim(),
        metal: c.metal === 'Silver' ? 'Silver' : 'Gold',
        touch: n(c.touch) > 0 ? n(c.touch) : 91.6,
        rateSource: c.rateSource === 'cashRate' ? 'cashRate' : 'rateBook',
        isBuiltin: false,
        isCustomized: false,
        deleted: false
      });
    }
  }
  return list;
}

function rcSaveOldGoldType(name, metal, touch, originalName = '', rateSource = 'rateBook'){
  const cleanName = String(name || '').trim();
  if(!cleanName) throw new Error('Name cannot be empty');
  const cleanTouch = n(touch) > 0 ? n(touch) : 91.6;
  const cleanMetal = metal === 'Silver' ? 'Silver' : 'Gold';
  const cleanRateSource = rateSource === 'cashRate' ? 'cashRate' : 'rateBook';
  
  let custom = rcGetCustomOldGoldTypes();
  const origClean = String(originalName || '').trim();
  
  if(origClean){
    const def = RC_DEFAULT_OLD_GOLD_TYPES.find(d => d.name.toLowerCase() === origClean.toLowerCase());
    custom = custom.filter(c => String(c.name || '').toLowerCase() !== origClean.toLowerCase());
    if(def && origClean.toLowerCase() !== cleanName.toLowerCase()){
      custom.push({ name: def.name, deleted: true });
    }
  }
  
  const existingIdx = custom.findIndex(c => String(c.name || '').toLowerCase() === cleanName.toLowerCase());
  if(existingIdx >= 0){
    custom[existingIdx] = { name: cleanName, metal: cleanMetal, touch: cleanTouch, rateSource: cleanRateSource, deleted: false };
  } else {
    custom.push({ name: cleanName, metal: cleanMetal, touch: cleanTouch, rateSource: cleanRateSource, deleted: false });
  }
  rcSaveCustomOldGoldTypes(custom);
}

function rcDeleteOldGoldType(name){
  const clean = String(name || '').trim();
  let custom = rcGetCustomOldGoldTypes();
  const def = RC_DEFAULT_OLD_GOLD_TYPES.find(d => d.name.toLowerCase() === clean.toLowerCase());
  if(def){
    custom = custom.filter(c => String(c.name || '').toLowerCase() !== clean.toLowerCase());
    custom.push({ name: def.name, deleted: true });
  } else {
    custom = custom.filter(c => String(c.name || '').toLowerCase() !== clean.toLowerCase());
  }
  rcSaveCustomOldGoldTypes(custom);
}

function rcResetOldGoldType(name){
  const clean = String(name || '').trim();
  let custom = rcGetCustomOldGoldTypes();
  custom = custom.filter(c => String(c.name || '').toLowerCase() !== clean.toLowerCase());
  rcSaveCustomOldGoldTypes(custom);
}

function rcGetOldGoldTypeDefs(){
  return rcGetAllOldGoldTypesForSettings().filter(t => !t.deleted);
}

function rcOldGoldTypeOptions(selected='Old Gold'){
  const defs = rcGetOldGoldTypeDefs();
  const sel = String(selected || 'Old Gold').trim();
  const hasSel = defs.some(d => d.name === sel);
  const list = hasSel ? defs : [...defs, { name: sel, metal: sel.toLowerCase().includes('silver') ? 'Silver' : 'Gold', touch: 91.6 }];
  return list.map(d => '<option value="' + esc(d.name) + '" ' + (d.name === sel ? 'selected' : '') + '>' + esc(d.name) + '</option>').join('')
    + '<option value="__new__">＋ Create New Type...</option>';
}

function rcGetPureRateFromRateBook(typeName='Old Gold', form=null, sourceMode=null){
  const defs = rcGetOldGoldTypeDefs();
  const match = defs.find(d => d.name.toLowerCase() === String(typeName || '').trim().toLowerCase());
  const isSilver = (match?.metal === 'Silver') || String(typeName || '').toLowerCase().includes('silver');
  const f = form || (typeof document !== 'undefined' ? document.getElementById('rcEstimateForm') : null);
  const cfgSrc = (typeof pdfConfig === 'function' ? pdfConfig('retail').oldGoldRateSource : 'both') || 'both';
  const mode = sourceMode || f?.elements?.exchangePureSource?.value || match?.rateSource || (cfgSrc === 'cashRate' ? 'cashRate' : 'rateBook');
  if(isSilver){
    if(mode === 'cashRate'){
      return n(db?.rates?.silverCash) || n(db?.rateHistory?.[0]?.rates?.silverCash) || n(db?.rates?.silver) || n(db?.rates?.oldSilver) || n(db?.rates?.silverBoard) || n(db?.rateHistory?.[0]?.rates?.silver) || 0;
    }
    return n(db?.rates?.silver) || n(db?.rates?.oldSilver) || n(db?.rates?.silverBoard) || n(db?.rateHistory?.[0]?.rates?.silver) || 0;
  }
  if(mode === 'cashRate'){
    return n(db?.rates?.gold24Cash) || n(db?.rateHistory?.[0]?.rates?.gold24Cash) || n(db?.rates?.gold24) || 0;
  }
  return n(db?.rates?.gold24) || n(db?.rateHistory?.[0]?.rates?.gold24) || n(f?.elements?.goldRate?.value) || n(db?.rates?.oldGold) || 0;
}

function rcCalcOldGoldItem(raw={}, fallbackPureRate=0){
  const type = String(raw.type || 'Old Gold').trim() || 'Old Gold';
  const gross = n(raw.gross ?? raw.weight);
  const lessType = (raw.lessType === 'percent' || raw.lessType === '%') ? 'percent' : 'grams';
  const less = n(raw.less ?? raw.lessWeight ?? 0);
  const lessGrams = lessType === 'percent' ? rbGrams(gross * less / 100) : rbGrams(less);
  const netWeight = rbGrams(Math.max(0, gross - lessGrams));
  const bookPure = fallbackPureRate > 0 ? n(fallbackPureRate) : rcGetPureRateFromRateBook(type);
  const pureRate = n(raw.pureRate) > 0 ? n(raw.pureRate) : bookPure;
  const testing = n(raw.testing ?? raw.touch ?? raw.testingPurity ?? 91.6);
  const calcRate = pureRate > 0 ? rbRound(pureRate * testing / 100) : n(raw.rate);
  const rate = (raw.manualRate && n(raw.rate) > 0) ? n(raw.rate) : (calcRate > 0 ? calcRate : n(raw.rate));
  const calcAmount = rbRound(netWeight * rate);
  const amount = (raw.manualAmount && n(raw.amount) > 0) ? n(raw.amount) : (calcAmount > 0 ? calcAmount : n(raw.amount));
  const remarks = String(raw.remarks ?? raw.product ?? '').trim();
  const product = remarks || type || 'Old Gold';
  return {
    id: String(raw.id || ('og-' + Date.now())),
    type,
    gross,
    lessType,
    less,
    lessGrams,
    netWeight,
    pureRate,
    testing,
    rate,
    manualRate: !!raw.manualRate,
    manualAmount: !!raw.manualAmount,
    amount,
    remarks,
    product
  };
}

function rcNormalizeOldGoldItems(q){
  const fallbackGoldPure = n(q?.exchangePureRate) || n(q?.goldRate) || n(db?.rates?.gold24) || n(q?.exchangeRate);
  if(Array.isArray(q?.exchangeItems) && q.exchangeItems.length > 0){
    return q.exchangeItems.map((x, idx) => {
      const xType = String(x.type || q?.exchangeType || 'Old Gold').trim();
      const isSil = /silver/i.test(xType + ' ' + (x.remarks || x.product || ''));
      const itemFallbackPure = isSil ? (rcGetPureRateFromRateBook(xType) || n(db?.rates?.silver) || 0) : fallbackGoldPure;
      const hasPure = n(x.pureRate) > 0;
      const itemPure = hasPure ? n(x.pureRate) : itemFallbackPure;
      const calc = rcCalcOldGoldItem(Object.assign({}, x, {
        id: x.id || ('og-' + (idx + 1) + '-' + Date.now()),
        pureRate: itemPure,
        manualRate: x.manualRate || n(x.rate) > 0,
        manualAmount: x.manualAmount || n(x.amount) > 0
      }), itemFallbackPure);
      return calc;
    }).filter(x => x.gross > 0 || x.amount > 0 || x.remarks);
  }
  const gross = n(q?.exchangeGross);
  const amount = n(q?.exchangeAmount);
  const prod = String(q?.exchangeProduct || '').trim();
  if(gross > 0 || amount > 0 || prod){
    const qType = String(q?.exchangeType || 'Old Gold').trim();
    const isSil = /silver/i.test(qType + ' ' + prod);
    const legFallbackPure = isSil ? (rcGetPureRateFromRateBook(qType) || n(db?.rates?.silver) || 0) : fallbackGoldPure;
    return [rcCalcOldGoldItem({
      id: 'og-init-1',
      type: qType,
      gross,
      lessType: q?.exchangeLessType || 'grams',
      less: n(q?.exchangeLess || 0),
      pureRate: n(q?.exchangePureRate) || legFallbackPure,
      testing: n(q?.exchangeTesting || 91.6),
      rate: n(q?.exchangeRate),
      manualRate: n(q?.exchangeRate) > 0,
      manualAmount: amount > 0,
      amount,
      remarks: prod
    }, legFallbackPure)];
  }
  return [];
}

function rcCollectOldGoldData(form){
  const f = form || document.getElementById('rcEstimateForm');
  const fType = String(f?.elements?.exchangeType?.value || 'Old Gold').trim();
  const fGross = n(f?.elements?.exchangeGross?.value);
  const fLessType = f?.elements?.exchangeLessType?.value === 'percent' ? 'percent' : 'grams';
  const fLess = n(f?.elements?.exchangeLess?.value);
  const fPureRate = n(f?.elements?.exchangePureRate?.value) || rcGetPureRateFromRateBook(fType, f);
  const fTest = n(f?.elements?.exchangeTesting?.value || 91.6);
  const fRateInput = n(f?.elements?.exchangeRate?.value);
  const fDirectAmt = n(f?.elements?.exchangeAmount?.value);
  const fRemarks = String(f?.elements?.exchangeProduct?.value || '').trim();

  const draftItem = rcCalcOldGoldItem({
    id: rcOldGoldEditId || '__draft__',
    type: fType === '__new__' ? 'Old Gold' : fType,
    gross: fGross,
    lessType: fLessType,
    less: fLess,
    pureRate: fPureRate,
    testing: fTest,
    rate: fRateInput,
    amount: fDirectAmt,
    remarks: fRemarks,
    manualRate: f?.elements?.exchangeRate?.dataset?.manualRate === '1',
    manualAmount: f?.elements?.exchangeAmount?.dataset?.manualAmount === '1'
  }, fPureRate);

  const hasFormEntry = (draftItem.gross > 0 || draftItem.amount > 0);
  const list = rcOldGoldItems.map(x => Object.assign({}, x));

  if(rcOldGoldEditId){
    if(!rcOldGoldFormLocked){
      const idx = list.findIndex(x => x.id === rcOldGoldEditId);
      if(idx >= 0){
        list[idx] = Object.assign({}, draftItem, {
          id: rcOldGoldEditId,
          remarks: fRemarks || list[idx].remarks || '',
          product: fRemarks || list[idx].remarks || draftItem.type || ('Old Gold #' + (idx + 1))
        });
      }
    }
  } else if(hasFormEntry){
    list.push(Object.assign({}, draftItem, {
      id: '__draft__',
      isDraft: true
    }));
  }

  const validItems = list.filter(x => n(x.gross) > 0 || n(x.amount) > 0);
  const totalGross = rbGrams(validItems.reduce((s, x) => s + n(x.gross), 0));
  const totalLessGrams = rbGrams(validItems.reduce((s, x) => s + n(x.lessGrams), 0));
  const totalNet = rbGrams(validItems.reduce((s, x) => s + n(x.netWeight ?? x.gross), 0));
  const totalAmount = rbRound(validItems.reduce((s, x) => s + n(x.amount), 0));
  const combinedProduct = validItems.map(x => String(x.remarks || x.type || x.product || 'Old Gold').trim()).filter(Boolean).join(', ');
  const avgTesting = validItems[0]?.testing || fTest || 91.6;
  const avgRate = validItems[0]?.rate || draftItem.rate || fPureRate;

  return {
    items: validItems.map((x, idx) => Object.assign({}, x, {
      id: x.id === '__draft__' ? ('og-' + (idx + 1) + '-' + Date.now()) : x.id,
      product: String(x.remarks || x.type || x.product || ('Old Gold #' + (idx + 1))).trim()
    })),
    totalGross,
    totalLessGrams,
    totalNet,
    totalAmount,
    combinedProduct,
    avgTesting,
    avgRate,
    draftItem
  };
}

function rcRenderOldGoldItemsMarkup(form){
  const ogData = rcCollectOldGoldData(form);
  if(!rcOldGoldItems.length && !ogData.items.length){
    return '';
  }
  const rowsHtml = rcOldGoldItems.map((item, idx) => {
    const isEditing = !rcOldGoldFormLocked && rcOldGoldEditId === item.id;
    const isSelected = rcOldGoldFormLocked && rcOldGoldEditId === item.id;
    const d = isEditing ? (ogData.items.find(x => x.id === item.id) || item) : item;
    const lessLabel = d.lessType === 'percent' ? (n(d.less) + '% (' + fmt(d.lessGrams) + 'g)') : (fmt(d.less || 0) + ' g');
    const lessTypeLabel = d.lessType === 'percent' ? 'Percentage (%)' : 'Grams (g)';
    return '<tr class="rc-og-table-row ' + (isEditing ? 'is-editing' : isSelected ? 'is-selected' : '') + '">'
      + '<td data-label="#">'
      + '<span class="rc-og-item-idx">#' + (idx + 1) + '</span>'
      + (isEditing ? ' <span class="rc-og-state-pill editing">Editing</span>' : isSelected ? ' <span class="rc-og-state-pill saved">Saved</span>' : '')
      + '</td>'
      + '<td data-label="Type"><b>' + esc(d.type || 'Old Gold') + '</b></td>'
      + '<td data-label="Weight">' + fmt(d.gross) + ' g</td>'
      + '<td data-label="Less Type">' + esc(lessTypeLabel) + '</td>'
      + '<td data-label="Less">' + esc(lessLabel) + '</td>'
      + '<td data-label="Net Wt"><b>' + fmt(d.netWeight ?? d.gross) + ' g</b></td>'
      + '<td data-label="Pure Rate">' + rateMoney(d.pureRate) + '</td>'
      + '<td data-label="Touch(%)">' + n(d.testing || 91.6) + '%</td>'
      + '<td data-label="Rate"><b>' + rateMoney(d.rate) + '</b></td>'
      + '<td data-label="Amount"><b class="rc-og-item-amt">' + rateMoney(d.amount) + '</b></td>'
      + '<td data-label="Remarks">' + esc(d.remarks || d.product || '—') + '</td>'
      + '<td data-label="Actions" class="rc-og-actions-cell">'
      + '<div class="rc-og-item-btns gl-icon-act-bar">'
      + '<button type="button" class="gl-icon-act rc-og-row-btn rc-og-row-edit" data-gl-ico="edit" title="Edit old gold item" aria-label="Edit old gold item" onclick="rcOldGoldEditItem(\'' + esc(item.id) + '\')">✏️</button>'
      + '<button type="button" class="gl-icon-act danger rc-og-row-btn rc-og-row-del" data-gl-ico="del" title="Remove item" aria-label="Remove item" onclick="rcOldGoldRemoveItem(\'' + esc(item.id) + '\')">🗑️</button>'
      + '</div>'
      + '</td>'
      + '</tr>';
  }).join('');

  return '<div class="rc-og-list-box">'
    + (rcOldGoldItems.length > 0 ? (
      '<div class="rc-og-list-head">'
      + '<span>Saved Old Gold Items (' + rcOldGoldItems.length + ')</span>'
      + (rcOldGoldItems.length > 1 ? '<button type="button" class="rc-og-clear-all-btn" onclick="rcOldGoldClearAll()">Clear All</button>' : '')
      + '</div>'
      + '<div class="rc-og-table-scroll">'
      + '<table class="rc-og-items-table">'
      + '<thead><tr>'
      + '<th>#</th><th>Type</th><th>Weight</th><th>Less Type</th><th>Less</th><th>Net Wt</th><th>Pure Rate</th><th>Touch(%)</th><th>Rate</th><th>Amount</th><th>Remarks</th><th>Actions</th>'
      + '</tr></thead>'
      + '<tbody>' + rowsHtml + '</tbody>'
      + '</table>'
      + '</div>'
    ) : '')
    + '<div class="rc-og-list-foot">'
    + '<span>Total Old Gold (<b id="rcOgTotalCount">' + ogData.items.length + '</b> ' + (ogData.items.length === 1 ? 'Item' : 'Items') + ' · Wt: <b id="rcOgTotalGross">' + fmt(ogData.totalGross) + ' g</b> · Net Wt: <b id="rcOgTotalNet">' + fmt(ogData.totalNet) + ' g</b>)</span>'
    + '<b id="rcOgTotalAmount" class="rc-og-list-total-val">' + rateMoney(ogData.totalAmount) + '</b>'
    + '</div>'
    + '</div>';
}
function rcAllowed(){return !!(session&&goldleafContext?.has_access&&goldleafContext.retail_enabled&&!erpIsAdmin()&&workspaceMode==='retail')}
const RC_SQL_KINDS = new Set(['purchase','purchase-return','payment','old-purchase','old-return','bill-entry','conversion','retail-estimate','retail-product-group','retail-product','retail-model','retail-tagging','retail-chit-group','retail-chit-type','retail-chit-mapping','retail-chit-entry','wholesale-lot','wholesale-packet-sale','wholesale-packet-return']);
function rcEnsure() {
  if (!Array.isArray(db.retailDocuments)) db.retailDocuments = [];
  if (!Array.isArray(db.deletedRetailDocumentIds)) db.deletedRetailDocumentIds = [];
  const delSet = new Set(db.deletedRetailDocumentIds.map(String));
  const docScore = (d) => {
    const t = Date.parse(d.updatedAt || d.createdAt || '') || 0;
    const rcptBonus = (Array.isArray(d.receipts) ? d.receipts.length : 0) * 1e12 + (Number(d.paidAmount) || 0) * 1e6;
    const itemBonus = (Array.isArray(d.items) ? d.items.length : 0) * 1e9;
    return t + rcptBonus + itemBonus;
  };
  // Pass 1: pick the best winner for each naturalKey (e.g. orderNo) so an older cloud clone with 0 receipt never beats a newer edited copy
  const bestByNaturalKey = new Map();
  for (const d of db.retailDocuments) {
    if (!d || typeof d !== 'object') continue;
    const k = d.kind || d.type || '';
    const naturalVal = d.orderNo || d.repairNo || d.leadNo || (k === 'retail-ledger' || k === 'retail-ledger-group' ? d.name : '');
    const naturalKey = (k && naturalVal) ? (k + '::' + String(naturalVal).trim().toLowerCase()) : '';
    if (!d.id) {
      d.id = naturalKey ? ('doc-' + naturalKey.replace(/[^a-z0-9_-]+/g, '-')) : crypto.randomUUID();
    }
    if (naturalKey) {
      const prev = bestByNaturalKey.get(naturalKey);
      if (!prev || docScore(d) >= docScore(prev)) {
        bestByNaturalKey.set(naturalKey, d);
      }
    }
  }
  const seenIds = new Set();
  const keptNaturalKeys = new Set();
  const cleaned = [];
  for (const d of db.retailDocuments) {
    if (!d || typeof d !== 'object') continue;
    const k = d.kind || d.type || '';
    if (k) {
      d.type = k;
      if (RC_SQL_KINDS.has(k)) d.kind = k;
      else delete d.kind;
    }
    const naturalVal = d.orderNo || d.repairNo || d.leadNo || (k === 'retail-ledger' || k === 'retail-ledger-group' ? d.name : '');
    const naturalKey = (k && naturalVal) ? (k + '::' + String(naturalVal).trim().toLowerCase()) : '';
    if (naturalKey) {
      if (keptNaturalKeys.has(naturalKey)) continue;
      const winner = bestByNaturalKey.get(naturalKey) || d;
      if (d !== winner) {
        if (d.id && d.id !== winner.id && !delSet.has(String(d.id))) {
          delSet.add(String(d.id));
          db.deletedRetailDocumentIds.push(String(d.id));
        }
        continue;
      }
      if (delSet.has(String(winner.id)) && db.retailDocuments.filter(x => x && (x.orderNo || x.repairNo || x.leadNo) === naturalVal).length > 1) {
        // Un-tombstone winner if it was previously marked as a duplicate
        delSet.delete(String(winner.id));
        db.deletedRetailDocumentIds = db.deletedRetailDocumentIds.filter(id => String(id) !== String(winner.id));
      }
      if (delSet.has(String(winner.id))) continue;
      keptNaturalKeys.add(naturalKey);
      seenIds.add(winner.id);
      cleaned.push(winner);
      continue;
    }
    if (delSet.has(String(d.id))) continue;
    if (seenIds.has(d.id)) continue;
    seenIds.add(d.id);
    cleaned.push(d);
  }
  if (cleaned.length !== db.retailDocuments.length) {
    db.retailDocuments = cleaned;
  }
  if (platformIsDemo()) rcSeedSampleChits();
  if (typeof window.glEnsureSampleDiamondRingWorkflow === 'function') {
    window.glEnsureSampleDiamondRingWorkflow();
  }
}
window.rcEnsure = rcEnsure;
const rcPrevMergeForSeeds = window.v2MergeCloudLedgers;
if (typeof rcPrevMergeForSeeds === 'function') {
  window.v2MergeCloudLedgers = function(remote, local, preferLocal = true) {
    const merged = rcPrevMergeForSeeds.apply(this, arguments);
    if (remote?.sampleSeeds || local?.sampleSeeds) {
      merged.sampleSeeds = Object.assign({}, remote?.sampleSeeds || {}, local?.sampleSeeds || {});
    }
    return merged;
  };
}

window.glEnsureSampleDiamondRingWorkflow = function(force = false) {
  try {
    if (typeof db !== 'object' || !db) return false;
    const isDemo = typeof platformIsDemo === 'function' && platformIsDemo();
    const hasRetailShop = typeof session !== 'undefined' && session && typeof goldleafContext !== 'undefined' && goldleafContext?.shop_id && !goldleafContext?.is_super_admin && goldleafContext?.retail_enabled !== false;
    // Sample Diamond Ring workflow (Priya Shankar quotation etc.) is for Demo sandbox only - real shops start clean.
    if (!isDemo && !force) return false;
    const cloudReady = isDemo || (typeof v2CloudBusy !== 'undefined' && v2CloudBusy) || (typeof v2LastCloudUpdatedAt !== 'undefined' && !!v2LastCloudUpdatedAt) || (typeof client === 'undefined' || !client);
    if (!cloudReady && !force) return false;
    if (db.sampleSeeds?.diamondRingV1 && !force) return false;

    if (!Array.isArray(db.retailDocuments)) db.retailDocuments = [];
    if (!Array.isArray(db.deletedRetailDocumentIds)) db.deletedRetailDocumentIds = [];
    if (!Array.isArray(db.retailSuppliers)) db.retailSuppliers = [];
    if (!Array.isArray(db.customers)) db.customers = [];
    const delSet = new Set(db.deletedRetailDocumentIds.map(String));
    const now = new Date().toISOString();
    const today = now.slice(0, 10);
    const localDt = typeof rbNow === 'function' ? rbNow() : now.slice(0, 16);

    db.sampleSeeds = Object.assign({}, db.sampleSeeds || {}, { diamondRingV1: true, seededAt: now });

    // 1. Supplier: Sri Krishna Diamonds
    let sup = db.retailSuppliers.find(s => s && (s.id === 'sup-sample-krishna-diamonds' || /krishna\s*diamonds/i.test(String(s.name || ''))));
    if (!sup) {
      sup = {
        id: 'sup-sample-krishna-diamonds',
        supplierNo: 'SUP-DIA-01',
        supplierCode: 'SKD',
        name: 'Sri Krishna Diamonds',
        ornamentsType: 'Diamond Jewellery',
        businessType: 'Manufacturer',
        city: 'Coimbatore',
        phone: '9842211445',
        gst: '33AABCS8421M1Z2',
        address: 'RS Puram, Coimbatore',
        openingAmount: 0,
        openingGold: 0,
        openingSilver: 0,
        createdAt: now
      };
      db.retailSuppliers.push(sup);
    }

    // 2. Customer for Sample Estimation
    let cust = db.customers.find(c => c && c.name) || null;
    if (!cust) {
      cust = {
        id: 'cust-sample-priya',
        name: 'Priya Shankar',
        phone: '9840556677',
        city: 'Chennai',
        address: 'Anna Nagar, Chennai',
        openingAmount: 0,
        openingWeight: 0,
        createdAt: now
      };
      db.customers.push(cust);
    }

    // 3. Product Group: Diamond Jewellery
    let grp = db.retailDocuments.find(d => d && (d.kind === 'retail-product-group' || d.type === 'retail-product-group') && (d.id === 'grp-sample-diamond-ring' || String(d.name || '').toLowerCase() === 'diamond jewellery'));
    if (!grp && !delSet.has('grp-sample-diamond-ring')) {
      grp = {
        id: 'grp-sample-diamond-ring',
        kind: 'retail-product-group',
        type: 'retail-product-group',
        accountType: 'customer',
        name: 'Diamond Jewellery',
        groupCode: 'DIAMOND',
        metalType: 'Diamond',
        hsn: '7113',
        status: 'Active',
        createdAt: now,
        updatedAt: now
      };
      db.retailDocuments.push(grp);
    }

    // 4. Product Master: Diamond Ring 18K
    let prod = db.retailDocuments.find(d => d && (d.kind === 'retail-product' || d.type === 'retail-product') && (d.id === 'prod-sample-diamond-ring-18k' || String(d.name || '').toLowerCase() === 'diamond ring 18k'));
    if (!prod && !delSet.has('prod-sample-diamond-ring-18k')) {
      prod = {
        id: 'prod-sample-diamond-ring-18k',
        kind: 'retail-product',
        type: 'retail-product',
        accountType: 'customer',
        productCode: 'DR-18K',
        group: grp?.name || 'Diamond Jewellery',
        category: 'Ring',
        name: 'Diamond Ring 18K',
        printName: '18K Diamond Ring',
        metalType: 'Diamond',
        unit: 'piece',
        purity: 75,
        ornamentPurity: 75,
        wastageMode: 'percent',
        wastage: 14,
        makingMode: 'piece',
        makingRate: 3500,
        stoneType: 'diamond',
        stonePieces: 12,
        stoneCarat: 0.240,
        stoneCharge: 16800,
        size: '14',
        huid: 'DR18K1',
        hsn: '7113',
        isEcommerce: true,
        description: '18K BIS Hallmarked Certified Diamond Ring (12 pcs · 0.240 ct)',
        createdAt: now,
        updatedAt: now
      };
      db.retailDocuments.push(prod);
    }

    // 4B. Model Master: Solitaire Cluster 18K (MDL-DR101) & Cost Structure Slabs
    const mdlId = 'mdl-sample-diamond-ring-101';
    if (!delSet.has(mdlId) && !db.retailDocuments.some(d => d && (d.id === mdlId || d.code === 'MDL-DR101'))) {
      db.retailDocuments.push({
        id: mdlId,
        kind: 'retail-model',
        type: 'retail-model',
        accountType: 'customer',
        group: prod?.group || 'Diamond Jewellery',
        productId: prod?.id || 'prod-sample-diamond-ring-18k',
        productName: prod?.name || 'Diamond Ring 18K',
        name: 'Solitaire Cluster 18K',
        printName: '18K Solitaire Ring',
        code: 'MDL-DR101',
        metalType: 'Diamond',
        purity: 75,
        defaultWeight: 3.850,
        minWastage: 12,
        minWastageType: 'percent',
        maxWastage: 16,
        maxWastageType: 'percent',
        makingMode: 'piece',
        makingRate: 3500,
        tagPrefix: 'GL-DIA-',
        tagNextNumber: 2,
        isShownInPrint: true,
        status: 'Active',
        remarks: 'Sample Model linked to Diamond Ring 18K',
        createdAt: now,
        updatedAt: now
      });
    }
    const csSlabs = [
      { id: 'rcs-sample-dia-1', fromWeight: 0.001, toWeight: 2.500, wst: 16, mc: 2800, minWst: 14, maxWst: 18 },
      { id: 'rcs-sample-dia-2', fromWeight: 2.501, toWeight: 5.000, wst: 14, mc: 3500, minWst: 12, maxWst: 16 },
      { id: 'rcs-sample-dia-3', fromWeight: 5.001, toWeight: 15.000, wst: 12, mc: 4500, minWst: 10, maxWst: 14 }
    ];
    for (const sl of csSlabs) {
      if (!delSet.has(sl.id) && !db.retailDocuments.some(d => d && d.id === sl.id)) {
        db.retailDocuments.push({
          id: sl.id,
          type: 'retail-cost-structure',
          accountType: 'customer',
          productGroup: prod?.group || 'Diamond Jewellery',
          product: prod?.name || 'Diamond Ring 18K',
          model: 'Solitaire Cluster 18K',
          fromWeight: sl.fromWeight,
          toWeight: sl.toWeight,
          va: 0,
          mcType: 'Fixed',
          mc: sl.mc,
          wstType: '%',
          wst: sl.wst,
          rate: 0,
          ratePerGm: 0,
          rateWithTax: 0,
          gstPct: '3',
          estChargePerGm: 0,
          minMcType: 'Fixed',
          minMc: sl.mc - 500,
          maxMcType: 'Fixed',
          maxMc: sl.mc + 500,
          minWstType: '%',
          minWst: sl.minWst,
          maxWstType: '%',
          maxWst: sl.maxWst,
          createdAt: now,
          updatedAt: now
        });
      }
    }

    const base24 = n(db?.rates?.gold24) || 12800;
    const rate18 = (typeof window.rcRateForMetal === 'function' ? n(window.rcRateForMetal('Diamond', 75)) : 0) || n(db?.rates?.gold18) || rbRound(base24 * 0.75);
    const costPureRate = base24;

    // 5. Purchase Inward: PUR-DIA-001 (2 pcs Diamond Ring 18K = 7.700g gross, 0.096g stone wt, 7.604g net)
    const purId = 'pur-sample-diamond-ring-001';
    if (!delSet.has(purId) && !db.retailDocuments.some(d => d && (d.id === purId || d.documentNo === 'PUR-DIA-001'))) {
      const rawPurItem = {
        id: 'pur-item-dia-001',
        metal: 'Gold',
        ornamentMetal: 'Diamond',
        productGroup: prod?.group || 'Diamond Jewellery',
        product: prod?.name || 'Diamond Ring 18K',
        productId: prod?.id || 'prod-sample-diamond-ring-18k',
        huid: 'DR18K1',
        tagCode: 'GL-DIA-001',
        pieces: 2,
        grossWeight: 7.700,
        lessWeight: 0.096,
        stoneWeight: 0.096,
        diamondLessWeight: 0,
        netWeight: 7.604,
        purity: 75,
        wastage: 8,
        rate: costPureRate,
        makingMode: 'piece',
        makingRate: 2200,
        stonePieces: 24,
        stoneCarat: 0.480,
        diamondCarats: 0.480,
        stoneAmount: 33600,
        diamondAmount: 0,
        size: '14',
        gstRate: 3
      };
      let purDoc;
      if (typeof rpPurchaseCalc === 'function') {
        const calc = rpPurchaseCalc([rawPurItem], { kind: 'purchase', basis: 'amount', gstEnabled: true, gstRate: 3, roundMode: 'none' });
        const itemRow = Object.assign({}, calc.rows[0], {
          ornamentMetal: 'Diamond',
          productGroup: prod?.group || 'Diamond Jewellery',
          productId: prod?.id || 'prod-sample-diamond-ring-18k',
          stonePieces: 24,
          stoneCarat: 0.480,
          size: '14'
        });
        purDoc = Object.assign({
          id: purId,
          kind: 'purchase',
          type: 'purchase',
          accountType: 'supplier',
          supplierId: sup.id,
          documentNo: 'PUR-DIA-001',
          when: localDt,
          reference: 'SKD-INV-108',
          notes: 'Certified 18K Diamond Rings (2 pcs · 24 stones · 0.480 ct IGI)',
          verified: true,
          verifyStatus: 'Verified',
          roundMode: 'none',
          manualRound: 0,
          taxPayments: [],
          taxPaidAmount: 0,
          paidMethod: 'Bank',
          createdAt: now,
          updatedAt: now
        }, calc, { items: [itemRow], rows: [itemRow], metal: 'Gold' });
      } else {
        const pureWt = rbGrams(7.604 * 0.75);
        const wstWt = rbGrams(7.604 * 0.08);
        const payPure = rbGrams(pureWt + wstWt);
        const metalAmt = rbRound(payPure * costPureRate);
        const mcTot = 4400;
        const stnAmt = 33600;
        const sub = rbRound(metalAmt + mcTot + stnAmt);
        const gstAmt = rbRound(sub * 0.03);
        const tot = rbRound(sub + gstAmt);
        const itemRow = Object.assign({}, rawPurItem, {
          touchPercent: 75, pureWeight: pureWt, wastageWeight: wstWt, payablePure: payPure,
          makingTotal: mcTot, metalAmount: metalAmt, subtotal: sub
        });
        purDoc = {
          id: purId, kind: 'purchase', type: 'purchase', accountType: 'supplier',
          supplierId: sup.id, documentNo: 'PUR-DIA-001', when: localDt, reference: 'SKD-INV-108',
          notes: 'Certified 18K Diamond Rings (2 pcs · 24 stones · 0.480 ct IGI)',
          verified: true, verifyStatus: 'Verified', basis: 'amount', metal: 'Gold',
          items: [itemRow], rows: [itemRow], extraCharges: [], taxGroups: [], taxPayments: [],
          subtotal: sub, discount: 0, otherCharges: 0, taxableValue: sub, gstEnabled: true, gstRate: 3,
          gstAmount: gstAmt, totalAmount: tot, amountDebit: tot, goldDebit: 0, silverDebit: 0,
          paidAmount: 0, paidCash: 0, paidBank: 0, paidCard: 0, paidUpi: 0, paidCheque: 0,
          roundMode: 'none', manualRound: 0, roundOff: 0, createdAt: now, updatedAt: now
        };
      }
      db.retailDocuments.push(purDoc);
    }

    // 6. Lot Entry: LOT-DIA-001 (2 pcs from PUR-DIA-001; 1 pc tagged as GL-DIA-001, 1 pc remaining ready in Pending Lots!)
    const lotId = 'lot-sample-diamond-ring-001';
    if (!delSet.has(lotId) && !db.retailDocuments.some(d => d && (d.id === lotId || d.entryNo === 'LOT-DIA-001'))) {
      const lotAmt = rbRound((7.604 * 1.14 * rate18) + 7000 + 33600);
      db.retailDocuments.push({
        id: lotId,
        type: 'retail-lot',
        accountType: 'customer',
        purchaseId: purId,
        entryNo: 'LOT-DIA-001',
        date: today,
        ledgerName: sup.name,
        entryType: 'By Product',
        rowCount: 1,
        remarks: 'Imported from Purchase PUR-DIA-001 · 18K Certified Diamond Ring',
        status: 'Partial',
        counter: 'Diamond Counter',
        tray: 'D-01',
        items: [{
          group: prod?.group || 'Diamond Jewellery',
          product: prod?.name || 'Diamond Ring 18K',
          productId: prod?.id || 'prod-sample-diamond-ring-18k',
          metalType: 'Diamond',
          printName: '18K Diamond Ring',
          qty: 2,
          weight: 7.700,
          lessWeight: 0.096,
          netWeight: 7.604,
          touch: 75,
          ornamentPurity: 75,
          rate: rate18,
          wastage: 14,
          wastageMode: 'percent',
          mc: 3500,
          makingMode: 'piece',
          stoneType: 'diamond',
          stonePieces: 24,
          stoneCarat: 0.480,
          stoneCharge: 33600,
          size: '14',
          huid: 'DR18K1',
          color: 'Rose-White 18K',
          section: 'Diamond Bridal',
          location: 'Main Showroom',
          reference1: 'IGI-CERT-2026',
          amount: lotAmt
        }],
        createdAt: now,
        updatedAt: now
      });
    }

    // 7. Stock Tag: GL-DIA-001 (1 pc · 3.850g gross · 0.048g stone · 3.802g net · 12 diamonds 0.240 ct · ₹16,800 stone charge)
    const tagId = 'tag-sample-diamond-ring-001';
    const tagTot = typeof window.rcCalcTagTotal === 'function'
      ? window.rcCalcTagTotal({ netWeight: 3.802, rate: rate18, wastage: 14, wastageMode: 'percent', makingRate: 3500, makingMode: 'piece', pieces: 1, stoneCharge: 16800 })
      : rbRound((3.802 * 1.14 * rate18) + 3500 + 16800);
    let diaTag = db.retailDocuments.find(d => d && (d.id === tagId || String(d.tagCode || '').toUpperCase() === 'GL-DIA-001'));
    if (!diaTag && !delSet.has(tagId)) {
      diaTag = {
        id: tagId,
        kind: 'retail-tagging',
        type: 'retail-tagging',
        accountType: 'customer',
        batchId: 'batch-dia-sample-001',
        tagDate: today,
        lotEntry: 'LOT-DIA-001',
        supplier: sup.name,
        tray: 'D-01',
        counter: 'Diamond Counter',
        rowCount: 1,
        isEcommerce: true,
        entryMode: 'gram',
        tagCode: 'GL-DIA-001',
        productId: prod?.id || 'prod-sample-diamond-ring-18k',
        product: prod?.name || 'Diamond Ring 18K',
        printName: '18K Diamond Ring',
        group: prod?.group || 'Diamond Jewellery',
        metalType: 'Diamond',
        pieces: 1,
        origPieces: 1,
        grossWeight: 3.850,
        origGrossWeight: 3.850,
        lessWeight: 0.048,
        origLessWeight: 0.048,
        netWeight: 3.802,
        origNetWeight: 3.802,
        purity: 75,
        ornamentPurity: 75,
        rate: rate18,
        totalAmount: tagTot,
        makingMode: 'piece',
        makingRate: 3500,
        wastageMode: 'percent',
        wastage: 14,
        huid: 'DR18K1',
        stoneType: 'diamond',
        stonePieces: 12,
        stoneCarat: 0.240,
        stoneCharge: 16800,
        size: '14',
        color: 'Rose-White 18K',
        section: 'Diamond Bridal',
        purchaseRate: rate18,
        purchaseAmount: rbRound(3.802 * rate18),
        reference1: 'IGI-CERT-2026',
        status: 'In stock',
        location: 'Main Showroom',
        remarks: '18K Certified Diamond Ring · 12 pcs (0.240 ct VVS-EF)',
        createdAt: now,
        updatedAt: now
      };
      db.retailDocuments.push(diaTag);
    }

    // 8. Sample Estimation / Quotation: Q-DIA-001 using GL-DIA-001
    const estId = 'est-sample-diamond-ring-001';
    if (!delSet.has(estId) && !db.retailDocuments.some(d => d && (d.id === estId || d.documentNo === 'Q-DIA-001')) && typeof rbBillCalc === 'function') {
      const lineBase = {
        id: 'est-item-dia-001',
        tagCode: 'GL-DIA-001',
        huid: 'DR18K1',
        productId: prod?.id || 'prod-sample-diamond-ring-18k',
        product: prod?.name || 'Diamond Ring 18K',
        metalType: 'Diamond',
        purity: 75,
        pieces: 1,
        grossWeight: 3.850,
        lessWeight: 0.048,
        stoneWeight: 0.048,
        netWeight: 3.802,
        rate: rate18,
        rateWithTax: rbRound(rate18 * 1.03),
        wastage: 14,
        wastageMode: 'percent',
        makingRate: 3500,
        makingMode: 'piece',
        stoneAmount: 16800,
        otherAmount: 0,
        valueAdded: 0
      };
      const bill = rbBillCalc([lineBase], {
        discountValue: 0,
        discountMode: 'amount',
        roundMode: 'none',
        gstEnabled: true,
        gstRate: 3,
        exchangeAmount: 0,
        salesReturnAmount: 0,
        collectedAmount: 0
      });
      const estRow = Object.assign({}, bill.rows[0], lineBase, { subtotal: bill.rows[0]?.subtotal ?? tagTot });
      db.retailDocuments.push(Object.assign({
        id: estId,
        kind: 'retail-estimate',
        type: 'retail-estimate',
        accountType: 'customer',
        documentNo: 'Q-DIA-001',
        customerId: cust.id,
        when: localDt,
        validUntil: new Date(Date.now() + 86400000 * 3).toISOString().slice(0, 10),
        goldRate: base24,
        reference: 'Diamond Counter Sample',
        discount: 0,
        roundMode: 'none',
        gstEnabled: true,
        gstRate: 3,
        exchangeProduct: '',
        exchangeGross: 0,
        exchangeLess: 0,
        exchangeLessType: 'grams',
        exchangeType: 'Old Gold',
        exchangePureRate: base24,
        exchangeTesting: 91.6,
        exchangeRate: 0,
        exchangeAmount: 0,
        exchangeItems: [],
        salesReturnItems: [],
        salesReturnAmount: 0,
        chitMappingId: '',
        considerChitWeight: false,
        chitBonus: 0,
        chitDeduction: 0,
        collections: [],
        collectedAmount: 0,
        collectedMethod: 'Cash',
        collectedReference: '',
        excessDestination: 'Change returned',
        excessRemarks: '',
        notes: 'Sample Quotation · 18K Certified Diamond Ring (Tag GL-DIA-001 · 3.850g Gross / 0.240ct Dia)',
        status: 'Draft',
        createdAt: now,
        updatedAt: now
      }, bill, { items: [estRow] }));
    }
    return true;
  } catch (_) {
    return false;
  }
};
const rcPrevSaveForEnsure = window.save;
window.save = function() { rcEnsure(); return rcPrevSaveForEnsure.apply(this, arguments); };
const rcPrevEnsureExtended = window.ensureExtendedData;
if (typeof rcPrevEnsureExtended === 'function') {
  window.ensureExtendedData = function() {
    const r = rcPrevEnsureExtended.apply(this, arguments);
    rcEnsure();
    return r;
  };
}

function rcSeedSampleChits(force = false){
  if (!platformIsDemo()) return;
  if(!Array.isArray(db.retailDocuments))db.retailDocuments=[];
  if(!Array.isArray(db.customers))db.customers=[];
  
  let c1 = db.customers.find(c => c.name === 'Ananya Sharma' || c.id === 'cust-sample-ananya');
  if(!c1){
    c1 = { id: 'cust-sample-ananya', name: 'Ananya Sharma', phone: '9840123456', city: 'Chennai', address: '14, T. Nagar', openingAmount: 0, openingWeight: 0, createdAt: new Date().toISOString() };
    db.customers.push(c1);
  }
  let c2 = db.customers.find(c => c.name === 'Ramesh Kumar' || c.id === 'cust-sample-ramesh');
  if(!c2){
    c2 = { id: 'cust-sample-ramesh', name: 'Ramesh Kumar', phone: '9840987654', city: 'Coimbatore', address: 'Cross Cut Road', openingAmount: 0, openingWeight: 0, createdAt: new Date().toISOString() };
    db.customers.push(c2);
  }

  const hasChit = db.retailDocuments.some(x => x.kind === 'retail-chit-type' && (x.id === 'type-amount-swarna-nidhi' || x.chitCode === 'SN-11-AMT' || x.chitCode === 'DGW-METAL'));
  if(hasChit && !force) return;

  const now = new Date().toISOString();

  // 1. Group
  if(!db.retailDocuments.some(x => x.kind === 'retail-chit-group' && x.id === 'group-festive-2026')){
    db.retailDocuments.push({
      id: 'group-festive-2026',
      kind: 'retail-chit-group',
      accountType: 'customer',
      name: 'Festive Gold Savings Group 2026',
      groupCode: 'FEST-2026',
      orderPosition: 1,
      startDate: '2026-01-01',
      endDate: '2026-12-31',
      memberLimit: 250,
      status: 'Active',
      notes: '2026 Annual Jewellery Savings & Festive Gold Schemes',
      createdAt: now,
      updatedAt: now
    });
  }

  // 2. Amount Chit Type (Sample 1)
  if(!db.retailDocuments.some(x => x.kind === 'retail-chit-type' && x.id === 'type-amount-swarna-nidhi')){
    db.retailDocuments.push({
      id: 'type-amount-swarna-nidhi',
      kind: 'retail-chit-type',
      accountType: 'customer',
      name: 'Swarna Nidhi 11+1 (Amount Scheme)',
      chitCode: 'SN-11-AMT',
      scheme: 'Fixed',
      frequency: 'Monthly',
      mode: 'Amount',
      ornamentType: 'Gold',
      installmentAmount: 5000,
      installments: 11,
      durationDays: 330,
      dueDay: 10,
      graceDays: 5,
      penaltyRate: 0,
      bonusType: 'Duration / Installment Waiver (11+1)',
      bonusValue: 5000,
      benefitPercent: 9.09,
      wastageBenefitPercent: 50,
      mcBenefitRate: 50,
      benefitProductGroups: 'Plain Gold, Antique, Temple Jewellery',
      giftItem: '5g Fine Silver Coin',
      limitedDueType: 'Allow Multiple Due',
      maxDueAtOnce: 1,
      paymentCondition: 'Any Time',
      maturityDateMode: 'From Join Date',
      coolingDays: 0,
      maxPerCustomer: 0,
      ledgerName: 'Swarna Nidhi Deposit Liability',
      allowPartial: false,
      allowMultiple: true,
      allowChange: false,
      alwaysPayment: false,
      allowCustomer: true,
      incentiveApplicable: false,
      disableCustomerPayment: false,
      proofRequired: true,
      aadhaarRequired: true,
      panRequired: false,
      isBonusEntryEnabled: true,
      isGiftApplicable: true,
      status: 'Active',
      notes: 'Fixed ₹5,000 monthly deposit for 11 months. 12th installment (₹5,000) credited free by showroom as bonus + 50% discount on wastage/VA.',
      createdAt: now,
      updatedAt: now
    });
  }

  // 3. Gold Weight Chit Type (Sample 2)
  if(!db.retailDocuments.some(x => x.kind === 'retail-chit-type' && x.id === 'type-gold-digi-weight')){
    db.retailDocuments.push({
      id: 'type-gold-digi-weight',
      kind: 'retail-chit-type',
      accountType: 'customer',
      name: 'Digi Gold Weight Accumulator (Metal Scheme)',
      chitCode: 'DGW-METAL',
      scheme: 'Digi Gold',
      frequency: 'Monthly',
      mode: 'Digital Gold',
      ornamentType: 'Gold',
      installmentAmount: 5000,
      minAmount: 1000,
      maxAmount: 50000,
      installments: 11,
      durationDays: 330,
      dueDay: 15,
      graceDays: 7,
      penaltyRate: 0,
      bonusType: 'Percentage',
      bonusValue: 5,
      benefitPercent: 5,
      wastageBenefitPercent: 100,
      mcBenefitRate: 100,
      benefitProductGroups: 'All Gold Jewellery',
      giftItem: 'Gold Plated Welcome Coin',
      limitedDueType: 'Allow Multiple Due',
      maxDueAtOnce: 2,
      paymentCondition: 'Any Time',
      maturityDateMode: 'From Join Date',
      coolingDays: 0,
      maxPerCustomer: 0,
      ledgerName: 'Digital Gold Metal Liability',
      allowPartial: true,
      allowMultiple: true,
      allowChange: true,
      alwaysPayment: false,
      allowCustomer: true,
      incentiveApplicable: false,
      disableCustomerPayment: false,
      proofRequired: true,
      aadhaarRequired: false,
      panRequired: true,
      isBonusEntryEnabled: true,
      isGiftApplicable: true,
      status: 'Active',
      notes: 'Every installment locks gold weight (g) based on 22K/24K daily board rate. Zero wastage (100% waiver) upon maturity + 5% bonus.',
      createdAt: now,
      updatedAt: now
    });
  }

  // 4. Mappings (Passbooks)
  if(!db.retailDocuments.some(x => x.kind === 'retail-chit-mapping' && x.id === 'map-sample-amount-01')){
    db.retailDocuments.push({
      id: 'map-sample-amount-01',
      kind: 'retail-chit-mapping',
      accountType: 'customer',
      customerId: c1.id,
      groupId: 'group-festive-2026',
      typeId: 'type-amount-swarna-nidhi',
      chitNumber: 'SN-AMT-2026-01',
      joinName: c1.name,
      startDate: '2026-01-10',
      maturityDate: '2026-12-10',
      installmentAmount: 5000,
      targetAmount: 55000,
      totalDues: 11,
      customerReference: 'PB-ANANYA-01',
      referredBy: 'Pooja (Counter 1)',
      status: 'Active',
      nomineeName: 'Rajesh Sharma',
      nomineeRelation: 'Spouse',
      nomineePhone: '9840999888',
      aadhaar: '987654321012',
      proofType: 'Aadhaar',
      proofDocNo: '9876-5432-1012',
      isSmsEnabled: true,
      isFixedRate: false,
      notes: 'Sample Amount Chit: ₹5,000/month with 11+1 benefit.',
      createdAt: now,
      updatedAt: now
    });
  }

  if(!db.retailDocuments.some(x => x.kind === 'retail-chit-mapping' && x.id === 'map-sample-gold-02')){
    db.retailDocuments.push({
      id: 'map-sample-gold-02',
      kind: 'retail-chit-mapping',
      accountType: 'customer',
      customerId: c2.id,
      groupId: 'group-festive-2026',
      typeId: 'type-gold-digi-weight',
      chitNumber: 'DGW-GLD-2026-02',
      joinName: c2.name,
      startDate: '2026-01-15',
      maturityDate: '2026-12-15',
      installmentAmount: 5000,
      targetAmount: 55000,
      totalDues: 11,
      customerReference: 'PB-RAMESH-02',
      referredBy: 'Suresh (Sales Exec)',
      status: 'Active',
      nomineeName: 'Meena Kumar',
      nomineeRelation: 'Spouse',
      nomineePhone: '9840888777',
      pan: 'BKMPR5678G',
      proofType: 'PAN',
      proofDocNo: 'BKMPR5678G',
      isSmsEnabled: true,
      isFixedRate: false,
      notes: 'Sample Gold Chit: Daily board rate conversion to pure gold grams.',
      createdAt: now,
      updatedAt: now
    });
  }

  // 5. Payment Entries
  const amountEntries = [
    { id: 'entry-amt-01', mappingId: 'map-sample-amount-01', customerId: c1.id, when: '2026-01-10', installmentNo: 1, amount: 5000, goldRate: 0, metalWeight: 0, drawerLedger: 'Main Cash Drawer', method: 'Cash', reference: 'RCPT-0101', remarks: 'Due 1 of 11 - Cash Deposit' },
    { id: 'entry-amt-02', mappingId: 'map-sample-amount-01', customerId: c1.id, when: '2026-02-10', installmentNo: 2, amount: 5000, goldRate: 0, metalWeight: 0, drawerLedger: 'Shop UPI QR', method: 'UPI', reference: 'UPI/98401/02', remarks: 'Due 2 of 11 - GPay transfer' },
    { id: 'entry-amt-03', mappingId: 'map-sample-amount-01', customerId: c1.id, when: '2026-03-10', installmentNo: 3, amount: 5000, goldRate: 0, metalWeight: 0, drawerLedger: 'HDFC Bank Current A/c', method: 'Bank', reference: 'NEFT49281', remarks: 'Due 3 of 11 - Bank transfer' }
  ];
  amountEntries.forEach(e => {
    if(!db.retailDocuments.some(x => x.id === e.id)){
      db.retailDocuments.push({ ...e, kind: 'retail-chit-entry', accountType: 'customer', entryType: 'Instalment', createdAt: now, updatedAt: now });
    }
  });

  const goldEntries = [
    { id: 'entry-gld-01', mappingId: 'map-sample-gold-02', customerId: c2.id, when: '2026-01-15', installmentNo: 1, amount: 5000, goldRate: 7150, metalWeight: 0.699, drawerLedger: 'Shop UPI QR', method: 'UPI', reference: 'UPI/GLD-01', remarks: 'Due 1 of 11 - 0.699 g credited at ₹7,150/g' },
    { id: 'entry-gld-02', mappingId: 'map-sample-gold-02', customerId: c2.id, when: '2026-02-15', installmentNo: 2, amount: 5000, goldRate: 7200, metalWeight: 0.694, drawerLedger: 'Main Cash Drawer', method: 'Cash', reference: 'RCPT-GLD-02', remarks: 'Due 2 of 11 - 0.694 g credited at ₹7,200/g' },
    { id: 'entry-gld-03', mappingId: 'map-sample-gold-02', customerId: c2.id, when: '2026-03-15', installmentNo: 3, amount: 5000, goldRate: 7250, metalWeight: 0.690, drawerLedger: 'Shop UPI QR', method: 'UPI', reference: 'UPI/GLD-03', remarks: 'Due 3 of 11 - 0.690 g credited at ₹7,250/g' }
  ];
  goldEntries.forEach(e => {
    if(!db.retailDocuments.some(x => x.id === e.id)){
      db.retailDocuments.push({ ...e, kind: 'retail-chit-entry', accountType: 'customer', entryType: 'Instalment', createdAt: now, updatedAt: now });
    }
  });
}
window.rcSeedSampleChits = rcSeedSampleChits;
async function rcSaveStatus(promise,label){const show=()=>{const status=document.getElementById('cloudState')?.textContent||'';const isTag=/tag/i.test(String(label||''));if(status.startsWith('Sync issue')||status.startsWith('Entry saved here')){say('Saved locally · Sync retry pending');return;}say(isTag?(String(label).replace(/^Retail\s+/i,'').replace(/\bbatch\b/i,'').trim()||'Tag')+' added':(label+' saved'))};try{if(promise&&typeof promise.then==='function')await promise;show();return true}catch(err){window.v2LastSyncError=err?.message||String(err||'Cloud save failed');say('Saved locally · Sync error');return false}}
function rcAllDocs(kind){rcEnsure();return db.retailDocuments.filter(x=>x&&(x.kind||x.type)===kind)}
window.rcAllDocs=rcAllDocs;
function rcDocs(kind){const list=rcAllDocs(kind);return typeof window.glFilterByBranch==='function'?window.glFilterByBranch(list,kind):list;}
function rcRows(){return typeof rcQuoteReadRows==='function'?rcQuoteReadRows():[];}
function rcItemRow(x={}){const products=rcDocs('retail-product'),name=String(x.product||''),purity=Number(x.purity||22),rate=n(x.rate)||v2RateForPurity(purity),tags=rcDocs('retail-tagging').filter(t=>t.status==='In stock'||t.tagCode===x.tagCode);return '<div class="rc-item" data-id="'+esc(x.id||crypto.randomUUID())+'"><label>Product<select data-rc="product" required><option value="">Select product</option>'+[...new Set([...products.map(p=>p.name),...db.products,name].filter(Boolean))].map(p=>'<option '+(p===name?'selected':'')+'>'+esc(p)+'</option>').join('')+'</select></label><label>Tag / barcode<select data-rc="tagCode" onchange="rcApplyTag(this)"><option value="">No tag</option>'+tags.map(t=>'<option value="'+esc(t.tagCode)+'" '+(x.tagCode===t.tagCode?'selected':'')+'>'+esc(t.tagCode)+' · '+esc(t.product)+'</option>').join('')+'</select></label><label>Pieces<input data-rc="pieces" type="number" min="1" step="1" value="'+(x.pieces||1)+'"></label><label>Gross g<input data-rc="grossWeight" type="number" min="0.001" step=".001" required value="'+(x.grossWeight??x.weight??'')+'"></label><label>Less g<input data-rc="lessWeight" type="number" min="0" step=".001" value="'+(x.lessWeight||0)+'"></label><label>Purity K<input data-rc="purity" type="number" min="1" max="24" step=".01" value="'+purity+'"></label><label>Wastage %<input data-rc="wastage" type="number" min="0" max="100" step=".01" value="'+(x.wastage||0)+'"></label><label>Rate / g ₹<input data-rc="rate" type="number" min="0" step=".01" value="'+rate+'"></label><label>Making / piece ₹<input data-rc="makingRate" type="number" min="0" step=".01" value="'+(x.makingRate||0)+'"></label><output class="rc-line-value">'+rateMoney(rbItemCalc(Object.assign({},x,{purity,rate})).subtotal)+'</output><button type="button" aria-label="Remove item" onclick="rcRemoveItem(this)">Remove</button></div>'}
window.rcApplyTag=function(select){const t=rcDocs('retail-tagging').find(x=>x.tagCode===select.value),row=select.closest('.rc-item');if(!t||!row)return;const p=(typeof rcDocs==='function'?rcDocs('retail-product'):[]).find(x=>x.id===t.productId||x.name===t.product);for(const [k,v] of Object.entries({product:t.product,pieces:t.pieces,grossWeight:t.grossWeight,lessWeight:t.lessWeight,purity:t.purity,wastage:t.wastage,wastageMode:t.wastageMode,rate:rcRateForMetal(t.metalType||p?.metalType||(String(t.product||'').toLowerCase().includes('silver')?'Silver':'Gold'),t.purity||p?.purity||92,p?.rateType,p?.manualRate),makingRate:t.makingRate,makingMode:t.makingMode,huid:t.huid,stonePieces:t.stonePieces,stoneWeight:t.stoneCarat,certificateCharge:t.stoneCharge,productGroup:t.group,description:t.printName,hsn:t.hsn})){const el=row.querySelector('[data-rc="'+k+'"]');if(el)el.value=v}row.closest('form').dataset.entryDirty='1';rcRecalc()};
const rcPriorItemMarkup=window.rbItemMarkup;window.rbItemMarkup=function(item,index){const html=rcPriorItemMarkup(item,index);if(workspaceMode!=='retail')return html;const prods=typeof rbAllAvailableProducts==='function'?rbAllAvailableProducts(item.product):[...new Set([...db.products,...rcDocs('retail-product').map(p=>p.name),...(db.wholesaleLots||[]).map(l=>l.product),item.product].filter(Boolean))];const options=prods.map(p=>'<option value="'+esc(p)+'" '+(p===item.product?'selected':'')+'>'+esc(p)+'</option>').join('');return html.replace(/<td class="rb-product">[\s\S]*?<\/td>/,'<td class="rb-product"><select data-item="product" onchange="rcApplyProduct(this)"><option value="">Select product</option>'+options+'</select></td>')};
window.rcApplyProduct=function(select){const form=select.closest('form'),row=select.closest('.rb-item'),p=rcDocs('retail-product').find(x=>x.name===select.value);if(!p)return;const metal=p.metalType||(String(p.name||'').toLowerCase().includes('silver')?'Silver':'Gold'),isSilver=metal==='Silver'||String(p.name||'').toLowerCase().includes('silver');row.dataset.metalType=metal;let mField=row.querySelector('[data-item="metalType"]');if(!mField){row.insertAdjacentHTML('beforeend','<input type="hidden" data-item="metalType">');mField=row.querySelector('[data-item="metalType"]');}if(mField)mField.value=metal;const grpEl=row.querySelector('[data-item="productGroup"]');if(grpEl)grpEl.value=p.group||(isSilver?'Silver':'Gold jewellery');const purity=row.querySelector('[data-item="purity"]'),purCell=row.querySelector('.rb-purity-cell')||purity?.closest('td');let naSpan=row.querySelector('.rb-purity-na');if(isSilver){if(purity){purity.style.display='none';if(![...purity.options].some(o=>Number(o.value)===n(p.purity||92.5)))purity.add(new Option((p.purity||92.5)+'%',p.purity||92.5));purity.value=p.purity||92.5;}if(!naSpan&&purCell){purCell.insertAdjacentHTML('afterbegin','<span class="rb-purity-na muted">—</span>');}else if(naSpan){naSpan.style.display='inline';}}else{if(naSpan)naSpan.style.display='none';if(purity){purity.style.display='';if(![...purity.options].some(o=>Number(o.value)===n(p.purity||22)))purity.add(new Option((p.purity||22)+'K',p.purity||22));purity.value=p.purity||22;}}for(const [key,value] of [['wastage',p.wastage],['wastageMode',p.wastageMode],['makingRate',p.makingRate],['makingMode',p.makingMode],['hsn',p.hsn],['description',p.printName]]){const field=row.querySelector('[data-item="'+key+'"]');if(!field||value===undefined||value===null)continue;if(typeof value==='string'){if(value!=='')field.value=value;}else if(n(value)>0){field.value=value;}}const rateVal=typeof window.rcRateForMetal==='function'?window.rcRateForMetal(metal,p.purity||(isSilver?92.5:22),p.rateType,p.manualRate):v2RateForPurity(p.purity||22);const rateIn=row.querySelector('[data-item="rate"]');if(rateIn&&rateVal>0)rateIn.value=Number(rateVal).toFixed(2);rbMarkDirty(form);rbRecalc(form);};
window.rcRemoveItem=function(b){if(document.querySelectorAll('#rcQuoteTable tbody tr.rc-quote-row').length<2)return say('Keep at least one jewellery item.');b.closest('tr.rc-quote-row')?.remove();rcRecalc()};
window.rcAddItem=function(item){document.querySelector('#rcQuoteTable tbody')?.insertAdjacentHTML('beforeend',rcQuoteItemRow(item||{},document.querySelectorAll('#rcQuoteTable tbody tr.rc-quote-row').length));if(typeof window.glIconifyTableActions==='function')window.glIconifyTableActions();rcRecalc()};

function rcChitSummary(mappingId, overrides = {}) {
  if (!mappingId) return null;
  const m = rcDocs('retail-chit-mapping').find(x => x.id === mappingId);
  if (!m) return null;
  const t = rcDocs('retail-chit-type').find(z => z.id === m.typeId) || {};
  const entries = rcDocs('retail-chit-entry').filter(p => p.mappingId === m.id && p.entryType !== 'Closure');
  const paid = rbRound(entries.reduce((s, p) => s + (p.entryType === 'Refund' ? -1 : 1) * n(p.amount), 0));
  const metalWeight = rbGrams(entries.reduce((s, p) => s + (p.entryType === 'Refund' ? -1 : 1) * n(p.metalWeight), 0));
  const avgRate = metalWeight > 0 ? rbRound(paid / metalWeight) : 0;
  const duesPaid = entries.filter(p => ['Instalment', 'Advance Due Payment'].includes(p.entryType)).length;
  const totalDues = n(m.totalDues || t.installments || 11);
  const isMatured = m.status === 'Matured' || (totalDues > 0 && duesPaid >= totalDues);
  const mode = t.mode || (t.scheme === 'Digi Gold' ? 'Digital Gold' : t.scheme === 'Digi Silver' ? 'Digital Silver' : 'Cash / Metal');
  const ornamentType = t.ornamentType || (mode === 'Digital Silver' || t.scheme === 'Digi Silver' ? 'Silver' : 'Gold');
  const isWeightScheme = mode !== 'Amount' && (metalWeight > 0 || ['Metal', 'Cash / Metal', 'Digital Gold', 'Digital Silver', 'Weight'].includes(mode) || ['Digi Gold', 'Digi Silver', 'Weight'].includes(t.scheme));
  let schemeBonus = 0;
  if (t.bonusType === 'Duration / Installment Waiver (11+1)' || t.bonusType === '11+1 Installment Waiver') schemeBonus = n(m.installmentAmount || t.installmentAmount || 0);
  else if (t.bonusType === 'Percentage' && n(t.benefitPercent || t.bonusValue) > 0) schemeBonus = paid * (n(t.benefitPercent || t.bonusValue) / 100);
  else if (t.bonusType === 'Fixed Amount') schemeBonus = n(t.bonusValue || 0);
  schemeBonus = rbRound(schemeBonus);
  const defaultBonus = (isMatured || m.status === 'Closed') ? (m.settleBonus !== undefined ? n(m.settleBonus) : schemeBonus) : 0;
  const hasBonusOverride = overrides.bonus !== undefined && overrides.bonus !== null && overrides.bonus !== '';
  const hasDedOverride = overrides.deduction !== undefined && overrides.deduction !== null && overrides.deduction !== '';
  const bonus = rbRound(Math.max(0, hasBonusOverride ? n(overrides.bonus) : defaultBonus));
  const deduction = rbRound(Math.max(0, hasDedOverride ? n(overrides.deduction) : n(m.settleDeduction || 0)));
  const considerChitWeight = (overrides.considerChitWeight !== undefined && overrides.considerChitWeight !== null) ? !!overrides.considerChitWeight : (metalWeight > 0);
  const totalChitAmount = rbRound(Math.max(0, paid + bonus - deduction));
  return {
    mappingId: m.id,
    chitNumber: m.chitNumber || '',
    status: m.status || 'Active',
    typeId: m.typeId || '',
    typeName: t.name || 'Chit',
    scheme: t.scheme || 'Fixed',
    mode,
    ornamentType,
    isWeightScheme,
    paid,
    metalWeight,
    avgRate,
    duesPaid,
    totalDues,
    isMatured,
    schemeBonus,
    defaultBonus,
    bonus,
    deduction,
    totalChitAmount,
    wastageBenefitPercent: n(t.wastageBenefitPercent),
    mcBenefitRate: n(t.mcBenefitRate),
    noMakingCharge: !!(t.noMakingChargeOnChit ?? t.noMakingCharge),
    considerChitWeight
  };
}
window.rcChitSummary = rcChitSummary;

function rcChitSavingsShortText(bill) {
  const ben = n(bill?.chitTotalBenefit), wt = n(bill?.chitUsedWeight);
  if (!(wt > 0 || ben !== 0)) return '';
  const prefix = wt > 0 ? fmt(wt) + 'g · ' : '';
  if (ben > 0) return prefix + 'Saved ' + rateMoney(ben);
  if (ben < 0) return prefix + 'Rate diff −' + rateMoney(Math.abs(ben));
  return fmt(wt) + 'g · Waivers applied';
}

function rcChitLivePreviewText(c, bill) {
  if (!c) return '';
  const parts = [];
  if (bill) {
    if (n(bill.chitUsedWeight) > 0) {
      const rb = n(bill.chitRateBenefit);
      const rateNote = rb > 0
        ? 'Rate Protection Saved <b>' + rateMoney(rb) + '</b>'
        : (rb < 0
          ? 'Rate Diff <b style="color:#b45309">− ' + rateMoney(Math.abs(rb)) + '</b> <span class="hint">(Purchase rate &lt; avg rate; uncheck Consider Chit Weight to use cash credit)</span>'
          : 'Rate Match <b>' + rateMoney(0) + '</b>');
      parts.push('Chit Wt Lessed: <b>' + fmt(bill.chitUsedWeight) + ' g</b> (' + esc(bill.chitOrnamentType) + ' @ Avg ' + (c.avgRate > 0 ? rateMoney(c.avgRate) + '/g' : '—') + ' · ' + rateNote + ')');
    } else if (c.metalWeight > 0) {
      if (!c.considerChitWeight) {
        parts.push('Weight Protection: <b>OFF</b> (Post-tax ₹ credit only)');
      } else if ((bill.rows || []).some(r => r.netWeight > 0)) {
        parts.push('No ' + esc(c.ornamentType) + ' weight matched on bill — <b>' + fmt(c.metalWeight) + ' g</b> not lessed; ₹ credit deducted post-tax.');
      }
    } else {
      parts.push('Amount Plan · Post-tax credit deduction');
    }
    if (n(bill.chitWastageDiscount) > 0 || n(bill.chitMakingDiscount) > 0) {
      parts.push('Waivers Saved: VA <b>' + rateMoney(bill.chitWastageDiscount) + '</b> · MC <b>' + rateMoney(bill.chitMakingDiscount) + '</b>');
    }
    parts.push('Post-Tax Chit Less: <b style="color:#15803d">− ' + rateMoney(bill.chitAmount) + '</b>');
  } else {
    parts.push(c.metalWeight > 0 ? ('Accumulated ' + esc(c.ornamentType) + ': <b>' + fmt(c.metalWeight) + ' g</b> @ Avg ' + (c.avgRate > 0 ? rateMoney(c.avgRate) + '/g' : '—')) : 'Amount Plan');
    parts.push('Post-Tax Chit Less: <b style="color:#15803d">− ' + rateMoney(c.totalChitAmount) + '</b>');
  }
  return parts.join(' &nbsp;|&nbsp; ');
}

window.rcChitDetailsMarkup = function(mappingId, state = {}, scope = 'est', initialBill = null) {
  if (!mappingId) return '';
  const c = rcChitSummary(mappingId, { considerChitWeight: state.considerChitWeight, bonus: state.bonus, deduction: state.deduction });
  if (!c) return '';
  const onChg = scope === 'bill' ? 'if(window.rbRecalc){rbMarkDirty(this.form);rbRecalc(this.form);}' : 'if(window.rcRecalc)rcRecalc();';
  const waiverTags = [];
  if (c.wastageBenefitPercent > 0) waiverTags.push('VA Waiver ' + c.wastageBenefitPercent + '%');
  if (c.noMakingCharge) waiverTags.push('Zero MC on Chit Wt');
  else if (c.mcBenefitRate > 0) waiverTags.push('MC −' + rateMoney(c.mcBenefitRate) + '/g');
  return '<div class="rc-chit-details-panel" style="margin-top:10px;padding:10px 12px;border-radius:8px;background:#f0fdf4;border:1px solid #bbf7d0">'
    + '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;align-items:center;margin-bottom:8px;font-size:12px">'
    + '<div><strong style="color:#166534">' + esc(c.chitNumber) + '</strong> · ' + esc(c.typeName) + ' (' + esc(c.ornamentType) + ' · ' + esc(c.mode) + ')' + (waiverTags.length ? ' · <span style="color:#b45309;font-weight:700">' + esc(waiverTags.join(' · ')) + '</span>' : '') + '</div>'
    + '<div style="color:#1e293b">Paid: <b>' + rateMoney(c.paid) + '</b> · Wt: <b>' + (c.metalWeight > 0 ? fmt(c.metalWeight) + ' g' : '—') + '</b>' + (c.avgRate > 0 ? ' · Avg: <b>' + rateMoney(c.avgRate) + '/g</b>' : '') + ' · Dues: <b>' + c.duesPaid + '/' + c.totalDues + '</b></div>'
    + '</div>'
    + '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:8px;align-items:end">'
    + (c.metalWeight > 0
      ? '<label class="rc-check" style="margin:0;padding:6px 8px;background:#fff;border:1px solid #d1fae5;border-radius:6px;font-size:12px;font-weight:600"><input type="checkbox" name="considerChitWeight" ' + (c.considerChitWeight ? 'checked' : '') + ' onchange="' + onChg + '"> Consider Chit Weight (' + fmt(c.metalWeight) + ' g)</label>'
      : '<div style="padding:6px 8px;background:#fff;border:1px solid #e2e8f0;border-radius:6px;font-size:11px;color:#475569">Amount Plan · ₹ Credit Only</div>')
    + '<label style="margin:0;font-size:11px;font-weight:600">Chit Bonus ₹<input type="number" name="chitBonus" min="0" step=".01" value="' + c.bonus.toFixed(2) + '" oninput="' + onChg + '"></label>'
    + '<label style="margin:0;font-size:11px;font-weight:600">Deduction ₹<input type="number" name="chitDeduction" min="0" step=".01" value="' + c.deduction.toFixed(2) + '" oninput="' + onChg + '"></label>'
    + '<div style="padding:6px 10px;background:#dcfce7;border-radius:6px;font-size:12px;text-align:right">Net Chit Less<br><b id="rcChitLiveCredit_' + esc(scope) + '" style="font-size:14px;color:#14532d">− ' + rateMoney(c.totalChitAmount) + '</b></div>'
    + '</div>'
    + '<div id="rcChitLivePreview_' + esc(scope) + '" class="rc-chit-live-preview" style="margin-top:8px;padding-top:6px;border-top:1px dashed #86efac;font-size:11.5px;color:#14532d">' + rcChitLivePreviewText(c, initialBill) + '</div>'
    + '</div>';
};

window.rcUpdateChitLiveBox = function(form, bill, scope = 'est') {
  if (!form || !bill) return;
  const creditEl = form.querySelector('#rcChitLiveCredit_' + scope);
  if (creditEl) creditEl.textContent = '− ' + rateMoney(bill.chitAmount);
  const prevEl = form.querySelector('#rcChitLivePreview_' + scope);
  if (prevEl && bill.chitMappingId) {
    const c = rcChitSummary(bill.chitMappingId, { considerChitWeight: bill.considerChitWeight, bonus: bill.chitBonus, deduction: bill.chitDeduction });
    prevEl.innerHTML = rcChitLivePreviewText(c, bill);
  }
};

function rcChitOptions(customerId = '', selected = '') {
  const maps = rcDocs('retail-chit-mapping').filter(m => (!customerId || m.customerId === customerId) && ((m.status || 'Active') !== 'Closed' || m.id === selected));
  return '<option value="">No chit linked</option>' + maps.map(m => {
    const s = rcChitSummary(m.id);
    const meta = s ? (' · ' + rateMoney(s.paid) + (s.metalWeight > 0 ? ' · ' + fmt(s.metalWeight) + 'g' : '')) : '';
    return '<option value="' + esc(m.id) + '" ' + (m.id === selected ? 'selected' : '') + '>' + esc(m.chitNumber) + ' · ' + esc(s?.typeName || 'Chit') + meta + '</option>';
  }).join('');
}
function rcChitSelect(customerId = '', selected = '', name = 'chitMappingId', onChangeAttr = '') {
  return '<label>Chit Info<select name="' + name + '"' + (onChangeAttr ? ' onchange="' + onChangeAttr + '"' : '') + '>' + rcChitOptions(customerId, selected) + '</select></label>';
}
window.rcEstChitChanged = function(sel) {
  const form = sel?.closest('form');
  if (!form) return;
  const box = form.querySelector('#rcEstChitBox');
  if (box) box.innerHTML = rcChitDetailsMarkup(sel.value || '', {}, 'est');
  if (typeof rcRecalc === 'function') rcRecalc(form);
};
window.rcEstimateCustomerChanged = function(sel) {
  const form = sel.closest('form');
  if (!form) return;
  const custId = sel.value;
  const chitWrap = form.querySelector('.rc-v2c-chit-pick, .rc-quote-chit-card');
  if (chitWrap) {
    const prev = form.elements.chitMappingId?.value || '';
    const keep = prev && rcDocs('retail-chit-mapping').some(m => m.id === prev && m.customerId === custId);
    chitWrap.innerHTML = rcChitSelect(custId, keep ? prev : '', 'chitMappingId', 'rcEstChitChanged(this)');
    const box = form.querySelector('#rcEstChitBox');
    if (box) box.innerHTML = keep ? rcChitDetailsMarkup(prev, {}, 'est') : '';
  }
  if (typeof rcRecalc === 'function') rcRecalc(form);
  else if (typeof rcSyncPosPills === 'function') rcSyncPosPills(form);
  if (typeof window.rcQRetSyncScope === 'function') {
    window.rcQRetSyncScope(form, true);
  }
};

let rcQuoteMode = 'tag';
function rcQuoteModeBodyMarkup(mode, inStockTags){
  if(mode === 'tag'){
    const scanSvg = window.glScanIconSvg || '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M2 4a2 2 0 0 1 2-2h4v2H4v4H2V4zm14-2h4a2 2 0 0 1 2 2v4h-2V4h-4V2zM2 16h2v4h4v2H4a2 2 0 0 1-2-2v-4zm18 4h-4v2h4a2 2 0 0 0 2-2v-4h-2v4zM5 8h4v4H5V8zm8 0h4v4h-4V8zm-8 6h4v4H5v-4zm8-1h4v2h-4v-2zm0 3h2v2h-2v-2zm3 0h1v2h-1v-2z"/></svg>';
    return '<div id="rcQuoteTagBar" class="rc-v2c-tag-row">'
      +'<div class="rc-v2c-tag-searchbox">'
      +'<svg class="rc-v2c-tag-sico" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>'
      +'<input id="rcQuoteTagInput" list="rcQuoteTagDatalist" placeholder="Scan or Search Tag Code / HUID..." autocomplete="off" onkeydown="if(event.key===\'Enter\'){event.preventDefault();rcQuoteLoadTag()}" onchange="if(this.value&&window.rcQuoteTryAutoLoadTag)rcQuoteTryAutoLoadTag(this)">'
      +'<button type="button" class="gl-scan-btn gl-scan-btn-embedded rc-tagbar-scan-btn" onclick="openQrScannerForQuote()" title="Scan Tag QR / Barcode" aria-label="Scan Tag QR / Barcode">'+scanSvg+'</button>'
      +'</div>'
      +'<datalist id="rcQuoteTagDatalist">'+inStockTags.map(t=>'<option value="'+esc(t.tagCode)+'">'+esc(t.product)+' · '+fmt(t.grossWeight)+'g · '+(t.metalType||'Gold')+'</option>').join('')+'</datalist>'
      +'<button type="button" class="primary gl-add-tag-btn gl-keep-text rc-tagbar-load-btn" data-gl-keep-text="1" onclick="rcQuoteLoadTag()" title="Load Tag into Estimation" aria-label="Load Tag">＋ Load Tag</button>'
      +'</div>';
  }
  if(mode === 'manual'){
    const sysDef = typeof window.glGetSystemDefaults === 'function' ? window.glGetSystemDefaults() : {};
    const defMetal = ['Gold','Silver','Diamond','Platinum'].includes(sysDef.defaultMetal) ? sysDef.defaultMetal : 'Gold';
    const defPurity = Number(sysDef.defaultPurity) > 0 ? Number(sysDef.defaultPurity) : (defMetal === 'Silver' ? 92.5 : (defMetal === 'Diamond' ? 75 : 92));
    const defWstM = sysDef.defaultWastageMode === 'grams' ? 'grams' : 'percent';
    const defMcM = ['piece','gram','fixed'].includes(sysDef.defaultMakingMode) ? sysDef.defaultMakingMode : 'piece';
    return '<div id="rcQuoteManualCard" class="rc-v2c-manual-card">'
      +'<div class="rc-v2c-manual-grid">'
      +'<label><span>Metal</span><select name="mMetal" onchange="rcManualMetalChange(this)"><option value="Gold" '+(defMetal==='Gold'?'selected':'')+'>Gold</option><option value="Silver" '+(defMetal==='Silver'?'selected':'')+'>Silver</option><option value="Diamond" '+(defMetal==='Diamond'?'selected':'')+'>Diamond</option><option value="Platinum" '+(defMetal==='Platinum'?'selected':'')+'>Platinum</option></select></label>'
      +'<label><span>Purity %</span><input name="mPurity" type="number" min="1" max="100" step=".01" value="'+defPurity+'" oninput="rcManualPurityChange(this)"></label>'
      +'<label><span>Product *</span><input name="mProduct" list="rcQuoteProdList" placeholder="Ring, Chain..."></label>'
      +'<label><span>Qty (Pcs)</span><input name="mQty" type="number" min="1" step="1" value="1" placeholder="1"></label>'
      +'<label><span>HUID</span><input name="mHuid" placeholder="Optional"></label>'
      +'<label><span>Gross g</span><input name="mGross" type="number" min="0" step=".001" placeholder="0.000"></label>'
      +'<label><span>Stone g</span><input name="mStoneWt" type="number" min="0" step=".001" value="0"></label>'
      +'<label><span>Stone ₹</span><input name="mStoneAmt" type="number" min="0" step=".01" value="0"></label>'
      +'<label><span>Wastage</span><div class="rc-v2c-inline-pair"><select name="mWstMode"><option value="percent" '+(defWstM==='percent'?'selected':'')+'>%</option><option value="grams" '+(defWstM==='grams'?'selected':'')+'>g</option></select><input name="mWst" type="number" min="0" step=".01" value="0"></div></label>'
      +'<label><span>Making ₹</span><div class="rc-v2c-inline-pair"><select name="mMcMode"><option value="piece" '+(defMcM==='piece'?'selected':'')+'>/pc</option><option value="gram" '+(defMcM==='gram'?'selected':'')+'>/g</option><option value="fixed" '+(defMcM==='fixed'?'selected':'')+'>Fix</option></select><input name="mMcRate" type="number" min="0" step=".01" value="0"></div></label>'
      +'<label><span>Rate ₹/g</span><input name="mRate" type="number" min="0" step=".01" value="'+(rcRateForMetal(defMetal,defPurity)).toFixed(2)+'"></label>'
      +'<label><span>VA /g</span><input name="mValAdded" type="number" min="0" step=".01" value="0"></label>'
      +'<div class="rc-v2c-manual-add"><button type="button" class="gl-icon-act primary" data-gl-ico="plus" onclick="rcQuoteAddManualItem()" title="Add Manual Item" aria-label="Add Manual Item">＋</button></div>'
      +'</div>'
      +'</div>';
  }
  return '<div id="rcQuoteMultiBar" class="rc-v2c-multi-bar">'
    +'<span>Select multiple tags from stock ('+inStockTags.length+' available)</span>'
    +'<button type="button" class="gl-icon-act primary" data-gl-ico="tag" onclick="rcQuoteOpenMultiTagModal()" title="Browse &amp; Select Multiple Tags" aria-label="Browse Tags">🏷</button>'
    +'</div>';
}
window.rcSetQuoteMode = function(mode){
  window._glEstModeUserPicked = true;
  if(rcQuoteMode === mode) return;
  rcQuoteMode = mode;
  const form = document.getElementById('rcEstimateForm');
  const panel = document.getElementById('rcQuoteModePanel');
  if(!form || !panel){
    if(form) rcQuoteItemsCache = rcQuoteReadRows();
    render();
    return;
  }
  form.querySelectorAll('.rc-quote-mode-tabs .rc-quote-mode-btn').forEach((btn, idx) => {
    const key = idx === 0 ? 'tag' : idx === 1 ? 'manual' : 'multi';
    const act = key === mode;
    btn.classList.toggle('active', act);
    btn.setAttribute('aria-selected', String(act));
  });
  const inStockTags = rcDocs('retail-tagging').filter(t => typeof window.rvIsTagSellable === 'function' ? window.rvIsTagSellable(t) : (t.status || 'In stock') === 'In stock');
  panel.classList.remove('is-animating');
  panel.innerHTML = rcQuoteModeBodyMarkup(mode, inStockTags);
  void panel.offsetWidth;
  panel.classList.add('is-animating');
  if(typeof window.glIconifyTableActions === 'function') window.glIconifyTableActions();
  const focusTarget = panel.querySelector('#rcQuoteTagInput, [name="mProduct"], button');
  if(focusTarget && focusTarget.tagName === 'INPUT') focusTarget.focus({ preventScroll: true });
};

let rcQuoteItemsCache = [];

function rcQuoteItemRow(x={}, i=0){
  const sysDef = typeof window.glGetSystemDefaults === 'function' ? window.glGetSystemDefaults() : {};
  const products = rcDocs('retail-product'),
        name = String(x.product||''),
        p = products.find(z=>z.id===x.productId)||products.find(z=>z.name===name),
        metal = x.metalType || p?.metalType || (name.toLowerCase().includes('silver')?'Silver':(sysDef.defaultMetal||'Gold')),
        isSilver = metal === 'Silver' || name.toLowerCase().includes('silver'),
        purity = Number(x.purity || p?.purity || (isSilver?92.5:(Number(sysDef.defaultPurity)||92))),
        rateVal = x.tagCode ? rcRateForMetal(metal, purity, p?.rateType, p?.manualRate) : ((x.rate!==undefined&&x.rate!==null&&x.rate!=='')?n(x.rate):rcRateForMetal(metal, purity, p?.rateType, p?.manualRate)),
        gross = n(x.grossWeight??x.weight??0),
        stoneWt = n(x.stoneWeight??x.lessWeight??0),
        net = n(x.netWeight??Math.max(0, gross - stoneWt)),
        wstModeRaw = String(x.wastageMode ?? p?.wastageMode ?? sysDef.defaultWastageMode ?? 'percent').toLowerCase(),
        wstMode = ['g','gm','gram','grams','weight'].includes(wstModeRaw) ? 'grams' : 'percent',
        wst = n(x.wastage??p?.wastage??0),
        mcMode = x.makingMode || p?.makingMode || sysDef.defaultMakingMode || 'piece',
        mcRate = n(x.makingRate??p?.makingRate??0),
        stoneAmt = n(x.stoneAmount??x.stoneCharge??p?.stoneCharge??0),
        valAdded = n(x.valueAdded||0),
        pcs = n(x.pieces||1);

  // Calculate line total using rbItemCalc
  const calc = rbItemCalc({
    grossWeight: gross,
    lessWeight: stoneWt,
    stoneWeight: stoneWt,
    netWeight: net,
    purity,
    metalType: metal,
    rate: rateVal,
    wastage: wst,
    wastageMode: wstMode,
    makingRate: mcRate,
    makingMode: mcMode,
    stoneAmount: stoneAmt,
    otherAmount: rbRound(valAdded * net),
    pieces: pcs
  });
  const lineTotal = x._displaySubtotal !== undefined ? n(x._displaySubtotal) : calc.subtotal;
  const form = document.getElementById('rcEstimateForm');
  const gstRate = (form?.elements.gstEnabled?.checked !== false) ? n(form?.elements.gstRate?.value || 3) : 0;
  const rateTax = rbRound(rateVal * (1 + gstRate / 100));

  const costVa = n(x.purchaseCostVa ?? x.purchaseCostWastagePct ?? 0);
  const costMc = n(x.purchaseCostMc ?? x.purchaseCostMakingAmt ?? 0);
  const costStone = n(x.purchaseCostStone ?? x.purchaseCostStoneAmt ?? 0);
  return '<tr class="rc-quote-row" data-id="'+esc(x.id||crypto.randomUUID())+'" data-cost-va="'+costVa+'" data-cost-mc="'+costMc+'" data-cost-stone="'+costStone+'">'
    +'<td class="rc-index" data-label="Item #"><span class="rc-q-idx-badge">#'+(i+1)+'</span></td>'
    +'<td class="rc-q-cell-tag" data-label="Tag / Barcode"><div class="rc-q-tag-wrap"><input data-q="tagCode" value="'+esc(x.tagCode||'')+'" placeholder="Tag / Code" onchange="window.rcQuoteRowTagChanged&&rcQuoteRowTagChanged(this)"><button type="button" class="gl-scan-btn gl-scan-btn-embedded" onclick="window.openQrScannerForQuoteRow&&openQrScannerForQuoteRow(this)" title="Scan Tag" aria-label="Scan Tag">'+(window.glScanIconSvg||'<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M2 4a2 2 0 0 1 2-2h4v2H4v4H2V4zm14-2h4a2 2 0 0 1 2 2v4h-2V4h-4V2zM2 16h2v4h4v2H4a2 2 0 0 1-2-2v-4zm18 4h-4v2h4a2 2 0 0 0 2-2v-4h-2v4zM5 8h4v4H5V8zm8 0h4v4h-4V8zm-6 6h4v4H7v-4zm6-2h4v1h-4v-1zm0 3h2v1h-2v-1z"/></svg>')+'</button></div><input type="hidden" data-q="huid" value="'+esc(x.huid||'')+'"><input type="hidden" data-q="productId" value="'+esc(p?.id||x.productId||'')+'"></td>'
    +'<td class="rc-q-cell-product" data-label="Product Name"><div class="rc-q-prod-wrap" style="display:flex;gap:4px;align-items:center;min-width:0"><input data-q="product" list="rcQuoteProdList" value="'+esc(name)+'" placeholder="Product name" style="flex:1;min-width:0" onchange="window.rcQuoteRowProductChanged&&rcQuoteRowProductChanged(this)"><input data-q="pieces" type="number" min="1" step="1" value="'+pcs+'" title="Qty (Pcs)" aria-label="Quantity" style="width:42px;min-width:42px;flex-shrink:0;text-align:center;padding-left:2px;padding-right:2px" oninput="rcQuoteRowCalc(this)"></div></td>'
    +'<td class="rc-q-cell-metal" data-label="Metal"><select data-q="metalType" onchange="rcQuoteRowMetalChanged(this)"><option value="Gold" '+(metal==='Gold'?'selected':'')+'>Gold</option><option value="Silver" '+(metal==='Silver'?'selected':'')+'>Silver</option><option value="Diamond" '+(metal==='Diamond'?'selected':'')+'>Diamond</option><option value="Platinum" '+(metal==='Platinum'?'selected':'')+'>Platinum</option></select></td>'
    +'<td class="rc-q-cell-purity" data-label="Purity %">'+(isSilver?'<input data-q="purity" type="hidden" value="'+purity+'"><span class="rc-q-purity-na muted">—</span>':'<input data-q="purity" type="number" min="1" max="100" step=".01" value="'+purity+'" oninput="rcQuoteRowPurityChanged(this)">')+'</td>'
    +'<td class="rc-q-cell-gross" data-label="Gross Wt (g)"><input data-q="grossWeight" type="number" min="0" step=".001" value="'+(gross||'')+'" placeholder="0.000" oninput="rcQuoteRowCalc(this)"></td>'
    +'<td class="rc-q-cell-stone" data-label="Stone Wt (g)"><input data-q="stoneWeight" type="number" min="0" step=".001" value="'+(stoneWt||0)+'" oninput="rcQuoteRowCalc(this)"></td>'
    +'<td class="rc-q-cell-stoneamt" data-label="Stone ₹"><input data-q="stoneAmount" type="number" min="0" step=".01" value="'+(stoneAmt||'')+'" placeholder="0.00" title="Customer Selling Stone / Diamond Charge ₹" oninput="rcQuoteRowCalc(this)"></td>'
    +'<td class="rc-q-cell-net" data-label="Net Wt (g)"><input data-q="netWeight" type="number" min="0" step=".001" value="'+fmt(net)+'" oninput="this.dataset.manualNet=\'1\';rcQuoteRowCalc(this)"></td>'
    +'<td class="rc-q-cell-wastage" data-label="Wastage"><div class="rc-q-combo"><select data-q="wastageMode" onchange="rcQuoteRowCalc(this)"><option value="percent" '+(wstMode==='percent'?'selected':'')+'>%</option><option value="grams" '+(wstMode==='grams'?'selected':'')+'>g</option></select><input data-q="wastage" type="number" min="0" step="any" value="'+wst+'" oninput="rcQuoteRowCalc(this)"></div></td>'
    +'<td class="rc-q-cell-making" data-label="Making Charge"><div class="rc-q-combo"><select data-q="makingMode" onchange="rcQuoteRowCalc(this)"><option value="piece" '+(mcMode==='piece'?'selected':'')+'>/pc</option><option value="gram" '+(mcMode==='gram'?'selected':'')+'>/g</option><option value="fixed" '+(mcMode==='fixed'?'selected':'')+'>Fix</option><option value="percent" '+(mcMode==='percent'?'selected':'')+'>%</option></select><input data-q="makingRate" type="number" min="0" step=".01" value="'+mcRate+'" oninput="rcQuoteRowCalc(this)"></div></td>'
    +'<td class="rc-q-cell-rate" data-label="Rate ₹/g"><input data-q="rate" type="number" min="0" step=".01" value="'+rateVal.toFixed(2)+'" oninput="rcQuoteRowCalc(this)"></td>'
    +'<td class="rc-q-cell-ratetax" data-label="Rate + GST"><span class="rc-q-ratetax">₹'+rateTax.toFixed(2)+'</span><input type="hidden" data-q="valueAdded" value="'+valAdded+'"></td>'
    +'<td class="rc-q-cell-amount" data-label="Line Amount"><b class="rc-q-lineamount">'+rateMoney(lineTotal)+'</b></td>'
    +'<td class="rc-q-cell-remove" data-label=""><button type="button" class="gl-icon-act danger rc-tag-remove" data-gl-ico="del" onclick="rcQuoteRemoveRow(this)" title="Remove item" aria-label="Remove item">🗑</button></td>'
    +'</tr>';
}

function rcQuoteReadRows(){
  return [...document.querySelectorAll('#rcQuoteTable tbody tr.rc-quote-row')].map(r=>{
    const g = k => r.querySelector('[data-q="'+k+'"]')?.value;
    const gross = n(g('grossWeight')), stoneWt = n(g('stoneWeight')), manualNet = r.querySelector('[data-q="netWeight"]')?.dataset.manualNet==='1';
    const net = manualNet ? n(g('netWeight')) : rbGrams(Math.max(0, gross - stoneWt));
    const rate = n(g('rate')), wst = n(g('wastage')), wstMode = g('wastageMode')||'percent';
    const mcRate = n(g('makingRate')), mcMode = g('makingMode')||'piece', pcs = n(g('pieces'))||1;
    const stoneAmt = n(g('stoneAmount')), valAdded = n(g('valueAdded'));
    const purity = n(g('purity'))||22;
    const metalType = g('metalType')||'Gold';

    const itemCalc = rbItemCalc({
      grossWeight: gross,
      lessWeight: stoneWt,
      stoneWeight: stoneWt,
      netWeight: net,
      purity,
      metalType,
      rate,
      wastage: wst,
      wastageMode: wstMode,
      makingRate: mcRate,
      makingMode: mcMode,
      stoneAmount: stoneAmt,
      otherAmount: rbRound(valAdded * net),
      pieces: pcs
    });

    const form = document.getElementById('rcEstimateForm');
    const gstRate = (form?.elements.gstEnabled?.checked !== false) ? n(form?.elements.gstRate?.value || 3) : 0;

    return Object.assign({}, itemCalc, {
      id: r.dataset.id || crypto.randomUUID(),
      tagCode: (g('tagCode')||'').trim(),
      huid: (g('huid')||'').trim(),
      productId: g('productId')||'',
      product: (g('product')||'').trim(),
      metalType: metalType,
      purity: purity,
      rateWithTax: rbRound(rate * (1 + gstRate / 100)),
      valueAdded: valAdded,
      purchaseCostVa: n(r.dataset.costVa),
      purchaseCostMc: n(r.dataset.costMc),
      purchaseCostStone: n(r.dataset.costStone)
    });
  });
}

window.rcQuoteRowCalc = function(input){
  const row = input.closest('tr.rc-quote-row');
  if(!row) return;
  const gross = n(row.querySelector('[data-q="grossWeight"]')?.value);
  const stoneWt = n(row.querySelector('[data-q="stoneWeight"]')?.value);
  const netIn = row.querySelector('[data-q="netWeight"]');
  if(netIn && netIn.dataset.manualNet !== '1'){
    netIn.value = fmt(Math.max(0, gross - stoneWt));
  }
  const net = n(netIn?.value ?? Math.max(0, gross - stoneWt));
  const rate = n(row.querySelector('[data-q="rate"]')?.value);
  const wst = n(row.querySelector('[data-q="wastage"]')?.value);
  const wstMode = row.querySelector('[data-q="wastageMode"]')?.value || 'percent';
  const mcRate = n(row.querySelector('[data-q="makingRate"]')?.value);
  const mcMode = row.querySelector('[data-q="makingMode"]')?.value || 'piece';
  const pcs = n(row.querySelector('[data-q="pieces"]')?.value) || 1;
  const stoneAmt = n(row.querySelector('[data-q="stoneAmount"]')?.value);
  const valAdded = n(row.querySelector('[data-q="valueAdded"]')?.value);
  const purity = n(row.querySelector('[data-q="purity"]')?.value) || 22;
  const metalType = row.querySelector('[data-q="metalType"]')?.value || 'Gold';

  const itemCalc = rbItemCalc({
    grossWeight: gross,
    lessWeight: stoneWt,
    stoneWeight: stoneWt,
    netWeight: net,
    purity,
    metalType,
    rate,
    wastage: wst,
    wastageMode: wstMode,
    makingRate: mcRate,
    makingMode: mcMode,
    stoneAmount: stoneAmt,
    otherAmount: rbRound(valAdded * net),
    pieces: pcs
  });

  const form = document.getElementById('rcEstimateForm');
  const gstOn = !!form?.elements.gstEnabled?.checked;
  const gstRate = gstOn ? n(form?.elements.gstRate?.value || 3) : 0;

  const outTax = row.querySelector('.rc-q-ratetax');
  if(outTax) outTax.textContent = '₹' + (rate * (1 + gstRate / 100)).toFixed(2);
  const outTot = row.querySelector('.rc-q-lineamount');
  if(outTot) outTot.textContent = rateMoney(itemCalc.subtotal);

  rcRecalc();
};

window.rcQuoteRowMetalChanged = function(select){
  const row = select.closest('tr.rc-quote-row');
  if(!row) return;
  const metal = select.value;
  const isSilver = metal==='Silver';
  const cell = row.querySelector('.rc-q-cell-purity');
  const purityIn = row.querySelector('[data-q="purity"]');
  let purityVal = purityIn ? (purityIn.value || (isSilver ? 92.5 : 92)) : (isSilver ? 92.5 : 92);
  if(cell){
    if(isSilver){
      cell.innerHTML = '<input data-q="purity" type="hidden" value="'+purityVal+'"><span class="rc-q-purity-na muted">—</span>';
    } else {
      cell.innerHTML = '<input data-q="purity" type="number" min="1" max="100" step=".01" value="'+(Number(purityVal)<=24?purityVal:92)+'" oninput="rcQuoteRowPurityChanged(this)">';
    }
  }
  const p = rcDocs('retail-product').find(z=>z.id===row.querySelector('[data-q="productId"]')?.value);
  const rate = rcRateForMetal(metal, purityVal||(isSilver?92.5:92), p?.rateType, p?.manualRate);
  const rateIn = row.querySelector('[data-q="rate"]');
  if(rateIn) rateIn.value = rate > 0 ? rate.toFixed(2) : '';
  rcQuoteRowCalc(select);
};

window.rcQuoteRowPurityChanged = function(input){
  const row = input.closest('tr.rc-quote-row');
  if(!row) return;
  const metal = row.querySelector('[data-q="metalType"]')?.value || 'Gold';
  const p = rcDocs('retail-product').find(z=>z.id===row.querySelector('[data-q="productId"]')?.value);
  const rate = rcRateForMetal(metal, input.value, p?.rateType, p?.manualRate);
  const rateIn = row.querySelector('[data-q="rate"]');
  if(rateIn && rate > 0) rateIn.value = rate.toFixed(2);
  rcQuoteRowCalc(input);
};

window.rcQuoteRowProductChanged = function(input){
  const row = input.closest('tr.rc-quote-row');
  if(!row) return;
  const name = String(input.value||'').trim();
  const p = rcDocs('retail-product').find(z=>String(z.name||'').toLowerCase()===name.toLowerCase());
  const metal = p?.metalType || (name.toLowerCase().includes('silver')?'Silver':row.querySelector('[data-q="metalType"]')?.value||'Gold');
  const mSel = row.querySelector('[data-q="metalType"]');
  if(mSel) mSel.value = metal;
  const isSilver = metal === 'Silver';
  const cell = row.querySelector('.rc-q-cell-purity');
  const purity = Number(p?.purity || (isSilver ? 92.5 : 92));
  if(cell){
    if(isSilver){
      cell.innerHTML = '<input data-q="purity" type="hidden" value="'+purity+'"><span class="rc-q-purity-na muted">—</span>';
    } else {
      cell.innerHTML = '<input data-q="purity" type="number" min="1" max="100" step=".01" value="'+purity+'" oninput="rcQuoteRowPurityChanged(this)">';
    }
  }
  if(p){
    const setVal = (key, val) => { const el = row.querySelector('[data-q="'+key+'"]'); if(el && val !== undefined && val !== null) el.value = val; };
    setVal('productId', p.id);
    setVal('huid', p.huid || '');
    setVal('wastageMode', p.wastageMode || 'percent');
    setVal('wastage', n(p.wastage || 0));
    setVal('makingMode', p.makingMode || 'piece');
    setVal('makingRate', n(p.makingRate || 0));
  }
  const rate = (typeof window.glRateForProduct === 'function' && p)
    ? window.glRateForProduct(p, purity)
    : rcRateForMetal(metal, purity, p?.rateType, p?.manualRate);
  const rateIn = row.querySelector('[data-q="rate"]');
  if(rateIn) rateIn.value = rate > 0 ? rate.toFixed(2) : '';
  window.glApplyProductSalesHideFlags?.(row, p);
  rcQuoteRowCalc(input);
};

window.rcQuoteRowTagChanged = function(input){
  const row = input.closest('tr.rc-quote-row');
  if(!row) return;
  const code = String(input.value || '').trim().toUpperCase();
  if(!code) return;
  input.value = code;
  const tag = rcDocs('retail-tagging').find(t => (String(t.tagCode||'').toUpperCase() === code || String(t.huid||'').toUpperCase() === code) && (typeof window.rvIsTagSellable === 'function' ? window.rvIsTagSellable(t) : (t.status||'In stock') === 'In stock'));
  if(!tag){
    say('Tag "' + code + '" not found in stock.');
    return;
  }
  const p = rcDocs('retail-product').find(z => z.id===tag.productId || String(z.name||'').toLowerCase()===String(tag.product||'').toLowerCase());
  const setVal = (key, val) => { const el = row.querySelector('[data-q="'+key+'"]'); if(el && val !== undefined && val !== null) el.value = val; };
  setVal('huid', tag.huid || p?.huid || '');
  setVal('productId', tag.productId || p?.id || '');
  setVal('product', tag.product || p?.name || '');
  const metal = tag.metalType || p?.metalType || (String(tag.product||'').toLowerCase().includes('silver')?'Silver':'Gold');
  setVal('metalType', metal);
  const isSilver = metal === 'Silver';
  const cell = row.querySelector('.rc-q-cell-purity');
  const purity = Number(tag.purity || p?.purity || (isSilver ? 92.5 : 92));
  if(cell){
    if(isSilver){
      cell.innerHTML = '<input data-q="purity" type="hidden" value="'+purity+'"><span class="rc-q-purity-na muted">—</span>';
    } else {
      cell.innerHTML = '<input data-q="purity" type="number" min="1" max="100" step=".01" value="'+purity+'" oninput="rcQuoteRowPurityChanged(this)">';
    }
  } else {
    setVal('purity', purity);
  }
  const gross = n(tag.grossWeight || p?.defaultWeight || 0);
  const stoneWt = n(tag.lessWeight || tag.stoneWeight || 0);
  setVal('grossWeight', gross || '');
  setVal('stoneWeight', stoneWt || 0);
  setVal('stoneAmount', n(tag.stoneCharge || 0));
  const netIn = row.querySelector('[data-q="netWeight"]');
  if(netIn){ delete netIn.dataset.manualNet; netIn.value = fmt(Math.max(0, gross - stoneWt)); }
  const tagWastageMode = String(tag.wastageMode ?? p?.wastageMode ?? 'percent').toLowerCase();
  setVal('wastageMode', ['g','gm','gram','grams','weight'].includes(tagWastageMode) ? 'grams' : 'percent');
  setVal('wastage', n(tag.wastage ?? p?.wastage ?? 0));
  setVal('makingMode', tag.makingMode || p?.makingMode || 'piece');
  setVal('makingRate', n(tag.makingRate ?? p?.makingRate ?? 0));
  setVal('pieces', n(tag.pieces || 1));
  const rate = (typeof window.glRateForProduct === 'function' && p)
    ? window.glRateForProduct(p, purity)
    : rcRateForMetal(metal, purity, p?.rateType || tag.rateType, p?.manualRate || tag.manualRate);
  setVal('rate', (rate > 0 ? rate : n(tag.rate || 0)).toFixed(2));
  const estForm = row.closest('form');
  if (estForm) estForm.dataset.entryDirty = '1';
  window.glApplyProductSalesHideFlags?.(row, p);
  rcQuoteRowCalc(input);
  rcQuoteItemsCache = rcQuoteReadRows();
  say('Loaded tag ' + code + ' · ' + (tag.product || p?.name || 'Item'));
};

window.rcQuoteRemoveRow = function(btn){
  const rows = document.querySelectorAll('#rcQuoteTable tbody tr.rc-quote-row');
  if(rows.length <= 1) return say('Keep at least one quotation item.');
  btn.closest('tr.rc-quote-row').remove();
  document.querySelectorAll('#rcQuoteTable tbody tr.rc-quote-row').forEach((r, i)=>{
    const idx = r.querySelector('.rc-index');
    if(idx) idx.innerHTML = '<span class="rc-q-idx-badge">#' + (i + 1) + '</span>';
  });
  rcRecalc();
};

window.rcQuoteAddRow = function(item={}){
  const tbody = document.querySelector('#rcQuoteTable tbody');
  if(!tbody) return;
  const count = tbody.querySelectorAll('tr.rc-quote-row').length;
  tbody.insertAdjacentHTML('beforeend', rcQuoteItemRow(item, count));
  if(typeof window.glIconifyTableActions === 'function') window.glIconifyTableActions();
  rcRecalc();
};

// Mode 1: Quick Tag Load into Quote
window.rcQuoteTryAutoLoadTag = function(inp){
  const val = String(inp?.value || '').trim().toLowerCase();
  if(!val) return;
  const hit = rcDocs('retail-tagging').find(t => String(t.tagCode || '').toLowerCase() === val || String(t.huid || '').toLowerCase() === val);
  if(hit) window.rcQuoteLoadTag();
};
window.rcQuoteLoadTag = function(){
  const input = document.getElementById('rcQuoteTagInput');
  if(!input) return;
  const val = input.value.trim().toLowerCase();
  if(!val) return say('Enter or scan a tag code or HUID.');
  const tag = rcDocs('retail-tagging').find(t => String(t.tagCode).toLowerCase() === val || String(t.huid||'').toLowerCase() === val);
  if(!tag) return say('Tag / HUID "' + input.value + '" not found in stock.');
  if(typeof window.rvRecomputeTagBalance === 'function' && window.rvTagAllowsPartial?.(tag)) window.rvRecomputeTagBalance(tag);
  if(typeof window.rvIsTagSellable === 'function' && !window.rvIsTagSellable(tag)) return say('Tag "' + tag.tagCode + '" is not available (' + (tag.status || 'Sold') + ').');

  const existing = rcQuoteReadRows();
  // If the first row is empty, replace it, otherwise append
  if(existing.length === 1 && !existing[0].product && existing[0].grossWeight === 0){
    document.querySelector('#rcQuoteTable tbody').innerHTML = rcQuoteItemRow(tag, 0);
    if(typeof window.glIconifyTableActions === 'function') window.glIconifyTableActions();
    rcRecalc();
  } else {
    rcQuoteAddRow(tag);
  }
  rcQuoteItemsCache = rcQuoteReadRows();
  const estForm = document.getElementById('rcEstimateForm');
  if (estForm) estForm.dataset.entryDirty = '1';
  input.value = '';
  input.focus();
  say('Added tag ' + tag.tagCode + ' (' + tag.product + ') to quotation.');
};

// Mode 2: Add Manual Item
window.rcQuoteAddManualItem = function(){
  const f = document.getElementById('rcQuoteManualCard');
  if(!f) return;
  const metal = f.querySelector('[name="mMetal"]').value;
  const purity = n(f.querySelector('[name="mPurity"]').value)||92;
  const prod = f.querySelector('[name="mProduct"]').value.trim();
  const qty = Math.max(1, Math.round(n(f.querySelector('[name="mQty"]')?.value) || 1));
  const gross = n(f.querySelector('[name="mGross"]').value);
  const stoneWt = n(f.querySelector('[name="mStoneWt"]').value);
  const stoneAmt = n(f.querySelector('[name="mStoneAmt"]').value);
  const wstMode = f.querySelector('[name="mWstMode"]').value;
  const wst = n(f.querySelector('[name="mWst"]').value);
  const mcMode = f.querySelector('[name="mMcMode"]').value;
  const mcRate = n(f.querySelector('[name="mMcRate"]').value);
  const rate = n(f.querySelector('[name="mRate"]').value);
  const valAdded = n(f.querySelector('[name="mValAdded"]').value);
  const huid = f.querySelector('[name="mHuid"]').value.trim();

  const hasWeight = gross > 0 && rate > 0;
  const hasPieceAmt = gross <= 0 && (mcRate > 0 || stoneAmt > 0);
  if(!prod || (!hasWeight && !hasPieceAmt)){
    return say('Enter Product name and either Gross Weight + Rate, or Per-Piece / Fixed Making or Stone Amount.');
  }

  const item = {
    product: prod,
    metalType: metal,
    purity: purity,
    grossWeight: gross,
    stoneWeight: stoneWt,
    stoneAmount: stoneAmt,
    netWeight: Math.max(0, gross - stoneWt),
    wastageMode: wstMode,
    wastage: wst,
    makingMode: mcMode,
    makingRate: mcRate,
    rate: rate,
    valueAdded: valAdded,
    huid: huid,
    pieces: qty
  };

  const existing = rcQuoteReadRows();
  if(existing.length === 1 && !existing[0].product && existing[0].grossWeight === 0){
    document.querySelector('#rcQuoteTable tbody').innerHTML = rcQuoteItemRow(item, 0);
    if(typeof window.glIconifyTableActions === 'function') window.glIconifyTableActions();
    rcRecalc();
  } else {
    rcQuoteAddRow(item);
  }
  rcQuoteItemsCache = rcQuoteReadRows();

  // Clear manual inputs
  f.querySelector('[name="mProduct"]').value = '';
  const qtyEl = f.querySelector('[name="mQty"]'); if(qtyEl) qtyEl.value = '1';
  f.querySelector('[name="mGross"]').value = '';
  f.querySelector('[name="mStoneWt"]').value = '';
  f.querySelector('[name="mStoneAmt"]').value = '';
  f.querySelector('[name="mWst"]').value = '0';
  f.querySelector('[name="mMcRate"]').value = '0';
  say('Added manual item ' + prod + (qty > 1 ? ' (×' + qty + ' pcs)' : '') + ' to quotation.');
};

// Mode 3: Multi-tag Selection Dialog
window.rcQuoteOpenMultiTagModal = function(){
  const stock = rcDocs('retail-tagging').filter(t => typeof window.rvIsTagSellable === 'function' ? window.rvIsTagSellable(t) : (t.status || 'In stock') === 'In stock');
  if(!stock.length) return say('No tagged items currently in stock.');
  const id = 'rcMultiTagModal';
  document.getElementById(id)?.remove();

  const modalHtml = '<div id="'+id+'" class="retail-modal-backdrop rc-multitag-backdrop">'
    +'<section class="retail-modal rc-multitag-modal">'
    +'<header class="retail-modal-head"><div><h2>Select Tagged Stock for Quotation</h2><p>Pick one or more tags to insert directly into this quotation.</p></div><button type="button" onclick="this.closest(\'.retail-modal-backdrop\').remove()">×</button></header>'
    +'<div class="retail-modal-scroll rc-multitag-scroll">'
    +'<div class="rc-multitag-tools">'
    +'<input id="rcMultiTagSearch" placeholder="Search tag or product..." oninput="rcFilterMultiTags(this.value)">'
    +'<label><input type="checkbox" onchange="document.querySelectorAll(\'.rc-multitag-cb\').forEach(cb=>{if(cb.closest(\'tr\').style.display!==\'none\')cb.checked=this.checked})"> Select shown</label>'
    +'</div>'
    +'<table class="rc-multitag-table">'
    +'<thead><tr style="background:#f4f1ea;text-align:left"><th style="padding:6px"></th><th style="padding:6px">Tag</th><th style="padding:6px">Product</th><th style="padding:6px">Metal</th><th style="padding:6px">Purity</th><th style="padding:6px">Gross g</th><th style="padding:6px">Net g</th><th style="padding:6px">Rate ₹/g</th><th style="padding:6px">Total ₹</th></tr></thead>'
    +'<tbody id="rcMultiTagRows">'
    +stock.map(t=>'<tr class="rc-mt-row" data-tag-search="'+esc((t.tagCode+' '+t.product+' '+(t.group||'')+' '+(t.huid||'')).toLowerCase())+'" style="border-bottom:1px solid #eee">'
      +'<td style="padding:6px"><input type="checkbox" class="rc-multitag-cb" value="'+esc(t.tagCode)+'"></td>'
      +'<td style="padding:6px;font-weight:600">'+esc(t.tagCode)+'</td>'
      +'<td style="padding:6px">'+esc(t.product)+'</td>'
      +'<td style="padding:6px">'+esc(t.metalType||'Gold')+'</td>'
      +'<td style="padding:6px">'+n(t.purity)+'%</td>'
      +'<td style="padding:6px">'+fmt(t.grossWeight)+'</td>'
      +'<td style="padding:6px">'+fmt(t.netWeight)+'</td>'
      +'<td style="padding:6px">₹'+rateMoney(t.rate)+'</td>'
      +'<td style="padding:6px;font-weight:600">₹'+rateMoney(t.totalAmount)+'</td>'
      +'</tr>').join('')
    +'</tbody></table>'
    +'</div>'
    +'<div class="retail-modal-actions" style="display:flex;justify-content:flex-end;gap:8px;padding:12px 16px">'
    +'<button type="button" onclick="this.closest(\'.retail-modal-backdrop\').remove()">Cancel</button>'
    +'<button type="button" class="primary" onclick="rcQuoteApplySelectedMultiTags()">＋ Add Selected to Quotation</button>'
    +'</div></section></div>';

  document.body.insertAdjacentHTML('beforeend', modalHtml);
};

window.rcFilterMultiTags = function(term){
  const q = term.toLowerCase().trim();
  document.querySelectorAll('#rcMultiTagRows tr.rc-mt-row').forEach(r=>{
    r.style.display = (!q || r.dataset.tagSearch.includes(q)) ? '' : 'none';
  });
};

window.rcQuoteApplySelectedMultiTags = function(){
  const cbs = [...document.querySelectorAll('.rc-multitag-cb:checked')];
  if(!cbs.length) return say('Select at least one tag to add.');
  const codes = new Set(cbs.map(cb=>String(cb.value||'').trim().toLowerCase()));
  const existingCodes = new Set(rcQuoteReadRows().map(x=>String(x.tagCode||'').trim().toLowerCase()).filter(Boolean));
  const tags = rcDocs('retail-tagging').filter(t => codes.has(String(t.tagCode||'').trim().toLowerCase()) && !existingCodes.has(String(t.tagCode||'').trim().toLowerCase()));
  if(!tags.length) return say('The selected tags are already in this quotation.');
  const existing = rcQuoteReadRows();
  let tbody = document.querySelector('#rcQuoteTable tbody');
  if(!tbody) return;

  if(existing.length === 1 && !existing[0].product && existing[0].grossWeight === 0){
    tbody.innerHTML = '';
  }

  tags.forEach(t => {
    const product = rcDocs('retail-product').find(p=>p.id===t.productId)||rcDocs('retail-product').find(p=>p.name===t.product);
    const purity = n(t.purity||product?.purity||92);
    const rate = n(t.rate)>0?n(t.rate):rcRateForMetal(t.metalType||product?.metalType||'Gold',purity,product?.rateType,product?.manualRate);
    tbody.insertAdjacentHTML('beforeend', rcQuoteItemRow(Object.assign({},t,{rate}), tbody.querySelectorAll('tr.rc-quote-row').length));
  });
  if(typeof window.glIconifyTableActions === 'function') window.glIconifyTableActions();

  document.getElementById('rcMultiTagModal')?.remove();
  rcRecalc();
  rcQuoteItemsCache = rcQuoteReadRows();
  document.querySelector('.rc-quote-items-panel')?.scrollIntoView({behavior:'smooth',block:'start'});
  say('Added ' + tags.length + ' item(s) to quotation.');
};

function rcQuoteForm(){
  const q = rcDocs('retail-estimate').find(x=>x.id===rcEstimateEdit),
        items = q?.items?.length ? q.items : (rcQuoteItemsCache.length ? rcQuoteItemsCache : [{}]),
        rates = n(db.rates.gold24)||0,
        inStockTags = rcDocs('retail-tagging').filter(t => typeof window.rvIsTagSellable === 'function' ? window.rvIsTagSellable(t) : (t.status || 'In stock') === 'In stock');

  const syncKey = rcEstimateEdit || '__new__';
  if(rcOldGoldSyncedQuoteId !== syncKey){
    rcOldGoldSyncedQuoteId = syncKey;
    rcOldGoldItems = rcNormalizeOldGoldItems(q);
    if(rcOldGoldItems.length > 0){
      const lastOg = rcOldGoldItems[rcOldGoldItems.length - 1];
      rcOldGoldEditId = lastOg.id;
      rcOldGoldFormLocked = false;
    } else {
      rcOldGoldEditId = '';
      rcOldGoldFormLocked = false;
    }
  }

  const products = rcDocs('retail-product'),
        activeOg = rcOldGoldEditId ? rcOldGoldItems.find(x => x.id === rcOldGoldEditId) : null,
        ogTypeVal = activeOg ? (activeOg.type || 'Old Gold') : (q?.exchangeType || 'Old Gold'),
        ogGrossVal = activeOg ? (activeOg.gross > 0 ? activeOg.gross : '') : '',
        ogLessTypeVal = activeOg ? (activeOg.lessType === 'percent' ? 'percent' : 'grams') : (q?.exchangeLessType === 'percent' ? 'percent' : 'grams'),
        ogLessVal = activeOg ? (activeOg.less > 0 ? activeOg.less : '') : '',
        ogNetVal = activeOg ? (n(activeOg.netWeight) > 0 ? Number(activeOg.netWeight).toFixed(3) : (n(activeOg.gross) > 0 ? Number(activeOg.gross).toFixed(3) : '')) : '',
        ogPureRateVal = activeOg && n(activeOg.pureRate) > 0 ? n(activeOg.pureRate) : (rcGetPureRateFromRateBook(ogTypeVal) || rates),
        ogTestingVal = activeOg ? (activeOg.testing || 91.6) : 91.6,
        ogRateCalc = ogPureRateVal > 0 ? rbRound(ogPureRateVal * ogTestingVal / 100) : 0,
        ogRateVal = activeOg && n(activeOg.rate) > 0 ? Number(activeOg.rate).toFixed(2) : (ogRateCalc > 0 ? ogRateCalc.toFixed(2) : ''),
        ogAmtVal = activeOg ? (activeOg.amount > 0 ? activeOg.amount.toFixed(2) : '') : '',
        ogRemarksVal = activeOg ? (activeOg.remarks ?? activeOg.product ?? '') : '',
        ogLockedAttr = rcOldGoldFormLocked ? ' readonly' : '',
        ogLockedClass = rcOldGoldFormLocked ? ' rc-og-input-locked' : '',
        oldGoldCredit = rbRound(rcOldGoldItems.reduce((s, x) => s + n(x.amount), 0)),
        hasOldGold = oldGoldCredit > 0 || rcOldGoldItems.length > 0;

  const activeOgIdx = rcOldGoldEditId ? (rcOldGoldItems.findIndex(x => x.id === rcOldGoldEditId) + 1) : 0;
  const activeOgTitle = activeOg ? ((activeOg.type || 'Old Gold') + (activeOg.remarks ? ' · ' + activeOg.remarks : '')) : 'Old Gold';
  const ogStatusClass = (rcOldGoldFormLocked && rcOldGoldEditId) ? 'saved' : (!rcOldGoldFormLocked && rcOldGoldEditId) ? 'editing' : 'entry';
  const ogStatusText = (rcOldGoldFormLocked && rcOldGoldEditId)
    ? ('✓ Item #' + activeOgIdx + ' Saved (' + esc(activeOgTitle) + ') — Click "Edit" to modify or "+ Add Item" for next item')
    : (!rcOldGoldFormLocked && rcOldGoldEditId)
      ? ('✎ Editing Item #' + activeOgIdx + ' (' + esc(activeOgTitle) + ') — Update fields & click "Save"')
      : ('🪙 Entering Old Gold Item #' + (rcOldGoldItems.length + 1) + (rcOldGoldItems.length > 0 ? ' (' + rcOldGoldItems.length + ' saved below)' : ''));

  const sysDef = typeof window.glGetSystemDefaults === 'function' ? window.glGetSystemDefaults() : {};
  if (!q && !window._glEstModeUserPicked && ['tag','manual','multi'].includes(sysDef.defaultEstMode)) {
    rcQuoteMode = sysDef.defaultEstMode;
  }
  const quoteGstRaw = typeof pdfConfig === 'function' ? pdfConfig('retail').gst : {enabled:false,rate:3};
  const defaultEstGstOn = quoteGstRaw?.estimateEnabled !== undefined ? !!quoteGstRaw.estimateEnabled : !!quoteGstRaw?.enabled;
  const quoteGstDefaults = { enabled: defaultEstGstOn, rate: n(quoteGstRaw?.rate) || 3 };
  const quoteRoundMode = q?.roundMode || sysDef.defaultRoundMode || 'none';
  const defPayMethod = sysDef.defaultPaymentMethod || 'Cash';
  const quoteDiscount = n(q?.discount||0),
        quoteGstOn = q?.gstEnabled !== undefined ? !!q.gstEnabled : !!quoteGstDefaults.enabled,
        quoteGstRate = n(q?.gstRate !== undefined ? q.gstRate : quoteGstDefaults.rate) || 3,
        quoteQReturnItems = Array.isArray(q?.quotationReturnItems) ? q.quotationReturnItems : [],
        quoteQReturnAmt = n(q?.quotationReturnAmount) || rbRound(quoteQReturnItems.reduce((s,x)=>s+n(x.amount),0)),
        quoteSalesReturnAmt = n(q?.salesReturnAmount) || rbRound((q?.salesReturnItems||[]).reduce((s,x)=>s+n(x.amount),0)),
        quoteTotalReturnAmt = rbRound(quoteQReturnAmt + quoteSalesReturnAmt),
        quoteChitId = q?.chitMappingId || '',
        quoteConsiderChit = q?.considerChitWeight,
        quoteChitBonus = q?.chitBonus,
        quoteChitDeduction = q?.chitDeduction,
        initBill = rbBillCalc(items, {
          discountValue: quoteDiscount,
          discountMode: 'amount',
          roundMode: quoteRoundMode,
          gstEnabled: quoteGstOn,
          gstRate: quoteGstRate,
          exchangeAmount: oldGoldCredit,
          salesReturnAmount: quoteTotalReturnAmt,
          chitMappingId: quoteChitId,
          considerChitWeight: quoteConsiderChit,
          chitBonus: quoteChitBonus,
          chitDeduction: quoteChitDeduction,
          collectedAmount: n(q?.collectedAmount||0)
        }),
        quoteSubtotal = rbRound(initBill.rows.reduce((sum,row)=>sum+n(row.rawSubtotal ?? row.subtotal),0)),
        quoteTaxable = initBill.taxableValue,
        quoteGst = initBill.gstAmount,
        quotePurchaseValue = initBill.saleWithGST,
        quoteFinalVal = initBill.amount;

  let collections = [];
  if(Array.isArray(q?.collections) && q.collections.length > 0){
    collections = q.collections;
  } else if(n(q?.collectedAmount) > 0){
    collections = [{ method: q?.collectedMethod || defPayMethod, amount: q.collectedAmount, reference: q?.collectedReference || '' }];
  } else {
    collections = [{ method: defPayMethod, amount: '', reference: '' }];
  }

  const initCust = q?.customerId ? db.customers.find(c => c.id === q.customerId) : null;
  const initCustLabel = initCust ? [initCust.name, initCust.mobile || initCust.phone || initCust.alternatePhone, initCust.city].filter(Boolean).join(' · ') : '';

  const _estTabKey = window.rcQuoteActiveTabId || 'default';
  window.__glEstDraftDocNos = window.__glEstDraftDocNos || {};
  if(!q && !window.__glEstDraftDocNos[_estTabKey]){
    window.__glEstDraftDocNos[_estTabKey] = (typeof window.glNextDocNo === 'function' ? window.glNextDocNo('estimate', 'Q-') : 'Q-1000') + (window.rcQuoteTabs?.length > 1 ? ('-T' + window.rcQuoteTabs.length) : '');
  }
  const stableDraftDocNo = q?.documentNo || window.__glEstDraftDocNos[_estTabKey] || (typeof window.glNextDocNo === 'function' ? window.glNextDocNo('estimate', 'Q-') : 'Q-1000');

  const openOrders = rcDocs('retail-order').filter(o => o && o.status !== 'Cancel');
  const activeRateLock = q?.orderRateLock || window.__rcDraftOrderRateLock || null;
  const initOrderIdVal = q?.sourceOrderId || activeRateLock?.orderId || '';
  const initOrderNoVal = q?.sourceOrderNo || activeRateLock?.orderNo || '';
  const ordersDropItems = openOrders.slice(0, 120).map(o => {
    const oc = (db.customers || []).find(c => c.id === o.customerId);
    const isPur = typeof window.rcoIsOrderPurchased === 'function' ? window.rcoIsOrderPurchased(o) : (o.items || []).some(it => it && it.purchased);
    const searchHay = [o.orderNo, oc?.name, oc?.phone, oc?.mobile].filter(Boolean).join(' ').toLowerCase();
    const isSel = initOrderNoVal && String(initOrderNoVal) === String(o.orderNo || '');
    return '<button type="button" class="rc-ord-drop-item" data-ord-hay="' + esc(searchHay) + '" onclick="document.getElementById(\'rcEstOrderDropDrawer\')?.classList.add(\'hidden\');rcLoadOrderIntoEstimate(\'' + esc(o.orderNo || '') + '\')" style="display:flex;justify-content:space-between;align-items:center;gap:6px;width:100%;padding:6px 8px;border:0;border-bottom:1px solid #e2e8f0;background:' + (isSel ? '#dcfce7' : '#fff') + ';text-align:left;cursor:pointer;font-size:11.5px;color:#0f172a">'
      + '<span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"><b style="color:#0f4c32">' + esc(o.orderNo || '') + '</b>' + (oc?.name ? ' · ' + esc(oc.name) : '') + '</span>'
      + '<span style="display:inline-flex;align-items:center;gap:4px;flex-shrink:0;font-size:10px;font-weight:800">'
        + (n(o.paidAmount) > 0 ? '<span style="color:#475569">Adv ' + rateMoney(o.paidAmount) + '</span>' : '')
        + (isPur ? '<span style="padding:1px 5px;border-radius:999px;background:#dcfce7;color:#166534">✅ Pur</span>' : '<span style="padding:1px 5px;border-radius:999px;background:#fef3c7;color:#92400e">⏳ Pend</span>')
      + '</span></button>';
  }).join('');

  return '<form id="rcEstimateForm" class="rc-form rc-est-v2c" oninput="rcRecalc()" onchange="rcRecalc()" onsubmit="rcSaveEstimate(event)">'
    +'<input type="hidden" name="id" value="'+esc(q?.id||'')+'">'
    +'<input type="hidden" name="sourceOrderId" value="'+esc(initOrderIdVal)+'">'
    +'<input type="hidden" name="sourceOrderNo" value="'+esc(initOrderNoVal)+'">'
    +'<input type="hidden" name="orderRateLockJson" value="'+esc(activeRateLock ? JSON.stringify(activeRateLock) : '')+'">'
    +'<input type="hidden" name="salesReturnItemsJson" value="'+esc(JSON.stringify(q?.salesReturnItems||[]))+'">'
    +'<input type="hidden" name="quotationReturnItemsJson" value="'+esc(JSON.stringify(quoteQReturnItems))+'">'
    +'<div id="rcEstSplitHost" class="rc-split-host">'
    +'<div class="rc-split-left">'
    +'<div class="rc-v2c-shell-card">'
    +(typeof rcQuoteTabsBarMarkup === 'function' ? rcQuoteTabsBarMarkup(q) : '')
    +'<div class="rc-acc-head" onclick="rcToggleEstAcc(\'rcAccCust\')"><span><i class="rc-acc-step">Step 1</i>Customer &amp; Quotation Details</span><span id="rcAccCust_caret" class="rc-acc-caret">▾</span></div>'
    +'<div id="rcAccCust" class="rc-acc-body rc-v2c-acc-cust">'
    +'<div class="rc-v2c-cust-row">'
    +'<div class="rc-v2c-cust-combo">'
    +'<input type="hidden" name="customerId" value="'+esc(q?.customerId||'')+'">'
    +'<input id="rcQuoteCustInput" name="customerSearch" type="search" autocomplete="off" value="'+esc(initCustLabel)+'" placeholder="Type customer name or mobile *" aria-label="Type customer name or mobile" oninput="rcQuoteCustSearchInput(this)" onfocus="rcQuoteCustSearchInput(this)" onkeydown="rcQuoteCustSearchKey(event)">'
    +'<div id="rcQuoteCustMatches" class="rc-v2c-cust-matches" hidden role="listbox" aria-label="Matching customers"></div>'
    +'</div>'
    +'<div class="rc-v2c-cust-acts gl-icon-act-bar">'
    +'<button type="button" class="gl-icon-act primary" data-gl-ico="plus" onclick="rbOpenCustomerAdd()" title="Add New Customer" aria-label="Add New Customer">＋</button>'
    +'<button type="button" id="rcEstOrderIconBtn" class="gl-icon-act'+(initOrderNoVal?' primary':'')+'" onclick="rcToggleEstOrderDrop()" title="'+(initOrderNoVal?('Order Linked: '+esc(initOrderNoVal)+' — Click to change'):'Load Order ID')+'" aria-label="Load Order ID" style="'+(initOrderNoVal?'background:#0f4c32;color:#fff;border-color:#d4af37':'border-color:#059669;color:#0f4c32')+'">📋</button>'
    +((typeof window.glCanAccessWhatsApp === 'function' && window.glCanAccessWhatsApp()) ? '<button type="button" id="rcEstCustWaBtn" class="gl-icon-act wa" data-gl-ico="wa" data-gl-wa-feature="1" onclick="rcQuoteCustomerWaClick()" title="WhatsApp Customer / Verify 4-Digit Mobile" aria-label="WhatsApp Customer">💬</button>' : '')
    +'<button type="button" class="gl-icon-act" data-gl-ico="note" onclick="document.getElementById(\'rcV2cMetaDrawer\')?.classList.toggle(\'hidden\')" title="Quotation No, Date, Valid Until &amp; 24K Rate" aria-label="More Details">📝</button>'
    +'</div>'
    +'</div>'
    +'<div id="rcEstOrderDropDrawer" class="hidden" style="margin-top:5px;border-radius:9px;border:1.5px solid #059669;background:#f0fdf4;overflow:hidden;box-shadow:0 6px 18px rgba(15,76,50,.12)">'
    +'<div style="display:flex;flex-wrap:nowrap;gap:4px;align-items:center;padding:5px 6px;border-bottom:1px solid #bbf7d0">'
    +'<input id="rcEstOrderIdInput" type="search" value="'+esc(initOrderNoVal)+'" placeholder="Search Order ID or Customer…" oninput="rcFilterEstOrderDrop(this.value)" onkeydown="if(event.key===\'Enter\'){event.preventDefault();document.getElementById(\'rcEstOrderDropDrawer\')?.classList.add(\'hidden\');rcLoadOrderIntoEstimate(this.value)}" style="flex:1 1 0;min-width:0;min-height:28px;height:28px;padding:2px 7px;border-radius:6px;border:1px solid #059669;font-size:11.5px;font-weight:700;background:#fff">'
    +'<button type="button" onclick="document.getElementById(\'rcEstOrderDropDrawer\')?.classList.add(\'hidden\');rcLoadOrderIntoEstimate(document.getElementById(\'rcEstOrderIdInput\')?.value)" style="min-height:28px;height:28px;padding:0 8px;border-radius:6px;background:#0f4c32;color:#fff;border:1px solid #0f4c32;font-size:11px;font-weight:800;white-space:nowrap;flex-shrink:0;cursor:pointer">⚡ Load</button>'
    +(initOrderNoVal ? '<button type="button" onclick="rcClearOrderRateLock()" title="Detach Order" style="min-height:28px;height:28px;padding:0 7px;border-radius:6px;border:1px solid #dc2626;color:#b91c1c;background:#fff;font-size:11px;font-weight:800;flex-shrink:0;cursor:pointer">✕</button>' : '')
    +'</div>'
    +'<div id="rcEstOrderDropList" style="display:none;max-height:190px;overflow-y:auto;background:#fff">'+(ordersDropItems || '')+'</div>'
    +'</div>'
    +(typeof window.rcRenderOrderRateLockPanel === 'function' ? window.rcRenderOrderRateLockPanel(activeRateLock) : '')
    +'<div id="rcV2cMetaDrawer" class="rc-quote-meta-grid rc-v2c-meta-drawer hidden">'
    +'<div class="rc-quote-meta-card">'
    +'<label class="rc-quote-meta-lbl">Quotation No</label>'
    +'<input name="documentNo" maxlength="60" value="'+esc(stableDraftDocNo)+'" placeholder="Auto generated">'
    +'</div>'
    +'<div class="rc-quote-meta-card">'
    +'<label class="rc-quote-meta-lbl">Date &amp; Time *</label>'
    +'<input required name="when" type="datetime-local" value="'+esc(q?.when||rbNow())+'">'
    +'</div>'
    +'<div class="rc-quote-meta-card">'
    +'<label class="rc-quote-meta-lbl">Valid Until</label>'
    +'<input name="validUntil" type="date" value="'+esc(q?.validUntil||new Date(Date.now()+86400000*2).toISOString().slice(0,10))+'">'
    +'</div>'
    +'<div class="rc-quote-meta-card rc-quote-rate-card">'
    +'<label class="rc-quote-meta-lbl">24K Base ₹/g</label>'
    +'<input name="goldRate" type="number" min="0" step=".01" required value="'+(q?.goldRate??rates)+'" oninput="rcBaseGoldRateChanged(this)">'
    +'</div>'
    +'<div class="rc-quote-meta-card rc-quote-card-span">'
    +'<label class="rc-quote-meta-lbl">Sales Rep / Reference</label>'
    +'<input name="reference" value="'+esc(q?.reference||'')+'" placeholder="Sales rep / notes">'
    +'</div>'
    +'</div>'
    +'</div>'

    +'<div class="rc-acc-head" onclick="rcToggleEstAcc(\'rcAccItems\')"><span><i class="rc-acc-step">Step 2</i>Items &amp; Entry Mode · <span id="rcQuoteItemCount">'+items.reduce((s,r)=>s+Math.max(1,n(r.pieces)),0)+' pcs</span> (<b id="rcAccItemsTotal">'+rateMoney(quoteSubtotal)+'</b>)</span><span id="rcAccItems_caret" class="rc-acc-caret">▾</span></div>'
    +'<div id="rcAccItems" class="rc-acc-body">'
    +'<div class="rc-v2c-mode-strip">'
    +'<div class="rc-quote-mode-head rc-v2c-mode-head">'
    +'<div class="rc-quote-mode-tabs rc-switch-pill-track" role="tablist" aria-label="Item entry mode">'
    +'<button type="button" class="rc-quote-mode-btn '+(rcQuoteMode==='tag'?'active':'')+'" onclick="rcSetQuoteMode(\'tag\')" role="tab" aria-selected="'+(rcQuoteMode==='tag')+'"><svg class="rc-mode-svg" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2H2v10l9.29 9.29a1 1 0 0 0 1.41 0l6.59-6.59a1 1 0 0 0 0-1.41L12 2Z"/><circle cx="7" cy="7" r="1.5" fill="currentColor"/></svg><span>Tag</span></button>'
    +'<button type="button" class="rc-quote-mode-btn '+(rcQuoteMode==='manual'?'active':'')+'" onclick="rcSetQuoteMode(\'manual\')" role="tab" aria-selected="'+(rcQuoteMode==='manual')+'"><svg class="rc-mode-svg" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg><span>Manual</span></button>'
    +'<button type="button" class="rc-quote-mode-btn '+(rcQuoteMode==='multi'?'active':'')+'" onclick="rcSetQuoteMode(\'multi\')" role="tab" aria-selected="'+(rcQuoteMode==='multi')+'"><svg class="rc-mode-svg" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 2 9 4.5-9 4.5-9-4.5L12 2Z"/><path d="m3 12 9 4.5 9-4.5"/><path d="m3 17.5 9 4.5 9-4.5"/></svg><span>Multi</span></button>'
    +'</div>'
    +'<div class="rc-v2c-mode-acts gl-icon-act-bar">'
    +'<button type="button" class="gl-icon-act" data-gl-ico="scan" onclick="openQrScannerForQuote()" title="Scan QR / Barcode" aria-label="Scan QR"><svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M2 4a2 2 0 0 1 2-2h4v2H4v4H2V4zm14-2h4a2 2 0 0 1 2 2v4h-2V4h-4V2zM2 16h2v4h4v2H4a2 2 0 0 1-2-2v-4zm18 4h-4v2h4a2 2 0 0 0 2-2v-4h-2v4zM5 8h4v4H5V8zm8 0h4v4h-4V8zm-8 6h4v4H5v-4zm8 0h4v4h-4v-4z"/></svg></button>'
    +'<button type="button" class="gl-icon-act primary" data-gl-ico="plus" onclick="rcQuoteAddRow({})" title="Add Blank Row" aria-label="Add Blank Row">＋</button>'
    +'</div>'
    +'</div>'
    +'<div id="rcQuoteModePanel" class="rc-v2c-mode-panel">'
    +rcQuoteModeBodyMarkup(rcQuoteMode, inStockTags)
    +'</div>'
    +'</div>'

    // Flush Items Table (compact desktop rows, 2C+ compact micro-cards on mobile)
    +'<div class="rb-item-scroll rc-quote-table-wrap">'
    +'<table id="rcQuoteTable" class="rc-quote-table">'
    +'<colgroup>'
    +'<col class="rc-col-idx"><col class="rc-col-tag"><col class="rc-col-prod"><col class="rc-col-metal"><col class="rc-col-pur">'
    +'<col class="rc-col-grs"><col class="rc-col-stn"><col class="rc-col-stnamt"><col class="rc-col-net">'
    +'<col class="rc-col-wst"><col class="rc-col-mc"><col class="rc-col-rate"><col class="rc-col-tax"><col class="rc-col-amt"><col class="rc-col-del">'
    +'</colgroup>'
    +'<thead>'
    +'<tr style="background:var(--erp-soft,#f4f1ea);text-align:left">'
    +'<th>#</th>'
    +'<th>Tag</th>'
    +'<th>Product</th>'
    +'<th>Metal</th>'
    +'<th>Pur</th>'
    +'<th>Grs g</th>'
    +'<th>Stn g</th>'
    +'<th>Stn ₹</th>'
    +'<th>Net g</th>'
    +'<th>Wst</th>'
    +'<th>MC ₹</th>'
    +'<th>Rate ₹</th>'
    +'<th>Tax</th>'
    +'<th>Amount ₹</th>'
    +'<th></th>'
    +'</tr>'
    +'</thead>'
    +'<tbody>'
    +items.map((x, idx) => rcQuoteItemRow(Object.assign({}, x, { _displaySubtotal: initBill.rows[idx]?.rawSubtotal ?? initBill.rows[idx]?.subtotal }), idx)).join('')
    +'</tbody>'
    +'</table>'
    +'</div>'
    // Switch Pill Compact 2-Box Left-Right Summary Ribbon (Gross/Stone/Net on Left Box | Items Subtotal on Right Box)
    +'<div class="rc-v2c-2box-totals" aria-label="Items Weight and Subtotal Summary">'
    +'<div class="rc-2box-card rc-2box-left">'
    +'<span class="rc-2box-stat"><small>Gross</small><b id="rcQuoteTotalGross">0.000 g</b></span>'
    +'<span class="rc-2box-sep" aria-hidden="true">·</span>'
    +'<span class="rc-2box-stat"><small>Stn</small><b id="rcQuoteTotalStone">0.000 g</b></span>'
    +'<span class="rc-2box-sep" aria-hidden="true">·</span>'
    +'<span class="rc-2box-stat rc-2box-net"><small>Net</small><b id="rcQuoteTotalNet">0.000 g</b></span>'
    +'</div>'
    +'<div class="rc-2box-card rc-2box-right">'
    +'<span class="rc-2box-sub-lbl">Items (<span id="rc2BoxItemCount">'+items.length+'</span>)</span>'
    +'<b id="rcQuoteTotalItemsVal" class="rc-2box-sub-val">'+rateMoney(quoteSubtotal)+'</b>'
    +'</div>'
    +'</div>'
    +'<datalist id="rcQuoteProdList">'+products.map(p=>'<option value="'+esc(p.name)+'">').join('')+'</datalist>'
    +'</div>'
    +'</div>'
    +'</div>'
    +'<div id="rcEstSplitBar" class="rc-split-bar" title="Drag left or right to resize" aria-label="Resize panels"><i></i><i></i><i></i><i></i><i></i></div>'
    +'<div class="rc-split-right">'
    +'<div class="rc-v2c-shell-card">'
    +'<div class="rc-acc-head" onclick="rcToggleEstAcc(\'rcAccPay\')"><span><i class="rc-acc-step">Step 3</i>Old Gold, Return, Chit, Paid &amp; Discount</span><span id="rcAccPay_caret" class="rc-acc-caret">▾</span></div>'
    +'<div id="rcAccPay" class="rc-acc-body rc-v2c-acc-pay rc-pos-strip-container">'
    +'<input type="hidden" name="collectedAmount" id="rcHiddenCollectedAmount" value="'+(q?.collectedAmount||0)+'">'
    +'<input type="hidden" name="collectedMethod" id="rcHiddenCollectedMethod" value="'+esc(q?.collectedMethod||defPayMethod)+'">'
    +'<input type="hidden" name="collectedReference" id="rcHiddenCollectedReference" value="'+esc(q?.collectedReference||'')+'">'

    // Clean Single-Row Adjustment Pills Strip (GST ON/OFF lives cleanly inside the GST Totals Card below; Default GST lives in Settings -> Defaults)
    +'<div class="rc-pos-pills-bar">'
    +'<button type="button" id="rcPill_oldgold" class="rc-pos-pill '+(hasOldGold?'has-value':'')+'" onclick="rcTogglePosDrawer(\'oldgold\')">'+(oldGoldCredit>0?'🪙 Old ('+rateMoney(oldGoldCredit)+') ▾':'🪙 Old ▾')+'</button>'
    +'<button type="button" id="rcPill_qreturn" class="rc-pos-pill '+(quoteTotalReturnAmt>0?'has-value':'')+'" onclick="rcTogglePosDrawer(\'qreturn\')">'+(quoteTotalReturnAmt>0?'↩ Q.Return (−'+rateMoney(quoteTotalReturnAmt)+') ▾':'↩ Q.Return ▾')+'</button>'
    +'<button type="button" id="rcPill_chit" class="rc-pos-pill '+(q?.chitMappingId?'has-value':'')+'" onclick="rcTogglePosDrawer(\'chit\')">'+(q?.chitMappingId?'💎 Chit (−'+rateMoney(initBill.chitAmount||0)+') ▾':'💎 Chit ▾')+'</button>'
    +'<button type="button" id="rcPill_advance" class="rc-pos-pill '+((q?.collectedAmount||0)>0?'has-value active':'')+'" onclick="rcTogglePosDrawer(\'advance\')">'+((q?.collectedAmount||0)>0?'💰 Paid ('+rateMoney(q.collectedAmount)+') ▾':'💰 Paid ▾')+'</button>'
    +'<button type="button" id="rcPill_discount" class="rc-pos-pill '+(q?.discount>0?'has-value':'')+'" onclick="rcTogglePosDrawer(\'discount\')">'+(q?.discount>0?'🏷️ Disc ('+rateMoney(q.discount)+') ▾':'🏷️ Disc ▾')+'</button>'
    +'</div>'

    // Collapsible Drawers (1 active at a time)
    +'<div class="rc-pos-drawers-wrap">'
    +'<div id="rcPosDrawer_discount" class="rc-adj-card rc-adj-discount-card rc-pos-drawer">'
    +'<div class="rc-v2c-disc-grid">'
    +'<label class="rc-adj-label">Discount ₹<input name="discount" class="rc-adj-input" type="number" min="0" step=".01" placeholder="0.00" value="'+(q?.discount||'')+'" oninput="rcRecalc()"></label>'
    +'<label class="rc-adj-label">Round off<select name="roundMode" class="rc-adj-input" onchange="rcRecalc()" aria-label="Round payable to whole rupees">'+rcModeOptions([['none','No round off'],['up','Round up'],['down','Round down']],quoteRoundMode)+'</select></label>'
    +'</div>'
    +'<div class="rc-v2c-disc-foot">'
    +'<span>Remaining <b id="rcDiscountRemaining" aria-live="polite">—</b> <button type="button" id="rcUseRemainingDiscount" disabled onclick="rcApplyRemainingDiscount()">Use remaining</button></span>'
    +'<button type="button" class="gl-icon-act danger" data-gl-ico="close" onclick="rcTogglePosDrawer(\'discount\')" title="Save &amp; Close Discount" aria-label="Close Discount">✕</button>'
    +'</div>'
    +'</div>'
    +'<input name="gstRate" type="hidden" value="'+quoteGstRate+'">'

    // Quotation Return Drawer (Zero-Typing Visual Picker + JewelGrow GST Return Model)
    +'<div id="rcPosDrawer_qreturn" class="rc-adj-card rc-qret-drawer rc-pos-drawer">'
    +'<div class="rc-pos-drawer-head">'
    +'<div class="rc-qret-head-left"><span class="rc-adj-card-title">↩ Quotation Return</span> <span class="rc-old-gold-credit-pill"><b id="rcQRetHeaderAmt">'+(quoteTotalReturnAmt>0?'− '+rateMoney(quoteTotalReturnAmt):rateMoney(0))+'</b></span></div>'
    +'<button type="button" class="gl-icon-act danger" data-gl-ico="close" onclick="rcTogglePosDrawer(\'qreturn\')" title="Close Quotation Return" aria-label="Close Quotation Return">✕</button>'
    +'</div>'
    +'<div class="rc-qret-lookup-row" oninput="event.stopPropagation()" onchange="event.stopPropagation()">'
    +'<input id="rcQRetSearchNo" type="search" autocomplete="off" placeholder="Search customer, mobile, item, tag or Quote #" aria-label="Filter previous quotations without typing Quote No" oninput="rcQRetFilterQuotes(this.value)" onkeydown="if(event.key===\'Enter\'){event.preventDefault();event.stopPropagation();rcQRetLookupByNo(this.value);}">'
    +'<button type="button" id="rcQRetScanBtn" class="gl-scan-btn rc-qret-scan-btn" onclick="rcQRetScanTagOrQuote()" title="Scan Tag / Quote QR" aria-label="Scan Tag or Quote QR">'+(window.glScanIconSvg||'<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M2 4a2 2 0 0 1 2-2h4v2H4v4H2V4zm14-2h4a2 2 0 0 1 2 2v4h-2V4h-4V2zM2 16h2v4h4v2H4a2 2 0 0 1-2-2v-4zm18 4h-4v2h4a2 2 0 0 0 2-2v-4h-2v4zM5 8h4v4H5V8zm8 0h4v4h-4V8zm-6 6h4v4H7v-4zm6-2h4v1h-4v-1zm0 3h2v1h-2v-1z"/></svg>')+'</button>'
    +'<button type="button" class="rc-qret-load-btn" onclick="rcQRetLookupByNo(document.getElementById(\'rcQRetSearchNo\')?.value)">🔍 Find</button>'
    +'</div>'
    +'<div id="rcQRetFilterTabs" class="rc-qret-filter-tabs" oninput="event.stopPropagation()" onchange="event.stopPropagation()"></div>'
    +'<div id="rcQRetMatchesList" class="rc-qret-matches-list" oninput="event.stopPropagation()" onchange="event.stopPropagation()"></div>'
    +'<div class="rc-qret-select-row" oninput="event.stopPropagation()" onchange="event.stopPropagation()">'
    +'<select id="rcQRetSelectQuote" aria-label="Select previous quotation" onchange="rcQRetSelectChanged(this.value)">'+rcQRetQuoteOptions(q?.id||'')+'</select>'
    +'</div>'
    +'<div id="rcQRetSourceItems" class="rc-qret-source-items" oninput="event.stopPropagation()" onchange="event.stopPropagation()"></div>'
    +'<div id="rcQRetAppliedList" class="rc-qret-applied-list">'+rcRenderQRetAppliedMarkup(quoteQReturnItems, q?.salesReturnItems||[])+'</div>'
    +'</div>'

    // Chit Drawer (inline right inside Section 3!)
    +'<div id="rcPosDrawer_chit" class="rc-adj-card rc-pos-drawer">'
    +'<div class="rc-pos-drawer-head">'
    +'<span class="rc-adj-card-title">💎 Customer Chit Plan</span>'
    +'<button type="button" class="gl-icon-act danger" data-gl-ico="close" onclick="rcTogglePosDrawer(\'chit\')" title="Save &amp; Close Chit" aria-label="Close Chit">✕</button>'
    +'</div>'
    +'<div class="rc-v2c-chit-pick">'+rcChitSelect(q?.customerId||'', quoteChitId, 'chitMappingId', 'rcEstChitChanged(this)')+'</div>'
    +'<div id="rcEstChitBox" class="rc-est-chit-box">'+rcChitDetailsMarkup(quoteChitId, { considerChitWeight: quoteConsiderChit, bonus: quoteChitBonus, deduction: quoteChitDeduction }, 'est', initBill)+'</div>'
    +'</div>'

    // Old Gold Exchange Drawer (Compact 2C+ amber drawer, single-line header icons)
    +'<div id="rcPosDrawer_oldgold" class="rc-old-gold-wrap rc-pos-drawer '+(hasOldGold?'has-old-gold':'')+'">'
    +'<div id="rcOldGoldDropdown" class="rc-old-gold-dropdown">'
    +'<div class="rc-old-gold-dropdown-head">'
    +'<div class="rc-og-head-meta"><span class="rc-og-head-title">Old Exchange</span> <span class="rc-old-gold-credit-pill"><b id="rcOldGoldCreditSummary">'+rateMoney(oldGoldCredit)+'</b></span><b id="rcOldGoldBadge" class="rc-old-gold-badge" hidden>'+rateMoney(oldGoldCredit)+'</b></div>'
    +'<div class="rc-og-actions-bar gl-icon-act-bar">'
    +'<button type="button" id="rcOgSaveBtn" class="gl-icon-act primary rc-og-btn rc-og-btn-save" data-gl-ico="save" onclick="rcOldGoldSaveItem(true)" title="Save &amp; Close Old Exchange" aria-label="Save Old Exchange">💾</button>'
    +'<button type="button" id="rcOgEditBtn" class="gl-icon-act rc-og-btn rc-og-btn-edit" data-gl-ico="edit" onclick="rcOldGoldEditTrigger()" title="Edit Old Exchange" aria-label="Edit Old Exchange">✎</button>'
    +'<button type="button" id="rcOgAddItemBtn" class="gl-icon-act primary rc-og-btn rc-og-btn-add" data-gl-ico="plus" onclick="rcOldGoldAddItem()" title="Add Another Old Exchange Item" aria-label="Add Old Exchange Item">＋</button>'
    +'<button type="button" id="rcOgClearBtn" class="gl-icon-act rc-og-btn rc-og-btn-clear" data-gl-ico="reset" onclick="rcOldGoldClearForm()" title="Clear Old Exchange Form" aria-label="Clear Old Exchange">↺</button>'
    +'<button type="button" class="gl-icon-act danger" data-gl-ico="close" onclick="rcCloseOldGoldDrawer()" title="Save &amp; Close Old Exchange" aria-label="Close Old Exchange">✕</button>'
    +'</div>'
    +'</div>'
    +'<div class="rc-grid rc-old-gold-fields-grid">'
    +'<div class="rc-og-field rc-og-type" style="margin:0">'
    +'<div class="rc-og-label-row"><span class="rc-og-label-text">Type</span><button type="button" class="rc-og-new-type-btn" onclick="rcOldGoldCreateNewType()" title="Create New Type">＋ New</button></div>'
    +'<select name="exchangeType" class="rc-og-input'+ogLockedClass+'" onchange="rcOldGoldTypeChanged(this)">'+rcOldGoldTypeOptions(ogTypeVal)+'</select>'
    +'</div>'
    +'<label class="rc-og-field rc-og-weight" style="margin:0"><span class="rc-og-label-text">Weight (g)</span><input name="exchangeGross" class="rc-og-input'+ogLockedClass+'"'+ogLockedAttr+' type="number" min="0" step=".001" placeholder="0.000" value="'+ogGrossVal+'" oninput="rcOldGoldFieldChanged()"></label>'
    +'<label class="rc-og-field rc-og-less-type" style="margin:0"><span class="rc-og-label-text">Less Type</span><select name="exchangeLessType" class="rc-og-input'+ogLockedClass+'" onchange="rcOldGoldFieldChanged()"><option value="grams" '+(ogLessTypeVal==='grams'?'selected':'')+'>g</option><option value="percent" '+(ogLessTypeVal==='percent'?'selected':'')+'>%</option></select></label>'
    +'<label class="rc-og-field rc-og-less" style="margin:0"><span class="rc-og-label-text" id="rcOgLessLabel">Less ('+(ogLessTypeVal==='percent'?'%':'g')+')</span><input name="exchangeLess" class="rc-og-input'+ogLockedClass+'"'+ogLockedAttr+' type="number" min="0" step=".001" placeholder="0.000" value="'+ogLessVal+'" oninput="rcOldGoldFieldChanged()"></label>'
    +'<label class="rc-og-field rc-og-net" style="margin:0"><span class="rc-og-label-text">Net Wt</span><input name="exchangeNet" class="rc-og-input rc-og-computed" readonly type="number" step=".001" placeholder="0.000" value="'+ogNetVal+'" tabindex="-1"></label>'
    +'<label class="rc-og-field rc-og-purerate" style="margin:0"><div class="rc-og-label-row"><span class="rc-og-label-text">Pure ₹/g</span>'+(function(){const src=(typeof pdfConfig==='function'?pdfConfig('retail').oldGoldRateSource:'both')||'both';const tDef=rcGetOldGoldTypeDefs().find(d=>d.name.toLowerCase()===String(ogTypeVal||'Old Gold').toLowerCase());const defMode=tDef?.rateSource==='cashRate'?'cashRate':'rateBook';if(src==='both')return '<select name="exchangePureSource" class="rc-og-ratebook-tag" onchange="rcOldGoldPureSourceChanged(this)"><option value="rateBook"'+(defMode==='rateBook'?' selected':'')+'>Book</option><option value="cashRate"'+(defMode==='cashRate'?' selected':'')+'>Cash</option></select>';return '<small class="rc-og-ratebook-tag">'+(src==='cashRate'?'Cash':'Book')+'</small>';})()+'</div><input name="exchangePureRate" class="rc-og-input'+ogLockedClass+'"'+ogLockedAttr+' type="number" min="0" step=".01" placeholder="Rate Book" value="'+ogPureRateVal+'" oninput="rcOldGoldFieldChanged(\'pure\')"></label>'
    +'<label class="rc-og-field rc-og-touch" style="margin:0"><span class="rc-og-label-text">Touch %</span><input name="exchangeTesting" class="rc-og-input'+ogLockedClass+'"'+ogLockedAttr+' type="number" min="1" max="100" step=".01" placeholder="91.6" value="'+ogTestingVal+'" oninput="rcOldGoldFieldChanged(\'touch\')"></label>'
    +'<label class="rc-og-field rc-og-rate" style="margin:0"><span class="rc-og-label-text">Rate</span><input name="exchangeRate" class="rc-og-input'+ogLockedClass+'"'+ogLockedAttr+' type="number" min="0" step=".01" placeholder="0.00" value="'+ogRateVal+'" oninput="rcOldGoldRateManualChanged()"></label>'
    +'<label class="rc-og-field rc-og-amount" style="margin:0"><span class="rc-og-label-text">Amount ₹</span><input name="exchangeAmount" id="rcExchangeAmountInput" class="rc-og-input'+ogLockedClass+'"'+ogLockedAttr+' type="number" min="0" step=".01" placeholder="0.00" value="'+ogAmtVal+'" oninput="rcOldGoldAmountChanged()"></label>'
    +'<label class="rc-og-field rc-og-remarks" style="margin:0"><span class="rc-og-label-text">Remarks</span><input name="exchangeProduct" class="rc-og-input'+ogLockedClass+'"'+ogLockedAttr+' value="'+esc(ogRemarksVal)+'" placeholder="Ring, Chain..." oninput="rcRecalc()"></label>'
    +'</div>'
    +'<div id="rcOldGoldItemsList" class="rc-og-items-list">'+rcRenderOldGoldItemsMarkup()+'</div>'
    +'</div>'
    +'</div>'

    // Payment Received Drawer
    +'<div id="rcPosDrawer_advance" class="rc-advance-collection-card rc-pos-payment-card rc-pos-drawer '+((q?.collectedAmount||0)>0?'rc-drawer-open':'')+'">'
    +'<div class="rc-advance-card-head rc-pos-payment-head">'
    +'<div class="rc-pos-head-left">'
    +'<span class="rc-pos-payment-title">Payment Received (<b id="rcCollectionsTotal">'+rateMoney(q?.collectedAmount||0)+'</b>)</span>'
    +'<b id="rcPosNetTotal" hidden>'+rateMoney(quoteFinalVal)+'</b>'
    +'</div>'
    +'<div class="gl-icon-act-bar">'
    +'<button type="button" class="gl-icon-act primary" data-gl-ico="plus" onclick="rcAddCollection()" title="Add Split Payment" aria-label="Add Split Payment">＋</button>'
    +'<button type="button" class="gl-icon-act primary" data-gl-ico="save" onclick="rcTogglePosDrawer(\'advance\')" title="Save Payment &amp; Close" aria-label="Save Payment">💾</button>'
    +'</div>'
    +'</div>'
    +'<div id="rcCashChangeDue" hidden aria-live="polite" class="rc-v2c-cash-change">Cash change to give <b>₹ 0.00</b></div>'
    +'<div class="rc-pos-labels-row">'
    +'<span>Collected (₹)</span><span>Method</span><span>Ref / Txn #</span><span></span>'
    +'</div>'
    +'<div id="rcCollectionsList" class="rc-collections-list rc-pos-collections-list">'
    +collections.map(c => rcCollectionRow(c)).join('')
    +'</div>'
    +'</div>'
    +'</div>'

    // Notes Strip
    +'<div class="rc-notes-wrap">'
    +'<input name="notes" class="rc-notes-input" type="text" placeholder="Quotation notes / terms..." value="'+esc(q?.notes||'')+'">'
    +'</div>'

    // Unified Totals Grid (exact confirmed sequence: Old Exchange -> Items Subtotal -> GST -> Purchase Value -> Discount -> Net Payable -> Collected -> Balance)
    +'<div class="rc-totals rc-v2c-totals">'
    +'<div><span class="rc-tk">Old Exchange</span><b id="rcOldGold" class="rc-tv-amber">'+(oldGoldCredit>0?'− '+rateMoney(oldGoldCredit):'₹ 0.00')+'</b></div>'
    +'<div><span class="rc-tk">Items Subtotal</span><b id="rcSubtotal">'+rateMoney(quoteSubtotal)+'</b></div>'
    +'<div id="rcGstTotalCard" class="rc-gst-total-card'+(quoteGstOn?' is-gst-on':'')+'"><div class="rc-gst-card-top"><span class="rc-tk">GST ('+quoteGstRate+'%)</span><label class="rc-gst-card-sw-wrap" onclick="event.stopPropagation()" title="Toggle GST ON / OFF"><input name="gstEnabled" class="rc-gst-card-sw" type="checkbox" role="switch" aria-label="Toggle GST ON or OFF" '+(quoteGstOn?'checked':'')+' onchange="rcRecalc()"><small id="rcGstCardState" class="rc-gst-card-state">'+(quoteGstOn?'ON':'OFF')+'</small></label></div><b id="rcGST" class="'+(quoteGstOn?'rc-tv-em':'')+'">'+rateMoney(quoteGst)+'</b></div>'
    +'<div><span class="rc-tk">Purchase Value</span><b id="rcPurchaseVal">'+rateMoney(quotePurchaseValue)+'</b></div>'
    +'<div><span class="rc-tk">Discount</span><b id="rcDiscount">'+rateMoney(quoteDiscount)+'</b></div>'
    +'<div id="rcSalesReturnWrap" class="'+(quoteTotalReturnAmt>0?'':'hidden')+'"><span id="rcSalesReturnLabel" class="rc-tk">'+(quoteQReturnAmt>0?(quoteSalesReturnAmt>0?'Return Credit':'Quotation Return'):'Sales Return')+'</span><b id="rcSalesReturnVal" class="rc-tv-teal">'+(quoteTotalReturnAmt>0?'− '+rateMoney(quoteTotalReturnAmt):'₹ 0.00')+'</b></div>'
    +'<div id="rcChitCreditWrap" class="'+(initBill.chitAmount>0||initBill.chitUsedWeight>0||n(initBill.chitTotalBenefit)!==0?'':'hidden')+'"><span class="rc-tk">Chit Less</span><b id="rcChitCredit" class="rc-tv-em">'+(initBill.chitAmount>0?'− '+rateMoney(initBill.chitAmount):'₹ 0.00')+'</b><small id="rcChitSavingsSub" class="rc-tk-sub" style="color:'+(n(initBill.chitTotalBenefit)<0?'#b45309':'#166534')+'">'+rcChitSavingsShortText(initBill)+'</small></div>'
    +'<div><span class="rc-tk">Net Payable</span><b id="rcFinal" class="rc-tv-em">'+rateMoney(quoteFinalVal)+'</b></div>'
    +'<div><span class="rc-tk">Collected Now</span><b id="rcCollected" class="rc-tv-em">'+rateMoney(q?.collectedAmount||0)+'</b></div>'
    +'<div id="rcCombinedColWrap" class="'+(quoteTotalReturnAmt>0?'':'hidden')+'"><span class="rc-tk">Total (Ret + Col)</span><b id="rcCombinedColVal" class="rc-tv-em">'+rateMoney(rbRound(quoteTotalReturnAmt + n(q?.collectedAmount||0)))+'</b></div>'
    +'<div id="rcBalanceTileWrap"><span id="rcBalanceLabel" class="rc-tk">'+( (quoteFinalVal - (q?.collectedAmount||0)) < 0 ? 'Excess / Credit' : 'Balance Due' )+'</span><b id="rcBalanceDue" class="'+( (quoteFinalVal - (q?.collectedAmount||0)) < 0 ? 'rc-tv-excess' : ((quoteFinalVal - (q?.collectedAmount||0)) === 0 && quoteFinalVal > 0 ? 'rc-tv-settled' : 'rc-tv-due') )+'">'+rateMoney(Math.abs(quoteFinalVal - (q?.collectedAmount||0)))+'</b></div>'
    +'</div>'

    // Excess / Change Return Box (auto-visible when Paid > Net Payable)
    +'<div id="rcExcessReturnBox" class="rc-excess-box '+((quoteFinalVal - (q?.collectedAmount||0)) < 0 ? '' : 'hidden')+'">'
    +'<div class="rc-excess-head"><span>↩ Excess / Change to Give Customer</span><b id="rcExcessReturnAmt">'+rateMoney(Math.max(0, (q?.collectedAmount||0) - quoteFinalVal))+'</b></div>'
    +'<div class="rc-excess-grid">'
    +'<label><span>Return Mode</span><select name="excessReturnMethod" onchange="rcRecalc()">'+['Cash','GPay / UPI','Bank Transfer','Keep as Advance'].map(m=>'<option value="'+esc(m)+'" '+((q?.excessReturnMethod||'Cash')===m?'selected':'')+'>'+esc(m)+'</option>').join('')+'</select></label>'
    +'<label><span>Return Ref / Note</span><input name="excessReturnReference" type="text" placeholder="e.g. GPay Txn # / Cash given" value="'+esc(q?.excessReturnReference||'')+'" oninput="rcRecalc()"></label>'
    +'</div>'
    +'<div id="rcExcessReturnNote" class="rc-excess-note"></div>'
    +'</div>'

    // Emerald Balance Due & Icon-Only Action Bar
    +'<div id="rcBalanceBox" class="rc-balance-box rc-v2c-net-bar rc-balance-due">'
    +'<div class="rc-v2c-net-info">'
    +'<div class="rc-v2c-net-kicker"><span id="rcBalanceBarKicker">BALANCE DUE</span> · <span id="rcBalanceDocLbl">'+esc(stableDraftDocNo)+'</span></div>'
    +'<div id="rcBalGrandTotal" class="rc-v2c-net-amt">'+rateMoney((quoteFinalVal - (q?.collectedAmount||0)) < 0 && (q?.excessReturnMethod||'Cash') !== 'Keep as Advance' ? 0 : Math.abs(quoteFinalVal - (q?.collectedAmount||0)))+'</div>'
    +'<span id="rcBalAdvance" hidden>'+rateMoney(q?.collectedAmount||0)+'</span><span class="rc-bal-rem-text" hidden>Remaining: </span><span id="rcBalBoxDue" hidden>'+rateMoney(Math.abs(quoteFinalVal - (q?.collectedAmount||0)))+'</span>'
    +'</div>'
    +'<div class="rc-actions gl-icon-act-bar">'
    +'<button type="button" class="gl-icon-act" data-gl-ico="plus" title="New Customer Tab" aria-label="New Tab" onclick="rcQuoteAddTab()">＋</button>'
    +'<button type="button" class="gl-icon-act" data-gl-ico="view" title="Modal View" aria-label="Modal View" onclick="rcViewCurrentEstimateSlip()">👁️</button>'
    +'<button type="button" class="gl-icon-act" data-gl-ico="pos" title="80mm Thermal / PDF" aria-label="Print" onclick="rcPrintEstimate()">🧾</button>'
    +((typeof window.glCanAccessWhatsApp === 'function' && window.glCanAccessWhatsApp()) ? '<button type="button" class="gl-icon-act wa" data-gl-ico="wa" data-gl-wa-feature="1" title="WhatsApp Customer" aria-label="WhatsApp Customer" onmouseenter="window.rcPrewarmQuoteWa&&rcPrewarmQuoteWa('+(q?.id?'\''+esc(q.id)+'\'':'\'\'')+')" onclick="rcShareQuoteWhatsApp('+(q?.id?'\''+esc(q.id)+'\'':'')+')">💬</button>' : '')
    +(q?.id ? '<button type="button" class="gl-icon-act convert" data-gl-ico="convert" title="Convert to Sales Bill" aria-label="Convert to Sales Bill" onclick="rcConvert(\''+esc(q.id)+'\')">⚡</button>' : '')
    +'<button type="submit" class="gl-icon-act primary" data-gl-ico="save" title="'+(q?'Save Changes':'Save Quotation')+'" aria-label="'+(q?'Save Changes':'Save Quotation')+'">💾</button>'
    +'</div>'
    +'</div>'
    +'</div>'
    +'</div>'
    +'</div>'
    +'</div>'
    +'</form>'

    // Full-Width Bottom History Card matching 2C+ preview
    +'<section class="panel rc-quotation-history rc-v2c-shell-card rc-v2c-hist-card">'
    +'<div class="rc-v2c-hist-head"><b>Quotation History · '+rcDocs('retail-estimate').length+'</b><span>Saved estimates</span></div>'
    +rcEstimateHistory()
    +'</section>';
}

window.rcManualMetalChange = function(sel){
  const metal = sel.value;
  const card = sel.closest('#rcQuoteManualCard');
  if(!card) return;
  const purIn = card.querySelector('[name="mPurity"]');
  if(purIn) purIn.value = metal==='Silver' ? 92.5 : 92;
  const rateIn = card.querySelector('[name="mRate"]');
  if(rateIn){
    const r = rcRateForMetal(metal, purIn?.value||92);
    rateIn.value = r > 0 ? r.toFixed(2) : '';
  }
};

window.rcManualPurityChange = function(input){
  const card = input.closest('#rcQuoteManualCard');
  if(!card) return;
  const metal = card.querySelector('[name="mMetal"]')?.value || 'Gold';
  const rateIn = card.querySelector('[name="mRate"]');
  if(rateIn){
    const r = rcRateForMetal(metal, input.value);
    if(r > 0) rateIn.value = r.toFixed(2);
  }
};

window.rcScanTagForQuote = function(){
  rcScanTag();
};

function rcEstimateHistory(){
  const all = rcDocs('retail-estimate').sort((a,b)=>String(b.when||b.createdAt||'').localeCompare(String(a.when||a.createdAt||'')));
  let totPcs = 0, totNet = 0, totCol = 0, totDue = 0, totExcess = 0;
  const rows = all.map(q => {
    const m = rcQuoteModel(q);
    const meta = m._meta || {};
    const bill = meta.bill || {};
    const pcs = (q.items || []).reduce((s, it) => s + Math.max(1, n(it.pieces || 1)), 0);
    const netAmt = n(bill.amount ?? q.amount);
    const colAmt = n(bill.collectedAmount ?? q.collectedAmount);
    const bal = bill.balance !== undefined ? n(bill.balance) : rbRound(netAmt - colAmt);
    totPcs += pcs;
    totNet = rbRound(totNet + netAmt);
    totCol = rbRound(totCol + colAmt);
    if (bal > 0.009) totDue = rbRound(totDue + bal);
    else if (bal < -0.009) totExcess = rbRound(totExcess + Math.abs(bal));

    const colMethod = (meta.colRows && meta.colRows.length > 1)
      ? ('Split (' + meta.colRows.length + ')')
      : (meta.colRows?.[0]?.method || q.collectedMethod || '');
    const collectedHtml = colAmt > 0.009
      ? `<div class="rc-qhist-cell-stack"><span class="badge rc-qhist-badge rc-qhist-col">${rateMoney(colAmt)}</span>${colMethod ? `<small class="rc-qhist-sub">${esc(colMethod)}</small>` : ''}</div>`
      : '<span class="rc-qhist-zero">₹ 0.00</span>';

    let balHtml = '<span class="rc-qhist-zero">₹ 0.00</span>';
    if (bal > 0.009) {
      balHtml = `<span class="badge rc-qhist-badge rc-qhist-due">Due · ${rateMoney(bal)}</span>`;
    } else if (bal < -0.009) {
      const exAmt = Math.abs(bal);
      const exSub = meta.isExcessReturned ? ('Returned · ' + esc(meta.excessMode || 'Cash')) : 'Kept as Advance';
      balHtml = `<div class="rc-qhist-cell-stack"><span class="badge rc-qhist-badge rc-qhist-excess">Excess · ${rateMoney(exAmt)}</span><small class="rc-qhist-sub">${exSub}</small></div>`;
    } else if (netAmt > 0.009 || colAmt > 0.009) {
      balHtml = '<span class="badge rc-qhist-badge rc-qhist-settled">✓ Settled</span>';
    }

    return [
      '<b>' + esc(q.documentNo) + '</b>',
      esc(String(q.when || '').replace('T', ' ')),
      esc(accountName(q.customerId, 'customer')),
      pcs + ' pcs',
      '<b class="rc-qhist-net-amt">' + rateMoney(netAmt) + '</b>',
      collectedHtml,
      balHtml,
      ((q.convertedSaleId || q.status === 'Converted') ? ('<span class="badge rc-qhist-badge rc-qhist-col">✓ Converted' + (q.convertedBillNo ? ' · ' + esc(q.convertedBillNo) : '') + '</span>') : ('<span class="pill">' + esc(q.status || 'Draft') + '</span>')),
      '<div class="rc-history-actions gl-icon-act-bar">'
      + '<button type="button" class="gl-icon-act" data-gl-ico="edit" title="Edit Quotation" aria-label="Edit Quotation" onclick="rcEditEstimate(\'' + esc(q.id) + '\')">✏️</button>'
      + '<button type="button" class="gl-icon-act" data-gl-ico="view" title="View Quotation Slip" aria-label="View Quotation Slip" onclick="rcViewSavedEstimate(\'' + esc(q.id) + '\')">👁️</button>'
      + '<button type="button" class="gl-icon-act" data-gl-ico="print" title="Print / PDF" aria-label="Print or Save PDF" onclick="rcPrintSavedEstimate(\'' + esc(q.id) + '\')">🖨️</button>'
      + ((typeof window.glCanAccessWhatsApp === 'function' && window.glCanAccessWhatsApp()) ? '<button type="button" class="gl-icon-act wa" data-gl-ico="wa" data-gl-wa-feature="1" title="WhatsApp Customer" aria-label="WhatsApp Customer" onmouseenter="window.rcPrewarmQuoteWa&&rcPrewarmQuoteWa(\'' + esc(q.id) + '\')" onclick="rcShareQuoteWhatsApp(\'' + esc(q.id) + '\')">💬</button>' : '')
      + '<button type="button" class="gl-icon-act qreturn" data-gl-ico="return" title="Return Items from this Quotation" aria-label="Return Items from this Quotation" onclick="rcStartReturnFromQuote(\'' + esc(q.id) + '\')">↩</button>'
      + '<button type="button" class="gl-icon-act convert" data-gl-ico="convert" title="Convert to Sales Bill" aria-label="Convert to Sales Bill" onclick="rcConvert(\'' + esc(q.id) + '\')">⚡</button>'
      + '<button type="button" class="gl-icon-act danger rc-history-delete" data-gl-ico="del" title="Delete Quotation" aria-label="Delete Quotation" onclick="rcDeleteEstimate(\'' + esc(q.id) + '\')">🗑️</button>'
      + '</div>'
    ];
  });

  if (rows.length) {
    const totBalParts = [];
    if (totDue > 0.009) totBalParts.push(`<span class="badge rc-qhist-badge rc-qhist-due rc-qhist-tot-badge">Due · ${rateMoney(totDue)}</span>`);
    if (totExcess > 0.009) totBalParts.push(`<span class="badge rc-qhist-badge rc-qhist-excess rc-qhist-tot-badge">Excess · ${rateMoney(totExcess)}</span>`);
    if (!totBalParts.length && (totNet > 0.009 || totCol > 0.009)) totBalParts.push('<span class="badge rc-qhist-badge rc-qhist-settled">✓ All Settled</span>');
    rows.push([
      '<span class="rc-hist-tot-lbl">TOTAL · ' + all.length + '</span>',
      '', '',
      '<b>' + totPcs + ' pcs</b>',
      '<b class="rc-hist-tot-amt">' + rateMoney(totNet) + '</b>',
      totCol > 0.009 ? `<span class="badge rc-qhist-badge rc-qhist-col rc-qhist-tot-badge">${rateMoney(totCol)}</span>` : '<span class="rc-qhist-zero">₹ 0.00</span>',
      `<div class="rc-qhist-tot-bal">${totBalParts.join(' ') || '<span class="rc-qhist-zero">₹ 0.00</span>'}</div>`,
      '', ''
    ]);
  }
  return rows.length
    ? '<div class="rb-total-history">' + table(['Quote #','Date','Customer','Items','Net Amount','Collected','Balance Due / Excess','Status','Actions'], rows) + '</div>'
    : '<p class="muted">Saved estimations and quotations will appear here.</p>';
}

window.rcEditEstimate = function(id){
  window.glVueInvalidateEstTab?.();
  rcEstimateEdit = id;
  rcOldGoldSyncedQuoteId = null;
  const q = rcDocs('retail-estimate').find(x=>x.id===id);
  if(q?.items) rcQuoteItemsCache = q.items;
  render();
};

window.rcDeleteEstimate = async function(id){
  const q = rcDocs('retail-estimate').find(x=>x.id===id);
  if(!q) return say('Quotation not found.');
  if(!rcAllowed()) return say('Only a signed-in Retail user with workspace access can delete quotations.');
  if(!(await glModalConfirm('Delete quotation '+(q.documentNo||'')+'? This action cannot be undone.'))) return;
  const qCust = (typeof account === 'function' ? account(q.customerId, 'customer')?.name : '') || q.customerName || 'Walk-in';
  const qAmt = n(q.amount || q.subtotal);
  const prevQ = JSON.parse(JSON.stringify(q));
  db.retailDocuments=(db.retailDocuments||[]).filter(x=>x.id!==id);
  db.deletedRetailDocumentIds=[...new Set([...(db.deletedRetailDocumentIds||[]),String(id)])];
  if(rcEstimateEdit===id){ rcEstimateEdit=''; rcQuoteItemsCache=[]; }
  const pending=save();
  window.glPushRecordChange?.({ module: 'Quotation', action: 'Deleted', docNo: q.documentNo || id.slice(0,8), partyName: qCust, newAmt: qAmt, route: 'Estimation / Quotation', undo: { collection: 'retailDocuments', id, actionType: 'restore', prevRecord: prevQ } });
  render();
  await rcSaveStatus(pending,'Quotation deleted');
};

window.rcResetEstimate = function(){
  if(!rbCanLeave()) return;
  window.glVueInvalidateEstTab?.();
  rcEstimateEdit = '';
  rcQuoteItemsCache = [];
  const estFormReset = document.getElementById('rcEstimateForm');
  if (estFormReset) delete estFormReset.dataset.entryDirty;
  rcOldGoldItems = [];
  rcOldGoldEditId = '';
  rcOldGoldFormLocked = false;
  rcOldGoldSyncedQuoteId = null;
  render();
};

function rcEstimateRead(form){
  const f = form.elements,
        items = rcQuoteReadRows();
  const discount = n(f.discount.value),
        gstOn = !!f.gstEnabled?.checked,
        gstRate = n(f.gstRate.value) || 3,
        ogData = rcCollectOldGoldData(form),
        goldCredit = ogData.totalAmount;

  const colRows = rcReadCollections(form);
  const collectedAmount = colRows.length > 0
    ? rbRound(colRows.reduce((s, x) => s + (n(x.amount) || 0), 0))
    : n(f.collectedAmount?.value);

  const chitMappingId = f.chitMappingId?.value || '';
  const considerChitWeight = f.considerChitWeight ? !!f.considerChitWeight.checked : undefined;
  const chitBonus = f.chitBonus ? f.chitBonus.value : undefined;
  const chitDeduction = f.chitDeduction ? f.chitDeduction.value : undefined;
  const srData = typeof window.glComputeLiveSalesReturnData === 'function' ? window.glComputeLiveSalesReturnData(form) : { items: [], total: 0 };
  const qRetItems = rcGetQuotationReturnItems(form);
  const qRetTotal = rbRound(qRetItems.reduce((s, x) => s + n(x.amount), 0));
  const qRetTaxable = rbRound(qRetItems.reduce((s, x) => s + n(x.taxableValue ?? x.amount), 0));
  const qRetGst = rbRound(qRetItems.reduce((s, x) => s + n(x.gstAmount), 0));
  const combinedReturnTotal = rbRound(qRetTotal + srData.total);

  const billCalc = rbBillCalc(items, {
    discountValue: discount,
    discountMode: 'amount',
    gstEnabled: gstOn,
    gstRate: gstRate,
    exchangeAmount: goldCredit,
    salesReturnAmount: combinedReturnTotal,
    chitMappingId: chitMappingId,
    considerChitWeight: considerChitWeight,
    chitBonus: chitBonus,
    chitDeduction: chitDeduction,
    collectedAmount: collectedAmount,
    roundMode: f.roundMode?.value
  });

  const collectedMethod = colRows.map(c => c.method).filter((x,i,a)=>a.indexOf(x)===i).join(' + ') || String(f.collectedMethod?.value||'Cash');
  const collectedReference = colRows.map(c => c.reference ? c.method + ': ' + c.reference : '').filter(Boolean).join(' · ') || String(f.collectedReference?.value||'').trim();

  return {
    id: f.id.value || crypto.randomUUID(),
    kind: 'retail-estimate',
    accountType: 'customer',
    customerId: f.customerId.value,
    documentNo: f.documentNo.value.trim() || (typeof window.glNextDocNo === 'function' ? window.glNextDocNo('estimate', 'Q-') : 'Q-1000'),
    when: f.when.value,
    validUntil: f.validUntil.value,
    reference: f.reference.value.trim(),
    chitMappingId: billCalc.chitMappingId || chitMappingId,
    chitNumber: billCalc.chitNumber || rcDocs('retail-chit-mapping').find(m=>m.id===chitMappingId)?.chitNumber || '',
    considerChitWeight: billCalc.considerChitWeight,
    chitPaid: billCalc.chitPaid,
    chitBonus: billCalc.chitBonus,
    chitDeduction: billCalc.chitDeduction,
    chitAmount: billCalc.chitAmount,
    chitMetalWeight: billCalc.chitMetalWeight,
    chitUsedWeight: billCalc.chitUsedWeight,
    chitRateBenefit: billCalc.chitRateBenefit,
    chitWastageDiscount: billCalc.chitWastageDiscount,
    chitMakingDiscount: billCalc.chitMakingDiscount,
    chitTotalBenefit: billCalc.chitTotalBenefit,
    items: items,
    discount: discount,
    roundMode: rcQuoteRoundMode(f.roundMode?.value),
    roundOff: billCalc.roundOff,
    discountOnNet: true,
    discountBase: billCalc.discountBase,
    discountMode: 'amount',
    gstEnabled: gstOn,
    gstRate: gstRate,
    subtotal: billCalc.subtotal,
    taxableValue: billCalc.taxableValue,
    gstAmount: billCalc.gstAmount,
    purchaseValue: billCalc.saleWithGST,
    exchangeItems: ogData.items,
    exchangeType: ogData.items[0]?.type || String(f.exchangeType?.value || 'Old Gold'),
    exchangeProduct: ogData.combinedProduct,
    exchangeGross: ogData.totalGross,
    exchangeLessType: ogData.items[0]?.lessType || String(f.exchangeLessType?.value || 'grams'),
    exchangeLess: ogData.totalLessGrams,
    exchangeNet: ogData.totalNet,
    exchangePureRate: ogData.items[0]?.pureRate || n(f.exchangePureRate?.value) || n(f.goldRate?.value),
    exchangeTesting: ogData.avgTesting,
    exchangeAmount: goldCredit,
    quotationReturnItems: qRetItems,
    quotationReturnAmount: qRetTotal,
    quotationReturnTaxable: qRetTaxable,
    quotationReturnGst: qRetGst,
    salesReturnAmount: srData.total,
    salesReturnItems: srData.items,
    goldRate: n(f.goldRate.value),
    exchangeRate: ogData.avgRate,
    collections: colRows,
    collectedAmount: collectedAmount,
    collectedMethod: collectedMethod,
    collectedReference: collectedReference,
    excessReturnMethod: String(f.excessReturnMethod?.value || 'Cash'),
    excessReturnReference: String(f.excessReturnReference?.value || '').trim(),
    amount: billCalc.amount,
    balance: billCalc.balance,
    notes: f.notes.value.trim(),
    sourceOrderId: String(f.sourceOrderId?.value || '').trim(),
    sourceOrderNo: String(f.sourceOrderNo?.value || '').trim(),
    orderRateLock: (()=>{ try { return f.orderRateLockJson?.value ? JSON.parse(f.orderRateLockJson.value) : null; } catch(_) { return null; } })(),
    status: 'Draft',
    createdAt: rcDocs('retail-estimate').find(x=>x.id===f.id.value)?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}

function rcQuoteItemValid(x){
  if(!x || !String(x.product||'').trim()) return false;
  const isSil = String(x.metalType||'').toLowerCase()==='silver' || String(x.product||'').toLowerCase().includes('silver');
  const pVal = isSil ? (n(x.purity)||92.5) : n(x.purity);
  const hasWeight = n(x.netWeight) > 0 && n(x.rate) > 0 && pVal >= 1 && pVal <= 100;
  const hasPieceAmount = n(x.netWeight) <= 0 && (n(x.subtotal) > 0 || n(x.makingTotal) > 0 || n(x.makingRate) > 0 || n(x.stoneAmount) > 0 || n(x.otherAmount) > 0);
  return hasWeight || hasPieceAmount;
}

function rcRevealInvalidFields(form){
  if(!form) return;
  for(const accId of ['rcAccCust','rcAccItems','rcAccPay']){
    const acc = document.getElementById(accId);
    if(acc && acc.classList.contains('rc-acc-collapsed')){
      const hasInvalid = [...acc.querySelectorAll('input,select,textarea')].some(el => el.willValidate && !el.checkValidity());
      if(hasInvalid){
        acc.classList.remove('rc-acc-collapsed');
        if(window.rcEstAccState) window.rcEstAccState[accId] = false;
        const c = document.getElementById(accId + '_caret');
        if(c) c.textContent = '▾';
      }
    }
  }
  const metaDrawer = document.getElementById('rcV2cMetaDrawer');
  if(metaDrawer && metaDrawer.classList.contains('hidden')){
    const hasInvalid = [...metaDrawer.querySelectorAll('input,select,textarea')].some(el => el.willValidate && !el.checkValidity());
    if(hasInvalid) metaDrawer.classList.remove('hidden');
  }
}

window.rcSaveEstimate = async function(e){
  e.preventDefault();
  const f = e.target;
  rcRevealInvalidFields(f);
  if(!f.reportValidity()) return;
  const d = rcEstimateRead(f);
  if(!d.customerId){
    const custAcc = document.getElementById('rcAccCust');
    if(custAcc && custAcc.classList.contains('rc-acc-collapsed')){
      custAcc.classList.remove('rc-acc-collapsed');
      if(window.rcEstAccState) window.rcEstAccState.rcAccCust = false;
      const c = document.getElementById('rcAccCust_caret');
      if(c) c.textContent = '▾';
    }
    const custIn = document.getElementById('rcQuoteCustInput');
    if(custIn){
      custIn.focus();
      if(typeof rcQuoteCustSearchInput === 'function') rcQuoteCustSearchInput(custIn);
    }
    return say('Type and select a customer (or tap ＋ to add one).');
  }
  if(!d.items.length || d.items.some(x => !rcQuoteItemValid(x))){
    return say('Complete each jewellery item (product + either weight & rate, or per-piece / fixed amount).');
  }
  if(d.discount < 0 || d.discount > d.discountBase + .001){
    return say('Discount cannot exceed net payable before discount.');
  }
  // Option 7: Confirm if any item is priced below Supplier Purchase Cost before saving
  if(window.__rcBelowCostWarnings && window.__rcBelowCostWarnings.length){
    const msg = '⚠️ Below Purchase Cost Warning:\n' + window.__rcBelowCostWarnings.join('\n') + '\n\nAre you sure you want to save this Estimation below Purchase Cost?';
    const ok = typeof glModalConfirm === 'function' ? await glModalConfirm(msg, { title: 'Below Purchase Cost Alert' }) : confirm(msg);
    if(!ok) return;
  }
  const qRetList = Array.isArray(d.quotationReturnItems) ? d.quotationReturnItems : [];
  for(let qIdx = 0; qIdx < qRetList.length; qIdx++){
    const qr = qRetList[qIdx];
    if(n(qr.amount) <= 0) return say('Quotation return credit must be greater than zero.');
    const srcQ = rcDocs('retail-estimate').find(x => x.id === qr.sourceQuoteId);
    if(srcQ){
      const lim = rcCalcSourceQuoteItemReturnLimit(srcQ, qr.sourceItemIdx, d.id, qRetList.slice(0, qIdx));
      if(!lim.item) return say('Returned item was not found on quotation ' + (srcQ.documentNo || '') + '.');
      if(lim.origNetWeight > 0 && n(qr.returnWeight) > lim.remWeight + 0.0005){
        return say('Quotation return weight for ' + lim.item.product + ' exceeds remaining ' + fmt(lim.remWeight) + ' g on ' + (srcQ.documentNo || '') + '.');
      }
      const maxAllowed = (!lim.srcGstOn && qr.gstEnabled) ? rbRound(lim.remAmount * (1 + (n(qr.gstRate)||3)/100)) : lim.remAmount;
      if(n(qr.amount) > maxAllowed + 0.05){
        return say('Quotation return credit for ' + lim.item.product + ' exceeds remaining ' + rateMoney(maxAllowed) + ' on ' + (srcQ.documentNo || '') + '.');
      }
    }
  }
  const isEstEdit = !!f.elements.id.value;
  if(isEstEdit && !(await glModalConfirm('Save changes to this quotation?'))) return;
  const i = db.retailDocuments.findIndex(x=>x.id===d.id);
  const oldQ = i >= 0 ? JSON.parse(JSON.stringify(db.retailDocuments[i])) : null;
  if(i < 0) db.retailDocuments.push(d);
  else db.retailDocuments[i] = d;
  if(d.sourceOrderId){
    const linkedOrd = rcDocs('retail-order').find(o => o.id === d.sourceOrderId);
    if(linkedOrd){
      linkedOrd.linkedQuotationId = d.id;
      linkedOrd.linkedQuotationNo = d.documentNo;
      linkedOrd.deliveryDate = d.orderRateLock?.deliveryDate || String(d.when || '').slice(0, 10) || linkedOrd.deliveryDate;
      linkedOrd.history = [{ at: new Date().toISOString(), action: 'Delivery Estimate ' + d.documentNo + (d.orderRateLock?.summaryLine ? ' (' + d.orderRateLock.summaryLine + ')' : ''), status: linkedOrd.status || 'Open', by: goldleafContext?.user_email || 'Staff' }, ...(linkedOrd.history || [])];
      linkedOrd.updatedAt = new Date().toISOString();
    }
  }
  window.__rcDraftOrderRateLock = null;
  const estCust = (typeof account === 'function' ? account(d.customerId, 'customer')?.name : '') || d.customerName || 'Walk-in';
  const estWt = (d.items || []).reduce((s, it) => s + n(it.netWeight || it.grossWeight), 0);
  const oldEstWt = oldQ ? (oldQ.items || []).reduce((s, it) => s + n(it.netWeight || it.grossWeight), 0) : null;
  window.glPushRecordChange?.({
    module: 'Quotation',
    action: isEstEdit ? 'Edited' : 'Created',
    docNo: d.documentNo || d.id.slice(0,8),
    partyName: estCust,
    oldAmt: oldQ ? n(oldQ.amount || oldQ.subtotal) : null,
    newAmt: n(d.amount || d.subtotal),
    oldWt: oldEstWt,
    newWt: estWt,
    extra: (d.items?.length || 1) + ' item(s)',
    route: 'Estimation / Quotation',
    undo: { collection: 'retailDocuments', id: d.id, actionType: oldQ ? 'restore' : 'remove', prevRecord: oldQ }
  });
  rcEstimateEdit = '';
  rcQuoteItemsCache = [];
  const estFormReset = document.getElementById('rcEstimateForm');
  if (estFormReset) delete estFormReset.dataset.entryDirty;
  rcOldGoldItems = [];
  rcOldGoldEditId = '';
  rcOldGoldFormLocked = false;
  rcOldGoldSyncedQuoteId = null;
  if(window.__glEstDraftDocNos) delete window.__glEstDraftDocNos[window.rcQuoteActiveTabId || 'default'];
  if(Array.isArray(window.rcQuoteTabs)){
    window.glVueInvalidateEstTab?.();
    const activeTab = window.rcQuoteTabs.find(t => t.id === window.rcQuoteActiveTabId);
    if(activeTab){
      activeTab.draft = null; activeTab.editId = null; activeTab.items = []; activeTab.ogItems = [];
      const idx = window.rcQuoteTabs.indexOf(activeTab) + 1;
      activeTab.label = 'Customer ' + idx;
    }
  }
  let cloudSave;
  try{ cloudSave = save(); }
  catch(err){ cloudSave = Promise.reject(err); }
  render();
  rcSaveStatus(cloudSave, 'Retail quotation');
};

function rcQuoteModel(q){
  const c = account(q.customerId, 'customer'),
        items = (q.items||[]).map(x=>rbItemCalc(x)),
        ogItems = rcNormalizeOldGoldItems(q),
        ogCreditFromItems = rbRound(ogItems.reduce((s, x) => s + n(x.amount), 0)),
        exchangeCredit = ogCreditFromItems > 0 ? ogCreditFromItems : (n(q.exchangeAmount) > 0 ? n(q.exchangeAmount) : rbRound(n(q.exchangeGross) * n(q.exchangeTesting||91.6) / 100 * n(q.exchangeRate))),
        ogLabel = ogItems.length > 0 ? ogItems.map(x => x.product || 'Old Gold').join(', ') : (q.exchangeProduct || 'Gold'),
        qRetItems = Array.isArray(q.quotationReturnItems) ? q.quotationReturnItems : [],
        qRetAmount = n(q.quotationReturnAmount) || rbRound(qRetItems.reduce((s,x)=>s+n(x.amount),0)),
        qRetQuotes = [...new Set(qRetItems.map(x => x.sourceQuoteNo).filter(Boolean))],
        qRetProds = qRetItems.map(x => x.product).filter(Boolean),
        qRetLabel = qRetQuotes.length ? (qRetQuotes.join(', ') + (qRetProds.length === 1 ? ' · ' + qRetProds[0] : (qRetProds.length > 1 ? ' · ' + qRetProds.length + ' items' : ''))) : qRetProds.join(', '),
        srAmount = n(q.salesReturnAmount) || rbRound((q.salesReturnItems||[]).reduce((s,x)=>s+n(x.amount),0)),
        srLabel = (q.salesReturnItems||[]).map(x => x.product || 'Return').filter(Boolean).join(', '),
        totalReturnCredit = rbRound(qRetAmount + srAmount),
        bill = rbBillCalc(items, {
          discountValue: n(q.discount),
          discountOnNet: q.discountOnNet === true,
          discountMode: 'amount',
          gstEnabled: !!q.gstEnabled,
          gstRate: q.gstEnabled ? n(q.gstRate||3) : 0,
          exchangeAmount: exchangeCredit,
          salesReturnAmount: totalReturnCredit,
          chitMappingId: q.chitMappingId || '',
          considerChitWeight: q.considerChitWeight,
          chitBonus: q.chitBonus,
          chitDeduction: q.chitDeduction,
          collectedAmount: n(q.collectedAmount),
          roundMode: rcQuoteRoundMode(q.roundMode)
        });

  const hasSplitCol = Array.isArray(q.collections) && q.collections.length > 1;
  const colRows = Array.isArray(q.collections) && q.collections.length > 0 ? q.collections : (n(q.collectedAmount) > 0 ? [{ method: q.collectedMethod || 'Cash', amount: q.collectedAmount, reference: q.collectedReference || '' }] : []);

  const ogShortLabel = ogItems.length > 0
    ? ogItems.map(x => x.type || x.product || 'Old Exchange').filter((v, i, a) => a.indexOf(v) === i).join(', ')
    : (q.exchangeType || q.exchangeProduct || '');
  const excessMode = q.excessReturnMethod || 'Cash';
  const isExcessReturned = bill.balance < 0 && excessMode !== 'Keep as Advance';

  const totals = [
    ...(bill.exchangeAmount > 0 ? [['Old exchange' + (ogShortLabel ? ' (' + ogShortLabel + ')' : ''), '− ' + rateMoney(bill.exchangeAmount)]] : []),
    ['Items total', rateMoney(bill.subtotal)],
    ...(bill.gstEnabled ? [['GST ' + (bill.gstRate) + '%', rateMoney(bill.gstAmount)]] : []),
    ['Purchase value', rateMoney(bill.saleWithGST)],
    ...(bill.discount > 0 ? [['Discount', '− ' + rateMoney(bill.discount)]] : []),
    ...(qRetAmount > 0 ? [['Quotation return' + (qRetLabel ? ' (' + qRetLabel + ')' : ''), '− ' + rateMoney(qRetAmount)]] : []),
    ...(srAmount > 0 ? [['Sales return credit' + (srLabel ? ' (' + srLabel + ')' : ''), '− ' + rateMoney(srAmount)]] : []),
    ...(bill.chitAmount > 0 ? [['Chit deduction' + (bill.chitNumber ? ' (' + bill.chitNumber + ')' : ''), '− ' + rateMoney(bill.chitAmount)]] : []),
    ...(bill.roundOff ? [['Round off', rateMoney(bill.roundOff)]] : []),
    ['NET ESTIMATE PAYABLE', rateMoney(bill.amount), true],
    ...((qRetAmount > 0 || srAmount > 0) ? [
      ['Return credit applied' + ((qRetLabel || srLabel) ? ' (' + [qRetLabel, srLabel].filter(Boolean).join(', ') + ')' : ''), rateMoney(rbRound(qRetAmount + srAmount))]
    ] : []),
    ...(bill.collectedAmount > 0 ? [
      ...(hasSplitCol ?
        colRows.filter(x=>n(x.amount)>0).map(x => [
          'Collected now · ' + x.method + (x.reference ? ' (' + x.reference + ')' : ''),
          '− ' + rateMoney(x.amount)
        ]) : [
          ['Collected now · ' + (q.collectedMethod||'Cash') + (q.collectedReference ? ' (' + q.collectedReference + ')' : ''), '− ' + rateMoney(bill.collectedAmount)]
        ]
      ),
      ...(hasSplitCol ? [['Collected now total', '− ' + rateMoney(bill.collectedAmount)]] : []),
      ...((qRetAmount > 0 || srAmount > 0) ? [['TOTAL COLLECTED (Return + Now)', rateMoney(rbRound(qRetAmount + srAmount + bill.collectedAmount))]] : []),
      ...(isExcessReturned
        ? [
            ['Excess returned · ' + excessMode + (q.excessReturnReference ? ' (' + q.excessReturnReference + ')' : ''), rateMoney(Math.abs(bill.balance))],
            ['✓ Balance settled', rateMoney(0), true]
          ]
        : [
            [bill.balance < 0 ? 'Customer credit' : bill.balance === 0 ? '✓ Balance settled' : 'Balance to pay', rateMoney(Math.abs(bill.balance)), true]
          ])
    ] : ((qRetAmount > 0 || srAmount > 0) ? [
      ['Collected now', rateMoney(0)],
      ['TOTAL COLLECTED (Return + Now)', rateMoney(rbRound(qRetAmount + srAmount))],
      [bill.balance < 0 ? 'Customer credit' : bill.balance === 0 ? '✓ Balance settled' : 'Balance to pay', rateMoney(Math.abs(bill.balance)), true]
    ] : []))
  ];

  const exchangeRowsPdf = ogItems.length > 0
    ? ogItems.map(x => ({
        type: x.type || '',
        remarks: x.remarks || '',
        product: (x.type ? x.type + (x.remarks ? ' - ' + x.remarks : '') : (x.product || 'Old Exchange')),
        weight: n(x.netWeight ?? x.gross ?? 0),
        grossWeight: n(x.gross || 0),
        lessType: x.lessType || 'grams',
        less: n(x.less || 0),
        lessWeight: n(x.lessGrams || 0),
        netWeight: n(x.netWeight ?? x.gross ?? 0),
        pureRate: n(x.pureRate || q.goldRate || 0),
        testingPurity: n(x.testing || 91.6),
        rate: n(x.rate || q.exchangeRate || q.goldRate || 0),
        amount: n(x.amount || 0)
      }))
    : ((exchangeCredit > 0 || q.exchangeGross > 0) ? [{type: q.exchangeType || '', remarks: q.exchangeProduct || '', product: q.exchangeType || q.exchangeProduct || 'Old Exchange', weight: q.exchangeNet||q.exchangeGross||0, grossWeight: n(q.exchangeGross||0), lessType: q.exchangeLessType||'grams', less: n(q.exchangeLess||0), lessWeight: n(q.exchangeLess||0), netWeight: n(q.exchangeNet||q.exchangeGross||0), testingPurity: q.exchangeTesting||91.6, rate: q.exchangeRate||q.goldRate||0, amount: exchangeCredit}] : []);

  const chitPdfData = typeof window.rbBuildChitPdfData === 'function'
    ? window.rbBuildChitPdfData(Object.assign({}, q, bill, { chitNumber: bill.chitNumber || q.chitNumber }), bill.rows)
    : null;
  return {
    kind: 'estimate',
    retail: true,
    title: 'ESTIMATION / QUOTATION',
    entityLabel: 'Customer',
    entityName: c?.name || 'Walk-in Customer',
    customerPhone: c?.phone || c?.mobile || '',
    entityDetails: [c?.address, c?.city, c?.phone, q.chitNumber ? 'Chit: ' + q.chitNumber : '', bill.chitUsedWeight > 0 ? 'Chit Wt: ' + fmt(bill.chitUsedWeight) + ' g' : '', bill.chitTotalBenefit > 0 ? 'Chit Savings: ' + rateMoney(bill.chitTotalBenefit) : (bill.chitTotalBenefit < 0 ? 'Chit Rate Diff: −' + rateMoney(Math.abs(bill.chitTotalBenefit)) : '')].filter(Boolean).join(' · '),
    reference: q.documentNo,
    date: pdfDateText(q.when),
    validUntil: q.validUntil || '',
    taxEnabled: q.gstEnabled,
    goldRate: n(db?.rates?.gold22) || (n(db?.rates?.gold24) ? Math.round(n(db.rates.gold24)*22/24) : 0),
    silverRate: n(db?.rates?.silverBoard) || n(db?.rates?.silver) || 0,
    invoiceItems: bill.rows.map(x=>{
      const isSilver = String(x.metalType||'').toLowerCase()==='silver' || String(x.product||'').toLowerCase().includes('silver');
      return Object.assign({}, x, {purityValue:x.purity,purity: isSilver ? '—' : x.purity + '%'});
    }),
    exchange: exchangeRowsPdf,
    chit: chitPdfData,
    totals: totals,
    notes: [q.validUntil ? 'Valid until: ' + q.validUntil : '', q.reference, q.orderRateLock?.summaryLine ? ('🔒 Rate Lock: ' + q.orderRateLock.summaryLine) : '', q.notes].filter(Boolean).join(' · '),
    _meta: {
      bill,
      colRows,
      qRetAmount,
      qRetLabel,
      srAmount,
      srLabel,
      excessMode,
      isExcessReturned,
      exchangeRows: exchangeRowsPdf
    }
  };
}
window.rcQuoteModel = rcQuoteModel;
window.rcEstimateDetailHtml = function(q) {
  if (!q) return '';
  const m = rcQuoteModel(q);
  const meta = m._meta || {};
  const bill = meta.bill || {};
  const items = Array.isArray(bill.rows) && bill.rows.length ? bill.rows : (q.items || []);
  let totPcs = 0, totGross = 0, totNet = 0, totMaking = 0, totSub = 0;
  const itemRows = items.map((it, i) => {
    const pcs = Math.max(1, n(it.pieces || 1));
    const gw = n(it.grossWeight || it.weight || 0);
    const nw = n(it.netWeight || gw || 0);
    const mk = n(it.makingTotal || it.making || 0);
    const sub = n(it.subtotal || 0);
    totPcs += pcs; totGross += gw; totNet += nw; totMaking += mk; totSub += sub;
    const isSilver = String(it.metalType || it.metal || '').toLowerCase() === 'silver';
    const purStr = it.purity ? (isSilver ? n(it.purity) + '%' : (n(it.purity) <= 24 ? Math.round(n(it.purity)) + 'K' : n(it.purity) + '%')) : '—';
    const wstUnit = (it.wastageType === 'grams' || it.wastageType === 'g') ? ' g' : '%';
    return '<tr>'
      + '<td>' + (i + 1) + '</td>'
      + '<td><b>' + esc(it.product || '—') + '</b>' + (it.model ? `<br><small class="muted">${esc(it.model)}</small>` : '') + '</td>'
      + '<td>' + esc(it.tagCode || it.huid || '—') + '</td>'
      + '<td>' + esc(purStr) + '</td>'
      + '<td>' + pcs + '</td>'
      + '<td>' + fmt(gw) + ' g</td>'
      + '<td>' + fmt(nw) + ' g</td>'
      + '<td>' + rateMoney(it.rate || 0) + '</td>'
      + '<td>' + n(it.wastage || 0) + wstUnit + '</td>'
      + '<td>' + rateMoney(mk) + '</td>'
      + '<td><b>' + rateMoney(sub) + '</b></td>'
      + '</tr>';
  }).join('');

  const netAmt = n(bill.amount ?? q.amount);
  const colAmt = n(bill.collectedAmount ?? q.collectedAmount);
  const bal = bill.balance !== undefined ? n(bill.balance) : rbRound(netAmt - colAmt);
  const ogRows = Array.isArray(meta.exchangeRows) ? meta.exchangeRows : [];
  const ogSummaryLbl = ogRows.length
    ? 'Old Exchange (' + [...new Set(ogRows.map(x => x.type || 'Old Exchange'))].join(', ') + ' · ' + ogRows.length + ' item' + (ogRows.length > 1 ? 's' : '') + ')'
    : 'Old Exchange';

  const summaryRows = [
    ['Items Subtotal', rateMoney(bill.subtotal || totSub), ''],
    ...(bill.gstEnabled ? [['GST (' + n(bill.gstRate) + '%)', '+ ' + rateMoney(bill.gstAmount || 0), '']] : []),
    ...(bill.gstEnabled || bill.exchangeAmount || bill.discount || meta.qRetAmount || meta.srAmount || bill.chitAmount
      ? [['Purchase Value', rateMoney(bill.saleWithGST || totSub), '']] : []),
    ...(bill.exchangeAmount > 0 ? [[ogSummaryLbl, '− ' + rateMoney(bill.exchangeAmount), 'is-credit']] : []),
    ...(meta.qRetAmount > 0 ? [['Quotation Return' + (meta.qRetLabel ? ` (${esc(meta.qRetLabel)})` : ''), '− ' + rateMoney(meta.qRetAmount), 'is-credit']] : []),
    ...(meta.srAmount > 0 ? [['Sales Return Credit' + (meta.srLabel ? ` (${esc(meta.srLabel)})` : ''), '− ' + rateMoney(meta.srAmount), 'is-credit']] : []),
    ...(bill.chitAmount > 0 ? [['Chit Deduction' + (bill.chitNumber ? ` (${esc(bill.chitNumber)})` : ''), '− ' + rateMoney(bill.chitAmount), 'is-credit']] : []),
    ...(bill.discount > 0 ? [['Discount', '− ' + rateMoney(bill.discount), 'is-credit']] : []),
    ...(bill.roundOff ? [['Round Off', rateMoney(bill.roundOff), '']] : []),
    ['NET PAYABLE TOTAL', rateMoney(netAmt), 'is-net']
  ];

  const colList = Array.isArray(meta.colRows) ? meta.colRows.filter(x => n(x.amount) > 0) : [];
  let statusBanner = '';
  if (bal > 0.009) {
    statusBanner = `<div class="rc-qdrill-stat-row is-due"><span>Balance Due</span><b>${rateMoney(bal)}</b></div>`;
  } else if (bal < -0.009) {
    const exAmt = Math.abs(bal);
    const exNote = meta.isExcessReturned
      ? ('Returned via ' + esc(meta.excessMode || 'Cash') + (q.excessReturnReference ? ' (' + esc(q.excessReturnReference) + ')' : ''))
      : 'Kept as Customer Advance';
    statusBanner = `<div class="rc-qdrill-stat-row is-excess"><span>Excess (${exNote})</span><b>${rateMoney(exAmt)}</b></div>`
      + (meta.isExcessReturned ? '<div class="rc-qdrill-stat-row is-settled"><span>✓ Balance After Refund</span><b>₹ 0.00</b></div>' : '');
  } else {
    statusBanner = '<div class="rc-qdrill-stat-row is-settled"><span>✓ Payment Status</span><b>Settled (₹ 0.00)</b></div>';
  }

  return `<div class="gl-drill-box rc-qdrill-box">`
    + `<div class="rc-qdrill-head"><div><h4>Quotation Details · ${esc(q.documentNo)}</h4><span class="muted">${esc(m.entityName || 'Walk-in')} · ${esc(String(q.when || '').replace('T', ' '))} · ${q.gstEnabled ? `GST ${n(q.gstRate)}% ON` : 'GST OFF'}</span></div>${(q.convertedSaleId || q.status === 'Converted') ? `<span class="badge rc-qhist-badge rc-qhist-col">✓ Converted${q.convertedBillNo ? ' · ' + esc(q.convertedBillNo) : ''}</span>` : `<span class="pill">${esc(q.status || 'Draft')}</span>`}</div>`
    + `<div class="rc-qdrill-tbl-wrap"><table><thead><tr><th>#</th><th>Product</th><th>Tag / HUID</th><th>Purity</th><th>Pcs</th><th>Gross g</th><th>Net g</th><th>Rate</th><th>Wst %</th><th>Making</th><th>Amount</th></tr></thead><tbody>${itemRows || '<tr><td colspan="11" class="muted">No items</td></tr>'}</tbody>`
    + `<tfoot><tr class="rc-qdrill-tfoot"><td colspan="4"><b>Items Total (${items.length})</b></td><td><b>${totPcs}</b></td><td><b>${fmt(totGross)} g</b></td><td><b>${fmt(totNet)} g</b></td><td>—</td><td>—</td><td><b>${rateMoney(totMaking)}</b></td><td><b>${rateMoney(totSub)}</b></td></tr></tfoot></table></div>`
    + (ogRows.length ? `<div class="rc-qdrill-og"><div class="rc-qdrill-og-title">Old Exchange Details (${ogRows.length})</div><div class="rc-qdrill-tbl-wrap"><table><thead><tr><th>#</th><th>Old Type</th><th>Remarks</th><th>Gross g</th><th>Less g</th><th>Touch %</th><th>Amount</th></tr></thead><tbody>${ogRows.map((ox, idx) => `<tr><td>${idx + 1}</td><td><b>${esc(ox.type || 'Old Exchange')}</b></td><td>${esc(ox.remarks || '—')}</td><td>${fmt(ox.grossWeight || ox.netWeight)} g</td><td>${fmt(ox.lessWeight || 0)} g</td><td>${n(ox.testingPurity)}%</td><td><b>− ${rateMoney(ox.amount)}</b></td></tr>`).join('')}</tbody></table></div></div>` : '')
    + `<div class="rc-qdrill-summary-grid">`
    + `<div class="rc-qdrill-card"><h5>Price &amp; Deductions Total</h5>${summaryRows.map(([k, v, cls]) => `<div class="rc-qdrill-kv ${cls}"><span>${k}</span><b>${v}</b></div>`).join('')}</div>`
    + `<div class="rc-qdrill-card"><h5>Collections, Return Credit &amp; Balance</h5>`
    + ((n(meta.qRetAmount) + n(meta.srAmount)) > 0 ? `<div class="rc-qdrill-kv is-credit"><span>Return Credit Applied${(meta.qRetLabel || meta.srLabel) ? ' (' + esc([meta.qRetLabel, meta.srLabel].filter(Boolean).join(', ')) + ')' : ''}</span><b>${rateMoney(rbRound(n(meta.qRetAmount) + n(meta.srAmount)))}</b></div>` : '')
    + (colList.length ? colList.map(c => `<div class="rc-qdrill-kv"><span>Collected Now · ${esc(c.method || 'Cash')}${c.reference ? ' (' + esc(c.reference) + ')' : ''}</span><b class="rc-qdrill-cval">${rateMoney(c.amount)}</b></div>`).join('') : '<div class="rc-qdrill-kv"><span class="muted">Collected Now</span><b>₹ 0.00</b></div>')
    + `<div class="rc-qdrill-stat-row is-collected"><span>${(n(meta.qRetAmount) + n(meta.srAmount)) > 0 ? 'Total Collected (Return + Now)' : 'Total Collected'}</span><b>${rateMoney(rbRound(n(meta.qRetAmount) + n(meta.srAmount) + colAmt))}</b></div>`
    + statusBanner
    + `</div></div></div>`;
};

window.rcViewEstimate = function(forcedTemplate=null){
  const f = document.getElementById('rcEstimateForm');
  rcRevealInvalidFields(f);
  if(!f?.reportValidity()) return;
  const q = rcEstimateRead(f);
  if(!q.customerId || q.items.some(x=>!rcQuoteItemValid(x))){
    return say('Complete the customer and jewellery items before viewing PDF.');
  }
  const cfg = pdfConfig('retail');
  const rawChosen = forcedTemplate || cfg.estimateTemplate || 'thermal-estimate-80';
  const chosen = String(rawChosen).includes('58') ? 'thermal-estimate-58' : 'thermal-estimate-80';
  pdfPrintModel(rcQuoteModel(q), 'retail', chosen, { preview: true });
};

window.rcCloseQuickSlipModal = function(){
  document.getElementById('rcQuickSlipBackdrop')?.remove();
  if(window.__rcQuickSlipEsc){
    document.removeEventListener('keydown', window.__rcQuickSlipEsc);
    window.__rcQuickSlipEsc = null;
  }
};

function rcOpenQuickSlipModalForQuote(q, isLiveDraft=false){
  const cfg = typeof pdfConfig === 'function' ? pdfConfig('retail') : {};
  // Locked Option A Quotation / Estimation format (80mm or 58mm) — 1:1 identical across Estimation Page, Quotation History & Format Designer!
  const chosenTpl = cfg.estimateTemplate === 'thermal-estimate-58' ? 'thermal-estimate-58' : 'thermal-estimate-80';
  const estCfg = Object.assign({}, cfg, { estimateTemplate: chosenTpl });
  window.rcCloseQuickSlipModal();
  const m = rcQuoteModel(q);
  const slipHtml = (typeof pdfDocument === 'function')
    ? pdfDocument(m, estCfg, chosenTpl)
    : '<div style="padding:12px;font-weight:700">ESTIMATION · ' + esc(m.reference || '') + ' · ' + esc(rateMoney(q.amount)) + '</div>';

  const bd = cfg.billDesign || {};
  // Locked Option A Modal View ALWAYS stays 100% native Citizen size (never shrunk by A4 fontScale)
  const sc = 1;
  const dk = Math.max(1, Math.min(15, Math.round(Number(bd.printDarkness ?? 10) || 10)));
  const strokePx = dk <= 7 ? '0px' : (dk <= 10 ? ((dk - 7) * 0.055).toFixed(2) + 'px' : (0.16 + (dk - 10) * 0.08).toFixed(2) + 'px');
  const modalW = chosenTpl === 'thermal-estimate-58' ? 'min(300px, 95vw)' : 'min(378px, 95vw)';

  const backdrop = document.createElement('div');
  backdrop.id = 'rcQuickSlipBackdrop';
  backdrop.addEventListener('click', e => { if(e.target === backdrop) window.rcCloseQuickSlipModal(); });
  const waOn = typeof window.glCanAccessWhatsApp === 'function' && window.glCanAccessWhatsApp();
  const footBtns = isLiveDraft
    ? '<button type="button" class="gl-icon-act" data-gl-ico="print" title="Print / PDF" aria-label="Print or Save PDF" onclick="rcCloseQuickSlipModal();rcPrintEstimate()">🖨️</button>'
      + (waOn ? '<button type="button" class="gl-icon-act wa" data-gl-ico="wa" data-gl-wa-feature="1" title="WhatsApp Customer" aria-label="WhatsApp Customer" onclick="rcCloseQuickSlipModal();rcShareQuoteWhatsApp(' + (q?.id ? '\'' + esc(q.id) + '\'' : '') + ')">💬</button>' : '')
      + '<button type="button" class="gl-icon-act danger" data-gl-ico="close" title="Close" aria-label="Close" onclick="rcCloseQuickSlipModal()">✕</button>'
    : '<button type="button" class="gl-icon-act" data-gl-ico="edit" title="Edit Quotation" aria-label="Edit Quotation" onclick="rcCloseQuickSlipModal();rcEditEstimate(\'' + esc(q.id) + '\')">✏️</button>'
      + '<button type="button" class="gl-icon-act" data-gl-ico="print" title="Print / PDF" aria-label="Print or Save PDF" onclick="rcCloseQuickSlipModal();rcPrintSavedEstimate(\'' + esc(q.id) + '\')">🖨️</button>'
      + (waOn ? '<button type="button" class="gl-icon-act wa" data-gl-ico="wa" data-gl-wa-feature="1" title="WhatsApp Customer" aria-label="WhatsApp Customer" onclick="rcCloseQuickSlipModal();rcShareQuoteWhatsApp(\'' + esc(q.id) + '\')">💬</button>' : '')
      + '<button type="button" class="gl-icon-act danger" data-gl-ico="close" title="Close" aria-label="Close" onclick="rcCloseQuickSlipModal()">✕</button>';

  backdrop.innerHTML = '<div id="rcQuickSlipModal" role="dialog" aria-modal="true" aria-label="Quotation Slip ' + esc(m.reference || '') + '" style="width:' + modalW + '">'
    + '<div class="rc-quick-slip-scroll" style="font-size:' + (13 * sc).toFixed(1) + 'px;-webkit-text-stroke:' + strokePx + ' #000">'
    + slipHtml
    + '</div>'
    + '<div class="rc-quick-slip-foot">'
    + '<span class="pill">' + esc(q.status || (isLiveDraft ? 'Live Preview' : 'Draft')) + ' · ' + esc(m.reference || '') + '</span>'
    + '<div class="gl-icon-act-bar" style="display:inline-flex;gap:6px;align-items:center">'
    + footBtns
    + '</div>'
    + '</div>'
    + '</div>';

  document.body.appendChild(backdrop);
  window.__rcQuickSlipEsc = e => { if(e.key === 'Escape') window.rcCloseQuickSlipModal(); };
  document.addEventListener('keydown', window.__rcQuickSlipEsc);
  window.glIconifyTableActions?.();
}

window.rcViewCurrentEstimateSlip = function(){
  const f = document.getElementById('rcEstimateForm');
  if(!f) return say('Open a quotation first.');
  const q = rcEstimateRead(f);
  if(!q.items?.length || q.items.some(x=>!rcQuoteItemValid(x))){
    return say('Add at least one valid jewellery item to open Modal View.');
  }
  rcOpenQuickSlipModalForQuote(q, true);
};

window.rcViewSavedEstimate = function(id, forcedTemplate=null){
  const q = rcDocs('retail-estimate').find(x=>x.id===id);
  if(!q) return say('Quotation not found.');
  if(forcedTemplate){
    return pdfPrintModel(rcQuoteModel(q), 'retail', forcedTemplate, { preview: true });
  }
  rcOpenQuickSlipModalForQuote(q, false);
};

window.rcPrintEstimate = function(forcedTemplate){
  const f = document.getElementById('rcEstimateForm');
  if(!f) return say('Open a quotation first.');
  rcRevealInvalidFields(f);
  const q = rcEstimateRead(f);
  if(!q.customerId || !q.items?.length || q.items.some(x=>!rcQuoteItemValid(x))){
    f.reportValidity?.();
    return say('Complete the customer and jewellery items before printing.');
  }
  const cfg = pdfConfig('retail');
  const rawChosen = forcedTemplate || cfg.estimateTemplate || 'thermal-estimate-80';
  const chosen = String(rawChosen).includes('58') ? 'thermal-estimate-58' : 'thermal-estimate-80';
  pdfPrintModel(rcQuoteModel(q), 'retail', chosen, { preview: false });
};

window.rcPrintSavedEstimate = function(id, forcedTemplate){
  const q = rcDocs('retail-estimate').find(x=>x.id===id);
  if(!q) return say('Quotation not found.');
  const cfg = pdfConfig('retail');
  const rawChosen = forcedTemplate || cfg.estimateTemplate || 'thermal-estimate-80';
  const chosen = String(rawChosen).includes('58') ? 'thermal-estimate-58' : 'thermal-estimate-80';
  pdfPrintModel(rcQuoteModel(q), 'retail', chosen, { preview: false });
};

function rcQuoteWhatsAppText(q,c){
  const cfg=pdfConfig('retail'),model=rcQuoteModel(q);
  const compact=true;
  const shop=cfg.shopName||goldleafContext?.shop_name||db.shopName||'Goldleaf Jewellery';
  const money=value=>rateMoney(value),grams=value=>fmt(value)+'g';
  const generalVisible={huid:cfg.showHuid,gross:cfg.showGrossLess,less:cfg.showGrossLess,net:cfg.showNetWeight,wastage:cfg.showWastage,making:cfg.showMaking,stone:cfg.showStones,stoneCharge:cfg.showStones};
  const field=(key,label,value)=>(generalVisible[key]!==false)?label+': '+value:null;
  const gold=model.invoiceItems.find(it=>String(it.metalType||it.metal||'').toLowerCase()!=='silver'&&!/silver|chandi|925|999/i.test(String(it.product||'')));
  const silver=model.invoiceItems.find(it=>String(it.metalType||it.metal||'').toLowerCase()==='silver'||/silver|chandi|925|999/i.test(String(it.product||'')));
  const gRate=n(gold?.rate)||n(model.goldRate)||n(db.rates?.gold22)||(n(db.rates?.gold24)?Math.round(n(db.rates.gold24)*22/24):0);
  const sRate=n(silver?.rate)||n(model.silverRate)||n(db.rates?.silverBoard)||n(db.rates?.silver);
  const itemLines=[];
  model.invoiceItems.forEach((it,i)=>{
    const details=[field('product','Product',it.product||'—'),field('purity','Purity',it.purity==='—'?(it.purityValue||'—'):it.purity),field('huid','HUID',it.huid||'—'),field('pieces','Pcs',it.pieces||1),field('gross','Gross',grams(it.grossWeight)),field('less','Less',grams(it.lessWeight)),field('net','Net',grams(it.netWeight)),field('wastage','Wastage',n(it.wastage)+(it.wastageMode==='grams'?'g':'%')+(cfg.showWastageAmount!==false?'\n  Amount: '+money(it.wastageAmount):'')),field('making','Making',money(it.makingTotal)),field('hallmark','Hallmark',it.hallmarkCharge!=null?money(it.hallmarkCharge):'—'),field('stone','Stone',n(it.stoneWeight)>0?grams(it.stoneWeight):'—'),field('stoneCharge','Stone charge',money(it.stoneAmount)),field('itemTotal','Item total',money(it.subtotal))].filter(Boolean);
    itemLines.push('*Item '+(i+1)+'*');
    if(compact){for(let j=0;j<details.length;j+=3)itemLines.push(details.slice(j,j+3).join(' | '));}
    else itemLines.push(...details);
    if(i<model.invoiceItems.length-1)itemLines.push('────────────────');
  });
  const appCfg = typeof window.rgaGetAppConfig === 'function' ? (window.rgaGetAppConfig() || {}) : {};
  if (String(appCfg.waTplEstimate || '').trim() && typeof window.glFormatWaTemplate === 'function') {
    const totStr = model.totals?.find(t => /NET ESTIMATE/i.test(String(t[0]||'')))?.[1] || money(q.amount);
    const totalNetWt = grams(model.invoiceItems.reduce((s, it) => s + n(it.netWeight), 0));
    return window.glFormatWaTemplate('estimate', {
      shop,
      customer: c?.name || 'Customer',
      phone: c?.phone || c?.whatsapp || '',
      docNo: q.documentNo || 'Draft',
      date: q.when ? String(q.when).replace('T', ' ') : new Date().toLocaleDateString('en-IN'),
      validUntil: q.validUntil || 'Today',
      items: itemLines.join('\n'),
      itemsShort: model.invoiceItems.map(it => it.product || 'Jewellery').join(', '),
      netWeight: totalNetWt,
      goldRate: gRate > 0 ? money(gRate) : '—',
      silverRate: sRate > 0 ? money(sRate) : '—',
      total: totStr,
      paid: money(q.collectedAmount || 0),
      balance: money(Math.max(0, n(q.amount) - n(q.collectedAmount)))
    });
  }
  const lines=['*'+shop.toUpperCase()+'*',compact?'*ESTIMATE* · Not a tax invoice':'*ESTIMATION / QUOTATION*'];
  if(compact){
    lines.push('Gold '+(gRate>0?money(gRate)+'/g':'—')+' | Silver '+(sRate>0?money(sRate)+'/g':'—'));
  }
  lines.push('No: '+(q.documentNo||'Draft')+' | '+(q.when?String(q.when).replace('T',' '):'Today'));
  lines.push('Customer: '+(c?.name||'Customer')+(c?.phone?' | '+c.phone:''));
  if(!compact&&q.validUntil)lines.push('Valid until: '+q.validUntil);
  lines.push('────────────────');
  lines.push(...itemLines);
  lines.push('────────────────');
  lines.push('*Total product amount: '+money(model.invoiceItems.reduce((sum,it)=>sum+n(it.subtotal),0))+'*');
  if(cfg.showExchange&&model.exchange?.length)model.exchange.forEach(it=>lines.push('Old gold: '+(it.product||'Gold')+' · '+grams(it.grossWeight||it.weight)+' · '+n(it.testingPurity)+'% · '+money(it.rate)+'/g · '+money(it.amount)));
  lines.push('*Estimate settlement*');
  model.totals.forEach(([label,value,highlight])=>lines.push((highlight?'*':'')+label+': '+value+(highlight?'*':'')));
  if(q.notes)lines.push('Note: '+q.notes);
  if(cfg.showTerms)lines.push(cfg.estimateBottomMargin||cfg.footerText||'Thank you!');
  return lines.join('\n');
}

window.rcPrewarmQuoteWa = function(id){
  try {
    if (typeof window.glCanAccessWhatsApp === 'function' && !window.glCanAccessWhatsApp()) return;
    if (typeof window.glPrewarmPdfShare !== 'function') return;
    const f = document.getElementById('rcEstimateForm');
    const q = id ? rcDocs('retail-estimate').find(x => x.id === id) : (f ? rcEstimateRead(f) : null);
    if (!q) return;
    const validItems = (q.items || []).filter(rcQuoteItemValid);
    if (!validItems.length) return;
    const quoteForShare = Object.assign({}, q, { items: validItems });
    const fname = String(quoteForShare.documentNo || 'Quotation').replace(/[^A-Za-z0-9_-]+/g, '-') + '.pdf';
    window.glPrewarmPdfShare(rcQuoteModel(quoteForShare), 'retail', null, fname, false);
  } catch (_) {}
};

function rcResolveCustomerPhoneNorm(customer, fallbackSearchText='') {
  const candidates = [customer?.whatsapp, customer?.phone, customer?.mobile, customer?.alternatePhone, fallbackSearchText];
  for (const cand of candidates) {
    const norm = typeof window.glNormalizeWaPhone === 'function' ? window.glNormalizeWaPhone(cand) : { raw: String(cand||'').replace(/\D+/g,''), local10: String(cand||'').replace(/\D+/g,'').slice(-10), intl: '', valid: false };
    if (norm.valid) return norm;
  }
  return { raw: '', local10: '', intl: '', valid: false };
}

function rcPromptQuickWaPhone(customer, onDone) {
  const modalId = 'rcWaEnterPhoneModal';
  document.getElementById(modalId)?.remove();
  const isDark = document.documentElement.dataset.theme === 'dark';
  const ov = document.createElement('div');
  ov.id = modalId;
  ov.className = 'gl-u-backdrop';
  ov.setAttribute('role', 'dialog');
  ov.setAttribute('aria-modal', 'true');
  ov.innerHTML = '<form id="rcWaEnterPhoneForm" style="background:' + (isDark ? '#18221d' : '#fff') + ';color:' + (isDark ? '#f3efe6' : '#13251c') + ';padding:20px 18px;border-radius:16px;border:2px solid #16a34a;width:min(360px,100%);box-shadow:0 22px 54px rgba(0,0,0,.45)">'
    + '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px"><h3 style="margin:0;font-size:15px">💬 Customer WhatsApp Number</h3><button type="button" onclick="document.getElementById(\'' + modalId + '\')?.remove()" style="border:0;background:transparent;font-size:18px;cursor:pointer;color:inherit">×</button></div>'
    + '<p class="muted" style="margin:0 0 10px;font-size:12px">' + (customer ? ('Enter 10-digit WhatsApp mobile for <b>' + esc(customer.name || 'Customer') + '</b>:') : 'Enter 10-digit customer WhatsApp number:') + '</p>'
    + '<input name="waPhone" type="tel" inputmode="numeric" maxlength="10" pattern="[0-9]{10}" required placeholder="10-digit mobile" oninput="this.value=this.value.replace(/\\D+/g,\'\').slice(0,10)" style="width:100%;box-sizing:border-box;padding:10px 12px;border:1.5px solid #16a34a;border-radius:10px;font-size:16px;font-weight:700;margin-bottom:10px">'
    + '<div style="display:flex;gap:8px"><button type="submit" class="primary" style="flex:1;min-height:38px">Continue WhatsApp →</button></div>'
    + '</form>';
  document.body.appendChild(ov);
  const inp = ov.querySelector('input[name="waPhone"]');
  setTimeout(() => inp?.focus(), 40);
  ov.querySelector('#rcWaEnterPhoneForm').onsubmit = function(ev) {
    ev.preventDefault();
    const clean = String(inp.value || '').replace(/\D+/g, '').slice(0, 10);
    if (clean.length !== 10) return say('Enter an exact 10-digit numeric mobile number.');
    if (customer) {
      customer.whatsapp = clean;
      if (!customer.phone) customer.phone = clean;
      if (!customer.mobile) customer.mobile = clean;
      if (typeof save === 'function') save();
    }
    ov.remove();
    onDone?.(clean);
  };
}

window.rcQuoteCustomerWaClick = function() {
  if (typeof window.glCanAccessWhatsApp === 'function' && !window.glCanAccessWhatsApp()) {
    return say('🔒 WhatsApp Module is not enabled for this shop. Ask Super Admin to turn ON WhatsApp Module under Super Admin → Shops & access.');
  }
  const f = document.getElementById('rcEstimateForm');
  const q = f ? rcEstimateRead(f) : null;
  const cust = q?.customerId ? account(q.customerId, 'customer') : null;
  const typedText = document.getElementById('rcQuoteCustInput')?.value || '';
  const norm = rcResolveCustomerPhoneNorm(cust, typedText);
  const validItems = (q?.items || []).filter(rcQuoteItemValid);
  if (validItems.length && norm.valid) {
    return window.rcShareQuoteWhatsApp('');
  }
  const runVerify = (digits10) => {
    window.glTriggerCustomerWaVerify?.('estcust_' + (cust?.id || 'draft'), { value: digits10 }, ({ phone, verifiedAt }) => {
      if (cust) {
        cust.whatsappVerified = true;
        cust.whatsappVerifiedPhone = phone;
        cust.whatsappVerifiedAt = verifiedAt;
        if (!cust.whatsapp) cust.whatsapp = phone;
        if (!cust.phone) cust.phone = phone;
        if (typeof save === 'function') save();
        render();
      }
    });
  };
  if (norm.local10.length === 10) return runVerify(norm.local10);
  return rcPromptQuickWaPhone(cust, runVerify);
};

window.rcShareQuoteWhatsApp = function(id){
  if (typeof window.glCanAccessWhatsApp === 'function' && !window.glCanAccessWhatsApp()) {
    return say('🔒 WhatsApp Module is not enabled for this shop. Ask Super Admin to enable WhatsApp Module under Super Admin → Shops & access.');
  }
  const q = id ? rcDocs('retail-estimate').find(x=>x.id===id) : rcEstimateRead(document.getElementById('rcEstimateForm'));
  if(!q) return say('Quotation not found.');
  const validItems = (q.items || []).filter(rcQuoteItemValid);
  if(!validItems.length) return say('Add at least one complete jewellery item first to share via WhatsApp.');

  const typedSearch = (!id && document.getElementById('rcQuoteCustInput')?.value) || '';
  let customer = q.customerId ? account(q.customerId, 'customer') : null;
  let norm = rcResolveCustomerPhoneNorm(customer, !q.customerId ? typedSearch : '');
  if(!customer && !norm.valid){
    const custIn = document.getElementById('rcQuoteCustInput');
    if (custIn) { custIn.focus(); rcQuoteCustSearchInput?.(custIn); }
    return say('Select a customer (or type a 10-digit mobile number) before sending on WhatsApp.');
  }
  if(!norm.valid){
    return rcPromptQuickWaPhone(customer, () => window.rcShareQuoteWhatsApp(id));
  }
  const customerObj = customer || { name: 'Customer', phone: norm.local10, whatsapp: norm.local10 };
  const quoteForShare = Object.assign({}, q, { items: validItems });
  const phone = norm.intl;

  document.getElementById('rcWaChoiceModal')?.remove();
  const cfg=pdfConfig('retail');
  const modeInfo = typeof window.glGetWaDispatchMode === 'function' ? window.glGetWaDispatchMode() : { apiConfigured: false, launchMode: 'web', quickAction: 'ask', isMobileUa: false, modeLabel: 'WhatsApp Web (Warm Tab Reuse)' };
  const shopName = cfg.shopName || goldleafContext?.shop_name || db.shopName || 'Goldleaf Jewellery';
  const chosen=cfg.estimateTemplate||'detailed-estimate';
  const fname=String(quoteForShare.documentNo||'Quotation').replace(/[^A-Za-z0-9_-]+/g,'-')+'.pdf';
  const quoteModel = rcQuoteModel(quoteForShare);

  // 1-Click Lightning Action when configured in Settings -> WhatsApp Integration
  if (modeInfo.quickAction === 'sms') {
    const text = rcQuoteWhatsAppText(quoteForShare, customerObj);
    if (typeof window.glSendWhatsAppMessage === 'function') {
      window.glSendWhatsAppMessage({ phone, text, shopName, successToast: '✓ Quotation sent to +' + phone + '.', fallbackToast: '⚡ WhatsApp opened with quotation for +' + phone + '.' });
    }
    return;
  }
  if (modeInfo.quickAction === 'pdf' && typeof window.pdfShareOrDownload === 'function') {
    window.pdfShareOrDownload(quoteModel, 'retail', null, phone, fname);
    return;
  }

  // Pre-build & cache PDF blob in the background immediately while modal opens (0ms wait on click!)
  const warmEntry = typeof window.glPrewarmPdfShare === 'function' ? window.glPrewarmPdfShare(quoteModel, 'retail', null, fname, true) : null;

  const isVerified = !!(customerObj.whatsappVerified && String(customerObj.whatsappVerifiedPhone || '') === norm.local10);
  const backdrop=document.createElement('div');
  backdrop.id='rcWaChoiceModal';
  backdrop.className='retail-modal-backdrop';
  backdrop.innerHTML='<section class="retail-modal" role="dialog" aria-modal="true" aria-labelledby="rcWaChoiceTitle" style="width:min(450px,100%);padding:22px">'
    +'<header class="retail-modal-head"><div><h2 id="rcWaChoiceTitle">⚡ WhatsApp Quotation</h2><p>Send <strong>'+esc(quoteForShare.documentNo||'Quotation')+'</strong> to '+esc(customerObj.name||'Customer')+' (+'+esc(phone)+') '+(isVerified?'<span class="gl-wa-badge" style="display:inline-flex">✓ Verified</span>':'')+'</p></div><button type="button" onclick="this.closest(\'.retail-modal-backdrop\').remove()">×</button></header>'
    +'<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;font-size:11.3px;padding:7px 10px;border-radius:8px;margin-top:8px;background:'+(modeInfo.apiConfigured?'#f0fdf4':'#f8fafc')+';border:1px solid '+(modeInfo.apiConfigured?'#86efac':'#cbd5e1')+';color:'+(modeInfo.apiConfigured?'#166534':'#334155')+'">'
    +'<span id="rcWaModeLbl">'+(modeInfo.apiConfigured?'✅ ':'⚡ ')+esc(modeInfo.modeLabel)+'</span>'
    +(!modeInfo.apiConfigured && !modeInfo.isMobileUa ? '<span style="display:inline-flex;gap:4px"><button type="button" id="rcWaLaunchWebBtn" style="min-height:24px;padding:1px 8px;font-size:10.5px;border-radius:999px;font-weight:750;'+(modeInfo.launchMode!=='app'?'background:#0f4c32;color:#fff;border-color:#0f4c32':'')+'">🌐 Web</button><button type="button" id="rcWaLaunchAppBtn" style="min-height:24px;padding:1px 8px;font-size:10.5px;border-radius:999px;font-weight:750;'+(modeInfo.launchMode==='app'?'background:#0f4c32;color:#fff;border-color:#0f4c32':'')+'">⚡ App</button></span>' : '')
    +'</div>'
    +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px">'
    +'<button type="button" id="rcWaSendSmsBtn" class="primary" style="min-height:56px;font-weight:750">💬 SMS / Letter<br><small style="font-weight:500;opacity:.88">Instant · 0ms</small></button>'
    +'<button type="button" id="rcWaSendPdfBtn" style="min-height:56px;font-weight:750;background:#143d2b;color:#f7eed6;border-color:#c89d3c">📄 PDF<br><small id="rcWaPdfSpeedLbl" style="font-weight:500;opacity:.9">'+(warmEntry?.resolvedBlob?('⚡ Ready · '+warmEntry.kb+' KB'):'⚡ Pre-building…')+'</small></button>'
    +'</div>'
    +'<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:12px;padding-top:10px;border-top:1px solid var(--line,#e2e8f0)">'
    +'<button type="button" onclick="document.getElementById(\'rcWaChoiceModal\')?.remove();window.rgaOpenSetting&&rgaOpenSetting(\'WhatsApp\',\'WhatsApp Integration\')" style="min-height:30px;padding:3px 9px;font-size:11px;font-weight:650">✎ PDF &amp; Message Format</button>'
    +'<button type="button" id="rcWaVerifyNumBtn" style="min-height:30px;padding:3px 10px;font-size:11.3px;font-weight:700">🔒 Verify +91 '+esc(norm.local10)+'</button>'
    +'</div></section>';
  backdrop.addEventListener('click',e=>{if(e.target===backdrop)backdrop.remove();});
  document.body.append(backdrop);

  if (warmEntry?.blobPromise) {
    warmEntry.blobPromise.then(() => {
      const lbl = document.getElementById('rcWaPdfSpeedLbl');
      if (lbl) lbl.textContent = '⚡ Ready · ' + (warmEntry.kb || 65) + ' KB';
    }).catch(() => {});
  }
  const syncLaunchBtns = (m) => {
    window.glSetWaLaunchMode?.(m);
    const wb = document.getElementById('rcWaLaunchWebBtn');
    const ab = document.getElementById('rcWaLaunchAppBtn');
    const ml = document.getElementById('rcWaModeLbl');
    if (wb) wb.style.cssText = 'min-height:24px;padding:1px 8px;font-size:10.5px;border-radius:999px;font-weight:750;' + (m !== 'app' ? 'background:#0f4c32;color:#fff;border-color:#0f4c32' : '');
    if (ab) ab.style.cssText = 'min-height:24px;padding:1px 8px;font-size:10.5px;border-radius:999px;font-weight:750;' + (m === 'app' ? 'background:#0f4c32;color:#fff;border-color:#0f4c32' : '');
    if (ml) ml.textContent = '⚡ ' + (m === 'app' ? 'Instant WhatsApp Desktop App (whatsapp://)' : 'WhatsApp Web (Warm Tab Reuse)');
  };
  document.getElementById('rcWaLaunchWebBtn')?.addEventListener('click', () => syncLaunchBtns('web'));
  document.getElementById('rcWaLaunchAppBtn')?.addEventListener('click', () => syncLaunchBtns('app'));

  document.getElementById('rcWaSendSmsBtn').onclick=()=>{
    backdrop.remove();
    const text = rcQuoteWhatsAppText(quoteForShare, customerObj);
    if (typeof window.glSendWhatsAppMessage === 'function') {
      window.glSendWhatsAppMessage({ phone, text, shopName, successToast: '✓ Quotation sent to +' + phone + '.', fallbackToast: '⚡ WhatsApp opened with quotation for +' + phone + '.' });
    } else {
      window.glOpenSingleWhatsappTab?window.glOpenSingleWhatsappTab('https://web.whatsapp.com/send?phone='+phone+'&text='+encodeURIComponent(text),phone,text):window.open('https://web.whatsapp.com/send?phone='+phone+'&text='+encodeURIComponent(text),'gl_whatsapp_web');
    }
  };
  document.getElementById('rcWaSendPdfBtn').onclick=()=>{
    backdrop.remove();
    if(typeof window.pdfShareOrDownload==='function'){
      window.pdfShareOrDownload(quoteModel,'retail',null,phone,fname);
    }else{
      pdfPrintModel(quoteModel,'retail',chosen);
      window.glOpenSingleWhatsappTab?window.glOpenSingleWhatsappTab('https://web.whatsapp.com/send?phone='+phone,phone,''):window.open('https://web.whatsapp.com/send?phone='+phone,'gl_whatsapp_web');
    }
  };
  document.getElementById('rcWaVerifyNumBtn').onclick=()=>{
    backdrop.remove();
    window.glTriggerCustomerWaVerify?.('estcust_' + (customer?.id || 'draft'), { value: norm.local10 }, ({ phone: verPhone, verifiedAt }) => {
      if (customer) {
        customer.whatsappVerified = true;
        customer.whatsappVerifiedPhone = verPhone;
        customer.whatsappVerifiedAt = verifiedAt;
        if (typeof save === 'function') save();
      }
    });
  };
};

window.rcConvert = async function(id){
  const q = rcDocs('retail-estimate').find(x=>x.id===id);
  if(!q) return;
  const existingSale = q.convertedSaleId && Array.isArray(db.sales)
    ? db.sales.find(x => x && x.id === q.convertedSaleId)
    : null;
  if(existingSale || q.status === 'Converted'){
    const billLbl = existingSale?.documentNo || q.convertedBillNo || 'linked bill';
    if(!(await glModalConfirm('Quotation ' + q.documentNo + ' is already converted to Sales Bill ' + billLbl + '. Open another new Sales Bill from this Quotation?'))) return;
  } else {
    if(!(await glModalConfirm('Convert Quotation ' + q.documentNo + ' into a Retail Sales Bill?'))) return;
  }
  rcSection = 'Bill';
  rcEstimateEdit = '';
  rbOpen('Bill');
  setTimeout(()=>{
    const f = document.getElementById('customerSaleForm');
    if(!f) return;
    if(f.elements.sourceQuoteId) f.elements.sourceQuoteId.value = q.id || '';
    if(f.elements.sourceQuoteNo) f.elements.sourceQuoteNo.value = q.documentNo || '';
    f.elements.partyId.value = q.customerId;
    syncSaleAccount(f);
    f.elements.when.value = q.when || rbNow();
    f.elements.documentNo.value = ''; // Generate fresh bill number or leave empty
    if(f.elements.reference) f.elements.reference.value = [q.sourceOrderNo ? ('Order: ' + q.sourceOrderNo) : '', 'Quote: ' + q.documentNo].filter(Boolean).join(' · ');
    const rlNote = q.orderRateLock?.summaryLine ? ('🔒 Rate Lock: ' + q.orderRateLock.summaryLine) : '';
    const mergedNotes = [rlNote, q.notes || ''].filter(Boolean).join(' | ');
    if(f.elements.notes && mergedNotes) f.elements.notes.value = mergedNotes;
    if(q.sourceOrderId){
      const linkedOrd = rcDocs('retail-order').find(o => o.id === q.sourceOrderId);
      if(linkedOrd){
        linkedOrd.convertedToBill = true;
        linkedOrd.status = 'Closed';
        linkedOrd.deliveryDate = q.orderRateLock?.deliveryDate || new Date().toISOString().slice(0, 10);
        linkedOrd.history = [{ at: new Date().toISOString(), action: 'Converted to Sales Bill via Estimate ' + q.documentNo, status: 'Closed', by: goldleafContext?.user_email || 'Staff' }, ...(linkedOrd.history || [])];
        linkedOrd.updatedAt = new Date().toISOString();
        save();
      }
    }
    
    // Replace items
    const tb = f.querySelector('#rbItemsTable');
    if(tb){
      tb.querySelectorAll('.rb-item').forEach(r => r.remove());
      const markup = q.items.map((x, i) => rbItemMarkup(x, i)).join('');
      tb.querySelector('tfoot').insertAdjacentHTML('beforebegin', markup);
    }
    
    if(f.elements.discountMode) f.elements.discountMode.value = 'amount';
    if(f.elements.discountValue) f.elements.discountValue.value = q.discount;
    if(f.elements.roundMode) f.elements.roundMode.value = rcQuoteRoundMode(q.roundMode);
    if(f.elements.taxTreatment && q.taxTreatment) f.elements.taxTreatment.value = q.taxTreatment;
    if(f.elements.gstEnabled) f.elements.gstEnabled.checked = q.gstEnabled;
    if(f.elements.gstRate) f.elements.gstRate.value = q.gstRate || 3;
    if(f.elements.gstMode && q.gstMode) f.elements.gstMode.value = q.gstMode;
    if(f.elements.giftVoucherCode && q.giftVoucherCode) f.elements.giftVoucherCode.value = q.giftVoucherCode;
    if(f.elements.chitMappingId) {
      f.elements.chitMappingId.value = q.chitMappingId || '';
      if(typeof window.rbSyncChitUI === 'function') window.rbSyncChitUI(f, false);
      if(f.elements.considerChitWeight && q.considerChitWeight !== undefined) f.elements.considerChitWeight.checked = !!q.considerChitWeight;
      if(f.elements.chitBonus && q.chitBonus !== undefined) f.elements.chitBonus.value = n(q.chitBonus).toFixed(2);
      if(f.elements.chitDeduction && q.chitDeduction !== undefined) f.elements.chitDeduction.value = n(q.chitDeduction).toFixed(2);
    }
    
    const ogItems = rcNormalizeOldGoldItems(q);
    if(ogItems.length > 0){
      toggleOldGold(true);
      const ogContainer = document.getElementById('oldGoldLines');
      if(ogContainer && typeof exchangeLineMarkup === 'function'){
        ogContainer.innerHTML = ogItems.map(item => exchangeLineMarkup({
          product: item.remarks || item.type || item.product || 'Old Jewellery',
          weight: n(item.netWeight ?? item.gross),
          purity: 22,
          testingPurity: n(item.testing || 91.6),
          rate: n(item.pureRate || (n(item.testing) > 0 && n(item.rate) > 0 ? rbRound(n(item.rate) * 100 / n(item.testing)) : 0) || q.exchangePureRate || q.goldRate),
          amount: n(item.amount)
        })).join('');
      } else {
        const row = document.querySelector('#oldGoldLines .exchange-line');
        if(row){
          row.querySelector('[data-exchange="product"]').value = q.exchangeProduct || 'Old Jewellery';
          if(q.exchangeNet > 0 || q.exchangeGross > 0) row.querySelector('[data-exchange="weight"]').value = q.exchangeNet || q.exchangeGross;
          if(q.exchangeTesting > 0) row.querySelector('[data-exchange="testingPurity"]').value = q.exchangeTesting;
          if(q.exchangeRate || q.goldRate) row.querySelector('[data-exchange="rate"]').value = q.exchangeRate || q.goldRate;
          const amtInput = row.querySelector('[data-exchange="amount"]');
          if(amtInput && n(q.exchangeAmount) > 0) amtInput.value = q.exchangeAmount;
        }
      }
    }
    const qModel = typeof window.rcQuoteModel === 'function' ? window.rcQuoteModel(q) : null;
    const qBill = qModel?._meta?.bill;
    const netCap = Math.max(0, rbRound(qBill && qBill.amount !== undefined ? qBill.amount : n(q.amount)));
    const rawColAmt = qBill && qBill.collectedAmount !== undefined ? n(qBill.collectedAmount) : n(q.collectedAmount);
    const hasExcess = rawColAmt > netCap && netCap >= 0;
    const exAmt = hasExcess ? rbRound(rawColAmt - netCap) : 0;
    const keepAdvance = hasExcess && String(q.excessReturnMethod || 'Cash') === 'Keep as Advance';
    if(f.elements.excessAdvanceAmount) f.elements.excessAdvanceAmount.value = keepAdvance ? exAmt.toFixed(2) : '';
    if(f.elements.excessAdvanceMethod) f.elements.excessAdvanceMethod.value = keepAdvance ? (q.collectedMethod || (Array.isArray(q.collections) && q.collections[0]?.method) || 'Cash') : '';
    const exNote = hasExcess ? ('Excess ' + rateMoney(exAmt) + (keepAdvance ? ' (Kept as Advance)' : ' (Returned · ' + (q.excessReturnMethod || 'Cash') + (q.excessReturnReference ? ': ' + q.excessReturnReference : '') + ')')) : '';
    let remCap = netCap;
    const cappedCollections = hasExcess
      ? (Array.isArray(q.collections) && q.collections.length
          ? q.collections.map(c => {
              const take = Math.min(remCap, rbRound(n(c.amount)));
              remCap = Math.max(0, rbRound(remCap - take));
              return take > 0 ? Object.assign({}, c, { amount: take, reference: [c.reference || ('Quote ' + q.documentNo), exNote].filter(Boolean).join(' · ') }) : null;
            }).filter(Boolean)
          : [])
      : q.collections;
    if(hasExcess && (!cappedCollections || !cappedCollections.length) && netCap > 0){
      cappedCollections.push({ method: (q.collections?.[0]?.method || q.collectedMethod || 'Cash'), amount: netCap, reference: [q.collectedReference || ('Quote ' + q.documentNo), exNote].filter(Boolean).join(' · ') });
    }
    const cappedTotal = hasExcess ? netCap : rawColAmt;
    if(Array.isArray(cappedCollections) && cappedCollections.length > 0){
      const cBox = f.querySelector('#rbCollections');
      if(cBox && typeof rbCollectionRow === 'function'){
        cBox.innerHTML = cappedCollections.map(c => rbCollectionRow(c)).join('');
      }
      const dirAmt = f.querySelector('#rbDirectAmount');
      if(dirAmt) dirAmt.value = cappedTotal;
      const dirMeth = f.querySelector('#rbDirectMethod');
      if(dirMeth && cappedCollections[0]) dirMeth.value = cappedCollections[0].method;
      const dirRef = f.querySelector('#rbDirectRef');
      if(dirRef) dirRef.value = cappedCollections[0]?.reference || q.collectedReference || ('Advance from Quote ' + q.documentNo);
      const totIn = f.querySelector('#rbTotalCollectedInput');
      if(totIn) totIn.value = cappedTotal;
    } else if(cappedTotal > 0){
      const cRow = f.querySelector('#rbCollections .rb-collection-row');
      if(cRow){
        const amtIn = cRow.querySelector('[data-collection="amount"]');
        if(amtIn) amtIn.value = cappedTotal;
        const methSel = cRow.querySelector('[data-collection="method"]');
        if(methSel && q.collectedMethod) methSel.value = q.collectedMethod;
        const refIn = cRow.querySelector('[data-collection="reference"]');
        if(refIn) refIn.value = q.collectedReference || ('Advance from Quote ' + q.documentNo);
      }
      const dirAmt = f.querySelector('#rbDirectAmount');
      if(dirAmt) dirAmt.value = cappedTotal;
      const dirMeth = f.querySelector('#rbDirectMethod');
      if(dirMeth && q.collectedMethod) dirMeth.value = q.collectedMethod;
      const dirRef = f.querySelector('#rbDirectRef');
      if(dirRef) dirRef.value = q.collectedReference || ('Advance from Quote ' + q.documentNo);
      const totIn = f.querySelector('#rbTotalCollectedInput');
      if(totIn) totIn.value = cappedTotal;
    }
    const combinedRetItems = [
      ...(Array.isArray(q.salesReturnItems) ? q.salesReturnItems : []),
      ...(Array.isArray(q.quotationReturnItems) ? q.quotationReturnItems.map(x => Object.assign({}, x, {
        returnId: '',
        localKey: 'from-qr-' + (x.id || Date.now()),
        reason: 'Quotation Return (' + (x.sourceQuoteNo || q.documentNo || '') + ')'
      })) : [])
    ];
    if(combinedRetItems.length > 0 && typeof window.glSetContextSalesReturns === 'function'){
      window.glSetContextSalesReturns(f, combinedRetItems);
    }
    rbMarkDirty(f);
    rbRecalc(f);
    say('Quotation ' + q.documentNo + ' successfully converted to Sales Bill. Review items and save.');
  }, 50);
};

function rcPopulateOldGoldFormFields(form, item=null){
  if(!form) return;
  const typeVal = item?.type || 'Old Gold';
  if(form.elements.exchangeType){
    form.elements.exchangeType.innerHTML = rcOldGoldTypeOptions(typeVal);
    form.elements.exchangeType.value = typeVal;
  }
  const pureRate = n(item?.pureRate) > 0 ? n(item.pureRate) : rcGetPureRateFromRateBook(typeVal, form);
  const testing = n(item?.testing) > 0 ? n(item.testing) : 91.6;
  const calcRate = pureRate > 0 ? rbRound(pureRate * testing / 100) : 0;
  const rateVal = n(item?.rate) > 0 ? n(item.rate) : calcRate;
  const lessType = item?.lessType === 'percent' ? 'percent' : 'grams';
  const grossVal = n(item?.gross) > 0 ? item.gross : '';
  const lessVal = n(item?.less) > 0 ? item.less : '';
  const netVal = n(item?.netWeight) > 0 ? Number(item.netWeight).toFixed(3) : (n(item?.gross) > 0 ? Number(item.gross).toFixed(3) : '');
  const amtVal = n(item?.amount) > 0 ? Number(item.amount).toFixed(2) : '';
  const remarksVal = item ? String(item.remarks ?? '') : '';

  if(form.elements.exchangeGross) form.elements.exchangeGross.value = grossVal;
  if(form.elements.exchangeLessType) form.elements.exchangeLessType.value = lessType;
  const lessLbl = document.getElementById('rcOgLessLabel');
  if(lessLbl) lessLbl.textContent = 'Less (' + (lessType === 'percent' ? '%' : 'g') + ')';
  if(form.elements.exchangeLess) form.elements.exchangeLess.value = lessVal;
  if(form.elements.exchangeNet) form.elements.exchangeNet.value = netVal;
  if(form.elements.exchangePureRate) form.elements.exchangePureRate.value = pureRate > 0 ? pureRate : '';
  if(form.elements.exchangeTesting) form.elements.exchangeTesting.value = testing;
  if(form.elements.exchangeRate){
    form.elements.exchangeRate.dataset.manualRate = item?.manualRate ? '1' : '0';
    form.elements.exchangeRate.value = rateVal > 0 ? rateVal.toFixed(2) : '';
  }
  if(form.elements.exchangeAmount){
    form.elements.exchangeAmount.dataset.manualAmount = '0';
    form.elements.exchangeAmount.value = amtVal;
  }
  if(form.elements.exchangeProduct) form.elements.exchangeProduct.value = remarksVal;
}

function rcSyncOldGoldUI(){
  const form = document.getElementById('rcEstimateForm');
  if(!form) return;
  const textInputs = [
    form.elements.exchangeGross,
    form.elements.exchangeLess,
    form.elements.exchangePureRate,
    form.elements.exchangeTesting,
    form.elements.exchangeRate,
    form.elements.exchangeAmount,
    form.elements.exchangeProduct
  ];
  textInputs.forEach(inp => {
    if(!inp) return;
    inp.readOnly = !!rcOldGoldFormLocked;
    inp.classList.toggle('rc-og-input-locked', !!rcOldGoldFormLocked);
  });
  const selects = [
    form.elements.exchangeType,
    form.elements.exchangeLessType
  ];
  selects.forEach(sel => {
    if(!sel) return;
    sel.classList.toggle('rc-og-input-locked', !!rcOldGoldFormLocked);
  });
  if(form.elements.exchangeNet){
    form.elements.exchangeNet.readOnly = true;
  }

  const statusEl = document.getElementById('rcOgFormStatus');
  if(statusEl){
    statusEl.classList.remove('rc-og-status-saved', 'rc-og-status-editing', 'rc-og-status-entry');
    const activeIdx = rcOldGoldEditId ? (rcOldGoldItems.findIndex(x => x.id === rcOldGoldEditId) + 1) : 0;
    const activeItem = rcOldGoldEditId ? rcOldGoldItems.find(x => x.id === rcOldGoldEditId) : null;
    const activeLabel = activeItem ? ((activeItem.type || 'Old Gold') + (activeItem.remarks ? ' · ' + activeItem.remarks : '')) : 'Old Gold';
    if(rcOldGoldFormLocked && rcOldGoldEditId){
      statusEl.classList.add('rc-og-status-saved');
      statusEl.textContent = '✓ Item #' + activeIdx + ' Saved (' + activeLabel + ') — Click "Edit" to modify or "+ Add Item" for next item';
    } else if(!rcOldGoldFormLocked && rcOldGoldEditId){
      statusEl.classList.add('rc-og-status-editing');
      statusEl.textContent = '✎ Editing Item #' + activeIdx + ' (' + activeLabel + ') — Update fields & click "Save"';
    } else {
      statusEl.classList.add('rc-og-status-entry');
      statusEl.textContent = '🪙 Entering Old Gold Item #' + (rcOldGoldItems.length + 1) + (rcOldGoldItems.length > 0 ? ' (' + rcOldGoldItems.length + ' saved below)' : '');
    }
  }

  const listEl = document.getElementById('rcOldGoldItemsList');
  if(listEl){
    listEl.innerHTML = rcRenderOldGoldItemsMarkup(form);
  }
}

function rcAutoSaveOldGoldDraft(form, silent=true){
  if(!form) return false;
  const ogData = rcCollectOldGoldData(form);
  const draft = ogData.draftItem;
  if(rcOldGoldFormLocked || (draft.gross <= 0 && draft.amount <= 0)) return false;
  if(rcOldGoldEditId){
    const idx = rcOldGoldItems.findIndex(x => x.id === rcOldGoldEditId);
    const savedItem = Object.assign({}, draft, {
      id: rcOldGoldEditId,
      remarks: draft.remarks || rcOldGoldItems[idx]?.remarks || '',
      product: draft.remarks || draft.type || ('Old Gold #' + (idx + 1))
    });
    if(idx >= 0) rcOldGoldItems[idx] = savedItem;
    rcPopulateOldGoldFormFields(form, savedItem);
    rcOldGoldFormLocked = true;
    rcSyncOldGoldUI();
    rcRecalc();
    if(!silent) say('Old Exchange item updated.');
    return true;
  }
  const newId = 'og-' + (rcOldGoldItems.length + 1) + '-' + Date.now();
  const savedItem = Object.assign({}, draft, {
    id: newId,
    product: draft.remarks || draft.type || ('Old Gold #' + (rcOldGoldItems.length + 1))
  });
  rcOldGoldItems.push(savedItem);
  rcPopulateOldGoldFormFields(form, savedItem);
  rcOldGoldEditId = newId;
  rcOldGoldFormLocked = true;
  rcSyncOldGoldUI();
  rcRecalc();
  if(!silent) say('Old Exchange item saved.');
  return true;
}

window.rcCloseOldGoldDrawer = function(){
  const form = document.getElementById('rcEstimateForm');
  rcAutoSaveOldGoldDraft(form, false);
  const drawer = document.getElementById('rcPosDrawer_oldgold');
  const pill = document.getElementById('rcPill_oldgold');
  if(drawer) drawer.classList.remove('rc-drawer-open');
  if(pill) pill.classList.remove('active');
  rcRecalc();
};

window.rcOldGoldSaveItem = function(closeAfter=true){
  const form = document.getElementById('rcEstimateForm');
  if(!form) return;
  const ogData = rcCollectOldGoldData(form);
  const draft = ogData.draftItem;

  if(draft.gross <= 0 && draft.amount <= 0){
    if(rcOldGoldItems.length > 0 && closeAfter){
      window.rcCloseOldGoldDrawer();
      return;
    }
    say('Enter Old Exchange weight or amount to save.');
    form.elements.exchangeGross?.focus();
    return;
  }

  if(rcOldGoldEditId){
    const idx = rcOldGoldItems.findIndex(x => x.id === rcOldGoldEditId);
    const savedItem = Object.assign({}, draft, {
      id: rcOldGoldEditId,
      remarks: draft.remarks || rcOldGoldItems[idx]?.remarks || '',
      product: draft.remarks || draft.type || ('Old Gold #' + (idx + 1))
    });
    if(idx >= 0){
      rcOldGoldItems[idx] = savedItem;
    }
    rcPopulateOldGoldFormFields(form, savedItem);
    rcOldGoldFormLocked = true;
    rcSyncOldGoldUI();
    rcRecalc();
    say('Old Exchange item updated.');
  } else {
    const newId = 'og-' + (rcOldGoldItems.length + 1) + '-' + Date.now();
    const savedItem = Object.assign({}, draft, {
      id: newId,
      product: draft.remarks || draft.type || ('Old Gold #' + (rcOldGoldItems.length + 1))
    });
    rcOldGoldItems.push(savedItem);
    rcPopulateOldGoldFormFields(form, savedItem);
    rcOldGoldEditId = newId;
    rcOldGoldFormLocked = true;
    rcSyncOldGoldUI();
    rcRecalc();
    say('Old Exchange item saved.');
  }

  if(closeAfter !== false){
    const drawer = document.getElementById('rcPosDrawer_oldgold');
    const pill = document.getElementById('rcPill_oldgold');
    if(drawer) drawer.classList.remove('rc-drawer-open');
    if(pill) pill.classList.remove('active');
    rcRecalc();
  }
};

window.rcOldGoldEditTrigger = function(){
  const form = document.getElementById('rcEstimateForm');
  if(!form) return;
  if(rcOldGoldEditId && rcOldGoldFormLocked){
    rcOldGoldFormLocked = false;
    rcSyncOldGoldUI();
    rcRecalc();
    form.elements.exchangeGross?.focus();
    return;
  }
  if(rcOldGoldItems.length > 0){
    const targetId = rcOldGoldEditId || rcOldGoldItems[rcOldGoldItems.length - 1].id;
    window.rcOldGoldEditItem(targetId);
    return;
  }
  rcOldGoldFormLocked = false;
  rcSyncOldGoldUI();
  form.elements.exchangeGross?.focus();
};

window.rcOldGoldEditItem = function(id){
  const form = document.getElementById('rcEstimateForm');
  if(!form) return;
  const item = rcOldGoldItems.find(x => x.id === id);
  if(!item) return;
  rcOldGoldEditId = item.id;
  rcOldGoldFormLocked = false;
  rcPopulateOldGoldFormFields(form, item);
  rcSyncOldGoldUI();
  rcRecalc();
  form.elements.exchangeGross?.focus();
};

window.rcOldGoldAddItem = function(){
  const form = document.getElementById('rcEstimateForm');
  if(!form) return;
  const ogData = rcCollectOldGoldData(form);
  const draft = ogData.draftItem;

  if(!rcOldGoldFormLocked && (draft.gross > 0 || draft.amount > 0)){
    if(rcOldGoldEditId){
      const idx = rcOldGoldItems.findIndex(x => x.id === rcOldGoldEditId);
      if(idx >= 0){
        rcOldGoldItems[idx] = Object.assign({}, draft, {
          id: rcOldGoldEditId,
          remarks: draft.remarks || rcOldGoldItems[idx]?.remarks || '',
          product: draft.remarks || draft.type || ('Old Gold #' + (idx + 1))
        });
      }
    } else {
      rcOldGoldItems.push(Object.assign({}, draft, {
        id: 'og-' + (rcOldGoldItems.length + 1) + '-' + Date.now(),
        product: draft.remarks || draft.type || ('Old Gold #' + (rcOldGoldItems.length + 1))
      }));
    }
  }

  rcOldGoldEditId = '';
  rcOldGoldFormLocked = false;
  rcPopulateOldGoldFormFields(form, null);
  rcSyncOldGoldUI();
  rcRecalc();
  form.elements.exchangeGross?.focus();
};

window.rcOldGoldClearForm = function(){
  const form = document.getElementById('rcEstimateForm');
  if(!form) return;
  const fRemarks = String(form.elements.exchangeProduct?.value || '').trim();
  const fGross = n(form.elements.exchangeGross?.value);
  const fAmount = n(form.elements.exchangeAmount?.value);

  if(rcOldGoldEditId){
    if(rcOldGoldItems.length <= 1){
      rcOldGoldItems = [];
    }
    rcOldGoldEditId = '';
    rcOldGoldFormLocked = false;
  } else if(!fRemarks && fGross <= 0 && fAmount <= 0 && rcOldGoldItems.length > 0){
    rcOldGoldItems = [];
  }

  rcPopulateOldGoldFormFields(form, null);
  rcSyncOldGoldUI();
  rcRecalc();
};

window.rcOldGoldRemoveItem = function(id){
  const form = document.getElementById('rcEstimateForm');
  rcOldGoldItems = rcOldGoldItems.filter(x => x.id !== id);
  if(rcOldGoldEditId === id){
    if(rcOldGoldItems.length > 0){
      const last = rcOldGoldItems[rcOldGoldItems.length - 1];
      rcOldGoldEditId = last.id;
      rcOldGoldFormLocked = true;
      rcPopulateOldGoldFormFields(form, last);
    } else {
      rcOldGoldEditId = '';
      rcOldGoldFormLocked = false;
      rcPopulateOldGoldFormFields(form, null);
    }
  }
  rcSyncOldGoldUI();
  rcRecalc();
};

window.rcOldGoldClearAll = function(){
  const form = document.getElementById('rcEstimateForm');
  rcOldGoldItems = [];
  rcOldGoldEditId = '';
  rcOldGoldFormLocked = false;
  rcPopulateOldGoldFormFields(form, null);
  rcSyncOldGoldUI();
  rcRecalc();
};

window.rcOldGoldTypeChanged = function(sel){
  const form = document.getElementById('rcEstimateForm');
  if(!form) return;
  if(rcOldGoldFormLocked){ rcOldGoldFormLocked = false; if(typeof rcSyncOldGoldUI === 'function') rcSyncOldGoldUI(); }
  const val = sel?.value || 'Old Gold';
  if(val === '__new__'){
    sel.value = 'Old Gold';
    window.rcOldGoldCreateNewType();
    return;
  }
  const defs = rcGetOldGoldTypeDefs();
  const def = defs.find(d => d.name.toLowerCase() === val.toLowerCase());
  const defRateSource = def?.rateSource === 'cashRate' ? 'cashRate' : 'rateBook';
  if(def && n(def.touch) > 0 && form.elements.exchangeTesting){
    form.elements.exchangeTesting.value = def.touch;
  }
  if(form.elements.exchangePureSource){
    form.elements.exchangePureSource.value = defRateSource;
  }
  const bookPure = rcGetPureRateFromRateBook(val, form, defRateSource);
  if(bookPure > 0 && form.elements.exchangePureRate){
    form.elements.exchangePureRate.value = bookPure;
  }
  window.rcOldGoldFieldChanged();
};

window.rcOpenOldGoldTypeModal = function(editingName = ''){
  document.getElementById('rcNewOldGoldTypeModal')?.remove();
  
  let currentName = '';
  let currentMetal = 'Gold';
  let currentTouch = 91.6;
  let currentRateSource = 'rateBook';
  const isEditing = !!(editingName && typeof editingName === 'string');
  
  if(isEditing){
    const all = rcGetAllOldGoldTypesForSettings();
    const found = all.find(t => t.name.toLowerCase() === editingName.trim().toLowerCase());
    if(found){
      currentName = found.name;
      currentMetal = found.metal === 'Silver' ? 'Silver' : 'Gold';
      currentTouch = n(found.touch) > 0 ? found.touch : (currentMetal === 'Silver' ? 80 : 91.6);
      currentRateSource = found.rateSource === 'cashRate' ? 'cashRate' : 'rateBook';
    } else {
      currentName = editingName.trim();
    }
  }

  const modalHtml = '<div id="rcNewOldGoldTypeModal" class="rc-og-type-modal-backdrop" onclick="if(event.target===this)this.remove()">'
    + '<div class="rc-og-type-modal-card">'
    + '<div class="rc-og-type-modal-head">'
    + '<h3>' + (isEditing ? '✎ Edit Old Gold Type' : '＋ Create New Old Gold Type') + '</h3>'
    + '<button type="button" class="rc-og-type-modal-close" onclick="document.getElementById(\'rcNewOldGoldTypeModal\')?.remove()">✕</button>'
    + '</div>'
    + '<div class="rc-og-type-modal-body">'
    + '<input type="hidden" id="rcOgModalOriginalName" value="' + esc(isEditing ? currentName : '') + '">'
    + '<label>Type Name *<input id="rcNewOgTypeName" type="text" value="' + esc(currentName) + '" placeholder="e.g. 916 Coin Gold, 18K Antique Gold" onkeydown="if(event.key===\'Enter\'){event.preventDefault();rcOldGoldSaveNewTypeModal()}"></label>'
    + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:8px">'
    + '<label>Metal Category<select id="rcNewOgTypeMetal" onchange="document.getElementById(\'rcNewOgTypeTouch\').value=this.value===\'Silver\'?80:91.6">'
    + '<option value="Gold" ' + (currentMetal === 'Gold' ? 'selected' : '') + '>Gold (24K Pure Rate)</option>'
    + '<option value="Silver" ' + (currentMetal === 'Silver' ? 'selected' : '') + '>Silver (Pure Rate)</option>'
    + '</select></label>'
    + '<label>Default Touch(%)<input id="rcNewOgTypeTouch" type="number" min="1" max="100" step=".01" value="' + esc(currentTouch) + '"></label>'
    + '</div>'
    + '<div style="margin-top:8px">'
    + '<label>Default Rate Source (Book / Cash)<select id="rcNewOgTypeRateSource">'
    + '<option value="rateBook" ' + (currentRateSource === 'rateBook' ? 'selected' : '') + '>Rate Book (Pure Rate)</option>'
    + '<option value="cashRate" ' + (currentRateSource === 'cashRate' ? 'selected' : '') + '>Cash Rate</option>'
    + '</select></label>'
    + '</div>'
    + '<p style="margin:10px 0 0 0;font-size:11.5px;color:#64748b">When staff select this Old Type in Estimation, the Default Touch (%) and Rate Source (Rate Book / Cash Rate) will auto-fill automatically.</p>'
    + '</div>'
    + '<div class="rc-og-type-modal-foot">'
    + '<button type="button" onclick="document.getElementById(\'rcNewOldGoldTypeModal\')?.remove()">Cancel</button>'
    + '<button type="button" class="primary" onclick="rcOldGoldSaveNewTypeModal()">💾 ' + (isEditing ? 'Save Changes' : 'Save Type') + '</button>'
    + '</div>'
    + '</div>'
    + '</div>';
  document.body.insertAdjacentHTML('beforeend', modalHtml);
  setTimeout(() => document.getElementById('rcNewOgTypeName')?.focus(), 40);
};

window.rcSettingsOpenTypeModal = window.rcOpenOldGoldTypeModal;

window.rcOldGoldCreateNewType = function(directName='', directMetal='Gold', directTouch=91.6, directRateSource='rateBook'){
  if(directName && typeof directName === 'string' && directName.trim()){
    const cleanSrc = directRateSource === 'cashRate' ? 'cashRate' : 'rateBook';
    rcSaveOldGoldType(directName, directMetal, directTouch, '', cleanSrc);
    const form = document.getElementById('rcEstimateForm');
    if(form){
      rcOldGoldFormLocked = false;
      if(form.elements.exchangeType){
        form.elements.exchangeType.innerHTML = rcOldGoldTypeOptions(directName.trim());
        form.elements.exchangeType.value = directName.trim();
      }
      if(form.elements.exchangeTesting) form.elements.exchangeTesting.value = directTouch;
      if(form.elements.exchangePureSource) form.elements.exchangePureSource.value = cleanSrc;
      const bookPure = rcGetPureRateFromRateBook(directName.trim(), form, cleanSrc);
      if(bookPure > 0 && form.elements.exchangePureRate) form.elements.exchangePureRate.value = bookPure;
      rcSyncOldGoldUI();
      window.rcOldGoldFieldChanged();
    }
    say('Saved Old Gold Type: ' + directName.trim());
    return directName.trim();
  }
  window.rcOpenOldGoldTypeModal('');
};

window.rcOldGoldSaveNewTypeModal = function(){
  const origIn = document.getElementById('rcOgModalOriginalName');
  const nameIn = document.getElementById('rcNewOgTypeName');
  const metalIn = document.getElementById('rcNewOgTypeMetal');
  const touchIn = document.getElementById('rcNewOgTypeTouch');
  const rateSrcIn = document.getElementById('rcNewOgTypeRateSource');
  const name = String(nameIn?.value || '').trim();
  if(!name){
    say('Enter a Type Name.');
    nameIn?.focus();
    return;
  }
  const origName = String(origIn?.value || '').trim();
  const metal = metalIn?.value === 'Silver' ? 'Silver' : 'Gold';
  const touch = n(touchIn?.value) > 0 ? n(touchIn.value) : (metal === 'Silver' ? 80 : 91.6);
  const rateSource = rateSrcIn?.value === 'cashRate' ? 'cashRate' : 'rateBook';
  document.getElementById('rcNewOldGoldTypeModal')?.remove();
  
  rcSaveOldGoldType(name, metal, touch, origName, rateSource);
  
  if(typeof page !== 'undefined' && page === 'Settings'){
    render();
  }
  const form = document.getElementById('rcEstimateForm');
  if(form && form.elements.exchangeType){
    form.elements.exchangeType.innerHTML = rcOldGoldTypeOptions(name);
    form.elements.exchangeType.value = name;
    if(form.elements.exchangeTesting) form.elements.exchangeTesting.value = touch;
    if(form.elements.exchangePureSource) form.elements.exchangePureSource.value = rateSource;
    const bookPure = rcGetPureRateFromRateBook(name, form, rateSource);
    if(bookPure > 0 && form.elements.exchangePureRate) form.elements.exchangePureRate.value = bookPure;
    rcSyncOldGoldUI();
    window.rcOldGoldFieldChanged();
  }
  say('Saved Old Gold Type: ' + name);
};

window.rcDeleteOldGoldTypeAction = async function(name){
  const clean = String(name || '').trim();
  if(!clean) return;
  if(!(await glModalConfirm('Are you sure you want to remove the Old Gold Type "' + clean + '"?'))) return;
  rcDeleteOldGoldType(clean);
  if(typeof page !== 'undefined' && page === 'Settings') render();
  const form = document.getElementById('rcEstimateForm');
  if(form && form.elements.exchangeType){
    form.elements.exchangeType.innerHTML = rcOldGoldTypeOptions('Old Gold');
    rcOldGoldTypeChanged(form.elements.exchangeType);
  }
  say('Removed Old Gold Type: ' + clean);
};

window.rcResetOldGoldTypeAction = async function(name){
  const clean = String(name || '').trim();
  if(!clean) return;
  if(!(await glModalConfirm('Reset "' + clean + '" to default purity and settings?'))) return;
  rcResetOldGoldType(clean);
  if(typeof page !== 'undefined' && page === 'Settings') render();
  const form = document.getElementById('rcEstimateForm');
  if(form && form.elements.exchangeType){
    form.elements.exchangeType.innerHTML = rcOldGoldTypeOptions(clean);
    rcOldGoldTypeChanged(form.elements.exchangeType);
  }
  say('Reset Old Gold Type: ' + clean);
};

window.rcBaseGoldRateChanged = function(inp){
  const form = document.getElementById('rcEstimateForm');
  if(!form) return;
  const newBase = n(inp?.value);
  if(!rcOldGoldFormLocked && newBase > 0){
    const fType = String(form.elements.exchangeType?.value || 'Old Gold');
    const isSilver = fType.toLowerCase().includes('silver');
    if(!isSilver && (!n(db?.rates?.gold24) || n(form.elements.exchangePureRate?.value) === 0 || n(form.elements.exchangePureRate?.value) === n(db?.rates?.gold24))){
      if(form.elements.exchangePureRate){
        form.elements.exchangePureRate.value = n(db?.rates?.gold24) || newBase;
      }
      window.rcOldGoldFieldChanged();
      return;
    }
  }
  rcRecalc();
};

window.rcOldGoldPureSourceChanged = function(sel){
  const form = document.getElementById('rcEstimateForm');
  if(!form || rcOldGoldFormLocked) return;
  const fType = String(form.elements.exchangeType?.value || 'Old Gold');
  const pureRate = rcGetPureRateFromRateBook(fType, form, sel?.value || 'rateBook');
  if(form.elements.exchangePureRate){
    form.elements.exchangePureRate.value = pureRate > 0 ? pureRate : '';
  }
  window.rcOldGoldFieldChanged('pure');
};

window.rcOldGoldFieldChanged = function(source){
  const form = document.getElementById('rcEstimateForm');
  if(!form || rcOldGoldFormLocked) return;
  const fType = String(form.elements.exchangeType?.value || 'Old Gold');
  const gross = n(form.elements.exchangeGross?.value);
  const lessType = form.elements.exchangeLessType?.value === 'percent' ? 'percent' : 'grams';
  const less = n(form.elements.exchangeLess?.value);
  const lessLbl = document.getElementById('rcOgLessLabel');
  if(lessLbl) lessLbl.textContent = 'Less (' + (lessType === 'percent' ? '%' : 'g') + ')';

  const lessGrams = lessType === 'percent' ? rbGrams(gross * less / 100) : rbGrams(less);
  const netWeight = rbGrams(Math.max(0, gross - lessGrams));
  if(form.elements.exchangeNet){
    form.elements.exchangeNet.value = (gross > 0 || less > 0) ? netWeight.toFixed(3) : '';
  }

  let pureRate = n(form.elements.exchangePureRate?.value);
  if(pureRate <= 0 && source !== 'pure' && document.activeElement !== form.elements.exchangePureRate){
    pureRate = rcGetPureRateFromRateBook(fType, form);
    if(pureRate > 0 && form.elements.exchangePureRate){
      form.elements.exchangePureRate.value = pureRate;
    }
  }
  const touch = n(form.elements.exchangeTesting?.value || 91.6);
  const keepManualRate = (source !== 'pure' && source !== 'touch') && form.elements.exchangeRate?.dataset?.manualRate === '1' && n(form.elements.exchangeRate?.value) > 0;
  const calcRate = keepManualRate ? n(form.elements.exchangeRate.value) : (pureRate > 0 ? rbRound(pureRate * touch / 100) : (source === 'pure' ? 0 : n(form.elements.exchangeRate?.value)));

  if(form.elements.exchangeRate && !keepManualRate){
    form.elements.exchangeRate.dataset.manualRate = '0';
    form.elements.exchangeRate.value = calcRate > 0 ? calcRate.toFixed(2) : '';
  }
  const credit = rbRound(netWeight * calcRate);
  if(form.elements.exchangeAmount){
    form.elements.exchangeAmount.dataset.manualAmount = '0';
    form.elements.exchangeAmount.value = credit > 0 ? credit.toFixed(2) : '';
  }
  rcRecalc();
};

window.rcOldGoldRateManualChanged = function(){
  const form = document.getElementById('rcEstimateForm');
  if(!form || rcOldGoldFormLocked) return;
  if(form.elements.exchangeRate) form.elements.exchangeRate.dataset.manualRate = '1';
  const gross = n(form.elements.exchangeGross?.value);
  const lessType = form.elements.exchangeLessType?.value === 'percent' ? 'percent' : 'grams';
  const less = n(form.elements.exchangeLess?.value);
  const lessGrams = lessType === 'percent' ? rbGrams(gross * less / 100) : rbGrams(less);
  const netWeight = rbGrams(Math.max(0, gross - lessGrams));
  const rate = n(form.elements.exchangeRate?.value);
  const credit = rbRound(netWeight * rate);
  if(form.elements.exchangeAmount){
    form.elements.exchangeAmount.dataset.manualAmount = '0';
    form.elements.exchangeAmount.value = credit > 0 ? credit.toFixed(2) : '';
  }
  rcRecalc();
};

window.rcOldGoldAmountChanged = function(){
  const form = document.getElementById('rcEstimateForm');
  if(!form || rcOldGoldFormLocked) return;
  if(form.elements.exchangeAmount) form.elements.exchangeAmount.dataset.manualAmount = '1';
  rcRecalc();
};

window.rcCollectionMethodChanged = function(sel){
  rcRecalc();
};

window.rcCollectionRow = function(c){
  const method = c?.method || 'Cash';
  const amount = (c?.amount !== undefined && c?.amount !== null && c?.amount !== '') ? c.amount : '';
  const ref = c?.reference || '';
  const methods = ['Cash', 'GPay', 'PhonePe', 'Card', 'Bank transfer', 'Cheque'];
  if(method && !methods.includes(method)) methods.unshift(method);
  const methodOptions = methods.map(m => '<option value="' + m + '" ' + (m === method ? 'selected' : '') + '>' + m + '</option>').join('');

  return '<div class="rc-collection-row rc-pos-row">'
    + '<input type="number" class="rc-collection-amount rc-pos-amount-input" inputmode="decimal" placeholder="0.00" min="0" step="any" value="' + amount + '" oninput="rcRecalc()">'
    + '<select class="rc-collection-method rc-pos-method-select" onchange="rcRecalc()">' + methodOptions + '</select>'
    + '<input type="text" class="rc-collection-ref rc-pos-ref-input" placeholder="UPI / Cheque / Txn" value="' + esc(ref) + '" oninput="rcRecalc()">'
    + '<button type="button" class="gl-icon-act danger rc-collection-remove rc-pos-remove-btn" data-gl-ico="close" onclick="rcRemoveCollection(this)" title="Remove payment" aria-label="Remove payment">✕</button>'
    + '</div>';
};

window.rcAddCollection = function(){
  const container = document.getElementById('rcCollectionsList');
  if(!container) return;
  const existingRows = container.querySelectorAll('.rc-collection-row');
  const nextMethod = existingRows.length === 1 ? 'GPay' : (existingRows.length === 2 ? 'PhonePe' : (existingRows.length === 3 ? 'Card' : 'Cash'));
  container.insertAdjacentHTML('beforeend', rcCollectionRow({ method: nextMethod, amount: '', reference: '' }));
  rcRecalc();
  const allAmounts = container.querySelectorAll('.rc-collection-amount');
  if(allAmounts.length > 0) allAmounts[allAmounts.length - 1].focus();
};

function rcGetQuotationReturnItems(form){
  const f = form || document.getElementById('rcEstimateForm');
  if(!f) return [];
  try {
    const raw = f.elements?.quotationReturnItemsJson?.value || '[]';
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch(_) {
    return [];
  }
}

function rcSetQuotationReturnItems(form, items){
  const f = form || document.getElementById('rcEstimateForm');
  if(!f) return;
  const list = Array.isArray(items) ? items : [];
  if(f.elements?.quotationReturnItemsJson){
    f.elements.quotationReturnItemsJson.value = JSON.stringify(list);
  }
  f.dataset.entryDirty = '1';
  const srData = typeof window.glComputeLiveSalesReturnData === 'function' ? window.glComputeLiveSalesReturnData(f) : { items: [], total: 0 };
  const appliedBox = document.getElementById('rcQRetAppliedList');
  if(appliedBox){
    appliedBox.innerHTML = rcRenderQRetAppliedMarkup(list, srData.items);
  }
  const srcBox = document.getElementById('rcQRetSourceItems');
  if(srcBox && srcBox.dataset.srcQuoteId){
    const srcQ = rcDocs('retail-estimate').find(x => x.id === srcBox.dataset.srcQuoteId);
    if(srcQ) rcRenderQRetSourceItems(srcQ, f);
  }
  if(typeof window.rcQRetRenderPicker === 'function') window.rcQRetRenderPicker(f, false);
  rcRecalc();
}

let rcQRetActiveFilter = 'auto';

function rcQRetDatePart(q){
  return String(q?.when || q?.createdAt || '').slice(0, 10);
}

function rcQRetTodayStr(){
  if(typeof rbNow === 'function') return String(rbNow()).slice(0, 10);
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
}

function rcQRetDaysAgoStr(days){
  const base = rcQRetTodayStr();
  const dt = new Date(base + 'T00:00:00');
  dt.setDate(dt.getDate() - (days || 0));
  return [dt.getFullYear(), String(dt.getMonth()+1).padStart(2,'0'), String(dt.getDate()).padStart(2,'0')].join('-');
}

function rcQRetNormPhone(v){
  const d = String(v || '').replace(/\D/g, '');
  return d.length >= 10 ? d.slice(-10) : d;
}

function rcQRetNormName(v){
  return String(v || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function rcQRetGetCustomerScope(form){
  const f = form || document.getElementById('rcEstimateForm');
  const custId = String(f?.elements?.customerId?.value || '').trim();
  const cust = custId ? (db.customers || []).find(c => c.id === custId) : null;
  const phones = new Set();
  if(custId){
    if(cust){
      [cust.mobile, cust.phone, cust.alternatePhone].forEach(p => {
        const np = rcQRetNormPhone(p);
        if(np.length >= 6) phones.add(np);
      });
    }
    const cname = cust?.name || accountName(custId, 'customer') || '';
    return {
      active: true,
      fromTyped: false,
      custId,
      name: rcQRetNormName(cname),
      displayName: cname || 'Customer',
      mobile: cust?.mobile || cust?.phone || cust?.alternatePhone || '',
      phones,
      tokens: []
    };
  }
  const rawInput = String(document.getElementById('rcQuoteCustInput')?.value || '').trim();
  if(rawInput){
    const head = rawInput.split('·')[0].trim();
    const dAll = rcQRetNormPhone(rawInput);
    if(dAll.length >= 4) phones.add(dAll);
    rawInput.split(/[\s·,/]+/).forEach(part => {
      const pd = rcQRetNormPhone(part);
      if(pd.length >= 4) phones.add(pd);
    });
    const nameOnly = rcQRetNormName(head).replace(/[\d+()\s.-]+/g, ' ').trim();
    const tokens = nameOnly.split(/\s+/).filter(Boolean);
    if(nameOnly || phones.size){
      return {
        active: true,
        fromTyped: true,
        custId: '',
        name: nameOnly,
        displayName: head || rawInput,
        mobile: dAll,
        phones,
        tokens
      };
    }
  }
  return { active: false, fromTyped: false, custId: '', name: '', displayName: '', mobile: '', phones, tokens: [] };
}

function rcQRetQuoteMatchesCustomer(q, scopeOrCustId){
  if(!q) return false;
  let scope = scopeOrCustId;
  if(!scope || typeof scope !== 'object'){
    const cid = String(scopeOrCustId || '').trim();
    if(!cid) return false;
    const c = (db.customers || []).find(x => x.id === cid);
    const phones = new Set();
    if(c) [c.mobile, c.phone, c.alternatePhone].forEach(p => { const np = rcQRetNormPhone(p); if(np.length >= 6) phones.add(np); });
    const cname = c?.name || accountName(cid, 'customer') || '';
    scope = { active: true, fromTyped: false, custId: cid, name: rcQRetNormName(cname), phones, tokens: [] };
  }
  if(!scope.active) return true;
  const qCid = String(q.customerId || '').trim();
  if(scope.custId && qCid && qCid === scope.custId) return true;
  const qc = qCid ? (db.customers || []).find(c => c.id === qCid) : null;
  const qPhones = [qc?.mobile, qc?.phone, qc?.alternatePhone, q.customerMobile, q.customerPhone]
    .map(rcQRetNormPhone)
    .filter(p => p.length >= (scope.fromTyped ? 4 : 6));
  if(scope.phones.size && qPhones.some(p => scope.phones.has(p) || (scope.fromTyped && [...scope.phones].some(sp => p.includes(sp) || sp.includes(p))))) return true;
  const qName = rcQRetNormName(qc?.name || q.customerName || (qCid ? accountName(qCid, 'customer') : ''));
  const phonesConflict = scope.phones.size > 0 && qPhones.length > 0 && !qPhones.some(p => scope.phones.has(p));
  if(!phonesConflict && scope.name && qName && qName !== 'walk-in' && qName !== 'customer'){
    if(!scope.fromTyped) return qName === scope.name;
    return qName === scope.name || qName.includes(scope.name) || (scope.tokens.length > 0 && scope.tokens.every(t => qName.includes(t)));
  }
  return false;
}

window.rcQRetSyncSelect = function(form){
  const f = form || document.getElementById('rcEstimateForm');
  const sel = document.getElementById('rcQRetSelectQuote');
  if(!sel || !f) return;
  const prev = sel.value || document.getElementById('rcQRetSourceItems')?.dataset?.srcQuoteId || '';
  sel.innerHTML = rcQRetQuoteOptions(f.elements?.id?.value || '', f);
  if(prev && [...sel.options].some(o => o.value === prev)) sel.value = prev;
};

window.rcQRetSyncScope = function(form, resetToAuto = false){
  const f = form || document.getElementById('rcEstimateForm');
  if(!f) return;
  const srcBox = document.getElementById('rcQRetSourceItems');
  const activeSrcId = srcBox?.dataset?.srcQuoteId || '';
  const scope = rcQRetGetCustomerScope(f);
  if(activeSrcId){
    const activeSrcQ = rcDocs('retail-estimate').find(x => x && x.id === activeSrcId);
    if(!scope.active || !activeSrcQ || !rcQRetQuoteMatchesCustomer(activeSrcQ, scope)){
      delete srcBox.dataset.srcQuoteId;
      document.getElementById('rcPosDrawer_qreturn')?.classList.remove('has-src-quote');
      srcBox.innerHTML = '';
      const selEl = document.getElementById('rcQRetSelectQuote');
      if(selEl) selEl.value = '';
    }
  }
  const qretDrawer = document.getElementById('rcPosDrawer_qreturn');
  if(qretDrawer && qretDrawer.classList.contains('rc-drawer-open')){
    window.rcQRetSyncSelect(f);
    if(typeof window.rcQRetRenderPicker === 'function') window.rcQRetRenderPicker(f, resetToAuto);
  }
};

function rcQRetSearchBlob(q){
  const cust = (db.customers || []).find(c => c.id === q.customerId);
  const custName = cust?.name || accountName(q.customerId, 'customer') || '';
  const itemBits = (Array.isArray(q.items) ? q.items : []).map(it => [
    it.product, it.tagCode, it.huid, it.metalType, it.netWeight != null ? fmt(it.netWeight) : ''
  ].filter(Boolean).join(' ')).join(' ');
  return [
    q.documentNo, q.id, custName, cust?.mobile, cust?.phone, cust?.alternatePhone, cust?.city,
    itemBits, q.amount
  ].filter(Boolean).join(' ').toLowerCase();
}

window.rcQRetRenderPicker = function(form, resetToAuto = false){
  const f = form || document.getElementById('rcEstimateForm');
  const tabsEl = document.getElementById('rcQRetFilterTabs');
  const listEl = document.getElementById('rcQRetMatchesList');
  if(!f || !tabsEl || !listEl) return;
  const excludeId = f.elements?.id?.value || '';
  const all = rcDocs('retail-estimate')
    .filter(x => x && x.id !== excludeId)
    .sort((a,b) => String(b.when || b.createdAt || '').localeCompare(String(a.when || a.createdAt || '')));
  const scope = rcQRetGetCustomerScope(f);
  const searchEl = document.getElementById('rcQRetSearchNo');
  const rawQ = String(searchEl?.value || '').trim().toLowerCase();
  if(searchEl){
    const firstWord = (scope.displayName || '').trim().split(/\s+/)[0] || 'customer';
    searchEl.placeholder = scope.active
      ? ('Filter ' + firstWord + '\'s quotes (Quote #, item, tag)')
      : 'Search customer, mobile, tag or Quote #';
  }
  if(resetToAuto) rcQRetActiveFilter = 'auto';

  const baseQuotes = scope.active ? all.filter(q => rcQRetQuoteMatchesCustomer(q, scope)) : all;
  const todayStr = rcQRetTodayStr();
  const weekAgoStr = rcQRetDaysAgoStr(6);
  const todayQuotes = baseQuotes.filter(q => rcQRetDatePart(q) === todayStr);
  const weekQuotes = baseQuotes.filter(q => { const d = rcQRetDatePart(q); return d && d >= weekAgoStr; });

  if(!scope.active && !rawQ){
    tabsEl.innerHTML = '';
    listEl.innerHTML = '<div class="rc-qret-empty">Select the customer in <b>Step 1</b> first to see their previous quotations for return.<div style="margin-top:8px"><button type="button" class="rc-qret-add-btn" onclick="var el=document.getElementById(\'rcQuoteCustInput\');if(el){el.scrollIntoView({behavior:\'smooth\',block:\'center\'});el.focus();}">↑ Select Customer in Step 1</button></div></div>';
    return;
  }

  let mode = rcQRetActiveFilter;
  if(scope.active){
    if(mode === 'auto' || mode === 'all') mode = 'customer';
    const firstWord = (scope.displayName || '').trim().split(/\s+/)[0] || 'Customer';
    const chips = [
      { key: 'customer', label: '👤 ' + firstWord + ' (' + baseQuotes.length + ')' },
      { key: 'today', label: '📅 Today (' + todayQuotes.length + ')' },
      { key: 'week', label: '🗓️ 7 Days (' + weekQuotes.length + ')' }
    ];
    tabsEl.innerHTML = chips.map(ch =>
      '<button type="button" class="rc-qret-filter-chip' + (!rawQ && mode === ch.key ? ' active' : '') + '" onclick="rcQRetSetFilter(\'' + ch.key + '\')">' + esc(ch.label) + '</button>'
    ).join('');
  } else {
    tabsEl.innerHTML = '';
  }

  let shown = baseQuotes;
  if(rawQ){
    const tokens = rawQ.split(/\s+/).filter(Boolean);
    shown = baseQuotes.filter(q => {
      const hay = rcQRetSearchBlob(q);
      return tokens.every(tok => hay.includes(tok));
    });
  } else if(mode === 'today'){
    shown = todayQuotes;
  } else if(mode === 'week'){
    shown = weekQuotes;
  }

  const activeSrcId = document.getElementById('rcQRetSourceItems')?.dataset?.srcQuoteId || document.getElementById('rcQRetSelectQuote')?.value || '';
  const shouldAutoExpand = scope.active && !rawQ && baseQuotes.length === 1 && activeSrcId !== baseQuotes[0].id;
  const effectiveSrcId = shouldAutoExpand ? baseQuotes[0].id : activeSrcId;
  if(!shown.length){
    if(scope.active && !rawQ && baseQuotes.length === 0){
      const curDoc = excludeId ? rcDocs('retail-estimate').find(x => x && x.id === excludeId) : null;
      const isSelfEdit = !!(curDoc && rcQRetQuoteMatchesCustomer(curDoc, scope));
      if(isSelfEdit){
        const curNo = curDoc.documentNo || curDoc.id.slice(0, 8);
        listEl.innerHTML = '<div class="rc-qret-empty">No other saved quotations for <b>' + esc(scope.displayName) + '</b> (currently viewing <b>' + esc(curNo) + '</b>).'
          + '<div style="margin-top:8px"><button type="button" class="rc-qret-add-btn" onclick="rcStartReturnFromQuote(\'' + esc(curDoc.id) + '\')">↩ Return from ' + esc(curNo) + ' into New Quote</button></div></div>';
        return;
      }
      listEl.innerHTML = '<div class="rc-qret-empty">No saved quotations found for <b>' + esc(scope.displayName) + '</b>.' + (scope.mobile ? ' (' + esc(scope.mobile) + ')' : '') + ' Only this customer\'s quotations can be returned here.</div>';
      return;
    }
    const hint = rawQ
      ? (scope.active ? ('No quotations for <b>' + esc(scope.displayName) + '</b> matching "' + esc(rawQ) + '".') : ('No quotations matching "' + esc(rawQ) + '".'))
      : 'No quotations in this date filter for <b>' + esc(scope.displayName || 'this customer') + '</b>. Tap <b>' + esc((scope.displayName || '').trim().split(/\s+/)[0] || 'Customer') + '</b> above.';
    listEl.innerHTML = '<div class="rc-qret-empty">' + hint + '</div>';
    return;
  }
  const maxShow = scope.active ? 50 : 12;
  const slice = shown.slice(0, maxShow);
  const staged = rcGetQuotationReturnItems(f);
  listEl.innerHTML = slice.map(q => {
    const c = (db.customers || []).find(x => x.id === q.customerId);
    const cName = c?.name || accountName(q.customerId, 'customer') || 'Walk-in';
    const cMob = c?.mobile || c?.phone || '';
    const qNo = q.documentNo || q.id.slice(0, 8);
    const dtRaw = rcQRetDatePart(q);
    const dtLbl = dtRaw === todayStr ? 'Today' : (dtRaw || 'Saved');
    const items = Array.isArray(q.items) ? q.items : [];
    const itemSummary = items.length
      ? items.slice(0, 2).map(it => esc(it.product || 'Item') + (n(it.netWeight) > 0 ? ' ' + fmt(it.netWeight) + 'g' : '') + (it.tagCode ? ' [' + esc(it.tagCode) + ']' : '')).join(', ')
        + (items.length > 2 ? (' +' + (items.length - 2) + ' more') : '')
      : 'No items';
    let remCount = 0;
    items.forEach((_, idx) => {
      const lim = rcCalcSourceQuoteItemReturnLimit(q, idx, excludeId, staged);
      if(!(lim.remAmount <= 0.05 || (lim.origNetWeight > 0 && lim.remWeight <= 0.0005))) remCount++;
    });
    const doneBadge = items.length > 0 && remCount === 0
      ? '<span class="rc-qret-done-badge">✓ Returned</span>'
      : (remCount < items.length ? '<span class="rc-qret-rem-pill">Partial</span>' : '');
    const isSel = effectiveSrcId && effectiveSrcId === q.id;
    return '<button type="button" data-gl-keep-text="1" class="gl-keep-text rc-qret-pick-card' + (isSel ? ' is-selected' : '') + '" data-qid="' + esc(q.id) + '" onclick="rcQRetSelectChanged(\'' + esc(q.id) + '\')">'
      + '<div class="rc-qret-pick-top">'
      + '<span class="rc-qret-pick-cust"><b>' + esc(cName) + '</b> <span class="rc-qret-pick-qno">' + esc(qNo) + '</span>' + (cMob ? ' <small class="rc-qret-pick-mob">' + esc(cMob) + '</small>' : '') + ' ' + doneBadge + '</span>'
      + '<span class="rc-qret-pick-amt">' + rateMoney(q.amount) + '</span>'
      + '</div>'
      + '<div class="rc-qret-pick-meta">'
      + '<span class="rc-qret-pick-bot">' + itemSummary + '</span>'
      + '<span class="rc-qret-pick-dt">' + esc(dtLbl) + (q.gstEnabled ? ' · GST' : '') + '</span>'
      + '</div>'
      + '</button>';
  }).join('')
  + (shown.length > maxShow ? '<div class="rc-qret-more-note">Showing top ' + maxShow + ' of ' + shown.length + ' · type name, item or tag to narrow</div>' : '');
  if(shouldAutoExpand){
    const selEl = document.getElementById('rcQRetSelectQuote');
    if(selEl && [...selEl.options].some(o => o.value === baseQuotes[0].id)) selEl.value = baseQuotes[0].id;
    rcRenderQRetSourceItems(baseQuotes[0], f);
  }
};

window.rcQRetSetFilter = function(key){
  rcQRetActiveFilter = key || 'all';
  const inp = document.getElementById('rcQRetSearchNo');
  if(inp && inp.value) inp.value = '';
  window.rcQRetRenderPicker(document.getElementById('rcEstimateForm'), false);
};

window.rcQRetFilterQuotes = function(){
  window.rcQRetRenderPicker(document.getElementById('rcEstimateForm'), false);
};

window.rcQRetScanTagOrQuote = function(){
  const inp = document.getElementById('rcQRetSearchNo');
  if(typeof window.openQrScanner === 'function'){
    window.openQrScanner(code => {
      const cleaned = String(code || '').trim();
      if(!cleaned) return;
      if(inp){
        inp.value = cleaned;
        window.rcQRetFilterQuotes(cleaned);
      }
      window.rcQRetLookupByNo(cleaned);
    });
    return;
  }
  if(inp) inp.focus();
};

window.rcStartReturnFromQuote = function(quoteId){
  if(!quoteId) return;
  let form = document.getElementById('rcEstimateForm');
  if(!form){
    if(typeof window.rcOpenStandalone === 'function') window.rcOpenStandalone('Estimation / Quotation');
    form = document.getElementById('rcEstimateForm');
  }
  if(!form) return;
  if(String(form.elements?.id?.value || '') === String(quoteId)){
    if(typeof window.rcResetEstimate === 'function') window.rcResetEstimate();
    form = document.getElementById('rcEstimateForm') || form;
  }
  const drawer = document.getElementById('rcPosDrawer_qreturn');
  if(drawer && !drawer.classList.contains('rc-drawer-open')){
    window.rcTogglePosDrawer('qreturn');
  }
  window.rcQRetSelectChanged(quoteId);
  const srcQ = rcDocs('retail-estimate').find(x => x && x.id === quoteId);
  const target = document.getElementById('rcPosDrawer_qreturn');
  if(target && target.scrollIntoView) target.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  if(srcQ) say('Loaded ' + (srcQ.documentNo || '') + ' items for Quotation Return.');
};

function rcQRetQuoteOptions(excludeId='', form=null){
  const f = form || document.getElementById('rcEstimateForm');
  const scope = rcQRetGetCustomerScope(f);
  if(!scope.active){
    return '<option value="">Select customer in Step 1 or search above...</option>';
  }
  const all = rcDocs('retail-estimate')
    .filter(x => x && x.id !== excludeId && rcQRetQuoteMatchesCustomer(x, scope))
    .sort((a,b) => String(b.when || b.createdAt || '').localeCompare(String(a.when || a.createdAt || '')));
  if(!all.length){
    return '<option value="">No previous quotations for ' + esc(scope.displayName || 'this customer') + '</option>';
  }
  return '<option value="">Select ' + esc((scope.displayName || 'customer').split(/\s+/)[0]) + '\'s quotation (' + all.length + ')...</option>' + all.map(q => {
    const cust = accountName(q.customerId, 'customer') || 'Walk-in';
    const gstLbl = q.gstEnabled ? ('GST ' + (n(q.gstRate)||3) + '%') : 'No GST';
    const dt = String(q.when || q.createdAt || '').slice(0, 10);
    const lbl = [q.documentNo || q.id.slice(0,8), cust, rateMoney(q.amount), gstLbl, dt].filter(Boolean).join(' · ');
    return '<option value="' + esc(q.id) + '">' + esc(lbl) + '</option>';
  }).join('');
}

function rcCalcSourceQuoteItemReturnLimit(srcQ, itemIdx, excludeQuoteId='', stagedItems=[]){
  const calcItems = (srcQ?.items || []).map(x => rbItemCalc(x));
  const idx = Number(itemIdx);
  const item = calcItems[idx];
  if(!item){
    return { item: null, origNetWeight: 0, origGrossWeight: 0, origPieces: 0, srcGstOn: false, srcGstRate: 0, taxableFull: 0, gstFull: 0, fullVal: 0, returnedWeight: 0, returnedPieces: 0, returnedAmount: 0, remWeight: 0, remPieces: 0, remAmount: 0 };
  }
  const srcSubtotal = rbRound(calcItems.reduce((s, x) => s + n(x.subtotal), 0));
  const srcGstOn = !!srcQ.gstEnabled;
  const srcGstRate = srcGstOn ? (n(srcQ.gstRate) || 3) : 0;
  const discShare = srcSubtotal > 0 ? rbRound(n(srcQ.discount) * n(item.subtotal) / srcSubtotal) : 0;
  let taxableFull, gstFull, fullVal;
  if(srcQ.discountOnNet === false){
    taxableFull = Math.max(0, rbRound(n(item.subtotal) - discShare));
    gstFull = srcGstOn ? rbRound(taxableFull * srcGstRate / 100) : 0;
    fullVal = rbRound(taxableFull + gstFull);
  } else {
    const itemGstRaw = srcGstOn ? rbRound(n(item.subtotal) * srcGstRate / 100) : 0;
    fullVal = Math.max(0, rbRound(n(item.subtotal) + itemGstRaw - discShare));
    taxableFull = srcGstOn ? rbRound(fullVal / (1 + srcGstRate / 100)) : fullVal;
    gstFull = rbRound(fullVal - taxableFull);
  }
  const prior = [];
  for(const doc of rcDocs('retail-estimate')){
    if(!doc || doc.id === excludeQuoteId) continue;
    for(const qr of (doc.quotationReturnItems || [])){
      if(qr && qr.sourceQuoteId === srcQ.id && Number(qr.sourceItemIdx) === idx) prior.push(qr);
    }
  }
  for(const qr of (stagedItems || [])){
    if(qr && qr.sourceQuoteId === srcQ.id && Number(qr.sourceItemIdx) === idx) prior.push(qr);
  }
  const origNetWeight = rbGrams(n(item.netWeight));
  const origGrossWeight = rbGrams(n(item.grossWeight));
  const origPieces = n(item.pieces) || 1;
  const returnedWeight = rbGrams(prior.reduce((s, x) => s + n(x.returnWeight), 0));
  const returnedPieces = prior.reduce((s, x) => s + n(x.returnPieces), 0);
  const returnedAmount = rbRound(prior.reduce((s, x) => {
    const creditTowardSource = (!srcGstOn && x.gstEnabled) ? n(x.taxableValue ?? x.amount) : n(x.amount);
    return s + creditTowardSource;
  }, 0));
  return {
    item,
    origNetWeight,
    origGrossWeight,
    origPieces,
    srcGstOn,
    srcGstRate: n(srcQ.gstRate) || 3,
    taxableFull,
    gstFull,
    fullVal,
    returnedWeight,
    returnedPieces,
    returnedAmount,
    remWeight: rbGrams(Math.max(0, origNetWeight - returnedWeight)),
    remPieces: Math.max(0, origPieces - returnedPieces),
    remAmount: rbRound(Math.max(0, fullVal - returnedAmount))
  };
}

function rcRenderQRetSourceItems(srcQ, form){
  const f = form || document.getElementById('rcEstimateForm');
  const box = document.getElementById('rcQRetSourceItems');
  if(!box || !srcQ || !f) return;
  box.dataset.srcQuoteId = srcQ.id;
  if(!f.elements.customerId?.value && srcQ.customerId){
    const cust = (db.customers || []).find(c => c.id === srcQ.customerId);
    if(cust){
      f.elements.customerId.value = cust.id;
      const inp = document.getElementById('rcQuoteCustInput');
      if(inp) inp.value = [cust.name, cust.mobile || cust.phone || cust.alternatePhone, cust.city].filter(Boolean).join(' · ');
      if(typeof window.rcEstimateCustomerChanged === 'function') window.rcEstimateCustomerChanged(f.elements.customerId);
    }
  }
  const excludeId = f.elements?.id?.value || '';
  const staged = rcGetQuotationReturnItems(f);
  const custName = accountName(srcQ.customerId, 'customer') || 'Walk-in';
  const gstBanner = srcQ.gstEnabled ? ('GST ' + (n(srcQ.gstRate)||3) + '% ON (Return includes GST)') : 'GST OFF on source quote';
  const srcCol = n(srcQ.collectedAmount), srcTot = n(srcQ.amount);
  const hasUnderCol = srcCol > 0 && srcTot > 0 && srcCol < srcTot - 0.5;
  const colRatio = hasUnderCol ? Math.min(1, srcCol / srcTot) : 1;
  const srcItems = Array.isArray(srcQ.items) ? srcQ.items : [];
  if(!srcItems.length){
    box.innerHTML = '<div class="rc-qret-empty">No items found inside quotation ' + esc(srcQ.documentNo || '') + '.</div>';
    return;
  }
  const cards = srcItems.map((rawIt, idx) => {
    const lim = rcCalcSourceQuoteItemReturnLimit(srcQ, idx, excludeId, staged);
    const it = lim.item;
    if(!it) return '';
    const isSil = String(it.metalType || '').toLowerCase() === 'silver' || String(it.product || '').toLowerCase().includes('silver');
    const purLbl = isSil ? 'Silver' : ((n(it.purity) || 22) + (n(it.purity) > 24 ? '%' : 'K'));
    const done = lim.remAmount <= 0.05 || (lim.origNetWeight > 0 && lim.remWeight <= 0.0005);
    const valNote = lim.srcGstOn
      ? ('Orig: ' + rateMoney(lim.taxableFull) + ' + GST ' + rateMoney(lim.gstFull) + ' = <b>' + rateMoney(lim.fullVal) + '</b>')
      : ('Orig: <b>' + rateMoney(lim.fullVal) + '</b> (No GST)');
    const defaultGstOn = lim.srcGstOn;
    const defaultAmt = defaultGstOn ? lim.remAmount : (lim.origNetWeight > 0 ? rbRound(lim.taxableFull * lim.remWeight / lim.origNetWeight) : lim.remAmount);
    const defaultTaxable = defaultGstOn ? rbRound(defaultAmt / (1 + lim.srcGstRate / 100)) : defaultAmt;
    const defaultGstAmt = rbRound(defaultAmt - defaultTaxable);
    const dCg = rbRound(defaultGstAmt / 2), dSg = rbRound(defaultGstAmt - dCg);
    const taxPreview = defaultGstOn
      ? ('Taxable ' + rateMoney(defaultTaxable) + ' + CGST ' + rateMoney(dCg) + ' + SGST ' + rateMoney(dSg))
      : 'Taxable ' + rateMoney(defaultTaxable) + ' · No GST';

    if(done){
      return '<div class="rc-qret-item-card is-done">'
        + '<div class="rc-qret-item-top"><div><b>' + esc(it.product || 'Jewellery') + '</b>' + (it.tagCode ? ' <span class="rc-qret-tag">' + esc(it.tagCode) + '</span>' : '') + ' <small class="muted">· ' + esc(purLbl) + ' · ' + fmt(lim.origNetWeight) + ' g · ' + lim.origPieces + ' pcs</small></div><span class="rc-qret-done-badge">✓ Fully Returned</span></div>'
        + '</div>';
    }
    return '<div class="rc-qret-item-card" data-src-quote-id="' + esc(srcQ.id) + '" data-item-idx="' + idx + '">'
      + '<div class="rc-qret-item-top">'
      + '<div class="rc-qret-item-title"><b>#' + (idx + 1) + ' ' + esc(it.product || 'Jewellery') + '</b>' + (it.tagCode ? ' <span class="rc-qret-tag">' + esc(it.tagCode) + '</span>' : '') + ' <small class="muted">(' + esc(purLbl) + ')</small></div>'
      + '<span class="rc-qret-rem-pill">Rem: ' + fmt(lim.remWeight) + ' g · Max ' + rateMoney(lim.remAmount) + '</span>'
      + '</div>'
      + '<div class="rc-qret-orig-meta">' + fmt(lim.origNetWeight) + ' g net (' + lim.origPieces + ' pcs) · ' + valNote + '</div>'
      + '<div class="rc-qret-item-grid">'
      + '<label class="rc-og-field"><span class="rc-og-label-text">Ret Wt (g)</span><input type="number" class="rc-og-input" data-qr-wt min="0" step="0.001" max="' + lim.remWeight + '" value="' + (lim.origNetWeight > 0 ? lim.remWeight.toFixed(3) : '0') + '" ' + (lim.origNetWeight <= 0 ? 'readonly' : '') + ' oninput="rcQRetRecalcRow(this,\'wt\')"></label>'
      + '<label class="rc-og-field"><span class="rc-og-label-text">Pcs</span><input type="number" class="rc-og-input" data-qr-pcs min="0" step="1" max="' + Math.max(1, lim.remPieces) + '" value="' + (lim.remPieces || 1) + '" oninput="rcQRetRecalcRow(this,\'pcs\')"></label>'
      + '<label class="rc-og-field"><span class="rc-og-label-text">Return Credit ₹</span><input type="number" class="rc-og-input" data-qr-amt min="0.01" step="0.01" value="' + defaultAmt.toFixed(2) + '" oninput="rcQRetRecalcRow(this,\'amt\')"></label>'
      + '<div class="rc-qret-item-acts"><label class="rc-qret-gst-chk"><input type="checkbox" data-qr-gst ' + (defaultGstOn ? 'checked' : '') + ' onchange="rcQRetRecalcRow(this,\'gst\')"><span>Incl. ' + lim.srcGstRate + '% GST</span></label>'
      + (hasUnderCol ? '<button type="button" class="rc-qret-cap-btn" style="min-height:26px;padding:2px 7px;font-size:10.5px;background:#fef3c7;color:#92400e;border:1px solid #f59e0b;border-radius:6px;font-weight:700" onclick="rcQRetCapToCollected(this,' + colRatio.toFixed(6) + ')" title="Scale return credit to actual collected amount">Use Collected (' + rateMoney(rbRound(defaultAmt * colRatio)) + ')</button>' : '')
      + '<button type="button" class="rc-qret-add-btn" onclick="rcQRetAddItem(\'' + esc(srcQ.id) + '\',' + idx + ',this)">＋ Return</button></div>'
      + '</div>'
      + '<div class="rc-qret-tax-info" data-qr-tax-info>' + taxPreview + '</div>'
      + '</div>';
  }).join('');
  box.innerHTML = '<div class="rc-qret-src-head"><b>' + esc(srcQ.documentNo || srcQ.id.slice(0,8)) + '</b> · ' + esc(custName) + ' · ' + srcItems.length + ' item' + (srcItems.length > 1 ? 's' : '') + ' · <span class="rc-qret-src-gst">' + esc(gstBanner) + '</span>' + (hasUnderCol ? ' <span class="rc-qret-warn-pill" style="background:#fef3c7;color:#92400e;padding:2px 6px;border-radius:6px;font-size:10.5px;font-weight:750">⚠️ Collected ' + rateMoney(srcCol) + ' of ' + rateMoney(srcTot) + '</span>' : '') + '</div>' + cards;
  document.getElementById('rcPosDrawer_qreturn')?.classList.add('has-src-quote');
}

window.rcQRetLookupByNo = function(rawQuery){
  const form = document.getElementById('rcEstimateForm');
  const box = document.getElementById('rcQRetSourceItems');
  const sel = document.getElementById('rcQRetSelectQuote');
  if(!form || !box) return;
  window.rcQRetRenderPicker(form, false);
  const qStr = String(rawQuery || '').trim().toLowerCase();
  const excludeId = form.elements?.id?.value || '';
  const all = rcDocs('retail-estimate')
    .filter(x => x && x.id !== excludeId)
    .sort((a,b) => String(b.when || b.createdAt || '').localeCompare(String(a.when || a.createdAt || '')));
  const scope = rcQRetGetCustomerScope(form);
  const pool = scope.active ? all.filter(x => rcQRetQuoteMatchesCustomer(x, scope)) : all;
  if(!qStr){
    delete box.dataset.srcQuoteId;
    document.getElementById('rcPosDrawer_qreturn')?.classList.remove('has-src-quote');
    box.innerHTML = scope.active
      ? '<div class="rc-qret-empty">Tap any quotation card of <b>' + esc(scope.displayName) + '</b> above.</div>'
      : '<div class="rc-qret-empty">Select a customer in Step 1 or search customer, mobile, item, or Quote #.</div>';
    return;
  }
  const tokens = qStr.split(/\s+/).filter(Boolean);
  const match = pool.find(x => String(x.documentNo || '').trim().toLowerCase() === qStr)
    || pool.find(x => String(x.documentNo || '').trim().toLowerCase().includes(qStr))
    || pool.find(x => (Array.isArray(x.items) ? x.items : []).some(it => String(it.tagCode || '').trim().toLowerCase() === qStr || String(it.huid || '').trim().toLowerCase() === qStr))
    || pool.find(x => {
      const hay = rcQRetSearchBlob(x);
      return tokens.every(tok => hay.includes(tok));
    });
  if(!match){
    delete box.dataset.srcQuoteId;
    document.getElementById('rcPosDrawer_qreturn')?.classList.remove('has-src-quote');
    box.innerHTML = scope.active
      ? '<div class="rc-qret-empty">No quotation matching "' + esc(rawQuery) + '" for <b>' + esc(scope.displayName) + '</b>.</div>'
      : '<div class="rc-qret-empty">No saved quotation matching "' + esc(rawQuery) + '".</div>';
    return;
  }
  rcRenderQRetSourceItems(match, form);
  window.rcQRetSyncSelect(form);
  if(sel && [...sel.options].some(o => o.value === match.id)) sel.value = match.id;
  window.rcQRetRenderPicker(form, false);
};

window.rcQRetSelectChanged = function(quoteId){
  const form = document.getElementById('rcEstimateForm');
  const box = document.getElementById('rcQRetSourceItems');
  const sel = document.getElementById('rcQRetSelectQuote');
  if(!form || !box) return;
  if(!quoteId){
    delete box.dataset.srcQuoteId;
    document.getElementById('rcPosDrawer_qreturn')?.classList.remove('has-src-quote');
    box.innerHTML = '';
    window.rcQRetRenderPicker(form, false);
    return;
  }
  const excludeId = form.elements?.id?.value || '';
  const match = rcDocs('retail-estimate').find(x => x && x.id === quoteId && x.id !== excludeId);
  if(!match){
    box.innerHTML = '<div class="rc-qret-empty">Quotation not found.</div>';
    return;
  }
  if(sel) sel.value = match.id;
  rcRenderQRetSourceItems(match, form);
  window.rcQRetRenderPicker(form, false);
  box.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
};

window.rcQRetRecalcRow = function(el, source='wt'){
  const card = el?.closest?.('.rc-qret-item-card');
  const form = document.getElementById('rcEstimateForm');
  if(!card || !form) return;
  const srcQ = rcDocs('retail-estimate').find(x => x.id === card.dataset.srcQuoteId);
  if(!srcQ) return;
  const lim = rcCalcSourceQuoteItemReturnLimit(srcQ, Number(card.dataset.itemIdx), form.elements?.id?.value || '', rcGetQuotationReturnItems(form));
  if(!lim.item) return;
  const wtEl = card.querySelector('[data-qr-wt]');
  const pcsEl = card.querySelector('[data-qr-pcs]');
  const amtEl = card.querySelector('[data-qr-amt]');
  const gstEl = card.querySelector('[data-qr-gst]');
  const infoEl = card.querySelector('[data-qr-tax-info]');
  const retWt = rbGrams(n(wtEl?.value));
  const retPcs = n(pcsEl?.value);
  const inclGst = !!gstEl?.checked;
  if(source !== 'amt' && amtEl){
    const ratio = lim.origNetWeight > 0
      ? Math.min(1, Math.max(0, retWt) / lim.origNetWeight)
      : (lim.origPieces > 0 ? Math.min(1, Math.max(0, retPcs) / lim.origPieces) : 1);
    let targetVal = 0;
    if(lim.srcGstOn){
      const lineBase = inclGst ? lim.fullVal : lim.taxableFull;
      targetVal = rbRound(lineBase * ratio);
      const maxForMode = inclGst ? lim.remAmount : rbRound(lim.remAmount / (1 + lim.srcGstRate / 100));
      targetVal = Math.min(maxForMode, targetVal);
    } else {
      const baseAmt = Math.min(lim.remAmount, rbRound(lim.fullVal * ratio));
      targetVal = inclGst ? rbRound(baseAmt * (1 + lim.srcGstRate / 100)) : baseAmt;
    }
    amtEl.value = (ratio > 0 ? targetVal : 0).toFixed(2);
  }
  const curAmt = rbRound(n(amtEl?.value));
  const taxable = inclGst ? rbRound(curAmt / (1 + lim.srcGstRate / 100)) : curAmt;
  const gstAmt = rbRound(curAmt - taxable);
  const cgst = rbRound(gstAmt / 2), sgst = rbRound(gstAmt - cgst);
  if(infoEl){
    infoEl.textContent = curAmt > 0
      ? (inclGst ? ('Taxable ' + rateMoney(taxable) + ' + CGST ' + rateMoney(cgst) + ' + SGST ' + rateMoney(sgst)) : ('Taxable ' + rateMoney(taxable) + ' · No GST'))
      : 'Enter return weight or credit amount.';
  }
};

window.rcQRetCapToCollected = function(btn, ratio){
  const card = btn?.closest?.('.rc-qret-item-card');
  const amtEl = card?.querySelector?.('[data-qr-amt]');
  if(!card || !amtEl) return;
  const r = Math.min(1, Math.max(0.01, Number(ratio) || 1));
  const cur = n(amtEl.value);
  if(cur <= 0) return;
  amtEl.value = rbRound(cur * r).toFixed(2);
  window.rcQRetRecalcRow(amtEl, 'amt');
};

window.rcQRetAddItem = function(srcQuoteId, itemIdx, btn){
  const form = document.getElementById('rcEstimateForm');
  const card = btn?.closest?.('.rc-qret-item-card');
  if(!form || !card) return;
  const srcQ = rcDocs('retail-estimate').find(x => x.id === srcQuoteId);
  if(!srcQ) return say('Source quotation not found.');
  const cur = rcGetQuotationReturnItems(form);
  const lim = rcCalcSourceQuoteItemReturnLimit(srcQ, itemIdx, form.elements?.id?.value || '', cur);
  if(!lim.item) return say('Quotation item not found.');
  const retWt = rbGrams(n(card.querySelector('[data-qr-wt]')?.value));
  const retPcs = Math.max(0, Math.round(n(card.querySelector('[data-qr-pcs]')?.value)));
  const retAmt = rbRound(n(card.querySelector('[data-qr-amt]')?.value));
  const inclGst = !!card.querySelector('[data-qr-gst]')?.checked;
  if(lim.origNetWeight > 0 && retWt <= 0) return say('Enter positive return weight (g).');
  if(lim.origNetWeight > 0 && retWt > lim.remWeight + 0.0005){
    return say('Return weight (' + fmt(retWt) + ' g) exceeds remaining ' + fmt(lim.remWeight) + ' g.');
  }
  if(retPcs > lim.remPieces && lim.origPieces > 0){
    return say('Return pieces (' + retPcs + ') exceeds remaining ' + lim.remPieces + ' pcs.');
  }
  if(retAmt <= 0) return say('Enter positive return credit amount.');
  const maxAllowed = (!lim.srcGstOn && inclGst) ? rbRound(lim.remAmount * (1 + lim.srcGstRate / 100)) : lim.remAmount;
  if(retAmt > maxAllowed + 0.05){
    return say('Return credit (' + rateMoney(retAmt) + ') exceeds remaining ' + rateMoney(maxAllowed) + '.');
  }
  const gstRate = inclGst ? lim.srcGstRate : 0;
  const taxableValue = inclGst ? rbRound(retAmt / (1 + gstRate / 100)) : retAmt;
  const gstAmount = rbRound(retAmt - taxableValue);
  const cgst = rbRound(gstAmount / 2), sgst = rbRound(gstAmount - cgst);
  const ratio = lim.origNetWeight > 0 ? Math.min(1, retWt / lim.origNetWeight) : 1;
  const grossWeight = rbGrams(lim.origGrossWeight * ratio) || retWt;
  const entry = {
    id: 'qr-' + Date.now().toString(36) + '-' + itemIdx,
    sourceQuoteId: srcQ.id,
    sourceQuoteNo: srcQ.documentNo || srcQ.id.slice(0, 8),
    sourceItemIdx: Number(itemIdx),
    sourceItemId: lim.item.id || '',
    tagCode: lim.item.tagCode || '',
    huid: lim.item.huid || '',
    hsn: lim.item.hsn || '7113',
    metalType: lim.item.metalType || 'Gold',
    product: lim.item.product || 'Jewellery',
    grossWeight,
    lessWeight: rbGrams(Math.max(0, grossWeight - retWt)),
    returnWeight: retWt,
    returnPieces: retPcs || 1,
    rate: n(lim.item.rate),
    wastage: n(lim.item.wastage),
    makingTotal: rbRound(n(lim.item.makingTotal) * ratio),
    gstEnabled: inclGst,
    gstRate,
    taxableValue,
    gstAmount,
    cgst,
    sgst,
    igst: 0,
    amount: retAmt
  };
  rcSetQuotationReturnItems(form, [...cur, entry]);
  say('Quotation Return (' + entry.sourceQuoteNo + ' · −' + rateMoney(retAmt) + ') applied.');
};

window.rcQRetRemoveItem = function(entryId){
  const form = document.getElementById('rcEstimateForm');
  if(!form) return;
  const cur = rcGetQuotationReturnItems(form);
  const next = cur.filter(x => String(x.id) !== String(entryId));
  rcSetQuotationReturnItems(form, next);
};

function rcRenderQRetAppliedMarkup(qRetItems=[], legacySrItems=[]){
  const qList = Array.isArray(qRetItems) ? qRetItems : [];
  const sList = Array.isArray(legacySrItems) ? legacySrItems : [];
  if(!qList.length && !sList.length){
    return '<div class="rc-qret-empty-applied muted">Load a previous Quotation above and tap <b>＋ Return</b> on the returned item(s).</div>';
  }
  const qTot = rbRound(qList.reduce((s,x)=>s+n(x.amount),0));
  const qTax = rbRound(qList.reduce((s,x)=>s+n(x.taxableValue ?? x.amount),0));
  const qGst = rbRound(qList.reduce((s,x)=>s+n(x.gstAmount),0));
  let html = '';
  if(qList.length){
    html += '<div class="rc-qret-applied-box">'
      + '<div class="rc-qret-applied-head"><b>✓ Applied Quotation Return (' + qList.length + ')</b><b>− ' + rateMoney(qTot) + '</b></div>'
      + '<div class="rc-qret-applied-sub">Taxable ' + rateMoney(qTax) + (qGst > 0 ? (' + GST ' + rateMoney(qGst) + ' (CGST ' + rateMoney(qGst/2) + ' + SGST ' + rateMoney(qGst/2) + ')') : ' · No GST') + '</div>'
      + qList.map(it => '<div class="rc-qret-applied-row">'
        + '<span><b>' + esc(it.sourceQuoteNo || '') + '</b> · ' + esc(it.product || 'Item') + (it.tagCode ? ' [' + esc(it.tagCode) + ']' : '') + ' · ' + fmt(it.returnWeight) + ' g' + (it.gstEnabled ? (' <small>(Incl. ' + (n(it.gstRate)||3) + '% GST)</small>') : '') + ' · <b>−' + rateMoney(it.amount) + '</b></span>'
        + '<button type="button" class="rc-qret-rem-btn" onclick="rcQRetRemoveItem(\'' + esc(it.id) + '\')" title="Remove returned item" aria-label="Remove returned item">✕</button>'
        + '</div>').join('')
      + '</div>';
  }
  if(sList.length){
    const sTot = rbRound(sList.reduce((s,x)=>s+n(x.amount),0));
    html += '<div class="rc-qret-applied-box" style="margin-top:5px"><div class="rc-qret-applied-head"><b>Legacy Return Credit (' + sList.length + ')</b><b>− ' + rateMoney(sTot) + '</b></div></div>';
  }
  return html;
}

window.rcTogglePosDrawer = function(type){
  const drawer = document.getElementById('rcPosDrawer_' + type);
  const pill = document.getElementById('rcPill_' + type);
  if(!drawer) return;
  const isCurrentlyOpen = drawer.classList.contains('rc-drawer-open');
  if(isCurrentlyOpen){
    if(type === 'oldgold') rcAutoSaveOldGoldDraft(document.getElementById('rcEstimateForm'), true);
    drawer.classList.remove('rc-drawer-open');
    if(pill) pill.classList.remove('active');
    rcRecalc();
  } else {
    document.querySelectorAll('.rc-pos-drawer.rc-drawer-open').forEach(d => {
      const otherType = d.id.replace('rcPosDrawer_', '');
      if(otherType === 'oldgold') rcAutoSaveOldGoldDraft(document.getElementById('rcEstimateForm'), true);
      d.classList.remove('rc-drawer-open');
      document.getElementById('rcPill_' + otherType)?.classList.remove('active');
    });
    if(type === 'qreturn'){
      const form = document.getElementById('rcEstimateForm');
      if(form && typeof window.rcQRetSyncScope === 'function'){
        window.rcQRetSyncSelect(form);
        window.rcQRetRenderPicker(form, true);
      }
      const srData = typeof window.glComputeLiveSalesReturnData === 'function' ? window.glComputeLiveSalesReturnData(form) : { items: [], total: 0 };
      const appliedBox = document.getElementById('rcQRetAppliedList');
      if(appliedBox && form) appliedBox.innerHTML = rcRenderQRetAppliedMarkup(rcGetQuotationReturnItems(form), srData.items);
    }
    drawer.classList.add('rc-drawer-open');
    if(pill) pill.classList.add('active');
    rcRecalc();
    const firstInput = drawer.querySelector('input:not([type="hidden"]):not([readonly]), select, textarea');
    if(firstInput) setTimeout(() => firstInput.focus({ preventScroll: true }), 50);
  }
};

window.rcToggleQuoteGST = function(){
  const form = document.getElementById('rcEstimateForm');
  const enabled = form?.elements.gstEnabled;
  if(!enabled) return;
  enabled.checked = !enabled.checked;
  rcRecalc();
};

window.rcToggleQuoteDefaultGST = function(){
  if (!db.pdfSettings || typeof db.pdfSettings !== 'object') db.pdfSettings = {};
  const curRetail = db.pdfSettings.retail || (typeof pdfConfig === 'function' ? pdfConfig('retail') : {});
  const curGst = Object.assign({ enabled: false, rate: 3, mode: 'cgst_sgst', hsn: '' }, curRetail.gst || {});
  const prevDef = curGst.estimateEnabled !== undefined ? !!curGst.estimateEnabled : !!curGst.enabled;
  const nextDef = !prevDef;
  curGst.estimateEnabled = nextDef;
  db.pdfSettings.retail = Object.assign({}, curRetail, { gst: curGst });
  try { if (typeof save === 'function') save(); } catch (_) {}
  const btn = document.getElementById('rcPill_gstDefault');
  const lbl = document.getElementById('rcGstDefaultLbl');
  if (btn) {
    btn.classList.toggle('active', nextDef);
    btn.setAttribute('aria-pressed', String(nextDef));
  }
  if (lbl) lbl.textContent = nextDef ? 'ON' : 'OFF';
  const form = document.getElementById('rcEstimateForm');
  if (form && !rcEstimateEdit && form.elements.gstEnabled) {
    form.elements.gstEnabled.checked = nextDef;
    rcRecalc();
  }
  say('Estimation Default GST: ' + (nextDef ? 'ON' : 'OFF') + ' — all new estimations will start ' + (nextDef ? 'with GST ON' : 'with GST OFF') + ' (you can still toggle GST manually per estimate).');
};

window.rcFocusAdvance = function(){
  const drawer = document.getElementById('rcPosDrawer_advance');
  if(drawer && !drawer.classList.contains('rc-drawer-open')){
    window.rcTogglePosDrawer('advance');
    return;
  }
  const inp = document.querySelector('#rcCollectionsList .rc-pos-amount-input');
  if(inp){
    inp.focus();
    inp.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
};

window.rcRemoveCollection = function(btn){
  const row = btn?.closest('.rc-collection-row');
  const container = document.getElementById('rcCollectionsList');
  if(row){
    row.remove();
    if(container && !container.querySelectorAll('.rc-collection-row').length){
      container.insertAdjacentHTML('beforeend', rcCollectionRow({ method: 'Cash', amount: '', reference: '' }));
    }
    rcRecalc();
  }
};

function rcReadCollections(form){
  const f = form || document.getElementById('rcEstimateForm');
  if(!f) return [];
  const container = f.querySelector('#rcCollectionsList');
  if(!container) return [];
  const rows = [...container.querySelectorAll('.rc-collection-row')];
  return rows.map(r => {
    const meth = r.querySelector('.rc-collection-method')?.value || 'Cash';
    const amt = n(r.querySelector('.rc-collection-amount')?.value);
    const ref = String(r.querySelector('.rc-collection-ref')?.value || '').trim();
    return { method: meth, amount: amt, reference: ref };
  }).filter(x => x.amount > 0 || x.reference);
}

window.rcToggleOldGold = function() {
  if(typeof window.rcTogglePosDrawer === 'function') window.rcTogglePosDrawer('oldgold');
};

function rcQuoteRoundMode(mode){return mode==='up'||mode==='down'?mode:'none';}
function rcQuoteRemainingDiscount(discount,balance,roundOff){
  const remaining=rbRound(balance-roundOff);
  return remaining>0?rbRound(discount+remaining):null;
}
window.rcApplyRemainingDiscount=function(){
  const form=document.getElementById('rcEstimateForm'),bill=rcRecalc();
  if(!form||!bill)return;
  const discount=rcQuoteRemainingDiscount(n(form.elements.discount.value),bill.balance,bill.roundOff);
  if(discount===null)return;
  form.elements.roundMode.value='none';
  form.elements.discount.value=discount.toFixed(2);
  form.elements.discount.dispatchEvent(new Event('input',{bubbles:true}));
};
function rcRecalc(){
  const form = document.getElementById('rcEstimateForm');
  if(!form) return;
  const items = rcQuoteReadRows();
  const discount = n(form.elements.discount?.value);
  const gstOn = !!form.elements.gstEnabled?.checked;
  const gstRate = gstOn ? n(form.elements.gstRate?.value||3) : 0;

  const ogData = rcCollectOldGoldData(form);
  const goldCredit = ogData.totalAmount;

  const listEl = document.getElementById('rcOldGoldItemsList');
  if(listEl){
    listEl.innerHTML = rcRenderOldGoldItemsMarkup(form);
  }

  // Multi-method split payments calculation
  let collected = 0;
  const colRows = rcReadCollections(form);
  const colAmounts = form.querySelectorAll('#rcCollectionsList .rc-collection-amount');
  if(colAmounts.length > 0){
    colAmounts.forEach(inp => {
      collected += n(inp.value);
    });
  } else {
    collected = n(form.elements.collectedAmount?.value);
  }
  collected = rbRound(collected);

  // Sync hidden inputs
  const hidAmt = form.querySelector('#rcHiddenCollectedAmount') || form.elements.collectedAmount;
  if(hidAmt && hidAmt.type === 'hidden') hidAmt.value = collected;
  const hidMeth = form.querySelector('#rcHiddenCollectedMethod');
  if(hidMeth) hidMeth.value = colRows[0]?.method || 'Cash';
  const hidRef = form.querySelector('#rcHiddenCollectedReference');
  if(hidRef) hidRef.value = colRows.map(c => c.reference).filter(Boolean).join(', ');

  // Exact Sales Entry Bill calculation engine
  const srData = typeof window.glComputeLiveSalesReturnData === 'function' ? window.glComputeLiveSalesReturnData(form) : { items: [], total: 0 };
  const qRetItems = rcGetQuotationReturnItems(form);
  const qRetTotal = rbRound(qRetItems.reduce((s, x) => s + n(x.amount), 0));
  const salesReturnCredit = rbRound(qRetTotal + srData.total);
  const bill = rbBillCalc(items, {
    discountValue: discount,
    discountMode: 'amount',
    gstEnabled: gstOn,
    gstRate: gstRate,
    exchangeAmount: goldCredit,
    salesReturnAmount: salesReturnCredit,
    chitMappingId: form.elements.chitMappingId?.value || '',
    considerChitWeight: form.elements.considerChitWeight ? !!form.elements.considerChitWeight.checked : undefined,
    chitBonus: form.elements.chitBonus ? form.elements.chitBonus.value : undefined,
    chitDeduction: form.elements.chitDeduction ? form.elements.chitDeduction.value : undefined,
    collectedAmount: collected,
    roundMode: rcQuoteRoundMode(form.elements.roundMode?.value)
  });

  if(typeof rbShowCashChange==='function')rbShowCashChange(form.querySelector('#rcCashChangeDue'),bill.balance,colRows);
  const belowCostAlerts = [];
  form.querySelectorAll('#rcQuoteTable tbody tr.rc-quote-row').forEach((row, idx) => {
    const it = items[idx];
    const costVa = n(row.dataset.costVa);
    const costMc = n(row.dataset.costMc);
    const costStone = n(row.dataset.costStone);
    const prodLabel = (it?.product || ('Item #' + (idx + 1)));
    const vaEl = row.querySelector('[data-q="wastage"]');
    const mcEl = row.querySelector('[data-q="makingRate"]');
    const stEl = row.querySelector('[data-q="stoneAmount"]');
    const badVa = !!(costVa > 0 && (it?.wastageMode || 'percent') === 'percent' && n(it?.wastage) < costVa);
    const badMc = !!(costMc > 0 && n(it?.makingTotal) < costMc);
    const badSt = !!(costStone > 0 && n(it?.stoneAmount) < costStone);
    if(vaEl) vaEl.style.outline = badVa ? '1.5px solid #dc2626' : '';
    if(mcEl) mcEl.style.outline = badMc ? '1.5px solid #dc2626' : '';
    if(stEl) stEl.style.outline = badSt ? '1.5px solid #dc2626' : '';
    if(badVa) belowCostAlerts.push(prodLabel + ': VA ' + n(it?.wastage) + '% < Purchase Cost ' + costVa + '%');
    if(badMc) belowCostAlerts.push(prodLabel + ': Making ₹' + Math.round(n(it?.makingTotal)) + ' < Purchase Cost ₹' + Math.round(costMc));
    if(badSt) belowCostAlerts.push(prodLabel + ': Stone ₹' + Math.round(n(it?.stoneAmount)) + ' < Purchase Cost ₹' + Math.round(costStone));
    const lineEl = row.querySelector('.rc-q-lineamount');
    if (lineEl && bill.rows[idx]) lineEl.textContent = rateMoney(bill.rows[idx].rawSubtotal ?? bill.rows[idx].subtotal);
  });
  window.__rcBelowCostWarnings = belowCostAlerts;
  let bcBanner = document.getElementById('rcBelowCostBanner');
  if (belowCostAlerts.length) {
    if (!bcBanner) {
      bcBanner = document.createElement('div');
      bcBanner.id = 'rcBelowCostBanner';
      bcBanner.className = 'no-print';
      bcBanner.style.cssText = 'margin:6px 0;padding:6px 10px;border-radius:8px;border:1.5px solid #dc2626;background:#fef2f2;color:#991b1b;font-size:11.5px;font-weight:750;line-height:1.4;display:flex;align-items:flex-start;gap:6px';
      const tblWrap = document.getElementById('rcQuoteTable')?.closest('.table, .rc-table-wrap, .rb-item-scroll') || document.getElementById('rcQuoteTable');
      if (tblWrap && tblWrap.parentNode) tblWrap.parentNode.insertBefore(bcBanner, tblWrap.nextSibling);
    }
    bcBanner.innerHTML = '<span>⚠️</span><span><b>Below Purchase Cost Alert:</b> ' + belowCostAlerts.map(esc).join(' &nbsp;·&nbsp; ') + ' <small style="font-weight:600;color:#7f1d1d">(Hidden on customer print)</small></span>';
  } else if (bcBanner) {
    bcBanner.remove();
  }

  const totGross = bill.grossWeight;
  const totStone = items.reduce((s,x)=>s+x.stoneWeight, 0);
  const totNet = bill.weight;

  const elGross = document.getElementById('rcQuoteTotalGross');
  if(elGross) elGross.textContent = fmt(totGross) + ' g';
  const elStone = document.getElementById('rcQuoteTotalStone');
  if(elStone) elStone.textContent = fmt(totStone) + ' g';
  const elNet = document.getElementById('rcQuoteTotalNet');
  if(elNet) elNet.textContent = fmt(totNet) + ' g';
  const rawItemsSubtotal = rbRound(bill.rows.reduce((sum,row)=>sum+n(row.rawSubtotal ?? row.subtotal),0));
  const elItemsVal = document.getElementById('rcQuoteTotalItemsVal');
  if(elItemsVal) elItemsVal.textContent = rateMoney(rawItemsSubtotal);
  const el2BoxCnt = document.getElementById('rc2BoxItemCount');
  if(el2BoxCnt) el2BoxCnt.textContent = String(items.length);

  const elSub = document.getElementById('rcSubtotal');
  if(elSub) elSub.textContent = rateMoney(rawItemsSubtotal);
  const elAccSub = document.getElementById('rcAccItemsTotal');
  if(elAccSub) elAccSub.textContent = rateMoney(rawItemsSubtotal);
  const elDisc = document.getElementById('rcDiscount');
  if(elDisc) elDisc.textContent = rateMoney(bill.discount);
  const elAdjDisc = document.getElementById('rcAdjDiscountVal');
  if(elAdjDisc) elAdjDisc.textContent = rateMoney(bill.discount);
  const elGST = document.getElementById('rcGST');
  if(elGST){
    elGST.textContent = rateMoney(bill.gstAmount);
    elGST.classList.toggle('rc-tv-em', gstOn && bill.gstAmount > 0);
  }
  const elGstCard = document.getElementById('rcGstTotalCard');
  if(elGstCard) elGstCard.classList.toggle('is-gst-on', gstOn);
  const elGstState = document.getElementById('rcGstCardState');
  if(elGstState) elGstState.textContent = gstOn ? 'ON' : 'OFF';
  const elPurchValSummary = document.getElementById('rcPurchaseVal');
  if(elPurchValSummary) elPurchValSummary.textContent = rateMoney(bill.saleWithGST);
  const elGold = document.getElementById('rcOldGold');
  if(elGold) elGold.textContent = bill.exchangeAmount > 0 ? '− ' + rateMoney(bill.exchangeAmount) : rateMoney(0);
  const elSrWrap = document.getElementById('rcSalesReturnWrap');
  if(elSrWrap) elSrWrap.classList.toggle('hidden', !(bill.salesReturnAmount > 0));
  const elCombWrap = document.getElementById('rcCombinedColWrap');
  const elCombVal = document.getElementById('rcCombinedColVal');
  if(elCombWrap) elCombWrap.classList.toggle('hidden', !(bill.salesReturnAmount > 0));
  if(elCombVal) elCombVal.textContent = rateMoney(rbRound(n(bill.salesReturnAmount) + n(collected)));
  const elSrLbl = document.getElementById('rcSalesReturnLabel');
  if(elSrLbl) elSrLbl.textContent = qRetTotal > 0 ? (srData.total > 0 ? 'Return Credit' : 'Quotation Return') : 'Sales Return';
  const elSrVal = document.getElementById('rcSalesReturnVal');
  if(elSrVal) elSrVal.textContent = bill.salesReturnAmount > 0 ? '− ' + rateMoney(bill.salesReturnAmount) : rateMoney(0);
  const elQRetHdr = document.getElementById('rcQRetHeaderAmt');
  if(elQRetHdr) elQRetHdr.textContent = bill.salesReturnAmount > 0 ? ('− ' + rateMoney(bill.salesReturnAmount)) : rateMoney(0);
  const qRetPill = document.getElementById('rcPill_qreturn');
  if(qRetPill){
    const drawerOpen = document.getElementById('rcPosDrawer_qreturn')?.classList.contains('rc-drawer-open');
    const caret = drawerOpen ? ' ▴' : ' ▾';
    qRetPill.textContent = bill.salesReturnAmount > 0 ? ('↩ Q.Return (−' + rateMoney(bill.salesReturnAmount) + ')' + caret) : ('↩ Q.Return' + caret);
    qRetPill.classList.toggle('has-value', bill.salesReturnAmount > 0);
  }
  form.querySelectorAll('[data-quote-return]').forEach(btn => {
    const caret = btn.getAttribute('aria-expanded') === 'true' ? ' ▴' : ' ▾';
    btn.textContent = bill.salesReturnAmount > 0 ? ('↩ Return (−' + rateMoney(bill.salesReturnAmount) + ')' + caret) : ('↩ Return' + caret);
    btn.classList.toggle('has-value', bill.salesReturnAmount > 0);
  });
  const elChitWrap = document.getElementById('rcChitCreditWrap');
  if(elChitWrap) elChitWrap.classList.toggle('hidden', !(bill.chitAmount > 0 || bill.chitUsedWeight > 0 || n(bill.chitTotalBenefit) !== 0));
  const elChitCredit = document.getElementById('rcChitCredit');
  if(elChitCredit) elChitCredit.textContent = bill.chitAmount > 0 ? '− ' + rateMoney(bill.chitAmount) : rateMoney(0);
  const elChitSavSub = document.getElementById('rcChitSavingsSub');
  if(elChitSavSub) {
    elChitSavSub.textContent = rcChitSavingsShortText(bill);
    elChitSavSub.style.color = n(bill.chitTotalBenefit) < 0 ? '#b45309' : '#166534';
  }
  if(typeof window.rcUpdateChitLiveBox === 'function') window.rcUpdateChitLiveBox(form, bill, 'est');
  const elBadge = document.getElementById('rcOldGoldBadge');
  if(elBadge) elBadge.textContent = rateMoney(bill.exchangeAmount);
  const elCreditSum = document.getElementById('rcOldGoldCreditSummary');
  if(elCreditSum) elCreditSum.textContent = rateMoney(bill.exchangeAmount);
  const elFinal = document.getElementById('rcFinal');
  if(elFinal) elFinal.textContent = rateMoney(bill.amount);

  // Payment Received Card Header: Total (Net Due = Purchase Value - Old Gold) and Paid (Collected)
  const elNetTot = document.getElementById('rcPosNetTotal');
  if(elNetTot) elNetTot.textContent = rateMoney(bill.amount);
  const elCol = document.getElementById('rcCollected');
  if(elCol) elCol.textContent = rateMoney(bill.collectedAmount);
  const elColTot = document.getElementById('rcCollectionsTotal');
  if(elColTot) elColTot.textContent = rateMoney(bill.collectedAmount);

  const ogAfterSave = document.getElementById('rcOgAfterSaveSummary');
  if(ogAfterSave) ogAfterSave.classList.toggle('hidden', !(bill.exchangeAmount > 0));
  const elOgSumPurch = document.getElementById('rcOgSumPurch');
  if(elOgSumPurch) elOgSumPurch.textContent = rateMoney(bill.saleWithGST);
  const elOgSumCredit = document.getElementById('rcOgSumCredit');
  if(elOgSumCredit) elOgSumCredit.textContent = rateMoney(bill.exchangeAmount);
  const elOgSumNet = document.getElementById('rcOgSumNet');
  if(elOgSumNet) elOgSumNet.textContent = rateMoney(bill.amount);

  const elAdvBill = document.getElementById('rcAdvBillTotal');
  if(elAdvBill) elAdvBill.textContent = rateMoney(bill.amount);
  const elAdvLive = document.getElementById('rcAdvanceLiveTotal');
  if(elAdvLive) elAdvLive.textContent = rateMoney(bill.collectedAmount);
  const remainingLabel=document.getElementById('rcDiscountRemaining');
  if(remainingLabel)remainingLabel.textContent=rateMoney(Math.max(0,bill.balance));
  const useRemaining=document.getElementById('rcUseRemainingDiscount');
  if(useRemaining)useRemaining.disabled=rcQuoteRemainingDiscount(discount,bill.balance,bill.roundOff)===null;
  const exModeForBal = form.elements.excessReturnMethod?.value || 'Cash';
  const isExcessSettled = bill.balance < 0 && exModeForBal !== 'Keep as Advance';
  const displayBalAmt = isExcessSettled ? 0 : Math.abs(bill.balance);
  const elBal = document.getElementById('rcBalanceDue');
  if(elBal) elBal.textContent = rateMoney(displayBalAmt);
  const elBalDueBox = document.getElementById('rcBalBoxDue');
  if(elBalDueBox) elBalDueBox.textContent = rateMoney(displayBalAmt);
  const elBalDoc = document.getElementById('rcBalanceDocLbl');
  if(elBalDoc) elBalDoc.textContent = String(form.elements.documentNo?.value || 'NEW').trim() || 'NEW';
  const elBalTot = document.getElementById('rcBalGrandTotal');
  if(elBalTot) elBalTot.textContent = rateMoney(displayBalAmt);
  const elBalKicker = document.getElementById('rcBalanceBarKicker');
  const elBalAdv = document.getElementById('rcBalAdvance');
  if(elBalAdv) elBalAdv.textContent = rateMoney(bill.collectedAmount);
  const balBox = document.getElementById('rcBalanceBox');
  if(balBox){
    balBox.classList.remove('rc-balance-paid', 'rc-balance-due', 'rc-balance-credit');
    const balLbl = document.getElementById('rcBalanceLabel');
    const balRemText = balBox.querySelector('.rc-bal-rem-text');
    if (elBal) elBal.classList.remove('rc-tv-amber', 'rc-tv-due', 'rc-tv-excess', 'rc-tv-settled');
    if((bill.balance === 0 || isExcessSettled) && (bill.amount > 0 || bill.collectedAmount > 0)){
      balBox.classList.add('rc-balance-paid');
      if(balLbl) balLbl.textContent = bill.balance < 0 ? '✓ Excess Settled' : '✓ Settled';
      if(elBal) elBal.classList.add('rc-tv-settled');
      if(elBalKicker) elBalKicker.textContent = '✓ BALANCE SETTLED';
      if(balRemText) balRemText.textContent = 'Settled: ';
    } else if(bill.balance < 0){
      balBox.classList.add('rc-balance-credit');
      if(balLbl) balLbl.textContent = 'Excess Credit';
      if(elBal) elBal.classList.add('rc-tv-excess');
      if(elBalKicker) elBalKicker.textContent = 'EXCESS CREDIT';
      if(balRemText) balRemText.textContent = 'Excess: ';
    } else {
      balBox.classList.add('rc-balance-due');
      if(balLbl) balLbl.textContent = 'Balance Due';
      if(elBal) elBal.classList.add('rc-tv-due');
      if(elBalKicker) elBalKicker.textContent = 'BALANCE DUE';
      if(balRemText) balRemText.textContent = 'Remaining: ';
    }
  }
  const exBox = document.getElementById('rcExcessReturnBox');
  if(exBox){
    if(bill.balance < 0){
      const exAmt = Math.abs(bill.balance);
      const exMode = form.elements.excessReturnMethod?.value || 'Cash';
      const exRef = String(form.elements.excessReturnReference?.value || '').trim();
      exBox.classList.remove('hidden');
      const amtEl = document.getElementById('rcExcessReturnAmt');
      if(amtEl) amtEl.textContent = rateMoney(exAmt);
      const noteEl = document.getElementById('rcExcessReturnNote');
      if(noteEl) noteEl.textContent = exMode !== 'Keep as Advance'
        ? ('Returning ' + rateMoney(exAmt) + ' via ' + exMode + (exRef ? ' · Ref: ' + exRef : '') + ' · ✓ Balance settled: ₹ 0.00')
        : ('Keeping ' + rateMoney(exAmt) + ' as customer advance' + (exRef ? ' · Ref: ' + exRef : ''));
    } else {
      exBox.classList.add('hidden');
    }
  }
  // Dynamic mobile pills update
  const pOldGold = document.getElementById('rcPill_oldgold');
  if(pOldGold){
    const isOgOpen = document.getElementById('rcPosDrawer_oldgold')?.classList.contains('rc-drawer-open');
    const ogCaret = isOgOpen ? ' ▴' : ' ▾';
    pOldGold.textContent = goldCredit > 0 ? ('🪙 Old (' + rateMoney(goldCredit) + ')' + ogCaret) : ('🪙 Old' + ogCaret);
    pOldGold.classList.toggle('has-value', goldCredit > 0);
  }
  const pDisc = document.getElementById('rcPill_discount');
  if(pDisc){
    const isDOpen = document.getElementById('rcPosDrawer_discount')?.classList.contains('rc-drawer-open');
    const dCaret = isDOpen ? ' ▴' : ' ▾';
    pDisc.textContent = discount > 0 ? ('🏷️ Disc (' + rateMoney(discount) + ')' + dCaret) : ('🏷️ Disc' + dCaret);
    pDisc.classList.toggle('has-value', discount > 0);
  }
  const pChit = document.getElementById('rcPill_chit');
  if(pChit){
    const chitVal = form.elements.chitMappingId?.value;
    const isCOpen = document.getElementById('rcPosDrawer_chit')?.classList.contains('rc-drawer-open');
    const cCaret = isCOpen ? ' ▴' : ' ▾';
    pChit.textContent = chitVal ? ('💎 Chit' + (bill.chitAmount > 0 ? ' (−' + rateMoney(bill.chitAmount) + ')' : '') + cCaret) : ('💎 Chit' + cCaret);
    pChit.classList.toggle('has-value', Boolean(chitVal));
  }
  const pAdv = document.getElementById('rcPill_advance');
  if(pAdv){
    const isAdvOpen = document.getElementById('rcPosDrawer_advance')?.classList.contains('rc-drawer-open');
    const aCaret = isAdvOpen ? ' ▴' : ' ▾';
    pAdv.classList.toggle('active', Boolean(isAdvOpen));
    pAdv.textContent = bill.collectedAmount > 0 ? ('💰 Paid (' + rateMoney(bill.collectedAmount) + ')' + aCaret) : ('💰 Paid' + aCaret);
    pAdv.classList.toggle('has-value', bill.collectedAmount > 0);
  }
  const elCount = document.getElementById('rcQuoteItemCount');
  if(elCount) elCount.textContent = items.reduce((s,r)=>s+Math.max(1,n(r.pieces)),0) + ' pcs';
  return bill;
}
window.rcRecalc = rcRecalc;

function rcModeOptions(values,current){return values.map(([v,l])=>'<option value="'+v+'" '+(v===(current||values[0][0])?'selected':'')+'>'+l+'</option>').join('')}
function rcProductsView(){const list=rcDocs('retail-product'),x=list.find(p=>p.id===rcProductEdit);return '<section class="panel"><h2>'+(x?'Edit retail product':'Retail product master')+'</h2><p class="muted">Product defaults flow into tagging, sales and quotations.</p><form class="rc-grid rc-master-form" onsubmit="rcSaveProduct(event)"><input type="hidden" name="id" value="'+esc(x?.id||'')+'"><label>Product group<input name="group" value="'+esc(x?.group||'')+'" placeholder="Gold, Silver"></label><label>Product name *<input name="name" required maxlength="100" value="'+esc(x?.name||'')+'"></label><label>Print name<input name="printName" value="'+esc(x?.printName||'')+'"></label><label>Purity %<input name="purity" type="number" min="1" max="100" step=".01" value="'+(x?.purity||92)+'"></label><label>Wastage type<select name="wastageMode">'+rcModeOptions([['percent','Percentage (%)'],['grams','Weight (g)']],x?.wastageMode)+'</select></label><label>Wastage value<input name="wastage" type="number" min="0" step=".001" value="'+(x?.wastage||0)+'"></label><label>Making charge type<select name="makingMode">'+rcModeOptions([['fixed','Fixed amount'],['piece','Per piece'],['gram','Per gram'],['percent','Percentage'] ],x?.makingMode)+'</select></label><label>Making charge value<input name="makingRate" type="number" min="0" step=".01" value="'+(x?.makingRate||0)+'"></label><label>HSN<input name="hsn" value="'+esc(x?.hsn||'')+'"></label><label>Product size<input name="size" value="'+esc(x?.size||'')+'"></label><label>HUID<input name="huid" value="'+esc(x?.huid||'')+'"></label><label>Stone type<select name="stoneType">'+rcModeOptions([['none','None'],['diamond','Diamond'],['stone','Stone'],['other','Other']],x?.stoneType)+'</select></label><label>Stone pieces<input name="stonePieces" type="number" min="0" step="1" value="'+(x?.stonePieces||0)+'"></label><label>Stone carat<input name="stoneCarat" type="number" min="0" step=".001" value="'+(x?.stoneCarat||0)+'"></label><label>Stone / certificate charge ₹<input name="stoneCharge" type="number" min="0" step=".01" value="'+(x?.stoneCharge||0)+'"></label><label class="rc-wide">Description / remarks<input name="description" value="'+esc(x?.description||'')+'"></label><div class="rc-actions rc-wide"><button class="primary">'+(x?'Update product':'Add product')+'</button><button type="button" onclick="rcProductEdit=\'\';render()">Clear</button></div></form></section><section class="panel"><h2>Products · '+list.length+'</h2>'+ (list.length?table(['Group','Product','Purity','Wastage','MC type','Making','HUID','Stone','HSN',''],list.map(p=>[esc(p.group||'—'),esc(p.name),p.purity+'%',(p.wastageMode==='grams'?'g':'%')+' '+n(p.wastage),esc(p.makingMode||'piece'),rateMoney(p.makingRate),esc(p.huid||'—'),esc(p.stoneType||'none'),esc(p.hsn||'—'),'<button type="button" onclick="rcEditProduct(\''+esc(p.id)+'\')">Edit</button>'])):'<p class="muted">Add the first retail product above.</p>')+'</section>'}
window.rcEditProduct=id=>{rcProductEdit=id;render()};window.rcSaveProduct=async function(e){e.preventDefault();const f=e.target,d=Object.fromEntries(new FormData(f)),name=String(d.name||'').trim(),purity=n(d.purity);if(!name||purity<1||purity>100)return say('Enter a product name and purity from 1 to 100%.');if(d.id&&!(await glModalConfirm('Save changes to this product?')))return;const old=rcDocs('retail-product').find(x=>x.id===d.id),p=Object.assign({},old||{},{id:d.id||crypto.randomUUID(),kind:'retail-product',accountType:'customer',name,group:String(d.group||'').trim(),printName:String(d.printName||'').trim(),purity,wastage:n(d.wastage),wastageMode:d.wastageMode==='grams'?'grams':'percent',makingRate:n(d.makingRate),makingMode:['fixed','piece','gram','percent'].includes(d.makingMode)?d.makingMode:'piece',hsn:String(d.hsn||'').trim(),size:String(d.size||'').trim(),huid:String(d.huid||'').trim(),stoneType:d.stoneType||'none',stonePieces:n(d.stonePieces),stoneCarat:n(d.stoneCarat),stoneCharge:n(d.stoneCharge),description:String(d.description||'').trim(),createdAt:old?.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString()}),i=db.retailDocuments.findIndex(x=>x.id===p.id);if(i<0)db.retailDocuments.push(p);else db.retailDocuments[i]=p;rcProductEdit='';const cloudSave=save();render();rcSaveStatus(cloudSave,'Retail product')};
function rcTaggingView(){const rows=rcDocs('retail-tagging'),x=rows.find(t=>t.id===rcTagEdit),prods=rcDocs('retail-product'),groups=[...new Set(prods.map(p=>p.group).filter(Boolean))];return '<section class="panel"><h2>'+(x?'Edit tagged item':'Retail product tagging')+'</h2><p class="muted">Tag stock by weight or by item. Charge types and stone details carry into Retail sale and quotation entries.</p><form class="rc-grid rc-master-form" onsubmit="rcSaveTag(event)"><input type="hidden" name="id" value="'+esc(x?.id||'')+'"><label>Tag / barcode *<span class="rc-scan-wrap"><input name="tagCode" id="rcTagCode" required value="'+esc(x?.tagCode||'')+'" autocomplete="off"><button type="button" onclick="rcScanTag()">▣ Scan</button></span></label><label>Tag date<input name="tagDate" type="date" value="'+esc(x?.tagDate||new Date().toISOString().slice(0,10))+'"></label><label>Entry mode<select name="entryMode">'+rcModeOptions([['gram','Gram based'],['item','Item based']],x?.entryMode)+'</select></label><label>Lot entry<input name="lotEntry" value="'+esc(x?.lotEntry||'')+'"></label><label>Product group<select name="group"><option value="">Select group</option>'+groups.map(g=>'<option '+(g===x?.group?'selected':'')+'>'+esc(g)+'</option>').join('')+'</select></label><label>Product name *<input name="product" list="rcProductNames" required value="'+esc(x?.product||'')+'"><datalist id="rcProductNames">'+prods.map(p=>'<option value="'+esc(p.name)+'">').join('')+'</datalist></label><label>Print name<input name="printName" value="'+esc(x?.printName||'')+'"></label><label>Pieces<input name="pieces" type="number" min="1" step="1" value="'+(x?.pieces||1)+'"></label><label>Gross weight · g *<input name="grossWeight" type="number" min=".001" step=".001" required value="'+(x?.grossWeight||'')+'"></label><label>Net weight · g<input name="netWeight" type="number" min="0" step=".001" value="'+(x?.netWeight??Math.max(0,n(x?.grossWeight)-n(x?.lessWeight)))+'"></label><label>Less weight · g<input name="lessWeight" type="number" min="0" step=".001" value="'+(x?.lessWeight||0)+'"></label><label>MC type<select name="makingMode">'+rcModeOptions([['fixed','Fixed'],['piece','Per piece'],['gram','Per gram'],['percent','Percentage']],x?.makingMode)+'</select></label><label>Making charge · amount<input name="makingRate" type="number" min="0" step=".01" value="'+(x?.makingRate||0)+'"></label><label>Wastage type<select name="wastageMode">'+rcModeOptions([['percent','Percentage (%)'],['grams','Weight (g)']],x?.wastageMode)+'</select></label><label>Wastage value<input name="wastage" type="number" min="0" step=".001" value="'+(x?.wastage||0)+'"></label><label>Purity · %<input name="purity" type="number" min="1" max="100" step=".01" required value="'+(x?.purity||92)+'"></label><label>Rate / gram · ₹<input name="rate" type="number" min="0" step=".01" value="'+(x?.rate||v2RateForPurity(x?.purity||92))+'"></label><label>HUID<input name="huid" value="'+esc(x?.huid||'')+'"></label><label>Ornament purity / touch<input name="ornamentPurity" type="number" min="0" max="100" step=".01" value="'+(x?.ornamentPurity||'')+'"></label><label>Product size<input name="size" value="'+esc(x?.size||'')+'"></label><label>Stone type<select name="stoneType">'+rcModeOptions([['none','None'],['diamond','Diamond'],['stone','Stone'],['other','Other']],x?.stoneType)+'</select></label><label>Diamond / stone pieces<input name="stonePieces" type="number" min="0" step="1" value="'+(x?.stonePieces||0)+'"></label><label>Diamond / stone carat<input name="stoneCarat" type="number" min="0" step=".001" value="'+(x?.stoneCarat||0)+'"></label><label>Stone / certificate charge · ₹<input name="stoneCharge" type="number" min="0" step=".01" value="'+(x?.stoneCharge||0)+'"></label><label>Reference 1<input name="reference1" value="'+esc(x?.reference1||'')+'"></label><label>Reference 2<input name="reference2" value="'+esc(x?.reference2||'')+'"></label><label>Status<select name="status">'+rbOptions(['In stock','Reserved','Sold'],x?.status||'In stock')+'</select></label><label>Location<input name="location" value="'+esc(x?.location||'')+'"></label><label class="rc-wide">Remarks<input name="remarks" value="'+esc(x?.remarks||'')+'"></label><div class="rc-actions rc-wide"><button type="button" onclick="rcSaveTag(event,true)">Save & print tag</button><button class="primary">'+(x?'Save changes':'Create tag')+'</button><button type="button" onclick="rcTagEdit=\'\';render()">Clear</button></div></form></section><section class="panel"><h2>Tagged items · '+rows.length+'</h2>'+ (rows.length?table(['Tag','Mode','Product','Pcs','Gross','Net','MC type','MC','Wst type','Wastage','Purity','HUID','Stone','Status',''],rows.sort((a,b)=>String(b.updatedAt||'').localeCompare(String(a.updatedAt||''))).map(t=>[esc(t.tagCode),esc(t.entryMode||'gram'),esc(t.product),t.pieces,fmt(t.grossWeight),fmt(t.netWeight??(t.grossWeight-t.lessWeight)),esc(t.makingMode||'piece'),(t.makingMode==='percent'?n(t.makingRate)+'%':rateMoney(t.makingRate)),esc(t.wastageMode||'percent'),(t.wastageMode==='grams'?fmt(t.wastage)+' g':n(t.wastage)+'%'),n(t.purity)+'%',esc(t.huid||'—'),esc(t.stoneType||'none'),esc(t.status),'<button type="button" onclick="rcEditTag(\''+esc(t.id)+'\')">Edit</button> <button type="button" onclick="rcPrintOneTag(\''+esc(t.id)+'\')">Print</button>'])):'<p class="muted">No items tagged yet.</p>')+'</section>'}
window.rcScanTag=function(){const field=document.getElementById('rcTagCode')||document.getElementById('rcQuoteTagInput');if(window.openQrScanner){window.openQrScanner(code=>{if(field){field.value=code;field.dispatchEvent(new Event('input',{bubbles:true}));field.dispatchEvent(new Event('change',{bubbles:true}));}if(document.getElementById('rcQuoteTagInput')===field&&typeof window.rcQuoteLoadTag==='function')window.rcQuoteLoadTag();});return;}if(field)field.focus();};

// Batch tagging workflow modeled on the reference ERP while retaining Goldleaf Retail cloud documents.
window.rcRateForMetal=function(metalType,purity,rateType='metal-default',manualRate=0){
  if(n(manualRate)>0&&rateType==='manual')return n(manualRate);
  const m=String(metalType||'Gold').trim().toLowerCase(),r=db?.rates||{};
  if(m==='silver'){
    if(rateType==='silver-pure')return n(r.silver)||n(r.silverBoard);
    return n(r.silverBoard)||n(r.silver);
  }
  if(m==='gold'||m==='diamond'){
    if(m==='diamond'&&n(r.diamond)>0)return n(r.diamond);
    const p=Number(purity)||(m==='diamond'?75:92);
    if(p<=24&&p>=14){
      const k=Math.round(p);
      if(k===24)return n(r.gold24);
      if(k===22)return n(r.gold22)||(n(r.gold24)*22/24);
      if(k===18)return n(r.gold18)||(n(r.gold24)*18/24);
      if(k===14)return n(r.gold14)||(n(r.gold24)*14/24);
      return n(r.gold24)*k/24;
    }
    if(p>=91&&p<=92)return n(r.gold22)||(n(r.gold24)*22/24);
    if(p>=74&&p<=76)return n(r.gold18)||(n(r.gold24)*18/24);
    if(p>=57&&p<=59)return n(r.gold14)||(n(r.gold24)*14/24);
    if(p>=99)return n(r.gold24);
    if(p>24)return n(r.gold24)*(p/100);
    return typeof v2RateForPurity==='function'?v2RateForPurity(p,r):(n(r.gold24)*p/24);
  }
  if(m==='platinum')return n(r.platinum)||(n(r.gold24)*0.85);
  return 0;
};

window.rcCalcTagTotal=function(o){
  const net=n(o.netWeight),rate=n(o.rate),wst=n(o.wastage),wstMode=o.wastageMode==='grams'?'grams':'percent';
  const wstGrams=wstMode==='grams'?wst:net*wst/100,mc=n(o.makingRate),mcMode=o.makingMode||'fixed',pcs=n(o.pieces)||1;
  const mcTot=mc*(mcMode==='piece'?pcs:mcMode==='gram'?net:1);
  const total=(net*rate)+(wstGrams*rate)+mcTot+n(o.stoneCharge);
  return typeof rbRound==='function'?rbRound(total):Math.round(total*100)/100;
};

let rcTagMode='gram',rcTagBatch=[];
function rcTagSelect(options,current){return options.map(([v,l])=>'<option value="'+esc(v)+'" '+(String(v)===String(current)?'selected':'')+'>'+esc(l)+'</option>').join('')}
function rcTagSizeListFor(grpName='', prodObj=null, metalHint=''){
  const rawParts = [];
  const grpDoc = rcDocs('retail-product-group').find(g => String(g.name||'').toLowerCase() === String(grpName||prodObj?.group||'').toLowerCase());
  [grpDoc?.size, grpDoc?.productSize, prodObj?.size].forEach(s => {
    if (!s) return;
    String(s).split(/[,;/|]+/).map(v => v.trim()).filter(Boolean).forEach(v => rawParts.push(v));
  });
  const hint = [grpName, grpDoc?.name, prodObj?.name, prodObj?.category, metalHint, prodObj?.metalType, grpDoc?.metalType].join(' ').toLowerCase();
  if (/kolusu|anklet|golusu|payal|metti/i.test(hint)) {
    ['5','5.5','6','6.5','7','7.5','8','8.5','9','9.5','10','10.5','11','11.5','12'].forEach(v => rawParts.push(v));
  } else if (/chain|haram|mala|necklace/i.test(hint)) {
    ['16 in','18 in','20 in','22 in','24 in','26 in','28 in','30 in'].forEach(v => rawParts.push(v));
  } else if (/bangle|valayal|kada/i.test(hint)) {
    ['2.2','2.4','2.6','2.8','2.10','2.12'].forEach(v => rawParts.push(v));
  } else if (/ring/i.test(hint)) {
    ['10','12','14','16','18','20','22','24'].forEach(v => rawParts.push(v));
  } else if (!rawParts.length && /silver/i.test(hint)) {
    ['5','5.5','6','6.5','7','7.5','8','8.5','9','9.5','10','10.5','11','11.5','12'].forEach(v => rawParts.push(v));
  } else if (!rawParts.length) {
    ['5','5.5','6','6.5','7','7.5','8','8.5','9','9.5','10','10.5','11','11.5','12','16 in','18 in','20 in','22 in','24 in'].forEach(v => rawParts.push(v));
  }
  return [...new Set(rawParts)];
}
function rcRefreshTagRowSizeSelect(row){
  if (!row) return;
  const grpVal = row.querySelector('[data-tag="group"]')?.value || '';
  const metalVal = row.querySelector('[data-tag="metalType"]')?.value || '';
  const p = rcDocs('retail-product').find(z => z.id === row.querySelector('[data-tag="productId"]')?.value);
  const sizes = rcTagSizeListFor(grpVal, p, metalVal);
  const sel = row.querySelector('.rc-tag-size-pick');
  const dl = row.querySelector('datalist.rc-tag-size-dl');
  const curVal = row.querySelector('[data-tag="size"]')?.value || '';
  if (dl) dl.innerHTML = sizes.map(s => '<option value="'+esc(s)+'">').join('');
  if (sel) {
    sel.style.display = '';
    sel.innerHTML = '<option value="">▾ Size</option>' + sizes.map(s => '<option value="'+esc(s)+'" '+(String(s)===String(curVal)?'selected':'')+'>'+esc(s)+'</option>').join('');
  }
}
function rcTagGroupOptions(selected='', metalFilter=''){
  const norm = v => String(v || '').trim().toLowerCase();
  const mf = norm(metalFilter);
  const grpDocs = rcDocs('retail-product-group');
  const products = rcDocs('retail-product');
  const lots = rcDocs('retail-lot');
  const selNorm = norm(selected);
  const matchMetal = (gName) => {
    if (!mf) return true;
    const gn = norm(gName);
    if (selNorm && gn === selNorm) return true;
    const gd = grpDocs.find(g => norm(g.name) === gn);
    if (gd && gd.metalType) return norm(gd.metalType) === mf;
    const prodHit = products.some(p => norm(p.group) === gn && norm(p.metalType || 'gold') === mf);
    if (prodHit) return true;
    return gn.includes(mf);
  };
  const rawNames = [...new Set([...grpDocs.map(g => String(g.name || '').trim()), ...products.map(z => String(z.group || '').trim()), ...lots.flatMap(l => (l.items || []).map(it => String(it.group || '').trim())), String(selected || '').trim()].filter(Boolean))];
  const filtered = mf ? rawNames.filter(matchMetal) : rawNames;
  const list = filtered.length ? filtered : rawNames;
  return '<option value="">Select group</option>' + list.map(g => '<option value="' + esc(g) + '" ' + (norm(g) === selNorm ? 'selected' : '') + '>' + esc(g) + '</option>').join('');
}
function rcTagProductOptions(selected='', groupFilter='', metalFilter=''){
  const norm = v => String(v || '').trim().toLowerCase();
  const all = rcDocs('retail-product');
  const gf = norm(groupFilter);
  const mf = norm(metalFilter);
  const grpDocs = rcDocs('retail-product-group');
  // Include child sub-groups when parent group is chosen
  const allowedGroups = new Set(gf ? [gf] : []);
  if (gf) {
    grpDocs.forEach(g => {
      if (norm(g.parentGroup) === gf && norm(g.name)) allowedGroups.add(norm(g.name));
    });
  }
  const byGroup = gf
    ? all.filter(p => p.id === selected || allowedGroups.has(norm(p.group)) || (p.subGroup && norm(p.subGroup) === gf) || (p.category && norm(p.category) === gf))
    : all;
  const byMetal = mf
    ? (byGroup.length ? byGroup : all).filter(p => p.id === selected || norm(p.metalType || 'gold') === mf)
    : byGroup;
  if (gf && byGroup.length) {
    return '<option value="">Select product</option>' + byGroup.map(p => '<option value="' + esc(p.id) + '" ' + (p.id === selected ? 'selected' : '') + '>' + esc(p.name) + '</option>').join('');
  }
  if (gf && !byGroup.length) {
    const fallback = byMetal.length ? byMetal : all;
    return '<option value="">Select product (no product saved in "' + esc(groupFilter) + '" yet)</option>'
      + (fallback.length ? '<optgroup label="Other ' + esc(metalFilter || 'Available') + ' Products">' + fallback.map(p => '<option value="' + esc(p.id) + '" ' + (p.id === selected ? 'selected' : '') + '>' + esc(p.name) + (p.group ? ' · ' + esc(p.group) : '') + '</option>').join('') + '</optgroup>' : '');
  }
  const list = byMetal.length ? byMetal : all;
  return '<option value="">Select product</option>' + list.map(p => '<option value="' + esc(p.id) + '" ' + (p.id === selected ? 'selected' : '') + '>' + esc(p.name) + '</option>').join('');
}
function rcTagModelOptions(selected='', groupFilter='', productId='', metalFilter=''){
  const norm = v => String(v || '').trim().toLowerCase();
  const all = rcDocs('retail-model');
  const gf = norm(groupFilter);
  const mf = norm(metalFilter);
  const prod = productId ? rcDocs('retail-product').find(z => z.id === productId) : null;
  const pName = norm(prod?.name);
  let list = all;
  if (productId) {
    const exact = all.filter(m => m.name === selected || m.productId === productId || (pName && norm(m.productName) === pName));
    if (exact.length) list = exact;
    else if (gf) {
      const byG = all.filter(m => m.name === selected || norm(m.group) === gf);
      if (byG.length) list = byG;
    }
  } else if (gf) {
    const byG = all.filter(m => m.name === selected || norm(m.group) === gf);
    if (byG.length) list = byG;
  } else if (mf) {
    const byM = all.filter(m => m.name === selected || norm(m.metalType || 'gold') === mf);
    if (byM.length) list = byM;
  }
  return '<option value="">Select model</option>' + list.map(m => '<option value="' + esc(m.name) + '" ' + (m.name === (selected || '') ? 'selected' : '') + '>' + esc(m.name) + (m.productName ? ' · ' + esc(m.productName) : '') + '</option>').join('');
}

function rcTagRow(x={},i=0){
  let products=rcDocs('retail-product'),
      grpDocs=rcDocs('retail-product-group'),
      p=products.find(z=>z.id===x.productId)||products.find(z=>String(z.name||'').toLowerCase()===String(x.product||'').toLowerCase()),
      grpVal=x.group||p?.group||'',
      grpDoc=grpDocs.find(g=>String(g.name||'').toLowerCase()===String(grpVal||'').toLowerCase()),
      net=x.netWeight??Math.max(0,n(x.grossWeight)-n(x.lessWeight)),
      metalType=x.metalType||p?.metalType||grpDoc?.metalType||(String(x.product||grpVal||'').toLowerCase().includes('diamond')?'Diamond':(String(x.product||grpVal||'').toLowerCase().includes('silver')?'Silver':'Gold')),
      isSilver=metalType==='Silver'||String(p?.name||x.product||'').toLowerCase().includes('silver'),
      defPur=isSilver?92.5:(metalType==='Diamond'?75:92),
      effPur=(n(x.purity)>0?n(x.purity):(n(p?.purity)>0?n(p.purity):defPur)),
      rateVal=(n(x.rate)>0)?n(x.rate):rcRateForMetal(metalType,effPur,p?.rateType,p?.manualRate),
      allGroups=[...new Set([...grpDocs.map(g=>g.name),...products.map(z=>z.group),...rcDocs('retail-lot').flatMap(l=>(l.items||[]).map(it=>it.group)),grpVal].filter(Boolean))],
      totalVal=(n(x.totalAmount)>0&&x.id)?n(x.totalAmount):rcCalcTagTotal({netWeight:net,rate:rateVal,wastage:x.wastage??p?.wastage??0,wastageMode:x.wastageMode??p?.wastageMode??'percent',makingRate:x.makingRate??p?.makingRate??0,makingMode:x.makingMode??p?.makingMode??'fixed',pieces:x.pieces||1,stoneCharge:x.stoneCharge??p?.stoneCharge??0});
  return '<article class="rc-tag-row" data-tag-id="'+esc(x.id||'')+'">'
    +'<header><b>Tag item '+(i+1)+'</b><button type="button" class="rc-tag-remove" onclick="rcTagRemoveRow(this)">Remove</button></header>'
    +'<div class="rc-tag-fields">'
    +'<label>Tag / barcode *<span class="rc-scan-wrap"><input data-tag="tagCode" required value="'+esc(x.tagCode||'')+'" autocomplete="off"><button type="button" class="gl-scan-btn" onclick="openQrScannerForTagRow(this)" title="Scan QR / Barcode with Camera" aria-label="Scan QR / Barcode">'+(window.glScanIconSvg||'<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M2 4a2 2 0 0 1 2-2h4v2H4v4H2V4zm14-2h4a2 2 0 0 1 2 2v4h-2V4h-4V2zM2 16h2v4h4v2H4a2 2 0 0 1-2-2v-4zm18 4h-4v2h4a2 2 0 0 0 2-2v-4h-2v4zM5 8h4v4H5V8zm2 2h0v0H7v0zm8-2h4v4h-4V8zm2 2h0v0h0V10zm-8 6h4v4H7v-4zm2 2h0v0H9v0zm6-4h4v1h-4v-1zm0 3h2v1h-2v-1zm3-1h1v2h-1v-2z"/></svg>')+'</button></span></label>'
    +'<label>Ornament / metal *<select data-tag="metalType" onchange="rcTagMetalChanged(this)">'+rcTagSelect([['Gold','Gold'],['Silver','Silver'],['Diamond','Diamond'],['Platinum','Platinum'],['Alloy','Alloy'],['Stone','Stone'],['Gift Item','Gift Item'],['Other','Other']],metalType)+'</select></label>'
    +'<label>Product group<select data-tag="group" onchange="rcTagGroupChanged(this)">'+rcTagGroupOptions(grpVal,metalType)+'</select></label>'
    +'<label>Product name *<select data-tag="productId" required onchange="rcTagProductChanged(this)">'+rcTagProductOptions(p?.id||'',grpVal,metalType)+'</select></label>'
    +'<label>Model / design<select data-tag="model" onchange="rcTagModelChanged(this)">'+rcTagModelOptions(x.model||'',grpVal,p?.id||'',metalType)+'</select></label>'
    +(function(){
      const sizes = rcTagSizeListFor(grpVal, p, metalType);
      const cleanSize = String(x.size || (p?.size && !String(p.size).includes(',') ? p.size : '') || '').trim();
      const dlId = 'rcTagSzDl_' + i + '_' + Math.random().toString(36).slice(2,6);
      return '<label>Product size (அளவு)<span style="display:flex;gap:4px;align-items:center">'
        + '<input data-tag="size" list="'+dlId+'" value="'+esc(cleanSize)+'" placeholder="Select or type size" style="flex:1 1 auto;min-width:0">'
        + '<select class="rc-tag-size-pick" aria-label="Quick select product size" style="width:82px;flex:0 0 82px;padding:0 4px" onchange="const inp=this.previousElementSibling;if(inp&&this.value){inp.value=this.value;}">'
        + '<option value="">▾ Size</option>'
        + sizes.map(s => '<option value="'+esc(s)+'" '+(String(s)===cleanSize?'selected':'')+'>'+esc(s)+'</option>').join('')
        + '</select>'
        + '<datalist id="'+dlId+'" class="rc-tag-size-dl">'+sizes.map(s => '<option value="'+esc(s)+'">').join('')+'</datalist>'
        + '</span></label>';
    })()
    +'<label>Print name<input data-tag="printName" value="'+esc(x.printName||p?.printName||p?.name||x.product||'')+'"></label>'
    +'<label>Pieces<input data-tag="pieces" type="number" min="1" step="1" oninput="rcTagItemRecalc(this)" value="'+(x.pieces||1)+'"></label>'
    +'<label>Gross weight · g '+(rcTagMode==='gram'?'*':'')+'<input data-tag="grossWeight" type="number" min="0" step=".001" oninput="rcTagWeight(this)" '+(rcTagMode==='gram'?'required':'')+' value="'+(x.grossWeight??'')+'"></label>'
    +'<label>Less / stone weight · g<input data-tag="lessWeight" type="number" min="0" step=".001" oninput="rcTagWeight(this)" value="'+(x.lessWeight||0)+'"></label>'
    +'<label>Net weight · g<input data-tag="netWeight" type="number" min="0" step=".001" oninput="this.dataset.manualNet=\'1\';rcTagItemRecalc(this)" value="'+fmt(net)+'"></label>'
    +'<label class="rc-tag-purity-label" style="display:'+(isSilver?'none':'grid')+'">Purity · % *<input data-tag="purity" type="number" min="1" max="100" step=".01" '+(isSilver?'':'required')+' oninput="rcTagPurityChanged(this)" value="'+effPur+'"></label>'
    +'<label>Rate / gram · ₹<input data-tag="rate" type="number" min="0" step=".01" oninput="rcTagRateInput(this)" placeholder="From Rate Book" value="'+(rateVal>0?rateVal.toFixed(2):'')+'"></label>'
    +'<label>Estimated total · ₹<input data-tag="totalAmount" readonly value="'+rateMoney(totalVal)+'" style="font-weight:600;background:#f6f9f6;color:#18392a"></label>'
    +'<label>MC type<select data-tag="makingMode" onchange="rcTagItemRecalc(this)">'+rcTagSelect([['fixed','Fixed amount'],['piece','Per piece'],['gram','Per gram'],['percent','%'],['percent-gram','% per gram']],x.makingMode||p?.makingMode||'fixed')+'</select></label>'
    +'<label>Making charge<input data-tag="makingRate" type="number" min="0" step=".01" oninput="rcTagItemRecalc(this)" value="'+(x.makingRate??p?.makingRate??'')+'"></label>'
    +'<label>Wastage type<select data-tag="wastageMode" onchange="rcTagItemRecalc(this)">'+rcTagSelect([['percent','%'],['grams','Grams']],x.wastageMode||p?.wastageMode||'percent')+'</select></label>'
    +'<label>Wastage value<input data-tag="wastage" type="number" min="0" step=".001" oninput="rcTagItemRecalc(this)" value="'+(x.wastage??p?.wastage??0)+'"></label>'
    +'<label>HUID<input data-tag="huid" value="'+esc(x.huid||p?.huid||'')+'"></label>'
    +'<label>RFID UID (optional)<input data-tag="rfidUid" value="'+esc(x.rfidUid||'')+'" placeholder="Reader UID"></label>'
    +'<label>Stone type<select data-tag="stoneType">'+rcTagSelect([['none','None'],['diamond','Diamond'],['stone','Stone'],['other','Other']],x.stoneType||p?.stoneType||'none')+'</select></label>'
    +'<label>Diamond / stone pieces<input data-tag="stonePieces" type="number" min="0" step="1" value="'+(x.stonePieces??p?.stonePieces??0)+'"></label>'
    +'<label>Diamond / stone carat<input data-tag="stoneCarat" type="number" min="0" step=".001" value="'+(x.stoneCarat??p?.stoneCarat??0)+'"></label>'
    +'<label>Diamond certificate / CC · ₹<input data-tag="stoneCharge" type="number" min="0" step=".01" oninput="rcTagItemRecalc(this)" value="'+(x.stoneCharge??p?.stoneCharge??0)+'"></label>'
    +'<label>Ornament purity / touch<input data-tag="ornamentPurity" type="number" min="0" max="100" step=".01" value="'+(x.ornamentPurity??'')+'"></label>'
    +'<label>Color / finish<input data-tag="color" value="'+esc(x.color||'')+'" placeholder="Yellow, Rose, Antique"></label>'
    +'<label>Section<input data-tag="section" value="'+esc(x.section||'')+'" placeholder="Bridal, Daily wear"></label>'
    +'<label>Purchase rate / g · ₹<input data-tag="purchaseRate" type="number" min="0" step=".01" value="'+(x.purchaseRate??'')+'" placeholder="Cost rate"></label>'
    +'<label>Reference 1<input data-tag="reference1" value="'+esc(x.reference1||'')+'"></label>'
    +'<label>Reference 2<input data-tag="reference2" value="'+esc(x.reference2||'')+'"></label>'
    +'<label>Status<select data-tag="status">'+rcTagSelect([['In stock','In stock'],['Reserved','Reserved'],['Sold','Sold']],x.status||'In stock')+'</select></label>'
    +'<label>Stock location<input data-tag="location" value="'+esc(x.location||'')+'"></label>'
    +'<label class="rc-tag-wide">Remarks<input data-tag="remarks" value="'+esc(x.remarks||'')+'"></label>'
    +'</div></article>';
}

function rcTaggingView(){
  const preMeta = window.__rcTagPreserveMeta || {};
  const preBatch = window.__rcTagPreserveBatch || null;
  if (window.__rcTagPreserveMeta || window.__rcTagPreserveBatch) {
    clearTimeout(window.__rcTagClearPreserveTimer);
    window.__rcTagClearPreserveTimer = setTimeout(() => {
      window.__rcTagPreserveMeta = null;
      window.__rcTagPreserveBatch = null;
    }, 0);
  }
  const rows=rcDocs('retail-tagging').sort((a,b)=>String(b.updatedAt||'').localeCompare(String(a.updatedAt||''))),
        x=rows.find(t=>t.id===rcTagEdit),
        products=rcDocs('retail-product'),
        lotEntryVal=x?.lotEntry||preMeta.lotEntry||'',
        supplier=x?.supplier||preMeta.supplier||'',tray=x?.tray||preMeta.tray||'',counter=x?.counter||preMeta.counter||'',
        batch=x?.batchId||crypto.randomUUID();
  rcTagMode=x?(x.entryMode==='item'?'item':'gram'):rcTagMode;
  rcTagBatch = preBatch ? preBatch : (x ? [x] : [{}]);
  const supList=[...new Set([...(db.retailSuppliers||[]).map(s=>s.name),...rows.map(r=>r.supplier)].filter(Boolean))].sort();
  const ctrList=[...new Set([...rcDocs('retail-master-item').filter(m=>m.masterCat==='Branches & Counters').map(m=>m.name),...rows.map(r=>r.counter)].filter(Boolean))].sort();
  const trayList=[...new Set(rows.map(r=>r.tray).filter(Boolean))].sort();
  return '<section class="panel"><div class="rc-section-title"><div><h2>'+(x?'Tagging :: Edit ('+esc(x.tagCode)+')':'Tagging :: Create')+'</h2><p class="muted">Build a tag batch (Shortcuts: Ctrl+Enter Add Row · Shift+Enter Same Group · Alt+Enter Same Product).</p></div><div style="display:flex;gap:8px;align-items:center"><span>'+rows.length+' tags</span>'+(window.rvToggleTagCreate?'<button type="button" onclick="rvToggleTagCreate(false)">← Tagging Lists</button>':'')+'</div></div><form id="rcTagBatchForm" onkeydown="if(event.key===\'Enter\'&&(event.ctrlKey||event.shiftKey||event.altKey)){event.preventDefault();rcAddTagRow(event.altKey?\'product\':event.shiftKey?\'group\':\'\');}" onsubmit="rcSaveTagBatch(event)"><input type="hidden" name="batchId" value="'+esc(batch)+'"><section class="rc-tag-batch-meta"><label>Tag date *<input name="tagDate" type="date" required value="'+esc(x?.tagDate||new Date().toISOString().slice(0,10))+'"></label><label>Lot entry<input name="lotEntry" list="rvLotEntries" value="'+esc(lotEntryVal)+'" onchange="rcTagLotChanged(this.value)" placeholder="Select or type Lot No."><datalist id="rvLotEntries">'+rcDocs('retail-lot').map(l=>'<option value="'+esc(l.entryNo)+'">'+esc((l.ledgerName||'Lot')+' · '+(l.status||'Open'))+'</option>').join('')+'</datalist></label><label>Supplier<input name="supplier" list="rcTagSuppliers" value="'+esc(supplier)+'" placeholder="Supplier name"><datalist id="rcTagSuppliers">'+supList.map(v=>'<option value="'+esc(v)+'">').join('')+'</datalist></label><label>Tray<input name="tray" list="rcTagTrays" value="'+esc(tray)+'" placeholder="Tray number"><datalist id="rcTagTrays">'+trayList.map(v=>'<option value="'+esc(v)+'">').join('')+'</datalist></label><label>Counter<input name="counter" list="rcTagCounters" value="'+esc(counter)+'" placeholder="Counter"><datalist id="rcTagCounters">'+ctrList.map(v=>'<option value="'+esc(v)+'">').join('')+'</datalist></label><label>No. of rows<input name="rowCount" type="number" min="1" step="1" onchange="rcSetTagRowCount(this)" value="'+rcTagBatch.length+'"></label><label class="rc-tag-check"><input name="isEcommerce" type="checkbox" '+(x?.isEcommerce?'checked':'')+'> E-commerce</label></section><div class="rc-tag-modebar"><b>Products info</b><div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center"><button type="button" onclick="rcOpenTagSizeMatrixModal()" style="border-color:#0f4c32;color:#0f4c32;background:#ecfdf5;font-weight:750">📐 Quick Size Matrix (5–12 / Chains)</button><div role="group" aria-label="Tagging entry mode"><button type="button" class="'+(rcTagMode==='gram'?'active':'')+'" onclick="rcSetTagMode(\'gram\')">⚖ Gram based</button><button type="button" class="'+(rcTagMode==='item'?'active':'')+'" onclick="rcSetTagMode(\'item\')">▣ Item based</button></div></div></div><div id="rcTagRows">'+rcTagBatch.map(rcTagRow).join('')+'</div><div class="rc-tag-actions"><button type="button" onclick="rcAutoFillTagCodes()">⚡ Auto tag codes</button><button type="button" onclick="rcAddTagRow()">＋ Add new item</button><button type="button" onclick="rcAddTagRow(\'group\')">＋ Same product group</button><button type="button" onclick="rcAddTagRow(\'product\')">＋ Same product</button><button type="button" onclick="rcDisplayTagBatch()">Display / preview</button><button type="button" onclick="rcSaveTagBatch(event,true)">Save & print tags</button><button class="primary">'+(x?'Save changes':'Save tag batch')+'</button><button type="button" onclick="rcTagEdit=\'\';rcTagMode=\'gram\';render()">Clear / new</button></div></form></section>'+(window.rvRenderTagInventoryPanel ? window.rvRenderTagInventoryPanel(rows) : '<section class="panel"><div class="rc-section-title"><h2>Tagged items · '+rows.length+'</h2><span>Retail stock</span></div>'+(rows.length?table(['Tag / Barcode','Date','Lot','Product','Metal','Group','Pcs','Gross g','Net g','Rate ₹/g','Total ₹','Purity %','HUID','Status','Actions'],rows.map(t=>[esc(t.tagCode),esc(t.tagDate||''),esc(t.lotEntry||''),esc(t.product),esc(t.metalType||'Gold'),esc(t.group||'—'),n(t.pieces)||1,fmt(t.grossWeight),fmt(t.netWeight),rateMoney(t.rate),rateMoney(t.totalAmount),((t.metalType==='Silver'||String(t.product||'').toLowerCase().includes('silver'))?'—':(n(t.purity)+'%')),esc(t.huid||'—'),esc(t.status||'In stock'),'<button type="button" onclick="rcEditTag(\''+esc(t.id)+'\')">Edit</button> <button type="button" onclick="rcPrintOneTag(\''+esc(t.id)+'\')">Print</button> <button type="button" class="rb-delete-btn" onclick="rcDeleteTag(\''+esc(t.id)+'\')">Delete</button>'])):'<p class="muted">No tagged items yet.</p>')+'</section>');
}

window.rcTagLotChanged=function(lotNo){
  const clean=String(lotNo||'').trim().toLowerCase();
  if(!clean)return;
  const lot=rcDocs('retail-lot').find(l=>String(l.entryNo||'').trim().toLowerCase()===clean);
  if(!lot)return;
  const f=document.getElementById('rcTagBatchForm');
  if(f&&f.elements.supplier&&lot.ledgerName)f.elements.supplier.value=lot.ledgerName;
  if(typeof window.rvGenerateTagsFromLot==='function'&&!rcTagEdit){
    window.rvGenerateTagsFromLot(lot.id);
  }
};

window.rcSetTagMode=function(mode){rcTagMode=mode==='item'?'item':'gram';const f=document.getElementById('rcTagBatchForm');if(!f)return;const data=rcTagReadRows(),meta=new FormData(f);const keep={tagDate:meta.get('tagDate'),lotEntry:meta.get('lotEntry'),supplier:meta.get('supplier'),tray:meta.get('tray'),counter:meta.get('counter'),rowCount:data.length,isEcommerce:f.elements.isEcommerce.checked};window.__rcTagPreserveBatch=data.length?data:[{}];render();const nf=document.getElementById('rcTagBatchForm');if(nf)Object.entries(keep).forEach(([k,v])=>{const el=nf.elements[k];if(el){if(el.type==='checkbox')el.checked=!!v;else el.value=v;}});};

window.rcTagCalcRow=function(row){
  if(!row)return;
  const netIn=row.querySelector('[data-tag="netWeight"]');
  const gross=n(row.querySelector('[data-tag="grossWeight"]')?.value);
  const less=n(row.querySelector('[data-tag="lessWeight"]')?.value);
  if(netIn&&netIn.dataset.manualNet!=='1')netIn.value=fmt(Math.max(0,gross-less));
  const net=n(netIn?.value??Math.max(0,gross-less));
  const rate=n(row.querySelector('[data-tag="rate"]')?.value);
  const wastage=n(row.querySelector('[data-tag="wastage"]')?.value);
  const wastageMode=row.querySelector('[data-tag="wastageMode"]')?.value||'percent';
  const makingRate=n(row.querySelector('[data-tag="makingRate"]')?.value);
  const makingMode=row.querySelector('[data-tag="makingMode"]')?.value||'fixed';
  const pieces=n(row.querySelector('[data-tag="pieces"]')?.value)||1;
  const stoneCharge=n(row.querySelector('[data-tag="stoneCharge"]')?.value);
  const total=rcCalcTagTotal({netWeight:net,rate,wastage,wastageMode,makingRate,makingMode,pieces,stoneCharge});
  const totOut=row.querySelector('[data-tag="totalAmount"]');
  if(totOut)totOut.value=rateMoney(total);
};

window.rcTagWeight=function(input){const row=input.closest('.rc-tag-row');if(row)rcTagCalcRow(row)};
window.rcTagRateInput=function(input){const row=input.closest('.rc-tag-row');if(row)rcTagCalcRow(row)};
window.rcTagItemRecalc=function(input){const row=input.closest('.rc-tag-row');if(row)rcTagCalcRow(row)};

window.rcTagMetalChanged=function(select){
  const row=select.closest('.rc-tag-row');if(!row)return;
  const metal=select.value;
  const isSilver=metal==='Silver';
  const purLabel=row.querySelector('.rc-tag-purity-label');
  const purityIn=row.querySelector('[data-tag="purity"]');
  if(purLabel) purLabel.style.display=isSilver?'none':'grid';
  if(purityIn){
    if(isSilver){
      purityIn.removeAttribute('required');
      if(!purityIn.value||Number(purityIn.value)<=0) purityIn.value=92.5;
    } else {
      purityIn.setAttribute('required','');
      if(!purityIn.value||Number(purityIn.value)<=0) purityIn.value=92;
    }
  }
  const grpSel=row.querySelector('[data-tag="group"]');
  const prodSel=row.querySelector('[data-tag="productId"]');
  const modSel=row.querySelector('[data-tag="model"]');
  if(grpSel){
    const prevGrp=String(grpSel.value||'').trim();
    const prevGrpDoc=rcDocs('retail-product-group').find(g=>String(g.name||'').trim().toLowerCase()===prevGrp.toLowerCase());
    const keepGrp=(!prevGrpDoc?.metalType||String(prevGrpDoc.metalType).toLowerCase()===metal.toLowerCase())?prevGrp:'';
    grpSel.innerHTML=rcTagGroupOptions(keepGrp,metal);
    grpSel.value=keepGrp;
  }
  const activeGrp=String(grpSel?.value||'').trim();
  if(prodSel){
    const prevProd=prodSel.value;
    const prevProdDoc=rcDocs('retail-product').find(z=>z.id===prevProd);
    const keepProd=(prevProdDoc&&String(prevProdDoc.metalType||'Gold').toLowerCase()===metal.toLowerCase())?prevProd:'';
    prodSel.innerHTML=rcTagProductOptions(keepProd,activeGrp,metal);
    prodSel.value=keepProd;
  }
  if(modSel){
    modSel.innerHTML=rcTagModelOptions(modSel.value,activeGrp,prodSel?.value||'',metal);
  }
  const p=rcDocs('retail-product').find(z=>z.id===row.querySelector('[data-tag="productId"]')?.value);
  const rate=rcRateForMetal(metal,purityIn?.value||(isSilver?92.5:92),p?.rateType,p?.manualRate);
  const rateIn=row.querySelector('[data-tag="rate"]');
  if(rateIn)rateIn.value=rate>0?rate.toFixed(2):'';
  rcRefreshTagRowSizeSelect(row);
  rcTagCalcRow(row);
};

window.rcTagPurityChanged=function(input){
  const row=input.closest('.rc-tag-row');if(!row)return;
  const metal=row.querySelector('[data-tag="metalType"]')?.value||'Gold';
  const p=rcDocs('retail-product').find(z=>z.id===row.querySelector('[data-tag="productId"]')?.value);
  const rate=rcRateForMetal(metal,input.value,p?.rateType,p?.manualRate);
  const rateIn=row.querySelector('[data-tag="rate"]');
  if(rateIn&&rate>0)rateIn.value=rate.toFixed(2);
  rcTagCalcRow(row);
};

window.rcTagGroupChanged=function(select){
  const r=select.closest('.rc-tag-row');if(!r)return;
  const grpVal=String(select.value||'').trim();
  const grpDoc=rcDocs('retail-product-group').find(g=>String(g.name||'').trim().toLowerCase()===grpVal.toLowerCase());
  const mSel=r.querySelector('[data-tag="metalType"]');
  if(grpDoc?.metalType&&mSel&&mSel.value!==grpDoc.metalType){
    mSel.value=grpDoc.metalType;
    const isSilver=grpDoc.metalType==='Silver';
    const purLabel=r.querySelector('.rc-tag-purity-label');
    if(purLabel)purLabel.style.display=isSilver?'none':'grid';
  }
  const effMetal=mSel?.value||grpDoc?.metalType||'';
  const prodSel=r.querySelector('[data-tag="productId"]');
  if(prodSel){
    const prev=prodSel.value;
    const prevDoc=rcDocs('retail-product').find(p=>p.id===prev);
    const keepPrev=(prevDoc&&(!grpVal||String(prevDoc.group||'').trim().toLowerCase()===grpVal.toLowerCase()))?prev:'';
    prodSel.innerHTML=rcTagProductOptions(keepPrev,grpVal,effMetal);
    prodSel.value=keepPrev;
    const matching=rcDocs('retail-product').filter(p=>String(p.group||'').trim().toLowerCase()===grpVal.toLowerCase());
    if(!prodSel.value&&matching.length===1){
      prodSel.value=matching[0].id;
      rcTagProductChanged(prodSel);
    }
  }
  const modSel=r.querySelector('[data-tag="model"]');
  if(modSel) modSel.innerHTML=rcTagModelOptions(modSel.value,grpVal,prodSel?.value||'',effMetal);
  rcRefreshTagRowSizeSelect(r);
  rcTagCalcRow(r);
};

window.rcOpenTagSizeMatrixModal=function(){
  document.getElementById('rcTagSizeMatrixModal')?.remove();
  const f=document.getElementById('rcTagBatchForm');
  const firstRow=f?.querySelector('.rc-tag-row');
  const prodId=firstRow?.querySelector('[data-tag="productId"]')?.value||'';
  const grpVal=firstRow?.querySelector('[data-tag="group"]')?.value||'';
  const modelVal=firstRow?.querySelector('[data-tag="model"]')?.value||'';
  const prods=rcDocs('retail-product');
  const selProd=prods.find(p=>p.id===prodId)||prods[0]||null;
  const sizes=rcTagSizeListFor(grpVal||selProd?.group||'',selProd);
  const effSizes=sizes.length?sizes:['5','5.5','6','6.5','7','7.5','8','8.5','9','9.5','10','10.5','11','11.5','12'];
  const bd=document.createElement('div');
  bd.id='rcTagSizeMatrixModal';
  bd.className='retail-modal-backdrop';
  bd.onclick=ev=>{if(ev.target===bd)bd.remove();};
  bd.innerHTML='<section class="retail-modal" style="width:min(640px,96vw);max-height:88dvh;overflow:auto">'
    +'<div class="retail-modal-head"><div><h2>📐 Quick Size-Wise Stock Entry ('+esc(selProd?.name||'Select Product')+')</h2><p>வந்த சைஸ்களில் மட்டும் Pieces மற்றும் மொத்த எடையை (Gross Wt g) உள்ளிடவும் — மற்ற சைஸ்களை காலியாக விடலாம்.</p></div><button type="button" onclick="document.getElementById(\'rcTagSizeMatrixModal\')?.remove()">✕</button></div>'
    +'<div style="padding:10px 14px">'
    +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px">'
    +'<label class="field">Product<select id="rcSzMatProd" onchange="document.getElementById(\'rcTagSizeMatrixModal\')?.remove();const r=document.querySelector(\'#rcTagBatchForm .rc-tag-row [data-tag=productId]\');if(r){r.value=this.value;rcTagProductChanged(r);}rcOpenTagSizeMatrixModal()">'+prods.map(p=>'<option value="'+esc(p.id)+'" '+(p.id===selProd?.id?'selected':'')+'>'+esc(p.name)+(p.group?' ('+esc(p.group)+')':'')+'</option>').join('')+'</select></label>'
    +'<label class="field">Model / Sub-Type (Optional)<input id="rcSzMatModel" value="'+esc(modelVal)+'" placeholder="e.g. Bombay Kolusu / Kerala Chain"></label>'
    +'</div>'
    +'<div class="table"><table><thead><tr><th>Size (அளவு)</th><th>Pieces / Pairs</th><th>Gross Weight (g)</th></tr></thead><tbody>'
    +effSizes.map(sz=>'<tr data-sz-row="'+esc(sz)+'"><td><b>'+esc(sz)+'</b></td><td><input type="number" min="0" step="1" data-sz-pcs placeholder="0" style="width:95px"></td><td><input type="number" min="0" step="0.001" data-sz-wt placeholder="0.000" style="width:130px"></td></tr>').join('')
    +'</tbody></table></div>'
    +'<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px">'
    +'<button type="button" onclick="document.getElementById(\'rcTagSizeMatrixModal\')?.remove()">Cancel</button>'
    +'<button type="button" class="primary" onclick="rcApplyTagSizeMatrix()">✓ Create Tag Rows for Filled Sizes</button>'
    +'</div></div></section>';
  document.body.appendChild(bd);
};
window.rcApplyTagSizeMatrix=function(){
  const modal=document.getElementById('rcTagSizeMatrixModal');if(!modal)return;
  const prodId=modal.querySelector('#rcSzMatProd')?.value||'';
  const modelVal=String(modal.querySelector('#rcSzMatModel')?.value||'').trim();
  const p=rcDocs('retail-product').find(x=>x.id===prodId);
  if(!p){say('Select a product first.');return;}
  const entries=[];
  modal.querySelectorAll('tr[data-sz-row]').forEach(tr=>{
    const sz=tr.getAttribute('data-sz-row')||'';
    const pcs=Math.round(Number(tr.querySelector('[data-sz-pcs]')?.value||0));
    const wt=Number(tr.querySelector('[data-sz-wt]')?.value||0);
    if(pcs>0||wt>0) entries.push({size:sz,pieces:Math.max(1,pcs||1),grossWeight:wt});
  });
  if(!entries.length){say('Enter Pieces or Weight for at least one size.');return;}
  const f=document.getElementById('rcTagBatchForm');
  const meta=f?new FormData(f):null;
  window.__rcTagPreserveMeta=meta?{lotEntry:meta.get('lotEntry'),supplier:meta.get('supplier'),tray:meta.get('tray'),counter:meta.get('counter')}:{};
  window.__rcTagPreserveBatch=entries.map(e=>({
    productId:p.id,product:p.name,printName:p.printName||p.name,group:p.group||'',model:modelVal,
    metalType:p.metalType||'Silver',purity:p.purity||92,wastageMode:p.wastageMode||'percent',wastage:p.wastage||0,
    makingMode:p.makingMode||'gram',makingRate:p.makingRate||0,huid:p.huid||'',
    size:e.size,pieces:e.pieces,grossWeight:e.grossWeight,lessWeight:0,netWeight:e.grossWeight
  }));
  modal.remove();
  render();
  setTimeout(()=>{if(typeof window.rcAutoFillTagCodes==='function')window.rcAutoFillTagCodes();},30);
  say('✓ Created '+entries.length+' size-wise tag row(s) ('+entries.map(e=>'Size '+e.size+': '+e.pieces+' pcs').join(', ')+')');
};

window.rcTagProductChanged=function(select){
  const p=rcDocs('retail-product').find(z=>z.id===select.value),r=select.closest('.rc-tag-row');if(!p||!r)return;
  const metal=p.metalType||(String(p.name||'').toLowerCase().includes('silver')?'Silver':'Gold');
  const isSilver=metal==='Silver'||String(p.name||'').toLowerCase().includes('silver');
  const metalSel=r.querySelector('[data-tag="metalType"]');
  if(metalSel)metalSel.value=metal;
  const purLabel=r.querySelector('.rc-tag-purity-label');
  const purInput=r.querySelector('[data-tag="purity"]');
  if(purLabel) purLabel.style.display=isSilver?'none':'grid';
  if(purInput){
    if(isSilver) purInput.removeAttribute('required');
    else purInput.setAttribute('required','');
  }
  const cleanProdSize = (p.size && !String(p.size).includes(',')) ? p.size : (r.querySelector('[data-tag="size"]')?.value || '');
  const values={printName:p.printName||'',makingMode:p.makingMode||'fixed',makingRate:p.makingRate||0,wastageMode:p.wastageMode||'percent',wastage:p.wastage||0,purity:p.purity||(isSilver?92.5:92),huid:p.huid||'',stoneType:p.stoneType||'none',stonePieces:p.stonePieces||0,stoneCarat:p.stoneCarat||0,stoneCharge:p.stoneCharge||0,size:cleanProdSize};
  if(p.group)values.group=p.group;
  for(const [k,v] of Object.entries(values)){const el=r.querySelector('[data-tag="'+k+'"]');if(el)el.value=v}
  const modSel=r.querySelector('[data-tag="model"]');
  if(modSel) modSel.innerHTML=rcTagModelOptions(modSel.value,p.group||'',p.id,metal);
  rcRefreshTagRowSizeSelect(r);
  const rate=rcRateForMetal(metal,values.purity,p.rateType,p.manualRate);
  const rateIn=r.querySelector('[data-tag="rate"]');
  if(rateIn)rateIn.value=rate>0?rate.toFixed(2):'';
  rcTagCalcRow(r);
};

window.rcTagModelChanged=function(select){
  const m=rcDocs('retail-model').find(z=>z.name===select.value),r=select.closest('.rc-tag-row');if(!m||!r)return;
  if(m.productId){const ps=r.querySelector('[data-tag="productId"]');if(ps&&ps.value!==m.productId){ps.value=m.productId;rcTagProductChanged(ps);}}
  const vals={printName:m.printName||'',purity:m.purity||92,wastage:m.maxWastage||m.minWastage||0,wastageMode:m.maxWastageType||m.minWastageType||'percent'};
  if(n(m.makingRate)>0){vals.makingRate=m.makingRate;vals.makingMode=m.makingMode||'piece';}
  if(n(m.defaultWeight)>0){const gw=r.querySelector('[data-tag="grossWeight"]');if(gw&&!n(gw.value))gw.value=m.defaultWeight;}
  for(const [k,v] of Object.entries(vals)){const el=r.querySelector('[data-tag="'+k+'"]');if(el&&v!==''&&v!==undefined)el.value=v;}
  rcTagCalcRow(r);
};

function rcTagReadRows(){
  return [...document.querySelectorAll('#rcTagRows .rc-tag-row')].map(r=>{
    const x={id:r.dataset.tagId||''};
    r.querySelectorAll('[data-tag]').forEach(e=>x[e.dataset.tag]=e.value);
    x.manualNet = r.querySelector('[data-tag="netWeight"]')?.dataset.manualNet === '1';
    const p=rcDocs('retail-product').find(z=>z.id===x.productId);
    x.product=p?.name||x.product||'';
    x.group=x.group||p?.group||'';
    x.metalType=x.metalType||p?.metalType||'Gold';
    const isSilver=x.metalType==='Silver'||String(x.product||'').toLowerCase().includes('silver');
    if(isSilver && (!x.purity || Number(x.purity)<=0)) x.purity = 92.5;
    x.rate=n(x.rate);
    const grs=n(x.grossWeight),lss=n(x.lessWeight);
    x.netWeight=x.manualNet?n(x.netWeight):rbGrams(Math.max(0,grs-lss));
    x.totalAmount=rcCalcTagTotal({netWeight:x.netWeight,rate:x.rate,wastage:n(x.wastage),wastageMode:x.wastageMode,makingRate:n(x.makingRate),makingMode:x.makingMode,pieces:n(x.pieces)||1,stoneCharge:n(x.stoneCharge)});
    return x;
  });
}

window.rcAddTagRow=function(kind=''){
  const existing=rcTagReadRows(),last=existing.at(-1)||{},p=rcDocs('retail-product').find(z=>z.id===last.productId);
  const add=kind==='product'?{...last,id:'',tagCode:''}:kind==='group'?{group:last.group,metalType:last.metalType,tagCode:''}:{};
  document.getElementById('rcTagRows').insertAdjacentHTML('beforeend',rcTagRow(add,existing.length));
  document.querySelector('#rcTagBatchForm [name="rowCount"]').value=existing.length+1;
};

window.rcTagRemoveRow=function(btn){
  const rows=document.querySelectorAll('#rcTagRows .rc-tag-row');if(rows.length<=1)return say('Keep at least one tag item.');
  btn.closest('.rc-tag-row').remove();
  document.querySelectorAll('#rcTagRows .rc-tag-row>header b').forEach((b,i)=>b.textContent='Tag item '+(i+1));
  const c=document.querySelector('#rcTagBatchForm [name="rowCount"]');if(c)c.value=document.querySelectorAll('#rcTagRows .rc-tag-row').length;
};

window.rcScanTagRow=function(btn){
  if(window.openQrScannerForTagRow){
    window.openQrScannerForTagRow(btn);
  } else {
    const field=btn.closest('.rc-scan-wrap')?.querySelector('input');if(field)field.focus();
  }
};

function rcTagReadMeta(){const f=document.getElementById('rcTagBatchForm'),d=Object.fromEntries(new FormData(f));d.isEcommerce=f.elements.isEcommerce.checked;return d}

window.rcSaveTagBatch=async function(e,printAfter=false){
  e.preventDefault();const f=e.target.closest('form');if(!f?.reportValidity())return;
  const meta=rcTagReadMeta(),items=rcTagReadRows(),seen=new Set(),seenRfid=new Set(),linkedLot=String(meta.lotEntry||'').trim()&&window.rvLots?rvLots().find(l=>String(l.entryNo).toLowerCase()===String(meta.lotEntry).trim().toLowerCase()):null;
  meta.rowCount=items.length;
  if(f.elements.rowCount)f.elements.rowCount.value=items.length;
  for(const t of items){
    if(t.id&&rcDocs('retail-tagging').some(tag=>tag.id===t.id&&(tag.supplierReturnId||tag.supplierPartialReturnId)))return say('Cancel the supplier return before editing this tag.');
    const p=rcDocs('retail-product').find(z=>z.id===t.productId),
          isSilver=(t.metalType==='Silver')||String(p?.name||t.product||'').toLowerCase().includes('silver');
    let purity=n(t.purity);
    if(isSilver&&purity<=0) purity=92.5;
    const gross=n(t.grossWeight),net=n(t.netWeight);
    if(!t.tagCode||!p||purity<1||purity>100||(rcTagMode==='gram'&&gross<=0)||(rcTagMode==='item'&&n(t.pieces)<1))return say('Complete each tag, product, pieces and purity; Gram based items also need gross weight.');
    if(p.huidMandatory&&!String(t.huid||'').trim())return say('HUID is mandatory for product "'+p.name+'".');
    if(p.isNonTagItem&&!(await glModalConfirm('"'+p.name+'" is marked as Non-Tag Item in Product settings. Save tag '+t.tagCode+' anyway?')))return;
    const code=t.tagCode.trim().toLowerCase();if(seen.has(code))return say('Each tag / barcode in this batch must be unique.');seen.add(code);
    if(rcDocs('retail-tagging').some(z=>z.id!==t.id&&String(z.tagCode).toLowerCase()===code))return say('Tag / barcode '+t.tagCode+' already exists.');
    const uid=String(t.rfidUid||'').trim().toLowerCase();if(uid){if(seenRfid.has(uid)||rcDocs('retail-tagging').some(z=>z.id!==t.id&&String(z.rfidUid||'').toLowerCase()===uid))return say('RFID UID '+t.rfidUid+' is already in use.');seenRfid.add(uid)}
    if(!t.id&&linkedLot&&!linkedLot.items.some(x=>String(x.group||'').trim().toLowerCase()===String(t.group||'').trim().toLowerCase()&&(linkedLot.entryType==='By Product Group'||String(x.product||'').trim().toLowerCase()===String(t.product||'').trim().toLowerCase())))return say('Tag '+t.tagCode+' does not match a product in lot '+linkedLot.entryNo+'.');
    if(net<0||gross>0&&net>gross+0.0005)return say('Net weight must be between zero and gross weight.');
  }
  let lotNextStatus=null;
  if(linkedLot){
    const edited=new Set(items.map(item=>item.id).filter(Boolean));
    const assigned=rcDocs('retail-tagging').filter(tag=>!edited.has(tag.id)&&String(tag.lotEntry||'').trim().toLowerCase()===linkedLot.entryNo.toLowerCase());
    const totalOrig=(rows,field,origField)=>rows.reduce((sum,item)=>sum+n(origField&&item[origField]!==undefined?item[origField]:item[field]),0);
    const qty=totalOrig(assigned,'pieces','origPieces')+totalOrig(items,'pieces');
    const grams=totalOrig(assigned,'grossWeight','origGrossWeight')+totalOrig(items,'grossWeight');
    const maxQty=totalOrig(linkedLot.items,'qty'), maxGrams=totalOrig(linkedLot.items,'weight');
    if(linkedLot.openingId&&(qty>maxQty||grams>maxGrams+0.0001))return say('These tags exceed the remaining pieces or gross weight in the opening lot.');
    if(!linkedLot.openingId&&!rcTagEdit&&maxQty>0&&qty>maxQty&&!(await glModalConfirm('Tag pieces ('+qty+') exceed lot '+linkedLot.entryNo+' qty ('+maxQty+'). Save anyway?')))return;
    if(maxQty>0&&qty>=maxQty&&grams>=maxGrams-0.001)lotNextStatus='Closed';
    else if(qty>0||grams>0.001)lotNextStatus='Partial';
  }
  const wasEditing=!!rcTagEdit;
  if(rcTagEdit&&!(await glModalConfirm('Save changes to this tag?')))return;
  if(rcTagEdit&&typeof window.glRequireOtp==='function'&&!(await window.glRequireOtp('otpTagEdit','Tag Edit','Tag '+(items[0]?.tagCode||rcTagEdit),{cacheKey:'tag:'+rcTagEdit,consumeCache:true})))return;
  const now=new Date().toISOString();
  if(linkedLot&&lotNextStatus){linkedLot.status=lotNextStatus;linkedLot.updatedAt=now;}
  for(const t of items){
    const old=rcDocs('retail-tagging').find(z=>z.id===t.id),
          p=rcDocs('retail-product').find(z=>z.id===t.productId),
          isSilver=(t.metalType==='Silver')||String(p?.name||t.product||'').toLowerCase().includes('silver'),
          purity=n(t.purity)<=0&&isSilver?92.5:n(t.purity),
          effPcs=n(t.pieces)||1,
          effGross=rbGrams(n(t.grossWeight)),
          effLess=rbGrams(n(t.lessWeight)),
          effNet=t.manualNet?rbGrams(n(t.netWeight)):rbGrams(Math.max(0,effGross-effLess)),
          effRate=n(t.rate)>0?n(t.rate):rcRateForMetal(t.metalType||p?.metalType||'Gold',purity,p?.rateType,p?.manualRate),
          effTotal=rcCalcTagTotal({netWeight:effNet,rate:effRate,wastage:n(t.wastage),wastageMode:t.wastageMode==='grams'?'grams':'percent',makingRate:n(t.makingRate),makingMode:t.makingMode,pieces:effPcs,stoneCharge:n(t.stoneCharge)}),
          remInfo=(old&&typeof window.rvTagRemaining==='function')?window.rvTagRemaining(old,''):null,
          soldPcs=remInfo?n(remInfo.soldPieces):0,
          soldGross=remInfo?n(remInfo.soldGross):0,
          soldNet=remInfo?n(remInfo.soldNet):0,
          tag={...(old||{}),id:t.id||crypto.randomUUID(),kind:'retail-tagging',type:'retail-tagging',accountType:'customer',
               batchId:meta.batchId||crypto.randomUUID(),tagDate:meta.tagDate,lotEntry:String(meta.lotEntry||'').trim(),
               supplier:String(meta.supplier||'').trim(),tray:String(meta.tray||'').trim(),counter:String(meta.counter||'').trim(),
               rowCount:items.length,isEcommerce:!!meta.isEcommerce,entryMode:rcTagMode,tagCode:t.tagCode.trim(),
               productId:t.productId,product:t.product,group:t.group,metalType:t.metalType||'Gold',
               rate:effRate,totalAmount:effTotal,printName:t.printName,pieces:effPcs,
               grossWeight:effGross,lessWeight:effLess,netWeight:effNet,
               origPieces:soldPcs+effPcs,origGrossWeight:rbGrams(soldGross+effGross),origLessWeight:effLess,origNetWeight:rbGrams(soldNet+effNet),
               makingMode:t.makingMode,makingRate:n(t.makingRate),wastageMode:t.wastageMode==='grams'?'grams':'percent',wastage:n(t.wastage),
               purity:purity,huid:t.huid,rfidUid:String(t.rfidUid||'').trim(),stoneType:t.stoneType,stonePieces:n(t.stonePieces),stoneCarat:n(t.stoneCarat),stoneCharge:n(t.stoneCharge),
               ornamentPurity:n(t.ornamentPurity),size:t.size,model:String(t.model||'').trim(),color:String(t.color||'').trim(),section:String(t.section||'').trim(),purchaseRate:n(t.purchaseRate),purchaseAmount:rbRound(n(t.purchaseRate)*effNet),reference1:t.reference1,reference2:t.reference2,
               status:t.status,location:t.location,remarks:t.remarks,createdAt:old?.createdAt||now,updatedAt:now};
    const i=db.retailDocuments.findIndex(z=>z.id===tag.id);
    if(i<0)db.retailDocuments.push(tag);else db.retailDocuments[i]=tag;
    if(typeof window.rvRecomputeTagBalance==='function'&&window.rvTagAllowsPartial?.(tag)){
      window.rvRecomputeTagBalance(tag);
      tag.updatedAt=now;
    }
  }
  const savedRefs=items.map(t=>rcDocs('retail-tagging').find(z=>z.tagCode===t.tagCode)).filter(Boolean);
  const printed=items.map(t=>Object.assign({},t,rcDocs('retail-tagging').find(z=>z.tagCode===t.tagCode)||{}));
  if(f) delete f.dataset.entryDirty;
  rcTagEdit='';
  if(wasEditing&&typeof window.rvToggleTagCreate==='function')window.rvToggleTagCreate(false,true);
  if(printAfter&&savedRefs.length&&typeof window.rvMarkTagsPrinted==='function')window.rvMarkTagsPrinted(savedRefs);
  const pending=save();render();rcSaveStatus(pending,wasEditing?('Updated Tag '+(items[0]?.tagCode||'')):(items.length>1?(items.length+' Tags'):'Tag'));
  if(printAfter)rcPrintTagBatch(printed);
};

function rcGenerateQrSvg(text,size=66){
  if(!text)return '';
  if(window.QRCode){
    try{
      const dummy=document.createElement('div');
      const qr=new window.QRCode(dummy,{
        text:String(text).trim(),
        correctLevel:window.QRCode.CorrectLevel.M
      });
      const model=qr._oQRCode;
      if(model){
        const count=model.getModuleCount();
        const margin=2;
        const total=count+(margin*2);
        let pathD='';
        for(let r=0;r<count;r++){
          for(let c=0;c<count;c++){
            if(model.isDark(r,c)){
              pathD+='M'+(c+margin)+','+(r+margin)+'h1v1h-1z ';
            }
          }
        }
        return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+total+' '+total+'" width="'+size+'" height="'+size+'" shape-rendering="crispEdges" style="display:block;width:'+size+'px;height:'+size+'px;background:#ffffff;" aria-label="QR Code '+esc(text)+'"><rect width="'+total+'" height="'+total+'" fill="#ffffff"/><path d="'+pathD+'" fill="#000000"/></svg>';
      }
    }catch(e){
      console.warn('QR SVG render error:',e);
    }
  }
  return '';
}

function rcRenderTagQr(container,text,size=70){
  if(!container||!text)return;
  const svg=rcGenerateQrSvg(text,size);
  if(svg){
    container.innerHTML=svg;
    return;
  }
  if(window.QRCode){
    try{
      container.innerHTML='';
      new window.QRCode(container,{
        text:String(text).trim(),
        width:size,
        height:size,
        colorDark:'#000000',
        colorLight:'#ffffff',
        correctLevel:window.QRCode.CorrectLevel.M
      });
    }catch(_){}
  }
}

window.rcDisplayTagBatch=function(){
  const items=rcTagReadRows();if(!items.some(t=>t.tagCode||t.productId))return say('Enter at least one product and tag first.');
  const old=document.querySelector('.rc-tag-preview');old?.remove();
  const dp=window.goldleafDirectPrint;
  const tagCfg=dp?.getTagLabelConfig?.()||{};
  const useExactCanvas=typeof dp?.renderTagRowCanvas==='function'&&typeof dp?.groupItemsIntoLabelRows==='function';
  const box=document.createElement('div');box.className='retail-modal-backdrop rc-tag-preview';
  if(useExactCanvas){
    const rows=dp.groupItemsIntoLabelRows(items,tagCfg);
    const cols=Math.max(1,Math.min(3,Number(tagCfg.columns)||1));
    const rowHtml=rows.map((rowItems,rIdx)=>{
      const rendered=dp.renderTagRowCanvas(rowItems,tagCfg,true);
      const pngUrl=rendered.canvas.toDataURL('image/png');
      const codes=rowItems.filter(Boolean).map(z=>z.tagCode||z.product||'Tag').join('  |  ');
      return '<div style="display:flex;flex-direction:column;align-items:center;gap:5px;padding:10px;border:1px solid #d9d3c7;border-radius:10px;background:#faf8f3">'
        +'<div style="font-size:11px;font-weight:700;color:#475569">Row '+(rIdx+1)+' · '+rendered.totalWMm+'×'+rendered.totalHMm+' mm'+(cols>1?' ('+cols+'-Up)':'')+' · '+esc(codes)+'</div>'
        +'<img src="'+pngUrl+'" alt="Tag Row '+(rIdx+1)+'" style="max-width:100%;height:auto;max-height:220px;border:1px dashed #94a3b8;border-radius:4px;background:#fff;image-rendering:pixelated">'
        +'</div>';
    }).join('');
    const fmtName=String(tagCfg.savedProfileName||(tagCfg.preset==='25x15_2up_qr_jewel'?'25×15 2-Up':tagCfg.preset)||'Custom');
    box.innerHTML='<section class="retail-modal"><header class="retail-modal-head"><h2>Exact Tag Print Preview · '+items.length+' tag(s) ('+rows.length+' row'+(rows.length===1?'':'s')+')</h2><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="primary" onclick="rcPrintTagBatch();this.closest(\'.retail-modal-backdrop\').remove()">🖨 Print tags</button><button type="button" onclick="this.closest(\'.retail-modal-backdrop\').remove()">Close</button></div></header><div class="retail-modal-scroll"><div style="font-size:11.5px;color:#0f4c32;margin-bottom:10px;font-weight:600">✓ 1:1 WYSIWYG Preview — Active Format: <b>'+esc(fmtName)+'</b> ('+(tagCfg.widthMm||50)+'×'+(tagCfg.heightMm||25)+'mm · '+(cols>1?(cols+'-Up'):'Single')+' · '+(Number(tagCfg.rotation)||0)+'° · Roll: '+(tagCfg.rollWidthMm||58)+'mm).</div><div style="display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(260px,1fr))">'+rowHtml+'</div></div></section>';
    document.body.append(box);
    return;
  }
  box.innerHTML='<section class="retail-modal"><header class="retail-modal-head"><h2>Tag preview · '+items.length+' item(s)</h2><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="primary" onclick="rcPrintTagBatch();this.closest(\'.retail-modal-backdrop\').remove()">🖨 Print tags</button><button type="button" onclick="this.closest(\'.retail-modal-backdrop\').remove()">Close</button></div></header><div class="retail-modal-scroll"><div class="rc-tag-preview-grid">'+items.map((t,idx)=>{
    const isSil=(t.metalType==='Silver')||String(t.product||'').toLowerCase().includes('silver');
    const purText=isSil?'':(' · '+esc(t.purity)+'%');
    return '<article class="rc-tag-preview-card"><div class="rc-tag-preview-qr" id="rcPrevQr_'+idx+'">'+rcGenerateQrSvg(t.tagCode||'GL-TAG',76)+'</div><div class="rc-tag-preview-meta"><b>'+esc(t.printName||t.product||'Product')+'</b><div class="rc-tag-code-badge">'+esc(t.tagCode||'No barcode')+' · '+(t.metalType||'Gold')+'</div><span>'+fmt(t.netWeight??t.grossWeight)+' g'+purText+'</span>'+(t.size?'<small>Size: '+esc(t.size)+'</small>':'')+'<small>₹'+rateMoney(t.rate)+'/g · Total ₹'+rateMoney(t.totalAmount)+'</small>'+(t.huid?'<small>HUID '+esc(t.huid)+'</small>':'')+'</div></article>';
  }).join('')+'</div></div></section>';
  document.body.append(box);
  items.forEach((t,idx)=>{
    const el=document.getElementById('rcPrevQr_'+idx);
    if(el&&!el.querySelector('svg'))rcRenderTagQr(el,t.tagCode||'GL-TAG',76);
  });
};

window.rcPrintTagBatch=async function(items, batchOpts){
  items=items||rcTagReadRows();if(!items||!items.length)return;
  // 100% Unified Tag Print Pipeline — executes the EXACT same config, row-grouping, protocol & channel priority as Format Designer "Test 1 Row"!
  if(!batchOpts?.skipUnified && typeof window.glDispatchTagPrintItems==='function'){
    const unifiedRes = await window.glDispatchTagPrintItems(items, { isTestRow: false, fromSelectedQr: !!batchOpts?.fromSelectedQr });
    if(unifiedRes && unifiedRes.handled) return;
  }
  const dp=window.goldleafDirectPrint;
  const devPref=dp?.getDevicePrinterPref?.()||{};
  const tagCfg=dp?.getTagLabelConfig?.()||{widthMm:devPref.tagWidthMm||50,heightMm:devPref.tagHeightMm||25};
  const effRoutes=typeof window.glGetEffectiveSizeRoutes==='function'?window.glGetEffectiveSizeRoutes():(devPref.sizeRoutes||{});
  const tagRoute=effRoutes?.Tag||devPref?.sizeRoutes?.Tag||null;
  const btSt=dp?.bluetoothStatus?.()||{connected:false};

  // EXCLUSIVE PRINTER LOCK: When enabled in Settings -> Format Designer, print STRICTLY to that locked printer & format (never fallback!)
  if(tagCfg.lockToPrinter && tagCfg.lockedPrinterName){
    const lockCh = String(tagCfg.lockedPrinterChannel || tagRoute?.channel || 'bluetooth').toLowerCase();
    const lockName = String(tagCfg.lockedPrinterName);
    const lockPort = String(tagCfg.lockedPrinterPort || tagRoute?.port || '');
    if(lockCh === 'bluetooth'){
      if(typeof dp?.printTagsBluetooth !== 'function'){
        say('🔒 Tag printing is locked to "' + lockName + '" (Bluetooth), but Bluetooth engine is not ready.', { forceModal:true, tone:'danger', title:'Locked Tag Printer' });
        return;
      }
      const res = await dp.printTagsBluetooth(items, Object.assign({}, tagCfg, { printerName: lockName, port: lockPort }));
      if(res && res.ok) return;
      say('🔒 Tag printing is locked exclusively to "' + lockName + '" (Bluetooth).\n' + (res?.error || 'Turn on / connect this printer in Settings -> Format Designer.'), { forceModal:true, tone:'danger', title:'Locked Tag Printer Offline' });
      return;
    }
    if(lockCh === 'usb' || lockCh === 'lan' || lockCh === 'wifi'){
      try{
        const rows = typeof dp?.groupItemsIntoLabelRows==='function' ? dp.groupItemsIntoLabelRows(items, tagCfg) : items.map(x=>[x]);
        const res = typeof dp?.printTagRowsChannel === 'function'
          ? await dp.printTagRowsChannel(rows, tagCfg, { channel: lockCh, printerName: lockName, allowCloud: true })
          : { ok: false, error: 'Print engine not ready.' };
        if(!res || !res.ok) throw new Error(res?.error || ('Printer "' + lockName + '" did not accept print job.'));
        try{if(typeof window.glRecordActivity==='function')window.glRecordActivity('Tag Printed (' + (res.mode || lockCh.toUpperCase()) + ')', items.length + ' tag(s) -> ' + lockName);}catch(_){}
        say('✓ Printed ' + items.length + ' tag(s) via ' + (res.mode || lockCh.toUpperCase()) + ' on "' + lockName + '".', { category:'print' });
        return;
      }catch(e){
        say('🔒 Tag printing is locked exclusively to "' + lockName + '" (' + lockCh.toUpperCase() + ').\n' + (e?.message || 'Ensure printer & Goldleaf Helper are online.'), { forceModal:true, tone:'danger', title:'Locked Tag Printer Offline' });
        return;
      }
    }
  }

  const useBluetooth=(tagRoute?.channel==='bluetooth')||(devPref.channel==='bluetooth')||((btSt.connected||!!btSt.savedName)&&(!tagRoute||tagRoute.channel==='bluetooth'));
  if(useBluetooth&&typeof dp?.printTagsBluetooth==='function'){
    const res=await dp.printTagsBluetooth(items,Object.assign({},tagCfg,{printerName:tagRoute?.printerName||'',port:tagRoute?.port||''}));
    if(res&&res.ok)return;
    say(res?.error||'Bluetooth tag print failed. Check your printer in Settings -> Printer -> Bluetooth or open Tag Label Designer to verify protocol.',{forceModal:true,tone:'danger',title:'Bluetooth Tag Print'});
    return;
  }
  const routeCh = String(tagRoute?.channel || '').toLowerCase();
  if((routeCh === 'usb' || routeCh === 'lan' || routeCh === 'wifi') && typeof dp?.printTagRowsChannel === 'function'){
    try{
      const rows = typeof dp?.groupItemsIntoLabelRows==='function' ? dp.groupItemsIntoLabelRows(items, tagCfg) : items.map(x=>[x]);
      const res = await dp.printTagRowsChannel(rows, tagCfg, { channel: routeCh, printerName: tagRoute?.printerName || '', allowCloud: true });
      if(res && res.ok){
        try{if(typeof window.glRecordActivity==='function')window.glRecordActivity('Tag Printed (' + res.mode + ')', items.length + ' tag(s) -> ' + (res.printer || routeCh.toUpperCase()));}catch(_){}
        say('✓ Printed ' + items.length + ' tag(s) via ' + res.mode + ' (' + (res.printer || routeCh.toUpperCase()) + ').', { category:'print' });
        return;
      }
    }catch(_){}
  }
  const cols=Math.max(1,Math.min(3,Number(tagCfg.columns)||1));
  const colGap=cols>1?Math.max(0,Math.min(10,Number(tagCfg.columnGapMm??2)||0)):0;
  const tagW=Math.max(10,Math.min(100,Number(tagCfg.widthMm)||50));
  const tagH=Math.max(10,Math.min(100,Number(tagCfg.heightMm)||25));
  const rowW=Number((tagW*cols+colGap*(cols-1)).toFixed(1));
  const old=document.getElementById('rcTagPrintSheet');old?.remove();
  const sheet=document.createElement('div');sheet.id='rcTagPrintSheet';
  // Use exact unified 1:1 row canvas renderer (supporting Single 1-Up & Side-by-Side 2-Up/3-Up + Cloud Fonts/Lines/Zoom!)
  const useRowCanvas=typeof dp?.renderTagRowCanvas==='function'&&typeof dp?.groupItemsIntoLabelRows==='function';
  if(!useRowCanvas)sheet.className='rc-tag-legacy-grid';
  const rowsToPrint=useRowCanvas?dp.groupItemsIntoLabelRows(items,tagCfg):items.map(x=>[x]);
  const firstRes=useRowCanvas&&rowsToPrint.length?dp.renderTagRowCanvas(rowsToPrint[0],tagCfg,false):null;
  const pageW=firstRes?firstRes.totalWMm:rowW;
  const pageH=firstRes?firstRes.totalHMm:tagH;
  sheet.innerHTML='<style>@media print{@page{size:'+pageW+'mm '+pageH+'mm;margin:0!important}html,body{margin:0!important;padding:0!important;width:'+pageW+'mm!important;height:auto!important;background:#fff!important}body.goldleaf-tag-printing #rcTagPrintSheet{display:block!important;width:'+pageW+'mm!important;margin:0!important;padding:0!important;border:0!important;gap:0!important}body.goldleaf-tag-printing .rc-tag-print-item{display:block!important;width:'+pageW+'mm!important;height:'+pageH+'mm!important;min-height:0!important;max-height:'+pageH+'mm!important;margin:0!important;padding:0!important;border:0!important;border-radius:0!important;overflow:hidden!important;box-sizing:border-box!important;page-break-after:always;break-after:page;page-break-inside:avoid;break-inside:avoid}body.goldleaf-tag-printing .rc-tag-print-item:last-child{page-break-after:auto;break-after:auto}body.goldleaf-tag-printing .rc-tag-print-img{display:block!important;width:'+pageW+'mm!important;height:'+pageH+'mm!important;margin:0!important;padding:0!important;object-fit:fill!important}}</style>'
    +(useRowCanvas
      ? rowsToPrint.map((rowItems,rIdx)=>{
          const rendered=rIdx===0&&firstRes?firstRes:dp.renderTagRowCanvas(rowItems,tagCfg,false);
          const pngUrl=rendered.canvas.toDataURL('image/png');
          return '<article class="rc-tag-print-item" data-tag="'+esc(rowItems.map(z=>z?.tagCode||'').join(','))+'"><img class="rc-tag-print-img" src="'+pngUrl+'" alt="Tag Row '+(rIdx+1)+'"></article>';
        }).join('')
      : items.map((t,idx)=>{
          const isSil=(t.metalType==='Silver')||String(t.product||'').toLowerCase().includes('silver');
          const purSpan=isSil?'':(' '+n(t.purity)+'%');
          return '<article class="rc-tag-print-item" data-tag="'+esc(t.tagCode||'')+'"><div class="rc-tag-print-head"><span class="rc-tag-brand">'+esc(goldleafContext?.shop_name||'GOLDLEAF')+'</span><span class="rc-tag-code-text">'+esc(t.tagCode||'')+'</span></div><div class="rc-tag-print-main"><div class="rc-tag-qr-box" id="rcPrintQr_'+idx+'">'+rcGenerateQrSvg(t.tagCode||'GL-TAG',66)+'</div><div class="rc-tag-details"><b class="rc-tag-name">'+esc(t.printName||t.product||'Jewellery')+'</b><div class="rc-tag-meta-line"><span>'+esc(t.metalType||'Gold')+purSpan+'</span>'+(t.size?'<span>Sz: '+esc(t.size)+'</span>':'')+'</div><div class="rc-tag-weight-line"><span>GW: '+fmt(t.grossWeight)+'g</span><span>NW: '+fmt(t.netWeight??t.grossWeight)+'g</span></div>'+(n(t.rate)>0?'<div class="rc-tag-price-line">₹'+rateMoney(t.rate)+'/g</div>':'')+(t.huid?'<div class="rc-tag-huid-line">HUID: '+esc(t.huid)+'</div>':'')+'</div></div></article>';
        }).join(''));
  document.body.append(sheet);

  if(!useRowCanvas){
    items.forEach((t,idx)=>{
      const el=document.getElementById('rcPrintQr_'+idx);
      if(el&&!el.querySelector('svg'))rcRenderTagQr(el,t.tagCode||'GL-TAG',66);
    });
  }

  try{if(typeof window.glRecordActivity==='function')window.glRecordActivity('Tag Printed',items.length+' tag(s) · '+rowsToPrint.length+' row(s) · '+pageW+'×'+pageH+'mm'+(cols>1?' ('+cols+'-Up)':''));}catch(_){}
  document.body.classList.add('goldleaf-tag-printing');
  const onAfterPrint=()=>{
    document.body.classList.remove('goldleaf-tag-printing');
    window.removeEventListener('afterprint',onAfterPrint);
  };
  window.addEventListener('afterprint',onAfterPrint,{once:true});
  setTimeout(()=>{window.print()},120);
};

window.rcPrintOneTag=function(id){const t=rcDocs('retail-tagging').find(z=>z.id===id);if(t)rcPrintTagBatch([t])};

window.rcSetTagRowCount=async function(input){
  const target=Math.max(1,Math.min(500,Math.floor(n(input.value)||1))),current=document.querySelectorAll('#rcTagRows .rc-tag-row').length;
  if(target<current&&!(await glModalConfirm('Remove the last '+(current-target)+' unsaved tag row(s)?'))){input.value=current;return}
  if(target<current){
    document.querySelectorAll('#rcTagRows .rc-tag-row').forEach((r,i)=>{if(i>=target)r.remove()});
    document.querySelectorAll('#rcTagRows .rc-tag-row>header b').forEach((b,i)=>b.textContent='Tag item '+(i+1));
  }else while(document.querySelectorAll('#rcTagRows .rc-tag-row').length<target)rcAddTagRow();
  input.value=target;
};

// Expand the product master to capture catalog identity and stock/sale defaults for tags.
function rcProductsView(){const list=rcDocs('retail-product'),x=list.find(p=>p.id===rcProductEdit);return '<section class="panel"><div class="rc-section-title"><div><h2>'+(x?'Edit retail product':'Retail product master')+'</h2><p class="muted">Catalog details and defaults flow into Product Tagging, sales and quotations.</p></div><span>'+list.length+' products</span></div><form class="rc-grid rc-master-form" onsubmit="rcSaveProduct(event)"><input type="hidden" name="id" value="'+esc(x?.id||'')+'"><label>Product code / SKU<input name="productCode" value="'+esc(x?.productCode||'')+'"></label><label>Product group *<input name="group" required value="'+esc(x?.group||'')+'" placeholder="Gold, Silver"></label><label>Category<input name="category" value="'+esc(x?.category||'')+'" placeholder="Ring, chain, bangle"></label><label>Product name *<input name="name" required maxlength="100" value="'+esc(x?.name||'')+'"></label><label>Print name<input name="printName" value="'+esc(x?.printName||'')+'"></label><label>Metal<select name="metalType">'+rcTagSelect([['Gold','Gold'],['Silver','Silver'],['Diamond','Diamond'],['Platinum','Platinum'],['Other','Other']],x?.metalType||'Gold')+'</select></label><label>Base unit<select name="unit">'+rcTagSelect([['piece','Piece'],['gram','Gram'],['pair','Pair'],['set','Set']],x?.unit||'piece')+'</select></label><label>Purity · %<input name="purity" type="number" min="1" max="100" step=".01" value="'+(x?.purity||92)+'"></label><label>HSN / SAC<input name="hsn" value="'+esc(x?.hsn||'')+'"></label><label>Product size<input name="size" value="'+esc(x?.size||'')+'"></label><label>HUID default<input name="huid" value="'+esc(x?.huid||'')+'"></label><label>Wastage type<select name="wastageMode">'+rcTagSelect([['percent','Percentage (%)'],['grams','Weight (g)']],x?.wastageMode||'percent')+'</select></label><label>Wastage value<input name="wastage" type="number" min="0" step=".001" value="'+(x?.wastage||0)+'"></label><label>Making charge type<select name="makingMode">'+rcTagSelect([['fixed','Fixed amount'],['piece','Per piece'],['gram','Per gram'],['percent','Percentage'],['percent-gram','% per gram']],x?.makingMode||'piece')+'</select></label><label>Making charge value<input name="makingRate" type="number" min="0" step=".01" value="'+(x?.makingRate||0)+'"></label><label>Stone type<select name="stoneType">'+rcTagSelect([['none','None'],['diamond','Diamond'],['stone','Stone'],['other','Other']],x?.stoneType||'none')+'</select></label><label>Stone / diamond pieces<input name="stonePieces" type="number" min="0" step="1" value="'+(x?.stonePieces||0)+'"></label><label>Stone / diamond carat<input name="stoneCarat" type="number" min="0" step=".001" value="'+(x?.stoneCarat||0)+'"></label><label>Diamond certificate / CC · ₹<input name="stoneCharge" type="number" min="0" step=".01" value="'+(x?.stoneCharge||0)+'"></label><label>Default ornament purity<input name="ornamentPurity" type="number" min="0" max="100" step=".01" value="'+(x?.ornamentPurity||'')+'"></label><label>Opening stock · pcs<input name="openingPieces" type="number" min="0" step="1" value="'+(x?.openingPieces||0)+'"></label><label>Opening gross · g<input name="openingGross" type="number" min="0" step=".001" value="'+(x?.openingGross||0)+'"></label><label>Opening net · g<input name="openingNet" type="number" min="0" step=".001" value="'+(x?.openingNet||0)+'"></label><label class="rc-check"><input name="isEcommerce" type="checkbox" '+(x?.isEcommerce?'checked':'')+'> Available for e-commerce</label><label class="rc-wide">Description / remarks<input name="description" value="'+esc(x?.description||'')+'"></label><div class="rc-actions rc-wide"><button class="primary">'+(x?'Update product':'Add product')+'</button><button type="button" onclick="rcProductEdit=\'\';render()">Clear</button></div></form></section><section class="panel"><h2>Products · '+list.length+'</h2>'+(list.length?table(['Code','Group','Category','Product','Metal','Unit','Purity','Wastage','MC type','Making','Stock pcs','Stock gross g','Stock net g','HUID','Stone','HSN',''],list.map(p=>[esc(p.productCode||'—'),esc(p.group||'—'),esc(p.category||'—'),esc(p.name),esc(p.metalType||'Gold'),esc(p.unit||'piece'),n(p.purity)+'%',(p.wastageMode==='grams'?'g':'%')+' '+n(p.wastage),esc(p.makingMode||'piece'),rateMoney(p.makingRate),n(p.openingPieces),fmt(p.openingGross),fmt(p.openingNet),esc(p.huid||'—'),esc(p.stoneType||'none'),esc(p.hsn||'—'),'<button type="button" onclick="rcEditProduct(\''+esc(p.id)+'\')">Edit</button>'])):'<p class="muted">Add the first retail product above.</p>')+'</section>'}
window.rcSaveProduct=async function(e){e.preventDefault();const f=e.target,d=Object.fromEntries(new FormData(f)),name=String(d.name||'').trim(),purity=n(d.purity);if(!name||!d.group||purity<1||purity>100)return say('Enter a product group, product name and purity from 1 to 100%.');if(d.productCode&&rcDocs('retail-product').some(p=>p.id!==d.id&&String(p.productCode||'').toLowerCase()===d.productCode.trim().toLowerCase()))return say('That product code already exists.');if(d.id&&!(await glModalConfirm('Save changes to this product?')))return;const old=rcDocs('retail-product').find(p=>p.id===d.id),p={...(old||{}),id:d.id||crypto.randomUUID(),kind:'retail-product',accountType:'customer',productCode:String(d.productCode||'').trim(),group:String(d.group||'').trim(),category:String(d.category||'').trim(),name,printName:String(d.printName||'').trim(),metalType:d.metalType||'Gold',unit:d.unit||'piece',purity,wastage:n(d.wastage),wastageMode:d.wastageMode==='grams'?'grams':'percent',makingRate:n(d.makingRate),makingMode:d.makingMode||'piece',hsn:String(d.hsn||'').trim(),size:String(d.size||'').trim(),huid:String(d.huid||'').trim(),stoneType:d.stoneType||'none',stonePieces:n(d.stonePieces),stoneCarat:n(d.stoneCarat),stoneCharge:n(d.stoneCharge),ornamentPurity:n(d.ornamentPurity),openingPieces:n(d.openingPieces),openingGross:n(d.openingGross),openingNet:n(d.openingNet),isEcommerce:f.elements.isEcommerce.checked,description:String(d.description||'').trim(),createdAt:old?.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString()},i=db.retailDocuments.findIndex(z=>z.id===p.id);if(i<0)db.retailDocuments.push(p);else db.retailDocuments[i]=p;rcProductEdit='';const pending=save();render();rcSaveStatus(pending,'Retail product')};
window.rcEditTag=async function(id){const tag=rcDocs('retail-tagging').find(t=>t.id===id);if(tag&&(tag.supplierReturnId||tag.supplierPartialReturnId))return say('Cancel the supplier return before editing this tag.');if(id&&typeof window.glRequireOtp==='function'&&!(await window.glRequireOtp('otpTagEdit','Tag Edit','Tag '+(tag?.tagCode||id),{cacheKey:'tag:'+id,markCache:true})))return;rcTagEdit=id;if(window.rvToggleTagCreate)window.rvToggleTagCreate(true,true);render();};window.rcSaveTag=async function(e,printAfter=false){e.preventDefault();const f=e.target.closest('form'),d=Object.fromEntries(new FormData(f)),code=String(d.tagCode||'').trim(),product=String(d.product||'').trim(),purity=n(d.purity),gross=rbGrams(n(d.grossWeight)),less=rbGrams(n(d.lessWeight)),net=rbGrams(n(d.netWeight||Math.max(0,gross-less)));if(!code||!product||gross<=0||net<0||purity<1||purity>100)return say('Enter tag, product, positive gross weight, net weight and purity from 1 to 100%.');if(rcDocs('retail-tagging').some(t=>t.id!==d.id&&String(t.tagCode).toLowerCase()===code.toLowerCase()))return say('That tag / barcode already exists.');if(d.id&&!(await glModalConfirm('Save changes to this tag?')))return;if(d.id&&typeof window.glRequireOtp==='function'&&!(await window.glRequireOtp('otpTagEdit','Tag Edit','Tag '+code,{cacheKey:'tag:'+d.id,consumeCache:true})))return;const old=rcDocs('retail-tagging').find(t=>t.id===d.id),remInfo=(old&&typeof window.rvTagRemaining==='function')?window.rvTagRemaining(old,''):null,soldPcs=remInfo?n(remInfo.soldPieces):0,soldGrs=remInfo?n(remInfo.soldGross):0,soldNet=remInfo?n(remInfo.soldNet):0,pcs=n(d.pieces)||1,effTotal=rcCalcTagTotal({netWeight:net,rate:n(d.rate),wastage:n(d.wastage),wastageMode:d.wastageMode==='grams'?'grams':'percent',makingRate:n(d.makingRate),makingMode:['fixed','piece','gram','percent'].includes(d.makingMode)?d.makingMode:'fixed',pieces:pcs,stoneCharge:n(d.stoneCharge)}),now=new Date().toISOString(),tag={...(old||{}),id:d.id||crypto.randomUUID(),kind:'retail-tagging',type:'retail-tagging',accountType:'customer',tagCode:code,tagDate:d.tagDate,entryMode:d.entryMode==='item'?'item':'gram',lotEntry:String(d.lotEntry||'').trim(),group:String(d.group||'').trim(),product,printName:String(d.printName||'').trim(),pieces:pcs,grossWeight:gross,netWeight:net,lessWeight:less,origPieces:soldPcs+pcs,origGrossWeight:rbGrams(soldGrs+gross),origLessWeight:less,origNetWeight:rbGrams(soldNet+net),purity,wastage:n(d.wastage),wastageMode:d.wastageMode==='grams'?'grams':'percent',makingMode:['fixed','piece','gram','percent'].includes(d.makingMode)?d.makingMode:'fixed',makingRate:n(d.makingRate),rate:n(d.rate),totalAmount:effTotal,huid:String(d.huid||'').trim(),ornamentPurity:n(d.ornamentPurity),size:String(d.size||'').trim(),stoneType:d.stoneType||'none',stonePieces:n(d.stonePieces),stoneCarat:n(d.stoneCarat),stoneCharge:n(d.stoneCharge),reference1:String(d.reference1||'').trim(),reference2:String(d.reference2||'').trim(),status:d.status||'In stock',location:String(d.location||'').trim(),remarks:String(d.remarks||'').trim(),createdAt:old?.createdAt||now,updatedAt:now};const i=db.retailDocuments.findIndex(t=>t.id===tag.id);if(i<0)db.retailDocuments.push(tag);else db.retailDocuments[i]=tag;rcTagEdit='';if(d.id&&typeof window.rvToggleTagCreate==='function')window.rvToggleTagCreate(false,true);const cloudSave=save();render();rcSaveStatus(cloudSave,'Retail tag');if(printAfter)rcPrintTagBatch([tag]);};
const RC_SCHEMES=['Digi Gold','Digi Silver','Fixed','Flexi','One Time Investment','Fixed Interest','Custom'];
let rcAppRequests=[],rcAppReqLoaded=false;
function rcGetDemoAppRequests(){
  try{const arr=JSON.parse(localStorage.getItem('sri-renuga-demo-requests')||'[]');return Array.isArray(arr)?arr:[];}catch{return[];}
}
window.rcRefreshAppRequests=async function(announce=false){
  if(session?.user?.id==='demo-shop-1'&&session?.access_token==='demo'){
    rcAppRequests=rcGetDemoAppRequests();rcAppReqLoaded=true;render();if(announce)say('Refreshed Customer App requests ('+rcAppRequests.length+').');return;
  }
  try{
    if(typeof client!=='undefined'&&client){
      const {data,error}=await client.rpc('goldleaf_sri_renuga_staff_requests',{p_action:'list'});
      if(!error&&data?.requests){rcAppRequests=data.requests;rcAppReqLoaded=true;render();if(announce)say('Loaded '+rcAppRequests.length+' Customer App request(s).');return;}
    }
  }catch(_){}
  rcAppReqLoaded=true;render();
};
window.rcDecideAppRequest=async function(reqId,decision){
  const isDemo=session?.user?.id==='demo-shop-1'&&session?.access_token==='demo';
  const list=isDemo?rcGetDemoAppRequests():rcAppRequests;
  const req=list.find(r=>String(r.id)===String(reqId));
  if(!req)return say('Request not found.');
  if(decision==='Approved'){
    const cust=(db.customers||[]).find(c=>c.id===req.customerId)||db.customers?.[0];
    const maps=rcDocs('retail-chit-mapping'),types=rcDocs('retail-chit-type');
    if(req.requestType==='payment'){
      const map=maps.find(m=>m.id===req.mappingId||String(m.chitNumber||'').toLowerCase()===String(req.chitNumber||'').toLowerCase())||maps[0];
      if(!map)return say('No matching chit passbook found to post this payment.');
      const t=types.find(z=>z.id===map.typeId);
      const s=rcChitSummary(map.id);
      const rate=n(req.boardRate)||n(db?.rates?.gold22)||0;
      const amt=n(req.amount);
      const wt=n(req.estimatedWeight)||(rate>0?Number((amt/rate).toFixed(3)):0);
      const entry={
        id:crypto.randomUUID(),kind:'retail-chit-entry',accountType:'customer',
        customerId:map.customerId,mappingId:map.id,when:new Date().toISOString().slice(0,10),
        entryType:'Instalment',installmentNo:(s?.duesPaid||0)+1,amount:amt,
        goldRate:(t?.mode==='Amount')?0:rate,metalWeight:(t?.mode==='Amount')?0:wt,
        method:req.paymentMethod||'UPI',collectionType:'Customer App',drawerLedger:'Shop UPI QR',
        reference:req.utrReference||'App Request',remarks:'Approved from Customer App'+(req.notes?' · '+req.notes:''),
        createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()
      };
      db.retailDocuments.push(entry);
    }else if(req.requestType==='join'){
      const t=types.find(z=>z.id===req.schemeTypeId||String(z.name||'').toLowerCase()===String(req.schemeName||'').toLowerCase())||types[0];
      const prefix=(t?.chitPrefix||t?.chitCode||'APP').replace(/[^A-Za-z0-9-]/g,'');
      const nextNum=maps.filter(m=>m.typeId===t?.id).length+1;
      const start=new Date().toISOString().slice(0,10);
      const mat=new Date(Date.now()+Math.max(30,n(t?.durationDays)||330)*86400000).toISOString().slice(0,10);
      const mapRow={
        id:crypto.randomUUID(),kind:'retail-chit-mapping',accountType:'customer',
        customerId:cust?.id||'',groupId:rcDocs('retail-chit-group')[0]?.id||'',typeId:t?.id||'',
        chitNumber:prefix+'-'+String(nextNum).padStart(4,'0'),joinName:req.customerName||cust?.name||'',
        startDate:start,maturityDate:mat,installmentAmount:n(req.amount)||n(t?.installmentAmount)||0,
        totalDues:n(t?.installments)||11,nomineeName:req.nomineeName||'',status:'Active',
        isSmsEnabled:true,isShownCustomerApp:true,notes:'Joined via Customer App'+(req.notes?' · '+req.notes:''),
        createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()
      };
      db.retailDocuments.push(mapRow);
    }
    save();
  }
  if(isDemo){
    req.status=decision;
    try{localStorage.setItem('sri-renuga-demo-requests',JSON.stringify(list));}catch{}
    rcAppRequests=list;
  }else if(typeof client!=='undefined'&&client){
    try{
      const {data}=await client.rpc('goldleaf_sri_renuga_staff_requests',{p_action:'decide',p_request_id:reqId,p_status:decision});
      if(data?.requests)rcAppRequests=data.requests;
    }catch(_){}
  }
  render();
  say(decision==='Approved'?'✓ Customer App request approved and posted into Chit!':'Customer App request rejected.');
};
function rcChitNav(){
  const pending=(session?.user?.id==='demo-shop-1'?rcGetDemoAppRequests():rcAppRequests).filter(r=>r.status==='Pending').length;
  return '<nav class="rc-subtabs" aria-label="Retail chit sections">'+['Group','Type','Mapping','Entry','App Requests'].map(x=>'<button type="button" class="'+(x===rcChitTab?'active':'')+'" onclick="rcChitOpen(\''+x+'\')">'+x+(x==='App Requests'&&pending?' ('+pending+')':'')+'</button>').join('')+'</nav>';
}
window.rcChitOpen=function(tab){if(!rbCanLeave())return;rcChitTab=tab;rcChitEdit='';if(tab==='App Requests'){rcRefreshAppRequests(false);return;}render()};let rcChitEdit='',rcChitSearch='',rcChitStatusFilter='All';
window.rcDeleteChitDoc=async function(id,label='record'){
  const row=(db.retailDocuments||[]).find(x=>x&&x.id===id);
  if(!row)return;
  if(!(await glModalConfirm('Delete this chit '+label+'? This cannot be undone.')))return;
  if(typeof window.glRequireOtp==='function'&&!(await window.glRequireOtp('otpChitEntryEdit','Chit Delete','Delete chit '+label)))return;
  if(!Array.isArray(db.deletedRetailDocumentIds))db.deletedRetailDocumentIds=[];
  if(!db.deletedRetailDocumentIds.includes(String(id)))db.deletedRetailDocumentIds.push(String(id));
  db.retailDocuments=(db.retailDocuments||[]).filter(x=>x&&x.id!==id);
  if(rcChitEdit===id)rcChitEdit='';
  const cloudSave=save();
  render();
  rcSaveStatus(cloudSave,'Chit '+label+' deleted');
};
window.rcPrintChitPassbook=function(mappingId){
  const m=rcDocs('retail-chit-mapping').find(x=>x.id===mappingId);
  if(!m)return say('Chit passbook not found.');
  const t=rcDocs('retail-chit-type').find(x=>x.id===m.typeId);
  const s=rcChitSummary(m.id);
  const entries=rcDocs('retail-chit-entry').filter(p=>p.mappingId===m.id).sort((a,b)=>String(a.when||'').localeCompare(String(b.when||'')));
  const heads=['Due #','Date','Type','Method','Rate ₹/g','Metal g','Amount ₹'];
  const rows=entries.map(p=>[String(p.installmentNo||'—'),pdfDateText(p.when),p.entryType||'Instalment',p.method||'Cash',p.goldRate?rateMoney(p.goldRate):'—',fmt(p.metalWeight||0)+' g',rateMoney(p.amount)]);
  const totals=[
    ['Scheme / Plan',(t?.name||'—')+' ('+(m.status||'Active')+')'],
    ['Total Dues Paid',String(s?.duesPaid||0)+' / '+String(s?.totalDues||m.totalDues||0)],
    ['Accumulated Metal',fmt(s?.metalWeight||0)+' g'],
    ['Total Deposited',rateMoney(s?.paid||0),true]
  ];
  pdfPrintModel({kind:'ledger',retail:true,title:'CHIT PASSBOOK STATEMENT',entityLabel:'Customer',entityName:accountName(m.customerId,'customer'),entityDetails:'Passbook: '+(m.chitNumber||'')+' · Joined: '+(m.startDate||'—'),reference:m.chitNumber,date:new Date().toISOString().slice(0,10),heads,rows:rows.length?rows:[['—','—','No entries yet','—','—','0.000 g','₹ 0.00']],totals},'retail');
};
window.rcFilterChitList=function(q){
  rcChitSearch=String(q||'');
  const term=rcChitSearch.trim().toLowerCase();
  document.querySelectorAll('#rcChitListPanel tbody tr').forEach(tr=>{
    if(tr.textContent.startsWith('NET ·'))return;
    tr.style.display=!term||tr.textContent.toLowerCase().includes(term)?'':'none';
  });
};
function rcDigitalCustomerTerms(plan={}){
  const value=(key,fallback)=>esc(plan[key]??fallback);
  const number=(label,key,fallback,step,min)=>'<label>'+label+'<input name="'+key+'" type="number" min="'+min+'" step="'+step+'" value="'+value(key,fallback)+'"></label>';
  return '<fieldset class="rc-grid"><legend>Digital savings · customer app options</legend>'
    +number('Amount step ₹','appAmountStep',100,'.01','.01')
    +number('Weight step g','appWeightStep',0.1,'.001','.001')
    +number('Payments per day (0 = unlimited)','appPaymentsPerDay',0,'1','0')
    +'<label>Quick amount choices ₹<input name="appQuickAmounts" value="'+value('appQuickAmounts','50,100,200,500,1000')+'" placeholder="50,100,200"></label>'
    +'<label>Quick weight choices g<input name="appQuickWeights" value="'+value('appQuickWeights','1,2,3,5,10')+'" placeholder="1,2,3"></label>'
    +'<label class="rc-check"><input name="appAllowAmountAdjustment" type="checkbox" '+(plan.appAllowAmountAdjustment!==false?'checked':'')+'> Allow amount adjustment</label>'
    +'<label class="rc-check"><input name="appAllowManualAmount" type="checkbox" '+(plan.appAllowManualAmount?'checked':'')+'> Allow customers to type an amount</label>'
    +'<small>Saved with the scheme for use when customer app payments are enabled.</small></fieldset>';
}
function rcDigitalQuickChoices(value,places){
  if(!String(value||'').trim())return '';
  const values=String(value).split(',').map(part=>part.trim());
  const format=new RegExp('^[0-9]+(?:\\.[0-9]{1,'+places+'})?$');
  if(values.length>30||values.some(part=>!format.test(part)||Number(part)<=0||Number(part)>1000000))return null;
  return [...new Set(values.map(Number))].join(',');
}
window.rcChitLedgerOptions=function(selected=''){
  const ledgers=(db.retailDocuments||[]).filter(r=>r&&(r.type==='retail-ledger'||r.kind==='retail-ledger')&&!r.disabled&&['Cash-in-Hand','Bank Accounts','Cash','Bank'].includes(r.parentGroup));
  const names=[...new Set([...ledgers.map(l=>l.name),'Main Cash Drawer','Bank Current A/c','Shop UPI QR','Petty Cash Drawer'].filter(Boolean))];
  return rbOptions(names,selected||names[0]||'Main Cash Drawer');
};
window.rcChitCalcMaturity=function(form){
  if(!form)return;
  const t=rcDocs('retail-chit-type').find(z=>z.id===form.elements.typeId?.value);
  const start=form.elements.startDate?.value;
  if(!t||!start)return;
  const d=new Date(start+'T00:00:00');
  if(Number.isNaN(d.getTime()))return;
  const days=n(t.durationDays);
  if(days>0){d.setDate(d.getDate()+days);}
  else{
    const inst=n(t.installments)||11;
    if(t.frequency==='Daily')d.setDate(d.getDate()+inst);
    else if(t.frequency==='Weekly')d.setDate(d.getDate()+inst*7);
    else d.setMonth(d.getMonth()+inst);
  }
  if(form.elements.maturityDate)form.elements.maturityDate.value=d.toISOString().slice(0,10);
};
window.rcChitTypeChanged=function(sel){
  const form=sel?.form,t=rcDocs('retail-chit-type').find(z=>z.id===sel?.value);
  if(!form||!t)return;
  if(form.elements.installmentAmount&&(!n(form.elements.installmentAmount.value)||form.elements.installmentAmount.value==='0')&&n(t.installmentAmount)>0){
    form.elements.installmentAmount.value=n(t.installmentAmount);
  }
  if(form.elements.totalDues&&n(t.installments)>0)form.elements.totalDues.value=n(t.installments);
  if(form.elements.chitNumber&&!form.elements.chitNumber.value.trim()){
    const prefix=(t.chitCode||t.name.replace(/[^A-Za-z0-9]/g,'').slice(0,4)||'CHIT').toUpperCase();
    const count=rcDocs('retail-chit-mapping').filter(m=>m.typeId===t.id).length+1;
    form.elements.chitNumber.value=prefix+'-'+String(count).padStart(4,'0');
  }
  window.rcChitCalcMaturity(form);
};
window.rcChitCollectDue=function(mappingId){
  const m=rcDocs('retail-chit-mapping').find(x=>x.id===mappingId);
  if(!m)return;
  rcChitTab='Entry';rcChitEdit='';render();
  setTimeout(()=>{
    const cust=document.querySelector('select[name="customerId"]');
    const map=document.getElementById('rcEntryMapping');
    if(cust){cust.value=m.customerId;rcEntryCustomer(m.customerId);}
    if(map){map.value=m.id;rcEntryPlan(m.id);}
    document.getElementById('rcEntryAmount')?.focus();
  },20);
};
window.rcShareChitWhatsApp=async function(mappingId){
  if (typeof window.glCanAccessWhatsApp === 'function' && !window.glCanAccessWhatsApp()) {
    return say('🔒 WhatsApp Module is not enabled for this shop. Contact Super Admin.');
  }
  const m=rcDocs('retail-chit-mapping').find(x=>x.id===mappingId);
  if(!m)return say('Chit passbook not found.');
  const c=account(m.customerId,'customer'),t=rcDocs('retail-chit-type').find(z=>z.id===m.typeId),s=rcChitSummary(m.id);
  const raw=String(c?.whatsapp||c?.phone||c?.mobile||'').replace(/\D/g,'');
  const phone=raw.length===10?'91'+raw:raw;
  if(!/^\d{11,15}$/.test(phone))return say('Add a valid mobile or WhatsApp number to this customer first.');
  const shop=db.shopName||goldleafContext?.shop_name||'Goldleaf Jewellery';
  const appCfg = typeof window.rgaGetAppConfig === 'function' ? (window.rgaGetAppConfig() || {}) : {};
  const msg = (String(appCfg.waTplChit || '').trim() && typeof window.glFormatWaTemplate === 'function')
    ? window.glFormatWaTemplate('chit', {
        shop,
        customer: c?.name || 'Customer',
        phone: raw,
        docNo: m.chitNumber || '',
        scheme: t?.name || 'Standard',
        paid: (s?.duesPaid || 0) + '/' + (s?.totalDues || m.totalDues || 0) + ' dues',
        total: rateMoney(s?.paid || 0),
        netWeight: fmt(s?.metalWeight || 0) + 'g'
      })
    : ['*'+shop.toUpperCase()+' · CHIT PASSBOOK UPDATE*','Customer: '+(c?.name||''),'Passbook No: '+m.chitNumber,'Scheme: '+(t?.name||'Standard'),'Dues Paid: '+(s?.duesPaid||0)+' / '+(s?.totalDues||m.totalDues||0),'Total Deposited: '+rateMoney(s?.paid||0),...(s?.metalWeight>0?['Accumulated Metal: '+fmt(s.metalWeight)+' g']:[]),'Status: '+(m.status||'Active'),'Thank you!'].join('\n');
  if (typeof window.glSendWhatsAppMessage === 'function') {
    window.glSendWhatsAppMessage({ phone, text: msg, shopName: shop });
  } else {
    window.glOpenSingleWhatsappTab?window.glOpenSingleWhatsappTab('https://web.whatsapp.com/send?phone='+phone+'&text='+encodeURIComponent(msg),phone,msg):window.open('https://web.whatsapp.com/send?phone='+phone+'&text='+encodeURIComponent(msg),'gl_whatsapp_web');
  }
};
window.rcShareChitEntryWhatsApp=async function(entryId){
  if (typeof window.glCanAccessWhatsApp === 'function' && !window.glCanAccessWhatsApp()) {
    return say('🔒 WhatsApp Module is not enabled for this shop. Contact Super Admin.');
  }
  const p=rcDocs('retail-chit-entry').find(x=>x.id===entryId);
  if(!p)return;
  const m=rcDocs('retail-chit-mapping').find(z=>z.id===p.mappingId),c=account(p.customerId,'customer'),s=m?rcChitSummary(m.id):null;
  const raw=String(c?.whatsapp||c?.phone||c?.mobile||'').replace(/\D/g,'');
  const phone=raw.length===10?'91'+raw:raw;
  if(!/^\d{11,15}$/.test(phone))return say('Add a valid mobile or WhatsApp number to this customer first.');
  const shop=db.shopName||goldleafContext?.shop_name||'Goldleaf Jewellery';
  const appCfg = typeof window.rgaGetAppConfig === 'function' ? (window.rgaGetAppConfig() || {}) : {};
  const msg = (String(appCfg.waTplChit || '').trim() && typeof window.glFormatWaTemplate === 'function')
    ? window.glFormatWaTemplate('chit', {
        shop,
        customer: c?.name || 'Customer',
        phone: raw,
        docNo: (m?.chitNumber || '—') + ' #' + p.installmentNo,
        date: pdfDateText(p.when),
        scheme: p.method || 'Cash',
        paid: rateMoney(p.amount),
        total: rateMoney(s?.paid || p.amount || 0),
        netWeight: fmt(s?.metalWeight || p.metalWeight || 0) + 'g'
      })
    : ['*'+shop.toUpperCase()+' · CHIT RECEIPT*','Customer: '+(c?.name||''),'Passbook: '+(m?.chitNumber||'—')+' · Due #'+p.installmentNo,'Date: '+pdfDateText(p.when),'Amount Received: '+rateMoney(p.amount)+' ('+(p.method||'Cash')+')',...(n(p.metalWeight)>0?['Credited Metal: '+fmt(p.metalWeight)+' g @ '+rateMoney(p.goldRate)+'/g']:[]),...(s?['Total Deposited: '+rateMoney(s.paid)+(s.metalWeight>0?' · '+fmt(s.metalWeight)+' g':'')]:[]),'Thank you!'].join('\n');
  if (typeof window.glSendWhatsAppMessage === 'function') {
    window.glSendWhatsAppMessage({ phone, text: msg, shopName: shop });
  } else {
    window.glOpenSingleWhatsappTab?window.glOpenSingleWhatsappTab('https://web.whatsapp.com/send?phone='+phone+'&text='+encodeURIComponent(msg),phone,msg):window.open('https://web.whatsapp.com/send?phone='+phone+'&text='+encodeURIComponent(msg),'gl_whatsapp_web');
  }
};
window.rcExportChitCsv=function(){
  const tab=rcChitTab,q=v=>'"'+String(v??'').replaceAll('"','""')+'"';
  let cols=[],rows=[];
  if(tab==='Group'){
    cols=['Seq','Group','Code','Start','End','Member Limit','Status','Notes'];
    rows=rcDocs('retail-chit-group').map(r=>[r.orderPosition||'',r.name,r.groupCode||'',r.startDate||'',r.endDate||'',r.memberLimit||'',r.status||'Active',r.notes||'']);
  }else if(tab==='Type'){
    cols=['Type','Code','Scheme','Frequency','Mode','Metal','Instalment ₹','Dues','Duration Days','Bonus %','Wastage Benefit %','MC Benefit'];
    rows=rcDocs('retail-chit-type').map(r=>[r.name,r.chitCode||'',r.scheme||'',r.frequency||'',r.mode||'',r.ornamentType||'',n(r.installmentAmount),n(r.installments),n(r.durationDays),n(r.benefitPercent),n(r.wastageBenefitPercent),n(r.mcBenefitRate)]);
  }else if(tab==='Mapping'){
    const groups=rcDocs('retail-chit-group'),types=rcDocs('retail-chit-type');
    cols=['Passbook No','Customer','Group','Type','Join Date','Maturity Date','Instalment ₹','Dues Paid','Total Dues','Total Paid ₹','Accumulated Metal g','Nominee','Status'];
    rows=rcDocs('retail-chit-mapping').map(r=>{const s=rcChitSummary(r.id);return [r.chitNumber,accountName(r.customerId,'customer'),groups.find(g=>g.id===r.groupId)?.name||'',types.find(t=>t.id===r.typeId)?.name||'',r.startDate||'',r.maturityDate||'',n(r.installmentAmount),s?.duesPaid||0,s?.totalDues||n(r.totalDues),n(s?.paid),fmt(s?.metalWeight||0),r.nomineeName||'',r.status||'Active'];});
  }else{
    const maps=rcDocs('retail-chit-mapping');
    cols=['Date','Customer','Passbook','Entry Type','Due No','Amount ₹','Rate ₹/g','Metal g','Method','Ledger','Reference','Remarks'];
    rows=rcDocs('retail-chit-entry').map(p=>[p.when||'',accountName(p.customerId,'customer'),maps.find(m=>m.id===p.mappingId)?.chitNumber||'',p.entryType||'Instalment',p.installmentNo,n(p.amount),n(p.goldRate),fmt(p.metalWeight||0),p.method||'',p.drawerLedger||'',p.reference||'',p.remarks||'']);
  }
  const csv=[cols,...rows].map(r=>r.map(q).join(',')).join('\r\n');
  const url=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download='goldleaf-chit-'+tab.toLowerCase()+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
function rcChitView(){
 if(rcChitTab==='App Requests'){
  const isDemo=session?.user?.id==='demo-shop-1'&&session?.access_token==='demo';
  const reqs=isDemo?rcGetDemoAppRequests():rcAppRequests;
  if(!rcAppReqLoaded&&!isDemo){rcAppReqLoaded=true;setTimeout(()=>rcRefreshAppRequests(false),50);}
  const reqRows=reqs.map(r=>[
    esc((r.createdAt||'').slice(0,16).replace('T',' ')),
    '<b>'+esc(r.requestType==='join'?'Join New Plan':'Payment')+'</b>',
    esc(r.customerName||r.customerEmail||'Linked Customer'),
    esc(r.schemeName||r.chitNumber||'—')+(r.metal?' · '+esc(r.metal):''),
    '<b>'+rateMoney(r.amount)+'</b>',
    n(r.estimatedWeight)>0?fmt(r.estimatedWeight)+' g':'—',
    esc(r.utrReference||r.nomineeName||'—')+(r.notes?' <small class="muted">· '+esc(r.notes)+'</small>':''),
    '<span class="pill">'+esc(r.status||'Pending')+'</span>',
    r.status==='Pending'
      ?'<div class="gl-icon-act-bar"><button type="button" class="gl-icon-act primary" data-gl-ico="check" title="Approve &amp; Post" aria-label="Approve and Post" onclick="rcDecideAppRequest(\''+esc(r.id)+'\',\'Approved\')">✓</button><button type="button" class="gl-icon-act danger" data-gl-ico="close" title="Reject Request" aria-label="Reject Request" onclick="rcDecideAppRequest(\''+esc(r.id)+'\',\'Rejected\')">✕</button></div>'
      :'<span class="muted">Processed</span>'
  ]);
  const maps=rcDocs('retail-chit-mapping'),entries=rcDocs('retail-chit-entry');
  const collectedEntries=entries.filter(p=>p.entryType!=='Closure');
  const dashboard='<section class="panel rc-chit-overview"><h2>Chit overview</h2><div class="rc-totals"><span>Active plans <b>'+maps.filter(m=>(m.status||'Active')!=='Closed').length+'</b></span><span>Customers enrolled <b>'+new Set(maps.map(m=>m.customerId)).size+'</b></span><span>Entries received <b>'+collectedEntries.length+'</b></span><span>Total collected <b>'+rateMoney(collectedEntries.reduce((s,p)=>s+(p.entryType==='Refund'?-1:1)*n(p.amount),0))+'</b></span></div></section>';
  return dashboard+'<section class="panel"><div class="rc-section-title" style="flex-wrap:wrap;gap:8px"><div><h2>Retail Chit · Customer Branded App Inbox</h2><p class="muted">Review Digi Gold, Digi Silver &amp; Chit payment and enrollment requests submitted by customers in the Customer App. Click Approve &amp; Post to credit their passbook instantly.</p></div><div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" onclick="window.open(\'./sri-renuga-savings.html'+(isDemo?'?demo=1':'')+'\',\'_blank\',\'noopener\')">📱 Open Customer App</button><button type="button" onclick="rcRefreshAppRequests(true)">↻ Refresh Requests</button></div></div>'+rcChitNav()+'</section>'
    +'<section class="panel"><h2>Customer App Requests ('+reqs.length+' total · '+reqs.filter(r=>r.status==='Pending').length+' pending)</h2>'
    +(reqRows.length?table(['Date','Type','Customer','Scheme / Passbook','Amount ₹','Est. Weight','UTR Ref / Nominee','Status','Actions'],reqRows):'<p class="muted">No Customer App requests yet. Customers can submit Digi Gold, Digi Silver, or Chit payment &amp; join requests from the Customer Branded App.</p>')
    +'</section>';
 }
 const all=rcDocs('retail-chit-'+rcChitTab.toLowerCase()),x=all.find(z=>z.id===rcChitEdit),groups=rcDocs('retail-chit-group'),types=rcDocs('retail-chit-type'),maps=rcDocs('retail-chit-mapping'),entries=rcDocs('retail-chit-entry');
 const val=(key,fallback='')=>esc(x?.[key]??fallback),num=(key,fallback=0)=>x?.[key]??fallback,check=key=>x?.[key]?'checked':'';
 let form='';
 if(rcChitTab==='Group')form='<div class="rc-grid"><label>Group name *<input name="name" required value="'+val('name')+'" placeholder="e.g. DIWALI 2026 GOLD SCHEME"></label><label>Group code<input name="groupCode" value="'+val('groupCode')+'" placeholder="Auto or enter code (e.g. D26)"></label><label>Display sequence / order<input name="orderPosition" type="number" min="0" step="1" value="'+num('orderPosition',1)+'"></label><label>Background color<input name="bgColor" type="color" value="'+val('bgColor','#18392a')+'" style="height:36px;padding:2px 4px"></label><label>Start date<input name="startDate" type="date" value="'+val('startDate')+'"></label><label>End date<input name="endDate" type="date" value="'+val('endDate')+'"></label><label>Member limit<input name="memberLimit" type="number" min="1" step="1" value="'+num('memberLimit','')+'" placeholder="No limit"></label><label>Status<select name="status">'+rbOptions(['Active','Closed','Upcoming'],x?.status||'Active')+'</select></label><label class="rc-check"><input name="isJoinNameNeeded" type="checkbox" '+(x?.isJoinNameNeeded!==false?'checked':'')+'> Join name needed</label><label class="rc-wide">Internal notes & scheme rules<input name="notes" value="'+val('notes')+'" placeholder="Cohort details, internal remarks"></label></div>';
 if(rcChitTab==='Type')form='<div class="rc-grid"><label>Scheme *<select name="scheme" required>'+rbOptions(RC_SCHEMES,x?.scheme||'Fixed')+'</select></label><label>Chit type name *<input name="name" required value="'+val('name')+'" placeholder="e.g. Swarna Nidhi 11+1"></label><label>Chit code<input name="chitCode" value="'+val('chitCode')+'" placeholder="e.g. SN11M"></label><label>Chit code prefix<input name="chitPrefix" value="'+val('chitPrefix')+'" placeholder="e.g. SN-"></label><label>Chit code suffix<input name="chitSuffix" value="'+val('chitSuffix')+'" placeholder="Optional suffix"></label><label>Frequency *<select name="frequency">'+rbOptions(['Daily','Weekly','Monthly','Flexible'],x?.frequency||'Monthly')+'</select></label><label>Duration / instalments<input name="installments" type="number" min="1" step="1" value="'+num('installments',11)+'"></label><label>Plan duration (days)<input name="durationDays" type="number" min="1" value="'+num('durationDays',330)+'"></label><label>Mode *<select name="mode">'+rbOptions(['Amount','Metal','Cash / Metal','Digital Gold','Digital Silver'],x?.mode||(x?.scheme==='Digi Gold'?'Digital Gold':x?.scheme==='Digi Silver'?'Digital Silver':'Cash / Metal'))+'</select></label><label>Metal / ornament<select name="ornamentType">'+rbOptions(['Gold','Silver','Diamond','Platinum','Other'],x?.ornamentType||(x?.scheme==='Digi Silver'?'Silver':'Gold'))+'</select></label><label>Fixed instalment ₹<input name="installmentAmount" type="number" min="0" step=".01" value="'+num('installmentAmount')+'"></label><label>Flexi minimum ₹<input name="minAmount" type="number" min="0" step=".01" value="'+num('minAmount')+'"></label><label>Flexi maximum ₹<input name="maxAmount" type="number" min="0" step=".01" value="'+num('maxAmount')+'"></label><label>Pay cycle / due day<input name="dueDay" type="number" min="1" max="31" step="1" value="'+num('dueDay',10)+'" placeholder="e.g. 10th of month"></label><label>Grace period (days)<input name="graceDays" type="number" min="0" step="1" value="'+num('graceDays',5)+'"></label><label>Late penalty fine ₹<input name="penaltyRate" type="number" min="0" step=".01" value="'+num('penaltyRate',0)+'"></label><label>Bonus type<select name="bonusType">'+rbOptions(['None','Duration / Installment Waiver (11+1)','Percentage','Fixed Amount','Gold Weight','Silver Weight'],x?.bonusType||'Duration / Installment Waiver (11+1)')+'</select></label><label>Bonus value / amount<input name="bonusValue" type="number" min="0" step=".001" value="'+num('bonusValue')+'" placeholder="Value or waiver count"></label><label>Bonus benefit %<input name="benefitPercent" type="number" min="0" max="100" step=".01" value="'+num('benefitPercent')+'"></label><label>Wastage benefit (%)<input name="wastageBenefitPercent" type="number" min="0" max="100" step=".01" value="'+num('wastageBenefitPercent',0)+'" placeholder="0% or discount on VA"></label><label>Making charge benefit<input name="mcBenefitRate" type="number" min="0" step=".01" value="'+num('mcBenefitRate',0)+'" placeholder="₹/g discount on MC"></label><label>Eligible product groups<input name="benefitProductGroups" value="'+val('benefitProductGroups')+'" placeholder="All, Plain Gold, etc."></label><label>Welcome gift item<input name="giftItem" value="'+val('giftItem')+'" placeholder="e.g. 5g Silver Coin"></label><label>Annual interest %<input name="interestRate" type="number" min="0" max="100" step=".01" value="'+num('interestRate')+'"></label><label>Limited dues<select name="limitedDueType">'+rbOptions(['Allow Multiple Due','One Due Only','Limited Due','Unlimited'],x?.limitedDueType||'Allow Multiple Due')+'</select></label><label>Maximum dues at once<input name="maxDueAtOnce" type="number" min="1" step="1" value="'+num('maxDueAtOnce',1)+'"></label><label>Payment condition<select name="paymentCondition">'+rbOptions(['Any Time','Strict Due Date','One Per Month','Multi Payment','Single Payment'],x?.paymentCondition||'Any Time')+'</select></label><label>Maturity date mode<select name="maturityDateMode">'+rbOptions(['From Join Date','From First Payment Date','From Last Due Date','Shift On Late','Fixed'],x?.maturityDateMode||'From Join Date')+'</select></label><label>Cooling days<input name="coolingDays" type="number" min="0" step="1" value="'+num('coolingDays')+'"></label><label>Max plans per customer<input name="maxPerCustomer" type="number" min="0" step="1" value="'+num('maxPerCustomer',0)+'" placeholder="No limit"></label><label>Ledger name<input name="ledgerName" value="'+val('ledgerName')+'" placeholder="Chit Deposit Liability A/c"></label><label class="rc-check"><input name="isOneTimeInvestment" type="checkbox" '+check('isOneTimeInvestment')+'> One-time investment</label><label class="rc-check"><input name="allowMetalAdjustment" type="checkbox" '+check('allowMetalAdjustment')+'> Allow metal adjustment</label><label class="rc-check"><input name="isNoMatured" type="checkbox" '+check('isNoMatured')+'> No maturity (open-ended)</label><label class="rc-check"><input name="noMakingChargeOnChit" type="checkbox" '+check('noMakingChargeOnChit')+'> No making charge on chit weight</label><label class="rc-check"><input name="allowPartial" type="checkbox" '+check('allowPartial')+'> Allow partial instalment</label><label class="rc-check"><input name="allowMultiple" type="checkbox" '+(x?.allowMultiple!==false?'checked':'')+'> Allow multiple due payments</label><label class="rc-check"><input name="allowChange" type="checkbox" '+check('allowChange')+'> Allow customer to change amount</label><label class="rc-check"><input name="alwaysPayment" type="checkbox" '+check('alwaysPayment')+'> Keep payment enabled</label><label class="rc-check"><input name="allowCustomer" type="checkbox" '+(x?.allowCustomer!==false?'checked':'')+'> Allow customer payments</label><label class="rc-check"><input name="incentiveApplicable" type="checkbox" '+check('incentiveApplicable')+'> Incentive applicable</label><label class="rc-check"><input name="disableCustomerPayment" type="checkbox" '+check('disableCustomerPayment')+'> Disable customer self-pay</label><label class="rc-check"><input name="proofRequired" type="checkbox" '+check('proofRequired')+'> Proof required at joining</label><label class="rc-check"><input name="aadhaarRequired" type="checkbox" '+check('aadhaarRequired')+'> Aadhaar required</label><label class="rc-check"><input name="panRequired" type="checkbox" '+check('panRequired')+'> PAN required</label><label class="rc-check"><input name="isBonusEntryEnabled" type="checkbox" '+(x?.isBonusEntryEnabled!==false?'checked':'')+'> Auto bonus entry upon maturity</label><label class="rc-check"><input name="isGiftApplicable" type="checkbox" '+check('isGiftApplicable')+'> Welcome gift applicable</label></div>';
 if(rcChitTab==='Type')form+=rcDigitalCustomerTerms(x||{});
 if(rcChitTab==='Mapping')form='<div class="rc-grid"><label>Retail customer *<select name="customerId" required><option value="">Select customer</option>'+db.customers.map(c=>'<option value="'+esc(c.id)+'" '+(c.id===x?.customerId?'selected':'')+'>'+esc(c.name)+' · '+esc(c.phone||'No phone')+'</option>').join('')+'</select></label><label>Group<select name="groupId"><option value="">Select group</option>'+groups.map(g=>'<option value="'+esc(g.id)+'" '+(g.id===x?.groupId?'selected':'')+'>'+esc(g.name)+'</option>').join('')+'</select></label><label>Chit type *<select name="typeId" required onchange="rcChitTypeChanged(this)"><option value="">Select type</option>'+types.map(t=>'<option value="'+esc(t.id)+'" '+(t.id===x?.typeId?'selected':'')+'>'+esc(t.name)+' · '+esc(t.scheme||'Fixed')+' · '+esc(t.frequency||'Monthly')+'</option>').join('')+'</select></label><label>Chit passbook number *<input name="chitNumber" required value="'+val('chitNumber')+'" placeholder="Auto or e.g. M8000-1"></label><label>Account display / join name<input name="joinName" value="'+val('joinName')+'" placeholder="Defaults to customer name"></label><label>Join date *<input name="startDate" type="date" required value="'+val('startDate',new Date().toISOString().slice(0,10))+'" onchange="rcChitCalcMaturity(this.form)"></label><label>Maturity date<input name="maturityDate" type="date" value="'+val('maturityDate')+'"></label><label>Instalment ₹<input name="installmentAmount" type="number" min="0" step=".01" value="'+num('installmentAmount')+'"></label><label>Flexi target ₹<input name="targetAmount" type="number" min="0" step=".01" value="'+num('targetAmount')+'"></label><label>Total dues<input name="totalDues" type="number" min="1" step="1" value="'+num('totalDues',types.find(t=>t.id===x?.typeId)?.installments||11)+'"></label><label>Rate type<select name="rateType">'+rbOptions(['22 KT','24 KT','18 KT','Silver','Fixed Amount'],x?.rateType||'22 KT')+'</select></label><label>Transaction ledger<select name="transactionLedger">'+rcChitLedgerOptions(x?.transactionLedger)+'</select></label><label>Passbook / physical ref<input name="customerReference" value="'+val('customerReference')+'"></label><label>Sales staff / referred by<input name="referredBy" value="'+val('referredBy')+'" placeholder="Staff / sales rep"></label><label>Assignee<input name="assignee" value="'+val('assignee')+'" placeholder="Assigned staff"></label><label>Agent<input name="agent" value="'+val('agent')+'" placeholder="Collection agent"></label><label>Status<select name="status">'+rbOptions(['Active','Matured','Closed','Suspended'],x?.status||'Active')+'</select></label><label>Nominee name<input name="nomineeName" value="'+val('nomineeName')+'" placeholder="Nominee full name"></label><label>Nominee relationship<select name="nomineeRelation">'+rbOptions(['None','Spouse','Son','Daughter','Father','Mother','Brother','Sister','Other'],x?.nomineeRelation||'None')+'</select></label><label>Nominee phone<input name="nomineePhone" type="tel" value="'+val('nomineePhone')+'" placeholder="10-digit mobile"></label><label>PAN number<input name="pan" maxlength="10" autocapitalize="characters" value="'+val('pan')+'" placeholder="ABCDE1234F"></label><label>Aadhaar number<input name="aadhaar" maxlength="14" inputmode="numeric" value="'+val('aadhaar')+'" placeholder="12 digits"></label><label>Application form no<input name="appFormNo" value="'+val('appFormNo')+'" placeholder="Physical paper form #"></label><label>ID proof type<select name="proofType">'+rbOptions(['Aadhaar','PAN','Passport','Driving License','Voter ID','Other'],x?.proofType||'Aadhaar')+'</select></label><label>Proof document no<input name="proofDocNo" value="'+val('proofDocNo')+'" placeholder="Document ID"></label><label class="rc-check"><input name="isSmsEnabled" type="checkbox" '+(x?.isSmsEnabled!==false?'checked':'')+'> SMS & WhatsApp payment alerts</label><label class="rc-check"><input name="isFixedRate" type="checkbox" '+check('isFixedRate')+'> Lock gold rate on enrollment</label><label class="rc-check"><input name="isGiftIssued" type="checkbox" '+check('isGiftIssued')+'> Welcome gift issued</label><label class="rc-check"><input name="isCardIssued" type="checkbox" '+check('isCardIssued')+'> Passbook / card issued</label><label class="rc-check"><input name="isGstCollection" type="checkbox" '+check('isGstCollection')+'> GST applied for collection</label><label class="rc-check"><input name="isShownCustomerApp" type="checkbox" '+(x?.isShownCustomerApp!==false?'checked':'')+'> Show in customer app</label><label class="rc-wide">Internal notes<input name="notes" value="'+val('notes')+'" placeholder="Customer instructions, special remarks"></label></div>';
 let entryForm='';
 if(rcChitTab==='Entry')entryForm='<form class="rc-grid" onsubmit="rcSaveChitEntry(event)"><input type="hidden" name="id" value="'+esc(x?.id||'')+'"><label>Customer *<select name="customerId" required onchange="rcEntryCustomer(this.value)"><option value="">Select customer</option>'+db.customers.map(c=>'<option value="'+esc(c.id)+'" '+(c.id===x?.customerId?'selected':'')+'>'+esc(c.name)+' · '+esc(c.phone||'No phone')+'</option>').join('')+'</select></label><label>Chit passbook *<select id="rcEntryMapping" name="mappingId" required onchange="rcEntryPlan(this.value)"><option value="">Select chit passbook</option>'+maps.map(m=>'<option value="'+esc(m.id)+'" data-customer="'+esc(m.customerId)+'" '+(m.id===x?.mappingId?'selected':'')+'>'+esc(m.chitNumber)+' · '+esc(accountName(m.customerId,'customer'))+(m.status&&m.status!=='Active'?' ['+esc(m.status)+']':'')+'</option>').join('')+'</select></label><div id="rcChitInfoCard" class="rc-wide rc-chit-card hidden"><div class="rc-chit-card-head"><div><small>Active Scheme</small><b id="rcCardScheme">—</b></div><div><small>Plan Instalment</small><b id="rcCardInst">—</b></div><div><small>Due Progress</small><b id="rcCardDues">—</b></div></div><div class="rc-chit-card-body"><div class="rc-chit-stat"><span class="rc-chit-stat-lbl">Total Deposited ₹:</span><b id="rcCardPaid">—</b></div><div class="rc-chit-stat"><span class="rc-chit-stat-lbl">Accumulated Metal:</span><b id="rcCardWeight" style="color:#2e7d32">—</b></div><div class="rc-chit-stat"><span class="rc-chit-stat-lbl">Board Rate / Mode:</span><b id="rcCardRate" style="color:#b45309">—</b></div></div></div><label>Entry type<select name="entryType">'+rbOptions(['Instalment','Advance Due Payment','Penalty Payment','Bonus Credit','Refund','Closure'], x?.entryType||'Instalment')+'</select></label><label>Payment date *<input name="when" type="date" required value="'+esc(x?.when||new Date().toISOString().slice(0,10))+'"></label><label>Due / instalment no. *<input id="rcEntryInstNo" name="installmentNo" type="number" min="1" step="1" required value="'+(x?.installmentNo||1)+'"></label><label>Amount paid ₹ *<input id="rcEntryAmount" name="amount" type="number" min=".01" step=".01" required value="'+(x?.amount||'')+'" oninput="rcRecalcEntryMetal()"></label><label>Applicable metal rate ₹/g<input id="rcEntryGoldRate" name="goldRate" type="number" min="0" step=".01" value="'+(x?.goldRate||'')+'" oninput="this.dataset.manual=\'1\';rcRecalcEntryMetal()" placeholder="Board rate"></label><label>Gold / silver weight g<input id="rcEntryMetalWeight" name="metalWeight" type="number" min="0" step=".001" value="'+(x?.metalWeight||0)+'"></label><label>Manual testing purity %<input name="testingPurity" type="number" min="0" max="100" step=".01" value="'+(x?.testingPurity??'')+'" placeholder="Optional"></label><label>Payment method<select name="method">'+rbOptions(['Cash','Bank','Card','UPI','Advance Adjustment'],x?.method||'Cash')+'</select></label><label>Collection type<select name="collectionType">'+rbOptions(['Shop Collection','Field / Agent Collection','Online / UPI','Bank Transfer'],x?.collectionType||'Shop Collection')+'</select></label><label>Drawer / Bank ledger<select name="drawerLedger">'+rcChitLedgerOptions(x?.drawerLedger)+'</select></label><label>Attend by<input name="attendBy" value="'+val('attendBy')+'" placeholder="Counter staff"></label><label>Agent<input name="agent" value="'+val('agent')+'" placeholder="Collection agent"></label><label>Reference / receipt / UTR no.<input name="reference" value="'+val('reference')+'" placeholder="Bank ref, UTR, slip #"></label><label class="rc-wide">Remarks / receipt note<input name="remarks" value="'+val('remarks')+'" placeholder="Payment remarks"></label><div class="rc-wide rc-totals"><span>Plan instalment <b id="rcPlanAmount">—</b></span><span>Received to date <b id="rcPaidToDate">—</b></span><span>Remaining plan balance <b id="rcRemaining">—</b></span></div><button class="primary">'+(x?'Save entry changes':'Save chit entry')+'</button></form>';
 const headers=rcChitTab==='Group'?['Seq','Group','Code','Period','Members','Status','']:rcChitTab==='Type'?['Type','Scheme','Frequency','Mode','Instalment','Dues','Bonus / Benefits','']:rcChitTab==='Mapping'?['Chit no.','Customer','Group','Type','Instalment','Paid / Weight / Total','KYC / Nominee','Status','']:['Date','Customer','Chit','Entry','Due no.','Amount ₹','Rate ₹/g','Metal g','Method','Drawer / Ref','Receipt'];
 const actions=id=>'<div class="gl-icon-act-bar"><button type="button" class="gl-icon-act" data-gl-ico="edit" title="Edit" aria-label="Edit" onclick="rcEditChit(\''+esc(id)+'\')">✏️</button><button type="button" class="gl-icon-act danger" data-gl-ico="del" title="Delete" aria-label="Delete" onclick="rcDeleteChitDoc(\''+esc(id)+'\',\''+esc(rcChitTab.toLowerCase())+'\')">🗑️</button></div>';
 const mappingActions=r=>'<div class="gl-icon-act-bar"><button type="button" class="gl-icon-act primary" data-gl-ico="collect" onclick="rcChitCollectDue(\''+esc(r.id)+'\')" title="Collect Due" aria-label="Collect Due">💰</button><button type="button" class="gl-icon-act" data-gl-ico="edit" title="Edit Passbook" aria-label="Edit Passbook" onclick="rcEditChit(\''+esc(r.id)+'\')">✏️</button><button type="button" class="gl-icon-act" data-gl-ico="ledger" onclick="rcPrintChitPassbook(\''+esc(r.id)+'\')" title="Print Passbook Statement" aria-label="Print Passbook Statement">📒</button>'+(typeof window.glCanAccessWhatsApp==='function'&&window.glCanAccessWhatsApp()?'<button type="button" class="gl-icon-act wa" data-gl-ico="wa" data-gl-wa-feature="1" onclick="rcShareChitWhatsApp(\''+esc(r.id)+'\')" title="Send WhatsApp Update" aria-label="Send WhatsApp Update">💬</button>':'')+'<button type="button" class="gl-icon-act rc-btn-settle" data-gl-ico="'+((r.status||'Active')==='Closed'?'lock':'check')+'" onclick="rcOpenSettleChit(\''+esc(r.id)+'\')" title="'+((r.status||'Active')==='Closed'?'Closed / View Settlement':'Settle &amp; Close Chit')+'" aria-label="Settle and Close Chit">'+((r.status||'Active')==='Closed'?'🔒':'✅')+'</button><button type="button" class="gl-icon-act danger" data-gl-ico="del" title="Delete Passbook" aria-label="Delete Passbook" onclick="rcDeleteChitDoc(\''+esc(r.id)+'\',\'passbook\')">🗑️</button></div>';
 const filteredAll=rcChitTab==='Mapping'&&rcChitStatusFilter!=='All'?all.filter(r=>(r.status||'Active')===rcChitStatusFilter):all;
 const rows=filteredAll.filter(r=>rcChitTab!=='Entry').map(r=>rcChitTab==='Group'?[esc(r.orderPosition||'—'),esc(r.name),esc(r.groupCode||'—'),esc([r.startDate,r.endDate].filter(Boolean).join(' – ')||'—'),esc(r.memberLimit||'—'),esc(r.status||'Active'),actions(r.id)]:rcChitTab==='Type'?[esc(r.name),esc(r.scheme||'Fixed'),esc(r.frequency),esc(r.mode||'Cash / Metal'),rateMoney(r.installmentAmount),esc(r.installments||'—'),esc((r.bonusType&&r.bonusType!=='None'?r.bonusType+' ':'')+(r.benefitPercent||r.bonusValue||0)+'%'+(r.wastageBenefitPercent?' · VA: '+r.wastageBenefitPercent+'%':'')+(r.noMakingChargeOnChit?' · Free MC':(r.mcBenefitRate?' · MC -₹'+r.mcBenefitRate+'/g':''))),actions(r.id)]:(()=>{let t=types.find(z=>z.id===r.typeId),s=rcChitSummary(r.id),totTarget=n(r.targetAmount)>0?n(r.targetAmount):n(r.installmentAmount||t?.installmentAmount||0)*n(r.totalDues||t?.installments||0);return [esc(r.chitNumber),esc(accountName(r.customerId,'customer')),esc(groups.find(g=>g.id===r.groupId)?.name||'—'),esc(t?.name||'—'),rateMoney(r.installmentAmount||t?.installmentAmount||0),rateMoney(s?.paid||0)+' / '+rateMoney(totTarget)+(s?.metalWeight>0?' <small style="color:#15803d;font-weight:700">· '+fmt(s.metalWeight)+' g @ '+rateMoney(s.avgRate)+'/g</small>':''),esc(r.nomineeName?'Nom: '+r.nomineeName:r.pan?'PAN: '+r.pan:'—'),esc(r.status||'Active'),mappingActions(r)]})());
 const entryRows=entries.sort(whenCmp).map(p=>{let m=maps.find(z=>z.id===p.mappingId);return [esc(whenShow(p)),esc(accountName(p.customerId,'customer')),esc(m?.chitNumber||'—'),esc(p.entryType||'Instalment'),p.installmentNo,rateMoney(p.amount),p.goldRate?rateMoney(p.goldRate):'—',fmt(p.metalWeight||0)+' g',esc(p.method||'—'),esc([p.drawerLedger,p.reference].filter(Boolean).join(' · ')||'—'),'<div class="gl-icon-act-bar"><button type="button" class="gl-icon-act" data-gl-ico="edit" title="Edit Entry" aria-label="Edit Entry" onclick="rcEditChit(\''+esc(p.id)+'\')">✏️</button><button type="button" class="gl-icon-act" data-gl-ico="pos" title="Print Receipt" aria-label="Print Receipt" onclick="rcPrintChit(\''+esc(p.id)+'\')">🧾</button>'+(typeof window.glCanAccessWhatsApp==='function'&&window.glCanAccessWhatsApp()?'<button type="button" class="gl-icon-act wa" data-gl-ico="wa" data-gl-wa-feature="1" onclick="rcShareChitEntryWhatsApp(\''+esc(p.id)+'\')" title="WhatsApp Receipt" aria-label="WhatsApp Receipt">💬</button>':'')+'<button type="button" class="gl-icon-act danger" data-gl-ico="del" title="Delete Entry" aria-label="Delete Entry" onclick="rcDeleteChitDoc(\''+esc(p.id)+'\',\'entry\')">🗑️</button></div>']});
 const body=rcChitTab==='Entry'?entryForm:'<form class="rc-form rc-chit-definition-form rc-chit-'+rcChitTab.toLowerCase()+'-form" onsubmit="rcSaveChitDefinition(event)"><input type="hidden" name="id" value="'+esc(x?.id||'')+'">'+form+'<button class="primary">'+(x?'Save changes':'Save '+rcChitTab.toLowerCase())+'</button></form>';
 const payableEntries=entries.filter(p=>p.entryType!=='Closure');
 const chitAmount=payableEntries.reduce((s,p)=>s+(p.entryType==='Refund'?-1:1)*n(p.amount),0);
 const chitWeight=payableEntries.reduce((s,p)=>s+(p.entryType==='Refund'?-1:1)*n(p.metalWeight),0);
 const chitTotal=['NET · '+payableEntries.length+' entries','','','','',rateMoney(chitAmount),'',fmt(chitWeight)+' g','','',''];
 const list=rcChitTab==='Entry'?(entryRows.length?'<div class="rb-total-history">'+table(headers,[...entryRows,chitTotal])+'</div>':'<p class="muted">No chit entries recorded yet.</p>'):(rows.length?table(headers,rows):'<p class="muted">No '+rcChitTab.toLowerCase()+' entries yet.</p>');
 const collectedEntries=entries.filter(p=>p.entryType!=='Closure');
 const dashboard='<section class="panel rc-chit-overview"><h2>Chit overview</h2><div class="rc-totals"><span>Active plans <b>'+maps.filter(m=>(m.status||'Active')!=='Closed').length+'</b></span><span>Customers enrolled <b>'+new Set(maps.map(m=>m.customerId)).size+'</b></span><span>Entries received <b>'+collectedEntries.length+'</b></span><span>Total collected <b>'+rateMoney(collectedEntries.reduce((s,p)=>s+(p.entryType==='Refund'?-1:1)*n(p.amount),0))+'</b></span></div></section>';
 const listControls='<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;margin-bottom:10px">'
   +'<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center"><input type="search" placeholder="Search '+rcChitTab.toLowerCase()+'..." value="'+esc(rcChitSearch)+'" oninput="rcFilterChitList(this.value)" style="min-height:34px;padding:4px 10px;border-radius:8px;border:1px solid var(--line);min-width:220px"><button type="button" onclick="rcExportChitCsv()">Export CSV</button></div>'
   +(rcChitTab==='Mapping'?'<div style="display:flex;flex-wrap:wrap;gap:6px">'+['All','Active','Matured','Closed','Suspended'].map(st=>'<button type="button" class="'+(rcChitStatusFilter===st?'primary':'')+'" style="min-height:30px;padding:3px 10px;font-size:11.5px;border-radius:999px" onclick="rcChitStatusFilter=\''+st+'\';render()">'+st+'</button>').join('')+'</div>':'')
   +'</div>';
 return dashboard+'<section class="panel"><div class="rc-section-title" style="flex-wrap:wrap;gap:8px"><div><h2>Retail Chit</h2><p class="muted">Create groups and scheme types, enrol customers, collect dues, track progress and print receipts.</p></div><button type="button" onclick="if(window.rarOpenChitReport)rarOpenChitReport(\'Chit Report\');else go(\'Reports\')">📊 Chit Reports (11)</button></div>'+rcChitNav()+'</section><section class="panel"><h2>'+ (rcChitTab==='Entry'?'Record chit payment or adjustment':(x?'Edit ':'Create ')+'chit '+rcChitTab.toLowerCase())+'</h2>'+body+'</section><section id="rcChitListPanel" class="panel"><h2>'+(rcChitTab==='Entry'?'Chit entry history':rcChitTab+' list')+'</h2>'+listControls+list+'</section>'
}
window.rcEditChit=async function(id){if(rcChitTab==='Entry'&&id&&typeof window.glRequireOtp==='function'){const row=rcDocs('retail-chit-entry').find(e=>e.id===id);const map=rcDocs('retail-chit-mapping').find(m=>m.id===row?.mappingId);if(!(await window.glRequireOtp('otpChitEntryEdit','Chit Entry Edit','Chit '+(map?.chitNumber||id),{cacheKey:'chit:'+id,markCache:true})))return;}rcChitEdit=id;render();};
window.rcSaveChitDefinition=async function(e){
  e.preventDefault();
  const f=e.target,d=Object.fromEntries(new FormData(f)),old=rcDocs('retail-chit-'+rcChitTab.toLowerCase()).find(x=>x.id===d.id);
  if(d.id&&!(await glModalConfirm('Save changes to this chit '+rcChitTab.toLowerCase()+'?')))return;
  const checkbox=['isJoinNameNeeded','isOneTimeInvestment','allowMetalAdjustment','isNoMatured','noMakingChargeOnChit','allowPartial','allowMultiple','allowChange','alwaysPayment','allowCustomer','incentiveApplicable','disableCustomerPayment','proofRequired','aadhaarRequired','panRequired','isBonusEntryEnabled','isGiftApplicable','isSmsEnabled','isFixedRate','isGiftIssued','isCardIssued','isGstCollection','isShownCustomerApp'];
  checkbox.forEach(k=>d[k]=f.elements[k]?.checked||false);
  const numeric=['installmentAmount','installments','benefitPercent','durationDays','minAmount','maxAmount','bonusValue','interestRate','maxDueAtOnce','coolingDays','maxPerCustomer','memberLimit','targetAmount','totalDues','orderPosition','dueDay','graceDays','penaltyRate','wastageBenefitPercent','mcBenefitRate'];
  numeric.forEach(k=>{if(k in d)d[k]=n(d[k])});
  if(rcChitTab==='Type'){
    d.appAmountStep=Number(d.appAmountStep);
    d.appWeightStep=Number(d.appWeightStep);
    d.appPaymentsPerDay=Number(d.appPaymentsPerDay);
    d.appQuickAmounts=rcDigitalQuickChoices(d.appQuickAmounts,2);
    d.appQuickWeights=rcDigitalQuickChoices(d.appQuickWeights,3);
    d.appAllowAmountAdjustment=!!f.elements.appAllowAmountAdjustment?.checked;
    d.appAllowManualAmount=!!f.elements.appAllowManualAmount?.checked;
    if(!Number.isFinite(d.appAmountStep)||d.appAmountStep<=0||!Number.isFinite(d.appWeightStep)||d.appWeightStep<=0
      ||!Number.isSafeInteger(d.appPaymentsPerDay)||d.appPaymentsPerDay<0||d.appQuickAmounts===null||d.appQuickWeights===null){
      return say('Check the digital payment steps and enter positive quick choices separated by commas.');
    }
  }
  const row=Object.assign({},old||{},{...d,id:d.id||crypto.randomUUID(),kind:'retail-chit-'+rcChitTab.toLowerCase(),accountType:'customer',name:String(d.name||'').trim(),createdAt:old?.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString()});
  if(rcChitTab==='Mapping'){
    row.customerId=String(d.customerId||'');row.typeId=String(d.typeId||'');
    const type=rcDocs('retail-chit-type').find(t=>t.id===row.typeId);
    if(!row.customerId||!type)return say('Select a customer and a chit type.');
    const sameType=rcDocs('retail-chit-mapping').filter(m=>m.id!==row.id&&m.customerId===row.customerId&&m.typeId===row.typeId&&(m.status||'Active')==='Active').length;
    if(n(type.maxPerCustomer)>0&&sameType>=n(type.maxPerCustomer))return say('This customer has reached the active plan limit for this chit type.');
    if(n(row.totalDues)<=0)row.totalDues=n(type.installments);
    if(n(row.installmentAmount)<=0)row.installmentAmount=n(type.installmentAmount);
    if(d.pan)row.pan=String(d.pan).trim().toUpperCase();
    if(d.aadhaar)row.aadhaar=String(d.aadhaar).replace(/[\s-]+/g,'');
    if(rcDocs('retail-chit-mapping').some(m=>m.id!==row.id&&String(m.chitNumber).toLowerCase()===String(row.chitNumber).toLowerCase()))return say('That chit number already exists.');
  }
  if(rcChitTab==='Type'&&['Flexi','Digi Gold','Digi Silver'].includes(row.scheme)&&n(row.maxAmount)>0&&n(row.minAmount)>n(row.maxAmount))return say('The minimum payment cannot be greater than the maximum.');
  if(rcChitTab==='Group'&&row.endDate&&row.startDate&&row.endDate<row.startDate)return say('Group end date cannot be before the start date.');
  const i=db.retailDocuments.findIndex(x=>x.id===row.id);
  if(i<0)db.retailDocuments.push(row);else db.retailDocuments[i]=row;
  rcChitEdit='';
  const cloudSave=save();
  render();
  rcSaveStatus(cloudSave,'Retail chit '+rcChitTab.toLowerCase());
};
window.rcEntryCustomer=function(id){
  const s=document.getElementById('rcEntryMapping');
  if(s)Array.from(s.options).forEach(o=>{o.hidden=!!(o.value&&id&&o.dataset.customer!==id);if(o.value&&id&&o.dataset.customer!==id&&o.selected)s.value=''});
  window.rcEntryPlan(s?.value||'');
};
window.rcRecalcEntryMetal=function(){
  const amtInp=document.getElementById('rcEntryAmount'),rateInp=document.getElementById('rcEntryGoldRate'),wtInp=document.getElementById('rcEntryMetalWeight'),mapSel=document.getElementById('rcEntryMapping');
  if(!amtInp||!rateInp||!wtInp)return;
  const m=mapSel?.value?rcDocs('retail-chit-mapping').find(x=>x.id===mapSel.value):null;
  const t=m?rcDocs('retail-chit-type').find(z=>z.id===m.typeId):null;
  const mode=t?.mode||(t?.scheme==='Digi Gold'?'Digital Gold':t?.scheme==='Digi Silver'?'Digital Silver':'Cash / Metal');
  if(mode==='Amount'){wtInp.value='0.000';return;}
  const amt=n(amtInp.value),rate=n(rateInp.value);
  if(amt>0&&rate>0){wtInp.value=(amt/rate).toFixed(3);}
};
window.rcEntryPlan=function(id){
  const m=rcDocs('retail-chit-mapping').find(x=>x.id===id),t=rcDocs('retail-chit-type').find(x=>x.id===m?.typeId),s=id?rcChitSummary(id):null,paid=s?s.paid:0,metalPaid=s?s.metalWeight:0,due=n(m?.targetAmount)>0?n(m.targetAmount):n(m?.installmentAmount||t?.installmentAmount)*n(m?.totalDues||t?.installments);
  const custSel = document.querySelector('select[name="customerId"]');
  if(custSel && m?.customerId && custSel.value !== m.customerId) {
    custSel.value = m.customerId;
  }
  const put=(key,text)=>{const el=document.getElementById(key);if(el)el.textContent=text};
  put('rcPlanAmount',rateMoney(m?.installmentAmount||t?.installmentAmount||0));
  put('rcPaidToDate',rateMoney(paid));
  put('rcRemaining',rateMoney(Math.max(0,due-paid)));
  const card=document.getElementById('rcChitInfoCard');
  const rateInp=document.getElementById('rcEntryGoldRate'),wtInp=document.getElementById('rcEntryMetalWeight');
  if(rateInp)rateInp.dataset.manual='';
  if(card){
    if(!m){card.classList.add('hidden');if(rateInp){rateInp.readOnly=false;rateInp.value='';}if(wtInp){wtInp.readOnly=false;wtInp.value='0';}return;}
    card.classList.remove('hidden');
    const duesPaid=s?s.duesPaid:0;
    const totalDues=s?s.totalDues:n(m.totalDues||t?.installments||11);
    const remDues=Math.max(0,totalDues-duesPaid);
    const mode=s?s.mode:(t?.mode||'Cash / Metal');
    const ornType=s?s.ornamentType:(t?.ornamentType||'Gold');
    const isAmountOnly=mode==='Amount';
    const boardRate=isAmountOnly?0:(ornType==='Silver'?(typeof rcRateForMetal==='function'?rcRateForMetal('Silver',92.5):(n(db?.rates?.silverBoard)||n(db?.rates?.silver)||0)):(n(db?.rates?.gold22)||(n(db?.rates?.gold24)?(typeof v2RateForPurity==='function'?v2RateForPurity(22):n(db.rates.gold24)*22/24):(typeof rcGetPureRateFromRateBook==='function'?rcGetPureRateFromRateBook('Old Gold')*0.916:7210))));
    document.getElementById('rcCardScheme').textContent=(t?.name||'Standard Scheme')+(t?.chitCode?' ('+t.chitCode+')':'')+' · '+ornType+' · '+mode;
    document.getElementById('rcCardInst').textContent=rateMoney(m.installmentAmount||t?.installmentAmount||0);
    document.getElementById('rcCardDues').textContent=duesPaid+' of '+totalDues+' paid ('+remDues+' left)';
    document.getElementById('rcCardPaid').textContent=rateMoney(paid);
    document.getElementById('rcCardWeight').textContent=isAmountOnly?'N/A (Amount Plan)':(metalPaid>0?(fmt(metalPaid)+' g (Avg '+(s.avgRate>0?rateMoney(s.avgRate)+'/g':'—')+')'):'0.000 g');
    document.getElementById('rcCardRate').textContent=isAmountOnly?'Amount Plan (₹ Only)':(rateMoney(boardRate)+'/g ('+ornType+')');
    const isEditing = !!rcChitEdit;
    if(isAmountOnly){
      if(rateInp){rateInp.value='';rateInp.readOnly=true;}
      if(wtInp){wtInp.value='0.000';wtInp.readOnly=true;}
    }else{
      if(rateInp){rateInp.readOnly=false;if(!isEditing || !n(rateInp.value))rateInp.value=boardRate>0?boardRate.toFixed(2):'';}
      if(wtInp){wtInp.readOnly=false;}
    }
    const nextDueInp=document.getElementById('rcEntryInstNo');
    if(nextDueInp && (!isEditing || !n(nextDueInp.value)))nextDueInp.value=duesPaid+1;
    const amtInp=document.getElementById('rcEntryAmount');
    if(amtInp&&(!n(amtInp.value)||amtInp.value==='0')&&n(m.installmentAmount||t?.installmentAmount)>0){
      amtInp.value=n(m.installmentAmount||t?.installmentAmount);
    }
    if(!isAmountOnly && !isEditing)rcRecalcEntryMetal();
  }
};
window.rcSaveChitEntry=async function(e){
  e.preventDefault();
  const f=e.target,d=Object.fromEntries(new FormData(f)),old=rcDocs('retail-chit-entry').find(x=>x.id===d.id),map=rcDocs('retail-chit-mapping').find(x=>x.id===d.mappingId),type=rcDocs('retail-chit-type').find(x=>x.id===map?.typeId);
  if(old&&!(await glModalConfirm('Save changes to this chit entry?')))return;
  if(old&&typeof window.glRequireOtp==='function'&&!(await window.glRequireOtp('otpChitEntryEdit','Chit Entry Edit','Chit '+(map?.chitNumber||d.id),{cacheKey:'chit:'+d.id,consumeCache:true})))return;
  if(!map||map.customerId!==d.customerId)return say('Select the customer assigned to this chit.');
  if(!old&&(map.status||'Active')==='Closed'&&d.entryType!=='Refund')return say('This chit passbook is already closed.');
  const mode=type?.mode||(type?.scheme==='Digi Gold'?'Digital Gold':type?.scheme==='Digi Silver'?'Digital Silver':'Cash / Metal');
  const isAmountOnly=mode==='Amount';
  const row={...(old||{}),id:d.id||crypto.randomUUID(),kind:'retail-chit-entry',accountType:'customer',customerId:d.customerId,mappingId:d.mappingId,when:d.when,entryType:d.entryType||'Instalment',installmentNo:n(d.installmentNo),amount:n(d.amount),goldRate:isAmountOnly?0:n(d.goldRate),metalWeight:isAmountOnly?0:n(d.metalWeight),collectionType:d.collectionType||'Shop Collection',drawerLedger:String(d.drawerLedger||'').trim(),attendBy:String(d.attendBy||'').trim(),agent:String(d.agent||'').trim(),testingPurity:d.testingPurity===''?null:n(d.testingPurity),method:d.method,reference:String(d.reference||'').trim(),remarks:String(d.remarks||'').trim(),createdAt:old?.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString()};
  if(row.amount<=0||row.installmentNo<1)return say('Enter a positive amount and due number.');
  if(row.testingPurity!==null&&(row.testingPurity<0||row.testingPurity>100))return say('Testing purity must be between 0 and 100%.');
  if(row.metalWeight>0&&!['Metal','Cash / Metal','Digital Gold','Digital Silver','Weight'].includes(mode))return say('This plan does not accept metal payments.');
  if(d.entryType==='Instalment'&&!type?.allowPartial&&n(map.installmentAmount||type?.installmentAmount)>0&&row.amount+0.005<n(map.installmentAmount||type.installmentAmount))return say('This plan requires the full instalment amount.');
  if(d.entryType==='Instalment'&&type?.limitedDueType==='One Due Only'&&rcDocs('retail-chit-entry').some(p=>p.id!==row.id&&p.mappingId===map.id&&p.installmentNo===row.installmentNo&&p.entryType==='Instalment'))return say('This due already has a payment recorded.');
  const i=db.retailDocuments.findIndex(p=>p.id===row.id);
  if(i<0)db.retailDocuments.push(row);else db.retailDocuments[i]=row;
  rcChitEdit='';
  const cloudSave=save();
  render();
  rcSaveStatus(cloudSave,'Chit entry');
};
window.rcPrintChit=function(id){
  const p=rcDocs('retail-chit-entry').find(x=>x.id===id),m=rcDocs('retail-chit-mapping').find(x=>x.id===p?.mappingId),t=rcDocs('retail-chit-type').find(x=>x.id===m?.typeId);
  if(!p)return;
  const heads=['Payment Details','Information'],rows=[['Passbook / Chit No',m?.chitNumber||'—'],['Scheme Name',t?.name||'—'],['Payment Method',p.method||'Cash'],['Cashier Drawer',p.drawerLedger||'Main Cash'],['Reference / UTR',p.reference||'—']];
  if(p.goldRate)rows.push(['Metal Rate / g',rateMoney(p.goldRate)]);
  if(p.metalWeight)rows.push(['Credited Metal',fmt(p.metalWeight)+' g']);
  pdfPrintModel({kind:'ledger',retail:true,title:'RETAIL CHIT RECEIPT',entityLabel:'Customer',entityName:accountName(p.customerId,'customer'),entityDetails:'Passbook '+(m?.chitNumber||''),reference:'Due #'+p.installmentNo,date:pdfDateText(p.when),heads,rows,totals:[['Amount received',rateMoney(p.amount),true]]},'retail');
};
let rcSettleTargetId='';
window.rcOpenSettleChit=function(id){
  const m=rcDocs('retail-chit-mapping').find(x=>x.id===id);
  if(!m)return say('Chit passbook not found.');
  rcSettleTargetId=id;
  const s=rcChitSummary(id),paid=s?s.paid:0,metal=s?s.metalWeight:0,bonus=s?s.schemeBonus:0,net=Math.max(0,paid+bonus);
  
  const modalHtml='<div id="rcSettleModal" class="retail-modal-backdrop" role="dialog" aria-modal="true" style="position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:9999;display:flex;align-items:center;justify-content:center;padding:14px"><section class="retail-modal" style="background:var(--white,#fff);border-radius:14px;max-width:540px;width:100%;padding:20px;box-shadow:0 12px 40px rgba(0,0,0,0.25)"><div class="retail-modal-head" style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:14px"><div><h2 style="margin:0 0 4px;font-size:18px;color:#18392a">Settle & Close Chit Passbook</h2><p style="margin:0;font-size:12px;color:var(--muted,#666)">Passbook: <b style="color:#000">'+esc(m.chitNumber)+'</b> · '+esc(accountName(m.customerId,'customer'))+(s?.ornamentType?' · '+esc(s.ornamentType)+' ('+esc(s.mode)+')':'')+'</p></div><button type="button" onclick="rcCloseSettleModal()" style="background:none;border:none;font-size:18px;cursor:pointer;padding:4px 8px">✕</button></div><form class="rc-form" onsubmit="rcConfirmSettleChit(event)"><div class="rc-totals" style="grid-template-columns:repeat(3,1fr);margin:0 0 14px;display:grid;gap:8px"><span>Principal Paid <b>'+rateMoney(paid)+'</b></span><span>Metal Weight <b>'+fmt(metal)+' g'+(s?.avgRate>0?'<small style="display:block;font-weight:500">Avg '+rateMoney(s.avgRate)+'/g</small>':'')+'</b></span><span>Eligible Bonus <b>+ '+rateMoney(bonus)+'</b></span></div><div class="rc-grid" style="grid-template-columns:repeat(2,1fr);gap:10px;display:grid"><label>Bonus Amount ₹<input id="rcSettleBonus" name="bonusAmount" type="number" step=".01" value="'+bonus.toFixed(2)+'" oninput="rcRecalcSettleNet()"></label><label>Deductions / Fine ₹<input id="rcSettleDeduction" name="deductionAmount" type="number" step=".01" value="0.00" oninput="rcRecalcSettleNet()"></label><label class="rc-wide" style="grid-column:1/-1;font-size:12px;font-weight:750;color:#18392a">Net Settlement Amount ₹<input id="rcSettleNet" name="netAmount" type="number" step=".01" readonly style="font-weight:800;font-size:16px;background:#f0fdf4;border:1.5px solid #86efac;padding:8px" value="'+net.toFixed(2)+'"></label><label class="rc-wide" style="grid-column:1/-1">Settlement Method *<select name="settleMethod" required style="width:100%;height:38px"><option value="jewellery">Mark Matured for Jewellery Purchase (Use in Estimation / Sales Bill)</option>'+(metal>0?'<option value="metal_advance">Transfer Accumulated Weight ('+fmt(metal)+' g) to Metal Advance</option>':'')+'<option value="advance">Transfer to Customer Cash Advance (Spendable in Sales Bill)</option><option value="payout">Cash / Bank Payout (Refund to Customer)</option></select></label><label class="rc-wide" style="grid-column:1/-1">Settlement Remarks<input name="remarks" value="Settlement on maturity - Passbook '+esc(m.chitNumber)+'" style="width:100%;padding:8px"></label></div><div class="rc-actions" style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px"><button type="button" onclick="rcCloseSettleModal()">Cancel</button><button type="submit" class="primary" style="background:#18392a;color:#fff;font-weight:750;padding:8px 16px;border-radius:8px">Confirm Settlement</button></div></form></section></div>';
  document.getElementById('rcSettleModal')?.remove();
  document.body.insertAdjacentHTML('beforeend',modalHtml);
};
window.rcCloseSettleModal=function(){document.getElementById('rcSettleModal')?.remove();rcSettleTargetId='';};
window.rcRecalcSettleNet=function(){
  const s=rcChitSummary(rcSettleTargetId),paid=s?s.paid:0;
  const b=n(document.getElementById('rcSettleBonus')?.value||0),d=n(document.getElementById('rcSettleDeduction')?.value||0),net=Math.max(0,paid+b-d);
  const netInp=document.getElementById('rcSettleNet');
  if(netInp)netInp.value=net.toFixed(2);
};
window.rcConfirmSettleChit=async function(e){
  e.preventDefault();
  const f=e.target,d=Object.fromEntries(new FormData(f)),m=rcDocs('retail-chit-mapping').find(x=>x.id===rcSettleTargetId);
  if(!m)return say('Chit passbook not found.');
  if(m.status==='Closed')return say('Chit passbook '+m.chitNumber+' is already closed/settled.');
  if(typeof window.glRequireOtp==='function'&&!(await window.glRequireOtp('otpChitSettlement','Chit Settlement','Passbook '+m.chitNumber)))return;
  const s=rcChitSummary(m.id),metal=s?s.metalWeight:0,net=n(d.netAmount),bonusAmt=n(d.bonusAmount),dedAmt=n(d.deductionAmount);
  const today=new Date().toISOString().slice(0,10),nowIso=new Date().toISOString();
  const mIdx=db.retailDocuments.findIndex(x=>x.id===m.id);
  if(d.settleMethod==='jewellery'){
    if(mIdx>=0)db.retailDocuments[mIdx]={...m,status:'Matured',settleMethod:'jewellery',settleBonus:bonusAmt,settleDeduction:dedAmt,settleAmount:net,settleWeight:metal,updatedAt:nowIso};
    rcCloseSettleModal();
    save();
    render();
    say('Chit passbook '+m.chitNumber+' marked Matured. Select it in Estimation or Sales Bill to redeem.');
    return;
  }
  const entryId=crypto.randomUUID();
  db.retailDocuments.push({id:entryId,kind:'retail-chit-entry',accountType:'customer',customerId:m.customerId,mappingId:m.id,when:today,entryType:'Closure',installmentNo:999,amount:net,goldRate:0,metalWeight:d.settleMethod==='metal_advance'?metal:0,method:d.settleMethod==='advance'?'Advance Transfer':d.settleMethod==='metal_advance'?'Metal Advance Transfer':'Cash',settleMethod:d.settleMethod,reference:'SETTLE-'+m.chitNumber,remarks:String(d.remarks||'').trim(),createdAt:nowIso,updatedAt:nowIso});
  if(mIdx>=0)db.retailDocuments[mIdx]={...m,status:'Closed',settledAt:today,settleMethod:d.settleMethod,settleBonus:bonusAmt,settleDeduction:dedAmt,settleAmount:net,settleWeight:metal,updatedAt:nowIso};
  if(d.settleMethod==='metal_advance'&&metal>0){
    const orn=s?.ornamentType||'Gold',purity=orn==='Silver'?92.5:91.67,pureGrams=rbGrams(metal*(orn==='Silver'?0.925:(22/24)));
    db.payments.push({id:crypto.randomUUID(),kind:'Metal weight advance',retailKind:'metal',isInternalTransfer:true,accountType:'customer',partyId:m.customerId,product:orn+' Chit Transfer ('+m.chitNumber+')',weight:metal,lessWeight:0,netWeight:metal,purity,pureGrams,amount:0,date:today,when:today+'T00:00:00',documentNo:'MADV-'+m.chitNumber,notes:'Chit Weight Settlement Transfer - Passbook #'+m.chitNumber+' ('+fmt(metal)+'g)',method:'Chit Transfer',reference:m.chitNumber,createdAt:nowIso,updatedAt:nowIso});
  }else if(d.settleMethod==='advance'&&net>0){
    db.payments.push({id:crypto.randomUUID(),kind:'Amount advance',retailKind:'advance',isInternalTransfer:true,accountType:'customer',partyId:m.customerId,amount:net,date:today,when:today+'T00:00:00',documentNo:'ADV-'+m.chitNumber,notes:'Chit Settlement Transfer - Passbook #'+m.chitNumber,method:'Chit Transfer',reference:m.chitNumber,createdAt:nowIso,updatedAt:nowIso});
  }
  rcCloseSettleModal();
  save();
  render();
  say('Chit passbook '+m.chitNumber+' settled successfully.'+(d.settleMethod==='metal_advance'?' '+fmt(metal)+' g ('+fmt(rbGrams(metal*((s?.ornamentType==='Silver')?0.925:(22/24))))+' pure g) transferred to metal advance.':d.settleMethod==='advance'?' ₹'+net.toFixed(2)+' transferred to customer cash advance.':''));
};
function rcBody(){rbSection=rcSection;return salesView().replace(/<header class="rb-header">[\s\S]*?<\/header>/,'').replace(/<label class="rb-mobile-section">[\s\S]*?<\/label>/,'').replace(/<nav class="rb-tabs"[\s\S]*?<\/nav>/,'')}
function rcRetailScreen(){const labels=RC_SECTIONS.map(x=>'<option '+(x===rcSection?'selected':'')+'>'+x+'</option>').join('');return '<div class="rc-screen rb-screen"><header class="rb-header"><div><div class="eyebrow">GOLDLEAF · RETAIL</div><h1>'+esc(rcSection==='Bill'?'Sales entry':rcSection)+'</h1></div><div class="rb-tools"><button type="button" onclick="if(rbCanLeave())go(\'Dashboard\')">Home</button><button type="button" onclick="if(rbCanLeave())go(\'Rate Book\')">Rates</button><button type="button" class="theme-toggle" onclick="toggleTheme()">'+(appTheme==='dark'?'☀':'☾')+'</button></div></header><label class="rc-mobile-select">Retail workspace<select aria-label="Retail workspace" onchange="rcOpen(this.value)">'+labels+'</select></label><nav class="rc-tabs" aria-label="Retail workspace sections">'+RC_SECTIONS.map(x=>'<button type="button" class="'+(x===rcSection?'active':'')+'" onclick="rcOpen(\''+x+'\')">'+esc(x)+'</button>').join('')+'</nav><main class="rc-content">'+rcBody()+'</main></div>'}

const RC_OPENING_TYPES=['Cash in hand','Bank','Loose gold','Loose silver','Old gold','Old silver','Finished jewellery','Other stock'];
let rcOpeningEdit='';
function openingStockLotAction(row,products){
  const lot=window.rvLots?.().find(item=>item.openingId===row.id);
  if(lot)return '<span>Lot '+esc(lot.entryNo)+'</span>';
  const options=products.filter(product=>product.group).map(product=>'<option value="'+esc(product.id)+'">'+esc(product.name)+'</option>').join('');
  return '<button type="button" data-opening-id="'+esc(row.id)+'" onclick="rcEditOpening(this.dataset.openingId)">Edit</button>'
    +(options?'<div><select aria-label="Product for opening stock lot"><option value="">Select product</option>'+options+'</select>'
    +'<button type="button" data-opening-id="'+esc(row.id)+'" onclick="rvPostOpeningLot(this)">Create opening lot</button></div>':'');
}
window.rcOpeningView=function(scope){
  if(workspaceMode!=='retail'||!session||!goldleafContext?.has_access)return '';
  const money=scope==='accounts';
  const categories=money?RC_OPENING_TYPES.slice(0,2):RC_OPENING_TYPES.slice(2);
  const rows=rcDocs('retail-shop-opening').filter(row=>categories.includes(row.category)).sort((a,b)=>b.when.localeCompare(a.when));
  const entry=rows.find(row=>row.id===rcOpeningEdit)||{};
  const category=entry.category||categories[0];
  const summary=categories.map(type=>{
    const group=rows.filter(row=>row.category===type);
    if(!group.length)return '';
    if(type==='Cash in hand'||type==='Bank')return '<div><b>'+esc(type)+'</b> '+rateMoney(group.reduce((sum,row)=>sum+n(row.amount),0))+'</div>';
    const qty=group.reduce((sum,row)=>sum+n(row.pieces),0);
    const weight=group.reduce((sum,row)=>sum+n(row.weight),0);
    return '<div><b>'+esc(type)+'</b> '+qty+' pcs · '+fmt(weight)+' g</div>';
  }).join('');
  const products=money?[]:rcDocs('retail-product');
  const history=rows.map(row=>[
    esc(row.when),esc(row.category),esc(row.description),row.pieces||'—',
    row.weight?fmt(row.weight)+' g':'—',row.purity?row.purity+'%':'—',
    row.amount?rateMoney(row.amount):'—',esc(row.notes||''),
    (money||!['Finished jewellery','Other stock'].includes(row.category)
      ?'<button type="button" class="gl-icon-act" data-gl-ico="edit" title="Edit Opening Entry" aria-label="Edit Opening Entry" data-opening-id="'+esc(row.id)+'" onclick="rcEditOpening(this.dataset.openingId)">✏️</button>'
      :openingStockLotAction(row,products))
    +' <button type="button" class="gl-icon-act danger" data-gl-ico="del" title="Delete Opening Entry" aria-label="Delete Opening Entry" data-opening-id="'+esc(row.id)+'" onclick="rcDeleteOpening(this.dataset.openingId)">🗑️</button>'
  ]);
  return '<section class="panel"><h2>'+ (entry.id?'Edit opening entry':'Add opening entry')+'</h2>'
    +'<form id="rcShopOpeningForm" onsubmit="rcSaveOpening(event)">'
    +'<div class="rb-record-grid">'+rbInput('Effective date','when',entry.when||rbNow().slice(0,10),'date','required')
    +'<label class="rb-field"><span>Category</span><select name="category" onchange="rcOpeningFields(this.form)">'+rbOptions(categories,category)+'</select></label>'
    +rbInput('Account or item name','description',entry.description||'','text','required maxlength="120"')
    +rbInput(money?'Opening amount · ₹':'Opening stock value · ₹','amount',entry.amount??'','number',money?'required min="0" step=".01"':'min="0" step=".01"')
    +(money?'':rbInput('Pieces','pieces',entry.pieces??'','number','min="0" step="1"')
    +rbInput('Weight · g','weight',entry.weight??'','number','min="0" step=".001"')
    +rbInput('Purity · %','purity',entry.purity??'','number','min="0" max="100" step=".01"'))
    +rbInput('Notes','notes',entry.notes||'','text','maxlength="300"')
    +'</div><div class="right"><button type="button" onclick="rcEditOpening(\'\')">Clear</button> <button class="primary">Save opening entry</button></div></form></section>'
    +'<section class="panel"><h2>Opening balances and stock</h2><div class="rb-record-grid">'+summary+'</div>'
    +(history.length?'<div class="rb-total-history">'+table(['Date','Category','Account / item','Pieces','Weight','Purity','Value','Notes','Action'],history)+'</div>':'<p>No opening entries yet.</p>')+'</section>';
}
window.rcOpeningFields=function(form){
  const isMoney=['Cash in hand','Bank'].includes(form.elements.category.value);
  for(const key of ['pieces','weight','purity']){
    const input=form.elements[key];
    if(!input)continue;
    input.disabled=isMoney;
    input.closest('label').classList.toggle('hidden',isMoney);
  }
  form.elements.amount.required=isMoney;
};
window.rcEditOpening=function(id){
  if(!rbCanLeave())return;
  rcOpeningEdit=id;
  render();
};
window.rcDeleteOpening=async function(id){
  if(!session||!goldleafContext?.has_access||workspaceMode!=='retail')return;
  const cleanId=String(id||'').trim();
  const idx=(db.retailDocuments||[]).findIndex(row=>row&&(row.kind||row.type)==='retail-shop-opening'&&String(row.id)===cleanId);
  if(idx<0)return say('Opening entry not found.');
  const target=db.retailDocuments[idx];
  if(window.rvLots?.().some(lot=>String(lot.openingId||'')===String(target.id)))return say('This opening entry is already linked to a stock lot and cannot be deleted.');
  const label=(target.category||'Opening')+' · '+(target.description||'')+(target.weight?' ('+fmt(target.weight)+' g)':'');
  if(!(await glModalConfirm('Delete opening entry "'+label+'"?')))return;
  db.retailDocuments.splice(idx,1);
  if(String(rcOpeningEdit)===cleanId)rcOpeningEdit='';
  let saving;
  try{saving=save()}catch(error){saving=Promise.reject(error)}
  render();
  rcSaveStatus(saving,'Deleted opening entry');
};
window.rcSaveOpening=function(event){
  event.preventDefault();
  if(!session||!goldleafContext?.has_access||workspaceMode!=='retail')return;
  const form=event.currentTarget;
  if(!form.reportValidity())return;
  const data=Object.fromEntries(new FormData(form));
  if(!RC_OPENING_TYPES.includes(data.category)||!data.description.trim())return say('Enter a category and account or item name.');
  const isMoney=['Cash in hand','Bank'].includes(data.category);
  const amount=n(data.amount), pieces=n(data.pieces), weight=n(data.weight), purity=n(data.purity);
  if(isMoney?amount<=0:(pieces<=0&&weight<=0))return say(isMoney?'Enter a positive opening amount.':'Enter the opening pieces or weight.');
  const now=new Date().toISOString();
  const old=rcDocs('retail-shop-opening').find(row=>row.id===rcOpeningEdit);
  if(old&&window.rvLots?.().some(lot=>lot.openingId===old.id))return say('This opening entry is already linked to a stock lot.');
  const row={id:old?.id||crypto.randomUUID(),kind:'retail-shop-opening',accountType:'customer',when:data.when,
    category:data.category,description:data.description.trim(),amount,pieces,weight,purity,notes:data.notes.trim(),
    createdAt:old?.createdAt||now,updatedAt:now};
  if(old)db.retailDocuments[db.retailDocuments.indexOf(old)]=row;
  else db.retailDocuments.push(row);
  rcOpeningEdit='';
  let saving;
  try{saving=save()}catch(error){saving=Promise.reject(error)}
  render();
  rcSaveStatus(saving,'Retail opening entry');
};

window.rcAutoFillTagCodes=function(){
  const existing=new Set(rcDocs('retail-tagging').map(t=>String(t.tagCode||'').trim().toUpperCase()));
  let seq=rcDocs('retail-tagging').length+1;
  document.querySelectorAll('#rcTagRows .rc-tag-row').forEach(row=>{
    const inp=row.querySelector('[data-tag="tagCode"]');
    if(!inp||inp.value.trim())return;
    const p=rcDocs('retail-product').find(z=>z.id===row.querySelector('[data-tag="productId"]')?.value);
    const prefix=(p?.tagPrefix||'GL').replace(/[^A-Za-z0-9-]/g,'').toUpperCase()||'GL';
    let num=Math.max(seq,Number(p?.tagNextNumber)||1);
    let candidate='';
    do{
      candidate=prefix+'-'+String(num).padStart(4,'0');
      num++;
    }while(existing.has(candidate));
    existing.add(candidate);
    seq=num;
    inp.value=candidate;
  });
};
window.rcDeleteTag=async function(id){
  const t=rcDocs('retail-tagging').find(z=>z.id===id);
  if(!t)return say('Tag not found.');
  if(t.supplierReturnId||t.supplierPartialReturnId)return say('Cancel the supplier return before deleting this tag.');
  if(t.status==='Sold'||t.status==='Partially Sold'||(t.partialSales&&t.partialSales.length))return say('Tag '+t.tagCode+' has active sales bill(s). Delete or edit those bills first.');
  if(!(await glModalConfirm('Delete tag '+t.tagCode+' ('+(t.product||'item')+')?')))return;
  if(typeof window.glRequireOtp==='function'&&!(await window.glRequireOtp('otpTagEdit','Tag Delete','Delete tag '+t.tagCode)))return;
  const prevTag=JSON.parse(JSON.stringify(t));
  if(!Array.isArray(db.deletedRetailDocumentIds))db.deletedRetailDocumentIds=[];
  if(!db.deletedRetailDocumentIds.includes(String(id)))db.deletedRetailDocumentIds.push(String(id));
  db.retailDocuments=(db.retailDocuments||[]).filter(z=>z&&z.id!==id);
  if(t.lotEntry){
    const lot=rcDocs('retail-lot').find(l=>String(l.entryNo||'').trim().toLowerCase()===String(t.lotEntry||'').trim().toLowerCase());
    if(lot&&lot.status==='Closed'){
      const remTags=rcDocs('retail-tagging').filter(x=>String(x.lotEntry||'').trim().toLowerCase()===String(lot.entryNo||'').trim().toLowerCase());
      lot.status=remTags.length?'Partial':'Open';
      lot.updatedAt=new Date().toISOString();
    }
  }
  if(rcTagEdit===id)rcTagEdit='';
  save();
  window.glPushRecordChange?.({module:'Stock Tag',action:'Deleted',docNo:t.tagCode,partyName:t.product||'Item',partyLabel:'Product',newWt:n(t.grossWeight),extra:(t.huid?'HUID '+t.huid:''),route:'Stock & Tagging',undo:{collection:'retailDocuments',id,actionType:'restore',prevRecord:prevTag}});
  if(window.rvRefreshStockHub&&(page==='Stock & Tagging'||page==='Tagging'))window.rvRefreshStockHub();
  else render();
  say('Tag '+t.tagCode+' deleted.');
};
window.rcDuplicateTag=function(id){
  const t=rcDocs('retail-tagging').find(z=>z.id===id);
  if(!t)return;
  rcTagEdit='';
  rcTagMode=t.entryMode==='item'?'item':'gram';
  const copy=Object.assign({},t,{id:'',tagCode:'',huid:'',rfidUid:'',status:'In stock',soldBySaleId:'',soldBillNo:'',soldAt:''});
  window.__rcTagPreserveBatch=[copy];
  if(window.rvToggleTagCreate)window.rvToggleTagCreate(true,true);
  if(window.rvStockOpen)window.rvStockOpen('tagging');
  setTimeout(()=>{
    const container=document.getElementById('rcTagRows');
    if(container){
      const rcInp=document.querySelector('#rcTagBatchForm [name="rowCount"]');
      if(rcInp)rcInp.value=1;
      if(window.rcAutoFillTagCodes)window.rcAutoFillTagCodes();
      document.getElementById('rcTagBatchForm')?.scrollIntoView({behavior:'smooth',block:'start'});
    }
  },40);
};

function rcIsStockRoofSection(section){
  return ['Stock & Tagging','Tagging','Stock Verification','Lot Entry'].includes(section);
}
function rcStandaloneScreen(section){
  const isStock=rcIsStockRoofSection(section);
  const title=isStock?'Stock & Tagging':section;
  let body='';
  if(section==='Estimation / Quotation')body=rcQuoteForm();
  else if(section==='Products')body=rcProductsView();
  else if(isStock){
    if(window.rvUnifiedStockScreen)body=window.rvUnifiedStockScreen(section);
    else if(section==='Stock Verification'&&window.rvView)body=window.rvView();
    else if(section==='Lot Entry'&&window.rvLotView)body=window.rvLotView();
    else body=window.rvTaggingScreen?window.rvTaggingScreen():rcTaggingView();
  }else body=rcChitView();
  return '<div class="rc-screen rb-screen rc-standalone"><header class="rb-header"><div><div class="eyebrow">GOLDLEAF · RETAIL</div><h1>'+esc(title)+'</h1></div><div class="rb-tools"><button type="button" onclick="if(rbCanLeave())go(\'Dashboard\')">Home</button><button type="button" onclick="if(rbCanLeave())go(\'Rate Book\')">Rates</button><button type="button" class="theme-toggle" onclick="toggleTheme()">'+(appTheme==='dark'?'☀':'☾')+'</button></div></header><main class="rc-content">'+body+'</main></div>';
}
window.rcStandaloneScreen=rcStandaloneScreen;window.rcChitView=rcChitView;window.rcProductsView=rcProductsView;window.rcTaggingView=rcTaggingView;window.rcQuoteForm=rcQuoteForm;
window.rcOpenStandalone=function(section,subTab=''){
  if(!['Products','Estimation / Quotation','Stock & Tagging','Tagging','Stock Verification','Lot Entry','Chit'].includes(section)||!rbCanLeave())return;
  workspaceMode='retail';
  localStorage.setItem('goldleaf-workspace-mode','retail');
  rcEstimateEdit='';rcProductEdit='';rcTagEdit='';rcChitEdit='';
  rcOpeningEdit='';
  if(rcIsStockRoofSection(section)){
    if(window.rvSyncInitialStockSection)window.rvSyncInitialStockSection(section,subTab);
    page='Stock & Tagging';
  }else{
    page=section;
  }
  window.goldleafRememberView?.();
  render();
  window.scrollTo?.(0,0);
};

window.rcOpen=function(section){
  if(!session||!goldleafContext?.has_access){say('Please sign in first.');return;}
  if(!RC_SECTIONS.includes(section)||!rbCanLeave())return;rcSection=rbSection=section;localStorage.setItem('goldleaf-retail-section',section==='Sales Return'?'Bill':section);rcEstimateEdit='';edit=null;page='Sales Entry';window.goldleafRememberView?.();render();window.scrollTo?.(0,0)};
const rcOldDirty=window.rbDirty;window.rbDirty=function(){return rcOldDirty()||!!document.querySelector('.rc-screen form[data-entry-dirty="1"]')};const rcOldCanLeave=window.rbCanLeave;window.rbCanLeave=function(){return !document.querySelector('.rc-screen form[data-entry-dirty="1"]')?rcOldCanLeave():(typeof window.glCheckCanLeave==='function'?window.glCheckCanLeave(true):true)};
document.addEventListener('input',e=>{if(e.target.closest?.('.rc-screen form'))e.target.closest('.rc-screen form').dataset.entryDirty='1';if(e.target.closest?.('#rcEstimateForm'))rcRecalc()});document.addEventListener('change',e=>{if(e.target.closest?.('.rc-screen form'))e.target.closest('.rc-screen form').dataset.entryDirty='1';if(e.target.closest?.('#rcEstimateForm'))rcRecalc()});
const RC_PAGES={'Products':'Products','Retail Products':'Products','Stock & Tagging':'Stock & Tagging','Tagging':'Tagging','Retail Tagging':'Tagging','Stock Verification':'Stock Verification','Lot Entry':'Lot Entry','Estimation / Quotation':'Estimation / Quotation','Retail Estimation':'Estimation / Quotation','Chit':'Chit','Retail Chit':'Chit'};
window.rcStockSidebarOpen=window.rcStockSidebarOpen??false;
function rcNavigation(){
  const nav=document.getElementById('nav');if(!nav)return;
  nav.querySelectorAll('[data-rc-sidebar],[data-rc-estimate-nav],[data-rc-stock-sub]').forEach(b=>b.remove());
  const more=document.getElementById('moreMenu');
  if(more)more.querySelectorAll('[data-rc-nav]').forEach(b=>b.remove());
  if(!session||!goldleafContext?.has_access||workspaceMode!=='retail')return;
  const anchor=nav.querySelector('button[aria-label*="Sales"]')||nav.querySelector('button:nth-child(2)')||nav.firstElementChild;
  const fragment=document.createDocumentFragment();
  const isStockActive=rcIsStockRoofSection(page);
  let stockBtn=null;
  const openStockFlyout=(targetBtn)=>{
    if(typeof window.glOpenNavFlyout==='function'&&window.rvStockSidebarSubmenuHtml){
      window.glOpenNavFlyout({
        id:'stock',
        anchorEl:targetBtn,
        title:'Stock & Tagging',
        html:window.rvStockSidebarSubmenuHtml(),
        wide:true,
        onClose:()=>{window.rcStockSidebarOpen=false;}
      });
    }
  };
  for(const [label,icon] of [['Estimation / Quotation','estimate'],['Products','plans'],['Stock & Tagging','tagging'],['Chit','chit']]){
    const button=document.createElement('button');button.type='button';button.dataset.rcSidebar=label;
    button.setAttribute('aria-label',label);button.title=label;
    const active=(label==='Stock & Tagging')?isStockActive:(page===label||page==='Retail '+label);
    button.classList.toggle('active',active);
    if(active)button.setAttribute('aria-current','page');
    if(label==='Stock & Tagging'){
      stockBtn=button;
      const isOpen=typeof window.glIsNavFlyoutOpen==='function'&&window.glIsNavFlyoutOpen('stock');
      button.setAttribute('aria-expanded',String(isOpen));
      button.onclick=()=>{
        if(isStockActive){
          if(typeof window.glIsNavFlyoutOpen==='function'&&window.glIsNavFlyoutOpen('stock')){
            window.glCloseNavFlyout?.();
          }else{
            openStockFlyout(button);
          }
        }else{
          window.__glPendingFlyout='stock';
          rcOpenStandalone('Stock & Tagging');
        }
      };
      button.innerHTML='<span class="nav-icon">'+erpIcon(icon)+'</span><span class="erp-nav-label" style="display:flex;align-items:center;justify-content:space-between;width:100%"><span>Stock &amp; Tagging</span><small style="opacity:.75;font-size:10px">'+(isOpen?'▾':'▸')+'</small></span>';
      fragment.append(button);
    }else{
      button.onclick=()=>rcOpenStandalone(label);
      button.innerHTML='<span class="nav-icon">'+erpIcon(icon)+'</span><span class="erp-nav-label">'+esc(label)+'</span>';
      fragment.append(button);
    }
  }
  if(anchor)anchor.after(fragment);
  else nav.append(fragment);
  if(stockBtn&&window.__glPendingFlyout==='stock'){
    window.__glPendingFlyout='';
    requestAnimationFrame(()=>openStockFlyout(stockBtn));
  }
  if(more){
    for(const label of ['Estimation / Quotation','Products','Stock & Tagging','Chit']){
      const button=document.createElement('button');button.type='button';button.dataset.rcNav=label;
      button.textContent=label;button.onclick=()=>{more.classList.remove('open');rcOpenStandalone(label)};more.append(button);
    }
  }
  erpFilterNavigation(erpNavQuery);
}
const rcPreviousRender=window.render;
window.render=function(){
  if(!session||typeof goldleafContext==='undefined'||!goldleafContext?.has_access){
    rcNavigation();
    return rcPreviousRender();
  }
  const active=page==='Sales Entry'&&workspaceMode==='retail';
  if(active)rcSection=RC_SECTIONS.includes(rbSection)?rbSection:'Bill';
  const result=rcPreviousRender(),section=RC_PAGES[page]||null;
  if(section){
    const appEl=document.getElementById('app');
    if(appEl) appEl.innerHTML=rcStandaloneScreen(section);
    document.body.classList.add('rb-active','rc-active');document.body.dataset.erpPage='Retail';
    if(section==='Estimation / Quotation'){
      rcRecalc();
      if(typeof window.rcInitEstSplitter === 'function') window.rcInitEstSplitter();
    }
    if(section==='Chit'&&rcChitTab==='Entry')rcEntryPlan(document.getElementById('rcEntryMapping')?.value||'');
  }else if(active){
    const appEl=document.getElementById('app');
    if(appEl) appEl.innerHTML=rcRetailScreen();
    document.body.classList.add('rb-active','rc-active');document.body.dataset.erpPage='Retail';
    const sf=document.getElementById('customerSaleForm');if(sf?.dataset.retailBill&&typeof rbRecalc==='function')rbRecalc(sf);
    const rf=document.getElementById('rbRecordForm');if(rf?.dataset.kind==='metal'&&typeof rbMetalCalc==='function')rbMetalCalc(rf);if(rf?.dataset.kind==='return'&&typeof rbReturnCalc==='function')rbReturnCalc(rf);
  }else document.body.classList.remove('rc-active');
  rcNavigation();
  return result;
};
const rcStyle=document.getElementById('glRcStyleLink')||(()=>{const l=document.createElement('link');l.id='glRcStyleLink';l.rel='stylesheet';l.href='./retail-estimate-chit.css?v='+RC_VERSION;document.head.append(l);return l;})();
const rcHistoryPrevious=window.updateHistoryView;window.updateHistoryView=function(){return rcHistoryPrevious().replace('Goldleaf v2.7.0','Goldleaf v'+RC_VERSION).replace('v2.7.0 · 7 Nov 2026 · Current','v2.7.0 · 7 Nov 2026').replace('<h2>Update history</h2><article class="release-note"><h3>v2.10.42 · Current</h3><ul><li>Auto-hide header Update button once updated across all screens.</li><li>Added update success celebratory confirmation banner and notifications.</li></ul></article><article class="release-note"><h3>v2.10.41</h3><ul><li>Added "The Office Up to Speed" update notification for mobile and desktop app, featuring new version loaded promotion with Update and Not Now controls.</li><li>Automatic update detection with service worker sync and toolbar update pill.</li></ul></article><article class="release-note"><h3>v2.10.40</h3><ul><li>Customer Sale Entry bill details and jewellery items redesigned into compact Left &amp; Right cards for mobile comfort.</li><li>Desktop app install enhancements with standalone PWA support.</li></ul></article><article class="release-note"><h3>v2.10.39</h3><ul><li>Compact mobile Estimation & Quotation metadata layout: converted tall scrolling header into small neat cards arranged left and right in 2 columns.</li></ul></article><article class="release-note"><h3>v2.10.38</h3><ul><li>Added central Old Gold Types management to the Settings page with full view, edit, reset, delete and type creation controls.</li><li>Old Gold Exchange Details in Estimation & Quotation dynamically syncs with the central Old Gold Types settings.</li></ul></article>','<h2>Update history</h2><article class="release-note"><h3>v2.8.7 · 7 Nov 2026 · Current</h3><ul><li>Products and Chit are independent Retail sidebar pages below Sales and Purchase. Each page shows only its own workflow; returning to Sales restores sales content.</li></ul></article><article class="release-note"><h3>v2.8.5 · 7 Nov 2026</h3><ul><li>Added dedicated Retail Products, Tagging and Chit pages to the left navigation and kept them scrollable on mobile.</li></ul></article><article class="release-note"><h3>v2.8.4 · 7 Nov 2026</h3><ul><li>Added separate Retail toolbar pages for Estimation / Quotation, Tagging and Chit, with improved full-page scrolling.</li></ul></article><article class="release-note"><h3>v2.8.3 · 7 Nov 2026</h3><ul><li>Moved Retail Estimation / Quotation into the main navigation beside Rate Book for quicker access.</li></ul></article><article class="release-note"><h3>v2.8.2 · 7 Nov 2026</h3><ul><li>Rate-based Retail estimates now use saved purity-specific prices.</li></ul><article class="release-note"><h3>v2.8.1 · 7 Nov 2026</h3><ul><li>Retail Rate Entry now uses manually entered per-purity prices and a dated AM/PM history.</li><li>Retail sales and estimates use the saved purity-specific rates.</li></ul><article class="release-note"><h3>v2.8.0 · 7 Nov 2026</h3><ul><li>Retail now includes saved estimation and quotation, PDF printing, history and bill conversion.</li><li>Added Retail product master and item tagging with barcode, weights, purity, stock state and item details.</li><li>Added Retail chit groups, installment types, customer mappings, payment entry and printable receipts.</li><li>New Retail records sync in the shop cloud ledger and stay separate from Wholesale.</li></ul></article>')};
render();
const rcHistoryV2100=window.updateHistoryView;window.updateHistoryView=function(){let h=rcHistoryV2100().replace('Goldleaf v2.9.1','Goldleaf v'+RC_VERSION).replace('<h3>v2.10.0 · 8 Nov 2026 · Current</h3>','<h3>v2.10.0 · 8 Nov 2026</h3>');return h.replace('<h2>Update history</h2>','<h2>Update history</h2><article class="release-note"><h3>v2.10.4 · 8 Nov 2026 · Current</h3><ul><li>Carry the shop reset token onto Retail document records so Product, Tagging and Chit writes pass the database reset guard.</li><li>Product, Tagging, Chit and quotation saves now show the actual cloud-write error when a save stays on the device.</li></ul></article><article class="release-note"><h3>v2.10.3 · 8 Nov 2026</h3><ul><li>Chit saves wait for cloud-sync completion before reporting success.</li><li>Cloud merge retains Retail documents across devices.</li></ul></article><article class="release-note"><h3>v2.10.2 · 8 Nov 2026</h3><ul><li>Cloud sync now merges Retail Chit, Products, Tagging and Estimation records.</li></ul></article><article class="release-note"><h3>v2.10.1 · 8 Nov 2026</h3><ul><li>Fixed Group, Type and Mapping forms being squeezed into a nested grid; compacted the Chit overview cards across desktop and mobile.</li><li>New Chit types no longer enforce a one-plan-per-customer limit unless a limit is entered.</li></ul></article><article class="release-note"><h3>v2.10.0 · 8 Nov 2026</h3><ul><li>Expanded Retail Chit with Digi Gold, Digi Silver, Fixed, Flexi, One Time Investment, Fixed Interest and Custom plans.</li><li>Added group and scheme rules, customer mapping, due tracking, manual metal testing, advance/bonus/refund/closure entries and printable receipts.</li></ul></article>')};







function rcSettingsOldGoldTypesPanel(){
  const types = rcGetAllOldGoldTypesForSettings();
  const rows = types.map((t) => {
    const isGold = t.metal !== 'Silver';
    const metalBadge = isGold 
      ? '<span class="rc-og-badge rc-og-badge-gold">🪙 Gold (24K)</span>' 
      : '<span class="rc-og-badge rc-og-badge-silver">🥈 Silver (Pure)</span>';
    const originBadge = t.isBuiltin
      ? (t.isCustomized ? '<span class="rc-og-badge rc-og-badge-builtin" title="Default type modified">Default (Modified)</span>' : '<span class="rc-og-badge rc-og-badge-builtin">Default</span>')
      : '<span class="rc-og-badge rc-og-badge-custom">Custom</span>';
    const isCashSrc = t.rateSource === 'cashRate';
    const rateSource = isCashSrc
      ? (isGold ? '💵 Cash Rate (24K Gold)' : '💵 Cash Rate (Silver)')
      : (isGold ? '📖 Rate Book (24K Gold)' : '📖 Rate Book (Pure Silver)');
    
    let actionButtons = '<button type="button" class="gl-icon-act" data-gl-ico="edit" title="Edit Old Gold Type" aria-label="Edit Old Gold Type" onclick="rcOpenOldGoldTypeModal(\'' + esc(t.name) + '\')">✏️</button>';
    if(!t.isBuiltin){
      actionButtons += '<button type="button" class="gl-icon-act danger" data-gl-ico="del" title="Delete Old Gold Type" aria-label="Delete Old Gold Type" onclick="rcDeleteOldGoldTypeAction(\'' + esc(t.name) + '\')">🗑️</button>';
    } else if(t.isCustomized){
      actionButtons += '<button type="button" class="gl-icon-act" data-gl-ico="reset" title="Reset to Default" aria-label="Reset to Default" onclick="rcResetOldGoldTypeAction(\'' + esc(t.name) + '\')">↺</button>';
    }
    
    return '<tr>'
      + '<td><b class="rc-og-type-title">' + esc(t.name) + '</b></td>'
      + '<td>' + metalBadge + '</td>'
      + '<td><span class="rc-og-touch-val">' + Number(t.touch).toFixed(t.touch % 1 ? 2 : 1) + '%</span></td>'
      + '<td><span class="rc-og-rate-base">' + rateSource + '</span></td>'
      + '<td>' + originBadge + '</td>'
      + '<td><div class="rc-og-settings-actions">' + actionButtons + '</div></td>'
      + '</tr>';
  }).join('');

  return '<section class="panel rc-settings-og-panel">'
    + '<div class="rc-settings-og-head">'
    + '<div>'
    + '<h2>🪙 Old Gold Types</h2>'
    + '<p class="hint">Manage Old Gold Exchange types, metal category (Gold 24K pure rate / Silver pure rate), and default touch purity (%) used across Estimation & Quotation.</p>'
    + '</div>'
    + '<button type="button" class="rc-settings-add-btn" onclick="rcOpenOldGoldTypeModal(\'\')">＋ Add Old Gold Type</button>'
    + '</div>'
    + '<div class="rc-og-settings-table-wrap">'
    + '<table class="rc-og-settings-table">'
    + '<thead>'
    + '<tr>'
    + '<th>Type Name</th>'
    + '<th>Metal Category</th>'
    + '<th>Default Touch (%)</th>'
    + '<th>Pure Rate Source</th>'
    + '<th>Type Origin</th>'
    + '<th style="text-align:right">Actions</th>'
    + '</tr>'
    + '</thead>'
    + '<tbody>'
    + (rows || '<tr><td colspan="6" style="text-align:center;padding:16px;color:#94a3b8">No types configured</td></tr>')
    + '</tbody>'
    + '</table>'
    + '</div>'
    + '</section>';
}

const rcSettingsPrevious = window.settingsView;
window.settingsView = function(){
  let html = rcSettingsPrevious ? rcSettingsPrevious() : '';
  const ogPanel = rcSettingsOldGoldTypesPanel();
  if(html.includes('<section class="panel"><h2>Backup & setup</h2>')){
    html = html.replace('<section class="panel"><h2>Backup & setup</h2>', ogPanel + '<section class="panel"><h2>Backup & setup</h2>');
  } else {
    html += ogPanel;
  }
  return html;
};


// --- v2.21.0: 2C+ Accordion, Multi-Customer Counter Tabs & Draggable Website Splitter ---
(function () {
  window.rcQuoteTabs = window.rcQuoteTabs || [{ id: 'qt-1', label: 'Customer 1', draft: null, editId: null, items: null, ogItems: [] }];
  window.rcQuoteActiveTabId = window.rcQuoteActiveTabId || 'qt-1';
  window.rcEstAccState = window.rcEstAccState || { rcAccCust: false, rcAccItems: false, rcAccPay: false };

  function snapshotActiveTab() {
    const tab = window.rcQuoteTabs.find(t => t.id === window.rcQuoteActiveTabId);
    const form = document.getElementById('rcEstimateForm');
    if (!tab || !form) return;
    try {
      const snap = rcEstimateRead(form);
      const custName = snap.customerId ? (typeof accountName === 'function' ? accountName(snap.customerId, 'customer') : '') : '';
      tab.draft = snap;
      tab.editId = typeof rcEstimateEdit !== 'undefined' ? rcEstimateEdit : null;
      tab.items = Array.isArray(snap.items) ? JSON.parse(JSON.stringify(snap.items)) : [];
      tab.ogItems = Array.isArray(typeof rcOldGoldItems !== 'undefined' ? rcOldGoldItems : []) ? JSON.parse(JSON.stringify(rcOldGoldItems)) : [];
      tab.label = (snap.documentNo ? snap.documentNo.slice(0, 12) + ' · ' : '') + (custName ? custName.split(' ')[0] : 'Customer');
    } catch (_) {}
  }

  window.rcGetEstRuntime = function () {
    return {
      editId: typeof rcEstimateEdit !== 'undefined' ? rcEstimateEdit : '',
      mode: typeof rcQuoteMode !== 'undefined' ? rcQuoteMode : 'tag',
      itemsCache: typeof rcQuoteItemsCache !== 'undefined' ? rcQuoteItemsCache : [],
      ogItems: typeof rcOldGoldItems !== 'undefined' ? rcOldGoldItems : [],
      ogEditId: typeof rcOldGoldEditId !== 'undefined' ? rcOldGoldEditId : '',
      ogLocked: typeof rcOldGoldFormLocked !== 'undefined' ? rcOldGoldFormLocked : false,
      syncedId: typeof rcOldGoldSyncedQuoteId !== 'undefined' ? rcOldGoldSyncedQuoteId : null
    };
  };
  window.rcSetEstRuntime = function (next) {
    if (!next || typeof next !== 'object') return;
    if ('editId' in next && typeof rcEstimateEdit !== 'undefined') rcEstimateEdit = next.editId || '';
    if ('mode' in next && typeof rcQuoteMode !== 'undefined') rcQuoteMode = next.mode || 'tag';
    if ('itemsCache' in next && typeof rcQuoteItemsCache !== 'undefined') rcQuoteItemsCache = next.itemsCache || [];
    if ('ogItems' in next && typeof rcOldGoldItems !== 'undefined') rcOldGoldItems = next.ogItems || [];
    if ('ogEditId' in next && typeof rcOldGoldEditId !== 'undefined') rcOldGoldEditId = next.ogEditId || '';
    if ('ogLocked' in next && typeof rcOldGoldFormLocked !== 'undefined') rcOldGoldFormLocked = !!next.ogLocked;
    if ('syncedId' in next && typeof rcOldGoldSyncedQuoteId !== 'undefined') rcOldGoldSyncedQuoteId = next.syncedId;
  };

  window.rcQuoteTabsBarMarkup = function (q) {
    const active = window.rcQuoteTabs.find(t => t.id === window.rcQuoteActiveTabId) || window.rcQuoteTabs[0];
    if (active && q) {
      const cname = q.customerId && typeof accountName === 'function' ? accountName(q.customerId, 'customer') : '';
      active.label = (q.documentNo ? String(q.documentNo).slice(0, 12) + (cname ? ' · ' + cname.split(' ')[0] : '') : (cname || active.label));
    }
    return '<div class="rc-mtab-bar" role="tablist" aria-label="Customer estimation tabs">'
      + '<div class="rc-mtab-strip">'
      + window.rcQuoteTabs.map(t => {
          const isAct = t.id === window.rcQuoteActiveTabId;
          return '<div class="rc-mtab ' + (isAct ? 'active' : '') + '" onclick="rcQuoteSwitchTab(\'' + esc(t.id) + '\')" role="tab" aria-selected="' + isAct + '">'
            + (isAct ? '<span class="rc-mtab-dot"></span>' : '')
            + '<span>' + esc(t.label || 'Customer') + '</span>'
            + (window.rcQuoteTabs.length > 1 ? '<button type="button" class="rc-mtab-x" onclick="event.stopPropagation();rcQuoteCloseTab(\'' + esc(t.id) + '\')" title="Close tab" aria-label="Close tab">×</button>' : '')
            + '</div>';
        }).join('')
      + '</div>'
      + '<button type="button" class="gl-icon-act primary rc-mtab-add" data-gl-ico="plus" onclick="rcQuoteAddTab()" title="New Customer Tab" aria-label="New Customer Tab">＋</button>'
      + '</div>';
  };

  window.rcQuoteAddTab = function () {
    snapshotActiveTab();
    const id = 'qt-' + Date.now();
    const num = window.rcQuoteTabs.length + 1;
    window.rcQuoteTabs.push({ id, label: 'Customer ' + num, draft: null, editId: null, items: [], ogItems: [] });
    window.rcQuoteActiveTabId = id;
    if (typeof rcEstimateEdit !== 'undefined') rcEstimateEdit = '';
    if (typeof rcQuoteItemsCache !== 'undefined') rcQuoteItemsCache = [];
    if (typeof rcOldGoldItems !== 'undefined') rcOldGoldItems = [];
    if (typeof rcOldGoldEditId !== 'undefined') rcOldGoldEditId = '';
    if (typeof rcOldGoldFormLocked !== 'undefined') rcOldGoldFormLocked = false;
    if (typeof rcOldGoldSyncedQuoteId !== 'undefined') rcOldGoldSyncedQuoteId = '__tab_' + id;
    render();
    if (typeof say === 'function') say('Opened new customer tab (Customer ' + num + ').');
  };

  function customerDisplayLabel(c) {
    if (!c) return '';
    return [c.name, c.mobile || c.phone || c.alternatePhone, c.city].filter(Boolean).join(' · ');
  }

  window.rcQuoteCustSearchInput = function (input) {
    const form = input?.closest('form');
    const box = document.getElementById('rcQuoteCustMatches');
    const hid = form?.elements?.customerId;
    if (!form || !box || !hid) return;
    const raw = String(input.value || '');
    const query = raw.trim();
    const curCust = hid.value ? (db.customers || []).find(c => c.id === hid.value) : null;
    if (curCust && raw.trim() !== customerDisplayLabel(curCust)) {
      hid.value = '';
    }
    if (typeof window.rcQRetSyncScope === 'function') window.rcQRetSyncScope(form, false);
    const qLower = query.toLowerCase();
    const digits = v => String(v || '').replace(/\D/g, '');
    const qDigits = digits(query);
    const words = qLower.split(/\s+/).filter(Boolean);
    const matches = (db.customers || []).filter(c => {
      if (!query) return true;
      const name = String(c.name || '').toLowerCase();
      const nums = [c.mobile, c.phone, c.alternatePhone].map(digits).filter(Boolean);
      if (qDigits && /^[+()\d\s.-]+$/.test(query)) return nums.some(num => num.includes(qDigits));
      return words.every(w => name.includes(w) || (digits(w) && /^[+()\d.-]+$/.test(w) && nums.some(num => num.includes(digits(w)))));
    });
    const seen = new Set();
    const unique = [];
    for (const c of matches) {
      const k = String(c.name || '').trim().toLowerCase() + '::' + (digits(c.mobile || c.phone || c.alternatePhone) || c.id);
      if (seen.has(k)) continue;
      seen.add(k);
      unique.push(c);
      if (unique.length >= 10) break;
    }
    if (!unique.length && !query) {
      box.hidden = true;
      box.innerHTML = '';
      return;
    }
    box.hidden = false;
    box.innerHTML = unique.length
      ? unique.map(c => '<button type="button" class="rc-v2c-cust-opt" role="option" data-customer-id="' + esc(c.id) + '" onclick="rcQuoteSelectCustMatch(this)">' + esc(customerDisplayLabel(c)) + '</button>').join('')
      : '<small class="rc-v2c-cust-empty" role="status">No matching customer — tap ＋ to add</small>';
  };

  window.rcQuoteCustSearchKey = function (event) {
    const box = document.getElementById('rcQuoteCustMatches');
    if (!box) return;
    if (event.key === 'Escape') { box.hidden = true; return; }
    const first = box.hidden ? null : box.querySelector('button.rc-v2c-cust-opt');
    if (event.key === 'Enter') event.preventDefault();
    if (first && (event.key === 'ArrowDown' || event.key === 'Enter')) {
      event.preventDefault();
      if (event.key === 'Enter') first.click();
      else first.focus();
    }
  };

  window.rcQuoteSelectCustMatch = function (btn) {
    const form = document.getElementById('rcEstimateForm');
    const hid = form?.elements?.customerId;
    const inp = document.getElementById('rcQuoteCustInput');
    const box = document.getElementById('rcQuoteCustMatches');
    const cid = btn?.dataset?.customerId || '';
    const cust = (db.customers || []).find(c => c.id === cid);
    if (!form || !hid || !cust) return;
    hid.value = cust.id;
    if (inp) inp.value = customerDisplayLabel(cust);
    if (box) { box.hidden = true; box.innerHTML = ''; }
    if (typeof window.rcEstimateCustomerChanged === 'function') window.rcEstimateCustomerChanged(hid);
  };

  if (!window.__rcCustComboCloseBound) {
    window.__rcCustComboCloseBound = true;
    document.addEventListener('click', e => {
      if (!e.target?.closest?.('.rc-v2c-cust-combo')) {
        const box = document.getElementById('rcQuoteCustMatches');
        if (box) box.hidden = true;
      }
    });
  }

  const prevUseAddedCust = window.rbUseAddedCustomer;
  window.rbUseAddedCustomer = function (customer) {
    const estForm = document.getElementById('rcEstimateForm');
    if (estForm && customer?.id) {
      if (typeof rbDialog === 'function') rbDialog('rbAddCustomerPanel', false);
      document.getElementById('rbAddCustomerPanel')?.remove();
      if (estForm.elements.customerId) {
        estForm.elements.customerId.value = customer.id;
        const inp = document.getElementById('rcQuoteCustInput');
        if (inp) inp.value = customerDisplayLabel(customer);
        const box = document.getElementById('rcQuoteCustMatches');
        if (box) box.hidden = true;
        if (typeof window.rcEstimateCustomerChanged === 'function') window.rcEstimateCustomerChanged(estForm.elements.customerId);
      }
      return;
    }
    if (typeof prevUseAddedCust === 'function') return prevUseAddedCust(customer);
  };

  window.rcQuoteSwitchTab = function (tabId) {
    if (tabId === window.rcQuoteActiveTabId) return;
    snapshotActiveTab();
    const next = window.rcQuoteTabs.find(t => t.id === tabId);
    if (!next) return;
    window.rcQuoteActiveTabId = tabId;
    if (typeof rcEstimateEdit !== 'undefined') rcEstimateEdit = next.editId || null;
    if (typeof rcQuoteItemsCache !== 'undefined') rcQuoteItemsCache = Array.isArray(next.items) ? JSON.parse(JSON.stringify(next.items)) : null;
    if (typeof rcOldGoldItems !== 'undefined') rcOldGoldItems = Array.isArray(next.ogItems) ? JSON.parse(JSON.stringify(next.ogItems)) : [];
    if (typeof rcOldGoldSyncedQuoteId !== 'undefined') rcOldGoldSyncedQuoteId = next.editId || '__tab_' + tabId;
    render();
    if (next.draft && !next.editId) {
      const f = document.getElementById('rcEstimateForm');
      if (f) {
        const d = next.draft;
        if (f.elements.documentNo && d.documentNo) f.elements.documentNo.value = d.documentNo;
        if (f.elements.when && d.when) f.elements.when.value = d.when;
        if (f.elements.validUntil && d.validUntil) f.elements.validUntil.value = d.validUntil;
        if (f.elements.goldRate && d.goldRate !== undefined) f.elements.goldRate.value = d.goldRate;
        if (f.elements.reference && d.reference !== undefined) f.elements.reference.value = d.reference;
        if (f.elements.customerId && d.customerId) {
          f.elements.customerId.value = d.customerId;
          const cust = (db.customers || []).find(c => c.id === d.customerId);
          const inp = document.getElementById('rcQuoteCustInput');
          if (inp && cust) inp.value = customerDisplayLabel(cust);
        }
        if (f.elements.chitMappingId && d.chitMappingId !== undefined) f.elements.chitMappingId.value = d.chitMappingId;
        if (f.elements.discount && d.discount !== undefined) f.elements.discount.value = d.discount || '';
        if (f.elements.roundMode && d.roundMode) f.elements.roundMode.value = d.roundMode;
        if (f.elements.gstEnabled) f.elements.gstEnabled.checked = !!d.gstEnabled;
        if (f.elements.notes && d.notes !== undefined) f.elements.notes.value = d.notes;
        if (f.elements.excessReturnMethod && d.excessReturnMethod) f.elements.excessReturnMethod.value = d.excessReturnMethod;
        if (f.elements.excessReturnReference && d.excessReturnReference !== undefined) f.elements.excessReturnReference.value = d.excessReturnReference;
        if (f.elements.salesReturnItemsJson && Array.isArray(d.salesReturnItems)) {
          f.elements.salesReturnItemsJson.value = JSON.stringify(d.salesReturnItems);
        }
        if (f.elements.quotationReturnItemsJson && Array.isArray(d.quotationReturnItems)) {
          f.elements.quotationReturnItemsJson.value = JSON.stringify(d.quotationReturnItems);
          const appliedBox = document.getElementById('rcQRetAppliedList');
          if (appliedBox && typeof rcRenderQRetAppliedMarkup === 'function') {
            appliedBox.innerHTML = rcRenderQRetAppliedMarkup(d.quotationReturnItems, d.salesReturnItems || []);
          }
        }
        const cList = document.getElementById('rcCollectionsList');
        if (cList && Array.isArray(d.collections) && d.collections.length && typeof rcCollectionRow === 'function') {
          cList.innerHTML = d.collections.map(c => rcCollectionRow(c)).join('');
        }
        if (typeof rcRecalc === 'function') rcRecalc();
      }
    }
  };

  window.rcQuoteCloseTab = async function (tabId) {
    if (window.rcQuoteTabs.length <= 1) return;
    const t = window.rcQuoteTabs.find(x => x.id === tabId);
    if (t && t.items?.length && !(await glModalConfirm('Close tab "' + (t.label || 'Customer') + '"? Unsaved changes in this tab will be discarded.'))) return;
    window.rcQuoteTabs = window.rcQuoteTabs.filter(x => x.id !== tabId);
    if (window.rcQuoteActiveTabId === tabId) {
      window.rcQuoteActiveTabId = window.rcQuoteTabs[0].id;
      const first = window.rcQuoteTabs[0];
      if (typeof rcEstimateEdit !== 'undefined') rcEstimateEdit = first.editId || null;
      if (typeof rcQuoteItemsCache !== 'undefined') rcQuoteItemsCache = Array.isArray(first.items) ? JSON.parse(JSON.stringify(first.items)) : null;
      if (typeof rcOldGoldItems !== 'undefined') rcOldGoldItems = Array.isArray(first.ogItems) ? JSON.parse(JSON.stringify(first.ogItems)) : [];
    }
    render();
  };

  window.rcToggleEstAcc = function (id) {
    const body = document.getElementById(id);
    if (!body) return;
    const collapsed = body.classList.toggle('rc-acc-collapsed');
    window.rcEstAccState[id] = collapsed;
    if (!collapsed) {
      body.classList.remove('rc-acc-animating');
      void body.offsetWidth;
      body.classList.add('rc-acc-animating');
    }
    const c = document.getElementById(id + '_caret');
    if (c) c.textContent = collapsed ? '▸' : '▾';
  };

  window.rcInitEstSplitter = function () {
    ['rcAccCust', 'rcAccItems', 'rcAccPay'].forEach(id => {
      if (window.rcEstAccState[id]) {
        document.getElementById(id)?.classList.add('rc-acc-collapsed');
        const c = document.getElementById(id + '_caret');
        if (c) c.textContent = '▸';
      }
    });
    const bar = document.getElementById('rcEstSplitBar');
    const host = document.getElementById('rcEstSplitHost');
    if (!bar || !host || bar.dataset.bound === '1') return;
    bar.dataset.bound = '1';
    const savedPct = sessionStorage.getItem('gl_est_split_pct');
    if (savedPct) host.style.setProperty('--rc-split-left', savedPct);
    let dragging = false;
    bar.addEventListener('pointerdown', e => {
      dragging = true;
      bar.classList.add('dragging');
      host.classList.add('is-dragging');
      try { bar.setPointerCapture(e.pointerId); } catch (_) {}
    });
    bar.addEventListener('pointermove', e => {
      if (!dragging) return;
      const rect = host.getBoundingClientRect();
      const pct = Math.min(72, Math.max(38, ((e.clientX - rect.left) / rect.width) * 100));
      const val = pct.toFixed(1) + '%';
      host.style.setProperty('--rc-split-left', val);
      try { sessionStorage.setItem('gl_est_split_pct', val); } catch (_) {}
    });
    const stop = () => { dragging = false; bar.classList.remove('dragging'); host.classList.remove('is-dragging'); };
    bar.addEventListener('pointerup', stop);
    bar.addEventListener('pointercancel', stop);
  };
})();


// ======================== ORDER ID -> ESTIMATION WEIGHT / RATE-LOCK ENGINE ========================
(function () {
  window.rcComputeOrderRateLock = function (cfg) {
    const orderRate = Math.max(0, Number(cfg?.orderRate) || 0);
    const deliveryRate = Math.max(0, Number(cfg?.deliveryRate) || 0);
    const advanceAmt = Math.max(0, Number(cfg?.advanceAmt) || 0);
    const finalWt = Math.max(0, Number(cfg?.finalWt) || 0);
    const vaMode = cfg?.vaMode === 'delivery' ? 'delivery' : 'split';
    const dropRule = cfg?.dropRule === 'lower' ? 'lower' : 'strict';
    const effOrderRate = (dropRule === 'lower' && deliveryRate > 0 && orderRate > 0 && deliveryRate < orderRate) ? deliveryRate : orderRate;
    const rawBookedWt = orderRate > 0 ? (advanceAmt / orderRate) : 0;
    const bookedWt = finalWt > 0 ? Math.min(finalWt, rawBookedWt) : rawBookedWt;
    const balanceWt = Math.max(0, finalWt - bookedWt);
    const excessWt = Math.max(0, rawBookedWt - finalWt);
    const bookedGoldVal = bookedWt * effOrderRate;
    const balanceGoldVal = balanceWt * deliveryRate;
    const totalGoldVal = bookedGoldVal + balanceGoldVal;
    const blendedRate = finalWt > 0 ? Number((totalGoldVal / finalWt).toFixed(2)) : (deliveryRate || effOrderRate);
    const summaryLine = 'Booked ' + bookedWt.toFixed(3) + 'g @ ₹' + Math.round(effOrderRate).toLocaleString('en-IN')
      + ' + Balance ' + balanceWt.toFixed(3) + 'g @ ₹' + Math.round(deliveryRate).toLocaleString('en-IN')
      + ' (Blended ₹' + Math.round(blendedRate).toLocaleString('en-IN') + '/g · '
      + (vaMode === 'delivery' ? 'VA @ Delivery Rate' : 'Split VA')
      + (dropRule === 'lower' && deliveryRate < orderRate ? ' · Rate Protection' : '')
      + (cfg?.deliveryDate ? ' · Del: ' + cfg.deliveryDate : '') + ')';
    return Object.assign({}, cfg, {
      orderRate, deliveryRate, advanceAmt, finalWt: Number(finalWt.toFixed(3)),
      vaMode, dropRule, effOrderRate,
      rawBookedWt: Number(rawBookedWt.toFixed(3)),
      bookedWt: Number(bookedWt.toFixed(3)),
      balanceWt: Number(balanceWt.toFixed(3)),
      excessWt: Number(excessWt.toFixed(3)),
      bookedGoldVal: Number(bookedGoldVal.toFixed(2)),
      balanceGoldVal: Number(balanceGoldVal.toFixed(2)),
      totalGoldVal: Number(totalGoldVal.toFixed(2)),
      blendedRate,
      summaryLine
    });
  };

  window.rcRenderOrderRateLockPanel = function (rlRaw) {
    if (!rlRaw || (!rlRaw.orderId && !rlRaw.orderNo)) return '';
    const rl = window.rcComputeOrderRateLock(rlRaw);
    const inr = x => '₹' + Math.round(Number(x) || 0).toLocaleString('en-IN');
    return '<div id="rcOrderRateLockPanel" style="margin-top:5px;padding:6px 8px;border-radius:8px;background:linear-gradient(135deg,#0d2b1e,#164530);color:#fff;border:1px solid rgba(212,175,55,.55);display:grid;gap:5px">'
      + '<div style="display:flex;justify-content:space-between;align-items:center;gap:4px;font-size:10.5px;white-space:nowrap;overflow:hidden">'
      + '<b style="color:#f7d97e;overflow:hidden;text-overflow:ellipsis">🔒 ' + esc(rl.orderNo || '') + (rl.purchaseSynced ? ' ✓Pur' : '') + '</b>'
      + '<small style="color:#a7f3d0;flex-shrink:0">' + esc(rl.orderDate || '') + ' · <b>' + rl.finalWt.toFixed(3) + 'g</b></small>'
      + '</div>'
      + '<div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px">'
      + '<label style="display:grid;gap:1px;font-size:9px;color:#fde68a">Ord Rate<input type="number" step="1" min="0" value="' + rl.orderRate + '" oninput="rcUpdateOrderRateLock({orderRate:Number(this.value)||0})" style="min-height:26px;height:26px;padding:1px 4px;border-radius:5px;border:1px solid #d4af37;background:#fff;color:#111;font-weight:800;font-size:11px;width:100%;min-width:0"></label>'
      + '<label style="display:grid;gap:1px;font-size:9px;color:#fde68a">Advance ₹<input type="number" step="1" min="0" value="' + rl.advanceAmt + '" oninput="rcUpdateOrderRateLock({advanceAmt:Number(this.value)||0})" style="min-height:26px;height:26px;padding:1px 4px;border-radius:5px;border:1px solid #d4af37;background:#fff;color:#111;font-weight:800;font-size:11px;width:100%;min-width:0"></label>'
      + '<label style="display:grid;gap:1px;font-size:9px;color:#a7f3d0">Del Rate<input type="number" step="1" min="0" value="' + rl.deliveryRate + '" oninput="rcUpdateOrderRateLock({deliveryRate:Number(this.value)||0})" style="min-height:26px;height:26px;padding:1px 4px;border-radius:5px;border:1px solid #6ee7b7;background:#fff;color:#111;font-weight:800;font-size:11px;width:100%;min-width:0"></label>'
      + '<label style="display:grid;gap:1px;font-size:9px;color:#a7f3d0">Del Date<input type="date" value="' + esc(rl.deliveryDate || new Date().toISOString().slice(0, 10)) + '" onchange="rcUpdateOrderRateLock({deliveryDate:this.value})" style="min-height:26px;height:26px;padding:1px 3px;border-radius:5px;border:1px solid #6ee7b7;background:#fff;color:#111;font-weight:700;font-size:10px;width:100%;min-width:0"></label>'
      + '</div>'
      + '<div style="display:flex;gap:4px;flex-wrap:nowrap;overflow-x:auto;align-items:center;font-size:10px;scrollbar-width:none">'
      + '<button type="button" onclick="rcUpdateOrderRateLock({vaMode:\'split\'})" title="Wastage calculated proportionally on Order Rate + Delivery Rate" style="min-height:24px;height:24px;padding:1px 7px;border-radius:5px;border:1px solid ' + (rl.vaMode === 'split' ? '#d4af37;background:#d4af37;color:#0d2b1e' : 'rgba(255,255,255,.3);background:transparent;color:#fff') + ';font-size:10px;font-weight:800;white-space:nowrap;flex-shrink:0;cursor:pointer">' + (rl.vaMode === 'split' ? '✓ ' : '') + 'Split VA</button>'
      + '<button type="button" onclick="rcUpdateOrderRateLock({vaMode:\'delivery\'})" title="Full Wastage calculated on Today Delivery Rate" style="min-height:24px;height:24px;padding:1px 7px;border-radius:5px;border:1px solid ' + (rl.vaMode === 'delivery' ? '#d4af37;background:#d4af37;color:#0d2b1e' : 'rgba(255,255,255,.3);background:transparent;color:#fff') + ';font-size:10px;font-weight:800;white-space:nowrap;flex-shrink:0;cursor:pointer">' + (rl.vaMode === 'delivery' ? '✓ ' : '') + 'Del VA</button>'
      + '<button type="button" onclick="rcUpdateOrderRateLock({dropRule:\'strict\'})" title="Keep Order Rate for booked weight even if today rate drops" style="min-height:24px;height:24px;padding:1px 7px;border-radius:5px;border:1px solid ' + (rl.dropRule === 'strict' ? '#6ee7b7;background:#6ee7b7;color:#0d2b1e' : 'rgba(255,255,255,.3);background:transparent;color:#fff') + ';font-size:10px;font-weight:800;white-space:nowrap;flex-shrink:0;cursor:pointer">' + (rl.dropRule === 'strict' ? '✓ ' : '') + 'Strict Lock</button>'
      + '<button type="button" onclick="rcUpdateOrderRateLock({dropRule:\'lower\'})" title="Rate Protection: if Delivery Rate is lower than Order Rate, apply the lower rate" style="min-height:24px;height:24px;padding:1px 7px;border-radius:5px;border:1px solid ' + (rl.dropRule === 'lower' ? '#6ee7b7;background:#6ee7b7;color:#0d2b1e' : 'rgba(255,255,255,.3);background:transparent;color:#fff') + ';font-size:10px;font-weight:800;white-space:nowrap;flex-shrink:0;cursor:pointer">' + (rl.dropRule === 'lower' ? '✓ ' : '') + 'Lower Rate</button>'
      + '</div>'
      + '<div id="rcOrderRateLockStats" style="background:rgba(0,0,0,.24);padding:4px 7px;border-radius:6px;font-size:10.5px;display:flex;flex-wrap:wrap;gap:6px;justify-content:space-between">'
      + '<span>Book: <b style="color:#fde68a">' + rl.bookedWt.toFixed(3) + 'g</b>@' + inr(rl.effOrderRate) + '</span>'
      + '<span>Bal: <b style="color:#6ee7b7">' + rl.balanceWt.toFixed(3) + 'g</b>@' + inr(rl.deliveryRate) + '</span>'
      + '<span>Blend: <b style="color:#f7d97e">' + inr(rl.blendedRate) + '/g</b></span>'
      + (rl.excessWt > 0.0005 ? '<span style="color:#86efac">Excess: <b>' + rl.excessWt.toFixed(3) + 'g</b></span>' : '')
      + '</div></div>';
  };

  function rcApplyRateLockToFormRows(rl) {
    const form = document.getElementById('rcEstimateForm');
    if (!form || !rl) return;
    const rows = Array.from(form.querySelectorAll('#rcQuoteTable tbody tr.rc-q-row, #rcQuoteTable tbody tr'));
    let goldNetSum = 0;
    rows.forEach(tr => {
      const mEl = tr.querySelector('[data-q="metalType"]');
      const pEl = tr.querySelector('[data-q="product"]');
      const isSilver = String(mEl?.value || '').toLowerCase() === 'silver' || /silver|chandi/i.test(String(pEl?.value || ''));
      if (!isSilver) {
        const nw = Number(tr.querySelector('[data-q="netWeight"]')?.value) || Math.max(0, (Number(tr.querySelector('[data-q="grossWeight"]')?.value) || 0) - (Number(tr.querySelector('[data-q="lessWeight"]')?.value) || 0));
        goldNetSum += nw;
      }
    });
    const computed = window.rcComputeOrderRateLock(Object.assign({}, rl, { finalWt: goldNetSum > 0 ? goldNetSum : rl.finalWt }));
    window.__rcDraftOrderRateLock = computed;
    if (form.elements.orderRateLockJson) form.elements.orderRateLockJson.value = JSON.stringify(computed);

    rows.forEach(tr => {
      const mEl = tr.querySelector('[data-q="metalType"]');
      const pEl = tr.querySelector('[data-q="product"]');
      const isSilver = String(mEl?.value || '').toLowerCase() === 'silver' || /silver|chandi/i.test(String(pEl?.value || ''));
      if (isSilver) return;
      const rateEl = tr.querySelector('[data-q="rate"]');
      const wstEl = tr.querySelector('[data-q="wastage"]');
      const wstModeEl = tr.querySelector('[data-q="wastageMode"]');
      if (rateEl && computed.blendedRate > 0) rateEl.value = computed.blendedRate.toFixed(2);
      if (wstEl && (!wstModeEl || wstModeEl.value === 'percent')) {
        if (wstEl.dataset.origWastage === undefined) wstEl.dataset.origWastage = String(wstEl.value || '0');
        const origVa = Number(wstEl.dataset.origWastage) || 0;
        if (computed.vaMode === 'delivery' && computed.blendedRate > 0 && computed.deliveryRate > 0) {
          wstEl.value = (origVa * (computed.deliveryRate / computed.blendedRate)).toFixed(2);
        } else {
          wstEl.value = String(origVa);
        }
      }
      if (rateEl && typeof rcQuoteRowCalc === 'function') rcQuoteRowCalc(rateEl);
    });

    // Update Advance collection row in Step 3 (#rcCollectionsList .rc-collection-row)
    const colRows = form.querySelectorAll('#rcCollectionsList .rc-collection-row');
    if (colRows.length > 0 && computed.advanceAmt >= 0) {
      const firstAmt = colRows[0].querySelector('.rc-collection-amount');
      const firstRef = colRows[0].querySelector('.rc-collection-ref');
      if (firstAmt) firstAmt.value = computed.advanceAmt > 0 ? computed.advanceAmt.toFixed(2) : '';
      if (firstRef) firstRef.value = computed.advanceAmt > 0 ? ('Order Advance · ' + (computed.orderNo || '')) : '';
    }
    const hidCol = document.getElementById('rcHiddenCollectedAmount');
    if (hidCol) hidCol.value = computed.advanceAmt > 0 ? computed.advanceAmt.toFixed(2) : '0';

    // Refresh live stats strip without losing input focus
    const statsEl = document.getElementById('rcOrderRateLockStats');
    if (statsEl) {
      const inr = x => '₹' + Math.round(Number(x) || 0).toLocaleString('en-IN');
      statsEl.innerHTML = '<span>Book: <b style="color:#fde68a">' + computed.bookedWt.toFixed(3) + 'g</b>@' + inr(computed.effOrderRate) + '</span>'
        + '<span>Bal: <b style="color:#6ee7b7">' + computed.balanceWt.toFixed(3) + 'g</b>@' + inr(computed.deliveryRate) + '</span>'
        + '<span>Blend: <b style="color:#f7d97e">' + inr(computed.blendedRate) + '/g</b></span>'
        + (computed.excessWt > 0.0005 ? '<span style="color:#86efac">Excess: <b>' + computed.excessWt.toFixed(3) + 'g</b></span>' : '');
    }
    if (typeof rcRecalc === 'function') rcRecalc();
  }

  window.rcUpdateOrderRateLock = function (patch) {
    const form = document.getElementById('rcEstimateForm');
    let cur = window.__rcDraftOrderRateLock;
    if (!cur && form?.elements?.orderRateLockJson?.value) {
      try { cur = JSON.parse(form.elements.orderRateLockJson.value); } catch (_) {}
    }
    if (!cur) return;
    const next = Object.assign({}, cur, patch || {});
    rcApplyRateLockToFormRows(next);
    // Re-render panel buttons if vaMode or dropRule toggled + give crisp status feedback
    if (patch && ('vaMode' in patch || 'dropRule' in patch)) {
      const c = window.__rcDraftOrderRateLock || next;
      const panel = document.getElementById('rcOrderRateLockPanel');
      if (panel) panel.outerHTML = window.rcRenderOrderRateLockPanel(c);
      if (typeof say === 'function') {
        if ('vaMode' in patch) {
          say(c.vaMode === 'delivery' ? '✓ Full VA @ Delivery Rate (₹' + Math.round(c.deliveryRate).toLocaleString('en-IN') + '/g) applied' : '✓ Split VA (Order Rate + Delivery Rate) applied');
        } else if ('dropRule' in patch) {
          if (c.dropRule === 'lower') {
            say(c.deliveryRate < c.orderRate ? ('✓ Lower Rate Protection applied: ₹' + Math.round(c.deliveryRate).toLocaleString('en-IN') + '/g') : ('✓ Lower Rate Protection armed (Order Rate ₹' + Math.round(c.orderRate).toLocaleString('en-IN') + ' is already lower)'));
          } else {
            say('✓ Strict Lock active: Booked ' + c.bookedWt.toFixed(3) + 'g locked @ ₹' + Math.round(c.orderRate).toLocaleString('en-IN') + '/g');
          }
        }
      }
    }
  };

  window.rcToggleEstOrderDrop = function () {
    const d = document.getElementById('rcEstOrderDropDrawer');
    if (!d) return;
    d.classList.toggle('hidden');
    if (!d.classList.contains('hidden')) {
      const inp = document.getElementById('rcEstOrderIdInput');
      if (inp) setTimeout(() => inp.focus(), 30);
    }
  };
  window.rcFilterEstOrderDrop = function (q) {
    const low = String(q || '').trim().toLowerCase();
    const list = document.getElementById('rcEstOrderDropList');
    if (!list) return;
    if (!low) {
      list.style.display = 'none';
      return;
    }
    let shown = 0;
    list.querySelectorAll('.rc-ord-drop-item').forEach(btn => {
      const hay = String(btn.dataset.ordHay || '');
      const hit = hay.includes(low);
      btn.style.display = hit ? 'flex' : 'none';
      if (hit) shown++;
    });
    list.style.display = shown > 0 ? 'block' : 'none';
  };
  window.rcClearOrderRateLock = function () {
    window.__rcDraftOrderRateLock = null;
    const form = document.getElementById('rcEstimateForm');
    if (form) {
      if (form.elements.sourceOrderId) form.elements.sourceOrderId.value = '';
      if (form.elements.sourceOrderNo) form.elements.sourceOrderNo.value = '';
      if (form.elements.orderRateLockJson) form.elements.orderRateLockJson.value = '';
    }
    render();
    if (typeof say === 'function') say('Order detached from Estimate.');
  };

  window.rcLoadOrderIntoEstimate = async function (rawQuery) {
    const q = String(rawQuery || '').trim();
    if (!q) return typeof say === 'function' && say('Enter an Order ID (e.g. ORD-1000) to load.');
    const orders = rcDocs('retail-order').filter(o => o && o.status !== 'Cancel');
    const qLow = q.toLowerCase();
    const ord = orders.find(o => String(o.orderNo || '').trim().toLowerCase() === qLow)
      || orders.find(o => String(o.orderNo || '').trim().toLowerCase().endsWith(qLow))
      || orders.find(o => String(o.orderNo || '').trim().toLowerCase().includes(qLow));
    if (!ord) return typeof say === 'function' && say('Order "' + q + '" not found.');

    // Check linked Purchase Bills for actual final received weights & HUID
    const purchases = (db.retailDocuments || []).filter(d => d && d.kind === 'purchase' && Array.isArray(d.items));
    const isPurchased = (typeof window.rcoIsOrderPurchased === 'function' && window.rcoIsOrderPurchased(ord))
      || (ord.items || []).some((x, idx) => {
        if (x && x.purchased) return true;
        const key = ord.id + '/' + (x.lineKey || ('legacy-' + idx));
        return purchases.some(pb => pb.items.some(pi => pi && pi.orderReceiptKey === key));
      });
    if (!isPurchased) {
      const goPur = typeof glModalConfirm === 'function'
        ? await glModalConfirm('⚠️ Order ' + ord.orderNo + ' has not been entered in Purchase yet! Please enter the actual received weight in Purchase first before Estimation. Open Purchase for ' + ord.orderNo + ' now?')
        : confirm('Order ' + ord.orderNo + ' has not been entered in Purchase yet! Open Purchase now?');
      if (goPur && typeof window.rcoSendOrderToPurchase === 'function') {
        window.rcoSendOrderToPurchase(ord.id);
      }
      return;
    }
    let purchaseSynced = false;
    const live22 = Number(db?.rates?.gold22) || (typeof v2RateForPurity === 'function' ? Number(v2RateForPurity(22)) : 0) || Number(db?.rates?.gold24) || 0;
    const firstGoldItemRate = Number((ord.items || []).find(it => String(it.ornament || '').toLowerCase() !== 'silver' && Number(it.rate) > 0)?.rate || 0);
    const orderGoldRate = firstGoldItemRate || Number(ord.goldRate) || live22;

    const mappedItems = (ord.items || []).map((x, idx) => {
      const key = ord.id + '/' + (x.lineKey || ('legacy-' + idx));
      let pItem = null;
      for (const pb of purchases) {
        const hit = pb.items.find(pi => pi && pi.orderReceiptKey === key);
        if (hit) { pItem = hit; break; }
      }
      if (pItem || x.purchased) purchaseSynced = true;
      const grs = pItem ? (Number(pItem.grossWeight) || Number(x.receivedWeight || x.grossWt)) : Number(x.receivedWeight || x.grossWt);
      const pLessTotal = pItem ? Number((Number(pItem.lessWeight || 0) + Number(pItem.stoneWeight || 0) + Number(pItem.diamondLessWeight || 0)).toFixed(3)) : Number(x.lessWt || x.stoneWt || 0);
      // Option 5: If Manager set an explicit Customer Selling Stone Weight (e.g. 2g instead of 3g purchase stone), use it and auto-adjust Customer Net Gold Wt!
      const hasMgrSellStnWt = (pItem && pItem.sellStoneWt !== '' && pItem.sellStoneWt !== undefined && pItem.sellStoneWt !== null)
        || (x.sellStoneWt !== '' && x.sellStoneWt !== undefined && x.sellStoneWt !== null);
      const custLessTotal = hasMgrSellStnWt
        ? Number(((pItem && pItem.sellStoneWt !== '' && pItem.sellStoneWt !== undefined && pItem.sellStoneWt !== null) ? Number(pItem.sellStoneWt) : Number(x.sellStoneWt)).toFixed(3))
        : pLessTotal;
      const less = custLessTotal;
      const stn = custLessTotal;
      const net = hasMgrSellStnWt
        ? Math.max(0, Number((grs - custLessTotal).toFixed(3)))
        : (pItem ? (Number(pItem.netWeight) || Math.max(0, Number((grs - pLessTotal).toFixed(3)))) : (Number(x.netWt) || Math.max(0, Number((grs - pLessTotal).toFixed(3)))));
      const purStoneCost = pItem ? Number((Number(pItem.stoneAmount || 0) + Number(pItem.diamondAmount || 0)).toFixed(2)) : Number(x.purchaseCostStoneAmt || 0);
      const purMcCost = pItem ? Number(Number(pItem.makingTotal || 0).toFixed(2)) : Number(x.purchaseCostMakingAmt || 0);
      const purVaCost = pItem ? Number(Number(pItem.wastage || 0).toFixed(2)) : Number(x.purchaseCostWastagePct || 0);
      // Option 5: Prioritize Manager's Customer Selling Price from Purchase -> else Order agreed customer price (NEVER blindly copy supplier cost!)
      const sellVa = (pItem && Number(pItem.sellWastage) > 0) ? Number(pItem.sellWastage) : (Number(x.sellWastagePct) > 0 ? Number(x.sellWastagePct) : Number(x.wst || 0));
      const sellVaMode = (pItem && pItem.sellVaMode) || x.sellVaMode || 'percent';
      const sellMc = (pItem && Number(pItem.sellMaking) > 0) ? Number(pItem.sellMaking) : (Number(x.sellMakingAmt) > 0 ? Number(x.sellMakingAmt) : Number(x.mc || 0));
      const sellMcMode = (pItem && pItem.sellMcMode) || x.sellMcMode || 'fixed';
      const diaSellAuto = (pItem && Number(pItem.diamondCarats) > 0 && Number(pItem.sellDiaRate) > 0) ? Number((Number(pItem.diamondCarats) * Number(pItem.sellDiaRate)).toFixed(2)) : 0;
      const sellStone = (pItem && Number(pItem.sellStone) > 0) ? Number(pItem.sellStone) : (diaSellAuto > 0 ? diaSellAuto : (Number(x.sellStoneAmt) > 0 ? Number(x.sellStoneAmt) : Number(x.stoneAmt || 0)));
      const sellOther = (pItem && Number(pItem.sellOther) > 0) ? Number(pItem.sellOther) : (Number(x.sellOtherAmt) > 0 ? Number(x.sellOtherAmt) : Number(x.otherAmt || 0));
      const sellRateOverride = (pItem && Number(pItem.sellRate) > 0) ? Number(pItem.sellRate) : (Number(x.sellRate) > 0 ? Number(x.sellRate) : 0);
      const isSilver = String(x.ornament || '').toLowerCase() === 'silver';
      const pur = typeof rcoSkinToPurity === 'function' ? rcoSkinToPurity(x.skin, x.ornament) : (isSilver ? 92.5 : 91.6);
      return {
        id: crypto.randomUUID(),
        product: (pItem && pItem.product) || x.product || '',
        tagCode: x.tagCode || '',
        huid: (pItem && pItem.huid) || x.huid || '',
        metalType: isSilver ? 'Silver' : 'Gold',
        pieces: (pItem && Number(pItem.pieces) > 0) ? Number(pItem.pieces) : (Number(x.qty) || 1),
        grossWeight: grs,
        lessWeight: less,
        stoneWeight: stn,
        netWeight: net,
        purity: pur,
        rate: sellRateOverride > 0 ? sellRateOverride : (isSilver ? (Number(x.rate) || Number(db?.rates?.silver) || 0) : orderGoldRate),
        wastage: sellVa,
        wastageMode: sellVaMode,
        makingRate: sellMc,
        makingMode: sellMcMode,
        stoneAmount: sellStone,
        certificateCharge: sellOther,
        purchaseCostVa: purVaCost,
        purchaseCostMc: purMcCost,
        purchaseCostStone: purStoneCost
      };
    });

    const goldNetTotal = mappedItems.filter(it => it.metalType !== 'Silver').reduce((s, it) => s + (Number(it.netWeight) || 0), 0);
    const todayIso = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    const rl = window.rcComputeOrderRateLock({
      orderId: ord.id,
      orderNo: ord.orderNo || '',
      orderDate: ord.orderDate || String(ord.createdAt || '').slice(0, 10),
      deliveryDate: todayIso,
      orderRate: orderGoldRate,
      deliveryRate: live22 || orderGoldRate,
      advanceAmt: Number(ord.paidAmount || 0),
      finalWt: goldNetTotal,
      vaMode: 'split',
      dropRule: 'strict',
      purchaseSynced
    });

    mappedItems.forEach(it => {
      if (it.metalType !== 'Silver' && rl.blendedRate > 0) it.rate = rl.blendedRate;
    });

    window.__rcDraftOrderRateLock = rl;
    rcEstimateEdit = '';
    rcQuoteItemsCache = mappedItems.length ? mappedItems : [{}];

    // Carry Old Gold items from Order if any
    if (Array.isArray(ord.oldJewels) && ord.oldJewels.length) {
      rcOldGoldItems = ord.oldJewels.map(oj => ({
        id: crypto.randomUUID(),
        type: 'Old Gold',
        remarks: oj.product || 'Order Old Gold',
        gross: Number(oj.weight || 0),
        lessType: 'grams',
        less: Number(oj.less || 0),
        lessGrams: Number(oj.less || 0),
        netWeight: Math.max(0, Number(oj.weight || 0) - Number(oj.less || 0)),
        testing: Number(oj.touch || 91.6),
        pureRate: Number(oj.rate || orderGoldRate),
        rate: Number(oj.rate || orderGoldRate),
        amount: Number(oj.amount || 0)
      }));
      rcOldGoldSyncedQuoteId = '__order__' + ord.id;
    }

    render();
    setTimeout(() => {
      const form = document.getElementById('rcEstimateForm');
      if (!form) return;
      if (form.elements.customerId) form.elements.customerId.value = ord.customerId || '';
      const cust = (db.customers || []).find(c => c.id === ord.customerId);
      const custIn = document.getElementById('rcQuoteCustInput');
      if (custIn && cust) custIn.value = [cust.name, cust.mobile || cust.phone || cust.alternatePhone, cust.city].filter(Boolean).join(' · ');
      if (form.elements.reference) form.elements.reference.value = 'Order: ' + (ord.orderNo || '');
      if (form.elements.discount && Number(ord.discount) > 0) form.elements.discount.value = Number(ord.discount);
      if (form.elements.gstEnabled) form.elements.gstEnabled.checked = !!ord.gstEnabled;
      if (form.elements.sourceOrderId) form.elements.sourceOrderId.value = ord.id;
      if (form.elements.sourceOrderNo) form.elements.sourceOrderNo.value = ord.orderNo || '';
      if (form.elements.orderRateLockJson) form.elements.orderRateLockJson.value = JSON.stringify(rl);
      rcApplyRateLockToFormRows(rl);
      if (typeof say === 'function') say('Loaded Order ' + ord.orderNo + (purchaseSynced ? ' (Purchase Wt Synced ✓)' : '') + ' · Blended Rate ₹' + Math.round(rl.blendedRate).toLocaleString('en-IN') + '/g');
    }, 40);
  };
})();
