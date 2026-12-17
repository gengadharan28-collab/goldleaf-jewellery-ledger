// Goldleaf v2.1.1: wholesale purity is stored and calculated as a percentage.
let goldleafContext=null,goldleafAdminShops=[];
const v2OriginalEnsure=window.ensureExtendedData;
window.ensureExtendedData=function(){
  v2OriginalEnsure();
  for(const arr of [db.sales,db.payments])if(Array.isArray(arr))for(const r of arr)if(r&&typeof r==='object'&&typeof r.when!=='string')r.when=String(r.date||r.createdAt||'').slice(0,16);
  db.rates=Object.assign({gold24:0,gold22:0,gold18:0,gold14:0,karatMode:'automatic',silver:0,oldSilver:0,updatedAt:''},db.rates||{});
  if(!Array.isArray(db.rateHistory))db.rateHistory=[];
};
ensureExtendedData();

// Recompute wholesale totals from the entered percentage, including older saved totals.
window.saleVal=function(x){return n(x.weight)*(n(x.purity)+n(x.wastage))/100};
window.partySaleNetValue=function(x){return Math.round((saleVal(x)-n(x.partyDiscountGrams)-n(x.exchangePureGrams))*1000)/1000};
window.accountSaleValue=function(x){return ownerType(x)==='customer'?n(x.amount):partySaleNetValue(x)};

// Wholesale settings use a separate numeric percentage list.
const v210Ensure=window.ensureExtendedData;
window.ensureExtendedData=function(){v210Ensure();if(!Array.isArray(db.partyPurities))db.partyPurities=[92,99,99.9,100]};
ensureExtendedData();
const v210Settings=window.settingsView;
window.settingsView=function(){let html=v210Settings();if(workspaceMode==='retail')return html;const start=html.indexOf('<section class="panel"><h2>Purities (karats)</h2>'),end=html.indexOf('<section class="panel"><h2>Backup & setup</h2>',start);if(start<0||end<0)return html;return html.slice(0,start)+'<section class="panel"><h2>Wholesale purity</h2><p class="hint">Enter a number from 1 to 100. Example: 100 g × 92 ÷ 100 = 92 g before wastage.</p><div class="row">'+db.partyPurities.map((x,i)=>'<span class="pill">'+x+' <button onclick="remove(\'partyPurities\','+i+')">×</button></span>').join('')+'</div><form class="row" onsubmit="addPartyPurity(event)"><input name="value" type="number" min="1" max="100" step="any" required placeholder="Enter purity number"><button>Add purity</button></form></section>'+html.slice(end)};
window.addPartyPurity=function(event){event.preventDefault();const value=Number(new FormData(event.target).get('value'));if(!Number.isFinite(value)||value<1||value>100)return say('Enter a number from 1 to 100.');if(!db.partyPurities.includes(value))db.partyPurities.push(value);save();render()};

function v2RateForPurity(purity,rates=db.rates){
  const k=Number(purity)||0;
  if(k===24)return n(rates.gold24);
  if(k===22||k===18||k===14)return n(rates['gold'+k])||n(rates.gold24)*k/24;
  if(k>24){
    if(k>=91&&k<=92)return n(rates.gold22)||(n(rates.gold24)*22/24);
    if(k>=74&&k<=76)return n(rates.gold18)||(n(rates.gold24)*18/24);
    if(k>=57&&k<=59)return n(rates.gold14)||(n(rates.gold24)*14/24);
    return n(rates.gold24)*k/100;
  }
  return n(rates['gold'+String(k).replace('.','_')])||n(rates.gold24)*k/24;
}

let rateBookMode = localStorage.getItem('goldleaf-ratebook-mode') || 'auto';
window.setRateBookMode = function(mode){
  rateBookMode = mode;
  localStorage.setItem('goldleaf-ratebook-mode', mode);
  const f = document.getElementById('rateBookForm');
  document.querySelectorAll('.rate-mode-switch button').forEach((button,index)=>button.classList.toggle('active',index===(mode==='auto'?0:1)));
  const note=document.getElementById('rateBookModeNote');
  if(note)note.textContent=mode==='auto'?'Automatic mode · 22K, 18K and 14K rates are calculated from 24K pure rate.':'Manual mode · enter exact rate values for each metal and purity.';
  if(f && mode === 'auto'){
    const g24 = Number(f.elements.gold24?.value)||0;
    if(g24 > 0){
      if(f.elements.gold22) f.elements.gold22.value = Math.round(g24 * 22 / 24);
      if(f.elements.gold18) f.elements.gold18.value = Math.round(g24 * 18 / 24);
      if(f.elements.gold14) f.elements.gold14.value = Math.round(g24 * 14 / 24);
    }
  }
};

window.rateBookAutoCalc = function(input){
  if(rateBookMode !== 'auto') return;
  const f = input.form;
  if(!f) return;
  const name = input.name;
  if(name === 'gold24'){
    const val = Number(input.value)||0;
    if(val > 0){
      if(f.elements.gold22) f.elements.gold22.value = Math.round(val * 22 / 24);
      if(f.elements.gold18) f.elements.gold18.value = Math.round(val * 18 / 24);
      if(f.elements.gold14) f.elements.gold14.value = Math.round(val * 14 / 24);
    }
  } else if(name === 'silver'){
    const val = Number(input.value)||0;
    if(val > 0 && f.elements.silverBoard){
      f.elements.silverBoard.value = val;
    }
  }
};

window.rateBookView=function(){
  ensureExtendedData();const r=db.rates;
  const fmtRate=value=>rateMoney(value||0);
  const rows=db.rateHistory.slice(0,12).map(item=>{const v=item.rates||{};return [esc(item.date+' '+item.time+' IST'),esc(item.slot||''),fmtRate(v.gold24),fmtRate(v.gold24Cash),fmtRate(v.gold22),fmtRate(v.gold18),fmtRate(v.gold14),fmtRate(v.silver),fmtRate(v.silverBoard||v.silver),fmtRate(v.diamond)]});
  const date=istDateTime(new Date()).date,slot=r.entrySlot||(Number(istDateTime(new Date()).time.slice(0,2))>=16?'PM':'AM');
  const modeSwitch='<div class="rate-mode-switch" style="display:flex;gap:8px;margin-bottom:14px"><button type="button" class="'+(rateBookMode==='auto'?'active':'')+'" onclick="setRateBookMode(\'auto\')">⚖ Automatic Calculation (22K/18K/14K from 24K)</button><button type="button" class="'+(rateBookMode==='manual'?'active':'')+'" onclick="setRateBookMode(\'manual\')">✎ Manual Rate Entry</button></div>';
  return header('Enter today’s Retail prices manually or use automatic calculation. Choose entry date and AM/PM slot, then save.')
   +'<section class="panel"><div class="exchange-heading"><div><h2>Retail Rate Entry</h2><p id="rateBookModeNote" class="muted">'+(rateBookMode==='auto'?'Automatic mode · 22K, 18K and 14K rates are calculated from 24K pure rate.':'Manual mode · enter exact rate values for each metal and purity.')+'</p></div><span class="pill">Retail</span></div>'+modeSwitch+'<form id="rateBookForm" oninput="this.dataset.dirty=\'1\'" onsubmit="saveRateBook(event)"><div class="grid">'
   +'<div class="field"><label>Gold Pure Rate · 24K · ₹/g *</label><input type="number" min="0" step=".01" name="gold24" required value="'+(r.gold24||'')+'" oninput="rateBookAutoCalc(this)"></div>'
   +'<div class="field"><label>Gold Pure Cash Rate · 24K · ₹/g</label><input type="number" min="0" step=".01" name="gold24Cash" value="'+(r.gold24Cash||'')+'"></div>'
   +'<div class="field"><label>Gold Board Rate · 22K · ₹/g *</label><input type="number" min="0" step=".01" name="gold22" required value="'+(r.gold22||'')+'"></div>'
   +'<div class="field"><label>Gold Rate · 18K · ₹/g *</label><input type="number" min="0" step=".01" name="gold18" required value="'+(r.gold18||'')+'"></div>'
   +'<div class="field"><label>Gold Rate · 14K · ₹/g *</label><input type="number" min="0" step=".01" name="gold14" required value="'+(r.gold14||'')+'"></div>'
   +'<div class="field"><label>Silver Pure Rate · ₹/g *</label><input type="number" min="0" step=".01" name="silver" required value="'+(r.silver||'')+'" oninput="rateBookAutoCalc(this)"></div>'
   +'<div class="field"><label>Silver Board Rate · ₹/g *</label><input type="number" min="0" step=".01" name="silverBoard" required value="'+(r.silverBoard||r.silver||'')+'"></div>'
   +'<div class="field"><label>Diamond Rate · 22K · ₹/g</label><input type="number" min="0" step=".01" name="diamond" value="'+(r.diamond||'')+'"></div>'
   +'<div class="field"><label>Date *</label><input type="date" name="rateDate" required value="'+date+'"></div><div class="field"><label>Entry Time *</label><select name="rateSlot"><option '+(slot==='AM'?'selected':'')+'>AM</option><option '+(slot==='PM'?'selected':'')+'>PM</option></select></div>'
   +'</div><p class="muted">Last updated: '+(r.updatedAt?new Date(r.updatedAt).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})+' IST':'No rates saved yet.')+'</p><div class="right"><button type="button" onclick="displayRateEntry()">Display</button> <button type="button" onclick="go(\'Dashboard\')">Back</button> <button class="primary">Save rates</button></div><p id="rateEntryDisplay" class="muted" aria-live="polite"></p></form></section>'
   +'<section class="panel"><h2>Retail Rate History</h2>'+(rows.length?table(['Date and time','Entry','24K Gold','24K Cash','22K Gold','18K Gold','14K Gold','Silver pure','Silver board','Diamond'],rows):'<div class="empty">Rate history appears here after the first save.</div>')+'</section>';
};
window.displayRateEntry=function(){const f=document.getElementById('rateBookForm');if(!f)return;const labels=['Gold 24K','Gold 24K Cash','Gold 22K','Gold 18K','Gold 14K','Silver pure','Silver board','Diamond'];const names=['gold24','gold24Cash','gold22','gold18','gold14','silver','silverBoard','diamond'];document.getElementById('rateEntryDisplay').textContent=labels.map((x,i)=>x+': '+rateMoney(f.elements[names[i]]?.value)).join('  ·  ')};
window.saveRateValues=function(form,slot){
  const f=new FormData(form),rates={gold24:n(f.get('gold24')),gold24Cash:n(f.get('gold24Cash')),gold22:n(f.get('gold22')),gold18:n(f.get('gold18')),gold14:n(f.get('gold14')),silver:n(f.get('silver')),silverBoard:n(f.get('silverBoard')),diamond:n(f.get('diamond')),oldSilver:n(db.rates.oldSilver),oldGold:n(db.rates.oldGold)};
  if(['gold24','gold22','gold18','gold14','silver','silverBoard'].some(k=>rates[k]<=0)){say('Enter the 24K, 22K, 18K, 14K and silver rates before saving.');return false}
  const now=new Date(),ist=istDateTime(now),date=String(f.get('rateDate')||ist.date),timeSlot=String(f.get('rateSlot')||'AM');rates.entryDate=date;rates.entrySlot=timeSlot;rates.updatedAt=now.toISOString();db.rates=Object.assign({},db.rates,rates);db.rateHistory.unshift({id:crypto.randomUUID(),date,time:ist.time,slot:timeSlot,createdAt:now.toISOString(),rates:Object.assign({},rates)});db.rateHistory=db.rateHistory.slice(0,100);save();return true;
};
window.saveRateBook=function(event){event.preventDefault();if(!saveRateValues(event.target))return;render();say('Rates saved.')};
window.updateHistoryView=function(){return header('A separate record of website updates and features.')+'<section class="panel"><h2>Current version</h2><p><b>Goldleaf v2.0.9</b> · 6 Nov 2026</p><p class="hint">Review the changes included in each website update here.</p></section><section class="panel"><h2>Update history</h2><article class="release-note"><h3>v2.0.9 · 6 Nov 2026 · Current</h3><ul><li>Settings now accepts custom jewellery purity values from 1 to 100, including decimal values.</li></ul></article><article class="release-note"><h3>v2.0.8 · 6 Nov 2026</h3><ul><li>Reworked Retail sales entry for mobile screens with larger controls, clear sections and natural scrolling.</li><li>Removed cloud-sync status from the Dashboard page view.</li></ul></article><article class="release-note"><h3>v2.0.7 · 6 Nov 2026</h3><ul><li>Prevented overlapping cloud checks and reduced background checks while keeping saves immediate.</li><li>Kept active entries open during remote updates and made hallmark charge typing update only its total.</li></ul></article><article class="release-note"><h3>v2.0.6 · 6 Nov 2026</h3><ul><li>Removed Customer switching and Customer sections from Party Ledger.</li><li>Kept Party Ledger and Party pages in Wholesale; all Customer pages stay in Retail.</li></ul></article><article class="release-note"><h3>v2.0.5 · 6 Nov 2026</h3><ul><li>Added optional HUID and Non-HUID hallmark charges to Wholesale Party Sales, calculated as pieces × charge per piece.</li><li>Added separate gold-gram and hallmark-rupee balances to Party Ledger and its PDF, with cash allocation and high-contrast balance cards.</li><li>Kept Party pages in Wholesale and Customer pages in Retail.</li></ul></article><article class="release-note"><h3>v2.0.4 · 6 Nov 2026</h3><ul><li>Made phone and laptop sync automatic on sign-in, saves and background refresh.</li><li>Removed the manual sync button from Settings.</li></ul></article><article class="release-note"><h3>v2.0.3 · 6 Nov 2026</h3><ul><li>Made both devices merge their local and cloud records during sign-in, saves and refresh.</li><li>Removed replace actions to protect records on both devices.</li></ul></article><article class="release-note"><h3>v2.0.2 · 6 Nov 2026</h3><ul><li>Prevented empty email/password submissions from reaching cloud sign-up as anonymous login attempts.</li><li>Added clearer first-account, verification and sign-in error instructions.</li></ul></article><article class="release-note"><h3>v2.0.1 · 6 Nov 2026</h3><ul><li>Added phone-to-cloud and cloud-to-laptop replacement steps with confirmation.</li><li>Made saves merge with the latest cloud ledger safely and refreshed open devices every 5 seconds.</li></ul></article><article class="release-note"><h3>v2.0.0 · 6 Nov 2026</h3><ul><li>Added automatic or manual 22K, 18K and 14K prices; removed the Old Gold rate field from Rate Book.</li><li>Updated Retail bills to use the Rate Book without showing a 24K rate box, and added Cash, Cheque and GPay collection details.</li><li>Expanded Customer and Party ledgers with purchase, payment, old gold, grams, pending balance and running balance reports, plus PDF/print and share actions.</li><li>Added same-account sync guidance, first-sign-in merging, manual sync and background refresh while the app is open.</li></ul></article><article class="release-note"><h3>v1.9.0 · 5 Nov 2026</h3><ul><li>Added a separate collected amount that reduces Retail customer balance and appears as a bill collection in the customer ledger and summary.</li><li>Improved Balance Due contrast and added Classic and Modern print templates for customer bills.</li></ul></article><article class="release-note"><h3>v1.8.0 · 5 Nov 2026</h3><ul><li>Fixed Retail Customer Sales Entry to keep bill details and balance visible without page scrolling.</li><li>Old Gold Exchange opens only from its button, and customer sales history opens separately.</li></ul></article><article class="release-note"><h3>v1.7.0 · 5 Nov 2026</h3><ul><li>Made Retail customer sales a single continuous view with account details, jewellery, calculations, discount and balance together.</li><li>Moved Old Gold Exchange into an optional panel and restored the simpler Wholesale party sale form.</li></ul></article><article class="release-note"><h3>v1.6.0 · 5 Nov 2026</h3><ul><li>Added separate Retail and Wholesale workspaces with matching navigation, accounts, sales, payments, ledgers and summaries.</li></ul></article><article class="release-note"><h3>v1.5.0 · 5 Nov 2026</h3><ul><li>Added one-screen customer and party bills with discounts, final balances and itemized old gold exchange.</li></ul></article><article class="release-note"><h3>v1.4.0 · 5 Nov 2026</h3><ul><li>Combined Party and Customer summary and ledger pages with separate Party and Customer tabs.</li></ul></article><article class="release-note"><h3>v1.3.0 · 5 Nov 2026</h3><ul><li>Combined Party Register and Customer Register on one Register page with Party and Customer tabs.</li></ul></article><article class="release-note"><h3>v1.2.0 · 5 Nov 2026</h3><ul><li>Added customer sale calculations, Rate Book, rate reminders, and website update history.</li></ul></article><article class="release-note"><h3>v1.1.0 · 5 Nov 2026</h3><ul><li>Added customer registration, separate rupee ledger and summary, themes and home-screen install support.</li></ul></article></section>'};

const v2PreviousSalesView=window.salesView;
function v2Historical24Rate(sale,purity){return n(sale?.ratePerGram)>0?n(sale.ratePerGram)*24/(Number(purity)||24):n(sale?.rate24)||v2RateForPurity(purity)*24/(Number(purity)||24)}
function v2HallmarkAmount(sale){return Math.round((n(sale?.hallmarkChargeAmount)||n(sale?.pieces)*n(sale?.hallmarkChargePerPiece))*100)/100}
function v2PartySaleView(){
  if(workspaceMode==='wholesale'&&typeof window.wholesalePartySaleView==='function'&&!edit)return window.wholesalePartySaleView();
  const x=db.sales.find(item=>item.id===edit&&ownerType(item)==='party'),when=x?.when||new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,16),city=accountCity(x?.partyId,'party');
  const products=db.products.map(item=>'<option '+(item===x?.product?'selected':'')+'>'+esc(item)+'</option>').join(''),purities=[...new Set([...db.partyPurities,...(x?[n(x.purity)]:[])])].map(item=>'<option value="'+item+'" '+(Number(item)===Number(x?.purity||92)?'selected':'')+'>'+item+'</option>').join('');
  const hallmarkTotal=v2HallmarkAmount(x),rate=n(x?.hallmarkChargePerPiece),type=x?.hallmarkType||'';
  const form=db.parties.length?'<form id="customerSaleForm" class="v2-party-sale-form" onsubmit="saveSale(event)"><input name="id" type="hidden" value="'+(x?.id||'')+'"><input name="accountType" type="hidden" value="party"><div class="grid">'
    +'<div class="field"><label>Party *</label>'+accountSelect('party',x?.partyId||'')+'</div><div class="field"><label>Place · automatic</label><input name="place" value="'+esc(city||'')+'" readonly></div>'
    +'<div class="field"><label>Date and time</label><input name="when" type="datetime-local" required value="'+when+'"></div><div class="field"><label>Product *</label><select name="product" required>'+products+'</select></div>'
    +'<div class="field"><label>Weight · g *</label><input name="weight" type="number" min=".001" step=".001" required value="'+(x?.weight||'')+'" oninput="calcSale(this.form)"></div><div class="field"><label>Pieces *</label><input name="pieces" type="number" min="1" step="1" required value="'+(x?.pieces||1)+'" oninput="calcSale(this.form)"></div>'
    +'<div class="field"><label>Purity · % *</label><select name="purity" required onchange="calcSale(this.form)">'+purities+'</select></div><div class="field"><label>Wastage · %</label><input name="wastage" type="number" min="0" step=".01" value="'+(x?.wastage||0)+'" oninput="calcSale(this.form)"></div>'
    +'<div class="field"><label>Hallmark type</label><select name="hallmarkType" onchange="calcHallmarkCharge(this.form)"><option value="" '+(!type?'selected':'')+'>No hallmark</option><option value="HUID" '+(type==='HUID'?'selected':'')+'>HUID</option><option value="Non-HUID" '+(type==='Non-HUID'?'selected':'')+'>Non-HUID</option></select></div><div class="field"><label>Hallmark charge per piece · ₹</label><input name="hallmarkChargePerPiece" type="number" min="0" step=".01" value="'+rate+'" oninput="calcHallmarkCharge(this.form)"></div>'
    +'<div class="field v2-hallmark-total"><label>Total hallmark charge</label><b id="partyHallmarkTotal">'+v2Money(hallmarkTotal)+'</b><small>Pieces × charge per piece</small></div><div class="field"><label>Product photo</label><input name="photo" type="file" accept="image/*"></div>'
    +'<div class="field wide v2-party-gold-total"><label>Payable pure gold</label><b id="partyGrossSale" style="font-size:20px;color:var(--green)">'+fmt(x?accountSaleValue(x):0)+' g</b></div></div><div class="right">'+(x?'<button type="button" onclick="edit=null;render()">Cancel</button>':'')+'<button class="primary">'+(x?'Save changes':'Save sale')+'</button></div></form>':'<div class="empty">Register a party before recording a sale.</div>';
  const rows=db.sales.filter(item=>ownerType(item)==='party').sort(whenCmp).map(item=>[whenShow(item),esc(accountName(item.partyId,'party')),esc(item.product),fmt(item.weight)+' g',item.pieces||1,n(item.purity).toFixed(2)+'%',n(item.wastage)+'%',item.hallmarkType||'—',v2Money(v2HallmarkAmount(item)),fmt(accountSaleValue(item))+' g','<button onclick="edit=\''+item.id+'\';render()">Edit</button>']);
  const partySales=db.sales.filter(item=>ownerType(item)==='party');
  if(rows.length)rows.push(['TOTAL · '+rows.length,'','',fmt(partySales.reduce((s,item)=>s+n(item.weight),0))+' g',partySales.reduce((s,item)=>s+n(item.pieces||1),0),'','','',v2Money(partySales.reduce((s,item)=>s+v2HallmarkAmount(item),0)),fmt(partySales.reduce((s,item)=>s+accountSaleValue(item),0))+' g','']);
  const totalWeight=partySales.reduce((s,item)=>s+n(item.weight),0),totalPieces=partySales.reduce((s,item)=>s+n(item.pieces||1),0),totalPure=partySales.reduce((s,item)=>s+accountSaleValue(item),0),totalHallmark=partySales.reduce((s,item)=>s+v2HallmarkAmount(item),0);
  const cards='<div class="cards">'
    +'<div class="card"><label>TOTAL WEIGHT ISSUED</label><b>'+fmt(totalWeight)+' g</b></div>'
    +'<div class="card"><label>TOTAL PIECES ISSUED</label><b>'+totalPieces+' pcs</b></div>'
    +'<div class="card"><label>PURE GOLD PAYABLE</label><b>'+fmt(totalPure)+' g</b></div>'
    +'<div class="card"><label>HALLMARK CHARGES</label><b>'+v2Money(totalHallmark)+'</b></div>'
    +'</div>';
  return header('Wholesale party sales. Enter purity as a percentage from 1 to 100; payable grams use weight × (purity + wastage) ÷ 100.')+cards+'<section class="panel"><h2>'+(x?'Edit party sale':'Party sales entry')+'</h2>'+form+'</section><section class="panel"><h2>Party sales history</h2>'+(rows.length?'<div class="rb-total-history">'+table(['Date','Party','Product','Weight','Pieces','Purity %','Wastage','Hallmark','Hallmark ₹','Payable g',''],rows)+'</div>':'<div class="empty">No party sales recorded yet.</div>')+'</section>';
}
window.refreshSalePrice=function(form){
  if(!form||form.elements.accountType.value!=='customer')return;
  const purity=n(form.elements.purity.value),perGram=v2RateForPurity(purity),base=purity>0?perGram*24/purity:0;
  form.elements.rate24.value=base.toFixed(4);if(form.elements.ratePerGram)form.elements.ratePerGram.value=perGram.toFixed(4);
  const label=form.querySelector('#salePurityRateLabel');if(label)label.textContent=perGram>0?rateMoney(perGram)+' / g · '+purity+'K from Rate Book':'Set rates in Rate Book';
  calcSale(form);
};
window.calcHallmarkCharge=function(form){if(!form)return;const total=Math.round(n(form.elements.pieces?.value)*n(form.elements.hallmarkChargePerPiece?.value)*100)/100,node=form.querySelector('#partyHallmarkTotal');if(node)node.textContent=v2Money(total)};
window.calcSale=function(form){
  if(!form)return;const customer=form.elements.accountType.value==='customer',rows=customer?exchangeRows(form):[],exchangeAmount=rows.reduce((a,x)=>a+x.amount,0),exchangePure=rows.reduce((a,x)=>a+x.pureGrams,0),discount=customer?n(form.elements.discount?.value):n(form.elements.partyDiscountGrams?.value);
  const totalLabel=form.querySelector('#exchangeAmountTotal');if(totalLabel)totalLabel.textContent=rateMoney(exchangeAmount);
  const pureLabel=form.querySelector('#exchangePureTotal');if(pureLabel)pureLabel.textContent=fmt(exchangePure)+' g';
  if(customer){
    const totals=customerSaleTotals({weight:form.elements.weight.value,purity:form.elements.purity.value,rate24:form.elements.rate24.value,wastage:form.elements.wastage.value,pieces:form.elements.pieces.value,makingPerPiece:form.elements.makingPerPiece.value,discount,gstEnabled:!!form.elements.gstEnabled?.checked,gstRate:n(form.elements.gstRate?.value),gstMode:form.elements.gstMode?.value});
    const net=totals.final-exchangeAmount,collected=n(form.elements.collectedAmount?.value),due=net-collected,set=(id,value)=>{const node=form.querySelector('#'+id);if(node)node.textContent=value};
    set('saleGoldAmount',rateMoney(totals.goldAmount));set('saleWastageAmount',rateMoney(totals.wastageAmount));set('saleMakingAmount',rateMoney(totals.makingTotal));set('saleSubtotal',rateMoney(totals.subtotal));set('saleAfterDiscount',rateMoney(totals.final));set('saleExchangeAmount',rateMoney(exchangeAmount));set('saleCollectedAmount',rateMoney(collected));set('saleBalanceAmount',rateMoney(Math.abs(due)));set('saleBalanceLabel',due<0?'Customer credit':due===0?'Balance settled':'Balance due');
    if(form.elements.amount)form.elements.amount.value=net.toFixed(2);
    const purityLabel=form.querySelector('#salePurityRateLabel');if(purityLabel)purityLabel.textContent=rateMoney(totals.purityRate)+' / g · '+form.elements.purity.value+'K from Rate Book';
  }else{
    const gross=n(form.elements.weight.value)*(n(form.elements.purity.value)+n(form.elements.wastage.value))/100,net=gross-discount-exchangePure,hallmark=Math.round(n(form.elements.pieces?.value)*n(form.elements.hallmarkChargePerPiece?.value)*100)/100,set=(id,value)=>{const node=form.querySelector('#'+id);if(node)node.textContent=value};
    set('partyGrossSale',fmt(gross)+' g');set('partyDiscountTotal',fmt(discount)+' g');set('partyExchangePure',fmt(exchangePure)+' g');set('partyNetLabel',net<0?'Gold balance in party favour':'Balance to collect');set('partyNetTotal',fmt(Math.abs(net))+' g');set('partyHallmarkTotal',v2Money(hallmark));
  }
};
window.salesView=function(){
  const x=db.sales.find(item=>item.id===edit),type=x?ownerType(x):moduleAccountType(),customer=type==='customer';
  if(!customer)return v2PartySaleView();
  const customers=db.customers,purity=Number(x?.purity||22),ratePerGram=x?(n(x.ratePerGram)||n(x.rate24)*purity/24):v2RateForPurity(purity),rate24=x?v2Historical24Rate(x,purity):(purity?ratePerGram*24/purity:0);
  const when=x?.when||new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,16),city=accountCity(x?.partyId,'customer'),dueInitial=n(x?.amount)-n(x?.collectedAmount);
  const items=x?.oldGoldItems?.length?x.oldGoldItems:[x?.exchangeProduct?{product:x.exchangeProduct,purity:x.exchangePurity,weight:x.exchangeWeight,testingPurity:x.exchangeTestingPurity,rate:x.exchangeRate}:{}];
  const products=db.products.map(item=>'<option '+(item===x?.product?'selected':'')+'>'+esc(item)+'</option>').join(''),purities=db.purities.map(item=>'<option value="'+item+'" '+(Number(item)===purity?'selected':'')+'>'+item+'K</option>').join('');
  const customerSelect=accountSelect('customer',x?.partyId||'');
  return '<div id="retailSaleScreen" class="retail-sale-screen v2-erp-screen"><header class="retail-sale-top"><div class="retail-title"><div class="eyebrow">GOLDLEAF · RETAIL ERP</div><h1>'+(x?'Edit customer invoice':'Customer Sales Invoice')+'</h1></div><div class="retail-sale-tools"><button type="button" aria-label="Dashboard" onclick="go(\'Dashboard\')">Home</button><button id="customerHistoryToggle" type="button" aria-label="Customer sales history" aria-expanded="false" onclick="toggleCustomerSalesHistory(true)">History</button><button type="button" aria-label="Rate Book" onclick="go(\'Rate Book\')">Rates</button><button type="button" aria-label="Print customer bill" onclick="toggleBillTemplatePicker(true)">Print</button><button id="themeToggle" class="theme-toggle" type="button" onclick="toggleTheme()">'+(appTheme==='dark'?'☀':'☾')+'</button></div></header>'
  +(customers.length?'<form id="customerSaleForm" class="retail-sale-form v2-erp-form" onsubmit="saveSale(event)"><input name="id" type="hidden" value="'+(x?.id||'')+'"><input name="accountType" type="hidden" value="customer"><input name="amount" type="hidden" value="'+(x?.amount||0)+'"><input name="place" type="hidden" value="'+esc(city)+'"><input name="rate24" type="hidden" value="'+rate24.toFixed(4)+'"><input name="ratePerGram" type="hidden" value="'+ratePerGram.toFixed(4)+'">'
    +'<div class="retail-sale-columns v2-erp-columns"><div class="retail-sale-left v2-erp-left"><section class="panel retail-sale-card v2-erp-card"><div class="v2-section-head"><span>01</span><h2>Customer & invoice</h2><b>INVOICE</b></div><div class="retail-account-grid"><div class="field retail-sale-field"><label>Customer *</label>'+customerSelect+'</div><div class="retail-city-field"><label>City</label><span id="customerCity">'+esc(city||'—')+'</span></div><div class="field retail-sale-field retail-when-field"><label>Invoice date & time</label><input name="when" type="datetime-local" required value="'+when+'"></div></div></section>'
    +'<section class="panel retail-sale-card retail-jewellery-card v2-erp-card"><div class="v2-section-head"><span>02</span><h2>New jewellery</h2><b>ITEM DETAILS</b></div><div class="retail-fields-grid"><div class="field retail-sale-field retail-product-field"><label>Product *</label><select name="product" required>'+products+'</select></div><div class="field retail-sale-field"><label>Weight · g *</label><input name="weight" type="number" min=".001" step=".001" required value="'+(x?.weight||'')+'" oninput="calcSale(this.form)"></div><div class="field retail-sale-field"><label>Pieces *</label><input name="pieces" type="number" min="1" step="1" required value="'+(x?.pieces||1)+'" oninput="calcSale(this.form)"></div><div class="field retail-sale-field"><label>Purity *</label><select name="purity" required onchange="refreshSalePrice(this.form)">'+purities+'</select></div><div class="field retail-sale-field"><label>Wastage · %</label><input name="wastage" type="number" min="0" step=".01" value="'+(x?.wastage||0)+'" oninput="calcSale(this.form)"></div><div class="field retail-sale-field"><label>Making / piece · ₹</label><input name="makingPerPiece" type="number" min="0" step=".01" value="'+(x?.makingPerPiece??0)+'" oninput="calcSale(this.form)"></div><div class="field retail-sale-field v2-applied-rate"><label>Applied '+purity+'K rate · ₹/g</label><span id="salePurityRateLabel">'+(ratePerGram>0?rateMoney(ratePerGram)+' / g · '+purity+'K from Rate Book':'Set rates in Rate Book')+'</span></div><div class="field retail-sale-field retail-photo-field"><label>Product photo</label><input name="photo" type="file" accept="image/*"></div></div><div class="retail-exchange-row"><span class="muted">Optional old jewellery credit</span><button id="oldGoldToggle" class="exchange-toggle" type="button" aria-expanded="false" aria-controls="oldGoldPanel" onclick="toggleOldGold(true)">＋ Old Gold Exchange</button></div></section></div>'
    +'<section class="panel retail-sale-card retail-summary-card v2-erp-card"><div class="v2-section-head"><span>03</span><h2>Bill totals & collection</h2><b>PAYMENT</b></div><div class="retail-summary-grid v2-bill-totals"><div><span>Gold value</span><b id="saleGoldAmount">'+rateMoney(x?.goldAmount||0)+'</b></div><div><span>Wastage</span><b id="saleWastageAmount">'+rateMoney(x?.wastageAmount||0)+'</b></div><div><span>Making charges</span><b id="saleMakingAmount">'+rateMoney(x?.makingTotal||0)+'</b></div><div><span>Before discount</span><b id="saleSubtotal">'+rateMoney(x?.subtotal||0)+'</b></div><div class="field retail-discount-field"><label>Discount · ₹</label><input name="discount" type="number" min="0" step=".01" value="'+(x?.discount||0)+'" oninput="calcSale(this.form)"></div><div><span>After discount</span><b id="saleAfterDiscount">'+rateMoney(x?.saleAmount||0)+'</b></div><div><span>Old gold credit</span><b id="saleExchangeAmount">'+rateMoney(x?.exchangeAmount||0)+'</b></div><div class="field retail-discount-field"><label>Collected · ₹</label><input name="collectedAmount" type="number" min="0" step=".01" value="'+(x?.collectedAmount||0)+'" oninput="calcSale(this.form)"></div><div class="field retail-sale-field v2-method"><label>Collection method *</label><select name="collectedMethod" required onchange="toggleCollectionReference(this.form)"><option '+((x?.collectedMethod||'Cash')==='Cash'?'selected':'')+'>Cash</option><option '+(x?.collectedMethod==='Cheque'?'selected':'')+'>Cheque</option><option '+(x?.collectedMethod==='GPay'?'selected':'')+'>GPay</option></select></div><div class="field retail-sale-field v2-reference"><label>Cheque / GPay reference</label><input name="collectedReference" value="'+esc(x?.collectedReference||'')+'" placeholder="Optional transaction number"></div><div class="sale-final retail-balance v2-balance"><span id="saleBalanceLabel">'+(dueInitial<0?'Customer credit':dueInitial===0?'Balance settled':'Balance due')+'</span><b id="saleBalanceAmount">'+rateMoney(Math.abs(dueInitial))+'</b></div></div><p class="muted v2-rate-note">Invoice gold price uses the selected purity rate from Rate Book. No per-bill 24K rate entry.</p></section></div>'
    +'<div class="retail-sale-actions">'+(x?'<button type="button" onclick="edit=null;render()">Cancel</button>':'')+'<button class="primary" type="submit">'+(x?'Save invoice changes':'Save sales invoice')+'</button></div>'
    +'<div id="oldGoldPanel" class="retail-modal-backdrop hidden" aria-hidden="true" onclick="if(event.target===this)toggleOldGold(false)"><section class="retail-modal" role="dialog" aria-modal="true" aria-labelledby="oldGoldTitle"><div class="retail-modal-head"><div><h2 id="oldGoldTitle">Old Gold Exchange</h2><p>Enter testing purity manually from 1 to 100.</p></div><button type="button" aria-label="Close old gold exchange" onclick="toggleOldGold(false)">Close</button></div><div class="retail-modal-scroll"><div class="exchange-heading"><span class="muted">Amount = weight × testing purity ÷ 100 × rate.</span><button type="button" onclick="addExchangeLine()">＋ Add item</button></div><div id="oldGoldLines">'+items.map((item,index)=>exchangeLineMarkup(item,index)).join('')+'</div><div class="exchange-total"><span>Total old gold amount</span><b id="exchangeAmountTotal">'+rateMoney(x?.exchangeAmount||0)+'</b></div><p class="muted">Pure gold credit: <b id="exchangePureTotal">'+fmt(x?.exchangePureGrams||0)+' g</b></p></div><div class="retail-modal-actions"><button type="button" class="primary" onclick="toggleOldGold(false)">Done</button></div></section></div>'
    +'</form>':'<section class="panel retail-sale-empty"><h2>Register a customer first</h2><p>Customer names from Retail Register appear here.</p><button type="button" class="primary" onclick="go(\'Register\')">Open Customer Register</button></section>')
    +'<section class="panel v2-history-card"><h2>Customer invoice history</h2>'+table(['Date','Customer','Item','Weight','Sale value','Old gold','Collected','Pending',''],db.sales.filter(s=>ownerType(s)==='customer').sort(whenCmp).map(s=>[whenShow(s),esc(accountName(s.partyId,'customer')),esc(s.product),fmt(s.weight)+' g',rateMoney(s.saleAmount??(n(s.amount)+n(s.exchangeAmount))),rateMoney(s.exchangeAmount),rateMoney(s.collectedAmount),rateMoney(n(s.amount)-n(s.collectedAmount)),'<button onclick="edit=\''+s.id+'\';render()">Edit</button>']))+'</section>'
    +'<div id="customerHistoryPanel" class="retail-modal-backdrop hidden" aria-hidden="true"><section class="retail-modal retail-history-modal" role="dialog"><div class="retail-modal-head"><div><h2>Customer invoice history</h2></div><button type="button" onclick="toggleCustomerSalesHistory(false)">Close</button></div><div class="retail-modal-scroll">'+table(['Date','Customer','Item','Sale value','Old gold','Collected','Pending',''],db.sales.filter(s=>ownerType(s)==='customer').sort(whenCmp).map(s=>[whenShow(s),esc(accountName(s.partyId,'customer')),esc(s.product),rateMoney(s.saleAmount??(n(s.amount)+n(s.exchangeAmount))),rateMoney(s.exchangeAmount),rateMoney(s.collectedAmount),rateMoney(n(s.amount)-n(s.collectedAmount)),'<button onclick="toggleCustomerSalesHistory(false);edit=\''+s.id+'\';render()">Edit</button>']))+'</div></section></div>'
    +'<div id="billTemplatePanel" class="retail-modal-backdrop hidden" aria-hidden="true"><section class="retail-modal bill-template-modal" role="dialog"><div class="retail-modal-head"><div><h2>Choose a bill template</h2><p>Select a layout to open the print dialog.</p></div><button type="button" onclick="toggleBillTemplatePicker(false)">Close</button></div><div class="bill-template-options"><button type="button" onclick="printCustomerSaleBill(\'classic\')"><span class="bill-template-preview preview-classic">GOLDFLEAF<br><small>SALES BILL</small></span><b>Classic</b><span>Traditional gold border and clear totals</span></button><button type="button" onclick="printCustomerSaleBill(\'modern\')"><span class="bill-template-preview preview-modern">GOLDFLEAF<br><small>INVOICE</small></span><b>Modern</b><span>Clean header with compact item summary</span></button></div></section></div>'
  +'</div>';
};
window.toggleCollectionReference=function(form){const field=form?.querySelector('.v2-reference');if(!field)return;const method=form.elements.collectedMethod.value;field.classList.toggle('hidden',method==='Cash');const label=field.querySelector('label');if(label)label.textContent=method==='Cheque'?'Cheque number (optional)':'GPay reference (optional)'};
window.saveSale=async function(event){
  event.preventDefault();const form=event.target,f=new FormData(form),id=f.get('id'),old=db.sales.find(s=>s.id===id),type=f.get('accountType')||'party',customer=type==='customer';
  if(id&&!(await glModalConfirm('Save changes to this sales bill?')))return;
  if(!account(f.get('partyId'),type))return say('Select a registered '+(customer?'customer':'party')+'.');
  const weight=n(f.get('weight')),purity=n(f.get('purity')),pieces=n(f.get('pieces')),wastage=n(f.get('wastage')),rate24=n(f.get('rate24')),ratePerGram=customer?n(f.get('ratePerGram')):0,makingPerPiece=n(f.get('makingPerPiece')),discount=customer?n(f.get('discount')):n(f.get('partyDiscountGrams')),collectedAmount=customer?n(f.get('collectedAmount')):0,collectionMethod=customer?(f.get('collectedMethod')||'Cash'):'',collectionReference=customer?String(f.get('collectedReference')||'').trim():'',hallmarkType=customer?'':String(f.get('hallmarkType')||''),hallmarkChargePerPiece=customer?0:n(f.get('hallmarkChargePerPiece')),hallmarkChargeAmount=customer?0:Math.round(pieces*hallmarkChargePerPiece*100)/100;
  if(weight<=0||purity<=0||pieces<1||wastage<0)return say('Enter a valid weight, pieces, purity and wastage.');
  if(customer&&(rate24<=0||ratePerGram<=0||makingPerPiece<0||discount<0||collectedAmount<0))return say('Set a valid Rate Book price and check making charge, discount and collection.');
  if(!customer&&(hallmarkChargePerPiece<0||(hallmarkChargePerPiece>0&&!hallmarkType)))return say('Choose HUID or Non-HUID when entering a hallmark charge.');
  const totals=customer?customerSaleTotals({weight,purity,rate24,wastage,pieces,makingPerPiece,discount,gstEnabled:f.has('gstEnabled'),gstRate:n(f.get('gstRate')),gstMode:f.get('gstMode')}):null;
  if(customer&&discount>totals.subtotal)return say('Discount cannot be greater than the amount before discount.');
  const lines=customer?exchangeRows(form).filter(item=>item.hasEntry):(old?.oldGoldItems||[]);
  if(customer)for(const item of lines)if(!item.product||!item.purity||item.weight<=0||item.testingPurity<1||item.testingPurity>100||item.rate<=0)return say('Complete each old gold item with product, weight, testing purity from 1 to 100, and rate.');
  const exchangeAmount=customer?Math.round(lines.reduce((sum,item)=>sum+item.amount,0)*100)/100:n(old?.exchangeAmount),exchangePure=customer?lines.reduce((sum,item)=>sum+item.pureGrams,0):n(old?.exchangePureGrams),saleAmount=customer?Math.round(totals.final*100)/100:0,partyGross=weight*(purity+wastage)/100,partyNet=Math.round((partyGross-discount-exchangePure)*1000)/1000,netAmount=Math.round((saleAmount-exchangeAmount)*100)/100;
  if(customer&&collectedAmount>Math.max(0,netAmount))return say('Collected amount cannot be greater than the balance after old gold exchange.');
  const commit=photo=>{const saved=Object.assign({},old||{},{id:id||crypto.randomUUID(),partyId:f.get('partyId'),accountType:type,when:f.get('when'),product:f.get('product'),weight,pieces,purity,wastage,rate24:customer?rate24:0,ratePerGram:customer?ratePerGram:0,makingPerPiece:customer?makingPerPiece:0,discount:customer?discount:0,collectedAmount:customer?Math.round(collectedAmount*100)/100:0,collectedMethod:collectionMethod,collectedReference:collectionReference,partyDiscountGrams:customer?0:discount,hallmarkType,hallmarkChargePerPiece,hallmarkChargeAmount,saleAmount,amount:customer?netAmount:0,partyNetGrams:customer?null:partyNet,exchangeAmount,exchangePureGrams:exchangePure,oldGoldItems:lines.map(item=>({product:item.product,purity:item.purity,weight:item.weight,testingPurity:item.testingPurity,rate:item.rate,amount:item.amount,pureGrams:item.pureGrams})),photo:photo||(old&&old.photo)||''});
    if(customer)Object.assign(saved,{gstEnabled:totals.gstEnabled,gstRate:totals.gstRate,gstMode:totals.gstMode,gstAmount:totals.gstAmount,cgst:totals.cgst,sgst:totals.sgst,igst:totals.igst,taxableValue:totals.taxableValue,hsn:String(f.get('hsn')||'').trim(),pureGoldGrams:totals.pureGold,wastageGrams:totals.wastageGold,goldAmount:totals.goldAmount,wastageAmount:totals.wastageAmount,makingTotal:totals.makingTotal,subtotal:totals.subtotal});
    if(id)db.sales[db.sales.findIndex(item=>item.id===id)]=saved;else db.sales.push(saved);edit=null;save();render();say('Sales invoice saved with balance and collection details.')};
  const file=form.querySelector('input[name="photo"]')?.files[0];if(file){const reader=new FileReader();reader.onload=()=>commit(reader.result);reader.readAsDataURL(file)}else commit('');
};
window.toggleCustomerPaymentReference=function(){const method=document.getElementById('customerPaymentMethod')?.value,field=document.getElementById('customerPaymentReferenceField');if(field)field.classList.toggle('hidden',method==='Cash')};
const v2OriginalPayVal=payVal,v2OriginalTogglePay=window.togglePay;
window.payVal=function(item){return ownerType(item)==='party'&&item.kind==='Cash'&&item.cashPurpose==='hallmark'?0:v2OriginalPayVal(item)};
window.accountPaymentValue=function(item){
  if(ownerType(item)==='customer'){
    if(item?.retailKind==='metal')return 0;
    if(item?.retailKind==='return'){
      // Deduct ONLY refunds and direct salesReturnAllocations (NOT advanceAllocations, because sale.amount already debits pre-advance bill value!)
      const viaSrAlloc=(db.sales||[]).filter(s=>s&&s.accountType==='customer').reduce((sum,s)=>sum+(s.salesReturnAllocations||[]).filter(a=>a.returnId===item.id).reduce((aSum,a)=>aSum+n(a.amount),0),0);
      const legacyInBill=(viaSrAlloc===0&&item.appliedToSaleId)?n(item.amount):0;
      return Math.max(0,n(item.amount)-n(item.refundAmount)-viaSrAlloc-legacyInBill);
    }
    return n(item.amount);
  }
  return payVal(item);
};
window.togglePay=function(form){if(v2OriginalTogglePay)v2OriginalTogglePay(form);if(!form)return;const customer=form.elements.accountType?.value==='customer',isCash=!customer&&form.elements.kind?.value==='Cash',purpose=form.elements.cashPurpose?.value||'gold';form.querySelectorAll('.cash-purpose').forEach(field=>field.classList.toggle('hidden',!isCash));form.querySelectorAll('.cash-rate').forEach(field=>field.classList.toggle('hidden',!isCash||purpose==='hallmark'));if(form.elements.rate)form.elements.rate.required=isCash&&purpose==='gold';const calc=form.querySelector('#payCalc');if(calc)calc.textContent=customer?'₹ '+n(form.elements.amount.value).toFixed(2):isCash?purpose==='hallmark'?v2Money(form.elements.amount.value):fmt(n(form.elements.amount.value)/n(form.elements.rate.value))+' g':fmt(n(form.elements.weight.value)*n(form.elements.purity.value)/100)+' g'};
window.paymentsView=function(){
  const type=moduleAccountType(),customer=type==='customer',x=db.payments.find(item=>item.id===edit&&ownerType(item)===type),accounts=customer?db.customers:db.parties;
  const records=[...db.payments.filter(item=>ownerType(item)===type).map(item=>Object.assign({},item,{source:'Payment'})),...(customer?db.sales.filter(item=>saleCollectionValue(item)>0).map(item=>Object.assign({},item,{kind:'Bill collection',amount:item.collectedAmount,method:item.collectedMethod||'Cash',reference:item.collectedReference||'',source:'Bill collection',isBillCollection:true})):[])].sort(whenCmp);
  const rows=records.map(item=>customer?[whenShow(item),esc(accountName(item.partyId,type)),item.source==='Bill collection'?'Bill collection · '+esc(item.product):'Customer payment',esc(item.method||item.kind||'Cash'),rateMoney(item.amount),esc(item.reference||'—'),item.isBillCollection?'Bill invoice':'<button onclick="edit=\''+item.id+'\';render()">Edit</button>']:[whenShow(item),esc(accountName(item.partyId,type)),esc(item.kind),item.kind==='Cash'?'₹ '+n(item.amount).toFixed(2):fmt(item.weight)+' g',item.kind==='Cash'?'₹ '+n(item.rate).toFixed(2)+'/g':n(item.purity).toFixed(2)+'%',item.cashPurpose==='hallmark'?'₹ '+n(item.amount).toFixed(2)+' · Hallmark':fmt(accountPaymentValue(item))+' g','<button onclick="edit=\''+item.id+'\';render()">Edit</button>']);
  if(rows.length){
    const total=customer?rateMoney(records.reduce((s,item)=>s+n(item.amount),0)):fmt(records.filter(item=>item.cashPurpose!=='hallmark').reduce((s,item)=>s+accountPaymentValue(item),0))+' g gold · '+rateMoney(records.filter(item=>item.cashPurpose==='hallmark').reduce((s,item)=>s+n(item.amount),0))+' hallmark';
    rows.push(['TOTAL · '+records.length,'','','','',customer?'':total,'']);
    if(customer){rows[rows.length-1][4]=total;rows[rows.length-1][5]='';}
  }
  const currentMethod=x?.kind==='Cheque'||x?.kind==='GPay'?x.kind:'Cash';
  const customerFields='<input name="kind" type="hidden" value="'+currentMethod+'"><div class="field"><label>Payment method *</label><select id="customerPaymentMethod" name="paymentMethod" required onchange="toggleCustomerPaymentReference()"><option '+(currentMethod==='Cash'?'selected':'')+'>Cash</option><option '+(currentMethod==='Cheque'?'selected':'')+'>Cheque</option><option '+(currentMethod==='GPay'?'selected':'')+'>GPay</option></select></div><div class="field"><label>Amount received · ₹ *</label><input name="amount" type="number" min=".01" step=".01" required value="'+(x?.amount||'')+'"></div><div id="customerPaymentReferenceField" class="field '+(currentMethod==='Cash'?'hidden':'')+'"><label>Cheque / GPay reference</label><input name="reference" value="'+esc(x?.reference||'')+'" placeholder="Optional transaction number"></div><div class="field"><label>Credit to customer · ₹</label><b id="payCalc">'+rateMoney(x?.amount)+'</b></div>';
  const partyFields='<div class="field"><label>Payment type</label><select name="kind" onchange="togglePay(this.form)"><option '+(x?.kind==='Metal Bar'?'selected':'')+'>Metal Bar</option><option '+(x?.kind==='Old Scrap'?'selected':'')+'>Old Scrap</option><option '+(x?.kind==='Cash'?'selected':'')+'>Cash</option></select></div><div class="field metal '+(x?.kind==='Cash'?'hidden':'')+'"><label>Gross weight · g *</label><input name="weight" type="number" min=".001" step=".001" value="'+(x?.weight||'')+'" oninput="togglePay(this.form)"></div><div class="field metal '+(x?.kind==='Cash'?'hidden':'')+'"><label>Testing purity · % *</label><input name="purity" type="number" min="1" max="100" step=".01" value="'+(x?.purity||'')+'" oninput="togglePay(this.form)"></div><div class="field cash '+(x?.kind==='Cash'?'':'hidden')+'"><label>Cash amount · ₹ *</label><input name="amount" type="number" min=".01" step=".01" value="'+(x?.amount||'')+'" oninput="togglePay(this.form)"></div><div class="field cash-rate '+(x?.kind==='Cash'?'':'hidden')+'"><label>24K rate · ₹/g *</label><input name="rate" type="number" min=".01" step=".01" value="'+(x?.rate||'')+'" oninput="togglePay(this.form)"></div><div class="field"><label>Pure credit · g</label><b id="payCalc">'+fmt(x?payVal(x):0)+' g</b></div>';
  return header(customer?'Customer receipts in rupees, with payment method and reference.':'Party receipts calculated as pure-gram credit.')+'<section class="panel v2-payment-panel"><div class="v2-panel-head"><h2>'+(x?'Edit payment':customer?'Customer payment':'Party payment')+'</h2>'+(!customer?'<span class="pill">Wholesale · grams</span>':'<span class="pill">Retail · rupees</span>')+'</div>'+(accounts.length?'<form onsubmit="savePay(event)"><input name="id" type="hidden" value="'+(x?.id||'')+'"><input name="accountType" type="hidden" value="'+type+'"><div class="grid"><div class="field"><label>'+(customer?'Customer':'Party')+' *</label>'+accountSelect(type,x?.partyId||'')+'</div><div class="field"><label>Date and time</label><input name="when" type="datetime-local" required value="'+(x?.when||new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,16))+'"></div>'+(customer?customerFields:partyFields)+'</div><div class="right">'+(x?'<button type="button" onclick="edit=null;render()">Cancel</button>':'')+'<button class="primary">'+(x?'Save changes':'Save payment')+'</button></div></form>':'<div class="empty">Register a '+(customer?'customer':'party')+' before adding payments.</div>')+'</section><section class="panel"><h2>'+moduleAccountLabel()+' payment history</h2>'+(rows.length?'<div class="rb-total-history">'+table(customer?['Date','Customer','Source','Method','Amount','Reference','Action']:['Date','Party','Type','Gross / amount','Testing / rate','Pure credit','Action'],rows)+'</div>':'<div class="empty">No payments recorded yet.</div>')+'</section>';
};
const v2OriginalPaymentsView=window.paymentsView;
window.paymentsView=function(){
  const type=moduleAccountType(),customer=type==='customer',x=db.payments.find(item=>item.id===edit&&ownerType(item)===type);let html=v2OriginalPaymentsView();
  if(customer)return html;
  const selected=x?.cashPurpose||'gold',purpose='<div class="field cash-purpose '+(x?.kind==='Cash'?'':'hidden')+'"><label>Apply this cash to *</label><select name="cashPurpose" onchange="togglePay(this.form)"><option value="gold" '+(selected==='gold'?'selected':'')+'>Gold balance · convert to grams</option><option value="hallmark" '+(selected==='hallmark'?'selected':'')+'>Hallmark amount balance · ₹</option></select></div>';
  html=html.replace(/<div class="field cash[^\"]*"><label>Cash amount · ₹ \*<\/label>[\s\S]*?<\/div>/,match=>match+purpose);
  html=html.replace(/Pure credit/g,'Gold credit / amount balance');
  setTimeout(()=>{const form=document.querySelector('.v2-payment-panel form');if(form)togglePay(form)},0);return html;
};
window.savePay=async function(event){
  event.preventDefault();const f=new FormData(event.target),id=f.get('id'),type=f.get('accountType')||moduleAccountType(),customer=type==='customer';
  if(id&&!(await glModalConfirm('Save changes to this payment?')))return;
  const accountId=f.get('partyId');if(!account(accountId,type))return say('Select a registered '+(customer?'customer':'party')+'.');
  const kind=customer?(f.get('paymentMethod')||'Cash'):f.get('kind'),cashPurpose=!customer&&kind==='Cash'?(f.get('cashPurpose')||'gold'):'',item={id:id||crypto.randomUUID(),partyId:accountId,accountType:type,when:f.get('when'),kind,weight:n(f.get('weight')),purity:n(f.get('purity')),amount:n(f.get('amount')),rate:n(f.get('rate')),cashPurpose,reference:String(f.get('reference')||'').trim(),method:kind};
  if(customer&&item.amount<=0)return say('Enter a payment amount greater than zero.');
  if(!customer&&kind==='Cash'&&item.amount<=0)return say('Enter a cash amount greater than zero.');
  if(!customer&&kind==='Cash'&&cashPurpose==='gold'&&item.rate<=0)return say('Enter a 24K rate to convert the cash to gold grams.');
  if(!customer&&kind!=='Cash'&&(item.weight<=0||item.purity<1||item.purity>100))return say('Enter a weight and testing purity from 1 to 100.');
  if(id)db.payments[db.payments.findIndex(payment=>payment.id===id)]=item;else db.payments.push(item);edit=null;save();render();say('Payment saved.');
};
window.tx=function(id,type='party'){
  const saleRows=db.sales.filter(item=>item.partyId===id&&ownerType(item)===type&&inPeriod(item.when)).map(item=>Object.assign({},item,{type:'Sale',desc:item.product,amount:accountSaleValue(item)}));
  const billReceipts=type==='customer'?db.sales.filter(item=>item.partyId===id&&saleCollectionValue(item)>0&&inPeriod(item.when)).map(item=>{const method=item.collectedMethod||'Cash',reference=item.collectedReference?' · '+item.collectedReference:'';return Object.assign({},item,{type:'Payment',kind:'Bill collection',method,reference,desc:'Bill collection · '+item.product+' · '+method+reference,amount:-saleCollectionValue(item),isBillCollection:true})}):[];
  const payments=db.payments.filter(item=>item.partyId===id&&ownerType(item)===type&&inPeriod(item.when)).map(item=>{const method=item.method||item.kind||'Cash',reference=item.reference?' · '+item.reference:'';return Object.assign({},item,{type:'Payment',kind:method,method,desc:type==='customer'?method+' payment'+reference:method,amount:-accountPaymentValue(item)})});
  return [...saleRows,...billReceipts,...payments].sort((a,b)=>whenStr(a).localeCompare(whenStr(b)));
};
function v2RetailPureWeight(x){const itemPure=i=>String(i.metalType||'').toLowerCase()==='silver'?0:n(i.netWeight)*(n(i.purity)>24?n(i.purity)/100:n(i.purity)/24);return x.invoiceItems?.length?x.invoiceItems.reduce((s,i)=>s+itemPure(i),0):(String(x.metalType||'').toLowerCase()==='silver'?0:n(x.weight)*(n(x.purity)>24?n(x.purity)/100:n(x.purity)/24))}
function v2RetailPurityText(x){return x.purityLabel||n(x.purity)+'K'}
function v2BillPending(x){return window.rbInvoiceBalance?rbInvoiceBalance(x):n(x.amount)-saleCollectionValue(x)}
function v2CollectionByMethod(x,method){return x.collections?.length?x.collections.filter(c=>c.method===method).reduce((s,c)=>s+n(c.amount),0):(x.collectedMethod||'Cash')===method?saleCollectionValue(x):0}
function v2Money(value){return '₹ '+n(value).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2})}
function v2OldGoldWeight(sale){return (sale.oldGoldItems||[]).reduce((sum,item)=>sum+n(item.weight),0)}
function v2OldGoldDetails(sale){return (sale.oldGoldItems||[]).map(item=>esc(item.product||'Old jewellery')+' '+fmt(item.weight)+'g @ '+n(item.testingPurity).toFixed(1)+'%').join(', ')||'—'}
function v2SalePurchase(item){return item.saleAmount!==undefined&&item.saleAmount!==null?n(item.saleAmount):n(item.amount)+n(item.exchangeAmount)}
function v2LedgerSummary(entity,type,rows,closing){
  const sales=db.sales.filter(item=>ownerType(item)===type&&item.partyId===entity.id&&inPeriod(item.when)),payments=db.payments.filter(item=>ownerType(item)===type&&item.partyId===entity.id&&inPeriod(item.when));
  const money=type==='customer',gross=sales.reduce((sum,item)=>sum+n(item.weight),0),pure=sales.reduce((sum,item)=>sum+v2RetailPureWeight(item),0),purchase=sales.reduce((sum,item)=>sum+v2SalePurchase(item),0),oldWeight=sales.reduce((sum,item)=>sum+v2OldGoldWeight(item),0),oldValue=sales.reduce((sum,item)=>sum+n(item.exchangeAmount),0),collected=sales.reduce((sum,item)=>sum+saleCollectionValue(item),0),otherPaid=payments.reduce((sum,item)=>sum+(item.retailKind==='return'?0:accountPaymentValue(item)),0),paid=collected+otherPaid;
  const summary=money?'<div class="cards v2-ledger-stats">'+card('GOLD TAKEN',fmt(gross)+' g')+card('PURE GOLD EQUIVALENT',fmt(pure)+' g')+card('PURCHASE VALUE',v2Money(purchase))+card('OLD GOLD GIVEN',fmt(oldWeight)+' g · '+v2Money(oldValue))+card('TOTAL AMOUNT PAID',v2Money(paid))+card('AMOUNT PENDING',v2Money(closing))+'</div>':'<div class="cards v2-ledger-stats">'+card('GOLD TAKEN',fmt(gross)+' g')+card('PURE PAYABLE',fmt(sales.reduce((sum,item)=>sum+accountSaleValue(item),0))+' g')+card('PAYMENTS CREDITED',fmt(-rows.filter(row=>row.type==='Payment').reduce((sum,row)=>sum+row.amount,0))+' g')+card('BALANCE PENDING',fmt(closing)+' g')+'</div>';
  return summary;
}
window.ledgerView=function(){const type=workspaceMode==='retail'?'customer':'party';ledgerType=type;return type==='customer'?ledgerPage('customer'):v2PartyLedgerPage()};
window.customerLedgerView=function(){return ledgerPage('customer')};
window.ledgerPage=function(type){
  const key=type==='customer'?'customer':'party',entity=account(filter[key],type),money=type==='customer',label=money?'customer':'party',accounts=money?db.customers:db.parties,unit=money?'₹':'g';
  if(!entity){const list=accounts.map(item=>{const current=bal(item.id,type);return [esc(item.name),esc(accountCity(item.id,type)||'—'),money?accountOpening(item,type).toFixed(2):fmt(accountOpening(item,type)),money?v2Money(current):fmt(current)+' g','<button onclick="filter.'+key+'=\''+item.id+'\';render()">Open ledger</button>']});return header('Choose a '+label+' to open its complete transaction report.')+'<section class="panel"><h2>'+label.charAt(0).toUpperCase()+label.slice(1)+' ledger filters</h2>'+controls(type)+(list.length?table([money?'Customer':'Party','City',money?'Opening ₹':'Opening g',money?'Current balance':'Current balance g',''],list):'<div class="empty">Register a '+label+' first.</div>')+'</section>'}
  const rows=tx(entity.id,type),opening=accountOpening(entity,type)+openingBefore(entity.id,type);let closing=opening;
  const summaryClosing=rows.reduce((sum,row)=>sum+row.amount,opening);
  const stats=v2LedgerSummary(entity,type,rows,summaryClosing);
  const headings=money?['Date & Time','Doc / Bill #','Type','Jewellery Items Purchased','Gross g','Net g','Purchase Value ₹','Old Gold Given','Payment / Method','Amount Paid ₹','Bill Pending ₹','Running Balance ₹','Actions']:['Date & Time','Voucher #','Type','Product / Payment Details','Gold Weight g','Purity / Testing','Wastage','Sale Debit g','Payment Gross / Amount','Payment Rate / Test','Pure Credit g','Running Balance g'];
  const tableRows=rows.map(row=>{
    closing+=row.amount;
    if(money){
      if(row.type==='Sale'){
        const purchase=v2SalePurchase(row),billPending=v2BillPending(row),old=row.exchangeAmount?fmt(v2OldGoldWeight(row))+' g · '+v2Money(row.exchangeAmount)+' <small>('+v2OldGoldDetails(row)+')</small>':'—';
        let method='—';
        if(row.collections?.length){
          method=row.collections.map(c=>esc(c.method)+': '+v2Money(c.amount)+(c.reference?' ('+esc(c.reference)+')':'')).join(' · ');
        } else if(saleCollectionValue(row)){
          method=esc(row.collectedMethod||'Cash')+(row.collectedReference?' · '+esc(row.collectedReference):'');
        }
        let itemsPurchased='';
        if(row.invoiceItems?.length){
          itemsPurchased=row.invoiceItems.map(i=>'<b>'+esc(i.product||'Item')+'</b> ('+fmt(i.netWeight||i.grossWeight)+'g, '+(i.purity||22)+(n(i.purity)>24?'%':'K')+')').join(', ');
        } else {
          itemsPurchased='<b>'+esc(row.product||'Jewellery')+'</b> <small>· '+esc(v2RetailPurityText(row))+' · '+esc(row.wastageLabel||n(row.wastage)+'%')+' wastage</small>';
        }
        const billGross = row.invoiceItems?.length ? row.invoiceItems.reduce((s,i)=>s+n(i.grossWeight),0) : n(row.weight);
        const billNet = row.invoiceItems?.length ? row.invoiceItems.reduce((s,i)=>s+n(i.netWeight),0) : n(row.weight);
        return [
          whenShow(row),
          '<b>'+esc(row.documentNo||'Bill')+'</b>',
          '<span class="pill">Sale</span>',
          itemsPurchased,
          fmt(billGross)+' g',
          fmt(billNet)+' g',
          '<b style="color:var(--green,#18392a)">'+v2Money(purchase)+'</b>',
          old,
          method,
          saleCollectionValue(row)?v2Money(saleCollectionValue(row)):'—',
          billPending>0?'<b style="color:#b45309">'+v2Money(billPending)+'</b>':'<span style="color:#059669">Paid</span>',
          '<b>'+v2Money(closing)+'</b>',
          '<div class="gl-icon-act-bar"><button type="button" class="gl-icon-act" data-gl-ico="view" title="View / Print Bill" aria-label="View or Print Bill" onclick="rbPrintSavedSale(\''+esc(row.id)+'\')">👁️</button><button type="button" class="gl-icon-act" data-gl-ico="edit" title="Edit Bill" aria-label="Edit Bill" onclick="rbEdit(\''+esc(row.id)+'\')">✏️</button><button type="button" class="gl-icon-act danger" data-gl-ico="del" title="Delete Bill" aria-label="Delete Bill" onclick="rbDeleteSale(\''+esc(row.id)+'\')">🗑️</button></div>'
        ];
      }
      if(row.retailKind==='return'){
        const origRec=(db.payments||[]).find(p=>p.id===row.id)||{};const settleNote=origRec.appliedToBillNo?('Adjusted in Bill '+esc(origRec.appliedToBillNo)):(n(origRec.refundAmount)>0?('Refunded '+v2Money(origRec.refundAmount)+' ('+esc(origRec.refundMethod||'Cash')+')'):'Account credit');return [whenShow(row),esc(row.documentNo||'Return'),'<span class="pill">Sales return</span>',esc(origRec.product||row.desc),fmt(-n(origRec.returnWeight||row.returnWeight))+' g',fmt(-n(origRec.returnWeight||row.returnWeight))+' g',v2Money(-n(origRec.amount||Math.abs(row.amount))),'—',settleNote,n(origRec.refundAmount)>0?v2Money(origRec.refundAmount):'—','—','<b>'+v2Money(closing)+'</b>','—'];
      }
      const method=esc(row.method||row.kind||'Cash'),reference=row.reference?' · '+esc(row.reference):'';
      return [
        whenShow(row),
        esc(row.documentNo||'Recpt'),
        '<span class="pill" style="background:#e0f2fe;color:#0369a1">'+(row.isBillCollection?'Bill collection':row.retailKind?esc(row.kind):'Payment')+'</span>',
        esc(row.desc||method),
        '—','—','—','—',
        method+reference,
        '<b style="color:#0284c7">'+v2Money(-row.amount)+'</b>',
        '—',
        '<b>'+v2Money(closing)+'</b>',
        '<div class="gl-icon-act-bar"><button type="button" class="gl-icon-act" data-gl-ico="pos" title="Print Receipt" aria-label="Print Receipt" onclick="rbPrintSavedReceipt(\''+esc(row.id)+'\')">🧾</button></div>'
      ];
    }
    const sale=row.type==='Sale',grossPay=!sale&&row.kind!=='Cash'?fmt(row.weight)+' g':!sale?'₹ '+n(row.amount).toFixed(2):'—',purity=sale?n(row.purity).toFixed(2)+'%':row.kind==='Cash'?'24K ₹ '+n(row.rate).toFixed(2)+'/g':n(row.purity).toFixed(2)+'%',payCredit=sale?'—':fmt(-row.amount)+' g';
    return [whenShow(row),esc(row.documentNo||(sale?'Sale':'Voucher')),sale?'<span class="pill">Sale</span>':'<span class="pill">Payment</span>',esc(sale?row.product:row.kind)+(sale?' <small>· '+n(row.wastage)+'% wastage</small>':''),sale?fmt(row.weight)+' g':'—',purity,sale?n(row.wastage).toFixed(2)+'%':'—',sale?fmt(row.amount)+' g':'—',grossPay,sale?'—':(row.kind==='Cash'?'₹ '+n(row.rate).toFixed(2)+'/g':n(row.purity).toFixed(2)+'%'),payCredit,'<b>'+fmt(closing)+' g</b>'];
  });
  if(money){
    // Pinned Opening / Closing rows (Goldleaf ERP style) with Dr/Cr and opening metal grams
    const drcr=v=>v2Money(Math.abs(v))+' '+(v>=0?'Dr':'Cr');
    const sg=v=>String(v||'DR').toUpperCase()==='CR'?-1:1;
    const opG=sg(entity.openingGoldSide)*n(entity.openingGold), opS=sg(entity.openingSilverSide)*n(entity.openingSilver);
    const gTxt=(opG||opS)?[(opG?'Gold '+fmt(Math.abs(opG))+' g '+(opG>=0?'Dr':'Cr'):''),(opS?'Silver '+fmt(Math.abs(opS))+' g '+(opS>=0?'Dr':'Cr'):'')].filter(Boolean).join(' · '):'—';
    tableRows.unshift(['<b>Opening</b>','<b>OB</b>','<span class="pill">Opening Balance</span>','<b>Balance brought forward</b>',gTxt,'—',opening>0?'<b>'+v2Money(opening)+'</b>':'—','—','—',opening<0?'<b>'+v2Money(-opening)+'</b>':'—','—','<b>'+drcr(opening)+'</b>','—']);
    tableRows.push(['<b>Closing</b>','','<span class="pill">Closing Balance</span>','<b>As on date</b>',gTxt,'—','—','—','—','—','—','<b>'+drcr(summaryClosing)+'</b>','—']);
  }
  const waOn=typeof window.glCanAccessWhatsApp==='function'&&window.glCanAccessWhatsApp();
  const actions='<div class="v2-ledger-actions"><button type="button" onclick="viewLedgerPdf(\''+type+'\')">📄 View PDF / Print</button>'+(waOn?'<button type="button" class="primary" data-gl-wa-feature="1" onclick="shareLedgerWhatsApp(\''+type+'\')">📲 Share via WhatsApp</button>':'')+'</div>';
  const openingLabel=money?v2Money(opening):fmt(opening)+' g',closingLabel=money?v2Money(summaryClosing):fmt(summaryClosing)+' g';
  return header((money?'Customer':'Party')+' transaction report · '+(money?'amounts in rupees.':'pure gold balances in grams.'),actions)+'<section class="panel v2-ledger-panel"><div class="v2-ledger-title"><div><h2>'+esc(entity.name)+' · '+(money?'Customer ledger':'Party ledger')+'</h2><span class="muted">'+esc(accountCity(entity.id,type)||'')+'</span></div></div>'+controls(type)+'<div id="ledgerReportArea" class="v2-ledger-report"><div class="v2-ledger-report-head"><div><h2>Goldleaf · '+(money?'Customer':'Party')+' Ledger</h2><p>'+esc(entity.name)+(accountCity(entity.id,type)?' · '+esc(accountCity(entity.id,type)):'')+'</p></div><span>Period opening: <b>'+openingLabel+'</b></span></div>'+stats+table(headings,tableRows)+'<div class="v2-ledger-closing">Closing balance: <b>'+closingLabel+'</b></div></div></section>';
};

window.shareLedgerWhatsApp=async function(type){
  if(typeof window.glCanAccessWhatsApp==='function'&&!window.glCanAccessWhatsApp()){
    return say('🔒 WhatsApp Module is not enabled for this shop. Contact Super Admin.');
  }
  const key=type==='customer'?'customer':'party',entity=account(filter[key],type);
  if(!entity)return say('Select an account to share its ledger.');
  const money=type==='customer',rows=tx(entity.id,type),opening=accountOpening(entity,type)+openingBefore(entity.id,type),closing=opening+rows.reduce((sum,row)=>sum+row.amount,0);
  const shop=db.shopName||goldleafContext?.shop_name||'Goldleaf Jewellery';
  let lines=['*'+shop.toUpperCase()+'*','*'+(money?'CUSTOMER':'PARTY')+' LEDGER STATEMENT*','--------------------------------','Account: '+entity.name+(entity.phone?' ('+entity.phone+')':''),'Closing Balance: '+(money?v2Money(closing):fmt(closing)+' g'),'--------------------------------','*Recent Transactions:*'];
  rows.slice(-10).forEach(r=>{
    const desc=r.invoiceItems?.length?r.invoiceItems.map(i=>i.product).join(', '):(r.product||r.desc||r.kind||'Transaction');
    lines.push(whenShow(r)+' | '+r.type+' | '+desc+' | '+(money?(r.amount<0?'Paid: '+v2Money(-r.amount):'Bill: '+v2Money(r.amount)):fmt(Math.abs(r.amount))+' g'));
  });
  lines.push('--------------------------------');
  lines.push('*Outstanding Balance: '+(money?v2Money(closing):fmt(closing)+' g')+'*');
  lines.push('Thank you for choosing '+shop+'!');
  const text=lines.join('\n');
  const phone=(entity.whatsapp||entity.phone||'').replace(/[^0-9]/g,'');
  const intl=phone?(phone.length===10?'91'+phone:phone):'';
  if (typeof window.glSendWhatsAppMessage === 'function') {
    await window.glSendWhatsAppMessage({ phone: intl, text, shopName: shop });
  } else {
    const url=intl?('https://api.whatsapp.com/send?phone='+intl+'&text='+encodeURIComponent(text)):('https://api.whatsapp.com/send?text='+encodeURIComponent(text));
    window.open(url,'_blank','noopener');
  }
};

window.viewLedgerPdf=function(type){const report=document.getElementById('ledgerReportArea');if(!report)return say('Select an account to view its ledger PDF.');const copy=report.cloneNode(true);copy.querySelector('.v2-ledger-report-head')?.remove();copy.querySelector('.v2-ledger-stats')?.remove();let root=document.getElementById('ledgerPrintRoot');if(!root){root=document.createElement('div');root.id='ledgerPrintRoot';document.body.append(root)}root.innerHTML='<article class="v2-print-ledger"><h2>Goldleaf · '+(type==='customer'?'Customer':'Party')+' Ledger</h2><div>'+copy.innerHTML+'</div></article>';const article=root.querySelector('article'),table=article.querySelector('.table'),closing=article.querySelector('.v2-party-closing')||article.querySelector('.v2-ledger-closing');if(closing){closing.classList.add('v2-print-ending');if(table)table.after(closing)}document.body.classList.add('printing-ledger-report');window.addEventListener('afterprint',()=>document.body.classList.remove('printing-ledger-report'),{once:true});say('In the print preview, choose Save as PDF.');setTimeout(()=>window.print(),80)};
window.shareLedger=async function(type){const key=type==='customer'?'customer':'party',entity=account(filter[key],type);if(!entity)return say('Select an account before sharing its ledger.');const money=type==='customer',rows=tx(entity.id,type),closing=accountOpening(entity,type)+openingBefore(entity.id,type)+rows.reduce((sum,row)=>sum+row.amount,0);let lines=['Goldleaf '+(money?'Customer':'Party')+' Ledger',entity.name,accountCity(entity.id,type)||'',money?'Balance pending: '+v2Money(closing):'Balance pending: '+fmt(closing)+' g','Transactions:'];for(const row of rows){lines.push(whenShow(row)+' | '+row.type+' | '+row.desc+' | '+(money?(row.amount<0?'Paid ':'Sale ')+v2Money(Math.abs(row.amount)):fmt(Math.abs(row.amount))+' g'))}const text=lines.filter(Boolean).join('\n');try{if(navigator.share)await navigator.share({title:'Goldleaf ledger · '+entity.name,text,url:location.href});else if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);say('Ledger report copied. Paste it into the app you want to share with.')}else say(text)}catch(error){if(error?.name!=='AbortError')say('Could not open the share menu. Use View PDF to print or save this report.')}};
function v2PartyAmountPayment(payment){const original=db.payments.find(p=>p.id===payment.id)||payment;return ownerType(original)==='party'&&original.kind==='Cash'&&original.cashPurpose==='hallmark'?n(original.amount):0}
function v2PartyAmountDelta(row){return row.type==='Sale'?v2HallmarkAmount(row):row.type==='Payment'? -v2PartyAmountPayment(row):0}
function v2PartyAmountBefore(id){return db.sales.filter(item=>item.partyId===id&&ownerType(item)==='party'&&beforePeriod(item.when)).reduce((sum,item)=>sum+v2HallmarkAmount(item),0)-db.payments.filter(item=>item.partyId===id&&ownerType(item)==='party'&&beforePeriod(item.when)).reduce((sum,item)=>sum+v2PartyAmountPayment(item),0)}
function v2PartyAmountCurrent(id){return db.sales.filter(item=>item.partyId===id&&ownerType(item)==='party').reduce((sum,item)=>sum+v2HallmarkAmount(item),0)-db.payments.filter(item=>item.partyId===id&&ownerType(item)==='party').reduce((sum,item)=>sum+v2PartyAmountPayment(item),0)}
function v2SignedMoney(value){return value>0?'+'+v2Money(value):value<0?'−'+v2Money(-value):'—'}
function v2PartyLedgerPage(){
  const entity=account(filter.party,'party');
  if(!entity){const records=db.parties.map(item=>{const gold=bal(item.id,'party'),amount=v2PartyAmountCurrent(item.id);return [esc(item.name),esc(accountCity(item.id,'party')||'—'),fmt(accountOpening(item,'party'))+' g',fmt(gold)+' g',v2Money(amount),'<button type="button" onclick="filter.party=\''+item.id+'\';render()">Open ledger</button>']});return header('Party ledger · gold grams and hallmark cash balances are tracked separately.')+'<section class="panel"><h2>Party ledger filters</h2>'+controls('party')+(records.length?table(['Party','City','Opening gold','Gold balance','Hallmark amount balance',''],records):'<div class="empty">Register a party first.</div>')+'</section>'}
  const rows=tx(entity.id,'party'),opening=accountOpening(entity,'party')+openingBefore(entity.id,'party'),amountOpening=v2PartyAmountBefore(entity.id);let closing=opening,amountClosing=amountOpening;
  const summaryClosing=rows.reduce((sum,row)=>sum+row.amount,opening),summaryAmount=rows.reduce((sum,row)=>sum+v2PartyAmountDelta(row),amountOpening);
  const periodSales=db.sales.filter(item=>item.partyId===entity.id&&ownerType(item)==='party'&&inPeriod(item.when)),periodPayments=db.payments.filter(item=>item.partyId===entity.id&&ownerType(item)==='party'&&inPeriod(item.when)),hallmarkBilled=periodSales.reduce((sum,item)=>sum+v2HallmarkAmount(item),0),hallmarkPaid=periodPayments.reduce((sum,item)=>sum+v2PartyAmountPayment(item),0),goldPaid=periodPayments.reduce((sum,item)=>sum+accountPaymentValue(item),0);
  const goldStatus=summaryClosing<0?'Gold credit':'Gold balance',amountStatus=summaryAmount<0?'Amount credit':'Amount balance',goldText=fmt(Math.abs(summaryClosing))+' g',amountText=(summaryAmount<0?'Credit · ':'')+v2Money(Math.abs(summaryAmount));
  const stats='<div class="v2-party-balance-cards"><div class="v2-party-gold-card"><span>'+goldStatus+' · pure</span><b>'+goldText+'</b></div><div class="v2-party-amount-card"><span>'+amountStatus+' · hallmark</span><b>'+amountText+'</b></div></div><div class="cards v2-ledger-stats">'+card('GOLD TAKEN',fmt(periodSales.reduce((sum,item)=>sum+n(item.weight),0))+' g')+card('PURE GOLD PAYABLE',fmt(periodSales.reduce((sum,item)=>sum+accountSaleValue(item),0))+' g')+card('GOLD CREDITED',fmt(goldPaid)+' g')+card('HALLMARK CHARGED',v2Money(hallmarkBilled))+card('HALLMARK CASH PAID',v2Money(hallmarkPaid))+'</div>';
  const headings=['Date','Entry','Product / payment','Gold weight / gross','Purity / testing','Gold debit g','Gold credit g','Cash amount ₹','Hallmark / cash purpose','Hallmark amount ±₹','Gold balance g','Amount balance ₹'];
  const tableRows=rows.map(row=>{closing+=row.amount;amountClosing+=v2PartyAmountDelta(row);const sale=row.type==='Sale';if(sale){const hallmark=row.hallmarkType?esc(row.hallmarkType)+' · '+(row.pieces||1)+' pcs × '+v2Money(row.hallmarkChargePerPiece)+'/pc':'—';return [whenShow(row),'Sale',esc(row.product),fmt(row.weight)+' g',n(row.purity).toFixed(2)+'%',fmt(accountSaleValue(row))+' g','—','—',hallmark,v2SignedMoney(v2HallmarkAmount(row)),fmt(closing)+' g',v2Money(amountClosing)]}
    const hallmarkPurpose=row.kind==='Cash'&&row.cashPurpose==='hallmark',purpose=row.kind==='Cash'?(hallmarkPurpose?'Cash → hallmark balance':'Cash → gold balance'):'Metal → gold balance',purity=row.kind==='Cash'?(hallmarkPurpose?'—':'24K · '+v2Money(row.rate)+'/g'):n(row.purity).toFixed(2)+'%';return [whenShow(row),'Payment',esc(row.kind),row.kind==='Cash'?'—':fmt(row.weight)+' g',purity,'—',-row.amount>0?fmt(-row.amount)+' g':'—',row.kind==='Cash'?v2Money(row.amount):'—',purpose,hallmarkPurpose?v2SignedMoney(-n(row.amount)):'—',fmt(closing)+' g',v2Money(amountClosing)]});
  const actions='<div class="v2-ledger-actions"><button type="button" onclick="viewLedgerPdf(\'party\')">View PDF</button><button type="button" class="primary" onclick="shareLedger(\'party\')">Share</button></div>',openingText='Gold '+fmt(opening)+' g · Hallmark '+v2Money(amountOpening),goldClosing=summaryClosing<0?'Credit · '+goldText:goldText;
  return header('Party transaction report · gold grams and cash amounts stay separate.',actions)+'<section class="panel v2-ledger-panel"><div class="v2-ledger-title"><div><h2>'+esc(entity.name)+' · Party ledger</h2><span class="muted">'+esc(accountCity(entity.id,'party')||'')+'</span></div></div>'+controls('party')+'<div id="ledgerReportArea" class="v2-ledger-report"><div class="v2-ledger-report-head"><div><h2>Goldleaf · Party Ledger</h2><p>'+esc(entity.name)+(accountCity(entity.id,'party')?' · '+esc(accountCity(entity.id,'party')):'')+'</p></div><span>Period opening: <b>'+openingText+'</b></span></div>'+stats+table(headings,tableRows)+'<div class="v2-party-closing"><span>Closing gold balance <b>'+goldClosing+'</b></span><span>Closing hallmark amount balance <b>'+amountText+'</b></span></div></div></section>';
}
window.ledgerView=function(){const type=workspaceMode==='retail'?'customer':'party';ledgerType=type;return type==='customer'?ledgerPage('customer'):v2PartyLedgerPage()};
window.summaryView=function(){const type=workspaceMode==='retail'?'customer':'party';summaryType=type;return summaryPage(type)};
const V2_CLOUD_PENDING_KEY='goldleaf-ledger-v1-cloud-pending';
let v2CloudBusy=false,v2CloudQueuedPush=false,v2CloudCheckBusy=false,v2LastCloudUpdatedAt='';
function v2CloudMarker(){return session?V2_CLOUD_PENDING_KEY+'-'+session.user.id:''}
function v2MergeCloudLedgers(remote,local,preferLocal=true){
  const merged=JSON.parse(JSON.stringify(remote||{})),current=local||{};
  // Keep deletion tombstones so an older cloud/device copy cannot recreate a
  // document or sale after it has been deleted and the app is refreshed.
  const deletedRetailDocumentIds=new Set([
    ...(Array.isArray(merged.deletedRetailDocumentIds)?merged.deletedRetailDocumentIds:[]),
    ...(Array.isArray(current.deletedRetailDocumentIds)?current.deletedRetailDocumentIds:[])
  ].map(String));
  merged.deletedRetailDocumentIds=[...deletedRetailDocumentIds];

  const deletedWholesaleSaleIds=new Set([
    ...(Array.isArray(merged.deletedWholesaleSaleIds)?merged.deletedWholesaleSaleIds:[]),
    ...(Array.isArray(current.deletedWholesaleSaleIds)?current.deletedWholesaleSaleIds:[])
  ].map(String));
  merged.deletedWholesaleSaleIds=[...deletedWholesaleSaleIds];

  const deletedSaleIds=new Set([
    ...(Array.isArray(merged.deletedSaleIds)?merged.deletedSaleIds:[]),
    ...(Array.isArray(current.deletedSaleIds)?current.deletedSaleIds:[])
  ].map(String));
  merged.deletedSaleIds=[...deletedSaleIds];

  const deletedPaymentIds=new Set([
    ...(Array.isArray(merged.deletedPaymentIds)?merged.deletedPaymentIds:[]),
    ...(Array.isArray(current.deletedPaymentIds)?current.deletedPaymentIds:[])
  ].map(String));
  merged.deletedPaymentIds=[...deletedPaymentIds];

  const deletedLotIds=new Set([
    ...(Array.isArray(merged.deletedLotIds)?merged.deletedLotIds:[]),
    ...(Array.isArray(current.deletedLotIds)?current.deletedLotIds:[])
  ].map(String));
  merged.deletedLotIds=[...deletedLotIds];

  // Preserve wholesale and retail records during cloud merge too (newest updatedAt wins on same id, never drop new records).
  for(const key of ['parties','customers','sales','payments','retailDocuments','retailSuppliers','wholesaleLots','wholesalePacketSales','wholesalePacketReturns']){
    const combined=new Map();for(const item of Array.isArray(merged[key])?merged[key]:[])combined.set(item.id||JSON.stringify(item),item);
    for(const item of Array.isArray(current[key])?current[key]:[]){
      const id=item.id||JSON.stringify(item);
      const prev=combined.get(id);
      if(!prev){combined.set(id,item);}
      else{
        const pTs=Date.parse(prev.updatedAt||prev.createdAt||prev.when||'')||0;
        const cTs=Date.parse(item.updatedAt||item.createdAt||item.when||'')||0;
        if(cTs>pTs||(preferLocal&&cTs===pTs))combined.set(id,item);
      }
    }
    merged[key]=[...combined.values()];
  }
  merged.retailDocuments=(merged.retailDocuments||[]).filter(item=>!deletedRetailDocumentIds.has(String(item?.id||'')));
  merged.wholesalePacketSales=(merged.wholesalePacketSales||[]).filter(item=>!deletedWholesaleSaleIds.has(String(item?.id||'')));
  merged.sales=(merged.sales||[]).filter(item=>!deletedSaleIds.has(String(item?.id||'')));
  merged.payments=(merged.payments||[]).filter(item=>!deletedPaymentIds.has(String(item?.id||'')));
  merged.wholesaleLots=(merged.wholesaleLots||[]).filter(item=>!deletedLotIds.has(String(item?.id||'')));
  for(const key of ['products','purities','partyPurities']){const seen=new Map();for(const item of [...(merged[key]||[]),...(current[key]||[])])seen.set(String(item).toLowerCase(),item);merged[key]=[...seen.values()]}
  const remotePdf=merged.pdfSettings||{},localPdf=current.pdfSettings||{};
  merged.pdfSettings=Object.assign({},remotePdf);
  for(const mode of ['retail','wholesale']){
    const remoteMode=remotePdf[mode],localMode=localPdf[mode];
    if(!remoteMode&&localMode)merged.pdfSettings[mode]=Object.assign({},localMode);
    else if(remoteMode&&localMode){
      const remoteTime=Date.parse(remoteMode.updatedAt||'')||0,localTime=Date.parse(localMode.updatedAt||'')||0;
      const base=(localTime>remoteTime||(preferLocal&&localTime===remoteTime))?Object.assign({},remoteMode,localMode):Object.assign({},localMode,remoteMode);
      if(mode==='retail'){
        const rShop=remoteMode.uiThemeShopDefault,lShop=localMode.uiThemeShopDefault;
        if(rShop||lShop){
          const rTs=Number(rShop?.shopBroadcastAt||rShop?.savedAt||0),lTs=Number(lShop?.shopBroadcastAt||lShop?.savedAt||0);
          base.uiThemeShopDefault=(lTs>rTs||(preferLocal&&lTs===rTs&&lShop))?lShop:(rShop||lShop);
        }
        if(remoteMode.uiThemeByUser||localMode.uiThemeByUser){
          const byU={};
          for(const uid of new Set([...Object.keys(remoteMode.uiThemeByUser||{}),...Object.keys(localMode.uiThemeByUser||{})])){
            const ru=remoteMode.uiThemeByUser?.[uid],lu=localMode.uiThemeByUser?.[uid];
            byU[uid]=(Number(lu?.savedAt||0)>=Number(ru?.savedAt||0))?(lu||ru):(ru||lu);
          }
          base.uiThemeByUser=byU;
        }
        if(Array.isArray(remoteMode.uiThemeCustomPresets)||Array.isArray(localMode.uiThemeCustomPresets)){
          const pm=new Map();
          for(const p of [...(remoteMode.uiThemeCustomPresets||[]),...(localMode.uiThemeCustomPresets||[])]){if(p&&p.id)pm.set(p.id,p);}
          base.uiThemeCustomPresets=[...pm.values()].slice(0,24);
        }
        if(remoteMode.uiThemeCustomPresetsByUser||localMode.uiThemeCustomPresetsByUser){
          const pbu={};
          for(const uid of new Set([...Object.keys(remoteMode.uiThemeCustomPresetsByUser||{}),...Object.keys(localMode.uiThemeCustomPresetsByUser||{})])){
            const pm=new Map();
            for(const p of [...(remoteMode.uiThemeCustomPresetsByUser?.[uid]||[]),...(localMode.uiThemeCustomPresetsByUser?.[uid]||[])]){if(p&&p.id)pm.set(p.id,p);}
            pbu[uid]=[...pm.values()].slice(0,24);
          }
          base.uiThemeCustomPresetsByUser=pbu;
        }
      }
      merged.pdfSettings[mode]=base;
    }
  }
  const ratesA=merged.rates||{},ratesB=current.rates||{};merged.rates=Date.parse(ratesB.updatedAt||'')>Date.parse(ratesA.updatedAt||'')?Object.assign({},ratesA,ratesB):Object.assign({},ratesB,ratesA);
  const shopA=merged.shopRates||{},shopB=current.shopRates||{};merged.shopRates=Date.parse(shopB.updatedAt||'')>Date.parse(shopA.updatedAt||'')?Object.assign({},shopB):Object.assign({},shopA);
  if(preferLocal&&Array.isArray(current.oldGoldTypes)&&current.oldGoldTypes.length)merged.oldGoldTypes=current.oldGoldTypes;
  if(preferLocal&&Array.isArray(current.shopRoles)&&current.shopRoles.length)merged.shopRoles=current.shopRoles;
  const history=new Map();for(const item of [...(merged.rateHistory||[]),...(current.rateHistory||[])])history.set(item.id||JSON.stringify(item),item);merged.rateHistory=[...history.values()].sort((a,b)=>String(b.createdAt||b.rates?.updatedAt||(b.date+' '+b.time)).localeCompare(String(a.createdAt||a.rates?.updatedAt||(a.date+' '+a.time)))).slice(0,100);
  merged.cloud=Object.assign({},merged.cloud||{},current.cloud||{});return merged;
}
const v2OriginalSave=window.save;
window.save=function(){localStorage.setItem(V2_CLOUD_PENDING_KEY,'1');return v2OriginalSave()};
window.setCloudStatus=function(value){const state=document.getElementById('cloudState');if(state&&state.textContent!==value)state.textContent=value;const inline=document.getElementById('cloudInline');if(inline&&inline.textContent!==value)inline.textContent=value};
function v2HasFocusedEdit(){const el=document.activeElement;return !!(el&&el.closest?.('form')&&!el.closest('#auth')&&/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName))}
window.pushCloud=async function(){
  if(!session||!client)return;
  if(v2CloudBusy){v2CloudQueuedPush=true;return}
  v2CloudBusy=true;localStorage.setItem(V2_CLOUD_PENDING_KEY,'1');setCloudStatus('Syncing cloud data…');
  try{do{v2CloudQueuedPush=false;let written=false;for(let attempt=0;attempt<5&&!written;attempt++){
      const {data:remote,error:readError}=await client.from('jewellery_ledgers').select('payload,updated_at').eq('user_id',session.user.id).maybeSingle();if(readError)throw readError;
      if(remote?.payload){db=v2MergeCloudLedgers(remote.payload,db,true);ensureExtendedData();localStorage.setItem(dbkey,JSON.stringify(db))}
      const remoteTime=Date.parse(remote?.updated_at||'')||0,updated=new Date(Math.max(Date.now(),remoteTime+1)).toISOString(),payload={user_id:session.user.id,payload:db,updated_at:updated};
      if(remote){let request=client.from('jewellery_ledgers').update({payload:db,updated_at:updated}).eq('user_id',session.user.id);request=remote.updated_at?request.eq('updated_at',remote.updated_at):request.is('updated_at',null);const {data,error}=await request.select('updated_at').maybeSingle();if(error)throw error;if(!data)continue}
      else{const {error}=await client.from('jewellery_ledgers').insert(payload);if(error){if(error.code==='23505')continue;throw error}}
      written=true;v2LastCloudUpdatedAt=updated;
    }if(!written)throw new Error('Cloud ledger changed repeatedly. Tap Sync now to try again.');localStorage.removeItem(V2_CLOUD_PENDING_KEY);localStorage.setItem(v2CloudMarker(),'1');setCloudStatus('Cloud sync · '+session.user.email)}while(v2CloudQueuedPush)}
  catch(error){setCloudStatus('Sync issue · saved on this device');const message=document.getElementById('cloudMsg');if(message)message.textContent='Cloud sync could not finish: '+error.message}
  finally{v2CloudBusy=false}
};
window.pullCloud=async function(){
  if(!session||!client||v2CloudBusy)return;
  v2CloudBusy=true;let needsPush=false;
  try{
    const {data,error}=await client.from('jewellery_ledgers').select('payload,updated_at').eq('user_id',session.user.id).maybeSingle();if(error)throw error;
    if(data?.payload){const pending=localStorage.getItem(V2_CLOUD_PENDING_KEY)==='1';db=v2MergeCloudLedgers(data.payload,db,pending);ensureExtendedData();localStorage.setItem(dbkey,JSON.stringify(db));v2LastCloudUpdatedAt=data.updated_at||'';needsPush=JSON.stringify(db)!==JSON.stringify(data.payload);if(!needsPush){localStorage.removeItem(V2_CLOUD_PENDING_KEY);localStorage.setItem(v2CloudMarker(),'1')}}else needsPush=true;
    setCloudStatus(v2HasFocusedEdit()?'Cloud sync · current entry kept open':'Cloud sync · '+session.user.email);if(!v2HasFocusedEdit())render();
  }catch(error){setCloudStatus('Sync issue · saved on this device');const message=document.getElementById('cloudMsg');if(message)message.textContent='Cloud sync could not finish: '+error.message}
  finally{v2CloudBusy=false}
  if(needsPush||v2CloudQueuedPush)await pushCloud();
};

async function v2CheckCloudForChanges(){
  if(!session||!client||v2CloudBusy||v2CloudCheckBusy||document.visibilityState!=='visible')return;
  if(!document.getElementById('glStaffOtpWaitModal')&&typeof window.v2HasFocusedEdit==='function'&&window.v2HasFocusedEdit())return;
  v2CloudCheckBusy=true;
  try{
    if(localStorage.getItem(V2_CLOUD_PENDING_KEY)==='1'){await pullCloud();return}
    const table = goldleafContext?.shop_id ? 'goldleaf_shop_ledgers' : 'jewellery_ledgers';
    let q = client.from(table).select('updated_at');
    if(goldleafContext?.shop_id) q = q.eq('shop_id', goldleafContext.shop_id);
    else q = q.eq('user_id', session.user.id);
    const {data, error} = await q.maybeSingle();
    if(error) throw error;
    if(data?.updated_at && (!v2LastCloudUpdatedAt || Date.parse(data.updated_at) > Date.parse(v2LastCloudUpdatedAt))){
      await pullCloud();
      return;
    }
    if(!data) await pushCloud();
  }catch(error){
    setCloudStatus('Sync issue · saved on this device');
  }finally{
    v2CloudCheckBusy=false;
  }
}

// Supabase Realtime subscription for instant cross-device updates (<200ms Broadcast + DB sync, strictly scoped per shop_id!)
window.teardownGoldleafRealtimeSync = function(){
  try {
    if(client && window._glRealtimeChannel && typeof client.removeChannel === 'function'){
      client.removeChannel(window._glRealtimeChannel);
    }
  } catch(_){}
  try { window._glTabSyncChannel?.close?.(); } catch(_){}
  window._glTabSyncChannel = null;
  window._glRealtimeChannel = null;
  window.goldleafRealtimeActive = false;
  window.goldleafRealtimeShopId = '';
};
window.glApplyIncomingShopRates = function(msg){
  try {
    const p = msg && msg.payload ? msg.payload : msg;
    const activeShop = goldleafContext?.shop_id || '';
    if(!p || !p.rates || !Number(p.rates.gold22)) return false;
    if(activeShop && p.shopId && String(p.shopId) !== String(activeShop)) return false; // Strict tenant isolation
    const incTs = Date.parse(p.updatedAt || p.rates?.updatedAt || p.shopRates?.updatedAt || '') || Date.now();
    const curTs = Math.max(Date.parse(db.shopRates?.updatedAt || '') || 0, Date.parse(db.rates?.updatedAt || '') || 0);
    if(incTs < curTs) return false;
    if(p.shopRates) db.shopRates = Object.assign({}, p.shopRates);
    db.rates = Object.assign({}, db.rates || {}, p.rates);
    try { localStorage.setItem('goldleaf-cached-public-rates', JSON.stringify(db.rates)); } catch(_){}
    try { if(typeof platformWriteShopCache === 'function') platformWriteShopCache(); else localStorage.setItem(dbkey, JSON.stringify(db)); } catch(_){}
    window.glRefreshLiveRateBar?.();
    const rf = document.getElementById('rateBookForm');
    if(rf && !rf.dataset.dirty){
      ['gold24','gold24Cash','gold22','gold18','gold14','silver','silverBoard','diamond'].forEach(k => {
        if(rf.elements[k] && Number(db.rates[k]) > 0) rf.elements[k].value = db.rates[k];
      });
    }
    if(typeof v2HasFocusedEdit === 'function' && !v2HasFocusedEdit()) render();
    return true;
  } catch(_) { return false; }
};
window.setupGoldleafRealtimeSync = function(){
  const shopId = goldleafContext?.shop_id;
  if(!client || !shopId) return;
  if(window.goldleafRealtimeActive && window.goldleafRealtimeShopId === shopId) return;
  if(window._glRealtimeChannel) window.teardownGoldleafRealtimeSync();
  window.goldleafRealtimeActive = true;
  window.goldleafRealtimeShopId = shopId;
  try {
    if(typeof BroadcastChannel === 'function'){
      window._glTabSyncChannel = new BroadcastChannel('goldleaf_shop_sync_' + shopId);
      window._glTabSyncChannel.onmessage = (ev) => {
        const d = ev?.data;
        if(!d || d.shopId !== shopId) return;
        if(d.event === 'rates_updated') window.glApplyIncomingShopRates(d);
        else if(d.event === 'ledger_updated') window.v2CheckCloudForChanges?.(true);
      };
    }
  } catch(_){}
  try {
    window._glRealtimeChannel = client.channel('public:goldleaf_shop_ledgers:' + shopId, { config: { broadcast: { self: false } } })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'goldleaf_shop_ledgers', filter: 'shop_id=eq.' + shopId }, payload => {
        if(goldleafContext?.shop_id === shopId && !v2CloudBusy && localStorage.getItem(V2_CLOUD_PENDING_KEY) !== '1'){
          window.pullCloud();
        }
      })
      .on('broadcast', { event: 'rates_updated' }, msg => {
        if(goldleafContext?.shop_id === shopId){
          const applied = window.glApplyIncomingShopRates(msg);
          if(applied && typeof say === 'function'){
            const r = msg?.payload?.rates || msg?.rates || {};
            if(Number(r.gold22) > 0) say('⚡ Live Board Rate synced: 22K ₹' + Number(r.gold22).toLocaleString('en-IN') + '/g · Silver ₹' + Number(r.silverBoard || r.silver || 0).toLocaleString('en-IN') + '/g');
          }
          setTimeout(() => { if(goldleafContext?.shop_id === shopId) window.v2CheckCloudForChanges?.(true); }, 700);
        }
      })
      .on('broadcast', { event: 'ledger_updated' }, () => {
        if(goldleafContext?.shop_id === shopId) window.v2CheckCloudForChanges?.(true);
      })
      .on('broadcast', { event: 'theme_or_access_updated' }, () => {
        if(goldleafContext?.shop_id === shopId) window.v2CheckCloudForChanges?.(true);
      })
      .subscribe();
  } catch(e){ window.goldleafRealtimeActive = false; window.goldleafRealtimeShopId = ''; }
};
window.glBroadcastShopRates = function(shopRates, rates){
  const shopId = goldleafContext?.shop_id;
  if(!shopId) return;
  if(!window._glRealtimeChannel && typeof window.setupGoldleafRealtimeSync === 'function') window.setupGoldleafRealtimeSync();
  const payload = { shopId, shopRates: Object.assign({}, shopRates || db.shopRates || {}), rates: Object.assign({}, rates || db.rates || {}), updatedAt: (shopRates?.updatedAt || rates?.updatedAt || new Date().toISOString()), at: Date.now() };
  try { window._glTabSyncChannel?.postMessage?.(Object.assign({ event: 'rates_updated' }, payload)); } catch(_){}
  try {
    if (window._glRealtimeChannel && typeof window._glRealtimeChannel.send === 'function') {
      window._glRealtimeChannel.send({ type: 'broadcast', event: 'rates_updated', payload });
    }
  } catch(_){}
};
window.glNotifyShopRealtime = function(){
  const shopId = goldleafContext?.shop_id || '';
  try { if(shopId) window._glTabSyncChannel?.postMessage?.({ event: 'ledger_updated', shopId, at: Date.now() }); } catch(_){}
  try {
    if (window._glRealtimeChannel && typeof window._glRealtimeChannel.send === 'function') {
      window._glRealtimeChannel.send({ type: 'broadcast', event: 'ledger_updated', payload: { shopId, at: Date.now() } });
      window._glRealtimeChannel.send({ type: 'broadcast', event: 'theme_or_access_updated', payload: { shopId, at: Date.now() } });
    }
  } catch(_){}
};
window.settingsView=(function(previous){return function(){const html=previous(),end=html.indexOf('</header>');if(end<0)return html;const status=session?'Signed in · '+esc(session.user.email):'Not signed in · data stays on this device';const syncPanel='<section class="panel v2-cloud-guide"><h2>Always sync and merge phone and laptop</h2><p><b>'+status+'</b></p><ol><li>Sign in to the same Goldleaf cloud account with the same email on both devices.</li><li>Phone and laptop records merge automatically on save; the other device refreshes while the app is open.</li><li>Updates are sent immediately when saved. The other active device checks about every 10 seconds; reopen the app to sync when a device was closed.</li></ol><p class="hint">Sync and merge combines records from this device and the cloud. Existing cloud records are kept; no device copy is used to replace the other.</p>'+(session?'':'<button class="primary" type="button" onclick="document.getElementById(\'auth\')?.classList.remove(\'hidden\')">Sign in to cloud</button>')+'</section>';return html.slice(0,end+9)+syncPanel+html.slice(end+9)}})(window.settingsView);
window.addEventListener('online',()=>{if(session)window.v2CheckCloudForChanges(true)});window.addEventListener('focus',()=>{if(session)window.v2CheckCloudForChanges(true)});document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&session)window.v2CheckCloudForChanges(true)});
window.setInterval(()=>{if(document.visibilityState==='visible')window.v2CheckCloudForChanges()},25000);

const v2Style=document.createElement('style');v2Style.textContent=`
.rate-mode-switch{display:flex;gap:8px;margin:4px 0 7px}.rate-mode-switch button{flex:1;background:var(--mint);font-weight:700}.rate-mode-switch button.active{background:var(--green);border-color:var(--green);color:#fff}.v2-erp-card{border-top:3px solid var(--gold)!important}.v2-section-head{display:flex;align-items:center;gap:8px;margin:0 0 8px}.v2-section-head>span{display:grid;place-items:center;width:24px;height:24px;border-radius:50%;background:#e6dbc7;color:#5b4b34;font-size:10px;font-weight:800}.v2-section-head h2{margin:0!important;flex:1}.v2-section-head>b{color:var(--muted);font-size:9px;letter-spacing:.8px}.v2-applied-rate{align-self:end;padding:5px 7px;border:1px solid var(--line);border-radius:8px;background:#f5f3ed}.v2-applied-rate span{font-size:12px;font-weight:700;color:var(--green)}.v2-method select,.v2-reference input{height:31px;min-height:31px;padding:3px 6px;font-size:12px}.v2-bill-totals .v2-balance{background:#174e3b;border:2px solid #c6a269;color:#fff}.v2-bill-totals .v2-balance span,.v2-bill-totals .v2-balance b{color:#fff}.v2-bill-totals .v2-balance b{font-size:18px;font-weight:850}.v2-rate-note{margin:5px 0 0;font-size:10px}.v2-history-card{margin-top:9px}.v2-ledger-actions{display:flex;gap:8px;justify-content:flex-end}.v2-ledger-panel .filters{margin-bottom:14px}.v2-ledger-title{margin-bottom:8px}.v2-ledger-title h2{margin:0}.v2-ledger-stats{grid-template-columns:repeat(3,minmax(0,1fr));margin:12px 0}.v2-ledger-report{color:var(--ink)}.v2-ledger-report-head{display:flex;align-items:flex-start;justify-content:space-between;gap:14px;margin:12px 0}.v2-ledger-report-head h2{margin:0}.v2-ledger-report-head p{margin:3px 0;color:var(--muted)}.v2-ledger-report .table{overflow:auto}.v2-ledger-report table{min-width:1450px}.v2-ledger-closing{text-align:right;padding:12px 3px;font-size:17px;font-weight:750}.v2-party-balance-cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:12px 0}.v2-party-gold-card,.v2-party-amount-card{display:flex;flex-direction:column;gap:8px;padding:16px 18px;border-radius:14px;box-shadow:0 6px 18px #172b2412}.v2-party-gold-card{background:#124532;border:2px solid #c4a166;color:#fff}.v2-party-amount-card{background:#fff2cf;border:2px solid #cfaa5d;color:#3b2b13}.v2-party-gold-card span,.v2-party-amount-card span{font-size:12px;font-weight:700;letter-spacing:.3px}.v2-party-gold-card b,.v2-party-amount-card b{font-size:24px;font-weight:850}.v2-party-closing{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:12px}.v2-party-closing span{padding:10px 12px;border-radius:10px;background:#f3f0e7}.v2-party-closing span:first-child{background:#124532;color:#fff}.v2-party-closing span b{display:block;margin-top:4px;font-size:16px}.v2-hallmark-total{border:1px solid var(--gold);border-radius:10px;padding:9px;background:var(--cream)}.v2-hallmark-total b{display:block;font-size:17px;color:var(--green)}.v2-hallmark-total small{display:block;margin-top:4px;color:var(--muted)}.v2-cloud-guide{border-left:4px solid var(--gold)}.v2-cloud-guide ol{line-height:1.8;padding-left:22px}.v2-cloud-guide button{min-height:38px}.v2-cloud-actions{display:flex;flex-wrap:wrap;gap:8px}.v2-cloud-actions button{flex:1 1 190px}.v2-payment-panel .v2-panel-head{display:flex;justify-content:space-between;align-items:center}.v2-payment-panel .v2-panel-head h2{margin:0 0 12px}.v2-ledger-stats .card{min-height:75px}.v2-ledger-stats .card b{font-size:16px;overflow-wrap:anywhere}
#ledgerPrintRoot{display:none}
@media(max-width:760px){.v2-party-balance-cards,.v2-party-closing{grid-template-columns:1fr}.v2-ledger-actions{width:100%;justify-content:stretch}.v2-ledger-actions button{flex:1}.v2-ledger-stats{grid-template-columns:repeat(2,minmax(0,1fr))}.v2-ledger-report-head{display:block}.v2-ledger-report-head>span{display:block;margin-top:8px}.v2-ledger-report table{min-width:1100px}.v2-erp-form .v2-erp-columns{grid-template-columns:1fr}.v2-erp-form .retail-sale-left{display:contents}.v2-erp-form .retail-sale-columns{grid-template-rows:auto auto auto}.v2-erp-form .retail-summary-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.v2-erp-form .retail-summary-grid>div{min-height:40px}.v2-section-head>b{font-size:8px}}
@media(max-width:400px){.v2-bill-totals{gap:3px}.v2-bill-totals>div{padding:4px}.v2-bill-totals span{font-size:8px}.v2-bill-totals b{font-size:11px}.v2-section-head h2{font-size:12px!important}.v2-erp-form .retail-sale-tools button{font-size:10px;padding:4px 5px}}
@media print{@page{size:A4 landscape;margin:9mm}body.printing-ledger-report .layout,body.printing-ledger-report>#toast,body.printing-ledger-report>.rate-reminder-backdrop{display:none!important}body.printing-ledger-report #ledgerPrintRoot{display:block!important;position:static!important;padding:0!important;width:100%!important;color:#151918!important}.v2-print-ledger{font:8px/1.35 Arial,sans-serif;color:#151918}.v2-print-ledger h2{font-size:16px}.v2-print-ledger .v2-ledger-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:5px}.v2-print-ledger .card{min-height:42px;padding:5px;border:1px solid #aaa}.v2-print-ledger .card label{font-size:7px}.v2-print-ledger .card b{font-size:10px}.v2-print-ledger .table{overflow:visible}.v2-print-ledger table{min-width:0!important;width:100%;table-layout:auto;border-collapse:collapse}.v2-print-ledger th,.v2-print-ledger td{padding:4px;border:1px solid #aaa;font-size:7px}.v2-print-ledger th{background:#eee!important;color:#111!important}.v2-print-ledger .v2-ledger-closing{font-size:11px}}
html[data-theme="dark"] .v2-party-gold-card{background:#0d2b20}html[data-theme="dark"] .v2-party-amount-card,html[data-theme="dark"] .v2-party-closing span{background:#382f20;color:#fff1cd}html[data-theme="dark"] .v2-hallmark-total{background:#262b28}html[data-theme="dark"] .v2-applied-rate{background:#262b28;border-color:#474e49}html[data-theme="dark"] .v2-applied-rate span{color:#d9c08f}html[data-theme="dark"] .rate-mode-switch button.active{background:#c3a06c;color:#1e211f}html[data-theme="dark"] .v2-bill-totals .v2-balance{background:#0d2b20;border-color:#e1c48c}
`;
document.head.append(v2Style);
const ledgerCompactStyle=document.createElement('style');ledgerCompactStyle.textContent='.v2-ledger-stats{display:flex!important;flex-wrap:nowrap!important;gap:6px;overflow-x:auto;scrollbar-width:thin;margin:8px 0!important}.v2-ledger-stats>.card{flex:0 0 auto;min-width:105px;min-height:52px;padding:7px 9px;margin:0}.v2-ledger-stats .card label{font-size:8px;white-space:nowrap}.v2-ledger-stats .card b{font-size:12px;margin-top:4px;white-space:nowrap}.v2-party-balance-cards{display:flex;flex-wrap:nowrap;gap:6px;overflow-x:auto;scrollbar-width:thin;margin:8px 0!important}.v2-party-gold-card,.v2-party-amount-card{flex:0 0 auto;min-width:140px;gap:3px;padding:7px 10px;border-radius:9px}.v2-party-gold-card span,.v2-party-amount-card span{font-size:9px}.v2-party-gold-card b,.v2-party-amount-card b{font-size:14px}.v2-party-closing{display:flex;flex-wrap:nowrap;gap:8px}.v2-party-closing span{flex:1;padding:7px 10px}.v2-print-ending{margin-top:10px;padding:9px 12px;background:#f2e6cb!important;border:2px solid #b99b60;border-radius:7px;font-weight:800}.v2-party-closing.v2-print-ending{display:flex}.v2-party-closing.v2-print-ending span{background:transparent;color:#172b21}.v2-party-closing.v2-print-ending span:first-child{background:transparent;color:#172b21}.v2-ledger-closing.v2-print-ending{text-align:left}.summaryContent .cards{display:flex;flex-wrap:nowrap;gap:6px;overflow-x:auto;scrollbar-width:thin}.summaryContent .cards>.card{flex:0 0 auto;min-width:112px;min-height:52px;padding:7px 9px;margin:0}.summaryContent .cards .card label{font-size:8px}.summaryContent .cards .card b{font-size:12px;margin-top:4px;white-space:nowrap}';document.head.append(ledgerCompactStyle);
const responsiveRetailStyle=document.createElement('style');responsiveRetailStyle.textContent=`
.dashboard-view #cloudState,.dashboard-view #cloudInline{display:none!important}
@media(max-width:760px){
 .compact-customer-sale,.compact-customer-sale html{height:auto;min-height:100%;overflow-x:hidden;overflow-y:auto}
 .compact-customer-sale .layout{display:block;height:auto;min-height:100dvh}
 .compact-customer-sale .side{display:flex;height:auto;min-height:70px}
 .compact-customer-sale #app.main{position:static;width:100%;height:auto;min-height:100dvh;max-width:none;margin:0;padding:20px 14px calc(112px + env(safe-area-inset-bottom));overflow:visible}
 .compact-customer-sale .app-version{display:block}
 .retail-sale-screen{height:auto;min-height:0;display:block;overflow:visible}
 .retail-sale-top{display:grid;grid-template-columns:minmax(0,1fr);gap:11px;margin-bottom:12px}
 .retail-title .eyebrow{display:block;font-size:9px}
 .retail-title h1{font-size:24px;white-space:normal}
 .retail-sale-tools{display:grid;width:100%;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}
 .retail-sale-tools button{min-width:0;min-height:44px;padding:7px 5px;font-size:11px;white-space:normal}
 .retail-sale-tools .theme-toggle{min-width:0}
 .retail-sale-form{display:flex;flex-direction:column;gap:10px;min-height:0}
 .retail-sale-columns,.v2-erp-form .retail-sale-columns{display:flex;flex-direction:column;gap:10px;min-height:0}
 .retail-sale-left,.v2-erp-form .retail-sale-left{display:flex;flex-direction:column;gap:10px;min-height:0}
 .retail-sale-card.panel{padding:14px;margin:0;border-radius:14px}
 .retail-sale-card h2{font-size:17px;margin-bottom:10px}
 .v2-section-head{gap:9px;margin-bottom:12px}
 .v2-section-head>span{width:28px;height:28px;font-size:11px}
 .v2-section-head>b{font-size:9px}
 .retail-account-grid{grid-template-columns:minmax(0,1.35fr) minmax(90px,.65fr);gap:10px}
 .retail-account-grid>.retail-sale-field:first-child{grid-column:1/-1}
 .retail-when-field{grid-column:auto}
 .retail-sale-field{gap:5px}
 .retail-sale-field label,.retail-city-field label,.retail-discount-field label{font-size:12px;line-height:1.3}
 .retail-sale-field input,.retail-sale-field select,.retail-discount-field input,.retail-city-field span{width:100%;height:48px;min-height:48px;padding:10px 12px;border-radius:10px;font-size:16px}
 .retail-city-field span{display:flex}
 .retail-sale-field input[type=file]{height:auto;min-height:48px;padding:9px;font-size:14px}
 .retail-fields-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
 .retail-product-field,.retail-photo-field,.v2-applied-rate{grid-column:1/-1}
 .v2-applied-rate{padding:10px 12px;border-radius:10px}
 .v2-applied-rate span{font-size:14px}
 .retail-exchange-row{align-items:flex-start;flex-wrap:wrap;gap:8px;margin-top:12px}
 .retail-exchange-row .muted{font-size:12px}
 .retail-exchange-row .exchange-toggle{min-height:46px;padding:9px 12px;font-size:13px}
 .retail-summary-grid,.v2-erp-form .retail-summary-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
 .retail-summary-grid>div{min-height:62px;padding:10px 11px;border-radius:11px}
 .retail-summary-grid span{font-size:11px;line-height:1.3}
 .retail-summary-grid b{font-size:15px;margin-top:4px}
 .retail-summary-grid .v2-balance{grid-column:1/-1;min-height:82px;padding:13px 15px}
 .retail-summary-grid .v2-balance span{font-size:13px}
 .retail-summary-grid .v2-balance b{font-size:22px}
 .v2-method,.v2-reference{grid-column:1/-1}
 .v2-method select,.v2-reference input{height:48px;min-height:48px;padding:10px 12px;font-size:16px}
 .v2-rate-note{margin-top:8px;font-size:12px;line-height:1.5}
 .retail-sale-actions{display:grid;grid-template-columns:1fr;gap:8px;margin-top:2px;padding:10px 0 4px}
 .retail-sale-actions button{width:100%;min-height:52px;padding:12px 16px;font-size:15px}
 .v2-history-card{display:none}
 .retail-modal-backdrop{padding:10px}
 .retail-modal{width:100%;max-height:calc(100dvh - 20px);padding:14px}
 .retail-modal-scroll .exchange-line{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
}
@media(max-width:400px){
 .retail-sale-tools{grid-template-columns:repeat(3,minmax(0,1fr))}
 .retail-account-grid{grid-template-columns:minmax(0,1fr)}
 .retail-account-grid>.retail-sale-field:first-child,.retail-when-field{grid-column:1}
 .retail-city-field{grid-column:1}
 .retail-title h1{font-size:22px}
 .v2-section-head h2{font-size:16px!important}
}
html[data-theme="dark"] .v2-applied-rate{background:#262b28;border-color:#474e49}
`;
document.head.append(responsiveRetailStyle);

window.render();

// Goldleaf multi-shop cloud access and super-admin controls.
window.goldleafInviteToken=new URLSearchParams(location.search).get('invite')||'';
const goldleafPreviousSettings=window.settingsView;
window.settingsView=function(){
  let html=goldleafPreviousSettings();
  html=html.replace('</div><p class="hint">New to Goldleaf cloud?', '</div><div id="shopRegistrationFields" class="grid wide" hidden><div class="field"><label>Shop name *</label><input id="shopName" name="shop_name" autocomplete="organization" required></div><div class="field"><label>GST number *</label><input id="shopGst" name="gst_number" maxlength="15" pattern="[A-Za-z0-9]{15}" title="Enter the 15-character GST number" required></div><div class="field wide"><label>Shop address *</label><textarea id="shopAddress" name="address" rows="2" required></textarea></div><div class="field"><label>Phone number *</label><input id="shopPhone" name="phone" type="tel" inputmode="tel" minlength="10" required></div></div><p class="hint">New to Goldleaf cloud?');
  if(window.goldleafInviteToken)html=html.replace('New to Goldleaf cloud? Enter your email and choose a password of at least 8 characters, then tap Create account. Verify your email if prompted.','You were invited to join a Goldleaf shop. Use the invited email address and choose a password to accept.');
  html=html.replace("onclick=\"auth('signup')\">Create account",'onclick="startShopSignup()">Create account');
  if(goldleafContext?.role==='owner')html=html.replace('<section class="panel"><h2>Products</h2>','<section class="panel"><h2>Team access</h2><p class="hint">Invite team members while a seat is available. The Super Admin controls your seat limits.</p><form class="grid" onsubmit="goldleafInviteTeamMember(event)"><div class="field"><label>Email *</label><input type="email" name="email" required></div><div class="field"><label>Access</label><select name="role"><option value="user">User</option><option value="owner">Owner</option></select></div><div class="right"><button class="primary">Create invite</button></div></form><input id="goldleafInviteLink" class="wide" readonly hidden aria-label="Team invitation link"></section><section class="panel"><h2>Products</h2>');
  if(goldleafContext?.is_super_admin){html=html.replace('</section><section class="panel"><h2>Products</h2>','</section>'+goldleafSuperAdminPanel()+'<section class="panel"><h2>Products</h2>')}
  return html;
};
window.startShopSignup=function(){
  if(window.goldleafInviteToken){window.auth('signup');return}
  const box=document.getElementById('shopRegistrationFields'),fields=['shopName','shopGst','shopAddress','shopPhone'].map(id=>document.getElementById(id));
  if(!box)return;
  box.hidden=false;fields.forEach(field=>field.required=true);
  if(!box.dataset.ready){box.dataset.ready='1';const message=document.getElementById('cloudMsg');if(message)message.textContent='Enter the compulsory shop details, then tap Create account again.';fields[0]?.focus();return}
  if(!fields.every(field=>field?.checkValidity())){const first=fields.find(field=>!field?.checkValidity());first?.reportValidity();return}
  window.auth('signup');
};
window.goldleafSaveAdminShop=async function(form){
  form.preventDefault();const f=form.target,values=new FormData(f),shopId=values.get('shop_id'),plan=values.get('plan'),status=values.get('status');
  const {error}=await client.rpc('goldleaf_admin_update_shop',{p_shop_id:shopId,p_plan:plan,p_subscription_status:status,p_user_seats:Number(values.get('user_seats')),p_owner_seats:Number(values.get('owner_seats'))});
  if(error){say('Could not update shop: '+error.message);return}
  await goldleafLoadAdminShops();render();say('Shop access updated.');
};
window.goldleafInviteTeamMember=async function(event){event.preventDefault();const form=event.target,values=new FormData(form);const {data,error}=await client.rpc('goldleaf_create_member_invite',{p_email:String(values.get('email')).trim(),p_role:values.get('role')});if(error)return say('Could not create invite: '+error.message);const link=location.origin+location.pathname+'?invite='+encodeURIComponent(data);const output=document.getElementById('goldleafInviteLink');if(output){output.value=link;output.hidden=false}try{await navigator.clipboard.writeText(link);say('Invite link copied. It expires in 7 days.')}catch{say('Invite created. Copy the link shown below.')}};
async function goldleafLoadAdminShops(){if(!session||!goldleafContext?.is_super_admin||!client)return;const {data,error}=await client.rpc('goldleaf_admin_list_shops');if(error){const m=document.getElementById('cloudMsg');if(m)m.textContent='Super Admin: '+error.message;return}goldleafAdminShops=Array.isArray(data)?data:[];}
function goldleafSuperAdminPanel(){
  const rows=goldleafAdminShops.map(shop=>'<form class="panel goldleaf-admin-shop" onsubmit="goldleafSaveAdminShop(event)"><input type="hidden" name="shop_id" value="'+esc(shop.id)+'"><div class="goldleaf-admin-head"><div><b>'+esc(shop.shop_name)+'</b><div class="muted">'+esc(shop.email)+' · GST '+esc(shop.gst_number)+'</div><div class="muted">'+esc(shop.address)+' · '+esc(shop.phone)+'</div><div class="muted">'+Number(shop.owner_count||0)+' / '+Number(shop.owner_seats||1)+' owner · '+Number(shop.member_count||0)+' / '+Number(shop.user_seats||1)+' user seats</div></div><span class="pill">'+esc(shop.subscription_status)+' · '+esc(shop.plan)+'</span></div><div class="grid"><div class="field"><label>Renewal</label><select name="plan"><option value="monthly" '+(shop.plan==='monthly'?'selected':'')+'>Monthly · 1 month</option><option value="yearly" '+(shop.plan==='yearly'?'selected':'')+'>Yearly · 1 year</option><option value="demo" '+(shop.plan==='demo'?'selected':'')+'>Demo · 7 days</option><option value="trial" '+(shop.plan==='trial'?'selected':'')+'>Free trial · 7 days</option></select></div><div class="field"><label>Access status</label><select name="status"><option value="active" '+(shop.subscription_status==='active'?'selected':'')+'>Active</option><option value="trial" '+(shop.subscription_status==='trial'?'selected':'')+'>Trial</option><option value="expired" '+(shop.subscription_status==='expired'?'selected':'')+'>Expired</option><option value="suspended" '+(shop.subscription_status==='suspended'?'selected':'')+'>Suspended</option></select></div><div class="field"><label>User seats</label><input name="user_seats" type="number" min="'+Number(shop.member_count||0)+'" value="'+Number(shop.user_seats||1)+'" required></div><div class="field"><label>Owner seats</label><input name="owner_seats" type="number" min="'+Math.max(1,Number(shop.owner_count||1))+'" value="'+Number(shop.owner_seats||1)+'" required></div></div><div class="right"><button class="primary">Save access</button></div></form>').join('');
  return '<section class="panel goldleaf-admin"><h2>Super Admin</h2><p class="hint">Customer accounts, compulsory shop details, trial status, renewal and seat limits. New shops start with a 7-day trial, one owner seat and one user seat.</p><button type="button" onclick="goldleafLoadAdminShops().then(render)">Refresh shop list</button>'+(rows||'<div class="empty">No shop registrations are available yet.</div>')+'</section>';
}
function glApplySharedOrShopRates(sharedRates){
  const shared=sharedRates||{};
  const live=goldleafContext?.shared_rates_enabled!==false;
  const ratesTs=Date.parse(db.rates?.updatedAt||'')||0;
  let shopTs=Date.parse(db.shopRates?.updatedAt||'')||0;
  const sharedTs=Date.parse(shared.updatedAt||'')||0;
  // Promote newer db.rates into db.shopRates so Quick Rate Modal or Staff Rate updates never get overwritten
  if(ratesTs>shopTs && Number(db.rates?.gold22)>0 && (!live || ratesTs>sharedTs)){
    db.shopRates=Object.assign({enabled:true,sharedUpdatedAt:live?String(shared.updatedAt||''):''},db.rates);
    shopTs=ratesTs;
  }
  if(!live){
    if(db.shopRates?.enabled){db.rates=Object.assign({},db.shopRates);}
    window.glRefreshLiveRateBar?.();
    return;
  }
  const hasManualOverride=!!(db.shopRates?.enabled && (
    (shared.updatedAt && String(db.shopRates.sharedUpdatedAt||'')===String(shared.updatedAt||'')) ||
    (shopTs>0 && shopTs>=sharedTs)
  ));
  if(hasManualOverride){
    db.rates=Object.assign({},db.shopRates);
    if(Number(db.rates.gold24)>0){try{localStorage.setItem('goldleaf-cached-public-rates',JSON.stringify(db.rates));}catch{}}
    window.glRefreshLiveRateBar?.();
    return;
  }
  const merged=Object.assign({},shared);
  const ov=db.shopCashRateOverride;
  if(ov&&ov.active&&String(ov.sharedUpdatedAt||'')===String(shared.updatedAt||'')){
    merged.gold24Cash=n(ov.gold24Cash);
  }
  db.rates=merged;
  if(Number(merged.gold24)>0){try{localStorage.setItem('goldleaf-cached-public-rates',JSON.stringify(merged));}catch{}}
  window.glRefreshLiveRateBar?.();
}
window.glApplySharedOrShopRates=glApplySharedOrShopRates;
const goldleafPreviousRateBookView=window.rateBookView,goldleafPreviousSaveRateBook=window.saveRateBook;
window.rateBookView=function(){
  let html=goldleafPreviousRateBookView();
  if(!session)return html;
  const isAdmin=!!goldleafContext?.is_super_admin,live=goldleafContext?.shared_rates_enabled!==false;
  html=html.replace('<h2>Retail Rate Entry</h2>','<h2>'+(isAdmin?'Shared Retail Rate Entry':'Shop Retail Rate Entry')+'</h2>');
  if(isAdmin){
    html=html.replace('<button class="primary">Save rates</button>','<button class="primary">Save Shared Rates</button>');
  }else{
    const shopTs=Date.parse(db.shopRates?.updatedAt||'')||0,sharedTs=Date.parse(db.sharedRates?.updatedAt||'')||0;
    const hasOv=live&&!!(db.shopRates?.enabled && ((db.sharedRates?.updatedAt && String(db.shopRates.sharedUpdatedAt||'')===String(db.sharedRates?.updatedAt||'')) || (shopTs>0 && shopTs>sharedTs)));
    const status=live
      ?(hasOv?'Live shared rate is ON (manual shop override active for this cycle). Next Super Admin update will auto-sync, or click Sync Super Admin Rate.':'Live shared rate is ON (auto-synced from Super Admin). You can also enter & Save manual rates anytime.')
      :'Live shared rate is OFF. This shop maintains its own manual rates exclusively.';
    html=html.replace('<form id="rateBookForm"','<p class="muted">'+status+'</p><form id="rateBookForm"');
    html=html.replace('<button class="primary">Save rates</button>',live?'<button class="primary">Save Manual Override</button> <button type="button" onclick="useSharedRates()">↻ Sync Super Admin Rate</button>':'<button class="primary">Save Shop Rates</button>');
  }
  return html;
};
window.glSaveShopCashRate=async function(){
  const form=document.getElementById('rateBookForm');if(!form)return;
  const cashVal=n(form.elements.gold24Cash?.value);
  db.shopCashRateOverride={active:true,gold24Cash:cashVal,sharedUpdatedAt:String(db.sharedRates?.updatedAt||'')};
  db.rates=Object.assign({},db.rates,{gold24Cash:cashVal});
  if(db.shopRates?.enabled)db.shopRates.gold24Cash=cashVal;
  delete form.dataset.dirty;
  await save();render();say('Gold Pure Cash Rate saved.');
};
window.useSharedRates=async function(){
  if(goldleafContext?.shared_rates_enabled===false)return say('Live shared rate is OFF for this shop. Ask Super Admin to enable it.');
  db.shopRates=Object.assign({},db.shopRates,{enabled:false,sharedUpdatedAt:''});
  db.shopCashRateOverride={active:false};
  glApplySharedOrShopRates(db.sharedRates);
  await save();render();say('Synced to latest Super Admin live rate.');
};
window.saveRateBook=async function(event){
  if(!session){event.preventDefault();say('Sign in to save rates.');return}
  event.preventDefault();const form=event.target,f=new FormData(form),rates={gold24:n(f.get('gold24')),gold24Cash:n(f.get('gold24Cash')),gold22:n(f.get('gold22')),gold18:n(f.get('gold18')),gold14:n(f.get('gold14')),silver:n(f.get('silver')),silverBoard:n(f.get('silverBoard')),diamond:n(f.get('diamond')),oldSilver:n(db.rates.oldSilver),oldGold:n(db.rates.oldGold),entryDate:String(f.get('rateDate')||istDateTime(new Date()).date),entrySlot:String(f.get('rateSlot')||'AM'),updatedAt:new Date().toISOString()};
  if(['gold24','gold22','gold18','gold14','silver','silverBoard'].some(k=>rates[k]<=0))return say('Enter valid gold and silver rates.');
  delete form.dataset.dirty;
  if(!goldleafContext?.is_super_admin){
    const live=goldleafContext?.shared_rates_enabled!==false;
    db.shopRates=Object.assign({enabled:true,sharedUpdatedAt:live?String(db.sharedRates?.updatedAt||''):''},rates);
    db.rates=Object.assign({},rates);
    if(!live){try{localStorage.setItem('goldleaf-cached-public-rates',JSON.stringify(rates));}catch{}}
    db.rateHistory.unshift({id:crypto.randomUUID(),date:rates.entryDate,time:istDateTime(new Date()).time,slot:rates.entrySlot,createdAt:rates.updatedAt,rates:Object.assign({},rates)});
    db.rateHistory=db.rateHistory.slice(0,100);
    window.glRefreshLiveRateBar?.();
    window.glBroadcastShopRates?.(db.shopRates, db.rates);
    await save();
    if(window.v2PushPromise)await window.v2PushPromise;
    else if(typeof pushCloud==='function')await pushCloud();
    window.glBroadcastShopRates?.(db.shopRates, db.rates);
    render();
    if(window.v2LastSyncError)say('Saved on this device, but cloud sync failed: '+window.v2LastSyncError);
    else say(live?'✓ Manual shop rate override saved & synced instantly to all devices.':'✓ Shop manual rates saved & synced instantly to all devices.');
    return;
  }
  let existingMeta=db.sharedRates&&db.sharedRates._shopModulePrefs?{_shopModulePrefs:db.sharedRates._shopModulePrefs}:{};
  try{if(!existingMeta._shopModulePrefs){const curSr=await client.rpc('goldleaf_get_shared_rates');if(curSr?.data?._shopModulePrefs)existingMeta={_shopModulePrefs:curSr.data._shopModulePrefs};}}catch{}
  const fullShared=Object.assign({},existingMeta,rates);
  const {error}=await client.rpc('goldleaf_admin_set_shared_rates',{p_rates:fullShared});if(error)return say('Could not update shared rates: '+error.message);
  db.sharedRates=Object.assign({},fullShared);db.rates=rates;db.rateHistory.unshift({id:crypto.randomUUID(),date:rates.entryDate,time:istDateTime(new Date()).time,slot:rates.entrySlot,createdAt:rates.updatedAt,rates:Object.assign({},rates)});db.rateHistory=db.rateHistory.slice(0,100);localStorage.setItem(dbkey,JSON.stringify(db));try{localStorage.setItem('goldleaf-cached-public-rates',JSON.stringify(fullShared));}catch{}window.glRefreshLiveRateBar?.();try{window._glGlobalEntChannel?.send?.({type:'broadcast',event:'shared_rates_updated',payload:{sharedRates:fullShared,updatedAt:fullShared.updatedAt,at:Date.now()}});}catch{}await pushCloud();render();say('Shared rates (including Cash Rate) updated instantly for all enabled shops.');
};
const glPrevFocusedEdit=window.v2HasFocusedEdit;
window.v2HasFocusedEdit=function(){
  if(typeof glPrevFocusedEdit==='function'&&glPrevFocusedEdit())return true;
  if(document.getElementById('glQrScannerModal'))return true;
  if(document.getElementById('glTagDesignerCanvas'))return true;
  // Never collapse open '+' drill-down detail views, dropdowns, modals, or jump scroll while user is reading!
  if(document.querySelector('tr.gl-drill-row, .gl-drill-box, .retail-modal-backdrop, .platform-dialog-backdrop, #rpSellValueDropdown:not([hidden]), .rp-col-picker-menu:not([hidden]), #rcEstOrderDropDrawer:not(.hidden)'))return true;
  if((window.scrollY||0)>140||((document.getElementById('app')?.scrollTop)||0)>140)return true;
  if(document.getElementById('rateBookForm')?.dataset?.dirty)return true;
  if(document.querySelector('#app form[data-entry-dirty="1"],#app form[data-dirty="1"]'))return true;
  const tagForm=document.getElementById('rcTagBatchForm');
  if(tagForm&&Array.from(tagForm.querySelectorAll('[data-tag="tagCode"],[data-tag="productId"],[data-tag="grossWeight"]')).some(el=>String(el.value||'').trim()!==''&&String(el.value||'').trim()!=='0'))return true;
  const estForm=document.getElementById('rcEstimateForm');
  if(estForm&&Array.from(estForm.querySelectorAll('[data-q="tagCode"],[data-q="product"]')).some(el=>String(el.value||'').trim()!==''))return true;
  const saleForm=document.getElementById('customerSaleForm');
  if(saleForm&&Array.from(saleForm.querySelectorAll('[data-item="tagCode"],[data-item="product"]')).some(el=>String(el.value||'').trim()!==''))return true;
  return false;
};
if(!window.__glGlobalDirtyBound){
  window.__glGlobalDirtyBound=true;
  for(const evName of ['input','change']){
    document.addEventListener(evName,ev=>{
      const f=ev.target?.closest?.('#rcTagBatchForm,#rcEstimateForm,#customerSaleForm,#rpDocumentForm,#jlForm,#rcChitForm,#rcoForm');
      if(f)f.dataset.entryDirty='1';
    },true);
  }
}
window.pullCloud=async function(){
  if(!session||!client)return;
  if(v2CloudBusy)return;
  v2CloudBusy=true;let needsPush=false;
  try{
    const [contextResult,shared]=await Promise.all([client.rpc('goldleaf_my_context'),client.rpc('goldleaf_get_shared_rates')]);
    if(contextResult.error)throw contextResult.error;if(shared.error)throw shared.error;goldleafContext=contextResult.data||null;
    if(!goldleafContext?.shop_id&&!goldleafContext?.is_super_admin)throw new Error('This login is not connected to a shop yet. Contact the Goldleaf administrator.');
    if(goldleafContext?.is_super_admin)goldleafLoadAdminShops().then(()=>{if(page==='Super Admin')render()});
    const sharedRates=shared.data||{};
    if(!goldleafContext.has_access){db.rates=sharedRates;render();setCloudStatus('Trial ended · contact Goldleaf Super Admin');return}
    const {data,error}=await client.from('goldleaf_shop_ledgers').select('payload,updated_at').eq('shop_id',goldleafContext.shop_id).maybeSingle();if(error)throw error;
    if(data?.payload){const pending=localStorage.getItem(V2_CLOUD_PENDING_KEY)==='1';db=v2MergeCloudLedgers(data.payload,db,pending);try{const vKey='goldleaf_unsynced_vault_'+goldleafContext.shop_id;const vRaw=localStorage.getItem(vKey);if(vRaw){const vObj=JSON.parse(vRaw);if(vObj&&vObj.db){db=v2MergeCloudLedgers(db,vObj.db,true);localStorage.setItem(V2_CLOUD_PENDING_KEY,'1');}localStorage.removeItem(vKey);}}catch(_){}ensureExtendedData();needsPush=JSON.stringify(db)!==JSON.stringify(data.payload);v2LastCloudUpdatedAt=data.updated_at||''}
    else needsPush=true;
    db.sharedRates=sharedRates;glApplySharedOrShopRates(sharedRates);localStorage.setItem(dbkey,JSON.stringify(db));
    setCloudStatus('Cloud sync · '+(goldleafContext.shop_name||session.user.email));if(window.setupGoldleafRealtimeSync)setupGoldleafRealtimeSync();if(!v2HasFocusedEdit())render();
    if(needsPush){v2CloudBusy=false;setTimeout(()=>window.pushCloud(),0)}
  }catch(error){setCloudStatus('Cloud setup needed');const message=document.getElementById('cloudMsg');if(message)message.textContent='Cloud account could not load: '+error.message}
  finally{v2CloudBusy=false}
};
window.pushCloud=async function(){
  if(!session||!client||!goldleafContext?.shop_id)return;
  if(v2CloudBusy){v2CloudQueuedPush=true;return}
  v2CloudBusy=true;localStorage.setItem(V2_CLOUD_PENDING_KEY,'1');setCloudStatus('Syncing shop data…');
  try{do{v2CloudQueuedPush=false;let written=false;for(let attempt=0;attempt<5&&!written;attempt++){
    const {data:remote,error:readError}=await client.from('goldleaf_shop_ledgers').select('payload,updated_at').eq('shop_id',goldleafContext.shop_id).maybeSingle();if(readError)throw readError;
    if(remote?.payload)db=v2MergeCloudLedgers(remote.payload,db,true);
    const shared=await client.rpc('goldleaf_get_shared_rates');if(shared.error)throw shared.error;db.sharedRates=shared.data||db.sharedRates;glApplySharedOrShopRates(db.sharedRates);
    const updated=new Date(Math.max(Date.now(),(Date.parse(remote?.updated_at||'')||0)+1)).toISOString(),payload={shop_id:goldleafContext.shop_id,payload:db,updated_at:updated};
    if(remote){let request=client.from('goldleaf_shop_ledgers').update({payload:db,updated_at:updated}).eq('shop_id',goldleafContext.shop_id);if(remote.updated_at)request=request.eq('updated_at',remote.updated_at);const {data,error}=await request.select('updated_at').maybeSingle();if(error)throw error;if(!data)continue}
    else{const {error}=await client.from('goldleaf_shop_ledgers').insert(payload);if(error){if(error.code==='23505')continue;throw error}}
    written=true;v2LastCloudUpdatedAt=updated;
  }if(!written)throw new Error('Shop records changed repeatedly. Save again in a moment.');localStorage.removeItem(V2_CLOUD_PENDING_KEY);localStorage.setItem(v2CloudMarker(),'1');window.v2LastSyncError='';setCloudStatus('Cloud sync · '+(goldleafContext.shop_name||session.user.email))}while(v2CloudQueuedPush)}
  catch(error){window.v2LastSyncError=error.message;setCloudStatus('Sync issue · saved on this device');const message=document.getElementById('cloudMsg');if(message)message.textContent='Shop data sync could not finish: '+error.message}
  finally{v2CloudBusy=false}
};
const goldleafRenderWithTenant=window.render;
window.render=function(){if(session&&goldleafContext&&!goldleafContext.has_access){const host=document.getElementById('app');if(host){const expiry=goldleafContext.expires_at?new Date(goldleafContext.expires_at).toLocaleDateString('en-IN'):'—';host.innerHTML='<header class="top"><div><div class="eyebrow">GOLDLEAF · SUBSCRIPTION</div><h1>Trial period ended</h1><div class="muted">Your shop data remains saved. Contact Goldleaf Super Admin to renew access.</div></div></header><section class="panel"><h2>'+esc(goldleafContext.shop_name||'Your shop')+'</h2><p>Access ended: <b>'+esc(expiry)+'</b></p><p>Contact: gengadharan28@gmail.com</p></section>';return}}return goldleafRenderWithTenant()};
const goldleafBaseSettingsRender=window.settingsView;
window.settingsView=function(){let html=goldleafBaseSettingsRender();if(goldleafContext?.is_super_admin&&!html.includes('class="goldleaf-admin"'))html=html.replace('</section><section class="panel"><h2>Products</h2>','</section>'+goldleafSuperAdminPanel()+'<section class="panel"><h2>Products</h2>');return html};
const goldleafBaseDash=window.dash;
window.dash=function(){let html=goldleafBaseDash();if(!session)html=html.replace('<section class="panel quick-panel">','<section class="panel"><h2>Start your Goldleaf shop</h2><p>Register with your shop name, GST number, address and phone. Sign up to start a free 7-day trial.</p><button class="primary" onclick="go(\'Settings\');setTimeout(()=>{document.getElementById(\'auth\')?.classList.remove(\'hidden\')},0)">Create account / Sign in</button></section><section class="panel quick-panel">');if(goldleafContext?.shop_name)html=html.replace('<div class="cards">','<section class="panel goldleaf-plan-card"><b>'+esc(goldleafContext.shop_name)+'</b> · '+esc(goldleafContext.plan)+' '+esc(goldleafContext.subscription_status)+' · expires '+esc(new Date(goldleafContext.expires_at).toLocaleDateString('en-IN'))+' · '+Number(goldleafContext.owner_seats||1)+' owner seat / '+Number(goldleafContext.user_seats||1)+' user seat(s)</section><div class="cards">');return html};
const goldleafBaseHistory=window.updateHistoryView;
window.updateHistoryView=function(){let html=goldleafBaseHistory();html=html.replace('Goldleaf v2.0.9','Goldleaf v2.3.0').replace('<h3>v2.0.9 · 6 Nov 2026 · Current</h3><ul><li>Settings now accepts custom purity values from 1 to 100, including decimal values.</li></ul>','<h3>v2.3.0 · 6 Nov 2026 · Current</h3><ul><li>Added public shop registration with compulsory GST and contact details, secure super-admin controls, 7-day trials, monthly/yearly/demo renewals and user/owner seat limits.</li><li>Added a shared Rate Book controlled by Super Admin and automatic shop account sync across devices.</li></ul><article class="release-note"><h3>v2.0.9 · 6 Nov 2026</h3><ul><li>Settings now accepts custom purity values from 1 to 100, including decimal values.</li></ul></article>');return html};
const goldleafCurrentHistory=window.updateHistoryView;
window.updateHistoryView=function(){let html=goldleafCurrentHistory();html=html.replace('Goldleaf v2.3.0','Goldleaf v2.8.8').replace('<h2>Update history</h2>','<h2>Update history</h2><article class="release-note"><h3>v2.8.8 · 8 Nov 2026 · Current</h3><ul><li>Fixed vertical scrolling in the Retail Sales Bill on desktop and kept the bill actions easy to reach.</li></ul></article>').replace('<h3>v2.3.0 · 6 Nov 2026 · Current</h3>','<h3>v2.3.0 · 6 Nov 2026</h3>');return html};
const goldleafHistory288=window.updateHistoryView;
window.updateHistoryView=function(){let html=goldleafHistory288();html=html.replace('Goldleaf v2.8.8','Goldleaf v2.8.9').replace('<h2>Update history</h2>','<h2>Update history</h2><article class="release-note"><h3>v2.8.9 · 8 Nov 2026 · Current</h3><ul><li>Fixed desktop Retail Sales Bill page scrolling by making its actual content container scroll, while keeping Save and Print actions reachable.</li></ul></article>').replace('<article class="release-note"><h3>v2.8.8 · 8 Nov 2026 · Current</h3><ul><li>Fixed vertical scrolling in the Retail Sales Bill on desktop and kept the bill actions easy to reach.</li></ul></article>','').replace('<h3>v2.3.0 · 6 Nov 2026 · Current</h3>','<h3>v2.3.0 · 6 Nov 2026</h3>');return html};
const goldleafHistory289=window.updateHistoryView;
window.updateHistoryView=function(){let html=goldleafHistory289();html=html.replace('Goldleaf v2.8.9','Goldleaf v2.9.0').replace('<h2>Update history</h2>','<h2>Update history</h2><article class="release-note"><h3>v2.9.0 · 8 Nov 2026 · Current</h3><ul><li>Fixed desktop Retail Sales Bill scrolling by sizing the actual app scroll area to the viewport and keeping Save/Print visible.</li></ul></article>').replace('<article class="release-note"><h3>v2.8.9 · 8 Nov 2026 · Current</h3><ul><li>Fixed desktop Retail Sales Bill page scrolling by making its actual content container scroll, while keeping Save and Print actions reachable.</li></ul></article>','');return html};
const goldleafHistory290=window.updateHistoryView;
window.updateHistoryView=function(){let html=goldleafHistory290();html=html.replace('Goldleaf v2.9.0','Goldleaf v2.10.1').replace('<h2>Update history</h2>','<h2>Update history</h2><article class="release-note"><h3>v2.9.1 · 8 Nov 2026</h3><ul><li>Reordered Retail Chit steps as Group, Type, Mapping, then Entry; Chit opens at Group first.</li></ul></article>').replace('<h3>v2.9.0 · 8 Nov 2026 · Current</h3>','<h3>v2.9.0 · 8 Nov 2026</h3>');return html};
const goldleafTenantStyle=document.createElement('style');goldleafTenantStyle.textContent='.goldleaf-admin-shop{margin:12px 0;padding:14px}.goldleaf-admin-head{display:flex;justify-content:space-between;gap:12px;align-items:flex-start;margin-bottom:10px}.goldleaf-admin-head .muted{font-size:12px;margin-top:3px}.goldleaf-plan-card{background:#f5efe3;border-color:#d8c59e}.goldleaf-admin{border-color:#b89559}html[data-theme="dark"] .goldleaf-plan-card{background:#302e28;border-color:#65543a}';document.head.append(goldleafTenantStyle);

/* Mobile & Desktop PWA Push Notification Engine (Rate Pop-ups, Live Rate Updates & Critical Alerts) */
(function(){
  const NOTIF_LAST_RATE_KEY='goldleaf-last-notified-rate-ts';
  window.glSyncNativeAndroidAlerts=function(){
    try{
      if(!window.GoldleafNotifications||typeof window.GoldleafNotifications.syncSessionForAlerts!=='function')return;
      const url=String(client?.supabaseUrl||db?.cloud?.url||'').trim();
      const key=String(client?.supabaseKey||db?.cloud?.key||'').trim();
      const tok=String(session?.access_token||'').trim();
      const isSuper=!!(typeof goldleafContext!=='undefined'&&goldleafContext?.is_super_admin);
      const email=String(session?.user?.email||'').trim();
      if(isSuper&&url&&key&&tok){
        window.GoldleafNotifications.syncSessionForAlerts(url,key,tok,true,email);
      }else if(typeof window.GoldleafNotifications.clearSessionForAlerts==='function'){
        window.GoldleafNotifications.clearSessionForAlerts();
      }
    }catch(_){}
  };
  window.glNotifyDevice=async function(title,body,tag='goldleaf-alert',route='Rate Book',critical=false){
    try{
      if(typeof window.glPushNotification==='function'){
        window.glPushNotification({title:String(title||'Goldleaf ERP'),message:String(body||''),category:critical?'otp':'activity',tone:critical?'danger':'info',icon:critical?'🚨':'🔔'});
      }
      if(critical&&document.visibilityState==='visible'&&typeof window.glModalAlert==='function'&&!document.getElementById('glUniversalNotice')){
        window.glModalAlert(String(body||''),{title:String(title||'Goldleaf ERP'),icon:'🚨',tone:'danger',okText:'OK'});
      }
      if(window.GoldleafNotifications&&typeof window.GoldleafNotifications.showNotification==='function'){
        try{
          window.GoldleafNotifications.showNotification(String(title||'Goldleaf ERP'),String(body||''),String(tag||'goldleaf-alert'),String(route||'Rate Book'),!!critical);
          return true;
        }catch(_){}
      }
      if(typeof Notification==='undefined'||Notification.permission!=='granted')return false;
      const opts={
        body:String(body||''),
        icon:'./icon-192.png',
        badge:'./icon-192.png',
        tag:tag||'goldleaf-alert',
        renotify:true,
        requireInteraction:!!critical,
        vibrate:[180,80,180],
        data:{route:route||'Rate Book'}
      };
      if('serviceWorker' in navigator){
        const reg=await navigator.serviceWorker.ready;
        if(reg&&typeof reg.showNotification==='function'){
          await reg.showNotification(title||'Goldleaf ERP',opts);
          return true;
        }
      }
      new Notification(title||'Goldleaf ERP',opts);
      return true;
    }catch(_){return false;}
  };
  window.glEnableMobileNotifications=async function(){
    if(window.GoldleafNotifications&&typeof window.GoldleafNotifications.requestPermission==='function'){
      window.GoldleafNotifications.requestPermission();
      window.glSyncNativeAndroidAlerts?.();
      await window.glNotifyDevice('Goldleaf ERP · Alerts Enabled','Breach Alerts & Rate updates will appear in Android Notification Bar even when using other apps.','goldleaf-enabled','Audit & security',true);
      render();
      say('✓ Android push notifications enabled!');
      return;
    }
    if(typeof Notification==='undefined')return say('Notifications are not supported in this browser. Install Goldleaf to your Home Screen first.');
    const perm=Notification.permission==='granted'?'granted':await Notification.requestPermission();
    if(perm!=='granted')return say('Notification permission was blocked. Please allow notifications in browser/app settings.');
    await window.glNotifyDevice('Goldleaf ERP · Alerts Enabled','Daily Rate reminders, live Board Rate updates, and critical alerts will now appear on this device.','goldleaf-enabled','Rate Book',false);
    render();
    say('✓ Mobile & Desktop push notifications enabled!');
  };
  const prevShowRateReminder=window.showRateReminder;
  if(typeof prevShowRateReminder==='function'){
    window.showRateReminder=function(slot,date){
      const res=prevShowRateReminder.apply(this,arguments);
      window.glNotifyDevice(
        'Goldleaf · Rate Reminder ('+(slot?.label||'Now')+')',
        'Time to update today’s 22K Gold & Silver Board Rate in Rate Book.',
        'goldleaf-rate-reminder-'+(date||'')+'-'+(slot?.key||''),
        'Rate Book',
        true
      );
      return res;
    };
  }
  const prevApplyRates=window.glApplySharedOrShopRates;
  if(typeof prevApplyRates==='function'){
    window.glApplySharedOrShopRates=function(sharedRates){
      const beforeTs=String(db?.rates?.updatedAt||'');
      const res=prevApplyRates.apply(this,arguments);
      const afterTs=String(db?.rates?.updatedAt||'');
      const lastNotified=localStorage.getItem(NOTIF_LAST_RATE_KEY)||'';
      if(afterTs && afterTs!==beforeTs && afterTs!==lastNotified && Number(db?.rates?.gold22)>0){
        localStorage.setItem(NOTIF_LAST_RATE_KEY,afterTs);
        const g22=Number(db.rates.gold22).toLocaleString('en-IN');
        const slv=Number(db.rates.silverBoard||db.rates.silver||0).toLocaleString('en-IN');
        window.glNotifyDevice('Goldleaf · Board Rate Updated','22K Gold: ₹'+g22+'/g · Silver Board: ₹'+slv+'/g','goldleaf-rate-update','Rate Book',false);
      }
      return res;
    };
  }
  const prevRateBookViewNotif=window.rateBookView;
  if(typeof prevRateBookViewNotif==='function'){
    window.rateBookView=function(){
      let html=prevRateBookViewNotif.apply(this,arguments);
      const granted=typeof Notification!=='undefined'&&Notification.permission==='granted';
      const bellSvg = (typeof erpIcon==='function'?erpIcon('bell',13):'<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>');
      const btn='<button type="button" onclick="glEnableMobileNotifications()" style="display:inline-flex;align-items:center;gap:5px;margin-left:8px;min-height:30px;padding:4px 10px;font-size:11.5px;border-radius:999px" title="Enable mobile & desktop push notifications for Rate Reminders and live Rate Updates">'+bellSvg+'<span>'+(granted?'Push Alerts ON':'Enable Push Alerts')+'</span></button>';
      return html.replace('<span class="pill">Retail</span>','<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap"><span class="pill">Retail</span>'+btn+'</div>');
    };
  }
  if('serviceWorker' in navigator){
    navigator.serviceWorker.addEventListener('message',e=>{
      if(e.data?.type==='GL_NAVIGATE_ROUTE'&&typeof go==='function'){
        go(e.data.route||'Rate Book');
      }
    });
  }
})();

window.render();

