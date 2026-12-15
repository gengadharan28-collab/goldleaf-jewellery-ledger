// Shop-owned PDF layouts, branding, and optional Retail GST.
const pdfPreviousFocusedEdit=window.v2HasFocusedEdit;
window.v2HasFocusedEdit=function(){return pdfPreviousFocusedEdit()||!!document.querySelector('.more-menu.open,#pdfTemplatePreview,#pdfDocumentPreview,#pdfSettingsForm[data-dirty="1"]');};
document.addEventListener('keydown',event=>{if(event.key==='Escape'){const d=document.getElementById('pdfDocumentPreview')||document.getElementById('pdfTemplatePreview');if(d){event.preventDefault();d.remove();}}});

const PDF_LAYOUTS = {
  'south-a4-heritage': { name: 'A4 Royal Heritage (Type 1)', description: 'South India Traditional Framed A4 Tax Invoice · Rate Strip, PAN/State, HUID, HMK, HSN, Chit & UPI QR', size: 'A4 portrait', kind: 'sales' },
  'south-a4-ledger': { name: 'A4 Wide Ledger Grid (Type 2)', description: 'South India Landscape Heavy Jewellery 13-Col Ledger Matrix & HSN Summary', size: 'A4 landscape', kind: 'sales' },
  'south-a4-boutique': { name: 'A4 Executive Boutique (Type 3)', description: 'Clean Print-Safe Light Champagne & Mint Header A4 Showroom Tax Invoice (Zero Dark Bars)', size: 'A4 portrait', kind: 'sales' },
  'south-a5-royal': { name: 'A5 Portrait · Royal Heritage Full-Page', description: 'A5 Portrait Full-Page with ALL A4 Type 1 details (Rate Strip, PAN/State, HUID, HMK, HSN, Chit & QR)', size: 'A5 portrait', kind: 'sales' },
  'south-a5-express': { name: 'A5 Portrait · Express Counter Slip (Type 1)', description: 'South India Compact Half-Sheet Portrait Fast Counter Tax Invoice', size: 'A5 portrait', kind: 'sales' },
  'south-a5-wide': { name: 'A5 Landscape · Town Wide Grid (Type 2)', description: 'South India Half-Sheet A5 Landscape Wide Table Format', size: 'A5 landscape', kind: 'sales' },
  'south-a5-minimal': { name: 'A5 Portrait · Pre-Printed Voucher (Type 3)', description: 'A5 Portrait Pre-Printed Letterhead Bill (Reserves clean blank top space)', size: 'A5 portrait', kind: 'sales' },
  classic: { name: 'A4 Classic Invoice (Standard)', description: 'Traditional bordered tax invoice · A4 portrait', size: 'A4 portrait', kind: 'sales' },
  detailed: { name: 'A4 Detailed Invoice (Standard)', description: 'Full line-item weights, HUID, wastage, making & chit breakdown · A4 landscape', size: 'A4 landscape', kind: 'sales' },
  modern: { name: 'A4 Modern Branded (Standard)', description: 'Clean showroom header with branded cards · A4 portrait', size: 'A4 portrait', kind: 'sales' },
  'compact-a5-p': { name: 'A5 Compact Slip (Portrait Standard)', description: 'Clean half-sheet slip for laser/deskjet · A5 portrait', size: 'A5 portrait', kind: 'sales' },
  'compact-a5-l': { name: 'A5 Wide Slip (Landscape Standard)', description: 'Wide half-sheet invoice format · A5 landscape', size: 'A5 landscape', kind: 'sales' },
  'thermal-80': { name: 'POS Thermal Slip (80mm / 3")', description: 'Continuous roll receipt with UPI QR code · 3-inch POS', size: '80mm auto', kind: 'sales' },
  'thermal-58': { name: 'POS Thermal Slip (58mm / 2")', description: 'Pocket continuous roll receipt · 2-inch mini POS', size: '58mm auto', kind: 'sales' }
};

const PDF_ESTIMATE_LAYOUTS = {
  'thermal-estimate-80': { name: '80mm Thermal Quotation (Option A · Locked)', description: 'Locked Option A monospace 80mm slip — 1:1 synced across Modal View, Format Designer, USB, Bluetooth, LAN & Print Helper', size: '80mm auto', kind: 'estimate' },
  'thermal-estimate-58': { name: '58mm Thermal Quotation (Option A)', description: 'Compact 2-inch continuous roll Option A estimate slip for 58mm portable printers', size: '58mm auto', kind: 'estimate' }
};
window.GL_PDF_LAYOUTS = PDF_LAYOUTS;
window.GL_PDF_ESTIMATE_LAYOUTS = PDF_ESTIMATE_LAYOUTS;

const PDF_GRID_FIELDS=[['product','Product'],['purity','Purity'],['huid','HUID'],['pieces','Pieces'],['gross','Gross'],['less','Less'],['net','Net'],['wastage','Wastage'],['rate','Rate'],['making','Making'],['hallmark','Hallmark'],['stone','Stone weight'],['stoneCharge','Stone charge'],['itemTotal','Item total']];
const PDF_GRID_KEYS=PDF_GRID_FIELDS.map(([key])=>key);
const PDF_EXCHANGE_FIELDS=[['gross','Weight / Gross (g)'],['less','Less Wt (g / %)'],['net','Net Wt (g)'],['touch','Touch %'],['rate','Rate (₹/g)'],['remarks','Remarks']];
const PDF_EXCHANGE_KEYS=PDF_EXCHANGE_FIELDS.map(([key])=>key);
const PDF_EXCHANGE_DEFAULTS=['gross','touch'];
const PDF_REPAIR_FIELDS = [
  ['dueDate','Due date'], ['deliveryDate','Delivery date'], ['contact','Repair contact'],
  ['payments','Itemized payments'], ['paymentReferences','Payment references'],
  ['remarks','Repair and item remarks']
];
const PDF_REPAIR_KEYS = PDF_REPAIR_FIELDS.map(([key])=>key);
const PDF_GRID_DEFAULTS=PDF_GRID_KEYS.slice();

let pdfProfile=null,pdfProfileShop='',pdfProfileLoading=false;
const pdfMode=()=>workspaceMode==='retail'?'retail':'wholesale';
const pdfMoney=value=>'₹ '+n(value).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
const pdfRound=value=>Math.round((n(value)+Number.EPSILON)*100)/100;

function glPdfMirrorKey(mode = 'retail') {
  const sid = (typeof goldleafContext !== 'undefined' && goldleafContext?.shop_id) || 'demo';
  return 'goldleaf_saved_pdf_' + mode + ':' + sid;
}
function glWritePdfMirror(mode, data) {
  try {
    if (data && typeof data === 'object') {
      localStorage.setItem(glPdfMirrorKey(mode), JSON.stringify(data));
    }
  } catch (_) {}
}
function glReadPdfMirror(mode) {
  try {
    const raw = localStorage.getItem(glPdfMirrorKey(mode));
    return raw ? JSON.parse(raw) : null;
  } catch (_) {
    return null;
  }
}

function pdfConfig(mode=pdfMode()){
  let saved=db.pdfSettings?.[mode]||{};
  const mirror=glReadPdfMirror(mode);
  if(mirror && typeof mirror==='object'){
    const mTs=Date.parse(mirror.updatedAt||'')||0;
    const sTs=Date.parse(saved?.updatedAt||'')||0;
    if((!saved || Object.keys(saved).length===0) || mTs>sTs){
      saved=Object.assign({}, saved, mirror);
      if(typeof db==='object' && db){
        db.pdfSettings=Object.assign({}, db.pdfSettings||{}, {[mode]:saved});
      }
    }
  }
  const profile=pdfProfileShop===goldleafContext?.shop_id?pdfProfile||{}:{};
  const defaults = {
    template: 'classic',
    estimateTemplate: 'thermal-estimate-80',
    estimateGridFields: PDF_GRID_DEFAULTS,
    exchangePrintFields: PDF_EXCHANGE_DEFAULTS,
    chitTemplate: 'compact-a5-p',
    thermalSize: '3inch',
    thermalFeed: 3,
    estimateBottomMargin: "Thanks for visiting! Quotations are valid for today's gold rate only and subject to bullion market fluctuations.",
    shopName: goldleafContext?.shop_name||'Your jewellery shop',
    address: profile.address||'',
    phone: profile.phone||'',
    gstNumber: profile.gst_number||'',
    headerText: '',
    footerText: 'Thank you for your business. Estimates are subject to gold rate changes.',
    alignment: 'template',
    // Print Column & Field Visibility Toggles
    showGrossLess: true,
    showNetWeight: true,
    showWastage: true,
    showWastageAmount: true,
    showEstCustomerName: true,
    showEstCustomerPhone: true,
    showRate: true,
    showMaking: true,
    showHuid: true,
    showStones: true,
    showOtherCharges: true,
    showVa: true,
    showModel: false,
    respectProductPrintFlags: true,
    showExchange: true,
    showBankQR: true,
    showTerms: true,
    showExpiry: true,
    showRateStrip: true,
    showPanState: true,
    showHallmark: true,
    showHsnSummary: true,
    showChitSummary: true,
    showAmountWords: true,
    shopPan: profile.pan || '',
    shopStateCode: profile.state_code || '33 - Tamil Nadu',
    remotePrintStation: true,
    remotePrintFromMobile: true,
    thermalPrintMode: /sri\s*renug?a|renuka/i.test(String(goldleafContext?.shop_name||profile.shop_name||'')) ? 'helper' : 'auto',
    thermalPrinterName: /sri\s*renug?a|renuka/i.test(String(goldleafContext?.shop_name||profile.shop_name||'')) ? 'CITIZEN CT-D150' : '',
    thermalDriverProfile: /sri\s*renug?a|renuka/i.test(String(goldleafContext?.shop_name||profile.shop_name||'')) ? 'citizen-ctd150' : 'auto',
    printerRoutes: {},
    a4PrinterName: '',
    oldGoldRateSource: 'both',
    // Bank & Payment QR details
    bankName: '',
    bankBranch: '',
    accountNo: '',
    ifsc: '',
    upiId: '',
    gst: { enabled: false, rate: 3, mode: 'cgst_sgst', hsn: '' }
  };
  return Object.assign(defaults, saved, {
    template: PDF_LAYOUTS[saved.template] ? saved.template : 'classic',
    estimateTemplate: saved.estimateTemplate === 'thermal-estimate-58' ? 'thermal-estimate-58' : 'thermal-estimate-80',
    repairReceiptFields: Array.isArray(saved.repairReceiptFields) ? saved.repairReceiptFields.filter(key=>PDF_REPAIR_KEYS.includes(key)) : PDF_REPAIR_KEYS,
    estimateGridFields: Array.isArray(saved.estimateGridFields)?saved.estimateGridFields.filter(key=>PDF_GRID_KEYS.includes(key)):PDF_GRID_DEFAULTS,
    exchangePrintFields: Array.isArray(saved.exchangePrintFields)?saved.exchangePrintFields.filter(key=>PDF_EXCHANGE_KEYS.includes(key)):PDF_EXCHANGE_DEFAULTS,
    gst: Object.assign({ enabled: false, rate: 3, mode: 'cgst_sgst', hsn: '' }, saved.gst || {}),
    appDefaults: Object.assign({
      defaultEstMode: 'tag',
      defaultMetal: 'Gold',
      defaultPurity: 92,
      defaultWastageMode: 'percent',
      defaultMakingMode: 'piece',
      defaultRoundMode: 'none',
      defaultPaymentMethod: 'Cash'
    }, saved.appDefaults || {})
  });
}

window.glGetSystemDefaults = function () {
  const c = pdfConfig('retail');
  const g = c.gst || {};
  const ad = c.appDefaults || {};
  const estGst = g.estimateEnabled !== undefined ? !!g.estimateEnabled : !!g.enabled;
  return {
    estimateGstEnabled: estGst,
    salesGstEnabled: !!g.enabled,
    gstRate: Number(g.rate) >= 0 ? Number(g.rate) : 3,
    gstMode: g.mode === 'igst' ? 'igst' : 'cgst_sgst',
    hsn: String(g.hsn || '7113'),
    defaultEstMode: ['tag', 'manual', 'multi'].includes(ad.defaultEstMode) ? ad.defaultEstMode : 'tag',
    defaultMetal: ['Gold', 'Silver', 'Platinum'].includes(ad.defaultMetal) ? ad.defaultMetal : 'Gold',
    defaultPurity: Number(ad.defaultPurity) > 0 ? Number(ad.defaultPurity) : 92,
    defaultWastageMode: ad.defaultWastageMode === 'grams' ? 'grams' : 'percent',
    defaultMakingMode: ['piece', 'gram', 'fixed', 'percent'].includes(ad.defaultMakingMode) ? ad.defaultMakingMode : 'piece',
    defaultRoundMode: ['none', 'up', 'down'].includes(ad.defaultRoundMode) ? ad.defaultRoundMode : 'none',
    defaultPaymentMethod: ad.defaultPaymentMethod || 'Cash',
    oldGoldRateSource: ['both', 'rateBook', 'cashRate'].includes(c.oldGoldRateSource) ? c.oldGoldRateSource : 'both',
    template: c.template || 'classic',
    estimateTemplate: c.estimateTemplate === 'thermal-estimate-58' ? 'thermal-estimate-58' : 'thermal-estimate-80',
    thermalSize: c.thermalSize || '3inch'
  };
};

window.glSaveSystemDefaults = function (patch = {}, triggerSave = true) {
  const cur = pdfConfig('retail');
  const curGst = Object.assign({ enabled: false, rate: 3, mode: 'cgst_sgst', hsn: '7113' }, cur.gst || {});
  const curAd = Object.assign({}, cur.appDefaults || {});
  if (patch.salesGstEnabled !== undefined) curGst.enabled = !!patch.salesGstEnabled;
  if (patch.estimateGstEnabled !== undefined) curGst.estimateEnabled = !!patch.estimateGstEnabled;
  if (patch.gstRate !== undefined && Number(patch.gstRate) >= 0) curGst.rate = Number(patch.gstRate);
  if (patch.gstMode !== undefined) curGst.mode = patch.gstMode === 'igst' ? 'igst' : 'cgst_sgst';
  if (patch.hsn !== undefined) curGst.hsn = String(patch.hsn || '').trim();
  ['defaultEstMode', 'defaultMetal', 'defaultPurity', 'defaultWastageMode', 'defaultMakingMode', 'defaultRoundMode', 'defaultPaymentMethod'].forEach(k => {
    if (patch[k] !== undefined) curAd[k] = patch[k];
  });
  const next = Object.assign({}, cur, {
    gst: curGst,
    appDefaults: curAd,
    oldGoldRateSource: patch.oldGoldRateSource !== undefined ? patch.oldGoldRateSource : cur.oldGoldRateSource,
    template: (patch.template && PDF_LAYOUTS[patch.template]) ? patch.template : cur.template,
    estimateTemplate: patch.estimateTemplate !== undefined ? (patch.estimateTemplate === 'thermal-estimate-58' ? 'thermal-estimate-58' : 'thermal-estimate-80') : cur.estimateTemplate,
    thermalSize: patch.thermalSize !== undefined ? patch.thermalSize : cur.thermalSize,
    updatedAt: new Date().toISOString()
  });
  db.pdfSettings = Object.assign({}, db.pdfSettings || {}, { retail: next });
  glWritePdfMirror('retail', next);
  if (triggerSave && typeof save === 'function') {
    const p = save();
    Promise.resolve(p).finally(() => { try { window.glNotifyShopRealtime?.(); } catch (_) {} });
  }
  return next;
};

window.glCanAccessFormatDesigner = function () {
  try {
    const modOn = typeof window.glShopHasFeature === 'function' ? window.glShopHasFeature('format_designer') === true : false;
    if (!modOn) return false;
    if (typeof window.glIsAppearanceAdminUser === 'function') return window.glIsAppearanceAdminUser() === true;
    const ctx = typeof goldleafContext !== 'undefined' ? goldleafContext : null;
    if (ctx?.is_super_admin) return true;
    if (window.glLoginRole === 'staff') return false;
    const r = String(ctx?.role || '').toLowerCase();
    if (r === 'user' || r === 'staff') return false;
    return true;
  } catch (_) {
    return false;
  }
};

async function pdfLoadProfile(){
  if(!client||!session||!goldleafContext?.shop_id||pdfProfileLoading||pdfProfileShop===goldleafContext.shop_id)return;
  pdfProfileLoading=true;const shopId=goldleafContext.shop_id;
  try{const {data,error}=await client.from('goldleaf_shops').select('shop_name,address,phone,gst_number').eq('id',shopId).single();if(goldleafContext?.shop_id===shopId){pdfProfileShop=shopId;if(!error){pdfProfile=data;if(page==='Settings'&&!v2HasFocusedEdit()&&!document.getElementById('pdfSettingsForm')?.dataset.dirty)render();}}}catch{}finally{pdfProfileLoading=false;}
}

const pdfPreviousMerge=window.v2MergeCloudLedgers;
window.v2MergeCloudLedgers=function(remote,local,preferLocal=true){
  const merged=pdfPreviousMerge(remote,local,preferLocal);merged.pdfSettings={};
  for(const mode of ['retail','wholesale']){const a=remote?.pdfSettings?.[mode],b=local?.pdfSettings?.[mode];if(a||b)merged.pdfSettings[mode]=b&&(!a||Date.parse(b.updatedAt||'')>Date.parse(a.updatedAt||''))?b:a;}
  return merged;
};

function pdfSettingField(label,name,value,type='text',extra=''){return '<label class="field">'+label+'<input name="'+name+'" type="'+type+'" value="'+esc(value)+'" '+extra+'></label>';}

function pdfSettingsPanel(){
  const mode=pdfMode(),c=pdfConfig(mode),retail=mode==='retail';
  
  // Sales bill layout choices + unified preset selector dropdown
  const salesDropdownHtml = '<div style="margin:6px 0 10px;padding:10px 12px;border-radius:10px;border:1.5px solid #d4af37;background:linear-gradient(135deg,#fffdf6,#f3fbf6)">'
    + '<label style="display:grid;gap:5px;font-size:12.5px;font-weight:800;color:#0f4c32">📄 Select Sales Bill Preset (A4 / A5 / POS Dropdown)'
    + '<select name="templateDropdownMirror" onchange="const f=this.form;if(f){const r=f.querySelector(\'input[name=template][value=\\\'\'+this.value+\'\\\']\');if(r){r.checked=true;r.dispatchEvent(new Event(\'change\',{bubbles:true}));}f.querySelectorAll(\'.pdf-choice\').forEach(c=>c.classList.toggle(\'selected\',c.querySelector(\'input[name=template]\')?.value===this.value));}">'
    + Object.entries(PDF_LAYOUTS).map(([id, item]) => '<option value="' + id + '" ' + (c.template === id ? 'selected' : '') + '>' + esc(item.name) + ' · ' + esc(item.size) + '</option>').join('')
    + '</select></label></div>';
  const salesCards=Object.entries(PDF_LAYOUTS).map(([id,item])=>
    '<div class="pdf-choice '+(c.template===id?'selected':'')+'">'
    +'<label><input type="radio" name="template" value="'+id+'" '+(c.template===id?'checked':'')+' onchange="const sel=this.form?.querySelector(\'select[name=templateDropdownMirror]\');if(sel)sel.value=this.value">'
    +'<b>'+item.name+'</b><span class="pdf-mini pdf-mini-'+(id.startsWith('thermal')?'thermal':(id.includes('a5')||id.startsWith('compact'))?'compact':id.startsWith('south-a4')?'detailed':id)+'"><i></i><i></i><i></i></span>'
    +'<small>'+esc(item.description)+'</small></label>'
    +'<button type="button" onclick="previewPdfTemplate(\''+id+'\',\'bill\')">Preview</button>'
    +'</div>'
  ).join('');

  // Estimation layout choices (Retail mode only)
  const estimateCard = ([id,item])=>
    '<div class="pdf-choice '+(c.estimateTemplate===id?'selected':'')+'">'
    +'<label><input type="radio" name="estimateTemplate" value="'+id+'" '+(c.estimateTemplate===id?'checked':'')+'>'
    +'<b>'+item.name+'</b><span class="pdf-mini pdf-mini-'+(id.startsWith('thermal')?'thermal':id.includes('compact')?'compact':'detailed')+'"><i></i><i></i><i></i></span>'
    +'<small>'+esc(item.description)+'</small></label>'
    +'<button type="button" onclick="previewPdfTemplate(\''+id+'\',\'estimate\')">Preview</button>'
    +'</div>'
  ;
  const estimateCards = retail ? Object.entries(PDF_ESTIMATE_LAYOUTS).map(estimateCard).join('') : '';
  const exchangeFieldChoices=retail?'<fieldset class="pdf-toggles-fieldset"><legend>Old Exchange · displayed fields</legend><p class="hint">Tick which Old Exchange details appear under the OLD EXCHANGE heading on Estimation, Quotation, Sales, Modal View &amp; PDF. Category (e.g. Old Gold / Old Silver) and credit amount always show.</p><div class="pdf-toggle-grid">'+PDF_EXCHANGE_FIELDS.map(([key,label])=>'<label class="pdf-checkbox"><input type="checkbox" name="exchangePrintFields" value="'+key+'" '+(c.exchangePrintFields.includes(key)?'checked':'')+'> '+label+'</label>').join('')+'</div></fieldset>':'';

  const activeEstPId = c.estSizePreset || c.billDesign?.estSizePreset || 'plus2';
  const estPresetBarHtml = retail && window.GL_EST80_SIZE_PRESETS
    ? '<div style="margin:8px 0 10px;padding:10px 12px;border-radius:10px;border:1.5px solid #d4af37;background:linear-gradient(135deg,#fffdf5,#f2fbf6)">'
      + '<div style="font-size:12.5px;font-weight:800;color:#0f4c32;margin-bottom:6px">🧾 Quotation 80mm Size Presets (Click Option A, B, C or D — Prints Selected Preset Immediately)</div>'
      + '<div style="display:flex;flex-wrap:wrap;gap:7px">'
      + ['standard', 'plus1', 'plus2', 'modalView'].map(pid => {
          const sp = window.GL_EST80_SIZE_PRESETS[pid];
          const isOn = activeEstPId === pid;
          return '<button type="button" data-est-preset="' + pid + '" onclick="glBillDesignerSelectEstPreset(\'' + pid + '\');render()" style="padding:7px 12px;border-radius:9px;border:1.5px solid ' + (isOn ? '#0f4c32' : '#d6cfc0') + ';background:' + (isOn ? '#0f4c32' : '#fff') + ';color:' + (isOn ? '#fff' : '#13251c') + ';font-size:12px;font-weight:800;cursor:pointer">'
            + (isOn ? '✓ ' : '🖨️ ') + esc(sp.name) + ' <small style="display:block;font-weight:600;opacity:.88">' + esc(sp.desc) + '</small></button>';
        }).join('')
      + '</div></div>'
    : '';
  const estimateSection = retail ? 
    '<div class="pdf-settings-subhead"><h3>🔒 Estimation & Quotation Print Format (Option A · B · C · D)</h3><p class="hint">1:1 synced across 👁️ Modal View, POS Bill Designer, USB, Bluetooth, LAN, Cloud Print Station &amp; Browser Print. Saved exclusively for your shop.</p></div>'
    + estPresetBarHtml
    +'<div class="pdf-choices pdf-estimate-choices">'+estimateCards+'</div>'
    +exchangeFieldChoices : '';
  const chitSection=retail?'<div class="pdf-settings-subhead"><h3>Chit Receipt Print Format</h3><p class="hint">Used for chit payment receipts.</p></div><div class="pdf-choices">'+Object.entries(PDF_LAYOUTS).map(([id,item])=>'<label class="pdf-choice '+(c.chitTemplate===id?'selected':'')+'"><input type="radio" name="chitTemplate" value="'+id+'" '+(c.chitTemplate===id?'checked':'')+'><b>'+item.name+'</b><small>'+esc(item.description)+'</small></label>').join('')+'</div>':'';

  // Field visibility toggles
  const toggles = retail ?
    '<fieldset class="pdf-toggles-fieldset">'
    +'<legend>Print Field & Column Visibility</legend>'
    +'<p class="hint">Toggle item details, weights, stone details, and banking information shown on Sales Bills and Estimations.</p>'
    +'<div class="pdf-toggle-grid">'
    +'<label class="pdf-checkbox"><input type="checkbox" name="showGrossLess" '+(c.showGrossLess?'checked':'')+'> Gross Wt & Less Wt</label>'
    +'<label class="pdf-checkbox"><input type="checkbox" name="showNetWeight" '+(c.showNetWeight?'checked':'')+'> Net Gold / Silver Weight</label>'
    +'<label class="pdf-checkbox"><input type="checkbox" name="showWastage" '+(c.showWastage?'checked':'')+'> Wastage % & Wastage Wt</label>'
    +'<label class="pdf-checkbox"><input type="checkbox" name="showWastageAmount" '+(c.showWastageAmount!==false?'checked':'')+'> Wastage Amount (₹ below Wst)</label>'
    +'<label class="pdf-checkbox"><input type="checkbox" name="showEstCustomerName" '+(c.showEstCustomerName!==false?'checked':'')+'> Customer Name (Estimation)</label>'
    +'<label class="pdf-checkbox"><input type="checkbox" name="showEstCustomerPhone" '+(c.showEstCustomerPhone!==false?'checked':'')+'> Customer Phone (Estimation)</label>'
    +'<label class="pdf-checkbox"><input type="checkbox" name="showRate" '+(c.showRate!==false?'checked':'')+'> Metal Rate / Gram</label>'
    +'<label class="pdf-checkbox"><input type="checkbox" name="showMaking" '+(c.showMaking?'checked':'')+'> Making Charges / Labour</label>'
    +'<label class="pdf-checkbox"><input type="checkbox" name="showHuid" '+(c.showHuid?'checked':'')+'> HUID / Tag Barcode</label>'
    +'<label class="pdf-checkbox"><input type="checkbox" name="showStones" '+(c.showStones?'checked':'')+'> Stone & Diamond Breakup</label>'
    +'<label class="pdf-checkbox"><input type="checkbox" name="showOtherCharges" '+(c.showOtherCharges!==false?'checked':'')+'> Other Charges</label>'
    +'<label class="pdf-checkbox"><input type="checkbox" name="showVa" '+(c.showVa!==false?'checked':'')+'> Value Added (VA)</label>'
    +'<label class="pdf-checkbox"><input type="checkbox" name="showModel" '+(c.showModel?'checked':'')+'> Model / Design Name</label>'
    +'<label class="pdf-checkbox"><input type="checkbox" name="respectProductPrintFlags" '+(c.respectProductPrintFlags!==false?'checked':'')+'> 🔒 Respect Product Print-Hide Flags</label>'
    +'<label class="pdf-checkbox"><input type="checkbox" name="showExchange" '+(c.showExchange?'checked':'')+'> Old Exchange Details</label>'
    +'<label class="pdf-checkbox"><input type="checkbox" name="showBankQR" '+(c.showBankQR?'checked':'')+'> Bank Details & UPI Payment QR</label>'
    +'<label class="pdf-checkbox"><input type="checkbox" name="showTerms" '+(c.showTerms?'checked':'')+'> Terms & Signature Blocks</label>'
    +'<label class="pdf-checkbox"><input type="checkbox" name="showExpiry" '+(c.showExpiry?'checked':'')+'> Estimation Expiry / Validity Date</label>'
    +'</div>'
    +'</fieldset>' : '';

  const _syncedSizeRoutes = (typeof window.glGetEffectiveSizeRoutes === 'function') ? window.glGetEffectiveSizeRoutes(c) : (c.printerSizeRoutes || {});
  const _effThermalPrinter = _syncedSizeRoutes['80mm']?.printerName || _syncedSizeRoutes['58mm']?.printerName || c.thermalPrinterName || '';
  const _effThermalSize = _syncedSizeRoutes['80mm'] ? '3inch' : (_syncedSizeRoutes['58mm'] ? '2inch' : (c.thermalSize || '3inch'));
  const _effA4Printer = _syncedSizeRoutes['A4']?.printerName || c.a4PrinterName || '';

  // Thermal POS Printer Configuration
  let thermalSettings = 
    (typeof window.glSyncedPrintersSummaryHtml === 'function' ? window.glSyncedPrintersSummaryHtml(c) : '')
    +'<fieldset class="pdf-thermal-settings">'
    +'<legend>Thermal POS Printer Configuration</legend>'
    +'<p class="hint">Configure default thermal roll width, feed spacing, and estimation disclaimer footer. Roll size &amp; printer name auto-sync from <b>Settings → Printer</b>.</p>'
    +'<div class="grid">'
    +'<label class="field">Thermal Printer Roll Size<select name="thermalSize">'
    +'<option value="3inch" '+(_effThermalSize==='3inch'?'selected':'')+'>3 Inch (80mm) · Standard POS (Recommended)</option>'
    +'<option value="2inch" '+(_effThermalSize==='2inch'?'selected':'')+'>2 Inch (58mm) · Mini Bluetooth Slip</option>'
    +'<option value="4inch" '+(_effThermalSize==='4inch'?'selected':'')+'>4 Inch (100mm) · Wide Thermal</option>'
    +'<option value="custom" '+(_effThermalSize==='custom'?'selected':'')+'>Custom Width</option>'
    +'</select></label>'
    +pdfSettingField('Feed blank lines at end','thermalFeed',c.thermalFeed,'number','min="0" max="10" step="1"')
    +'</div>'
    +'<label class="field wide">Default Estimation Bottom Margin / Disclaimer Text<textarea name="estimateBottomMargin" rows="2" maxlength="300">'+esc(c.estimateBottomMargin||'')+'</textarea></label>'
    +'</fieldset>'
    +'<fieldset class="pdf-thermal-settings">'
    +'<legend>Shop Printer Routing (80mm Thermal + Separate A4)</legend>'
    +'<p class="hint">Scoped exclusively to this shop login (multi-brand 80mm USB / LAN / Bluetooth + A4 setup). Values auto-sync with your selections in <b>Settings → Printer</b>.</p>'
    +'<div class="pdf-printer-routing-grid">'
    +'<label class="field">80mm Thermal Print Mode<select name="thermalPrintMode">'
    +'<option value="auto" '+((c.thermalPrintMode||'auto')==='auto'?'selected':'')+'>Auto (Use Bridge if running, else Browser 80mm · Recommended)</option>'
    +'<option value="browser" '+(c.thermalPrintMode==='browser'?'selected':'')+'>Browser System Print (Any 80mm Brand · No Helper Needed)</option>'
    +'<option value="helper" '+(c.thermalPrintMode==='helper'?'selected':'')+'>Local Print Bridge (Direct Windows Printer / Citizen CT-D150)</option>'
    +'</select></label>'
    +'<label class="field">Thermal Driver Profile<select name="thermalDriverProfile">'
    +'<option value="auto" '+((c.thermalDriverProfile||'auto')==='auto'?'selected':'')+'>Auto-Detect (Citizen CT-D150 form else Universal 80mm)</option>'
    +'<option value="citizen-ctd150" '+(c.thermalDriverProfile==='citizen-ctd150'?'selected':'')+'>Citizen CT-D150 (72mm Fixed 279mm Form)</option>'
    +'<option value="universal-thermal" '+(c.thermalDriverProfile==='universal-thermal'?'selected':'')+'>Universal 80mm / 58mm (Epson, TVS, Rugtek, Posiflex, Star)</option>'
    +'</select></label>'
    +'<label class="field">Thermal Printer Name (Auto-Synced)<div style="display:flex;gap:6px;width:100%;min-width:0"><input name="thermalPrinterName" id="glThermalPrinterInput" list="glInstalledPrintersList" value="'+esc(_effThermalPrinter)+'" placeholder="e.g. CITIZEN CT-D150 or EPSON TM-T82" style="flex:1;min-width:0;width:100%"><button type="button" style="flex-shrink:0;white-space:nowrap" onclick="window.glDetectShopPrinters&&glDetectShopPrinters()" title="Load installed printers from local print bridge">↻ Detect</button></div><datalist id="glInstalledPrintersList"></datalist></label>'
    +pdfSettingField('A4 / Laser Printer Label (Auto-Synced)','a4PrinterName',_effA4Printer,'','placeholder="e.g. HP LaserJet / Canon (Browser Print)" style="width:100%;min-width:0"')
    +'</div>'
    +'<p class="hint" id="glPrinterDetectStatus" style="margin-top:4px"></p>'
    +'</fieldset>'
    +'<fieldset class="pdf-thermal-settings">'
    +'<legend>Multi-Laptop &amp; Mobile Thermal Print Bridge (USB · Wi-Fi · Bluetooth)</legend>'
    +'<p class="hint">Print from ANY mobile phone or ANY laptop signed into this shop — jobs automatically route to whichever laptop has your thermal printer ONLINE (USB, Wi-Fi, or Bluetooth). Offline laptops never steal jobs.</p>'
    +'<style>.gl-pr-sw-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:9px 11px;border-radius:10px;border:1px solid var(--line,#dcd5c5);background:var(--white,#fff);margin-bottom:7px;cursor:pointer}.gl-pr-sw-row b{display:block;font-size:12.8px;color:var(--ink,#13251c)}.gl-pr-sw-row small{display:block;font-size:11.3px;color:var(--muted,#627068);margin-top:1px}.gl-pr-sw{position:relative;display:inline-flex;align-items:center;flex-shrink:0;width:44px;height:24px}.gl-pr-sw input{opacity:0;width:0;height:0;position:absolute}.gl-pr-sw-track{position:absolute;inset:0;border-radius:999px;background:#cbd5e1;transition:background .18s ease}.gl-pr-sw-track:after{content:"";position:absolute;left:3px;top:3px;width:18px;height:18px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.25);transition:transform .18s ease}.gl-pr-sw input:checked+.gl-pr-sw-track{background:#0f4c32}.gl-pr-sw input:checked+.gl-pr-sw-track:after{transform:translateX(20px)}html[data-theme="dark"] .gl-pr-sw-row{background:#14231c;border-color:rgba(255,255,255,.12)}html[data-theme="dark"] .gl-pr-sw-row b{color:#eef5f0}html[data-theme="dark"] .gl-pr-sw-row small{color:#9cb4a6}</style>'
    +'<label class="gl-pr-sw-row"><span><b>🖥 Laptop Print Station (Auto-Receive &amp; Print)</b><small>Automatically prints mobile &amp; other-laptop jobs ONLY on the PC where the printer is ONLINE.</small></span><span class="gl-pr-sw"><input type="checkbox" name="remotePrintStation" '+(c.remotePrintStation!==false?'checked':'')+'><span class="gl-pr-sw-track"></span></span></label>'
    +'<label class="gl-pr-sw-row"><span><b>📱 Send Mobile &amp; Other-Laptop Prints to Print Station</b><small>Any phone or secondary laptop logged into this shop sends 80mm slips straight to the connected printer PC.</small></span><span class="gl-pr-sw"><input type="checkbox" name="remotePrintFromMobile" '+(c.remotePrintFromMobile!==false?'checked':'')+'><span class="gl-pr-sw-track"></span></span></label>'
    +'<label class="gl-pr-sw-row"><span><b>💻 Allow THIS PC to Act as Print Station (Per-Device)</b><small>Turn OFF on laptops that do NOT have a printer attached (saved only on this device).</small></span><span class="gl-pr-sw"><input type="checkbox" id="glDeviceStationToggle" '+((window.goldleafDirectPrint?.getDeviceStationPref?.()!=='off')?'checked':'')+' onchange="window.goldleafDirectPrint?.setDeviceStationPref?.(this.checked?\'auto\':\'off\');say(this.checked?\'This PC can act as Print Station when printer is ONLINE.\':\'This PC set to Sender-Only mode (will forward prints to your Printer Laptop).\')"><span class="gl-pr-sw-track"></span></span></label>'
    +'<div style="margin-top:10px;padding:10px 12px;border-radius:10px;border:1px solid rgba(15,76,50,.28);background:rgba(15,76,50,.06)">'
      +'<div style="font-weight:800;font-size:13px;color:#0f4c32;margin-bottom:4px">🛡️ '+esc(c.shopName||goldleafContext?.shop_name||'Shop')+' · Secured Universal Thermal Print Helper (v2.39.25 · USB + LAN + BT)</div>'
      +'<p class="hint" style="margin:0 0 8px">Run this 1-click installer <b>once</b> on any counter PC connected to your 80mm / 58mm thermal printer (USB, Direct LAN Ethernet Port 9100, Wi-Fi, or Bluetooth COM). Prints your exact locked Option A format across all channels.</p>'
      +'<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">'
      +'<a class="primary" style="display:inline-flex;align-items:center;gap:6px;padding:7px 12px;border-radius:8px;text-decoration:none;font-size:12.5px;font-weight:700;background:#0f4c32;color:#fff" href="./tools/Install-Goldleaf-Print-Helper.cmd?v=2.39.25" download="Install-Goldleaf-Print-Helper.cmd">⬇ Download Secured Print Helper (v2.39.25)</a>'
      +'<button type="button" onclick="window.glCopyCitizenInstallCmd&&glCopyCitizenInstallCmd()">📋 Copy Win+R 1-Line Setup</button>'
      +'<button type="button" onclick="window.glCheckLivePrinterStatus&&glCheckLivePrinterStatus()">🩺 Check This PC Printer Status</button>'
      +'<button type="button" onclick="window.goldleafDirectPrint?.connectBluetooth?.()">📶 Pair Bluetooth Printer</button>'
      +'<button type="button" onclick="window.goldleafDirectPrint?.pollRemote?.(true)">↻ Check Cloud Print Queue</button>'
      +'<button type="button" onclick="window.glLoadCloudPrintQueue&&glLoadCloudPrintQueue()">📋 View Recent Cloud Jobs</button>'
      +'<button type="button" onclick="window.glClearCloudPrintQueue&&glClearCloudPrintQueue()">🧹 Clear All Print Queues</button>'
      +'</div><p class="hint" id="glLiveBridgeStatus" style="margin:6px 0 0;font-weight:600"></p><div id="glCloudQueueBox" style="margin-top:6px"></div></div>'
    +'</fieldset>'
    +(retail?'<fieldset class="pdf-thermal-settings">'
      +'<legend>Old Gold Pure Rate Source</legend>'
      +'<p class="hint">Choose which 24K rate appears in the Old Gold Exchange Pure Rate field (Rate Book, Gold Pure Cash Rate, or a dropdown with both).</p>'
      +'<div class="grid"><label class="field">Old Gold Pure Rate Option<select name="oldGoldRateSource">'
      +'<option value="both" '+((c.oldGoldRateSource||'both')==='both'?'selected':'')+'>Both (Show Dropdown in Old Gold)</option>'
      +'<option value="rateBook" '+(c.oldGoldRateSource==='rateBook'?'selected':'')+'>Pure Rate Book only</option>'
      +'<option value="cashRate" '+(c.oldGoldRateSource==='cashRate'?'selected':'')+'>Gold Pure Cash Rate only</option>'
      +'</select></label></div>'
      +'</fieldset>':'');

  if (window.glIsMobileAppOrPhone && window.glIsMobileAppOrPhone()) {
    // Mobile app / phone: hide Windows-only driver routing, Print Helper (.cmd / Win+R) & Print Station switches.
    thermalSettings = thermalSettings
      .replace(/<fieldset class="pdf-thermal-settings"><legend>Shop Printer Routing[\s\S]*?<\/fieldset>/, '<input type="hidden" name="thermalPrinterName" value="' + esc(_effThermalPrinter) + '"><input type="hidden" name="a4PrinterName" value="' + esc(_effA4Printer) + '">')
      .replace(/<fieldset class="pdf-thermal-settings"><legend>Multi-Laptop[\s\S]*?<\/fieldset>/, '<fieldset class="pdf-thermal-settings"><legend>Mobile Printing</legend><p class="hint">Print directly from this phone over Bluetooth, LAN or Wi-Fi (Settings → Printer), or send to your shop Print Station.</p><input type="checkbox" name="remotePrintStation" ' + (c.remotePrintStation !== false ? 'checked' : '') + ' hidden style="display:none"><label class="pdf-checkbox"><input type="checkbox" name="remotePrintFromMobile" ' + (c.remotePrintFromMobile !== false ? 'checked' : '') + '> Send prints to Shop Print Station when no direct printer is online</label></fieldset>');
  }
  // Bank & UPI QR Settings
  const bankSettings = 
    '<fieldset class="pdf-bank-settings">'
    +'<legend>Shop Bank Account & UPI Payment Details</legend>'
    +'<p class="hint">Bank account details and UPI ID generate a scannable dynamic payment QR code on printed bills and quotations.</p>'
    +'<div class="grid">'
    +pdfSettingField('Bank name','bankName',c.bankName||'','text','placeholder="e.g. State Bank of India / HDFC Bank"')
    +pdfSettingField('Branch name','bankBranch',c.bankBranch||'','text','placeholder="e.g. Main Branch, Madurai"')
    +pdfSettingField('Account number','accountNo',c.accountNo||'','text','placeholder="e.g. 50200012345678"')
    +pdfSettingField('IFSC code','ifsc',c.ifsc||'','text','placeholder="e.g. SBIN0001234" maxlength="11"')
    +pdfSettingField('UPI ID for Payment QR Code','upiId',c.upiId||'','text','placeholder="e.g. yourshop@upi / 9876543210@okaxis"')
    +'</div>'
    +'</fieldset>';

  // Optional Retail GST Settings
  const estGstDef = c.gst.estimateEnabled !== undefined ? !!c.gst.estimateEnabled : !!c.gst.enabled;
  const gst=retail?'<fieldset class="pdf-gst-settings"><legend>Optional Retail GST</legend><label class="pdf-checkbox"><input type="checkbox" name="gstEnabled" '+(c.gst.enabled?'checked':'')+'> Enable GST by default for new Retail Sales Bills</label><label class="pdf-checkbox"><input type="checkbox" name="estimateGstEnabled" '+(estGstDef?'checked':'')+'> Enable GST by default for new Estimations / Quotations (manual ON/OFF still works per estimate)</label><p class="hint">GST can still be switched ON or OFF manually for any individual bill or estimation.</p><div class="grid">'+pdfSettingField('GST percentage','gstRate',c.gst.rate,'number','min="0" max="100" step=".01"')+'<label class="field">Tax split<select name="gstMode"><option value="cgst_sgst" '+(c.gst.mode!=='igst'?'selected':'')+'>CGST + SGST</option><option value="igst" '+(c.gst.mode==='igst'?'selected':'')+'>IGST</option></select></label>'+pdfSettingField('Default HSN · optional','hsn',c.gst.hsn)+'</div></fieldset>':'';

  return '<section class="panel pdf-settings-panel">'
    +'<div class="pdf-settings-header">'
    +'<h2>'+ (retail?'Retail':'Wholesale')+' · Bill & PDF Print Settings</h2>'
    +'<p class="hint">Select templates for Sales Bills and Estimations across A4, A5, and Thermal 80mm/58mm sizes. Formats are saved and used across your workspace.</p>'
    +'</div>'
    +'<form id="pdfSettingsForm" data-mode="'+mode+'" oninput="this.dataset.dirty=1" onsubmit="savePdfSettings(event)">'
    +'<div class="pdf-settings-subhead"><h3>Sales Bill & Invoice Print Format</h3><p class="hint">Choose default layout for customer sales tax bills and invoices.</p></div>'
    +salesDropdownHtml
    +'<div class="pdf-choices">'+salesCards+'</div>'
    +estimateSection
    +chitSection
    +(retail?'<fieldset class="pdf-toggles-fieldset"><legend>Repair Receipt Print</legend>'
      +'<p class="hint">Choose the details to print. Total paid and balance due are always shown.</p><div class="pdf-toggle-grid">'
      +PDF_REPAIR_FIELDS.map(([key,label])=>'<label class="pdf-checkbox"><input type="checkbox" name="repairReceiptFields" value="'+key+'" '
        +(c.repairReceiptFields.includes(key)?'checked':'')+'> '+label+'</label>').join('')+'</div><button type="button" onclick="previewPdfTemplate(null,\'repair\')">Preview Repair Receipt</button></fieldset>':'')
    +toggles
    +thermalSettings
    +bankSettings
    +'<div class="pdf-settings-subhead"><h3>Shop Header & Branding</h3></div>'
    +'<div class="grid">'
    +pdfSettingField('Shop name *','shopName',c.shopName,'text','required maxlength="160"')
    +pdfSettingField('Phone','phone',c.phone,'tel')
    +(retail?pdfSettingField('GSTIN · header','gstNumber',c.gstNumber,'text','maxlength="15"'):'')
    +'<label class="field">Header alignment<select name="alignment"><option value="template" '+(c.alignment==='template'?'selected':'')+'>Use template style</option><option value="left" '+(c.alignment==='left'?'selected':'')+'>Left</option><option value="center" '+(c.alignment==='center'?'selected':'')+'>Centre</option></select></label>'
    +'<label class="field wide">Shop address<textarea name="address" rows="2" maxlength="500">'+esc(c.address)+'</textarea></label>'
    +'<label class="field wide">Extra header line<textarea name="headerText" rows="2" maxlength="250">'+esc(c.headerText)+'</textarea></label>'
    +'<label class="field wide">Footer / terms<textarea name="footerText" rows="2" maxlength="800">'+esc(c.footerText)+'</textarea></label>'
    +'</div>'
    +gst
    +'<div class="right" style="display:flex;gap:10px;justify-content:flex-end;margin-top:16px">'
    +'<button type="button" onclick="previewPdfTemplate(null,\'bill\')">Preview Bill</button>'
    +(retail?'<button type="button" onclick="previewPdfTemplate(null,\'estimate\')">Preview Estimation</button>':'')
    +'<button class="primary">Save PDF Settings</button>'
    +'</div>'
    +'<p id="pdfSettingsMessage" role="status" class="hint"></p>'
    +'</form>'
    +'</section>';
}

function pdfReadSettingsForm(){
  const form=document.getElementById('pdfSettingsForm');if(!form)return pdfConfig();
  const f=new FormData(form),mode=form.dataset.mode,c=pdfConfig(mode);
  return Object.assign({},c,{
    template: f.get('template')||'classic',
    estimateTemplate: f.get('estimateTemplate') === 'thermal-estimate-58' ? 'thermal-estimate-58' : 'thermal-estimate-80',
    estimateGridFields: c.estimateGridFields || PDF_GRID_DEFAULTS,
    exchangePrintFields: mode==='retail' ? f.getAll('exchangePrintFields').filter(key=>PDF_EXCHANGE_KEYS.includes(key)) : c.exchangePrintFields,
    chitTemplate: f.get('chitTemplate')||c.chitTemplate||'compact-a5-p',
    repairReceiptFields: mode==='retail' ? f.getAll('repairReceiptFields').filter(key=>PDF_REPAIR_KEYS.includes(key)) : c.repairReceiptFields,
    thermalSize: f.get('thermalSize')||'3inch',
    thermalFeed: parseInt(f.get('thermalFeed')||3, 10),
    estimateBottomMargin: String(f.get('estimateBottomMargin')||'').trim(),
    showGrossLess: f.has('showGrossLess'),
    showNetWeight: f.has('showNetWeight'),
    showWastage: f.has('showWastage'),
    showWastageAmount: f.has('showWastageAmount'),
    showEstCustomerName: f.has('showEstCustomerName'),
    showEstCustomerPhone: f.has('showEstCustomerPhone'),
    showRate: f.has('showRate'),
    showMaking: f.has('showMaking'),
    showHuid: f.has('showHuid'),
    showStones: f.has('showStones'),
    showOtherCharges: f.has('showOtherCharges'),
    showVa: f.has('showVa'),
    showModel: f.has('showModel'),
    respectProductPrintFlags: f.has('respectProductPrintFlags'),
    showExchange: f.has('showExchange'),
    showBankQR: f.has('showBankQR'),
    showTerms: f.has('showTerms'),
    showExpiry: f.has('showExpiry'),
    showRateStrip: f.has('showRateStrip'),
    showPanState: f.has('showPanState'),
    showHallmark: f.has('showHallmark'),
    showHsnSummary: f.has('showHsnSummary'),
    showChitSummary: f.has('showChitSummary'),
    showAmountWords: f.has('showAmountWords'),
    remotePrintStation: f.has('remotePrintStation'),
    remotePrintFromMobile: f.has('remotePrintFromMobile'),
    thermalPrintMode: f.get('thermalPrintMode')||c.thermalPrintMode||'auto',
    thermalDriverProfile: f.get('thermalDriverProfile')||c.thermalDriverProfile||'auto',
    thermalPrinterName: String(f.get('thermalPrinterName')||'').trim(),
    a4PrinterName: String(f.get('a4PrinterName')||'').trim(),
    oldGoldRateSource: f.get('oldGoldRateSource')||'both',
    bankName: String(f.get('bankName')||'').trim(),
    bankBranch: String(f.get('bankBranch')||'').trim(),
    accountNo: String(f.get('accountNo')||'').trim(),
    ifsc: String(f.get('ifsc')||'').trim().toUpperCase(),
    upiId: String(f.get('upiId')||'').trim(),
    shopName: String(f.get('shopName')||'').trim(),
    phone: String(f.get('phone')||'').trim(),
    gstNumber: String(f.get('gstNumber')||'').trim().toUpperCase(),
    address: String(f.get('address')||'').trim(),
    headerText: String(f.get('headerText')||'').trim(),
    footerText: String(f.get('footerText')||'').trim(),
    alignment: f.get('alignment')||'template',
    gst: mode==='retail'?{enabled:f.has('gstEnabled'),estimateEnabled:f.has('estimateGstEnabled'),rate:n(f.get('gstRate')),mode:f.get('gstMode')==='igst'?'igst':'cgst_sgst',hsn:String(f.get('hsn')||'').trim()}:c.gst
  });
}

window.glDetectShopPrinters=async function(){
  const status=document.getElementById('glPrinterDetectStatus'),dl=document.getElementById('glInstalledPrintersList'),inp=document.getElementById('glThermalPrinterInput');
  if(status)status.textContent='Checking local print bridge (127.0.0.1:17655)…';
  const info=await window.goldleafDirectPrint?.listPrinters?.();
  if(!info||!Array.isArray(info.printers)){
    if(status)status.textContent='Local print bridge not running on this PC. Type your printer name manually or use Browser System Print mode.';
    return;
  }
  if(dl)dl.innerHTML=info.printers.map(p=>'<option value="'+esc(p)+'">').join('');
  if(inp&&!inp.value&&info.printers.length){
    const preferred=info.printers.find(p=>/citizen|epson|tvs|rugtek|posiflex|star|rongta|80mm|thermal|pos/i.test(p))||info.defaultPrinter||info.printers[0];
    if(preferred)inp.value=preferred;
  }
  if(status)status.textContent='Detected '+info.printers.length+' Windows printer(s): '+info.printers.join(', ');
};
window.glCheckLivePrinterStatus=async function(){
  const el=document.getElementById('glLiveBridgeStatus');
  const inp=document.getElementById('glThermalPrinterInput');
  const printer=(inp?.value||pdfConfig('retail').thermalPrinterName||'').trim();
  const label=printer||'Default Thermal Printer';
  if(el)el.textContent='Checking Print Helper & '+label+' status on this PC…';
  const st=await window.goldleafDirectPrint?.status?.(printer,true);
  if(!st||!st.helperUp){
    const msg='🔴 Print Helper is NOT running on this PC — prints from here will forward to your connected Print Station laptop (or download & run the Helper on the PC with '+label+').';
    if(el)el.textContent=msg;
    return say(msg,{forceModal:true,tone:'danger',title:'Print Helper Not Running Here'});
  }
  const resolvedLabel=st.printer||label;
  if(st.online){
    const msg='🟢 ONLINE · '+resolvedLabel+' ('+(st.connectionType||'Local')+(st.port?' · '+st.port:'')+') — This PC is READY as the live Print Station for all laptops & phones!';
    if(el)el.textContent=msg;
    return say(msg);
  }
  const msg='🟠 Helper Running, but '+resolvedLabel+' is OFFLINE on this PC ('+(st.connectionType||'USB')+(st.port?' · '+st.port:'')+', '+st.jobCount+' queued). This PC will NOT steal jobs — prints will automatically forward to the laptop where '+resolvedLabel+' IS online.';
  if(el)el.textContent=msg;
  return say(msg,{forceModal:true,tone:'danger',title:'Printer Offline on This PC'});
};
const GL_PRINTER_CHANNELS = [
  { id: 'usb', label: 'USB', icon: '🔌', sub: 'Direct Cable' },
  { id: 'lan', label: 'LAN', icon: '🌐', sub: 'Ethernet IP' },
  { id: 'wifi', label: 'Wi-Fi', icon: '📡', sub: 'Wireless Net' },
  { id: 'bluetooth', label: 'Bluetooth', icon: '📶', sub: 'Portable / Tag' }
];
const GL_PRINTER_SIZES = [
  { id: '80mm', label: '80mm Thermal' },
  { id: '58mm', label: '58mm Roll' },
  { id: 'A4', label: 'A4 Bill' },
  { id: 'Tag', label: 'Tag Label' }
];
const GL_PRINTER_DOC_TYPES = [
  { id: 'estimate', label: 'Estimation' },
  { id: 'sales', label: 'Sales Bill' },
  { id: 'chit', label: 'Chit' },
  { id: 'repair', label: 'Repair' },
  { id: 'order', label: 'Order' },
  { id: 'tag', label: 'Tag' }
];
function glDefaultDocsForSize(sizeId) {
  if (sizeId === 'A4') return ['sales', 'chit'];
  if (sizeId === 'Tag') return ['tag'];
  return ['estimate', 'repair', 'order'];
}
window._glLastDetectedPrinters = window._glLastDetectedPrinters || [];
window._glPrinterToastMsg = window._glPrinterToastMsg || '';

function glInferPrinterChannel(connectionType, port, name, isLan) {
  const s = [connectionType, port, name].join(' ').toLowerCase();
  if (/bluetooth|\bbt\b|ble/.test(s)) return 'bluetooth';
  if (/wi-?fi|wireless|wlan/.test(s)) return 'wifi';
  if (isLan || /lan|ethernet|tcp|9100|\d{1,3}(?:\.\d{1,3}){3}/.test(s)) return 'lan';
  return 'usb';
}
function glDefaultSizeForPrinter(p) {
  const nm = String(p?.name || '').toLowerCase();
  if (/tag|label|barcode|seznik|ld08|detong|tsc|zebra|niimbot|phomemo|\bdp-|\blp-/i.test(nm)) return 'Tag';
  if (p?.channel === 'bluetooth' && /58|2\s*inch|portable|mini/i.test(nm)) return '58mm';
  if (/laser|deskjet|inkjet|ecotank|officejet|lbp|a4|hp |canon|brother/i.test(nm)) return 'A4';
  return '80mm';
}
window.glGetEffectiveSizeRoutes = function (cfgArg) {
  const cfg = cfgArg || pdfConfig('retail');
  const devPref = window.goldleafDirectPrint?.getDevicePrinterPref?.() || {};
  const devRoutes = (devPref && devPref.sizeRoutes && typeof devPref.sizeRoutes === 'object') ? devPref.sizeRoutes : {};
  const shopRoutes = (cfg && cfg.printerSizeRoutes && typeof cfg.printerSizeRoutes === 'object') ? cfg.printerSizeRoutes : {};
  const out = {};
  GL_PRINTER_SIZES.forEach(s => {
    const r = devRoutes[s.id] || shopRoutes[s.id];
    if (r && r.printerName) out[s.id] = Object.assign({}, r);
  });
  const explicitlyConfigured = !!(devPref?.sizeRoutesConfigured || cfg?.sizeRoutesConfigured);
  const thermalTurnedOff = !!(devPref?.thermalExplicitlyOff || cfg?.thermalExplicitlyOff);
  // Preserve existing 80mm/58mm thermal printer (e.g. CITIZEN CT-D150) even when user turns ON a Bluetooth Tag printer (LD0801)!
  if (!out['80mm'] && !out['58mm'] && !thermalTurnedOff) {
    const usedNames = new Set(Object.values(out).map(r => r?.printerName).filter(Boolean));
    const defP = String((!explicitlyConfigured ? devPref.printerName : '') || cfg.thermalPrinterName || '').trim();
    if (defP && !usedNames.has(defP) && glDefaultSizeForPrinter({ name: defP }) !== 'Tag') {
      const legacySize = (devPref.widthMm === 58 || cfg.thermalSize === '2inch') ? '58mm' : '80mm';
      const isLan = /\d{1,3}(?:\.\d{1,3}){3}/.test(defP);
      const ch = (devPref.channel && devPref.channel !== 'auto' && devPref.channel !== 'bluetooth') ? devPref.channel : glInferPrinterChannel('', '', defP, isLan);
      out[legacySize] = { printerName: defP, channel: ch, connectionType: ch.toUpperCase(), port: devPref.port || '', docs: glDefaultDocsForSize(legacySize) };
    }
  }
  if (!out['A4'] && !explicitlyConfigured) {
    const defA4 = String(cfg.a4PrinterName || '').trim();
    if (defA4 && (!out['80mm'] || out['80mm'].printerName !== defA4) && (!out['58mm'] || out['58mm'].printerName !== defA4)) {
      const chA4 = glInferPrinterChannel('', '', defA4, /\d{1,3}(?:\.\d{1,3}){3}/.test(defA4));
      out['A4'] = { printerName: defA4, channel: chA4, connectionType: chA4.toUpperCase(), port: '' };
    }
  }
  return out;
};
function glPersistSizeRoutes(sizeRoutes, activeChannelOverride) {
  const clean = {};
  const usedPrinters = new Set();
  GL_PRINTER_SIZES.forEach(s => {
    const r = sizeRoutes && sizeRoutes[s.id];
    if (r && r.printerName && !usedPrinters.has(r.printerName)) {
      usedPrinters.add(r.printerName);
      const validDocs = Array.isArray(r.docs) && r.docs.length
        ? r.docs.filter(d => GL_PRINTER_DOC_TYPES.some(dt => dt.id === d))
        : glDefaultDocsForSize(s.id);
      clean[s.id] = {
        printerName: String(r.printerName),
        channel: ['usb', 'lan', 'wifi', 'bluetooth'].includes(r.channel) ? r.channel : 'usb',
        connectionType: String(r.connectionType || ''),
        port: String(r.port || ''),
        docs: validDocs
      };
    }
  });
  const primaryThermal = clean['80mm'] || clean['58mm'] || null;
  const primaryAny = primaryThermal || clean['Tag'] || clean['A4'] || null;
  const devPrev = window.goldleafDirectPrint?.getDevicePrinterPref?.() || {};
  const nextActiveCh = (activeChannelOverride !== undefined && activeChannelOverride !== null)
    ? activeChannelOverride
    : (devPrev.activeChannel || primaryAny?.channel || 'lan');
  // CRITICAL: Thermal receipt channel/printerName must NEVER fall back to 'Tag' (e.g. LD0801) or 'A4'!
  // Otherwise turning ON LD0801 for Tag Labels would hijack 80mm Estimation printing over Bluetooth!
  window.goldleafDirectPrint?.setDevicePrinterPref?.({
    channel: primaryThermal ? primaryThermal.channel : 'auto',
    activeChannel: nextActiveCh,
    printerName: primaryThermal ? primaryThermal.printerName : '',
    connectionType: primaryThermal ? primaryThermal.connectionType : '',
    port: primaryThermal ? primaryThermal.port : '',
    widthMm: clean['80mm'] ? 80 : (clean['58mm'] ? 58 : 0),
    sizeRoutes: clean,
    sizeRoutesConfigured: true
  });
  // Auto-sync into shop Print & PDF Templates config so Print & PDF Templates immediately shows Citizen 80mm / A4 / Tag!
  const cur = pdfConfig('retail');
  const nextRoutes = Object.assign({}, cur.printerRoutes || {});
  Object.keys(nextRoutes).forEach(k => { nextRoutes[k] = Object.assign({}, nextRoutes[k], { enabled: false }); });
  Object.keys(clean).forEach(sz => {
    const r = clean[sz];
    nextRoutes[r.printerName] = Object.assign({}, nextRoutes[r.printerName] || {}, {
      enabled: true, connectionType: r.connectionType || r.channel.toUpperCase(), port: r.port || '', size: sz, docs: r.docs
    });
  });
  const nextSettings = Object.assign({}, cur, {
    printerSizeRoutes: clean,
    sizeRoutesConfigured: true,
    printerRoutes: nextRoutes,
    updatedAt: new Date().toISOString()
  });
  if (clean['80mm']) {
    nextSettings.thermalPrinterName = clean['80mm'].printerName;
    nextSettings.thermalSize = '3inch';
    nextSettings.thermalExplicitlyOff = false;
  } else if (clean['58mm']) {
    nextSettings.thermalPrinterName = clean['58mm'].printerName;
    nextSettings.thermalSize = '2inch';
    nextSettings.thermalExplicitlyOff = false;
  } else if (cur.printerSizeRoutes?.['80mm'] || cur.printerSizeRoutes?.['58mm']) {
    // Only clear thermalPrinterName if an active 80mm/58mm route was explicitly turned OFF
    nextSettings.thermalPrinterName = '';
    nextSettings.thermalExplicitlyOff = true;
  } else {
    // Keep existing Citizen / 80mm thermalPrinterName intact when user only toggled Tag (LD0801) or A4!
    nextSettings.thermalPrinterName = String(cur.thermalPrinterName || '').trim();
  }
  nextSettings.a4PrinterName = clean['A4'] ? clean['A4'].printerName : '';
  nextSettings.tagPrinterName = clean['Tag'] ? clean['Tag'].printerName : '';
  db.pdfSettings = Object.assign({}, db.pdfSettings, { retail: nextSettings });
  save();
  return clean;
}
function glCollectAllPrinters(detectedDetails) {
  const cfg = pdfConfig('retail');
  const routes = Object.assign({}, cfg.printerRoutes || {});
  const sizeRoutes = window.glGetEffectiveSizeRoutes(cfg);
  const devPref = window.goldleafDirectPrint?.getDevicePrinterPref?.() || {};
  const btStatus = window.goldleafDirectPrint?.bluetoothStatus?.() || { connected: false, name: '' };
  const byName = new Map();
  (Array.isArray(detectedDetails) ? detectedDetails : []).forEach(p => {
    if (!p || !p.name) return;
    if (p.connectionType === 'Virtual' && !routes[p.name]?.enabled) return;
    const isLan = !!p.isLan || /LAN/i.test(String(p.connectionType || '')) || /\d{1,3}(?:\.\d{1,3}){3}/.test(String(p.port || p.name));
    const channel = glInferPrinterChannel(p.connectionType, p.port, p.name, isLan);
    byName.set(p.name, {
      name: p.name, port: p.port || '',
      connectionType: p.connectionType || (channel === 'bluetooth' ? 'Bluetooth' : channel === 'wifi' ? 'Wi-Fi' : channel === 'lan' ? 'LAN / Ethernet' : 'USB'),
      channel, online: !!p.online, jobCount: Number(p.jobCount || 0), live: true,
      isLan, lanIp: p.lanIp || '', lanPort: Number(p.lanPort || 0) || 9100
    });
  });
  if (btStatus.connected && btStatus.name) {
    byName.set(btStatus.name, {
      name: btStatus.name, port: 'Web Bluetooth (BLE)', connectionType: 'Bluetooth',
      channel: 'bluetooth', online: true, jobCount: 0, live: true, isLan: false, lanIp: '', lanPort: 0
    });
  }
  // Include ALL paired & nearby discovered Classic Bluetooth printers from Android APK v5 (Seznik, Rugtek, Everycom, Xprinter, Goojprt, TVSE, etc.)
  if (typeof window.goldleafDirectPrint?.listNativeBluetooth === 'function' && window.goldleafDirectPrint?.hasNativeBluetooth?.()) {
    const nbt = window.goldleafDirectPrint.listNativeBluetooth();
    (nbt.devices || []).forEach(d => {
      if (!d || !d.name || !d.address) return;
      if (!byName.has(d.name)) {
        byName.set(d.name, {
          name: d.name, port: d.address, connectionType: d.paired ? 'Bluetooth SPP (Paired)' : 'Bluetooth Nearby',
          channel: 'bluetooth', online: !!d.paired, jobCount: 0, live: true, isLan: false, lanIp: '', lanPort: 0, isLikelyPrinter: !!d.isPrinter
        });
      }
    });
  }
  // Include any printer currently assigned to a paper size or saved in printerRoutes
  const addSaved = (name, r) => {
    if (!name || byName.has(name)) return;
    const mIp = String(r?.port || name).match(/(\d{1,3}(?:\.\d{1,3}){3})(?::(\d{2,5}))?/);
    const isLan = !!mIp || /lan|ethernet/i.test(String(r?.connectionType || r?.channel || ''));
    const ch = ['usb', 'lan', 'wifi', 'bluetooth'].includes(r?.channel) ? r.channel : glInferPrinterChannel(r?.connectionType, r?.port, name, isLan);
    byName.set(name, {
      name, port: r?.port || (mIp ? mIp[1] + ':' + (mIp[2] || '9100') : ''),
      connectionType: r?.connectionType || (ch === 'bluetooth' ? 'Bluetooth' : ch === 'wifi' ? 'Wi-Fi' : mIp ? 'LAN / Ethernet' : 'USB'),
      channel: ch, online: false, jobCount: 0, live: false,
      isLan: ch === 'lan' || !!mIp, lanIp: mIp ? mIp[1] : '', lanPort: mIp && mIp[2] ? Number(mIp[2]) : 9100
    });
  };
  Object.values(sizeRoutes).forEach(r => addSaved(r?.printerName, r));
  Object.keys(routes).forEach(nm => addSaved(nm, routes[nm]));
  if (cfg.thermalPrinterName) addSaved(cfg.thermalPrinterName, {});
  if (cfg.a4PrinterName) addSaved(cfg.a4PrinterName, {});
  if (devPref.printerName) addSaved(devPref.printerName, devPref);
  return [...byName.values()].sort((a, b) => (b.online ? 1 : 0) - (a.online ? 1 : 0) || a.name.localeCompare(b.name));
}
window.glSetDeviceBtProtocol = function (proto) {
  const valid = ['auto', 'detong', 'tspl', 'escpos-label', 'cpcl', 'zpl', 'escpos'].includes(proto) ? proto : 'auto';
  window.goldleafDirectPrint?.saveTagLabelConfig?.({ protocol: valid }, true);
  glRerenderPrinterCardInPlace('Bluetooth protocol saved to Cloud: ' + valid.toUpperCase() + '.');
};
window.__glNativeBtFound = function () {
  if (document.getElementById('glOnlinePrintersList') && window._glPrinterChannelFilter === 'bluetooth') {
    glRerenderPrinterCardInPlace('Found nearby Bluetooth device — select your printer below.');
  }
};
window.glSetDeviceTagSize = function (preset) {
  const presets = window.goldleafDirectPrint?.TAG_LABEL_PRESETS || [];
  const pObj = presets.find(x => x.id === preset);
  const cur = window.goldleafDirectPrint?.getTagLabelConfig?.() || {};
  window.goldleafDirectPrint?.saveTagLabelConfig?.({
    preset,
    widthMm: pObj ? pObj.w : (cur.widthMm || 50),
    heightMm: pObj ? pObj.h : (cur.heightMm || 25),
    layout: pObj ? (pObj.layout === 'dumbbell' ? 'dumbbell' : 'auto') : (cur.layout || 'auto')
  }, true);
  glRerenderPrinterCardInPlace('Tag label size saved to Cloud: ' + (pObj ? (pObj.w + ' × ' + pObj.h + ' mm') : 'Custom') + '.');
};
window.glSetDeviceCustomTagDim = function (axis, val) {
  const num = Math.max(axis === 'w' ? 15 : 10, Math.min(100, Number(val) || (axis === 'w' ? 50 : 25)));
  window.goldleafDirectPrint?.saveTagLabelConfig?.(axis === 'w' ? { preset: 'custom', widthMm: num } : { preset: 'custom', heightMm: num }, true);
  glRerenderPrinterCardInPlace('Custom tag ' + (axis === 'w' ? 'width' : 'height') + ' saved to Cloud (' + num + ' mm).');
};

function glDarknessLabel(level) {
  const d = Math.max(1, Math.min(15, Math.round(Number(level ?? 10) || 10)));
  if (d <= 4) return d + '/15 · Light (Ink Saver)';
  if (d <= 7) return d + '/15 · Soft';
  if (d <= 10) return d + '/15 · Standard Crisp';
  if (d <= 13) return d + '/15 · Dark Bold';
  return d + '/15 · Extra Dark Max';
}
window.glDarknessLabel = glDarknessLabel;

function glBuildBillFormatCssString(bd, forThermal = false) {
  if (!bd || typeof bd !== 'object') return '';
  if (forThermal && typeof forThermal === 'object' && forThermal.isEstimate) return '';
  const isThermalBool = forThermal === true;
  const fam = String(bd.fontFamily || '').replace(/[;{}]/g, '');
  const accent = /^#[0-9a-f]{3,8}$/i.test(String(bd.accentColor || '')) ? bd.accentColor : '#0f4c32';
  const scale = Math.max(75, Math.min(125, Number(bd.fontScale) || 100)) / 100;
  const totScale = Math.max(100, Math.min(155, Number(bd.totalScale) || 115)) / 100;
  const align = ['left', 'center', 'right'].includes(bd.headerAlign) ? bd.headerAlign : 'left';
  const dark = Math.max(1, Math.min(15, Math.round(Number(bd.printDarkness ?? 10) || 10)));
  const inkColor = dark <= 3 ? '#52525b' : (dark <= 5 ? '#3f3f46' : (dark <= 7 ? '#27272a' : '#000000'));
  const strokePx = dark <= 7 ? '0px' : (dark <= 10 ? ((dark - 7) * 0.055).toFixed(2) + 'px' : (0.16 + (dark - 10) * 0.09).toFixed(2) + 'px');
  const borderW = dark <= 5 ? '0.8px' : (dark <= 10 ? '1.15px' : (dark <= 13 ? '1.5px' : '1.85px'));
  const bodyWtCss = dark >= 13 ? 'font-weight:650!important;' : (dark >= 11 ? 'font-weight:550!important;' : '');
  const darkPrintCss = isThermalBool
    ? '.gl-pdf,.gl-pdf *{color:' + inkColor + '!important;-webkit-text-fill-color:' + inkColor + '!important;-webkit-text-stroke:' + strokePx + ' ' + inkColor + '!important;' + bodyWtCss + '}'
    : '.gl-pdf:not(.gl-pdf-thermal),.gl-pdf:not(.gl-pdf-thermal) p,.gl-pdf:not(.gl-pdf-thermal) td,.gl-pdf:not(.gl-pdf-thermal) th,.gl-pdf:not(.gl-pdf-thermal) span,.gl-pdf:not(.gl-pdf-thermal) small{color:' + inkColor + '!important;-webkit-text-stroke:' + strokePx + ' ' + inkColor + '!important;' + bodyWtCss + '}'
      + '@media print{.gl-pdf:not(.gl-pdf-thermal),.gl-pdf:not(.gl-pdf-thermal) *:not(.pdf-sample){color:' + inkColor + '!important;-webkit-text-fill-color:' + inkColor + '!important;-webkit-text-stroke:' + strokePx + ' ' + inkColor + '!important;' + bodyWtCss + '}.gl-pdf:not(.gl-pdf-thermal) th,.gl-pdf:not(.gl-pdf-thermal) td{border-width:' + borderW + '!important;border-color:' + inkColor + '!important}}';
  const borderCss = bd.tableStyle === 'horizontal'
    ? '.gl-pdf:not(.gl-pdf-thermal) table th,.gl-pdf:not(.gl-pdf-thermal) table td{border-left:0!important;border-right:0!important;border-top:0!important;border-bottom:' + borderW + ' solid ' + (dark >= 11 ? '#000' : '#cbd5e1') + '!important}'
    : bd.tableStyle === 'minimal'
      ? '.gl-pdf:not(.gl-pdf-thermal) table,.gl-pdf:not(.gl-pdf-thermal) table th,.gl-pdf:not(.gl-pdf-thermal) table td{border-color:transparent!important}.gl-pdf:not(.gl-pdf-thermal) table thead th{border-bottom:1.5px solid ' + accent + '!important}'
      : bd.tableStyle === 'bold-rules'
        ? '.gl-pdf:not(.gl-pdf-thermal) table thead th{border-top:2px solid ' + accent + '!important;border-bottom:2px solid ' + accent + '!important}.gl-pdf:not(.gl-pdf-thermal) table td{border-bottom:' + borderW + ' solid ' + (dark >= 11 ? '#000' : '#94a3b8') + '!important}'
        : '.gl-pdf:not(.gl-pdf-thermal) table th,.gl-pdf:not(.gl-pdf-thermal) table td{border:' + borderW + ' solid ' + (dark >= 11 ? '#000' : '#cbd5e1') + '!important}';
  const pageBreakMode = ['auto-clean', 'fit-single', 'continuous'].includes(bd.pageBreakMode) ? bd.pageBreakMode : 'auto-clean';
  const pageBreakCss = isThermalBool
    ? ''
    : '@media print{'
      + '.gl-pdf thead{display:table-header-group!important}'
      + '.gl-pdf tfoot{display:table-footer-group!important}'
      + '.gl-pdf tr,.gl-pdf .pdf-totals,.gl-pdf .pdf-bank-section,.gl-pdf .pdf-signatures,.gl-pdf .pdf-chit-section{break-inside:avoid!important;page-break-inside:avoid!important}'
      + '.gl-pdf table{width:100%!important;max-width:100%!important;table-layout:auto!important}'
      + '.gl-pdf th,.gl-pdf td{overflow-wrap:break-word!important}'
      + (pageBreakMode === 'fit-single'
          ? '.gl-pdf{font-size:' + (10.5 * scale).toFixed(1) + 'px!important;line-height:1.22!important;padding:4px!important}.gl-pdf th,.gl-pdf td{padding:2.5px 3px!important}.gl-pdf .pdf-brand{padding:6px 0!important;margin-bottom:5px!important}'
          : '')
      + '}';
  const hdrPtCss = Number(bd.headerPt) > 0 ? ('font-size:' + Number(bd.headerPt).toFixed(1) + 'pt!important;') : '';
  const metaPtCss = Number(bd.metaPt) > 0 ? ('.gl-pdf:not(.gl-pdf-thermal) .pdf-brand p,.gl-pdf:not(.gl-pdf-thermal) .pdf-meta>div:last-child,.gl-pdf:not(.gl-pdf-thermal) .pdf-meta>div:last-child p,.gl-pdf:not(.gl-pdf-thermal) .pdf-tagline{font-size:' + Number(bd.metaPt).toFixed(1) + 'pt!important}') : '';
  const custPtCss = Number(bd.customerPt) > 0 ? ('.gl-pdf:not(.gl-pdf-thermal) .pdf-meta>div:first-child,.gl-pdf:not(.gl-pdf-thermal) .pdf-meta>div:first-child p,.gl-pdf:not(.gl-pdf-thermal) .pdf-party,.gl-pdf:not(.gl-pdf-thermal) .pdf-customer{font-size:' + Number(bd.customerPt).toFixed(1) + 'pt!important}') : '';
  const thPtCss = Number(bd.tableHeadPt) > 0 ? ('.gl-pdf:not(.gl-pdf-thermal) table:not(.pdf-totals) thead th{font-size:' + Number(bd.tableHeadPt).toFixed(1) + 'pt!important}') : '';
  const tdPtCss = Number(bd.tableBodyPt) > 0 ? ('.gl-pdf:not(.gl-pdf-thermal) table:not(.pdf-totals) tbody td,.gl-pdf:not(.gl-pdf-thermal) .pdf-totals tr:not(.pdf-highlight) th,.gl-pdf:not(.gl-pdf-thermal) .pdf-totals tr:not(.pdf-highlight) td{font-size:' + Number(bd.tableBodyPt).toFixed(1) + 'pt!important}') : '';
  const totPtCss = Number(bd.totalPt) > 0 ? (Number(bd.totalPt).toFixed(1) + 'pt') : ((15 * totScale).toFixed(1) + 'px');
  const footPtCss = Number(bd.footerPt) > 0 ? ('.gl-pdf:not(.gl-pdf-thermal) footer,.gl-pdf:not(.gl-pdf-thermal) .pdf-terms,.gl-pdf:not(.gl-pdf-thermal) .pdf-signatures{font-size:' + Number(bd.footerPt).toFixed(1) + 'pt!important}') : '';
  const sigHideCss = bd.showSignature === false ? '.gl-pdf:not(.gl-pdf-thermal) .pdf-signatures{display:none!important}' : '';
  const wrapBillCss = bd.wrapText === false
    ? '.gl-pdf:not(.gl-pdf-thermal) table td,.gl-pdf:not(.gl-pdf-thermal) table th{white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important}'
    : '.gl-pdf:not(.gl-pdf-thermal) table td,.gl-pdf:not(.gl-pdf-thermal) table th{white-space:normal!important;word-break:break-word!important;overflow-wrap:anywhere!important}';
  const secOff = (bd.sectionOffsets && typeof bd.sectionOffsets === 'object') ? bd.sectionOffsets : {};
  const offRule = (selStr, k) => {
    const o = secOff[k];
    if (!o || (!Number(o.x) && !Number(o.y))) return '';
    return selStr + '{transform:translate(' + (Number(o.x) || 0).toFixed(1) + 'px,' + (Number(o.y) || 0).toFixed(1) + 'px)!important}';
  };
  const secOffsetCss = forThermal ? '' : (
    offRule('.gl-pdf:not(.gl-pdf-thermal) .pdf-brand h1', 'headerTitle')
    + offRule('.gl-pdf:not(.gl-pdf-thermal) .pdf-brand .pdf-brand-lines', 'headerSub')
    + offRule('.gl-pdf:not(.gl-pdf-thermal) .pdf-document-title', 'docTitle')
    + offRule('.gl-pdf:not(.gl-pdf-thermal) .pdf-meta', 'customer')
    + offRule('.gl-pdf:not(.gl-pdf-thermal) .pdf-totals', 'total')
    + offRule('.gl-pdf:not(.gl-pdf-thermal) .pdf-signatures,.gl-pdf:not(.gl-pdf-thermal) footer', 'footer')
  );
  return (fam ? '.gl-pdf:not(.gl-pdf-thermal){font-family:' + fam + '!important}' : '')
    + '.gl-pdf:not(.gl-pdf-thermal){font-size:' + (12 * scale).toFixed(1) + 'px!important;'
    + (bd.topLine ? 'border-top:3px solid ' + accent + '!important;' : '')
    + (bd.bottomLine ? 'border-bottom:3px solid ' + accent + '!important;' : '') + '}'
    + '.gl-pdf:not(.gl-pdf-thermal) .pdf-brand,.gl-pdf:not(.gl-pdf-thermal) .pdf-brand.left,.gl-pdf:not(.gl-pdf-thermal) .pdf-brand.center,.gl-pdf:not(.gl-pdf-thermal) .gl-pdf-head,.gl-pdf:not(.gl-pdf-thermal) header{text-align:' + align + '!important}'
    + '.gl-pdf:not(.gl-pdf-thermal) .pdf-brand h1,.gl-pdf:not(.gl-pdf-thermal) h1,.gl-pdf:not(.gl-pdf-thermal) h2,.gl-pdf:not(.gl-pdf-thermal) .gl-pdf-brand{color:' + accent + '!important;' + hdrPtCss + (bd.boldHeaders ? 'font-weight:900!important;' : '') + '}'
    + '.gl-pdf:not(.gl-pdf-thermal) .pdf-totals .pdf-highlight th,.gl-pdf:not(.gl-pdf-thermal) .pdf-totals .pdf-highlight td,.gl-pdf:not(.gl-pdf-thermal) .gl-pdf-grand,.gl-pdf:not(.gl-pdf-thermal) .grand-total,.gl-pdf:not(.gl-pdf-thermal) .net-payable{font-size:' + totPtCss + '!important;font-weight:900!important;color:' + accent + '!important}'
    + metaPtCss + custPtCss + thPtCss + tdPtCss + footPtCss + sigHideCss + wrapBillCss + secOffsetCss
    + borderCss
    + darkPrintCss
    + pageBreakCss;
}
window.GL_EST80_SIZE_PRESETS = {
  standard: {
    id: 'standard',
    name: 'Quotation Option A (14.5px)',
    short: 'Option A · 14.5px',
    desc: 'Base 14.5px Body · 14.0px Equal 6-Col · 15.5px Totals',
    body: 14.5, rate: 13.5, grid: 14.0, gridLs: -0.60, sub: 12.0, subLs: -0.50, tot: 15.0, totR: 15.5, foot: 10.5, lh: 1.33,
    prevBody: 12.2, prevRate: 11.4, prevGrid: 11.6, prevSub: 10.0, prevTot: 12.8
  },
  plus1: {
    id: 'plus1',
    name: 'Quotation Option B (+1 · 15.5px)',
    short: 'Option B · +1 (15.5px)',
    desc: '+1 Size · 15.5px Body · 15.0px Equal 6-Col · 16.5px Totals',
    body: 15.5, rate: 14.5, grid: 15.0, gridLs: -0.72, sub: 12.8, subLs: -0.60, tot: 16.0, totR: 16.5, foot: 11.2, lh: 1.31,
    prevBody: 13.2, prevRate: 12.3, prevGrid: 12.6, prevSub: 10.6, prevTot: 13.8
  },
  plus2: {
    id: 'plus2',
    name: 'Quotation Option C (+2 · 16.5px)',
    short: 'Option C · +2 (16.5px)',
    desc: '+2 Size · 16.5px Body · 16.0px Equal 6-Col · 17.5px Totals',
    body: 16.5, rate: 15.5, grid: 16.0, gridLs: -0.85, sub: 13.5, subLs: -0.70, tot: 17.0, totR: 17.5, foot: 12.0, lh: 1.29,
    prevBody: 14.2, prevRate: 13.2, prevGrid: 13.6, prevSub: 11.4, prevTot: 14.8
  },
  modalView: {
    id: 'modalView',
    name: 'Quotation Option D (Modal View · 13px)',
    short: 'Option D · Modal View',
    desc: 'Exact Estimation History Modal View · 13.0px Crisp Regular · Left-Aligned 6-Col Grid',
    body: 13.0, rate: 12.5, grid: 12.0, gridLs: -0.20, sub: 10.5, subLs: -0.15, tot: 13.5, totR: 13.5, foot: 10.0, lh: 1.38,
    prevBody: 12.5, prevRate: 12.0, prevGrid: 11.5, prevSub: 10.0, prevTot: 13.0,
    isModalView: true, fontWeight: 400, strokePx: '0.16px'
  }
};
window.glGetEst80SizePreset = function (cfgOrId) {
  const rawId = typeof cfgOrId === 'string'
    ? cfgOrId
    : (cfgOrId?.estSizePreset || cfgOrId?.billDesign?.estSizePreset || '');
  return window.GL_EST80_SIZE_PRESETS[rawId] || window.GL_EST80_SIZE_PRESETS.plus2;
};
window.glBuildEst80PresetCss = function (cfgOrId, is58 = false, scopePrefix = '') {
  const sp = window.glGetEst80SizePreset(cfgOrId);
  const s = scopePrefix ? (scopePrefix.trim() + ' ') : '';
  const isPrev = /glBillDesignerPreview|rcQuickSlipModal|glFitWrap|pdf-shared-paper/.test(scopePrefix);
  const bodyPx = is58 ? (sp.body * 0.72).toFixed(1) : (isPrev ? sp.prevBody.toFixed(1) : sp.body.toFixed(1));
  const ratePx = is58 ? (sp.rate * 0.72).toFixed(1) : (isPrev ? sp.prevRate.toFixed(1) : sp.rate.toFixed(1));
  const gridPx = is58 ? (sp.grid * 0.68).toFixed(1) : (isPrev ? sp.prevGrid.toFixed(1) : sp.grid.toFixed(1));
  const subPx = is58 ? (sp.sub * 0.68).toFixed(1) : (isPrev ? sp.prevSub.toFixed(1) : sp.sub.toFixed(1));
  const totPx = is58 ? (sp.tot * 0.72).toFixed(1) : (isPrev ? sp.prevTot.toFixed(1) : sp.tot.toFixed(1));
  const totRPx = is58 ? (sp.totR * 0.72).toFixed(1) : (isPrev ? sp.prevTot.toFixed(1) : sp.totR.toFixed(1));
  const footPx = is58 ? (sp.foot * 0.78).toFixed(1) : (isPrev ? (sp.foot * 0.88).toFixed(1) : sp.foot.toFixed(1));
  if (sp.isModalView) {
    return s + '.pdf-thermal-estimate-80 .pdf-thermal-80,' + s + '.pdf-thermal-estimate-58 .pdf-thermal-58,' + s + '.pdf-thermal-ticket,' + s + '.pdf-thermal-ticket *,'
      + s + '.thermal-doc-title,' + s + '.thermal-row,' + s + '.thermal-item-main,' + s + '.thermal-items-head,' + s + '.thermal-col-lbl,' + s + '.thermal-col-val,' + s + '.thermal-col-sub,' + s + '.thermal-item-amt-bottom,' + s + '.thermal-total-highlight,' + s + '.thermal-footer-text{font-family:Consolas,"Lucida Console",ui-monospace,SFMono-Regular,Menlo,monospace!important;font-weight:400!important;-webkit-text-stroke:0.16px #000!important;color:#000!important;-webkit-text-fill-color:#000!important;text-shadow:none!important}'
      + s + '.pdf-thermal-estimate-80 .pdf-thermal-80,' + s + '.pdf-thermal-estimate-58 .pdf-thermal-58,' + s + '.pdf-thermal-ticket{font-size:' + bodyPx + 'px!important;line-height:' + sp.lh + '!important}'
      + s + '.thermal-doc-title,' + s + '.thermal-row,' + s + '.thermal-item-main,' + s + '.thermal-items-head{font-size:' + bodyPx + 'px!important;font-weight:400!important}'
      + s + '.thermal-rate-row,' + s + '.thermal-rate-row span,' + s + '.thermal-rate-row .thermal-right{font-size:' + ratePx + 'px!important;white-space:nowrap!important;font-weight:400!important}'
      + s + '.thermal-item-cols{display:grid!important;gap:2px!important;width:100%!important;box-sizing:border-box!important;padding:4px 0!important;border-top:1.2px dashed #000!important;border-bottom:1.2px dashed #000!important}'
      + s + '.thermal-col{flex:initial!important;display:flex!important;flex-direction:column!important;align-items:flex-start!important;text-align:left!important;min-width:0!important;overflow:visible!important}'
      + s + '.thermal-item-cols .thermal-col:last-child{align-items:flex-end!important;text-align:right!important}'
      + s + '.thermal-col-lbl,' + s + '.thermal-col-val{font-size:' + gridPx + 'px!important;letter-spacing:' + (isPrev ? '-0.15' : sp.gridLs) + 'px!important;font-weight:400!important;line-height:1.25!important;white-space:nowrap!important}'
      + s + '.thermal-col-sub{font-size:' + subPx + 'px!important;letter-spacing:' + (isPrev ? '-0.10' : sp.subLs) + 'px!important;font-weight:400!important;line-height:1.15!important;white-space:nowrap!important}'
      + s + '.thermal-item-amt-bottom,' + s + '.thermal-total-highlight{font-size:' + totPx + 'px!important;font-weight:400!important}'
      + s + '.thermal-item-amt-bottom .thermal-right,' + s + '.thermal-row .thermal-right,' + s + '.thermal-item-main .thermal-right{font-size:' + totRPx + 'px!important;font-weight:400!important;white-space:nowrap!important;flex-shrink:0!important}'
      + s + '.thermal-divider.is-single{border-top:1.2px dashed #000!important;height:0!important;margin:4px 0!important}'
      + s + '.thermal-divider.is-double{border-top:3px double #000!important;height:0!important;margin:5px 0!important}'
      + s + '.thermal-footer-text{font-size:' + footPx + 'px!important;line-height:1.28!important;font-weight:400!important}';
  }
  return s + '.pdf-thermal-estimate-80 .pdf-thermal-80,' + s + '.pdf-thermal-estimate-58 .pdf-thermal-58,' + s + '.pdf-thermal-ticket{font-size:' + bodyPx + 'px!important;line-height:' + sp.lh + '!important}'
    + s + '.thermal-doc-title,' + s + '.thermal-row,' + s + '.thermal-item-main,' + s + '.thermal-items-head{font-size:' + bodyPx + 'px!important;font-weight:600!important}'
    + s + '.thermal-rate-row,' + s + '.thermal-rate-row span,' + s + '.thermal-rate-row .thermal-right{font-size:' + ratePx + 'px!important;white-space:nowrap!important}'
    + s + '.thermal-item-cols{display:flex!important;flex-direction:row!important;justify-content:space-between!important;align-items:flex-start!important;gap:0!important;width:100%!important;box-sizing:border-box!important;border-top:1.4px dashed #000!important;border-bottom:1.4px dashed #000!important}'
    + s + '.thermal-col{flex:0 0 auto!important;display:flex!important;flex-direction:column!important;align-items:center!important;text-align:center!important;min-width:0!important;overflow:visible!important}'
    + s + '.thermal-item-cols .thermal-col:first-child{align-items:flex-start!important;text-align:left!important}'
    + s + '.thermal-item-cols .thermal-col:last-child{align-items:flex-end!important;text-align:right!important}'
    + s + '.thermal-col-lbl,' + s + '.thermal-col-val{font-size:' + gridPx + 'px!important;letter-spacing:' + (isPrev ? '-0.45' : sp.gridLs) + 'px!important;font-weight:600!important;line-height:1.25!important;white-space:nowrap!important}'
    + s + '.thermal-col-sub{font-size:' + subPx + 'px!important;letter-spacing:' + (isPrev ? '-0.35' : sp.subLs) + 'px!important;font-weight:600!important;line-height:1.15!important;white-space:nowrap!important}'
    + s + '.thermal-item-amt-bottom,' + s + '.thermal-total-highlight{font-size:' + totPx + 'px!important;font-weight:600!important}'
    + s + '.thermal-item-amt-bottom .thermal-right,' + s + '.thermal-row .thermal-right,' + s + '.thermal-item-main .thermal-right{font-size:' + totRPx + 'px!important;font-weight:600!important;white-space:nowrap!important;flex-shrink:0!important}'
    + s + '.thermal-footer-text{font-size:' + footPx + 'px!important;line-height:1.28!important}';
};
window.glBillDesignerSelectEstPreset = function (presetId) {
  const sp = window.glGetEst80SizePreset(presetId);
  const cur = pdfConfig('retail');
  const b = Object.assign({}, window._glBillDesignerDraft || cur.billDesign || {}, {
    docType: 'estimate',
    paperFormat: (window._glBillDesignerDraft?.paperFormat === 'thermal-58') ? 'thermal-58' : 'thermal-80',
    estSizePreset: sp.id
  });
  window._glBillDesignerDraft = b;
  const next = Object.assign({}, cur, {
    estimateTemplate: b.paperFormat === 'thermal-58' ? 'thermal-estimate-58' : 'thermal-estimate-80',
    estSizePreset: sp.id,
    billDesign: Object.assign({}, cur.billDesign || {}, { estSizePreset: sp.id, docType: 'estimate', paperFormat: b.paperFormat }),
    updatedAt: new Date().toISOString()
  });
  db.pdfSettings = Object.assign({}, db.pdfSettings, { retail: next });
  glWritePdfMirror('retail', next);
  save();
  glApplyCustomBillFormatCss();
  document.querySelectorAll('[data-est-preset]').forEach(btn => btn.classList.toggle('is-on', btn.dataset.estPreset === sp.id));
  document.querySelectorAll('[data-bd-group="docType"] [data-doc="bill"]').forEach(btn => btn.classList.remove('is-on'));
  window.glSyncBillMasterDropdown?.();
  if (typeof window.glBillDesignerRenderPreview === 'function') window.glBillDesignerRenderPreview();
  if (typeof say === 'function') say('✓ Active 80mm Print Preset: ' + sp.name + (sp.isModalView ? ' (Exact Modal View)' : ' (Equal 6-Col Spaces)') + ' — Ready to print!');
};
function glApplyCustomBillFormatCss() {
  try {
    const cfg = pdfConfig('retail');
    const bd = cfg?.billDesign;
    let st = document.getElementById('glCustomPrintFormatCss');
    if (!st) {
      st = document.createElement('style');
      st.id = 'glCustomPrintFormatCss';
    }
    if (document.head && document.head.lastElementChild !== st) {
      document.head.appendChild(st);
    }
    const is58 = cfg?.estimateTemplate === 'thermal-estimate-58';
    const estPresetId = cfg?.estSizePreset || bd?.estSizePreset || 'plus2';
    const estModalCss = window.glBuildEst80PresetCss(estPresetId, is58, '#rcQuickSlipModal .rc-quick-slip-scroll')
      + window.glBuildEst80PresetCss(estPresetId, is58, '#glBillDesignerPreview .gl-est-optA-paper');
    st.textContent = ((bd && typeof bd === 'object') ? glBuildBillFormatCssString(bd, false) : '') + estModalCss;
  } catch (_) {}
}
window.glApplyCustomBillFormatCss = glApplyCustomBillFormatCss;
setTimeout(glApplyCustomBillFormatCss, 900);

window.glOpenTagLabelDesigner = function (sampleTagArg) {
  window.glOpenPrintFormatDesigner('tag', sampleTagArg);
};

window.glEnsurePrintFormatDesignerDraft = function (sampleTagArg = null, forceReset = false) {
  const dp = window.goldleafDirectPrint;
  if (!dp || typeof dp.getTagLabelConfig !== 'function') return false;
  const stockTags = typeof rcDocs === 'function' ? rcDocs('retail-tagging').slice(0, 30) : [];
  const defaultSample = {
    tagCode: 'GL-1024', product: 'Gold Ring 916', printName: 'Gold Ring 916',
    metalType: 'Gold', purity: 91.6, grossWeight: 4.250, netWeight: 4.100, lessWeight: 0.150,
    wastage: 12, wastageMode: 'percent', makingRate: 450, pieces: 1, size: '16',
    huid: 'AB12CD', rate: 7850, totalAmount: 36800, tagDate: new Date().toISOString().slice(0, 10),
    counter: 'Counter 1', model: 'R-916'
  };
  if (sampleTagArg) {
    window._glTagDesignerSample = sampleTagArg;
  } else if (window._glTagDesignerSample) {
    const liveMatch = stockTags.find(st => st && ((window._glTagDesignerSample.id && st.id === window._glTagDesignerSample.id) || (window._glTagDesignerSample.tagCode && st.tagCode === window._glTagDesignerSample.tagCode)));
    if (liveMatch) window._glTagDesignerSample = liveMatch;
  } else {
    window._glTagDesignerSample = stockTags.find(st => st && String(st.size ?? st.productSize ?? '').trim()) || stockTags[0] || defaultSample;
  }
  window._glTagDesignerStock = stockTags;
  const curPdfTag = pdfConfig('retail');
  const cloudUpdatedAt = String(curPdfTag?.updatedAt || '');
  const cloudChanged = !!cloudUpdatedAt && cloudUpdatedAt !== window._glTagDesignerCloudTs;
  if (forceReset || !window._glTagDesignerDraft || cloudChanged) {
    window._glTagDesignerDraft = JSON.parse(JSON.stringify(dp.getTagLabelConfig()));
    window._glTagDesignerCloudTs = cloudUpdatedAt;
  }
  if (forceReset || !window._glBillDesignerDraft) {
    const curPdf = pdfConfig('retail');
    window._glBillDesignerDraft = Object.assign({
      docType: 'estimate',
      paperFormat: curPdf.estimateTemplate === 'thermal-estimate-58' ? 'thermal-58' : 'thermal-80',
      estSizePreset: curPdf.estSizePreset || curPdf.billDesign?.estSizePreset || 'plus2',
      fontFamily: 'Arial, Helvetica, sans-serif',
      fontScale: 100,
      totalScale: 115,
      pageMarginMm: 6,
      printDarkness: 10,
      pageBreakMode: 'auto-clean',
      accentColor: '#0f4c32',
      headerAlign: 'left',
      tableStyle: 'grid',
      boldHeaders: true,
      topLine: true,
      bottomLine: true,
      showSignature: true,
      wrapText: true,
      logoDataUrl: '',
      logoWidthPx: 84,
      logoFreePos: false,
      logoX: 4,
      logoY: 4,
      headerBannerDataUrl: '',
      headerBannerHeightPx: 115,
      headerBannerWidthPct: 100,
      bannerX: 0,
      bannerY: 0,
      hideTextHeaderWithBanner: true,
      customQrDataUrl: '',
      qrStyle: 'square',
      prePrintedHeader: false,
      prePrintedTopMm: 38,
      sectionOffsets: {},
      previewZoomMode: 'fit'
    }, curPdf.billDesign || {}, {
      docType: (curPdf.billDesign?.docType === 'bill') ? 'bill' : 'estimate',
      paperFormat: (curPdf.billDesign?.docType === 'bill' && PDF_LAYOUTS[curPdf.billDesign?.paperFormat || curPdf.template])
        ? (curPdf.billDesign?.paperFormat || curPdf.template)
        : (curPdf.estimateTemplate === 'thermal-estimate-58' ? 'thermal-58' : 'thermal-80'),
      estSizePreset: curPdf.estSizePreset || curPdf.billDesign?.estSizePreset || 'plus2',
      shopName: curPdf.shopName || goldleafContext?.shop_name || 'GOLDLEAF JEWELLERY',
      headerText: curPdf.headerText || '',
      footerText: curPdf.estimateBottomMargin || curPdf.footerText || '',
      shopPan: curPdf.shopPan || curPdf.billDesign?.shopPan || '',
      shopStateCode: curPdf.shopStateCode || curPdf.billDesign?.shopStateCode || '33 - Tamil Nadu',
      upiId: curPdf.upiId || curPdf.billDesign?.upiId || '',
      showRateStrip: curPdf.showRateStrip !== false,
      showPanState: curPdf.showPanState !== false,
      showHallmark: curPdf.showHallmark !== false,
      showHsnSummary: curPdf.showHsnSummary !== false,
      showChitSummary: curPdf.showChitSummary !== false,
      showAmountWords: curPdf.showAmountWords !== false,
      showGrossLess: curPdf.showGrossLess !== false,
      showNetWeight: curPdf.showNetWeight !== false,
      showWastage: curPdf.showWastage !== false,
      showWastageAmount: curPdf.showWastageAmount !== false,
      showMaking: curPdf.showMaking !== false,
      showRate: curPdf.showRate !== false,
      showHuid: curPdf.showHuid !== false,
      showStones: curPdf.showStones !== false,
      showOtherCharges: curPdf.showOtherCharges !== false,
      showVa: curPdf.showVa !== false,
      showModel: !!curPdf.showModel,
      respectProductPrintFlags: curPdf.respectProductPrintFlags !== false,
      showExchange: curPdf.showExchange !== false,
      showBankQR: curPdf.showBankQR !== false,
      showTerms: curPdf.showTerms !== false,
      showEstCustomerName: curPdf.showEstCustomerName !== false,
      showEstCustomerPhone: curPdf.showEstCustomerPhone !== false
    });
  }
  if (!window._glFormatDesignerTab) window._glFormatDesignerTab = 'tag';
  return true;
};

window.glOpenPrintFormatDesigner = function (initialTab = 'tag', sampleTagArg = null) {
  if (typeof window.glCanAccessFormatDesigner === 'function' && !window.glCanAccessFormatDesigner()) {
    const modOn = typeof window.glShopHasFeature === 'function' && window.glShopHasFeature('format_designer') === true;
    if (typeof say === 'function') {
      say(modOn
        ? '🔒 Only the Shop Admin account can open Print & Label Format Designer. Your saved formats remain active for printing.'
        : '🔒 Print & Label Format Designer requires Super Admin approval (Super Admin → Shops & access → Print & Label Format Designer). Your saved formats remain active for printing.',
        { forceModal: true, tone: 'warn', title: 'Format Designer Locked' }
      );
    }
    return;
  }
  if (!window.glEnsurePrintFormatDesignerDraft(sampleTagArg, true)) {
    if (typeof say === 'function') say('Format designer engine is loading — please refresh once.');
    return;
  }
  window._glFormatDesignerTab = initialTab === 'bill' ? 'bill' : 'tag';
  document.getElementById('glTagDesignerModal')?.remove();
  // Open as a FULL NORMAL SETTINGS PAGE (no modal popup!)
  if (typeof window.rgaOpenSetting === 'function') {
    if (typeof page !== 'undefined' && page !== 'Settings') {
      if (typeof window.erpOpenPage === 'function') window.erpOpenPage('Settings');
      else if (typeof window.setPage === 'function') window.setPage('Settings');
      else if (typeof go === 'function') go('Settings');
    }
    window.rgaOpenSetting('Format Designer', 'Print & Label Format Designer');
    return;
  }
  window.glRenderPrintFormatDesignerModal();
};

window.glBuildTagDesignerPrinterBarHtml = function () {
  const dp = window.goldleafDirectPrint;
  const d = window._glTagDesignerDraft || dp?.getTagLabelConfig?.() || {};
  const allP = glCollectAllPrinters(window._glLastDetectedPrinters || []);
  const tagPrinters = allP.filter(p => ['bluetooth', 'usb', 'lan', 'wifi'].includes(p.channel));
  const sr = typeof window.glGetEffectiveSizeRoutes === 'function' ? window.glGetEffectiveSizeRoutes() : {};
  const tagR = sr['Tag'] || null;
  const btSt = dp?.bluetoothStatus?.() || { connected: false, name: '' };
  const hasNativeBt = !!dp?.hasNativeBluetooth?.();
  const activeName = d.lockedPrinterName || tagR?.printerName || (btSt.connected ? btSt.name : '');
  const activeCh = d.lockedPrinterChannel || tagR?.channel || (btSt.connected ? 'bluetooth' : '');
  const activePort = d.lockedPrinterPort || tagR?.port || '';
  const chBadge = ch => ch === 'bluetooth' ? '📶 BT' : ch === 'lan' ? '🌐 LAN' : ch === 'wifi' ? '📡 Wi-Fi' : '🔌 USB';
  const activeLabel = activeName
    ? ((d.lockToPrinter ? '🔒 LOCKED: ' : '🟢 ') + esc(activeName) + ' (' + esc(String(activeCh || 'BT').toUpperCase()) + (activePort ? ' · ' + esc(activePort) : '') + ')')
    : (btSt.savedName ? ('🔄 Ready: ' + esc(btSt.savedName)) : '⚠️ Select Any Printer (BT · USB · LAN · Wi-Fi)');
  const selVal = activeName ? (activeName + '||' + (activeCh || 'bluetooth') + '||' + (activePort || '')) : '';
  return '<div class="gl-td-card" style="border-color:' + (d.lockToPrinter ? '#d4af37' : '#0f4c32') + ';background:linear-gradient(135deg,#f1fbf6,#faf7ef)">'
    + '<div class="gl-td-inline-bar" style="margin-bottom:5px">'
    + '<h4 style="margin:0">0. Universal Tag Printer (BT · USB · LAN · Wi-Fi)</h4>'
    + '<span style="font-size:10.3px;font-weight:800;color:' + (d.lockToPrinter ? '#92400e' : (activeName ? '#15803d' : '#b45309')) + '">' + activeLabel + '</span>'
    + '</div>'
    + '<div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;margin-bottom:5px">'
    + '<select id="glTdPrinterSel" onchange="glTagDesignerPickPrinter(this.value)" style="flex:1 1 170px;min-width:0;min-height:27px;height:27px;padding:2px 6px;border-radius:7px;border:1px solid var(--line,#d6cfc0);font-size:11px">'
    + '<option value="">— Select Any Brand Printer (BT / USB / LAN / Wi-Fi) —</option>'
    + tagPrinters.map(p => {
        const val = p.name + '||' + p.channel + '||' + (p.port || '');
        const isSel = selVal === val || (activeName && activeName === p.name);
        return '<option value="' + esc(val) + '" ' + (isSel ? 'selected' : '') + '>' + chBadge(p.channel) + ' · ' + esc(p.name) + (p.port ? ' (' + esc(p.port) + ')' : '') + (p.online ? ' · Online' : '') + '</option>';
      }).join('')
    + '</select>'
    + '<button type="button" class="gl-td-pill" onclick="glRefreshOnlinePrintersPanel&&glRefreshOnlinePrintersPanel(true).then(()=>{const w=document.getElementById(\'glTdPrinterBarWrap\');if(w)w.innerHTML=glBuildTagDesignerPrinterBarHtml()})" title="Scan USB, LAN, Wi-Fi & Bluetooth printers">↻ Scan All</button>'
    + '<button type="button" class="primary" onclick="glTagDesignerScanBluetooth()" style="min-height:27px;height:27px;padding:0 9px;font-size:10.8px;font-weight:750;border-radius:7px">📶 Pair BT</button>'
    + (hasNativeBt ? '<button type="button" class="gl-td-pill" onclick="window.GoldleafBluetooth&&GoldleafBluetooth.openBluetoothSettings()">⚙ Phone BT</button>' : '')
    + '</div>'
    + '<label class="gl-td-chk" style="background:rgba(15,76,50,.06);border-color:' + (d.lockToPrinter ? '#d4af37' : '#d6cfc0') + ';justify-content:space-between;padding:3px 6px">'
    + '<span style="font-size:10.5px;font-weight:750">🔒 Exclusive Lock: Print Tags ONLY on this selected printer &amp; format</span>'
    + '<input type="checkbox" id="glTdLockPrinterChk" ' + (d.lockToPrinter ? 'checked' : '') + ' onchange="glTagDesignerTogglePrinterLock(this.checked)">'
    + '</label>'
    + '</div>';
};

window.glBuildPrintFormatDesignerInnerParts = function () {
  window.glEnsurePrintFormatDesignerDraft(null, false);
  const dp = window.goldleafDirectPrint;
  const tab = window._glFormatDesignerTab || 'tag';
  const d = window._glTagDesignerDraft || dp.getTagLabelConfig();
  const b = window._glBillDesignerDraft || {};
  const presets = dp.TAG_LABEL_PRESETS || [];
  const fieldDefs = dp.TAG_FIELD_DEFS || [];
  const fonts = dp.TAG_FONT_FAMILIES || [];
  const stockTags = window._glTagDesignerStock || [];
  const curPdf = pdfConfig('retail');
  const savedTagProfiles = Array.isArray(curPdf.savedTagProfiles) ? curPdf.savedTagProfiles : [];
  const savedBillPresets = Array.isArray(curPdf.savedPresets) ? curPdf.savedPresets : [];
  const cols = Number(d.columns) || 1;
  const rollW = Number(d.rollWidthMm || 58);
  const mLeft = Number(d.marginLeftMm ?? 0);
  const mRight = Number(d.marginRightMm ?? 0);
  const cGap = cols > 1 ? Number(d.columnGapMm ?? 2) : 0;
  const rotSlot = cols > 1 && !!d.rotateEachTag90;
  const slotW = rotSlot ? Number(d.heightMm || 25) : Number(d.widthMm || 50);
  const totalRollW = Number((mLeft + slotW * cols + cGap * (cols - 1) + mRight).toFixed(1));
  const subTab = window._glTdSubTab || 'size';
  const activeSavedVal = d.savedProfileName && savedTagProfiles.some(p => p && p.name === d.savedProfileName)
    ? ('saved:' + d.savedProfileName)
    : (d.preset || '50x25');
  const dragUnlocked = !!(d.freeLayout && window._glTagInteractiveMeta?.dragUnlocked !== false);
  const headerLineOn = (d.headerStyle || 'line') !== 'none';
  const widthLabel = cols > 1 ? 'Each Tag W (mm)' : 'Tag Width (mm)';
  const heightLabel = 'Tag Height (mm)';
  const displayRowW = cols > 1 ? Number((slotW * cols + cGap * (cols - 1)).toFixed(1)) : Number(d.widthMm || 50);
  const tdSampleRef = window._glTdSampleRef || null;
  const hasTdRef = !!(tdSampleRef && tdSampleRef.dataUrl);
  const tdRefMode = tdSampleRef?.mode || 'side';
  const tdRefOpacity = Math.max(15, Math.min(85, Number(tdSampleRef?.opacity) || 45));

  const tagBodyHtml = '<div class="gl-td-grid">'
    + '<div class="gl-td-left-col">'
    // Match Existing Physical Tag / Barcode Photo Card (1-Click Upload -> Auto-Detect Preset, QR/1D, 1-Up/2-Up & Live Compare!)
    + '<div class="gl-td-card" style="border-color:#d4af37;background:linear-gradient(135deg,#fffdf6,#f4fbf7);margin-bottom:5px;padding:5px 7px">'
    + '<input type="file" id="glTdSampleTagFile" accept="image/*" hidden onchange="glTagDesignerMatchFromPhoto(this)">'
    + '<div class="gl-td-inline-bar">'
    + '<b style="font-size:10.3px;color:#0f4c32">📸 Match Existing Barcode / Tag Photo</b>'
    + '<div class="gl-td-pills" style="gap:3px">'
    + '<button type="button" class="gl-td-mini-brand" onclick="document.getElementById(\'glTdSampleTagFile\')?.click()">📸 ' + (hasTdRef ? 'Change Tag Photo' : 'Upload Tag Photo') + '</button>'
    + (hasTdRef
        ? '<button type="button" class="gl-td-pill ' + (tdRefMode === 'side' ? 'is-on' : '') + '" onclick="glTagDesignerSetRefMode(\'side\')" title="Show uploaded tag photo side-by-side next to Live 1:1 preview">◫ Side</button>'
          + '<button type="button" class="gl-td-pill ' + (tdRefMode === 'overlay' ? 'is-on' : '') + '" onclick="glTagDesignerSetRefMode(\'overlay\')" title="Overlay uploaded tag photo semi-transparently over Live 1:1 canvas for exact drag alignment">👻 Overlay</button>'
          + '<button type="button" class="gl-td-pill ' + (tdRefMode === 'off' ? 'is-on' : '') + '" onclick="glTagDesignerSetRefMode(\'off\')" title="Hide reference photo">🙈</button>'
          + '<button type="button" class="gl-td-mini-danger" onclick="glTagDesignerClearRefPhoto()" title="Remove uploaded tag photo">✕</button>'
        : '')
    + '</div></div>'
    + (hasTdRef
        ? '<div style="margin-top:4px;display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap">'
          + '<span style="font-size:9.6px;font-weight:750;color:#0f4c32">✨ ' + esc(tdSampleRef.summary || 'Matched tag layout') + '</span>'
          + (tdRefMode === 'overlay'
              ? '<label style="display:inline-flex;align-items:center;gap:4px;font-size:9.4px;font-weight:750;color:#92400e"><span>Trace:</span><input type="range" min="15" max="85" step="5" value="' + tdRefOpacity + '" style="width:68px" oninput="glTagDesignerSetRefOpacity(this.value)"><b id="glTdRefOpLbl">' + tdRefOpacity + '%</b></label>'
              : '')
          + '</div>'
        : '<div style="font-size:9.4px;color:#64748b;margin-top:2px">Upload a photo of any existing QR / Barcode jewellery tag to auto-detect size, 1-Up/2-Up, QR/1D position &amp; preview side-by-side!</div>')
    + '</div>'
    // Compact Single-Line 4-Tab Control Switcher (Zero tall scrolling!)
    + '<div class="gl-td-subtabs" id="glTdSubTabs" role="tablist">'
    + [['size', '📐 Size'], ['style', '🎨 Style'], ['fields', '🏷 Fields'], ['printer', '🖨 Printer']].map(([k, lbl]) =>
        '<button type="button" role="tab" data-subtab="' + k + '" class="gl-td-subtab' + (subTab === k ? ' is-on' : '') + '" onclick="glTagDesignerSwitchSubTab(\'' + k + '\')">' + lbl + '</button>'
      ).join('')
    + '</div>'

    // SUBTAB 1: SIZE, CODE TYPE, ROLL, MARGINS & DARKNESS (All compact single-line rows)
    + '<div class="gl-td-card gl-td-subpanel" data-subpanel="size" style="' + (subTab === 'size' ? '' : 'display:none') + '">'
    + '<div class="gl-td-inline-bar" style="margin-bottom:6px">'
    + '<div class="gl-td-pills" data-pill-group="codeType">'
    + [['qr', '▣ QR'], ['barcode', '║║ 1D'], ['both', '▣+║ Both'], ['none', 'Aa Text']].map(([v, lbl]) =>
        '<button type="button" data-ct="' + v + '" class="gl-td-pill ' + ((d.codeType || 'qr') === v ? 'is-on' : '') + '" onclick="glTagDesignerPillSelect(\'codeType\',\'' + v + '\',this)">' + lbl + '</button>'
      ).join('')
    + '</div>'
    + '<div class="gl-td-pills" data-pill-group="columns">'
    + [[1, '1/Row'], [2, '2/Row'], [3, '3/Row']].map(([n, lbl]) =>
        '<button type="button" data-cols="' + n + '" class="gl-td-pill ' + (cols === n ? 'is-on' : '') + '" onclick="glTagDesignerSetCols(' + n + ',this)">' + lbl + '</button>'
      ).join('')
    + '</div>'
    + '<div class="gl-td-pills" data-pill-group="rollWidthMm">'
    + [[58, '58mm'], [80, '80mm'], [104, '104mm']].map(([rw, lbl]) =>
        '<button type="button" data-rw="' + rw + '" class="gl-td-pill ' + (Math.round(rollW) === rw ? 'is-on' : '') + '" onclick="glTagDesignerSetRollWidth(' + rw + ',this)">' + lbl + '</button>'
      ).join('')
    + '<button type="button" class="gl-td-pill ' + (d.preset === '25x15_2up_qr_jewel' ? 'is-on' : '') + '" style="border-color:#d4af37;font-weight:800" onclick="glTagDesignerPresetChanged(\'25x15_2up_qr_jewel\')" title="Apply 58mm 2-Up 25×15mm Left QR + Tag Code / GW / NW / HUID">⭐ 25×15 2-Up</button>'
    + '</div>'
    + '</div>'
    + '<div class="gl-td-row">'
    + '<label class="gl-td-f"><span>Label &amp; Jewellery Presets (' + (savedTagProfiles.length ? ('⭐' + savedTagProfiles.length + ' + ') : '') + presets.length + ')</span><select id="glTdPreset" onchange="glTagDesignerPresetChanged(this.value)">'
    + (savedTagProfiles.length
        ? '<optgroup label="⭐ My Saved Cloud Formats">'
          + savedTagProfiles.map(pr => '<option value="saved:' + esc(pr.name) + '" ' + (activeSavedVal === ('saved:' + pr.name) ? 'selected' : '') + '>⭐ ' + esc(pr.name) + ' (' + esc(pr.config?.widthMm || 50) + '×' + esc(pr.config?.heightMm || 25) + 'mm)</option>').join('')
          + '</optgroup>'
        : '')
    + '<optgroup label="📐 Standard &amp; Tail Tag Presets">'
    + presets.map(p => '<option value="' + esc(p.id) + '" ' + (activeSavedVal === p.id ? 'selected' : '') + '>' + esc(p.label) + '</option>').join('')
    + '<option value="custom" ' + (activeSavedVal === 'custom' ? 'selected' : '') + '>Custom Size (W × H mm)</option>'
    + '</optgroup></select></label>'
    + '<label class="gl-td-f"><span>Tag Shape / Tail</span><select id="glTdLayout" onchange="glTagDesignerUpdate(\'layout\',this.value)"><option value="auto" ' + (d.layout === 'auto' ? 'selected' : '') + '>Auto Detect</option><option value="standard" ' + (d.layout === 'standard' ? 'selected' : '') + '>Standard Sticker</option><option value="dumbbell" ' + (d.layout === 'dumbbell' ? 'selected' : '') + '>💍 Rat-Tail / Fold</option></select></label>'
    + '</div>'
    + '<div class="gl-td-row-3">'
    + '<label class="gl-td-f"><span id="glTdWLbl">' + widthLabel + '</span><div class="gl-td-nudge"><button type="button" onclick="glTagDesignerNudge(\'widthMm\',-1,true)">−</button><input id="glTdW" type="number" min="10" max="100" step="0.5" value="' + esc(d.widthMm) + '" oninput="glTagDesignerUpdate(\'widthMm\',this.value,true)"><button type="button" onclick="glTagDesignerNudge(\'widthMm\',1,true)">+</button></div></label>'
    + '<label class="gl-td-f"><span id="glTdHLbl">' + heightLabel + '</span><div class="gl-td-nudge"><button type="button" onclick="glTagDesignerNudge(\'heightMm\',-1,true)">−</button><input id="glTdH" type="number" min="10" max="100" step="0.5" value="' + esc(d.heightMm) + '" oninput="glTagDesignerUpdate(\'heightMm\',this.value,true)"><button type="button" onclick="glTagDesignerNudge(\'heightMm\',1,true)">+</button></div></label>'
    + '<label class="gl-td-f"><span>Roll Width (mm)</span><div class="gl-td-nudge"><button type="button" onclick="glTagDesignerNudge(\'rollWidthMm\',-1)">−</button><input id="glTdRollW" type="number" min="20" max="110" step="1" value="' + esc(rollW) + '" oninput="glTagDesignerUpdate(\'rollWidthMm\',this.value)"><button type="button" onclick="glTagDesignerNudge(\'rollWidthMm\',1)">+</button></div></label>'
    + '</div>'
    + '<div id="glTdTotalRowWrap" style="display:' + (cols > 1 ? 'flex' : 'none') + ';align-items:center;justify-content:space-between;gap:5px;flex-wrap:wrap;margin:-2px 0 6px;padding:4px 8px;border-radius:7px;background:rgba(212,175,55,.12);border:1px solid rgba(180,140,40,.28)">'
    + '<span style="font-size:10.4px;font-weight:800;color:#6c5215">↔ Row W (mm)</span>'
    + '<div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap">'
    + '<div class="gl-td-nudge" style="width:104px"><button type="button" onclick="glTagDesignerNudgeRowW(-1)">−</button><input id="glTdTotalRowW" type="number" min="20" max="110" step="0.5" value="' + esc(displayRowW) + '" oninput="glTagDesignerSetRowWidth(this.value)"><button type="button" onclick="glTagDesignerNudgeRowW(1)">+</button></div>'
    + '<span id="glTdSplitHint" style="font-size:10.1px;font-weight:750;color:#0f4c32;white-space:nowrap">÷ ' + cols + ' = ' + esc(slotW) + 'mm</span>'
    + '<button type="button" id="glTdRotSlotBtn" class="gl-td-pill ' + (rotSlot ? 'is-on' : '') + '" onclick="glTagDesignerToggleSlotRotate(this)" title="Fit wide 50×25 tags sideways into 25×50 slots on a 58mm roll">⤢ Sideways Fit</button>'
    + '</div>'
    + '</div>'
    + '<div id="glTdRollNote" style="display:flex;align-items:center;justify-content:space-between;gap:5px;flex-wrap:wrap;font-size:10.4px;font-weight:750;margin:-2px 0 6px;padding:4px 7px;border-radius:7px;background:rgba(15,76,50,.08);color:#0f4c32">'
    + '<span id="glTdRollNoteTxt">📏 Row: <b>' + totalRollW + '×' + esc(d.heightMm) + 'mm</b> / ' + rollW + 'mm</span>'
    + '<button type="button" class="gl-td-pill ' + (d.fit100 ? 'is-on' : '') + '" onclick="glTagDesignerFit100()" title="Fill entire tag end-to-end leaving 1mm margin & fit 1:1 to print head">⚡ Fit 100% (1mm)</button>'
    + '</div>'
    + '<div class="gl-td-row-3">'
    + '<label class="gl-td-f"><span>⬅ Left (mm) <b id="glTdLiveML" style="color:#0f4c32"></b></span><div class="gl-td-nudge"><button type="button" onclick="glTagDesignerNudge(\'marginLeftMm\',-0.5)">−</button><input id="glTdML" type="number" min="0" max="20" step="0.5" value="' + esc(mLeft) + '" oninput="glTagDesignerUpdate(\'marginLeftMm\',this.value)"><button type="button" onclick="glTagDesignerNudge(\'marginLeftMm\',0.5)">+</button></div></label>'
    + '<label class="gl-td-f"><span style="display:flex;align-items:center;justify-content:space-between;gap:2px"><span>⬌ Mid Gap</span><span style="display:inline-flex;gap:2px"><button type="button" class="gl-td-pill" style="min-height:16px;height:16px;padding:0 4px;font-size:8.8px" title="Kiss-cut 2-Up stickers touching in middle (0.2mm slit) — makes Tag 2 Left margin identical to Tag 1!" onclick="glTagDesignerSetMidGap(0.2)">0 Slit</button><button type="button" class="gl-td-pill" style="min-height:16px;height:16px;padding:0 4px;font-size:8.8px" onclick="glTagDesignerSetMidGap(2)">2mm</button></span></span><div class="gl-td-nudge"><button type="button" onclick="glTagDesignerNudge(\'columnGapMm\',-0.2)">−</button><input id="glTdColGap" type="number" min="0" max="15" step="0.2" value="' + esc(d.columnGapMm ?? 2) + '" oninput="glTagDesignerUpdate(\'columnGapMm\',this.value)"><button type="button" onclick="glTagDesignerNudge(\'columnGapMm\',0.2)">+</button></div></label>'
    + '<label class="gl-td-f"><span>➡ Right (mm) <b id="glTdLiveMR" style="color:#0f4c32"></b></span><div class="gl-td-nudge"><button type="button" onclick="glTagDesignerNudge(\'marginRightMm\',-0.5)">−</button><input id="glTdMR" type="number" min="0" max="20" step="0.5" value="' + esc(mRight) + '" oninput="glTagDesignerUpdate(\'marginRightMm\',this.value)"><button type="button" onclick="glTagDesignerNudge(\'marginRightMm\',0.5)">+</button></div></label>'
    + '</div>'
    + '<div class="gl-td-row-3">'
    + '<label class="gl-td-f"><span>⬆ Top (mm) <b id="glTdLiveMT" style="color:#0f4c32"></b></span><div class="gl-td-nudge"><button type="button" onclick="glTagDesignerNudge(\'marginTopMm\',-0.5)">−</button><input id="glTdMT" type="number" min="0" max="15" step="0.5" value="' + esc(d.marginTopMm ?? 0) + '" oninput="glTagDesignerUpdate(\'marginTopMm\',this.value)"><button type="button" onclick="glTagDesignerNudge(\'marginTopMm\',0.5)">+</button></div></label>'
    + '<label class="gl-td-f"><span>⬇ Bot (mm) <b id="glTdLiveMB" style="color:#0f4c32"></b></span><div class="gl-td-nudge"><button type="button" onclick="glTagDesignerNudge(\'marginBottomMm\',-0.5)">−</button><input id="glTdMB" type="number" min="0" max="15" step="0.5" value="' + esc(d.marginBottomMm ?? 0) + '" oninput="glTagDesignerUpdate(\'marginBottomMm\',this.value)"><button type="button" onclick="glTagDesignerNudge(\'marginBottomMm\',0.5)">+</button></div></label>'
    + '<label class="gl-td-f"><span>Row Gap (mm)</span><input id="glTdGap" type="number" min="0" max="10" step="0.5" value="' + esc(d.gapMm) + '" oninput="glTagDesignerUpdate(\'gapMm\',this.value)"></label>'
    + '</div>'
    + '<div class="gl-td-row-3">'
    + '<label class="gl-td-f"><span>Paper Media</span><select id="glTdMedia" onchange="glTagDesignerUpdate(\'mediaType\',this.value)">'
    + '<option value="gap" ' + (d.mediaType === 'gap' ? 'selected' : '') + '>Gap Sticker</option>'
    + '<option value="continuous" ' + (d.mediaType === 'continuous' ? 'selected' : '') + '>Continuous</option>'
    + '<option value="blackmark" ' + (d.mediaType === 'blackmark' ? 'selected' : '') + '>Black-Mark</option>'
    + '</select></label>'
    + '<label class="gl-td-f"><span>Copies / Tag</span><div class="gl-td-nudge"><button type="button" onclick="glTagDesignerNudge(\'copiesPerTag\',-1)">−</button><input id="glTdCopies" type="number" min="1" max="10" value="' + esc(d.copiesPerTag || 1) + '" oninput="glTagDesignerUpdate(\'copiesPerTag\',this.value)"><button type="button" onclick="glTagDesignerNudge(\'copiesPerTag\',1)">+</button></div></label>'
    + '<label class="gl-td-f"><span>Skip Slots</span><select id="glTdStartCol" onchange="glTagDesignerUpdate(\'startColOffset\',this.value)"><option value="0" ' + ((Number(d.startColOffset) || 0) === 0 ? 'selected' : '') + '>0 (Left)</option><option value="1" ' + (Number(d.startColOffset) === 1 ? 'selected' : '') + '>Skip 1</option><option value="2" ' + (Number(d.startColOffset) === 2 ? 'selected' : '') + '>Skip 2</option></select></label>'
    + '</div>'
    + '<div id="glTdSingleFillWrap" style="display:' + (cols > 1 ? 'block' : 'none') + ';margin-bottom:5px">'
    + '<label class="gl-td-chk"><input id="glTdSingleFillChk" type="checkbox" ' + (d.singleTagFillRow ? 'checked' : '') + ' onchange="glTagDesignerUpdate(\'singleTagFillRow\',this.checked)"><span id="glTdSingleFillLbl">Single tag fills ' + cols + ' copies side-by-side</span></label>'
    + '</div>'
    + '<div class="gl-td-dark-bar">'
    + '<span style="font-size:10.4px;font-weight:800;color:#0f4c32;white-space:nowrap">🖋 Darkness</span>'
    + '<button type="button" class="gl-td-pill" onclick="glTagDesignerNudge(\'darkness\',-1)">−</button>'
    + '<input id="glTdDarkSlider" type="range" min="1" max="15" step="1" value="' + esc(d.darkness ?? 10) + '" style="flex:1;min-width:50px" oninput="glTagDesignerUpdate(\'darkness\',this.value)">'
    + '<button type="button" class="gl-td-pill" onclick="glTagDesignerNudge(\'darkness\',1)">+</button>'
    + '<input id="glTdDark" type="number" min="1" max="15" value="' + esc(d.darkness ?? 10) + '" style="width:36px;min-height:24px;height:24px;padding:1px 3px;text-align:center;font-size:10.5px" oninput="glTagDesignerUpdate(\'darkness\',this.value)">'
    + '<b id="glTdDarkLbl" style="font-size:10px;color:#0f4c32;white-space:nowrap">' + esc(glDarknessLabel(d.darkness ?? 10)) + '</b>'
    + '</div>'
    + '<div class="gl-td-inline-bar" style="margin-bottom:5px">'
    + '<span style="font-size:10.4px;font-weight:800;color:#0f4c32;white-space:nowrap">↻ Rotate (4 Angles)</span>'
    + '<div class="gl-td-pills" data-pill-group="rotation">'
    + [0, 90, 180, 270].map(v => '<button type="button" class="gl-td-pill ' + ((Number(d.rotation) || 0) === v ? 'is-on' : '') + '" data-rot="' + v + '" onclick="glTagDesignerSetRotation(' + v + ')">' + v + '°</button>').join('')
    + '</div>'
    + '</div>'
    + '<div class="gl-td-row" style="margin-bottom:5px">'
    + '<label class="gl-td-f"><span>Offset X (mm)</span><div class="gl-td-nudge"><button type="button" onclick="glTagDesignerNudge(\'offsetXMm\',-0.5)">−</button><input id="glTdOx" type="number" min="-12" max="12" step="0.5" value="' + esc(d.offsetXMm) + '" oninput="glTagDesignerUpdate(\'offsetXMm\',this.value)"><button type="button" onclick="glTagDesignerNudge(\'offsetXMm\',0.5)">+</button></div></label>'
    + '<label class="gl-td-f"><span>⬆⬇ Offset Y (mm)</span><div class="gl-td-nudge"><button type="button" onclick="glTagDesignerNudge(\'offsetYMm\',-0.5)" title="Pull print UP (fixes blank top gap / spilling onto next label)">−</button><input id="glTdOy" type="number" min="-12" max="12" step="0.5" value="' + esc(d.offsetYMm) + '" oninput="glTagDesignerUpdate(\'offsetYMm\',this.value)"><button type="button" onclick="glTagDesignerNudge(\'offsetYMm\',0.5)" title="Push print DOWN">+</button></div></label>'
    + '</div>'
    + '<div class="gl-td-inline-bar" style="margin-bottom:0">'
    + '<span style="font-size:10px;font-weight:800;color:#0f4c32">Roll Position (Narrow Labels)</span>'
    + '<div class="gl-td-pills" data-pill-group="alignOnRoll">'
    + '<button type="button" class="gl-td-pill ' + ((d.alignOnRoll || 'left') !== 'center' ? 'is-on' : '') + '" onclick="glTagDesignerPillSelect(\'alignOnRoll\',\'left\',this)">⬅ Left Edge</button>'
    + '<button type="button" class="gl-td-pill ' + (d.alignOnRoll === 'center' ? 'is-on' : '') + '" onclick="glTagDesignerPillSelect(\'alignOnRoll\',\'center\',this)" title="Center narrow stickers (e.g. 25x50 or 12.5x25) on 58mm center-guided printers">⬌ Center on Roll</button>'
    + '</div>'
    + '<button type="button" class="gl-td-pill" onclick="glTagDesignerCalibrate()" title="Auto-detect physical label gap so print never lands between two labels">📐 Gap Calibrate</button>'
    + '</div>'
    + '</div>'

    // SUBTAB 2: FONTS, ALIGNMENT, CODE PLACEMENT, HEADER LINE STYLE & BORDERS
    + '<div class="gl-td-card gl-td-subpanel" data-subpanel="style" style="' + (subTab === 'style' ? '' : 'display:none') + '">'
    + '<div class="gl-td-row">'
    + '<label class="gl-td-f"><span>Universal Thermal Font (All Fields)</span><select id="glTdFontFam" onchange="glTagDesignerApplyGlobalFont(this.value)">'
    + fonts.map(fn => '<option value="' + esc(fn.id) + '" ' + (d.fontFamily === fn.id ? 'selected' : '') + '>' + esc(fn.label) + '</option>').join('')
    + '</select></label>'
    + '<label class="gl-td-f"><span>Header Line Style (Under Tag Code)</span><select id="glTdHeaderStyleSel" onchange="glTagDesignerUpdate(\'headerStyle\',this.value)">'
    + [['line', 'Solid Line Under Header'], ['dashed', 'Dashed Line Under Header'], ['inverted', 'Inverted Black Banner'], ['none', 'No Header Divider (Erase Line)']].map(([v, lbl]) => '<option value="' + v + '" ' + ((d.headerStyle || 'line') === v ? 'selected' : '') + '>' + lbl + '</option>').join('')
    + '</select></label>'
    + '</div>'
    + '<div class="gl-td-inline-bar" style="margin-bottom:6px">'
    + '<div class="gl-td-pills" data-pill-group="textAlign">'
    + [['left', '⬅ L'], ['center', '⬌ C'], ['right', '➡ R']].map(([v, lbl]) =>
        '<button type="button" class="gl-td-pill ' + ((d.textAlign || 'left') === v ? 'is-on' : '') + '" onclick="glTagDesignerPillSelect(\'textAlign\',\'' + v + '\',this)">' + lbl + '</button>'
      ).join('')
    + '</div>'
    + '<div class="gl-td-pills">'
    + '<button type="button" class="gl-td-pill ' + (d.boldAll ? 'is-on' : '') + '" onclick="glTagDesignerPillToggle(\'boldAll\',this)"><b>B</b> Bold</button>'
    + '<button type="button" class="gl-td-pill ' + (d.italic ? 'is-on' : '') + '" onclick="glTagDesignerPillToggle(\'italic\',this)"><i>I</i></button>'
    + '<button type="button" class="gl-td-pill ' + (d.uppercase ? 'is-on' : '') + '" onclick="glTagDesignerPillToggle(\'uppercase\',this)">AA</button>'
    + '<button type="button" id="glTdWrapStyleBtn" class="gl-td-pill ' + (d.wrapText ? 'is-on' : '') + '" onclick="glTagDesignerPillToggle(\'wrapText\',this)" title="Wrap long text onto 2 lines or keep strictly 1 line">' + (d.wrapText ? '↩ Wrap ON' : '━ 1-Line') + '</button>'
    + '</div>'
    + '</div>'
    + '<div class="gl-td-row-3">'
    + '<label class="gl-td-f"><span>QR Position</span><select onchange="glTagDesignerUpdate(\'codePos\',this.value)"><option value="left" ' + ((d.codePos || 'left') === 'left' ? 'selected' : '') + '>Left / Top</option><option value="right" ' + (d.codePos === 'right' ? 'selected' : '') + '>Right / Bot</option></select></label>'
    + '<label class="gl-td-f"><span>1D Align</span><select onchange="glTagDesignerUpdate(\'barcodeAlign\',this.value)"><option value="left" ' + (d.barcodeAlign === 'left' ? 'selected' : '') + '>Left</option><option value="center" ' + ((d.barcodeAlign || 'center') === 'center' ? 'selected' : '') + '>Center</option><option value="right" ' + (d.barcodeAlign === 'right' ? 'selected' : '') + '>Right</option></select></label>'
    + '<label class="gl-td-f"><span>1D Pos</span><select onchange="glTagDesignerUpdate(\'barcodePos\',this.value)"><option value="bottom" ' + ((d.barcodePos || 'bottom') === 'bottom' ? 'selected' : '') + '>Bottom</option><option value="top" ' + (d.barcodePos === 'top' ? 'selected' : '') + '>Top</option></select></label>'
    + '</div>'
    + '<div class="gl-td-row-3">'
    + '<label class="gl-td-f"><span>Tag Code Pos</span><select onchange="glTagDesignerUpdate(\'tagCodePos\',this.value)">'
    + '<option value="header" ' + ((d.tagCodePos || 'header') === 'header' ? 'selected' : '') + '>Header Right</option>'
    + '<option value="above-product" ' + (d.tagCodePos === 'above-product' ? 'selected' : '') + '>Above Product</option>'
    + '<option value="below-barcode" ' + (d.tagCodePos === 'below-barcode' ? 'selected' : '') + '>Under Barcode</option>'
    + '<option value="below-qr" ' + (d.tagCodePos === 'below-qr' ? 'selected' : '') + '>Under QR</option>'
    + '</select></label>'
    + '<label class="gl-td-f"><span>Line Spacing</span><select onchange="glTagDesignerUpdate(\'lineSpacing\',this.value)">'
    + [[1.0, 'Compact (1.0)'], [1.15, 'Normal (1.15)'], [1.3, 'Spacious (1.3)']].map(([v, lbl]) => '<option value="' + v + '" ' + (Math.abs((Number(d.lineSpacing) || 1.15) - v) < 0.05 ? 'selected' : '') + '>' + lbl + '</option>').join('')
    + '</select></label>'
    + '<label class="gl-td-f"><span>Outer Box</span><select id="glTdBorderSel" onchange="glTagDesignerUpdate(\'borderStyle\',this.value)">'
    + [['none', 'No Box'], ['thin', 'Thin Box'], ['thick', 'Thick Box'], ['rounded', 'Rounded']].map(([v, lbl]) => '<option value="' + v + '" ' + ((d.borderStyle || 'none') === v ? 'selected' : '') + '>' + lbl + '</option>').join('')
    + '</select></label>'
    + '</div>'
    + '<div class="gl-td-row-3">'
    + '<label class="gl-td-f"><span id="glTdCodeScaleLbl">QR / Code (' + esc(d.codeScale || 100) + '%)</span><input id="glTdCodeScaleSlider" data-gl-qr-attached="1" type="range" min="50" max="180" step="5" value="' + esc(d.codeScale || 100) + '" oninput="glTagDesignerSetQrSize(this.value)"></label>'
    + '<label class="gl-td-f"><span>Header (' + esc(d.headerFontScale || 100) + '%)</span><input type="range" min="70" max="140" step="5" value="' + esc(d.headerFontScale || 100) + '" oninput="glTagDesignerUpdate(\'headerFontScale\',this.value);this.previousElementSibling.textContent=\'Header (\'+this.value+\'%)\'"></label>'
    + '<label class="gl-td-f"><span>Body (' + esc(d.fontScale || 100) + '%)</span><input type="range" min="70" max="140" step="5" value="' + esc(d.fontScale || 100) + '" oninput="glTagDesignerUpdate(\'fontScale\',this.value);this.previousElementSibling.textContent=\'Body (\'+this.value+\'%)\'"></label>'
    + '</div>'
    + '<div class="gl-td-row" style="margin-bottom:6px">'
    + '<label class="gl-td-f"><span>Price / Rate Size (' + esc(d.totalFontScale || 115) + '%)</span><input type="range" min="80" max="160" step="5" value="' + esc(d.totalFontScale || 115) + '" oninput="glTagDesignerUpdate(\'totalFontScale\',this.value);this.previousElementSibling.textContent=\'Price / Rate Size (\'+this.value+\'%)\'"></label>'
    + '<div class="gl-td-chk-grid" style="grid-template-columns:1fr 1fr;gap:4px">'
    + '<label class="gl-td-chk"><input type="checkbox" ' + (d.topLine ? 'checked' : '') + ' onchange="glTagDesignerUpdate(\'topLine\',this.checked)"><span>Top Line</span></label>'
    + '<label class="gl-td-chk"><input type="checkbox" ' + (d.bottomLine ? 'checked' : '') + ' onchange="glTagDesignerUpdate(\'bottomLine\',this.checked)"><span>Bot Line</span></label>'
    + '</div>'
    + '</div>'
    + '<div class="gl-td-chk-grid" style="grid-template-columns:1fr 1fr">'
    + '<label class="gl-td-chk"><input type="checkbox" ' + (d.showCodeDivider ? 'checked' : '') + ' onchange="glTagDesignerUpdate(\'showCodeDivider\',this.checked)"><span>QR Divider Line</span></label>'
    + '<label class="gl-td-chk"><input type="checkbox" ' + (d.rowDividers ? 'checked' : '') + ' onchange="glTagDesignerUpdate(\'rowDividers\',this.checked)"><span>Row Separator Lines</span></label>'
    + '</div>'
    + '</div>'

    // SUBTAB 3: FIELDS & CUSTOM PREFIXES
    + '<div class="gl-td-card gl-td-subpanel" data-subpanel="fields" style="' + (subTab === 'fields' ? '' : 'display:none') + '">'
    + '<div class="gl-td-inline-bar" style="margin-bottom:6px">'
    + '<b style="font-size:11px;color:#0f4c32">Toggle Fields (✎ to Edit)</b>'
    + '<div class="gl-td-pills">'
    + '<button type="button" class="gl-td-pill" onclick="glTagDesignerEditField(\'qr\')">▣ QR ✎</button>'
    + '<button type="button" class="gl-td-pill" onclick="glTagDesignerEditField(\'barcode\')">║║ 1D ✎</button>'
    + '</div>'
    + '</div>'
    + '<div class="gl-td-chk-grid" id="glTdFieldGrid">'
    + fieldDefs.map(fd => '<div class="gl-td-chk" data-field-chip="' + fd.key + '" style="justify-content:space-between;padding:3px 5px">'
        + '<label style="display:flex;align-items:center;gap:4px;flex:1;min-width:0;cursor:pointer;margin:0"><input type="checkbox" id="glTdChk_' + fd.key + '" ' + (d.fields?.[fd.key] ? 'checked' : '') + ' onchange="glTagDesignerToggleField(\'' + fd.key + '\',this.checked)"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(fd.label) + '</span></label>'
        + '<button type="button" onclick="glTagDesignerEditField(\'' + fd.key + '\')" title="Edit ' + esc(fd.label) + '" style="border:1px solid var(--line,#d6cfc0);background:rgba(15,76,50,.08);color:#0f4c32;border-radius:5px;min-height:20px;height:20px;padding:0 5px;font-size:10px;font-weight:800;cursor:pointer;flex:0 0 auto">✎</button>'
        + '</div>').join('')
    + '</div>'
    + '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">'
    + '<label class="gl-td-chk" style="flex:1;min-width:190px;background:rgba(15,76,50,.06);border-color:#0f4c32;padding:4px 7px"><input type="checkbox" id="glTdRespectProdFlags" ' + (d.respectProductPrintFlags !== false ? 'checked' : '') + ' onchange="glTagDesignerUpdate(\'respectProductPrintFlags\',this.checked)"><span style="font-size:10.3px;font-weight:750">🔒 Respect Product Hide Flags</span></label>'
    + '<label class="gl-td-chk" style="flex:1;min-width:190px;background:rgba(212,175,55,.1);border-color:#d4af37;padding:4px 7px"><input type="checkbox" id="glTdWrapProdChk" ' + (d.wrapText ? 'checked' : '') + ' onchange="glTagDesignerUpdate(\'wrapText\',this.checked)"><span style="font-size:10.3px;font-weight:750">↩ Wrap Long Product Name (2-3 Lines)</span></label>'
    + '</div>'
    + '<div id="glTdProdFlagHint" style="font-size:9.8px;color:#92400e;margin-top:3px"></div>'
    + '<div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-top:6px">'
    + '<label class="gl-td-f"><span>GW Prefix</span><input type="text" maxlength="10" placeholder="Blank = off" value="' + esc(d.prefixGw ?? 'GW:') + '" oninput="glTagDesignerUpdate(\'prefixGw\',this.value)"></label>'
    + '<label class="gl-td-f"><span>NW Prefix</span><input type="text" maxlength="10" placeholder="Blank = off" value="' + esc(d.prefixNw ?? 'NW:') + '" oninput="glTagDesignerUpdate(\'prefixNw\',this.value)"></label>'
    + '<label class="gl-td-f"><span>HUID Prefix</span><input type="text" maxlength="12" placeholder="Blank = off" value="' + esc(d.prefixHuid ?? 'HUID:') + '" oninput="glTagDesignerUpdate(\'prefixHuid\',this.value)"></label>'
    + '<label class="gl-td-f"><span>Size Prefix</span><input type="text" maxlength="10" placeholder="Blank = off" value="' + esc(d.prefixSize ?? 'Sz:') + '" oninput="glTagDesignerUpdate(\'prefixSize\',this.value)"></label>'
    + '</div>'
    + '<div class="gl-td-row" style="margin-bottom:0">'
    + '<label class="gl-td-f"><span>Shop Short Name</span><input type="text" maxlength="32" placeholder="Blank = shop name" value="' + esc(d.shopShortName || '') + '" oninput="glTagDesignerUpdate(\'shopShortName\',this.value)"></label>'
    + '<label class="gl-td-f"><span>Footer Note</span><input type="text" maxlength="40" placeholder="e.g. 916 BIS HALLMARK" value="' + esc(d.footerText || '') + '" oninput="glTagDesignerUpdate(\'footerText\',this.value)"></label>'
    + '</div>'
    + '</div>'

    // SUBTAB 4: PRINTER, HARDWARE DPI/SPEED/CALIBRATE & SAVED PROFILES
    + '<div class="gl-td-subpanel" data-subpanel="printer" style="' + (subTab === 'printer' ? '' : 'display:none') + '">'
    + '<div id="glTdPrinterBarWrap">' + window.glBuildTagDesignerPrinterBarHtml() + '</div>'
    + '<div class="gl-td-card">'
    + '<div class="gl-td-row">'
    + '<label class="gl-td-f"><span>Universal Protocol (BT / USB / LAN / Wi-Fi)</span><select id="glTdProto" onchange="glTagDesignerUpdate(\'protocol\',this.value)">'
    + '<option value="auto" ' + (d.protocol === 'auto' ? 'selected' : '') + '>Auto Detect (All Brands)</option>'
    + '<option value="detong" ' + (d.protocol === 'detong' ? 'selected' : '') + '>DeTong / Seznik / WePrint</option>'
    + '<option value="escpos-label" ' + (d.protocol === 'escpos-label' ? 'selected' : '') + '>ESC/POS Label (2"/3" BT)</option>'
    + '<option value="tspl" ' + (d.protocol === 'tspl' ? 'selected' : '') + '>TSPL (TSC / Xprinter / TVS)</option>'
    + '<option value="cpcl" ' + (d.protocol === 'cpcl' ? 'selected' : '') + '>CPCL (Bixolon / HPRT)</option>'
    + '<option value="zpl" ' + (d.protocol === 'zpl' ? 'selected' : '') + '>ZPL (Zebra ZD / ZQ)</option>'
    + '</select></label>'
    + '<label class="gl-td-f"><span>Print Head DPI</span><select id="glTdDpi" onchange="glTagDesignerUpdate(\'dpi\',this.value)">'
    + '<option value="203" ' + (Number(d.dpi || 203) !== 300 ? 'selected' : '') + '>203 DPI (8 dot/mm)</option>'
    + '<option value="300" ' + (Number(d.dpi) === 300 ? 'selected' : '') + '>300 DPI (HD 12 dot/mm)</option>'
    + '</select></label>'
    + '</div>'
    + '<div class="gl-td-row-3">'
    + '<label class="gl-td-f"><span>Speed (IPS)</span><select id="glTdSpeed" onchange="glTagDesignerUpdate(\'printSpeed\',this.value)">'
    + [[1, '1 ips (Micro)'], [2, '2 ips (Crisp)'], [3, '3 ips (Std)'], [4, '4 ips (Fast)'], [5, '5 ips'], [6, '6 ips']].map(([v, l]) => '<option value="' + v + '" ' + (Number(d.printSpeed || 3) === v ? 'selected' : '') + '>' + l + '</option>').join('')
    + '</select></label>'
    + '<label class="gl-td-f"><span>Post-Print</span><select id="glTdPostMode" onchange="glTagDesignerUpdate(\'postPrintMode\',this.value)">'
    + '<option value="tear" ' + ((d.postPrintMode || 'tear') === 'tear' ? 'selected' : '') + '>Tear-Off</option>'
    + '<option value="peel" ' + (d.postPrintMode === 'peel' ? 'selected' : '') + '>Peel-Off</option>'
    + '<option value="cut" ' + (d.postPrintMode === 'cut' ? 'selected' : '') + '>Auto-Cut</option>'
    + '</select></label>'
    + '<label class="gl-td-f"><span>QR Density</span><select id="glTdQrEcc" onchange="glTagDesignerUpdate(\'qrEcc\',this.value)">'
    + '<option value="L" ' + (d.qrEcc === 'L' ? 'selected' : '') + '>L · Bold (15mm)</option>'
    + '<option value="M" ' + ((d.qrEcc || 'M') === 'M' ? 'selected' : '') + '>M · Balanced</option>'
    + '<option value="H" ' + (d.qrEcc === 'H' ? 'selected' : '') + '>H · Max ECC</option>'
    + '</select></label>'
    + '</div>'
    + '<div class="gl-td-row-3">'
    + '<label class="gl-td-f"><span>1D Barcode</span><select id="glTdBarType" onchange="glTagDesignerUpdate(\'barcodeType\',this.value)"><option value="code128" ' + ((d.barcodeType || 'code128') === 'code128' ? 'selected' : '') + '>Code 128</option><option value="code39" ' + (d.barcodeType === 'code39' ? 'selected' : '') + '>Code 39</option></select></label>'
    + '<label class="gl-td-f"><span>Feed Dir</span><select id="glTdFeedDir" onchange="glTagDesignerUpdate(\'feedDirection\',this.value)"><option value="1" ' + (Number(d.feedDirection ?? 1) !== 0 ? 'selected' : '') + '>Normal</option><option value="0" ' + (Number(d.feedDirection) === 0 ? 'selected' : '') + '>Reverse 180°</option></select></label>'
    + '<label class="gl-td-f"><span>Print Head Width</span><select id="glTdHeadW" onchange="glTagDesignerUpdate(\'headWidthMm\',this.value)">'
    + [[0, 'Auto (By Printer & Roll)'], [48, '48mm (2" BT / Seznik / Mini)'], [54, '54mm (2" Wide Label)'], [56, '56mm (58mm Desktop Label)'], [72, '72mm (3" 80mm BT)'], [80, '80mm Label Full'], [104, '104mm (4" Barcode)']].map(([v, l]) => '<option value="' + v + '" ' + (Number(d.headWidthMm || 0) === v ? 'selected' : '') + '>' + l + '</option>').join('')
    + '</select></label>'
    + '</div>'
    + '<div class="gl-td-inline-bar" style="margin-bottom:6px">'
    + '<label class="gl-td-chk" style="flex:1;min-width:0"><input type="checkbox" ' + (d.mirrorPrint ? 'checked' : '') + ' onchange="glTagDesignerUpdate(\'mirrorPrint\',this.checked)"><span>🪞 Mirror Print</span></label>'
    + '<button type="button" class="gl-td-pill" onclick="glTagDesignerCalibrate()">📐 Calibrate Sensor</button>'
    + '</div>'
    + '<div style="padding-top:6px;border-top:1px dashed var(--line,#d6cfc0)">'
    + '<div style="display:flex;gap:5px;align-items:center">'
    + '<input id="glTdProfileName" type="text" value="' + esc(d.savedProfileName || '') + '" placeholder="Save preset name (e.g. Ring 25x50)" style="flex:1 1 0;min-width:0;width:0;min-height:27px;height:27px;padding:2px 7px;border-radius:7px;border:1px solid var(--line,#d6cfc0);font-size:11px">'
    + '<button type="button" class="primary" onclick="glTagDesignerSaveProfile()" style="min-height:27px;height:27px;padding:0 9px;font-size:10.8px;font-weight:750;border-radius:7px;flex:0 0 auto">＋ Save Preset</button>'
    + '</div>'
    + (savedTagProfiles.length
        ? '<div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:5px">'
          + savedTagProfiles.map(pr => {
              const sn = esc(pr.name).replace(/'/g, "\\'");
              return '<span style="display:inline-flex;align-items:center;gap:2px;padding:1px 6px;border-radius:999px;border:1px solid #0f4c32;background:#ecfdf5;font-size:10.2px;font-weight:750">'
                + '<button type="button" style="border:0;background:transparent;min-height:20px;height:20px;padding:0 2px;font-size:10.2px;font-weight:750;color:#0f4c32;cursor:pointer" onclick="glTagDesignerLoadProfile(\'' + sn + '\')">⭐ ' + esc(pr.name) + '</button>'
                + '<button type="button" style="border:0;background:transparent;min-height:20px;height:20px;padding:0 2px;font-size:11px;color:#b91c1c;cursor:pointer" onclick="glTagDesignerDeleteProfile(\'' + sn + '\')">×</button></span>';
            }).join('')
          + '</div>'
        : '')
    + '</div>'
    + '</div>'
    + '</div>'
    + '</div>'

    // RIGHT COLUMN: ALWAYS-VISIBLE SIDE-BY-SIDE LIVE PREVIEW + ULTRA-COMPACT SINGLE-LINE INSPECTOR (ZERO OVERFLOW!)
    + '<div class="gl-td-sticky">'
    + '<div class="gl-td-card" style="padding:8px 9px;margin-bottom:0">'
    // Single-line Preview Header Toolbar
    + '<div class="gl-td-inline-bar" style="margin-bottom:5px">'
    + '<b style="font-size:11px;color:#0f4c32;white-space:nowrap">Live 1:1</b>'
    + '<div class="gl-td-pills" style="gap:3px">'
    + '<button type="button" class="gl-td-pill ' + (hasTdRef ? 'is-on' : '') + '" onclick="document.getElementById(\'glTdSampleTagFile\')?.click()" title="Upload existing barcode/QR tag photo to auto-match format">📸 Match</button>'
    + '<button type="button" id="glTdGridBtn" class="gl-td-pill ' + (window._glTagInteractiveMeta?.showGrid ? 'is-on' : '') + '" onclick="glTagDesignerToggleGrid(this)" title="Toggle 1mm Snap Grid"># Grid</button>'
    + '<button type="button" id="glTdSafeBtn" class="gl-td-pill ' + (window._glTagInteractiveMeta?.showSafeMargin ? 'is-on' : '') + '" onclick="glTagDesignerToggleSafeMargin(this)" title="Show 1mm Print Safe Margin">📐 Safe</button>'
    + '<button type="button" id="glTdFixOverlapBtn" class="gl-td-pill" onclick="glTagDesignerFixOverlaps()" title="Auto-separate any text overlapping QR or other fields" style="border-color:#0f4c32;color:#0f4c32">🧹 Fix Overlap</button>'
    + '<button type="button" id="glTdFreeToggleBtn" class="gl-td-pill ' + (dragUnlocked ? 'is-on' : '') + '" onclick="glTagDesignerToggleFreeMode(this)" title="Drag fields freely (keeps layout when locked!)">' + (dragUnlocked ? '✋ Drag ON' : (d.freeLayout ? '🔒 Locked' : '✋ Free Drag')) + '</button>'
    + '<button type="button" id="glTdBorderPillBtn" class="gl-td-pill ' + ((d.borderStyle && d.borderStyle !== 'none') ? 'is-on' : '') + '" onclick="glTagDesignerCycleBorder()" title="Outer Body Border Line: None -> Thin -> Thick -> Rounded">⬜ ' + ({ none: 'Border', thin: 'Thin Box', thick: 'Thick Box', rounded: 'Round Box' }[d.borderStyle || 'none'] || 'Border') + '</button>'
    + '<button type="button" id="glTdHeaderLineBtn" class="gl-td-pill ' + (headerLineOn ? 'is-on' : '') + '" onclick="glTagDesignerToggleHeaderLine(this)" title="Show or erase horizontal line under Tag Code">— Line</button>'
    + '<button type="button" id="glTdRotCycleBtn" class="gl-td-pill ' + ((Number(d.rotation) || 0) !== 0 ? 'is-on' : '') + '" onclick="glTagDesignerCycleRotation()" title="Rotate label 90° step-by-step through all 4 angles: 0° -> 90° -> 180° -> 270°">↻ ' + (Number(d.rotation) || 0) + '°</button>'
    + '<span class="gl-td-pills" data-pill-group="viewZoom" style="gap:2px">'
    + [1, 1.5, 2, 3].map(z => '<button type="button" class="gl-td-pill ' + (Math.abs((Number(window._glTagPreviewZoom || 1)) - z) < 0.05 ? 'is-on' : '') + '" onclick="glTagDesignerSetViewZoom(' + z + ')" title="Preview zoom ' + z + 'x (display only)">' + z + '×</button>').join('')
    + '</span>'
    + '<span class="gl-td-pills" style="gap:2px" title="Precision 1% Nudge & Center for selected field or QR">'
    + '<button type="button" class="gl-td-pill" onclick="glTagDesignerQuickNudge(-1,0)" title="Nudge Left">◀</button>'
    + '<button type="button" class="gl-td-pill" onclick="glTagDesignerQuickNudge(0,-1)" title="Nudge Up">▲</button>'
    + '<button type="button" class="gl-td-pill" onclick="glTagDesignerQuickNudge(0,1)" title="Nudge Down">▼</button>'
    + '<button type="button" class="gl-td-pill" onclick="glTagDesignerQuickNudge(1,0)" title="Nudge Right">▶</button>'
    + '<button type="button" class="gl-td-pill" onclick="glTagDesignerCenterSel(\'h\')" title="Center Horizontally">⬌</button>'
    + '<button type="button" class="gl-td-pill" onclick="glTagDesignerCenterSel(\'v\')" title="Center Vertically">⬍</button>'
    + '</span>'
    + '<button type="button" class="gl-td-pill" onclick="glTagDesignerUndo()" title="Undo (Ctrl+Z)">↩</button>'
    + '<button type="button" class="gl-td-pill" onclick="glTagDesignerRedo()" title="Redo (Ctrl+Y)">↪</button>'
    + '</div>'
    + '</div>'
    // Compact Proportional Canvas Box (+ Optional Uploaded Sample Photo Side-by-Side or Ghost Trace Overlay!)
    + '<div class="gl-td-preview-box">'
    + '<div id="glTdCompareStage" style="display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap;width:100%">'
    + (hasTdRef && tdRefMode === 'side'
        ? '<div style="display:flex;flex-direction:column;align-items:center;gap:2px;padding:4px;border-radius:7px;border:1px dashed #d4af37;background:#fffdf6;max-width:46%">'
          + '<span style="font-size:8.8px;font-weight:800;color:#92400e;text-transform:uppercase;letter-spacing:.04em">📸 Uploaded Sample</span>'
          + '<img src="' + tdSampleRef.dataUrl + '" alt="Sample Tag Reference" style="max-width:165px;max-height:140px;object-fit:contain;border-radius:4px;display:block">'
          + '</div>'
        : '')
    + '<div id="glTdCanvasOverlayHost" style="position:relative;display:inline-flex;align-items:center;justify-content:center">'
    + '<canvas id="glTagDesignerCanvas" style="touch-action:none;user-select:none;-webkit-user-select:none;cursor:' + (dragUnlocked ? 'grab' : 'pointer') + '"></canvas>'
    + (hasTdRef && tdRefMode === 'overlay'
        ? '<img id="glTdOverlayImg" src="' + tdSampleRef.dataUrl + '" alt="Tag Trace Overlay" style="position:absolute;inset:0;width:100%;height:100%;object-fit:fill;opacity:' + (tdRefOpacity / 100).toFixed(2) + ';pointer-events:none;mix-blend-mode:multiply;border-radius:3px">'
        : '')
    + '</div>'
    + '</div>'
    + '<div id="glTagDesignerMeta" class="muted" style="font-size:10px;font-weight:750;line-height:1.25"></div>'
    + '<div id="glTdSampleDataStrip" style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;margin-top:4px;padding:3px 7px;border-radius:6px;background:rgba(15,76,50,.06);border:1px solid rgba(15,76,50,.18);font-size:9.8px;color:#0f4c32;font-weight:700">'
    + '<span id="glTdSampleDataTxt" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1 1 180px"></span>'
    + (stockTags.length > 1
        ? '<span style="display:inline-flex;gap:3px;flex-shrink:0"><button type="button" class="gl-td-pill" onclick="glTagDesignerStepSample(-1)" title="Previous Stock Tag">◀</button><button type="button" class="gl-td-pill" onclick="glTagDesignerStepSample(1)" title="Next Stock Tag">▶</button></span>'
        : '')
    + '</div>'
    + '<div id="glTdHeadClipWarn" style="display:none;margin-top:4px;padding:4px 7px;border-radius:6px;background:#fef2f2;border:1px solid #fca5a5;color:#991b1b;font-size:10px;font-weight:800;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap">'
    + '<span id="glTdHeadClipTxt"></span>'
    + '<button type="button" onclick="glTagDesignerFitHeadWidth()" style="border:1px solid #b91c1c;background:#fff;color:#991b1b;border-radius:5px;padding:2px 7px;font-size:9.8px;font-weight:800;cursor:pointer;white-space:nowrap">⚡ Fit in Head</button>'
    + '</div>'
    + '<div id="glTdKissCutTip" style="display:' + (cols > 1 && Number(d.columnGapMm ?? 2) > 0.5 ? 'flex' : 'none') + ';margin-top:4px;padding:3px 7px;border-radius:6px;background:#fffbeb;border:1px solid #fcd34d;color:#92400e;font-size:9.8px;font-weight:750;align-items:center;justify-content:space-between;gap:5px;flex-wrap:wrap">'
    + '<span>💡 Touching 2-Up stickers (no middle strip)?</span>'
    + '<button type="button" onclick="glTagDesignerSetMidGap(0.2)" style="border:1px solid #d97706;background:#fff;color:#92400e;border-radius:5px;padding:1.5px 6px;font-size:9.5px;font-weight:800;cursor:pointer;white-space:nowrap">⚡ Match Tag 2 = Tag 1 (0 Slit)</button>'
    + '</div>'
    + '</div>'
    // Live 4-Side Sticker Edge Space Readout + Auto-Shift Bar (measures exact mm free space at Top/Bot/Left/Right!)
    + '<div id="glTdEdgeSpaceBar">'
    + '<span style="white-space:nowrap;font-weight:800;color:#475569;font-size:9.5px">📏</span>'
    + '<label class="gl-td-edge-in" title="Top edge space (mm) inside sticker"><span>⬆</span><input id="glTdEdgeTop" data-gl-qr-attached="1" type="number" step="0.5" min="0" max="30" value="0.0" onkeydown="if(event.key===\'Enter\')this.blur()" onchange="glTagDesignerSetEdgeSpace(\'top\',this.value)"></label>'
    + '<label class="gl-td-edge-in" title="Bottom edge space (mm) inside sticker"><span>⬇</span><input id="glTdEdgeBot" data-gl-qr-attached="1" type="number" step="0.5" min="0" max="30" value="0.0" onkeydown="if(event.key===\'Enter\')this.blur()" onchange="glTagDesignerSetEdgeSpace(\'bottom\',this.value)"></label>'
    + '<label class="gl-td-edge-in" title="Left edge space (mm) inside sticker"><span>⬅</span><input id="glTdEdgeLeft" data-gl-qr-attached="1" type="number" step="0.5" min="0" max="30" value="0.0" onkeydown="if(event.key===\'Enter\')this.blur()" onchange="glTagDesignerSetEdgeSpace(\'left\',this.value)"></label>'
    + '<label class="gl-td-edge-in" title="Right edge space (mm) inside sticker"><span>➡</span><input id="glTdEdgeRight" data-gl-qr-attached="1" type="number" step="0.5" min="0" max="30" value="0.0" onkeydown="if(event.key===\'Enter\')this.blur()" onchange="glTagDesignerSetEdgeSpace(\'right\',this.value)"></label>'
    + '<button type="button" class="gl-td-edge-bal" onclick="glTagDesignerCenterTagContent()" title="Balance Top/Bot & Left/Right edge gaps equally"><svg width="10" height="10" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2"><circle cx="8" cy="8" r="5"/><path d="M8 1v3M8 12v3M1 8h3M12 8h3"/></svg>Center</button>'
    + '</div>'
    // Compact Combined Live Field + Inspector (Zero Tall Vertical Stack!)
    + '<div id="glTdFreeInspector" class="gl-td-inspector">'
    + '<div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;margin-bottom:3px">'
    + '<span id="glTdLiveFieldName" style="font-size:9.8px;font-weight:800;padding:1px 5px;border-radius:4px;background:#fef3c7;color:#92400e;white-space:nowrap">👆 Tap field</span>'
    + '<span id="glTdSelDimBadge" style="display:none"></span>'
    + '<span id="glTdLiveFontName" style="display:none"></span>'
    + '<span id="glTdLiveFontSize" style="display:none"></span>'
    + '<span id="glTdActiveFontBadge" style="font-size:9.6px;font-weight:800;padding:1px 5px;border-radius:4px;background:#ecfdf5;color:#0f4c32;white-space:nowrap">🔤 Font: Arial</span>'
    + '<select id="glTdElFontSel" onchange="glTagDesignerSetElFont(this.value)" style="flex:1 1 88px;min-width:0;width:0;min-height:21px!important;height:21px!important;padding:0 4px!important;border-radius:5px!important;border:1px solid #cbd5e1!important;font-size:9.8px!important">'
    + '<option value="__MIXED__" disabled hidden>— Mixed Fonts —</option>'
    + fonts.map(fn => '<option value="' + esc(fn.id) + '">' + esc(fn.label) + '</option>').join('')
    + '</select>'
    + '<button type="button" onclick="glTagDesignerUnifyAllToActiveFont()" class="gl-td-mini-brand" style="min-height:21px;height:21px;padding:0 5px;font-size:9.5px" title="Apply this font to ALL fields">🔤 All</button>'
    + '</div>'
    // Compact Single-Line Font (pt) + Element Select + Del + Auto
    + '<div class="gl-td-xy-row" id="glTdFontPtRow" style="background:rgba(15,76,50,.06);border:1px solid rgba(15,76,50,.18);padding:2px 4px;border-radius:5px;margin-bottom:3px;gap:2.5px">'
    + '<span id="glTdFontPtLbl" style="font-size:9.5px;font-weight:800;color:#0f4c32;white-space:nowrap">🔤 pt</span>'
    + '<button type="button" class="gl-td-pill" id="glTdPtMinusBtn" onclick="glTagDesignerNudgeElPt(-0.5)" title="Decrease font size by 0.5 pt">−</button>'
    + '<input id="glTdElFontPt" data-gl-qr-attached="1" type="number" step="0.5" min="3" max="28" value="5.0" style="width:38px!important;min-height:20px!important;height:20px!important;padding:0 2px!important;border-radius:4px!important;border:1px solid #0f4c32!important;font-size:10px!important;font-weight:800!important;text-align:center" oninput="glTagDesignerSetElPt(this.value)">'
    + '<button type="button" class="gl-td-pill" id="glTdPtPlusBtn" onclick="glTagDesignerNudgeElPt(0.5)" title="Increase font size by 0.5 pt">+</button>'
    + '<button type="button" class="gl-td-mini-brand" id="glTdPtAllBtn" onclick="glTagDesignerApplyPtToAll()" title="Apply this exact font size (pt) uniformly to ALL text fields" style="min-height:20px;height:20px;padding:0 5px;font-size:9.3px">→All</button>'
    + '<span id="glTdElPtReadout" style="font-size:9.2px;font-weight:800;color:#0f4c32;white-space:nowrap">5.0 pt</span>'
    + '<select id="glTdFreeElSel" onchange="glTagDesignerSelectEl(this.value)" style="flex:1 1 70px;min-width:0;width:0;min-height:20px!important;height:20px!important;padding:0 4px!important;border-radius:4px!important;border:1px solid #cbd5e1!important;font-size:9.6px!important"></select>'
    + '<button type="button" onclick="glTagDesignerRemoveSelected()" class="gl-td-mini-danger" style="min-height:20px;height:20px;padding:0 5px;font-size:9.3px" title="Remove selected field(s)">🗑</button>'
    + '<button type="button" onclick="glTagDesignerResetFreePos()" class="gl-td-pill" style="min-height:20px;height:20px;padding:0 5px;font-size:9.3px" title="Reset to Auto layout">↺</button>'
    + '</div>'
    + '<div id="glTdMultiChips" class="gl-td-pills" style="margin-bottom:3px;gap:2px"></div>'
    // Single-line Compact X / Y / Size + A- / Slider / A+ / Bold / Rotate / Arrows
    + '<div class="gl-td-xy-row" style="margin-bottom:0">'
    + '<label><span>X</span><input id="glTdElXmm" data-gl-qr-attached="1" type="number" step="0.5" min="0" max="100" value="1.5" oninput="glTagDesignerSetElXY(\'x\',this.value)"></label>'
    + '<label><span>Y</span><input id="glTdElYmm" data-gl-qr-attached="1" type="number" step="0.5" min="0" max="100" value="1.0" oninput="glTagDesignerSetElXY(\'y\',this.value)"></label>'
    + '<label><span>%</span><input id="glTdElSizeNum" data-gl-qr-attached="1" type="number" step="5" min="50" max="220" value="100" oninput="glTagDesignerSetElSize(this.value)"></label>'
    + '<button type="button" class="gl-td-pill" onclick="glTagDesignerScaleEl(-10)">A−</button>'
    + '<input id="glTdElSizeSlider" data-gl-qr-attached="1" type="range" min="50" max="220" step="5" value="100" style="flex:1 1 24px;min-width:20px" oninput="glTagDesignerSetElSize(this.value)">'
    + '<button type="button" class="gl-td-pill" onclick="glTagDesignerScaleEl(10)">A+</button>'
    + '<span id="glTdElSizeVal" style="display:none">100%</span>'
    + '<button type="button" class="gl-td-pill" onclick="glTagDesignerToggleElBold()" title="Bold"><b>B</b></button>'
    + '<button type="button" id="glTdElRotBtn" class="gl-td-pill" onclick="glTagDesignerRotateEl()" title="Rotate ONLY selected field(s) by 90°">↻ 0°</button>'
    + '</div>'
    // Single-line Compact Nudge + Align + Distribute Bar
    + '<div class="gl-td-pills" style="gap:2.5px">'
    + '<button type="button" class="gl-td-pill" onclick="glTagDesignerMoveEl(-0.5,0)">←</button>'
    + '<button type="button" class="gl-td-pill" onclick="glTagDesignerMoveEl(0,-0.5)">↑</button>'
    + '<button type="button" class="gl-td-pill" onclick="glTagDesignerMoveEl(0,0.5)">↓</button>'
    + '<button type="button" class="gl-td-pill" onclick="glTagDesignerMoveEl(0.5,0)">→</button>'
    + '<button type="button" class="gl-td-pill" onclick="glTagDesignerAlignEl(\'left\')" title="Align Left">L</button>'
    + '<button type="button" class="gl-td-pill" onclick="glTagDesignerAlignEl(\'center\')" title="Align Center">C</button>'
    + '<button type="button" class="gl-td-pill" onclick="glTagDesignerAlignEl(\'right\')" title="Align Right">R</button>'
    + '<button type="button" class="gl-td-pill" onclick="glTagDesignerAlignEl(\'top\')" title="Align Top">T</button>'
    + '<button type="button" class="gl-td-pill" onclick="glTagDesignerAlignEl(\'middle\')" title="Align Middle">M</button>'
    + '<button type="button" class="gl-td-pill" onclick="glTagDesignerAlignEl(\'bottom\')" title="Align Bottom">B</button>'
    + '<button type="button" class="gl-td-pill" onclick="glTagDesignerDistribute(\'v\')" title="Space Evenly Vertically">⇕V</button>'
    + '<button type="button" class="gl-td-pill" onclick="glTagDesignerDistribute(\'h\')" title="Space Evenly Horizontally">⇔H</button>'
    + '</div>'
    + '</div>'
    // Single-line 1-Click Fit 100% (1mm) + Gap Calibrate + Auto-Align + Wrap Quick Bar
    + '<div class="gl-td-pills" style="margin-top:5px;gap:3px">'
    + '<button type="button" id="glTdFit100Btn" class="gl-td-pill ' + (d.fit100 ? 'is-on' : '') + '" onclick="glTagDesignerFit100()" title="Fill entire tag end-to-end with 1mm margin & 1:1 exact print head fit" style="border-color:#0f4c32;font-weight:800">⚡ Fit 100% (1mm)</button>'
    + '<button type="button" id="glTdCenterTagBtn" class="gl-td-pill" onclick="glTagDesignerCenterTagContent()" title="Center entire QR & text block horizontally and vertically dead-center inside each sticker" style="border-color:#b48a3c;font-weight:800">⌖ Center</button>'
    + '<button type="button" class="gl-td-pill" onclick="glTagDesignerCalibrate()" title="Calibrate physical gap sensor so print never straddles between top & bottom labels">📐 Gap Cal</button>'
    + '<button type="button" class="gl-td-pill" onclick="glTagDesignerAutoAlignNeat(\'left\')" title="Auto-Align All Left">✨ L</button>'
    + '<button type="button" class="gl-td-pill" onclick="glTagDesignerAutoAlignNeat(\'center\')" title="Auto-Align All Center">✨ C</button>'
    + '<button type="button" class="gl-td-pill" onclick="glTagDesignerAutoAlignNeat(\'right\')" title="Auto-Align All Right">✨ R</button>'
    + '<button type="button" class="gl-td-pill" onclick="glTagDesignerSnapAboveProduct()" title="Place Tag Code directly above Product">📎 Tag↑</button>'
    + '<button type="button" class="gl-td-pill" onclick="glTagDesignerSelectAll()" title="Select All Fields">☑ All</button>'
    + '<button type="button" id="glTdWrapQuickBtn" class="gl-td-pill ' + (d.wrapText ? 'is-on' : '') + '" onclick="glTagDesignerPillToggle(\'wrapText\',this)" title="Toggle Wrap Long Text vs Single Line">' + (d.wrapText ? '↩ Wrap' : '━ 1-Line') + '</button>'
    + '</div>'
    // Compact 2-Row QR + Zoom Strip (Minimal vertical space below preview!)
    + '<div class="gl-td-zoom-row" style="margin-top:3px;padding:2.5px 5px;background:rgba(15,76,50,.05);border-color:rgba(15,76,50,.22);flex-wrap:wrap;gap:3px">'
    + '<span style="font-size:9.5px;font-weight:800;color:#0f4c32;white-space:nowrap">▣ QR</span>'
    + '<button type="button" class="gl-td-pill" onclick="glTagDesignerNudgeQrSize(-10)">−</button>'
    + '<input id="glTdCodeSzRange" data-gl-qr-attached="1" type="range" min="50" max="180" step="5" value="' + esc(d.codeScale || 100) + '" style="flex:1 1 36px;min-width:28px" oninput="glTagDesignerSetQrSize(this.value)">'
    + '<button type="button" class="gl-td-pill" onclick="glTagDesignerNudgeQrSize(10)">+</button>'
    + '<button type="button" class="gl-td-pill" id="glTdCodeSzVal" onclick="glTagDesignerSetQrSize(100)" title="Reset QR Size">' + esc(d.codeScale || 100) + '%</button>'
    + '<span class="gl-td-pills" data-pill-group="qrThickness" style="gap:2px">'
    + [[-2, 'XLt'], [-1, 'Lt'], [0, 'Std'], [1, 'Bd'], [2, 'Thk']].map(([v, lbl]) =>
        '<button type="button" class="gl-td-pill ' + (Math.round(Number(d.qrThickness || 0)) === v ? 'is-on' : '') + '" onclick="glTagDesignerSetQrThickness(' + v + ',this)" title="QR Ink">' + lbl + '</button>'
      ).join('')
    + '</span>'
    + '<span class="gl-td-pills" data-pill-group="qrStyle" style="gap:2px;flex-wrap:wrap">'
    + [
        ['square', '▪ Classic'], ['rounded', '▢ Curved'], ['dots', '● Dots'], ['classy', '❖ Leaf'],
        ['diamond', '◆ Diamond'], ['star', '✦ Jewel'], ['bars-v', '║ V-Bars'], ['bars-h', '═ H-Bars'],
        ['framed', '▣ Framed'], ['micro-dots', '◉ Pearl']
      ].map(([v, lbl]) =>
        '<button type="button" class="gl-td-pill ' + ((d.qrStyle || 'square') === v ? 'is-on' : '') + '" onclick="glTagDesignerSetQrStyle(\'' + v + '\',this)" title="QR Design: ' + lbl + '">' + lbl + '</button>'
      ).join('')
    + '</span>'
    + '</div>'
    // Single-line Overall Zoom + Sample Tag Switcher
    + '<div class="gl-td-zoom-row" style="margin-top:3px;padding:2.5px 5px">'
    + '<span style="font-size:9.5px;font-weight:800;white-space:nowrap">🔍</span>'
    + '<button type="button" class="gl-td-pill" onclick="glTagDesignerNudge(\'contentScale\',-5)">−</button>'
    + '<input id="glTdZoomSlider" type="range" min="60" max="150" step="5" value="' + esc(d.contentScale || 100) + '" style="flex:1 1 42px;min-width:34px" oninput="glTagDesignerUpdate(\'contentScale\',this.value);document.getElementById(\'glTdZoomVal\').textContent=this.value+\'%\'">'
    + '<button type="button" class="gl-td-pill" onclick="glTagDesignerNudge(\'contentScale\',5)">+</button>'
    + '<button type="button" class="gl-td-pill" id="glTdZoomVal" onclick="glTagDesignerSetZoom(100)" title="Reset Zoom to 100%">' + esc(d.contentScale || 100) + '%</button>'
    + (stockTags.length
        ? '<select onchange="glTagDesignerPickSample(this.value)" title="Preview with real stock tag" style="flex:1 1 78px;min-width:0;width:0;min-height:21px;height:21px;padding:0 4px;border-radius:5px;border:1px solid var(--line,#d6cfc0);font-size:9.6px">'
          + stockTags.map((st, idx) => '<option value="' + idx + '" ' + (window._glTagDesignerSample?.tagCode === st.tagCode ? 'selected' : '') + '>' + esc(st.tagCode) + ' · ' + esc(st.product) + '</option>').join('')
          + '</select>'
        : '')
    + '</div>'
    + '</div>'
    + '</div>'
    + '</div>'
    + '<div class="gl-td-acts">'
    + '<button type="button" onclick="glTagDesignerReset()">↺ Reset Defaults</button>'
    + '<button type="button" onclick="glTagDesignerTestOne()">🧪 Test 1 Row</button>'
    + '<button type="button" class="primary" onclick="glTagDesignerSaveCloud()">☁️ Save to Cloud (Named Preset)</button>'
    + '</div>';

  // TAB 2: A4 / A5 / 80mm / 58mm Print Format Designer (Universal Clean Thermal & Invoice Fonts Only)
  const billFonts = [
    ['Arial, Helvetica, sans-serif', 'Arial (Universal Invoice Sans · A4/A5)'],
    ['Consolas, "Lucida Console", monospace', 'Consolas (POS Thermal Mono A · 80mm/58mm)'],
    ['"Lucida Console", Consolas, monospace', 'Lucida Console (POS Thermal Mono B)'],
    ['"Segoe UI", Arial, sans-serif', 'Segoe UI (Modern Clean Sans · A4/A5)'],
    ['Tahoma, "Segoe UI", sans-serif', 'Tahoma (Compact Tabular Sans · A5/POS)'],
    ['"Arial Narrow", Arial, sans-serif', 'Arial Narrow (Condensed Thermal / Narrow)'],
    ['Verdana, Geneva, sans-serif', 'Verdana (Wide Clear Invoice Sans)']
  ];
  const billColors = [['#0f4c32', 'Emerald'], ['#92400e', 'Royal Gold'], ['#1e3a8a', 'Navy'], ['#7f1d1d', 'Burgundy'], ['#111111', 'Pure Black']];
  const billFormats = [
    ['south-a4-heritage', 'A4 Heritage T1'],
    ['south-a4-ledger', 'A4 Ledger T2'],
    ['south-a4-boutique', 'A4 Boutique T3'],
    ['south-a5-royal', 'A5 Royal Full'],
    ['south-a5-express', 'A5 Express P'],
    ['south-a5-wide', 'A5 Wide L'],
    ['south-a5-minimal', 'A5 Pre-Print'],
    ['classic', 'A4 Classic'],
    ['detailed', 'A4 Detailed'],
    ['modern', 'A4 Modern'],
    ['thermal-80', '80mm POS'],
    ['thermal-58', '58mm Roll']
  ];
  const isEstDoc = (b.docType || 'estimate') === 'estimate';
  const masterSelVal = isEstDoc
    ? (b.paperFormat === 'thermal-58' ? 'est:58' : ('est:' + (b.estSizePreset || 'plus2')))
    : (b.paperFormat || 'south-a4-heritage');
  const masterDropdownHtml = '<div style="padding:6px 8px;border-radius:8px;border:1.5px solid #d4af37;background:linear-gradient(135deg,#fffdf6,#f2fbf6);margin-bottom:6px">'
    + '<label style="display:flex;flex-direction:column;gap:4px;font-size:10.3px;font-weight:800;color:#0f4c32"><span>📋 Format &amp; Preset Dropdown (A4 · A5 · POS · Quotation A/B/C/D)</span>'
    + '<select id="glBdMasterPresetSelect" onchange="glBillDesignerSelectMasterPreset(this.value)" style="min-height:28px;height:28px;border-radius:7px;border:1.5px solid #0f4c32;background:#fff;color:#13251c;font-size:11px;font-weight:750;padding:2px 6px">'
    + '<optgroup label="A4 · South India Billing Standards (3 Types)">'
    + ['south-a4-heritage', 'south-a4-ledger', 'south-a4-boutique'].map(id => '<option value="' + id + '" ' + (masterSelVal === id ? 'selected' : '') + '>' + esc(PDF_LAYOUTS[id].name) + '</option>').join('')
    + '</optgroup>'
    + '<optgroup label="A5 · Half-Sheet &amp; Full-Page Presets (4 Types)">'
    + ['south-a5-royal', 'south-a5-express', 'south-a5-wide', 'south-a5-minimal'].map(id => '<option value="' + id + '" ' + (masterSelVal === id ? 'selected' : '') + '>' + esc(PDF_LAYOUTS[id].name) + '</option>').join('')
    + '</optgroup>'
    + '<optgroup label="Standard A4 / A5 &amp; POS Sales Rolls">'
    + ['classic', 'detailed', 'modern', 'compact-a5-p', 'compact-a5-l', 'thermal-80', 'thermal-58'].map(id => '<option value="' + id + '" ' + (masterSelVal === id ? 'selected' : '') + '>' + esc(PDF_LAYOUTS[id].name) + '</option>').join('')
    + '</optgroup>'
    + '<optgroup label="POS Quotation 80mm / 58mm (Options A · B · C · D)">'
    + ['standard', 'plus1', 'plus2', 'modalView'].map(pid => {
        const sp = window.GL_EST80_SIZE_PRESETS?.[pid] || { name: pid };
        return '<option value="est:' + pid + '" ' + (masterSelVal === 'est:' + pid ? 'selected' : '') + '>🧾 ' + esc(sp.name) + ' · 80mm POS</option>';
      }).join('')
    + '<option value="est:58" ' + (masterSelVal === 'est:58' ? 'selected' : '') + '>🧾 Quotation Option A · 58mm Mini Roll</option>'
    + '</optgroup>'
    + (savedBillPresets.length
        ? '<optgroup label="Custom Saved Shop Presets">' + savedBillPresets.map(p => '<option value="custom:' + esc(p.name) + '">⭐ ' + esc(p.name) + '</option>').join('') + '</optgroup>'
        : '')
    + '</select></label></div>';
  const hasLogo = !!b.logoDataUrl;
  const hasBanner = !!b.headerBannerDataUrl;
  const hasCustomQr = !!b.customQrDataUrl;
  const bdSampleRef = window._glBdSampleRef || null;
  const hasBdRef = !!(bdSampleRef && bdSampleRef.dataUrl);
  const bdRefMode = bdSampleRef?.mode || 'side';
  const bdRefOpacity = Math.max(15, Math.min(85, Number(bdSampleRef?.opacity) || 40));
  const billBodyHtml = '<div class="gl-td-grid is-bill-grid">'
    + '<div class="gl-bd-left-controls">'
    + '<div class="gl-td-card"><h4>1. Document Type, Preset Dropdown &amp; Paper Size</h4>'
    + masterDropdownHtml
    + '<div class="gl-td-pills" data-bd-group="docType" style="margin-bottom:5px">'
    + '<button type="button" data-doc="estimate" data-est-preset="standard" class="gl-td-pill ' + (isEstDoc && (b.estSizePreset || 'plus2') === 'standard' ? 'is-on' : '') + '" onclick="glBillDesignerSelectEstPreset(\'standard\')">🧾 Quotation Option A</button>'
    + '<button type="button" data-doc="estimate" data-est-preset="plus1" class="gl-td-pill ' + (isEstDoc && (b.estSizePreset || 'plus2') === 'plus1' ? 'is-on' : '') + '" onclick="glBillDesignerSelectEstPreset(\'plus1\')">🧾 Quotation Option B (+1)</button>'
    + '<button type="button" data-doc="estimate" data-est-preset="plus2" class="gl-td-pill ' + (isEstDoc && (b.estSizePreset || 'plus2') === 'plus2' ? 'is-on' : '') + '" onclick="glBillDesignerSelectEstPreset(\'plus2\')">🧾 Quotation Option C (+2)</button>'
    + '<button type="button" data-doc="estimate" data-est-preset="modalView" class="gl-td-pill ' + (isEstDoc && (b.estSizePreset || 'plus2') === 'modalView' ? 'is-on' : '') + '" onclick="glBillDesignerSelectEstPreset(\'modalView\')">🧾 Quotation Option D (Modal View)</button>'
    + '<button type="button" data-doc="bill" class="gl-td-pill ' + (!isEstDoc ? 'is-on' : '') + '" onclick="glBillDesignerSetDocType(\'bill\',this)">📄 Sales Bill (A4 / A5 / POS)</button>'
    + '</div>'
    + '<div class="gl-td-pills" data-bd-group="paperFormat" style="margin-bottom:6px">'
    + billFormats.map(([id, lbl]) => '<button type="button" data-pf="' + id + '" class="gl-td-pill ' + ((b.paperFormat || 'thermal-80') === id ? 'is-on' : '') + '" onclick="glBillDesignerPillPick(\'paperFormat\',\'' + id + '\',this,\'' + esc(lbl) + '\')">' + lbl + '</button>').join('')
    + '</div>'
    + '<div style="padding:6px 7px;border-radius:8px;border:1.5px solid #d4af37;background:linear-gradient(135deg,#fffdf5,#f2fbf6);margin-bottom:6px">'
    + '<div style="font-size:10px;font-weight:800;color:#0f4c32;margin-bottom:4px">🖨️ Quotation 80mm Presets (Click Option A / B / C / D to Print Instantly)</div>'
    + '<div class="gl-td-pills" style="gap:4px">'
    + ['standard', 'plus1', 'plus2', 'modalView'].map(pid => {
        const sp = window.GL_EST80_SIZE_PRESETS[pid];
        const act = (b.estSizePreset || 'plus2') === pid;
        return '<button type="button" data-est-preset="' + pid + '" class="gl-td-pill ' + (act ? 'is-on' : '') + '" style="min-height:25px;height:auto;padding:3px 8px;font-size:10.3px" onclick="glBillDesignerSelectEstPreset(\'' + pid + '\')" title="' + esc(sp.desc) + '">🖨️ ' + esc(sp.name) + '</button>';
      }).join('')
    + '</div></div>'
    + '<div class="gl-td-row">'
    + '<label class="gl-td-f"><span>Bill Font</span><select onchange="glBillDesignerUpdate(\'fontFamily\',this.value)">'
    + billFonts.map(([v, lbl]) => '<option value="' + esc(v) + '" ' + (b.fontFamily === v ? 'selected' : '') + '>' + esc(lbl) + '</option>').join('')
    + '</select></label>'
    + '<label class="gl-td-f"><span>Header Align</span><div class="gl-td-pills">'
    + [['left', '⬅ L'], ['center', '⬌ C'], ['right', '➡ R']].map(([v, lbl]) => '<button type="button" class="gl-td-pill ' + ((b.headerAlign || 'left') === v ? 'is-on' : '') + '" onclick="glBillDesignerPillPick(\'headerAlign\',\'' + v + '\',this)">' + lbl + '</button>').join('')
    + '</div></label>'
    + '</div>'
    + '<div class="gl-td-row-3">'
    + '<label class="gl-td-f"><span>Font (%)</span><div class="gl-td-nudge"><button type="button" onclick="glBillDesignerNudgeScale(\'fontScale\',-5,75,125)">−</button><input id="glBdFontNum" type="number" min="75" max="125" step="5" value="' + esc(b.fontScale || 100) + '" oninput="glBillDesignerUpdate(\'fontScale\',this.value)"><button type="button" onclick="glBillDesignerNudgeScale(\'fontScale\',5,75,125)">+</button></div></label>'
    + '<label class="gl-td-f"><span>Total (%)</span><div class="gl-td-nudge"><button type="button" onclick="glBillDesignerNudgeScale(\'totalScale\',-5,100,155)">−</button><input id="glBdTotNum" type="number" min="100" max="155" step="5" value="' + esc(b.totalScale || 115) + '" oninput="glBillDesignerUpdate(\'totalScale\',this.value)"><button type="button" onclick="glBillDesignerNudgeScale(\'totalScale\',5,100,155)">+</button></div></label>'
    + '<label class="gl-td-f"><span>Margin (mm)</span><div class="gl-td-nudge"><button type="button" onclick="glBillDesignerNudgeScale(\'pageMarginMm\',-1,0,20)">−</button><input id="glBdMargNum" type="number" min="0" max="20" step="1" value="' + esc(b.pageMarginMm ?? 6) + '" oninput="glBillDesignerUpdate(\'pageMarginMm\',this.value)"><button type="button" onclick="glBillDesignerNudgeScale(\'pageMarginMm\',1,0,20)">+</button></div></label>'
    + '</div>'
    + '<div class="gl-td-dark-bar">'
    + '<span style="font-size:10px;font-weight:800;color:#0f4c32;white-space:nowrap">🖋 Ink</span>'
    + '<button type="button" class="gl-td-pill" onclick="glBillDesignerNudgeScale(\'printDarkness\',-1,1,15)">−</button>'
    + '<input id="glBdDarkSlider" type="range" min="1" max="15" step="1" value="' + esc(b.printDarkness ?? 10) + '" style="flex:1;min-width:50px" oninput="glBillDesignerUpdate(\'printDarkness\',this.value)">'
    + '<button type="button" class="gl-td-pill" onclick="glBillDesignerNudgeScale(\'printDarkness\',1,1,15)">+</button>'
    + '<b id="glBdDarkLbl" style="font-size:9.8px;color:#0f4c32;white-space:nowrap">' + esc(glDarknessLabel(b.printDarkness ?? 10)) + '</b>'
    + '</div>'
    + '<div class="gl-td-row">'
    + '<label class="gl-td-f"><span>Table Borders</span><select onchange="glBillDesignerUpdate(\'tableStyle\',this.value)">'
    + [['grid', 'Full Table Grid'], ['horizontal', 'Horizontal Lines'], ['bold-rules', 'Bold Top/Bottom'], ['minimal', 'Clean Minimal']].map(([v, lbl]) => '<option value="' + v + '" ' + ((b.tableStyle || 'grid') === v ? 'selected' : '') + '>' + lbl + '</option>').join('')
    + '</select></label>'
    + '<label class="gl-td-f"><span>Page Break</span><select onchange="glBillDesignerUpdate(\'pageBreakMode\',this.value)">'
    + [['auto-clean', 'Auto Repeat Header'], ['fit-single', 'Fit Single Page'], ['continuous', 'Continuous Roll']].map(([v, lbl]) => '<option value="' + v + '" ' + ((b.pageBreakMode || 'auto-clean') === v ? 'selected' : '') + '>' + lbl + '</option>').join('')
    + '</select></label>'
    + '</div>'
    + '<div class="gl-td-inline-bar" style="margin-bottom:5px">'
    + '<div id="glBdColorSwatches" style="display:flex;gap:4px;align-items:center;flex-wrap:wrap"><span style="font-size:9.8px;font-weight:800;color:var(--muted,#5c6962)">Accent:</span>'
    + billColors.map(([hex, nm]) => '<button type="button" title="' + nm + '" data-hex="' + hex + '" onclick="glBillDesignerPickColor(\'' + hex + '\',this)" style="width:20px;height:20px;min-height:20px;padding:0;border-radius:50%;border:' + (b.accentColor === hex ? '2.5px solid #d4af37' : '1px solid #cbd5e1') + ';background:' + hex + ';cursor:pointer"></button>').join('')
    + '<input id="glBdColorPicker" type="color" value="' + esc(b.accentColor || '#0f4c32') + '" style="width:24px;height:22px;padding:0;border-radius:5px" oninput="glBillDesignerPickColor(this.value)">'
    + '</div>'
    + '</div>'
    + '<div class="gl-td-chk-grid">'
    + '<label class="gl-td-chk"><input type="checkbox" ' + (b.boldHeaders ? 'checked' : '') + ' onchange="glBillDesignerUpdate(\'boldHeaders\',this.checked)"><span>Bold Titles</span></label>'
    + '<label class="gl-td-chk"><input type="checkbox" ' + (b.topLine ? 'checked' : '') + ' onchange="glBillDesignerUpdate(\'topLine\',this.checked)"><span>Top Line</span></label>'
    + '<label class="gl-td-chk"><input type="checkbox" ' + (b.bottomLine ? 'checked' : '') + ' onchange="glBillDesignerUpdate(\'bottomLine\',this.checked)"><span>Bottom Line</span></label>'
    + '<label class="gl-td-chk"><input type="checkbox" ' + (b.showSignature ? 'checked' : '') + ' onchange="glBillDesignerUpdate(\'showSignature\',this.checked)"><span>Signature</span></label>'
    + '<label class="gl-td-chk"><input type="checkbox" id="glBdWrapChk" ' + (b.wrapText !== false ? 'checked' : '') + ' onchange="glBillDesignerUpdate(\'wrapText\',this.checked)"><span>↩ Wrap Text</span></label>'
    + '</div>'
    + '</div>'

    // CARD 1B: BRAND LOGO UPLOAD + DRAG, FULL HEADER ARTWORK UPLOAD + DRAG, CUSTOM QR & SAMPLE BILL PHOTO AUTO-MATCH!
    + '<div class="gl-td-card" style="border-color:#d4af37;background:linear-gradient(135deg,#fffdf6,#faf7ef)">'
    + '<h4>2. Logo, Header, UPI QR or Match Existing Bill Photo</h4>'
    + '<input type="file" id="glBdLogoFile" accept="image/*" hidden onchange="glBillDesignerUploadImage(this,\'logo\')">'
    + '<input type="file" id="glBdBannerFile" accept="image/*" hidden onchange="glBillDesignerUploadImage(this,\'banner\')">'
    + '<input type="file" id="glBdQrFile" accept="image/*" hidden onchange="glBillDesignerUploadImage(this,\'qr\')">'
    + '<input type="file" id="glBdSampleBillFile" accept="image/*" hidden onchange="glBillDesignerMatchFromPhoto(this)">'
    + '<div style="padding:5px 6px;border-radius:7px;border:1px solid #e2dac8;background:#fff;margin-bottom:5px">'
    + '<div class="gl-td-inline-bar" style="margin-bottom:4px">'
    + '<b style="font-size:10.3px;color:#0f4c32">🏷️ Option A · Shop Logo (Draggable)</b>'
    + '<div class="gl-td-pills">'
    + '<button type="button" class="gl-td-mini-brand" onclick="document.getElementById(\'glBdLogoFile\')?.click()">📤 ' + (hasLogo ? 'Change Logo' : 'Upload Logo') + '</button>'
    + (hasLogo ? '<button type="button" class="gl-td-pill" onclick="glBillDesignerResetAssetPos(\'logo\')" title="Reset logo position">↺ Pos</button><button type="button" class="gl-td-mini-danger" onclick="glBillDesignerClearImage(\'logo\')">✕</button>' : '')
    + '</div></div>'
    + (hasLogo
        ? '<div class="gl-td-zoom-row" style="margin-top:2px;padding:2px 5px">'
          + '<span style="font-size:9.6px;font-weight:800;white-space:nowrap">Logo W:</span>'
          + '<input id="glBdLogoWSlider" type="range" min="32" max="240" step="4" value="' + esc(b.logoWidthPx || 84) + '" style="flex:1;min-width:45px" oninput="glBillDesignerUpdate(\'logoWidthPx\',this.value);document.getElementById(\'glBdLogoWLbl\').textContent=this.value+\'px\'">'
          + '<b id="glBdLogoWLbl" style="font-size:9.8px;color:#0f4c32;min-width:34px;text-align:right">' + esc(b.logoWidthPx || 84) + 'px</b>'
          + '</div>'
        : '<div style="font-size:9.6px;color:#64748b">Upload PNG/JPG logo and drag it anywhere on the live bill preview →</div>')
    + '</div>'
    + '<div style="padding:5px 6px;border-radius:7px;border:1px solid #e2dac8;background:#fff;margin-bottom:5px">'
    + '<div class="gl-td-inline-bar" style="margin-bottom:4px">'
    + '<b style="font-size:10.3px;color:#92400e">🖼️ Option B · Full Header Banner / Letterhead</b>'
    + '<div class="gl-td-pills">'
    + '<button type="button" class="gl-td-mini-brand" style="border-color:#b45309;color:#92400e;background:#fffbeb" onclick="document.getElementById(\'glBdBannerFile\')?.click()">🖼️ ' + (hasBanner ? 'Change Header' : 'Upload Header') + '</button>'
    + (hasBanner ? '<button type="button" class="gl-td-pill" onclick="glBillDesignerResetAssetPos(\'banner\')" title="Reset header offset">↺ Pos</button><button type="button" class="gl-td-mini-danger" onclick="glBillDesignerClearImage(\'banner\')">✕</button>' : '')
    + '</div></div>'
    + (hasBanner
        ? '<div class="gl-td-zoom-row" style="margin-top:2px;padding:2px 5px">'
          + '<span style="font-size:9.6px;font-weight:800;white-space:nowrap">H:</span>'
          + '<input type="range" min="40" max="240" step="5" value="' + esc(b.headerBannerHeightPx || 115) + '" style="flex:1;min-width:36px" oninput="glBillDesignerUpdate(\'headerBannerHeightPx\',this.value);document.getElementById(\'glBdBanHLbl\').textContent=this.value+\'px\'">'
          + '<b id="glBdBanHLbl" style="font-size:9.6px;color:#0f4c32;min-width:32px">' + esc(b.headerBannerHeightPx || 115) + 'px</b>'
          + '<span style="font-size:9.6px;font-weight:800;white-space:nowrap">W:</span>'
          + '<input type="range" min="50" max="100" step="2" value="' + esc(b.headerBannerWidthPct || 100) + '" style="flex:1;min-width:36px" oninput="glBillDesignerUpdate(\'headerBannerWidthPct\',this.value);document.getElementById(\'glBdBanWLbl\').textContent=this.value+\'%\'">'
          + '<b id="glBdBanWLbl" style="font-size:9.6px;color:#0f4c32;min-width:28px">' + esc(b.headerBannerWidthPct || 100) + '%</b>'
          + '</div>'
          + '<label class="gl-td-chk" style="margin-top:4px"><input type="checkbox" ' + (b.hideTextHeaderWithBanner !== false ? 'checked' : '') + ' onchange="glBillDesignerUpdate(\'hideTextHeaderWithBanner\',this.checked)"><span>Use Full Header Banner Only (hide text Shop Name &amp; Address)</span></label>'
        : '<div style="font-size:9.6px;color:#64748b">Have a pre-designed total header image? Upload it here to fill the entire bill top!</div>')
    + '</div>'
    + '<div style="padding:5px 6px;border-radius:7px;border:1px solid #e2dac8;background:#fff;margin-bottom:5px">'
    + '<div class="gl-td-inline-bar" style="margin-bottom:3px">'
    + '<b style="font-size:10.3px;color:#0f4c32">📲 Option D · UPI QR Image / Pre-Printed Paper</b>'
    + '<div class="gl-td-pills">'
    + '<button type="button" class="gl-td-mini-brand" onclick="document.getElementById(\'glBdQrFile\')?.click()">📤 ' + (hasCustomQr ? 'Change QR' : 'Upload QR Img') + '</button>'
    + (hasCustomQr ? '<button type="button" class="gl-td-mini-danger" onclick="glBillDesignerClearImage(\'qr\')">✕</button>' : '')
    + '</div></div>'
    + '<div class="gl-td-row" style="margin-bottom:4px">'
    + '<label class="gl-td-f"><span>UPI ID (Auto QR if no img)</span><input type="text" placeholder="shop@okaxis" value="' + esc(b.upiId || '') + '" oninput="glBillDesignerUpdate(\'upiId\',this.value)"></label>'
    + '<label class="gl-td-f"><span>Pre-Print Top Gap (mm)</span><div class="gl-td-nudge"><button type="button" onclick="glBillDesignerNudgeScale(\'prePrintedTopMm\',-2,10,75)">−</button><input id="glBdPreGapNum" type="number" min="10" max="75" step="2" value="' + esc(b.prePrintedTopMm ?? 38) + '" oninput="glBillDesignerUpdate(\'prePrintedTopMm\',this.value)"><button type="button" onclick="glBillDesignerNudgeScale(\'prePrintedTopMm\',2,10,75)">+</button></div></label>'
    + '</div>'
    + '<div style="margin-top:2px">'
    + '<div style="font-size:9.6px;font-weight:800;color:#0f4c32;margin-bottom:3px">🎨 QR Code Design Style (10 Types · Live Preview &amp; Print)</div>'
    + '<div class="gl-td-pills" data-bd-group="qrStyle" style="gap:3px;flex-wrap:wrap">'
    + [
        ['square', '▪ Classic'], ['rounded', '▢ Curved'], ['dots', '● Dots'], ['classy', '❖ Leaf'],
        ['diamond', '◆ Diamond'], ['star', '✦ Jewel'], ['bars-v', '║ V-Bars'], ['bars-h', '═ H-Bars'],
        ['framed', '▣ Framed'], ['micro-dots', '◉ Pearl']
      ].map(([v, lbl]) => '<button type="button" class="gl-td-pill ' + ((b.qrStyle || 'square') === v ? 'is-on' : '') + '" onclick="glBillDesignerPillPick(\'qrStyle\',\'' + v + '\',this)">' + lbl + '</button>').join('')
    + '</div></div></div>'
    + '<div style="padding:5px 6px;border-radius:7px;border:1.5px solid #0f4c32;background:linear-gradient(135deg,#f1fbf6,#ffffff)">'
    + '<div class="gl-td-inline-bar" style="margin-bottom:4px">'
    + '<b style="font-size:10.3px;color:#0f4c32">📸 Option C · Match Existing Bill Photo</b>'
    + '<div class="gl-td-pills" style="gap:3px">'
    + '<button type="button" class="gl-td-mini-brand" onclick="document.getElementById(\'glBdSampleBillFile\')?.click()">📸 ' + (hasBdRef ? 'Change Bill Photo' : 'Upload Bill Photo') + '</button>'
    + (hasBdRef ? '<button type="button" class="gl-td-mini-danger" onclick="glBillDesignerClearSampleRef()" title="Clear sample bill photo">✕</button>' : '')
    + '</div></div>'
    + (hasBdRef
        ? '<div style="font-size:9.6px;font-weight:750;color:#0f4c32;margin-bottom:4px">✨ ' + esc(bdSampleRef.summary || 'Auto-matched bill template') + '</div>'
          + '<div class="gl-td-pills" style="gap:3px;margin-bottom:3px">'
          + '<button type="button" class="gl-td-pill ' + (bdRefMode === 'side' ? 'is-on' : '') + '" onclick="glBillDesignerSetRefMode(\'side\')">◫ Side-by-Side</button>'
          + '<button type="button" class="gl-td-pill ' + (bdRefMode === 'overlay' ? 'is-on' : '') + '" onclick="glBillDesignerSetRefMode(\'overlay\')">👻 Trace Overlay</button>'
          + '<button type="button" class="gl-td-pill ' + (bdRefMode === 'off' ? 'is-on' : '') + '" onclick="glBillDesignerSetRefMode(\'off\')">🙈 Hide Ref</button>'
          + '<button type="button" class="gl-td-pill" style="border-color:#b45309;color:#92400e" onclick="glBillDesignerCropSampleHeader()" title="Crop top letterhead from your uploaded bill photo as the Header Banner!">✂️ Crop Header</button>'
          + '</div>'
          + (bdRefMode === 'overlay'
              ? '<div class="gl-td-zoom-row" style="padding:2px 5px"><span style="font-size:9.4px;font-weight:800;white-space:nowrap">Trace Opacity:</span><input type="range" min="15" max="85" step="5" value="' + bdRefOpacity + '" style="flex:1;min-width:45px" oninput="glBillDesignerSetRefOpacity(this.value)"><b id="glBdRefOpLbl" style="font-size:9.6px;color:#0f4c32">' + bdRefOpacity + '%</b></div>'
              : '')
        : '<div style="font-size:9.6px;color:#475569">Snap or upload a photo of your existing printed bill — auto-detects A4 / A5 / 80mm, table borders, header alignment &amp; brand color in Live Preview!</div>')
    + '</div>'
    + '</div>'

    + '<div class="gl-td-card"><h4>3. Bill Columns, South India Sections &amp; Header Fields</h4>'
    + '<div class="gl-td-chk-grid">'
    + [
        ['showRateStrip', 'Board Rate Strip'], ['showPanState', 'PAN & State Code'], ['showHallmark', 'Hallmark Fee HMK'],
        ['showHsnSummary', 'HSN Tax Summary'], ['showChitSummary', 'Chit Deduction Box'], ['showAmountWords', 'Amount in Words'],
        ['prePrintedHeader', 'Pre-Printed Header'], ['showGrossLess', 'Gross / Less Wt'], ['showNetWeight', 'Net Weight'],
        ['showWastage', 'Wastage (VA)'], ['showWastageAmount', 'Wastage Amt'], ['showVa', 'Value Added (VA)'],
        ['showMaking', 'Making Charge'], ['showRate', 'Metal Rate /g'], ['showHuid', 'HUID Code'],
        ['showModel', 'Model / Design'], ['showStones', 'Stone Details'], ['showOtherCharges', 'Other Charges'],
        ['showExchange', 'Old Exchange'], ['showBankQR', 'Bank & UPI QR'], ['showEstCustomerName', 'Customer Name'],
        ['showEstCustomerPhone', 'Customer Phone'], ['showTerms', 'Footer Terms']
      ].map(([k, lbl]) => {
        const isChk = (k === 'showModel' || k === 'prePrintedHeader') ? !!b[k] : b[k] !== false;
        return '<label class="gl-td-chk"><input type="checkbox" ' + (isChk ? 'checked' : '') + ' onchange="glBillDesignerUpdate(\'' + k + '\',this.checked)"><span>' + lbl + '</span></label>';
      }).join('')
    + '</div>'
    + '<label class="gl-td-chk" style="margin-top:6px;background:rgba(15,76,50,.06);border-color:#0f4c32;padding:4px 7px"><input type="checkbox" id="glBdRespectProdFlags" ' + (b.respectProductPrintFlags !== false ? 'checked' : '') + ' onchange="glBillDesignerUpdate(\'respectProductPrintFlags\',this.checked)"><span style="font-size:10.3px;font-weight:750">🔒 Respect Product Advanced Print-Hide Flags (Per-Item Wt / MC / Wastage / Other / VA / Rate)</span></label>'
    + '<div class="gl-td-row" style="margin-top:6px;margin-bottom:4px">'
    + '<label class="gl-td-f"><span>Shop Name</span><input type="text" value="' + esc(b.shopName || '') + '" oninput="glBillDesignerUpdate(\'shopName\',this.value)"></label>'
    + '<label class="gl-td-f"><span>Header Tagline</span><input type="text" placeholder="e.g. 916 BIS Hallmarked" value="' + esc(b.headerText || '') + '" oninput="glBillDesignerUpdate(\'headerText\',this.value)"></label>'
    + '</div>'
    + '<div class="gl-td-row" style="margin-bottom:0">'
    + '<label class="gl-td-f"><span>Shop PAN</span><input type="text" maxlength="10" placeholder="ABCDE1234F" value="' + esc(b.shopPan || '') + '" oninput="glBillDesignerUpdate(\'shopPan\',this.value.toUpperCase())"></label>'
    + '<label class="gl-td-f"><span>State &amp; Code</span><input type="text" placeholder="33 - Tamil Nadu" value="' + esc(b.shopStateCode || '33 - Tamil Nadu') + '" oninput="glBillDesignerUpdate(\'shopStateCode\',this.value)"></label>'
    + '</div>'
    + '<label class="gl-td-f" style="margin-top:5px"><span>Footer Terms / Declaration</span><input type="text" value="' + esc(b.footerText || '') + '" oninput="glBillDesignerUpdate(\'footerText\',this.value)"></label>'
    + '</div>'
    + '</div>'
    + '<div class="gl-td-sticky gl-bd-live-stage-col">'
    + '<div class="gl-td-card" style="padding:7px 8px">'
    + '<div class="gl-td-inline-bar" style="margin-bottom:5px">'
    + '<h4 id="glBdPreviewTitle" style="margin:0">' + (isEstDoc ? 'Live Quotation (Option A) Preview' : ('Live ' + esc((billFormats.find(x => x[0] === b.paperFormat) || ['', 'A4'])[1]) + ' True-Paper Preview')) + '</h4>'
    + '<div class="gl-td-pills" style="gap:3px">'
    + '<span id="glBdDimBadge" style="font-size:10px;font-weight:800;padding:2px 7px;border-radius:999px;background:#ecfdf5;border:1px solid #0f4c32;color:#0f4c32">A4 · 210 × 297 mm</span>'
    + '<button type="button" id="glBdZoomFitBtn" class="gl-td-pill ' + ((b.previewZoomMode || 'fit') !== '100' ? 'is-on' : '') + '" onclick="glBillDesignerSetZoomMode(\'fit\')" title="Scale full A4 / A5 paper sheet cleanly inside preview">📐 Fit Sheet</button>'
    + '<button type="button" id="glBdZoom100Btn" class="gl-td-pill ' + (b.previewZoomMode === '100' ? 'is-on' : '') + '" onclick="glBillDesignerSetZoomMode(\'100\')" title="Show 100% 1:1 physical A4 / A5 width">🔍 100%</button>'
    + '<button type="button" id="glBdDragModeBtn" class="gl-td-pill ' + (window._glBdDragBlocks !== false ? 'is-on' : '') + '" onclick="glBillDesignerToggleDragBlocks()" title="Drag Logo, Header & Sections directly on the preview">✋ Drag ON</button>'
    + '<button type="button" class="gl-td-pill" onclick="glBillDesignerResetAllOffsets()" title="Reset all dragged section offsets">↺ Reset Pos</button>'
    + '</div>'
    + '</div>'
    + '<div id="glBdLiveInspector" style="margin-bottom:6px;padding:5px 7px;border-radius:8px;background:#fffdf4;border:1px solid #d4af37;font-size:10.5px">'
    + '<div class="gl-td-inline-bar" style="margin-bottom:4px">'
    + '<b id="glBdSelSectionLbl" style="color:#0f4c32;font-size:10.3px">👆 Click or drag Logo / Header / Text below</b>'
    + '<span id="glBdActiveFontBadge" style="font-size:9.6px;font-weight:800;padding:1px 6px;border-radius:5px;background:#ecfdf5;color:#0f4c32;white-space:nowrap">Font: Arial</span>'
    + '<span id="glBdSelSizeInfo" style="font-size:9.8px;font-weight:800;color:#92400e"></span>'
    + '</div>'
    + '<div id="glBdPtBar" style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;padding:3px 5px;border-radius:6px;background:rgba(15,76,50,.06);border:1px solid rgba(15,76,50,.18)">'
    + '<span style="font-size:9.8px;font-weight:800;color:#0f4c32;white-space:nowrap">🔤 Font (pt):</span>'
    + '<button type="button" class="gl-td-pill" onclick="glBillDesignerNudgeSecPt(-0.5)">−</button>'
    + '<input id="glBdSecPtInput" data-gl-qr-attached="1" type="number" min="6" max="36" step="0.5" value="14" style="width:46px;min-height:21px;height:21px;padding:0 3px;border-radius:5px;border:1px solid #0f4c32;font-size:10.4px;font-weight:800;text-align:center" oninput="glBillDesignerSetSecPt(this.value)">'
    + '<button type="button" class="gl-td-pill" onclick="glBillDesignerNudgeSecPt(0.5)">+</button>'
    + '<button type="button" class="gl-td-pill" onclick="glBillDesignerResetSecPt()">↺ Auto</button>'
    + '<button type="button" id="glBdWrapPill" class="gl-td-pill ' + (b.wrapText !== false ? 'is-on' : '') + '" onclick="glBillDesignerUpdate(\'wrapText\',' + (b.wrapText === false ? 'true' : 'false') + ')">' + (b.wrapText !== false ? '↩ Wrap' : '━ 1-Line') + '</button>'
    + '<span id="glBdSecPtReadout" style="font-size:9.6px;font-weight:800;color:#0f4c32;margin-left:auto;white-space:nowrap">14.0 pt</span>'
    + '</div>'
    + '<div id="glBdSelControls" class="gl-td-pills" style="margin-top:4px"></div>'
    + '</div>'
    + '<div id="glBillDesignerPreview" class="gl-td-preview-box gl-bd-paper-stage" style="align-items:center;padding:10px;background:#e5e7eb"></div>'
    + '<div style="margin-top:6px;display:flex;gap:5px;flex-wrap:wrap;align-items:center">'
    + '<input id="glBdPresetName" type="text" placeholder="Preset name (e.g. Festival A4 / Counter A5)" style="flex:1;min-height:27px;height:27px;padding:2px 7px;border-radius:6px;border:1px solid var(--line,#d6cfc0);font-size:11px">'
    + '<button type="button" onclick="glBillDesignerSaveNamed()" style="min-height:27px;height:27px;padding:0 9px;font-size:10.8px;font-weight:750;border-radius:6px">💾 Save Preset</button>'
    + '</div>'
    + '<div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:5px">'
    + ['standard', 'plus1', 'plus2', 'modalView'].map(pid => {
        const sp = window.GL_EST80_SIZE_PRESETS[pid];
        const act = (b.estSizePreset || 'plus2') === pid;
        return '<button type="button" data-est-preset="' + pid + '" class="gl-td-pill ' + (act ? 'is-on' : '') + '" style="border-radius:999px;padding:2px 9px;min-height:23px;font-size:10.2px" onclick="glBillDesignerSelectEstPreset(\'' + pid + '\')" title="Click to activate & print ' + esc(sp.name) + '">🖨️ ' + esc(sp.name) + '</button>';
      }).join('')
    + (savedBillPresets.length
        ? savedBillPresets.map(p => '<span style="display:inline-flex;align-items:center;gap:3px;padding:1.5px 6px;border-radius:999px;border:1px solid #0f4c32;background:#ecfdf5;font-size:10.2px;font-weight:750"><button type="button" style="border:0;background:transparent;font-size:10.2px;font-weight:750;color:#0f4c32;cursor:pointer" onclick="glLoadNamedTemplatePreset(\'' + esc(p.name).replace(/'/g, "\\'") + '\');glOpenPrintFormatDesigner(\'bill\')">📄 ' + esc(p.name) + '</button></span>').join('')
        : '')
    + '</div>'
    + '</div>'
    + '</div>'
    + '</div>'
    + '<div class="gl-td-acts">'
    + '<button type="button" onclick="document.getElementById(\'glTagDesignerModal\')?.remove();window.rgaOpenSetting&&rgaOpenSetting(\'PDF Templates\',\'Print & PDF Templates\')">⚙ Full Print &amp; PDF Settings</button>'
    + '<button type="button" onclick="glBillDesignerTestPrint()">🧪 Test Print 1 Sample</button>'
    + '<button type="button" class="primary" onclick="glBillDesignerSaveCloud()">☁️ Save A4 / A5 / POS Format Permanently</button>'
    + '</div>';

  return { tab, tagBodyHtml, billBodyHtml };
};

window.glBuildPrintFormatDesignerPageHtml = function () {
  const { tab, tagBodyHtml, billBodyHtml } = window.glBuildPrintFormatDesignerInnerParts();
  return '<div id="glFormatDesignerPageRoot" data-active-tab="' + tab + '" class="panel" style="padding:0;overflow:hidden;max-width:100%;box-sizing:border-box;--paper:#f7f5ef;--white:#ffffff;--erp-soft:#f1ede2;--ink:#13251c;--muted:#5c6962;--line:#d8d0c0;--green:#0f4c32;--erp-accent:#0f4c32;background:#ffffff;color:#13251c">'
    + '<style>'
    + '#glFormatDesignerPageRoot,#glFormatDesignerPageRoot *:not(.gl-pdf):not(.gl-pdf *):not(.gl-est-optA-paper *){box-sizing:border-box;font-family:Inter,"Segoe UI",system-ui,-apple-system,sans-serif;-webkit-font-smoothing:antialiased;text-rendering:geometricPrecision}'
    + '#glFormatDesignerPageRoot{font-size:11px;line-height:1.24}'
    + '.gl-td-top-bar{display:flex;align-items:center;justify-content:space-between;gap:5px;flex-wrap:wrap;padding:5px 8px;background:#f6f2e8;border-bottom:1px solid #ddd4c3;border-radius:11px 11px 0 0;position:sticky;top:0;z-index:20}'
    + 'html[data-theme="dark"] .gl-td-top-bar{background:#121c17;border-color:#2b3b33}'
    + '.gl-td-tabs{display:flex;gap:4px;flex-wrap:wrap}'
    + '.gl-td-tab{min-height:27px;height:27px;padding:0 9px;border-radius:7px;border:1.5px solid #d6cfc0;background:#fff;color:#13251c;font-size:11px;font-weight:800;cursor:pointer;white-space:nowrap}'
    + '.gl-td-tab.is-on{background:linear-gradient(135deg,#0f3d28,#196846);color:#fff;border-color:#d4af37;box-shadow:0 2px 6px rgba(15,61,40,.2)}'
    + 'html[data-theme="dark"] .gl-td-tab{background:#19251f;color:#e5f0ea;border-color:#33443b}'
    + '#glTdScrollBody{padding:6px 8px;overflow:hidden;max-width:100%}'
    + '.gl-td-grid{display:grid;grid-template-columns:minmax(0,.98fr) minmax(0,1.02fr);gap:8px;align-items:start;max-width:100%}'
    + '.gl-td-grid.is-bill-grid{grid-template-columns:minmax(270px,330px) minmax(0,1fr);gap:9px}'
    + '.gl-td-grid > *{min-width:0;max-width:100%}'
    + '@media(max-width:680px){.gl-td-grid,.gl-td-grid.is-bill-grid{display:flex;flex-direction:column-reverse;gap:6px}.gl-td-sticky{position:static!important}}'
    + '.gl-td-sticky{position:sticky;top:44px;min-width:0;max-width:100%}'
    + '.gl-td-subtabs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:3px;margin-bottom:5px}'
    + '.gl-td-subtab{min-height:24px;height:24px;padding:0 3px;border-radius:6px;border:1px solid #d6cfc0;background:#fff;color:#13251c;font-size:10px;font-weight:800;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
    + '.gl-td-subtab.is-on{background:#0f4c32;color:#fff!important;border-color:#0f4c32}'
    + 'html[data-theme="dark"] .gl-td-subtab{background:#131f19;color:#dce8e0;border-color:#2f4038}'
    + 'html[data-theme="dark"] .gl-td-subtab.is-on{background:#10b981;color:#052e16!important;border-color:#10b981}'
    + '.gl-td-card{padding:6px 8px;border-radius:8px;border:1px solid #ddd4c3;background:#faf8f3;margin-bottom:6px;max-width:100%;overflow:hidden}'
    + 'html[data-theme="dark"] .gl-td-card{background:#141e19;border-color:#2d3d35}'
    + '.gl-td-card h4{margin:0 0 4px;font-size:11px;font-weight:800;color:#0f4c32;letter-spacing:.1px}'
    + 'html[data-theme="dark"] .gl-td-card h4{color:#86efac}'
    + '.gl-td-inline-bar{display:flex;align-items:center;justify-content:space-between;gap:4px;flex-wrap:wrap;min-width:0;max-width:100%}'
    + '.gl-td-row{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;margin-bottom:4px;align-items:end}'
    + '.gl-td-row-3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;margin-bottom:4px;align-items:end}'
    + '@media(max-width:500px){.gl-td-row,.gl-td-row-3{grid-template-columns:1fr 1fr}}'
    + '.gl-td-f{display:flex;flex-direction:column;gap:1.5px;font-size:9.6px;font-weight:750;color:#5c6962;min-width:0;max-width:100%}'
    + '.gl-td-f > span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.15}'
    + '.gl-td-f input:not([type="range"]):not([type="color"]),.gl-td-f select{min-height:24px;height:24px;padding:1px 5px;border-radius:6px;border:1px solid #d6cfc0;background:#fff;color:#13251c;font-size:10.6px;width:100%;min-width:0;max-width:100%;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important}'
    + 'html[data-theme="dark"] .gl-td-f input:not([type="range"]):not([type="color"]),html[data-theme="dark"] .gl-td-f select{background:#0f1814;color:#eef5f0;border-color:#34463d}'
    + '.gl-td-nudge{display:flex;gap:1px;align-items:center;min-width:0;max-width:100%}.gl-td-nudge button{min-height:24px;height:24px;width:17px;padding:0;border-radius:5px;font-weight:800;font-size:10.5px;flex:0 0 17px;border:1px solid #d6cfc0;background:#fff;color:#13251c;cursor:pointer}.gl-td-nudge input{flex:1 1 0;min-width:22px;width:0;text-align:center;padding:1px 2px!important;font-variant-numeric:tabular-nums}.gl-td-nudge input[type="number"]::-webkit-outer-spin-button,.gl-td-nudge input[type="number"]::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}.gl-td-nudge input[type="number"]{-moz-appearance:textfield}'
    + '.gl-td-pills{display:flex;flex-wrap:wrap;gap:2.5px;min-width:0;max-width:100%}'
    + '.gl-td-pill{min-height:21px;height:21px;padding:0 5.5px;border-radius:5px;border:1px solid #d6cfc0;background:#fff;color:#13251c;font-size:9.8px;font-weight:750;cursor:pointer;white-space:nowrap;line-height:1;display:inline-flex;align-items:center;justify-content:center;gap:2px}'
    + '.gl-td-pill:active{transform:scale(.96)}'
    + '.gl-td-pill.is-on{background:#0f4c32;color:#fff!important;border-color:#0f4c32}'
    + '.gl-td-pill.is-multi{background:#fef3c7;color:#92400e!important;border-color:#d97706}'
    + 'html[data-theme="dark"] .gl-td-pill{background:#101a15;color:#dce8e0;border-color:#34463d}'
    + 'html[data-theme="dark"] .gl-td-pill.is-on{background:#10b981;color:#052e16!important;border-color:#10b981}'
    + '.gl-td-dark-bar{display:flex;align-items:center;gap:3px;margin-bottom:4px;padding:3px 5px;border-radius:6px;background:rgba(15,76,50,.06);border:1px solid #ddd4c3;flex-wrap:wrap}'
    + '.gl-td-inspector{margin-top:4px;padding:4px 6px;border-radius:7px;background:#fffdf4;border:1px solid #d4af37;max-width:100%;overflow:hidden}'
    + 'html[data-theme="dark"] .gl-td-inspector{background:#18211b;border-color:#b08b32}'
    + '.gl-td-flex-row{display:flex;align-items:center;gap:3px;margin-bottom:3px;min-width:0;max-width:100%}'
    + '.gl-td-flex-row > select{flex:1 1 0!important;min-width:0!important;width:0!important;max-width:100%!important;min-height:22px!important;height:22px!important;padding:0 5px!important;border-radius:5px!important;border:1px solid #d6cfc0!important;font-size:10px!important;overflow:hidden;text-overflow:ellipsis}'
    + '.gl-td-mini-danger{min-height:22px;height:22px;padding:0 6px;font-size:9.8px;border-radius:5px;border:1px solid #fca5a5;background:#fef2f2;color:#b91c1c;font-weight:800;cursor:pointer;white-space:nowrap;flex:0 0 auto}'
    + '.gl-td-mini-brand{min-height:22px;height:22px;padding:0 6px;font-size:9.8px;border-radius:5px;border:1px solid #0f4c32;background:#ecfdf5;color:#0f4c32;font-weight:800;cursor:pointer;white-space:nowrap;flex:0 0 auto}'
    + '.gl-td-xy-row{display:flex;align-items:center;gap:2.5px;margin-bottom:3px;min-width:0;max-width:100%;flex-wrap:wrap}'
    + '.gl-td-xy-row > label{display:inline-flex;align-items:center;gap:1.5px;font-size:9.2px;font-weight:800;color:#5c6962;flex:0 0 auto;margin:0}'
    + '.gl-td-xy-row > label > input{width:34px!important;min-height:20px!important;height:20px!important;padding:0 2px!important;border-radius:4px!important;border:1px solid #d6cfc0!important;font-size:9.6px!important;text-align:center}'
    + '.gl-td-zoom-row{display:flex;align-items:center;gap:3px;margin-top:3px;padding:3px 5px;border-radius:6px;background:#fff;border:1px solid #ddd4c3;min-width:0;max-width:100%}'
    + 'html[data-theme="dark"] .gl-td-zoom-row{background:#0f1814;border-color:#2d3d35}'
    + '.gl-td-chk-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:3px}'
    + '.gl-td-chk{display:flex;align-items:center;gap:4px;padding:3px 5px;border-radius:6px;border:1px solid #ddd4c3;background:#fff;font-size:10px;font-weight:650;cursor:pointer;min-width:0;max-width:100%}'
    + '.gl-td-chk.is-editing{border-color:#d4af37!important;background:#fffbeb!important;box-shadow:0 0 0 1.5px rgba(212,175,55,.28)}'
    + 'html[data-theme="dark"] .gl-td-chk.is-editing{background:#212c1c!important;border-color:#eab308!important}'
    + '.gl-td-chk input{margin:0;width:12px;height:12px;min-height:12px;padding:0;accent-color:#0f4c32;flex:0 0 auto}'
    + 'html[data-theme="dark"] .gl-td-chk{background:#0f1814;border-color:#2d3d35;color:#e6f0ea}'
    + '.gl-td-preview-box{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;padding:5px;border-radius:8px;border:1.5px dashed #b88728;background:#f5f2ea;min-height:68px;max-height:245px;text-align:center;overflow:auto}'
    + 'html[data-theme="dark"] .gl-td-preview-box{background:#101915;border-color:#d4af37}'
    + '#glTagDesignerCanvas{max-width:none;height:auto;background:#fff;border:1.5px solid #1e293b;border-radius:4px;box-shadow:0 3px 10px rgba(0,0,0,.12);image-rendering:auto;user-select:none;-webkit-user-select:none}'
    + '#glTdEdgeSpaceBar{margin-top:3px;padding:2px 4px;border-radius:6px;background:#f8fafc;border:1px solid #cbd5e1;display:flex;align-items:center;gap:2.5px;flex-wrap:nowrap;overflow-x:auto;font-size:9.3px;font-weight:800;color:#0f4c32}'
    + 'html[data-theme="dark"] #glTdEdgeSpaceBar{background:#0f1814;border-color:#2d3d35;color:#e6f0ea}'
    + '.gl-td-edge-in{display:inline-flex;align-items:center;gap:1px;background:#fff;border:1px solid #cbd5e1;border-radius:4px;padding:1px 2px;margin:0;cursor:text;flex:0 0 auto}'
    + 'html[data-theme="dark"] .gl-td-edge-in{background:#16221c;border-color:#2d3d35}'
    + '.gl-td-edge-in input{width:26px!important;min-width:26px!important;min-height:17px!important;height:17px!important;border:0!important;background:transparent!important;padding:0!important;font-size:9.4px!important;font-weight:800!important;text-align:center;color:#0f4c32!important}'
    + '.gl-td-edge-in input::-webkit-inner-spin-button,.gl-td-edge-in input::-webkit-outer-spin-button{-webkit-appearance:none;margin:0}'
    + '.gl-td-edge-bal{display:inline-flex;align-items:center;gap:2px;min-height:18px!important;height:18px!important;min-width:0!important;width:auto!important;padding:0 5px!important;border-radius:4px!important;border:1px solid #0f4c32!important;background:#ecfdf5!important;color:#0f4c32!important;font-size:9.2px!important;font-weight:800!important;cursor:pointer;white-space:nowrap;margin-left:auto;flex:0 0 auto}'
    + 'html[data-theme="dark"] .gl-td-edge-bal{background:#133726!important;color:#a7f3d0!important}'
    + 'html[data-theme="dark"] .gl-td-edge-in input{color:#a7f3d0!important}'
    + '#glBillDesignerPreview{max-height:78dvh!important;min-height:260px;overflow:auto!important;justify-content:flex-start!important;text-align:left!important}'
    + '#glBillDesignerPreview .gl-est-optA-paper .gl-pdf,#glBillDesignerPreview .gl-est-optA-paper .gl-pdf-thermal,#glBillDesignerPreview .gl-est-optA-paper .pdf-thermal-ticket{width:100%!important;max-width:100%!important;margin:0 auto!important;padding:0!important;border:0!important;box-shadow:none!important;background:#fff!important}'
    + '#glBillDesignerPreview .gl-est-optA-paper .thermal-col-lbl,#glBillDesignerPreview .gl-est-optA-paper .thermal-col-val{font-size:11.5px!important;font-weight:600!important;letter-spacing:-0.45px!important}'
    + '#glBillDesignerPreview .gl-est-optA-paper .thermal-col-sub{font-size:10px!important;font-weight:600!important}'
    + '#glBillDesignerPreview .gl-est-optA-paper .thermal-item-amt-bottom,#glBillDesignerPreview .gl-est-optA-paper .thermal-row .thermal-right,#glBillDesignerPreview .gl-est-optA-paper .thermal-item-main .thermal-right,#glBillDesignerPreview .gl-est-optA-paper .thermal-total-highlight{font-size:12.8px!important;font-weight:600!important}'
    + '#glBillDesignerPreview .gl-est-optA-paper .thermal-row,#glBillDesignerPreview .gl-est-optA-paper .thermal-item-main,#glBillDesignerPreview .gl-est-optA-paper .thermal-rate-row,#glBillDesignerPreview .gl-est-optA-paper .thermal-rate-row span,#glBillDesignerPreview .gl-est-optA-paper .thermal-doc-title{font-size:12px!important;font-weight:600!important}'
    + '#glBillDesignerPreview .gl-bd-sheet-wrap{position:relative;margin:0 auto;flex:0 0 auto}'
    + '#glBillDesignerPreview .gl-bd-sheet{background:#ffffff;box-shadow:0 8px 28px rgba(15,23,42,.18);border:1px solid #cbd5e1;border-radius:3px;box-sizing:border-box!important;position:relative;user-select:none;-webkit-user-select:none}'
    + '#glBillDesignerPreview [data-bd-drag],#glBillDesignerPreview [data-bd-drag-sec]{touch-action:none}'
    + '#glBillDesignerPreview.is-drag-on [data-bd-drag]:hover,#glBillDesignerPreview.is-drag-on [data-bd-drag-sec]:hover{outline:1.5px dashed #d97706;outline-offset:2px;cursor:grab}'
    + '.gl-td-acts{display:flex;flex-wrap:wrap;gap:5px;justify-content:flex-end;margin-top:6px;padding-top:6px;border-top:1px solid #e2dacb}'
    + '.gl-td-acts button{min-height:28px;height:28px;padding:0 10px;font-size:10.8px;font-weight:750;border-radius:7px}'
    + 'body.gl-fd-wide-mode #glSetRail{display:none!important}'
    + '</style>'
    + '<div class="gl-td-top-bar">'
    + '<div id="glTdTabBar" class="gl-td-tabs">'
    + '<button type="button" data-tab="tag" class="gl-td-tab ' + (tab === 'tag' ? 'is-on' : '') + '" onclick="glSwitchFormatDesignerTab(\'tag\')">🏷️ Tag / Barcode Designer</button>'
    + '<button type="button" data-tab="bill" class="gl-td-tab ' + (tab === 'bill' ? 'is-on' : '') + '" onclick="glSwitchFormatDesignerTab(\'bill\')">📄 A4 / A5 / POS Bill Designer</button>'
    + '</div>'
    + '<div id="glTdTopSaveBar" style="display:flex;gap:5px;flex-wrap:wrap;align-items:center">'
    + '<input type="search" id="glTdQuickSearch" placeholder="🔍 Search…" oninput="glTagDesignerFilterTab(this.value)" style="width:128px;min-height:28px;height:28px;padding:2px 7px;border-radius:7px;border:1px solid var(--line,#d6cfc0);background:var(--white,#fff);font-size:11px">'
    + '<button type="button" onclick="glTagDesignerToggleWide()" title="Toggle Wide Studio View" style="min-height:28px;height:28px;padding:0 8px;font-size:11px;font-weight:750;border-radius:7px">⤢ Wide</button>'
    + (tab === 'tag'
        ? '<button type="button" onclick="glTagDesignerTestOne()" style="min-height:28px;height:28px;padding:0 9px;font-size:11px;font-weight:750;border-radius:7px">🧪 Test</button>'
          + '<button type="button" class="primary" onclick="glTagDesignerSaveCloud()" style="min-height:28px;height:28px;padding:0 11px;font-size:11.2px;font-weight:800;border-radius:7px">☁️ Save Format</button>'
        : '<button type="button" onclick="glBillDesignerTestPrint()" style="min-height:28px;height:28px;padding:0 9px;font-size:11px;font-weight:750;border-radius:7px">🧪 Test</button>'
          + '<button type="button" class="primary" onclick="glBillDesignerSaveCloud()" style="min-height:28px;height:28px;padding:0 11px;font-size:11.2px;font-weight:800;border-radius:7px">☁️ Save Bill</button>')
    + '</div>'
    + '</div>'
    + '<div id="glTdScrollBody">' + (tab === 'bill' ? billBodyHtml : tagBodyHtml) + '</div>'
    + '</div>';
};

window.glInitPrintFormatDesignerPage = function () {
  const tab = window._glFormatDesignerTab || 'tag';
  if (tab === 'bill') window.glBillDesignerRenderPreview();
  else window.glTagDesignerRenderPreview();
  if (!window.__glTdKeyShortcutsBound) {
    window.__glTdKeyShortcutsBound = true;
    document.addEventListener('keydown', (ev) => {
      if (!document.getElementById('glFormatDesignerPageRoot')) return;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z' && !ev.shiftKey) { ev.preventDefault(); window.glTagDesignerUndo?.(); }
      else if ((ev.ctrlKey || ev.metaKey) && (ev.key.toLowerCase() === 'y' || (ev.key.toLowerCase() === 'z' && ev.shiftKey))) { ev.preventDefault(); window.glTagDesignerRedo?.(); }
      else if (ev.key === 'Delete' || ev.key === 'Backspace') {
        if (window._glTagDesignerDraft?.freeLayout) { ev.preventDefault(); window.glTagDesignerRemoveSelected?.(); }
      } else if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(ev.key)) {
        if (document.getElementById('glTagDesignerCanvas') && typeof window.glTagDesignerMoveEl === 'function') {
          ev.preventDefault();
          const step = ev.shiftKey ? 1.0 : 0.5;
          if (ev.key === 'ArrowLeft') window.glTagDesignerMoveEl(-step, 0);
          else if (ev.key === 'ArrowRight') window.glTagDesignerMoveEl(step, 0);
          else if (ev.key === 'ArrowUp') window.glTagDesignerMoveEl(0, -step);
          else window.glTagDesignerMoveEl(0, step);
        }
      }
    });
  }
};

window.glSwitchFormatDesignerTab = function (nextTab) {
  window._glFormatDesignerTab = nextTab === 'bill' ? 'bill' : 'tag';
  window.glRenderPrintFormatDesignerModal();
};

window.glRenderPrintFormatDesignerModal = function () {
  const root = document.getElementById('glFormatDesignerPageRoot');
  const { tab, tagBodyHtml, billBodyHtml } = window.glBuildPrintFormatDesignerInnerParts();
  if (root) {
    const prevTab = root.dataset.activeTab || 'tag';
    const prevWinY = prevTab === tab ? (window.scrollY || 0) : 0;
    root.dataset.activeTab = tab;
    root.querySelectorAll('#glTdTabBar .gl-td-tab').forEach(btn => btn.classList.toggle('is-on', btn.dataset.tab === tab));
    const topSave = document.getElementById('glTdTopSaveBar');
    if (topSave) {
      topSave.innerHTML = '<input type="search" id="glTdQuickSearch" placeholder="🔍 Search…" oninput="glTagDesignerFilterTab(this.value)" style="width:128px;min-height:28px;height:28px;padding:2px 7px;border-radius:7px;border:1px solid var(--line,#d6cfc0);background:var(--white,#fff);font-size:11px">'
        + '<button type="button" onclick="glTagDesignerToggleWide()" title="Toggle Wide Studio View" style="min-height:28px;height:28px;padding:0 8px;font-size:11px;font-weight:750;border-radius:7px">⤢ Wide</button>'
        + (tab === 'tag'
            ? '<button type="button" onclick="glTagDesignerTestOne()" style="min-height:28px;height:28px;padding:0 9px;font-size:11px;font-weight:750;border-radius:7px">🧪 Test</button>'
              + '<button type="button" class="primary" onclick="glTagDesignerSaveCloud()" style="min-height:28px;height:28px;padding:0 11px;font-size:11.2px;font-weight:800;border-radius:7px">☁️ Save Format</button>'
            : '<button type="button" onclick="glBillDesignerTestPrint()" style="min-height:28px;height:28px;padding:0 9px;font-size:11px;font-weight:750;border-radius:7px">🧪 Test</button>'
              + '<button type="button" class="primary" onclick="glBillDesignerSaveCloud()" style="min-height:28px;height:28px;padding:0 11px;font-size:11.2px;font-weight:800;border-radius:7px">☁️ Save Bill</button>');
    }
    const bodyEl = root.querySelector('#glTdScrollBody');
    if (bodyEl) bodyEl.innerHTML = tab === 'bill' ? billBodyHtml : tagBodyHtml;
    window.glInitPrintFormatDesignerPage();
    if (prevTab === tab) requestAnimationFrame(() => window.scrollTo?.(0, prevWinY));
    return;
  }
  if (typeof window.rgaOpenSetting === 'function') {
    window.rgaOpenSetting('Format Designer', 'Print & Label Format Designer');
  }
};

window.glTagDesignerPickPrinter = function (val) {
  if (!val) return;
  const [name, ch, port] = String(val).split('||');
  const sizeRoutes = window.glGetEffectiveSizeRoutes();
  Object.keys(sizeRoutes).forEach(sz => {
    if (sizeRoutes[sz]?.printerName === name) delete sizeRoutes[sz];
  });
  const normCh = ['usb', 'lan', 'wifi', 'bluetooth'].includes(ch) ? ch : 'bluetooth';
  const connLabel = normCh === 'bluetooth' ? 'Bluetooth' : normCh === 'lan' ? 'LAN / Ethernet' : normCh === 'wifi' ? 'Wi-Fi' : 'USB';
  sizeRoutes['Tag'] = {
    printerName: name,
    channel: normCh,
    connectionType: connLabel,
    port: port || '',
    docs: ['tag']
  };
  glPersistSizeRoutes(sizeRoutes, normCh);
  const d = window._glTagDesignerDraft || {};
  d.lockedPrinterName = name;
  d.lockedPrinterChannel = normCh;
  d.lockedPrinterPort = port || '';
  window._glTagDesignerDraft = d;
  const wrap = document.getElementById('glTdPrinterBarWrap');
  if (wrap) wrap.innerHTML = window.glBuildTagDesignerPrinterBarHtml();
  if (typeof say === 'function') say('✓ Connected "' + name + '" to Tag Label printing!');
};
window.glTagDesignerTogglePrinterLock = function (checked) {
  const d = window._glTagDesignerDraft || {};
  const sr = typeof window.glGetEffectiveSizeRoutes === 'function' ? window.glGetEffectiveSizeRoutes() : {};
  const tagR = sr['Tag'] || null;
  const btSt = window.goldleafDirectPrint?.bluetoothStatus?.() || {};
  if (checked) {
    const name = d.lockedPrinterName || tagR?.printerName || (btSt.connected ? btSt.name : '');
    if (!name) {
      const chk = document.getElementById('glTdLockPrinterChk');
      if (chk) chk.checked = false;
      if (typeof say === 'function') say('Select or pair a Bluetooth / USB printer above first before turning ON Exclusive Lock.', { forceModal: true, tone: 'warn', title: 'Select Printer First' });
      return;
    }
    d.lockToPrinter = true;
    d.lockedPrinterName = name;
    d.lockedPrinterChannel = d.lockedPrinterChannel || tagR?.channel || 'bluetooth';
    d.lockedPrinterPort = d.lockedPrinterPort || tagR?.port || '';
  } else {
    d.lockToPrinter = false;
  }
  window._glTagDesignerDraft = d;
  const wrap = document.getElementById('glTdPrinterBarWrap');
  if (wrap) wrap.innerHTML = window.glBuildTagDesignerPrinterBarHtml();
  if (typeof say === 'function') say(d.lockToPrinter ? ('🔒 Locked! Tag labels will print ONLY on "' + d.lockedPrinterName + '" in this format.') : 'Exclusive printer lock turned OFF.');
};
window.glTagDesignerScanBluetooth = async function () {
  await window.glScanAndPairBluetooth();
  const wrap = document.getElementById('glTdPrinterBarWrap');
  if (wrap) wrap.innerHTML = window.glBuildTagDesignerPrinterBarHtml();
};
window.glTagDesignerGetDisplayRowW = function (d) {
  const cols = [1, 2, 3].includes(Number(d?.columns)) ? Number(d.columns) : 1;
  const gap = cols > 1 ? Number(d?.columnGapMm ?? 2) : 0;
  const rotSlot = cols > 1 && !!d?.rotateEachTag90;
  const slotW = rotSlot ? Number(d?.heightMm || 25) : Number(d?.widthMm || 25);
  return cols > 1 ? Number((slotW * cols + gap * (cols - 1)).toFixed(1)) : Number(d?.widthMm || 50);
};
window.glTagDesignerSyncDimInputs = function (d, skipId) {
  const cols = [1, 2, 3].includes(Number(d?.columns)) ? Number(d.columns) : 1;
  const rotSlot = cols > 1 && !!d?.rotateEachTag90;
  const slotW = rotSlot ? Number(d?.heightMm || 25) : Number(d?.widthMm || 25);
  const wEl = document.getElementById('glTdW');
  if (wEl && skipId !== 'glTdW' && document.activeElement !== wEl) wEl.value = d.widthMm;
  const hEl = document.getElementById('glTdH');
  if (hEl && skipId !== 'glTdH' && document.activeElement !== hEl) hEl.value = d.heightMm;
  const rEl = document.getElementById('glTdRollW');
  if (rEl && skipId !== 'glTdRollW' && document.activeElement !== rEl) rEl.value = d.rollWidthMm || 58;
  const wl = document.getElementById('glTdWLbl');
  if (wl) wl.textContent = cols > 1 ? 'Each Tag W (mm)' : 'Tag Width (mm)';
  const hl = document.getElementById('glTdHLbl');
  if (hl) hl.textContent = 'Tag Height (mm)';
  const trWrap = document.getElementById('glTdTotalRowWrap');
  if (trWrap) trWrap.style.display = cols > 1 ? 'flex' : 'none';
  const trEl = document.getElementById('glTdTotalRowW');
  if (trEl && skipId !== 'glTdTotalRowW' && document.activeElement !== trEl) trEl.value = window.glTagDesignerGetDisplayRowW(d);
  const sh = document.getElementById('glTdSplitHint');
  if (sh) sh.textContent = rotSlot ? ('÷ ' + cols + ' = ' + slotW + 'w×' + d.widthMm + 'h') : ('÷ ' + cols + ' = ' + slotW + 'mm');
  const rb = document.getElementById('glTdRotSlotBtn');
  if (rb) rb.classList.toggle('is-on', rotSlot);
  document.querySelectorAll('[data-pill-group="rollWidthMm"] .gl-td-pill').forEach(b => b.classList.toggle('is-on', Number(b.dataset.rw) === Math.round(Number(d.rollWidthMm || 58))));
};
window.glTagDesignerSetRotation = function (deg) {
  const d = window._glTagDesignerDraft || {};
  const next = [0, 90, 180, 270].includes(Number(deg)) ? Number(deg) : 0;
  window.glTagDesignerPushHistory();
  d.rotation = next;
  window._glTagDesignerDraft = d;
  document.querySelectorAll('[data-pill-group="rotation"] .gl-td-pill').forEach(b => b.classList.toggle('is-on', Number(b.dataset.rot) === next));
  const cBtn = document.getElementById('glTdRotCycleBtn');
  if (cBtn) {
    cBtn.textContent = '↻ ' + next + '°';
    cBtn.classList.toggle('is-on', next !== 0);
  }
  window.glTagDesignerRenderPreview();
};
window.glTagDesignerCycleRotation = function () {
  const d = window._glTagDesignerDraft || {};
  const cur = [0, 90, 180, 270].includes(Number(d.rotation)) ? Number(d.rotation) : 0;
  const next = (cur + 90) % 360;
  window.glTagDesignerSetRotation(next);
};
window.glTagDesignerToggleSlotRotate = function (btnEl) {
  const d = window._glTagDesignerDraft || {};
  if ((Number(d.columns) || 1) <= 1) return;
  d.rotateEachTag90 = !d.rotateEachTag90;
  d.preset = (Number(d.columns) === 2 && Math.abs(Number(d.widthMm) - 50) < 0.2 && Number(d.heightMm) === 25 && d.rotateEachTag90) ? '50x25_2up_58' : 'custom';
  d.savedProfileName = '';
  window._glTagDesignerDraft = d;
  if (btnEl) btnEl.classList.toggle('is-on', !!d.rotateEachTag90);
  const pEl = document.getElementById('glTdPreset'); if (pEl) pEl.value = d.preset;
  window.glTagDesignerSyncDimInputs(d);
  window.glTagDesignerRenderPreview();
};
window.glTagDesignerSetRowWidth = function (rowVal) {
  const d = window._glTagDesignerDraft || {};
  const cols = [1, 2, 3].includes(Number(d.columns)) ? Number(d.columns) : 1;
  const gap = cols > 1 ? Number(d.columnGapMm ?? 2) : 0;
  const rotSlot = cols > 1 && !!d.rotateEachTag90;
  const prevPortrait = Number(d.heightMm || 25) > Number(d.widthMm || 50) * 1.15;
  const totalW = Math.max(15, Math.min(110, Number(rowVal) || 50));
  const eachSlot = cols > 1
    ? Math.max(12, Math.min(100, Math.round(((totalW - gap * (cols - 1)) / cols) * 10) / 10))
    : Math.max(12, Math.min(100, totalW));
  if (rotSlot) d.heightMm = eachSlot;
  else d.widthMm = eachSlot;
  const nextPortrait = Number(d.heightMm || 25) > Number(d.widthMm || 50) * 1.15;
  if (d.freeLayout && prevPortrait !== nextPortrait) {
    d.freeLayout = false;
    d.elementLayout = {};
  }
  d.preset = 'custom';
  d.savedProfileName = '';
  window._glTagDesignerDraft = d;
  const pEl = document.getElementById('glTdPreset'); if (pEl) pEl.value = 'custom';
  window.glTagDesignerSyncDimInputs(d, 'glTdTotalRowW');
  window.glTagDesignerSyncFieldCheckboxes();
  window.glTagDesignerRenderPreview();
};
window.glTagDesignerSwapWH = function () {
  const d = window._glTagDesignerDraft || {};
  const curW = Number(d.widthMm) || 50;
  const curH = Number(d.heightMm) || 25;
  // Always swap EACH tag's exact width <-> height (e.g. 50x25 <-> 25x50 on both 1/Row and 2/Row!)
  d.widthMm = Math.max(12, Math.min(100, curH));
  d.heightMm = Math.max(10, Math.min(100, curW));
  d.rotateEachTag90 = false;
  d.freeLayout = false;
  d.elementLayout = {};
  d.preset = 'custom';
  d.savedProfileName = '';
  window._glTagDesignerDraft = d;
  const pEl = document.getElementById('glTdPreset'); if (pEl) pEl.value = 'custom';
  window.glTagDesignerSyncDimInputs(d);
  window.glTagDesignerSyncFieldCheckboxes();
  window.glTagDesignerRenderPreview();
};
window.glTagDesignerNudgeRowW = function (delta) {
  const d = window._glTagDesignerDraft || {};
  const curRow = window.glTagDesignerGetDisplayRowW(d);
  const nextRow = Math.max(20, Math.min(110, Number((curRow + delta).toFixed(1))));
  const trEl = document.getElementById('glTdTotalRowW'); if (trEl) trEl.value = nextRow;
  window.glTagDesignerSetRowWidth(nextRow);
};
window.glTagDesignerSetCols = function (n, btnEl) {
  const d = window._glTagDesignerDraft || {};
  const prevCols = [1, 2, 3].includes(Number(d.columns)) ? Number(d.columns) : 1;
  const nextCols = [1, 2, 3].includes(Number(n)) ? Number(n) : 1;
  const rollW = Number(d.rollWidthMm || 58);
  const ml = Number(d.marginLeftMm ?? 0);
  const mr = Number(d.marginRightMm ?? 0);
  const prevW = Number(d.widthMm) || 50;
  const prevH = Number(d.heightMm) || 25;
  const prevPortrait = prevH > prevW * 1.15;
  const prevGap = prevCols > 1 ? Number(d.columnGapMm ?? 2) : 0;
  const nextGap = nextCols > 1 ? Number(d.columnGapMm ?? 2) : 0;
  const maxAvail = Math.max(15, rollW - ml - mr);

  if (prevCols !== nextCols) {
    if (nextCols === 1) {
      // Switching 2/Row or 3/Row -> 1/Row ALWAYS preserves ONE exact single tag (e.g. 50x25 sideways 2-up -> 50x25 single, 25x50 2-up -> 25x50 single)!
      d.rotateEachTag90 = false;
      d.widthMm = Math.max(12, Math.min(100, prevW));
      d.heightMm = Math.max(10, Math.min(100, prevH));
    } else if (prevCols === 1) {
      // Switching 1/Row -> 2/Row or 3/Row:
      // 1) If `nextCols` upright tags fit inside the roll (e.g. 25x50 on 58mm -> 52<=58, or 50x25 on 104mm -> 102<=104), KEEP upright exact size!
      // 2) Else if rotating each wide tag 90° sideways fits inside the roll (e.g. 50x25 on 58mm -> 2×25+2=52<=58!), turn ON rotateEachTag90 so BOTH 50×25 tags fit cleanly side-by-side inside 58mm!
      // 3) Else evenly split `prevW` across `nextCols`.
      const fitUpright = (prevW * nextCols + nextGap * (nextCols - 1)) <= maxAvail + 0.1;
      const fitSideways = (prevW > prevH * 1.15) && ((prevH * nextCols + nextGap * (nextCols - 1)) <= maxAvail + 0.1);
      if (fitUpright) {
        d.rotateEachTag90 = false;
        d.widthMm = Math.max(12, Math.min(100, prevW));
      } else if (fitSideways) {
        d.rotateEachTag90 = true;
        d.widthMm = Math.max(12, Math.min(100, prevW));
      } else {
        d.rotateEachTag90 = false;
        d.widthMm = Math.max(12, Math.min(100, Math.round(((prevW - nextGap * (nextCols - 1)) / nextCols) * 10) / 10));
      }
      d.heightMm = Math.max(10, Math.min(100, prevH));
    } else {
      // Switching 2/Row <-> 3/Row: keep the same Total Row Width and re-divide evenly
      const prevSlotW = d.rotateEachTag90 ? prevH : prevW;
      const rowSpan = prevSlotW * prevCols + prevGap * (prevCols - 1);
      d.rotateEachTag90 = false;
      d.widthMm = Math.max(12, Math.min(100, Math.round(((rowSpan - nextGap * (nextCols - 1)) / nextCols) * 10) / 10));
      d.heightMm = Math.max(10, Math.min(100, prevH));
    }
    const nextPortrait = Number(d.heightMm || 25) > Number(d.widthMm || 50) * 1.15;
    if (d.freeLayout && prevPortrait !== nextPortrait) {
      d.freeLayout = false;
      d.elementLayout = {};
    }
    d.preset = (nextCols === 2 && Math.abs(d.widthMm - 50) < 0.2 && d.heightMm === 25 && d.rotateEachTag90) ? '50x25_2up_58'
      : (nextCols === 2 && Math.abs(d.widthMm - 25) < 0.2 && d.heightMm === 50 && !d.rotateEachTag90) ? '25x50_2up'
      : (nextCols === 2 && Math.abs(d.widthMm - 25) < 0.2 && d.heightMm === 15) ? '25x15_2up'
      : (nextCols === 2 && Math.abs(d.widthMm - 50) < 0.2 && d.heightMm === 25 && !d.rotateEachTag90) ? '50x25_2up'
      : (nextCols === 1 && Math.abs(d.widthMm - 50) < 0.2 && d.heightMm === 25) ? '50x25'
      : (nextCols === 1 && Math.abs(d.widthMm - 25) < 0.2 && d.heightMm === 50) ? '25x50'
      : 'custom';
    d.savedProfileName = '';
  }
  d.columns = nextCols;
  if (d.columns > 1 && d.codeType === 'none') d.codeType = 'qr';
  window._glTagDesignerDraft = d;
  document.querySelectorAll('[data-pill-group="columns"] .gl-td-pill').forEach(b => b.classList.toggle('is-on', Number(b.dataset.cols) === d.columns));
  window.glTagDesignerSyncDimInputs(d);
  const pEl = document.getElementById('glTdPreset'); if (pEl) pEl.value = d.preset || 'custom';
  const sfWrap = document.getElementById('glTdSingleFillWrap'); if (sfWrap) sfWrap.style.display = d.columns > 1 ? 'block' : 'none';
  const sfLbl = document.getElementById('glTdSingleFillLbl'); if (sfLbl) sfLbl.textContent = 'Single tag fills ' + d.columns + ' copies side-by-side';
  window.glTagDesignerSyncFieldCheckboxes();
  window.glTagDesignerRenderPreview();
};
window.glTagDesignerSetRollWidth = function (rw) {
  const d = window._glTagDesignerDraft || {};
  d.rollWidthMm = Math.max(20, Math.min(110, Number(rw) || 58));
  window._glTagDesignerDraft = d;
  window.glTagDesignerSyncDimInputs(d);
  window.glTagDesignerRenderPreview();
};
window.glTagPrintableHeadMm = function (rollW, draftOverride) {
  const d = draftOverride || window._glTagDesignerDraft || {};
  const explicit = Number(d.headWidthMm || 0);
  if (explicit >= 32 && explicit <= 110) return explicit;
  const dev = window.goldleafDirectPrint?.getDevicePrinterPref?.() || {};
  const nm = (d.lockedPrinterChannel === 'bluetooth' && d.lockedPrinterName)
    ? d.lockedPrinterName
    : (d.lockedPrinterName || dev?.sizeRoutes?.Tag?.printerName || dev?.printerName || '');
  let proto = String(d.protocol || 'auto').toLowerCase();
  if (proto === 'auto' && typeof window.goldleafDirectPrint?.resolveBtProtocol === 'function') {
    proto = window.goldleafDirectPrint.resolveBtProtocol(nm, 'auto', true);
  }
  const isPortable2In = /xp-?p\d|pt-?\d|gp-?m|m110|m220|rpp\d|rpp-|bp02|srs58|spp-?r2|hm-?[at]2|zq1|zq2|p50|b21|mpt-?ii|mtp-?2|mini|pocket/i.test(String(nm || ''));
  const isLabelHead = (proto === 'tspl' || proto === 'zpl' || proto === 'cpcl') && !isPortable2In;
  const rw = Number(rollW || 58);
  if (rw <= 60) return isLabelHead ? 56 : 48;
  if (rw <= 82) return isLabelHead ? 80 : 72;
  return Math.min(104, rw);
};
window.glTagDesignerSetQrThickness = function (val, btnEl) {
  const d = window._glTagDesignerDraft || {};
  d.qrThickness = Math.max(-2, Math.min(2, Math.round(Number(val) || 0)));
  window._glTagDesignerDraft = d;
  if (btnEl && btnEl.parentElement) {
    btnEl.parentElement.querySelectorAll('.gl-td-pill').forEach(b => b.classList.toggle('is-on', b === btnEl));
  }
  window.glTagDesignerRenderPreview();
};
window.glTagDesignerSetQrStyle = function (val, btnEl) {
  const d = window._glTagDesignerDraft || {};
  d.qrStyle = ['square', 'rounded', 'dots', 'classy', 'diamond', 'star', 'bars-v', 'bars-h', 'framed', 'micro-dots'].includes(val) ? val : 'square';
  window._glTagDesignerDraft = d;
  document.querySelectorAll('[data-pill-group="qrStyle"] .gl-td-pill').forEach(b => {
    const oc = b.getAttribute('onclick') || '';
    b.classList.toggle('is-on', btnEl ? (b === btnEl) : oc.includes("'" + d.qrStyle + "'"));
  });
  window.glTagDesignerRenderPreview();
};
window.glTagDesignerFit100 = function () {
  const d = window._glTagDesignerDraft || {};
  window.glTagDesignerPushHistory();
  const cols = Math.max(1, Math.min(3, Number(d.columns) || 1));
  const rollW = Math.max(20, Math.min(110, Number(d.rollWidthMm) || 58));
  const headMm = window.glTagPrintableHeadMm(rollW);
  const gap = cols > 1 ? Math.max(0, Number(d.columnGapMm ?? 2)) : 0;
  // Zero wasted outer roll margins & offsets; keep user's physical W/H & multi-column gap pitch intact so stickers never drift off die-cut labels!
  d.marginLeftMm = 0;
  d.marginRightMm = 0;
  d.marginTopMm = 0;
  d.marginBottomMm = 0;
  d.offsetXMm = 0;
  d.offsetYMm = 0;
  d.contentScale = 100;
  d.fit100 = true;
  d.lineSpacing = 1.05;
  d.freeLayout = false;
  d.elementLayout = {};
  d.preset = 'custom';
  d.savedProfileName = '';
  window._glTagDesignerDraft = d;
  ['glTdML', 'glTdMR', 'glTdMT', 'glTdMB', 'glTdOx', 'glTdOy'].forEach(id => { const el = document.getElementById(id); if (el) el.value = 0; });
  const zSl = document.getElementById('glTdZoomSlider'); if (zSl) zSl.value = 100;
  const zVl = document.getElementById('glTdZoomVal'); if (zVl) zVl.textContent = '100%';
  const pEl = document.getElementById('glTdPreset'); if (pEl) pEl.value = 'custom';
  const fBtn = document.getElementById('glTdFit100Btn'); if (fBtn) fBtn.classList.add('is-on');
  window.glTagDesignerSyncDimInputs(d);
  window.glTagDesignerSyncFieldCheckboxes();
  window.glTagDesignerRenderPreview();
  const rowW = window.glTagDesignerGetDisplayRowW(d);
  if (typeof say === 'function') say('⚡ Fit 100% (1mm margin) applied: ' + rowW + '×' + (d.rotateEachTag90 && cols > 1 ? d.widthMm : d.heightMm) + 'mm (1:1 exact inside ' + headMm + 'mm print head).');
};
window.glTagDesignerFitHeadWidth = function () {
  const d = window._glTagDesignerDraft || {};
  const meta = window._glTagInteractiveMeta || {};
  const hc = meta.headClip;
  window.glTagDesignerPushHistory();
  if (!d.freeLayout || !hc) {
    window.glTagDesignerFit100();
    return;
  }
  const cols = Math.max(1, Math.min(3, Number(d.columns) || 1));
  const dotW = Math.max(40, Number(meta.dotW) || 200);
  const gapPx = Number(meta.gapPx) || 0;
  const singleW = Number(meta.singleW) || dotW;
  const boxes = meta.boxes || [];
  if (!boxes.length) { window.glTagDesignerFit100(); return; }
  // Max allowed rightmost pixel on Slot 0 so Slot (cols-1) stays cleanly inside physical thermal head width
  const pitchOffset = (cols - 1) * (singleW + gapPx);
  const maxAllowedRightInSlot0 = Math.max(40, (hc.headDots - 3) - pitchOffset);
  let curMinX = dotW, curMaxX = 0;
  boxes.forEach(b => { curMinX = Math.min(curMinX, b.x); curMaxX = Math.max(curMaxX, b.x + b.w); });
  const curSpan = Math.max(20, curMaxX - curMinX);
  const availSpan = Math.max(36, maxAllowedRightInSlot0 - 4);
  const scaleRatio = curSpan > availSpan ? Math.max(0.72, availSpan / curSpan) : 1;
  const rot = Number(cols > 1 ? meta.slotRot : (meta.slotRot || meta.rowRot)) || 0;
  d.elementLayout = d.elementLayout || {};
  if (rot === 0) {
    // Shift left up to safe 1.0mm edge (or compress mildly if span > head width)
    const targetLeft = Math.max(4, Math.min(curMinX, maxAllowedRightInSlot0 - Math.round(curSpan * scaleRatio)));
    boxes.forEach(b => {
      const entry = window.glTagDesignerEnsureElEntry(b.id);
      const newX = targetLeft + (b.x - curMinX) * scaleRatio;
      entry.x = Number(Math.max(0.5, Math.min(97, (newX / dotW) * 100)).toFixed(1));
      if (scaleRatio < 0.995) {
        entry.size = Math.max(50, Math.round((Number(entry.size) || 100) * scaleRatio));
        if (entry.fontPt) entry.fontPt = Math.max(3, Number((entry.fontPt * scaleRatio).toFixed(1)));
      }
    });
  } else {
    // Handles 90/180/270° rotated slot content proportionally across sticker width
    const overMm = Math.max(0.5, Number(hc.rightClipMm || 0) - Number(hc.leftClipMm || 0));
    boxes.forEach(b => {
      const entry = window.glTagDesignerEnsureElEntry(b.id);
      if (scaleRatio < 0.995) {
        entry.size = Math.max(50, Math.round((Number(entry.size) || 100) * scaleRatio));
        if (entry.fontPt) entry.fontPt = Math.max(3, Number((entry.fontPt * scaleRatio).toFixed(1)));
      }
    });
    if (d.offsetXMm && d.offsetXMm > 0) d.offsetXMm = 0;
    if (scaleRatio >= 0.995 && curMinX > 6) {
      window.glTagDesignerSetEdgeSpace('left', Math.max(0.5, Number(((curMinX - overMm * 8) / 8).toFixed(1))));
    }
  }
  window._glTagDesignerDraft = d;
  window.glTagDesignerRenderPreview();
  if (typeof say === 'function') say('⚡ Adjusted inside ' + hc.headMm + 'mm printhead — zero left/right clipping!');
};
window.glTagDesignerSetQrSize = function (val) {
  const d = window._glTagDesignerDraft || {};
  const pct = Math.max(50, Math.min(180, Math.round(Number(val) || 100)));
  d.codeScale = pct;
  if (d.freeLayout) {
    // Also scale ONLY the QR element directly in Free Drag mode!
    const entry = window.glTagDesignerEnsureElEntry('qr');
    entry.size = Math.max(50, Math.min(220, pct));
    window.glTagDesignerSetSelectedIds(['qr']);
  }
  window._glTagDesignerDraft = d;
  const s1 = document.getElementById('glTdCodeSzRange'); if (s1 && document.activeElement !== s1) s1.value = pct;
  const v1 = document.getElementById('glTdCodeSzVal'); if (v1) v1.textContent = pct + '%';
  const s2 = document.getElementById('glTdCodeScaleSlider'); if (s2 && document.activeElement !== s2) s2.value = pct;
  const l2 = document.getElementById('glTdCodeScaleLbl'); if (l2) l2.textContent = 'QR / Code (' + pct + '%)';
  window.glTagDesignerRenderPreview();
};
window.glTagDesignerNudgeQrSize = function (delta) {
  const d = window._glTagDesignerDraft || {};
  const cur = d.freeLayout && d.elementLayout?.qr?.size ? Number(d.elementLayout.qr.size) : Number(d.codeScale || 100);
  window.glTagDesignerSetQrSize(cur + delta);
};
window.glTagDesignerAutoFitRoll = function () {
  window.glTagDesignerFit100();
};
window.glTagDesignerPillSelect = function (key, val, btnEl) {
  const d = window._glTagDesignerDraft || {};
  d[key] = val;
  window._glTagDesignerDraft = d;
  if (btnEl && btnEl.parentElement) {
    btnEl.parentElement.querySelectorAll('.gl-td-pill').forEach(b => b.classList.toggle('is-on', b === btnEl));
  }
  window.glTagDesignerRenderPreview();
};
window.glTagDesignerPillToggle = function (key, btnEl) {
  const d = window._glTagDesignerDraft || {};
  d[key] = !d[key];
  window._glTagDesignerDraft = d;
  if (btnEl) btnEl.classList.toggle('is-on', !!d[key]);
  if (key === 'wrapText') {
    const b1 = document.getElementById('glTdWrapStyleBtn');
    const b2 = document.getElementById('glTdWrapQuickBtn');
    if (b1) { b1.classList.toggle('is-on', !!d.wrapText); b1.textContent = d.wrapText ? '↩ Wrap ON' : '━ 1-Line'; }
    if (b2) { b2.classList.toggle('is-on', !!d.wrapText); b2.textContent = d.wrapText ? '↩ Wrap' : '━ 1-Line'; }
  }
  window.glTagDesignerRenderPreview();
};
window.glTagDesignerNudge = function (key, delta, markCustom) {
  const d = window._glTagDesignerDraft || {};
  const prevPortrait = Number(d.heightMm || 25) > Number(d.widthMm || 50) * 1.15;
  const defMap = { contentScale: 100, widthMm: 50, heightMm: 25, rollWidthMm: 58, marginLeftMm: 0, marginRightMm: 0, marginTopMm: 0, marginBottomMm: 0, columnGapMm: 2, copiesPerTag: 1, darkness: 10, offsetXMm: 0, offsetYMm: 0 };
  const limMap = { contentScale: [60, 150], widthMm: [10, 100], heightMm: [10, 100], rollWidthMm: [20, 110], marginLeftMm: [0, 20], marginRightMm: [0, 20], marginTopMm: [0, 15], marginBottomMm: [0, 15], columnGapMm: [0, 15], copiesPerTag: [1, 10], darkness: [1, 15], offsetXMm: [-12, 12], offsetYMm: [-12, 12] };
  const cur = Number(d[key] ?? defMap[key] ?? 0);
  const [minV, maxV] = limMap[key] || [0, 100];
  const next = Number(Math.max(minV, Math.min(maxV, cur + delta)).toFixed(1));
  d[key] = (key === 'copiesPerTag' || key === 'darkness') ? Math.round(next) : next;
  if (key === 'widthMm' || key === 'heightMm') {
    const nextPortrait = Number(d.heightMm || 25) > Number(d.widthMm || 50) * 1.15;
    if (d.freeLayout && prevPortrait !== nextPortrait) {
      d.freeLayout = false;
      d.elementLayout = {};
      window.glTagDesignerSyncFieldCheckboxes();
    }
  }
  if (markCustom) {
    d.preset = 'custom';
    d.savedProfileName = '';
    const pEl = document.getElementById('glTdPreset'); if (pEl) pEl.value = 'custom';
  }
  window._glTagDesignerDraft = d;
  const idMap = { widthMm: 'glTdW', heightMm: 'glTdH', rollWidthMm: 'glTdRollW', marginLeftMm: 'glTdML', marginRightMm: 'glTdMR', marginTopMm: 'glTdMT', marginBottomMm: 'glTdMB', columnGapMm: 'glTdColGap', copiesPerTag: 'glTdCopies', darkness: 'glTdDark', offsetXMm: 'glTdOx', offsetYMm: 'glTdOy' };
  if (key === 'contentScale') {
    const sl = document.getElementById('glTdZoomSlider'); if (sl) sl.value = next;
    const vl = document.getElementById('glTdZoomVal'); if (vl) vl.textContent = next + '%';
  } else if (key === 'darkness') {
    const dk = document.getElementById('glTdDark'); if (dk) dk.value = d.darkness;
    const dsl = document.getElementById('glTdDarkSlider'); if (dsl) dsl.value = d.darkness;
    const dlbl = document.getElementById('glTdDarkLbl'); if (dlbl) dlbl.textContent = glDarknessLabel(d.darkness);
  } else if (idMap[key]) {
    const el = document.getElementById(idMap[key]); if (el) el.value = d[key];
  }
  if (['widthMm', 'heightMm', 'columnGapMm', 'rollWidthMm'].includes(key)) {
    window.glTagDesignerSyncDimInputs(d);
  }
  window.glTagDesignerRenderPreview();
};
window.glTagDesignerSetZoom = function (val) {
  const d = window._glTagDesignerDraft || {};
  d.contentScale = Number(val) || 100;
  window._glTagDesignerDraft = d;
  const sl = document.getElementById('glTdZoomSlider'); if (sl) sl.value = d.contentScale;
  const vl = document.getElementById('glTdZoomVal'); if (vl) vl.textContent = d.contentScale + '%';
  window.glTagDesignerRenderPreview();
};
window.glTagDesignerSwitchSubTab = function (subKey) {
  window._glTdSubTab = subKey || 'size';
  document.querySelectorAll('#glTdSubTabs .gl-td-subtab').forEach(b => b.classList.toggle('is-on', b.dataset.subtab === window._glTdSubTab));
  document.querySelectorAll('#glTdScrollBody .gl-td-subpanel').forEach(p => {
    p.style.display = (p.dataset.subpanel === window._glTdSubTab) ? '' : 'none';
    p.style.outline = '';
  });
};
window.glTagDesignerToggleWide = function () {
  document.body.classList.toggle('gl-fd-wide-mode');
  setTimeout(() => window.glTagDesignerRenderPreview?.(), 30);
};
window.glTagDesignerCycleBorder = function () {
  const d = window._glTagDesignerDraft || {};
  const seq = ['none', 'thin', 'thick', 'rounded'];
  const labels = { none: 'Border', thin: 'Thin Box', thick: 'Thick Box', rounded: 'Round Box' };
  const idx = seq.indexOf(d.borderStyle || 'none');
  const next = seq[(idx + 1) % seq.length];
  window.glTagDesignerPushHistory();
  d.borderStyle = next;
  window._glTagDesignerDraft = d;
  const btn = document.getElementById('glTdBorderPillBtn');
  if (btn) { btn.classList.toggle('is-on', next !== 'none'); btn.textContent = '⬜ ' + labels[next]; }
  const sel = document.getElementById('glTdBorderSel'); if (sel) sel.value = next;
  window.glTagDesignerRenderPreview();
};
window.glTagDesignerCycleViewZoom = function () {
  const seq = [1, 1.35, 1.75];
  const cur = Number(window._glTagPreviewZoom || 1);
  const idx = seq.findIndex(v => Math.abs(v - cur) < 0.05);
  window._glTagPreviewZoom = seq[(idx + 1) % seq.length];
  const btn = document.getElementById('glTdViewZoomBtn');
  if (btn) btn.textContent = '🔍 ' + window._glTagPreviewZoom + '×';
  window.glTagDesignerRenderPreview();
};
window.glTagDesignerToggleHeaderLine = function (btnEl) {
  const d = window._glTagDesignerDraft || {};
  window.glTagDesignerPushHistory();
  const isOn = (d.headerStyle || 'line') !== 'none';
  d.headerStyle = isOn ? 'none' : 'line';
  window._glTagDesignerDraft = d;
  const sel = document.getElementById('glTdHeaderStyleSel');
  if (sel) sel.value = d.headerStyle;
  const b = btnEl || document.getElementById('glTdHeaderLineBtn');
  if (b) b.classList.toggle('is-on', d.headerStyle !== 'none');
  window.glTagDesignerRenderPreview();
};
window.glTagDesignerFilterTab = function (query) {
  const q = String(query || '').trim().toLowerCase();
  const body = document.getElementById('glTdScrollBody');
  if (!body) return;
  const subPanels = body.querySelectorAll('.gl-td-subpanel');
  if (subPanels.length) {
    if (!q) {
      window.glTagDesignerSwitchSubTab(window._glTdSubTab || 'size');
      return;
    }
    subPanels.forEach(sp => {
      const hit = (sp.textContent || '').toLowerCase().includes(q);
      sp.style.display = hit ? '' : 'none';
      sp.style.outline = hit ? '2px solid #d4af37' : '';
    });
    return;
  }
  body.querySelectorAll('.gl-td-card').forEach(card => {
    if (card.closest('.gl-td-sticky')) return;
    if (!q) { card.style.display = ''; card.style.outline = ''; return; }
    const hit = (card.textContent || '').toLowerCase().includes(q);
    card.style.display = hit ? '' : 'none';
    card.style.outline = hit ? '2px solid #d4af37' : '';
  });
};
window.glTagDesignerBuildRowSamples = function (isPreview) {
  const d = window._glTagDesignerDraft || {};
  const cols = Math.max(1, Math.min(3, Number(d.columns) || 1));
  const liveDocs = typeof rcDocs === 'function' ? rcDocs('retail-tagging') : [];
  const curSample = window._glTagDesignerSample;
  const freshSample = (curSample && liveDocs.length)
    ? (liveDocs.find(st => st && ((curSample.id && st.id === curSample.id) || (curSample.tagCode && st.tagCode === curSample.tagCode))) || curSample)
    : curSample;
  const hasRealSample = !!freshSample;
  const base = Object.assign({}, freshSample || {
    tagCode: 'GL-1024', product: 'Gold Ring 916', printName: 'Gold Ring 916',
    metalType: 'Gold', purity: 91.6, grossWeight: 4.250, netWeight: 4.100, lessWeight: 0.150,
    wastage: 12, wastageMode: 'percent', makingRate: 450, pieces: 1, size: '16',
    huid: 'AB12CD', rate: 7850, totalAmount: 36800, tagDate: new Date().toISOString().slice(0, 10),
    counter: 'Counter 1', model: 'R-916'
  });
  const bumpCode = (code, i) => {
    const s = String(code || 'GL-1024');
    if (i === 0) return s;
    return /\d+$/.test(s) ? s.replace(/\d+$/, m => String(Number(m) + i).padStart(m.length, '0')) : (s + '-' + (i + 1));
  };
  // Always mirror the EXACT active sample product across all side-by-side columns so 1-Up, 2-Up & 3-Up stay 100% synced & straight!
  // Only synthetic fallback items get _isDummySample (real stock items render identical fields in BOTH Display Preview & Physical Print!).
  return Array.from({ length: cols }, (_, i) => {
    const item = Object.assign({}, base, { tagCode: bumpCode(base.tagCode, i) });
    if (!hasRealSample) item._isDummySample = true;
    else delete item._isDummySample;
    if (isPreview) item._isPreviewSample = true;
    else delete item._isPreviewSample;
    return item;
  });
};
window.glTagDesignerPickSample = function (idx) {
  const list = window._glTagDesignerStock || [];
  if (list[Number(idx)]) window._glTagDesignerSample = list[Number(idx)];
  window.glTagDesignerRenderPreview();
};
window._glTagInteractiveMeta = { boxes: [], autoSnapshot: {}, selectedId: 'shopName', selectedIds: ['shopName'], guides: [], showGrid: false, dotW: 400, dotH: 200, singleW: 400, singleH: 200, leftPx: 0, topPx: 0, gapPx: 16 };
window._glTdUndoStack = [];
window._glTdRedoStack = [];
window.glTagDesignerPushHistory = function () {
  const d = window._glTagDesignerDraft;
  if (!d) return;
  window._glTdUndoStack.push(JSON.stringify(d));
  if (window._glTdUndoStack.length > 35) window._glTdUndoStack.shift();
  window._glTdRedoStack = [];
};
window.glTagDesignerUndo = function () {
  if (!window._glTdUndoStack.length) return;
  window._glTdRedoStack.push(JSON.stringify(window._glTagDesignerDraft || {}));
  window._glTagDesignerDraft = JSON.parse(window._glTdUndoStack.pop());
  window.glTagDesignerSyncFieldCheckboxes();
  window.glTagDesignerRenderPreview();
};
window.glTagDesignerRedo = function () {
  if (!window._glTdRedoStack.length) return;
  window._glTdUndoStack.push(JSON.stringify(window._glTagDesignerDraft || {}));
  window._glTagDesignerDraft = JSON.parse(window._glTdRedoStack.pop());
  window.glTagDesignerSyncFieldCheckboxes();
  window.glTagDesignerRenderPreview();
};
window.glTagDesignerSyncFieldCheckboxes = function () {
  const d = window._glTagDesignerDraft || {};
  Object.keys(d.fields || {}).forEach(k => {
    const chk = document.getElementById('glTdChk_' + k);
    if (chk) chk.checked = !!d.fields[k];
  });
  const dragUnlocked = !!(d.freeLayout && window._glTagInteractiveMeta?.dragUnlocked !== false);
  const tBtn = document.getElementById('glTdFreeToggleBtn');
  if (tBtn) {
    tBtn.classList.toggle('is-on', dragUnlocked);
    tBtn.textContent = dragUnlocked ? '✋ Drag ON' : (d.freeLayout ? '🔒 Locked' : '✋ Free Drag');
  }
  const hlBtn = document.getElementById('glTdHeaderLineBtn');
  if (hlBtn) hlBtn.classList.toggle('is-on', (d.headerStyle || 'line') !== 'none');
};
window.glTagDesignerGetSelectedIds = function () {
  const meta = window._glTagInteractiveMeta;
  if (Array.isArray(meta.selectedIds) && meta.selectedIds.length) return meta.selectedIds.slice();
  return meta.selectedId ? [meta.selectedId] : ['shopName'];
};
window.glTagDesignerSetSelectedIds = function (ids) {
  const clean = [...new Set((ids || []).filter(Boolean))];
  window._glTagInteractiveMeta.selectedIds = clean;
  window._glTagInteractiveMeta.selectedId = clean[0] || '';
};
window.glTagDesignerToggleGrid = function (btnEl) {
  const meta = window._glTagInteractiveMeta;
  meta.showGrid = !meta.showGrid;
  if (btnEl) btnEl.classList.toggle('is-on', !!meta.showGrid);
  window.glTagDesignerRenderPreview();
};
window.glTagDesignerCaptureExactAutoToFree = function (d) {
  // PIXEL-EXACT SNAPSHOT: Copy the exact Auto-rendered x%, y%, basePx, refW, refH, bold, align & _headerLine — 0px shift!
  const snap = window._glTagInteractiveMeta?.autoSnapshot || {};
  const dp = window.goldleafDirectPrint;
  const prevSample = Object.assign({ _isPreviewSample: true }, window._glTagDesignerSample || {});
  const els = dp?.buildFreeElementList?.(prevSample, d) || [];
  const nextMap = {};
  els.forEach(e => {
    if (snap[e.id]) {
      nextMap[e.id] = Object.assign({}, snap[e.id]);
    } else {
      nextMap[e.id] = Object.assign({ refW: window._glTagInteractiveMeta?.dotW || 400, refH: window._glTagInteractiveMeta?.dotH || 200 }, e.def);
    }
  });
  if (snap._headerLine) nextMap._headerLine = Object.assign({}, snap._headerLine);
  d.elementLayout = nextMap;
};
window.glTagDesignerToggleFreeMode = function (btnEl) {
  const d = window._glTagDesignerDraft || {};
  const meta = window._glTagInteractiveMeta;
  window.glTagDesignerPushHistory();
  if (!d.freeLayout) {
    // Auto -> Free Drag: ALWAYS snapshot fresh exact current Auto preview so ZERO pixels jump!
    window.glTagDesignerRenderPreview();
    window.glTagDesignerCaptureExactAutoToFree(d);
    d.freeLayout = true;
    meta.dragUnlocked = true;
  } else if (meta.dragUnlocked === false) {
    // Locked custom layout -> Unlock Drag again (preserves ALL custom positions!)
    meta.dragUnlocked = true;
  } else {
    // Free Drag ON -> Lock Layout (KEEPS every custom position 100% intact for Grid/View inspection!)
    meta.dragUnlocked = false;
  }
  window._glTagDesignerDraft = d;
  const dragUnlocked = !!(d.freeLayout && meta.dragUnlocked !== false);
  const tBtn = btnEl || document.getElementById('glTdFreeToggleBtn');
  if (tBtn) {
    tBtn.classList.toggle('is-on', dragUnlocked);
    tBtn.textContent = dragUnlocked ? '✋ Drag ON' : (d.freeLayout ? '🔒 Locked' : '✋ Free Drag');
  }
  const can = document.getElementById('glTagDesignerCanvas');
  if (can) can.style.cursor = dragUnlocked ? 'grab' : 'pointer';
  window.glTagDesignerRenderPreview();
};
window.glTagDesignerApplyGlobalFont = function (fontVal) {
  if (!fontVal || fontVal === '__MIXED__') return;
  const d = window._glTagDesignerDraft || {};
  window.glTagDesignerPushHistory();
  d.fontFamily = String(fontVal || 'Arial, Helvetica, sans-serif');
  // Unify ALL fields into this single chosen font cleanly across Single, Double & Triple tags!
  if (d.elementLayout && typeof d.elementLayout === 'object') {
    Object.keys(d.elementLayout).forEach(k => {
      if (d.elementLayout[k]) delete d.elementLayout[k].fontFamily;
    });
  }
  window._glTagDesignerDraft = d;
  const gF = document.getElementById('glTdFontFam'); if (gF) gF.value = d.fontFamily;
  const elF = document.getElementById('glTdElFontSel'); if (elF) elF.value = d.fontFamily;
  window.glTagDesignerRenderPreview();
};
window.glTagDesignerSetElFont = function (fontVal) {
  if (!fontVal || fontVal === '__MIXED__') return;
  const d = window._glTagDesignerDraft || {};
  const ids = window.glTagDesignerGetSelectedIds();
  const allBoxes = window._glTagInteractiveMeta?.boxes || [];
  // If ALL active fields are selected (Select All), unify global font cleanly so Single/Double/Triple all update together!
  if (allBoxes.length && ids.length >= allBoxes.length) {
    window.glTagDesignerApplyGlobalFont(fontVal);
    return;
  }
  window.glTagDesignerPushHistory();
  ids.forEach(id => {
    const entry = window.glTagDesignerEnsureElEntry(id);
    entry.fontFamily = String(fontVal || '');
  });
  window.glTagDesignerRenderPreview();
};
window.glTagDesignerUnifyAllToActiveFont = function () {
  const elF = document.getElementById('glTdElFontSel');
  const d = window._glTagDesignerDraft || {};
  const selId = window._glTagInteractiveMeta?.selectedId;
  const pick = (elF && elF.value && elF.value !== '__MIXED__')
    ? elF.value
    : (d.elementLayout?.[selId]?.fontFamily || d.fontFamily || 'Arial, Helvetica, sans-serif');
  window.glTagDesignerApplyGlobalFont(pick);
};
window.glTagDesignerApplyPtToAll = function () {
  const ptIn = document.getElementById('glTdElFontPt');
  const ptVal = Math.max(3, Math.min(28, Math.round((Number(ptIn?.value) || 5.5) * 2) / 2));
  const d = window._glTagDesignerDraft || {};
  const dp = window.goldleafDirectPrint;
  window.glTagDesignerPushHistory();
  if (!d.freeLayout) {
    window.glTagDesignerRenderPreview();
    window.glTagDesignerCaptureExactAutoToFree(d);
    d.freeLayout = true;
    window.glTagDesignerSyncFieldCheckboxes();
  }
  const prevSample = Object.assign({ _isPreviewSample: true }, window._glTagDesignerSample || {});
  const els = (dp?.buildFreeElementList ? dp.buildFreeElementList(prevSample, d) : [])
    .filter(e => e && e.kind === 'text');
  const activeFont = (document.getElementById('glTdElFontSel')?.value && document.getElementById('glTdElFontSel').value !== '__MIXED__')
    ? document.getElementById('glTdElFontSel').value
    : (d.fontFamily || 'Arial, Helvetica, sans-serif');
  d.fontFamily = activeFont;
  d.fontScale = 100;
  d.headerFontScale = 100;
  els.forEach(el => {
    const entry = window.glTagDesignerEnsureElEntry(el.id);
    const basePx = Number(entry.basePx || window._glTagInteractiveMeta?.autoSnapshot?.[el.id]?.basePx || 14);
    entry.fontPt = ptVal;
    entry.fontFamily = activeFont;
    entry.size = Math.max(50, Math.min(220, Math.round(((window.glTagPtToDots ? window.glTagPtToDots(ptVal) : ptVal * 2.822) / Math.max(6, basePx)) * 100)));
  });
  window._glTagDesignerDraft = d;
  window.glTagDesignerRenderPreview();
  if (typeof say === 'function') say('Applied ' + ptVal.toFixed(1) + ' pt uniform font to all fields');
};
window.glTagDesignerEditField = function (fieldId) {
  const d = window._glTagDesignerDraft || {};
  window.glTagDesignerPushHistory();
  d.fields = Object.assign({}, d.fields || {});
  if (fieldId === 'qr' && d.codeType !== 'qr' && d.codeType !== 'both') {
    d.codeType = d.codeType === 'barcode' ? 'both' : 'qr';
    document.querySelectorAll('[data-pill-group="codeType"] .gl-td-pill').forEach(b => b.classList.toggle('is-on', b.dataset.ct === d.codeType));
  } else if (fieldId === 'barcode' && d.codeType !== 'barcode' && d.codeType !== 'both') {
    d.codeType = d.codeType === 'qr' ? 'both' : 'barcode';
    document.querySelectorAll('[data-pill-group="codeType"] .gl-td-pill').forEach(b => b.classList.toggle('is-on', b.dataset.ct === d.codeType));
  } else if (fieldId !== 'qr' && fieldId !== 'barcode') {
    d.fields[fieldId] = true;
    const chk = document.getElementById('glTdChk_' + fieldId);
    if (chk) chk.checked = true;
  }
  if (!d.freeLayout) {
    window.glTagDesignerRenderPreview();
    window.glTagDesignerCaptureExactAutoToFree(d);
    d.freeLayout = true;
    window.glTagDesignerSyncFieldCheckboxes();
  }
  window.glTagDesignerSetSelectedIds([fieldId]);
  window.glTagDesignerEnsureElEntry(fieldId);
  window.glTagDesignerRenderPreview();
};
window.glTagDesignerEnsureElEntry = function (id) {
  const d = window._glTagDesignerDraft || {};
  if (!d.freeLayout) {
    if (!d.elementLayout || !Object.keys(d.elementLayout).length) window.glTagDesignerCaptureExactAutoToFree(d);
    d.freeLayout = true;
    window.glTagDesignerSyncFieldCheckboxes();
  }
  d.elementLayout = d.elementLayout || {};
  if (!d.elementLayout[id]) {
    const snap = window._glTagInteractiveMeta?.autoSnapshot?.[id];
    if (snap) {
      d.elementLayout[id] = Object.assign({}, snap);
    } else {
      const prevSample = Object.assign({ _isPreviewSample: true }, window._glTagDesignerSample || {});
      const els = window.goldleafDirectPrint?.buildFreeElementList?.(prevSample, d) || [];
      const found = els.find(e => e.id === id);
      d.elementLayout[id] = Object.assign({ x: 5, y: 10, size: 100, align: 'left', refH: window._glTagInteractiveMeta?.dotH || 200 }, found ? found.def : {});
    }
  }
  return d.elementLayout[id];
};
window.glTagDesignerSelectEl = function (id) {
  const d = window._glTagDesignerDraft || {};
  if (!d.freeLayout) window.glTagDesignerToggleFreeMode(document.getElementById('glTdFreeToggleBtn'));
  window.glTagDesignerSetSelectedIds([id]);
  window.glTagDesignerRenderPreview();
};
window.glTagDesignerToggleMultiChip = function (id, ev) {
  const d = window._glTagDesignerDraft || {};
  const meta = window._glTagInteractiveMeta || {};
  if (!d.freeLayout) window.glTagDesignerToggleFreeMode(document.getElementById('glTdFreeToggleBtn'));
  const cur = window.glTagDesignerGetSelectedIds();
  const isMod = !!(ev && (ev.shiftKey || ev.ctrlKey || ev.metaKey));
  // On very first plain chip click (when only default placeholder was pre-selected automatically), start clean unless Shift/Ctrl is held!
  if (!isMod && !meta._userSelectedAny && cur.length === 1 && cur[0] !== id) {
    meta._userSelectedAny = true;
    window.glTagDesignerSetSelectedIds([id]);
    window.glTagDesignerRenderPreview();
    return;
  }
  meta._userSelectedAny = true;
  if (cur.includes(id) && cur.length > 1) {
    window.glTagDesignerSetSelectedIds(cur.filter(x => x !== id));
  } else if (!cur.includes(id)) {
    window.glTagDesignerSetSelectedIds([...cur, id]);
  } else {
    window.glTagDesignerSetSelectedIds([id]);
  }
  window.glTagDesignerRenderPreview();
};
window.glTagDesignerSelectAll = function () {
  const d = window._glTagDesignerDraft || {};
  if (!d.freeLayout) window.glTagDesignerToggleFreeMode(document.getElementById('glTdFreeToggleBtn'));
  const boxes = window._glTagInteractiveMeta?.boxes || [];
  if (boxes.length) window.glTagDesignerSetSelectedIds(boxes.map(b => b.id));
  window.glTagDesignerRenderPreview();
};
window.glTagDesignerRemoveSelected = function () {
  const d = window._glTagDesignerDraft || {};
  const ids = window.glTagDesignerGetSelectedIds();
  if (!ids.length) return;
  window.glTagDesignerPushHistory();
  d.fields = Object.assign({}, d.fields || {});
  ids.forEach(id => {
    if (id === 'qr') {
      d.codeType = d.codeType === 'both' ? 'barcode' : 'none';
    } else if (id === 'barcode') {
      d.codeType = d.codeType === 'both' ? 'qr' : 'none';
    } else if (id === 'footerText') {
      d.footerText = '';
    } else {
      d.fields[id] = false;
    }
    if (d.elementLayout) delete d.elementLayout[id];
  });
  document.querySelectorAll('[data-pill-group="codeType"] .gl-td-pill').forEach(b => b.classList.toggle('is-on', b.dataset.ct === d.codeType));
  window.glTagDesignerSyncFieldCheckboxes();
  window.glTagDesignerSetSelectedIds([]);
  window.glTagDesignerRenderPreview();
};
window.glTagDesignerSnapshotBoxes = function () {
  const map = {};
  (window._glTagInteractiveMeta?.boxes || []).forEach(b => {
    map[b.id] = { x: b.x, y: b.y, w: b.w, h: b.h, rot: Number(b.rot) || 0 };
  });
  return map;
};
window.glTagDesignerPushNonOverlap = function (grownIds, prevRects) {
  const meta = window._glTagInteractiveMeta || {};
  const boxes = (meta.boxes || []).map(b => Object.assign({}, b));
  const dotW = Math.max(1, meta.dotW || 200);
  const dotH = Math.max(1, meta.dotH || 120);
  const grownSet = new Set(grownIds || []);
  let movedAny = false;
  const sortOrderY = boxes.slice().sort((a, b) => a.y - b.y || a.x - b.x);
  for (let pass = 0; pass < 3; pass++) {
    sortOrderY.forEach(a => {
      if (a.id === 'qr' || a.id === 'barcode') return;
      const pA = prevRects && prevRects[a.id];
      const aGrew = grownSet.has(a.id) && (!pA || a.w > pA.w + 0.5 || a.h > pA.h + 0.5);
      if (!aGrew && pass === 0) return;
      sortOrderY.forEach(b => {
        if (b.id === a.id || b.id === 'qr' || b.id === 'barcode') return;
        const pB = prevRects && prevRects[b.id];
        const interW = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
        const interH = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
        if (interW <= 0 || interH <= 0) return;
        const rotSwap = (Number(a.rot) === 90 || Number(a.rot) === 270);
        // Decide push axis cleanly: vertical text stacks side-by-side along X; horizontal text stacks top-to-bottom along Y!
        const pushHoriz = rotSwap ? (b.x >= a.x - 2) : (interH >= Math.min(a.h, b.h) * 0.55 && b.x > a.x);
        if (pushHoriz && (pB ? b.x >= pA.x - 1 : b.x >= a.x)) {
          const targetX = Math.min(dotW - 2 - b.w, a.x + a.w + 2);
          if (targetX > b.x + 0.5) {
            b.x = targetX;
            const entry = window.glTagDesignerEnsureElEntry(b.id);
            entry.x = Number(Math.max(0, Math.min(98.5, (targetX / dotW) * 100)).toFixed(1));
            movedAny = true;
          }
        } else if (!pushHoriz && (pB ? b.y >= pA.y - 1 : b.y >= a.y)) {
          const targetY = Math.min(dotH - 2 - b.h, a.y + a.h + 2);
          if (targetY > b.y + 0.5) {
            b.y = targetY;
            const entry = window.glTagDesignerEnsureElEntry(b.id);
            entry.y = Number(Math.max(0, Math.min(98.5, (targetY / dotH) * 100)).toFixed(1));
            movedAny = true;
          }
        }
      });
    });
  }
  return movedAny;
};
window.glTagDesignerSetMidGap = function (val) {
  const num = Math.max(0, Math.min(15, Number(Number(val || 0).toFixed(2))));
  const el = document.getElementById('glTdColGap');
  if (el) el.value = num;
  window.glTagDesignerUpdate('columnGapMm', num);
  if (typeof say === 'function') {
    say(num <= 0.5
      ? '✓ Kiss-cut Mid Slit (' + num + 'mm) set — Tag 2 Left/Right space now matches Tag 1 100%! Click Save Format to persist.'
      : '✓ Mid Gap set to ' + num + 'mm.');
  }
};
window.glTagDesignerSetEdgeSpace = function (side, rawMm) {
  const targetMm = Number(rawMm);
  if (!Number.isFinite(targetMm) || targetMm < 0) return;
  const d = window._glTagDesignerDraft || {};
  const meta = window._glTagInteractiveMeta || {};
  window.glTagDesignerPushHistory();
  const clampedTarget = Math.max(0, Math.min(30, Number(targetMm.toFixed(1))));
  // When Outer Border Box is enabled, 4-side edge inputs directly set the Outer Box 4-side gap!
  if (d.borderStyle && d.borderStyle !== 'none') {
    d.exactBorderGap = true;
    const adj = Math.max(0, Number((clampedTarget - 0.15).toFixed(1)));
    const mapKey = side === 'left' ? 'marginLeftMm' : side === 'right' ? 'marginRightMm' : side === 'top' ? 'marginTopMm' : 'marginBottomMm';
    const mapIn = side === 'left' ? 'glTdML' : side === 'right' ? 'glTdMR' : side === 'top' ? 'glTdMT' : 'glTdMB';
    d[mapKey] = adj;
    const inp = document.getElementById(mapIn);
    if (inp) inp.value = adj;
    window._glTagDesignerDraft = d;
    window.glTagDesignerRenderPreview();
    return;
  }
  if (!d.freeLayout) {
    window.glTagDesignerRenderPreview();
    window.glTagDesignerCaptureExactAutoToFree(d);
    d.freeLayout = true;
    window.glTagDesignerSyncFieldCheckboxes();
  }
  const ink = meta.inkSpace || { leftMm: 0, rightMm: 0, topMm: 0, bottomMm: 0 };
  let dispDxMm = 0, dispDyMm = 0;
  if (side === 'left') dispDxMm = clampedTarget - Number(ink.leftMm || 0);
  else if (side === 'right') dispDxMm = Number(ink.rightMm || 0) - clampedTarget;
  else if (side === 'top') dispDyMm = clampedTarget - Number(ink.topMm || 0);
  else if (side === 'bottom') dispDyMm = Number(ink.bottomMm || 0) - clampedTarget;
  if (Math.abs(dispDxMm) < 0.05 && Math.abs(dispDyMm) < 0.05) return;

  // Convert physical sticker displacement through slotRot / rowRot into Free Mode (dotW x dotH) axes!
  const activeRot = Number(meta.cols > 1 ? meta.slotRot : (meta.slotRot || meta.rowRot)) || 0;
  const dwPx = dispDxMm * 8;
  const dhPx = dispDyMm * 8;
  let localDxPx = dwPx, localDyPx = dhPx;
  if (activeRot === 90) { localDxPx = dhPx; localDyPx = -dwPx; }
  else if (activeRot === 180) { localDxPx = -dwPx; localDyPx = -dhPx; }
  else if (activeRot === 270) { localDxPx = -dhPx; localDyPx = dwPx; }

  const dotW = Math.max(1, meta.dotW || 200);
  const dotH = Math.max(1, meta.dotH || 120);
  const dxPct = (localDxPx / dotW) * 100;
  const dyPct = (localDyPx / dotH) * 100;
  const boxes = meta.boxes || [];
  boxes.forEach(b => {
    const entry = window.glTagDesignerEnsureElEntry(b.id);
    entry.x = Number(Math.max(0.2, Math.min(98.5, (Number(entry.x) || 0) + dxPct)).toFixed(1));
    entry.y = Number(Math.max(0.2, Math.min(98.5, (Number(entry.y) || 0) + dyPct)).toFixed(1));
  });
  window.glTagDesignerRenderPreview();
};
window.glTagDesignerSetElXY = function (axis, mmVal) {
  const d = window._glTagDesignerDraft || {};
  const meta = window._glTagInteractiveMeta || {};
  const ids = window.glTagDesignerGetSelectedIds();
  if (!window._glTdXYPushAt || Date.now() - window._glTdXYPushAt > 400) window.glTagDesignerPushHistory();
  window._glTdXYPushAt = Date.now();
  const dim = axis === 'x'
    ? Math.max(10, meta.dotW ? meta.dotW / 8 : (Number(d.widthMm) || 50))
    : Math.max(8, meta.dotH ? meta.dotH / 8 : (Number(d.heightMm) || 25));
  const pct = Number(Math.max(0, Math.min(98.5, (Number(mmVal) / dim) * 100)).toFixed(1));
  ids.forEach(id => {
    const entry = window.glTagDesignerEnsureElEntry(id);
    entry[axis] = pct;
  });
  window.glTagDesignerRenderPreview();
};
window.glTagDotsToPt = function (dotsPx) {
  return Math.max(3, Math.min(28, Math.round((Number(dotsPx) || 12) * (72 / 203.2) * 2) / 2));
};
window.glTagPtToDots = function (ptVal) {
  return Math.max(6, Math.min(80, Math.round((Number(ptVal) || 5) * (203.2 / 72) * 2) / 2));
};
window.glTagDesignerSetElPt = function (ptRaw) {
  const num = Number(ptRaw);
  if (!Number.isFinite(num) || num < 2) return;
  const ptVal = Math.max(3, Math.min(28, Math.round(num * 2) / 2));
  const ids = window.glTagDesignerGetSelectedIds().filter(id => id !== 'qr' && id !== 'barcode');
  if (!ids.length) return;
  const prevRects = window.glTagDesignerSnapshotBoxes();
  const prevMaxPt = Math.max(0, ...ids.map(id => Number(window._glTagDesignerDraft?.elementLayout?.[id]?.fontPt || 0)));
  const targetDots = window.glTagPtToDots(ptVal);
  ids.forEach(id => {
    const entry = window.glTagDesignerEnsureElEntry(id);
    entry.fontPt = ptVal;
    const basePx = Number(entry.basePx) || 14;
    entry.size = Math.max(50, Math.min(260, Math.round((targetDots / Math.max(4, basePx)) * 100)));
  });
  const ptIn = document.getElementById('glTdElFontPt'); if (ptIn && document.activeElement !== ptIn) ptIn.value = ptVal;
  const ptRd = document.getElementById('glTdElPtReadout'); if (ptRd) ptRd.textContent = ptVal.toFixed(1) + ' pt · ' + Math.round(targetDots) + 'px';
  window.glTagDesignerRenderPreview();
  if (ptVal > prevMaxPt && window.glTagDesignerPushNonOverlap(ids, prevRects)) {
    window.glTagDesignerRenderPreview();
  }
};
window.glTagDesignerNudgeElPt = function (deltaPt) {
  const ptIn = document.getElementById('glTdElFontPt');
  const cur = Number(ptIn?.value) || 5.0;
  window.glTagDesignerPushHistory();
  const next = Math.max(3, Math.min(28, Math.round((cur + deltaPt) * 2) / 2));
  if (ptIn) ptIn.value = next;
  window.glTagDesignerSetElPt(next);
};
window.glTagDesignerSetElSize = function (val) {
  const ids = window.glTagDesignerGetSelectedIds();
  if (!window._glTdSzPushAt || Date.now() - window._glTdSzPushAt > 400) window.glTagDesignerPushHistory();
  window._glTdSzPushAt = Date.now();
  const sz = Math.max(50, Math.min(260, Math.round(Number(val) || 100)));
  const prevRects = window.glTagDesignerSnapshotBoxes();
  const prevMaxSz = Math.max(0, ...ids.map(id => Number(window._glTagDesignerDraft?.elementLayout?.[id]?.size || 100)));
  ids.forEach(id => {
    const entry = window.glTagDesignerEnsureElEntry(id);
    entry.size = sz;
    delete entry.fontPt;
  });
  if (ids.length === 1 && ids[0] === 'qr') {
    const s1 = document.getElementById('glTdCodeSzRange'); if (s1) s1.value = Math.min(180, sz);
    const v1 = document.getElementById('glTdCodeSzVal'); if (v1) v1.textContent = sz + '%';
  }
  const vl = document.getElementById('glTdElSizeVal'); if (vl) vl.textContent = sz + '%';
  const nm = document.getElementById('glTdElSizeNum'); if (nm && document.activeElement !== nm) nm.value = sz;
  const sl = document.getElementById('glTdElSizeSlider'); if (sl && document.activeElement !== sl) sl.value = Math.min(220, sz);
  window.glTagDesignerRenderPreview();
  if (sz > prevMaxSz && window.glTagDesignerPushNonOverlap(ids, prevRects)) {
    window.glTagDesignerRenderPreview();
  }
};
window.glTagDesignerMoveEl = function (dxMm, dyMm) {
  const d = window._glTagDesignerDraft || {};
  const meta = window._glTagInteractiveMeta || {};
  const ids = window.glTagDesignerGetSelectedIds();
  if (!ids.length) return;
  window.glTagDesignerPushHistory();
  if (!d.freeLayout) {
    window.glTagDesignerRenderPreview();
    window.glTagDesignerCaptureExactAutoToFree(d);
    d.freeLayout = true;
    window.glTagDesignerSyncFieldCheckboxes();
  }
  const activeRot = Number(meta.cols > 1 ? meta.slotRot : (meta.slotRot || meta.rowRot)) || 0;
  const dwPx = Number(dxMm) * 8;
  const dhPx = Number(dyMm) * 8;
  let localDxPx = dwPx, localDyPx = dhPx;
  if (activeRot === 90) { localDxPx = dhPx; localDyPx = -dwPx; }
  else if (activeRot === 180) { localDxPx = -dwPx; localDyPx = -dhPx; }
  else if (activeRot === 270) { localDxPx = -dhPx; localDyPx = dwPx; }

  const dotW = Math.max(1, meta.dotW || 200);
  const dotH = Math.max(1, meta.dotH || 120);
  const stepX = (localDxPx / dotW) * 100;
  const stepY = (localDyPx / dotH) * 100;
  ids.forEach(id => {
    const entry = window.glTagDesignerEnsureElEntry(id);
    const box = (meta.boxes || []).find(b => b.id === id);
    const baseX = box ? (box.x / dotW) * 100 : (Number(entry.x) || 0);
    const baseY = box ? (box.y / dotH) * 100 : (Number(entry.y) || 0);
    entry.x = Number(Math.max(0, Math.min(98.5, baseX + stepX)).toFixed(1));
    entry.y = Number(Math.max(0, Math.min(98.5, baseY + stepY)).toFixed(1));
  });
  window.glTagDesignerRenderPreview();
};
window.glTagDesignerAlignEl = function (where) {
  const ids = window.glTagDesignerGetSelectedIds();
  if (!ids.length) return;
  window.glTagDesignerPushHistory();
  const meta = window._glTagInteractiveMeta;
  const dotW = Math.max(1, meta.dotW || 400);
  const dotH = Math.max(1, meta.dotH || 200);
  const getBox = (id) => (meta.boxes || []).find(b => b.id === id);

  if (ids.length >= 2) {
    // BarTender / NiceLabel Multi-Select Key-Object Alignment (aligns all selected items to primary anchor!)
    const anchor = getBox(ids[0]);
    if (anchor) {
      ids.slice(1).forEach(id => {
        const entry = window.glTagDesignerEnsureElEntry(id);
        const bx = getBox(id);
        const bw = bx ? bx.w : 40;
        const bh = bx ? bx.h : 16;
        if (where === 'left') { entry.x = Number(((anchor.x / dotW) * 100).toFixed(1)); entry.align = 'left'; }
        else if (where === 'center') { entry.x = Number(Math.max(0, ((anchor.x + anchor.w / 2 - bw / 2) / dotW) * 100).toFixed(1)); entry.align = 'center'; }
        else if (where === 'right') { entry.x = Number(Math.max(0, ((anchor.x + anchor.w - bw) / dotW) * 100).toFixed(1)); entry.align = 'right'; }
        else if (where === 'top') entry.y = Number(((anchor.y / dotH) * 100).toFixed(1));
        else if (where === 'middle') entry.y = Number(Math.max(0, ((anchor.y + anchor.h / 2 - bh / 2) / dotH) * 100).toFixed(1));
        else if (where === 'bottom') entry.y = Number(Math.max(0, ((anchor.y + anchor.h - bh) / dotH) * 100).toFixed(1));
      });
    }
    window.glTagDesignerRenderPreview();
    return;
  }

  // Single-element alignment: smartly respects QR safe text zone so text fields NEVER crash onto QR!
  const id = ids[0];
  const entry = window.glTagDesignerEnsureElEntry(id);
  const box = getBox(id);
  const wPct = box ? (box.w / dotW) * 100 : 25;
  const hPct = box ? (box.h / dotH) * 100 : 14;
  const qrBox = (id !== 'qr' && id !== 'barcode' && id !== 'shopName') ? getBox('qr') : null;
  let minX = 2, maxX = 98;
  if (qrBox && box && box.y + box.h > qrBox.y && box.y < qrBox.y + qrBox.h) {
    if (qrBox.x < dotW * 0.45) minX = Number((((qrBox.x + qrBox.w + 6) / dotW) * 100).toFixed(1));
    else maxX = Number((((qrBox.x - 6) / dotW) * 100).toFixed(1));
  }
  if (where === 'left') { entry.x = minX; entry.align = 'left'; }
  else if (where === 'center') { entry.x = Number(Math.max(minX, minX + (maxX - minX - wPct) / 2).toFixed(1)); entry.align = 'center'; }
  else if (where === 'right') { entry.x = Number(Math.max(minX, maxX - wPct).toFixed(1)); entry.align = 'right'; }
  else if (where === 'top') entry.y = 3;
  else if (where === 'middle') entry.y = Number(Math.max(2, (100 - hPct) / 2).toFixed(1));
  else if (where === 'bottom') entry.y = Number(Math.max(2, 97 - hPct).toFixed(1));
  window.glTagDesignerRenderPreview();
};
window.glTagDesignerDistribute = function (dir) {
  const ids = window.glTagDesignerGetSelectedIds();
  const meta = window._glTagInteractiveMeta;
  const boxes = ids.map(id => (meta.boxes || []).find(b => b.id === id)).filter(Boolean);
  if (boxes.length < 2) {
    if (typeof say === 'function') say('Select 2 or more fields (click multiple chips or Shift+Click on preview) to distribute spacing evenly.');
    return;
  }
  window.glTagDesignerPushHistory();
  const dotW = Math.max(1, meta.dotW || 400);
  const dotH = Math.max(1, meta.dotH || 200);
  if (dir === 'v') {
    boxes.sort((a, b) => a.y - b.y);
    const topY = boxes[0].y;
    const botY = boxes[boxes.length - 1].y + boxes[boxes.length - 1].h;
    const totalH = boxes.reduce((s, b) => s + b.h, 0);
    const gap = Math.max(2, (botY - topY - totalH) / Math.max(1, boxes.length - 1));
    let cy = topY;
    boxes.forEach(b => {
      const entry = window.glTagDesignerEnsureElEntry(b.id);
      entry.y = Number(Math.max(1, Math.min(95, (cy / dotH) * 100)).toFixed(1));
      cy += b.h + gap;
    });
  } else {
    boxes.sort((a, b) => a.x - b.x);
    const leftX = boxes[0].x;
    const rightX = boxes[boxes.length - 1].x + boxes[boxes.length - 1].w;
    const totalW = boxes.reduce((s, b) => s + b.w, 0);
    const gap = Math.max(3, (rightX - leftX - totalW) / Math.max(1, boxes.length - 1));
    let cx = leftX;
    boxes.forEach(b => {
      const entry = window.glTagDesignerEnsureElEntry(b.id);
      entry.x = Number(Math.max(1, Math.min(95, (cx / dotW) * 100)).toFixed(1));
      cx += b.w + gap;
    });
  }
  window.glTagDesignerRenderPreview();
};
window.glTagDesignerCenterTagContent = function () {
  const d = window._glTagDesignerDraft || {};
  const meta = window._glTagInteractiveMeta || {};
  window.glTagDesignerPushHistory();
  if (d.freeLayout && Array.isArray(meta.boxes) && meta.boxes.length && meta.dotW > 0 && meta.dotH > 0) {
    const boxes = meta.boxes;
    const minX = Math.min(...boxes.map(b => b.x));
    const maxX = Math.max(...boxes.map(b => b.x + b.w));
    const minY = Math.min(...boxes.map(b => b.y));
    const maxY = Math.max(...boxes.map(b => b.y + b.h));
    const shiftX = (meta.dotW - (maxX - minX)) / 2 - minX;
    const shiftY = (meta.dotH - (maxY - minY)) / 2 - minY;
    const dxPct = (shiftX / meta.dotW) * 100;
    const dyPct = (shiftY / meta.dotH) * 100;
    boxes.forEach(b => {
      const entry = window.glTagDesignerEnsureElEntry(b.id);
      entry.x = Number(Math.max(0.2, Math.min(98.5, (b.x / meta.dotW) * 100 + dxPct)).toFixed(1));
      entry.y = Number(Math.max(0.2, Math.min(98.5, (b.y / meta.dotH) * 100 + dyPct)).toFixed(1));
    });
    d.offsetXMm = 0;
    d.offsetYMm = 0;
    const oxEl = document.getElementById('glTdOx'); if (oxEl) oxEl.value = 0;
    const oyEl = document.getElementById('glTdOy'); if (oyEl) oyEl.value = 0;
    window.glTagDesignerRenderPreview();
    if (typeof say === 'function') say('⌖ Centered entire label design dead-center inside sticker!');
    return;
  }
  d.textAlign = 'center';
  d.barcodeAlign = 'center';
  d.offsetXMm = 0;
  d.offsetYMm = 0;
  window._glTagDesignerDraft = d;
  document.querySelectorAll('[data-pill-group="textAlign"] .gl-td-pill').forEach((b, i) => b.classList.toggle('is-on', i === 1));
  const oxEl = document.getElementById('glTdOx'); if (oxEl) oxEl.value = 0;
  const oyEl = document.getElementById('glTdOy'); if (oyEl) oyEl.value = 0;
  window.glTagDesignerRenderPreview();
  if (typeof say === 'function') say('⌖ Centered all tag content dead-center inside sticker!');
};
window.glTagDesignerAutoAlignNeat = function (alignMode) {
  // 1-CLICK NEAT ALIGN: Recomputes crisp, zero-overlap Auto layout with chosen alignment & snapshots pixel-exact into Free Drag!
  const d = window._glTagDesignerDraft || {};
  window.glTagDesignerPushHistory();
  d.textAlign = ['left', 'center', 'right'].includes(alignMode) ? alignMode : 'left';
  d.barcodeAlign = d.textAlign;
  d.freeLayout = false;
  d.elementLayout = {};
  window._glTagDesignerDraft = d;
  document.querySelectorAll('[data-pill-group="textAlign"] .gl-td-pill').forEach((b, i) => {
    b.classList.toggle('is-on', ['left', 'center', 'right'][i] === d.textAlign);
  });
  // First render in clean Auto mode to compute exact zero-overlap coordinates
  window.glTagDesignerRenderPreview();
  // Snapshot pixel-exact into Free Drag so user can immediately fine-tune any field without overwriting!
  window.glTagDesignerCaptureExactAutoToFree(d);
  d.freeLayout = true;
  window.glTagDesignerSyncFieldCheckboxes();
  window.glTagDesignerRenderPreview();
};
window.glTagDesignerScaleEl = function (delta) {
  const ids = window.glTagDesignerGetSelectedIds();
  if (!ids.length) return;
  window.glTagDesignerPushHistory();
  const prevRects = window.glTagDesignerSnapshotBoxes();
  // Unified multi-select scaling: compute next target % from primary selected element so ALL selected fields move & scale TOGETHER cleanly!
  const primary = window.glTagDesignerEnsureElEntry(ids[0]);
  const nextPct = Math.max(50, Math.min(260, (Number(primary.size) || 100) + delta));
  ids.forEach(id => {
    const entry = window.glTagDesignerEnsureElEntry(id);
    entry.size = nextPct;
    delete entry.fontPt;
  });
  const vl = document.getElementById('glTdElSizeVal'); if (vl) vl.textContent = nextPct + '%';
  const nm = document.getElementById('glTdElSizeNum'); if (nm && document.activeElement !== nm) nm.value = nextPct;
  const sl = document.getElementById('glTdElSizeSlider'); if (sl && document.activeElement !== sl) sl.value = Math.min(220, nextPct);
  window.glTagDesignerRenderPreview();
  if (delta > 0 && window.glTagDesignerPushNonOverlap(ids, prevRects)) {
    window.glTagDesignerRenderPreview();
  }
};
window.glTagDesignerToggleElBold = function () {
  const ids = window.glTagDesignerGetSelectedIds();
  window.glTagDesignerPushHistory();
  ids.forEach(id => {
    const entry = window.glTagDesignerEnsureElEntry(id);
    entry.bold = !entry.bold;
  });
  window.glTagDesignerRenderPreview();
};
window.glTagDesignerRotateEl = function () {
  const ids = window.glTagDesignerGetSelectedIds();
  if (!ids.length) return;
  window.glTagDesignerPushHistory();
  const primary = window.glTagDesignerEnsureElEntry(ids[0]);
  const nextRot = ((Number(primary.rot) || 0) + 90) % 360;
  ids.forEach(id => {
    const entry = window.glTagDesignerEnsureElEntry(id);
    entry.rot = nextRot;
  });
  const btn = document.getElementById('glTdElRotBtn');
  if (btn) {
    btn.textContent = '↻ ' + nextRot + '°';
    btn.classList.toggle('is-on', nextRot !== 0);
  }
  window.glTagDesignerRenderPreview();
};
window.glTagDesignerSnapAboveProduct = function () {
  const d = window._glTagDesignerDraft || {};
  window.glTagDesignerPushHistory();
  if (!d.freeLayout) {
    window.glTagDesignerRenderPreview();
    window.glTagDesignerCaptureExactAutoToFree(d);
    d.freeLayout = true;
  }
  const prod = window.glTagDesignerEnsureElEntry('product');
  const tc = window.glTagDesignerEnsureElEntry('tagCode');
  tc.x = prod.x;
  tc.y = Math.max(2, Number((Number(prod.y || 24) - 13).toFixed(1)));
  tc.align = prod.align || 'left';
  window.glTagDesignerSetSelectedIds(['tagCode']);
  window.glTagDesignerSyncFieldCheckboxes();
  window.glTagDesignerRenderPreview();
};
window.glTagDesignerResetFreePos = function () {
  const d = window._glTagDesignerDraft || {};
  window.glTagDesignerPushHistory();
  d.freeLayout = false;
  d.elementLayout = {};
  window.glTagDesignerSyncFieldCheckboxes();
  window.glTagDesignerRenderPreview();
};
window.glBindTagCanvasDrag = function (canvasEl) {
  if (!canvasEl || canvasEl.dataset.dragBound === '1') return;
  canvasEl.dataset.dragBound = '1';
  let dragging = null;
  const toCanvasCoords = (ev) => {
    const r = canvasEl.getBoundingClientRect();
    return {
      x: ((ev.clientX - r.left) / Math.max(1, r.width)) * canvasEl.width,
      y: ((ev.clientY - r.top) / Math.max(1, r.height)) * canvasEl.height
    };
  };
  const toLocalStickerXY = (pt, meta) => {
    const outW = Math.max(1, Number(meta.outW) || canvasEl.width);
    const outH = Math.max(1, Number(meta.outH) || canvasEl.height);
    const rowW = Math.max(1, Number(meta.rowW) || outW);
    const rowH = Math.max(1, Number(meta.rowH) || outH);
    const rowRot = Number(meta.rowRot) || 0;
    let rx = pt.x - (outW / 2 + (Number(meta.ox) || 0));
    let ry = pt.y - (outH / 2 + (Number(meta.oy) || 0));
    if (meta.mir) rx = -rx;
    let bx = rx + rowW / 2, by = ry + rowH / 2;
    if (rowRot === 90) { bx = ry + rowW / 2; by = -rx + rowH / 2; }
    else if (rowRot === 180) { bx = -rx + rowW / 2; by = -ry + rowH / 2; }
    else if (rowRot === 270) { bx = -ry + rowW / 2; by = rx + rowH / 2; }

    const d = window._glTagDesignerDraft || {};
    const cols = Math.max(1, Math.min(3, Number(d.columns) || 1));
    const sheetLeftPx = meta.sheetLeftPx !== undefined ? Number(meta.sheetLeftPx) : (cols === 1 ? (Number(meta.leftPx) || 0) : 0);
    const innerLeftPx = meta.innerLeftPx !== undefined ? Number(meta.innerLeftPx) : (cols > 1 ? (Number(meta.leftPx) || 0) : 0);
    const singleW = Math.max(1, Number(meta.singleW) || rowW);
    const drawW = Math.max(1, Number(meta.drawW) || singleW);
    const drawH = Math.max(1, Number(meta.drawH) || Number(meta.singleH) || rowH);
    const topPx = Number(meta.topPx) || 0;
    const gapPx = Number(meta.gapPx) || 0;
    const step = singleW + gapPx;
    const colIdx = Math.max(0, Math.min(cols - 1, Math.floor((bx - sheetLeftPx + gapPx * 0.5) / Math.max(1, step))));
    const sx = bx - (sheetLeftPx + colIdx * step + innerLeftPx + drawW / 2);
    const sy = by - (topPx + drawH / 2);

    const slotRot = Number(meta.slotRot) || (meta.rotateEachTag90 ? 90 : 0);
    let ux = sx, uy = sy;
    if (slotRot === 90) { ux = sy; uy = -sx; }
    else if (slotRot === 180) { ux = -sx; uy = -sy; }
    else if (slotRot === 270) { ux = -sy; uy = sx; }

    const needSwap = !!(cols > 1 && (slotRot === 90 || slotRot === 270));
    const dw = needSwap ? drawH : drawW;
    const dh = needSwap ? drawW : drawH;
    const dotW = Math.max(1, Number(meta.dotW) || dw);
    const dotH = Math.max(1, Number(meta.dotH) || dh);
    let lx = (ux / Math.max(1, dw) + 0.5) * dotW;
    let ly = (uy / Math.max(1, dh) + 0.5) * dotH;
    const z = (Number(meta.contentScale) || 100) / 100;
    if (Math.abs(z - 1) > 0.005) {
      lx = (lx - dotW / 2) / z + dotW / 2;
      ly = (ly - dotH / 2) / z + dotH / 2;
    }
    return { x: Math.max(-6, Math.min(dotW + 6, lx)), y: Math.max(-6, Math.min(dotH + 6, ly)) };
  };
  const pickTightHit = (boxes, lx, ly) => {
    const matches = (boxes || []).filter(b => {
      const pad = b.kind === 'text' ? 7 : 3;
      return lx >= b.x - pad && lx <= b.x + b.w + pad && ly >= b.y - pad && ly <= b.y + b.h + pad;
    });
    if (matches.length) {
      matches.sort((a, b) => {
        const da = Math.hypot(lx - (a.x + a.w / 2), ly - (a.y + a.h / 2));
        const db = Math.hypot(lx - (b.x + b.w / 2), ly - (b.y + b.h / 2));
        const areaDiff = (a.w * a.h) - (b.w * b.h);
        return Math.abs(areaDiff) < 120 ? (da - db) : areaDiff;
      });
      return matches[0];
    }
    // Near-edge fallback (up to 10 dots) so thin vertical/horizontal lines still respond cleanly to Shift+Click!
    let best = null, bestDist = 10.5;
    (boxes || []).forEach(b => {
      const dx = Math.max(b.x - lx, 0, lx - (b.x + b.w));
      const dy = Math.max(b.y - ly, 0, ly - (b.y + b.h));
      const d = Math.hypot(dx, dy);
      if (d <= bestDist) { bestDist = d; best = b; }
    });
    return best;
  };
  canvasEl.addEventListener('pointerdown', (ev) => {
    if (ev.button !== undefined && ev.button !== 0) return;
    if (ev.shiftKey || ev.ctrlKey || ev.metaKey) ev.preventDefault();
    const d = window._glTagDesignerDraft || {};
    const meta = window._glTagInteractiveMeta;
    const isMultiMod = !!(ev.shiftKey || ev.ctrlKey || ev.metaKey);
    if (!d.freeLayout) {
      window.glTagDesignerToggleFreeMode(document.getElementById('glTdFreeToggleBtn'));
    }
    const pt = toCanvasCoords(ev);
    const loc = toLocalStickerXY(pt, meta);
    const localX = loc.x;
    const localY = loc.y;
    const hit = pickTightHit(meta.boxes, localX, localY);
    if (!hit) return;
    meta._userSelectedAny = true;
    let curIds = window.glTagDesignerGetSelectedIds();
    const wasAlreadyInGroup = curIds.length > 1 && curIds.includes(hit.id);
    if (isMultiMod) {
      curIds = curIds.includes(hit.id) ? (curIds.length > 1 ? curIds.filter(x => x !== hit.id) : curIds) : [...curIds, hit.id];
      window.glTagDesignerSetSelectedIds(curIds);
    } else if (!curIds.includes(hit.id)) {
      curIds = [hit.id];
      window.glTagDesignerSetSelectedIds(curIds);
    }
    if (meta.dragUnlocked === false) {
      window.glTagDesignerRenderPreview();
      return;
    }
    const origMap = {};
    const dW = Math.max(1, meta.dotW || 400);
    const dH = Math.max(1, meta.dotH || 200);
    curIds.forEach(id => {
      const e = window.glTagDesignerEnsureElEntry(id);
      const bx = (meta.boxes || []).find(b => b.id === id);
      const maxX = bx ? Math.max(0, Number((((dW - bx.w) / dW) * 100).toFixed(1))) : 96;
      const maxY = bx ? Math.max(0, Number((((dH - bx.h) / dH) * 100).toFixed(1))) : 96;
      origMap[id] = {
        x: bx ? Number(((bx.x / dW) * 100).toFixed(1)) : (Number(e.x) || 0),
        y: bx ? Number(((bx.y / dH) * 100).toFixed(1)) : (Number(e.y) || 0),
        maxX,
        maxY
      };
    });
    dragging = { primaryId: hit.id, ids: curIds, startX: localX, startY: localY, downClientX: ev.clientX, downClientY: ev.clientY, moved: false, collapseSingleOnTap: (!isMultiMod && wasAlreadyInGroup) ? hit.id : '', origMap, rafId: 0 };
    canvasEl.setPointerCapture?.(ev.pointerId);
    canvasEl.style.cursor = 'grabbing';
    window.glTagDesignerRenderPreview();
  });
  canvasEl.addEventListener('pointermove', (ev) => {
    if (!dragging) return;
    if (!dragging.moved) {
      if (Math.hypot(ev.clientX - dragging.downClientX, ev.clientY - dragging.downClientY) < 3) return;
      dragging.moved = true;
      window.glTagDesignerPushHistory();
    }
    const meta = window._glTagInteractiveMeta;
    const dotW = Math.max(1, meta.dotW || 400);
    const dotH = Math.max(1, meta.dotH || 200);
    const pt = toCanvasCoords(ev);
    const loc = toLocalStickerXY(pt, meta);
    const localX = loc.x;
    const localY = loc.y;
    const rawDxPx = localX - dragging.startX;
    const rawDyPx = localY - dragging.startY;
    // Straight-axis deadzone: moving slightly up/down won't drift sideways (and vice versa)
    const effDxPx = (Math.abs(rawDxPx) < 3 && Math.abs(rawDyPx) >= 3) ? 0 : rawDxPx;
    const effDyPx = (Math.abs(rawDyPx) < 3 && Math.abs(rawDxPx) >= 3) ? 0 : rawDyPx;
    let dxPct = (effDxPx / dotW) * 100;
    let dyPct = (effDyPx / dotH) * 100;

    // Smart Alignment Guides & Optional 1mm Snap Grid (smooth free drag for QR/barcode without vertical line-snapping jerks!)
    const guides = [];
    const pOrig = dragging.origMap[dragging.primaryId] || { x: 0, y: 0 };
    let nextPxX = ((pOrig.x + dxPct) / 100) * dotW;
    let nextPxY = ((pOrig.y + dyPct) / 100) * dotH;
    const isCodeDrag = dragging.primaryId === 'qr' || dragging.primaryId === 'barcode';
    if (meta.showGrid) {
      nextPxX = Math.round(nextPxX / 8) * 8;
      nextPxY = Math.round(nextPxY / 8) * 8;
    } else if (!isCodeDrag) {
      const others = (meta.boxes || []).filter(b => !dragging.ids.includes(b.id));
      const snapTol = 2;
      for (const ob of others) {
        if (Math.abs(nextPxX - ob.x) <= snapTol) { nextPxX = ob.x; guides.push({ type: 'v', pos: ob.x }); break; }
      }
      for (const ob of others) {
        if (Math.abs(nextPxY - ob.y) <= snapTol) { nextPxY = ob.y; guides.push({ type: 'h', pos: ob.y }); break; }
      }
    }
    dxPct = (nextPxX / dotW) * 100 - pOrig.x;
    dyPct = (nextPxY / dotH) * 100 - pOrig.y;
    meta.guides = guides;

    dragging.ids.forEach(id => {
      const entry = window.glTagDesignerEnsureElEntry(id);
      const o = dragging.origMap[id] || { x: 0, y: 0, maxX: 98.5, maxY: 98.5 };
      const capX = Math.max(0, Math.min(98.5, o.maxX ?? 98.5));
      const capY = Math.max(0, Math.min(98.5, o.maxY ?? 98.5));
      entry.x = Number(Math.max(0, Math.min(capX, o.x + dxPct)).toFixed(1));
      entry.y = Number(Math.max(0, Math.min(capY, o.y + dyPct)).toFixed(1));
      if (entry.align === 'center' || entry.align === 'right') entry.align = 'left';
    });
    if (!dragging.rafId) {
      dragging.rafId = requestAnimationFrame(() => {
        if (dragging) dragging.rafId = 0;
        window.glTagDesignerRenderPreview();
      });
    }
  });
  const endDrag = () => {
    if (!dragging) return;
    if (!dragging.moved && dragging.collapseSingleOnTap) {
      window.glTagDesignerSetSelectedIds([dragging.collapseSingleOnTap]);
    }
    dragging = null;
    window._glTagInteractiveMeta.guides = [];
    canvasEl.style.cursor = 'grab';
    window.glTagDesignerRenderPreview();
  };
  canvasEl.addEventListener('pointerup', endDrag);
  canvasEl.addEventListener('pointercancel', endDrag);
};
window.glTagDesignerQuickNudge = function (dxPct, dyPct) {
  const d = window._glTagDesignerDraft;
  const meta = window._glTagInteractiveMeta;
  if (!d || !meta) return;
  if (!d.freeLayout) window.glTagDesignerToggleFreeMode(document.getElementById('glTdFreeToggleBtn'));
  const ids = window.glTagDesignerGetSelectedIds();
  if (!ids.length) return;
  window.glTagDesignerPushHistory();
  const dotW = Math.max(1, meta.dotW || 400);
  const dotH = Math.max(1, meta.dotH || 200);
  ids.forEach(id => {
    const e = window.glTagDesignerEnsureElEntry(id);
    const bx = (meta.boxes || []).find(b => b.id === id);
    const maxX = bx ? Math.max(0, Number((((dotW - bx.w) / dotW) * 100).toFixed(1))) : 98;
    const maxY = bx ? Math.max(0, Number((((dotH - bx.h) / dotH) * 100).toFixed(1))) : 98;
    const curX = bx ? Number(((bx.x / dotW) * 100).toFixed(1)) : (Number(e.x) || 0);
    const curY = bx ? Number(((bx.y / dotH) * 100).toFixed(1)) : (Number(e.y) || 0);
    e.x = Number(Math.max(0, Math.min(maxX, curX + dxPct)).toFixed(1));
    e.y = Number(Math.max(0, Math.min(maxY, curY + dyPct)).toFixed(1));
    if (e.align === 'center' || e.align === 'right') e.align = 'left';
  });
  window.glTagDesignerRenderPreview();
};
window.glTagDesignerCenterSel = function (axis) {
  const d = window._glTagDesignerDraft;
  const meta = window._glTagInteractiveMeta;
  if (!d || !meta) return;
  if (!d.freeLayout) window.glTagDesignerToggleFreeMode(document.getElementById('glTdFreeToggleBtn'));
  const ids = window.glTagDesignerGetSelectedIds();
  if (!ids.length) return;
  window.glTagDesignerPushHistory();
  const dotW = Math.max(1, meta.dotW || 400);
  const dotH = Math.max(1, meta.dotH || 200);
  ids.forEach(id => {
    const e = window.glTagDesignerEnsureElEntry(id);
    const bx = (meta.boxes || []).find(b => b.id === id);
    if (!bx) return;
    if (axis === 'h') e.x = Number(Math.max(0, ((dotW - bx.w) / 2 / dotW) * 100).toFixed(1));
    if (axis === 'v') e.y = Number(Math.max(0, ((dotH - bx.h) / 2 / dotH) * 100).toFixed(1));
    if (e.align === 'center' || e.align === 'right') e.align = 'left';
  });
  window.glTagDesignerRenderPreview();
};
window.glTagDesignerRenderPreview = function () {
  const dp = window.goldleafDirectPrint;
  const draft = window._glTagDesignerDraft;
  const target = document.getElementById('glTagDesignerCanvas');
  if (!dp || !draft || !target) return;
  // Real-time local + debounced Cloud sync so Stock & Tag Entry Display/Print Preview ALWAYS matches Label Format Designer!
  try {
    if (typeof dp.saveTagLabelConfig === 'function') {
      dp.saveTagLabelConfig(draft, false);
      clearTimeout(window._glTdAutoCloudTimer);
      window._glTdAutoCloudTimer = setTimeout(() => {
        try {
          const curDraft = window._glTagDesignerDraft;
          if (curDraft && typeof window.goldleafDirectPrint?.saveTagLabelConfig === 'function') {
            window.goldleafDirectPrint.saveTagLabelConfig(curDraft, true);
          }
        } catch (_) {}
      }, 900);
    }
  } catch (_) {}
  window.glBindTagCanvasDrag(target);
  const rowItems = window.glTagDesignerBuildRowSamples(true);
  const s1 = rowItems[0];
  const cols = Math.max(1, Math.min(3, Number(draft.columns) || 1));
  const metaObj = window._glTagInteractiveMeta;
  // ALWAYS pass metaObj so Auto mode records pixel-exact autoSnapshot for seamless Free Drag handoff!
  const res = typeof dp.renderTagRowCanvas === 'function'
    ? dp.renderTagRowCanvas(rowItems, draft, true, metaObj)
    : { canvas: dp.renderTagCanvas(s1, draft, false, metaObj), totalWMm: draft.widthMm, totalHMm: draft.heightMm, columns: 1 };
  target.width = res.canvas.width;
  target.height = res.canvas.height;
  target.getContext('2d').drawImage(res.canvas, 0, 0);
  // Fixed, rock-solid proportional preview scale locked to the custom tag size (never auto-zooms or shrinks on field toggle / drag!)
  const fixedBaseW = 380;
  const viewZoom = Number(window._glTagPreviewZoom || 1);
  const baseDisp = Math.min(fixedBaseW / Math.max(1, res.canvas.width), 220 / Math.max(1, res.canvas.height), 1.75);
  const dispScale = baseDisp * viewZoom;
  target.style.width = Math.max(96, Math.round(res.canvas.width * dispScale)) + 'px';
  target.style.height = Math.max(54, Math.round(res.canvas.height * dispScale)) + 'px';
  if (metaObj?.showSafeMargin) {
    const tCtx = target.getContext('2d');
    const padPx = Math.max(4, Math.round(8));
    tCtx.save();
    tCtx.strokeStyle = 'rgba(15, 76, 50, 0.55)';
    tCtx.lineWidth = 1.5;
    tCtx.setLineDash([4, 3]);
    tCtx.strokeRect(padPx, padPx, Math.max(10, target.width - padPx * 2), Math.max(10, target.height - padPx * 2));
    tCtx.restore();
  }
  const sTxt = document.getElementById('glTdSampleDataTxt');
  if (sTxt && s1) {
    const szStr = String(s1.size ?? s1.productSize ?? '').trim();
    sTxt.textContent = '🏷️ ' + String(s1.tagCode || 'Sample') + ' · ' + String(s1.product || '')
      + ' · GW: ' + (Number(s1.grossWeight) || 0).toFixed(3) + 'g'
      + ' · NW: ' + (Number(s1.netWeight ?? s1.grossWeight) || 0).toFixed(3) + 'g'
      + (szStr ? (' · Sz: ' + szStr) : '');
  }
  const bBtn = document.getElementById('glTdBorderPillBtn');
  if (bBtn) {
    const bVal = draft.borderStyle || 'none';
    const bLbls = { none: 'Border', thin: 'Thin Box', thick: 'Thick Box', rounded: 'Round Box' };
    bBtn.classList.toggle('is-on', bVal !== 'none');
    bBtn.textContent = '⬜ ' + (bLbls[bVal] || 'Border');
  }
  const rBtn = document.getElementById('glTdRotCycleBtn');
  const curRotDeg = [0, 90, 180, 270].includes(Number(draft.rotation)) ? Number(draft.rotation) : 0;
  if (rBtn) {
    rBtn.textContent = '↻ ' + curRotDeg + '°';
    rBtn.classList.toggle('is-on', curRotDeg !== 0);
  }
  document.querySelectorAll('[data-pill-group="rotation"] .gl-td-pill').forEach(b => b.classList.toggle('is-on', Number(b.dataset.rot) === curRotDeg));
  const meta = document.getElementById('glTagDesignerMeta');
  if (meta) {
    meta.textContent = (cols > 1 ? (cols + ' Side-by-Side · Row ') : 'Single · ')
      + res.totalWMm + ' × ' + res.totalHMm + ' mm' + (curRotDeg ? (' · ↻ ' + curRotDeg + '°') : '') + ' · ' + String(draft.protocol || 'auto').toUpperCase()
      + ' · ' + String(draft.codeType || 'qr').toUpperCase() + ' · ' + (draft.contentScale || 100) + '%';
  }
  const rollNote = document.getElementById('glTdRollNote');
  const rollW = Number(draft.rollWidthMm || 58);
  const headMm = window.glTagPrintableHeadMm ? window.glTagPrintableHeadMm(rollW) : (rollW <= 60 ? 48 : (rollW <= 82 ? 72 : rollW));
  const fitsHead = res.totalWMm <= headMm + 0.1;
  const fitsRoll = res.totalWMm <= rollW + 0.1;
  if (rollNote) {
    const ml = Number(draft.marginLeftMm ?? 0);
    const mr = Number(draft.marginRightMm ?? 0);
    const gap = cols > 1 ? Number(draft.columnGapMm ?? 2) : 0;
    const rotSlot = !!(res.rotateEachTag90 || (cols > 1 && draft.rotateEachTag90));
    const parts = [];
    if (ml > 0) parts.push('L:' + ml + 'mm');
    parts.push(rotSlot ? (cols + '×(' + draft.widthMm + '×' + draft.heightMm + ' ↻90°)') : (cols + '×' + draft.widthMm + 'mm'));
    if (cols > 1 && gap > 0) parts.push('Gap:' + gap + 'mm');
    if (mr > 0) parts.push('R:' + mr + 'mm');
    const pitchLocked = cols > 1 && !fitsHead && fitsRoll;
    rollNote.style.background = (fitsHead || pitchLocked) ? 'rgba(15,76,50,.08)' : 'rgba(220,38,38,.1)';
    rollNote.style.color = (fitsHead || pitchLocked) ? '#0f4c32' : '#b91c1c';
    const suggestRoll = !fitsRoll ? (res.totalWMm <= 80 ? 80 : (res.totalWMm <= 104 ? 104 : 0)) : 0;
    const headStatus = fitsHead
      ? ('✓ 1:1 Exact (' + headMm + 'mm head)')
      : (pitchLocked ? ('✓ 1:1 Pitch Locked (' + headMm + 'mm head · centered inside each tag)') : '⚠ Exceeds roll');
    rollNote.innerHTML = '<span id="glTdRollNoteTxt">📏 ' + parts.join(' + ') + ' = <b>' + res.totalWMm + '×' + res.totalHMm + ' mm</b> / ' + rollW + 'mm '
      + headStatus + '</span>'
      + '<span style="display:inline-flex;gap:3px;flex-wrap:wrap">'
      + (suggestRoll ? ('<button type="button" class="gl-td-pill is-on" onclick="glTagDesignerSetRollWidth(' + suggestRoll + ')" title="Switch paper roll width to ' + suggestRoll + 'mm">→ ' + suggestRoll + 'mm</button>') : '')
      + '<button type="button" class="gl-td-pill" onclick="glTagDesignerSwapWH()" title="Swap Each Tag Width & Height (Horizontal <-> Vertical)">⇄ Swap W/H</button>'
      + '<button type="button" class="gl-td-pill ' + (draft.fit100 ? 'is-on' : '') + '" onclick="glTagDesignerFit100()" title="Fill tag end-to-end with 1mm margin & exact 1:1 print head width">⚡ Fit 100% (1mm)</button></span>';
  }
  const fBtn = document.getElementById('glTdFit100Btn');
  if (fBtn) fBtn.classList.toggle('is-on', !!draft.fit100);
  const flagHint = document.getElementById('glTdProdFlagHint');
  if (flagHint) {
    const pf = (draft.respectProductPrintFlags !== false && typeof window.glGetProductPrintFlags === 'function')
      ? window.glGetProductPrintFlags(s1)
      : null;
    if (pf?.product) {
      const hidden = [pf.hideWeight && 'Weight', pf.hideMc && 'MC', pf.hideWastage && 'Wastage', pf.hideOtherCharges && 'Other/Stone', pf.hideVa && 'VA', pf.hideRate && 'Rate', pf.hideModel && 'Model'].filter(Boolean);
      flagHint.textContent = hidden.length
        ? ('🔒 Active Product ("' + pf.product.name + '") Print-Hide Flags ON: ' + hidden.join(', '))
        : ('✓ Active Product ("' + pf.product.name + '") has no Print-Hide flags blocking fields.');
    } else {
      flagHint.textContent = draft.respectProductPrintFlags === false
        ? '⚠️ Override active: printing all selected Designer fields regardless of Product Print-Hide flags.'
        : '';
    }
  }
  const qrVal = draft.freeLayout && draft.elementLayout?.qr?.size ? Number(draft.elementLayout.qr.size) : Number(draft.codeScale || 100);
  const qrSl = document.getElementById('glTdCodeSzRange'); if (qrSl && document.activeElement !== qrSl) qrSl.value = Math.min(180, Math.max(50, qrVal));
  const qrVl = document.getElementById('glTdCodeSzVal'); if (qrVl) qrVl.textContent = qrVal + '%';
  const elSel = document.getElementById('glTdFreeElSel');
  const activeBoxes = (draft.freeLayout && Array.isArray(metaObj.boxes) && metaObj.boxes.length)
    ? metaObj.boxes
    : (dp.buildFreeElementList ? dp.buildFreeElementList(s1, draft).map(e => {
        const sn = metaObj.autoSnapshot?.[e.id];
        const dw = Math.max(1, metaObj.dotW || 400);
        const dh = Math.max(1, metaObj.dotH || 200);
        return {
          id: e.id,
          label: e.label,
          kind: e.kind,
          size: (draft.elementLayout?.[e.id]?.size ?? sn?.size ?? e.def?.size ?? 100),
          rot: Number(draft.elementLayout?.[e.id]?.rot ?? 0),
          x: sn ? (sn.x / 100) * dw : 0,
          y: sn ? (sn.y / 100) * dh : 0,
          w: sn ? (sn.w / 100) * dw : 0,
          h: sn ? (sn.h / 100) * dh : 0
        };
      }) : []);
  if (elSel && activeBoxes.length) {
    const curIds = activeBoxes.map(b => b.id).join(',');
    if (elSel.dataset.ids !== curIds) {
      elSel.dataset.ids = curIds;
      elSel.innerHTML = activeBoxes.map(b => '<option value="' + esc(b.id) + '">' + esc(b.label) + '</option>').join('');
    }
    let selIds = window.glTagDesignerGetSelectedIds().filter(id => activeBoxes.some(b => b.id === id));
    if (!selIds.length && activeBoxes[0]) selIds = [activeBoxes[0].id];
    window.glTagDesignerSetSelectedIds(selIds);
    elSel.value = metaObj.selectedId || '';

    // Render Multi-Select Chips cleanly in-place!
    const chipsWrap = document.getElementById('glTdMultiChips');
    if (chipsWrap) {
      chipsWrap.innerHTML = activeBoxes.map(b => {
        const idx = selIds.indexOf(b.id);
        const cls = idx === 0 ? 'gl-td-pill is-on' : (idx > 0 ? 'gl-td-pill is-multi' : 'gl-td-pill');
        return '<button type="button" class="' + cls + '" onclick="glTagDesignerToggleMultiChip(\'' + esc(b.id) + '\',event)" style="min-height:23px;padding:1px 7px;font-size:10.4px">' + (idx >= 0 ? '✓ ' : '') + esc(b.label.replace(/ \(.*\)/, '')) + '</button>';
      }).join('');
    }

    const selBox = activeBoxes.find(b => b.id === metaObj.selectedId);
    const szPct = Number(draft.elementLayout?.[metaObj.selectedId]?.size ?? selBox?.size ?? 100);
    const slEl = document.getElementById('glTdElSizeSlider'); if (slEl && document.activeElement !== slEl) slEl.value = szPct;
    const svEl = document.getElementById('glTdElSizeVal'); if (svEl) svEl.textContent = szPct + '%';
    const snEl = document.getElementById('glTdElSizeNum'); if (snEl && document.activeElement !== snEl) snEl.value = szPct;
    // Sync Per-Field Typography dropdown & Active Font badge (shows exact active font OR Mixed when multi-selected!)
    const elFontSel = document.getElementById('glTdElFontSel');
    const activeFontBadge = document.getElementById('glTdActiveFontBadge');
    const fontsUsed = [...new Set(selIds.map(id => draft.elementLayout?.[id]?.fontFamily || draft.fontFamily || 'Arial, Helvetica, sans-serif'))];
    const fontDefs = dp.TAG_FONT_FAMILIES || [];
    const extractRealFontName = (famStr) => {
      const first = String(famStr || 'Arial').split(',')[0].replace(/['"]/g, '').trim();
      return first || 'Arial';
    };
    const realFontSummary = fontsUsed.length === 1
      ? extractRealFontName(fontsUsed[0])
      : ('Mixed (' + fontsUsed.map(extractRealFontName).slice(0, 2).join(', ') + ')');
    if (elFontSel && document.activeElement !== elFontSel) {
      elFontSel.value = fontsUsed.length === 1 ? fontsUsed[0] : '__MIXED__';
    }
    if (activeFontBadge) {
      if (fontsUsed.length === 1) {
        activeFontBadge.textContent = '🔤 Font: ' + realFontSummary;
        activeFontBadge.style.background = '#ecfdf5';
        activeFontBadge.style.color = '#0f4c32';
      } else {
        activeFontBadge.textContent = '🔤 ' + realFontSummary;
        activeFontBadge.style.background = '#fef3c7';
        activeFontBadge.style.color = '#92400e';
      }
    }
    const dimBadge = document.getElementById('glTdSelDimBadge');
    const liveFieldEl = document.getElementById('glTdLiveFieldName');
    const liveFontEl = document.getElementById('glTdLiveFontName');
    const liveSizeEl = document.getElementById('glTdLiveFontSize');
    const ptIn = document.getElementById('glTdElFontPt');
    const ptRd = document.getElementById('glTdElPtReadout');
    const ptLbl = document.getElementById('glTdFontPtLbl');
    const ptMinus = document.getElementById('glTdPtMinusBtn');
    const ptPlus = document.getElementById('glTdPtPlusBtn');
    if (selBox) {
      const elRot = [0, 90, 180, 270].includes(Number(draft.elementLayout?.[selBox.id]?.rot ?? selBox.rot)) ? Number(draft.elementLayout?.[selBox.id]?.rot ?? selBox.rot) : 0;
      const rotBtnEl = document.getElementById('glTdElRotBtn');
      if (rotBtnEl) {
        rotBtnEl.textContent = '↻ ' + elRot + '°';
        rotBtnEl.classList.toggle('is-on', elRot !== 0);
      }
      const rotTag = elRot ? (' · ↻ ' + elRot + '°') : '';
      const isCodeEl = selBox.id === 'qr' || selBox.id === 'barcode' || selBox.kind === 'qr' || selBox.kind === 'barcode';
      const snapInfo = metaObj.autoSnapshot?.[selBox.id] || null;
      const curPx = Number(selBox.fSz || snapInfo?.basePx || draft.elementLayout?.[selBox.id]?.basePx || 14);
      const explicitPt = Number(draft.elementLayout?.[selBox.id]?.fontPt || selBox.fontPt || 0);
      const livePt = explicitPt > 0 ? explicitPt : (window.glTagDotsToPt ? window.glTagDotsToPt(curPx) : Number((curPx * 0.354).toFixed(1)));
      if (ptIn && ptRd) {
        if (liveFieldEl) {
          if (selIds.length > 1) {
            const names = selIds.map(id => (activeBoxes.find(b => b.id === id)?.label || id).replace(/ \(.*\)/, '')).slice(0, 4);
            liveFieldEl.textContent = '🔗 Group (' + selIds.length + '): ' + names.join(' + ');
          } else {
            liveFieldEl.textContent = '✏️ ' + selBox.label;
          }
        }
        const slotDimX = metaObj.dotW ? (metaObj.dotW / 8) : Number(draft.widthMm || 50);
        const slotDimY = metaObj.dotH ? (metaObj.dotH / 8) : Number(draft.heightMm || 25);
        const wMmEl = selBox.w > 0 ? (selBox.w / 8).toFixed(1) : '—';
        const hMmEl = selBox.h > 0 ? (selBox.h / 8).toFixed(1) : '—';
        if (isCodeEl) {
          if (ptLbl) ptLbl.textContent = selBox.id === 'qr' ? '▣ QR Box' : '║║ Barcode';
          ptIn.disabled = true;
          if (ptMinus) ptMinus.disabled = true;
          if (ptPlus) ptPlus.disabled = true;
          ptRd.textContent = wMmEl + '×' + hMmEl + ' mm (' + szPct + '%)' + rotTag;
          if (liveFontEl) liveFontEl.textContent = selBox.id === 'qr' ? '▣ QR Matrix' : '║║ 1D Barcode';
          if (liveSizeEl) liveSizeEl.textContent = '📏 ' + wMmEl + '×' + hMmEl + ' mm' + rotTag;
        } else {
          if (ptLbl) ptLbl.textContent = '🔤 Font (pt)';
          ptIn.disabled = false;
          if (ptMinus) ptMinus.disabled = false;
          if (ptPlus) ptPlus.disabled = false;
          if (document.activeElement !== ptIn) ptIn.value = livePt;
          ptRd.textContent = realFontSummary + ' · ' + livePt.toFixed(1) + ' pt' + rotTag;
          if (liveFontEl) liveFontEl.textContent = '🔤 Font: ' + realFontSummary;
          if (liveSizeEl) liveSizeEl.textContent = '📏 ' + livePt.toFixed(1) + ' pt (' + Math.round(curPx) + 'px)' + rotTag;
        }
        const xMm = selBox.w > 0 ? ((selBox.x / Math.max(1, metaObj.dotW)) * slotDimX).toFixed(1) : ((Number(draft.elementLayout?.[metaObj.selectedId]?.x || 4) / 100) * slotDimX).toFixed(1);
        const yMm = selBox.w > 0 ? ((selBox.y / Math.max(1, metaObj.dotH)) * slotDimY).toFixed(1) : ((Number(draft.elementLayout?.[metaObj.selectedId]?.y || 4) / 100) * slotDimY).toFixed(1);
        const xIn = document.getElementById('glTdElXmm'); if (xIn && document.activeElement !== xIn) xIn.value = xMm;
        const yIn = document.getElementById('glTdElYmm'); if (yIn && document.activeElement !== yIn) yIn.value = yMm;
        if (dimBadge) {
          const multiTag = selIds.length > 1 ? (' (' + selIds.length + ' selected)') : '';
          dimBadge.textContent = isCodeEl
            ? (selBox.label + multiTag + ' · ' + szPct + '% (' + wMmEl + '×' + hMmEl + 'mm)' + rotTag)
            : (selBox.label + multiTag + ' · ' + livePt.toFixed(1) + ' pt (' + szPct + '%)' + rotTag);
        }
      }
    }
    // Live 4-side sticker edge whitespace auto-sync (#glTdEdgeSpaceBar + Size & Margins labels)
    metaObj.cols = cols;
    const ink = metaObj.inkSpace;
    if (ink) {
      const syncEdge = (id, mmVal, badgeId) => {
        const el = document.getElementById(id);
        const vStr = Number(mmVal || 0).toFixed(1);
        if (el && document.activeElement !== el) el.value = vStr;
        const bEl = document.getElementById(badgeId);
        if (bEl) bEl.textContent = '(' + vStr + ')';
      };
      syncEdge('glTdEdgeTop', ink.topMm, 'glTdLiveMT');
      syncEdge('glTdEdgeBot', ink.bottomMm, 'glTdLiveMB');
      syncEdge('glTdEdgeLeft', ink.leftMm, 'glTdLiveML');
      syncEdge('glTdEdgeRight', ink.rightMm, 'glTdLiveMR');
    }
    const hcWarn = document.getElementById('glTdHeadClipWarn');
    const hcTxt = document.getElementById('glTdHeadClipTxt');
    const hc = metaObj.headClip;
    if (hcWarn && hcTxt) {
      if (hc && hc.anyClipInk) {
        const parts = [];
        if (hc.leftClipInk > 0) parts.push('Left ' + hc.leftClipMm + 'mm');
        if (hc.rightClipInk > 0) parts.push('Right ' + hc.rightClipMm + 'mm' + (cols > 1 ? ' (Tag ' + cols + ')' : ''));
        hcTxt.textContent = '⚠️ ' + hc.rowMm + 'mm row exceeds ' + hc.headMm + 'mm printhead — ' + parts.join(' & ') + ' cut off on red zone';
        hcWarn.style.display = 'flex';
      } else {
        hcWarn.style.display = 'none';
      }
    }
    const kissTip = document.getElementById('glTdKissCutTip');
    if (kissTip) {
      kissTip.style.display = (cols > 1 && Number(draft.columnGapMm ?? 2) > 0.5) ? 'flex' : 'none';
    }
    document.querySelectorAll('#glTdFieldGrid [data-field-chip]').forEach(el => {
      el.classList.toggle('is-editing', draft.freeLayout && selIds.includes(el.dataset.fieldChip));
    });
  }
};
window.glTagDesignerPresetChanged = function (preset) {
  if (String(preset || '').startsWith('saved:')) {
    const profName = String(preset).slice(6);
    window.glTagDesignerLoadProfile(profName);
    return;
  }
  const presets = window.goldleafDirectPrint?.TAG_LABEL_PRESETS || [];
  const pObj = presets.find(x => x.id === preset);
  const d = window._glTagDesignerDraft || {};
  const prevPortrait = Number(d.heightMm || 25) > Number(d.widthMm || 50) * 1.15;
  d.preset = preset;
  d.savedProfileName = '';
  if (pObj) {
    d.widthMm = pObj.w;
    d.heightMm = pObj.h;
    d.columns = pObj.columns || 1;
    d.columnGapMm = pObj.colGap ?? 2;
    d.rotateEachTag90 = !!pObj.rotateEachTag90;
    if (pObj.rollW) d.rollWidthMm = pObj.rollW;
    d.layout = pObj.layout === 'dumbbell' ? 'dumbbell' : 'auto';
    d.fit100 = !!pObj.fit100;
    d.rotation = Number(pObj.rotation) || 0;
    d.marginLeftMm = 0; d.marginRightMm = 0; d.marginTopMm = 0; d.marginBottomMm = 0;
    d.offsetXMm = 0; d.offsetYMm = 0; d.contentScale = 100; d.codeScale = 100;
    d.lineSpacing = pObj.fields ? 1.04 : 1.08;
    d.freeLayout = false;
    d.elementLayout = {};
    if (pObj.codeType) d.codeType = pObj.codeType;
    if (pObj.codePos) d.codePos = pObj.codePos;
    if (pObj.tagCodePos) d.tagCodePos = pObj.tagCodePos;
    if (pObj.headerStyle) d.headerStyle = pObj.headerStyle;
    if (pObj.boldAll !== undefined) d.boldAll = !!pObj.boldAll;
    if (pObj.fontFamily) d.fontFamily = pObj.fontFamily;
    if (pObj.fields && typeof pObj.fields === 'object') {
      d.fields = Object.assign({}, d.fields || {}, pObj.fields);
      document.querySelectorAll('#glTdFieldGrid input[type="checkbox"]').forEach(cb => {
        const key = cb.id.replace(/^glTdChk_/, '');
        if (key in d.fields) cb.checked = !!d.fields[key];
      });
      const gF = document.getElementById('glTdFontFam'); if (gF) gF.value = d.fontFamily;
      const hs = document.getElementById('glTdHeaderStyleSel'); if (hs) hs.value = d.headerStyle;
    }
    const pEl = document.getElementById('glTdPreset'); if (pEl) pEl.value = preset;
  }
  const nextPortrait = Number(d.heightMm || 25) > Number(d.widthMm || 50) * 1.15;
  if (d.freeLayout && prevPortrait !== nextPortrait) {
    d.freeLayout = false;
    d.elementLayout = {};
  }
  window._glTagDesignerDraft = d;
  document.querySelectorAll('[data-pill-group="columns"] .gl-td-pill').forEach(b => b.classList.toggle('is-on', Number(b.dataset.cols) === (d.columns || 1)));
  document.querySelectorAll('[data-pill-group="codeType"] .gl-td-pill').forEach(b => b.classList.toggle('is-on', b.dataset.ct === (d.codeType || 'qr')));
  document.querySelectorAll('[data-pill-group="qrStyle"] .gl-td-pill').forEach(b => b.classList.toggle('is-on', (b.getAttribute('onclick') || '').includes("'" + (d.qrStyle || 'square') + "'")));
  document.querySelectorAll('[data-pill-group="textAlign"] .gl-td-pill').forEach((b, i) => b.classList.toggle('is-on', ['left', 'center', 'right'][i] === (d.textAlign || 'left')));
  ['glTdML', 'glTdMR', 'glTdMT', 'glTdMB', 'glTdOx', 'glTdOy'].forEach(id => { const el = document.getElementById(id); if (el) el.value = 0; });
  const cSl = document.getElementById('glTdCodeSzRange'); if (cSl) cSl.value = d.codeScale || 100;
  const cVl = document.getElementById('glTdCodeSzVal'); if (cVl) cVl.textContent = (d.codeScale || 100) + '%';
  const cS2 = document.getElementById('glTdCodeScaleSlider'); if (cS2) cS2.value = d.codeScale || 100;
  const zSl = document.getElementById('glTdZoomSlider'); if (zSl) zSl.value = d.contentScale || 100;
  const zVl = document.getElementById('glTdZoomVal'); if (zVl) zVl.textContent = (d.contentScale || 100) + '%';
  window.glTagDesignerSyncDimInputs(d);
  const gEl = document.getElementById('glTdColGap'); if (gEl) gEl.value = d.columnGapMm ?? 2;
  const lEl = document.getElementById('glTdLayout'); if (lEl) lEl.value = d.layout || 'auto';
  const sfWrap = document.getElementById('glTdSingleFillWrap'); if (sfWrap) sfWrap.style.display = (d.columns || 1) > 1 ? 'block' : 'none';
  const sfLbl = document.getElementById('glTdSingleFillLbl'); if (sfLbl) sfLbl.textContent = 'Single tag fills ' + (d.columns || 1) + ' copies side-by-side';
  window.glTagDesignerSyncFieldCheckboxes();
  window.glTagDesignerRenderPreview();
};
window.glTagDesignerUpdate = function (key, val, markCustom) {
  const d = window._glTagDesignerDraft || {};
  const prevPortrait = Number(d.heightMm || 25) > Number(d.widthMm || 50) * 1.15;
  if (key === 'widthMm' || key === 'heightMm' || key === 'rollWidthMm') {
    const numVal = Number(val);
    if (val === '' || !Number.isFinite(numVal) || numVal < 10) return;
    d[key] = Math.max(10, Math.min(110, numVal));
  } else if (['marginLeftMm', 'marginRightMm', 'marginTopMm', 'marginBottomMm', 'columns', 'columnGapMm', 'copiesPerTag', 'startColOffset', 'gapMm', 'headWidthMm', 'qrThickness', 'darkness', 'dpi', 'printSpeed', 'feedDirection', 'rotation', 'offsetXMm', 'offsetYMm', 'fontScale', 'headerFontScale', 'totalFontScale', 'contentScale', 'codeScale', 'lineSpacing'].includes(key)) {
    d[key] = Number(val) || 0;
  } else if (['boldAll', 'italic', 'uppercase', 'topLine', 'bottomLine', 'showCodeDivider', 'rowDividers', 'singleTagFillRow', 'lockToPrinter', 'mirrorPrint', 'respectProductPrintFlags'].includes(key)) {
    d[key] = !!val;
  } else {
    d[key] = String(val || '');
  }
  if (key === 'widthMm' || key === 'heightMm') {
    const nextPortrait = Number(d.heightMm || 25) > Number(d.widthMm || 50) * 1.15;
    if (d.freeLayout && prevPortrait !== nextPortrait) {
      d.freeLayout = false;
      d.elementLayout = {};
      window.glTagDesignerSyncFieldCheckboxes();
    }
  }
  if (markCustom) {
    d.preset = 'custom';
    d.savedProfileName = '';
    const pEl = document.getElementById('glTdPreset'); if (pEl) pEl.value = 'custom';
  }
  if (['widthMm', 'heightMm', 'columnGapMm', 'rollWidthMm'].includes(key)) {
    window.glTagDesignerSyncDimInputs(d, key === 'widthMm' ? 'glTdW' : (key === 'heightMm' ? 'glTdH' : (key === 'rollWidthMm' ? 'glTdRollW' : '')));
  }
  if (key === 'darkness') {
    d.darkness = Math.max(1, Math.min(15, Math.round(Number(d.darkness) || 10)));
    const dk = document.getElementById('glTdDark'); if (dk && document.activeElement !== dk) dk.value = d.darkness;
    const dsl = document.getElementById('glTdDarkSlider'); if (dsl && document.activeElement !== dsl) dsl.value = d.darkness;
    const dlbl = document.getElementById('glTdDarkLbl'); if (dlbl) dlbl.textContent = glDarknessLabel(d.darkness);
  }
  if (key === 'headerStyle') {
    const hlBtn = document.getElementById('glTdHeaderLineBtn');
    if (hlBtn) hlBtn.classList.toggle('is-on', d.headerStyle !== 'none');
  }
  window._glTagDesignerDraft = d;
  window.glTagDesignerRenderPreview();
};
window.glTagDesignerSetViewZoom = function (z) {
  window._glTagPreviewZoom = Number(z) || 1;
  document.querySelectorAll('[data-pill-group="viewZoom"] .gl-td-pill').forEach(b => {
    b.classList.toggle('is-on', b.textContent.trim() === (window._glTagPreviewZoom + '×'));
  });
  window.glTagDesignerRenderPreview();
};
window.glTagDesignerToggleSafeMargin = function (btnEl) {
  const meta = window._glTagInteractiveMeta || (window._glTagInteractiveMeta = {});
  meta.showSafeMargin = !meta.showSafeMargin;
  if (btnEl) btnEl.classList.toggle('is-on', !!meta.showSafeMargin);
  window.glTagDesignerRenderPreview();
};
window.glTagDesignerStepSample = function (dir) {
  const list = window._glTagDesignerStock || [];
  if (!list.length) return;
  const curIdx = list.findIndex(st => st && window._glTagDesignerSample && st.tagCode === window._glTagDesignerSample.tagCode);
  const nextIdx = (curIdx < 0 ? 0 : (curIdx + dir + list.length) % list.length);
  window._glTagDesignerSample = list[nextIdx];
  const sel = document.querySelector('select[onchange*="glTagDesignerPickSample"]');
  if (sel) sel.value = String(nextIdx);
  window.glTagDesignerRenderPreview();
};
window.glTagDesignerFixOverlaps = function () {
  const d = window._glTagDesignerDraft || {};
  if (!d) return;
  window.glTagDesignerPushHistory();
  if (!d.freeLayout) {
    window.glTagDesignerRenderPreview();
    window.glTagDesignerCaptureExactAutoToFree(d);
    d.freeLayout = true;
  }
  const elMap = d.elementLayout || (d.elementLayout = {});
  const boxes = window._glTagInteractiveMeta?.boxes || [];
  const qrBox = boxes.find(b => b.id === 'qr') || elMap.qr;
  const cols = Math.max(1, Math.min(3, Number(d.columns) || 1));
  const singleW = Math.max(80, window._glTagInteractiveMeta?.singleW || (Number(d.widthMm || 25) * 8));
  let safeTextX = 38;
  if (qrBox && qrBox.wPx !== undefined) {
    const qrRightPct = ((qrBox.xPx + qrBox.wPx) / singleW) * 100;
    if (qrRightPct < 72) safeTextX = Math.min(68, Math.max(36, Math.round(qrRightPct + 4)));
  } else if (elMap.qr) {
    const qrScale = Math.max(0.5, Math.min(1.8, Number(elMap.qr.size || d.codeScale || 100) / 100));
    const qrRightPct = Number(elMap.qr.x || 3) + (Number(elMap.qr.w || (cols > 1 ? 34 : 30)) * qrScale);
    if (qrRightPct < 72) safeTextX = Math.min(68, Math.max(36, Math.round(qrRightPct + 4)));
  }
  const f = d.fields || {};
  const textOrder = ['product', 'grossWeight', 'netWeight', 'lessWeight', 'wastage', 'makingCharge', 'metalPurity', 'pieces', 'size', 'huid', 'stoneCharge', 'otherCharges', 'valueAdded', 'rate', 'totalAmount', 'model', 'location', 'tagDate', 'footerText'];
  let curY = (f.shopName || f.tagCode) ? 24 : 8;
  const activeTxt = textOrder.filter(k => f[k] && elMap[k]);
  const stepY = activeTxt.length > 5 ? 11 : 13;
  activeTxt.forEach(k => {
    const curX = Number(elMap[k].x ?? safeTextX);
    if (qrBox && curX < safeTextX) elMap[k].x = safeTextX;
    elMap[k].y = Math.min(86, curY);
    curY += stepY;
  });
  window._glTagDesignerDraft = d;
  window.glTagDesignerRenderPreview();
  if (typeof say === 'function') say('✨ Adjusted layout to prevent QR / text overlaps.');
};
window.glTagDesignerToggleField = function (key, checked) {
  const d = window._glTagDesignerDraft || {};
  d.fields = Object.assign({}, d.fields || {}, { [key]: !!checked });
  if (checked && d.freeLayout) {
    const elMap = d.elementLayout || (d.elementLayout = {});
    if (!elMap[key]) {
      const qrBox = (window._glTagInteractiveMeta?.boxes || []).find(b => b.id === 'qr');
      const singleW = Math.max(80, window._glTagInteractiveMeta?.singleW || (Number(d.widthMm || 25) * 8));
      let safeX = 40;
      if (qrBox && qrBox.wPx !== undefined) {
        const qrR = ((qrBox.xPx + qrBox.wPx) / singleW) * 100;
        if (qrR < 72) safeX = Math.min(68, Math.max(36, Math.round(qrR + 4)));
      }
      const usedYs = Object.entries(elMap)
        .filter(([id]) => !['shopName', 'tagCode', 'qr', 'barcode', '_headerLine'].includes(id) && d.fields[id])
        .map(([, v]) => Number(v?.y || 0));
      const nextY = usedYs.length ? Math.min(86, Math.max(...usedYs) + 12) : 24;
      elMap[key] = { x: safeX, y: nextY, size: 100, align: d.textAlign || 'left', refW: singleW, refH: window._glTagInteractiveMeta?.singleH || 100 };
    }
  }
  window._glTagDesignerDraft = d;
  window.glTagDesignerRenderPreview();
};
window.glTagDesignerCommitNamedSave = function (customName) {
  const d = window._glTagDesignerDraft || {};
  const cleanName = String(customName || '').trim().slice(0, 60);
  if (cleanName) d.savedProfileName = cleanName;
  const saved = window.goldleafDirectPrint?.saveTagLabelConfig?.(d, true) || d;
  if (saved) window._glTagDesignerDraft = JSON.parse(JSON.stringify(saved));
  if (typeof pdfConfig === 'function') window._glTagDesignerCloudTs = String(pdfConfig('retail')?.updatedAt || '');
  if (cleanName) {
    const cur = pdfConfig('retail');
    const list = Array.isArray(cur.savedTagProfiles) ? cur.savedTagProfiles.filter(x => x && x.name !== cleanName) : [];
    list.unshift({ name: cleanName, savedAt: new Date().toISOString(), config: JSON.parse(JSON.stringify(window._glTagDesignerDraft || {})) });
    const nextR = Object.assign({}, cur, { savedTagProfiles: list.slice(0, 20), updatedAt: new Date().toISOString() });
    db.pdfSettings = Object.assign({}, db.pdfSettings, { retail: nextR });
    glWritePdfMirror('retail', nextR);
    save();
  }
  glRerenderPrinterCardInPlace('☁️ Tag Label Setup saved to Cloud' + (cleanName ? (' as "' + cleanName + '"') : '') + ' (' + saved.widthMm + '×' + saved.heightMm + 'mm).');
  if (typeof say === 'function') say('☁️ Saved' + (cleanName ? (' Preset "' + cleanName + '"') : '') + ' to Cloud (' + saved.widthMm + '×' + saved.heightMm + 'mm · ' + (saved.columns > 1 ? (saved.columns + '-Up') : 'Single') + ')!');
  document.getElementById('glTdSaveNameModal')?.remove();
  window.glRenderPrintFormatDesignerModal();
};
window.glTagDesignerSaveProfile = function () {
  const inp = document.getElementById('glTdProfileName');
  const name = String(inp?.value || '').trim();
  if (!name) return say('Enter a preset name (e.g. Ring 25x50 or 2-Up Tag).');
  window.glTagDesignerCommitNamedSave(name);
};
window.glTagDesignerLoadProfile = function (name) {
  const cur = pdfConfig('retail');
  const found = (cur.savedTagProfiles || []).find(x => x && x.name === name);
  if (!found || !found.config) return;
  const loaded = JSON.parse(JSON.stringify(found.config));
  loaded.savedProfileName = name;
  window._glTagDesignerDraft = loaded;
  if (window._glTagInteractiveMeta) window._glTagInteractiveMeta.dragUnlocked = !loaded.freeLayout ? true : false;
  window.goldleafDirectPrint?.saveTagLabelConfig?.(loaded, true);
  if (typeof say === 'function') say('⭐ Loaded saved preset "' + name + '" (' + loaded.widthMm + '×' + loaded.heightMm + 'mm) — all fields aligned!');
  window.glRenderPrintFormatDesignerModal();
};
window.glTagDesignerDeleteProfile = function (name) {
  const cur = pdfConfig('retail');
  const next = (cur.savedTagProfiles || []).filter(x => x && x.name !== name);
  db.pdfSettings = Object.assign({}, db.pdfSettings, {
    retail: Object.assign({}, cur, { savedTagProfiles: next, updatedAt: new Date().toISOString() })
  });
  save();
  window.glRenderPrintFormatDesignerModal();
};
window.glTagDesignerReset = function () {
  window.goldleafDirectPrint?.saveTagLabelConfig?.({
    preset: '50x25', savedProfileName: '', rollWidthMm: 58, widthMm: 50, heightMm: 25, columns: 1, columnGapMm: 2, rotateEachTag90: false,
    marginLeftMm: 0, marginRightMm: 0, copiesPerTag: 1, startColOffset: 0, singleTagFillRow: false,
    layout: 'auto', protocol: 'auto', mediaType: 'gap', gapMm: 2, darkness: 10, rotation: 0,
    offsetXMm: 0, offsetYMm: 0, codeType: 'qr', codePos: 'left', codeScale: 100,
    barcodeAlign: 'center', barcodePos: 'bottom', tagCodePos: 'header', freeLayout: false, elementLayout: {},
    fontFamily: 'Arial, Helvetica, sans-serif', fontScale: 100, headerFontScale: 100, totalFontScale: 115,
    contentScale: 100, lineSpacing: 1.15, boldAll: false, italic: false, uppercase: false,
    textAlign: 'left', borderStyle: 'none', headerStyle: 'line', topLine: false, bottomLine: false,
    showCodeDivider: false, rowDividers: false, prefixGw: 'GW:', prefixNw: 'NW:', prefixHuid: 'HUID:',
    shopShortName: '', footerText: ''
  }, false);
  window._glTagDesignerDraft = JSON.parse(JSON.stringify(window.goldleafDirectPrint.getTagLabelConfig()));
  window.glRenderPrintFormatDesignerModal();
};
window.glTagDesignerSaveCloud = function () {
  const d = window._glTagDesignerDraft || {};
  document.getElementById('glTdSaveNameModal')?.remove();
  const defName = String(d.savedProfileName || (d.widthMm + 'x' + d.heightMm + (d.columns > 1 ? (' ' + d.columns + '-Up') : ' Single'))).trim();
  const html = '<div id="glTdSaveNameModal" class="retail-modal-backdrop" role="dialog" aria-modal="true" style="z-index:2147482600;display:flex;align-items:center;justify-content:center;padding:12px" onclick="if(event.target===this)this.remove()">'
    + '<section class="retail-modal" style="max-width:370px;width:100%;padding:0;border-radius:13px;overflow:hidden;border:1px solid #8a7043;box-shadow:0 16px 40px rgba(0,0,0,.35)">'
    + '<div style="background:linear-gradient(135deg,#133726,#0a1f15);color:#fff;padding:10px 14px;display:flex;align-items:center;justify-content:space-between">'
    + '<b style="font-size:13.5px;color:#f5edd9">☁️ Save Tag Format to Cloud</b>'
    + '<button type="button" onclick="document.getElementById(\'glTdSaveNameModal\')?.remove()" style="background:transparent;border:0;color:#f5edd9;min-height:26px;height:26px;width:26px;padding:0;font-size:17px;cursor:pointer">&times;</button>'
    + '</div>'
    + '<form onsubmit="event.preventDefault();glTagDesignerCommitNamedSave(this.presetName.value)" style="padding:12px 14px;background:var(--white,#fff);color:var(--ink,#172a21)">'
    + '<label style="display:block;font-size:11.2px;font-weight:750;margin-bottom:4px">Preset Name (shows in Label &amp; Jewellery Presets):</label>'
    + '<input name="presetName" type="text" maxlength="60" value="' + esc(defName) + '" placeholder="e.g. Ring 25x50 QR / Bangle 2-Up" style="width:100%;min-height:34px;height:34px;padding:4px 9px;border-radius:8px;border:1.5px solid #0f4c32;font-size:12.5px;margin-bottom:6px;box-sizing:border-box">'
    + '<div style="font-size:10.5px;color:var(--muted,#64748b);margin-bottom:10px">Next time you open Tag Designer, select this preset to auto-align every field &amp; size in 1 click.</div>'
    + '<div style="display:grid;grid-template-columns:1fr 1.35fr;gap:7px">'
    + '<button type="button" onclick="glTagDesignerCommitNamedSave(\'\')" style="min-height:34px;height:34px;padding:0 10px;font-size:11.5px;font-weight:700;border-radius:8px">Save Active Only</button>'
    + '<button type="submit" class="primary" style="min-height:34px;height:34px;padding:0 12px;font-size:11.8px;font-weight:800;border-radius:8px">⭐ Save Named Preset</button>'
    + '</div>'
    + '</form></section></div>';
  document.body.insertAdjacentHTML('beforeend', html);
  setTimeout(() => { const inp = document.querySelector('#glTdSaveNameModal input[name="presetName"]'); inp?.focus(); inp?.select(); }, 30);
};
window.glTagDesignerCalibrate = async function () {
  const draft = window._glTagDesignerDraft || {};
  const sr = typeof window.glGetEffectiveSizeRoutes === 'function' ? window.glGetEffectiveSizeRoutes() : {};
  const tagR = sr['Tag'] || null;
  const lockedCh = String(draft.lockedPrinterChannel || '').toLowerCase();
  const routeCh = String(tagR?.channel || '').toLowerCase();
  const effCh = (draft.lockedPrinterName && ['usb', 'lan', 'wifi'].includes(lockedCh))
    ? lockedCh
    : (!draft.lockedPrinterName && ['usb', 'lan', 'wifi'].includes(routeCh) && tagR?.printerName ? routeCh : '');
  if (effCh && typeof window.goldleafDirectPrint?.printTagRowsChannel === 'function') {
    const pName = (draft.lockedPrinterName && ['usb', 'lan', 'wifi'].includes(lockedCh)) ? draft.lockedPrinterName : (tagR?.printerName || '');
    const resCh = await window.goldleafDirectPrint.printTagRowsChannel([[]], Object.assign({}, draft, { borderStyle: 'none', fields: {} }), { channel: effCh, printerName: pName, allowCloud: false });
    if (resCh?.ok && typeof say === 'function') return say('📐 Gap Alignment feed sent via ' + (resCh.mode || effCh.toUpperCase()) + ' to "' + (resCh.printer || pName) + '"!');
    if (typeof say === 'function') return say(resCh?.error || 'Could not calibrate ' + effCh.toUpperCase() + ' label printer.', { forceModal: true, tone: 'danger', title: 'Sensor Calibration' });
  }
  const btTagR = tagR && tagR.channel === 'bluetooth' ? tagR : null;
  const targetName = (draft.lockedPrinterChannel === 'bluetooth' && draft.lockedPrinterName) ? draft.lockedPrinterName : (btTagR?.printerName || '');
  const targetPort = (draft.lockedPrinterChannel === 'bluetooth' && draft.lockedPrinterPort) ? draft.lockedPrinterPort : (btTagR?.port || '');
  const res = await window.goldleafDirectPrint?.calibratePrinter?.(targetName, targetPort, draft);
  if (res?.ok) {
    if (typeof say === 'function') say(res.message || '📐 Sensor calibration sent to label printer!');
  } else if (typeof say === 'function') {
    say(res?.error || 'Connect your Bluetooth label printer in Section 0 first to auto-calibrate its sensor.', { forceModal: true, tone: 'danger', title: 'Sensor Calibration' });
  }
};
window.glDispatchTagPrintItems = async function (items, opts = {}) {
  const dp = window.goldleafDirectPrint;
  if (!dp) return { handled: false };
  const isTestRow = !!opts.isTestRow;
  // Always read/sync the freshest tag format config (identical between Test 1 Row & Stock Print Selected QR!)
  const activeCfg = (isTestRow && window._glTagDesignerDraft)
    ? (dp.saveTagLabelConfig?.(window._glTagDesignerDraft, true) || window._glTagDesignerDraft)
    : (window._glTagDesignerDraft ? (dp.saveTagLabelConfig?.(window._glTagDesignerDraft, false) || dp.getTagLabelConfig()) : dp.getTagLabelConfig());
  if (isTestRow && activeCfg) window._glTagDesignerDraft = JSON.parse(JSON.stringify(activeCfg));

  const devPref = dp.getDevicePrinterPref?.() || {};
  const sr = typeof window.glGetEffectiveSizeRoutes === 'function' ? window.glGetEffectiveSizeRoutes() : (devPref.sizeRoutes || {});
  const tagR = sr['Tag'] || devPref?.sizeRoutes?.Tag || null;
  const btSt = dp.bluetoothStatus?.() || { connected: false };
  const groupCfg = (isTestRow || opts.fromSelectedQr)
    ? Object.assign({}, activeCfg, { copiesPerTag: 1, startColOffset: 0 })
    : activeCfg;
  const rows = typeof dp.groupItemsIntoLabelRows === 'function' ? dp.groupItemsIntoLabelRows(items, groupCfg) : [items];
  const labelTitle = isTestRow ? 'Test 1 Row' : 'Print Tag QR';
  const countTxt = isTestRow ? '1 Test Row' : (items.length + ' tag(s) (' + rows.length + ' row' + (rows.length > 1 ? 's' : '') + ')');

  // 1. EXCLUSIVE LOCKED PRINTER (Bluetooth, USB, LAN, or Wi-Fi)
  if (activeCfg.lockToPrinter && activeCfg.lockedPrinterName) {
    const lockCh = String(activeCfg.lockedPrinterChannel || tagR?.channel || 'bluetooth').toLowerCase();
    const lockName = String(activeCfg.lockedPrinterName);
    const lockPort = String(activeCfg.lockedPrinterPort || tagR?.port || '');
    if (['usb', 'lan', 'wifi'].includes(lockCh) && typeof dp.printTagRowsChannel === 'function') {
      const res = await dp.printTagRowsChannel(rows, activeCfg, { channel: lockCh, printerName: lockName, allowCloud: true });
      if (res?.ok) {
        if (typeof say === 'function') say('✓ ' + countTxt + ' printed via ' + res.mode + ' on "' + (res.printer || lockName) + '"!');
        return { handled: true, ok: true };
      }
      if (typeof say === 'function') say('🔒 Tag printing is locked to "' + lockName + '" (' + lockCh.toUpperCase() + ').\n' + (res?.error || 'Check printer & Goldleaf Print Helper.'), { forceModal: true, tone: 'danger', title: labelTitle });
      return { handled: true, ok: false };
    }
    const resBt = await dp.printTagsBluetooth?.(items, Object.assign({}, activeCfg, { preGroupedRows: rows, printerName: lockName, port: lockPort }));
    if (resBt?.ok) {
      if (isTestRow && typeof say === 'function') say('✓ 1 Test Row printed on "' + lockName + '" (' + (resBt.protocol || 'BT').toUpperCase() + ')!');
      return { handled: true, ok: true };
    }
    if (typeof say === 'function') say('🔒 Tag printing is locked to "' + lockName + '" (Bluetooth).\n' + (resBt?.error || 'Connect this printer first.'), { forceModal: true, tone: 'danger', title: labelTitle });
    return { handled: true, ok: false };
  }

  // 2. EXPLICIT BLUETOOTH OR ACTIVE BLUETOOTH CONNECTION (WebBluetooth BLE, Android BT, or Saved BT)
  const useBt = (tagR?.channel === 'bluetooth')
    || (devPref.activeChannel === 'bluetooth' || devPref.channel === 'bluetooth')
    || ((btSt.connected || !!btSt.savedName) && (!tagR || tagR.channel === 'bluetooth'));
  if (useBt && typeof dp.printTagsBluetooth === 'function') {
    const res = await dp.printTagsBluetooth(items, Object.assign({}, activeCfg, { preGroupedRows: rows, printerName: tagR?.printerName || '', port: tagR?.port || '' }));
    if (res?.ok) {
      if (isTestRow && typeof say === 'function') say('✓ 1 Test Row printed (' + (res.protocol || 'BT').toUpperCase() + ') on "' + (tagR?.printerName || btSt.name || 'Bluetooth') + '"!');
      return { handled: true, ok: true };
    }
    if (typeof say === 'function') say(res?.error || 'Bluetooth tag print failed. Check your Bluetooth printer connection.', { forceModal: true, tone: 'danger', title: labelTitle });
    return { handled: true, ok: false };
  }

  // 3. EXPLICIT USB / LAN / WI-FI TAG PRINTER ROUTE
  const routeCh = String(tagR?.channel || '').toLowerCase();
  if (['usb', 'lan', 'wifi'].includes(routeCh) && typeof dp.printTagRowsChannel === 'function') {
    const pName = tagR?.printerName || '';
    const res = await dp.printTagRowsChannel(rows, activeCfg, { channel: routeCh, printerName: pName, allowCloud: true });
    if (res?.ok) {
      if (typeof say === 'function') say('✓ ' + countTxt + ' printed via ' + res.mode + ' on "' + (res.printer || pName) + '"!');
      return { handled: true, ok: true };
    }
    if (isTestRow) {
      if (typeof say === 'function') say(res?.error || 'Tag Printer offline. Check printer & Goldleaf Print Helper.', { forceModal: true, tone: 'danger', title: labelTitle });
      return { handled: true, ok: false };
    }
  }

  // 4. AUTO-PROBE WINDOWS HELPER SYSTEM BLUETOOTH COM / PAIRING (identical to Test 1 Row fallback!)
  if (typeof dp.printTagsBluetooth === 'function') {
    const resProbe = await dp.printTagsBluetooth(items, Object.assign({}, activeCfg, { preGroupedRows: rows, printerName: tagR?.printerName || '', port: tagR?.port || '', silentIfNoBt: !isTestRow }));
    if (resProbe?.ok) {
      if (isTestRow && typeof say === 'function') say('✓ 1 Test Row printed (' + (resProbe.protocol || 'BT').toUpperCase() + ')!');
      return { handled: true, ok: true };
    }
    if (isTestRow) {
      if (typeof say === 'function') say(resProbe?.error || 'Select or pair your printer (Bluetooth / USB / LAN / Wi-Fi) in Section 0 above.', { forceModal: true, tone: 'danger', title: 'Test 1 Row' });
      return { handled: true, ok: false };
    }
    if (!resProbe?.noTarget) {
      if (typeof say === 'function') say(resProbe?.error || 'Bluetooth tag print failed.', { forceModal: true, tone: 'danger', title: labelTitle });
      return { handled: true, ok: false };
    }
  }

  return { handled: false };
};

window.glTagDesignerTestOne = async function () {
  const rowSamples = window.glTagDesignerBuildRowSamples(false);
  await window.glDispatchTagPrintItems(rowSamples, { isTestRow: true });
};

// TAB 2 (A4 / A5 / 80mm / 58mm Bill & Quotation Format Designer) Handlers
window.glSyncBillMasterDropdown = function () {
  const sel = document.getElementById('glBdMasterPresetSelect');
  const b = window._glBillDesignerDraft || {};
  if (!sel) return;
  const isEstDoc = (b.docType || 'estimate') === 'estimate';
  const val = isEstDoc
    ? (b.paperFormat === 'thermal-58' ? 'est:58' : ('est:' + (b.estSizePreset || 'plus2')))
    : (b.paperFormat || 'south-a4-heritage');
  if ([...sel.options].some(o => o.value === val)) sel.value = val;
};
window.glBillDesignerSelectMasterPreset = function (val) {
  const s = String(val || '').trim();
  if (!s) return;
  if (s.startsWith('est:')) {
    const sub = s.slice(4);
    const b = window._glBillDesignerDraft || pdfConfig('retail').billDesign || {};
    b.docType = 'estimate';
    if (sub === '58') {
      b.paperFormat = 'thermal-58';
      window._glBillDesignerDraft = b;
      window.glBillDesignerSelectEstPreset('standard');
    } else {
      b.paperFormat = 'thermal-80';
      window._glBillDesignerDraft = b;
      window.glBillDesignerSelectEstPreset(sub || 'plus2');
    }
    return;
  }
  if (s.startsWith('custom:')) {
    const presetName = s.slice(7);
    if (typeof window.glLoadNamedTemplatePreset === 'function') {
      window.glLoadNamedTemplatePreset(presetName);
      if (typeof window.glOpenPrintFormatDesigner === 'function') window.glOpenPrintFormatDesigner('bill');
    }
    return;
  }
  if (!PDF_LAYOUTS[s]) return;
  const label = PDF_LAYOUTS[s].name || s;
  const b = window._glBillDesignerDraft || {};
  if (s === 'south-a5-minimal') {
    b.prePrintedHeader = true;
    if (!b.prePrintedTopMm) b.prePrintedTopMm = 38;
  } else if (/^south-/.test(s)) {
    b.prePrintedHeader = false;
  }
  window._glBillDesignerDraft = b;
  if (/thermal/i.test(s)) {
    b.docType = 'bill';
    b.paperFormat = s;
    window._glBillDesignerDraft = b;
    document.querySelectorAll('[data-bd-group="docType"] .gl-td-pill').forEach(el => el.classList.toggle('is-on', el.dataset.doc === 'bill'));
    document.querySelectorAll('[data-bd-group="paperFormat"] .gl-td-pill').forEach(el => el.classList.toggle('is-on', el.dataset.pf === s));
    const h4 = document.getElementById('glBdPreviewTitle');
    if (h4) h4.textContent = 'Live ' + label + ' Preview';
    window.glSyncBillMasterDropdown?.();
    window.glBillDesignerRenderPreview();
    return;
  }
  window.glBillDesignerPillPick('paperFormat', s, null, label);
};
window.glBillDesignerSetDocType = function (docType, btnEl) {
  const b = window._glBillDesignerDraft || {};
  b.docType = docType === 'bill' ? 'bill' : 'estimate';
  if (b.docType === 'estimate' && !/thermal/i.test(b.paperFormat || '')) {
    b.paperFormat = 'thermal-80';
  }
  window._glBillDesignerDraft = b;
  document.querySelectorAll('[data-bd-group="docType"] .gl-td-pill').forEach(el => el.classList.toggle('is-on', el.dataset.doc === b.docType));
  document.querySelectorAll('[data-bd-group="paperFormat"] .gl-td-pill').forEach(el => el.classList.toggle('is-on', el.dataset.pf === b.paperFormat));
  window.glSyncBillMasterDropdown?.();
  const h4 = document.getElementById('glBdPreviewTitle');
  if (h4) h4.textContent = b.docType === 'estimate' ? 'Live Quotation / Estimation (Option A) Preview' : 'Live Sales Bill Preview';
  window.glBillDesignerRenderPreview();
};
window.glBillDesignerPillPick = function (key, val, btnEl, titleLabel) {
  const b = window._glBillDesignerDraft || {};
  b[key] = val;
  if (key === 'paperFormat') {
    if (val === 'south-a5-minimal') {
      b.prePrintedHeader = true;
      if (!b.prePrintedTopMm) b.prePrintedTopMm = 38;
    } else if (/^south-/.test(val)) {
      b.prePrintedHeader = false;
    }
    if (!/thermal/i.test(val) && b.docType === 'estimate') {
      b.docType = 'bill';
      document.querySelectorAll('[data-bd-group="docType"] .gl-td-pill').forEach(el => el.classList.toggle('is-on', el.dataset.doc === 'bill'));
    } else if (/thermal/i.test(val)) {
      b.docType = 'estimate';
      document.querySelectorAll('[data-bd-group="docType"] .gl-td-pill').forEach(el => el.classList.toggle('is-on', el.dataset.doc === 'estimate'));
    }
  }
  window._glBillDesignerDraft = b;
  if (btnEl && btnEl.parentElement) {
    btnEl.parentElement.querySelectorAll('.gl-td-pill').forEach(el => el.classList.toggle('is-on', el === btnEl));
  } else if (key === 'paperFormat') {
    document.querySelectorAll('[data-bd-group="paperFormat"] .gl-td-pill').forEach(el => el.classList.toggle('is-on', el.dataset.pf === val));
  }
  window.glSyncBillMasterDropdown?.();
  if (key === 'paperFormat' && titleLabel) {
    const h4 = document.getElementById('glBdPreviewTitle');
    if (h4) h4.textContent = (b.docType === 'estimate' || /thermal/i.test(val)) ? ('🔒 Locked Option A (' + titleLabel + ') Preview') : ('Live ' + titleLabel + ' Preview');
  }
  window.glBillDesignerRenderPreview();
};
window.glBillDesignerPickColor = function (hex, btnEl) {
  const b = window._glBillDesignerDraft || {};
  b.accentColor = hex;
  window._glBillDesignerDraft = b;
  const wrap = document.getElementById('glBdColorSwatches');
  if (wrap) {
    wrap.querySelectorAll('button[data-hex]').forEach(el => {
      el.style.border = el.dataset.hex === hex ? '2.5px solid #d4af37' : '1px solid #cbd5e1';
    });
  }
  const cp = document.getElementById('glBdColorPicker');
  if (cp && /^#[0-9a-f]{6}$/i.test(hex)) cp.value = hex;
  window.glBillDesignerRenderPreview();
};
window.glBillDesignerUpdate = function (key, val) {
  const b = window._glBillDesignerDraft || {};
  if (['fontScale', 'totalScale', 'pageMarginMm', 'printDarkness', 'logoWidthPx', 'headerBannerHeightPx', 'headerBannerWidthPct', 'prePrintedTopMm'].includes(key)) b[key] = Number(val) || 0;
  else if (typeof val === 'boolean') b[key] = val;
  else b[key] = String(val || '');
  if (key === 'printDarkness') b.printDarkness = Math.max(1, Math.min(15, Math.round(Number(b.printDarkness) || 10)));
  if (key === 'prePrintedTopMm') b.prePrintedTopMm = Math.max(10, Math.min(75, Math.round(Number(b.prePrintedTopMm) || 38)));
  if (key === 'logoWidthPx') b.logoWidthPx = Math.max(28, Math.min(280, Math.round(Number(b.logoWidthPx) || 84)));
  if (key === 'headerBannerHeightPx') b.headerBannerHeightPx = Math.max(36, Math.min(280, Math.round(Number(b.headerBannerHeightPx) || 115)));
  if (key === 'headerBannerWidthPct') b.headerBannerWidthPct = Math.max(40, Math.min(100, Math.round(Number(b.headerBannerWidthPct) || 100)));
  window._glBillDesignerDraft = b;
  const fIn = document.getElementById('glBdFontNum'); if (fIn && document.activeElement !== fIn) fIn.value = b.fontScale || 100;
  const tIn = document.getElementById('glBdTotNum'); if (tIn && document.activeElement !== tIn) tIn.value = b.totalScale || 115;
  const mIn = document.getElementById('glBdMargNum'); if (mIn && document.activeElement !== mIn) mIn.value = b.pageMarginMm ?? 6;
  const pIn = document.getElementById('glBdPreGapNum'); if (pIn && document.activeElement !== pIn) pIn.value = b.prePrintedTopMm ?? 38;
  const dSl = document.getElementById('glBdDarkSlider'); if (dSl && document.activeElement !== dSl) dSl.value = b.printDarkness ?? 10;
  const dLb = document.getElementById('glBdDarkLbl'); if (dLb) dLb.textContent = glDarknessLabel(b.printDarkness ?? 10);
  window.glBillDesignerRenderPreview();
};
window._glBdDragBlocks = true;
window.glBillDesignerSetZoomMode = function (mode) {
  const b = window._glBillDesignerDraft || {};
  b.previewZoomMode = mode === '100' ? '100' : 'fit';
  window._glBillDesignerDraft = b;
  document.getElementById('glBdZoomFitBtn')?.classList.toggle('is-on', b.previewZoomMode !== '100');
  document.getElementById('glBdZoom100Btn')?.classList.toggle('is-on', b.previewZoomMode === '100');
  window.glBillDesignerRenderPreview();
};
window.glBillDesignerToggleDragBlocks = function () {
  window._glBdDragBlocks = window._glBdDragBlocks === false;
  const btn = document.getElementById('glBdDragModeBtn');
  if (btn) {
    btn.classList.toggle('is-on', window._glBdDragBlocks);
    btn.textContent = window._glBdDragBlocks ? '✋ Drag ON' : '🔒 Drag OFF';
  }
  window.glBillDesignerRenderPreview();
};
window.glBillDesignerResetAssetPos = function (kind) {
  const b = window._glBillDesignerDraft || {};
  if (kind === 'logo') {
    b.logoFreePos = false;
    b.logoX = 4;
    b.logoY = 4;
  } else {
    b.bannerX = 0;
    b.bannerY = 0;
  }
  window._glBillDesignerDraft = b;
  window.glBillDesignerRenderPreview();
};
window.glBillDesignerResetAllOffsets = function () {
  const b = window._glBillDesignerDraft || {};
  b.sectionOffsets = {};
  b.logoFreePos = false;
  b.logoX = 4;
  b.logoY = 4;
  b.bannerX = 0;
  b.bannerY = 0;
  window._glBillDesignerDraft = b;
  window.glBillDesignerRenderPreview();
  if (typeof say === 'function') say('Reset all dragged Logo, Header & Section offsets.');
};
window.glBillDesignerClearImage = function (kind) {
  const b = window._glBillDesignerDraft || {};
  if (kind === 'logo') {
    b.logoDataUrl = '';
    b.logoFreePos = false;
  } else if (kind === 'qr') {
    b.customQrDataUrl = '';
  } else {
    b.headerBannerDataUrl = '';
  }
  window._glBillDesignerDraft = b;
  window.glRenderPrintFormatDesignerModal();
};
window.glBillDesignerUploadImage = function (inputEl, kind) {
  const file = inputEl?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const rawUrl = String(reader.result || '');
    const img = new Image();
    img.onload = () => {
      const maxW = kind === 'banner' ? 1200 : (kind === 'qr' ? 320 : 520);
      const maxH = kind === 'banner' ? 420 : 320;
      const ratio = Math.min(1, maxW / Math.max(1, img.width), maxH / Math.max(1, img.height));
      const cw = Math.max(1, Math.round(img.width * ratio));
      const ch = Math.max(1, Math.round(img.height * ratio));
      const cnv = document.createElement('canvas');
      cnv.width = cw;
      cnv.height = ch;
      const ctx = cnv.getContext('2d');
      ctx.clearRect(0, 0, cw, ch);
      ctx.drawImage(img, 0, 0, cw, ch);
      const compressed = cnv.toDataURL('image/png');
      const b = window._glBillDesignerDraft || {};
      if (kind === 'logo') {
        b.logoDataUrl = compressed;
        if (!b.logoWidthPx) b.logoWidthPx = 84;
      } else if (kind === 'qr') {
        b.customQrDataUrl = compressed;
        b.showBankQR = true;
      } else {
        b.headerBannerDataUrl = compressed;
        if (!b.headerBannerHeightPx) b.headerBannerHeightPx = 115;
        if (b.hideTextHeaderWithBanner === undefined) b.hideTextHeaderWithBanner = true;
      }
      if (b.docType === 'estimate' && !/thermal/i.test(b.paperFormat || '')) b.docType = 'bill';
      window._glBillDesignerDraft = b;
      if (typeof say === 'function') {
        say(kind === 'logo'
          ? '✓ Logo uploaded! Drag it anywhere on the Live Preview and click Save Bill.'
          : kind === 'qr'
            ? '✓ Custom UPI QR image uploaded & active on Sales Bills!'
            : '✓ Full Header Banner uploaded! Adjust height or drag on Live Preview and click Save Bill.');
      }
      window.glRenderPrintFormatDesignerModal();
    };
    img.src = rawUrl;
  };
  reader.readAsDataURL(file);
};
window.glBindBillPreviewDrag = function (box) {
  if (!box || box._glBdDragBound) return;
  box._glBdDragBound = true;
  let st = null;
  box.addEventListener('pointerdown', (ev) => {
    if (window._glBdDragBlocks === false) return;
    if (ev.target?.closest('button,input,select')) return;
    const assetEl = ev.target?.closest('[data-bd-drag]');
    const secEl = !assetEl ? ev.target?.closest('[data-bd-drag-sec]') : null;
    if (!assetEl && !secEl) return;
    const sheet = box.querySelector('.gl-bd-sheet');
    if (!sheet) return;
    const scale = Number(sheet.dataset.scale) || 1;
    const b = window._glBillDesignerDraft || {};
    if (assetEl) {
      const kind = assetEl.dataset.bdDrag;
      const hdrBox = sheet.querySelector('.gl-bd-header-zone') || sheet;
      const rect = hdrBox.getBoundingClientRect();
      const elRect = assetEl.getBoundingClientRect();
      const initX = kind === 'logo'
        ? (b.logoFreePos ? (Number(b.logoX) || 0) : Math.max(0, Math.min(90, ((elRect.left - rect.left) / Math.max(1, rect.width)) * 100)))
        : (Number(b.bannerX) || 0);
      const initY = kind === 'logo'
        ? (b.logoFreePos ? (Number(b.logoY) || 0) : Math.round((elRect.top - rect.top) / scale))
        : (Number(b.bannerY) || 0);
      st = { mode: 'asset', kind, el: assetEl, hdrW: Math.max(100, rect.width / scale), scale, startClientX: ev.clientX, startClientY: ev.clientY, initX, initY, moved: false };
    } else if (secEl) {
      const secKey = secEl.dataset.bdDragSec;
      const curOff = (b.sectionOffsets && b.sectionOffsets[secKey]) || { x: 0, y: 0 };
      st = { mode: 'sec', secKey, el: secEl, scale, startClientX: ev.clientX, startClientY: ev.clientY, initX: Number(curOff.x) || 0, initY: Number(curOff.y) || 0, moved: false };
    }
    if (st) {
      st.el.setPointerCapture?.(ev.pointerId);
      st.el.style.cursor = 'grabbing';
    }
  });
  box.addEventListener('pointermove', (ev) => {
    if (!st) return;
    const dx = (ev.clientX - st.startClientX) / st.scale;
    const dy = (ev.clientY - st.startClientY) / st.scale;
    if (!st.moved && Math.hypot(dx, dy) < 2.5) return;
    st.moved = true;
    const b = window._glBillDesignerDraft || {};
    if (st.mode === 'asset') {
      if (st.kind === 'logo') {
        b.logoFreePos = true;
        b.logoX = Number(Math.max(0, Math.min(92, st.initX + (dx / st.hdrW) * 100)).toFixed(1));
        b.logoY = Math.round(Math.max(-16, Math.min(200, st.initY + dy)));
        st.el.style.position = 'absolute';
        st.el.style.left = b.logoX + '%';
        st.el.style.top = b.logoY + 'px';
        st.el.style.zIndex = '5';
      } else {
        b.bannerX = Math.round(Math.max(-160, Math.min(160, st.initX + dx)));
        b.bannerY = Math.round(Math.max(-30, Math.min(120, st.initY + dy)));
        st.el.style.transform = 'translate(' + b.bannerX + 'px,' + b.bannerY + 'px)';
      }
    } else if (st.mode === 'sec') {
      b.sectionOffsets = Object.assign({}, b.sectionOffsets || {});
      const nx = Math.round(Math.max(-180, Math.min(180, st.initX + dx)));
      const ny = Math.round(Math.max(-120, Math.min(160, st.initY + dy)));
      b.sectionOffsets[st.secKey] = { x: nx, y: ny };
      st.el.style.transform = 'translate(' + nx + 'px,' + ny + 'px)';
    }
    window._glBillDesignerDraft = b;
  });
  const endDrag = () => {
    if (!st) return;
    const wasMoved = st.moved;
    st.el.style.cursor = 'grab';
    st = null;
    if (wasMoved) window.glBillDesignerRenderPreview();
  };
  box.addEventListener('pointerup', endDrag);
  box.addEventListener('pointercancel', endDrag);
};
window._glBdSelectedSec = 'headerTitle';
window._GL_BD_SEC_META = {
  headerTitle: { label: 'Shop Name / Title', key: 'headerPt', basePt: 14.0, scaleKind: 'body' },
  headerSub: { label: 'Tagline & Invoice Meta', key: 'metaPt', basePt: 9.5, scaleKind: 'body' },
  customer: { label: 'Customer Name & Phone', key: 'customerPt', basePt: 10.0, scaleKind: 'body' },
  tableHead: { label: 'Table Column Headers', key: 'tableHeadPt', basePt: 9.0, scaleKind: 'body' },
  tableBody: { label: 'Items Table Text', key: 'tableBodyPt', basePt: 9.5, scaleKind: 'body' },
  total: { label: 'Grand Total / Net Payable', key: 'totalPt', basePt: 14.0, scaleKind: 'total' },
  footer: { label: 'Footer Terms & Signature', key: 'footerPt', basePt: 8.5, scaleKind: 'body' }
};
window.glBillGetSecPt = function (b, sec) {
  const m = window._GL_BD_SEC_META[sec] || window._GL_BD_SEC_META.headerTitle;
  const saved = Number(b?.[m.key] || 0);
  if (saved >= 6 && saved <= 36) return Math.round(saved * 2) / 2;
  const sc = m.scaleKind === 'total'
    ? (Math.max(80, Math.min(180, Number(b?.totalScale) || 115)) / 100)
    : (Math.max(70, Math.min(160, Number(b?.fontScale) || 100)) / 100);
  return Math.max(6, Math.min(36, Math.round(m.basePt * sc * 2) / 2));
};
window.glBillDesignerSelectSection = function (sec) {
  const norm = sec === 'header' ? 'headerTitle' : (sec === 'table' ? 'tableBody' : (window._GL_BD_SEC_META[sec] ? sec : 'headerTitle'));
  window._glBdSelectedSec = norm;
  window.glBillDesignerRenderPreview();
};
window.glBillDesignerSetSecPt = function (ptRaw) {
  const b = window._glBillDesignerDraft || {};
  const num = Number(ptRaw);
  if (!Number.isFinite(num) || num < 4) return;
  const ptVal = Math.max(6, Math.min(36, Math.round(num * 2) / 2));
  const isEstDoc = (b.docType || 'estimate') === 'estimate';
  if (isEstDoc) {
    // Locked Option A quotation: map pt cleanly to fontScale (base 10pt = 100%) so Option A proportions stay intact!
    b.fontScale = Math.max(75, Math.min(125, Math.round((ptVal / 10) * 100)));
    window._glBillDesignerDraft = b;
    const fIn = document.getElementById('glBdFontNum'); if (fIn) fIn.value = b.fontScale;
    window.glBillDesignerRenderPreview();
    return;
  }
  const sec = window._glBdSelectedSec || 'headerTitle';
  const m = window._GL_BD_SEC_META[sec] || window._GL_BD_SEC_META.headerTitle;
  b[m.key] = ptVal;
  window._glBillDesignerDraft = b;
  const inp = document.getElementById('glBdSecPtInput'); if (inp && document.activeElement !== inp) inp.value = ptVal;
  const rd = document.getElementById('glBdSecPtReadout'); if (rd) rd.textContent = ptVal.toFixed(1) + ' pt';
  window.glBillDesignerRenderPreview();
};
window.glBillDesignerNudgeSecPt = function (deltaPt) {
  const b = window._glBillDesignerDraft || {};
  const isEstDoc = (b.docType || 'estimate') === 'estimate';
  const curPt = isEstDoc
    ? Number(((Math.max(75, Math.min(125, Number(b.fontScale) || 100)) / 100) * 10).toFixed(1))
    : window.glBillGetSecPt(b, window._glBdSelectedSec || 'headerTitle');
  const next = Math.max(6, Math.min(36, Math.round((curPt + deltaPt) * 2) / 2));
  const inp = document.getElementById('glBdSecPtInput'); if (inp) inp.value = next;
  window.glBillDesignerSetSecPt(next);
};
window.glBillDesignerResetSecPt = function () {
  const b = window._glBillDesignerDraft || {};
  const isEstDoc = (b.docType || 'estimate') === 'estimate';
  if (isEstDoc) {
    b.fontScale = 100;
  } else {
    const m = window._GL_BD_SEC_META[window._glBdSelectedSec || 'headerTitle'];
    if (m) delete b[m.key];
  }
  window._glBillDesignerDraft = b;
  window.glBillDesignerRenderPreview();
};
window.glBillInspectClickedText = function (ev) {
  const target = ev?.target;
  if (!target || target.closest('button')) return;
  const cs = window.getComputedStyle ? window.getComputedStyle(target) : null;
  const px = cs ? parseFloat(cs.fontSize) : 13;
  const fam = cs ? String(cs.fontFamily || 'Consolas').split(',')[0].replace(/['"]/g, '').trim() : 'Consolas';
  const pt = Math.max(6, Math.round(px * 0.75 * 2) / 2);
  const txt = String(target.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 26);
  const infoEl = document.getElementById('glBdSelSizeInfo');
  const ptRd = document.getElementById('glBdSecPtReadout');
  const fBadge = document.getElementById('glBdActiveFontBadge');
  if (fBadge) fBadge.textContent = 'Font: ' + fam;
  if (infoEl && txt) infoEl.textContent = '"' + txt + '" · ' + pt.toFixed(1) + ' pt';
  if (ptRd) ptRd.textContent = fam + ' · ' + pt.toFixed(1) + ' pt';
};
window.glBillDesignerNudgeScale = function (key, delta, minV, maxV) {
  const b = window._glBillDesignerDraft || {};
  const def = key === 'pageMarginMm' ? 6 : (key === 'printDarkness' ? 10 : (key === 'prePrintedTopMm' ? 38 : 100));
  b[key] = Math.max(minV, Math.min(maxV, Number(b[key] ?? def) + delta));
  window._glBillDesignerDraft = b;
  const fIn = document.getElementById('glBdFontNum'); if (fIn) fIn.value = b.fontScale || 100;
  const tIn = document.getElementById('glBdTotNum'); if (tIn) tIn.value = b.totalScale || 115;
  const mIn = document.getElementById('glBdMargNum'); if (mIn) mIn.value = b.pageMarginMm ?? 6;
  const pIn = document.getElementById('glBdPreGapNum'); if (pIn) pIn.value = b.prePrintedTopMm ?? 38;
  const dSl = document.getElementById('glBdDarkSlider'); if (dSl) dSl.value = b.printDarkness ?? 10;
  const dLb = document.getElementById('glBdDarkLbl'); if (dLb) dLb.textContent = glDarknessLabel(b.printDarkness ?? 10);
  window.glBillDesignerRenderPreview();
};
window.glBillDesignerBuildOptionASampleModel = function (b) {
  const curGold = n(typeof db !== 'undefined' && db?.rates?.gold22) || 12850;
  const curSilver = n(typeof db !== 'undefined' && db?.rates?.silverBoard) || n(typeof db !== 'undefined' && db?.rates?.silver) || 102;
  const gross = 25.450, less = 1.250, net = 24.200, wstPct = 12.5, rate = curGold, mc = 20570;
  const stoneAmt = b.showStones !== false ? 4500 : 0;
  const goldAmt = pdfRound(net * rate);
  const wstAmt = pdfRound(goldAmt * wstPct / 100);
  const sub = pdfRound(goldAmt + wstAmt + mc + stoneAmt);
  const gstAmt = pdfRound(sub * 0.03);
  const purch = pdfRound(sub + gstAmt);
  const exch = b.showExchange !== false ? 42500 : 0;
  const netPay = pdfRound(purch - exch);
  const d = new Date();
  const valid = new Date(d.getTime() + 2 * 86400000);
  const pad2 = x => String(x).padStart(2, '0');
  const validStr = valid.getFullYear() + '-' + pad2(valid.getMonth() + 1) + '-' + pad2(valid.getDate());
  return {
    kind: 'estimate',
    retail: true,
    title: 'ESTIMATION / QUOTATION',
    entityLabel: 'Customer',
    entityName: 'Ananya Sharma',
    customerPhone: '9840123456',
    reference: 'Q-MXBINKAE',
    date: d.toLocaleString('en-IN'),
    validUntil: validStr,
    goldRate: curGold,
    silverRate: curSilver,
    invoiceItems: [{
      product: 'Gold Necklace Set',
      metalType: 'Gold',
      purity: '91.6%',
      huid: 'AB12CD',
      pieces: 1,
      grossWeight: gross,
      lessWeight: less,
      stoneWeight: less,
      netWeight: net,
      wastage: wstPct,
      wastageMode: 'percent',
      wastageAmount: wstAmt,
      rate,
      makingTotal: mc,
      stoneAmount: stoneAmt,
      subtotal: sub
    }],
    exchange: b.showExchange !== false ? [{
      type: 'Old Gold',
      product: 'Old Gold',
      grossWeight: 4.000,
      weight: 4.000,
      netWeight: 4.000,
      testingPurity: 88,
      rate: 10625,
      amount: exch
    }] : [],
    totals: [
      ...(exch > 0 ? [['Old exchange (Old Gold)', '− ' + pdfMoney(exch)]] : []),
      ['Items total', pdfMoney(sub)],
      ['GST 3%', pdfMoney(gstAmt)],
      ['Purchase value', pdfMoney(purch)],
      ['NET ESTIMATE PAYABLE', pdfMoney(netPay), true]
    ]
  };
};
function glMakeUpiQrDataUrl(upiUri, px = 96, qrStyle = 'square') {
  try {
    if (!upiUri || typeof document === 'undefined' || typeof window.QRCode !== 'function') return '';
    if (typeof window.glDrawStyledQrOnCanvas === 'function') {
      const hiPx = Math.max(160, Math.round(Number(px || 96) * 2));
      const cnv = document.createElement('canvas');
      cnv.width = hiPx;
      cnv.height = hiPx;
      const ctx = cnv.getContext('2d');
      if (ctx) {
        const res = window.glDrawStyledQrOnCanvas(ctx, String(upiUri), 0, 0, hiPx, 'M', 0, qrStyle || 'square');
        if (res) return cnv.toDataURL('image/png');
      }
    }
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;left:-9999px;top:-9999px;width:' + px + 'px;height:' + px + 'px';
    document.body.appendChild(box);
    new window.QRCode(box, { text: String(upiUri), width: px, height: px, colorDark: '#000000', colorLight: '#ffffff', correctLevel: window.QRCode.CorrectLevel?.M || 0 });
    const cnv = box.querySelector('canvas');
    const url = cnv ? cnv.toDataURL('image/png') : (box.querySelector('img')?.src || '');
    box.remove();
    return url;
  } catch (_) { return ''; }
}
window.glBuildSouthIndiaBillHtml = function (model, c, template, previewCtx = null) {
  const b = previewCtx?.b || c?.billDesign || {};
  const isP = !!previewCtx;
  const tpl = String(template || 'south-a4-heritage');
  const isA5 = tpl.startsWith('south-a5-');
  const isLand = tpl === 'south-a4-ledger' || tpl === 'south-a5-wide';
  const isBoutique = tpl === 'south-a4-boutique';
  const isMinimalPre = tpl === 'south-a5-minimal' || !!b.prePrintedHeader;
  const isExpress = tpl === 'south-a5-express';
  const accent = previewCtx?.accent || b.accentColor || (isBoutique ? '#1e3a5f' : '#0f4c32');
  const tintBg = isBoutique ? '#f8f5ec' : '#f2f7f4';
  const softRowBg = isBoutique ? '#fcfbf7' : '#f8fbf9';
  const hdrPt = previewCtx ? previewCtx.hdrPt : (Number(b.headerPt) > 0 ? Number(b.headerPt) : (isA5 ? 12.5 : 15));
  const metaPt = previewCtx ? previewCtx.metaPt : (Number(b.metaPt) > 0 ? Number(b.metaPt) : (isA5 ? 8.2 : 9.2));
  const custPt = previewCtx ? previewCtx.custPt : (Number(b.customerPt) > 0 ? Number(b.customerPt) : (isA5 ? 8.3 : 9.5));
  const thPt = previewCtx ? previewCtx.thPt : (Number(b.tableHeadPt) > 0 ? Number(b.tableHeadPt) : (isA5 ? 7.4 : 8.4));
  const tdPt = previewCtx ? previewCtx.tdPt : (Number(b.tableBodyPt) > 0 ? Number(b.tableBodyPt) : (isA5 ? 7.6 : 8.6));
  const totPt = previewCtx ? previewCtx.totPt : (Number(b.totalPt) > 0 ? Number(b.totalPt) : (isA5 ? 10 : 12));
  const footPt = previewCtx ? previewCtx.footPt : (Number(b.footerPt) > 0 ? Number(b.footerPt) : (isA5 ? 7.4 : 8.2));
  const tblThPt = (isA5 && !isLand) ? Math.min(thPt, 7.0) : Math.min(thPt, 8.0);
  const tblTdPt = (isA5 && !isLand) ? Math.min(tdPt, 7.2) : Math.min(tdPt, 8.2);
  const boxPt = (isA5 && !isLand) ? Math.min(tdPt, 7.4) : Math.min(tdPt, 8.4);
  const netTotPt = (isA5 && !isLand) ? Math.min(totPt, 9.8) : Math.min(totPt, 11.4);
  const wrapCss = previewCtx ? previewCtx.cellWrapCss : (b.wrapText === false ? 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis;' : 'white-space:normal;word-break:break-word;');
  const secRing = previewCtx ? previewCtx.secRing : (() => '');
  const offCss = previewCtx ? previewCtx.offCss : (() => '');
  const secAttr = (sec, titleTxt) => isP ? (' data-bd-drag-sec="' + sec + '" onclick="event.stopPropagation();glBillDesignerSelectSection(\'' + sec + '\')" title="' + esc(titleTxt) + '" ') : '';

  const showRateStrip = (isP ? b.showRateStrip : c.showRateStrip) !== false;
  const showPanState = (isP ? b.showPanState : c.showPanState) !== false;
  const showHallmark = (isP ? b.showHallmark : c.showHallmark) !== false;
  const showHsnSummary = (isP ? b.showHsnSummary : c.showHsnSummary) !== false;
  const showChitSummary = (isP ? b.showChitSummary : c.showChitSummary) !== false;
  const showAmountWords = (isP ? b.showAmountWords : c.showAmountWords) !== false;
  const showGrossLess = (isP ? b.showGrossLess : c.showGrossLess) !== false;
  const showNet = (isP ? b.showNetWeight : c.showNetWeight) !== false;
  const showWst = ((isP ? b.showWastage : c.showWastage) !== false) && ((isP ? b.showVa : c.showVa) !== false);
  const showMc = (isP ? b.showMaking : c.showMaking) !== false;
  const showRate = (isP ? b.showRate : c.showRate) !== false;
  const showHuid = (isP ? b.showHuid : c.showHuid) !== false;
  const showModel = !!(isP ? b.showModel : c.showModel);
  const showExch = (isP ? b.showExchange : c.showExchange) !== false;
  const showBankQR = (isP ? b.showBankQR : c.showBankQR) !== false;
  const showTerms = (isP ? b.showTerms : c.showTerms) !== false;
  const showSig = b.showSignature !== false;
  const topMm = Math.max(10, Math.min(75, Number(b.prePrintedTopMm ?? 38) || 38));

  const shopName = c.shopName || b.shopName || 'GOLDLEAF JEWELLERY';
  const shopAddr = c.address || '124 Raja Street, Town Hall, Coimbatore - 641001';
  const shopPhone = c.phone || '+91 98401 23456';
  const shopGstin = c.gstNumber || '33AABCG1234F1Z5';
  const shopPan = b.shopPan || c.shopPan || 'AABCG1234F';
  const shopState = b.shopStateCode || c.shopStateCode || '33 - Tamil Nadu';
  const tagline = b.headerText || c.headerText || 'BIS 916 HALLMARKED JEWELLERY SHOWROOM';

  const g24 = n(typeof db !== 'undefined' && db?.rates?.gold24) || n(model?.goldRate24) || Math.round((n(model?.goldRate) || n(typeof db !== 'undefined' && db?.rates?.gold22) || 7450) * 24 / 22);
  const g22 = n(typeof db !== 'undefined' && db?.rates?.gold22) || n(model?.goldRate) || 7450;
  const g18 = n(typeof db !== 'undefined' && db?.rates?.gold18) || Math.round(g24 * 18 / 24);
  const slv = n(typeof db !== 'undefined' && db?.rates?.silverBoard) || n(typeof db !== 'undefined' && db?.rates?.silver) || n(model?.silverRate) || 98;

  const items = model?.invoiceItems?.length ? model.invoiceItems : (model?.item ? [model.item] : [
    { product: '916 Temple Haram Set', model: 'Haram-01', hsn: '7113', huid: 'KL89PQ', pieces: 1, grossWeight: 25.450, lessWeight: 1.250, netWeight: 24.200, purity: '22K', rate: g22, wastage: 12.5, makingTotal: 18500, hallmark: 250, stoneAmount: 4500, subtotal: 247510 },
    { product: 'Gold Studded Ring', model: 'Ring-22K', hsn: '7113', huid: 'TN42AB', pieces: 1, grossWeight: 4.250, lessWeight: 0.150, netWeight: 4.100, purity: '22K', rate: g22, wastage: 10.0, makingTotal: 2400, hallmark: 150, stoneAmount: 1200, subtotal: 39100 }
  ]);
  const taxableSum = pdfRound(items.reduce((s, it) => s + n(it.subtotal || it.amount), 0));
  const cgstAmt = pdfRound(taxableSum * 0.015);
  const sgstAmt = pdfRound(taxableSum * 0.015);
  const exList = showExch ? (model?.exchange || []) : [];
  const exAmt = pdfRound(exList.reduce((s, x) => s + n(x.amount), 0));
  const chitPaidAmt = showChitSummary ? n(model?.chit?.amount || (isP ? 25000 : 0)) : 0;
  const grandTotal = Math.max(0, pdfRound(taxableSum + cgstAmt + sgstAmt - exAmt - chitPaidAmt));

  const colBorder = previewCtx ? previewCtx.tdBorder : 'border:1px solid #cbd5e1';
  const hdrBorder = previewCtx ? previewCtx.thBorder : ('border-top:1.5px solid ' + accent + ';border-bottom:1.5px solid ' + accent + ';border-left:1px solid #cbd5e1;border-right:1px solid #cbd5e1');

  const logoW = Math.max(28, Math.min(240, Number(b.logoWidthPx) || (isA5 ? 54 : 74)));
  const bannerHtml = previewCtx?.bannerHtml || (b.headerBannerDataUrl
    ? '<div style="margin-bottom:5px;text-align:' + esc(b.headerAlign || 'center') + '"><img src="' + b.headerBannerDataUrl + '" alt="Header" style="width:' + (Number(b.headerBannerWidthPct) || 100) + '%;max-height:' + (Number(b.headerBannerHeightPx) || (isA5 ? 78 : 115)) + 'px;object-fit:contain;display:inline-block"></div>'
    : '');
  const logoHtml = previewCtx?.logoHtml || (b.logoDataUrl
    ? '<div style="display:inline-block;margin-bottom:4px"><img src="' + b.logoDataUrl + '" alt="Logo" style="width:' + logoW + 'px;height:auto;max-height:110px;object-fit:contain;display:block"></div>'
    : '');
  const hideTxtHdr = !!(b.headerBannerDataUrl && b.hideTextHeaderWithBanner !== false);

  const headerZone = isMinimalPre
    ? '<div style="height:' + topMm + 'mm;box-sizing:border-box;' + (isP ? 'border:1px dashed #cbd5e1;border-radius:6px;display:flex;align-items:center;justify-content:center;color:#64748b;font-size:9px;background:#fafaf9;' : '') + 'margin-bottom:6px">' + (isP ? ('PRE-PRINTED LETTERHEAD SPACE (' + topMm + ' mm · Hidden on Paper)') : '') + '</div>'
    : '<div style="position:relative;padding:' + (isA5 ? '6px 8px' : '9px 12px') + ';margin-bottom:' + (isA5 ? '6px' : '8px') + ';background:' + tintBg + ';border:1.5px solid ' + accent + ';border-bottom:3px double ' + accent + ';border-radius:6px;text-align:' + esc(b.headerAlign || 'left') + '">'
      + bannerHtml
      + '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">'
      + '<div style="flex:1;min-width:160px">'
      + logoHtml
      + (hideTxtHdr ? '' : (
          '<div' + secAttr('headerTitle', 'Shop Title') + ' style="' + secRing('headerTitle') + 'font-size:' + hdrPt.toFixed(1) + 'pt;font-weight:' + (b.boldHeaders !== false ? '900' : '700') + ';color:' + accent + ';letter-spacing:.4px">' + esc(shopName) + '</div>'
          + '<div' + secAttr('headerSub', 'Shop Address & Meta') + ' style="' + secRing('headerSub') + 'font-size:' + metaPt.toFixed(1) + 'pt;color:#334155;line-height:1.32;margin-top:2px">'
          + '<div>' + esc(shopAddr) + '</div>'
          + '<div>Ph: ' + esc(shopPhone) + ' · GSTIN: ' + esc(shopGstin) + (showPanState && shopPan ? (' · PAN: ' + esc(shopPan)) : '') + '</div>'
          + (tagline ? '<div style="font-weight:700;color:' + accent + '">' + esc(tagline) + '</div>' : '')
          + '</div>'
        ))
      + '</div>'
      + '<div style="text-align:right;flex-shrink:0">'
      + '<span style="display:inline-block;padding:' + (isA5 ? '3px 8px' : '4px 12px') + ';border:1.5px solid ' + accent + ';background:#ffffff;color:' + accent + ';font-weight:900;font-size:' + (isA5 ? '9px' : '11px') + ';border-radius:4px;letter-spacing:.6px">' + esc(model?.title || 'TAX INVOICE') + '</span>'
      + '<div style="font-size:' + (isA5 ? '7.5px' : '8.5px') + ';color:#475569;margin-top:3px">Original for Recipient</div>'
      + '</div></div></div>';

  const rateStripHtml = showRateStrip
    ? '<div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;padding:' + (isA5 ? '3px 6px' : '4px 10px') + ';margin-bottom:' + (isA5 ? '5px' : '7px') + ';background:#fdf9ed;border:1px solid #d4af37;border-radius:5px;font-size:' + (isA5 ? '7.5px' : '8.8px') + ';font-weight:700;color:#422c07;text-align:center">'
      + '<span>24K Gold: ₹' + Math.round(g24).toLocaleString('en-IN') + '/g</span>'
      + '<span>22K (916): ₹' + Math.round(g22).toLocaleString('en-IN') + '/g</span>'
      + '<span>18K Gold: ₹' + Math.round(g18).toLocaleString('en-IN') + '/g</span>'
      + '<span>999 Silver: ₹' + Math.round(slv).toLocaleString('en-IN') + '/g</span>'
      + '</div>'
    : '';

  const customerBox = '<div' + secAttr('customer', 'Customer & Bill Meta') + ' style="' + secRing('customer') + 'display:grid;grid-template-columns:1.25fr 1fr;gap:8px;padding:' + (isA5 ? '5px 7px' : '7px 10px') + ';margin-bottom:' + (isA5 ? '6px' : '8px') + ';border:1px solid #cbd5e1;border-radius:5px;background:' + softRowBg + ';font-size:' + custPt.toFixed(1) + 'pt;line-height:1.35;color:#111827">'
    + '<div>'
    + (b.showEstCustomerName !== false ? '<div><b>Customer:</b> ' + esc(model?.entityName || 'Smt. Kavitha Sundaram') + '</div>' : '')
    + (b.showEstCustomerPhone !== false ? '<div>' + esc(model?.entityDetails || '14/2 Gandhi Nagar, Madurai · Ph: 9840123456') + '</div>' : '')
    + (showPanState ? '<div><b>State:</b> ' + esc(model?.customerState || shopState) + (model?.customerPan ? (' · <b>PAN:</b> ' + esc(model.customerPan)) : '') + '</div>' : '')
    + '</div>'
    + '<div style="text-align:right">'
    + '<div><b>Invoice No:</b> ' + esc(model?.reference || 'INV-2026-1042') + '</div>'
    + '<div><b>Date:</b> ' + esc(model?.date || new Date().toLocaleDateString('en-IN')) + '</div>'
    + (showPanState ? '<div><b>Place of Supply:</b> ' + esc(shopState) + '</div>' : '')
    + '</div></div>';

  const compactTbl = isA5 && !isLand;
  const cols = compactTbl ? ['Sl', 'Item'] : ['Sl', 'Item / Description'];
  if (!isExpress) cols.push('HSN');
  cols.push('Pcs');
  if (showGrossLess && !isExpress) { cols.push(compactTbl ? 'Grs' : 'Grs g', compactTbl ? 'Less' : 'Less g'); }
  if (showNet) cols.push(compactTbl ? 'Net' : 'Net g');
  if (!isExpress) cols.push(compactTbl ? 'Pur' : 'Purity');
  if (showWst) cols.push('VA%');
  if (showRate && (!isA5 || isLand || tpl === 'south-a5-royal')) cols.push(compactTbl ? 'Rate' : 'Rate/g');
  if (showMc) cols.push(compactTbl ? 'MC ₹' : 'Making ₹');
  if (showHallmark && !isExpress) cols.push('HMK');
  cols.push(compactTbl ? 'Amt ₹' : 'Amount ₹');

  const bodyRows = items.map((it, idx) => {
    const netW = n(it.netWeight || it.weight);
    const grsW = n(it.grossWeight || it.weight || netW);
    const lesW = n(it.lessWeight || 0);
    const nameDesc = String(it.printName || it.product || 'Jewellery')
      + (showModel && it.model ? ' (' + it.model + ')' : '')
      + (showHuid && it.huid ? ' · HUID: ' + it.huid : '');
    const row = [String(idx + 1), nameDesc];
    if (!isExpress) row.push(String(it.hsn || '7113'));
    row.push(String(it.pieces || 1));
    if (showGrossLess && !isExpress) { row.push(fmt(grsW), fmt(lesW)); }
    if (showNet) row.push(fmt(netW));
    if (!isExpress) row.push(it.purity ? (String(it.purity).includes('K') || String(it.purity).includes('%') ? String(it.purity) : it.purity + 'K') : '22K');
    if (showWst) row.push((n(it.wastage) || 0) + '%');
    if (showRate && (!isA5 || isLand || tpl === 'south-a5-royal')) row.push(pdfMoney(it.rate || g22));
    if (showMc) row.push(pdfMoney(it.makingTotal || it.making || 0));
    if (showHallmark && !isExpress) row.push(pdfMoney(it.hallmark || it.hallmarkTotal || 0));
    row.push(pdfMoney(it.subtotal || it.amount || 0));
    return row;
  });

  const siTdFs = compactTbl ? '6.6px' : (isLand ? '8.2px' : '7.8px');
  const siThFs = compactTbl ? '6.5px' : (isLand ? '8.0px' : '7.6px');
  const siPad = compactTbl ? '2px 1.5px' : '2.5px 2px';
  const siHsnFs = compactTbl ? '6.6px' : '7.6px';
  const siHsnPad = compactTbl ? '1.5px 2px' : '2px 3px';

  const tableHtml = '<div style="margin-bottom:' + (isA5 ? '6px' : '9px') + ';overflow:hidden;width:100%">'
    + '<table style="width:100%!important;max-width:100%!important;min-width:0!important;border-collapse:collapse!important;table-layout:auto!important;margin:0!important">'
    + '<thead' + secAttr('tableHead', 'Table Header') + ' style="' + secRing('tableHead') + 'background:' + tintBg + ';color:' + accent + '">'
    + '<tr>' + cols.map((h, ci) => '<th class="' + (ci === 1 ? 'is-desc' : '') + '" style="padding:' + siPad + '!important;text-align:' + (ci <= 1 ? 'left' : 'right') + ';font-size:' + siThFs + '!important;line-height:1.15!important;min-width:0!important;font-weight:800;' + (ci === 1 ? 'white-space:normal!important;word-break:break-word!important;' : 'white-space:nowrap!important;') + hdrBorder + ';color:' + accent + '">' + esc(h) + '</th>').join('') + '</tr>'
    + '</thead>'
    + '<tbody' + secAttr('tableBody', 'Table Body') + ' style="' + secRing('tableBody') + '">'
    + bodyRows.map((rw, ri) => '<tr style="background:' + (ri % 2 === 1 ? softRowBg : '#ffffff') + '">' + rw.map((v, vi) => '<td class="' + (vi === 1 ? 'is-desc' : '') + '" style="padding:' + siPad + '!important;text-align:' + (vi <= 1 ? 'left' : 'right') + ';font-size:' + siTdFs + '!important;line-height:1.18!important;min-width:0!important;' + (vi === 1 ? 'white-space:normal!important;word-break:break-word!important;' : 'white-space:nowrap!important;') + colBorder + ';color:#111827">' + esc(v) + '</td>').join('') + '</tr>').join('')
    + '</tbody></table></div>';

  const hsnHtml = showHsnSummary
    ? '<div class="gl-si-hsn" style="border:1px solid #cbd5e1;border-radius:5px;padding:' + (isA5 ? '4px 5px' : '6px 8px') + ';background:#ffffff;margin-bottom:5px;font-size:' + (isA5 ? '7px' : '8px') + ';overflow:hidden">'
      + '<b style="color:' + accent + ';display:block;margin-bottom:3px">HSN GST Tax Summary</b>'
      + '<table style="width:100%!important;max-width:100%!important;min-width:0!important;border-collapse:collapse!important;font-size:inherit"><thead><tr style="background:' + tintBg + '"><th style="padding:' + siHsnPad + '!important;font-size:' + siHsnFs + '!important;min-width:0!important;border:1px solid #cbd5e1;text-align:left">HSN</th><th style="padding:' + siHsnPad + '!important;font-size:' + siHsnFs + '!important;min-width:0!important;border:1px solid #cbd5e1;text-align:right">Taxable ₹</th><th style="padding:' + siHsnPad + '!important;font-size:' + siHsnFs + '!important;min-width:0!important;border:1px solid #cbd5e1;text-align:right">CGST 1.5%</th><th style="padding:' + siHsnPad + '!important;font-size:' + siHsnFs + '!important;min-width:0!important;border:1px solid #cbd5e1;text-align:right">SGST 1.5%</th></tr></thead>'
      + '<tbody><tr><td style="padding:' + siHsnPad + '!important;font-size:' + siHsnFs + '!important;min-width:0!important;border:1px solid #cbd5e1">7113</td><td style="padding:' + siHsnPad + '!important;font-size:' + siHsnFs + '!important;min-width:0!important;border:1px solid #cbd5e1;text-align:right">' + pdfMoney(taxableSum) + '</td><td style="padding:' + siHsnPad + '!important;font-size:' + siHsnFs + '!important;min-width:0!important;border:1px solid #cbd5e1;text-align:right">' + pdfMoney(cgstAmt) + '</td><td style="padding:' + siHsnPad + '!important;font-size:' + siHsnFs + '!important;min-width:0!important;border:1px solid #cbd5e1;text-align:right">' + pdfMoney(sgstAmt) + '</td></tr></tbody></table></div>'
    : '';

  const wordsHtml = showAmountWords
    ? '<div style="border:1px solid #cbd5e1;border-radius:5px;padding:' + (isA5 ? '4px 6px' : '6px 8px') + ';background:' + softRowBg + ';font-size:' + (isA5 ? '7.5px' : '8.5px') + '"><b>Amount in Words:</b> ' + esc(pdfRupeesWords(model?.netAmount ?? grandTotal)) + '</div>'
    : '';

  const totalsRowsList = (model?.totals?.length && !isP)
    ? model.totals
    : [
        ['Items Taxable Value', pdfMoney(taxableSum)],
        ['CGST (1.5%) + SGST (1.5%)', pdfMoney(cgstAmt + sgstAmt)],
        ...(exAmt > 0 ? [['Old Gold Exchange Credit', '− ' + pdfMoney(exAmt)]] : []),
        ...(chitPaidAmt > 0 ? [['Chit Passbook Deduction', '− ' + pdfMoney(chitPaidAmt)]] : []),
        ['NET PAYABLE', pdfMoney(grandTotal), true]
      ];

  const totalsBoxHtml = '<div' + secAttr('total', 'Totals Box') + ' style="' + secRing('total') + 'border:1.5px solid ' + accent + ';border-radius:5px;padding:' + (isA5 ? '4px 6px' : '6px 9px') + ';background:' + softRowBg + ';min-width:0">'
    + totalsRowsList.map(([lbl, val, hi]) => hi
        ? ('<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;padding:4px 6px;margin-top:4px;background:' + tintBg + ';border:1.5px solid ' + accent + ';border-radius:4px"><b style="font-size:' + Math.max(7.6, netTotPt - 2.2).toFixed(1) + 'pt;color:' + accent + ';white-space:nowrap">' + esc(lbl) + '</b><b style="font-size:' + netTotPt.toFixed(1) + 'pt;color:' + accent + ';white-space:nowrap">' + esc(val) + '</b></div>')
        : ('<div style="display:flex;justify-content:space-between;align-items:baseline;gap:6px;padding:2px 0;font-size:' + boxPt.toFixed(1) + 'pt;border-bottom:1px dashed #e2e8f0"><span style="min-width:0">' + esc(lbl) + '</span><b style="white-space:nowrap;flex-shrink:0">' + esc(val) + '</b></div>')
      ).join('')
    + '</div>';

  const upiVal = String(c.upiId || b.upiId || '').trim();
  const upiUri = upiVal ? ('upi://pay?pa=' + upiVal + '&pn=' + encodeURIComponent(shopName) + '&cu=INR') : '';
  const qrImgUrl = b.customQrDataUrl || (upiUri ? glMakeUpiQrDataUrl(upiUri, isA5 ? 72 : 96, b.qrStyle || 'square') : '');
  const footerZone = (showTerms || showBankQR || showSig)
    ? '<div' + secAttr('footer', 'Footer & Signatures') + ' style="' + secRing('footer') + 'border-top:1.5px solid #cbd5e1;padding-top:' + (isA5 ? '5px' : '8px') + ';margin-top:auto;font-size:' + footPt.toFixed(1) + 'pt;color:#334155">'
      + '<div style="display:flex;justify-content:space-between;align-items:flex-end;gap:10px;flex-wrap:wrap">'
      + '<div style="flex:1;min-width:150px">'
      + (showTerms ? '<div><b>Declaration:</b> ' + esc(b.footerText || c.footerText || 'Certified 916 BIS Hallmarked Gold. Subject to local jurisdiction.') + '</div>' : '')
      + (showBankQR && (c.bankName || c.accountNo || b.upiId || c.upiId) ? ('<div style="margin-top:3px"><b>Bank:</b> ' + esc([c.bankName || 'Showroom Bank', c.accountNo ? ('A/c ' + c.accountNo) : '', c.ifsc ? ('IFSC ' + c.ifsc) : '', (b.upiId || c.upiId) ? ('UPI: ' + (b.upiId || c.upiId)) : ''].filter(Boolean).join(' · ')) + '</div>') : '')
      + '</div>'
      + (showBankQR ? ('<div style="padding:4px 7px;border:1px solid #94a3b8;border-radius:5px;text-align:center;background:#fff;flex-shrink:0">' + (qrImgUrl ? ('<img src="' + qrImgUrl + '" alt="UPI QR" style="width:' + (isA5 ? 46 : 62) + 'px;height:' + (isA5 ? 46 : 62) + 'px;display:block;margin:0 auto 2px;object-fit:contain">') : '<div style="font-size:15px">▣</div>') + '<div style="font-size:' + (isA5 ? '6.8px' : '7.8px') + ';font-weight:800;color:' + accent + '">Scan &amp; Pay UPI</div></div>') : '')
      + '</div>'
      + (showSig ? '<div style="display:flex;justify-content:space-between;margin-top:' + (isA5 ? '14px' : '24px') + ';padding-top:4px"><span style="border-top:1px solid #64748b;padding-top:2px;min-width:110px">Customer Signature</span><span style="border-top:1px solid #64748b;padding-top:2px;min-width:130px;text-align:right">For ' + esc(shopName) + ' (Auth. Sign)</span></div>' : '')
      + '</div>'
    : '';

  const siStyle = '<style>'
    + 'html body .gl-si-wrap.gl-si-wrap,html body .gl-si-wrap.gl-si-wrap *{box-sizing:border-box}'
    + 'html body .gl-si-wrap.gl-si-wrap table,#glBillDesignerPreview .gl-si-wrap table{width:100%!important;max-width:100%!important;min-width:0!important;border-collapse:collapse!important;margin:0!important}'
    + 'html body .gl-si-wrap.gl-si-wrap table th,html body .gl-si-wrap.gl-si-wrap table td,#glBillDesignerPreview .gl-si-wrap th,#glBillDesignerPreview .gl-si-wrap td{padding:2.5px 2px!important;font-size:7.6px!important;line-height:1.2!important;min-width:0!important;text-transform:none!important;white-space:nowrap!important}'
    + 'html body .gl-si-wrap.gl-si-wrap table th.is-desc,html body .gl-si-wrap.gl-si-wrap table td.is-desc,#glBillDesignerPreview .gl-si-wrap th.is-desc,#glBillDesignerPreview .gl-si-wrap td.is-desc{white-space:normal!important;word-break:break-word!important;max-width:130px}'
    + 'html body .gl-si-wrap.is-a5 table th,html body .gl-si-wrap.is-a5 table td,#glBillDesignerPreview .gl-si-wrap.is-a5 th,#glBillDesignerPreview .gl-si-wrap.is-a5 td{padding:2px 1.5px!important;font-size:6.5px!important;line-height:1.15!important}'
    + 'html body .gl-si-wrap.is-a5 table td.is-desc,#glBillDesignerPreview .gl-si-wrap.is-a5 td.is-desc{max-width:86px}'
    + 'html body .gl-si-wrap .gl-si-hsn table th,html body .gl-si-wrap .gl-si-hsn table td,#glBillDesignerPreview .gl-si-wrap .gl-si-hsn th,#glBillDesignerPreview .gl-si-wrap .gl-si-hsn td{padding:2px 3px!important;font-size:7.6px!important}'
    + 'html body .gl-si-wrap.is-a5 .gl-si-hsn table th,html body .gl-si-wrap.is-a5 .gl-si-hsn table td,#glBillDesignerPreview .gl-si-wrap.is-a5 .gl-si-hsn th,#glBillDesignerPreview .gl-si-wrap.is-a5 .gl-si-hsn td{padding:1.5px 2px!important;font-size:6.4px!important}'
    + '</style>';
  return siStyle + '<div class="gl-si-wrap' + (isA5 && !isLand ? ' is-a5' : '') + '" style="display:flex;flex-direction:column;height:100%;width:100%;min-width:0;' + offCss('sheet') + '">'
    + headerZone + rateStripHtml + customerBox + tableHtml
    + '<div style="display:grid;grid-template-columns:' + (isA5 && !isLand ? '1.02fr 1fr' : '1.12fr 1fr') + ';gap:' + (isA5 ? '6px' : '10px') + ';margin-bottom:' + (isA5 ? '6px' : '10px') + ';align-items:start">'
    + '<div style="min-width:0">' + hsnHtml + wordsHtml + '</div>'
    + '<div style="min-width:0">' + totalsBoxHtml + '</div>'
    + '</div>'
    + footerZone
    + '</div>';
};
window.glBillDesignerRenderPreview = function () {
  const box = document.getElementById('glBillDesignerPreview');
  const b = window._glBillDesignerDraft || {};
  if (!box) return;
  const isEstDoc = (b.docType || 'estimate') === 'estimate';
  const isThermal = isEstDoc || /thermal/i.test(b.paperFormat || '');
  const is58 = b.paperFormat === 'thermal-58';
  const isA5 = !isEstDoc && /a5/i.test(b.paperFormat || '');
  const dimText = is58 ? '58mm Roll (48mm print)' : (isThermal ? '80mm Roll (72mm · Option A)' : (isA5 ? 'A5 · 148 × 210 mm' : 'A4 · 210 × 297 mm'));
  const dimBadge = document.getElementById('glBdDimBadge');
  if (dimBadge) dimBadge.textContent = dimText;

  if ((isEstDoc || isThermal) && typeof pdfDocument === 'function') {
    // 1:1 EXACT LOCKED OPTION A 80mm / 58mm PREVIEW (identical across Eye Icon Modal View, POS Bill Designer & Print!)
    const curCfg = pdfConfig('retail');
    const liveCfg = Object.assign({}, curCfg, {
      estimateTemplate: is58 ? 'thermal-estimate-58' : 'thermal-estimate-80',
      shopName: b.shopName || curCfg.shopName,
      estimateBottomMargin: b.footerText || curCfg.estimateBottomMargin,
      footerText: b.footerText || curCfg.footerText,
      showGrossLess: !!b.showGrossLess,
      showNetWeight: !!b.showNetWeight,
      showWastage: !!b.showWastage,
      showWastageAmount: !!b.showWastageAmount,
      showMaking: !!b.showMaking,
      showRate: !!b.showRate,
      showHuid: !!b.showHuid,
      showStones: !!b.showStones,
      showOtherCharges: b.showOtherCharges !== false,
      showVa: b.showVa !== false,
      showModel: !!b.showModel,
      respectProductPrintFlags: b.respectProductPrintFlags !== false,
      showExchange: !!b.showExchange,
      showBankQR: false,
      showTerms: !!b.showTerms,
      showEstCustomerName: !!b.showEstCustomerName,
      showEstCustomerPhone: !!b.showEstCustomerPhone
    });
    const estModel = window.glBillDesignerBuildOptionASampleModel(b);
    const estTpl = is58 ? 'thermal-estimate-58' : 'thermal-estimate-80';
    const slipHtml = pdfDocument(estModel, liveCfg, estTpl);
    const activeEstPreset = window.glGetEst80SizePreset(b.estSizePreset || curCfg.estSizePreset || curCfg.billDesign?.estSizePreset || 'plus2');
    const sc = 1;
    const bdDark = Math.max(1, Math.min(15, Math.round(Number(b.printDarkness ?? 10) || 10)));
    const bdStroke = activeEstPreset.isModalView ? '0.16px' : (bdDark <= 6 ? '0.10px' : (bdDark <= 10 ? (0.15 + (bdDark - 6) * 0.025).toFixed(2) + 'px' : (0.25 + (bdDark - 10) * 0.065).toFixed(2) + 'px'));
    const bdWt = activeEstPreset.isModalView ? '400' : (bdDark >= 13 ? '700' : '600');
    const paperW = is58 ? '276px' : '376px';
    if (typeof window.glApplyCustomBillFormatCss === 'function') window.glApplyCustomBillFormatCss();

    const lblEl = document.getElementById('glBdSelSectionLbl');
    const infoEl = document.getElementById('glBdSelSizeInfo');
    const ctrlEl = document.getElementById('glBdSelControls');
    const optAPt = Number((activeEstPreset.body * 0.75).toFixed(1));
    const ptIn = document.getElementById('glBdSecPtInput'); if (ptIn && document.activeElement !== ptIn) ptIn.value = optAPt;
    const ptRd = document.getElementById('glBdSecPtReadout'); if (ptRd) ptRd.textContent = activeEstPreset.short + ' · ' + activeEstPreset.body.toFixed(1) + 'px';
    const fBadge = document.getElementById('glBdActiveFontBadge'); if (fBadge) fBadge.textContent = 'Preset: ' + activeEstPreset.short;
    if (lblEl && infoEl && ctrlEl) {
      lblEl.textContent = '🔒 ' + activeEstPreset.name + (activeEstPreset.isModalView ? ' (Exact Modal View · Ready to Print)' : ' (Equal 6-Col · Ready to Print)');
      infoEl.textContent = dimText + ' · ' + activeEstPreset.desc + ' · Ink ' + bdDark + '/15';
      ctrlEl.innerHTML = '<button type="button" data-est-preset="standard" class="gl-td-pill ' + (activeEstPreset.id === 'standard' ? 'is-on' : '') + '" onclick="glBillDesignerSelectEstPreset(\'standard\')">🧾 Quotation Option A (14.5px)</button>'
        + '<button type="button" data-est-preset="plus1" class="gl-td-pill ' + (activeEstPreset.id === 'plus1' ? 'is-on' : '') + '" onclick="glBillDesignerSelectEstPreset(\'plus1\')">🧾 Quotation Option B (+1 · 15.5px)</button>'
        + '<button type="button" data-est-preset="plus2" class="gl-td-pill ' + (activeEstPreset.id === 'plus2' ? 'is-on' : '') + '" onclick="glBillDesignerSelectEstPreset(\'plus2\')">🧾 Quotation Option C (+2 · 16.5px)</button>'
        + '<button type="button" data-est-preset="modalView" class="gl-td-pill ' + (activeEstPreset.id === 'modalView' ? 'is-on' : '') + '" onclick="glBillDesignerSelectEstPreset(\'modalView\')">🧾 Quotation Option D (Modal View · 13px)</button>'
        + '<button type="button" class="gl-td-pill ' + (!is58 ? 'is-on' : '') + '" onclick="glBillDesignerPillPick(\'paperFormat\',\'thermal-80\',null,\'80mm POS\')">80mm</button>'
        + '<button type="button" class="gl-td-pill ' + (is58 ? 'is-on' : '') + '" onclick="glBillDesignerPillPick(\'paperFormat\',\'thermal-58\',null,\'58mm Roll\')">58mm</button>'
        + '<button type="button" class="gl-td-pill ' + (b.showStones ? 'is-on' : '') + '" onclick="glBillDesignerUpdate(\'showStones\',' + (!b.showStones) + ')">Stone ₹</button>'
        + '<button type="button" class="gl-td-pill ' + (b.showExchange ? 'is-on' : '') + '" onclick="glBillDesignerUpdate(\'showExchange\',' + (!b.showExchange) + ')">Old Exchange</button>';
    }

    const bdRef = window._glBdSampleRef || null;
    const showBdSide = !!(bdRef?.dataUrl && (bdRef.mode || 'side') === 'side');
    const showBdOverlay = !!(bdRef?.dataUrl && bdRef.mode === 'overlay');
    const bdOp = Math.max(15, Math.min(85, Number(bdRef?.opacity) || 40)) / 100;
    const slipCardHtml = '<div class="gl-est-optA-paper" onclick="glBillInspectClickedText(event)" style="position:relative;cursor:pointer;width:min(' + paperW + ',100%);margin:0 auto;background:#ffffff;color:#000000;border-radius:12px;border:1.5px solid #cfc6b2;box-shadow:0 12px 30px rgba(0,0,0,.16);overflow:hidden">'
      + '<div style="padding:14px 14px 10px;background:#ffffff;color:#000000;font-family:Consolas,\'Lucida Console\',ui-monospace,SFMono-Regular,Menlo,monospace;font-size:' + (13 * sc).toFixed(1) + 'px;line-height:1.38;font-weight:' + bdWt + ';-webkit-text-stroke:' + bdStroke + ' #000">'
      + slipHtml
      + '</div>'
      + (showBdOverlay ? '<img class="gl-bd-ref-overlay" src="' + bdRef.dataUrl + '" alt="Sample Bill Overlay" style="position:absolute;inset:0;width:100%;height:100%;object-fit:fill;opacity:' + bdOp.toFixed(2) + ';pointer-events:none;mix-blend-mode:multiply">' : '')
      + '<div style="padding:7px 12px;background:#f8f6f0;border-top:1px solid #e4ded0;display:flex;justify-content:space-between;align-items:center;font-family:Inter,system-ui,sans-serif;font-size:11px;color:#172a21">'
      + '<span style="padding:2px 8px;border-radius:999px;background:#eaf1ec;font-weight:750">' + esc(activeEstPreset.name) + (activeEstPreset.isModalView ? ' · Exact Modal View' : ' · Equal 6-Col') + '</span>'
      + '<span style="font-size:10.5px;font-weight:700;color:#0f4c32">👁️ Exact Eye Icon Match</span>'
      + '</div></div>';
    box.innerHTML = showBdSide
      ? ('<div style="display:grid;grid-template-columns:minmax(180px,0.88fr) minmax(240px,1.12fr);gap:10px;align-items:start;width:100%">'
          + '<div style="background:#fffdf6;border:1.5px dashed #d4af37;border-radius:10px;padding:7px;text-align:center"><div style="font-size:10px;font-weight:800;color:#92400e;margin-bottom:5px">📸 UPLOADED SAMPLE BILL</div><img src="' + bdRef.dataUrl + '" alt="Uploaded Bill Reference" style="max-width:100%;max-height:540px;object-fit:contain;border-radius:6px;display:block;margin:0 auto"></div>'
          + '<div>' + slipCardHtml + '</div></div>')
      : slipCardHtml;
    return;
  }

  window.glBindBillPreviewDrag(box);
  box.classList.toggle('is-drag-on', window._glBdDragBlocks !== false);
  const isSouth = !isEstDoc && /^south-(a4|a5)-/.test(b.paperFormat || '');
  const isA5Land = !isEstDoc && (b.paperFormat === 'compact-a5-l' || b.paperFormat === 'south-a5-wide');
  const isA4Land = !isEstDoc && (b.paperFormat === 'detailed' || b.paperFormat === 'south-a4-ledger');
  const sheetW = is58 ? 276 : (isThermal ? 364 : (isA5Land ? 794 : (isA5 ? 559 : (isA4Land ? 1060 : 794))));
  const minSheetH = isThermal ? 0 : (isA5Land ? 559 : (isA5 ? 794 : (isA4Land ? 740 : 1040)));
  const availStageW = Math.max(260, (box.clientWidth || 580) - 24);
  const fitScale = (b.previewZoomMode === '100')
    ? 1
    : Number(Math.min(1, Math.max(0.46, availStageW / sheetW)).toFixed(3));
  const padPx = Math.max(8, Math.min(48, Math.round((Number(b.pageMarginMm ?? 6) || 6) * 3.4)));
  const accent = b.accentColor || '#0f4c32';
  const sc = (Number(b.fontScale) || 100) / 100;
  const tsc = (Number(b.totalScale) || 115) / 100;
  const bdDark = Math.max(1, Math.min(15, Math.round(Number(b.printDarkness ?? 10) || 10)));
  const bdInk = bdDark <= 3 ? '#64748b' : (bdDark <= 5 ? '#475569' : (bdDark <= 7 ? '#27272a' : '#000000'));
  const bdStroke = bdDark <= 7 ? '0px' : (bdDark <= 10 ? ((bdDark - 7) * 0.055).toFixed(2) + 'px' : (0.16 + (bdDark - 10) * 0.085).toFixed(2) + 'px');
  const bdWeight = bdDark >= 13 ? '650' : (bdDark >= 11 ? '550' : '400');
  const bdBorderW = bdDark <= 5 ? '0.8px' : (bdDark <= 10 ? '1px' : (bdDark <= 13 ? '1.4px' : '1.8px'));
  const bdBorderCol = bdDark >= 11 ? '#000000' : '#cbd5e1';
  const selRaw = window._glBdSelectedSec || 'headerTitle';
  const sel = window._GL_BD_SEC_META[selRaw] ? selRaw : 'headerTitle';
  const hdrPt = window.glBillGetSecPt(b, 'headerTitle');
  const metaPt = window.glBillGetSecPt(b, 'headerSub');
  const custPt = window.glBillGetSecPt(b, 'customer');
  const thPt = window.glBillGetSecPt(b, 'tableHead');
  const tdPt = window.glBillGetSecPt(b, 'tableBody');
  const totPt = window.glBillGetSecPt(b, 'total');
  const footPt = window.glBillGetSecPt(b, 'footer');
  const activeSecMeta = window._GL_BD_SEC_META[sel];
  const activeSecPt = window.glBillGetSecPt(b, sel);
  const activeFamShort = String(b.fontFamily || 'Arial').split(',')[0].replace(/['"]/g, '').trim();
  const ptIn = document.getElementById('glBdSecPtInput'); if (ptIn && document.activeElement !== ptIn) ptIn.value = activeSecPt;
  const ptRd = document.getElementById('glBdSecPtReadout'); if (ptRd) ptRd.textContent = activeFamShort + ' · ' + activeSecPt.toFixed(1) + ' pt';
  const fBadge = document.getElementById('glBdActiveFontBadge'); if (fBadge) fBadge.textContent = 'Font: ' + activeFamShort;
  const wrapOn = b.wrapText !== false;
  const wrapPill = document.getElementById('glBdWrapPill');
  if (wrapPill) {
    wrapPill.classList.toggle('is-on', wrapOn);
    wrapPill.textContent = wrapOn ? '↩ Wrap' : '━ 1-Line';
    wrapPill.setAttribute('onclick', 'glBillDesignerUpdate(\'wrapText\',' + (!wrapOn) + ')');
  }
  const wrapChk = document.getElementById('glBdWrapChk'); if (wrapChk) wrapChk.checked = wrapOn;
  const cellWrapCss = wrapOn ? 'white-space:normal;word-break:break-word;' : 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
  const secOff = (b.sectionOffsets && typeof b.sectionOffsets === 'object') ? b.sectionOffsets : {};
  const offCss = (k) => {
    const o = secOff[k];
    return (o && (Number(o.x) || Number(o.y))) ? ('transform:translate(' + (Number(o.x) || 0) + 'px,' + (Number(o.y) || 0) + 'px);') : '';
  };
  const secRing = (k) => (sel === k
    ? 'outline:2px dashed #d97706;outline-offset:1px;background:rgba(254,243,199,.32);cursor:grab;border-radius:4px;'
    : 'cursor:pointer;border-radius:4px;') + offCss(k);
  const tdBorder = b.tableStyle === 'horizontal' ? ('border-bottom:' + bdBorderW + ' solid ' + bdBorderCol) : b.tableStyle === 'minimal' ? 'border:0' : b.tableStyle === 'bold-rules' ? ('border-bottom:' + bdBorderW + ' solid ' + (bdDark >= 11 ? '#000' : '#64748b')) : ('border:' + bdBorderW + ' solid ' + bdBorderCol);
  const thBorder = b.tableStyle === 'bold-rules' ? ('border-top:2px solid ' + accent + ';border-bottom:2px solid ' + accent) : (b.tableStyle === 'minimal' ? ('border-bottom:1.5px solid ' + accent) : tdBorder);
  const cols = ['Description / Item'];
  if (!isThermal) cols.push('Pcs');
  if (b.showGrossLess) cols.push('Gross / Less g');
  if (b.showNetWeight) cols.push('Net Wt g');
  if (!isThermal) cols.push('Purity');
  if (b.showRate) cols.push('Rate / g ₹');
  if (b.showWastage && b.showVa !== false) cols.push('Wastage');
  if (b.showMaking) cols.push('Making ₹');
  if (b.showOtherCharges !== false) cols.push('Other / Stn ₹');
  cols.push('Amount ₹');
  const row1 = ['Gold Necklace Set 916' + (b.showModel ? ' (Haram-01)' : '') + (b.showHuid ? ' · HUID: AB12CD' : '')];
  if (!isThermal) row1.push('1');
  if (b.showGrossLess) row1.push('25.450 / 1.250');
  if (b.showNetWeight) row1.push('24.200 g');
  if (!isThermal) row1.push('22K (916)');
  if (b.showRate) row1.push('₹12,100.00');
  if (b.showWastage && b.showVa !== false) row1.push('12.5%' + (b.showWastageAmount ? ' (₹36,603)' : ''));
  if (b.showMaking) row1.push('₹18,500.00');
  if (b.showOtherCharges !== false) row1.push(b.showStones ? '₹4,500.00' : '₹0.00');
  row1.push('₹3,47,923.00');
  const row2 = ['Gold Ring Studded' + (b.showModel ? ' (Casting-R)' : '') + (b.showHuid ? ' · HUID: XY98ZW' : '')];
  if (!isThermal) row2.push('1');
  if (b.showGrossLess) row2.push('4.250 / 0.150');
  if (b.showNetWeight) row2.push('4.100 g');
  if (!isThermal) row2.push('22K (916)');
  if (b.showRate) row2.push('₹12,100.00');
  if (b.showWastage && b.showVa !== false) row2.push('10%' + (b.showWastageAmount ? ' (₹4,961)' : ''));
  if (b.showMaking) row2.push('₹2,400.00');
  if (b.showOtherCharges !== false) row2.push(b.showStones ? '₹1,200.00' : '₹0.00');
  row2.push('₹56,971.00');

  const lblEl = document.getElementById('glBdSelSectionLbl');
  const infoEl = document.getElementById('glBdSelSizeInfo');
  const ctrlEl = document.getElementById('glBdSelControls');
  if (lblEl && infoEl && ctrlEl) {
    lblEl.textContent = '✏️ ' + activeSecMeta.label + ' (Click to size · Drag to move)';
    infoEl.textContent = dimText + ' · Scale ' + Math.round(fitScale * 100) + '% · ' + activeSecPt.toFixed(1) + ' pt';
    if (sel === 'headerTitle' || sel === 'headerSub' || sel === 'customer') {
      ctrlEl.innerHTML = '<button type="button" class="gl-td-pill ' + (b.headerAlign === 'left' ? 'is-on' : '') + '" onclick="glBillDesignerUpdate(\'headerAlign\',\'left\')">⬅ L</button>'
        + '<button type="button" class="gl-td-pill ' + (b.headerAlign === 'center' ? 'is-on' : '') + '" onclick="glBillDesignerUpdate(\'headerAlign\',\'center\')">⬌ C</button>'
        + '<button type="button" class="gl-td-pill ' + (b.headerAlign === 'right' ? 'is-on' : '') + '" onclick="glBillDesignerUpdate(\'headerAlign\',\'right\')">➡ R</button>'
        + '<button type="button" class="gl-td-pill ' + (b.boldHeaders ? 'is-on' : '') + '" onclick="glBillDesignerUpdate(\'boldHeaders\',' + (!b.boldHeaders) + ')"><b>B</b> Bold</button>'
        + '<button type="button" class="gl-td-pill ' + (b.topLine ? 'is-on' : '') + '" onclick="glBillDesignerUpdate(\'topLine\',' + (!b.topLine) + ')">Top Line</button>';
    } else if (sel === 'tableHead' || sel === 'tableBody') {
      ctrlEl.innerHTML = [['grid', 'Grid'], ['horizontal', 'Lines'], ['bold-rules', 'Bold Rules'], ['minimal', 'Clean']].map(([v, l]) =>
            '<button type="button" class="gl-td-pill ' + ((b.tableStyle || 'grid') === v ? 'is-on' : '') + '" onclick="glBillDesignerUpdate(\'tableStyle\',\'' + v + '\')">' + l + '</button>'
          ).join('');
    } else if (sel === 'total') {
      ctrlEl.innerHTML = '<button type="button" class="gl-td-pill ' + (b.showExchange ? 'is-on' : '') + '" onclick="glBillDesignerUpdate(\'showExchange\',' + (!b.showExchange) + ')">Old Exchange</button>';
    } else {
      ctrlEl.innerHTML = '<button type="button" class="gl-td-pill ' + (b.showTerms ? 'is-on' : '') + '" onclick="glBillDesignerUpdate(\'showTerms\',' + (!b.showTerms) + ')">Terms</button>'
        + '<button type="button" class="gl-td-pill ' + (b.showBankQR ? 'is-on' : '') + '" onclick="glBillDesignerUpdate(\'showBankQR\',' + (!b.showBankQR) + ')">UPI QR</button>'
        + '<button type="button" class="gl-td-pill ' + (b.showSignature ? 'is-on' : '') + '" onclick="glBillDesignerUpdate(\'showSignature\',' + (!b.showSignature) + ')">Signature</button>'
        + '<button type="button" class="gl-td-pill ' + (b.bottomLine ? 'is-on' : '') + '" onclick="glBillDesignerUpdate(\'bottomLine\',' + (!b.bottomLine) + ')">Bottom Line</button>';
    }
  }

  const curProf = pdfConfig('retail');
  const bannerHtml = b.headerBannerDataUrl
    ? ('<div data-bd-drag="banner" title="Drag Full Header Banner to adjust position" style="cursor:grab;margin-bottom:6px;text-align:' + esc(b.headerAlign || 'center') + ';transform:translate(' + (Number(b.bannerX) || 0) + 'px,' + (Number(b.bannerY) || 0) + 'px)"><img src="' + b.headerBannerDataUrl + '" alt="Header Banner" style="width:' + (Number(b.headerBannerWidthPct) || 100) + '%;max-height:' + (Number(b.headerBannerHeightPx) || 115) + 'px;object-fit:contain;display:inline-block"></div>')
    : '';
  const logoW = Math.max(28, Math.min(280, Number(b.logoWidthPx) || 84));
  const logoHtml = b.logoDataUrl
    ? ('<div data-bd-drag="logo" title="Drag Shop Logo anywhere in the header" style="cursor:grab;'
        + (b.logoFreePos
            ? ('position:absolute;left:' + (Number(b.logoX) || 4) + '%;top:' + (Number(b.logoY) || 4) + 'px;z-index:5;')
            : 'display:inline-block;margin-bottom:4px;')
        + '"><img src="' + b.logoDataUrl + '" alt="Shop Logo" style="width:' + logoW + 'px;height:auto;max-height:150px;object-fit:contain;display:block"></div>')
    : '';
  const hideTxtHdr = !!(b.headerBannerDataUrl && b.hideTextHeaderWithBanner !== false);
  const addrLines = [curProf.address || '124 Bazaar Road, Main Showroom', curProf.phone ? ('Phone: ' + curProf.phone) : 'Phone: +91 98765 43210', curProf.gstNumber ? ('GSTIN: ' + curProf.gstNumber) : 'GSTIN: 33AABCG1234F1Z5', b.headerText || ''].filter(Boolean);

  const bdRef2 = window._glBdSampleRef || null;
  const showSide2 = !!(bdRef2?.dataUrl && (bdRef2.mode || 'side') === 'side');
  const showOverlay2 = !!(bdRef2?.dataUrl && bdRef2.mode === 'overlay');
  const bdOp2 = Math.max(15, Math.min(85, Number(bdRef2?.opacity) || 40)) / 100;
  const effFitScale = showSide2
    ? Number(Math.min(fitScale, Math.max(0.36, ((availStageW * 0.56) - 10) / sheetW)).toFixed(3))
    : fitScale;

  const southInnerHtml = isSouth
    ? window.glBuildSouthIndiaBillHtml(
        {
          kind: 'bill', retail: true, title: 'TAX INVOICE',
          entityName: 'Smt. Kavitha Sundaram',
          entityDetails: '14/2 Gandhi Nagar, Madurai · +91 98401 23456',
          customerState: b.shopStateCode || '33 - Tamil Nadu',
          reference: 'INV-2026-1042',
          date: new Date().toLocaleDateString('en-IN'),
          goldRate: n(typeof db !== 'undefined' && db?.rates?.gold22) || 7450,
          exchange: b.showExchange !== false ? [{ type: 'Old Gold', product: 'Old Gold 916', grossWeight: 4.000, netWeight: 4.000, testingPurity: 88, rate: 6500, amount: 26000 }] : []
        },
        Object.assign({}, curProf, b),
        b.paperFormat,
        { isPreview: true, b, hdrPt, metaPt, custPt, thPt, tdPt, totPt, footPt, accent, bdInk, bdStroke, bdWeight, tdBorder, thBorder, cellWrapCss, secRing, offCss, bannerHtml, logoHtml, hideTxtHdr, addrLines }
      )
    : '';

  const sheetWrapHtml = '<div class="gl-bd-sheet-wrap" style="position:relative;width:' + Math.round(sheetW * effFitScale) + 'px">'
    + '<div class="gl-bd-sheet" data-scale="' + effFitScale + '" style="position:relative;box-sizing:border-box;width:' + sheetW + 'px;' + (minSheetH ? ('min-height:' + minSheetH + 'px;') : '') + 'zoom:' + effFitScale + ';display:flex;flex-direction:column;justify-content:space-between;background:#ffffff;color:' + bdInk + ';-webkit-text-stroke:' + bdStroke + ' ' + bdInk + ';font-weight:' + bdWeight + ';padding:' + padPx + 'px;font-family:' + esc(b.fontFamily || 'Arial, Helvetica, sans-serif') + ';font-size:' + tdPt.toFixed(1) + 'pt;text-align:left;'
    + (b.topLine ? ('border-top:4px solid ' + accent + ';') : '')
    + (b.bottomLine ? ('border-bottom:4px solid ' + accent + ';') : '') + '">'
    + (isSouth ? southInnerHtml : ('<div>'
    + '<div class="gl-bd-header-zone" style="position:relative;text-align:' + esc(b.headerAlign || 'left') + ';padding:4px 4px 10px;border-bottom:1.5px solid #cbd5e1;margin-bottom:10px;min-height:' + (b.logoDataUrl && b.logoFreePos ? Math.max(70, logoW * 0.75) : 36) + 'px">'
    + bannerHtml
    + logoHtml
    + (hideTxtHdr ? '' : (
        '<div data-bd-drag-sec="headerTitle" onclick="event.stopPropagation();glBillDesignerSelectSection(\'headerTitle\')" title="Click to size · Drag to move Shop Title (' + hdrPt.toFixed(1) + 'pt)" style="' + secRing('headerTitle') + 'padding:2px 4px;font-size:' + hdrPt.toFixed(1) + 'pt;font-weight:' + (b.boldHeaders ? '900' : '700') + ';color:' + accent + '">' + esc(b.shopName || 'GOLDLEAF JEWELLERY') + '</div>'
        + '<div data-bd-drag-sec="headerSub" onclick="event.stopPropagation();glBillDesignerSelectSection(\'headerSub\')" title="Click to size · Drag to move Address & Meta (' + metaPt.toFixed(1) + 'pt)" style="' + secRing('headerSub') + 'padding:2px 4px;margin-top:2px;font-size:' + metaPt.toFixed(1) + 'pt;color:#334155;line-height:1.38">'
        + addrLines.map(ln => '<div>' + esc(ln) + '</div>').join('')
        + '</div>'
      ))
    + '</div>'
    + '<div data-bd-drag-sec="docTitle" style="' + offCss('docTitle') + 'text-align:center;font-weight:800;letter-spacing:0.08em;font-size:' + Math.max(10, hdrPt * 0.78).toFixed(1) + 'pt;color:' + accent + ';padding:4px 0 8px">TAX INVOICE / JEWELLERY SALES BILL</div>'
    + '<div data-bd-drag-sec="customer" onclick="event.stopPropagation();glBillDesignerSelectSection(\'customer\')" title="Click to size · Drag to move Customer & Invoice Meta (' + custPt.toFixed(1) + 'pt)" style="' + secRing('customer') + 'display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:6px 8px;border:1px solid #e2e8f0;border-radius:6px;background:#fafaf9;font-size:' + custPt.toFixed(1) + 'pt;margin-bottom:12px;color:#1e293b">'
    + '<div>' + (b.showEstCustomerName ? '<div><b>Customer:</b> Ramesh Kumar</div>' : '') + (b.showEstCustomerPhone ? '<div><b>Mobile:</b> +91 98765 43210 · Chennai</div>' : '') + '</div>'
    + '<div style="text-align:right"><div><b>Invoice No:</b> INV-2026-1042</div><div><b>Date:</b> ' + new Date().toLocaleDateString('en-IN') + '</div></div>'
    + '</div>'
    + '<div style="margin-bottom:14px;max-width:100%">'
    + '<table style="width:100%;table-layout:auto;border-collapse:collapse"><thead onclick="event.stopPropagation();glBillDesignerSelectSection(\'tableHead\')" title="Click to inspect & edit Table Header Font Size (' + thPt.toFixed(1) + 'pt)" style="' + secRing('tableHead') + 'font-size:' + thPt.toFixed(1) + 'pt;background:rgba(15,76,50,.05)"><tr>'
    + cols.map((c, ci) => '<th style="padding:6px 6px;text-align:' + (ci === 0 ? 'left' : 'right') + ';' + cellWrapCss + thBorder + ';color:' + accent + ';font-size:' + thPt.toFixed(1) + 'pt">' + c + '</th>').join('')
    + '</tr></thead><tbody onclick="event.stopPropagation();glBillDesignerSelectSection(\'tableBody\')" title="Click to inspect & edit Table Body Font Size (' + tdPt.toFixed(1) + 'pt)" style="' + secRing('tableBody') + 'font-size:' + tdPt.toFixed(1) + 'pt">'
    + [row1, row2].map(rw => '<tr>' + rw.map((v, vi) => '<td style="padding:6px 6px;text-align:' + (vi === 0 ? 'left' : 'right') + ';' + cellWrapCss + tdBorder + ';font-size:' + tdPt.toFixed(1) + 'pt">' + v + '</td>').join('') + '</tr>').join('')
    + '</tbody></table></div>'
    + '<div data-bd-drag-sec="total" onclick="event.stopPropagation();glBillDesignerSelectSection(\'total\')" title="Click to size · Drag to move Totals (' + totPt.toFixed(1) + 'pt)" style="' + secRing('total') + 'display:flex;justify-content:flex-end;margin-bottom:16px">'
    + '<div style="width:' + (isThermal ? '100%' : '52%') + ';min-width:220px;border:1px solid #cbd5e1;border-radius:6px;padding:8px 10px;background:#f8fafc">'
    + '<div style="display:flex;justify-content:space-between;padding:2px 0;font-size:' + tdPt.toFixed(1) + 'pt"><span>Items Taxable Value</span><b>₹4,04,894.00</b></div>'
    + '<div style="display:flex;justify-content:space-between;padding:2px 0;font-size:' + tdPt.toFixed(1) + 'pt"><span>CGST 1.5% + SGST 1.5%</span><b>₹12,146.82</b></div>'
    + (b.showExchange ? '<div style="display:flex;justify-content:space-between;padding:2px 0;font-size:' + tdPt.toFixed(1) + 'pt;color:#92400e"><span>Old Gold Exchange (4.000g)</span><b>− ₹42,500.00</b></div>' : '')
    + '<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0 2px;margin-top:4px;border-top:1.5px solid ' + accent + '"><b style="font-size:' + Math.max(9, totPt - 2).toFixed(1) + 'pt">NET PAYABLE</b><b style="font-size:' + totPt.toFixed(1) + 'pt;color:' + accent + '">' + (b.showExchange ? '₹3,74,541.00' : '₹4,17,041.00') + '</b></div>'
    + '</div></div>'
    + '</div>'
    + ((b.showTerms || b.showBankQR || b.showSignature)
        ? '<div data-bd-drag-sec="footer" onclick="event.stopPropagation();glBillDesignerSelectSection(\'footer\')" title="Click to size · Drag to move Footer & Signatures (' + footPt.toFixed(1) + 'pt)" style="' + secRing('footer') + 'border-top:1px solid #cbd5e1;padding-top:10px;margin-top:auto;font-size:' + footPt.toFixed(1) + 'pt;color:#475569">'
          + '<div style="display:flex;justify-content:space-between;align-items:flex-end;gap:14px;flex-wrap:wrap">'
          + (b.showTerms ? '<div style="flex:1;min-width:160px"><b>Terms &amp; Declaration:</b><br>' + esc(b.footerText || 'BIS 916 Hallmarked Jewellery. Goods once sold will be exchanged as per showroom policy.') + '</div>' : '<div style="flex:1"></div>')
          + (b.showBankQR ? '<div style="padding:6px 8px;border:1px solid #94a3b8;border-radius:6px;text-align:center;font-weight:800;color:#111">▣ UPI QR<div style="font-size:8pt;font-weight:600">Scan &amp; Pay</div></div>' : '')
          + '</div>'
          + (b.showSignature ? '<div style="display:flex;justify-content:space-between;margin-top:26px;padding-top:6px"><span style="border-top:1px solid #64748b;padding-top:3px;min-width:130px">Customer Signature</span><span style="border-top:1px solid #64748b;padding-top:3px;min-width:150px;text-align:right">For ' + esc(b.shopName || 'Showroom') + ' (Auth. Sign)</span></div>' : '')
          + '</div>'
        : '')))
    + (showOverlay2 ? '<img class="gl-bd-ref-overlay" src="' + bdRef2.dataUrl + '" alt="Sample Bill Trace Overlay" style="position:absolute;inset:0;width:100%;height:100%;object-fit:fill;opacity:' + bdOp2.toFixed(2) + ';pointer-events:none;mix-blend-mode:multiply">' : '')
    + '</div></div>';

  box.innerHTML = showSide2
    ? ('<div style="display:flex;gap:10px;align-items:flex-start;justify-content:center;flex-wrap:wrap;width:100%">'
        + '<div style="flex:1 1 200px;max-width:42%;background:#fffdf6;border:1.5px dashed #d4af37;border-radius:10px;padding:7px;text-align:center"><div style="font-size:10px;font-weight:800;color:#92400e;margin-bottom:5px">📸 UPLOADED SAMPLE BILL</div><img src="' + bdRef2.dataUrl + '" alt="Uploaded Bill Reference" style="max-width:100%;max-height:560px;object-fit:contain;border-radius:6px;display:block;margin:0 auto"></div>'
        + '<div style="flex:1 1 260px;display:flex;justify-content:center">' + sheetWrapHtml + '</div></div>')
    : sheetWrapHtml;
};

// ============================================================================
// SMART PHOTO-TO-FORMAT AUTO-MATCH ENGINE (Bills + Barcode / QR Tag Labels)
// ============================================================================
function glCropBrightPaperRegion(img, maxDim = 680) {
  const scale = Math.min(1, maxDim / Math.max(1, img.width, img.height));
  const w = Math.max(24, Math.round(img.width * scale));
  const h = Math.max(24, Math.round(img.height * scale));
  const cnv = document.createElement('canvas');
  cnv.width = w; cnv.height = h;
  const ctx = cnv.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;
  const lumAt = (x, y) => {
    const idx = (y * w + x) * 4;
    return data[idx] * 0.299 + data[idx + 1] * 0.587 + data[idx + 2] * 0.114;
  };
  // Check if outer edges are dark desk/counter background surrounding a bright white paper/sticker
  let borderSum = 0, borderCnt = 0;
  for (let x = 0; x < w; x += 2) { borderSum += lumAt(x, 0) + lumAt(x, h - 1); borderCnt += 2; }
  for (let y = 0; y < h; y += 2) { borderSum += lumAt(0, y) + lumAt(w - 1, y); borderCnt += 2; }
  const borderAvg = borderCnt ? borderSum / borderCnt : 240;
  let x0 = 0, y0 = 0, x1 = w - 1, y1 = h - 1;
  if (borderAvg < 165) {
    const thresh = Math.min(200, borderAvg + 38);
    let minX = w, minY = h, maxX = 0, maxY = 0, hit = 0;
    for (let y = 2; y < h - 2; y += 2) {
      for (let x = 2; x < w - 2; x += 2) {
        if (lumAt(x, y) >= thresh) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          hit++;
        }
      }
    }
    if (hit > (w * h * 0.04) && (maxX - minX) >= w * 0.22 && (maxY - minY) >= h * 0.18) {
      x0 = Math.max(0, minX - 2);
      y0 = Math.max(0, minY - 2);
      x1 = Math.min(w - 1, maxX + 2);
      y1 = Math.min(h - 1, maxY + 2);
    }
  }
  const cw = Math.max(20, x1 - x0 + 1);
  const ch = Math.max(20, y1 - y0 + 1);
  const out = document.createElement('canvas');
  out.width = cw; out.height = ch;
  const octx = out.getContext('2d', { willReadFrequently: true });
  octx.drawImage(cnv, x0, y0, cw, ch, 0, 0, cw, ch);
  return { canvas: out, ctx: octx, width: cw, height: ch, dataUrl: out.toDataURL('image/jpeg', 0.86) };
}

window.glBillDesignerMatchFromPhoto = function (inputEl) {
  const file = inputEl?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = async () => {
      try {
        const cropped = glCropBrightPaperRegion(img, 760);
        const { canvas, ctx, width: w, height: h, dataUrl } = cropped;
        const px = ctx.getImageData(0, 0, w, h).data;
        const aspect = w / Math.max(1, h);

        // 1. Estimate paper brightness threshold & scan ink pixels, dominant accent color, header center-of-mass, and table grid rules
        const lums = [];
        for (let i = 0; i < px.length; i += 16) lums.push(px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114);
        lums.sort((a, b) => a - b);
        const bgLum = lums[Math.floor(lums.length * 0.85)] || 235;
        const inkThresh = Math.max(85, bgLum - 48);

        let rSum = 0, gSum = 0, bSum = 0, colWeight = 0;
        let hdrMomentX = 0, hdrInk = 0, hdrLeftInk = 0, hdrRightInk = 0;
        const hdrH = Math.max(8, Math.round(h * 0.20));
        for (let y = 2; y < h - 2; y++) {
          for (let x = 2; x < w - 2; x++) {
            const idx = (y * w + x) * 4;
            const r = px[idx], g = px[idx + 1], bl = px[idx + 2];
            const lum = r * 0.299 + g * 0.587 + bl * 0.114;
            const maxC = Math.max(r, g, bl), minC = Math.min(r, g, bl), sat = maxC - minC;
            if (y < Math.round(h * 0.45) && sat >= 32 && lum >= 20 && lum <= 205) {
              const wt = sat;
              rSum += r * wt; gSum += g * wt; bSum += bl * wt; colWeight += wt;
            }
            if (y < hdrH && lum < inkThresh) {
              hdrInk++;
              hdrMomentX += x / w;
              if (x < w * 0.45) hdrLeftInk++;
              else if (x > w * 0.55) hdrRightInk++;
            }
          }
        }
        const toHex2 = v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
        let accentColor = '#111111';
        if (colWeight > 600) {
          const ar = rSum / colWeight, ag = gSum / colWeight, ab = bSum / colWeight;
          // Darken slightly if too pastel so text/headers remain high-contrast on white paper
          const darken = Math.min(1, 155 / Math.max(1, ar * 0.299 + ag * 0.587 + ab * 0.114));
          accentColor = '#' + toHex2(ar * darken) + toHex2(ag * darken) + toHex2(ab * darken);
        } else {
          accentColor = aspect < 0.58 ? '#111111' : '#0f4c32';
        }

        const hdrCenter = hdrInk > 20 ? (hdrMomentX / hdrInk) : 0.5;
        const lrBalance = hdrInk > 20 ? Math.abs(hdrLeftInk - hdrRightInk) / hdrInk : 0;
        const headerAlign = (Math.abs(hdrCenter - 0.5) <= 0.07 && lrBalance <= 0.26)
          ? 'center'
          : (hdrCenter < 0.46 ? 'left' : 'right');

        // 2. Detect vertical & horizontal table lines in middle 24%..74% band
        const yStart = Math.round(h * 0.24), yEnd = Math.round(h * 0.74), bandH = Math.max(10, yEnd - yStart);
        let vLineCols = 0, hLineRows = 0, thickRuleRows = 0;
        let prevColLine = false;
        for (let x = Math.round(w * 0.06); x < Math.round(w * 0.94); x++) {
          let darkCnt = 0;
          for (let y = yStart; y < yEnd; y += 2) {
            const idx = (y * w + x) * 4;
            if ((px[idx] * 0.299 + px[idx + 1] * 0.587 + px[idx + 2] * 0.114) < inkThresh) darkCnt++;
          }
          const isLine = darkCnt >= (bandH / 2) * 0.48;
          if (isLine && !prevColLine) vLineCols++;
          prevColLine = isLine;
        }
        let prevRowLine = false, runThick = 0;
        for (let y = Math.round(h * 0.16); y < Math.round(h * 0.86); y++) {
          let darkCnt = 0;
          for (let x = Math.round(w * 0.06); x < Math.round(w * 0.94); x += 2) {
            const idx = (y * w + x) * 4;
            if ((px[idx] * 0.299 + px[idx + 1] * 0.587 + px[idx + 2] * 0.114) < inkThresh) darkCnt++;
          }
          const isLine = darkCnt >= (w * 0.88 / 2) * 0.52;
          if (isLine) {
            runThick++;
            if (!prevRowLine) hLineRows++;
          } else {
            if (runThick >= 2) thickRuleRows++;
            runThick = 0;
          }
          prevRowLine = isLine;
        }
        const tableStyle = (vLineCols >= 3 && hLineRows >= 2)
          ? 'grid'
          : (thickRuleRows >= 1 && hLineRows >= 2 ? 'bold-rules' : (hLineRows >= 2 ? 'horizontal' : 'minimal'));

        // Check top & bottom 4% border bars
        const bandInkRatio = (yA, yB) => {
          let cnt = 0, tot = 0;
          for (let y = yA; y < yB; y++) {
            for (let x = Math.round(w * 0.05); x < Math.round(w * 0.95); x += 3) {
              const idx = (y * w + x) * 4;
              const sat = Math.max(px[idx], px[idx + 1], px[idx + 2]) - Math.min(px[idx], px[idx + 1], px[idx + 2]);
              const lum = px[idx] * 0.299 + px[idx + 1] * 0.587 + px[idx + 2] * 0.114;
              if (lum < inkThresh || sat > 35) cnt++;
              tot++;
            }
          }
          return tot ? cnt / tot : 0;
        };
        const topLine = bandInkRatio(0, Math.max(3, Math.round(h * 0.035))) > 0.18;
        const bottomLine = bandInkRatio(Math.max(0, h - Math.max(3, Math.round(h * 0.035))), h) > 0.14;

        // 3. Determine Document Type & Paper Format from aspect ratio (NEVER overwrite Locked 80mm Option A Estimation!)
        let docType = 'bill';
        let paperFormat = 'classic';
        let fontFamily = 'Arial, Helvetica, sans-serif';
        if (aspect > 1.24) {
          docType = 'bill';
          paperFormat = (aspect > 1.38 || vLineCols >= 6) ? 'detailed' : 'compact-a5-l';
        } else {
          docType = 'bill';
          if (h < 420 && hLineRows <= 4) paperFormat = 'compact-a5-p';
          else if (tableStyle === 'bold-rules' || colWeight > 2800) paperFormat = 'modern';
          else paperFormat = 'classic';
        }

        let hasQr = false;
        try {
          if (typeof window.BarcodeDetector === 'function') {
            const det = new window.BarcodeDetector();
            const codes = await det.detect(canvas);
            if (Array.isArray(codes) && codes.some(c => /qr/i.test(String(c.format || '')))) hasQr = true;
          }
        } catch (_) {}

        try {
          if (typeof window.TextDetector === 'function') {
            const td = new window.TextDetector();
            const blocks = await td.detect(canvas);
            const fullTxt = (blocks || []).map(b => b.rawValue || '').join(' ').toUpperCase();
            if (/TAX\s*INVOICE|GSTIN/.test(fullTxt)) docType = 'bill';
          }
        } catch (_) {}

        const b = window._glBillDesignerDraft || {};
        b.docType = docType;
        b.paperFormat = paperFormat;
        b.fontFamily = fontFamily;
        b.accentColor = accentColor;
        b.headerAlign = headerAlign;
        b.tableStyle = tableStyle;
        b.topLine = topLine;
        b.bottomLine = bottomLine;
        b.boldHeaders = true;
        if (hasQr) b.showBankQR = true;
        if (aspect < 0.56) b.pageMarginMm = 3;
        window._glBillDesignerDraft = b;

        const fmtNames = { classic: 'A4 Classic', detailed: 'A4 Detailed', modern: 'A4 Modern', 'compact-a5-p': 'A5 Slip', 'compact-a5-l': 'A5 Wide', 'thermal-80': '80mm Thermal', 'thermal-58': '58mm Roll' };
        const summary = (docType === 'estimate' ? 'Quotation 80mm' : (fmtNames[paperFormat] || paperFormat))
          + ' · ' + headerAlign.toUpperCase() + ' Header · ' + tableStyle.toUpperCase() + ' · ' + accentColor.toUpperCase();
        window._glBdSampleRef = { dataUrl, summary, mode: 'side', opacity: 40 };
        window.glRenderPrintFormatDesignerModal();
        if (typeof say === 'function') say('✨ Matched uploaded bill photo → ' + summary);
      } catch (err) {
        if (typeof say === 'function') say('Could not analyze bill image: ' + (err?.message || err));
      }
    };
    img.src = String(reader.result || '');
  };
  reader.readAsDataURL(file);
};

window.glBillDesignerSetRefMode = function (mode) {
  if (!window._glBdSampleRef) return;
  window._glBdSampleRef.mode = ['side', 'overlay', 'off'].includes(mode) ? mode : 'side';
  window.glRenderPrintFormatDesignerModal();
};
window.glBillDesignerSetRefOpacity = function (val) {
  if (!window._glBdSampleRef) return;
  const op = Math.max(15, Math.min(85, Math.round(Number(val) || 40)));
  window._glBdSampleRef.opacity = op;
  const lbl = document.getElementById('glBdRefOpLbl'); if (lbl) lbl.textContent = op + '%';
  document.querySelectorAll('#glBillDesignerPreview .gl-bd-ref-overlay').forEach(el => { el.style.opacity = (op / 100).toFixed(2); });
};
window.glBillDesignerClearSampleRef = function () {
  window._glBdSampleRef = null;
  window.glRenderPrintFormatDesignerModal();
};
window.glBillDesignerCropSampleHeader = function () {
  const ref = window._glBdSampleRef;
  if (!ref?.dataUrl) return;
  const img = new Image();
  img.onload = () => {
    const cw = img.width;
    const ch = Math.max(40, Math.round(img.height * 0.22));
    const cnv = document.createElement('canvas');
    cnv.width = cw; cnv.height = ch;
    cnv.getContext('2d').drawImage(img, 0, 0, cw, ch, 0, 0, cw, ch);
    const b = window._glBillDesignerDraft || {};
    b.headerBannerDataUrl = cnv.toDataURL('image/png');
    b.headerBannerHeightPx = 115;
    b.headerBannerWidthPct = 100;
    b.hideTextHeaderWithBanner = true;
    if (b.docType === 'estimate') { b.docType = 'bill'; if (/thermal/i.test(b.paperFormat || '')) b.paperFormat = 'classic'; }
    window._glBillDesignerDraft = b;
    window.glRenderPrintFormatDesignerModal();
    if (typeof say === 'function') say('✂️ Cropped top letterhead from sample bill into Header Banner!');
  };
  img.src = ref.dataUrl;
};

window.glTagDesignerMatchFromPhoto = function (inputEl) {
  const file = inputEl?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = async () => {
      try {
        const cropped = glCropBrightPaperRegion(img, 640);
        const { canvas, ctx, width: w, height: h, dataUrl } = cropped;
        const px = ctx.getImageData(0, 0, w, h).data;
        const aspect = w / Math.max(1, h);

        const lums = [];
        for (let i = 0; i < px.length; i += 12) lums.push(px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114);
        lums.sort((a, b) => a - b);
        const bgLum = lums[Math.floor(lums.length * 0.82)] || 230;
        const inkThresh = Math.max(80, bgLum - 46);
        const isInk = (x, y) => {
          const idx = (y * w + x) * 4;
          return (px[idx] * 0.299 + px[idx + 1] * 0.587 + px[idx + 2] * 0.114) < inkThresh;
        };

        // 1. Check horizontal ink distribution for 2-Up side-by-side stickers vs Dumbbell / Rat-Tail
        const colInk = new Float32Array(w);
        for (let x = 0; x < w; x++) {
          let cnt = 0;
          for (let y = Math.round(h * 0.12); y < Math.round(h * 0.88); y++) if (isInk(x, y)) cnt++;
          colInk[x] = cnt / Math.max(1, Math.round(h * 0.76));
        }
        const avgSlice = (xA, xB) => {
          let s = 0, n = 0;
          for (let x = Math.max(0, Math.floor(xA)); x < Math.min(w, Math.ceil(xB)); x++) { s += colInk[x]; n++; }
          return n ? s / n : 0;
        };
        const leftInk = avgSlice(w * 0.08, w * 0.43);
        const midGapInk = avgSlice(w * 0.46, w * 0.54);
        const rightInk = avgSlice(w * 0.57, w * 0.92);
        const farLeftTail = avgSlice(w * 0.04, w * 0.34);
        const farRightTail = avgSlice(w * 0.66, w * 0.96);

        let columns = 1;
        let layout = 'standard';
        if (aspect >= 1.75 && leftInk > 0.08 && rightInk > 0.08 && midGapInk < Math.min(leftInk, rightInk) * 0.25) {
          columns = 2;
        } else if (aspect >= 2.35 && ((farLeftTail < 0.035 && rightInk > 0.10) || (farRightTail < 0.035 && leftInk > 0.10))) {
          layout = 'dumbbell';
        }

        // 2. Analyze first tag slot for QR vs 1D Barcode & Left/Right/Top/Bottom placement
        const slotX0 = (layout === 'dumbbell' && farLeftTail < 0.035) ? Math.round(w * 0.34) : 0;
        const slotX1 = columns === 2 ? Math.round(w * 0.48) : ((layout === 'dumbbell' && farRightTail < 0.035) ? Math.round(w * 0.66) : w);
        const slotW = Math.max(20, slotX1 - slotX0);
        const slotAspect = (columns === 2 ? (w * 0.48) : w) / Math.max(1, h);

        let qrFound = null, barFound = null;
        try {
          if (typeof window.BarcodeDetector === 'function') {
            const det = new window.BarcodeDetector();
            const codes = await det.detect(canvas);
            for (const c of (codes || [])) {
              const fmt = String(c.format || '').toLowerCase();
              const bb = c.boundingBox;
              if (!bb) continue;
              if (fmt.includes('qr') || fmt.includes('matrix') || fmt.includes('aztec')) {
                if (!qrFound) qrFound = bb;
              } else {
                if (!barFound) barFound = bb;
              }
            }
          }
        } catch (_) {}

        // Pure-canvas 2D-vs-1D transition grid fallback so photo matching works on ALL browsers & angles!
        if (!qrFound && !barFound) {
          const gx = 8, gy = 6;
          let qrScoreBest = 0, qrCellX = 0, barScoreBest = 0, barCellY = 0;
          for (let cy = 0; cy < gy; cy++) {
            for (let cx = 0; cx < gx; cx++) {
              const xA = slotX0 + Math.floor((cx * slotW) / gx), xB = slotX0 + Math.floor(((cx + 1) * slotW) / gx);
              const yA = Math.floor((cy * h) / gy), yB = Math.floor(((cy + 1) * h) / gy);
              let tx = 0, ty = 0, samples = 0;
              for (let y = yA + 1; y < yB - 1; y++) {
                for (let x = xA + 1; x < xB - 1; x++) {
                  const cur = isInk(x, y);
                  if (cur !== isInk(x + 1, y)) tx++;
                  if (cur !== isInk(x, y + 1)) ty++;
                  samples++;
                }
              }
              if (!samples) continue;
              const rx = tx / samples, ry = ty / samples;
              if (rx > 0.16 && ry > 0.16 && Math.min(rx, ry) / Math.max(rx, ry) > 0.52) {
                const sc = rx + ry;
                if (sc > qrScoreBest) { qrScoreBest = sc; qrCellX = (cx + 0.5) / gx; }
              }
              if (rx > 0.20 && ry < rx * 0.42) {
                if (rx > barScoreBest) { barScoreBest = rx; barCellY = (cy + 0.5) / gy; }
              }
            }
          }
          if (qrScoreBest > 0.36) qrFound = { x: slotX0 + qrCellX * slotW - slotW * 0.15, y: h * 0.2, width: slotW * 0.3, height: h * 0.5 };
          if (barScoreBest > 0.24) barFound = { x: slotX0 + slotW * 0.1, y: barCellY * h - h * 0.12, width: slotW * 0.75, height: h * 0.24 };
        }

        const codeType = (qrFound && barFound) ? 'both' : (barFound ? 'barcode' : 'qr');
        const qrCenterRel = qrFound ? (((qrFound.x + qrFound.width / 2) - slotX0) / Math.max(1, slotW)) : 0.24;
        const codePos = qrCenterRel > 0.52 ? 'right' : 'left';
        const barcodePos = (barFound && (barFound.y + barFound.height / 2) < h * 0.46) ? 'top' : 'bottom';

        // 3. Detect Header style (inverted black bar vs divider line) & Outer border box
        let topBandDark = 0, topBandTot = 0;
        for (let y = Math.round(h * 0.04); y < Math.round(h * 0.22); y++) {
          for (let x = slotX0 + Math.round(slotW * 0.08); x < slotX1 - Math.round(slotW * 0.08); x += 2) {
            if (isInk(x, y)) topBandDark++;
            topBandTot++;
          }
        }
        const headerStyle = (topBandTot && topBandDark / topBandTot > 0.52) ? 'inverted' : 'line';

        let perimInk = 0, perimTot = 0;
        const pxM = Math.max(2, Math.round(slotW * 0.04)), pyM = Math.max(2, Math.round(h * 0.05));
        for (let x = slotX0 + pxM; x < slotX1 - pxM; x += 2) {
          if (isInk(x, pyM) || isInk(x, pyM + 1)) perimInk++;
          if (isInk(x, h - 1 - pyM) || isInk(x, h - 2 - pyM)) perimInk++;
          perimTot += 2;
        }
        const borderStyle = (perimTot && perimInk / perimTot > 0.55) ? 'thin' : 'none';

        // 4. Pick closest jewellery label preset & dimensions
        let preset = '50x25', widthMm = 50, heightMm = 25, rollWidthMm = 58, colGapMm = 2, rot90 = false;
        if (columns === 2) {
          if (slotAspect >= 1.35) {
            preset = '25x15_2up_qr_jewel'; widthMm = 25; heightMm = 15; rollWidthMm = 58; colGapMm = 2;
          } else if (slotAspect < 0.78) {
            preset = '25x50_2up'; widthMm = 25; heightMm = 50; rollWidthMm = 58; colGapMm = 2;
          } else {
            preset = '50x25_2up_58'; widthMm = 50; heightMm = 25; rollWidthMm = 58; colGapMm = 2; rot90 = true;
          }
        } else if (layout === 'dumbbell') {
          if (aspect >= 4.2) { preset = '70x15_tail'; widthMm = 70; heightMm = 15; rollWidthMm = 80; }
          else if (aspect >= 3.8) { preset = '55x12_tail'; widthMm = 55; heightMm = 12; rollWidthMm = 58; }
          else { preset = '50x15_tail'; widthMm = 50; heightMm = 15; rollWidthMm = 58; }
        } else {
          if (aspect < 0.75) { preset = '25x50'; widthMm = 25; heightMm = 50; rollWidthMm = 58; }
          else if (aspect >= 1.85) { preset = '50x25'; widthMm = 50; heightMm = 25; rollWidthMm = 58; }
          else if (aspect >= 1.56 && h < w * 0.66) { preset = '25x15'; widthMm = 25; heightMm = 15; rollWidthMm = 58; }
          else { preset = '38x25'; widthMm = 38; heightMm = 25; rollWidthMm = 58; }
        }

        window.glTagDesignerPushHistory?.();
        const d = window._glTagDesignerDraft || {};
        d.preset = preset;
        d.savedProfileName = '';
        d.columns = columns;
        d.columnGapMm = colGapMm;
        d.rotateEachTag90 = rot90;
        d.layout = layout;
        d.widthMm = widthMm;
        d.heightMm = heightMm;
        d.rollWidthMm = rollWidthMm;
        d.codeType = codeType;
        d.codePos = codePos;
        d.barcodePos = barcodePos;
        d.headerStyle = heightMm <= 16 ? 'none' : headerStyle;
        d.borderStyle = borderStyle;
        d.boldAll = true;
        d.freeLayout = false;
        d.elementLayout = {};
        if (heightMm <= 16) {
          d.fields = Object.assign({}, d.fields || {}, { shopName: false, tagCode: true, product: false, purity: true, grossWt: true, netWt: true, huid: true });
          d.tagCodePos = 'above-product';
        } else {
          d.fields = Object.assign({}, d.fields || {}, { shopName: true, tagCode: true, product: true, purity: true, grossWt: true, netWt: true, huid: true });
        }
        window._glTagDesignerDraft = d;
        try { window.goldleafDirectPrint?.saveTagLabelConfig?.(d, false); } catch (_) {}
        window._glTagDesignerCloudTs = String(pdfConfig('retail')?.updatedAt || '');

        const summary = (columns > 1 ? (columns + '-Up ') : '') + widthMm + '×' + heightMm + 'mm'
          + (layout === 'dumbbell' ? ' Tail' : '')
          + ' · ' + codeType.toUpperCase() + ' (' + codePos.toUpperCase() + ')';
        window._glTdSampleRef = { dataUrl, summary, mode: 'side', opacity: 45 };
        window.glRenderPrintFormatDesignerModal();
        if (typeof say === 'function') say('✨ Matched uploaded tag photo → ' + summary);
      } catch (err) {
        if (typeof say === 'function') say('Could not analyze tag image: ' + (err?.message || err));
      }
    };
    img.src = String(reader.result || '');
  };
  reader.readAsDataURL(file);
};

window.glTagDesignerSetRefMode = function (mode) {
  if (!window._glTdSampleRef) return;
  window._glTdSampleRef.mode = ['side', 'overlay', 'off'].includes(mode) ? mode : 'side';
  window.glRenderPrintFormatDesignerModal();
};
window.glTagDesignerSetRefOpacity = function (val) {
  if (!window._glTdSampleRef) return;
  const op = Math.max(15, Math.min(85, Math.round(Number(val) || 45)));
  window._glTdSampleRef.opacity = op;
  const lbl = document.getElementById('glTdRefOpLbl'); if (lbl) lbl.textContent = op + '%';
  const img = document.getElementById('glTdOverlayImg'); if (img) img.style.opacity = (op / 100).toFixed(2);
};
window.glTagDesignerClearRefPhoto = function () {
  window._glTdSampleRef = null;
  window.glRenderPrintFormatDesignerModal();
};
window.glBillDesignerSaveCloud = function () {
  const b = window._glBillDesignerDraft || {};
  const cur = pdfConfig('retail');
  const isEstDoc = (b.docType || 'estimate') === 'estimate';
  const next = Object.assign({}, cur, {
    template: (!isEstDoc && PDF_LAYOUTS[b.paperFormat]) ? b.paperFormat : cur.template,
    estimateTemplate: isEstDoc ? (b.paperFormat === 'thermal-58' ? 'thermal-estimate-58' : 'thermal-estimate-80') : (cur.estimateTemplate || 'thermal-estimate-80'),
    estSizePreset: b.estSizePreset || cur.estSizePreset || 'plus2',
    shopName: b.shopName || cur.shopName,
    headerText: b.headerText || '',
    estimateBottomMargin: isEstDoc ? (b.footerText || cur.estimateBottomMargin) : cur.estimateBottomMargin,
    footerText: !isEstDoc ? (b.footerText || cur.footerText) : cur.footerText,
    showGrossLess: !!b.showGrossLess,
    showNetWeight: !!b.showNetWeight,
    showWastage: !!b.showWastage,
    showWastageAmount: !!b.showWastageAmount,
    showMaking: !!b.showMaking,
    showRate: !!b.showRate,
    showHuid: !!b.showHuid,
    showStones: !!b.showStones,
    showOtherCharges: b.showOtherCharges !== false,
    showVa: b.showVa !== false,
    showModel: !!b.showModel,
    respectProductPrintFlags: b.respectProductPrintFlags !== false,
    showExchange: !!b.showExchange,
    showBankQR: !!b.showBankQR,
    showTerms: !!b.showTerms,
    showRateStrip: b.showRateStrip !== false,
    showPanState: b.showPanState !== false,
    showHallmark: b.showHallmark !== false,
    showHsnSummary: b.showHsnSummary !== false,
    showChitSummary: b.showChitSummary !== false,
    showAmountWords: b.showAmountWords !== false,
    shopPan: String(b.shopPan || cur.shopPan || '').trim().toUpperCase(),
    shopStateCode: String(b.shopStateCode || cur.shopStateCode || '33 - Tamil Nadu').trim(),
    upiId: String(b.upiId ?? cur.upiId ?? '').trim(),
    showEstCustomerName: !!b.showEstCustomerName,
    showEstCustomerPhone: !!b.showEstCustomerPhone,
    billDesign: {
      docType: b.docType || 'estimate',
      paperFormat: b.paperFormat || 'thermal-80',
      estSizePreset: b.estSizePreset || cur.estSizePreset || 'plus2',
      fontFamily: b.fontFamily || 'Arial, Helvetica, sans-serif',
      fontScale: Number(b.fontScale) || 100,
      totalScale: Number(b.totalScale) || 115,
      pageMarginMm: Number(b.pageMarginMm ?? 6) || 6,
      printDarkness: Math.max(1, Math.min(15, Math.round(Number(b.printDarkness ?? 10) || 10))),
      pageBreakMode: ['auto-clean', 'fit-single', 'continuous'].includes(b.pageBreakMode) ? b.pageBreakMode : 'auto-clean',
      accentColor: b.accentColor || '#0f4c32',
      headerAlign: b.headerAlign || 'left',
      tableStyle: b.tableStyle || 'grid',
      boldHeaders: !!b.boldHeaders,
      topLine: !!b.topLine,
      bottomLine: !!b.bottomLine,
      showSignature: !!b.showSignature,
      wrapText: b.wrapText !== false,
      logoDataUrl: String(b.logoDataUrl || ''),
      logoWidthPx: Math.max(28, Math.min(280, Number(b.logoWidthPx) || 84)),
      logoFreePos: !!b.logoFreePos,
      logoX: Number(b.logoX) || 0,
      logoY: Number(b.logoY) || 0,
      headerBannerDataUrl: String(b.headerBannerDataUrl || ''),
      headerBannerHeightPx: Math.max(36, Math.min(280, Number(b.headerBannerHeightPx) || 115)),
      headerBannerWidthPct: Math.max(40, Math.min(100, Number(b.headerBannerWidthPct) || 100)),
      bannerX: Number(b.bannerX) || 0,
      bannerY: Number(b.bannerY) || 0,
      hideTextHeaderWithBanner: b.hideTextHeaderWithBanner !== false,
      customQrDataUrl: String(b.customQrDataUrl || ''),
      qrStyle: ['square', 'rounded', 'dots', 'classy', 'diamond', 'star', 'bars-v', 'bars-h', 'framed', 'micro-dots'].includes(b.qrStyle) ? b.qrStyle : 'square',
      prePrintedHeader: !!b.prePrintedHeader,
      prePrintedTopMm: Math.max(10, Math.min(75, Number(b.prePrintedTopMm ?? 38) || 38)),
      showRateStrip: b.showRateStrip !== false,
      showPanState: b.showPanState !== false,
      showHallmark: b.showHallmark !== false,
      showHsnSummary: b.showHsnSummary !== false,
      showChitSummary: b.showChitSummary !== false,
      showAmountWords: b.showAmountWords !== false,
      shopPan: String(b.shopPan || cur.shopPan || '').trim().toUpperCase(),
      shopStateCode: String(b.shopStateCode || cur.shopStateCode || '33 - Tamil Nadu').trim(),
      upiId: String(b.upiId ?? cur.upiId ?? '').trim(),
      sectionOffsets: (b.sectionOffsets && typeof b.sectionOffsets === 'object') ? b.sectionOffsets : {},
      previewZoomMode: b.previewZoomMode === '100' ? '100' : 'fit',
      headerPt: Number(b.headerPt) > 0 ? Number(b.headerPt) : undefined,
      metaPt: Number(b.metaPt) > 0 ? Number(b.metaPt) : undefined,
      customerPt: Number(b.customerPt) > 0 ? Number(b.customerPt) : undefined,
      tableHeadPt: Number(b.tableHeadPt) > 0 ? Number(b.tableHeadPt) : undefined,
      tableBodyPt: Number(b.tableBodyPt) > 0 ? Number(b.tableBodyPt) : undefined,
      totalPt: Number(b.totalPt) > 0 ? Number(b.totalPt) : undefined,
      footerPt: Number(b.footerPt) > 0 ? Number(b.footerPt) : undefined
    },
    updatedAt: new Date().toISOString()
  });
  db.pdfSettings = Object.assign({}, db.pdfSettings, { retail: next });
  glWritePdfMirror('retail', next);
  save();
  glApplyCustomBillFormatCss();
  if (typeof window.glRecordActivity === 'function') {
    window.glRecordActivity('Print Format Designer Saved', (isEstDoc ? 'Quotation Option A · ' : '') + (b.paperFormat || '80mm') + ' (Cloud Synced)');
  }
  if (typeof say === 'function') say(isEstDoc ? '🔒 Quotation Option A Format saved to Cloud — synced across Eye Icon Modal View, Format Designer & Print!' : 'A4 / A5 / Thermal Print Format saved to Cloud — applied across all devices!');
  document.getElementById('glTagDesignerModal')?.remove();
  render();
};
window.glBillDesignerTestPrint = async function () {
  const b = window._glBillDesignerDraft || {};
  window.glBillDesignerSaveCloud();
  const isEstDoc = (b.docType || 'estimate') === 'estimate';
  if (isEstDoc) {
    const estTpl = b.paperFormat === 'thermal-58' ? 'thermal-estimate-58' : 'thermal-estimate-80';
    const estModel = window.glBillDesignerBuildOptionASampleModel(b);
    if (typeof pdfTriggerPrint === 'function') {
      await pdfTriggerPrint(estModel, 'retail', estTpl, true, { skipReprintCheck: true, forceReprint: true });
    }
    return;
  }
  const chosen = b.paperFormat || 'classic';
  const model = typeof pdfSampleModel === 'function' ? pdfSampleModel('retail', 'bill', chosen) : null;
  if (!model || typeof pdfTriggerPrint !== 'function') {
    if (typeof say === 'function') say('Test print engine is loading — please retry once.');
    return;
  }
  await pdfTriggerPrint(model, 'retail', chosen, true, { skipReprintCheck: true, forceReprint: true });
};
window.glBillDesignerSaveNamed = function () {
  const inp = document.getElementById('glBdPresetName');
  const name = String(inp?.value || '').trim();
  if (!name) return say('Enter a preset name (e.g. Festival A4 or Counter A5).');
  window.glBillDesignerSaveCloud();
  const cur = pdfConfig('retail');
  const presets = Array.isArray(cur.savedPresets) ? cur.savedPresets.filter(p => p && p.name !== name) : [];
  const snap = Object.assign({}, cur); delete snap.savedPresets;
  presets.unshift({ name, savedAt: new Date().toISOString(), config: snap });
  db.pdfSettings = Object.assign({}, db.pdfSettings, { retail: Object.assign({}, cur, { savedPresets: presets.slice(0, 15), updatedAt: new Date().toISOString() }) });
  save();
  say('Saved named print format preset "' + name + '" to Cloud.');
};
function glRerenderPrinterCardInPlace(toastText) {
  if (toastText) window._glPrinterToastMsg = toastText;
  const listEl = document.getElementById('glOnlinePrintersList');
  if (listEl) listEl.innerHTML = glRenderOnlinePrintersRows(window._glLastDetectedPrinters);
}
window.glSelectPrinterChannel = function (chId) {
  const valid = ['usb', 'lan', 'wifi', 'bluetooth'].includes(chId) ? chId : 'lan';
  window._glPrinterChannelFilter = valid;
  window.goldleafDirectPrint?.setDevicePrinterPref?.({ activeChannel: valid });
  const chObj = GL_PRINTER_CHANNELS.find(c => c.id === valid);
  glRerenderPrinterCardInPlace('Viewing ' + (chObj ? chObj.label : valid.toUpperCase()) + ' live printers (other active channels remain ON).');
};
window.glToggleChannelHeaderSwitch = function (chId, checked) {
  const valid = ['usb', 'lan', 'wifi', 'bluetooth'].includes(chId) ? chId : 'lan';
  const chObj = GL_PRINTER_CHANNELS.find(c => c.id === valid);
  if (checked) {
    window._glPrinterChannelFilter = valid;
    window.goldleafDirectPrint?.setDevicePrinterPref?.({ activeChannel: valid });
    glRerenderPrinterCardInPlace((chObj ? chObj.label : valid.toUpperCase()) + ' channel ON — select a printer & paper size below.');
  } else {
    const sizeRoutes = window.glGetEffectiveSizeRoutes();
    let turnedOff = 0;
    Object.keys(sizeRoutes).forEach(sz => {
      if (sizeRoutes[sz]?.channel === valid) { delete sizeRoutes[sz]; turnedOff++; }
    });
    if (window._glPrinterChannelFilter === valid) {
      window._glPrinterChannelFilter = '__NONE__';
    }
    glPersistSizeRoutes(sizeRoutes, window._glPrinterChannelFilter === '__NONE__' ? '__NONE__' : window._glPrinterChannelFilter);
    glRerenderPrinterCardInPlace(turnedOff > 0
      ? ((chObj ? chObj.label : valid.toUpperCase()) + ' channel turned OFF (' + turnedOff + ' printer disabled).')
      : ((chObj ? chObj.label : valid.toUpperCase()) + ' channel turned OFF.'));
  }
};
window.glTogglePrinterDocType = function (printerName, docId) {
  const sizeRoutes = window.glGetEffectiveSizeRoutes();
  const mySize = Object.keys(sizeRoutes).find(sz => sizeRoutes[sz]?.printerName === printerName);
  if (!mySize) return;
  const r = sizeRoutes[mySize];
  const dObj = GL_PRINTER_DOC_TYPES.find(d => d.id === docId);
  const dLabel = dObj ? dObj.label : docId;
  const curDocs = new Set(Array.isArray(r.docs) && r.docs.length ? r.docs : glDefaultDocsForSize(mySize));
  if (curDocs.has(docId)) {
    if (curDocs.size <= 1) {
      // Already the ONLY document selected (e.g. clicking Tag to print ONLY Tags!) — confirm & persist explicitly!
      r.docs = [docId];
      glPersistSizeRoutes(sizeRoutes, r.channel);
      const onlyMsg = '✓ Confirmed: ' + printerName + ' (' + mySize + ') is set to print ONLY "' + dLabel + '".';
      glRerenderPrinterCardInPlace(onlyMsg);
      if (typeof say === 'function') say(onlyMsg);
      return;
    }
    curDocs.delete(docId);
  } else {
    // Move this document type cleanly from any other printer so each document prints to 1 chosen printer
    Object.keys(sizeRoutes).forEach(sz => {
      if (sz !== mySize && Array.isArray(sizeRoutes[sz]?.docs)) {
        sizeRoutes[sz].docs = sizeRoutes[sz].docs.filter(d => d !== docId);
      }
    });
    curDocs.add(docId);
  }
  r.docs = [...curDocs];
  glPersistSizeRoutes(sizeRoutes, r.channel);
  const msg = '✓ Updated Print For on ' + printerName + ' (' + mySize + '): ' + r.docs.map(id => GL_PRINTER_DOC_TYPES.find(x => x.id === id)?.label || id).join(', ') + '.';
  glRerenderPrinterCardInPlace(msg);
  if (typeof say === 'function') say(msg);
};
window.glSetPrinterOnlyDocType = function (printerName, docId) {
  const sizeRoutes = window.glGetEffectiveSizeRoutes();
  const mySize = Object.keys(sizeRoutes).find(sz => sizeRoutes[sz]?.printerName === printerName);
  if (!mySize) return;
  const r = sizeRoutes[mySize];
  Object.keys(sizeRoutes).forEach(sz => {
    if (sz !== mySize && Array.isArray(sizeRoutes[sz]?.docs)) {
      sizeRoutes[sz].docs = sizeRoutes[sz].docs.filter(d => d !== docId);
    }
  });
  r.docs = [docId];
  glPersistSizeRoutes(sizeRoutes, r.channel);
  const dObj = GL_PRINTER_DOC_TYPES.find(d => d.id === docId);
  const msg = '✓ ' + printerName + ' (' + mySize + ') locked to print ONLY "' + (dObj ? dObj.label : docId) + '"!';
  glRerenderPrinterCardInPlace(msg);
  if (typeof say === 'function') say(msg);
};
window.glTogglePrinterEnable = function (printerName, enabled, channel, connectionType, port) {
  const sizeRoutes = window.glGetEffectiveSizeRoutes();
  if (!enabled) {
    Object.keys(sizeRoutes).forEach(sz => {
      if (sizeRoutes[sz]?.printerName === printerName) delete sizeRoutes[sz];
    });
    glPersistSizeRoutes(sizeRoutes, channel);
    glRerenderPrinterCardInPlace(printerName + ' turned OFF.');
    return;
  }
  // Already has a size? keep it. Otherwise pick first UNLOCKED paper size (never steal from another active printer!)
  const alreadySz = Object.keys(sizeRoutes).find(sz => sizeRoutes[sz]?.printerName === printerName);
  if (alreadySz) {
    glPersistSizeRoutes(sizeRoutes, channel);
    glRerenderPrinterCardInPlace(printerName + ' active on ' + alreadySz + '.');
    return;
  }
  const preferred = glDefaultSizeForPrinter({ name: printerName, channel });
  const candidates = [preferred, ...GL_PRINTER_SIZES.map(s => s.id).filter(id => id !== preferred)];
  const freeSize = candidates.find(sz => !sizeRoutes[sz]);
  if (!freeSize) {
    glRerenderPrinterCardInPlace('🔒 All 4 paper sizes (80mm, 58mm, A4, Tag) are already assigned to other printers. Turn one OFF first.');
    say('All paper sizes are already assigned to other active printers. Turn one OFF first.');
    return;
  }
  sizeRoutes[freeSize] = { printerName, channel, connectionType: connectionType || channel.toUpperCase(), port: port || '' };
  glPersistSizeRoutes(sizeRoutes, channel);
  glRerenderPrinterCardInPlace('✓ ' + printerName + ' switched ON for ' + freeSize + ' (synced to Print & PDF Templates).');
};
window.glAssignPrinterPaperSize = function (printerName, sizeId, channel, connectionType, port) {
  const sizeRoutes = window.glGetEffectiveSizeRoutes();
  const currentOwner = sizeRoutes[sizeId]?.printerName || '';
  // Toggle OFF only if clicking the same size already active on THIS printer
  if (currentOwner === printerName) {
    delete sizeRoutes[sizeId];
    glPersistSizeRoutes(sizeRoutes, channel);
    glRerenderPrinterCardInPlace('Removed ' + sizeId + ' from ' + printerName + '.');
    return;
  }
  // Remove any previous size held by THIS printer (1 paper size per printer) and cleanly reassign sizeId to THIS printer
  Object.keys(sizeRoutes).forEach(sz => {
    if (sizeRoutes[sz]?.printerName === printerName) delete sizeRoutes[sz];
  });
  const defaultDocs = glDefaultDocsForSize(sizeId);
  Object.keys(sizeRoutes).forEach(sz => {
    if (sz !== sizeId && Array.isArray(sizeRoutes[sz]?.docs)) {
      sizeRoutes[sz].docs = sizeRoutes[sz].docs.filter(d => !defaultDocs.includes(d));
    }
  });
  sizeRoutes[sizeId] = {
    printerName,
    channel,
    connectionType: connectionType || channel.toUpperCase(),
    port: port || '',
    docs: defaultDocs
  };
  glPersistSizeRoutes(sizeRoutes, channel);
  const msg = '✓ ' + printerName + ' → ' + sizeId + ' (' + defaultDocs.map(id => GL_PRINTER_DOC_TYPES.find(x => x.id === id)?.label || id).join(', ') + ' only) saved!';
  glRerenderPrinterCardInPlace(msg);
  if (typeof say === 'function') say(msg);
};
window.glSaveNamedTemplatePreset = function () {
  const inp = document.getElementById('glPresetNameInput');
  const name = String(inp?.value || '').trim();
  if (!name) return say('Enter a custom preset name (e.g. Counter 80mm).');
  const form = document.getElementById('pdfSettingsForm');
  const mode = form?.dataset?.mode || 'retail';
  const snap = typeof pdfReadSettingsForm === 'function' ? pdfReadSettingsForm() : pdfConfig(mode);
  const cur = pdfConfig(mode);
  const presets = Array.isArray(cur.savedPresets) ? cur.savedPresets.filter(p => p && p.name !== name) : [];
  const cleanSnap = Object.assign({}, snap);
  delete cleanSnap.savedPresets;
  presets.unshift({ name, savedAt: new Date().toISOString(), config: cleanSnap });
  db.pdfSettings = Object.assign({}, db.pdfSettings, { [mode]: Object.assign({}, cur, { savedPresets: presets.slice(0, 15), updatedAt: new Date().toISOString() }) });
  save();
  if (inp) inp.value = '';
  render();
  say('Saved template preset "' + name + '" (your 80mm / PDF format is safely preserved).');
};
window.glLoadNamedTemplatePreset = function (name) {
  const form = document.getElementById('pdfSettingsForm');
  const mode = form?.dataset?.mode || 'retail';
  const cur = pdfConfig(mode);
  const found = (Array.isArray(cur.savedPresets) ? cur.savedPresets : []).find(p => p && p.name === name);
  if (!found || !found.config) return say('Preset not found.');
  db.pdfSettings = Object.assign({}, db.pdfSettings, {
    [mode]: Object.assign({}, cur, found.config, { savedPresets: cur.savedPresets, updatedAt: new Date().toISOString() })
  });
  window._glBillDesignerDraft = null;
  glApplyCustomBillFormatCss();
  save();
  render();
  say('Applied saved template preset "' + name + '".');
};
window.glDeleteNamedTemplatePreset = function (name) {
  const form = document.getElementById('pdfSettingsForm');
  const mode = form?.dataset?.mode || 'retail';
  const cur = pdfConfig(mode);
  const nextPresets = (Array.isArray(cur.savedPresets) ? cur.savedPresets : []).filter(p => p && p.name !== name);
  db.pdfSettings = Object.assign({}, db.pdfSettings, { [mode]: Object.assign({}, cur, { savedPresets: nextPresets, updatedAt: new Date().toISOString() }) });
  save();
  render();
  say('Removed template preset "' + name + '".');
};
window.glSyncedPrintersSummaryHtml = function (cfgArg) {
  const cfg = cfgArg || pdfConfig('retail');
  const sizeRoutes = window.glGetEffectiveSizeRoutes(cfg);
  const presets = Array.isArray(cfg.savedPresets) ? cfg.savedPresets : [];
  const chips = GL_PRINTER_SIZES.map(sz => {
    const r = sizeRoutes[sz.id];
    const docTxt = r ? (Array.isArray(r.docs) && r.docs.length ? r.docs : glDefaultDocsForSize(sz.id))
      .map(id => (GL_PRINTER_DOC_TYPES.find(d => d.id === id)?.label || id)).join(', ') : '';
    return '<div class="gl-sync-pr-chip ' + (r ? 'is-on' : '') + '">'
      + '<span class="gl-sync-pr-sz">' + esc(sz.label) + '</span>'
      + '<b class="gl-sync-pr-nm">' + (r ? (esc(r.printerName) + ' <small>(' + esc(String(r.channel || '').toUpperCase()) + ')</small>') : '<span class="muted">Not assigned</span>') + '</b>'
      + (docTxt ? '<small style="font-size:10.5px;color:var(--muted,#627068)">' + esc(docTxt) + '</small>' : '')
      + '</div>';
  }).join('');
  const presetListHtml = presets.length
    ? '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px">'
      + presets.map(p => {
          const safeN = esc(p.name).replace(/'/g, "\\'");
          return '<span style="display:inline-flex;align-items:center;gap:4px;padding:3px 7px;border-radius:999px;border:1px solid var(--line,#d6cfc0);background:var(--white,#fff);font-size:11.5px;font-weight:700">'
            + '<button type="button" style="border:0;background:transparent;padding:0 3px;min-height:22px;font-size:11.5px;font-weight:750;color:#0f4c32;cursor:pointer" onclick="glLoadNamedTemplatePreset(\'' + safeN + '\')" title="Load this saved template preset">📄 ' + esc(p.name) + '</button>'
            + '<button type="button" style="border:0;background:transparent;padding:0 2px;min-height:20px;font-size:12px;color:#b91c1c;cursor:pointer" onclick="glDeleteNamedTemplatePreset(\'' + safeN + '\')" title="Delete preset">×</button>'
            + '</span>';
        }).join('')
      + '</div>'
    : '';
  return '<style>'
    + '.gl-sync-pr-box{margin:0 0 12px;padding:11px 13px;border-radius:12px;border:1.5px solid rgba(15,76,50,.32);background:linear-gradient(135deg,#f3fbf7 0%,#faf7ef 100%)}'
    + '.gl-sync-pr-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:8px}'
    + '.gl-sync-pr-head b{font-size:13px;color:#0f4c32}'
    + '.gl-sync-pr-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:7px}'
    + '.gl-sync-pr-chip{padding:7px 10px;border-radius:9px;border:1px solid var(--line,#dcd5c5);background:var(--white,#fff);display:flex;flex-direction:column;gap:2px}'
    + '.gl-sync-pr-chip.is-on{border-color:#0f4c32;background:#ecfdf5}'
    + '.gl-sync-pr-sz{font-size:10.5px;font-weight:800;text-transform:uppercase;letter-spacing:.4px;color:var(--muted,#627068)}'
    + '.gl-sync-pr-nm{font-size:12px;color:var(--ink,#13251c);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
    + '.gl-sync-pr-chip.is-on .gl-sync-pr-sz{color:#0f4c32}'
    + '.gl-preset-bar{margin-top:9px;padding-top:9px;border-top:1px dashed var(--line,#d8cfbe);display:flex;flex-wrap:wrap;align-items:center;gap:6px}'
    + 'html[data-theme="dark"] .gl-sync-pr-box{background:linear-gradient(135deg,#10231b 0%,#1a211d 100%);border-color:rgba(212,175,55,.35)}'
    + 'html[data-theme="dark"] .gl-sync-pr-head b{color:#86efac}'
    + 'html[data-theme="dark"] .gl-sync-pr-chip{background:#18241e;border-color:#2c3b33}'
    + 'html[data-theme="dark"] .gl-sync-pr-chip.is-on{background:#0f2e20;border-color:#34d399}'
    + 'html[data-theme="dark"] .gl-sync-pr-nm{color:#eef5f0}'
    + '</style>'
    + '<div class="gl-sync-pr-box">'
    + '<div class="gl-sync-pr-head">'
    + '<div><b>🖨 Active Printers (Auto-Synced from Settings → Printer)</b><div style="font-size:11.3px;color:var(--muted,#627068)">Each printer &amp; paper size configured in Settings → Printer automatically updates here.</div></div>'
    + '<div style="display:flex;gap:6px;flex-wrap:wrap">'
    + ((typeof window.glCanAccessFormatDesigner === 'function' && window.glCanAccessFormatDesigner()) ? '<button type="button" onclick="window.glOpenPrintFormatDesigner&&glOpenPrintFormatDesigner(\'bill\')" style="min-height:32px;padding:4px 11px;font-size:11.8px;font-weight:800;border-radius:8px;border:1.5px solid #b88728;background:#fef9e7;color:#143828">🎨 Open Format Designer (A4 / A5 / Tag)</button>' : '')
    + '<button type="button" onclick="window.rgaOpenSetting&&rgaOpenSetting(\'Printer\',\'Printer\')" style="min-height:32px;padding:4px 11px;font-size:11.8px;font-weight:750;border-radius:8px">⚙ Change in Printer Settings</button>'
    + '</div>'
    + '</div>'
    + '<div class="gl-sync-pr-grid">' + chips + '</div>'
    + '<div class="gl-preset-bar">'
    + '<b style="font-size:11.8px;color:var(--ink,#13251c)">💾 Save Template Preset:</b>'
    + '<input type="text" id="glPresetNameInput" placeholder="Custom name (e.g. Counter 80mm)" style="flex:1 1 180px;min-width:140px;max-width:260px;min-height:31px;height:31px;padding:3px 9px;border-radius:7px;font-size:12px">'
    + '<button type="button" onclick="glSaveNamedTemplatePreset()" style="min-height:31px;padding:3px 10px;font-size:11.8px;font-weight:750;border-radius:7px">＋ Save Named Preset</button>'
    + '</div>'
    + presetListHtml
    + '</div>';
};
function glRenderOnlinePrintersRows(detectedDetails) {
  const devPref = window.goldleafDirectPrint?.getDevicePrinterPref?.() || {};
  const sizeRoutes = window.glGetEffectiveSizeRoutes();
  const allList = glCollectAllPrinters(detectedDetails);
  const rawCh = window._glPrinterChannelFilter;
  const _mobNoUsb = !!(window.glIsMobileAppOrPhone && window.glIsMobileAppOrPhone());
  const activeCh0 = rawCh === '__NONE__'
    ? '__NONE__'
    : (['usb', 'lan', 'wifi', 'bluetooth'].includes(rawCh)
        ? rawCh
        : (['usb', 'lan', 'wifi', 'bluetooth'].includes(devPref.activeChannel) ? devPref.activeChannel : 'lan'));
  const activeCh = (_mobNoUsb && activeCh0 === 'usb') ? 'bluetooth' : activeCh0;
  window._glPrinterChannelFilter = activeCh;

  const chObj = GL_PRINTER_CHANNELS.find(c => c.id === activeCh) || null;
  const list = chObj ? allList.filter(p => p.channel === activeCh) : [];
  const tagCfg = window.goldleafDirectPrint?.getTagLabelConfig?.() || {};
  const presetVal = tagCfg.preset || devPref.tagSizePreset || '50x25';
  const isCustomTag = presetVal === 'custom';

  const _isMobPhone = !!(window.glIsMobileAppOrPhone && window.glIsMobileAppOrPhone());
  const channelCards = GL_PRINTER_CHANNELS.filter(ch => !(_isMobPhone && ch.id === 'usb')).map(ch => {
    const isViewing = activeCh === ch.id;
    const activeInCh = Object.values(sizeRoutes).filter(r => r && r.channel === ch.id);
    const activeCount = activeInCh.length;
    const detectedInCh = allList.filter(p => p.channel === ch.id && p.online).length;
    const isSwitchOn = activeCount > 0 || isViewing;
    const subTxt = activeCount > 0
      ? ('✓ ' + activeCount + ' ON · ' + esc(activeInCh.map(x => Object.keys(sizeRoutes).find(k => sizeRoutes[k] === x)).filter(Boolean).join(', ')))
      : (detectedInCh > 0 ? ('🟢 ' + detectedInCh + ' live · ' + esc(ch.sub)) : esc(ch.sub));
    return '<div class="gl-ch-card ' + (isViewing ? 'is-viewing ' : '') + (activeCount > 0 ? 'is-on' : '') + '" onclick="glSelectPrinterChannel(\'' + ch.id + '\')">'
      + '<div class="gl-ch-card-l">'
      + '<div class="gl-ch-card-t"><span>' + ch.icon + '</span><span>' + esc(ch.label) + '</span>' + (isViewing ? '<span class="gl-ch-view-dot">Viewing</span>' : '') + '</div>'
      + '<div class="gl-ch-card-s">' + subTxt + '</div>'
      + '</div>'
      + '<label class="gl-pr-sw" onclick="event.stopPropagation()" title="' + (isSwitchOn ? 'Turn ' + esc(ch.label) + ' OFF' : 'Turn ' + esc(ch.label) + ' ON') + '">'
      + '<input type="checkbox" ' + (isSwitchOn ? 'checked' : '') + ' onchange="glToggleChannelHeaderSwitch(\'' + ch.id + '\',this.checked)">'
      + '<span class="gl-pr-sw-track"></span></label>'
      + '</div>';
  }).join('');

  let channelActionBar = '';
  if (activeCh === 'lan' || activeCh === 'wifi') {
    channelActionBar = '<div class="gl-lan-add-row" style="margin:6px 0 8px">'
      + '<b style="font-size:11.8px;color:var(--ink,#13251c);flex-shrink:0">' + chObj.icon + ' Direct ' + chObj.label + ' IP:</b>'
      + '<input type="text" id="glLanIpInput" placeholder="e.g. 192.168.29.147" style="flex:1 1 130px;min-width:110px;max-width:190px;min-height:32px;padding:4px 8px;border-radius:7px;border:1px solid var(--line,#d6cfc0);font-size:12px">'
      + '<input type="number" id="glLanPortInput" value="9100" min="1" max="65535" style="width:68px;flex:0 0 68px;min-height:32px;padding:4px 6px;border-radius:7px;border:1px solid var(--line,#d6cfc0);font-size:12px" title="TCP Print Port (9100)">'
      + '<button type="button" onclick="glAddManualLanPrinter()" style="min-height:32px;padding:4px 10px;font-size:12px;font-weight:700;white-space:nowrap">＋ Connect IP</button>'
      + '</div>';
  } else if (activeCh === 'bluetooth') {
    const hasNativeBt = !!window.goldleafDirectPrint?.hasNativeBluetooth?.();
    const isApkLegacy = !hasNativeBt && /GoldleafAPK\/|; wv\)/i.test(navigator.userAgent || '');
    const btProto = tagCfg.protocol || devPref.btProtocol || 'auto';
    const tagPresets = window.goldleafDirectPrint?.TAG_LABEL_PRESETS || [];
    channelActionBar = '<div class="gl-bt-bar">'
      + (isApkLegacy
        ? '<a href="https://github.com/gengadharan28-collab/goldleaf-jewellery-ledger/raw/main/Goldleaf-ERP-v12.apk" style="display:inline-flex;align-items:center;gap:6px;min-height:32px;padding:4px 12px;border-radius:8px;background:#0f4c32;color:#fff;font-size:12px;font-weight:800;text-decoration:none">📲 Update Android App (v6) for All Bluetooth Printers</a>'
        : '<button type="button" class="primary" onclick="glScanAndPairBluetooth()" style="min-height:32px;padding:4px 12px;font-size:12px;font-weight:750;border-radius:8px">📶 ' + (hasNativeBt ? 'Scan Nearby Bluetooth Printers' : 'Scan &amp; Pair Bluetooth Printer') + '</button>')
      + (hasNativeBt ? '<button type="button" onclick="window.GoldleafBluetooth&&GoldleafBluetooth.openBluetoothSettings()" style="min-height:32px;padding:4px 10px;font-size:11.8px;font-weight:700;border-radius:8px">⚙ Phone Bluetooth Settings</button>' : '')
      + ((typeof window.glCanAccessFormatDesigner === 'function' && window.glCanAccessFormatDesigner()) ? '<button type="button" onclick="glOpenTagLabelDesigner()" style="min-height:32px;padding:4px 11px;font-size:12px;font-weight:800;border-radius:8px;border:1.5px solid #b88728;background:#fef9e7;color:#143828">🏷️ Tag Label Designer (Cloud)</button>' : '')
      + '<label class="gl-bt-tag-sz">⚙️ Protocol:<select onchange="glSetDeviceBtProtocol(this.value)">'
      + '<option value="auto" ' + (btProto === 'auto' ? 'selected' : '') + '>Auto (All Brands)</option>'
      + '<option value="detong" ' + (btProto === 'detong' ? 'selected' : '') + '>DeTong / Seznik LD0801</option>'
      + '<option value="escpos-label" ' + (btProto === 'escpos-label' ? 'selected' : '') + '>ESC/POS Label (2"/3" BT)</option>'
      + '<option value="tspl" ' + (btProto === 'tspl' ? 'selected' : '') + '>TSPL (TSC / Xprinter / TVS)</option>'
      + '<option value="cpcl" ' + (btProto === 'cpcl' ? 'selected' : '') + '>CPCL (Bixolon / HPRT)</option>'
      + '<option value="zpl" ' + (btProto === 'zpl' ? 'selected' : '') + '>ZPL (Zebra)</option>'
      + '<option value="escpos" ' + (btProto === 'escpos' ? 'selected' : '') + '>ESC/POS (Receipts)</option>'
      + '</select></label>'
      + '<label class="gl-bt-tag-sz">🏷️ Tag Size:<select onchange="glSetDeviceTagSize(this.value)">'
      + tagPresets.map(tp => '<option value="' + esc(tp.id) + '" ' + (presetVal === tp.id ? 'selected' : '') + '>' + esc(tp.label) + '</option>').join('')
      + '<option value="custom" ' + (isCustomTag ? 'selected' : '') + '>Custom (W × H)</option>'
      + '</select></label>'
      + (isCustomTag
        ? '<label class="gl-bt-tag-sz">W:<input type="number" min="10" max="100" step="0.5" value="' + esc(tagCfg.widthMm || devPref.tagWidthMm || 50) + '" style="width:54px" onchange="glSetDeviceCustomTagDim(\'w\',this.value)">mm</label>'
          + '<label class="gl-bt-tag-sz">H:<input type="number" min="10" max="100" step="0.5" value="' + esc(tagCfg.heightMm || devPref.tagHeightMm || 25) + '" style="width:54px" onchange="glSetDeviceCustomTagDim(\'h\',this.value)">mm</label>'
        : '')
      + (_mobNoUsb ? '<div style="width:100%;font-size:10.8px;color:#0f4c32;font-weight:650;margin-top:2px">✓ Pair your Bluetooth printer once in phone Bluetooth Settings — Goldleaf reconnects automatically.</div>' : '<div style="width:100%;font-size:10.8px;color:#0f4c32;font-weight:650;margin-top:2px">✓ <b>Zero-Re-Pair Auto-Reconnect:</b> On Windows PC, pair your Bluetooth printer ONCE in Windows Bluetooth Settings + run Goldleaf Print Helper — Goldleaf prints seamlessly via System BT COM with zero repeated Chrome Pair popups.</div>')
      + '</div>';
  }

  const printerCards = list.length ? list.map(p => {
    const mySize = Object.keys(sizeRoutes).find(sz => sizeRoutes[sz]?.printerName === p.name) || '';
    const isEnabled = !!mySize;
    const safeName = esc(p.name).replace(/'/g, "\\'");
    const safeConn = esc(p.connectionType || '').replace(/'/g, "\\'");
    const safePort = esc(p.port || '').replace(/'/g, "\\'");
    const badge = p.live
      ? (p.online ? '<span class="gl-pr-st is-on">🟢 Online</span>' : '<span class="gl-pr-st is-off">🔴 Offline</span>')
      : '<span class="gl-pr-st is-saved">☁️ Saved</span>';
    const testBtn = p.channel === 'bluetooth'
      ? '<button type="button" class="gl-pr-test-btn primary" onclick="glTestBluetoothPrinter(\'' + safeName + '\',\'' + safePort + '\')">🧪 Test Print</button>'
      : p.isLan
        ? '<button type="button" class="gl-pr-test-btn primary" onclick="glTestLanPrinter(\'' + safeName + '\',\'' + esc(p.lanIp || '').replace(/'/g, "\\'") + '\',' + (Number(p.lanPort) || 9100) + ')">🧪 Test Print</button>'
        : '<button type="button" class="gl-pr-test-btn primary" onclick="window.glCheckLivePrinterStatus&&glCheckLivePrinterStatus()">🧪 Test</button>';
    const connectBtn = !isEnabled
      ? '<button type="button" class="gl-pr-test-btn" style="background:#ecfdf5;border:1px solid #0f4c32;color:#0f4c32" onclick="glTogglePrinterEnable(\'' + safeName + '\',true,\'' + p.channel + '\',\'' + safeConn + '\',\'' + safePort + '\')">⚡ Connect</button>'
      : '';

    const sizePills = GL_PRINTER_SIZES.map(sz => {
      const isMine = mySize === sz.id;
      const otherOwner = sizeRoutes[sz.id]?.printerName && sizeRoutes[sz.id].printerName !== p.name ? sizeRoutes[sz.id].printerName : '';
      return '<button type="button" class="gl-sz-pill ' + (isMine ? 'is-active' : '') + '" '
        + 'title="' + (otherOwner ? ('Move ' + esc(sz.label) + ' from ' + esc(otherOwner) + ' to ' + esc(p.name)) : ('Assign ' + esc(sz.label) + ' to ' + esc(p.name))) + '"'
        + ' onclick="glAssignPrinterPaperSize(\'' + safeName + '\',\'' + sz.id + '\',\'' + p.channel + '\',\'' + safeConn + '\',\'' + safePort + '\')">'
        + (isMine ? '✓ ' : '') + esc(sz.label)
        + '</button>';
    }).join('');

    const myDocs = isEnabled
      ? (Array.isArray(sizeRoutes[mySize]?.docs) && sizeRoutes[mySize].docs.length ? sizeRoutes[mySize].docs : glDefaultDocsForSize(mySize))
      : [];
    const docPills = isEnabled
      ? '<div class="gl-sz-row" style="margin-top:6px;padding-top:6px"><span class="gl-sz-lbl">Print For (Select):</span>'
        + GL_PRINTER_DOC_TYPES.map(dt => {
            const onDoc = myDocs.includes(dt.id);
            return '<button type="button" class="gl-doc-chip ' + (onDoc ? 'is-on' : '') + '" onclick="glTogglePrinterDocType(\'' + safeName + '\',\'' + dt.id + '\')">'
              + (onDoc ? '✓ ' : '+ ') + esc(dt.label) + '</button>';
          }).join('')
        + '</div>'
      : '';

    return '<div class="gl-pr-card ' + (isEnabled ? 'is-on' : '') + '">'
      + '<div class="gl-pr-card-top">'
      + '<div class="gl-pr-card-info">'
      + '<div class="gl-pr-card-name"><b>' + esc(p.name) + '</b>' + badge + '</div>'
      + '<div class="gl-pr-card-meta">' + esc(p.port || p.connectionType || chObj.label) + (mySize ? ' · Assigned: <b>' + esc(mySize) + '</b>' : '') + '</div>'
      + '</div>'
      + '<div class="gl-pr-card-act">'
      + connectBtn
      + testBtn
      + '<label class="gl-pr-sw" title="Turn ' + esc(p.name) + ' ON or OFF">'
      + '<input type="checkbox" ' + (isEnabled ? 'checked' : '') + ' onchange="glTogglePrinterEnable(\'' + safeName + '\',this.checked,\'' + p.channel + '\',\'' + safeConn + '\',\'' + safePort + '\')">'
      + '<span class="gl-pr-sw-track"></span></label>'
      + '</div>'
      + '</div>'
      + '<div class="gl-sz-row"><span class="gl-sz-lbl">Paper Size (1 per printer):</span>' + sizePills + '</div>'
      + docPills
      + '</div>';
  }).join('') : (chObj
    ? '<div class="gl-pr-empty">No live ' + esc(chObj.label) + ' printers detected right now. '
      + (activeCh === 'bluetooth' ? 'Click <b>📶 Scan &amp; Pair Bluetooth Printer</b> above.' : activeCh === 'lan' || activeCh === 'wifi' ? 'Enter your printer IP above or click <b>↻ Scan Live</b>.' : 'Connect your USB printer and click <b>↻ Scan Live</b>.') + '</div>'
    : '<div class="gl-pr-empty">Turn ON any channel switch above (<b>🔌 USB</b>, <b>🌐 LAN</b>, <b>📡 Wi-Fi</b>, or <b>📶 Bluetooth</b>) to view &amp; assign its live printers.</div>');

  const summaryChips = GL_PRINTER_SIZES.map(sz => {
    const r = sizeRoutes[sz.id];
    return '<span class="gl-rt-chip ' + (r ? 'is-on' : '') + '"><b>' + esc(sz.id) + ':</b> '
      + (r ? ('<span>' + esc(r.printerName) + ' (' + esc(String(r.channel || '').toUpperCase()) + ')</span>') : '<span class="muted">Not assigned</span>')
      + '</span>';
  }).join('');

  return '<style id="glNewPrinterUiCss">'
    + '.gl-ch-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:8px 0 10px}'
    + '@media(max-width:720px){.gl-ch-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}'
    + '.gl-ch-card{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:9px 11px;border-radius:11px;border:1.5px solid var(--line,#dcd5c5);background:var(--white,#fff);cursor:pointer;transition:border-color .16s,box-shadow .16s}'
    + '.gl-ch-card.is-on{border-color:#0f4c32;background:#f0fdf4}'
    + '.gl-ch-card.is-viewing{border-color:#b88728;box-shadow:0 0 0 1.5px #b88728}'
    + '.gl-ch-card.is-on.is-viewing{border-color:#0f4c32;box-shadow:0 0 0 1.5px #0f4c32}'
    + '.gl-ch-view-dot{font-size:9.5px;font-weight:800;padding:1px 6px;border-radius:999px;background:#fef3c7;color:#92400e}'
    + '.gl-doc-chip{min-height:26px;height:26px;padding:0 9px;border-radius:7px;font-size:11px;font-weight:700;border:1px solid var(--line,#d6cfc0);background:var(--paper,#faf8f3);color:var(--ink,#13251c);cursor:pointer}'
    + '.gl-doc-chip.is-on{background:#184d35;color:#ffffff!important;border-color:#184d35}'
    + 'html[data-theme="dark"] .gl-doc-chip{background:#131d18;border-color:#33443b;color:#dce8e0}'
    + 'html[data-theme="dark"] .gl-doc-chip.is-on{background:#10b981;color:#052e16!important;border-color:#10b981}'
    + '.gl-ch-card-l{min-width:0;flex:1}'
    + '.gl-ch-card-t{display:flex;align-items:center;gap:5px;font-size:12.8px;font-weight:800;color:var(--ink,#13251c)}'
    + '.gl-ch-card-s{font-size:11px;color:var(--muted,#627068);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:1px}'
    + '.gl-ch-card.is-on .gl-ch-card-s{color:#0f4c32;font-weight:700}'
    + '.gl-pr-list-head{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin:4px 0 7px}'
    + '.gl-pr-list-ttl{font-size:11.5px;font-weight:800;text-transform:uppercase;letter-spacing:.5px;color:var(--muted,#627068)}'
    + '.gl-bt-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:6px 0 8px;padding:7px 10px;border-radius:9px;background:var(--paper,#faf8f3);border:1px solid var(--line,#dcd5c5)}'
    + '.gl-bt-tag-sz{display:inline-flex;align-items:center;gap:5px;font-size:11.8px;font-weight:700;color:var(--ink,#13251c)}'
    + '.gl-bt-tag-sz select,.gl-bt-tag-sz input{min-height:29px;height:29px;padding:2px 7px;border-radius:7px;border:1px solid var(--line,#d6cfc0);font-size:11.8px;font-weight:700}'
    + '.gl-pr-card{padding:11px 12px;border-radius:11px;border:1.5px solid var(--line,#dcd5c5);background:var(--white,#fff);margin-bottom:8px;transition:border-color .16s}'
    + '.gl-pr-card.is-on{border-color:#0f4c32;box-shadow:0 2px 8px rgba(15,76,50,.08)}'
    + '.gl-pr-card-top{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}'
    + '.gl-pr-card-info{min-width:0;flex:1}'
    + '.gl-pr-card-name{display:flex;align-items:center;gap:7px;flex-wrap:wrap;font-size:13.3px;color:var(--ink,#13251c)}'
    + '.gl-pr-card-meta{font-size:11.3px;color:var(--muted,#627068);margin-top:2px}'
    + '.gl-pr-card-act{display:flex;align-items:center;gap:8px;flex-shrink:0}'
    + '.gl-pr-test-btn{min-height:30px;height:30px;padding:0 10px;border-radius:8px;font-size:11.5px;font-weight:700}'
    + '.gl-pr-st{padding:2px 8px;border-radius:999px;font-size:10.5px;font-weight:800}'
    + '.gl-pr-st.is-on{background:#dcfce7;color:#166534}'
    + '.gl-pr-st.is-off{background:#fee2e2;color:#991b1b}'
    + '.gl-pr-st.is-saved{background:#e2e8f0;color:#334155}'
    + '.gl-sz-row{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:9px;padding-top:8px;border-top:1px dashed var(--line,#e2d9c6)}'
    + '.gl-sz-lbl{font-size:11.3px;font-weight:700;color:var(--muted,#627068);margin-right:2px}'
    + '.gl-sz-pill{min-height:29px;height:29px;padding:0 11px;border-radius:999px;font-size:11.5px;font-weight:750;border:1px solid var(--line,#d6cfc0);background:var(--white,#fff);color:var(--ink,#13251c);cursor:pointer;transition:all .14s}'
    + '.gl-sz-pill:hover:not(:disabled){border-color:#0f4c32}'
    + '.gl-sz-pill.is-active{background:#0f4c32;color:#ffffff!important;border-color:#0f4c32}'
    + '.gl-sz-pill.is-locked,.gl-sz-pill:disabled{opacity:.48;cursor:not-allowed;background:var(--paper,#f4f1ea);color:var(--muted,#7a766d);border-style:dashed}'
    + '.gl-pr-empty{padding:12px;border-radius:10px;border:1px dashed var(--line,#d6cfc0);background:var(--paper,#faf8f3);font-size:12px;color:var(--muted,#627068);margin-bottom:8px}'
    + '.gl-rt-foot{margin-top:10px;padding-top:9px;border-top:1px solid var(--line,#e2d9c6)}'
    + '.gl-rt-foot-h{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:11.3px;color:var(--muted,#627068);margin-bottom:6px}'
    + '.gl-rt-chips{display:flex;flex-wrap:wrap;gap:6px}'
    + '.gl-rt-chip{display:inline-flex;align-items:center;gap:4px;padding:4px 9px;border-radius:8px;border:1px solid var(--line,#dcd5c5);background:var(--white,#fff);font-size:11.5px}'
    + '.gl-rt-chip.is-on{border-color:#86efac;background:#f0fdf4;color:#14532d}'
    + '.gl-pr-toast{margin-top:8px;padding:7px 10px;border-radius:8px;border:1px solid rgba(15,76,50,.28);background:#f0fdf4;color:#14532d;font-size:11.8px;font-weight:650}'
    + '.gl-pr-sw{position:relative;display:inline-flex;align-items:center;flex-shrink:0;width:42px;height:23px}'
    + '.gl-pr-sw input{opacity:0;width:0;height:0;position:absolute}'
    + '.gl-pr-sw-track{position:absolute;inset:0;border-radius:999px;background:#cbd5e1;transition:background .18s ease;cursor:pointer}'
    + '.gl-pr-sw-track:after{content:"";position:absolute;left:3px;top:3px;width:17px;height:17px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.25);transition:transform .18s ease}'
    + '.gl-pr-sw input:checked+.gl-pr-sw-track{background:#0f4c32}'
    + '.gl-pr-sw input:checked+.gl-pr-sw-track:after{transform:translateX(19px)}'
    + 'html[data-theme="dark"] .gl-ch-card,html[data-theme="dark"] .gl-pr-card,html[data-theme="dark"] .gl-rt-chip{background:#18241e;border-color:#2c3b33;color:#eef5f0}'
    + 'html[data-theme="dark"] .gl-ch-card.is-on,html[data-theme="dark"] .gl-pr-card.is-on,html[data-theme="dark"] .gl-rt-chip.is-on{background:#0f2e20;border-color:#34d399;color:#d1fae5}'
    + 'html[data-theme="dark"] .gl-ch-card-t,html[data-theme="dark"] .gl-pr-card-name{color:#eef5f0}'
    + 'html[data-theme="dark"] .gl-sz-pill{background:#131d18;border-color:#33443b;color:#eef5f0}'
    + 'html[data-theme="dark"] .gl-sz-pill.is-active{background:#10b981;color:#052e16!important;border-color:#10b981}'
    + 'html[data-theme="dark"] .gl-pr-toast{background:#0f2e20;border-color:#34d399;color:#a7f3d0}'
    + '</style>'
    + '<div class="gl-ch-grid">' + channelCards + '</div>'
    + (chObj
      ? '<div class="gl-pr-list-head"><span class="gl-pr-list-ttl">' + chObj.icon + ' ' + esc(chObj.label) + ' Live Printers (' + list.length + ' detected)</span></div>'
      : '')
    + printerCards
    + channelActionBar
    + '<div class="gl-rt-foot">'
    + '<div class="gl-rt-foot-h"><span><b>Active Paper Size Routing</b> (1 size per printer · locked across other printers)</span><span>Auto-synced with Print &amp; PDF Templates</span></div>'
    + '<div class="gl-rt-chips">' + summaryChips + '</div>'
    + (window._glPrinterToastMsg ? '<div class="gl-pr-toast">' + esc(window._glPrinterToastMsg) + '</div>' : '')
    + '</div>';
}
window.glSetPrinterChannelFilter = function (ch) {
  window.glSelectPrinterChannel(ch);
};
window.glScanAndPairBluetooth = async function () {
  const metaEl = document.getElementById('glOnlinePrintersMeta');
  if (metaEl) metaEl.textContent = 'Scanning nearby Bluetooth printers (System BT COM, Classic SPP & BLE)…';
  const ok = await window.goldleafDirectPrint?.connectBluetooth?.({ forcePicker: false });
  if (window.goldleafDirectPrint?.hasNativeBluetooth?.()) {
    window._glPrinterChannelFilter = 'bluetooth';
    const nbt = window.goldleafDirectPrint.listNativeBluetooth();
    const cnt = (nbt.devices || []).length;
    if (metaEl) metaEl.textContent = cnt ? ('🟢 ' + cnt + ' Bluetooth device(s) listed (scanning nearby…)') : 'Scanning nearby Bluetooth printers… (Pair in Phone Bluetooth Settings if needed)';
    glRerenderPrinterCardInPlace(cnt ? ('🟢 Found ' + cnt + ' Bluetooth device(s) — select Tag Label or 58mm/80mm on your printer.') : 'Scanning nearby Bluetooth printers… Turn ON your printer Bluetooth & tap Phone Bluetooth Settings if not paired yet.');
    return;
  }
  const st = window.goldleafDirectPrint?.bluetoothStatus?.() || { connected: false, name: '' };
  if (ok && st.connected && st.name) {
    window._glPrinterChannelFilter = 'bluetooth';
    const sizeRoutes = window.glGetEffectiveSizeRoutes();
    const freeSize = !sizeRoutes['Tag'] ? 'Tag' : (!sizeRoutes['58mm'] ? '58mm' : (!sizeRoutes['80mm'] ? '80mm' : ''));
    if (freeSize) {
      sizeRoutes[freeSize] = { printerName: st.name, channel: 'bluetooth', connectionType: 'Bluetooth', port: 'Web Bluetooth (BLE)' };
      glPersistSizeRoutes(sizeRoutes, 'bluetooth');
    } else {
      window.goldleafDirectPrint?.setDevicePrinterPref?.({ activeChannel: 'bluetooth' });
    }
    if (metaEl) metaEl.textContent = '🟢 Paired Bluetooth: ' + st.name;
    glRerenderPrinterCardInPlace('🟢 Paired Bluetooth printer: ' + st.name + (freeSize ? ' (' + freeSize + ')' : '') + '.');
  } else {
    if (metaEl) metaEl.textContent = 'Bluetooth pairing cancelled or Classic SPP device — pair in OS Bluetooth Settings & click Scan All 4 Channels.';
    glRerenderPrinterCardInPlace('For Classic Bluetooth printers (like Seznik LD0801), pair once in Phone/Windows Bluetooth Settings and click Scan All 4 Channels.');
  }
};
window.glTestBluetoothPrinter = async function (pName, pPort) {
  const cfg = pdfConfig('retail');
  const dp = window.goldleafDirectPrint;
  const tagCfg = dp?.getTagLabelConfig?.() || null;
  const rawStockTags = typeof rcDocs === 'function' ? rcDocs('retail-tagging') : (typeof db !== 'undefined' && Array.isArray(db?.retailDocuments) ? db.retailDocuments.filter(d => d && d.kind === 'retail-tagging') : []);
  const stockTags = (rawStockTags.length ? rawStockTags : (Array.isArray(window._glTagDesignerStock) ? window._glTagDesignerStock : []))
    .filter(t => t && (t.tagCode || t.productName || t.product))
    .slice(0, 3);
  const sr = typeof window.glGetEffectiveSizeRoutes === 'function' ? window.glGetEffectiveSizeRoutes() : {};
  const isTagPrinter = !!(sr['Tag']?.printerName && pName && sr['Tag'].printerName === pName)
    || /seznik|ld08|detong|tsc|xp-|label|barcode/i.test(String(pName || ''))
    || !!(tagCfg?.lockedPrinterName && pName && tagCfg.lockedPrinterName === pName);
  if (isTagPrinter && tagCfg && stockTags.length && typeof dp?.printTagsBluetooth === 'function') {
    const cols = Math.max(1, Math.min(3, Number(tagCfg.columns) || 1));
    const resTag = await dp.printTagsBluetooth(stockTags.slice(0, cols), Object.assign({}, tagCfg, { printerName: pName || '', port: pPort || '' }));
    if (resTag && resTag.ok) return say('🟢 Printed live Tag Test Row on ' + (pName || 'Tag Printer') + '!');
    return say(resTag?.error || 'Could not print Bluetooth test row.', { forceModal: true, tone: 'danger', title: 'Bluetooth Test Print' });
  }
  const wMm = cfg.thermalSize === '2inch' ? 58 : 80;
  const res = await dp?.testBluetooth?.(wMm, cfg.shopName || goldleafContext?.shop_name || 'Goldleaf ERP', pName || '', pPort || '', tagCfg, stockTags.length ? stockTags : null);
  if (res && res.ok) return say('🟢 ' + res.message);
  return say(res?.error || 'Could not print Bluetooth test slip.', { forceModal: true, tone: 'danger', title: 'Bluetooth Test Print' });
};
window.glSetDevicePrinterWidth = function (w) {
  window.goldleafDirectPrint?.setDevicePrinterPref?.({ widthMm: Number(w) || 0 });
  glRerenderPrinterCardInPlace('Receipt width updated to ' + (Number(w) ? (Number(w) + 'mm') : 'Shop Default') + '.');
};
window.glResetDevicePrinterPref = function () {
  glPersistSizeRoutes({}, 'lan');
  glRerenderPrinterCardInPlace('All printer paper-size assignments reset.');
};
window._glLastHelperBannerHtml = window._glLastHelperBannerHtml || '';
window._glLastHelperMetaText = window._glLastHelperMetaText || '';
window._glHelperLastAliveAt = window._glHelperLastAliveAt || 0;
window._glPrinterScanBusy = false;

window.glIsMobileAppOrPhone = window.glIsMobileAppOrPhone || function () { return /Android|iPhone|iPad|iPod|Mobile|GoldleafAPK/i.test(navigator.userAgent || ''); };
window.glOnlinePrintersCardHtml = function () {
  return '<fieldset class="pdf-thermal-settings" id="glOnlinePrintersCard">'
    + '<legend>🖨 Settings → Printer (USB · LAN · Wi-Fi · Bluetooth)</legend>'
    + '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px">'
    + '<div style="font-size:12px;color:var(--muted,#627068)">Turn ON a channel to see only its live printers · 1 paper size per printer · Auto-syncs to <b>Print &amp; PDF Templates</b></div>'
    + '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">'
    + '<button type="button" class="primary" style="min-height:32px;padding:4px 11px;font-size:12px;font-weight:750;border-radius:8px" onclick="glRefreshOnlinePrintersPanel(true)">↻ Scan All 4 Channels</button>'
    + '<button type="button" style="min-height:32px;padding:4px 10px;font-size:12px;font-weight:700;border-radius:8px" onclick="window.glClearCloudPrintQueue&&glClearCloudPrintQueue()">🧹 Clear Queues</button>'
    + '<button type="button" style="min-height:32px;padding:4px 10px;font-size:12px;font-weight:700;border-radius:8px" onclick="window.rgaOpenSetting&&rgaOpenSetting(\'PDF Templates\',\'Print & PDF Templates\')">Print &amp; PDF Templates →</button>'
    + '</div>'
    + '</div>'
    + '<div id="glOnlineHelperBanner" style="margin:4px 0 6px">' + (window._glLastHelperBannerHtml || '') + '</div>'
    + '<small id="glOnlinePrintersMeta" class="muted" style="display:block;margin-bottom:4px">' + esc(window._glLastHelperMetaText || '') + '</small>'
    + '<div id="glOnlinePrintersList">' + glRenderOnlinePrintersRows(window._glLastDetectedPrinters) + '</div>'
    + '</fieldset>';
};
window.glRefreshOnlinePrintersPanel = async function (manual = false) {
  const listEl = document.getElementById('glOnlinePrintersList');
  const metaEl = document.getElementById('glOnlinePrintersMeta');
  const bannerEl = document.getElementById('glOnlineHelperBanner');
  if (!manual && window._glLastPrinterScanAt && (Date.now() - window._glLastPrinterScanAt) < 60000 && window._glLastHelperBannerHtml) {
    if (bannerEl && bannerEl.innerHTML !== window._glLastHelperBannerHtml) bannerEl.innerHTML = window._glLastHelperBannerHtml;
    if (metaEl && metaEl.textContent !== window._glLastHelperMetaText) metaEl.textContent = window._glLastHelperMetaText;
    if (listEl) listEl.innerHTML = glRenderOnlinePrintersRows(window._glLastDetectedPrinters);
    return;
  }
  if (window._glPrinterScanBusy) return;
  window._glPrinterScanBusy = true;
  try {
    if (manual && metaEl) metaEl.textContent = 'Scanning ALL 4 channels simultaneously (USB · LAN · Wi-Fi · Bluetooth)…';
    const info = await window.goldleafDirectPrint?.listPrinters?.(manual, true);
    const btStatus = window.goldleafDirectPrint?.bluetoothStatus?.() || { connected: false, name: '' };
    window._glLastPrinterScanAt = Date.now();
    let nextBanner = window._glLastHelperBannerHtml;
    let nextMeta = window._glLastHelperMetaText;
    if (info && Array.isArray(info.details)) {
      window._glHelperLastAliveAt = Date.now();
      window._glLastDetectedPrinters = info.details;
      const allLive = glCollectAllPrinters(info.details);
      const usbCnt = allLive.filter(p => p.channel === 'usb' && p.online).length;
      const lanCnt = allLive.filter(p => p.channel === 'lan' && p.online).length;
      const wifiCnt = allLive.filter(p => p.channel === 'wifi' && p.online).length;
      const btCnt = allLive.filter(p => p.channel === 'bluetooth' && p.online).length + (btStatus.connected && !allLive.some(p => p.name === btStatus.name) ? 1 : 0);
      if (info.lanSupport) {
        nextBanner = '<div style="padding:7px 10px;border-radius:9px;border:1px solid #86efac;background:#f0fdf4;color:#166534;font-size:11.8px;font-weight:700">🟢 Print Helper v' + esc(info.version || '2.39.25') + ' Live — USB, LAN, Wi-Fi &amp; Bluetooth Ready.</div>';
        nextMeta = '✓ Scanned all 4 channels: ' + usbCnt + ' USB · ' + lanCnt + ' LAN · ' + wifiCnt + ' Wi-Fi · ' + btCnt + ' Bluetooth online.';
      } else {
        nextBanner = '<div style="padding:8px 10px;border-radius:9px;border:1px solid #fcd34d;background:#fffbeb;color:#92400e;font-size:11.8px"><div style="font-weight:800;margin-bottom:4px">🟠 Older Print Helper (v' + esc(info.version || '2.34.0') + ') — Update to v2.39.25 for Direct LAN &amp; USB</div><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><a style="display:inline-flex;align-items:center;gap:5px;padding:5px 10px;border-radius:7px;text-decoration:none;font-size:11.5px;font-weight:700;background:#0f4c32;color:#fff" href="./tools/Install-Goldleaf-Print-Helper.cmd?v=2.39.25" download="Install-Goldleaf-Print-Helper.cmd">⬇ Download Helper v2.39.25</a><button type="button" style="padding:4px 9px;font-size:11.5px;font-weight:700" onclick="window.glCopyCitizenInstallCmd&&glCopyCitizenInstallCmd()">📋 Copy Win+R Update</button></div></div>';
        nextMeta = 'Scanned USB & Bluetooth: ' + usbCnt + ' USB · ' + btCnt + ' Bluetooth. Update Helper to v2.39.25 for LAN/Wi-Fi.';
      }
      if (manual) window._glPrinterToastMsg = nextMeta;
    } else if (!window._glHelperLastAliveAt || (Date.now() - window._glHelperLastAliveAt) > 20000 || manual) {
      // Never blink red on a single transient busy probe when helper was just alive!
      nextBanner = '<div style="padding:8px 10px;border-radius:9px;border:1px solid #fca5a5;background:#fef2f2;color:#991b1b;font-size:11.8px"><div style="font-weight:800;margin-bottom:4px">🔴 Print Helper v2.39.25 not running on this PC — start it once to detect USB, LAN &amp; Wi-Fi printers live</div><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><a style="display:inline-flex;align-items:center;gap:5px;padding:5px 10px;border-radius:7px;text-decoration:none;font-size:11.5px;font-weight:700;background:#0f4c32;color:#fff" href="./tools/Install-Goldleaf-Print-Helper.cmd?v=2.39.25" download="Install-Goldleaf-Print-Helper.cmd">⬇ Download Helper v2.39.25</a><button type="button" style="padding:4px 9px;font-size:11.5px;font-weight:700" onclick="window.glCopyCitizenInstallCmd&&glCopyCitizenInstallCmd()">📋 Copy Win+R Setup</button></div></div>';
      nextMeta = manual
        ? ('Helper not running on 127.0.0.1:17655 (Bluetooth: ' + (btStatus.connected ? btStatus.name : '0 paired') + '). Start Helper above to scan USB/LAN/Wi-Fi.')
        : 'Start Print Helper v2.39.25 above to see live USB, LAN & Wi-Fi status.';
    }
    if (window.glIsMobileAppOrPhone()) {
      const hasLan = !!window.goldleafDirectPrint?.hasNativeLan?.();
      const isApk = /GoldleafAPK\//i.test(navigator.userAgent || '');
      if (hasLan) {
        nextBanner = '<div style="padding:7px 10px;border-radius:9px;border:1px solid #86efac;background:#f0fdf4;color:#166534;font-size:11.8px;font-weight:700">🟢 Mobile Direct Print Ready — LAN, Wi-Fi (Port 9100) &amp; Bluetooth active.</div>';
        nextMeta = (window._glLastDetectedPrinters || []).filter(p => p.online).length + ' network printer(s) online · Bluetooth: ' + (btStatus.connected ? btStatus.name : 'not paired');
      } else if (isApk) {
        nextBanner = '<div style="padding:8px 10px;border-radius:9px;border:1px solid #fcd34d;background:#fffbeb;color:#92400e;font-size:11.8px"><div style="font-weight:800;margin-bottom:4px">📲 Update the Android app for direct LAN &amp; Wi-Fi printing</div><a style="display:inline-flex;padding:5px 10px;border-radius:7px;text-decoration:none;font-size:11.5px;font-weight:700;background:#0f4c32;color:#fff" href="https://github.com/gengadharan28-collab/goldleaf-jewellery-ledger/raw/main/Goldleaf-ERP-v12.apk">⬇ Update Goldleaf App (v12)</a></div>';
        nextMeta = 'Bluetooth: ' + (btStatus.connected ? btStatus.name : 'not paired') + ' · Update the app to use LAN / Wi-Fi.';
      } else {
        nextBanner = '<div style="padding:7px 10px;border-radius:9px;border:1px solid #86efac;background:#f0fdf4;color:#166534;font-size:11.8px;font-weight:700">📱 Mobile Print Ready — Bluetooth &amp; Shop Cloud Print Relay active.</div>';
        nextMeta = 'Bluetooth: ' + (btStatus.connected ? btStatus.name : 'not paired');
      }
    }
    window._glLastHelperBannerHtml = nextBanner;
    window._glLastHelperMetaText = nextMeta;
    if (bannerEl && bannerEl.innerHTML !== nextBanner) bannerEl.innerHTML = nextBanner;
    if (metaEl && metaEl.textContent !== nextMeta) metaEl.textContent = nextMeta;
    if (listEl) listEl.innerHTML = glRenderOnlinePrintersRows(window._glLastDetectedPrinters);
  } finally {
    window._glPrinterScanBusy = false;
  }
};
window.glAddManualLanPrinter = async function () {
  const ip = String(document.getElementById('glLanIpInput')?.value || '').trim();
  const port = Number(document.getElementById('glLanPortInput')?.value || 9100) || 9100;
  if (!/^\d{1,3}(?:\.\d{1,3}){3}$/.test(ip)) return say('Enter a valid printer LAN IP address (e.g. 192.168.29.147).', { forceModal: true, tone: 'danger' });
  const activeCh = window._glPrinterChannelFilter === 'wifi' ? 'wifi' : 'lan';
  const label = (activeCh === 'wifi' ? 'WIFI PRINTER (' : 'CITIZEN LAN (') + ip + (port !== 9100 ? ':' + port : '') + ')';
  const metaEl = document.getElementById('glOnlinePrintersMeta');
  if (metaEl) metaEl.textContent = 'Testing TCP connection to ' + ip + ':' + port + '…';
  const st = await window.goldleafDirectPrint?.status?.(label, true);
  const sizeRoutes = window.glGetEffectiveSizeRoutes();
  const freeSize = !sizeRoutes['80mm'] ? '80mm' : (!sizeRoutes['A4'] ? 'A4' : (!sizeRoutes['58mm'] ? '58mm' : ''));
  if (freeSize) {
    sizeRoutes[freeSize] = { printerName: label, channel: activeCh, connectionType: activeCh === 'wifi' ? 'Wi-Fi' : 'LAN / Ethernet', port: ip + ':' + port };
    glPersistSizeRoutes(sizeRoutes, activeCh);
  }
  const existing = (window._glLastDetectedPrinters || []).filter(p => p.name !== label);
  existing.unshift({ name: label, port: ip + ':' + port, connectionType: activeCh === 'wifi' ? 'Wi-Fi' : 'LAN / Ethernet', online: !!(st && st.helperUp && st.online), jobCount: 0, isLan: true, lanIp: ip, lanPort: port });
  window._glLastDetectedPrinters = existing;
  glRerenderPrinterCardInPlace(st && st.helperUp && st.online
    ? ('🟢 Connected ' + label + (freeSize ? ' (' + freeSize + ')' : '') + ' — ONLINE!')
    : ('Saved ' + label + (freeSize ? ' (' + freeSize + ')' : '') + '.'));
};
window.glTestLanPrinter = async function (printerName, lanIp, lanPort = 9100) {
  const shopName = pdfConfig('retail').shopName || goldleafContext?.shop_name || 'Goldleaf ERP';
  say('Sending LAN Test Slip to ' + (lanIp || printerName) + ':' + lanPort + '…');
  const res = await window.goldleafDirectPrint?.testLan?.(printerName, lanIp, lanPort, shopName);
  if (res && res.ok) return say('🟢 ' + (res.message || 'LAN Test Slip printed successfully!'));
  return say(res?.error || 'Could not print LAN test slip. Ensure PC Print Helper v2.38.3 is running on the same LAN.', { forceModal: true, tone: 'danger', title: 'LAN Test Print' });
};
window.glToggleOnlinePrinterRoute = function (printerName, enabled, connectionType, port, channelArg) {
  const ch = channelArg || glInferPrinterChannel(connectionType, port, printerName, /lan|ethernet/i.test(String(connectionType || '')));
  window.glTogglePrinterEnable(printerName, enabled, ch, connectionType, port);
};
window.glToggleOnlinePrinterDoc = function (printerName, docKey, checked) {
  const cur = pdfConfig('retail');
  const routes = Object.assign({}, cur.printerRoutes || {});
  const prev = routes[printerName] || { enabled: true, docs: ['estimate'] };
  const set = new Set(Array.isArray(prev.docs) ? prev.docs : []);
  if (checked) set.add(docKey); else set.delete(docKey);
  routes[printerName] = Object.assign({}, prev, { enabled: true, docs: [...set] });
  db.pdfSettings = Object.assign({}, db.pdfSettings, { retail: Object.assign({}, cur, { printerRoutes: routes, updatedAt: new Date().toISOString() }) });
  save();
  glRerenderPrinterCardInPlace('Updated ' + printerName + ' document assignment.');
};
window.pdfSettingsPanel = pdfSettingsPanel;
window.glLoadCloudPrintQueue=async function(){
  const box=document.getElementById('glCloudQueueBox');
  if(!box)return;
  box.innerHTML='<small class="muted">Loading recent cloud print jobs…</small>';
  const res=await window.goldleafDirectPrint?.listRecentCloudJobs?.(8);
  if(!res||res.error){box.innerHTML='<small style="color:#a23b32">Could not load queue: '+esc(res?.error||'unavailable')+'</small>';return;}
  if(!res.data.length){box.innerHTML='<small class="muted">No recent cloud print jobs found.</small>';return;}
  const fmtT=iso=>iso?new Date(iso).toLocaleString('en-IN',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',second:'2-digit'}):'—';
  box.innerHTML='<div style="overflow-x:auto;border:1px solid var(--line,#dcd5c5);border-radius:8px;background:var(--white,#fff);padding:6px;font-size:11.5px"><table style="width:100%;border-collapse:collapse"><thead><tr><th style="text-align:left;padding:3px 6px">Time</th><th style="text-align:left;padding:3px 6px">Printer</th><th style="text-align:left;padding:3px 6px">Status</th><th style="text-align:left;padding:3px 6px">Printed / Error</th></tr></thead><tbody>'
    +res.data.map(j=>'<tr><td style="padding:3px 6px;white-space:nowrap">'+esc(fmtT(j.created_at))+'</td><td style="padding:3px 6px">'+esc(j.printer||'—')+'</td><td style="padding:3px 6px"><b>'+esc(j.status)+'</b></td><td style="padding:3px 6px">'+(j.status==='printed'?esc(fmtT(j.printed_at)):esc(j.error_message||'Waiting for Printer Laptop'))+'</td></tr>').join('')
    +'</tbody></table></div>';
};
window.glClearCloudPrintQueue=async function(){
  if(!(await glModalConfirm('Erase ALL pending cloud print jobs, history rows, and local Windows print spooler queues?')))return;
  const r=await window.goldleafDirectPrint?.clearPendingCloudJobs?.();
  if(r&&r.ok){
    const spMsg=r.clearedSpooler?(' + '+r.clearedSpooler+' Windows spooler job(s) removed'):'';
    const box=document.getElementById('glCloudQueueBox');
    if(box)box.innerHTML='<small style="color:#166534;font-weight:700">✅ All print queues cleared (0 pending, 0 history).</small>';
    say('All print queues erased cleanly'+spMsg+'.');
  }
  else say('Could not clear print queue: '+(r?.error||'unknown'),{forceModal:true,tone:'danger'});
};
window.glCopyCitizenInstallCmd=async function(){
  const cmd='powershell -NoProfile -ExecutionPolicy Bypass -Command "$d=Join-Path $env:LOCALAPPDATA Goldleaf;New-Item -ItemType Directory -Force $d|Out-Null;$f=Join-Path $d Goldleaf-Citizen-Print-Helper.ps1;Get-NetTCPConnection -LocalPort 17655 -State Listen -EA SilentlyContinue|%{Stop-Process -Id $_.OwningProcess -Force -EA SilentlyContinue};iwr -UseBasicParsing https://gengadharan28-collab.github.io/goldleaf-jewellery-ledger/tools/Goldleaf-Citizen-Print-Helper.ps1?v=2.39.25 -OutFile $f;Start-Process powershell -WindowStyle Hidden -Args \'-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File\',(\'\\"\'+$f+\'\\"\');Start-Sleep 3;irm \'http://127.0.0.1:17655/lan-scan\';pause"';
  try{await navigator.clipboard.writeText(cmd);say('Copied 1-line Secured USB + LAN + BT Print Helper command (v2.39.25)! Press Win+R, paste (Ctrl+V), and press Enter.',{forceModal:true,tone:'ok',title:'Copied Secured Setup Command'});}
  catch(_){say(cmd,{forceModal:true,title:'Run on Printer PC (Win+R)'});}
};
window.savePdfSettings=function(event){
  event.preventDefault();const c=pdfReadSettingsForm(),mode=event.target.dataset.mode;
  if(!c.shopName)return say('Enter the shop name.');
  if(mode==='retail'&&c.gst.enabled&&(c.gst.rate<=0||c.gst.rate>100))return say('Enter a GST percentage above 0 and up to 100, or switch GST off.');
  if(mode==='retail'&&c.gst.enabled&&!/^[A-Za-z0-9]{15}$/.test(c.gstNumber))return say('Enter your 15-character GSTIN in the PDF header to enable GST.');
  const savedNext=Object.assign({},c,{updatedAt:new Date().toISOString()});
  db.pdfSettings=Object.assign({},db.pdfSettings,{[mode]:savedNext});
  glWritePdfMirror(mode,savedNext);
  save();render();say((mode==='retail'?'Retail':'Wholesale')+' PDF settings saved (Option A locked for this shop).');
};

const pdfPreviousSettings=window.settingsView;
window.settingsView=function(){
  pdfLoadProfile();const html=pdfPreviousSettings(),end=html.indexOf('</header>');
  return end<0?pdfSettingsPanel()+html:html.slice(0,end+9)+pdfSettingsPanel()+html.slice(end+9);
};

const pdfBaseCustomerTotals=window.customerSaleTotals;
window.customerSaleTotals=function(x){
  const t=pdfBaseCustomerTotals(x),enabled=!!x.gstEnabled,rate=enabled?n(x.gstRate):0,mode=x.gstMode==='igst'?'igst':'cgst_sgst',taxableValue=pdfRound(t.final),gstAmount=enabled?pdfRound(taxableValue*rate/100):0,cgst=mode==='cgst_sgst'?pdfRound(gstAmount/2):0;
  return Object.assign({},t,{taxableValue,gstEnabled:enabled,gstRate:rate,gstMode:mode,gstAmount,cgst,sgst:mode==='cgst_sgst'?pdfRound(gstAmount-cgst):0,igst:mode==='igst'?gstAmount:0,final:pdfRound(taxableValue+gstAmount)});
};

function pdfGSTInputs(form){return {gstEnabled:!!form.elements.gstEnabled?.checked,gstRate:n(form.elements.gstRate?.value),gstMode:form.elements.gstMode?.value||'cgst_sgst'};}
function pdfRetailTotals(form){const f=form.elements;return customerSaleTotals({weight:f.weight.value,purity:f.purity.value,rate24:f.rate24.value,wastage:f.wastage.value,pieces:f.pieces.value,makingPerPiece:f.makingPerPiece.value,discount:f.discount.value,...pdfGSTInputs(form)});}
function pdfGSTEntryConfig(sale){return sale?{enabled:!!sale.gstEnabled,rate:n(sale.gstRate)||3,mode:sale.gstMode||'cgst_sgst',hsn:sale.hsn||''}:pdfConfig('retail').gst;}
function pdfGSTEntryMarkup(sale){
  const c=pdfGSTEntryConfig(sale);
  return '<div id="retailGSTPanel" class="retail-modal-backdrop hidden" aria-hidden="true" onclick="if(event.target===this)toggleRetailGST(false)"><section class="retail-modal erp-gst-modal" role="dialog" aria-modal="true" aria-labelledby="retailGSTTitle"><div class="retail-modal-head"><div><h2 id="retailGSTTitle">GST · optional</h2><p>Apply or remove GST for this bill.</p></div><button type="button" aria-label="Close GST" onclick="toggleRetailGST(false)">Close</button></div><div class="retail-modal-scroll"><label class="pdf-checkbox"><input name="gstEnabled" type="checkbox" '+(c.enabled?'checked':'')+' onchange="calcSale(this.form)"> Apply GST to this bill</label><div class="retail-gst-options '+(c.enabled?'':'hidden')+'"><div class="grid">'+pdfSettingField('GST %','gstRate',c.rate,'number','min="0" max="100" step=".01" oninput="calcSale(this.form)"')+'<label class="field">Tax split<select name="gstMode" onchange="calcSale(this.form)"><option value="cgst_sgst" '+(c.mode!=='igst'?'selected':'')+'>CGST + SGST</option><option value="igst" '+(c.mode==='igst'?'selected':'')+'>IGST</option></select></label>'+pdfSettingField('HSN · optional','hsn',c.hsn)+'</div><p class="hint">Taxable value: <b id="retailTaxableValue">₹ 0.00</b></p><p class="hint" id="retailGSTSplit"></p><p class="erp-gst-total">GST total <b id="retailGSTAmount">₹ 0.00</b></p></div></div><div class="retail-modal-actions"><button type="button" onclick="removeRetailGST()">Remove GST</button><button type="button" class="primary" onclick="finishRetailGST()">Done</button></div></section></div>';
}

const pdfPreviousSalesView=window.salesView;
window.salesView=function(){let html=pdfPreviousSalesView();if(moduleAccountType()==='customer'){const old=db.sales.find(x=>x.id===edit&&ownerType(x)==='customer'),c=pdfGSTEntryConfig(old),button='<button id="retailGSTToggle" class="exchange-toggle erp-gst-toggle" type="button" aria-expanded="false" aria-controls="retailGSTPanel" onclick="toggleRetailGST(true)">'+(c.enabled?'GST '+n(c.rate)+'%':'＋ Add GST')+'</button>';html=html.replace(/(<button id="oldGoldToggle"[\s\S]*?<\/button>)/,'<div class="retail-exchange-buttons">$1'+button+'</div>');html=html.replace('<div id="oldGoldPanel"',pdfGSTEntryMarkup(old)+'<div id="oldGoldPanel"');setTimeout(()=>{const f=document.getElementById('customerSaleForm');if(f)calcSale(f);},0);}return html;};
const pdfPreviousCalcSale=window.calcSale;
window.calcSale=function(form){pdfPreviousCalcSale(form);if(form?.elements.accountType?.value!=='customer')return;const t=pdfRetailTotals(form),options=form.querySelector('.retail-gst-options');options?.classList.toggle('hidden',!t.gstEnabled);const set=(id,value)=>{const el=document.getElementById(id);if(el)el.textContent=value;};set('retailTaxableValue',pdfMoney(t.taxableValue));set('retailGSTAmount',pdfMoney(t.gstAmount));set('retailGSTSplit',t.gstMode==='igst'?'IGST '+pdfMoney(t.igst):'CGST '+pdfMoney(t.cgst)+' + SGST '+pdfMoney(t.sgst));const label=form.querySelector('#saleAfterDiscount')?.previousElementSibling;if(label)label.textContent=t.gstEnabled?'New sale including GST':'New sale after discount';window.erpSyncGSTButton?.(form);};
const pdfPreviousSaveSale=window.saveSale;
window.saveSale=function(event){const f=event.target;if(f.elements.accountType?.value==='customer'){const gst=pdfGSTInputs(f);if(gst.gstEnabled&&(gst.gstRate<=0||gst.gstRate>100)){event.preventDefault();return say('Enter a valid GST percentage, or switch it off.');}}return pdfPreviousSaveSale(event);};

function pdfTable(heads,rows){return '<table class="gl-pdf-table"><thead><tr>'+heads.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(x=>'<td>'+esc(x??'—')+'</td>').join('')+'</tr>').join('')+'</tbody></table>';}
function pdfTotals(rows){return '<table class="pdf-totals"><tbody>'+rows.map(([label,value,highlight])=>'<tr class="'+(highlight?'pdf-highlight':'')+'"><th>'+esc(label)+'</th><td>'+esc(value)+'</td></tr>').join('')+'</tbody></table>';}

function pdfHeader(model,c,isThermal=false){
  const bd=c?.billDesign||{};
  const align=(bd.headerAlign&&c.alignment==='template')?bd.headerAlign:(c.alignment==='template'?(isThermal?'center':''):c.alignment);
  const hasBanner=!!bd.headerBannerDataUrl;
  const hasLogo=!!bd.logoDataUrl;
  const hideTxt=!!(hasBanner&&bd.hideTextHeaderWithBanner!==false);
  const logoW=Math.max(28,Math.min(280,Number(bd.logoWidthPx)||84));
  const bannerHtml=hasBanner
    ?'<div class="pdf-header-banner" style="margin-bottom:6px;text-align:'+(align||'center')+';transform:translate('+(Number(bd.bannerX)||0)+'px,'+(Number(bd.bannerY)||0)+'px)"><img src="'+bd.headerBannerDataUrl+'" alt="Header" style="width:'+(Number(bd.headerBannerWidthPct)||100)+'%;max-height:'+(Number(bd.headerBannerHeightPx)||115)+'px;object-fit:contain;display:inline-block"></div>'
    :'';
  const logoHtml=hasLogo
    ?'<div class="pdf-brand-logo" style="'+(bd.logoFreePos?('position:absolute;left:'+(Number(bd.logoX)||4)+'%;top:'+(Number(bd.logoY)||4)+'px;z-index:2;'):'display:inline-block;margin-bottom:4px;')+'"><img src="'+bd.logoDataUrl+'" alt="Logo" style="width:'+logoW+'px;height:auto;max-height:150px;object-fit:contain;display:block"></div>'
    :'';
  return '<header class="pdf-brand '+align+'" style="position:relative;'+(hasLogo&&bd.logoFreePos?('min-height:'+Math.max(64,Math.round(logoW*0.72))+'px;'):'')+'">'
    +bannerHtml
    +logoHtml
    +(hideTxt?'':('<h1>'+esc(c.shopName)+'</h1><div class="pdf-brand-lines">'
      +[c.address,c.phone?'Phone: '+c.phone:'',model.retail&&c.gstNumber?'GSTIN: '+c.gstNumber:'',c.headerText].filter(Boolean).map(text=>'<p>'+esc(text)+'</p>').join('')
      +'</div>'))
    +'</header>'
    +'<div class="pdf-document-title">'+esc(model.title)+'</div>'
    +'<div class="pdf-meta">'
    +'<div><b>'+esc(model.entityLabel||'Customer')+': '+esc(model.entityName)+'</b><p>'+esc(model.entityDetails||'')+'</p></div>'
    +'<div><b>'+esc(model.reference||'')+'</b><p>'+esc(model.date||'')+'</p>'+(model.validUntil?'<p class="pdf-expiry-tag">Valid Until: '+esc(model.validUntil)+'</p>':'')+'</div>'
    +'</div>';
}

function pdfBankAndQRMarkup(c){
  const customQr = c?.billDesign?.customQrDataUrl;
  if(!c.showBankQR || (!c.accountNo && !c.upiId && !customQr)) return '';
  const qrUrl = customQr || (c.upiId ? glMakeUpiQrDataUrl('upi://pay?pa=' + c.upiId + '&pn=' + encodeURIComponent(c.shopName) + '&cu=INR', 96, c?.billDesign?.qrStyle || 'square') : '');
  return '<div class="pdf-bank-section">'
    +'<div class="pdf-bank-details">'
    +'<b>Bank Details for NEFT / RTGS / UPI:</b>'
    +(c.bankName ? '<p>Bank: ' + esc(c.bankName) + (c.bankBranch ? ' (' + esc(c.bankBranch) + ')' : '') + '</p>' : '')
    +(c.accountNo ? '<p>Account No: ' + esc(c.accountNo) + '</p>' : '')
    +(c.ifsc ? '<p>IFSC Code: ' + esc(c.ifsc) + '</p>' : '')
    +(c.upiId ? '<p>UPI ID: ' + esc(c.upiId) + '</p>' : '')
    +'</div>'
    +(qrUrl ? '<div class="pdf-bank-qr"><img src="' + qrUrl + '" alt="UPI QR" width="90" height="90"><small>Scan & Pay via UPI</small></div>' : '')
    +'</div>';
}

function pdfBillChitTag(item){
  const parts=[];
  if(n(item.chitWeight)>0)parts.push('Chit '+fmt(item.chitWeight)+'g');
  if(n(item.wastageDiscountAmount)>0)parts.push('VA−'+pdfMoney(item.wastageDiscountAmount));
  if(n(item.makingDiscountAmount)>0)parts.push('MC−'+pdfMoney(item.makingDiscountAmount));
  return parts.length?' ['+parts.join(' · ')+']':'';
}

function pdfBillColumns(item,template,retail,c={}){
  const showGrossLess = c.showGrossLess ?? true;
  const showNet = c.showNetWeight ?? true;
  const showWst = (c.showWastage ?? true) && (c.showVa !== false);
  const showRate = c.showRate !== false;
  const showMc = c.showMaking ?? true;
  const showHuid = c.showHuid ?? true;
  const showOther = c.showOtherCharges !== false;
  const pf = (c.respectProductPrintFlags !== false && typeof window.glGetProductPrintFlags === 'function')
    ? window.glGetProductPrintFlags(item)
    : {};
  const dispName = String(item.printName || pf.billPrintName || item.product || 'Jewellery').trim()
    + (c.showModel && item.model && !pf.hideModel ? (' (' + item.model + ')') : '');
  const dispGross = pf.hideWeight ? '—' : fmt(item.grossWeight||item.weight);
  const dispLess = pf.hideWeight ? '—' : fmt(item.lessWeight||0);
  const dispNet = pf.hideWeight ? '—' : fmt(item.netWeight||item.weight);
  const dispRate = pf.hideRate ? '—' : pdfMoney(item.rate);
  const dispWst = (pf.hideWastage || pf.hideVa) ? '—' : (item.wastage||'0');
  const dispMc = pf.hideMc ? '—' : pdfMoney(item.makingTotal||item.making||0);
  const otherAmt = n(item.otherAmount || 0);
  const otherNote = showOther && !pf.hideOtherCharges && otherAmt > 0 ? (' · Other ' + pdfMoney(otherAmt)) : '';

  if(!retail){
    if(template==='compact-a5-p' || template==='compact-a5-l')return {heads:['Product','Weight / purity / wastage','Pcs','Pure payable g','Hallmark ₹'],row:[dispName,dispGross+' g · '+item.purity+'% + '+dispWst+'%',item.pieces,fmt(item.pure),pdfMoney(item.hallmark)]};
    if(template==='modern')return {heads:['Jewellery','Gross g','Purity %','Wastage %','Pure payable g','Hallmark type','Hallmark ₹'],row:[dispName,dispGross,item.purity,dispWst,fmt(item.pure),item.hallmarkType||'—',pdfMoney(item.hallmark)]};
    return {heads:['Product','Weight g','Pcs','Purity %','Wastage %','Pure payable g','Hallmark','Fee / pc ₹','Hallmark total ₹'],row:[dispName,dispGross,item.pieces,item.purity,dispWst,fmt(item.pure),item.hallmarkType||'—',pdfMoney(item.hallmarkRate),pdfMoney(item.hallmark)]};
  }

  const chitTag = pdfBillChitTag(item);

  if(template==='detailed' || template==='detailed-estimate'){
    const heads=['Item / Description'];
    const row=[dispName + (showHuid && item.huid ? ' [HUID: ' + item.huid + ']' : (showHuid && item.tagCode ? ' [' + item.tagCode + ']' : '')) + otherNote + chitTag];
    if(item.hsn){ heads.push('HSN'); row.push(item.hsn); }
    heads.push('Pcs'); row.push(item.pieces||1);
    if(showGrossLess){ heads.push('Gross g','Less g'); row.push(dispGross, dispLess); }
    if(showNet){ heads.push('Net g'); row.push(dispNet); }
    heads.push('Purity'); row.push(item.purity ? item.purity + (String(item.purity).includes('%')||String(item.purity).includes('K')?'':'K') : '22K');
    if(showRate){ heads.push('Rate / g ₹'); row.push(dispRate); }
    if(showWst){ heads.push('Wst %'); row.push(dispWst); }
    if(showMc){ heads.push('Making ₹'); row.push(dispMc); }
    heads.push('Subtotal ₹'); row.push(pdfMoney(item.subtotal));
    return { heads, row };
  }

  if(template==='compact-a5-p' || template==='compact-a5-l' || template==='compact-estimate-a5' || template==='compact-estimate-a5l'){
    const heads=['Item'];
    const row=[dispName + (showHuid && item.huid ? ' ('+item.huid+')' : '') + otherNote + chitTag];
    if(showNet){ heads.push('Weight / Purity'); row.push((pf.hideWeight ? '—' : (dispNet+' g'))+' · '+(item.purity||22)+'K'); }
    else { heads.push('Purity'); row.push((item.purity||22)+'K'); }
    heads.push('Pcs'); row.push(item.pieces||1);
    if(showMc){ heads.push('Making ₹'); row.push(dispMc); }
    heads.push('Value ₹'); row.push(pdfMoney(item.subtotal));
    return { heads, row };
  }

  if(template==='modern'){
    const heads=['Jewellery'];
    const row=[dispName + (showHuid && item.huid ? ' · HUID: '+item.huid : '') + otherNote + chitTag];
    if(showNet){ heads.push('Net Weight g'); row.push(dispNet); }
    heads.push('Purity'); row.push((item.purity||22)+'K');
    if(showRate){ heads.push('Rate / g ₹'); row.push(dispRate); }
    if(showWst){ heads.push('Wastage %'); row.push(dispWst); }
    if(showMc){ heads.push('Making ₹'); row.push(dispMc); }
    heads.push('Value ₹'); row.push(pdfMoney(item.subtotal));
    return { heads, row };
  }

  // Classic default
  const heads=['Description'];
  const row=[dispName + (showHuid && item.huid ? ' · HUID: '+item.huid : '') + otherNote + chitTag];
  heads.push('Pcs'); row.push(item.pieces||1);
  if(showGrossLess){ heads.push('Gross g'); row.push(dispGross); }
  if(showNet){ heads.push('Net g'); row.push(dispNet); }
  heads.push('Purity'); row.push((item.purity||22)+'K');
  if(showRate){ heads.push('Rate / g ₹'); row.push(dispRate); }
  if(showWst){ heads.push('Wst %'); row.push(dispWst); }
  if(showMc){ heads.push('Making ₹'); row.push(dispMc); }
  heads.push('Value ₹'); row.push(pdfMoney(item.subtotal));
  return { heads, row };
}

function pdfThermalMarkup(model,c,size='80mm'){
  const is58 = size === '58mm';
  const isEstThermal = model.kind==='estimate' || String(model.title||'').toUpperCase().includes('ESTIMATE') || String(model.title||'').toUpperCase().includes('QUOTATION');
  const divider = is58 ? '--------------------------------' : '--------------------------------------------';
  const doubleDivider = is58 ? '================================' : '============================================';
  const singleDivHtml = isEstThermal ? '<div class="thermal-divider is-single"></div>' : '<div class="thermal-divider">'+divider+'</div>';
  const doubleDivHtml = isEstThermal ? '<div class="thermal-divider is-double"></div>' : '<div class="thermal-divider">'+doubleDivider+'</div>';
  const items = model.invoiceItems?.length ? model.invoiceItems : (model.item ? [model.item] : []);
  const isSilverItem = it => String(it?.metalType || it?.metal || '').toLowerCase() === 'silver' || /silver|chandi|925|999/i.test(String(it?.product||''));
  const estGoldItem = items.find(it => !isSilverItem(it));
  const estSilverItem = items.find(it => isSilverItem(it));
  const liveGold22 = n(typeof db!=='undefined'&&db?.rates?.gold22) || (n(typeof db!=='undefined'&&db?.rates?.gold24) ? Math.round(n(db.rates.gold24)*22/24) : 0);
  const liveSilverBoard = n(typeof db!=='undefined'&&db?.rates?.silverBoard) || n(typeof db!=='undefined'&&db?.rates?.silver);
  const hdrGoldRate = n(estGoldItem?.rate || estGoldItem?.ratePerGram) || n(model.goldRate) || liveGold22;
  const hdrSilverRate = n(estSilverItem?.rate || estSilverItem?.ratePerGram) || n(model.silverRate) || liveSilverBoard;

  const bdT = c?.billDesign || {};
  const thBanner = !isEstThermal && bdT.headerBannerDataUrl
    ? '<div class="thermal-center" style="margin-bottom:4px"><img src="'+bdT.headerBannerDataUrl+'" alt="Header" style="max-width:100%;max-height:'+(is58?64:84)+'px;object-fit:contain"></div>'
    : '';
  const thLogo = !isEstThermal && bdT.logoDataUrl
    ? '<div class="thermal-center" style="margin-bottom:3px"><img src="'+bdT.logoDataUrl+'" alt="Logo" style="width:'+Math.min(is58?110:150, Math.max(32, Number(bdT.logoWidthPx)||72))+'px;height:auto;max-height:76px;object-fit:contain"></div>'
    : '';
  const thHideTxt = !!(thBanner && bdT.hideTextHeaderWithBanner !== false);
  let html = '<div class="pdf-thermal-ticket '+(is58?'pdf-thermal-58':'pdf-thermal-80')+'">'
    +thBanner
    +thLogo
    +(isEstThermal || thHideTxt ? '' : '<div class="thermal-center thermal-bold thermal-title">'+esc(c.shopName)+'</div>'
      +(c.address ? '<div class="thermal-center thermal-addr">'+esc(c.address)+'</div>' : '')
      +(c.phone ? '<div class="thermal-center">Tel: '+esc(c.phone)+'</div>' : '')
      +(model.retail && c.gstNumber ? '<div class="thermal-center">GSTIN: '+esc(c.gstNumber)+'</div>' : ''))
    +'<div class="thermal-center thermal-doc-title">'+esc(model.title)+'</div>'
    +singleDivHtml
    +(isEstThermal
      ? '<div class="thermal-row thermal-rate-row"><span>Gold: '+(hdrGoldRate>0?('₹'+Math.round(hdrGoldRate).toLocaleString('en-IN')+'/g'):'—')+'</span><span class="thermal-right">Silver: '+(hdrSilverRate>0?('₹'+Math.round(hdrSilverRate).toLocaleString('en-IN')+'/g'):'—')+'</span></div>'
        +'<div class="thermal-row"><span>Date: '+esc(model.date)+'</span></div>'
        +(model.reference?'<div class="thermal-row"><span>Quotation No: '+esc(model.reference)+'</span></div>':'')
        +((c.showEstCustomerName!==false || (c.showEstCustomerPhone!==false && model.customerPhone))
          ? '<div class="thermal-row">'
            +(c.showEstCustomerName!==false?'<span>'+esc(model.entityName || 'Walk-in Customer')+'</span>':'<span></span>')
            +(c.showEstCustomerPhone!==false && model.customerPhone?'<span class="thermal-right">'+esc(model.customerPhone)+'</span>':'')
            +'</div>'
          : '')
      : '<div class="thermal-row"><span>Date: '+esc(model.date)+'</span><span>'+esc(model.reference||'')+'</span></div>'
        +((c.showEstCustomerName!==false || (c.showEstCustomerPhone!==false && model.customerPhone))
          ? '<div class="thermal-row">'
            +(c.showEstCustomerName!==false?'<span>'+esc(model.entityName||'')+'</span>':'<span></span>')
            +(c.showEstCustomerPhone!==false && model.customerPhone?'<span class="thermal-right">'+esc(model.customerPhone)+'</span>':'')
            +'</div>'
          : '')
        +(model.validUntil ? '<div class="thermal-row thermal-bold"><span>ESTIMATE VALIDITY:</span><span>'+esc(model.validUntil)+'</span></div>' : ''))
    +singleDivHtml;

  // Items
  html += '<div class="thermal-items-head">'
    +'<span>Item / Description</span>'
    +'<span class="thermal-right">Amount (₹)</span>'
    +'</div>';

  for(let itemIdx = 0; itemIdx < items.length; itemIdx++){
    const it = items[itemIdx];
    const pf = (c.respectProductPrintFlags !== false && typeof window.glGetProductPrintFlags === 'function')
      ? window.glGetProductPrintFlags(it)
      : {};
    if(isEstThermal){
      const rawBase = String(it.printName || pf.billPrintName || it.product || 'Jewellery Item')
        .replace(/\s*\[HUID:[^\]]*\]/gi, '')
        .replace(/^(?:\d+(?:\.\d+)?[Kk%]\s+)+/, '')
        .trim() || String(it.product || 'Item');
      const rawName = rawBase + (c.showModel && it.model && !pf.hideModel ? (' · ' + it.model) : '');
      const netWt = n(it.netWeight || it.weight);
      const grossWt = n(it.grossWeight || it.weight);
      const lessWt = n(it.lessWeight || 0);
      const rateVal = n(it.rate || it.ratePerGram);
      const wstPct = n(it.wastage);
      const wstAmt = n(it.wastageAmount) > 0 ? n(it.wastageAmount) : (it.wastageMode === 'grams' ? wstPct * rateVal : (netWt * wstPct / 100) * rateVal);
      const mcVal = n(it.makingTotal || it.making || 0);
      const wstLabel = wstPct + (it.wastageMode === 'grams' ? 'g' : '%');
      const moneyShort = v => '₹' + Math.round(n(v)).toLocaleString('en-IN');
      const showCol = (flag) => flag !== false;
      const hideWstCol = c.showVa === false || pf.hideWastage || pf.hideVa;
      const estCols = [];
      if (showCol(c.showGrossLess)) estCols.push({ lbl:'Gross', val:(pf.hideWeight?'—':fmt(grossWt)), fr:'1.05fr' });
      if (showCol(c.showGrossLess)) estCols.push({ lbl:'Less', val:(pf.hideWeight?'—':fmt(lessWt)), fr:'0.90fr' });
      if (showCol(c.showNetWeight)) estCols.push({ lbl:'Net', val:(pf.hideWeight?'—':fmt(netWt)), fr:'1.05fr' });
      if (showCol(c.showWastage)) estCols.push({ lbl:'Wst', val:(hideWstCol?'—':esc(wstLabel)), sub:(!hideWstCol && c.showWastageAmount!==false && wstAmt>0?esc(moneyShort(wstAmt)):''), fr:'1.00fr' });
      if (showCol(c.showRate)) estCols.push({ lbl:'Rate', val:(pf.hideRate?'—':(rateVal>0?esc(moneyShort(rateVal)):'—')), fr:'1.05fr' });
      if (showCol(c.showMaking)) estCols.push({ lbl:'MC', val:(pf.hideMc?'—':(mcVal>0?esc(moneyShort(mcVal)):'₹0')), fr:'0.95fr' });

      const qtyPcs = Math.max(1, Math.round(n(it.pieces || 1)));
      const showQtyTag = qtyPcs > 1;
      const stoneAmtVal = n(it.stoneAmount || 0);
      const stoneWtVal = n(it.stoneWeight || it.lessWeight || 0);
      const otherAmtVal = n(it.otherAmount || 0);
      html += '<div class="thermal-item-entry">'
        +'<div class="thermal-item-main"><span>Item '+(itemIdx+1)+' · '+esc(rawName)+(showQtyTag ? ' (×'+qtyPcs+')' : '')+'</span></div>'
        +(estCols.length ? '<div class="thermal-item-cols" style="grid-template-columns:'+estCols.map(col=>col.fr).join(' ')+'">'
          +estCols.map(col=>'<div class="thermal-col"><span class="thermal-col-lbl">'+col.lbl+'</span><span class="thermal-col-val">'+col.val+'</span>'+(col.sub?'<span class="thermal-col-sub">'+col.sub+'</span>':'')+'</div>').join('')
          +'</div>' : '')
        +(c.showStones !== false && !pf.hideOtherCharges && stoneAmtVal > 0 ? '<div class="thermal-row" style="font-size:12px;margin:2px 0 0"><span>Stone Charges'+(!pf.hideWeight && stoneWtVal > 0 ? ' ('+fmt(stoneWtVal)+'g)' : '')+'</span><span class="thermal-right">'+pdfMoney(stoneAmtVal)+'</span></div>' : '')
        +(c.showOtherCharges !== false && !pf.hideOtherCharges && otherAmtVal > 0 ? '<div class="thermal-row" style="font-size:12px;margin:2px 0 0"><span>Other Charges</span><span class="thermal-right">'+pdfMoney(otherAmtVal)+'</span></div>' : '')
        +'<div class="thermal-item-amt-bottom"><span>Item Amount</span><span class="thermal-right">'+pdfMoney(it.subtotal)+'</span></div>'
        +'</div>';
      continue;
    }
    const qtyPcsStd = Math.max(1, Math.round(n(it.pieces || 1)));
    const prodTitle = String(it.printName || pf.billPrintName || it.product || '').trim()
      + (c.showModel && it.model && !pf.hideModel ? (' (' + it.model + ')') : '');
    const desc = prodTitle + (qtyPcsStd > 1 ? ' (×' + qtyPcsStd + ')' : '') + (c.showHuid && it.huid ? ' [HUID:'+it.huid+']' : '');
    const metaParts = [];
    if(c.showGrossLess && !pf.hideWeight && (it.grossWeight || it.lessWeight)) metaParts.push('Gr:'+fmt(it.grossWeight||it.weight)+'g Less:'+fmt(it.lessWeight||0)+'g');
    if(c.showNetWeight && !pf.hideWeight) metaParts.push('Net:'+fmt(it.netWeight||it.weight)+'g');
    if(it.purity) metaParts.push(it.purity + (String(it.purity).includes('%')||String(it.purity).includes('K')?'':'K'));
    if(c.showRate !== false && !pf.hideRate && it.rate) metaParts.push('@'+pdfMoney(it.rate));
    if(c.showWastage && c.showVa !== false && !pf.hideWastage && !pf.hideVa && n(it.wastage)>0) metaParts.push('Wst:'+it.wastage+'%');
    if(c.showMaking && !pf.hideMc && n(it.makingTotal||it.making)>0) metaParts.push('MC:'+pdfMoney(it.makingTotal||it.making));
    if(c.showOtherCharges !== false && !pf.hideOtherCharges && n(it.otherAmount)>0) metaParts.push('Oth:'+pdfMoney(it.otherAmount));

    html += '<div class="thermal-item-entry">'
      +'<div class="thermal-item-main"><b>'+esc(desc)+'</b><span class="thermal-right thermal-bold">'+pdfMoney(it.subtotal)+'</span></div>'
      +'<div class="thermal-item-meta">'+esc(metaParts.join(' | '))+'</div>'
      +'</div>';
  }

  // Old Exchange (displays selected category: Old Gold, Old Silver, etc. + ticked fields only)
  const exFields = new Set(Array.isArray(c.exchangePrintFields) ? c.exchangePrintFields : PDF_EXCHANGE_DEFAULTS);
  const shownExchangeBlock = !!(c.showExchange && model.exchange?.length);
  if(shownExchangeBlock){
    html += singleDivHtml
      +'<div class="thermal-center thermal-bold">OLD EXCHANGE</div>';
    for(const og of model.exchange){
      const rawProd = String(og.product || '').trim();
      const splitIdx = !og.type && rawProd.includes(' - ') ? rawProd.indexOf(' - ') : -1;
      const cat = String(og.type || (splitIdx >= 0 ? rawProd.slice(0, splitIdx) : rawProd) || 'Old Exchange').trim();
      const rem = String(og.remarks || (splitIdx >= 0 ? rawProd.slice(splitIdx + 3) : '')).trim();
      const title = cat + (exFields.has('remarks') && rem && rem.toLowerCase() !== cat.toLowerCase() ? ' · ' + rem : '');
      const grossWt = n(og.grossWeight ?? og.gross ?? og.weight ?? 0);
      const lessWt = n(og.lessWeight ?? og.lessGrams ?? 0);
      const lessVal = n(og.less ?? lessWt);
      const lessType = og.lessType === 'percent' ? 'percent' : 'grams';
      const netWt = n(og.netWeight ?? og.net ?? og.weight ?? Math.max(0, grossWt - lessWt));
      const touchVal = n(og.testingPurity ?? og.testing ?? og.purity ?? 0);
      const rateVal = n(og.rate ?? 0);
      const hasGross = exFields.has('gross') && grossWt > 0;
      const hasLess = exFields.has('less');
      const hasNet = exFields.has('net') && netWt > 0;
      const hasTouch = exFields.has('touch') && touchVal > 0;
      const hasRate = exFields.has('rate') && rateVal > 0;

      if(!hasLess && !hasNet && !hasRate){
        let inline = '';
        if(hasGross && hasTouch) inline = ' ('+fmt(grossWt)+'g @ '+touchVal+'%)';
        else if(hasGross) inline = ' ('+fmt(grossWt)+'g)';
        else if(hasTouch) inline = ' ('+touchVal+'%)';
        html += '<div class="thermal-item-entry">'
          +'<div class="thermal-item-main"><span>'+esc(title + inline)+'</span><span class="thermal-right">− '+pdfMoney(og.amount)+'</span></div>'
          +'</div>';
      }else{
        const parts = [];
        if(hasGross) parts.push((hasLess || hasNet ? 'Gr:' : '') + fmt(grossWt) + 'g');
        if(hasLess) parts.push('Less:' + (lessType === 'percent' && lessVal > 0 ? lessVal + '%' : fmt(lessWt) + 'g'));
        if(hasNet) parts.push('Net:' + fmt(netWt) + 'g');
        if(hasTouch) parts.push('Touch:' + touchVal + '%');
        if(hasRate) parts.push(pdfMoney(rateVal).replace(/\.00$/, '') + '/g');
        html += '<div class="thermal-item-entry">'
          +'<div class="thermal-item-main"><span>'+esc(title)+'</span><span class="thermal-right">− '+pdfMoney(og.amount)+'</span></div>'
          +(parts.length ? '<div class="thermal-item-meta">'+esc(parts.join(' | '))+'</div>' : '')
          +'</div>';
      }
    }
  }

  // Chit Gold Scheme Breakdown
  if(model.chit){
    const ch = model.chit;
    const covWt = (ch.items||[]).reduce((s,x)=>s+n(x.coveredWeight||x.chitWeight),0) || ch.usedWeight;
    html += '<div class="thermal-divider">'+divider+'</div>'
      +'<div class="thermal-center thermal-bold">CHIT GOLD SCHEME'+(ch.passbook?' ('+esc(ch.passbook)+')':'')+'</div>';
    if(ch.schemeName || ch.duesText){
      html += '<div class="thermal-row"><span>'+esc(ch.schemeName||ch.mode||'Chit Plan')+'</span><span class="thermal-right">'+esc(ch.duesText?'Dues '+ch.duesText:'')+'</span></div>';
    }
    if(ch.accumWeight>0 || ch.usedWeight>0){
      html += '<div class="thermal-row"><span>Wt Adj: '+fmt(ch.usedWeight)+' / '+fmt(ch.accumWeight)+'g</span><span class="thermal-right">'+(ch.avgRate>0?'Avg '+pdfMoney(ch.avgRate)+'/g':'')+'</span></div>';
      const rb = n(ch.rateBenefit);
      html += '<div class="thermal-row"><span>'+(rb<0?'Rate Diff':'Rate Protection')+'</span><span class="thermal-right">'+(rb<0?'− ':'+')+pdfMoney(Math.abs(rb))+'</span></div>';
    } else if(ch.accumWeight>0 && !ch.considerChitWeight){
      html += '<div class="thermal-row"><span>Weight Protection</span><span class="thermal-right">OFF (Cash Credit)</span></div>';
    }
    if(ch.wastageDiscount>0 || ch.makingDiscount>0){
      html += '<div class="thermal-row"><span>Waivers ('+fmt(covWt)+'g)</span><span class="thermal-right">VA '+pdfMoney(ch.wastageDiscount)+' | MC '+pdfMoney(ch.makingDiscount)+'</span></div>';
    }
    html += '<div class="thermal-row"><span>Paid'+(ch.bonus>0?' + Bonus':'')+(ch.deduction>0?' − Ded':'')+'</span><span class="thermal-right">'+pdfMoney(ch.paid)+(ch.bonus>0?' +'+pdfMoney(ch.bonus):'')+(ch.deduction>0?' −'+pdfMoney(ch.deduction):'')+'</span></div>';
    html += '<div class="thermal-row thermal-bold"><span>Chit Less (Post-Tax)</span><span class="thermal-right">− '+pdfMoney(ch.amount)+'</span></div>';
  }

  // Totals (skip duplicate Old exchange row when OLD EXCHANGE section above already displayed it)
  html += doubleDivHtml;
  const thermalTotals = (model.totals||[]).filter(([label]) => !(shownExchangeBlock && /^old\s+exchange\b/i.test(String(label||'').trim())));
  for(const [label, val, highlight] of thermalTotals){
    html += '<div class="thermal-row '+(highlight?'thermal-bold thermal-total-highlight':'')+'">'
      +'<span>'+esc(label)+'</span><span class="thermal-right">'+esc(val)+'</span>'
      +'</div>';
  }
  html += doubleDivHtml;

  // Bank & UPI QR Code for thermal
  if(c.showBankQR && c.upiId){
    const qrUrl = 'https://api.qrserver.com/v1/create-qr-code/?size=100x100&margin=2&data=' + encodeURIComponent('upi://pay?pa=' + c.upiId + '&pn=' + encodeURIComponent(c.shopName) + '&cu=INR');
    html += '<div class="thermal-center thermal-qr">'
      +'<img src="'+qrUrl+'" width="80" height="80" alt="UPI QR">'
      +'<div>Scan & Pay with GPay / PhonePe / Paytm</div>'
      +'</div>';
  }

  // Footer Disclaimer & Estimate Validity
  const disclaimer = model.kind==='estimate' ? (c.estimateBottomMargin || c.footerText) : c.footerText;
  if(c.showTerms && disclaimer){
    html += '<div class="thermal-center thermal-footer-text" style="margin:3px 0 2px;padding:0">'+esc(disclaimer)+'</div>';
  }
  if(isEstThermal && c.showExpiry !== false && model.validUntil){
    const rawV = String(model.validUntil || '').trim();
    const fmtV = /^\d{4}-\d{2}-\d{2}$/.test(rawV) ? (rawV.slice(8,10)+'/'+rawV.slice(5,7)+'/'+rawV.slice(0,4)) : rawV;
    html += '<div class="thermal-row" style="margin:2px 0 0"><span>Estimate Validity:</span><span class="thermal-right">'+esc(fmtV)+'</span></div>';
  }

  // Blank feed lines
  const feedCount = model.kind==='estimate' ? 1 : Math.max(1, parseInt(c.thermalFeed||3, 10));
  html += '<div class="thermal-feed" style="height:'+(feedCount * 14)+'px"></div>';
  html += '</div>';
  return html;
}

function pdfChitMarkup(model){
  const ch = model?.chit;
  if(!ch) return '';
  const covWt = (ch.items||[]).reduce((s,x)=>s+n(x.coveredWeight||x.chitWeight),0) || n(ch.usedWeight);
  const rb = n(ch.rateBenefit);
  const preTaxNet = pdfRound(rb + n(ch.wastageDiscount) + n(ch.makingDiscount));
  const modeLabel = ch.usedWeight>0
    ? fmt(ch.usedWeight)+' g (Weight ON)'
    : (ch.accumWeight>0 ? '0.000 g ('+(ch.considerChitWeight?'No Metal Match':'Weight OFF · Cash Only')+')' : 'Cash / Amount Plan');
  const metaParts = [
    ch.passbook ? 'Passbook: '+ch.passbook : '',
    ch.schemeName ? ch.schemeName : '',
    ch.mode ? ch.mode : '',
    ch.ornamentType ? ch.ornamentType : '',
    ch.duesText ? 'Dues: '+ch.duesText : ''
  ].filter(Boolean);

  const compRows = [];
  if(ch.usedWeight>0 || rb!==0){
    const rbNote = rb>0 ? '+ '+pdfMoney(rb)+' saved' : rb<0 ? '− '+pdfMoney(Math.abs(rb))+' (Bill rate < Chit avg)' : '₹ 0.00 (Matched)';
    const rbCls = rb>0 ? 'pdf-chit-pos' : rb<0 ? 'pdf-chit-neg' : '';
    compRows.push('<tr><th>Gold Rate Protection (Pre-Tax)</th><td>'+esc(fmt(ch.usedWeight)+' g covered @ Avg '+(ch.avgRate>0?pdfMoney(ch.avgRate)+'/g':'—')+' vs bill gold rate')+'</td><td class="'+rbCls+'">'+esc(rbNote)+'</td></tr>');
  } else if(ch.accumWeight>0 && !ch.considerChitWeight){
    compRows.push('<tr><th>Weight Protection Mode</th><td>'+esc('Consider Chit Weight OFF — full item priced at bill rate; cash paid credited post-tax')+'</td><td>Cash Credit Only</td></tr>');
  }
  if(ch.wastageDiscount>0 || ch.wastageBenefitPercent>0){
    compRows.push('<tr><th>Wastage (VA) Waiver (Pre-Tax)</th><td>'+esc((ch.wastageBenefitPercent>0?ch.wastageBenefitPercent+'% VA waiver':'Scheme VA waiver')+(covWt>0?' on '+fmt(covWt)+' g':''))+'</td><td class="pdf-chit-pos">'+esc('+ '+pdfMoney(ch.wastageDiscount)+' saved')+'</td></tr>');
  }
  if(ch.makingDiscount>0 || ch.noMakingCharge || ch.mcBenefitRate>0){
    const mcBasis = ch.noMakingCharge ? ('Zero MC on '+fmt(covWt)+' g covered') : (ch.mcBenefitRate>0 ? 'MC −'+pdfMoney(ch.mcBenefitRate)+'/g on '+fmt(covWt)+' g' : 'Scheme MC waiver');
    compRows.push('<tr><th>Making Charge (MC) Waiver (Pre-Tax)</th><td>'+esc(mcBasis)+'</td><td class="pdf-chit-pos">'+esc('+ '+pdfMoney(ch.makingDiscount)+' saved')+'</td></tr>');
  }
  if(ch.usedWeight>0 || rb!==0 || ch.wastageDiscount>0 || ch.makingDiscount>0){
    const preTxt = preTaxNet>=0 ? ('+ '+pdfMoney(preTaxNet)+' saved pre-tax') : ('− '+pdfMoney(Math.abs(preTaxNet))+' net rate diff');
    compRows.push('<tr><th>Pre-Tax Scheme Net Impact</th><td>Already adjusted in item Gold / Wastage / Making totals above before GST</td><td class="'+(preTaxNet>=0?'pdf-chit-pos':'pdf-chit-neg')+'">'+esc(preTxt)+'</td></tr>');
  }
  compRows.push('<tr><th>Chit Paid Principal</th><td>'+esc(ch.passbook?'Passbook '+ch.passbook+' total paid':'Accumulated chit paid')+'</td><td>'+esc(pdfMoney(ch.paid))+'</td></tr>');
  if(ch.bonus>0) compRows.push('<tr><th>Chit Bonus (+)</th><td>Scheme / maturity bonus added</td><td class="pdf-chit-pos">'+esc('+ '+pdfMoney(ch.bonus))+'</td></tr>');
  if(ch.deduction>0) compRows.push('<tr><th>Chit Deduction (−)</th><td>Scheme / closure deduction</td><td class="pdf-chit-neg">'+esc('− '+pdfMoney(ch.deduction))+'</td></tr>');
  compRows.push('<tr class="pdf-chit-highlight"><th>Post-Tax Chit Credit Deducted</th><td>'+esc('Paid'+(ch.bonus>0?' + Bonus':'')+(ch.deduction>0?' − Deduction':'')+' (lessed after GST)')+'</td><td>'+esc('− '+pdfMoney(ch.amount))+'</td></tr>');

  let itemHtml = '';
  if(ch.items?.length && (ch.usedWeight>0 || ch.wastageDiscount>0 || ch.makingDiscount>0)){
    itemHtml = '<table class="gl-pdf-table pdf-chit-subtable"><thead><tr><th>Item (Chit Split)</th><th>Net g</th><th>Chit g</th><th>Non-Chit g</th><th>Chit Paid ₹</th><th>Rate ±₹</th><th>VA Waiver ₹</th><th>MC Waiver ₹</th><th>Adj Total ₹</th></tr></thead><tbody>'
      +ch.items.map(it=>{
        const irb = n(it.rateBenefit);
        const irbStr = irb>0 ? '+ '+pdfMoney(irb) : irb<0 ? '− '+pdfMoney(Math.abs(irb)) : pdfMoney(0);
        return '<tr><td>'+esc(it.product)+'</td><td>'+esc(fmt(it.netWeight))+'</td><td>'+esc(fmt(it.chitWeight))+'</td><td>'+esc(fmt(it.nonChitWeight))+'</td><td>'+esc(pdfMoney(it.chitPaidAmount))+'</td><td class="'+(irb>0?'pdf-chit-pos':irb<0?'pdf-chit-neg':'')+'">'+esc(irbStr)+'</td><td>'+esc(pdfMoney(it.wastageDiscountAmount))+'</td><td>'+esc(pdfMoney(it.makingDiscountAmount))+'</td><td>'+esc(pdfMoney(it.subtotal))+'</td></tr>';
      }).join('')
      +'</tbody></table>';
  }

  return '<section class="pdf-chit-section">'
    +'<div class="pdf-chit-head"><b>Chit Gold Scheme Adjustment</b><span>'+esc(metaParts.join(' · '))+'</span></div>'
    +'<div class="pdf-chit-kpis">'
    +'<div class="pdf-chit-kpi"><small>Passbook / Accumulated</small><strong>'+esc((ch.accumWeight>0?fmt(ch.accumWeight)+' g · ':'')+pdfMoney(ch.paid))+'</strong></div>'
    +'<div class="pdf-chit-kpi"><small>Chit Avg Rate</small><strong>'+esc(ch.avgRate>0?pdfMoney(ch.avgRate)+'/g':'Amount Plan')+'</strong></div>'
    +'<div class="pdf-chit-kpi"><small>Weight Adjusted</small><strong>'+esc(modeLabel)+'</strong></div>'
    +'<div class="pdf-chit-kpi"><small>Post-Tax Chit Less</small><strong>'+esc('− '+pdfMoney(ch.amount))+'</strong></div>'
    +'</div>'
    +'<table class="gl-pdf-table pdf-chit-table"><thead><tr><th>Scheme Component</th><th>Calculation / Basis</th><th>Impact / Amount</th></tr></thead><tbody>'+compRows.join('')+'</tbody></table>'
    +itemHtml
    +'</section>';
}

function pdfEstimatePlainMarkup(model,c){
  const items = model.invoiceItems?.length ? model.invoiceItems : (model.item ? [model.item] : []);
  const showGrossLess = c.showGrossLess ?? true;
  const showNet = c.showNetWeight ?? true;
  const showWst = (c.showWastage ?? true) && (c.showVa !== false);
  const showRate = c.showRate !== false;
  const showMc = c.showMaking ?? true;
  const showHuid = c.showHuid ?? true;
  const showStones = c.showStones ?? true;
  const showOther = c.showOtherCharges !== false;

  let html = '<div class="est-plain-body">';
  html += '<div class="est-plain-head"><span>ITEM / PARTICULARS</span><span>AMOUNT (₹)</span></div>';

  items.forEach((it, idx) => {
    const pf = (c.respectProductPrintFlags !== false && typeof window.glGetProductPrintFlags === 'function')
      ? window.glGetProductPrintFlags(it)
      : {};
    const chitTag = pdfBillChitTag(it);
    const huidTxt = showHuid && it.huid ? ' [HUID: '+it.huid+']' : (showHuid && it.tagCode ? ' ['+it.tagCode+']' : '');
    const purityTxt = it.purity ? String(it.purity)+(String(it.purity).includes('%')||String(it.purity).includes('K')?'':'K') : '22K';
    const prodDisp = String(it.printName || pf.billPrintName || it.product || 'Jewellery').trim()
      + (c.showModel && it.model && !pf.hideModel ? (' (' + it.model + ')') : '');
    const specs = [];
    specs.push('Pcs: '+(it.pieces||1));
    specs.push('Purity: '+purityTxt);
    if(showGrossLess && !pf.hideWeight){
      specs.push('Gross: '+fmt(it.grossWeight??it.weight)+' g');
      if(n(it.lessWeight)>0) specs.push('Less: '+fmt(it.lessWeight)+' g');
    }
    if(showNet && !pf.hideWeight) specs.push('Net: '+fmt(it.netWeight??it.weight)+' g');
    if(showRate && !pf.hideRate && n(it.rate)>0) specs.push('Rate: '+pdfMoney(it.rate)+'/g');
    if(showWst && !pf.hideWastage && !pf.hideVa) specs.push('Wastage: '+(it.wastage||'0')+(it.wastageMode==='grams'?'g':'%')+(c.showWastageAmount!==false && n(it.wastageAmount)>0?' ('+pdfMoney(it.wastageAmount)+')':''));
    if(showMc && !pf.hideMc) specs.push('Making: '+pdfMoney(it.makingTotal??it.making??0));
    if(showStones && !pf.hideOtherCharges && (n(it.stoneWeight)>0 || n(it.stoneAmount||it.stoneCharge)>0)){
      specs.push('Stone: '+(!pf.hideWeight && n(it.stoneWeight)>0?fmt(it.stoneWeight)+'g ':'')+pdfMoney(it.stoneAmount||it.stoneCharge||0));
    }
    if(showOther && !pf.hideOtherCharges && n(it.otherAmount)>0){
      specs.push('Other: '+pdfMoney(it.otherAmount));
    }
    if(it.hsn) specs.push('HSN: '+it.hsn);

    html += '<div class="est-plain-item">'
      + '<div class="est-plain-item-top"><span>'+(idx+1)+'. '+esc(prodDisp)+esc(huidTxt)+esc(chitTag)+'</span><span>'+esc(pdfMoney(it.subtotal||0))+'</span></div>'
      + '<div class="est-plain-item-specs">'+specs.map(esc).join('   |   ')+'</div>'
      + '</div>';
  });

  if(model.chit){
    const ch = model.chit;
    const rb = n(ch.rateBenefit);
    html += '<div class="est-plain-section">'
      + '<div class="est-plain-sec-title">CHIT GOLD SCHEME ADJUSTMENT'+(ch.passbook?' · PASSBOOK: '+esc(ch.passbook):'')+'</div>';
    if(ch.schemeName || ch.duesText){
      html += '<div class="est-plain-kv"><span>'+esc(ch.schemeName||ch.mode||'Chit Plan')+'</span><span>'+esc(ch.duesText?'Dues: '+ch.duesText:'')+'</span></div>';
    }
    if(ch.usedWeight>0 || rb!==0){
      html += '<div class="est-plain-kv"><span>Gold Rate Protection ('+fmt(ch.usedWeight)+' g @ Avg '+(ch.avgRate>0?pdfMoney(ch.avgRate)+'/g':'—')+')</span><span>'+(rb>=0?'+ ':'− ')+esc(pdfMoney(Math.abs(rb)))+'</span></div>';
    }
    if(ch.wastageDiscount>0 || ch.makingDiscount>0){
      html += '<div class="est-plain-kv"><span>Scheme Waivers (VA + Making)</span><span>+ '+esc(pdfMoney(n(ch.wastageDiscount)+n(ch.makingDiscount)))+'</span></div>';
    }
    html += '<div class="est-plain-kv"><span>Chit Paid Principal'+(ch.bonus>0?' + Bonus':'')+(ch.deduction>0?' − Deduction':'')+'</span><span>− '+esc(pdfMoney(ch.amount))+'</span></div>'
      + '</div>';
  }

  const plainExFields = new Set(Array.isArray(c.exchangePrintFields) ? c.exchangePrintFields : PDF_EXCHANGE_DEFAULTS);
  const shownPlainEx = !!(c.showExchange && model.exchange?.length);
  if(shownPlainEx){
    html += '<div class="est-plain-section"><div class="est-plain-sec-title">OLD EXCHANGE</div>';
    model.exchange.forEach(x => {
      const rawProd = String(x.product || '').trim();
      const splitIdx = !x.type && rawProd.includes(' - ') ? rawProd.indexOf(' - ') : -1;
      const cat = String(x.type || (splitIdx >= 0 ? rawProd.slice(0, splitIdx) : rawProd) || 'Old Exchange').trim();
      const rem = String(x.remarks || (splitIdx >= 0 ? rawProd.slice(splitIdx + 3) : '')).trim();
      const title = cat + (plainExFields.has('remarks') && rem && rem.toLowerCase() !== cat.toLowerCase() ? ' · ' + rem : '');
      const grossWt = n(x.grossWeight ?? x.gross ?? x.weight ?? 0);
      const lessWt = n(x.lessWeight ?? x.lessGrams ?? 0);
      const netWt = n(x.netWeight ?? x.net ?? x.weight ?? Math.max(0, grossWt - lessWt));
      const touchVal = n(x.testingPurity ?? x.testing ?? x.purity ?? 0);
      const rateVal = n(x.rate ?? 0);
      const parts = [];
      if(plainExFields.has('gross') && grossWt > 0) parts.push('Gross: ' + fmt(grossWt) + ' g');
      if(plainExFields.has('less')) parts.push('Less: ' + (x.lessType === 'percent' && n(x.less) > 0 ? n(x.less) + '%' : fmt(lessWt) + ' g'));
      if(plainExFields.has('net') && netWt > 0) parts.push('Net: ' + fmt(netWt) + ' g');
      if(plainExFields.has('touch') && touchVal > 0) parts.push('Touch: ' + touchVal + '%');
      if(plainExFields.has('rate') && rateVal > 0) parts.push('Rate: ' + pdfMoney(rateVal) + '/g');
      html += '<div class="est-plain-kv"><span>'+esc(title + (parts.length ? ' · ' + parts.join(' · ') : ''))+'</span><span>− '+esc(pdfMoney(x.amount))+'</span></div>';
    });
    html += '</div>';
  }

  if(model.totals?.length){
    const plainTotals = model.totals.filter(([label]) => !(shownPlainEx && /^old\s+exchange\b/i.test(String(label||'').trim())));
    html += '<div class="est-plain-totals">';
    plainTotals.forEach(([label, val, highlight]) => {
      html += '<div class="est-plain-kv '+(highlight?'est-plain-highlight':'')+'"><span>'+esc(label)+'</span><span>'+esc(val)+'</span></div>';
    });
    html += '</div>';
  }

  html += pdfBankAndQRMarkup(c);
  html += '</div>';
  return html;
}

function pdfBillMarkup(model,c,template){
  const isEstimate = model.kind==='estimate' || String(model.title||'').includes('ESTIMATION') || String(model.title||'').includes('QUOTATION');
  if(isEstimate) return pdfThermalMarkup(model, c, '80mm');

  const items = model.invoiceItems?.length ? model.invoiceItems : (model.item ? [model.item] : []);
  let heads = [];
  const rows = [];

  for(let i=0; i<items.length; i++){
    const cols = pdfBillColumns(items[i], template, model.retail, c);
    if(i===0) heads = cols.heads;
    rows.push(cols.row);
  }

  let content = pdfTable(heads, rows);
  content += pdfChitMarkup(model);

  const billExFields = new Set(Array.isArray(c.exchangePrintFields) ? c.exchangePrintFields : PDF_EXCHANGE_DEFAULTS);
  const shownBillEx = !!(c.showExchange && model.exchange?.length);
  if(shownBillEx){
    const exHeads = ['Category'];
    if(billExFields.has('remarks')) exHeads.push('Remarks');
    if(billExFields.has('gross')) exHeads.push('Gross g');
    if(billExFields.has('less')) exHeads.push('Less');
    if(billExFields.has('net')) exHeads.push('Net g');
    if(billExFields.has('touch')) exHeads.push('Touch %');
    if(billExFields.has('rate')) exHeads.push('Rate / g ₹');
    exHeads.push('Credit Amount ₹');
    content += '<h3 class="pdf-section-title">Old Exchange</h3>'
      +pdfTable(exHeads, model.exchange.map(x=>{
        const rawProd = String(x.product || '').trim();
        const splitIdx = !x.type && rawProd.includes(' - ') ? rawProd.indexOf(' - ') : -1;
        const cat = String(x.type || (splitIdx >= 0 ? rawProd.slice(0, splitIdx) : rawProd) || 'Old Exchange').trim();
        const rem = String(x.remarks || (splitIdx >= 0 ? rawProd.slice(splitIdx + 3) : '')).trim();
        const grossWt = n(x.grossWeight ?? x.gross ?? x.weight ?? 0);
        const lessWt = n(x.lessWeight ?? x.lessGrams ?? 0);
        const netWt = n(x.netWeight ?? x.net ?? x.weight ?? Math.max(0, grossWt - lessWt));
        const r = [cat];
        if(billExFields.has('remarks')) r.push(rem || '—');
        if(billExFields.has('gross')) r.push(fmt(grossWt));
        if(billExFields.has('less')) r.push(x.lessType === 'percent' && n(x.less) > 0 ? n(x.less) + '%' : fmt(lessWt) + 'g');
        if(billExFields.has('net')) r.push(fmt(netWt));
        if(billExFields.has('touch')) r.push(n(x.testingPurity ?? x.testing ?? x.purity ?? 0) + '%');
        if(billExFields.has('rate')) r.push(pdfMoney(x.rate));
        r.push(pdfMoney(x.amount));
        return r;
      }));
  }

  const billTotals = (model.totals||[]).filter(([label]) => !(shownBillEx && /^old\s+exchange\b/i.test(String(label||'').trim())));
  content += pdfTotals(billTotals);
  content += pdfBankAndQRMarkup(c);
  return content;
}

function pdfGrid80Markup(model,c){
  return pdfThermalMarkup(model, c, '80mm');
}

function pdfRupeesWords(num){
  const a=['','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve','Thirteen','Fourteen','Fifteen','Sixteen','Seventeen','Eighteen','Nineteen'];
  const b=['','','Twenty','Thirty','Forty','Fifty','Sixty','Seventy','Eightyg','Ninety'];
  b[8]='Eighty';
  const two=n=>n<20?a[n]:b[Math.floor(n/10)]+(n%10?' '+a[n%10]:'');
  const three=n=>n>=100?a[Math.floor(n/100)]+' Hundred'+(n%100?' '+two(n%100):''):two(n);
  const v=Math.round(Math.abs(Number(num)||0));
  if(!v)return 'Zero Rupees Only';
  const cr=Math.floor(v/10000000),lk=Math.floor((v%10000000)/100000),th=Math.floor((v%100000)/1000),hu=v%1000;
  return [cr?three(cr)+' Crore':'',lk?two(lk)+' Lakh':'',th?two(th)+' Thousand':'',hu?three(hu):''].filter(Boolean).join(' ')+' Rupees Only';
}

function pdfOrderSalesMarkup(model,c){
  const copyLabel=model.copyType?`<span style="float:right;font-size:10px;border:1px solid #333;padding:2px 8px;border-radius:4px;font-weight:700">${esc(String(model.copyType).toUpperCase())}</span>`:'';
  const rows=(model.invoiceItems||[]).map((x,i)=>`<tr>
    <td style="text-align:center">${i+1}</td>
    <td><b>${esc(x.product||'—')}</b>${x.huid?'<br><small>HUID: '+esc(x.huid)+'</small>':''}${x.notes?'<br><small>'+esc(x.notes)+'</small>':''}</td>
    <td style="text-align:right">${esc(x.pieces||x.qty||1)}</td>
    <td style="text-align:right">${fmt(x.grossWeight||x.weight||0)} g</td>
    <td style="text-align:right">${x.rate?pdfMoney(x.rate):'—'}</td>
    <td style="text-align:right">${x.makingTotal||x.mc?pdfMoney(x.makingTotal||x.mc):'0.00'}</td>
    <td style="text-align:right">${x.wastage?esc(x.wastage)+'%':'0%'}</td>
    <td style="text-align:right"><b>${pdfMoney(x.subtotal||x.amount||0)}</b></td>
  </tr>`).join('');
  const totalsRows=(model.totals||[]).map(([lbl,val,hi])=>`<tr class="${hi?'pdf-highlight':''}"><th>${esc(lbl)}</th><td style="text-align:right;white-space:nowrap;width:1%">${esc(val)}</td></tr>`).join('');
  return `
    <div style="text-align:center;border-bottom:2px solid #222;padding-bottom:6px;margin-bottom:10px">
      ${copyLabel}
      <h2 style="margin:0;font-size:16px;letter-spacing:1px">${esc(model.title||'ORDER SALES')}</h2>
    </div>
    <div style="display:grid;grid-template-columns:1.2fr 1fr;gap:12px;margin-bottom:10px;font-size:11px;border:1px solid #ddd;padding:8px;border-radius:4px">
      <div>
        <div><b>${esc(model.entityLabel||'Customer')}:</b> ${esc(model.entityName||'—')}</div>
        ${model.customerAddress?`<div><b>Address:</b> ${esc(model.customerAddress)}</div>`:''}
        ${model.customerMobile?`<div><b>Mobile:</b> ${esc(model.customerMobile)}</div>`:''}
        ${model.customerState?`<div><b>State:</b> ${esc(model.customerState)}</div>`:''}
      </div>
      <div style="text-align:right">
        <div><b>Order No.:</b> ${esc(model.reference||'—')}</div>
        <div><b>Date:</b> ${esc(model.date||'—')}</div>
        ${model.deliveryDate?`<div><b>Delivery Date:</b> ${esc(model.deliveryDate)}</div>`:''}
        ${model.goldRate?`<div><b>Ord. Gold Rate:</b> ${pdfMoney(model.goldRate)}/g</div>`:''}
      </div>
    </div>
    <table class="gl-pdf-table">
      <thead><tr><th>S.No</th><th>Product</th><th>Qty</th><th>Grs.Wt</th><th>Rate</th><th>MC</th><th>Wastage</th><th>Amount</th></tr></thead>
      <tbody>${rows||'<tr><td colspan="8" style="text-align:center">No items</td></tr>'}</tbody>
    </table>
    <div style="display:grid;grid-template-columns:1.1fr 1fr;gap:14px;margin-top:12px;align-items:start">
      <div style="font-size:11px;padding:8px;background:#fafaf8;border:1px solid #e5e5e5;border-radius:4px">
        <b>Rupees in Words:</b><br>${esc(pdfRupeesWords(model.netAmount||0))}
        ${model.notes?`<div style="margin-top:8px"><b>Remarks:</b> ${esc(model.notes)}</div>`:''}
      </div>
      <table class="pdf-totals"><tbody>${totalsRows}</tbody></table>
    </div>
  `;
}

function pdfDocument(model,c,forcedTemplate=null){
  const sample = model.sample ? '<div class="pdf-sample">SAMPLE PREVIEW · not a saved transaction</div>' : '';
  const isOrder = model.kind==='order';
  const isEstimate = model.kind==='estimate' || String(model.title||'').includes('ESTIMATION') || String(model.title||'').includes('QUOTATION');
  const rawTpl = forcedTemplate || (isEstimate ? (c.estimateTemplate || 'thermal-estimate-80') : (c.template || 'classic'));
  const isFullLayoutEst = isEstimate && forcedTemplate && Object.prototype.hasOwnProperty.call(PDF_LAYOUTS, forcedTemplate) && !String(forcedTemplate).startsWith('thermal');
  const template = isEstimate ? (isFullLayoutEst ? forcedTemplate : (String(rawTpl).includes('58') ? 'thermal-estimate-58' : 'thermal-estimate-80')) : rawTpl;
  const isThermal = template.startsWith('thermal');

  if(isEstimate && !isFullLayoutEst)return '<article class="gl-pdf gl-pdf-thermal pdf-thermal-estimate-'+(template.includes('58')?'58':'80')+'">'+sample+pdfThermalMarkup(model,c,template.includes('58')?'58mm':'80mm')+'</article>';

  if(isThermal){
    return '<article class="gl-pdf gl-pdf-thermal pdf-'+template+'">'
      +sample
      +pdfThermalMarkup(model, c, template.includes('58') ? '58mm' : '80mm')
      +'</article>';
  }

  if(/^south-(a4|a5)-/.test(template) && !isOrder && model.kind!=='ledger' && (!model.heads || model.invoiceItems?.length || model.sample)){
    const padPx = Math.max(8, Math.min(48, Math.round((Number(c.billDesign?.pageMarginMm ?? 6) || 6) * 3.2)));
    const isA5S = template.startsWith('south-a5-');
    const isLandS = template === 'south-a4-ledger' || template === 'south-a5-wide';
    const maxW = isLandS ? (isA5S ? '794px' : '1060px') : (isA5S ? '559px' : '794px');
    return '<article class="gl-pdf pdf-'+template+' pdf-south-india" style="max-width:'+maxW+';padding:'+padPx+'px">'
      +sample
      +window.glBuildSouthIndiaBillHtml(model, c, template, null)
      +'</article>';
  }

  return '<article class="gl-pdf pdf-'+template+' '+(model.kind==='ledger'?'pdf-ledger':isOrder?'pdf-order':isEstimate?'pdf-estimate':'pdf-bill')+'">'
    +sample
    +pdfHeader(model, c, false)
    +(isOrder ? pdfOrderSalesMarkup(model, c) : (model.heads && model.rows && (!model.invoiceItems || model.kind==='purchase' || model.kind==='ledger') ? pdfTable(model.heads, model.rows) + pdfTotals(model.totals||[]) + (model.kind==='purchase'?pdfBankAndQRMarkup(c):'') : pdfBillMarkup(model, c, template)))
    +((c.billDesign?.showSignature !== false && (c.showTerms || c.billDesign?.showSignature === true)) ? '<div class="pdf-signatures"><span>Customer / Party Signature</span><span>Authorised Signatory</span></div>' : '')
    +(c.showTerms ? '<footer>'+esc(isEstimate ? (c.estimateBottomMargin || c.footerText) : c.footerText)+'</footer>' : '')
    +'</article>';
}

function pdfDateText(value){return value?new Date(value).toLocaleString('en-IN'):'';}

function pdfBillModel(form,retail){
  const f=form.elements,type=retail?'customer':'party',entity=account(f.partyId.value,type),weight=n(f.weight.value),purity=n(f.purity.value),pieces=n(f.pieces.value),wastage=n(f.wastage.value),reference=f.id.value?'Bill ref: '+f.id.value.slice(0,12).toUpperCase():'DRAFT · unsaved entry';
  const chitDoc=(window.rcDocs?window.rcDocs('retail-chit-mapping'):[]).find(m=>m.id===f.chitMappingId?.value);
  const chitLabel=chitDoc?'Chit Passbook: '+chitDoc.chitNumber:(f.chitMappingId?.value?'Chit Passbook: '+f.chitMappingId.value:'');
  const model={kind:'bill',retail,title:retail?'JEWELLERY SALES BILL':'WHOLESALE PARTY SALES BILL',entityLabel:retail?'Customer':'Party',entityName:entity.name,entityDetails:[entity.address,accountCity(entity.id,type),entity.phone||entity.mobile,chitLabel].filter(Boolean).join(' · '),reference,date:pdfDateText(f.when.value)};
  if(retail){
    const t=pdfRetailTotals(form);model.taxEnabled=t.gstEnabled;
    const lines=exchangeRows(form).filter(x=>x.hasEntry),exchange=pdfRound(lines.reduce((sum,x)=>sum+x.amount,0)),collected=n(f.collectedAmount.value),balance=pdfRound(t.final-exchange-collected);
    model.item={product:f.product.value,weight,purity,pieces,wastage,rate:n(f.ratePerGram.value),gold:t.goldAmount,wastageAmount:t.wastageAmount,makingRate:n(f.makingPerPiece.value),making:t.makingTotal,subtotal:t.subtotal,hsn:f.hsn?.value||''};
    model.invoiceItems=[model.item];
    model.exchange=lines;
    model.totals=[['Gold value',pdfMoney(t.goldAmount)],['Wastage',pdfMoney(t.wastageAmount)],['Making charges',pdfMoney(t.makingTotal)],['Discount','− '+pdfMoney(t.discount)],['New sale after discount',pdfMoney(t.taxableValue)]];
    if(t.gstEnabled){
      if(t.gstMode==='igst')model.totals.push(['IGST '+t.gstRate+'%',pdfMoney(t.igst)]);
      else model.totals.push(['CGST '+t.gstRate/2+'%',pdfMoney(t.cgst)],['SGST '+t.gstRate/2+'%',pdfMoney(t.sgst)]);
      model.totals.push(['New sale including GST',pdfMoney(t.final)]);
    }
    model.totals.push(['Old gold exchange credit','− '+pdfMoney(exchange)],['Collected · '+(f.collectedMethod?.value||'Cash'),pdfMoney(collected)],['Payment reference',f.collectedReference?.value||'—'],[balance<0?'Customer credit':'Balance to collect',pdfMoney(Math.abs(balance)),true]);
  } else {
    const pure=weight*(purity+wastage)/100,hallmarkRate=n(f.hallmarkChargePerPiece?.value),hallmark=pdfRound(pieces*hallmarkRate);
    model.item={product:f.product.value,weight,purity,pieces,wastage,pure,hallmarkRate,hallmarkType:f.hallmarkType?.value||'',hallmark};
    model.invoiceItems=[model.item];
    model.totals=[['Gross gold weight',fmt(weight)+' g'],['Payable pure gold',fmt(pure)+' g',true],['Hallmark charge · '+pieces+' pcs × '+pdfMoney(hallmarkRate),pdfMoney(hallmark)],['Hallmark amount due',pdfMoney(hallmark),true]];
  }
  return model;
}

function pdfLedgerModel(type,template){
  const retail=type==='customer',entity=account(filter[retail?'customer':'party'],type);if(!entity)return null;
  const rows=tx(entity.id,type),opening=accountOpening(entity,type)+openingBefore(entity.id,type),cashOpening=retail?0:v2PartyAmountBefore(entity.id);let goldOrMoney=opening,cash=cashOpening;
  const detailed=template==='detailed'||template==='detailed-estimate',modern=template==='modern';
  const heads=retail?(detailed?['Date','Entry','Product / details','Weight g','Purity K','Wastage %','Purchase ₹','GST ₹','Old gold g / ₹','Paid ₹','Method / reference','Balance ₹']:['Date','Entry / jewellery','Purchase ₹','Old gold credit ₹','Paid ₹','Balance ₹']):(detailed?['Date','Entry','Product / payment','Gross g','Purity / testing','Wastage %','Gold debit g','Gold credit g','Cash paid ₹','Hallmark ±₹','Gold balance g','Amount balance ₹']:modern?['Date','Product / payment','Gold debit g','Gold credit g','Cash paid ₹','Hallmark ±₹','Gold balance g','Amount balance ₹']:['Date','Entry / details','Gold debit g','Gold credit g','Cash paid ₹','Hallmark ±₹','Gold balance g','Amount balance ₹']);
  const data=rows.map(row=>{const sale=row.type==='Sale';goldOrMoney+=row.amount;cash+=retail?0:v2PartyAmountDelta(row);const rowWhen=window.whenShow?whenShow(row):String(row.when||row.date||row.createdAt||'').slice(0,16).replace('T',' ')||'—';if(retail){const returned=row.retailKind==='return',entry=returned?'Sales return':row.retailKind?row.kind:row.type,purchase=sale?v2SalePurchase(row):returned?row.amount:0,paid=sale||returned?0:-row.amount,old=sale?n(row.exchangeAmount):0,details=sale?row.product:row.desc,method=row.method||row.collectedMethod||row.kind||'—';return detailed?[rowWhen,entry,details,sale?fmt(row.weight):returned?fmt(-n(row.returnWeight)):'—',sale?v2RetailPurityText(row):'—',sale?(row.wastageLabel||row.wastage):'—',sale||returned?pdfMoney(purchase):'—',sale&&row.gstEnabled?pdfMoney(row.gstAmount):'—',sale&&old?fmt(v2OldGoldWeight(row))+' g / '+pdfMoney(old):'—',paid?pdfMoney(paid):'—',method+(row.reference?' · '+row.reference:''),pdfMoney(goldOrMoney)]:[rowWhen,entry+' · '+details,sale||returned?pdfMoney(purchase):'—',old?pdfMoney(old):'—',paid?pdfMoney(paid):'—',pdfMoney(goldOrMoney)];}const detail=sale?row.product:row.desc,cashPaid=!sale&&row.kind==='Cash'?n(row.amountOriginal??row.cashAmount??0):0;const original=!sale?db.payments.find(p=>p.id===row.id):null,actualCash=original?.kind==='Cash'?n(original.amount):cashPaid,debit=sale?row.amount:0,credit=sale?0:-row.amount,delta=v2PartyAmountDelta(row);if(detailed)return [rowWhen,row.type,detail,sale||row.kind!=='Cash'?fmt(row.weight):'—',sale?row.purity+'%':row.kind==='Cash'?'—':row.purity+'%',sale?row.wastage+'%':'—',debit?fmt(debit):'—',credit?fmt(credit):'—',actualCash?pdfMoney(actualCash):'—',delta?pdfMoney(delta):'—',fmt(goldOrMoney),pdfMoney(cash)];const common=[rowWhen,row.type+' · '+detail,debit?fmt(debit):'—',credit?fmt(credit):'—',actualCash?pdfMoney(actualCash):'—',delta?pdfMoney(delta):'—',fmt(goldOrMoney),pdfMoney(cash)];return common;});
  const sales=rows.filter(x=>x.type==='Sale'),paid=rows.filter(x=>x.type==='Payment'),totals=retail?[['Opening balance',pdfMoney(opening)],['Total gold purchased',fmt(sales.reduce((s,x)=>s+n(x.weight),0))+' g'],['Total purchase value',pdfMoney(sales.reduce((s,x)=>s+v2SalePurchase(x),0))],['Old gold exchange credit',pdfMoney(sales.reduce((s,x)=>s+n(x.exchangeAmount),0))],['Sales return credit',pdfMoney(-paid.filter(x=>x.retailKind==='return').reduce((s,x)=>s+x.amount,0))],['Total paid',pdfMoney(-paid.filter(x=>x.retailKind!=='return').reduce((s,x)=>s+x.amount,0))],[goldOrMoney<0?'Customer credit':'Closing balance pending',pdfMoney(Math.abs(goldOrMoney)),true]]:[['Opening gold balance',fmt(opening)+' g'],['Opening hallmark amount',pdfMoney(cashOpening)],['Total gold taken',fmt(sales.reduce((s,x)=>s+n(x.weight),0))+' g'],['Pure gold payable',fmt(sales.reduce((s,x)=>s+x.amount,0))+' g'],['Gold credited',fmt(-paid.reduce((s,x)=>s+x.amount,0))+' g'],[goldOrMoney<0?'Closing gold credit':'Closing gold balance',fmt(Math.abs(goldOrMoney))+' g',true],[cash<0?'Closing amount credit':'Closing hallmark amount balance',pdfMoney(Math.abs(cash)),true]];
  return {kind:'ledger',retail,title:retail?'CUSTOMER TRANSACTION LEDGER':'PARTY TRANSACTION LEDGER',entityLabel:retail?'Customer':'Party',entityName:entity.name,entityDetails:[accountCity(entity.id,type),entity.phone||entity.mobile].filter(Boolean).join(' · '),reference:filter.mode||'All Dates',date:filter.mode==='Single Date'?filter.date:filter.mode==='Date Range'?[filter.from,filter.to].filter(Boolean).join(' to '):filter.mode==='Monthly'?filter.month:'All dates',heads,rows:data,totals};
}

let pdfActiveDocPreview = null;
let _glPrintInFlightAt = 0;

function glPrintedHistoryKey() {
  const sid = (typeof goldleafContext !== 'undefined' && goldleafContext?.shop_id) || 'default';
  return 'gl_printed_docs_v1:' + sid;
}
function glPrintedHistoryMap() {
  try { return JSON.parse(sessionStorage.getItem(glPrintedHistoryKey()) || '{}') || {}; }
  catch (_) { return {}; }
}
function glSavePrintedHistoryMap(map) {
  try { sessionStorage.setItem(glPrintedHistoryKey(), JSON.stringify(map)); } catch (_) {}
}
function glBuildPrintDocKey(model, template) {
  const ref = String(model?.reference || model?.documentNo || '').trim();
  const cust = String(model?.entityName || '').trim();
  const totals = Array.isArray(model?.totals) ? model.totals : [];
  const lastTot = totals.length ? String(totals[totals.length - 1]?.[1] || '') : '';
  const itemsLen = Array.isArray(model?.invoiceItems) ? model.invoiceItems.length : 0;
  return [model?.kind || 'doc', ref || 'draft', cust, itemsLen, lastTot, template || ''].join('|');
}
window.glConfirmReprintIfNeeded = async function (model, template, options = {}) {
  if (options?.skipReprintCheck) return { allowed: true, forceReprint: !!options.forceReprint };
  const key = glBuildPrintDocKey(model, template);
  const map = glPrintedHistoryMap();
  const prev = map[key];
  if (!prev) return { allowed: true, forceReprint: false, key };
  const label = [model?.reference || (model?.kind === 'estimate' ? 'This Quotation' : 'This Bill'), model?.entityName || ''].filter(Boolean).join(' · ');
  const whenStr = prev.at ? new Date(prev.at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : 'just now';
  const count = Number(prev.count || 1);
  const msg = label + ' was already printed (' + count + ' ' + (count === 1 ? 'time' : 'times') + ', last at ' + whenStr + ').\n\nDo you definitely want to print another copy?';
  const ok = typeof window.glModalConfirm === 'function'
    ? await window.glModalConfirm(msg, { title: 'Already Printed — Confirm Reprint', confirmText: '🖨 Yes, Print Again', cancelText: 'Cancel' })
    : true;
  if (!ok) return { allowed: false, forceReprint: false, key };
  return { allowed: true, forceReprint: true, key };
};
function glMarkDocumentPrinted(key) {
  if (!key) return;
  const map = glPrintedHistoryMap();
  const prev = map[key];
  map[key] = { at: Date.now(), count: Number(prev?.count || 0) + 1 };
  // Keep latest 80 keys
  const entries = Object.entries(map).sort((a, b) => (b[1]?.at || 0) - (a[1]?.at || 0)).slice(0, 80);
  glSavePrintedHistoryMap(Object.fromEntries(entries));
}

async function pdfTriggerPrint(model,mode,forcedTemplate=null,allowMissingGst=false,options={}){
  if(_glPrintInFlightAt && (Date.now() - _glPrintInFlightAt) < 6000){
    return;
  }
  const c=pdfConfig(mode);
  const isEstimate = model.kind==='estimate' || String(model.title||'').includes('ESTIMATION') || String(model.title||'').includes('QUOTATION');
  if(!allowMissingGst&&!isEstimate&&model.retail&&model.taxEnabled&&!/^[A-Za-z0-9]{15}$/.test(c.gstNumber))return say('Set the shop GSTIN in Retail PDF Settings before printing a GST bill.',{forceModal:true,tone:'danger'});
  const rawTemplate = forcedTemplate || (isEstimate ? (c.estimateTemplate || 'thermal-estimate-80') : (c.template || 'classic'));
  // Locked Option A: every Quotation / Estimation ALWAYS prints as 80mm (or 58mm if selected by that shop) across USB, BT, LAN & Browser!
  const template = isEstimate ? (String(rawTemplate).includes('58') ? 'thermal-estimate-58' : 'thermal-estimate-80') : rawTemplate;

  const reprintCheck = await window.glConfirmReprintIfNeeded(model, template, options);
  if (!reprintCheck.allowed) return;
  const forceReprint = !!reprintCheck.forceReprint;
  const docPrintKey = reprintCheck.key || glBuildPrintDocKey(model, template);

  const isThermal80 = template === 'thermal-80' || template === 'thermal-estimate-80' || template === 'thermal-estimate-grid-80';
  const isThermal58 = template === 'thermal-58' || template === 'thermal-estimate-58';
  const isGrid80 = template === 'thermal-estimate-grid-80';
  const thermalWidth = isThermal80 ? 80 : (isThermal58 ? 58 : 0);

  // Route 80mm / 58mm thermal receipts per device role & shop Admin configuration:
  // On a 'printer-host' laptop without Helper running yet, falls back cleanly to Browser 80mm print immediately!
  _glPrintInFlightAt = Date.now();
  try {
  if(thermalWidth){
    const wantHelper=c.thermalPrintMode==='helper';
    const wantBrowser=c.thermalPrintMode==='browser';
    const deviceRole = window.goldleafDirectPrint?.getDeviceRole?.() || 'auto';
    if(!wantBrowser && window.goldleafDirectPrint && typeof window.goldleafDirectPrint.print==='function'){
      try{
        if(await window.goldleafDirectPrint.print(model,mode,template,{ forceReprint, docKey: docPrintKey })){
          glMarkDocumentPrinted(docPrintKey);
          return;
        }
      }catch(err){
        console.warn('Thermal direct print unavailable.',err);
        // On a Printer Host laptop, ALWAYS fall back cleanly to local Browser 80mm print instead of dead-ending!
        if(wantHelper && deviceRole !== 'printer-host'){
          const helperError=String(err&&err.message||err||'Unknown print error');
          return say('Print bridge error: '+helperError,{forceModal:true,tone:'danger'});
        }
      }
    }
    if(wantHelper && deviceRole !== 'printer-host') return say('Local print bridge did not respond. Start helper or switch Thermal Mode to Auto / Browser.',{forceModal:true,tone:'danger'});
  }

  let pageSize = 'A4 portrait';
  if(template === 'detailed' || template === 'south-a4-ledger' || template === 'compact-estimate-a5l' || template === 'compact-a5-l' || template === 'south-a5-wide'){
    pageSize = (template.startsWith('compact') || template === 'south-a5-wide') ? 'A5 landscape' : 'A4 landscape';
  } else if(template === 'compact-a5-p' || template === 'compact-estimate-a5' || template === 'south-a5-royal' || template === 'south-a5-express' || template === 'south-a5-minimal'){
    pageSize = 'A5 portrait';
  } else if(thermalWidth){
    pageSize = thermalWidth + 'mm auto';
  }

  const printBoxW = isGrid80 ? 72 : (thermalWidth === 80 ? 72 : 48);
  const printPadCss = '0';

  // Fallback DOM root
  let root=document.getElementById('goldleafPdfRoot');
  if(!root){root=document.createElement('div');root.id='goldleafPdfRoot';document.body.append(root);}
  root.innerHTML=pdfDocument(model, c, template);

  // Dedicated isolated print iframe: isolates print from ERP scroll position & DOM.
  // Guarantees zero blank feed on page 1, starts immediately at line 0, and auto-cuts at content end.
  let printFrame = document.getElementById('goldleafPdfPrintFrame');
  if(!printFrame){
    printFrame = document.createElement('iframe');
    printFrame.id = 'goldleafPdfPrintFrame';
    printFrame.style.cssText = 'position:fixed!important;right:0!important;bottom:0!important;width:80mm!important;height:auto!important;border:0!important;visibility:hidden!important;z-index:-999!important;';
    document.body.appendChild(printFrame);
  }

  const bdPrint = c?.billDesign || null;
  // Locked Option A Estimation NEVER shrinks below 100% native Citizen CT-D150 sizes even if A4 fontScale was reduced!
  const estFontScale = 1;
  const estDark = Math.max(1, Math.min(15, Math.round(Number(bdPrint?.printDarkness ?? 10) || 10)));
  const estStroke = estDark <= 6 ? '0.10px' : (estDark <= 10 ? (0.15 + (estDark - 6) * 0.025).toFixed(2) + 'px' : (0.25 + (estDark - 10) * 0.065).toFixed(2) + 'px');
  const estPresetId = c?.estSizePreset || bdPrint?.estSizePreset || 'plus2';
  const estZoomCss = isEstimate && thermalWidth
    ? ('.gl-pdf-thermal,.pdf-thermal-estimate-80,.pdf-thermal-estimate-58{width:' + (thermalWidth === 58 ? '248px' : '344px') + '!important;max-width:' + (thermalWidth === 58 ? '248px' : '344px') + '!important;padding:0!important;zoom:' + (thermalWidth === 58 ? '0.731' : '0.770') + '!important}'
      + window.glBuildEst80PresetCss(estPresetId, thermalWidth === 58))
    : '';
  // NEVER allow A4/A5 Bill Designer CSS to mutate the Locked 80mm/58mm Option A Estimation layout!
  const customBillPrintCss = (!isEstimate && bdPrint) ? glBuildBillFormatCssString(bdPrint, !!thermalWidth) : '';
  const billMarginMm = !thermalWidth && bdPrint && bdPrint.pageMarginMm !== undefined ? Math.max(0, Math.min(25, Number(bdPrint.pageMarginMm) || 6)) : 0;
  const sharpThermalCss = thermalWidth
    ? ('.gl-pdf,.gl-pdf *{color:#000!important;-webkit-text-fill-color:#000!important;-webkit-text-stroke:' + estStroke + ' #000!important;text-shadow:none!important;text-rendering:geometricPrecision!important}'
      +'.thermal-row,.thermal-item-main{gap:4px!important;align-items:baseline!important}'
      +'.thermal-row .thermal-right,.thermal-item-main .thermal-right,.thermal-item-amt-bottom .thermal-right{white-space:nowrap!important;flex-shrink:0!important}'
      +'.thermal-divider.is-single{border-top:1.3px dashed #000!important;height:0!important;margin:4px 0!important}'
      +'.thermal-divider.is-double{border-top:3.5px double #000!important;height:0!important;margin:5px 0!important}'
      +'.thermal-item-cols{border-top:1.3px dashed #000!important;border-bottom:1.3px dashed #000!important}'
      +'.thermal-items-head{border-bottom:1.3px solid #000!important}'
      +'.grid80-top,.grid80-product-total,.grid80-summary-row.grid80-highlight,.est-plain-head,.est-plain-highlight,.thermal-total-highlight{border-top-width:1.3px!important;border-bottom-width:1.3px!important;border-color:#000!important}'
      +'.grid80-meta,.grid80-plain-item,.grid80-sec-label,.est-plain-item,.est-plain-section{border-color:#000!important;border-width:1.3px!important}'
      +(isEstimate?'.gl-pdf,.gl-pdf *,.gl-pdf b,.gl-pdf strong,.gl-pdf th,.gl-pdf td,.gl-pdf h1,.gl-pdf h2,.gl-pdf h3,.gl-pdf small,.gl-pdf span,.thermal-doc-title,.thermal-items-head,.thermal-item-main,.thermal-col-lbl,.thermal-col-val,.thermal-col-sub,.thermal-item-amt-bottom,.thermal-row,.thermal-rate-row,.thermal-bold,.thermal-total-highlight,.thermal-footer-text{font-family:Consolas,"Lucida Console",ui-monospace,SFMono-Regular,Menlo,monospace!important;font-variant-numeric:tabular-nums!important;color:#000!important;-webkit-text-fill-color:#000!important;font-weight:'+(estDark>=13?'700':'600')+'!important;-webkit-text-stroke:'+estStroke+' #000!important;text-shadow:none!important;background-color:transparent!important}.gl-pdf{background-color:#fff!important}':'')
      + estZoomCss
      + customBillPrintCss)
    : customBillPrintCss;
  const printDocHtml = '<!doctype html><html><head><meta charset="utf-8">'
    + '<title>' + esc(model.reference || 'Estimate') + '</title>'
    + '<style id="goldleafPrintPageStyle">'
    + '@page{size:' + pageSize + ';margin:' + (thermalWidth ? '0mm' : (billMarginMm + 'mm')) + '!important;}\n'
    + '@page:first{margin:' + (thermalWidth ? '0mm' : (billMarginMm + 'mm')) + '!important;}\n'
    + '@media print{\n'
    + (thermalWidth
        ? '  html,body{width:' + thermalWidth + 'mm!important;max-width:' + thermalWidth + 'mm!important;margin:0!important;padding:0!important;background:#fff!important;color:#000!important;position:relative!important;}\n'
        : '  html,body{width:100%!important;margin:0!important;padding:0!important;background:#fff!important;color:#000!important;}\n')
    + '  .gl-pdf-thermal,.pdf-thermal-ticket,.pdf-thermal-estimate-grid-80{display:block!important;position:absolute!important;top:0!important;left:0!important;right:0!important;margin:0 auto!important;margin-top:0!important;width:' + printBoxW + 'mm!important;max-width:' + printBoxW + 'mm!important;height:auto!important;padding:' + printPadCss + '!important;border:' + (isEstimate ? '0' : '1.5px solid #000') + '!important;box-sizing:border-box!important;box-shadow:none!important;break-after:avoid!important;page-break-after:avoid!important;break-inside:avoid!important;page-break-inside:avoid!important;color:#000!important;background:#fff!important}\n'
    + sharpThermalCss + '\n'
    + '}\n'
    + 'html,body{margin:0;padding:0;background:#fff;color:#000;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;}'
    + PDF_DOCUMENT_CSS + sharpThermalCss
    + '</style></head><body>'
    + pdfDocument(model, c, template)
    + '</body></html>';

  try {
    const fDoc = printFrame.contentWindow.document;
    fDoc.open();
    fDoc.write(printDocHtml);
    fDoc.close();

    if(thermalWidth){
      const target = fDoc.querySelector('.pdf-thermal-estimate-grid-80') || fDoc.querySelector('.gl-pdf') || fDoc.body;
      const hPx = Math.ceil(target ? (target.offsetHeight || target.getBoundingClientRect().height || target.scrollHeight) : 400);
      const measuredMm = Math.max(30, Math.ceil(hPx * 25.4 / 96) + 2);
      const driverPageMm = measuredMm;
      const printTopOffsetMm = 0;
      const dynamicPageSize = thermalWidth + 'mm ' + driverPageMm + 'mm';
      const styleEl = fDoc.getElementById('goldleafPrintPageStyle');
      if(styleEl){
        styleEl.textContent = '@page{size:' + dynamicPageSize + ';margin:0mm!important;}\n'
          + '@page:first{margin:0mm!important;margin-top:0mm!important;}\n'
          + '@media print{\n'
          + '  html,body{width:' + thermalWidth + 'mm!important;max-width:' + thermalWidth + 'mm!important;height:' + driverPageMm + 'mm!important;max-height:' + driverPageMm + 'mm!important;margin:0!important;padding:0!important;background:#fff!important;color:#000!important;position:relative!important;}\n'
          + '  .gl-pdf-thermal,.pdf-thermal-ticket,.pdf-thermal-estimate-grid-80{display:block!important;position:absolute!important;top:' + printTopOffsetMm + 'mm!important;left:0!important;right:0!important;margin:0 auto!important;margin-top:0!important;width:' + printBoxW + 'mm!important;max-width:' + printBoxW + 'mm!important;height:auto!important;padding:' + printPadCss + '!important;border:' + (isEstimate ? '0' : '1.5px solid #000') + '!important;box-sizing:border-box!important;box-shadow:none!important;break-after:avoid!important;page-break-after:avoid!important;break-inside:avoid!important;page-break-inside:avoid!important;color:#000!important;background:#fff!important}\n'
          + sharpThermalCss + '\n'
          + '}\n'
          + 'html,body{margin:0;padding:0;background:#fff;color:#000;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;}'
          + PDF_DOCUMENT_CSS + sharpThermalCss;
      }
    }

    glMarkDocumentPrinted(docPrintKey);
    setTimeout(()=>{
      try {
        printFrame.contentWindow.focus();
        printFrame.contentWindow.print();
      } catch(e) {
        window.print();
      }
    }, 120);
  } catch(err) {
    glMarkDocumentPrinted(docPrintKey);
    window.print();
  }
  } finally {
    _glPrintInFlightAt = 0;
  }
}

function pdfBuildFrameFormatCss(config, template, isEstimate = false, scopePrefix = '#glFitWrap'){
  const cfg = config || {};
  const bd = cfg.billDesign || {};
  const isFullLayoutEst = isEstimate && template && Object.prototype.hasOwnProperty.call(PDF_LAYOUTS, template) && !String(template).startsWith('thermal');
  const isThermal = String(template || '').startsWith('thermal') || (isEstimate && !isFullLayoutEst);
  if (isThermal) {
    const is58 = String(template || '').includes('58');
    const estPresetId = cfg.estSizePreset || bd.estSizePreset || 'plus2';
    const sp = window.glGetEst80SizePreset ? window.glGetEst80SizePreset(estPresetId) : { isModalView: false };
    const dk = Math.max(1, Math.min(15, Math.round(Number(bd.printDarkness ?? 10) || 10)));
    const stroke = sp.isModalView ? '0.16px' : (dk <= 6 ? '0.10px' : (dk <= 10 ? (0.15 + (dk - 6) * 0.025).toFixed(2) + 'px' : (0.25 + (dk - 10) * 0.065).toFixed(2) + 'px'));
    const wt = sp.isModalView ? '400' : (dk >= 13 ? '700' : '600');
    const s = scopePrefix ? (scopePrefix.trim() + ' ') : '';
    return s + '.gl-pdf-thermal,' + s + '.gl-pdf-thermal *,' + s + '.pdf-thermal-estimate-80,' + s + '.pdf-thermal-estimate-80 *,' + s + '.pdf-thermal-estimate-58,' + s + '.pdf-thermal-estimate-58 *{font-family:Consolas,"Lucida Console",ui-monospace,SFMono-Regular,Menlo,monospace!important;font-variant-numeric:tabular-nums!important;font-weight:' + wt + '!important;color:#000!important;-webkit-text-fill-color:#000!important;-webkit-text-stroke:' + stroke + ' #000!important;text-shadow:none!important}'
      + s + '.gl-pdf-thermal,' + s + '.pdf-thermal-estimate-80,' + s + '.pdf-thermal-estimate-58{padding:10px 11px!important;border:0!important;box-shadow:none!important;background:#ffffff!important}'
      + s + '.thermal-row,' + s + '.thermal-item-main{gap:4px!important;align-items:baseline!important}'
      + s + '.thermal-row .thermal-right,' + s + '.thermal-item-main .thermal-right,' + s + '.thermal-item-amt-bottom .thermal-right{white-space:nowrap!important;flex-shrink:0!important}'
      + s + '.thermal-divider.is-single{border-top:1.3px dashed #000!important;height:0!important;margin:4px 0!important}'
      + s + '.thermal-divider.is-double{border-top:3.2px double #000!important;height:0!important;margin:5px 0!important}'
      + s + '.thermal-items-head{border-bottom:1.3px solid #000!important}'
      + (window.glBuildEst80PresetCss ? window.glBuildEst80PresetCss(estPresetId, is58, scopePrefix) : '');
  }
  return (bd && typeof bd === 'object' && typeof glBuildBillFormatCssString === 'function') ? glBuildBillFormatCssString(bd, false) : '';
}

function pdfPaperPx(template, isEstimate = false){
  const isFullLayoutEst = isEstimate && template && Object.prototype.hasOwnProperty.call(PDF_LAYOUTS, template) && !String(template).startsWith('thermal');
  if((isEstimate && !isFullLayoutEst) || template==='thermal-estimate-80' || template==='thermal-estimate-grid-80'){
    return String(template||'').includes('58') ? 264 : 356;
  }
  if(template==='thermal-80')return 270;
  if(template==='thermal-58'||template==='thermal-estimate-58')return 264;
  if(template==='detailed'||template==='south-a4-ledger'||template==='compact-estimate-a5l'||template==='compact-a5-l'||template==='south-a5-wide')return (template.startsWith('compact')||template==='south-a5-wide')?794:1060;
  if(template==='compact-a5-p'||template==='compact-estimate-a5'||template==='south-a5-royal'||template==='south-a5-express'||template==='south-a5-minimal')return 559;
  return 794;
}

function pdfPreviewSrcdoc(model,config,layoutId){
  const isEst = model?.kind==='estimate' || String(model?.title||'').includes('ESTIMATION') || String(model?.title||'').includes('QUOTATION');
  const pw=pdfPaperPx(layoutId, isEst);
  const frameFmtCss=pdfBuildFrameFormatCss(config,layoutId,isEst,'#glFitWrap');
  return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
    +'<style>html,body{margin:0;padding:0;background:#e8ecea;overflow-x:hidden}body{padding:10px;box-sizing:border-box}'
    +'#glFitOuter{margin:0 auto;overflow:hidden}'
    +'#glFitWrap{width:'+pw+'px;max-width:none;transform-origin:top left}'
    +'#glFitWrap>.gl-pdf{width:100%!important;max-width:100%!important;margin:0!important;box-sizing:border-box}'
    +'@media print{html,body{background:#fff!important;padding:0!important;margin:0!important;overflow:visible!important}#glFitOuter,#glFitWrap{width:100%!important;transform:none!important;margin:0!important;padding:0!important}}'
    +PDF_DOCUMENT_CSS+frameFmtCss+'</style></head><body><div id="glFitOuter"><div id="glFitWrap">'+pdfDocument(model,config,layoutId)+'</div></div>'
    +'<script>function fit(){var o=document.getElementById("glFitOuter"),w=document.getElementById("glFitWrap");if(!o||!w)return;w.style.transform="";var avail=Math.max(220,document.documentElement.clientWidth-20);var s=Math.min(1,avail/'+pw+');o.style.width=Math.floor('+pw+'*s)+"px";o.style.height=Math.ceil(w.scrollHeight*s)+"px";w.style.transform=s<1?"scale("+s+")":"";}window.addEventListener("load",function(){fit();setTimeout(fit,80);});window.addEventListener("resize",fit);fit();<\/script>'
    +'</body></html>';
}

function pdfRenderDocumentModal(){
  const state = pdfActiveDocPreview;
  if(!state) return;
  const { model, mode, template, config } = state;
  const isEstimate = model.kind==='estimate' || String(model.title||'').includes('ESTIMATION') || String(model.title||'').includes('QUOTATION');
  const layouts = isEstimate ? PDF_ESTIMATE_LAYOUTS : PDF_LAYOUTS;
  const chosen = layouts[template] ? template : (isEstimate ? 'thermal-estimate-80' : 'classic');
  state.template = chosen;
  const missingGstin = !!(model.retail && !isEstimate && model.taxEnabled && !/^[A-Za-z0-9]{15}$/.test(config.gstNumber));

  document.getElementById('pdfTemplatePreview')?.remove();
  document.getElementById('pdfDocumentPreview')?.remove();
  const modal=document.createElement('div');
  modal.id='pdfDocumentPreview';
  modal.className='retail-modal-backdrop pdf-preview-overlay';
  modal.addEventListener('click',e=>{if(e.target===modal){modal.remove();pdfActiveDocPreview=null;}});

  const pillHtml = Object.entries(layouts).map(([id,item])=>{
    const shortName = id==='detailed' ? 'A4 Detailed' : item.name.replace(' Branded','').replace(' Bill ',' ').replace(' Quote ',' ').replace('Slip ','').replace(' Portrait',' P').replace(' Landscape',' L').replace('Receipt ','').replace('Estimate ','');
    return '<button type="button" class="pdf-preview-pill '+(id===chosen?'active':'')+'" data-pdf-layout="'+esc(id)+'" onclick="pdfSwitchDocumentPreview(\''+esc(id)+'\')">'+esc(shortName)+'</button>';
  }).join('');

  modal.innerHTML='<section class="retail-modal pdf-preview-modal" role="dialog" aria-modal="true" aria-label="PDF document preview">'
    +'<div class="retail-modal-head">'
    +'<div><h2>'+esc(model.title||'DOCUMENT PDF')+' · <span id="pdfPreviewLayoutTitle">'+esc(layouts[chosen]?.name||chosen)+'</span></h2>'
    +'<p>'+esc((model.reference||'Live view')+' · '+(model.entityName||'')+(model.chit?.passbook?' · Chit '+model.chit.passbook:''))+'</p></div>'
    +'<div class="pdf-preview-head-actions">'
    +'<button type="button" class="primary" onclick="pdfPrintPreviewActive()">Print / Save PDF</button>'
    +'<button type="button" onclick="if(pdfActiveDocPreview)pdfShareOrDownload(pdfActiveDocPreview.model,pdfActiveDocPreview.mode,pdfActiveDocPreview.template,\'\',String(pdfActiveDocPreview.model.reference||\'Document\').replace(/[^A-Za-z0-9_-]+/g,\'-\')+\'.pdf\',{downloadOnly:true})">Download PDF</button>'
    +'<button type="button" onclick="document.getElementById(\'pdfDocumentPreview\')?.remove()">Close</button>'
    +'</div></div>'
    +(missingGstin?'<div class="pdf-preview-warning">GST is enabled on this bill, but Shop GSTIN (15 chars) is not set in Retail PDF Settings — showing draft preview.</div>':'')
    +'<iframe title="Live PDF preview"></iframe>'
    +'</section>';


  document.body.append(modal);
  const frame=modal.querySelector('iframe');
  if(frame){
    frame.srcdoc=pdfPreviewSrcdoc(model,config,chosen);
  }
}

window.pdfSwitchDocumentPreview=function(layoutId){
  if(!pdfActiveDocPreview)return;
  const { model, config } = pdfActiveDocPreview;
  const isEstimate = model.kind==='estimate' || String(model.title||'').includes('ESTIMATION') || String(model.title||'').includes('QUOTATION');
  const layouts = isEstimate ? PDF_ESTIMATE_LAYOUTS : PDF_LAYOUTS;
  if(!layouts[layoutId])return;
  pdfActiveDocPreview.template = layoutId;
  const modal=document.getElementById('pdfDocumentPreview');
  if(!modal)return pdfRenderDocumentModal();
  const titleEl=modal.querySelector('#pdfPreviewLayoutTitle');
  if(titleEl)titleEl.textContent=layouts[layoutId].name||layoutId;
  modal.querySelectorAll('.pdf-preview-pill').forEach(btn=>btn.classList.toggle('active',btn.dataset.pdfLayout===layoutId));
  const frame=modal.querySelector('iframe');
  if(frame){
    frame.srcdoc=pdfPreviewSrcdoc(model,config,layoutId);
  }
};

window.pdfPrintPreviewActive=function(){
  if(!pdfActiveDocPreview)return;
  const { model, mode, template } = pdfActiveDocPreview;
  const isDraft = !!(model.sample || String(model.reference||'').startsWith('DRAFT'));
  pdfTriggerPrint(model, mode, template, isDraft);
};

async function pdfPrintModel(model,mode,forcedTemplate=null,options={}){
  const c=pdfConfig(mode);
  const isEstimate = model.kind==='estimate' || String(model.title||'').includes('ESTIMATION') || String(model.title||'').includes('QUOTATION');
  const isChit=String(model.title||'').toUpperCase().includes('CHIT');
  const savedSalesTpl = (c.billDesign && c.billDesign.docType !== 'estimate' && c.billDesign.paperFormat && PDF_LAYOUTS[c.billDesign.paperFormat]) ? c.billDesign.paperFormat : (c.template || 'classic');
  const rawTpl = forcedTemplate || (isChit?(c.chitTemplate||'compact-a5-p'):(isEstimate?(c.estimateTemplate||'thermal-estimate-80'):savedSalesTpl));
  const template = isEstimate ? (String(rawTpl).includes('58') ? 'thermal-estimate-58' : 'thermal-estimate-80') : rawTpl;
  // Only explicit directPrint / preview:false triggers immediate print; all View PDF / Eye Icon buttons open the live Model View modal!
  if(options?.directPrint===true || options?.preview===false){
    await pdfLoadProfile();
    return pdfTriggerPrint(model, mode, template, false, options);
  }
  await pdfLoadProfile();
  pdfActiveDocPreview = { model, mode, template, config: pdfConfig(mode) };
  pdfRenderDocumentModal();
}

window.printCustomerSaleBill=function(forcedTemplate=null){
  const form=document.getElementById('customerSaleForm');if(!form||form.elements.accountType.value!=='customer')return say('Open a customer bill first.');if(!form.reportValidity())return;
  const gst=pdfGSTInputs(form);if(gst.gstEnabled&&(gst.gstRate<=0||gst.gstRate>100))return say('Enter a valid GST percentage, or switch it off.');
  const model=pdfBillModel(form,true),t=pdfRetailTotals(form);if(t.discount>t.subtotal)return say('Discount exceeds the new sale value.');
  const exchange=(model.exchange||[]).reduce((s,x)=>s+x.amount,0);if(n(form.elements.collectedAmount.value)>Math.max(0,pdfRound(t.final-exchange)))return say('Collected amount exceeds the bill balance.');
  for(const item of model.exchange)if(!item.product||item.weight<=0||item.testingPurity<1||item.testingPurity>100||item.rate<=0)return say('Complete each old gold exchange item.');
  pdfPrintModel(model,'retail',forcedTemplate,{preview:true});
};

window.printWholesaleSaleBill=function(){
  const form=document.getElementById('customerSaleForm');if(!form||form.elements.accountType.value!=='party')return say('Open a party sale first.');if(!form.reportValidity())return;
  pdfPrintModel(pdfBillModel(form,false),'wholesale');
};

const pdfPreviousPicker=window.toggleBillTemplatePicker;
window.toggleBillTemplatePicker=function(force){if(force===false)return pdfPreviousPicker(false);return printCustomerSaleBill();};
const pdfPreviousHeader=window.header;
window.header=function(sub,buttons=''){if(page==='Sales Entry'&&moduleAccountType()==='party')buttons+='<button type="button" onclick="printWholesaleSaleBill()">View bill PDF</button>';return pdfPreviousHeader(sub,buttons);};
window.viewLedgerPdf=function(type){const mode=type==='customer'?'retail':'wholesale',model=pdfLedgerModel(type,pdfConfig(mode).template);if(!model)return say('Select an account to view its ledger PDF.');pdfPrintModel(model,mode);};

function pdfSampleModel(mode,kind,template){
  const retail=mode==='retail';
  if(kind==='estimate'&&template==='thermal-estimate-grid-80')return {
    sample:true,kind:'estimate',retail:true,title:'ESTIMATE',entityLabel:'Customer',entityName:'Meena',entityDetails:'9000000000',reference:'EST-1082',date:'15/11/2026',
    invoiceItems:[
      {product:'Gold Chain',metalType:'Gold',purityValue:22,purity:'22K/916',huid:'ABC123',pieces:1,grossWeight:4.2,lessWeight:.2,netWeight:4,stoneWeight:.2,stoneAmount:0,rate:7000,wastage:5,wastageAmount:1400,makingTotal:800,hallmarkCharge:45,subtotal:30245},
      {product:'Silver Anklet',metalType:'Silver',purityValue:92.5,purity:'925',pieces:2,grossWeight:10.5,lessWeight:.5,netWeight:10,stoneWeight:.5,stoneAmount:0,rate:80,wastage:0,wastageAmount:0,makingTotal:100,hallmarkCharge:45,subtotal:945}
    ],exchange:[{type:'Old Gold',product:'Old Gold',remarks:'Bangle',grossWeight:2,lessWeight:0,netWeight:2,weight:2,testingPurity:75,rate:2500,amount:5000}],
    totals:[['Old exchange (Old Gold)','− ₹ 5,000.00'],['Items total','₹ 31,190.00'],['GST 3%','₹ 935.70'],['Purchase value','₹ 32,125.70'],['Discount','− ₹ 125.70'],['NET ESTIMATE PAYABLE','₹ 27,000.00',true],['Collected · Cash','− ₹ 28,000.00'],['Excess returned · Cash','₹ 1,000.00'],['✓ Balance settled','₹ 0.00',true]]
  };
  if(kind==='ledger')return {
    sample:true,kind:'ledger',retail,title:retail?'CUSTOMER LEDGER':'PARTY LEDGER',entityLabel:retail?'Customer':'Party',entityName:retail?'Sample Customer':'Sample Party',reference:'Sample report',date:'All dates',
    heads:retail?['Date','Jewellery / receipt','Purchase ₹','Old gold ₹','Paid ₹','Balance ₹']:['Date','Product','Gold debit g','Gold credit g','Cash paid ₹','Hallmark ₹','Gold balance g','Amount balance ₹'],
    rows:retail?[['06/11/2026','Gold ring','₹ 60,000.00','₹ 10,000.00','—','₹ 50,000.00'],['06/11/2026','Cash receipt','—','—','₹ 45,000.00','₹ 5,000.00']]:[['06/11/2026','Bangle','97.500','—','—','₹ 200.00','97.500','₹ 200.00'],['06/11/2026','Metal payment','—','50.000','—','—','47.500','₹ 200.00']],
    totals:retail?[['Opening balance','₹ 0.00'],['Closing balance','₹ 5,000.00',true]]:[['Opening gold','0.000 g'],['Closing gold','47.500 g',true],['Closing hallmark amount','₹ 200.00',true]]
  };

  const isEstimate = kind==='estimate';
  const item1 = retail?{product:'Gold Necklace (22K 916)',huid:'HD8891',weight:16.500,grossWeight:16.500,lessWeight:0.300,netWeight:16.200,purity:22,pieces:1,wastage:6,rate:7250,gold:117450,wastageAmount:7047,makingRate:450,makingTotal:7290,subtotal:131787,hsn:'7113'}:{product:'Gold bangle',weight:100,purity:92,wastage:5.5,pieces:2,pure:97.5,hallmarkType:'HUID',hallmarkRate:100,hallmark:200};
  const item2 = retail?{product:'Diamond Stud Earrings',huid:'DM1042',weight:4.200,grossWeight:4.200,lessWeight:0.150,netWeight:4.050,purity:18,pieces:1,wastage:4,rate:6100,gold:24705,wastageAmount:988,makingRate:600,makingTotal:2430,subtotal:28123,hsn:'7113'}:null;
  const items = [item1, item2].filter(Boolean);

  const exchange = retail?[{type:'Old Gold',product:'Old Gold',remarks:'Chain',weight:5.200,grossWeight:5.400,lessWeight:0.200,netWeight:5.200,testingPurity:91.6,rate:6900,amount:35880}]:[];

  const totals = retail ? [
    ['Old exchange (Old Gold)', '− ₹ 35,880.00'],
    ['Items total', '₹ 1,59,910.00'],
    ['GST 3%', '₹ 4,797.30'],
    ['Purchase value', '₹ 1,64,707.30'],
    ['Discount', '− ₹ 1,910.00'],
    [isEstimate ? 'NET ESTIMATE PAYABLE' : 'NET PAYABLE', '₹ 1,26,917.30', true],
    ['Collected · Cash', '− ₹ 1,27,000.00'],
    ['Excess returned · Cash', '₹ 82.70'],
    ['✓ Balance settled', '₹ 0.00', true]
  ] : [
    ['Gross gold', '100.000 g'],
    ['Payable pure gold', '97.500 g', true],
    ['Hallmark amount due', '₹ 200.00', true]
  ];

  return {
    sample: true,
    kind: isEstimate ? 'estimate' : 'bill',
    retail,
    title: isEstimate ? 'ESTIMATION / QUOTATION' : (retail ? 'JEWELLERY TAX INVOICE' : 'WHOLESALE PARTY SALES BILL'),
    entityLabel: retail ? 'Customer' : 'Party',
    entityName: 'Smt. Priya Sundaram',
    customerPhone: '9842100000',
    entityDetails: '12 South Car Street, Madurai · 9842100000',
    reference: isEstimate ? 'EST-2026-0042' : 'BILL-2026-0189',
    date: '12/11/2026 05:30 PM',
    validUntil: isEstimate ? '12/11/2026 (Valid for today only)' : '',
    item: item1,
    invoiceItems: items,
    exchange: exchange,
    totals: totals
  };
}

window.previewPdfTemplate=async function(template=null,kind='bill'){
  const isRepair = kind==='repair';
  if(isRepair && typeof window.rcoRepairReceiptModel!=='function') return say('Repair preview is unavailable. Reload Goldleaf and try again.');
  if(!isRepair) await pdfLoadProfile();
  const c=pdfReadSettingsForm(), isEstimate=kind==='estimate';
  const chosen = isRepair ? 'classic' : template || (isEstimate ? c.estimateTemplate : c.template);
  const model=isRepair ? {...window.rcoRepairReceiptModel({
    repairNo:'SAMPLE-001', customerName:'Sample Customer', date:'2026-12-01', dueDate:'2026-12-03',
    deliveryDate:'2026-12-05', contactPerson:'Repair Desk', remarks:'Check clasp before delivery.',
    serviceCharge:800, addedMetalCharge:200, addedWt:0.5, totalCharge:1000, advancePaid:650, balance:350,
    items:[{item:'Gold ring',serviceType:'Resizing',grossWt:4.25,pieces:1,serviceCharge:550,itemRemarks:'Resize to 16'},
      {item:'Silver chain',metal:'Silver',serviceType:'Polishing',grossWt:7.34,pieces:1,serviceCharge:250,addedWt:0.5,addedMetalCharge:200}],
    receipts:[{type:'Cash',amount:400},{type:'UPI',amount:250,reference:'SAMPLE-UPI-001'}]
  },c.repairReceiptFields),sample:true} : pdfSampleModel(pdfMode(),kind,chosen);

  if(kind==='bill'&&c.gst?.enabled){
    const gst=pdfRound(158000*n(c.gst.rate)/100),cgst=pdfRound(gst/2);
    const taxRows=c.gst.mode==='igst'?[['IGST '+c.gst.rate+'%',pdfMoney(gst)]]:[['CGST '+c.gst.rate/2+'%',pdfMoney(cgst)],['SGST '+c.gst.rate/2+'%',pdfMoney(pdfRound(gst-cgst))]];
    model.totals.splice(5,0,...taxRows,['New sale including GST',pdfMoney(158000+gst)]);
    model.totals[model.totals.length-1]=['Balance due',pdfMoney(122120+gst),true];
  }

  document.getElementById('pdfTemplatePreview')?.remove();
  const modal=document.createElement('div');
  modal.id='pdfTemplatePreview';
  modal.className='retail-modal-backdrop pdf-preview-overlay';
  const templateName = PDF_LAYOUTS[chosen]?.name || PDF_ESTIMATE_LAYOUTS[chosen]?.name || chosen;
  
  modal.innerHTML='<section class="retail-modal pdf-preview-modal" role="dialog" aria-modal="true" aria-label="PDF template preview">'
    +'<div class="retail-modal-head">'
    +'<div><h2>'+esc(templateName)+' · '+(isRepair?'Repair Receipt Preview':isEstimate?'Estimation Preview':kind==='bill'?'Bill Preview':'Ledger Preview')+'</h2><p>Interactive sample preview · your shop details and live items render when printing.</p></div>'
    +'<button type="button" onclick="document.getElementById(\'pdfTemplatePreview\').remove()">Close</button>'
    +'</div>'
    +'<div class="row" style="display:flex;gap:8px;padding:8px 12px;background:#f6f8f7;border-radius:8px;margin-bottom:8px">'
    +'<button type="button" class="'+(!isEstimate&&kind==='bill'?'primary':'')+'" onclick="previewPdfTemplate(\''+c.template+'\',\'bill\')">Sample Bill</button>'
    +(pdfMode()==='retail'?'<button type="button" class="'+(isEstimate?'primary':'')+'" onclick="previewPdfTemplate(\''+c.estimateTemplate+'\',\'estimate\')">Sample Estimation</button>':'')
    +'<button type="button" class="'+(kind==='ledger'?'primary':'')+'" onclick="previewPdfTemplate(\''+c.template+'\',\'ledger\')">Sample Ledger</button>'
    +'</div>'
    +'<iframe title="PDF sample preview"></iframe>'
    +'</section>';

  document.body.append(modal);
  const sampleFmtCss = pdfBuildFrameFormatCss(c, chosen, isEstimate, 'body');
  modal.querySelector('iframe').srcdoc='<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;padding:18px;background:#f0f2f1;display:flex;justify-content:center;align-items:flex-start}'+PDF_DOCUMENT_CSS+sampleFmtCss+'body .gl-pdf.pdf-thermal-estimate-80{width:356px!important;max-width:100%!important;padding:10px 11px!important;border-radius:10px!important;box-shadow:0 6px 20px rgba(0,0,0,.12)!important}body .gl-pdf.pdf-thermal-estimate-58{width:264px!important;max-width:100%!important;padding:10px!important;border-radius:10px!important;box-shadow:0 6px 20px rgba(0,0,0,.12)!important}</style></head><body>'+pdfDocument(model,c,chosen)+'</body></html>';
};

const PDF_DOCUMENT_CSS=`
.gl-pdf{font:11px/1.45 Arial,Helvetica,sans-serif;color:#202624;background:#fff;overflow-wrap:normal;box-shadow:0 3px 12px rgba(0,0,0,.08);margin:0 auto;width:100%;max-width:960px;padding:20px}
.gl-pdf *{box-sizing:border-box}
.pdf-brand{padding:16px 14px;border-bottom:2px solid #aa864b;margin-bottom:12px}
.pdf-brand h1{margin:0 0 6px;font:700 24px/1.2 Georgia,serif;color:#18201b;letter-spacing:.3px}
.pdf-brand p{margin:3px 0;white-space:pre-line;font-size:10px;color:#46524b}
.pdf-brand.center{text-align:center!important}
.pdf-brand.left{text-align:left!important}
.pdf-document-title{text-align:center;letter-spacing:1.8px;font-size:12px;font-weight:800;margin:14px 0;text-transform:uppercase;color:#2c3b33}
.pdf-meta{display:grid;grid-template-columns:1.3fr 1fr;gap:14px;border-bottom:1px solid #bbb;padding-bottom:12px;margin-bottom:16px}
.pdf-meta>div:last-child{text-align:right}
.pdf-meta p{margin:4px 0;font-size:10px;color:#444}
.pdf-expiry-tag{color:#b33e28;font-weight:750;background:#fdeeed;display:inline-block;padding:2px 6px;border-radius:4px;margin-top:4px!important}

.gl-pdf table,.gl-pdf-table{display:table!important;width:100%!important;min-width:0!important;border-collapse:collapse!important;table-layout:auto!important;margin:10px 0}
.gl-pdf thead{display:table-header-group!important;position:static!important;width:auto!important;height:auto!important;clip:auto!important;overflow:visible!important}
.gl-pdf tbody{display:table-row-group!important}
.gl-pdf tr{display:table-row!important;break-inside:avoid;page-break-inside:avoid;box-shadow:none!important;padding:0!important}
.gl-pdf th,.gl-pdf td{display:table-cell!important;border:1px solid #bbb!important;padding:5px 4px!important;text-align:left!important;vertical-align:middle;font-size:8.5px;line-height:1.3;white-space:nowrap!important;overflow-wrap:normal!important;word-break:normal!important}
.gl-pdf td:before{display:none!important}
.gl-pdf th{background:#f2ede3!important;color:#242820!important;font-size:8px;font-weight:700;letter-spacing:.1px;text-transform:none;white-space:pre-line!important;overflow-wrap:break-word!important;word-break:normal!important;line-height:1.2;vertical-align:bottom!important}
.pdf-section-title{font-size:11px;font-weight:750;margin:16px 0 6px;color:#1e2d25;border-bottom:1px solid #ccc;padding-bottom:4px}

.gl-pdf .pdf-totals{margin:18px 0 0 auto;width:58%!important;min-width:270px!important}
.pdf-totals th{background:#fff!important;font-size:10px;font-weight:600}
.pdf-totals td{text-align:right!important;font-weight:700;font-size:11px}
.pdf-totals .pdf-highlight th,.pdf-totals .pdf-highlight td{background:#f2e4bf!important;border:2px solid #a47e38!important;font-size:12px;color:#171d19!important}

.pdf-bank-section{display:flex;justify-content:space-between;align-items:center;margin-top:16px;padding:12px;background:#faf8f5;border:1px dashed #c2aa80;border-radius:8px;break-inside:avoid}
.pdf-bank-details b{font-size:10px;color:#1b2e25;display:block;margin-bottom:4px}
.pdf-bank-details p{margin:2px 0;font-size:9.5px;color:#333}
.pdf-bank-qr{text-align:center;padding-left:12px}
.pdf-bank-qr img{display:block;margin:0 auto 4px;border:1px solid #ddd;padding:3px;background:#fff}
.pdf-bank-qr small{font-size:8px;font-weight:700;color:#2a503e}

.pdf-signatures{display:flex;justify-content:space-between;margin-top:32px;font-size:10px;break-inside:avoid;padding-top:12px}
.gl-pdf footer{margin-top:20px;border-top:1px solid #aaa;padding-top:10px;font-size:9px;white-space:pre-line;text-align:center;color:#666}

/* Classic Style */
.pdf-classic .pdf-brand{text-align:center;border:2px solid #a78950;background:#fffdf7}

/* Compact A5 Styles */
.pdf-compact-a5-p,.pdf-compact-a5-l,.pdf-compact-estimate-a5,.pdf-compact-estimate-a5l{font-size:10px;max-width:620px;padding:16px}
.pdf-compact-a5-p .pdf-brand,.pdf-compact-estimate-a5 .pdf-brand{padding:8px 0;margin-bottom:6px}
.pdf-compact-a5-p .pdf-brand h1,.pdf-compact-estimate-a5 .pdf-brand h1{font-size:18px}
.pdf-compact-a5-p .pdf-meta,.pdf-compact-estimate-a5 .pdf-meta{gap:8px;margin-bottom:8px}
.pdf-compact-a5-p th,.pdf-compact-a5-p td,.pdf-compact-estimate-a5 th,.pdf-compact-estimate-a5 td{padding:4px!important;font-size:8px}
.pdf-compact-a5-p .pdf-totals,.pdf-compact-estimate-a5 .pdf-totals{width:75%!important}

/* Detailed Landscape Styles */
.pdf-detailed,.pdf-detailed-estimate{max-width:1050px}
.pdf-detailed th,.pdf-detailed td,.pdf-detailed-estimate th,.pdf-detailed-estimate td{font-size:8px;padding:5px!important}
.pdf-detailed th{background:#e4eaf0!important}
.pdf-detailed .pdf-brand{border-bottom-color:#405d78}

/* Modern Branded Styles */
.pdf-modern .pdf-brand{background:#213b34;color:#fff;border-bottom:4px solid #bfa16c;padding:18px;border-radius:6px 6px 0 0}
.pdf-modern .pdf-brand h1{color:#fff}
.pdf-modern .pdf-brand p{color:#d5dfda}
.pdf-modern th{background:#213b34!important;color:#fff!important}
.pdf-modern tbody tr:nth-child(even) td{background:#f3f6f4}
.pdf-modern .pdf-highlight td,.pdf-modern .pdf-highlight th{background:#213b34!important;color:#fff!important}
.pdf-modern .pdf-totals th{color:#213b34!important;background:#fff!important}

/* Thermal POS Receipts (80mm & 58mm) */
.gl-pdf-thermal{background:#fff;padding:2mm 2.5mm;font-family:"Courier New",Courier,monospace;line-height:1.28;box-shadow:0 1px 6px rgba(0,0,0,.15);border:1.5px solid #000;color:#000;box-sizing:border-box}
.pdf-thermal-80{max-width:72mm;font-size:11px;font-weight:600;color:#000;margin:0}
.pdf-thermal-58{max-width:48mm;font-size:9.5px;font-weight:600;color:#000;padding:1.5mm 2mm;margin:0 auto}
.thermal-center{text-align:center}
.thermal-right{text-align:right}
.thermal-bold{font-weight:800;color:#000}
.thermal-title{font-size:15px;font-weight:800;letter-spacing:.3px;margin-bottom:2px;color:#000}
.thermal-addr{font-size:9.5px;font-weight:600;margin-bottom:3px;color:#000}
.thermal-doc-title{font-size:16.5px;margin:0 0 4px 0;font-weight:600!important;letter-spacing:.6px;color:#000}
.thermal-divider{overflow:hidden;white-space:nowrap;margin:4px 0;font-family:Consolas,ui-monospace,monospace;letter-spacing:-1px;color:#000;font-weight:600}
.thermal-divider.is-single{width:100%;height:0;font-size:0;line-height:0;border-top:1.4px dashed #000;margin:4px 0}
.thermal-divider.is-double{width:100%;height:0;font-size:0;line-height:0;border-top:3.8px double #000;margin:5px 0}
.thermal-item-cols{display:flex!important;flex-direction:row!important;justify-content:space-between!important;align-items:flex-start!important;gap:0!important;width:100%!important;box-sizing:border-box;margin-top:4px;padding:4px 0;border-top:1.4px dashed #000;border-bottom:1.4px dashed #000}
.thermal-col{flex:0 0 auto!important;display:flex;flex-direction:column;align-items:center;text-align:center;min-width:0;overflow:visible}
.thermal-item-cols .thermal-col:first-child{align-items:flex-start!important;text-align:left!important}
.thermal-item-cols .thermal-col:last-child{align-items:flex-end!important;text-align:right!important}
.thermal-col-lbl{font-size:16px!important;text-transform:uppercase;line-height:1.25;font-weight:600!important;letter-spacing:-0.85px;white-space:nowrap;color:#000!important}
.thermal-col-val{font-size:16px!important;line-height:1.25;white-space:nowrap;font-weight:600!important;letter-spacing:-0.85px;color:#000!important}
.thermal-col-sub{font-size:13.5px!important;line-height:1.15;white-space:nowrap;font-weight:600!important;letter-spacing:-0.7px;color:#000!important}
.thermal-item-amt-bottom{display:flex;justify-content:space-between;align-items:baseline;width:100%;padding:3px 0;font-size:17px!important;font-weight:600!important;color:#000!important}
.thermal-item-amt-bottom .thermal-right,.thermal-row .thermal-right,.thermal-item-main .thermal-right{font-size:17.5px!important;white-space:nowrap!important;flex-shrink:0!important}
.thermal-rate-row,.thermal-rate-row span,.thermal-rate-row .thermal-right{font-size:15.5px!important;white-space:nowrap!important;gap:4px}
.thermal-row{display:flex;justify-content:space-between;align-items:baseline;gap:4px;margin:2px 0;color:#000;font-weight:600}
.thermal-items-head{display:flex;justify-content:space-between;font-weight:600;margin:4px 0 2px;border-bottom:1.5px solid #000;padding-bottom:2px;color:#000}
.thermal-item-entry{margin:4px 0;color:#000}
.thermal-item-main{display:flex;justify-content:space-between;align-items:baseline;gap:4px;font-weight:600;color:#000}
.thermal-item-meta{font-size:12px;font-weight:600;color:#000;margin-top:2px;line-height:1.25}
.thermal-total-highlight{font-size:17px;font-weight:600;border-top:1.5px solid #000;border-bottom:1.5px solid #000;padding:4px 0;margin:4px 0;color:#000}
.thermal-qr{margin:8px 0}
.thermal-qr img{display:block;margin:0 auto 2px;background:#fff;padding:2px}
.thermal-qr div{font-size:8.5px;font-weight:bold;color:#000}
.thermal-footer-text{font-size:12px;font-weight:600;margin-top:6px;line-height:1.28;color:#000}
.pdf-thermal-estimate-grid-80{width:72mm;max-width:72mm;box-sizing:border-box;border:0!important;box-shadow:none!important;padding:0;font-family:Consolas,"Lucida Console",ui-monospace,SFMono-Regular,Menlo,monospace!important;font-variant-numeric:tabular-nums;font-size:16.5px;line-height:1.29;margin:0;color:#000!important;font-weight:600!important;background:#fff!important;overflow:hidden;text-rendering:geometricPrecision}
.pdf-thermal-estimate-80,.pdf-thermal-estimate-58{border:0!important;box-shadow:none!important;background:#fff!important}
.pdf-thermal-estimate-80 .pdf-thermal-80{width:100%!important;max-width:100%!important;padding:0!important;margin:0!important;font-size:16.5px!important;line-height:1.29!important}
.gl-pdf-thermal,.gl-pdf-thermal *,.pdf-thermal-estimate-grid-80 *,.pdf-thermal-estimate-80,.pdf-thermal-estimate-80 *,.pdf-thermal-estimate-58,.pdf-thermal-estimate-58 *,.gl-pdf.pdf-estimate,.gl-pdf.pdf-estimate *{font-family:Consolas,"Lucida Console",ui-monospace,SFMono-Regular,Menlo,monospace!important;font-variant-numeric:tabular-nums!important;color:#000!important;-webkit-text-fill-color:#000!important;font-weight:600!important;-webkit-text-stroke:0.25px #000!important;text-shadow:none!important;-webkit-font-smoothing:antialiased;text-rendering:geometricPrecision;background:transparent}
.gl-pdf.pdf-estimate{background:#fff!important;font-size:12.5px!important;line-height:1.4!important;color:#000!important}
.gl-pdf.pdf-estimate .pdf-brand{border:0!important;border-bottom:1px solid #000!important;background:#fff!important;padding:8px 0!important;margin-bottom:8px!important}
.gl-pdf.pdf-estimate .pdf-brand h1{font-size:20px!important;color:#000!important}
.gl-pdf.pdf-estimate .pdf-brand p{font-size:11.5px!important;color:#000!important}
.gl-pdf.pdf-estimate .pdf-document-title{font-size:14px!important;letter-spacing:1.2px!important;margin:8px 0!important;color:#000!important}
.gl-pdf.pdf-estimate .pdf-meta{border:0!important;border-bottom:1px dashed #000!important;padding:0 0 8px!important;margin-bottom:8px!important;font-size:12px!important}
.gl-pdf.pdf-estimate .pdf-meta p{font-size:11.5px!important;color:#000!important}
.gl-pdf.pdf-estimate .pdf-expiry-tag{background:#fff!important;border:0!important;padding:0!important;color:#000!important}
.gl-pdf.pdf-estimate .pdf-bank-section{border:0!important;border-top:1px dashed #000!important;border-radius:0!important;background:#fff!important;padding:8px 0 0!important}
.gl-pdf.pdf-estimate footer{border-top:1px dashed #000!important;color:#000!important;font-size:11px!important}
.est-plain-body{width:100%;color:#000}
.est-plain-head{display:flex;justify-content:space-between;align-items:baseline;border-top:1px solid #000;border-bottom:1px solid #000;padding:5px 0;margin-bottom:4px;font-size:12px;letter-spacing:.4px}
.est-plain-item{padding:6px 0;border-bottom:1px dashed #000;break-inside:avoid;page-break-inside:avoid}
.est-plain-item-top{display:flex;justify-content:space-between;align-items:baseline;gap:12px;font-size:13.5px}
.est-plain-item-top span:last-child{white-space:nowrap;text-align:right}
.est-plain-item-specs{margin-top:3px;font-size:11.5px;line-height:1.38}
.est-plain-section{margin-top:8px;padding:6px 0;border-bottom:1px dashed #000;break-inside:avoid}
.est-plain-sec-title{font-size:12px;letter-spacing:.4px;margin-bottom:4px;text-decoration:underline}
.est-plain-kv{display:flex;justify-content:space-between;align-items:baseline;gap:12px;padding:2.5px 0;font-size:12.5px}
.est-plain-kv span:last-child{white-space:nowrap;text-align:right}
.est-plain-totals{width:min(380px,100%);margin:10px 0 0 auto;break-inside:avoid}
.est-plain-highlight{border-top:1px solid #000;border-bottom:1px solid #000;padding:5px 0!important;margin-top:4px;font-size:14px!important}
.grid80-ticket{width:100%;max-width:100%;box-sizing:border-box;color:#000;overflow:hidden}
.grid80-top{min-height:22px;display:flex;align-items:baseline;justify-content:space-between;gap:6px;border-bottom:1px solid #000;padding-bottom:2px;margin-bottom:3px}
.grid80-top small{font-size:10.5px;color:#000;white-space:nowrap}
.grid80-top strong{font-size:15.5px;color:#000;letter-spacing:.6px;white-space:nowrap}
.grid80-rates{text-align:left;font-size:11px;color:#000;padding:2px 0}
.grid80-meta{border-top:1px dashed #000;border-bottom:1px dashed #000;padding:3px 0;margin-bottom:4px;font-size:11px;color:#000;white-space:normal;overflow-wrap:anywhere;line-height:1.35}
.grid80-plain-items{width:100%;margin:2px 0}
.grid80-plain-item{padding:4px 0;border-bottom:1px dashed #000;break-inside:avoid;page-break-inside:avoid}
.grid80-plain-head{display:flex;justify-content:space-between;align-items:baseline;gap:6px;font-size:13.5px;line-height:1.3;margin-bottom:2px}
.grid80-plain-head span:last-child{white-space:nowrap;font-size:11.5px}
.grid80-plain-row{display:flex;justify-content:space-between;align-items:baseline;gap:6px;padding:1px 1.5mm 1px 0;font-size:12.5px;line-height:1.32}
.grid80-plain-row span:last-child{white-space:nowrap;text-align:right;margin-left:auto}
.grid80-plain-sub{margin-top:2px;padding-top:2px;border-top:1px dotted #000;font-size:13.5px}
.grid80-product-total{display:flex;justify-content:space-between;align-items:baseline;gap:6px;width:100%;box-sizing:border-box;padding:4px 1.5mm 4px 0;font-size:13px;border-top:1px solid #000;border-bottom:1px solid #000;margin:4px 0;color:#000}
.grid80-product-total span:last-child{white-space:nowrap;text-align:right;margin-left:auto}
.grid80-sec-label{font-size:11.5px;color:#000;text-transform:uppercase;margin:5px 0 2px;padding:2px 0;border-bottom:1px dashed #000;letter-spacing:.3px}
.grid80-summary-row{display:flex;justify-content:space-between;align-items:baseline;gap:6px;width:100%;box-sizing:border-box;padding:2.5px 1.5mm 2.5px 0;font-size:12.5px;color:#000;line-height:1.32}
.grid80-summary-row span:first-child{min-width:0;overflow-wrap:anywhere}
.grid80-summary-row span:last-child{white-space:nowrap;text-align:right;margin-left:auto}
.grid80-summary-row.grid80-highlight{font-size:14px;color:#000;border-top:1px solid #000;border-bottom:1px solid #000;padding:4px 1.5mm 4px 0;margin-top:3px;background:#fff!important}
.grid80-exchange{font-size:11.5px;color:#000;margin:4px 0}
.grid80-exchange-row{display:flex;justify-content:space-between;align-items:baseline;gap:6px;padding:2px 1.5mm 2px 0}
.grid80-exchange-row span:last-child{white-space:nowrap;text-align:right;margin-left:auto}
.grid80-ticket footer{font-size:10.5px;color:#000;text-align:center;margin-top:5px;padding-top:4px;border-top:1px dashed #000;line-height:1.3}

.pdf-sample{font-size:10px;text-align:center;color:#9b382c;border:1px dashed #ba7b72;padding:6px;margin-bottom:10px;background:#fff7f6}
.pdf-ledger th,.pdf-ledger td{font-size:8px}
.pdf-ledger .pdf-totals{width:65%!important}
.pdf-chit-section{margin:12px 0 8px;padding:10px 12px;border:1.5px solid #2e6b4e;border-radius:6px;background:#f7fcf9;break-inside:avoid;page-break-inside:avoid}
.pdf-chit-head{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:6px;border-bottom:1px solid #cde4d6;padding-bottom:6px;margin-bottom:8px}
.pdf-chit-head b{font-size:10.5px;color:#14532d;letter-spacing:.3px;text-transform:uppercase}
.pdf-chit-head span{font-size:9px;color:#334155;font-weight:600}
.pdf-chit-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-bottom:8px}
.pdf-chit-kpi{background:#fff;border:1px solid #d5e8dc;border-radius:4px;padding:5px 7px}
.pdf-chit-kpi small{display:block;font-size:7.5px;color:#475569;text-transform:uppercase;letter-spacing:.2px}
.pdf-chit-kpi strong{display:block;font-size:9.5px;color:#111827;margin-top:1px}
.pdf-chit-section table{margin:6px 0 2px!important}
.pdf-chit-section th{background:#e4f2ea!important;color:#134e2a!important;font-size:8px}
.pdf-chit-subtable th,.pdf-chit-subtable td{font-size:7.5px!important;padding:4px!important}
.pdf-chit-pos{color:#15803d;font-weight:700}
.pdf-chit-neg{color:#b45309;font-weight:700}
.pdf-chit-highlight th,.pdf-chit-highlight td{background:#e6f6ec!important;border-color:#2e6b4e!important;font-weight:700!important;color:#14532d!important}
.pdf-compact-a5-p .pdf-chit-kpis,.pdf-compact-estimate-a5 .pdf-chit-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}

@media print{
  #goldleafPdfRoot,.gl-pdf{height:auto!important;min-height:0!important;break-after:avoid!important;page-break-after:avoid!important}
  .gl-pdf:not(.gl-pdf-thermal){box-shadow:none!important;margin:0 auto!important;padding:0!important;width:100%!important;max-width:100%!important;print-color-adjust:exact;-webkit-print-color-adjust:exact}
  .gl-pdf-thermal,.pdf-thermal-80,.pdf-thermal-58,.pdf-thermal-estimate-grid-80{margin:0!important;padding:0!important;break-after:avoid!important;page-break-after:avoid!important}
  .gl-pdf.pdf-estimate:not(.gl-pdf-thermal){font-size:12.5px!important;line-height:1.38!important}
  .pdf-estimate .pdf-brand{padding:5px 0!important;margin-bottom:5px!important}
  .pdf-estimate .pdf-brand h1{font-size:17px!important;margin:0!important}
  .pdf-estimate .pdf-brand p{margin:2px 0!important;font-size:11.5px!important}
  .gl-pdf:not(.pdf-modern),.gl-pdf:not(.pdf-modern) *:not(.pdf-sample){color:#000!important;-webkit-text-fill-color:#000!important;print-color-adjust:exact!important;-webkit-print-color-adjust:exact!important}
  .gl-pdf th,.gl-pdf td,.gl-pdf .pdf-meta,.gl-pdf .pdf-section-title,.gl-pdf footer{border-color:#000!important}
  .gl-pdf:not(.pdf-estimate):not(.pdf-modern) *{text-shadow:none!important;-webkit-text-stroke:0.28px #000}
  .gl-pdf.pdf-estimate,.gl-pdf.pdf-estimate *,.pdf-thermal-estimate-grid-80,.pdf-thermal-estimate-grid-80 *,.pdf-thermal-estimate-80,.pdf-thermal-estimate-80 *,.pdf-thermal-estimate-58,.pdf-thermal-estimate-58 *{-webkit-text-stroke:0.16px #000!important;font-weight:400!important;border-color:#000!important}
  .pdf-estimate .pdf-meta{gap:5px!important;margin:4px 0 6px!important;padding:5px!important}
  .pdf-estimate .pdf-section-title{margin:7px 0 3px!important;padding-bottom:2px!important;font-size:9px!important}
  .pdf-estimate th,.pdf-estimate td{padding:3px 4px!important;font-size:7.5px!important;line-height:1.2!important}
  .pdf-estimate .pdf-totals{margin-top:7px!important;min-width:220px!important;width:55%!important}
  .pdf-estimate .pdf-totals th,.pdf-estimate .pdf-totals td{padding:2.5px 4px!important}
  .pdf-estimate .pdf-bank-section{margin-top:7px!important;padding:6px!important}
  .pdf-estimate .pdf-signatures{margin-top:10px!important;padding-top:5px!important}
  .pdf-estimate footer{margin-top:6px!important;padding-top:4px!important}
  .pdf-estimate .pdf-chit-section{margin:6px 0 4px!important;padding:6px 8px!important}
  .pdf-meta,.pdf-brand{break-inside:avoid}
  .pdf-totals,.pdf-bank-section,.pdf-signatures,.pdf-chit-section{break-inside:avoid}
}
`;

const pdfStyle=document.createElement('style');
pdfStyle.textContent=PDF_DOCUMENT_CSS+`
#goldleafPdfRoot{display:none}
.pdf-settings-panel h2{font-size:18px;margin:0 0 4px}
.pdf-settings-subhead{margin:20px 0 8px}
.pdf-settings-subhead h3{font-size:14px;margin:0;color:#1e352b}
.pdf-settings-subhead p{margin:2px 0 0;font-size:12px;color:var(--muted)}
.pdf-choices{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:12px 0}
.pdf-choice{display:flex;flex-direction:column;gap:8px;padding:11px;border:1px solid var(--line);border-radius:10px;background:#fff;transition:border-color .15s}
.pdf-choice.selected{border:2px solid #ac8954;background:#fffdfa}
.pdf-choice>label{display:grid;grid-template-columns:auto 1fr;gap:8px;align-items:center;cursor:pointer}
.pdf-choice input[type=radio]{min-height:18px;width:18px;accent-color:#315849}
.pdf-choice small,.pdf-mini{grid-column:1/-1}
.pdf-choice small{font-size:10.5px;color:var(--muted);line-height:1.3}
.pdf-choice button{align-self:flex-start;font-size:11px;padding:3px 8px}
.pdf-mini{display:grid;grid-template-columns:2fr 1fr 1fr;height:54px;border:1px solid #bca67c;border-top:8px solid #bca67c;background:#fff;border-radius:3px;overflow:hidden}
.pdf-mini i{border-right:1px solid #eee;background:repeating-linear-gradient(#fff 0 10px,#eee 11px 12px)}
.pdf-mini-compact{height:46px;margin:4px 10px}
.pdf-mini-detailed{grid-template-columns:repeat(5,1fr);border-top-color:#57738d}
.pdf-mini-modern{border-top-color:#24453b}
.pdf-mini-thermal{grid-template-columns:1fr;border-top-color:#666;height:62px;width:38px;margin:2px auto}
.pdf-toggles-fieldset,.pdf-thermal-settings,.pdf-bank-settings,.pdf-gst-settings{margin:12px 0 0;padding:12px;border:1px solid var(--line);border-radius:10px;background:#fafbfc;min-width:0!important;max-width:100%!important;width:100%;box-sizing:border-box;overflow:hidden}
.pdf-toggles-fieldset legend,.pdf-thermal-settings legend,.pdf-bank-settings legend,.pdf-gst-settings legend{padding:0 6px;font-weight:700;font-size:13px;color:#233c30;max-width:100%;white-space:normal;line-height:1.3}
.gl-lan-add-row{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:8px;padding:8px 10px;border-radius:9px;border:1px dashed var(--line,#d6cfc0);background:rgba(15,76,50,.04);max-width:100%;box-sizing:border-box}
.pdf-toggle-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:10px}
.pdf-checkbox{display:flex;gap:8px;align-items:center;font-size:12.5px;cursor:pointer}
.pdf-settings-panel textarea{width:100%;padding:8px 10px;border:1px solid var(--line);border-radius:8px;font:inherit;font-size:13px}
.pdf-preview-overlay{z-index:60}
#pdfDocumentPreview{z-index:250}
.pdf-preview-modal{width:min(1180px,100%);height:92dvh;display:flex;flex-direction:column;gap:8px}
.pdf-preview-head-actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.pdf-preview-toolbar{display:flex;gap:8px;align-items:center;justify-content:space-between;padding:8px 10px;background:#f4f7f5;border:1px solid #dbe4de;border-radius:8px;flex-wrap:wrap}
.pdf-preview-pills{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.pdf-preview-pill{background:#fff;color:#1e293b;border:1px solid #cbd5e1;border-radius:999px;padding:5px 11px;font-size:12px;font-weight:600;cursor:pointer}
.pdf-preview-pill:hover{border-color:#2e6b4e;color:#14532d}
.pdf-preview-pill.active{background:#18392a;color:#fff;border-color:#18392a}
.pdf-preview-warning{padding:7px 10px;border-radius:6px;background:#fffbeb;border:1px solid #f59e0b;color:#92400e;font-size:12px;font-weight:600}
.pdf-preview-modal iframe{flex:1;width:100%;min-height:0;border:1px solid #ddd;background:#fff;border-radius:6px}
.pdf-printer-routing-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;align-items:end;margin-top:8px}
.pdf-printer-routing-grid .field{min-width:0}
.gl-pr-sw{position:relative;display:inline-flex;align-items:center;flex-shrink:0;width:42px;height:22px;cursor:pointer;margin:0}
.gl-pr-sw input{opacity:0!important;width:0!important;height:0!important;position:absolute!important;margin:0!important;pointer-events:none}
.gl-pr-sw-track{position:absolute;inset:0;border-radius:999px;background:#cbd5e1;transition:background .18s ease}
.gl-pr-sw-track:after{content:"";position:absolute;left:3px;top:3px;width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.25);transition:transform .18s ease}
.gl-pr-sw input:checked+.gl-pr-sw-track{background:#0f4c32}
.gl-pr-sw input:checked+.gl-pr-sw-track:after{transform:translateX(20px)}
.gl-doc-sw-bar{margin-top:8px;padding-top:8px;border-top:1px dashed var(--line,#dcd5c5);display:flex;align-items:center;gap:6px;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:thin;max-width:100%}
@media(max-width:760px){.gl-doc-sw-bar{flex-wrap:wrap!important;overflow-x:visible!important;gap:5px!important}.gl-doc-sw-pill{padding:3px 7px 3px 5px!important;font-size:11px!important}}
.gl-doc-sw-pill{display:inline-flex;align-items:center;gap:6px;padding:4px 9px 4px 6px;border-radius:999px;border:1px solid var(--line,#d6cfc0);background:var(--bg,#f8f6f1);font-size:11.5px;font-weight:700;color:var(--ink,#13251c);cursor:pointer;white-space:nowrap;flex-shrink:0;transition:border-color .15s,background .15s}
.gl-doc-sw-pill.is-on{border-color:#0f4c32;background:rgba(15,76,50,.1);color:#0f4c32}
.gl-doc-sw{position:relative;display:inline-flex;align-items:center;flex-shrink:0;width:28px;height:16px}
.gl-doc-sw input{opacity:0!important;width:0!important;height:0!important;position:absolute!important;margin:0!important;pointer-events:none}
.gl-doc-sw-track{position:absolute;inset:0;border-radius:999px;background:#cbd5e1;transition:background .18s ease}
.gl-doc-sw-track:after{content:"";position:absolute;left:2px;top:2px;width:12px;height:12px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.25);transition:transform .18s ease}
.gl-doc-sw input:checked+.gl-doc-sw-track{background:#0f4c32}
.gl-doc-sw input:checked+.gl-doc-sw-track:after{transform:translateX(12px)}
html[data-theme="dark"] .gl-doc-sw-pill{background:#18241e;border-color:rgba(255,255,255,.14);color:#e2ebe5}
html[data-theme="dark"] .gl-doc-sw-pill.is-on{border-color:#34d399;background:rgba(16,185,129,.18);color:#a7f3d0}
html[data-theme="dark"] .gl-pr-sw-track,html[data-theme="dark"] .gl-doc-sw-track{background:#3a4a42}
html[data-theme="dark"] .gl-pr-sw input:checked+.gl-pr-sw-track,html[data-theme="dark"] .gl-doc-sw input:checked+.gl-doc-sw-track{background:#10b981}
html[data-theme="dark"] .pdf-settings-subhead h3,html[data-theme="dark"] .pdf-thermal-settings legend,html[data-theme="dark"] .pdf-toggles-fieldset legend,html[data-theme="dark"] .pdf-bank-settings legend,html[data-theme="dark"] .pdf-gst-settings legend{color:#eef3f0}
html[data-theme="dark"] .pdf-choice{background:#1b2320;border-color:#33403a;color:#eef3f0}
html[data-theme="dark"] .pdf-choice.selected{background:#232c25;border-color:#d1b078}
html[data-theme="dark"] .pdf-choice b{color:#f5f2eb}
html[data-theme="dark"] .pdf-choice small{color:#b9c2bc}
html[data-theme="dark"] .pdf-mini{background:#141b18;border-color:#695b3f}
html[data-theme="dark"] .pdf-mini i{border-color:#26322d;background:repeating-linear-gradient(#1b2420 0 10px,#28342f 11px 12px)}
html[data-theme="dark"] .pdf-toggles-fieldset,html[data-theme="dark"] .pdf-thermal-settings,html[data-theme="dark"] .pdf-bank-settings,html[data-theme="dark"] .pdf-gst-settings{background:#18201d;border-color:#313d37;color:#eef3f0}
html[data-theme="dark"] .pdf-preview-toolbar{background:#1a2420;border-color:#313d37}
html[data-theme="dark"] .pdf-preview-pill{background:#242e2a;color:#eef3f0;border-color:#3d4b44}
html[data-theme="dark"] .pdf-preview-pill.active{background:#10b981;color:#052e16;border-color:#10b981}
@media(max-width:850px){
  .pdf-choices{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
  .pdf-toggle-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
}
@media(max-width:540px){
  .pdf-choices{grid-template-columns:1fr;gap:8px}
  .pdf-toggle-grid{grid-template-columns:1fr;gap:6px}
}
@media print{
  body.goldleaf-pdf-printing>:not(#goldleafPdfRoot){display:none!important}
  body.goldleaf-pdf-printing #goldleafPdfRoot{display:flex!important;justify-content:center!important;align-items:flex-start!important;width:100%!important;max-width:100%!important;margin:0 auto!important;padding:0!important}
  html,body.goldleaf-pdf-printing{height:auto!important;overflow:visible!important;background:#fff!important}
}
`;
document.head.append(pdfStyle);
pdfStyle.textContent+='\n#app .rb-bill-actions .rb-pill-btn,#app button[onclick*="thermal-"]:not(.pdf-settings-panel button):not(#glFormatDesignerPageRoot button),#app button[onclick*="compact-"]:not(.pdf-settings-panel button):not(#glFormatDesignerPageRoot button),#app button[onclick*="detailed"]:not(.pdf-settings-panel button):not(#glFormatDesignerPageRoot button),#pdfDocumentPreview .pdf-preview-toolbar{display:none!important}';

const pdfHistoryBase=window.updateHistoryView;
window.updateHistoryView=function(){
  return pdfHistoryBase()
    .replace('v2.4.3 · 6 Nov 2026 · Current','v2.4.3 · 6 Nov 2026')
    .replace('<h2>Update history</h2>','<h2>Update history</h2><article class="release-note"><h3>v2.10.44 · Current</h3><ul><li>Added complete Sales Bill & Estimation format selection in Settings across A4 portrait/landscape, A5 compact, and 80mm/58mm thermal rolls.</li><li>Integrated column visibility toggles (Gross/Less, Net, Wastage, Making, HUID, Stones, Exchange, Bank & UPI QR).</li><li>Added live interactive template preview and instant estimation format switching.</li></ul></article>');
};

function pdfSharePayloadEncode(value){
  const bytes=new TextEncoder().encode(JSON.stringify(value));let binary='';
  for(const byte of bytes)binary+=String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
function pdfSharePayloadDecode(value){
  const normalized=String(value||'').replace(/-/g,'+').replace(/_/g,'/');
  const binary=atob(normalized+'='.repeat((4-normalized.length%4)%4));
  const bytes=Uint8Array.from(binary,ch=>ch.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}
function pdfSharedEstimatePayload(model,mode,template,config){
  const safeConfig={shopName:config.shopName,address:config.address,phone:config.phone,gstNumber:config.gstNumber,headerText:config.headerText,footerText:config.footerText,alignment:config.alignment,estimateBottomMargin:config.estimateBottomMargin,estimateGridFields:config.estimateGridFields,exchangePrintFields:config.exchangePrintFields,showExchange:config.showExchange,showTerms:config.showTerms,showExpiry:config.showExpiry,estSizePreset:config.estSizePreset||config.billDesign?.estSizePreset||'plus2',showGrossLess:config.showGrossLess,showNetWeight:config.showNetWeight,showWastage:config.showWastage,showWastageAmount:config.showWastageAmount,showMaking:config.showMaking,showRate:config.showRate,showHuid:config.showHuid,showStones:config.showStones,showOtherCharges:config.showOtherCharges,showVa:config.showVa,showModel:config.showModel,showEstCustomerName:config.showEstCustomerName,showEstCustomerPhone:config.showEstCustomerPhone,billDesign:config.billDesign?{estSizePreset:config.billDesign.estSizePreset,printDarkness:config.billDesign.printDarkness,fontFamily:config.billDesign.fontFamily,fontScale:config.billDesign.fontScale,totalScale:config.billDesign.totalScale,accentColor:config.billDesign.accentColor,tableStyle:config.billDesign.tableStyle}:null};
  return {v:2,m:model,mode,template,c:safeConfig};
}
async function pdfCreateSecureEstimateLink(model,mode,template,config){
  if(!client||!session||!goldleafContext?.shop_id)throw new Error('Sign in to create a secure estimate link.');
  const payload=pdfSharedEstimatePayload(model,mode,template,config);
  const {data,error}=await client.from('goldleaf_shared_estimates').insert({shop_id:goldleafContext.shop_id,payload}).select('token').single();
  if(error||!data?.token)throw new Error(error?.message||'Secure link could not be created.');
  return location.origin+location.pathname+'#estimate='+data.token;
}

let pdfExportLibraries;
function pdfLoadExportLibraries(){
  const load=(url,global)=>window[global]?Promise.resolve():new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src=url;script.async=true;script.onload=resolve;
    script.onerror=()=>{script.remove();reject(new Error('Could not load PDF generator. Try again.'));};
    document.head.append(script);
  });
  if(!pdfExportLibraries)pdfExportLibraries=load('./html2canvas.min.js?v=1.4.1','html2canvas').catch(error=>{pdfExportLibraries=null;throw error});
  return pdfExportLibraries;
}

let _glWarmPdfFrame=null,_glWarmPdfReady=null;
function pdfEnsureWarmCaptureFrame(){
  if(_glWarmPdfFrame&&_glWarmPdfFrame.isConnected&&_glWarmPdfFrame.contentDocument?.getElementById('glFitWrap')){
    return Promise.resolve(_glWarmPdfFrame);
  }
  if(_glWarmPdfReady)return _glWarmPdfReady;
  _glWarmPdfReady=new Promise((resolve)=>{
    const frame=document.createElement('iframe');
    frame.id='glWarmPdfCaptureFrame';
    frame.title='PDF capture';frame.setAttribute('aria-hidden','true');frame.tabIndex=-1;
    frame.style.cssText='position:fixed;left:-10000px;top:0;width:820px;height:600px;border:0;pointer-events:none;visibility:hidden';
    frame.addEventListener('load',()=>{
      _glWarmPdfFrame=frame;
      _glWarmPdfReady=null;
      resolve(frame);
    },{once:true});
    frame.srcdoc='<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;background:#ffffff;overflow:hidden}#glFitWrap{transform-origin:top left;background:#ffffff}#glFitWrap>.gl-pdf{width:100%!important;max-width:100%!important;margin:0!important;box-sizing:border-box}'+PDF_DOCUMENT_CSS+'</style><style id="glWarmDynamicFormatCss"></style></head><body><div id="glFitWrap"></div></body></html>';
    (document.body||document.documentElement).appendChild(frame);
  });
  return _glWarmPdfReady;
}

let _glPdfCaptureLock=Promise.resolve();
async function pdfCapturePreview(model,config,template){
  const run=async()=>{
    const isEst=model?.kind==='estimate'||String(model?.title||'').includes('ESTIMATION')||String(model?.title||'').includes('QUOTATION');
    const width=pdfPaperPx(template,isEst);
    const frame=await pdfEnsureWarmCaptureFrame();
    const doc=frame.contentDocument;
    const wrap=doc?.getElementById('glFitWrap');
    if(!wrap)throw new Error('Quotation layout could not be loaded.');
    let dynStyle=doc.getElementById('glWarmDynamicFormatCss');
    if(!dynStyle){
      dynStyle=doc.createElement('style');
      dynStyle.id='glWarmDynamicFormatCss';
      doc.head.appendChild(dynStyle);
    }
    dynStyle.textContent=pdfBuildFrameFormatCss(config,template,isEst,'#glFitWrap');
    wrap.style.width=width+'px';
    wrap.innerHTML=pdfDocument(model,config,template);
    const imgs=[...wrap.querySelectorAll('img')].filter(im=>!im.complete);
    if(imgs.length){
      await Promise.race([
        Promise.all(imgs.map(im=>new Promise(r=>{im.onload=r;im.onerror=r;}))),
        new Promise(r=>setTimeout(r,160))
      ]);
    }
    const height=Math.max(40,Math.ceil(Math.max(wrap.scrollHeight,wrap.getBoundingClientRect().height)));
    frame.style.width=(width+20)+'px';
    frame.style.height=(height+20)+'px';
    const isThermal=template.includes('80')||template.includes('58')||width<=380;
    const fastScale=isThermal?1.85:Math.max(1.35,Math.min(1.75,Math.sqrt(3200000/Math.max(1,width*height))));
    await pdfLoadExportLibraries();
    return await window.html2canvas(wrap,{
      width,height,windowWidth:width+20,windowHeight:height+20,
      scale:fastScale,imageTimeout:180,logging:false,useCORS:true,backgroundColor:'#ffffff',scrollX:0,scrollY:0
    });
  };
  const next=_glPdfCaptureLock.then(run,run);
  _glPdfCaptureLock=next.catch(()=>{});
  return next;
}

function pdfCanvasToJpegBytes(canvas,quality=0.91){
  return new Promise((resolve,reject)=>{
    if(canvas.toBlob){
      canvas.toBlob(blob=>{
        if(!blob)return reject(new Error('Canvas encode failed'));
        blob.arrayBuffer().then(buf=>resolve(new Uint8Array(buf)),reject);
      },'image/jpeg',quality);
    }else{
      try{
        const b64=canvas.toDataURL('image/jpeg',quality).split(',')[1]||'';
        const bin=atob(b64),out=new Uint8Array(bin.length);
        for(let i=0;i<bin.length;i++)out[i]=bin.charCodeAt(i);
        resolve(out);
      }catch(e){reject(e);}
    }
  });
}

async function pdfCanvasToFastBlob(canvas,template){
  const PT=72/25.4;
  const f2=v=>Number(v).toFixed(2);
  const is80=template.includes('80'),is58=template.includes('58');
  const pages=[];
  if(is80||is58){
    const widthMm=is80?80:58,docMm=is80?72:48;
    const sidePt=Math.max(0,(widthMm-docMm)/2)*PT;
    const drawW=docMm*PT;
    const drawH=drawW*(canvas.height/Math.max(1,canvas.width));
    const pageW=widthMm*PT,pageH=drawH+4*PT;
    const jpg=await pdfCanvasToJpegBytes(canvas,0.91);
    pages.push({pageW,pageH,drawW,drawH,x:sidePt,y:2*PT,imgW:canvas.width,imgH:canvas.height,jpg});
  }else{
    const isA5=template.includes('a5');
    const isLand=['detailed','south-a4-ledger','compact-estimate-a5l','compact-a5-l','south-a5-wide'].includes(template);
    const wMm=isLand?(isA5?210:297):(isA5?148:210);
    const hMm=isLand?(isA5?148:210):(isA5?210:297);
    const pageW=wMm*PT,pageH=hMm*PT;
    const onePageMaxH=canvas.width*(pageH/pageW)*1.04;
    if(canvas.height<=onePageMaxH){
      const sc=Math.min(pageW/Math.max(1,canvas.width),pageH/Math.max(1,canvas.height));
      const drawW=canvas.width*sc,drawH=canvas.height*sc;
      const jpg=await pdfCanvasToJpegBytes(canvas,0.91);
      pages.push({pageW,pageH,drawW,drawH,x:(pageW-drawW)/2,y:pageH-drawH,imgW:canvas.width,imgH:canvas.height,jpg});
    }else{
      const slicePxH=Math.max(60,Math.floor(canvas.width*(pageH/pageW)));
      for(let sy=0;sy<canvas.height;sy+=slicePxH){
        const sh=Math.min(slicePxH,canvas.height-sy);
        const scv=document.createElement('canvas');
        scv.width=canvas.width;scv.height=sh;
        const ctx=scv.getContext('2d');
        ctx.fillStyle='#ffffff';ctx.fillRect(0,0,scv.width,sh);
        ctx.drawImage(canvas,0,sy,canvas.width,sh,0,0,canvas.width,sh);
        const drawW=pageW,drawH=pageW*(sh/Math.max(1,canvas.width));
        const jpg=await pdfCanvasToJpegBytes(scv,0.90);
        pages.push({pageW,pageH,drawW,drawH,x:0,y:pageH-drawH,imgW:scv.width,imgH:sh,jpg});
      }
    }
  }

  const enc=new TextEncoder();
  const chunks=[];
  let pos=0;
  const pushStr=s=>{const b=enc.encode(s);chunks.push(b);pos+=b.length;};
  const pushBytes=b=>{chunks.push(b);pos+=b.length;};
  const totalObjs=2+pages.length*3;
  const offsets=new Array(totalObjs+1).fill(0);

  pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');
  offsets[1]=pos;
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  const kids=pages.map((_,i)=>(3+i*3)+' 0 R').join(' ');
  offsets[2]=pos;
  pushStr('2 0 obj\n<< /Type /Pages /Kids [ '+kids+' ] /Count '+pages.length+' >>\nendobj\n');

  pages.forEach((p,i)=>{
    const pageId=3+i*3,cntId=pageId+1,imgId=pageId+2;
    offsets[pageId]=pos;
    pushStr(pageId+' 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [ 0 0 '+f2(p.pageW)+' '+f2(p.pageH)+' ] /Resources << /XObject << /Im0 '+imgId+' 0 R >> >> /Contents '+cntId+' 0 R >>\nendobj\n');
    const cmd='q '+f2(p.drawW)+' 0 0 '+f2(p.drawH)+' '+f2(p.x)+' '+f2(p.y)+' cm /Im0 Do Q\n';
    const cmdBytes=enc.encode(cmd);
    offsets[cntId]=pos;
    pushStr(cntId+' 0 obj\n<< /Length '+cmdBytes.length+' >>\nstream\n');
    pushBytes(cmdBytes);
    pushStr('endstream\nendobj\n');
    offsets[imgId]=pos;
    pushStr(imgId+' 0 obj\n<< /Type /XObject /Subtype /Image /Width '+p.imgW+' /Height '+p.imgH+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+p.jpg.length+' >>\nstream\n');
    pushBytes(p.jpg);
    pushStr('\nendstream\nendobj\n');
  });

  const xrefPos=pos;
  pushStr('xref\n0 '+(totalObjs+1)+'\n0000000000 65535 f \n');
  for(let id=1;id<=totalObjs;id++){
    pushStr(String(offsets[id]).padStart(10,'0')+' 00000 n \n');
  }
  pushStr('trailer\n<< /Size '+(totalObjs+1)+' /Root 1 0 R >>\nstartxref\n'+xrefPos+'\n%%EOF\n');

  const out=new Uint8Array(pos);
  let cursor=0;
  for(const ch of chunks){out.set(ch,cursor);cursor+=ch.length;}
  return new Blob([out],{type:'application/pdf'});
}
window.glCanvasToFastPdfBlob=pdfCanvasToFastBlob;

const _glFastPdfCache=new Map();
function pdfResolveTemplate(model,mode,forcedTemplate){
  const isEstimate=model?.kind==='estimate'||String(model?.title||'').includes('ESTIMATION')||String(model?.title||'').includes('QUOTATION');
  const c=pdfConfig(mode);
  const appCfg=typeof window.rgaGetAppConfig==='function'?(window.rgaGetAppConfig()||{}):{};
  const waOverride=(!forcedTemplate||forcedTemplate==='use-default')?(isEstimate?appCfg.waPdfFormatEstimate:appCfg.waPdfFormatSale):'';
  const effForced=(forcedTemplate&&forcedTemplate!=='use-default')?forcedTemplate:((waOverride&&waOverride!=='use-default')?waOverride:'');
  let tpl=effForced||(isEstimate?(c.estimateTemplate||'thermal-estimate-80'):(c.template||'classic'));
  if(isEstimate){
    const isFullLayout=effForced&&Object.prototype.hasOwnProperty.call(PDF_LAYOUTS,effForced)&&!String(effForced).startsWith('thermal');
    if(!isFullLayout)tpl=String(tpl).includes('58')?'thermal-estimate-58':'thermal-estimate-80';
  }
  return {c,tpl,isEstimate};
}
window.glResolveWhatsappPdfTemplate=pdfResolveTemplate;
function pdfCacheSignature(model,mode,tpl,c){
  const cfg=c||pdfConfig(mode);
  return JSON.stringify([mode,tpl,cfg?.estSizePreset||cfg?.billDesign?.estSizePreset||'plus2',cfg?.updatedAt||'',cfg?.billDesign?.printDarkness||10,model?.reference||'',model?.date||'',model?.entityName||'',model?.totals||[],(model?.invoiceItems||[]).map(x=>[x?.product,x?.netWeight,x?.subtotal])]);
}
async function pdfUploadSharedBlobFast(blob,pdfName){
  if(!client||!session||!goldleafContext?.shop_id||session.access_token==='demo')return '';
  const cfg=typeof window.rgaGetAppConfig==='function'?(window.rgaGetAppConfig()||{}):{};
  if(cfg.waAutoSendPdfLink===false)return '';
  try{
    const objectPath=goldleafContext.shop_id+'/'+Date.now()+'-'+pdfName;
    const upRes=await Promise.race([
      client.storage.from('shared-pdfs').upload(objectPath,blob,{contentType:'application/pdf',upsert:true}),
      new Promise(r=>setTimeout(()=>r({error:new Error('UPLOAD_TIMEOUT')}),2200))
    ]);
    if(!upRes?.error){
      const {data:pubData}=client.storage.from('shared-pdfs').getPublicUrl(objectPath);
      return pubData?.publicUrl||'';
    }
  }catch(_){}
  return '';
}

window.glPrewarmPdfShare=function(model,mode='retail',forcedTemplate=null,filename='Quotation.pdf',preUpload=false){
  if(!model)return null;
  pdfLoadProfile();
  const {c,tpl}=pdfResolveTemplate(model,mode,forcedTemplate);
  const sig=pdfCacheSignature(model,mode,tpl,c);
  const cleanName=String(filename||'Estimate.pdf').replace(/[^A-Za-z0-9._-]+/g,'-').replace(/^-+|-+$/g,'')||'Estimate.pdf';
  const pdfName=cleanName.toLowerCase().endsWith('.pdf')?cleanName:(cleanName+'.pdf');
  let entry=_glFastPdfCache.get(sig);
  if(!entry||(Date.now()-entry.at)>90000){
    const t0=performance.now();
    const blobPromise=(async()=>{
      const canvas=await pdfCapturePreview(model,c,tpl);
      const blob=await pdfCanvasToFastBlob(canvas,tpl);
      entry.ms=Math.round(performance.now()-t0);
      entry.kb=Math.max(1,Math.round(blob.size/1024));
      entry.resolvedBlob=blob;
      return blob;
    })();
    entry={sig,at:Date.now(),blobPromise,uploadPromise:null,resolvedBlob:null,resolvedUrl:'',ms:0,kb:0,pdfName};
    blobPromise.catch(()=>{if(_glFastPdfCache.get(sig)===entry)_glFastPdfCache.delete(sig);});
    if(_glFastPdfCache.size>=8){
      const firstKey=_glFastPdfCache.keys().next().value;
      if(firstKey)_glFastPdfCache.delete(firstKey);
    }
    _glFastPdfCache.set(sig,entry);
  }
  if(preUpload&&!entry.uploadPromise&&client&&session&&goldleafContext?.shop_id&&session.access_token!=='demo'){
    entry.uploadPromise=entry.blobPromise.then(b=>pdfUploadSharedBlobFast(b,pdfName)).then(u=>{entry.resolvedUrl=u||'';return entry.resolvedUrl;}).catch(()=>'');
  }
  return entry;
};

// Warm up local html2canvas, capture frame & shop profile during idle time so first PDF click is instant!
setTimeout(()=>{
  try{
    pdfLoadProfile();
    pdfLoadExportLibraries().catch(()=>{});
    if(document.body)pdfEnsureWarmCaptureFrame().catch(()=>{});
  }catch(_){}
},550);

window.pdfShareOrDownload=async function(model,mode,forcedTemplate=null,phone='',filename='Quotation.pdf',options={}){
  if(phone&&typeof window.glCanAccessWhatsApp==='function'&&!window.glCanAccessWhatsApp()){
    return say('🔒 WhatsApp Module is not enabled for this shop. Contact Super Admin.');
  }
  const {tpl:resolvedTpl,isEstimate}=pdfResolveTemplate(model,mode,forcedTemplate);
  const template=resolvedTpl;
  const dispatchInfo=typeof window.glGetWaDispatchMode==='function'?window.glGetWaDispatchMode():{apiConfigured:false,isApkUa:false,launchMode:'web'};
  const warm=window.glPrewarmPdfShare(model,mode,forcedTemplate,filename,!!phone);
  const alreadyBuilt=!!warm?.resolvedBlob;
  const cloudActive=!!(phone&&client&&session&&goldleafContext?.shop_id&&session.access_token!=='demo');
  const waWin=null; // Never pre-wipe single WhatsApp tab to about:blank; fast PDF builds in <90ms and reuses single tab!

  let mask=null;
  const maskTimer=setTimeout(()=>{
    mask=document.createElement('div');
    mask.style.cssText='position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:2147483645;padding:9px 16px;border-radius:999px;background:#0f3524;color:#fdf2d0;border:1.5px solid #d4af37;box-shadow:0 12px 30px rgba(0,0,0,.28);font:750 12.5px Inter,sans-serif;';
    mask.textContent=phone?'⚡ Sending PDF…':'⚡ Building PDF…';
    document.body.append(mask);
  },110);

  try{
    const blob=warm?await warm.blobPromise:await (async()=>{
      const canvas=await pdfCapturePreview(model,pdfConfig(mode),template);
      return await pdfCanvasToFastBlob(canvas,template);
    })();
    const cleanName=String(filename||'Estimate.pdf').replace(/[^A-Za-z0-9._-]+/g,'-').replace(/^-+|-+$/g,'')||'Estimate.pdf';
    const pdfName=cleanName.toLowerCase().endsWith('.pdf')?cleanName:(cleanName+'.pdf');
    if(phone){
      let directPdfUrl=warm?.resolvedUrl||'';
      if(!directPdfUrl&&cloudActive){
        directPdfUrl=warm?.uploadPromise?await warm.uploadPromise:await pdfUploadSharedBlobFast(blob,pdfName);
      }
      if(!directPdfUrl){
        const dlUrl=URL.createObjectURL(blob);
        const dlA=document.createElement('a');
        dlA.href=dlUrl;dlA.download=pdfName;document.body.append(dlA);dlA.click();dlA.remove();
        setTimeout(()=>URL.revokeObjectURL(dlUrl),4000);
      }
      const totalVal=model.totals?.slice(-1)[0]?.[1]||'';
      const customCaption=(isEstimate&&typeof window.glFormatWaTemplate==='function')
        ?window.glFormatWaTemplate('estimate',{
          shop:pdfConfig(mode).shopName||goldleafContext?.shop_name||db?.shopName||'Goldleaf Jewellery',
          customer:model.entityName||'Customer',
          docNo:model.reference||pdfName.replace(/\.pdf$/i,''),
          date:model.date||new Date().toLocaleDateString('en-IN'),
          itemsShort:(model.invoiceItems||[]).map(x=>x?.product).filter(Boolean).join(', ')||'Jewellery',
          netWeight:((model.invoiceItems||[]).reduce((s,x)=>s+(Number(x?.netWeight)||0),0)).toFixed(3)+'g',
          total:totalVal,
          pdfLink:directPdfUrl
        })
        :'';
      const shareText=customCaption
        ?(directPdfUrl&&!customCaption.includes(directPdfUrl)?(customCaption+'\n'+directPdfUrl):customCaption)
        :(directPdfUrl
          ?('View your jewellery '+(isEstimate?'estimate':'bill')+' PDF: '+directPdfUrl)
          :('Jewellery '+(isEstimate?'Estimate':'Bill')+' ('+(model.reference||pdfName)+')'+(totalVal?' — Total: '+totalVal:'')));
      if(typeof window.glSendWhatsAppMessage==='function'){
        await window.glSendWhatsAppMessage({
          phone,
          text: shareText,
          documentUrl: directPdfUrl,
          filename: pdfName,
          waWin,
          successToast: directPdfUrl?('✓ PDF sent via WhatsApp API to +'+phone):undefined,
          fallbackToast: directPdfUrl?'⚡ WhatsApp opened with PDF link — tap Send.':'⚡ PDF ready ('+pdfName+') & WhatsApp opened — attach & tap Send.'
        });
      }else{
        const waUrl='https://web.whatsapp.com/send?phone='+phone+'&text='+encodeURIComponent(shareText);
        if(typeof window.glOpenSingleWhatsappTab==='function')window.glOpenSingleWhatsappTab(waUrl,phone,shareText);else window.open(waUrl,'gl_whatsapp_web');
        say(directPdfUrl?'WhatsApp opened — tap Send.':'PDF downloaded — attach it in WhatsApp.');
      }
      return;
    }
    const file=new File([blob],pdfName,{type:'application/pdf'});
    if(!options.downloadOnly&&navigator.canShare&&navigator.canShare({files:[file]})){
      await navigator.share({files:[file],title:pdfName,text:'Quotation '+pdfName.replace(/\.pdf$/i,'')});
    }else{
      const url=URL.createObjectURL(blob);
      const a=document.createElement('a');
      a.href=url;a.download=pdfName;document.body.append(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),4000);
      say('PDF downloaded.');
    }
  }catch(err){
    if(waWin&&!waWin.closed)waWin.close();
    if(err&&err.name==='AbortError')return;
    if(phone){
      if(typeof window.glSendWhatsAppMessage==='function'){
        window.glSendWhatsAppMessage({ phone, text: 'Jewellery '+(isEstimate?'Estimate':'Bill')+' ('+(model.reference||filename)+')', fallbackToast: 'WhatsApp opened — share your estimate/bill.' });
      }else{
        say(err?.message||'Could not create direct PDF link.');
      }
      return;
    }
    if(options.downloadOnly){say(err?.message||'Could not download PDF.');return;}
    pdfPrintModel(model,mode,template);
  }finally{
    clearTimeout(maskTimer);
    if(mask)mask.remove();
  }
};

async function pdfRenderSharedEstimate(){
  const match=location.hash.match(/^#estimate=([0-9a-f-]{36})$/i);if(!match)return false;
  document.body.className='pdf-shared-estimate-page';
  document.body.innerHTML='<main class="pdf-shared-error"><h2>Opening secure estimate…</h2><p>Please wait.</p></main>';
  try{
    if(!client)throw new Error('Cloud connection unavailable');
    const {data:payload,error}=await client.rpc('get_goldleaf_shared_estimate',{p_token:match[1]});
    if(error||!payload||payload.v!==2||!payload.m)throw new Error('Invalid or expired shared estimate');
    const c=Object.assign(pdfConfig(payload.mode==='wholesale'?'wholesale':'retail'),payload.c||{});
    const rawSharedTpl=String(payload.template||'');
    const isFullShared=rawSharedTpl&&Object.prototype.hasOwnProperty.call(PDF_LAYOUTS,rawSharedTpl)&&!rawSharedTpl.startsWith('thermal');
    const sharedTpl=isFullShared?rawSharedTpl:(rawSharedTpl.includes('58')?'thermal-estimate-58':'thermal-estimate-80');
    const sharedCss=pdfBuildFrameFormatCss(c,sharedTpl,true,'.pdf-shared-paper');
    const paperMaxW=isFullShared?(sharedTpl.includes('a5')?'580px':'820px'):'364px';
    document.body.innerHTML='<style id="glSharedEstFmtCss">'+sharedCss+'</style><main class="pdf-shared-wrap"><div class="pdf-shared-actions" style="max-width:'+paperMaxW+'"><b>'+esc(c.shopName||'Goldleaf Estimate')+'</b></div><section class="pdf-shared-paper" style="width:min('+paperMaxW+',100%)">'+pdfDocument(payload.m,c,sharedTpl)+'</section></main>';
    return true;
  }catch(error){
    document.body.innerHTML='<main class="pdf-shared-error"><h2>Estimate link is not valid</h2><p>Please ask the jewellery shop to send a new link.</p></main>';
    return true;
  }
}

const pdfSharedStyle=document.createElement('style');
pdfSharedStyle.textContent=`
.pdf-shared-estimate-page{margin:0;background:#e8ecea;color:#111;font-family:Arial,Helvetica,sans-serif}
.pdf-shared-wrap{min-height:100vh;padding:14px;box-sizing:border-box}
.pdf-shared-actions{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:10px;max-width:80mm;margin:0 auto 10px;padding:8px 10px;background:#fff;border:1px solid #d4ddd8;border-radius:8px;box-shadow:0 3px 12px rgba(0,0,0,.08)}
.pdf-shared-actions span{flex:1}.pdf-shared-actions button{padding:7px 10px;border:0;border-radius:6px;background:#173d2c;color:#fff;font-weight:800}
.pdf-shared-paper{width:min(80mm,100%);margin:0 auto}.pdf-shared-paper>.gl-pdf{box-shadow:0 3px 14px rgba(0,0,0,.12)}
.pdf-shared-error{max-width:520px;margin:15vh auto;padding:24px;background:#fff;border-radius:12px;text-align:center}
@media(max-width:520px){.pdf-shared-wrap{padding:8px}.pdf-shared-actions{font-size:12px}.pdf-shared-actions button{font-size:11px}.pdf-shared-paper{width:100%}}
@media print{.pdf-shared-estimate-page>*{display:none!important}}
`;
document.head.append(pdfSharedStyle);

window.goldleafV2Ready=true;
window.dispatchEvent(new Event('goldleaf-v2-ready'));
if(/^#estimate=/.test(location.hash)){
  pdfRenderSharedEstimate();
}else{
  if(session)window.pullCloud();
  render();
}

