// Retail purchase documents share the existing shop ledger JSON and RLS.
const RP_SECTIONS=['Purchase','Purchase Return','Payment','Old Jewel Purchase','Old Jewel Purchase Return','Purchase Entry (Bills)','Kacha Pure Conversion'];
const RP_KINDS=['purchase','purchase-return','payment','old-purchase','old-return','bill-entry','conversion'];
let rpSection='Purchase',rpEdit='',rpSupplierFilter='';

function rpEnsure(){
  if(!Array.isArray(db.retailSuppliers))db.retailSuppliers=[];
  if(!Array.isArray(db.retailDocuments))db.retailDocuments=[];
}
function rpDocs(kind,supplierId){
  rpEnsure();
  return db.retailDocuments.filter(x=>x&&(!kind||(x.kind||x.type)===kind)&&(!supplierId||x.supplierId===supplierId));
}
function rpCancelledVouchers(kind){
  return rpDocs('cancelled-purchase-voucher').flatMap(archive=>{
    const original=archive.originalVoucher;
    return original?.kind===kind
      ?[{...original,id:archive.id,cancelled:true,originalVoucherId:original.id}]
      :[];
  });
}
function rpSupplier(id){
  rpEnsure();
  return db.retailSuppliers.find(x=>x.id===id);
}
// Account references stay on the source voucher, so edits cannot create duplicate postings.
function rpPaymentLedgers(method){
  const groups=method==='Cash'?['Cash in hand']:['Bank Accounts','Bank OD A/c'];
  return (db.retailDocuments||[]).filter(x=>(x.kind==='retail-ledger'||x.type==='retail-ledger')&&groups.includes(x.parentGroup));
}
function rpPaymentAccountOptions(method,selected=''){
  return '<option value="">Select '+(method==='Cash'?'cash':'bank')+' account</option>'+rpPaymentLedgers(method).filter(x=>!x.disabled||x.id===selected).map(x=>'<option value="'+esc(x.id)+'" '+(x.id===selected?'selected':'')+'>'+esc(x.name)+(x.disabled?' (disabled)':'')+'</option>').join('');
}
function rpPaymentAccountField(method,name,selected=''){
  return '<label class="rb-field"><span>'+method+' account</span><select name="'+name+'">'+rpPaymentAccountOptions(method,selected)+'</select></label>';
}
function rpPaymentAccountError(method,id){
  return id&&!rpPaymentLedgers(method).some(x=>x.id===id)?'Select a valid '+(method==='Cash'?'cash':'bank')+' account for '+method+' payment.':'';
}
window.rpRefreshPaymentAccount=function(select){
  const row=select.closest('.rb-collection-row'),account=row?.querySelector('[data-rp-account]');
  if(account)account.innerHTML=rpPaymentAccountOptions(select.value,account.value);
};
function rpCashBankEvents(asOf=''){
  const events=[];
  const add=(d,method,amount,ledgerId,refund=false,reference='')=>{
    if(!n(amount))return;
    events.push({id:d.id,when:String(d.when||d.date||d.createdAt||'').slice(0,10),ref:d.documentNo||d.id,kind:d.kind||d.type,method,ledgerId:ledgerId||'',amount:rbRound((refund?1:-1)*n(amount)),details:reference||d.reference||''});
  };
  for(const d of rpDocs()){
    if(asOf&&String(d.when||d.date||d.createdAt||'').slice(0,10)>asOf)continue;
    if(['purchase','old-purchase','bill-entry','retail-purchase'].includes(d.kind||d.type)){
      add(d,'Cash',rpInvoiceCashPaid(d),d.paidCashAccount);
      for(const [method,key] of [['Bank','Bank'],['Card','Card'],['UPI','Upi'],['Cheque','Cheque']])add(d,method,d['paid'+key],d['paid'+key+'Account'],false,d['paid'+key+'Ref']);
    }else if(d.kind==='payment'&&d.paymentMode!=='apply-advance'&&d.paymentMode!=='metal'){
      for(const row of d.collections||[])add(d,row.method,row.amount,row.accountId,d.direction==='refund',row.reference);
    }else if(['purchase-return','old-return'].includes(d.kind))add(d,d.refundMethod||'Cash',d.refundReceived,d.refundAccount,true);
    else if(d.kind==='conversion')add(d,d.paidMethod||'Cash',d.paidAmount,d.paidAccount);
  }
  return events;
}
function rpSupplierOptions(id='',empty='Select supplier / seller'){
  rpEnsure();
  return '<option value="">'+empty+'</option>'+db.retailSuppliers.map(x=>'<option value="'+esc(x.id)+'" '+(id===x.id?'selected':'')+'>'+esc(x.name)+'</option>').join('');
}

function rpItemCalc(x,kind='purchase'){
  const id=x.id||crypto.randomUUID();
  const metal=x.metal==='Silver'?'Silver':'Gold';
  const pieces=n(x.pieces||1);
  const grossWeight=n(x.grossWeight);
  const lessWeight=n(x.lessWeight),stoneWeight=n(x.stoneWeight),diamondLessWeight=n(x.diamondLessWeight);
  const netWeight=rbGrams(Math.max(0,grossWeight-lessWeight-stoneWeight-diamondLessWeight));
  const meltingLossPercent=n(x.meltingLossPercent||x.meltingLoss||0);
  const meltingLossWeight=rbGrams(netWeight*meltingLossPercent/100);
  const touchPercent=n(x.purity??(kind==='old-purchase'?91.6:100)); // Assayed Touch %
  const purity=touchPercent;
  const netMelted=rbGrams(Math.max(0,netWeight-meltingLossWeight));
  const pureWeight=rbGrams(netMelted*touchPercent/100);
  const wastage=n(x.wastage||0);
  const wastageWeight=rbGrams(netWeight*wastage/100);
  const valueAddedWeight=n(x.valueAddedWeight);
  const payablePure=kind==='old-purchase'?pureWeight:rbGrams(pureWeight+wastageWeight+valueAddedWeight);
  const rate=n(x.rate);
  const makingMode=x.makingMode==='gram'?'gram':x.makingMode==='fixed'?'fixed':'piece';
  const makingRate=n(x.makingRate);
  const makingTotal=kind==='old-purchase'?0:rbRound(makingRate*(makingMode==='gram'?netWeight:makingMode==='piece'?pieces:1));
  const stoneAmount=n(x.stoneAmount||0),diamondCarats=n(x.diamondCarats||0),diamondRate=n(x.diamondRate||0),diamondAmount=n(x.diamondAmount)>0?n(x.diamondAmount):(diamondCarats>0&&diamondRate>0?rbRound(diamondCarats*diamondRate):0),itemDiscount=n(x.itemDiscount||0);
  const otherAmount=n(x.otherAmount||0);
  const metalAmount=rbRound(payablePure*rate);
  const subtotal=kind==='old-purchase'?rbRound(metalAmount-otherAmount):rbRound(metalAmount+makingTotal+stoneAmount+diamondAmount+otherAmount-itemDiscount);

  if(kind==='bill-entry'){
    const quantity=n(x.quantity),discount=n(x.discount),base=rbRound(quantity*rate),gstRate=n(x.gstRate),after=rbRound(Math.max(0,base-discount));
    return Object.assign({},x,{id,product:String(x.product||'').trim(),quantity,rate,discount,gstRate,base,subtotal:after,grossWeight:0,netWeight:0,pureWeight:0,payablePure:0,pieces:quantity,metal:'Other',makingTotal:0,otherAmount:0});
  }

  return Object.assign({},x,{
    id,metal,product:String(x.product||'').trim(),huid:String(x.huid||x.tagCode||'').trim(),tagCode:String(x.tagCode||x.huid||'').trim(),
    pieces,grossWeight,lessWeight,stoneWeight,diamondLessWeight,valueAddedWeight,netWeight,meltingLossPercent,meltingLossWeight,purity,touchPercent,
    pureWeight,wastage,wastageWeight,payablePure,rate,makingMode,makingRate,makingTotal,
    stoneAmount,diamondAmount,itemDiscount,otherAmount,metalAmount,subtotal
  });
}

function rpPurchaseCalc(items,options={}){
  const kind=options.kind||'purchase',rows=items.map(x=>rpItemCalc(x,kind)),subtotal=rbRound(rows.reduce((s,x)=>s+x.subtotal,0));
  const extraCharges=(options.extraCharges||[]).map(x=>({type:x.type||'Other',hsn:String(x.hsn||''),amount:n(x.amount),gstRate:n(x.gstRate)}));
  const taxGroups=(options.taxGroups||[]).map(x=>({type:x.type==='TDS'?'TDS':'TCS',rate:n(x.rate),beforeGst:!!x.beforeGst,manualAmount:n(x.manualAmount),remarks:String(x.remarks||'')}));
  const chargeTotal=rbRound(extraCharges.reduce((sum,x)=>sum+x.amount,0));
  const discount=n(options.discount),otherCharges=rbRound(n(options.otherCharges)+chargeTotal),gstEnabled=!!options.gstEnabled,gstRate=n(options.gstRate),inclusive=options.taxTreatment==='inclusive',basis=kind==='bill-entry'?'amount':options.basis==='metal'?'metal':'amount';
  let taxable=0,tax=0;
  if(kind==='bill-entry'){
    for(const x of rows){
      const share=subtotal>0?discount*x.subtotal/subtotal:0,value=Math.max(0,x.subtotal-share),r=gstEnabled?(x.taxGroupId?x.gstRate:x.taxGroup==='Bill GST rate'?gstRate:x.taxGroup==='Exempt'?0:x.gstRate):0,base=inclusive?value/(1+r/100):value;
      x.effectiveGstRate=r;
      x.lineTax=rbRound(inclusive?value-base:base*r/100);
      x.lineTotal=rbRound(base+(inclusive?value-base:base*r/100));
      taxable+=base;tax+=base*r/100;
    }
    const charges=[{amount:n(options.otherCharges),gstRate},...extraCharges];
    for(const charge of charges){
      const rate=gstEnabled?(charge.gstRate||gstRate):0;
      const base=inclusive?charge.amount/(1+rate/100):charge.amount;
      taxable+=base;
      tax+=inclusive?charge.amount-base:base*rate/100;
    }
  } else if(kind==='purchase'&&gstEnabled){
    const itemValue=Math.max(0,subtotal-discount);
    const parts=rows.map(row=>({
      value:subtotal>0?itemValue*row.subtotal/subtotal:0,
      rate:n(row.gstRate)>0?n(row.gstRate):gstRate
    }));
    parts.push({value:n(options.otherCharges),rate:gstRate});
    for(const charge of extraCharges)parts.push({value:charge.amount,rate:charge.gstRate||gstRate});
    for(const part of parts){
      const base=inclusive?part.value/(1+part.rate/100):part.value;
      taxable+=base;
      tax+=inclusive?part.value-base:base*part.rate/100;
    }
  } else {
    const after=Math.max(0,subtotal-discount+otherCharges),base=gstEnabled&&inclusive?after/(1+gstRate/100):after;
    taxable=base;tax=gstEnabled?base*gstRate/100:0;
  }
  taxable=rbRound(taxable);
  tax=gstEnabled&&inclusive?rbRound(Math.max(0,subtotal-discount+otherCharges)-taxable):rbRound(tax);
  const extraTax=gstEnabled?rbRound(extraCharges.reduce((sum,charge)=>{
    const rate=charge.gstRate||gstRate;
    return sum+(inclusive?charge.amount-charge.amount/(1+rate/100):charge.amount*rate/100);
  },0)):0;

  // TDS (Section 194Q - 0.1% deduction) / TCS (Section 206C(1H) - 0.1% addition)
  const tdsTcsMode=options.tdsTcsMode||'none';
  let tdsAmount=0,tcsAmount=0;
  if(tdsTcsMode==='tds194q'){
    tdsAmount=rbRound(taxable*0.001);
  } else if(tdsTcsMode==='tcs206c'){
    tcsAmount=rbRound((taxable+tax)*0.001);
  }
  for(const x of taxGroups){
    const calculated=x.manualAmount||rbRound((x.beforeGst?taxable:taxable+tax)*x.rate/100);
    if(x.type==='TDS')tdsAmount=rbRound(tdsAmount+calculated);
    else tcsAmount=rbRound(tcsAmount+calculated);
  }

  const beforeRound=rbRound(taxable+tax+tcsAmount-tdsAmount);
  const rounded=options.roundMode==='nearest'?Math.round(beforeRound):options.roundMode==='down'?Math.floor(beforeRound):options.roundMode==='up'?Math.ceil(beforeRound):beforeRound;
  const roundOff=['Add','Sub'].includes(options.roundMode)?rbRound(n(options.manualRound)*(options.roundMode==='Add'?1:-1)):rbRound(rounded-beforeRound);
  const totalAmount=rbRound(beforeRound+roundOff);

  const goldPure=rbGrams(rows.filter(x=>x.metal==='Gold').reduce((s,x)=>s+x.payablePure,0));
  const silverPure=rbGrams(rows.filter(x=>x.metal==='Silver').reduce((s,x)=>s+x.payablePure,0));
  const charges=rbRound(rows.reduce((s,x)=>s+x.makingTotal+x.otherAmount+x.stoneAmount+x.diamondAmount-x.itemDiscount,0)+otherCharges+(inclusive?0:tax)+tcsAmount-tdsAmount-discount+roundOff);
  const amountDebit=basis==='metal'?charges:totalAmount;

  // Multi-Mode Payment Breakdown
  const paidCash=n(options.paidCash||0);
  const paidBank=n(options.paidBank||0);
  const paidCard=n(options.paidCard||0);
  const paidUpi=n(options.paidUpi||0);
  const legacyPaid=n(options.paidAmount||0);
  const paidCheque=n(options.paidCheque||0);
  const totalPaidMoney=rbRound(paidCash+paidBank+paidCard+paidUpi+paidCheque+(legacyPaid&&!paidCash&&!paidBank&&!paidCard&&!paidUpi&&!paidCheque?legacyPaid:0));
  const metalDelivered=rbGrams(options.metalDelivered||0);
  const metalDeliveredMetal=options.metalDeliveredMetal||'Gold';

  const goldDebit=basis==='metal'?(metalDeliveredMetal==='Gold'?Math.max(0,rbGrams(goldPure-metalDelivered)):goldPure):0;
  const silverDebit=basis==='metal'?(metalDeliveredMetal==='Silver'?Math.max(0,rbGrams(silverPure-metalDelivered)):silverPure):0;

  return {
    rows,subtotal,discount,otherCharges,extraCharges,taxGroups,extraTax,gstEnabled,gstRate,taxTreatment:inclusive?'inclusive':'exclusive',
    taxableValue:taxable,gstAmount:tax,tdsTcsMode,tdsAmount,tcsAmount,roundOff,totalAmount,basis,
    goldPure,silverPure,amountDebit,goldDebit,silverDebit,
    paidCash,paidBank,paidCard,paidUpi,paidCheque,paidAmount:totalPaidMoney,
    paidBankRef:String(options.paidBankRef||'').trim(),paidUpiRef:String(options.paidUpiRef||'').trim(),
    metalDelivered,metalDeliveredMetal,
    balance:rbRound(amountDebit-totalPaidMoney),
    grossWeight:rbGrams(rows.reduce((s,x)=>s+x.grossWeight,0)),
    netWeight:rbGrams(rows.reduce((s,x)=>s+x.netWeight,0)),
    pieces:rows.reduce((s,x)=>s+x.pieces,0)
  };
}

function rpReturnUsed(sourceId,itemId,exclude=''){
  return rpDocs().filter(x=>x.id!==exclude&&['purchase-return','old-return'].includes(x.kind)&&x.sourceId===sourceId).flatMap(x=>x.returnLines||[x]).filter(x=>x.sourceItemId===itemId).reduce((a,x)=>({quantity:a.quantity+n(x.returnQuantity),weight:a.weight+n(x.returnWeight),amount:a.amount+n(x.creditAmount),gold:a.gold+n(x.goldCredit),silver:a.silver+n(x.silverCredit)}),{quantity:0,weight:0,amount:0,gold:0,silver:0});
}
function rpReturnLimit(sourceId,itemId,exclude=''){
  const source=rpDocs().find(x=>x.id===sourceId),item=source?.items?.find(x=>x.id===itemId);
  if(!item)return null;
  const used=rpReturnUsed(sourceId,itemId,exclude),byQty=source.kind==='bill-entry',quantity=byQty?n(item.quantity):n(item.netWeight),share=n(source.subtotal)>0?n(item.subtotal)/n(source.subtotal):0,amount=source.basis==='metal'?n(source.amountDebit)*share:n(source.totalAmount)*share;
  return {source,item,used,byQty,available:rbGrams(quantity-(byQty?used.quantity:used.weight)),originalQuantity:quantity,originalAmount:amount,availableAmount:rbRound(amount-used.amount)};
}
function rpOldApplied(id,excludeInvoice=''){
  return rbCustomerSales().filter(s=>s.id!==excludeInvoice).reduce((total,s)=>total+(s.oldGoldItems||[]).filter(x=>x.purchaseDocId===id).reduce((v,x)=>v+n(x.amount),0),0);
}
function rpAdvanceReferences(payment){
  const docs=rpDocs('',payment.supplierId);
  return {
    advance:docs.find(doc=>doc.id===payment.advanceSourceId)?.documentNo||payment.advanceSourceId||'—',
    bill:docs.find(doc=>doc.id===payment.advanceBillId)?.documentNo||payment.advanceBillId||'—'
  };
}
function rpAdvanceDescription(payment){
  const {advance,bill}=rpAdvanceReferences(payment);
  return 'Advance '+advance+' → '+bill+' · '+rateMoney(payment.advanceAmount);
}
function rpSupplierEvents(id){
  const kinds=['purchase','old-purchase','bill-entry','purchase-return','old-return','payment','conversion','retail-purchase'];
  const documents=rpDocs('',id).filter(d=>kinds.includes(d.kind||d.type));
  const events=documents.map(d=>{
    const kind=d.kind||d.type;
    const delta=kind==='retail-purchase'?{amount:n(d.amountDebit??d.netAmount??d.amount)-n(d.paidAmount),gold:0,silver:0}:rpDelta(d);
    const allocation=d.paymentMode==='apply-advance';
    const details=allocation?rpAdvanceDescription(d):d.reference||d.product||(d.items||[]).map(x=>x.product).join(' + ');
    return {id:d.id,when:d.when||d.date||d.createdAt,createdAt:d.createdAt,kind:allocation?'Advance allocation':RP_SECTIONS[RP_KINDS.indexOf(kind)]||'Purchase',ref:d.documentNo||d.billNo||d.id,details,...delta};
  });
  const oldIds=new Set(documents.filter(d=>d.kind==='old-purchase').map(d=>d.id));
  for(const sale of rbCustomerSales()){
    const amount=(sale.oldGoldItems||[]).filter(x=>oldIds.has(x.purchaseDocId)).reduce((sum,x)=>sum+n(x.amount),0);
    if(amount)events.push({id:sale.id,when:sale.when||sale.createdAt,createdAt:sale.createdAt,kind:'Sales exchange settlement',ref:sale.documentNo||sale.id,details:accountName(sale.partyId,'customer'),amount:-amount,gold:0,silver:0});
  }
  return events.sort((a,b)=>whenStr(a).localeCompare(whenStr(b))||(a.createdAt||'').localeCompare(b.createdAt||'')||String(a.id||'').localeCompare(String(b.id||'')));
}
function rpSupplierBalance(id,exclude='',asOf=''){
  if(!id)return {amount:0,gold:0,silver:0};
  const supplier=rpSupplier(id)||{};
  const cutoffDate=String(asOf||'').slice(0,10);
  const cutoffTime=String(asOf||'').length>10?Date.parse(asOf):NaN;
  const includeOpening=!cutoffDate||!supplier.openingEffectiveDate||supplier.openingEffectiveDate<=cutoffDate;
  let amount=includeOpening?n(supplier.openingAmount):0,gold=includeOpening?n(supplier.openingGold):0,silver=includeOpening?n(supplier.openingSilver):0;
  for(const d of rpSupplierEvents(id)){
    const eventTime=Date.parse(d.when||'');
    const later=Number.isFinite(cutoffTime)&&Number.isFinite(eventTime)?eventTime>cutoffTime:cutoffDate&&String(d.when||'').slice(0,10)>cutoffDate;
    if(d.id===exclude||later)continue;
    amount+=d.amount;gold+=d.gold;silver+=d.silver;
  }
  return {amount:rbRound(amount),gold:rbGrams(gold),silver:rbGrams(silver)};
}
function rpStockSources(exclude=''){
  const sources=rpDocs('old-purchase').map(d=>({id:d.id,label:(d.documentNo||d.id.slice(0,8))+' · '+(rpSupplier(d.supplierId)?.name||'Seller'),metal:d.metal||d.items?.[0]?.metal||'Gold',weight:n(d.netWeight),pure:(d.items||[]).reduce((s,x)=>s+n(x.pureWeight),0),amount:n(d.totalAmount),returned:rpDocs('old-return').filter(x=>x.sourceId===d.id).reduce((s,x)=>s+n(x.returnWeight),0)}));
  for(const s of rbCustomerSales()){
    const items=(s.oldGoldItems||[]).filter(x=>!x.purchaseDocId);
    if(!items.length)continue;
    for(const metal of ['Gold','Silver']){
      const mItems=items.filter(x=>(x.metal||(/silver/i.test(String(x.type||x.product||''))?'Silver':'Gold'))===metal);
      if(mItems.length)sources.push({id:'sale:'+s.id+(metal==='Silver'?':silver':''),label:'Exchange '+(s.documentNo||s.id.slice(0,8))+' · '+accountName(s.partyId,'customer')+' ('+metal+')',metal,weight:mItems.reduce((v,x)=>v+n(x.weight),0),pure:mItems.reduce((v,x)=>v+n(x.pureGrams),0),amount:mItems.reduce((v,x)=>v+n(x.amount),0),returned:0});
    }
  }
  return sources.map(s=>{const used=rpDocs('conversion').filter(x=>x.id!==exclude).reduce((sum,d)=>sum+(d.sources||[]).filter(x=>x.sourceId===s.id).reduce((v,x)=>v+n(x.weight),0),0),available=rbGrams(s.weight-s.returned-used);return Object.assign({},s,{available:Math.max(0,available)});});
}
function rpConversionCalc(sources,options={}){
  const weight=rbGrams(sources.reduce((s,x)=>s+n(x.weight),0)),stoneWeight=n(options.stoneWeight),net=rbGrams(weight-stoneWeight),meltedWeight=n(options.meltedWeight),outputWeight=n(options.outputWeight),outputPurity=n(options.outputPurity),pureReceived=rbGrams(outputWeight*outputPurity/100),expectedPure=rbGrams(sources.reduce((s,x)=>s+n(x.expectedPure),0));
  return {weight,stoneWeight,net,meltedWeight,outputWeight,outputPurity,pureReceived,expectedPure,meltingLoss:rbGrams(net-meltedWeight),pureVariance:rbGrams(expectedPure-pureReceived)};
}

window.rpOpen=function(section='Purchase'){
  if(!RP_SECTIONS.includes(section)||!rbCanLeave())return;
  rpSection=section;rpEdit='';edit=null;page='Purchase';render();window.scrollTo?.(0,0);
};
window.rpStartReturn=function(id){
  const source=rpDocs().find(doc=>doc.id===id&&['purchase','bill-entry','old-purchase'].includes(doc.kind));
  if(!source||!rbCanLeave())return;
  const item=(source.items||[]).find(line=>rpReturnLimit(id,line.id)?.available>0);
  if(!item)return say('No quantity remains available for return on this bill.');
  rbDialog('rpHistoryPanel',false);
  rpSection=source.kind==='old-purchase'?'Old Jewel Purchase Return':'Purchase Return';
  rpEdit='';
  edit=null;
  page='Purchase';
  render();
  const form=document.getElementById('rpDocumentForm');
  if(!form)return;
  form.elements.supplierId.value=source.supplierId;
  form.elements.sourceId.innerHTML=rpSourcesOptions(form.dataset.kind,id,source.supplierId);
  rpReturnItems(form);
  form.elements.sourceItemId.value=item.id;
  rpReturnCalc(form,true);
  rbMarkDirty(form);
  form.elements.returnQuantity.focus();
};
window.rpEditDocument=function(id){
  if(!rbCanLeave())return;
  const d=rpDocs().find(x=>x.id===id);
  if(!d)return;
  if(d.partialTagReturns?.length)return say('Cancel this partial-tag return before replacing it.');
  rpEdit=id;rpSection=RP_SECTIONS[RP_KINDS.indexOf(d.kind==='retail-purchase'?'purchase':d.kind)]||'Purchase';page='Purchase';render();window.scrollTo?.(0,0);
};

const rpPriorDirty=window.rbDirty;
window.rbDirty=function(){return rpPriorDirty()||!!document.querySelector('#rpDocumentForm[data-entry-dirty="1"],#rpSupplierPanel:not(.hidden) #rpSupplierForm[data-entry-dirty="1"]');};
for(const event of ['input','change'])document.addEventListener(event,e=>{const form=e.target.closest?.('#rpDocumentForm,#rpSupplierForm');if(form)rbMarkDirty(form);},true);

const rpPriorSave=window.save;
window.save=function(){
  rpEnsure();
  if(db.recordsResetToken)for(const key of ['retailSuppliers','retailDocuments'])for(const row of db[key])row.recordsResetToken=db.recordsResetToken;
  return rpPriorSave();
};
const rpPriorMerge=window.v2MergeCloudLedgers;
window.v2MergeCloudLedgers=function(remote,local,preferLocal=true){
  const merged=rpPriorMerge(remote,local,preferLocal),token=remote?.recordsResetToken||'',fresh=!token||local?.recordsResetToken===token;
  const deletedRetailDocumentIds=new Set([
    ...(Array.isArray(remote?.deletedRetailDocumentIds)?remote.deletedRetailDocumentIds:[]),
    ...(Array.isArray(local?.deletedRetailDocumentIds)?local.deletedRetailDocumentIds:[])
  ].map(String));
  merged.deletedRetailDocumentIds=[...deletedRetailDocumentIds];
  for(const key of ['retailSuppliers','retailDocuments']){
    const rows=new Map();
    for(const row of [...(remote?.[key]||[]),...(fresh?local?.[key]||[]:[])]){
      if(token&&row.recordsResetToken!==token)continue;
      if(key==='retailDocuments'&&deletedRetailDocumentIds.has(String(row?.id||'')))continue;
      const previous=rows.get(row.id);
      if(!previous||Date.parse(row.updatedAt||row.createdAt||0)>=Date.parse(previous.updatedAt||previous.createdAt||0))rows.set(row.id,row);
    }
    merged[key]=[...rows.values()];
  }
  return merged;
};

function rpInput(key,value,type='number',extra=''){
  return '<input data-rp-item="'+key+'" type="'+type+'" value="'+esc(value??'')+'"'+rbKeyboard(type,extra)+' '+extra+'>';
}

function rpBillLedgerOptions(selected=''){
  const ledgers=db.retailDocuments.filter(row=>row.type==='retail-ledger'||row.kind==='retail-ledger');
  const options=ledgers.filter(row=>!row.disabled||row.id===selected).map(row=>'<option value="'+esc(row.id)+'" '+(row.id===selected?'selected':'')+'>'+esc(row.name)+'</option>');
  if(selected&&!ledgers.some(row=>row.id===selected))options.push('<option value="'+esc(selected)+'" selected>Previously selected ledger</option>');
  return '<option value="">Select ledger</option>'+options.join('');
}
function rpBillTaxOptions(item){
  const groups=rpDocs('bill-tax-group');
  const selected=item.taxGroupId?'group:'+item.taxGroupId:item.taxGroup||'Item GST rate';
  const options=rbOptions(['Item GST rate','Bill GST rate','Exempt'],selected)
    +groups.map(group=>'<option value="group:'+esc(group.id)+'" '+(selected==='group:'+group.id?'selected':'')+'>'+esc(group.name)+' · '+esc(group.rate)+'%</option>').join('');
  return options+(item.taxGroupId&&!groups.some(group=>group.id===item.taxGroupId)?'<option selected value="'+esc(selected)+'">'+esc(item.taxGroup||'Saved tax group')+'</option>':'');
}
window.rpCreateBillTaxGroup=function(button){
  const form=button.form;
  const name=form.querySelector('[name="newBillTaxName"]').value.trim();
  const rateField=form.querySelector('[name="newBillTaxRate"]');
  const rate=Number(rateField.value);
  if(!name||!rateField.value||!Number.isFinite(rate)||rate<0||rate>100)return say('Enter a tax group name and a GST rate from 0 to 100.');
  if(rpDocs('bill-tax-group').some(group=>group.name.toLowerCase()===name.toLowerCase()))return say('This tax group name already exists.');
  const now=new Date().toISOString();
  const group={id:crypto.randomUUID(),type:'bill-tax-group',name,rate,createdAt:now,updatedAt:now};
  db.retailDocuments.push(group);
  form.querySelectorAll('[data-rp-item="taxGroup"]').forEach(select=>{
    const option=new Option(name+' · '+rate+'%', 'group:'+group.id);
    select.add(option);
  });
  form.querySelector('[name="newBillTaxName"]').value='';
  rateField.value='';
  save();say('Purchase tax group saved.');
};
function rpInvoiceCashPaid(doc){
  return ['paidCash','paidBank','paidCard','paidUpi','paidCheque'].some(key=>doc[key]!==undefined)?n(doc.paidCash):n(doc.paidAmount);
}

const RP_DISPLAY_COLS_KEY='gl_rp_purchase_cols_v1';
const RP_PURCHASE_COL_SPECS=[
  {key:'huid',label:'HUID / Tag',def:true},
  {key:'stoneWeight',label:'Stone Less (g)',def:true},
  {key:'diamondLessWeight',label:'Dia Less (g)',def:false},
  {key:'meltingLossPercent',label:'Melt Loss %',def:true},
  {key:'wastage',label:'Wst %',def:true},
  {key:'valueAddedWeight',label:'V.A. (g)',def:false},
  {key:'making',label:'Making (By / ₹)',def:true},
  {key:'stoneAmount',label:'Stone ₹',def:true},
  {key:'otherAmount',label:'Other ₹',def:true},
  {key:'productGroup',label:'Product Group',def:false},
  {key:'model',label:'Model / Design',def:false},
  {key:'hsn',label:'HSN / SAC',def:false},
  {key:'status',label:'Item Status',def:false},
  {key:'stoneType',label:'Stone Type',def:false},
  {key:'diamondPieces',label:'Diamond Pcs',def:false},
  {key:'diamondCarats',label:'Diamond Ct',def:false},
  {key:'diamondRate',label:'Dia Rate / Ct ₹',def:false},
  {key:'diamondAmount',label:'Diamond ₹',def:false},
  {key:'itemDiscount',label:'Item Disc ₹',def:false},
  {key:'gstRate',label:'Item GST %',def:false},
  {key:'lot',label:'Lot Purchase',def:false},
  {key:'remarks',label:'Item Remarks',def:false}
];
function rpGetVisibleCols(){
  const out={};
  for(const c of RP_PURCHASE_COL_SPECS)out[c.key]=c.def;
  try{
    const saved=JSON.parse(localStorage.getItem(RP_DISPLAY_COLS_KEY)||'null');
    if(saved&&typeof saved==='object'){
      for(const c of RP_PURCHASE_COL_SPECS){
        if(typeof saved[c.key]==='boolean')out[c.key]=saved[c.key];
      }
    }
  }catch(_){}
  return out;
}
window.rpToggleDisplayColMenu=function(btn){
  const wrap=btn?.closest('.rp-col-picker-wrap');
  const menu=wrap?.querySelector('.rp-col-picker-menu');
  if(!menu)return;
  menu.hidden=!menu.hidden;
};
window.rpToggleDisplayCol=function(key,checked){
  const cols=rpGetVisibleCols();
  cols[key]=!!checked;
  try{localStorage.setItem(RP_DISPLAY_COLS_KEY,JSON.stringify(cols));}catch(_){}
  const form=document.getElementById('rpDocumentForm');
  const tbl=form?.querySelector('#rpItemsTable');
  if(!form||!tbl||form.dataset.kind!=='purchase')return;
  const currentItems=rpReadItems(form);
  const heads=rpItemHeaders('purchase');
  tbl.innerHTML='<thead><tr>'+heads.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead>'+currentItems.map((x,i)=>rpItemMarkup(x,i,'purchase')).join('')+rpItemTotalsMarkup('purchase');
  if(typeof window.glIconifyTableActions==='function')window.glIconifyTableActions();
  rpRecalc(form);
};
window.rpAutoDiaCalc=function(el){
  const row=el?.closest?.('.rp-item');
  if(!row)return;
  const ct=n(row.querySelector('[data-rp-item="diamondCarats"]')?.value);
  const diaRate=n(row.querySelector('[data-rp-item="diamondRate"]')?.value);
  const sellDiaRate=n(row.querySelector('[data-rp-item="sellDiaRate"]')?.value);
  const diaLessEl=row.querySelector('[data-rp-item="diamondLessWeight"]');
  const diaAmtEl=row.querySelector('[data-rp-item="diamondAmount"]');
  const sellStnEl=row.querySelector('[data-rp-item="sellStone"]');
  if(el.dataset.rpItem==='diamondCarats'&&diaLessEl&&ct>0){
    diaLessEl.value=rbGrams(ct*0.2).toFixed(3);
  }
  if((el.dataset.rpItem==='diamondCarats'||el.dataset.rpItem==='diamondRate')&&diaAmtEl&&ct>0&&diaRate>0){
    diaAmtEl.value=rbRound(ct*diaRate).toFixed(2);
  }
  if((el.dataset.rpItem==='diamondCarats'||el.dataset.rpItem==='sellDiaRate')&&sellStnEl&&ct>0&&sellDiaRate>0){
    sellStnEl.value=rbRound(ct*sellDiaRate).toFixed(2);
  }
};
window.rpResetDisplayCols=function(){
  try{localStorage.removeItem(RP_DISPLAY_COLS_KEY);}catch(_){}
  const form=document.getElementById('rpDocumentForm');
  if(!form)return;
  const cols=rpGetVisibleCols();
  form.querySelectorAll('.rp-col-picker-menu input[type="checkbox"]').forEach(cb=>{cb.checked=!!cols[cb.dataset.rpCol];});
  const tbl=form.querySelector('#rpItemsTable');
  if(tbl&&form.dataset.kind==='purchase'){
    const currentItems=rpReadItems(form);
    const heads=rpItemHeaders('purchase');
    tbl.innerHTML='<thead><tr>'+heads.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead>'+currentItems.map((x,i)=>rpItemMarkup(x,i,'purchase')).join('')+rpItemTotalsMarkup('purchase');
    if(typeof window.glIconifyTableActions==='function')window.glIconifyTableActions();
    rpRecalc(form);
  }
};
function rpBuildPurchaseColList(){
  const v=rpGetVisibleCols();
  const cols=[
    {id:'product',head:'Product'},
    ...(v.huid?[{id:'huid',head:'HUID / Tag'}]:[]),
    ...(v.productGroup?[{id:'productGroup',head:'Group'}]:[]),
    ...(v.model?[{id:'model',head:'Model'}]:[]),
    ...(v.hsn?[{id:'hsn',head:'HSN'}]:[]),
    ...(v.status?[{id:'status',head:'Status'}]:[]),
    {id:'metal',head:'Metal'},
    {id:'pieces',head:'Pcs',totalId:'rpTotalPieces',totalInit:'0'},
    {id:'grossWeight',head:'Gross g',totalId:'rpTotalGross',totalInit:'0.000'},
    {id:'lessWeight',head:'Less g',totalId:'rpTotalLess',totalInit:'0.000'},
    ...(v.stoneWeight?[{id:'stoneWeight',head:'Stone Less g',totalId:'rpTotalStoneWt',totalInit:'0.000'}]:[]),
    ...(v.diamondLessWeight?[{id:'diamondLessWeight',head:'Dia Less g',totalId:'rpTotalDiaWt',totalInit:'0.000'}]:[]),
    {id:'netWeight',head:'Net g',totalId:'rpTotalNet',totalInit:'0.000'},
    ...(v.meltingLossPercent?[{id:'meltingLossPercent',head:'Melt %'}]:[]),
    {id:'purity',head:'Touch %'},
    {id:'pureWeight',head:'Pure g',totalId:'rpTotalPure',totalInit:'0.000'},
    ...(v.wastage?[{id:'wastage',head:'Wst %'}]:[]),
    ...(v.valueAddedWeight?[{id:'valueAddedWeight',head:'V.A. g'}]:[]),
    {id:'payablePure',head:'Payable g',totalId:'rpTotalPayable',totalInit:'0.000'},
    {id:'rate',head:'Rate / g ₹'},
    ...(v.making?[{id:'makingMode',head:'Making by'},{id:'makingRate',head:'Making ₹'}]:[]),
    ...(v.stoneType?[{id:'stoneType',head:'Stone Type'}]:[]),
    ...(v.stoneAmount?[{id:'stoneAmount',head:'Stone ₹',totalId:'rpTotalStone',totalInit:'₹ 0.00'}]:[]),
    ...(v.diamondPieces?[{id:'diamondPieces',head:'Dia Pcs'}]:[]),
    ...(v.diamondCarats?[{id:'diamondCarats',head:'Dia Ct'}]:[]),
    ...(v.diamondRate?[{id:'diamondRate',head:'Dia Rate ₹'}]:[]),
    ...(v.diamondAmount?[{id:'diamondAmount',head:'Diamond ₹'}]:[]),
    ...(v.otherAmount?[{id:'otherAmount',head:'Other ₹',totalId:'rpTotalOther',totalInit:'₹ 0.00'}]:[]),
    ...(v.itemDiscount?[{id:'itemDiscount',head:'Disc ₹'}]:[]),
    ...(v.gstRate?[{id:'gstRate',head:'GST %'}]:[]),
    ...(v.lot?[{id:'lot',head:'Lot'}]:[]),
    ...(v.remarks?[{id:'remarks',head:'Remarks'}]:[]),
    {id:'subtotal',head:'Amount ₹',totalId:'rpItemsValue',totalInit:'₹ 0.00'}
  ];
  return {cols,v};
}
function rpItemHeaders(kind){
  let heads=[];
  if(kind==='bill-entry'){
    heads=['No.','Item / description','HSN','Qty','UOM','Rate ₹','Discount ₹','Ledger','Tax group','Item GST %','Base amount ₹','Tax ₹','Total ₹',''];
  } else if(kind==='old-purchase'){
    heads=['No.','Scrap Description','Metal','Gross g','Less g','Net g','Melt Loss %','Touch %','Pure g','Rate / pure g ₹','Testing Fee / Other ₹','Line amount ₹',''];
  } else {
    heads=['No.',...rpBuildPurchaseColList().cols.map(c=>c.head),''];
  }
  return heads;
}

function rpItemMarkup(item={},index=0,kind='purchase'){
  const x=rpItemCalc(item,kind),input=(key,step='.001',cls='')=>rpInput(key,x[key]||'','number','min="0" step="'+step+'" aria-label="'+key+'" class="'+cls+'"'),select=(key,choices,value)=>'<select data-rp-item="'+key+'" aria-label="'+key+'">'+rbOptions(choices,value)+'</select>';
  let cells=[];
  if(kind==='bill-entry'){
    cells=[
      rpInput('product',x.product,'text','placeholder="Item / description" required'),
      rpInput('hsn',x.hsn||'','text','placeholder="HSN"'),
      input('quantity','any'),
      select('uom',['pcs','g','kg','pkt','nos','ct','service','other'],x.uom||'pcs'),
      input('rate','any'),
      input('discount','.01'),
      '<select data-rp-item="ledgerId" aria-label="Item ledger">'+rpBillLedgerOptions(x.ledgerId)+'</select>',
      '<select data-rp-item="taxGroup" aria-label="Item tax group">'+rpBillTaxOptions(x)+'</select>',
      input('gstRate','.01'),
      '<output data-rp-out="subtotal">'+rateMoney(x.subtotal)+'</output>',
      '<output data-rp-out="lineTax"></output>',
      '<output data-rp-out="lineTotal"></output>'
    ];
  } else if(kind==='old-purchase'){
    cells=[
      rpInput('product',x.product||'Old Gold','text','placeholder="Scrap ornament description" required'),
      select('metal',['Gold','Silver'],x.metal),
      input('grossWeight','.001'),
      input('lessWeight','.001'),
      '<output data-rp-out="netWeight">'+fmt(x.netWeight)+'</output>',
      input('meltingLossPercent','.01'),
      input('purity','.01'),
      '<output data-rp-out="pureWeight">'+fmt(x.pureWeight)+'</output>',
      input('rate','any'),
      input('otherAmount','.01'),
      '<output data-rp-out="subtotal">'+rateMoney(x.subtotal)+'</output>'
    ];
  } else {
    const {cols,v}=rpBuildPurchaseColList();
    const cellMap={
      product:()=>rpInput('product',x.product,'text','placeholder="Jewellery product" required'),
      huid:()=>'<div class="rc-scan-wrap rp-huid-scan-wrap">'+rpInput('huid',x.huid||'','text','placeholder="HUID / Tag" aria-label="HUID / Tag"')+'<button type="button" class="gl-scan-btn gl-scan-btn-sm rp-row-qr-btn" onclick="openQrScannerForTagRow(this)" title="Scan HUID / Tag QR" aria-label="Scan HUID / Tag QR">▣</button></div>',
      productGroup:()=>rpInput('productGroup',x.productGroup||'','text','placeholder="Group"'),
      model:()=>rpInput('model',x.model||'','text','placeholder="Model"'),
      hsn:()=>rpInput('hsn',x.hsn||'','text','placeholder="7113"'),
      status:()=>'<select data-rp-item="status" aria-label="Item status">'+[['','Select'],['Pending','Pending'],['Received','Received'],['QC Hold','QC Hold'],['Tagged','Tagged']].map(([val,l])=>'<option value="'+esc(val)+'" '+(String(val)===String(x.status||'')?'selected':'')+'>'+esc(l)+'</option>').join('')+'</select>',
      metal:()=>select('metal',['Gold','Silver'],x.metal),
      pieces:()=>input('pieces','1'),
      grossWeight:()=>input('grossWeight','.001'),
      lessWeight:()=>input('lessWeight','.001'),
      stoneWeight:()=>rpInput('stoneWeight',x.stoneWeight||'','number','min="0" step=".001" placeholder="0.000" aria-label="Stone less weight g"'),
      diamondLessWeight:()=>rpInput('diamondLessWeight',x.diamondLessWeight||'','number','min="0" step=".001" placeholder="0.000" aria-label="Diamond less weight g"'),
      netWeight:()=>'<output data-rp-out="netWeight">'+fmt(x.netWeight)+'</output>',
      meltingLossPercent:()=>input('meltingLossPercent','.01'),
      purity:()=>input('purity','.01'),
      pureWeight:()=>'<output data-rp-out="pureWeight">'+fmt(x.pureWeight)+'</output>',
      wastage:()=>input('wastage','.01'),
      valueAddedWeight:()=>rpInput('valueAddedWeight',x.valueAddedWeight||'','number','min="0" step=".001" placeholder="0.000"'),
      payablePure:()=>'<output data-rp-out="payablePure">'+fmt(x.payablePure)+'</output>',
      rate:()=>input('rate','any'),
      makingMode:()=>'<select data-rp-item="makingMode" aria-label="Making basis">'+[['piece','Per pc'],['gram','Per g'],['fixed','Fixed']].map(([val,label])=>'<option value="'+val+'" '+(val===x.makingMode?'selected':'')+'>'+label+'</option>').join('')+'</select>',
      makingRate:()=>input('makingRate','.01'),
      stoneType:()=>'<select data-rp-item="stoneType" aria-label="Stone type">'+[['','None'],['Diamond','Diamond'],['Gem Stone','Gem Stone'],['Other','Other']].map(([val,l])=>'<option value="'+esc(val)+'" '+(String(val)===String(x.stoneType||'')?'selected':'')+'>'+esc(l)+'</option>').join('')+'</select>',
      stoneAmount:()=>input('stoneAmount','.01'),
      diamondPieces:()=>rpInput('diamondPieces',x.diamondPieces||'','number','min="0" step="1" placeholder="0"'),
      diamondCarats:()=>rpInput('diamondCarats',x.diamondCarats||'','number','min="0" step=".001" placeholder="0.000" oninput="rpAutoDiaCalc(this)"'),
      diamondRate:()=>rpInput('diamondRate',x.diamondRate||'','number','min="0" step=".01" placeholder="0.00" oninput="rpAutoDiaCalc(this)"'),
      diamondAmount:()=>rpInput('diamondAmount',x.diamondAmount||'','number','min="0" step=".01" placeholder="0.00"'),
      otherAmount:()=>input('otherAmount','.01'),
      itemDiscount:()=>rpInput('itemDiscount',x.itemDiscount||'','number','min="0" step=".01" placeholder="0.00"'),
      gstRate:()=>rpInput('gstRate',x.gstRate||'','number','min="0" max="100" step=".01" placeholder="3"'),
      lot:()=>'<label style="display:inline-flex;align-items:center;justify-content:center;gap:4px;cursor:pointer"><input data-rp-item="lot" type="checkbox" '+(x.lot===true||x.lot==='true'?'checked':'')+' style="width:15px;height:15px;min-height:15px;margin:0"></label>',
      remarks:()=>rpInput('remarks',x.remarks||'','text','placeholder="Notes"'),
      subtotal:()=>'<output data-rp-out="subtotal">'+rateMoney(x.subtotal)+'</output>'
    };
    cells=cols.map(c=>cellMap[c.id]?cellMap[c.id]():'');
  }
  // Preserve hidden Purchase optional columns + all Manager Sell Value fields cleanly via hidden inputs
  const vCols=kind==='purchase'?rpGetVisibleCols():{};
  const hiddenInputs=kind==='purchase'
    ? [
        !vCols.huid && x.huid ? ['huid', x.huid] : null,
        !vCols.productGroup && x.productGroup ? ['productGroup', x.productGroup] : null,
        !vCols.model && x.model ? ['model', x.model] : null,
        !vCols.hsn && x.hsn ? ['hsn', x.hsn] : null,
        !vCols.status && x.status ? ['status', x.status] : null,
        !vCols.stoneType && x.stoneType ? ['stoneType', x.stoneType] : null,
        !vCols.stoneWeight && n(x.stoneWeight) ? ['stoneWeight', x.stoneWeight] : null,
        !vCols.diamondLessWeight && n(x.diamondLessWeight) ? ['diamondLessWeight', x.diamondLessWeight] : null,
        !vCols.meltingLossPercent && n(x.meltingLossPercent) ? ['meltingLossPercent', x.meltingLossPercent] : null,
        !vCols.wastage && n(x.wastage) ? ['wastage', x.wastage] : null,
        !vCols.valueAddedWeight && n(x.valueAddedWeight) ? ['valueAddedWeight', x.valueAddedWeight] : null,
        !vCols.making && x.makingMode ? ['makingMode', x.makingMode] : null,
        !vCols.making && n(x.makingRate) ? ['makingRate', x.makingRate] : null,
        !vCols.stoneAmount && n(x.stoneAmount) ? ['stoneAmount', x.stoneAmount] : null,
        !vCols.otherAmount && n(x.otherAmount) ? ['otherAmount', x.otherAmount] : null,
        !vCols.diamondPieces && n(x.diamondPieces) ? ['diamondPieces', x.diamondPieces] : null,
        !vCols.diamondCarats && n(x.diamondCarats) ? ['diamondCarats', x.diamondCarats] : null,
        !vCols.diamondRate && n(x.diamondRate) ? ['diamondRate', x.diamondRate] : null,
        !vCols.diamondAmount && n(x.diamondAmount) ? ['diamondAmount', x.diamondAmount] : null,
        !vCols.itemDiscount && n(x.itemDiscount) ? ['itemDiscount', x.itemDiscount] : null,
        !vCols.gstRate && x.gstRate!==undefined && x.gstRate!=='' ? ['gstRate', x.gstRate] : null,
        !vCols.lot && (x.lot===true||x.lot==='true') ? ['lot', 'true'] : null,
        !vCols.remarks && x.remarks ? ['remarks', x.remarks] : null,
        n(x.sellWastage) ? ['sellWastage', x.sellWastage] : null,
        x.sellVaMode ? ['sellVaMode', x.sellVaMode] : null,
        n(x.sellMaking) ? ['sellMaking', x.sellMaking] : null,
        x.sellMcMode ? ['sellMcMode', x.sellMcMode] : null,
        (x.sellStoneWt!==''&&x.sellStoneWt!==undefined&&x.sellStoneWt!==null) ? ['sellStoneWt', x.sellStoneWt] : null,
        n(x.sellStone) ? ['sellStone', x.sellStone] : null,
        n(x.sellDiaRate) ? ['sellDiaRate', x.sellDiaRate] : null,
        n(x.sellOther) ? ['sellOther', x.sellOther] : null,
        n(x.sellRate) ? ['sellRate', x.sellRate] : null
      ].filter(Boolean).map(([k,val])=>'<input type="hidden" data-rp-item="'+k+'" value="'+esc(val)+'">').join('')
    : '';
  const details='';
  return '<tbody class="rp-item" data-rp-id="'+x.id+'" data-receipt="'+esc(x.orderReceiptKey||'')+'"><tr><td>'+(index+1)+hiddenInputs+'</td>'+cells.map((c,i)=>'<td data-label="'+esc(rpItemHeaders(kind)[i+1])+'">'+c+'</td>').join('')+'<td data-label="Actions"><div class="gl-icon-act-bar"><button type="button" class="gl-icon-act danger" data-gl-ico="del" title="Remove purchase item" aria-label="Remove purchase item" onclick="rpRemoveItem(this)">🗑️</button></div></td></tr>'+details+'</tbody>';
}

function rpReadItems(form){
  return [...form.querySelectorAll('.rp-item')].map(node=>{
    const row={id:node.dataset.rpId,orderReceiptKey:node.dataset.receipt||undefined};
    node.querySelectorAll('[data-rp-item]').forEach(e=>row[e.dataset.rpItem]=e.type==='checkbox'?e.checked:e.value);
    if(form.dataset.kind==='bill-entry'&&row.taxGroup?.startsWith('group:')){
      const group=rpDocs('bill-tax-group').find(entry=>entry.id===row.taxGroup.slice(6));
      const previous=rpDocs('bill-entry').find(bill=>bill.id===form.elements.id.value)?.items?.find(item=>item.id===row.id);
      row.taxGroupId=row.taxGroup.slice(6);
      const saved=previous?.taxGroupId===row.taxGroupId&&previous.taxGroup!=='Saved tax group'?previous:null;
      row.taxGroup=saved?.taxGroup||group?.name||'Saved tax group';
      row.gstRate=saved?.gstRate??group?.rate??row.gstRate;
    }
    if(form.dataset.kind==='bill-entry'&&row.ledgerId){
      const ledger=db.retailDocuments.find(doc=>doc.id===row.ledgerId&&(doc.type==='retail-ledger'||doc.kind==='retail-ledger'));
      row.ledgerName=ledger?.name||'';
    }
    return rpItemCalc(row,form.dataset.kind);
  });
}

window.rpAddItem=function(){
  const f=document.getElementById('rpDocumentForm'),kind=f.dataset.kind,metal=f.elements.metal?.value||'Gold';
  f.querySelector('tfoot').insertAdjacentHTML('beforebegin',rpItemMarkup({metal,purity:100,pieces:1,rate:metal==='Silver'?db.rates.silver:db.rates.gold24,gstRate:3},f.querySelectorAll('.rp-item').length,kind));
  if(typeof window.glIconifyTableActions==='function')window.glIconifyTableActions();
  rbMarkDirty(f);rpRecalc(f);
};
window.rpAddExpectedBillRows=function(button){
  const form=button.form;
  const countField=form.elements.expectedRows;
  if(!countField.reportValidity())return;
  const count=Number(countField.value);
  const existing=form.querySelectorAll('.rp-item').length;
  if(count<=existing)return say('This bill already has '+existing+' item rows.');
  const rows=[];
  for(let index=existing;index<count;index++){
    rows.push(rpItemMarkup({quantity:1,gstRate:3},index,'bill-entry'));
  }
  form.querySelector('tfoot').insertAdjacentHTML('beforebegin',rows.join(''));
  rbMarkDirty(form);
  rpRecalc(form);
};
window.rpApplyCommonRate=function(){
  const f=document.getElementById('rpDocumentForm'),rate=n(f?.elements.commonRate?.value);
  if(!f||rate<=0)return say('Enter a common rate greater than zero.');
  const perGram=f.elements.commonUnit?.value==='kg'?rate/1000:rate;
  f.querySelectorAll('.rp-item [data-rp-item="rate"]').forEach(e=>{e.value=String(Number(perGram.toFixed(8)));});
  if(typeof window.glIconifyTableActions==='function')window.glIconifyTableActions();
  rbMarkDirty(f);rpRecalc(f);say('Common rate applied to all purchase items.');
};
window.rpRemoveItem=function(button){
  const f=button.closest('form'),row=button.closest('.rp-item');
  if(f.querySelectorAll('.rp-item').length===1)return say('Keep one item row.');
  row.remove();rbMarkDirty(f);rpRecalc(f);
};

window.rpApplySellValueBulkMarkup=function(){
  const form=document.getElementById('rpDocumentForm');
  if(!form)return;
  const vaAdd=n(document.getElementById('rpSvBulkVaAdd')?.value);
  const stnPct=n(document.getElementById('rpSvBulkStnPct')?.value);
  const items=rpReadItems(form);
  items.forEach((it,idx)=>{
    if(vaAdd>0){
      const nextVa=Number((n(it.wastage)+vaAdd).toFixed(2));
      window.rpSyncSellValueField(idx,'sellWastage',String(nextVa));
    }
    const purStnCost=rbRound(n(it.stoneAmount)+n(it.diamondAmount));
    if(stnPct>0&&purStnCost>0){
      const nextStn=rbRound(purStnCost*(1+stnPct/100)).toFixed(2);
      window.rpSyncSellValueField(idx,'sellStone',nextStn);
    }
  });
  window.rpRenderSellValueCard();
  if(typeof say==='function')say('Applied selling margin to all items.');
};
window.rpClearAllSellValues=function(){
  const form=document.getElementById('rpDocumentForm');
  if(!form)return;
  const fields=['sellStoneWt','sellWastage','sellVaMode','sellMaking','sellMcMode','sellStone','sellDiaRate','sellOther','sellRate'];
  form.querySelectorAll('#rpItemsTable tbody.rp-item').forEach((tb,idx)=>{
    fields.forEach(f=>{const el=tb.querySelector('[data-rp-item="'+f+'"]');if(el)el.value='';});
  });
  window.rpRenderSellValueCard();
  rbMarkDirty(form);
};
window.rpToggleSellValueCard=function(btn){
  const wrap=btn?.closest('.rp-sell-val-wrap');
  const card=wrap?.querySelector('#rpSellValueDropdown');
  if(!card)return;
  const opening=card.hidden;
  const colMenu=document.querySelector('.rp-col-picker-menu');
  if(colMenu)colMenu.hidden=true;
  if(opening) window.rpRenderSellValueCard();
  card.hidden=!opening;
};
window.rpRenderSellValueCard=function(){
  const form=document.getElementById('rpDocumentForm');
  const body=document.getElementById('rpSellValueBody');
  if(!form||!body)return;
  const items=rpReadItems(form);
  if(!items.length){body.innerHTML='<p class="muted" style="margin:4px 0;font-size:11.5px">Add an item first.</p>';return;}
  let setCount=0;
  body.innerHTML=items.map((it,idx)=>{
    const grs=n(it.grossWeight);
    const purStn=rbGrams(n(it.lessWeight)+n(it.stoneWeight)+n(it.diamondLessWeight));
    const hasCustomStnWt=it.sellStoneWt!==''&&it.sellStoneWt!==undefined&&it.sellStoneWt!==null;
    const custStnWt=hasCustomStnWt?n(it.sellStoneWt):purStn;
    const custNet=rbGrams(Math.max(0,grs-custStnWt));
    const diaCt=n(it.diamondCarats);
    const purVa=n(it.wastage), purMc=n(it.makingTotal), purStnCost=rbRound(n(it.stoneAmount)+n(it.diamondAmount));
    const hasAny=!!(hasCustomStnWt||n(it.sellWastage)||n(it.sellMaking)||n(it.sellStone)||n(it.sellDiaRate)||n(it.sellOther)||n(it.sellRate));
    if(hasAny)setCount++;
    const belowCost=(n(it.sellWastage)>0&&purVa>0&&(it.sellVaMode||'percent')==='percent'&&n(it.sellWastage)<purVa)
      ||(n(it.sellStone)>0&&purStnCost>0&&n(it.sellStone)<purStnCost)
      ||(n(it.sellMaking)>0&&purMc>0&&(it.sellMcMode||'fixed')==='fixed'&&n(it.sellMaking)<purMc);
    const marginBadge=belowCost
      ? '<span id="rpSvMargin_'+idx+'" style="font-size:10px;font-weight:800;padding:1px 6px;border-radius:99px;background:#fee2e2;color:#b91c1c">⚠️ Below Cost</span>'
      : (hasAny ? '<span id="rpSvMargin_'+idx+'" style="font-size:10px;font-weight:800;padding:1px 6px;border-radius:99px;background:#dcfce7;color:#15803d">✓ Safe Margin</span>'
                : '<span id="rpSvMargin_'+idx+'" style="font-size:10px;font-weight:700;padding:1px 6px;border-radius:99px;background:#f1f5f9;color:#475569">Order / Default</span>');
    const inpCss='height:26px;min-height:26px;padding:2px 5px;font-size:11.5px;border-radius:5px;border:1px solid #86efac;background:#fff;width:100%;min-width:0';
    const selCss='height:26px;min-height:26px;padding:1px 3px;font-size:10.5px;border-radius:5px;border:1px solid #86efac;background:#f0fdf4;width:44px;flex-shrink:0';
    return '<div class="rp-sv-row" style="padding:7px 8px;border:1px solid '+(belowCost?'#fca5a5':'#cde8d6')+';border-radius:9px;background:'+(belowCost?'#fff5f5':'#f8fdf9')+';margin-bottom:6px">'
      +'<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:5px;flex-wrap:wrap">'
      +'<span style="display:inline-flex;align-items:center;gap:5px"><b style="font-size:11.5px;color:#0f4c32">#'+(idx+1)+' '+esc(it.product||'Item '+(idx+1))+'</b>'+marginBadge+'</span>'
      +'<span style="font-size:10px;color:#475569">Grs <b>'+fmt(grs)+'g</b> · Pur Less <b>'+fmt(purStn)+'g</b>'+(diaCt>0?' · Dia <b>'+fmt(diaCt)+'ct</b>':'')+' · Pur VA <b>'+purVa+'%</b>'+(purStnCost>0?' · Pur Stn <b>₹'+Math.round(purStnCost)+'</b>':'')+' → <b id="rpSvCustNet_'+idx+'" style="color:#15803d">Cust Net '+fmt(custNet)+'g</b></span>'
      +'</div>'
      +'<div class="rp-sv-grid" style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px">'
      +'<label class="rp-sv-f" style="display:grid;gap:2px;font-size:10px;font-weight:700;color:#0f4c32"><span>Sell Stn Wt (g)</span><input type="number" min="0" step=".001" placeholder="'+fmt(purStn)+'" value="'+esc(it.sellStoneWt??'')+'" oninput="rpSyncSellValueField('+idx+',\'sellStoneWt\',this.value)" style="'+inpCss+'"></label>'
      +'<label class="rp-sv-f" style="display:grid;gap:2px;font-size:10px;font-weight:700;color:#0f4c32"><span>Sell Wastage</span><div class="rp-sv-pair" style="display:flex;gap:3px"><select onchange="rpSyncSellValueField('+idx+',\'sellVaMode\',this.value)" style="'+selCss+'"><option value="percent" '+((it.sellVaMode||'percent')==='percent'?'selected':'')+'>%</option><option value="grams" '+(it.sellVaMode==='grams'?'selected':'')+'>g</option></select><input type="number" min="0" step=".01" placeholder="VA" value="'+esc(it.sellWastage??'')+'" oninput="rpSyncSellValueField('+idx+',\'sellWastage\',this.value)" style="'+inpCss+'"></div></label>'
      +'<label class="rp-sv-f" style="display:grid;gap:2px;font-size:10px;font-weight:700;color:#0f4c32"><span>Sell Making ₹</span><div class="rp-sv-pair" style="display:flex;gap:3px"><select onchange="rpSyncSellValueField('+idx+',\'sellMcMode\',this.value)" style="'+selCss+'"><option value="fixed" '+((it.sellMcMode||'fixed')==='fixed'?'selected':'')+'>Fix</option><option value="gram" '+(it.sellMcMode==='gram'?'selected':'')+'>/g</option><option value="piece" '+(it.sellMcMode==='piece'?'selected':'')+'>/pc</option></select><input type="number" min="0" step=".01" placeholder="MC ₹" value="'+esc(it.sellMaking??'')+'" oninput="rpSyncSellValueField('+idx+',\'sellMaking\',this.value)" style="'+inpCss+'"></div></label>'
      +'<label class="rp-sv-f" style="display:grid;gap:2px;font-size:10px;font-weight:700;color:#0f4c32"><span>Sell Stn / Dia ₹</span><input id="rpSvSellStn_'+idx+'" type="number" min="0" step=".01" placeholder="Stn ₹" value="'+esc(it.sellStone??'')+'" oninput="rpSyncSellValueField('+idx+',\'sellStone\',this.value)" style="'+inpCss+'"></label>'
      +'<label class="rp-sv-f" style="display:grid;gap:2px;font-size:10px;font-weight:700;color:#0f4c32"><span>Sell Dia ₹/ct</span><input type="number" min="0" step=".01" placeholder="₹/ct" value="'+esc(it.sellDiaRate??'')+'" oninput="rpSyncSellValueField('+idx+',\'sellDiaRate\',this.value)" style="'+inpCss+'"></label>'
      +'<label class="rp-sv-f" style="display:grid;gap:2px;font-size:10px;font-weight:700;color:#0f4c32"><span>Sell Other / Cert ₹</span><input type="number" min="0" step=".01" placeholder="Other ₹" value="'+esc(it.sellOther??'')+'" oninput="rpSyncSellValueField('+idx+',\'sellOther\',this.value)" style="'+inpCss+'"></label>'
      +'<label class="rp-sv-f" style="display:grid;gap:2px;font-size:10px;font-weight:700;color:#0f4c32"><span>Sell Rate ₹/g (Opt)</span><input type="number" min="0" step=".01" placeholder="Auto Rate" value="'+esc(it.sellRate??'')+'" oninput="rpSyncSellValueField('+idx+',\'sellRate\',this.value)" style="'+inpCss+'"></label>'
      +'<div class="rp-sv-copy-wrap" style="display:flex;align-items:end"><button type="button" onclick="rpCopyPurToSellRow('+idx+')" style="width:100%;height:26px;min-height:26px;padding:0 5px;font-size:10px;font-weight:750;border-radius:5px;border:1px solid #d4af37;background:#fef9e7;color:#0f4c32;cursor:pointer" title="Copy Purchase Weight & Cost as starting point">📋 Copy Pur</button></div>'
      +'</div></div>';
  }).join('');
  const btnLbl=document.getElementById('rpSellValBtnLbl');
  if(btnLbl)btnLbl.textContent=setCount?('🏷️ Sell Value ('+setCount+') ▾'):'🏷️ Sell Value ▾';
};
window.rpCopyPurToSellRow=function(idx){
  const form=document.getElementById('rpDocumentForm');
  const items=form?rpReadItems(form):[];
  const it=items[idx];
  if(!it)return;
  const purStn=rbGrams(n(it.lessWeight)+n(it.stoneWeight)+n(it.diamondLessWeight));
  const purStnCost=rbRound(n(it.stoneAmount)+n(it.diamondAmount));
  if(purStn>0)window.rpSyncSellValueField(idx,'sellStoneWt',fmt(purStn));
  if(n(it.wastage)>0)window.rpSyncSellValueField(idx,'sellWastage',String(n(it.wastage)));
  if(n(it.makingTotal)>0)window.rpSyncSellValueField(idx,'sellMaking',String(rbRound(n(it.makingTotal))));
  if(purStnCost>0)window.rpSyncSellValueField(idx,'sellStone',String(purStnCost));
  if(n(it.otherAmount)>0)window.rpSyncSellValueField(idx,'sellOther',String(rbRound(n(it.otherAmount))));
  window.rpRenderSellValueCard();
};
window.rpSyncSellValueField=function(rowIdx,field,val){
  const form=document.getElementById('rpDocumentForm');
  const tbody=form?.querySelectorAll('#rpItemsTable tbody.rp-item')?.[rowIdx];
  if(!tbody)return;
  let el=tbody.querySelector('[data-rp-item="'+field+'"]');
  if(!el){
    el=document.createElement('input');
    el.type='hidden';
    el.setAttribute('data-rp-item',field);
    const firstTd=tbody.querySelector('tr:first-child > td:first-child');
    if(firstTd)firstTd.appendChild(el);
  }
  el.value=val;
  if(field==='sellDiaRate'){
    const ct=n(tbody.querySelector('[data-rp-item="diamondCarats"]')?.value);
    if(ct>0&&n(val)>0){
      const autoAmt=rbRound(ct*n(val)).toFixed(2);
      const stnEl=document.getElementById('rpSvSellStn_'+rowIdx);
      if(stnEl)stnEl.value=autoAmt;
      window.rpSyncSellValueField(rowIdx,'sellStone',autoAmt);
    }
  }
  if(field==='sellStoneWt'){
    const grs=n(tbody.querySelector('[data-rp-item="grossWeight"]')?.value);
    const purStn=rbGrams(n(tbody.querySelector('[data-rp-item="lessWeight"]')?.value)+n(tbody.querySelector('[data-rp-item="stoneWeight"]')?.value)+n(tbody.querySelector('[data-rp-item="diamondLessWeight"]')?.value));
    const useStn=val!==''?n(val):purStn;
    const netOut=document.getElementById('rpSvCustNet_'+rowIdx);
    if(netOut)netOut.textContent='Cust Net '+fmt(rbGrams(Math.max(0,grs-useStn)))+'g';
  }
  rbMarkDirty(form);
};

function rpItemsView(doc,kind){
  const items=doc?.items?.length?doc.items:[{pieces:1,purity:100,rate:db.rates.gold24,gstRate:3}];
  const heads=rpItemHeaders(kind);
  const vCols=kind==='purchase'?rpGetVisibleCols():{};
  const sellValHtml=kind==='purchase'
    ? '<div class="rp-sell-val-wrap" style="position:relative;display:inline-block">'
      + '<button type="button" id="rpSellValBtnLbl" onclick="rpToggleSellValueCard(this)" style="background:linear-gradient(135deg,#ecfdf5,#dcfce7);border:1.5px solid #16a34a;color:#14532d;font-weight:800;font-size:12px">🏷️ Sell Value ▾</button>'
      + '<div id="rpSellValueDropdown" hidden style="position:absolute;right:0;top:calc(100% + 4px);z-index:85;width:min(680px,94vw);background:var(--white,#fff);border:1.5px solid #16a34a;border-radius:11px;box-shadow:0 16px 40px rgba(0,0,0,.24);padding:10px">'
      + '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;padding-bottom:6px;border-bottom:1px solid #dcfce7;flex-wrap:wrap">'
      + '<div><b style="font-size:12.5px;color:#14532d">🏷️ Sell Value — Manager Customer Pricing (→ Estimation)</b><div style="font-size:10px;color:#475569">Set Customer Stn Wt, VA, Making, Stone/Dia ₹, Other ₹ or Rate here. Supplier Cost stays hidden from customer!</div></div>'
      + '<div style="display:flex;gap:5px;align-items:center"><button type="button" onclick="rpClearAllSellValues()" style="padding:3px 8px;font-size:10.5px;min-height:25px;border-radius:6px;border:1px solid #fecaca;background:#fef2f2;color:#b91c1c;font-weight:700">↺ Clear</button><button type="button" onclick="document.getElementById(\'rpSellValueDropdown\').hidden=true" style="padding:3px 10px;font-size:11px;min-height:25px;background:#0f4c32;color:#fff;border:0;border-radius:6px;font-weight:750">✓ Done</button></div>'
      + '</div>'
      + '<div class="rp-sv-bulk-bar" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:5px 7px;margin-bottom:7px;border-radius:7px;background:#fefce8;border:1px solid #fde047;font-size:10.5px">'
      + '<b style="color:#854d0e">✨ Quick Margin All:</b>'
      + '<label style="display:inline-flex;align-items:center;gap:3px"><span>+VA %</span><input id="rpSvBulkVaAdd" type="number" min="0" step=".5" placeholder="4" style="width:46px;height:23px;min-height:23px;padding:1px 4px;font-size:11px;border-radius:4px;border:1px solid #d4af37"></label>'
      + '<label style="display:inline-flex;align-items:center;gap:3px"><span>+Stn %</span><input id="rpSvBulkStnPct" type="number" min="0" step="5" placeholder="25" style="width:48px;height:23px;min-height:23px;padding:1px 4px;font-size:11px;border-radius:4px;border:1px solid #d4af37"></label>'
      + '<button type="button" onclick="rpApplySellValueBulkMarkup()" style="height:23px;min-height:23px;padding:0 8px;font-size:10.5px;font-weight:750;border-radius:5px;border:0;background:#0f4c32;color:#fff;cursor:pointer">Apply All</button>'
      + '</div>'
      + '<div id="rpSellValueBody" style="max-height:330px;overflow:auto"></div>'
      + '</div></div>'
    : '';
  const colPickerHtml=kind==='purchase'
    ? '<div class="rp-col-picker-wrap" style="position:relative;display:inline-block">'
      + '<button type="button" onclick="rpToggleDisplayColMenu(this)" style="background:#fef9e7;border:1.5px solid #d4af37;color:#0f4c32;font-weight:750;font-size:12px">⚙️ Display Columns</button>'
      + '<div class="rp-col-picker-menu" hidden style="position:absolute;right:0;top:calc(100% + 4px);z-index:80;width:min(360px,88vw);background:var(--white,#fff);border:1.5px solid #d4af37;border-radius:10px;box-shadow:0 14px 36px rgba(0,0,0,.22);padding:10px">'
      + '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><b style="font-size:12px;color:#0f4c32">Display Columns (More Details Included)</b><button type="button" onclick="rpResetDisplayCols()" style="padding:2px 7px;font-size:11px;min-height:24px">↺ Default</button></div>'
      + '<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 8px;max-height:260px;overflow:auto">'
      + RP_PURCHASE_COL_SPECS.map(c=>'<label style="display:flex;align-items:center;gap:5px;font-size:11.5px;cursor:pointer;padding:2px 0"><input type="checkbox" data-rp-col="'+esc(c.key)+'" '+(vCols[c.key]?'checked':'')+' onchange="rpToggleDisplayCol(\''+esc(c.key)+'\',this.checked)"><span>'+esc(c.label)+'</span></label>').join('')
      + '</div>'
      + '<div style="text-align:right;margin-top:6px"><button type="button" onclick="this.closest(\'.rp-col-picker-menu\').hidden=true" style="padding:3px 10px;font-size:11px;min-height:26px;background:#0f4c32;color:#fff;border:0;border-radius:6px">Done</button></div>'
      + '</div></div>'
    : '';
  return '<section class="panel rb-items">'
    +'<div class="rb-section-head"><h2>'+(kind==='old-purchase'?'Scrap old jewellery items':kind==='bill-entry'?'Billed expense items':'Purchase inward items')+'</h2><div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">'+sellValHtml+colPickerHtml+'<button type="button" onclick="rpAddItem()">＋ Add item</button></div></div>'
    +(kind==='bill-entry'?'<details><summary>New purchase tax group</summary><div class="rb-record-grid"><label>Group name<input name="newBillTaxName" maxlength="80"></label><label>GST %<input name="newBillTaxRate" type="number" min="0" max="100" step=".01"></label><button type="button" onclick="rpCreateBillTaxGroup(this)">Save tax group</button></div></details>':'')
    +'<div class="rb-item-scroll"><table class="rp-items-table" id="rpItemsTable"><thead><tr>'+heads.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead>'+items.map((x,i)=>rpItemMarkup(x,i,kind)).join('')+rpItemTotalsMarkup(kind)+'</table></div>'
    +'<p class="hint">'+(kind==='bill-entry'?'Quantity × rate, less item discount. GST is recorded at each entered item rate.':kind==='old-purchase'?'Scrap Purchase: Pure weight = (Net weight − Melting loss) × Touch %. Line amount = (Pure weight × Pure rate) − Testing fee / deductions.':'Net = Gross − Less − Stone Less − Dia Less. Click ⚙️ Display Columns above to add/hide any More Details field in the table.')+'</p>'
    +'</section>';
}

function rpItemTotalsMarkup(kind){
  const total=(id,initial='0.000')=>'<td id="'+id+'">'+initial+'</td>';
  if(kind==='bill-entry')return '<tfoot><tr><td colspan="3">Totals</td>'+total('rpTotalPieces','0')+'<td colspan="6"></td>'+total('rpItemsValue','₹ 0.00')+total('rpItemsTax','₹ 0.00')+total('rpItemsTotal','₹ 0.00')+'<td></td></tr></tfoot>';
  if(kind==='old-purchase')return '<tfoot><tr><td colspan="3">Totals</td>'+total('rpTotalGross')+total('rpTotalLess')+total('rpTotalNet')+'<td colspan="2"></td>'+total('rpTotalPure')+'<td></td>'+total('rpTotalOther','₹ 0.00')+total('rpItemsValue','₹ 0.00')+'<td></td></tr></tfoot>';
  const {cols}=rpBuildPurchaseColList();
  return '<tfoot><tr><td>Totals</td>'+cols.map(c=>c.totalId?total(c.totalId,c.totalInit||'0.000'):'<td></td>').join('')+'<td></td></tr></tfoot>';
}


function rpTaxPaymentRow(row={}){
  return '<div class="rp-extra-row rp-detail-grid" data-rp-tax-payment>'
    +rbInput('Tax group','taxGroup',row.group||'','text','required maxlength="80"')
    +'<label class="rb-field"><span>Tax type</span><select name="taxType">'+rbOptions(['TCS','TDS'],row.type||'TCS')+'</select></label>'
    +rbInput('Rate %','taxRate',row.rate??'','number','min="0" max="100" step=".001"')
    +'<label><input name="beforeGst" type="checkbox" '+(row.beforeGst?'checked':'')+'> Before GST</label>'
    +'<label><input name="manual" type="checkbox" '+(row.manual?'checked':'')+'> Manual amount</label>'
    +rbInput('Manual amount ₹','manualAmount',row.manualAmount??'','number','min="0" step=".01"')
    +rbInput('Remarks','taxRemarks',row.remarks||'','text','maxlength="240"')
    +'<div><output data-rp-tax-paid-out>'+rateMoney(row.amount||0)+'</output> <button type="button" aria-label="Remove tax payment" onclick="rpRemoveExtra(this)">×</button></div></div>';
}
window.rpAddTaxPayment=function(){
  const form=document.getElementById('rpDocumentForm'),rows=form?.querySelector('#rpTaxPaymentRows');
  if(!rows)return;
  rows.insertAdjacentHTML('beforeend',rpTaxPaymentRow());
  rbMarkDirty(form);
  rpRecalc(form);
};
function rpReadTaxPayments(form,bill){
  return [...form.querySelectorAll('[data-rp-tax-payment]')].map(row=>{
    const input=name=>row.querySelector('[name="'+name+'"]');
    const group=input('taxGroup').value.trim(),type=input('taxType').value,rate=n(input('taxRate').value);
    const beforeGst=input('beforeGst').checked,manual=input('manual').checked,manualAmount=n(input('manualAmount').value);
    const amount=rbRound(manual?manualAmount:(bill.taxableValue+(beforeGst?0:bill.gstAmount))*rate/100);
    return {group,type,rate,beforeGst,manual,manualAmount,amount,remarks:input('taxRemarks').value.trim()};
  });
}
function rpExtrasView(doc,kind){
  if(!['purchase','bill-entry'].includes(kind))return '';
  const charges=(doc.extraCharges||[]).map((x,i)=>'<div class="rp-extra-row" data-rp-extra="charge"><select aria-label="Charge type">'+rbOptions(['Hallmark Charge','Labour Charge','Making Charges','Transport','Other'],x.type||'Hallmark Charge')+'</select><input aria-label="Charge HSN" placeholder="HSN" value="'+esc(x.hsn||'')+'"><input type="number" aria-label="Charge amount" placeholder="Amount ₹" min="0" step=".01" value="'+esc(x.amount||'')+'"><input type="number" aria-label="Charge GST percent" placeholder="GST %" min="0" max="100" step=".01" value="'+esc(x.gstRate||'')+'"><button type="button" onclick="rpRemoveExtra(this)">×</button></div>').join('');
  const groups=(doc.taxGroups||[]).map(x=>'<div class="rp-extra-row" data-rp-extra="tax"><select aria-label="Tax type">'+rbOptions(['TCS','TDS'],x.type||'TCS')+'</select><input type="number" aria-label="Tax percentage" placeholder="Rate %" min="0" max="100" step=".001" value="'+esc(x.rate||'')+'"><label><input type="checkbox" aria-label="Apply before GST" '+(x.beforeGst?'checked':'')+'> Before GST</label><input type="number" aria-label="Manual tax amount" placeholder="Manual ₹" min="0" step=".01" value="'+esc(x.manualAmount||'')+'"><input aria-label="Tax remarks" placeholder="Remarks" value="'+esc(x.remarks||'')+'"><button type="button" onclick="rpRemoveExtra(this)">×</button></div>').join('');
  const hasAnyExtras=Boolean((doc.extraCharges&&doc.extraCharges.length)||(doc.taxGroups&&doc.taxGroups.length)||(doc.taxPayments&&doc.taxPayments.length)||n(doc.taxPaidAmount)>0);
  const badgeCount=(doc.extraCharges?.length||0)+(doc.taxGroups?.length||0)+(doc.taxPayments?.length||0);
  return '<details class="panel rp-extras rp-extras-collapsible" id="rpAddChargesBox"'+(hasAnyExtras?' open':'')+'>'
    +'<summary class="rp-extras-summary">'
    +'<span><b>＋ Add Charges</b> <small class="muted">· Hallmark, Labour, Transport, Other Charges &amp; TCS/TDS'+(badgeCount?' ('+badgeCount+' added)':'')+'</small></span>'
    +'<span class="rp-extras-caret">▾</span>'
    +'</summary>'
    +'<div class="rp-extras-body">'
    +'<div class="rp-extras-sub"><div class="rb-section-head"><h3>Other charges · Hallmark / Labour / Transport</h3><button type="button" onclick="rpAddExtra(\'charge\')">＋ Add charge</button></div><div id="rpExtraCharges">'+charges+'</div></div>'
    +'<div class="rp-extras-sub"><div class="rb-section-head"><h3>Tax groups · TCS / TDS</h3><button type="button" onclick="rpAddExtra(\'tax\')">＋ Add tax</button></div><div id="rpTaxGroups">'+groups+'</div></div>'
    +'<details class="rp-extras-remit"'+(doc.taxPayments?.length||n(doc.taxPaidAmount)>0?' open':'')+'><summary style="font-size:11.5px;font-weight:700;cursor:pointer;color:var(--muted)">TCS / TDS payment remittance record</summary><div style="margin-top:6px"><div class="rb-section-head"><span></span><button type="button" onclick="rpAddTaxPayment()">＋ Add payment</button></div><div id="rpTaxPaymentRows">'+(doc.taxPayments||[]).map(rpTaxPaymentRow).join('')+'</div><div class="rp-detail-grid">'+rbInput('Previous remittance total ₹','taxPaidAmount',doc.taxPayments?.length?0:doc.taxPaidAmount||0,'number','min="0" step=".01"')+rbInput('Payment reference','taxPaidReference',doc.taxPaidReference||'')+rbInput('Payment remarks','taxPaidRemarks',doc.taxPaidRemarks||'')+'</div></div></details>'
    +'</div></details>';
}
window.rpAddExtra=function(type){
  const f=document.getElementById('rpDocumentForm'),target=f?.querySelector(type==='charge'?'#rpExtraCharges':'#rpTaxGroups');
  if(!target)return;
  target.insertAdjacentHTML('beforeend',type==='charge'?'<div class="rp-extra-row" data-rp-extra="charge"><select aria-label="Charge type">'+rbOptions(['Hallmark Charge','Labour Charge','Making Charges','Transport','Other'],'Hallmark Charge')+'</select><input aria-label="Charge HSN" placeholder="HSN"><input type="number" aria-label="Charge amount" placeholder="Amount ₹" min="0" step=".01"><input type="number" aria-label="Charge GST percent" placeholder="GST %" min="0" max="100" step=".01"><button type="button" onclick="rpRemoveExtra(this)">×</button></div>':'<div class="rp-extra-row" data-rp-extra="tax"><select aria-label="Tax type">'+rbOptions(['TCS','TDS'],'TCS')+'</select><input type="number" aria-label="Tax percentage" placeholder="Rate %" min="0" max="100" step=".001"><label><input type="checkbox" aria-label="Apply before GST"> Before GST</label><input type="number" aria-label="Manual tax amount" placeholder="Manual ₹" min="0" step=".01"><input aria-label="Tax remarks" placeholder="Remarks"><button type="button" onclick="rpRemoveExtra(this)">×</button></div>');
  if(typeof window.glIconifyTableActions==='function')window.glIconifyTableActions();
  rbMarkDirty(f);rpRecalc(f);
};
window.rpRemoveExtra=function(button){const f=button.closest('form');button.closest('.rp-extra-row').remove();rbMarkDirty(f);rpRecalc(f);};
function rpReadExtras(form,type){
  return [...form.querySelectorAll('[data-rp-extra="'+type+'"]')].map(row=>{const e=row.querySelectorAll('input,select');return type==='charge'?{type:e[0].value,hsn:e[1].value.trim(),amount:n(e[2].value),gstRate:n(e[3].value)}:{type:e[0].value,rate:n(e[1].value),beforeGst:e[2].checked,manualAmount:n(e[3].value),remarks:e[4].value.trim()};});
}

function rpHeader(){
  return '<header class="rb-header"><div><div class="eyebrow">GOLDLEAF · RETAIL PURCHASE</div><h1>'+rpSection+'</h1></div>'
    +'<div class="rb-tools">'
    +'<button type="button" onclick="if(rbCanLeave())go(\'Dashboard\')">Home</button>'
    +'<button type="button" onclick="rpSuppliers()">Suppliers</button>'
    +'<button type="button" onclick="rpLedger()">Ledger</button>'
    +'<button type="button" onclick="rpHistory()">History</button>'
    +(rpSection==='Payment'?'<details><summary>New payment</summary>'+rpQuickPaymentButtons()+'</details>':'')
    +'</div></header>'
    +'<label class="rb-mobile-section"><span>Purchase section</span><select aria-label="Purchase section" onchange="rpOpen(this.value);this.value=rpSection">'
    +RP_SECTIONS.map(x=>'<option value="'+x+'" '+(rpSection===x?'selected':'')+'>'+x+'</option>').join('')
    +'</select></label>'
    +'<nav class="rb-tabs rb-purchase-tabs" aria-label="Retail Purchase sections">'
    +RP_SECTIONS.map(x=>'<button type="button" class="'+(x===rpSection?'active':'')+'" onclick="rpOpen(\''+x+'\')">'+x+'</button>').join('')
    +'</nav>';
}

function rpSourcesOptions(kind,id='',supplierId=''){
  const kinds=kind==='old-return'?['old-purchase']:['purchase','bill-entry'];
  return '<option value="">Select original purchase</option>'+rpDocs().filter(x=>kinds.includes(x.kind)&&(!supplierId||x.supplierId===supplierId)).map(x=>'<option value="'+x.id+'" '+(x.id===id?'selected':'')+'>'+esc((x.documentNo||x.id.slice(0,8))+' · '+(rpSupplier(x.supplierId)?.name||''))+'</option>').join('');
}

function rpReturnRoundOff(amount,mode,manual=0){
  if(mode==='Add'||mode==='Sub')return rbRound(manual*(mode==='Add'?1:-1));
  const rounded=mode==='nearest'?Math.round(amount):mode==='up'?Math.ceil(amount):mode==='down'?Math.floor(amount):amount;
  return rbRound(rounded-amount);
}
function rpReturnTaxError(tax,credit){
  if(!tax)return '';
  const {cgst,sgst,igst}=tax;
  if([cgst,sgst,igst].some(value=>!Number.isFinite(value)||value<0))return 'Enter valid non-negative return GST amounts.';
  if(igst>0&&(cgst>0||sgst>0))return 'Use IGST or CGST and SGST for a return.';
  if(rbRound(cgst+sgst+igst)>credit)return 'The GST breakdown cannot exceed the final return credit.';
  return '';
}
function rpReturnSourceTaxRows(d){
  if(d.returnTax)return [['CGST included in credit',rateMoney(d.returnTax.cgst)],['SGST included in credit',rateMoney(d.returnTax.sgst)],['IGST included in credit',rateMoney(d.returnTax.igst)]];
  const source=rpDocs().find(doc=>doc.id===d.sourceId);
  if(!source)return [];
  const lines=d.returnLines||[d];
  const share=lines.reduce((sum,line)=>{
    const item=source.items?.find(row=>row.id===line.sourceItemId);
    const original=source.kind==='bill-entry'?n(item?.quantity):n(item?.netWeight);
    return original>0&&n(source.subtotal)>0
      ?sum+n(item.subtotal)/n(source.subtotal)*n(line.returnQuantity||line.returnWeight)/original
      :sum;
  },0);
  const tax=rbRound(n(source.gstAmount)*share);
  const roundOff=rbRound(n(source.roundOff)*share);
  const central=rbRound(tax/2);
  const taxes=!source.gstEnabled?[]:source.taxRegion==='Interstate · IGST'
    ?[['Original IGST share',rateMoney(tax)]]
    :[['Original CGST share',rateMoney(central)],['Original SGST share',rateMoney(rbRound(tax-central))]];
  return [...taxes,['Original round-off share',rateMoney(roundOff)]];
}
function rpPurchaseReturnBreakdown(d){
  const source=rpDocs().find(doc=>doc.id===d.sourceId);
  return (d.returnLines||[d]).map(line=>{
    const item=source?.items?.find(item=>item.id===line.sourceItemId);
    const original=source?.kind==='bill-entry'?n(item?.quantity):n(item?.netWeight);
    const ratio=original>0?n(line.returnQuantity||line.returnWeight)/original:0;
    return {...line,hsn:item?.hsn||'',group:item?.productGroup||'',touch:item?.purity??item?.touchPercent,
      pure:rbGrams(n(item?.pureWeight)*ratio),gross:rbGrams(n(item?.grossWeight)*ratio),stone:rbGrams(n(item?.stoneWeight)*ratio),
      rate:n(item?.rate),making:rbRound(n(item?.makingTotal)*ratio),gstRate:source?.gstEnabled?(source.kind==='bill-entry'?(item?.taxGroupId?n(item.gstRate):item?.taxGroup==='Exempt'?0:item?.taxGroup==='Bill GST rate'?n(source.gstRate):n(item?.gstRate)):(n(item?.gstRate)||n(source.gstRate))):0};
  });
}
function rpPartialTagFields(portion={}){
  const field=(label,key,type,attrs='')=>'<label>'+label+'<input data-partial-tag="'+key+'" type="'+type+'" value="'+esc(portion[key]??'')+'" '+attrs+'></label>';
  return '<details data-partial-tag-fields '+(portion.code?'open':'')+'><summary>Return part of one multi-piece tag</summary><div class="rb-record-grid">'
    +'<p class="hint rb-wide">For a plain multi-piece tag, enter the pieces and measured weight going back to the supplier. The existing tag keeps the remainder.</p>'
    +field('Tag code','code','text')
    +field('Pieces returned','pieces','number','min="1" step="1"')
    +field('Gross returned · g','gross','number','min=".001" step=".001"')
    +field('Less returned · g','less','number','min="0" step=".001"')
    +'<button type="button" onclick="rpUsePartialTagWeight(this)">Use partial tag weight</button></div></details>';
}
function rpReadPartialTag(box){
  if(!box)return null;
  const get=key=>box.querySelector('[data-partial-tag="'+key+'"]')?.value||'';
  const code=get('code').trim().toLowerCase();
  return code||get('pieces')||get('gross')||get('less')?{code,pieces:n(get('pieces')),gross:n(get('gross')),less:n(get('less'))}:null;
}
window.rpUsePartialTagWeight=function(button){
  const form=button.form,row=button.closest('[data-extra-return]');
  const p=rpReadPartialTag(button.closest('[data-partial-tag-fields]'));
  if(!p||p.gross<=p.less)return say('Enter the measured gross and less weight of the pieces being returned.');
  const weight=row?.querySelector('[data-return-qty]')||form.elements.returnQuantity;
  weight.value=rbGrams(p.gross-p.less).toFixed(3);
  if(row)rpRecalc(form);
  else rpReturnCalc(form,true);
  rbMarkDirty(form);
};
function rpExtraReturnRow(source,line={}){
  return '<div class="rb-record-grid" data-extra-return>'
    +'<label>Original item<select data-return-item required><option value="">Select item</option>'+ (source?.items||[]).map(item=>'<option value="'+esc(item.id)+'" '+(item.id===line.sourceItemId?'selected':'')+'>'+esc(item.product)+'</option>').join('')+'</select></label>'
    +'<label>Quantity / net grams<input data-return-qty type="number" min=".001" step="any" required value="'+esc(line.returnQuantity||line.returnWeight||'')+'"></label>'
    +'<label>Whole tag codes<input data-return-tags value="'+esc((line.returnTagCodes||[]).join(', '))+'" placeholder="Comma-separated tag codes"></label>'
    +'<button type="button" onclick="rpFillTaggedReturnWeight(this)">Use tag weight</button>'+rpPartialTagFields(line.partialTagReturn)
    +'<button type="button" onclick="const f=this.form;this.parentElement.remove();rpRecalc(f)">Remove item</button></div>';
}
window.rpAddReturnLine=function(form){
  const source=rpDocs().find(d=>d.id===form.elements.sourceId.value);
  if(!source)return say('Select the original purchase first.');
  form.querySelector('#rpExtraReturns').insertAdjacentHTML('beforeend',rpExtraReturnRow(source));
};
function rpDirectReturnRow(item={}){
  const field=(label,key,type='text',attrs='')=>'<label>'+label+'<input data-direct-return="'+key+'" type="'+type+'" value="'+esc(item[key]??'')+'" '+attrs+'></label>';
  return '<div class="rb-record-grid" data-direct-return-row>'
    +field('Product *','product','text','required')+field('HSN','hsn')
    +'<label>Ornament<select data-direct-return="metal">'+rbOptions(['Gold','Silver','Other'],item.metal||'Gold')+'</select></label>'
    +field('Quantity *','quantity','number','required min=".001" step=".001"')
    +field('Gross weight · g','gross','number','min="0" step=".001"')
    +field('Stone / less weight · g','less','number','min="0" step=".001"')
    +field('Rate per gram / unit · ₹ *','rate','number','required min="0" step=".01"')
    +field('Making charge · ₹','making','number','min="0" step=".01"')
    +'<button type="button" onclick="rpRemoveDirectReturnRow(this)">Remove item</button></div>';
}
window.rpAddDirectReturnRow=function(form){
  form.querySelector('#rpDirectReturnRows').insertAdjacentHTML('beforeend',rpDirectReturnRow());
  rbMarkDirty(form);
  rpRecalc(form);
};
window.rpRemoveDirectReturnRow=function(button){
  const form=button.form;
  if(form.querySelectorAll('[data-direct-return-row]').length<=1)return say('Keep at least one item.');
  button.closest('[data-direct-return-row]').remove();
  rbMarkDirty(form);
  rpRecalc(form);
};
window.rpSwitchReturnMode=function(form){
  const direct=form.elements.returnMode.value==='direct';
  const linkedFields=form.querySelector('#rpLinkedReturnFields');
  const directFields=form.querySelector('#rpDirectReturnFields');
  linkedFields.hidden=linkedFields.disabled=direct;
  directFields.hidden=directFields.disabled=!direct;
  rpRecalc(form);
};
function rpReadDirectReturn(form,base){
  const f=form.elements;
  const items=[...form.querySelectorAll('[data-direct-return-row]')].map(row=>{
    const values=Object.fromEntries([...row.querySelectorAll('[data-direct-return]')].map(field=>[field.dataset.directReturn,field.value]));
    const gross=n(values.gross),less=n(values.less),quantity=n(values.quantity),rate=n(values.rate),making=n(values.making);
    const net=rbGrams(gross-less);
    return {product:values.product.trim(),hsn:values.hsn.trim(),metal:values.metal,
      quantity,gross,less,net,rate,making,amount:rbRound((gross>0?net:quantity)*rate+making)};
  });
  const returnTax={cgst:n(f.returnCgst.value),sgst:n(f.returnSgst.value),igst:n(f.returnIgst.value)};
  const subtotal=rbRound(items.reduce((sum,item)=>sum+item.amount,0));
  const gstAmount=rbRound(returnTax.cgst+returnTax.sgst+returnTax.igst);
  const returnRoundMode=f.returnRoundMode.value,returnManualRound=n(f.returnManualRound.value);
  const returnRoundOff=rpReturnRoundOff(subtotal+gstAmount,returnRoundMode,returnManualRound);
  return {...base,returnMode:'direct',directReturnItems:items,returnTax,gstAmount,subtotal,hsn:[...new Set(items.map(item=>item.hsn).filter(Boolean))].join(' / '),returnRoundMode,
    returnManualRound,returnRoundOff,creditAmount:rbRound(subtotal+gstAmount+returnRoundOff),
    returnQuantity:items.reduce((sum,item)=>sum+item.quantity,0),returnWeight:rbGrams(items.reduce((sum,item)=>sum+item.net,0)),
    product:items.map(item=>item.product).join(' + '),reason:f.reason.value.trim(),
    refundReceived:rbRound(n(f.refundReceived.value)),refundMethod:f.refundMethod.value,refundAccount:f.refundAccount.value,
    basis:'amount',goldCredit:0,silverCredit:0};
}
const RP_RETURNED_TAG_STATUS='Returned to supplier';
function rpReturnTagCandidates(sourceId,itemId,returnId){
  const source=rpDocs('purchase').find(doc=>doc.id===sourceId);
  const item=source?.items?.find(row=>row.id===itemId);
  if(!item)return [];
  const normalize=value=>String(value||'').trim().toLowerCase();
  const lotNames=new Set(rpDocs('retail-lot').filter(lot=>lot.purchaseId===sourceId).map(lot=>normalize(lot.entryNo)).filter(Boolean));
  return rpDocs('retail-tagging').filter(tag=>
    lotNames.has(normalize(tag.lotEntry))&&normalize(item.product)===normalize(tag.product)
    &&normalize(item.metal||'Gold')===normalize(tag.metalType||tag.metal||'Gold')
    &&!tag.soldBySaleId&&!tag.supplierPartialReturnId&&((tag.status||'In stock')==='In stock'||returnId&&tag.supplierReturnId===returnId)
  );
}
function rpReturnTaggedWeight(tags){
  return rbGrams(tags.reduce((sum,tag)=>sum+n(tag.netWeight??(n(tag.grossWeight)-n(tag.lessWeight))),0));
}
function rpParseReturnTagCodes(value){
  return String(value||'').split(/[;,\n]+/).map(code=>code.trim().toLowerCase()).filter(Boolean);
}
window.rpFillTaggedReturnWeight=function(button){
  const form=button.form;
  const f=form.elements;
  const row=button.closest('[data-extra-return]');
  const item=row?.querySelector('[data-return-item]')||f.sourceItemId;
  const input=row?.querySelector('[data-return-tags]')||f.returnTags;
  const weight=row?.querySelector('[data-return-qty]')||f.returnQuantity;
  const tags=rpReturnTagCandidates(f.sourceId.value,item.value,f.id.value);
  const codes=rpParseReturnTagCodes(input.value);
  const chosen=tags.filter(tag=>codes.includes(String(tag.tagCode||'').trim().toLowerCase()));
  if(!codes.length||chosen.length!==codes.length)return say('Enter distinct, available tag codes from this item’s purchase lot.');
  weight.value=rpReturnTaggedWeight(chosen).toFixed(3);
  if(row)rpRecalc(form);
  else rpReturnCalc(form,true);
  rbMarkDirty(form);
};
function rpPartialTagMovement(tag,portion,returnWeight){
  const before={
    pieces:n(tag.pieces),grossWeight:n(tag.grossWeight),lessWeight:n(tag.lessWeight),
    netWeight:n(tag.netWeight??(n(tag.grossWeight)-n(tag.lessWeight))),
    totalAmount:n(tag.totalAmount),purchaseAmount:n(tag.purchaseAmount)
  };
  const returnedNet=rbGrams(portion.gross-portion.less);
  if(!Number.isInteger(portion.pieces)||portion.pieces<1||portion.pieces>=before.pieces
    ||portion.gross<=0||portion.less<0||portion.less>before.lessWeight||returnedNet<=0
    ||portion.gross>=before.grossWeight||returnedNet>=before.netWeight
    ||Math.abs(returnedNet-n(returnWeight))>.0005||Math.abs(before.grossWeight-before.lessWeight-before.netWeight)>.0005)return null;
  if(tag.huid||!['','none'].includes(String(tag.stoneType||'').toLowerCase())||n(tag.stonePieces)||n(tag.stoneCarat)||n(tag.stoneCharge)
    ||tag.wastageMode==='grams'&&n(tag.wastage)||tag.makingMode==='fixed'&&n(tag.makingRate))return null;
  const after={pieces:before.pieces-portion.pieces,grossWeight:rbGrams(before.grossWeight-portion.gross),
    lessWeight:rbGrams(before.lessWeight-portion.less),netWeight:rbGrams(before.netWeight-returnedNet)};
  const keep=tag.entryMode==='item'?after.pieces/before.pieces:after.netWeight/before.netWeight;
  after.totalAmount=rbRound(before.totalAmount*keep);
  after.purchaseAmount=rbRound(before.purchaseAmount*after.netWeight/before.netWeight);
  return {id:tag.id,code:portion.code,pieces:portion.pieces,gross:portion.gross,less:portion.less,before,after};
}
function rpCheckReturnTags(doc){
  const lines=doc.returnLines?.length?doc.returnLines:[doc];
  const ids=new Set(),allCodes=[],partial=[];
  for(const [index,line] of lines.entries()){
    const codes=line.returnTagCodes||(index===0?doc.returnTagCodes:[])||[];
    const portion=line.partialTagReturn;
    if(!codes.length&&!portion)continue;
    const tags=rpReturnTagCandidates(doc.sourceId,line.sourceItemId,doc.id);
    if(portion){
      if(codes.length)return 'Choose whole tags or one partial tag on each return line.';
      const tag=tags.find(tag=>String(tag.tagCode||'').trim().toLowerCase()===portion.code);
      if(!tag||ids.has(tag.id))return 'Choose a distinct available tag from this item’s purchase lot.';
      const movement=rpPartialTagMovement(tag,portion,line.returnWeight);
      if(!movement)return 'Check the returned pieces and measured weights. Partial returns require a plain multi-piece tag with no individual HUID or item-specific charges.';
      ids.add(tag.id);
      line.partialTagReturn={...movement,sourceItemId:line.sourceItemId};
      partial.push(line.partialTagReturn);
      continue;
    }
    const chosen=codes.map(code=>tags.find(tag=>String(tag.tagCode||'').trim().toLowerCase()===code));
    if(chosen.some(tag=>!tag||ids.has(tag.id))||new Set(chosen).size!==chosen.length)return 'Choose distinct, available tags for each original purchase item.';
    if(Math.abs(rpReturnTaggedWeight(chosen)-n(line.returnWeight))>.0005)return 'Return net weight must match the selected whole tags on each line.';
    const lineIds=chosen.map(tag=>tag.id);
    line.returnTagIds=lineIds;
    line.returnTagCodes=codes;
    lineIds.forEach(id=>ids.add(id));
    allCodes.push(...codes);
  }
  if(ids.size){
    doc.returnTagIds=[...ids].filter(id=>!partial.some(portion=>portion.id===id));
    doc.returnTagCodes=allCodes;
  }
  if(partial.length)doc.partialTagReturns=partial;
  return '';
}
function rpSyncReturnTags(voucher){
  if(voucher.kind!=='purchase-return')return;
  const selected=new Set(voucher.returnTagIds||[]);
  const now=new Date().toISOString();
  const splits=new Map((voucher.partialTagReturns||[]).map(portion=>[portion.id,portion]));
  for(const tag of rpDocs('retail-tagging')){
    if(splits.has(tag.id)){
      Object.assign(tag,splits.get(tag.id).after,{supplierPartialReturnId:voucher.id,updatedAt:now});
    }else if(selected.has(tag.id)){
      Object.assign(tag,{status:RP_RETURNED_TAG_STATUS,supplierReturnId:voucher.id,updatedAt:now});
    }else if(tag.supplierReturnId===voucher.id){
      tag.status='In stock';
      tag.updatedAt=now;
      delete tag.supplierReturnId;
    }
  }
}
function rpReturnView(doc={},kind){
  const source=rpDocs().find(x=>x.id===doc.sourceId);
  const direct=kind==='purchase-return'&&doc.returnMode==='direct';
  return '<section class="panel"><div class="rb-record-grid">'
    +(kind==='purchase-return'?'<label>Return entry<select name="returnMode" '+(doc.id?'disabled':'')+' onchange="rpSwitchReturnMode(this.form)"><option value="linked">Against original bill</option><option value="direct" '+(direct?'selected':'')+'>Direct return</option></select></label>':'')
    +'<fieldset id="rpLinkedReturnFields" class="rb-wide" '+(direct?'hidden disabled':'')+'><legend>Original purchase</legend><div class="rb-record-grid">'
    +'<label class="rb-field rb-wide"><span>Original purchase *</span><select name="sourceId" required onchange="rpReturnItems(this.form)">'+rpSourcesOptions(kind,doc.sourceId,doc.supplierId)+'</select></label>'
    +'<label class="rb-field rb-wide"><span>Original item *</span><select name="sourceItemId" required onchange="rpReturnCalc(this.form,true)">'+(source?(source.items||[]).map(x=>'<option value="'+x.id+'" '+(x.id===doc.sourceItemId?'selected':'')+'>'+esc(x.product)+'</option>').join(''):'<option value="">Select an original purchase</option>')+'</select></label>'
    +rbInput('Quantity / net grams to return *','returnQuantity',(doc.returnLines?.[0]||doc).returnQuantity||(doc.returnLines?.[0]||doc).returnWeight||'','number','required min=".001" step="any" oninput="rpReturnCalc(this.form,true)"')
    +(kind==='purchase-return'?'<label>Whole tag codes<input name="returnTags" value="'+esc((doc.returnLines?.[0]?.returnTagCodes??doc.returnTagCodes??[]).join(', '))+'" placeholder="Separate multiple tag codes with commas"></label><button type="button" onclick="rpFillTaggedReturnWeight(this)">Use tag weight</button>':'')
    +rbInput('Return credit · ₹ *','creditAmount',(doc.returnBaseFirstCredit??(doc.returnLines?.[0]||doc).creditAmount)||'','number','min="0" step=".01" required')
    +(kind==='purchase-return'?'<div id="rpFirstPartialTag">'+rpPartialTagFields(doc.returnLines?.[0]?.partialTagReturn||doc.partialTagReturn)+'</div>':'')
    +(kind==='purchase-return'?'<div class="rb-wide" id="rpExtraReturns">'+(doc.returnLines||[]).slice(1).map(line=>rpExtraReturnRow(source,line)).join('')+'</div><button type="button" onclick="rpAddReturnLine(this.form)">＋ Add return item</button>':'')
    +'</div></fieldset>'
    +(kind==='purchase-return'?'<fieldset id="rpDirectReturnFields" class="rb-wide" '+(direct?'':'hidden disabled')+'><legend>Direct return items</legend>'
      +'<p class="hint">Use for items without a Goldleaf purchase bill. Record the agreed return value and any refund. A direct return does not remove tagged stock.</p>'
      +'<div id="rpDirectReturnRows">'+(doc.directReturnItems?.length?doc.directReturnItems:[{}]).map(rpDirectReturnRow).join('')+'</div>'
      +'<button type="button" onclick="rpAddDirectReturnRow(this.form)">＋ Add direct item</button></fieldset>':'')
    +(kind==='purchase-return'?'<label class="rb-field"><span>Return round off</span><select name="returnRoundMode">'+rbOptions(['none','nearest','down','up','Add','Sub'],doc.returnRoundMode||'none')+'</select></label>'
      +rbInput('Manual round-off amount · ₹','returnManualRound',doc.returnManualRound??'','number','min="0" max=".99" step=".01"'):'')
    +(kind==='purchase-return'?'<fieldset class="rb-wide"><legend>GST included in return credit</legend><div class="rb-record-grid">'
      +rbInput('CGST · ₹','returnCgst',doc.returnTax?.cgst??'','number','min="0" step=".01"')
      +rbInput('SGST · ₹','returnSgst',doc.returnTax?.sgst??'','number','min="0" step=".01"')
      +rbInput('IGST · ₹','returnIgst',doc.returnTax?.igst??'','number','min="0" step=".01"')
      +'</div><p class="hint">Optional breakdown of the final return credit. Leave all fields blank to show the original bill share.</p></fieldset>':'')
    +rbInput('Supplier refund received · ₹','refundReceived',doc.refundReceived||0,'number','min="0" step=".01"')
    +'<label>Refund method<select name="refundMethod" onchange="this.form.elements.refundAccount.innerHTML=rpPaymentAccountOptions(this.value)">'+rbOptions(RB_METHODS,doc.refundMethod||'Cash')+'</select></label>'
    +'<label>Refund account<select name="refundAccount">'+rpPaymentAccountOptions(doc.refundMethod||'Cash',doc.refundAccount)+'</select></label>'
    +rbInput('Reason','reason',doc.reason||'')
    +'<p class="hint rb-wide" id="rpReturnLimit">Select the original record to see remaining return quantity and value.</p>'
    +'</div><p class="hint">The return reduces supplier payable. A refund received settles supplier credit and does not reduce payable twice.</p></section>';
}

function rpPaymentBillOptions(supplierId,selected=''){
  const bills=rpDocs('',supplierId).filter(d=>supplierId&&['purchase','bill-entry','old-purchase'].includes(d.kind));
  return '<option value="">Select bill</option>'+bills.map(d=>'<option value="'+esc(d.id)+'" '+(selected===d.id?'selected':'')+'>'+esc(d.documentNo)+'</option>').join('');
}
function rpPaymentRow(row={},supplierId=''){
  return rbCollectionRow(row).replace('data-collection="method"', 'data-collection="method" onchange="rpRefreshPaymentAccount(this)"').replace('</div>',
    '<label>Cash / Bank account<select data-rp-account>'+rpPaymentAccountOptions(row.method||'Cash',row.accountId)+'</select></label>'+
    '<label>Row discount · ₹'+'<input data-rp-cash-discount type="number" min="0" step=".01" value="'+esc(row.discount||0)+'">'+'</label>'
    +'<label>Card type<select data-rp-card-type>'+rbOptions(['','Credit Card','Debit Card'],row.cardType||'')+'</select></label>'
    +'<label>Card network / UPI provider<input data-rp-provider value="'+esc(row.provider||'')+'" placeholder="VISA / RUPAY / UPI provider"></label>'
    +'<label>Bill reference<select data-rp-bill-reference>'+rpPaymentBillOptions(supplierId,row.billId)+'</select></label></div>');
}
function rpReadPaymentRows(form){
  return [...form.querySelectorAll('#rpCollections .rb-collection-row')].map(node=>({
    method:node.querySelector('[data-collection="method"]').value,
    amount:n(node.querySelector('[data-collection="amount"]').value),
    reference:node.querySelector('[data-collection="reference"]').value.trim(),
    discount:n(node.querySelector('[data-rp-cash-discount]')?.value),
    accountId:node.querySelector('[data-rp-account]')?.value||'',
    provider:node.querySelector('[data-rp-provider]')?.value.trim()||'',
    cardType:node.querySelector('[data-rp-card-type]')?.value.trim()||'',
    billId:node.querySelector('[data-rp-bill-reference]')?.value||''
  })).filter(row=>row.amount||row.discount);
}
function rpAdvanceUsed(advance,excludePayment=''){
  return rbRound(rpDocs('payment',advance.supplierId).filter(payment=>
    payment.id!==excludePayment&&payment.paymentMode==='apply-advance'&&payment.advanceSourceId===advance.id
  ).reduce((sum,payment)=>sum+n(payment.advanceAmount),0));
}
function rpAdvanceAvailable(advance,excludePayment=''){
  return Math.max(0,rbRound(n(advance.paidAmount)-n(advance.mixedCutoffAmount)-rpAdvanceUsed(advance,excludePayment)));
}
function rpCashAdvances(supplierId){
  if(!supplierId)return [];
  return rpDocs('payment',supplierId).filter(doc=>doc.paymentPurpose==='advance'&&doc.direction==='paid'&&['money','mixed'].includes(doc.paymentMode));
}
function rpAdvanceOptions(supplierId,selected='',excludePayment=''){
  return '<option value="">Select advance</option>'+rpCashAdvances(supplierId).map(doc=>({
    doc,available:rpAdvanceAvailable(doc,excludePayment)
  })).filter(({doc,available})=>available>0||doc.id===selected).map(({doc,available})=>
    '<option value="'+esc(doc.id)+'" '+(selected===doc.id?'selected':'')+'>'+esc(doc.documentNo)+' · Available '+esc(rateMoney(available))+'</option>'
  ).join('');
}
function rpAdvanceLimits(d){
  const advance=rpCashAdvances(d.supplierId).find(doc=>doc.id===d.advanceSourceId);
  const bill=d.supplierId&&rpDocs('',d.supplierId).find(doc=>doc.id===d.advanceBillId&&['purchase','bill-entry','old-purchase'].includes(doc.kind));
  const available=advance?rpAdvanceAvailable(advance,d.id):0;
  const due=bill?Math.max(0,rpBillRemainingAmount(bill,d.id)):0;
  return {advance,bill,available,due,max:Math.min(available,due)};
}
window.rpUseAvailableAdvance=function(button){
  const form=button.closest('form');
  const fields=form.elements;
  const limits=rpAdvanceLimits({id:fields.id.value,supplierId:fields.supplierId.value,
    advanceSourceId:fields.advanceSourceId.value,advanceBillId:fields.advanceBillId.value});
  if(!limits.max)return;
  fields.advanceAmount.value=limits.max.toFixed(2);
  fields.advanceAmount.dispatchEvent(new Event('input',{bubbles:true}));
};
function rpBillReturnCredit(bill){
  return rbRound(rpDocs('',bill.supplierId).filter(doc=>['purchase-return','old-return'].includes(doc.kind)&&doc.sourceId===bill.id).reduce((sum,doc)=>sum+n(doc.creditAmount),0));
}
function rpBillRemainingAmount(bill,excludePayment=''){
  return rbRound(n(bill.amountDebit)-n(bill.paidAmount)-rpBillCashApplied(bill,excludePayment)-rpBillReturnCredit(bill));
}
function rpBillCashApplied(bill,exclude=''){
  return rbRound(rpDocs('payment',bill.supplierId).filter(p=>p.id!==exclude).reduce((total,p)=>{
    if(p.paymentMode==='apply-advance')return total+(p.advanceBillId===bill.id?n(p.advanceAmount):0);
    if(p.paymentPurpose==='advance'||!['mixed','money'].includes(p.paymentMode))return total;
    const rows=p.paymentMode==='mixed'&&p.mixedCutoffAmount>0?(p.collections||[]).slice(0,-1):p.collections||[];
    return total+(p.direction==='refund'?-1:1)*rows.filter(row=>row.billId===bill.id).reduce((sum,row)=>sum+n(row.amount)+n(row.discount),0);
  },0));
}
const RP_QUICK_PAYMENT_METHODS={Cash:'Cash',Bank:'Bank transfer',UPI:'GPay',Card:'Card',Cheque:'Cheque'};
function rpQuickPaymentButtons(){
  return Object.keys(RP_QUICK_PAYMENT_METHODS).map(method=>'<button type="button" onclick="rpStartQuickPayment(\''+method+'\')">New '+method+' payment</button>').join(' ');
}
window.rpStartQuickPayment=function(method){
  if(!Object.hasOwn(RP_QUICK_PAYMENT_METHODS,method)||!rbCanLeave())return;
  rbDialog('rpHistoryPanel',false);
  rpSection='Payment';
  rpEdit='';
  edit=null;
  page='Purchase';
  render();
  const form=document.getElementById('rpDocumentForm');
  if(!form||form.dataset.kind!=='payment')return;
  form.elements.paymentMode.value='money';
  form.querySelector('#rpCollections').innerHTML=rpPaymentRow({method:RP_QUICK_PAYMENT_METHODS[method]},form.elements.supplierId.value);
  rpRecalc(form);
  form.elements.supplierId.focus();
};
function rpPaymentView(doc={}){
  return '<section class="panel"><div class="rb-record-grid">'
    +'<label class="rb-field"><span>Direction</span><select name="direction">'+[['paid','Pay supplier'],['refund','Receive supplier refund']].map(([v,l])=>'<option value="'+v+'" '+((doc.direction||'paid')===v?'selected':'')+'>'+l+'</option>').join('')+'</select></label>'
    +'<label class="rb-field"><span>Payment purpose</span><select name="paymentPurpose">'+[['balance','Old Balance'],['advance','Advance']].map(([v,l])=>'<option value="'+v+'" '+((doc.paymentPurpose||'balance')===v?'selected':'')+'>'+l+'</option>').join('')+'</select></label>'
    +'<label class="rb-field"><span>Payment entry type</span><select name="paymentMode">'+[['money','Cash / bank / digital'],['metal','Metal delivery / receipt'],['cutoff','Cash converted to metal balance'],['mixed','Combined · Cash, Cutoff and Metal'],['apply-advance','Apply supplier cash advance']].map(([v,l])=>'<option value="'+v+'" '+((doc.paymentMode||(doc.id?'money':'mixed'))===v?'selected':'')+'>'+l+'</option>').join('')+'</select></label>'
    +'</div>'
    +'<div class="rb-record-grid" data-rp-payment="apply-advance">'
    +'<label>Supplier advance<select name="advanceSourceId">'+rpAdvanceOptions(doc.supplierId,doc.advanceSourceId,doc.id)+'</select></label>'
    +'<label>Apply to bill<select name="advanceBillId">'+rpPaymentBillOptions(doc.supplierId,doc.advanceBillId)+'</select></label>'
    +rbInput('Advance amount to apply · ₹','advanceAmount',doc.advanceAmount||0,'number','min="0" step=".01"')
    +'<div><output id="rpAdvanceLimit" aria-live="polite"></output> <button type="button" id="rpUseAdvance" disabled onclick="rpUseAvailableAdvance(this)">Use available amount</button></div>'
    +'</div><div data-rp-payment="money,cutoff,mixed">'
    +'<div class="rb-section-head"><h3>Cash / Bank / Card / UPI / Cheque</h3><button type="button" onclick="rpAddCollection()">＋ Add method</button></div>'
    +'<div id="rpCollections">'+((doc.paymentMode==='mixed'&&doc.mixedCutoffAmount>0?(doc.collections||[]).slice(0,-1):doc.collections)||[{}]).map(row=>rpPaymentRow(row,doc.supplierId)).join('')+'</div>'
    +rbInput('Negotiated discount / write-off · ₹','paymentDiscount',(doc.paymentDiscount||0)-(doc.collections||[]).reduce((sum,row)=>sum+n(row.discount),0),'number','min="0" step=".01"')
    +'</div>'
    +'<h3 data-rp-payment="metal,mixed">Metal delivery</h3>'
    +'<div class="rb-record-grid" data-rp-payment="metal,cutoff,mixed">'
    +'<label class="rb-field"><span>Metal</span><select name="paymentMetal">'+rbOptions(['Gold','Silver'],doc.paymentMetal||'Gold')+'</select></label>'
    +'<label class="rb-field" data-rp-payment="metal,mixed"><span>Apply metal to</span><select name="allocation">'+[['metal','Metal gram balance'],['amount','Rupee balance at agreed rate']].map(([v,l])=>'<option value="'+v+'" '+((doc.allocation||'metal')===v?'selected':'')+'>'+l+'</option>').join('')+'</select></label>'
    +rbInput('Gross weight · g','paymentWeight',doc.paymentWeight||'','number','min="0" step=".001" data-rp-payment="metal,mixed"')
    +rbInput('Less / stone weight · g','paymentLess',doc.paymentLess||0,'number','min="0" step=".001" data-rp-payment="metal,mixed"')
    +rbInput('Testing purity · %','paymentPurity',doc.paymentPurity||100,'number','min="1" max="100" step="any" data-rp-payment="metal,mixed"')
    +rbInput('Agreed pure rate / g · ₹','paymentRate',doc.paymentRate||db.rates.gold24||0,'number','min="0" step=".01"')
    +'</div><h3 data-rp-payment="mixed">Cutoff · Cash against metal balance</h3><div class="rb-record-grid" data-rp-payment="mixed">'
    +rbInput('Cutoff amount paid · ₹','mixedCutoffAmount',doc.mixedCutoffAmount||0,'number','min="0" step=".01"')
    +'<label class="rb-field"><span>Cutoff payment method</span><select name="mixedCutoffMethod" onchange="this.form.elements.mixedCutoffAccount.innerHTML=rpPaymentAccountOptions(this.value)">'+rbOptions(RB_METHODS,doc.mixedCutoffMethod||'Cash')+'</select></label>'
    +'<label>Cutoff Cash / Bank account<select name="mixedCutoffAccount">'+rpPaymentAccountOptions(doc.mixedCutoffMethod||'Cash',doc.mixedCutoffAccount)+'</select></label>'
    +rbInput('Cutoff payment reference','mixedCutoffReference',doc.mixedCutoffReference||'')
    +rbInput('Metal product / description','mixedMetalProduct',doc.mixedMetalProduct||'')
    +'</div><p class="hint">Rupee payments settle amount payable. Cutoff settles only the chosen metal balance; metal entries keep grams separate from cash.</p></section>';
}

window.rpAddCollection=function(){
  const form=document.getElementById('rpDocumentForm');
  form.querySelector('#rpCollections').insertAdjacentHTML('beforeend',rpPaymentRow({},form.elements.supplierId.value));
  rbMarkDirty(form);
};

function rpConversionView(doc={}){
  const sources=rpStockSources(doc.id).filter(x=>x.available>0||(doc.sources||[]).some(a=>a.sourceId===x.id));
  return '<section class="panel"><div class="rb-section-head"><h2>Old metal sources</h2><span>Unconverted weight only</span></div>'
    +'<div class="rp-stock-list">'+(sources.map(s=>{const value=(doc.sources||[]).find(x=>x.sourceId===s.id);return '<label><span><b>'+esc(s.label)+'</b><small>'+s.metal+' · available '+fmt(s.available)+' net g</small></span><input type="number" data-rp-source="'+esc(s.id)+'" value="'+esc(value?.weight||'')+'" min="0" max="'+s.available+'" step=".001" placeholder="Use net g" aria-label="Source weight to convert"></label>';}).join('')||'<p class="hint">Record an Old Jewel Purchase or a sales exchange first. Source weight becomes available here.</p>')+'</div>'
    +'<div class="rb-detail-grid">'
    +rbInput('Stone / impurity weight · g','stoneWeight',doc.stoneWeight||0,'number','min="0" step=".001"')
    +rbInput('Melted weight · g *','meltedWeight',doc.meltedWeight||'','number','required min=".001" step=".001"')
    +rbInput('Output bar weight · g *','outputWeight',doc.outputWeight||'','number','required min=".001" step=".001"')
    +rbInput('Output testing purity · % *','outputPurity',doc.outputPurity||'','number','required min="1" max="100" step="any"')
    +rbInput('Refining / labour charge · ₹','labourCharge',doc.labourCharge||0,'number','min="0" step=".01"')
    +rbInput('Refining charge paid · ₹','paidAmount',doc.paidAmount||0,'number','min="0" step=".01"')
    +'<label class="rb-field"><span>Payment method</span><select name="paidMethod" onchange="this.form.elements.paidAccount.innerHTML=rpPaymentAccountOptions(this.value)">'+rbOptions(RB_METHODS,doc.paidMethod||'Cash')+'</select></label>'
    +'<label class="rb-field"><span>Cash / Bank account</span><select name="paidAccount">'+rpPaymentAccountOptions(doc.paidMethod||'Cash',doc.paidAccount)+'</select></label>'
    +'</div><p class="hint">Selected source weight is reserved by this conversion. Melting loss and pure recovery variance are recorded separately.</p></section>';
}

function rpFormView(){
  rpEnsure();
  const kind=RP_KINDS[RP_SECTIONS.indexOf(rpSection)],doc=rpDocs().find(x=>x.id===rpEdit),x=doc||{};
  const invoice=['purchase','old-purchase','bill-entry'].includes(kind);
  const returns=['purchase-return','old-return'].includes(kind);
  const supplier=rpSupplier(x.supplierId);

  const dualBalanceMarkup = 
    '<div id="rpSupplierDualTracker" class="rp-dual-tracker">'
    +'<div class="rp-dual-card rp-card-cash" onclick="rpLedger()" title="Click to view Supplier Ledger">'
    +'<span class="rp-card-label">Cash Ledger Balance</span>'
    +'<b class="rp-card-val" id="rpDualCash">₹ 0.00</b>'
    +'<span class="rp-card-badge" id="rpDualCashBadge">Clear</span>'
    +'</div>'
    +'<div class="rp-dual-card rp-card-gold" onclick="rpLedger()" title="Click to view Supplier Ledger">'
    +'<span class="rp-card-label">Pure Gold Vault</span>'
    +'<b class="rp-card-val" id="rpDualGold">0.000 g</b>'
    +'<span class="rp-card-badge" id="rpDualGoldBadge">Vault 0.000 g</span>'
    +'</div>'
    +'<div class="rp-dual-card rp-card-silver" onclick="rpLedger()" title="Click to view Supplier Ledger">'
    +'<span class="rp-card-label">Pure Silver Vault</span>'
    +'<b class="rp-card-val" id="rpDualSilver">0.000 g</b>'
    +'<span class="rp-card-badge" id="rpDualSilverBadge">Vault 0.000 g</span>'
    +'</div>'
    +'</div>';

  const common = 
    (kind==='purchase'?'<div class="rb-field rp-verify-field"><span>Verification</span><label class="rp-verify-toggle"><input type="checkbox" name="purchaseVerified" '+((x.verifyStatus==='Verified'||x.verificationStatus==='Verified'||x.verified===true)?'checked':'')+'><span class="rp-verify-track" aria-hidden="true"><span></span></span><b class="rp-verify-lbl">Verified Purchase</b></label></div>':'')+
    rbInput('Document date & time *','when',x.when||rbNow(),'datetime-local','required')
    +rbInput('Entry / bill number','documentNo',x.documentNo||'','text','placeholder="Auto after saving" maxlength="60"')
    +'<label class="rb-field"><span>'+(kind==='conversion'?'Refiner / supplier · optional':'Supplier / seller *')+'</span><select name="supplierId" class="rp-supplier-select" '+(kind==='conversion'?'':'required')+' onchange="rpSupplierChanged(this.form)">'+rpSupplierOptions(x.supplierId)+'</select></label>'
    +rbInput('Reference / supplier document','reference',x.reference||'')
    +rbInput('Supplier invoice no.','supplierBillNo',x.supplierBillNo||'','text','placeholder="Vendor Inv #"')
    +rbInput('Counter','counter',x.counter||'Counter 1','text')
    +rbInput('Supplier document date','supplierDate',x.supplierDate||'','date')
    +(invoice?'<output id="rpSupplierBefore" class="hint rb-wide" aria-live="polite">Select a supplier to see the balance at the document date.</output><label class="rb-field"><span>Payment terms</span><select name="paymentTerms">'+rbOptions(['Immediate','7 Days','15 Days','30 Days','Custom'],x.paymentTerms||'Immediate')+'</select></label>'+rbInput('Due date','dueDate',x.dueDate||'','date'):'')
    +(kind==='bill-entry'?rbInput('Expected item rows','expectedRows',x.expectedRows||'','number','min="1" max="250" step="1" placeholder="Optional"'):'')
    +(kind==='bill-entry'?'<button type="button" onclick="rpAddExpectedBillRows(this)">Add rows to count</button>':'')
    +(kind==='purchase'?rbInput('Common rate ₹','commonRate',x.commonRate||'','number','min="0" step=".01" placeholder="Optional"')
      +'<label class="rb-field"><span>Common rate unit</span><select name="commonUnit">'+rbOptions(['g','kg'],x.commonUnit||'g')+'</select></label>':'');

  const content=invoice?rpItemsView(doc,kind):returns?rpReturnView(x,kind):kind==='payment'?rpPaymentView(x):rpConversionView(x);

  const multiModeMarkup = 
    '<div class="rp-multimode-settle">'
    +'<div class="rp-multimode-head"><span>Payments · Cash / Bank / Card / UPI</span><span class="rp-multimode-tag">Inward Payout</span></div>'
    +'<div class="rp-multimode-grid">'
    +rbInput('Cash paid ₹','paidCash',rpInvoiceCashPaid(x),'number','min="0" step=".01"')
    +rpPaymentAccountField('Cash','paidCashAccount',x.paidCashAccount)
    +rbInput('Bank / NEFT ₹','paidBank',x.paidBank||0,'number','min="0" step=".01"')
    +rpPaymentAccountField('Bank','paidBankAccount',x.paidBankAccount)
    +rbInput('Bank reference / Cheque','paidBankRef',x.paidBankRef||'','text','placeholder="Cheque / UTR"')
    +rbInput('Card / POS ₹','paidCard',x.paidCard||0,'number','min="0" step=".01"')
    +rpPaymentAccountField('Card','paidCardAccount',x.paidCardAccount)
    +rbInput('UPI paid ₹','paidUpi',x.paidUpi||0,'number','min="0" step=".01"')
    +rpPaymentAccountField('UPI','paidUpiAccount',x.paidUpiAccount)
    +'<label class="rb-field"><span>Card type</span><select name="paidCardType">'+rbOptions(['','Credit Card','Debit Card'],x.paidCardType||'')+'</select></label>'
    +rbInput('Card approval / reference','paidCardRef',x.paidCardRef||'')
    +rbInput('Card network','paidCardProvider',x.paidCardProvider||'')
    +rbInput('Cheque paid ₹','paidCheque',x.paidCheque||0,'number','min="0" step=".01"')
    +rpPaymentAccountField('Cheque','paidChequeAccount',x.paidChequeAccount)
    +rbInput('Cheque number','paidChequeRef',x.paidChequeRef||'')
    +rbInput('UPI UTR / Ref','paidUpiRef',x.paidUpiRef||'','text','placeholder="UPI Txn ID"')
    +'</div>'
    +'<div class="rp-multimode-head" style="margin-top:10px"><span>Pure Metal Bullion Delivery</span><span class="rp-multimode-tag">Bar Settlement</span></div>'
    +'<div class="rp-multimode-grid">'
    +rbInput('Pure bullion delivered · g','metalDelivered',x.metalDelivered||0,'number','min="0" step=".001"')
    +'<label class="rb-field"><span>Delivered metal</span><select name="metalDeliveredMetal">'+rbOptions(['Gold','Silver'],x.metalDeliveredMetal||'Gold')+'</select></label>'
    +'</div>'
    +'</div>';

  const controls=invoice ? 
    '<label class="rb-field"><span>Settlement basis</span><select name="basis" '+(kind==='bill-entry'?'disabled':'')+'>'
    +[['amount','Rupee amount'],['metal','Metal grams + charges ₹']].map(([v,l])=>'<option value="'+v+'" '+((x.basis||'amount')===v?'selected':'')+'>'+l+'</option>').join('')
    +'</select></label>'
    +'<div class="rb-discount-controls">'
    +rbInput('Bill discount · ₹','discount',x.discount||0,'number','min="0" step=".01"')
    +rbInput('Other charges · ₹','otherCharges',x.otherCharges||0,'number','min="0" step=".01"')
    +'</div>'
    +'<label class="pdf-checkbox rp-gst-enable-row"><input name="gstEnabled" type="checkbox" '+(x.gstEnabled?'checked':'')+'> <span>Record GST</span></label>'
    +'<div class="rb-discount-controls">'
    +rbInput('GST percentage','gstRate',x.gstRate||3,'number','min="0" max="100" step="any"')
    +'<label class="rb-field"><span>Tax treatment</span><select name="taxTreatment">'+rbOptions(['exclusive','inclusive'],x.taxTreatment||'exclusive')+'</select></label>'
    +'</div>'
    +(kind==='bill-entry'?'<label class="rb-field"><span>GST split</span><select name="taxRegion">'+rbOptions(['In-state · CGST + SGST','Interstate · IGST'],x.taxRegion||'In-state · CGST + SGST')+'</select></label>':'')
    +(kind==='purchase'?'<label class="rb-field"><span>GST split</span><select name="taxRegion">'+rbOptions(['In-state · CGST + SGST','Interstate · IGST'],x.taxRegion||'In-state · CGST + SGST')+'</select></label><div class="rp-gst-flags-row"><label class="pdf-checkbox"><input name="reverseCharge" type="checkbox" '+(x.reverseCharge?'checked':'')+'> <span>Reverse charge (RCM)</span></label><label class="pdf-checkbox"><input name="itcEligible" type="checkbox" '+(x.itcEligible!==false?'checked':'')+'> <span>ITC eligible</span></label></div>':'')
    +'<label class="rb-field"><span>TDS / TCS Withholding Tax</span><select name="tdsTcsMode">'
    +[['none','None (Standard Purchase)'],['tds194q','TDS deduction'],['tcs206c','TCS addition']].map(([v,l])=>'<option value="'+v+'" '+((x.tdsTcsMode||'none')===v?'selected':'')+'>'+l+'</option>').join('')
    +'</select></label>'
    +'<div class="rb-discount-controls">'
    +'<label class="rb-field"><span>Round off</span><select name="roundMode">'+rbOptions(['none','nearest','down','up','Add','Sub'],x.roundMode||'none')+'</select></label>'
    +rbInput('Manual round-off · ₹','manualRound',x.manualRound??'','number','min="0" max=".99" step=".01"')
    +'</div>'
    +multiModeMarkup : '';

  return '<div class="rb-screen rp-screen">'+rpHeader()
    +'<form id="rpDocumentForm" class="rp-form" data-kind="'+kind+'" oninput="rpRecalc(this)" onchange="rpRecalc(this)" onsubmit="rpSaveDocument(event)">'
    +'<input type="hidden" name="id" value="'+esc(x.id||'')+'">'
    +'<section class="panel rp-head">'
    +'<div class="rp-head-grid">'+common+'</div>'
    +'<div class="rp-supplier-actions">'
    +'<button type="button" onclick="rpSuppliers(\'new\')">＋ Add supplier / seller</button>'
    +'<button type="button" onclick="rpSuppliers(document.getElementById(\'rpDocumentForm\').elements.supplierId.value)">Edit selected supplier</button>'
    +'<button type="button" onclick="rpLedger()">Supplier Ledger</button>'
    +(kind==='purchase'?'<button type="button" onclick="rpApplyCommonRate()">Apply common rate to all items</button><button type="button" onclick="rpPickOrders(this.form)">Select received order items</button>':'')
    +'</div>'
    +(kind==='purchase'?'<div id="rpOrderChoices"></div>':'')
    +dualBalanceMarkup
    +'</section>'
    +(invoice?'<div class="rp-items-fullwidth-wrap">'+content+'</div>':'')
    +'<div class="rp-document-columns'+(invoice?' rp-invoice-settlement-cols':'')+'">'
    +'<div class="rp-main-scroll">'+(invoice?'':content)+rpExtrasView(x,kind)
    +'<section class="panel"><div class="rb-detail-grid">'+rbInput('Notes / remarks','notes',x.notes||'')+'</div></section>'
    +'</div>'
    +'<aside class="panel rb-totals rp-totals">'
    +'<div class="rp-controls">'+controls+'</div>'
    +'<div id="rpComputed" class="rb-totals-scroll"></div>'
    +'<div class="rb-balance"><span id="rpBalanceLabel">Document balance</span><b id="rpBalanceValue">₹ 0.00</b></div>'
    +'<div class="rb-bill-actions rp-print-actions">'
    +'<button type="button" class="primary" onclick="rpPrintCurrent()">Print Voucher</button>'
    +'<button type="button" class="rp-pill-btn" onclick="rpPrintCurrent(\'detailed\')">A4 Detailed</button>'
    +'<button type="button" class="rp-pill-btn" onclick="rpPrintCurrent(\'compact-a5-p\')">A5 Slip</button>'
    +'<button type="button" class="rp-pill-btn" onclick="rpPrintCurrent(\'thermal-80\')">80mm POS</button>'
    +'<button type="submit" class="primary">'+(doc?'Save changes':'Save entry')+'</button>'
    +'</div>'
    +'<p id="rpSaveMessage" role="status" class="hint"></p>'
    +'</aside>'
    +'</div>'
    +'</form>'
    + rpInlineHistorySection(kind)
    +'</div>';
}

function rpInlineHistorySection(kind){
  const docs = rpDocs(kind).slice().sort((a,b)=>String(b.when||b.createdAt||'').localeCompare(String(a.when||a.createdAt||'')));
  const q = String(window._rpInlineHistSearch || '').trim().toLowerCase();
  const filtered = q ? docs.filter(d => {
    const sup = rpSupplier(d.supplierId)?.name || '';
    const hay = [d.documentNo, sup, d.reference, d.supplierBillNo, (d.items||[]).map(i=>i.product).join(' ')].join(' ').toLowerCase();
    return hay.includes(q);
  }) : docs;
  let sumGrs = 0, sumLess = 0, sumNet = 0, sumTot = 0, sumPaid = 0, sumBal = 0;
  const rowsHtml = filtered.slice(0, 50).map(d => {
    const sup = rpSupplier(d.supplierId)?.name || '—';
    const grs = (d.items||[]).reduce((s,i)=>s+n(i.grossWeight),0);
    const less = (d.items||[]).reduce((s,i)=>s+n(i.lessWeight)+n(i.stoneWeight)+n(i.diamondLessWeight),0);
    const net = (d.items||[]).reduce((s,i)=>s+n(i.netWeight||Math.max(0,n(i.grossWeight)-n(i.lessWeight)-n(i.stoneWeight)-n(i.diamondLessWeight))),0);
    const tot = n(d.totalAmount ?? d.amountDebit ?? d.grandTotal ?? d.amount);
    const paid = n(d.paidAmount);
    const bal = Math.max(0, rbRound(tot - paid));
    sumGrs += grs; sumLess += less; sumNet += net; sumTot += tot; sumPaid += paid; sumBal += bal;
    const ordKey = (d.items||[]).find(i=>i.orderReceiptKey)?.orderReceiptKey || '';
    const ordId = ordKey ? ordKey.split('/')[0] : '';
    const ordObj = ordId ? (db.retailDocuments||[]).find(o=>o&&(o.kind==='retail-order'||o.type==='retail-order')&&o.id===ordId) : null;
    const ordBadge = ordObj ? (' <span class="pill" style="background:#dcfce7;color:#166534;font-size:10px;font-weight:800">' + esc(ordObj.orderNo) + '</span>') : '';
    const estBtn = ordObj ? (' <button type="button" onclick="if(window.rcoConvertOrderToQuotation)rcoConvertOrderToQuotation(\''+esc(ordObj.id)+'\')" style="background:#0f4c32;color:#fff;border-color:#0f4c32;font-size:11px;font-weight:700" title="Open linked Order in Estimation">📋 Est</button>') : '';
    return '<tr>'
      + '<td><b>'+esc(d.documentNo||'—')+'</b>'+ordBadge+'</td>'
      + '<td>'+esc(String(d.when||d.createdAt||'').slice(0,16).replace('T',' '))+'</td>'
      + '<td><b>'+esc(sup)+'</b>'+(d.supplierBillNo?' <small class="muted">· #'+esc(d.supplierBillNo)+'</small>':'')+'</td>'
      + '<td>'+((d.items||[]).map(i=>esc(i.product)).filter(Boolean).slice(0,2).join(', ')||'—')+((d.items||[]).length>2?' +'+(d.items.length-2):'')+'</td>'
      + '<td>'+fmt(grs)+' g'+(less>0?' <span style="color:#b45309;font-weight:700">/ −'+fmt(less)+' g</span>':' / 0.000 g')+' / <b>'+fmt(net)+' g</b></td>'
      + '<td><b>'+rateMoney(tot)+'</b></td>'
      + '<td>'+rateMoney(paid)+'</td>'
      + '<td><b style="color:'+(bal>0?'#b45309':'#15803d')+'">'+rateMoney(bal)+'</b></td>'
      + '<td style="white-space:nowrap"><button type="button" onclick="rpEditDocument(\''+esc(d.id)+'\')">✏️</button> <button type="button" onclick="rpPrintDocument(\''+esc(d.id)+'\')">🖨️</button>'+estBtn+' <button type="button" class="rb-delete-btn" onclick="rpDeleteDocument(\''+esc(d.id)+'\')">🗑️</button></td>'
      + '</tr>';
  }).join('');
  const histFootHtml = '<tfoot><tr style="font-weight:800;background:rgba(15,76,50,.06)"><td colspan="4">Totals ('+Math.min(filtered.length,50)+')</td><td>'+fmt(sumGrs)+' g / <span style="color:#b45309">−'+fmt(sumLess)+' g</span> / <b>'+fmt(sumNet)+' g</b></td><td><b>'+rateMoney(sumTot)+'</b></td><td>'+rateMoney(sumPaid)+'</td><td><b style="color:'+(sumBal>0?'#b45309':'#15803d')+'">'+rateMoney(sumBal)+'</b></td><td></td></tr></tfoot>';
  return '<section class="panel" id="rpInlineHistoryCard" style="margin-top:14px">'
    + '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px">'
    + '<div><h2 style="margin:0;font-size:15px">📦 ' + esc(rpSection) + ' History (' + filtered.length + ' of ' + docs.length + ')</h2><small class="muted">All saved ' + esc(rpSection.toLowerCase()) + ' entries appear here automatically</small></div>'
    + '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">'
    + '<input type="search" value="' + esc(window._rpInlineHistSearch || '') + '" placeholder="Search bill no, supplier, order..." oninput="window._rpInlineHistSearch=this.value;var c=document.getElementById(\'rpInlineHistoryCard\');if(c)c.outerHTML=rpInlineHistorySection(\'' + esc(kind) + '\')" style="min-height:34px;height:34px;padding:4px 9px;border-radius:8px;border:1px solid var(--line);font-size:12.5px;min-width:190px">'
    + '<button type="button" onclick="rpHistory()">📊 Full History &amp; Filters</button>'
    + '</div></div>'
    + (filtered.length
      ? '<div class="table"><table><thead><tr><th>Bill No / Order</th><th>Date</th><th>Supplier</th><th>Items</th><th>Gross / Less / Net Wt</th><th>Total ₹</th><th>Paid ₹</th><th>Balance ₹</th><th>Actions</th></tr></thead><tbody>' + rowsHtml + '</tbody>' + histFootHtml + '</table></div>'
      : '<p class="muted" style="margin:6px 0">No ' + esc(rpSection.toLowerCase()) + ' entries saved yet. Fill the form above and click <b>Save entry</b>.</p>')
    + '</section>';
}

function rpReadDocument(form){
  const f=form.elements,kind=form.dataset.kind,id=f.id.value,old=rpDocs().find(x=>x.id===id),now=new Date().toISOString();
  const base={
    id:id||crypto.randomUUID(),kind,supplierId:f.supplierId.value,when:f.when.value,
    documentNo:f.documentNo.value.trim()||kind.toUpperCase()+'-'+Date.now().toString(36).toUpperCase(),
    reference:f.reference.value.trim(),supplierBillNo:f.supplierBillNo?.value?.trim()||'',counter:f.counter?.value?.trim()||'Counter 1',
    supplierDate:f.supplierDate?.value||'',paymentTerms:f.paymentTerms?.value||'Immediate',dueDate:f.dueDate?.value||'',
    reverseCharge:!!f.reverseCharge?.checked,itcEligible:f.itcEligible?!!f.itcEligible.checked:true,
    notes:f.notes?.value?.trim()||'',
    expectedRows:n(f.expectedRows?.value),commonRate:n(f.commonRate?.value),commonUnit:f.commonUnit?.value||'g',taxRegion:f.taxRegion?.value||'In-state · CGST + SGST',
    createdAt:old?.createdAt||now,createdBy:old?old.createdBy||'':(typeof session!=='undefined'?session?.user?.user_metadata?.full_name||session?.user?.email?.split('@')[0]||'':''),updatedAt:now
  };

  if(kind==='purchase'){
    base.verified=!!f.purchaseVerified?.checked;
    base.verifyStatus=base.verified?'Verified':'Unverified';
    for(const key of ['cancelled','isCancelled','status'])if(old&&key in old)base[key]=old[key];
  }
  if(['purchase','old-purchase','bill-entry'].includes(kind)){
    const t=rpPurchaseCalc(rpReadItems(form),{
      kind,basis:f.basis?.value,discount:f.discount?.value,otherCharges:f.otherCharges?.value,
      extraCharges:rpReadExtras(form,'charge'),taxGroups:rpReadExtras(form,'tax'),
      gstEnabled:f.gstEnabled?.checked,gstRate:f.gstRate?.value,taxTreatment:f.taxTreatment?.value,
      tdsTcsMode:f.tdsTcsMode?.value,roundMode:f.roundMode?.value,manualRound:n(f.manualRound?.value),
      paidCash:f.paidCash?.value,paidBank:f.paidBank?.value,paidBankRef:f.paidBankRef?.value,
      paidCheque:f.paidCheque?.value,paidCard:f.paidCard?.value,paidUpi:f.paidUpi?.value,paidUpiRef:f.paidUpiRef?.value,
      metalDelivered:f.metalDelivered?.value,metalDeliveredMetal:f.metalDeliveredMetal?.value,
      paidAmount:f.paidAmount?.value
    });
    const taxPayments=rpReadTaxPayments(form,t);
    return Object.assign(base,t,{
      taxPayments,
      ...Object.fromEntries(['paidCashAccount','paidBankAccount','paidCardAccount','paidUpiAccount','paidChequeAccount','paidCardType','paidCardRef','paidCardProvider','paidChequeRef'].map(key=>[key,String(f[key]?.value||'').trim()])),
      items:t.rows,metal:t.rows[0]?.metal||'Gold',roundMode:f.roundMode?.value||'none',manualRound:n(f.manualRound?.value),
      taxPaidAmount:taxPayments.length?rbRound(taxPayments.reduce((sum,row)=>sum+row.amount,0)):n(f.taxPaidAmount?.value),taxPaidReference:f.taxPaidReference?.value?.trim()||'',taxPaidRemarks:f.taxPaidRemarks?.value?.trim()||'',
      paidMethod:t.paidBank>0?'Bank':t.paidUpi>0?'UPI':t.paidCard>0?'Card':t.paidCheque>0?'Cheque':'Cash'
    });
  }

  if(kind==='purchase-return'&&f.returnMode?.value==='direct')return rpReadDirectReturn(form,base);
  if(['purchase-return','old-return'].includes(kind)){
    const sourceId=f.sourceId.value,sourceItemId=f.sourceItemId.value,limit=rpReturnLimit(sourceId,sourceItemId,id),quantity=n(f.returnQuantity.value),ratio=limit?.originalQuantity>0?quantity/limit.originalQuantity:0,weight=limit?.byQty?0:quantity,pure=limit?.item?n(limit.item.payablePure)*ratio:0;
    const first=Object.assign({},base,{sourceId,sourceItemId,returnQuantity:limit?.byQty?quantity:0,returnWeight:weight,creditAmount:rbRound(n(f.creditAmount.value)),refundReceived:rbRound(n(f.refundReceived.value)),refundMethod:f.refundMethod?.value||'Cash',refundAccount:f.refundAccount?.value||'',goldCredit:limit?.source.basis==='metal'&&limit.item.metal==='Gold'?rbGrams(pure):0,silverCredit:limit?.source.basis==='metal'&&limit.item.metal==='Silver'?rbGrams(pure):0,product:limit?.item.product||'',reason:f.reason.value.trim(),basis:limit?.source.basis||'amount'});
    if(kind==='purchase-return'){
      first.returnTagCodes=rpParseReturnTagCodes(f.returnTags?.value);
      first.partialTagReturn=rpReadPartialTag(form.querySelector?.('#rpFirstPartialTag'));
    }
    const extra=[...form.querySelectorAll('[data-extra-return]')];
    const returnRoundMode=f.returnRoundMode?.value||'none';
    if([f.returnCgst,f.returnSgst,f.returnIgst].some(field=>field?.value!==undefined&&field.value!=='')){
      first.returnTax={cgst:n(f.returnCgst.value),sgst:n(f.returnSgst.value),igst:n(f.returnIgst.value)};
    }
    if(!extra.length&&returnRoundMode==='none')return first;
    const lines=[{sourceItemId,returnQuantity:first.returnQuantity,returnWeight:first.returnWeight,creditAmount:first.creditAmount,goldCredit:first.goldCredit,silverCredit:first.silverCredit,product:first.product,returnTagCodes:first.returnTagCodes||[],partialTagReturn:first.partialTagReturn}];
    for(const row of extra){
      const itemId=row.querySelector('[data-return-item]').value;
      const qty=n(row.querySelector('[data-return-qty]').value);
      const itemLimit=rpReturnLimit(sourceId,itemId,id);
      const ratio=itemLimit?.originalQuantity>0?qty/itemLimit.originalQuantity:0;
      const pure=itemLimit?.source.basis==='metal'?rbGrams(n(itemLimit.item.payablePure)*ratio):0;
      lines.push({sourceItemId:itemId,returnTagCodes:rpParseReturnTagCodes(row.querySelector('[data-return-tags]')?.value),partialTagReturn:rpReadPartialTag(row.querySelector('[data-partial-tag-fields]')),product:itemLimit?.item.product||'',returnQuantity:itemLimit?.byQty?qty:0,returnWeight:itemLimit?.byQty?0:qty,creditAmount:rbRound(n(itemLimit?.originalAmount)*ratio),goldCredit:itemLimit?.item.metal==='Gold'?pure:0,silverCredit:itemLimit?.item.metal==='Silver'?pure:0});
    }
    const sum=key=>lines.reduce((total,line)=>total+n(line[key]),0);
    const baseCredit=rbRound(sum('creditAmount'));
    const returnManualRound=n(f.returnManualRound?.value);
    const returnRoundOff=rpReturnRoundOff(baseCredit,returnRoundMode,returnManualRound);
    const last=lines[lines.length-1];
    last.creditAmount=rbRound(last.creditAmount+returnRoundOff);
    return {...first,returnRoundMode,returnManualRound,returnRoundOff,returnBaseFirstCredit:first.creditAmount,returnLines:lines,product:lines.map(line=>line.product).join(' + '),creditAmount:rbRound(sum('creditAmount')),goldCredit:rbGrams(sum('goldCredit')),silverCredit:rbGrams(sum('silverCredit')),returnWeight:rbGrams(sum('returnWeight')),returnQuantity:sum('returnQuantity')};
  }

  if(kind==='payment'){
    const paymentMode=f.paymentMode.value,direction=f.direction.value,collections=paymentMode==='metal'?[]:rpReadPaymentRows(form),paidAmount=rbRound(collections.reduce((s,x)=>s+x.amount,0)),discount=paymentMode==='money'?rbRound(n(f.paymentDiscount.value)+collections.reduce((sum,row)=>sum+row.discount,0)):0,paymentMetal=f.paymentMetal.value,paymentWeight=n(f.paymentWeight.value),paymentLess=n(f.paymentLess.value),paymentPurity=n(f.paymentPurity.value),paymentRate=n(f.paymentRate.value),pureWeight=paymentMode==='metal'?rbGrams((paymentWeight-paymentLess)*paymentPurity/100):paymentMode==='cutoff'&&paymentRate>0?rbGrams(paidAmount/paymentRate):0,allocation=paymentMode==='cutoff'?'metal':f.allocation.value,amountCredit=paymentMode==='money'?rbRound(paidAmount+discount):allocation==='amount'?rbRound(pureWeight*paymentRate):0;
    if(paymentMode==='apply-advance')return Object.assign(base,{
      paymentMode,direction,advanceSourceId:f.advanceSourceId.value,advanceBillId:f.advanceBillId.value,advanceAmount:rbRound(n(f.advanceAmount.value)),
      collections:[],paidAmount:0,paymentDiscount:0,amountCredit:0,goldCredit:0,silverCredit:0,pureWeight:0
    });
    base.paymentPurpose=f.paymentPurpose?.value==='advance'?'advance':'balance';
    base.paymentNetWeight=rbGrams(Math.max(0,paymentWeight-paymentLess));
    if(paymentMode==='mixed'){
      const mixedCutoffAmount=n(f.mixedCutoffAmount.value);
      const mixedCutoffMethod=f.mixedCutoffMethod.value;
      const mixedCutoffReference=f.mixedCutoffReference.value.trim();
      const mixedCutoffAccount=f.mixedCutoffAccount?.value||'';
      const mixedMetalProduct=f.mixedMetalProduct.value.trim();
      const discount=rbRound(n(f.paymentDiscount.value)+collections.reduce((sum,row)=>sum+row.discount,0));
      const metalPure=rbGrams((paymentWeight-paymentLess)*paymentPurity/100);
      const cutoffPure=paymentRate>0?rbGrams(mixedCutoffAmount/paymentRate):0;
      const gramCredit=rbGrams(cutoffPure+(allocation==='metal'?metalPure:0));
      const amountCredit=rbRound(paidAmount+discount+(allocation==='amount'?metalPure*paymentRate:0));
      if(mixedCutoffAmount>0)collections.push({method:mixedCutoffMethod,amount:mixedCutoffAmount,reference:mixedCutoffReference,accountId:mixedCutoffAccount});
      return Object.assign(base,{paymentMode,direction,collections,paidAmount:rbRound(paidAmount+mixedCutoffAmount),paymentDiscount:discount,paymentMetal,paymentWeight,paymentLess,paymentPurity,paymentRate,pureWeight:rbGrams(metalPure+cutoffPure),metalPure,cutoffPure,allocation,amountCredit,mixedCutoffAmount,mixedCutoffMethod,mixedCutoffReference,mixedCutoffAccount,mixedMetalProduct,goldCredit:paymentMetal==='Gold'?gramCredit:0,silverCredit:paymentMetal==='Silver'?gramCredit:0});
    }
    return Object.assign(base,{paymentMode,direction,collections,paidAmount,paymentDiscount:discount,paymentMetal,paymentWeight,paymentLess,paymentPurity,paymentRate,pureWeight,allocation,amountCredit,goldCredit:allocation==='metal'&&paymentMode!=='money'&&paymentMetal==='Gold'?pureWeight:0,silverCredit:allocation==='metal'&&paymentMode!=='money'&&paymentMetal==='Silver'?pureWeight:0});
  }

  const available=rpStockSources(id),sources=[...form.querySelectorAll('[data-rp-source]')].map(e=>{const stock=available.find(x=>x.id===e.dataset.rpSource),weight=n(e.value);return {sourceId:e.dataset.rpSource,weight,expectedPure:stock?.weight>0?stock.pure*weight/stock.weight:0,amount:stock?.weight>0?stock.amount*weight/stock.weight:0,metal:stock?.metal||''};}).filter(x=>x.weight),t=rpConversionCalc(sources,{stoneWeight:f.stoneWeight.value,meltedWeight:f.meltedWeight.value,outputWeight:f.outputWeight.value,outputPurity:f.outputPurity.value});
  return Object.assign(base,t,{sources,metal:sources[0]?.metal||'Gold',labourCharge:n(f.labourCharge.value),paidAmount:n(f.paidAmount.value),paidMethod:f.paidMethod?.value||'Cash',paidAccount:f.paidAccount?.value||''});
}

function rpDependencies(id){
  return rpDocs().some(x=>x.sourceId===id||((x.kind||x.type)==='retail-lot'&&x.purchaseId===id)||x.oldJewelPurchaseId===id||(x.sources||[]).some(s=>s.sourceId===id))||rbCustomerSales().some(x=>(x.oldGoldItems||[]).some(p=>p.purchaseDocId===id));
}
function rpFinancialSignature(d){
  return JSON.stringify(['kind','supplierId','items','basis','discount','otherCharges','extraCharges','taxGroups','gstEnabled','gstRate','taxTreatment','roundMode','totalAmount','amountDebit','goldDebit','silverDebit','paidAmount','tdsTcsMode','tdsAmount','tcsAmount','paidCash','paidBank','paidCard','paidUpi','paidCheque','metalDelivered'].map(k=>d[k]));
}

function rpLinkedBill(key,exclude){
  return rpDocs('purchase').find(d=>d.id!==exclude && d.items?.some(x=>x.orderReceiptKey===key));
}
window.rpFromOrder=function(order,supplier){
  const rows=rcoPurchaseReceipts().filter(x=>x.orderId===order && x.supplierId===supplier);
  if(!rows.length)return;
  const available=rows.filter(x=>!rpLinkedBill(x.key));
  if(!available.length)return rpEditDocument(rpLinkedBill(rows[0].key).id);
  if(!rbCanLeave())return;
  rpSection='Purchase';rpEdit='';edit=null;page='Purchase';render();
  const f=document.getElementById('rpDocumentForm');
  f.elements.supplierId.value=supplier;
  rpImportReceipts(f,available);
};
window.rpFromOrderDirect=function(orderId){
  const o=(db.retailDocuments||[]).find(d=>d&&(d.kind==='retail-order'||d.type==='retail-order')&&d.id===orderId);
  if(!o||!Array.isArray(o.items)||!o.items.length)return say('Order has no items to purchase.');
  const rows=o.items.map((it,i)=>({...it,orderId:o.id,orderNo:o.orderNo,key:o.id+'/'+(it.lineKey||'legacy-'+i)}));
  const existingLinked=rows.map(x=>rpLinkedBill(x.key)).find(Boolean);
  if(existingLinked)return rpEditDocument(existingLinked.id);
  if(!rbCanLeave())return;
  rpSection='Purchase';rpEdit='';edit=null;page='Purchase';render();
  const f=document.getElementById('rpDocumentForm');
  if(!f)return;
  const supId=(o.items.find(it=>it.supplierId)?.supplierId)||'';
  if(supId && f.elements.supplierId) f.elements.supplierId.value=supId;
  rpImportReceipts(f,rows);
  if(!supId && f.elements.supplierId) f.elements.supplierId.focus();
  say('Loaded Order '+o.orderNo+' into Purchase. Select supplier, enter actual received weights & HUID, then Save.');
};
window.rpPickOrders=function(f){
  const supplier=f.elements.supplierId.value;
  if(!supplier)return say('Select a supplier first.');
  const rows=rcoPurchaseReceipts().filter(x=>x.supplierId===supplier && !rpLinkedBill(x.key) && !Array.from(f.querySelectorAll('.rp-item')).some(el=>el.dataset.receipt===x.key));
  f.querySelector('#rpOrderChoices').innerHTML=rows.length?rows.map(x=>'<label><input type="checkbox" name="orderChoice" value="'+esc(x.key)+'"> '+esc(x.orderNo+' · '+x.product+' · '+(x.receivedWeight??x.grossWt)+' g')+'</label>').join(' ')+' <button type="button" onclick="rpAddOrders(this.form)">Add selected</button>':'No unbilled receipts for this supplier.';
};
window.rpAddOrders=function(f){
  const keys=new Set(Array.from(f.querySelectorAll('[name="orderChoice"]:checked'),el=>el.value));
  rpImportReceipts(f,rcoPurchaseReceipts().filter(x=>keys.has(x.key)&&x.supplierId===f.elements.supplierId.value));
};
function rpImportReceipts(f,rows){
  if(!rows.length)return;
  const table=f.querySelector('#rpItemsTable');
  const first=table.querySelector('.rp-item');
  if(table.querySelectorAll('.rp-item').length===1 && !first.querySelector('[data-rp-item="product"]').value && !Number(first.querySelector('[data-rp-item="grossWeight"]').value))first.remove();
  for(const x of rows){
    const remarks=[x.orderNo,x.supplierChallan].filter(Boolean).join(' / ');
    const metal=x.ornament==='Silver'?'Silver':'Gold';
    const item={orderReceiptKey:x.key,product:x.product,pieces:x.qty,metal,grossWeight:x.receivedWeight??x.grossWt,lessWeight:x.lessWt,stoneWeight:x.stoneWt,huid:x.huid,remarks,sellWastage:x.sellWastagePct||x.wst||'',sellVaMode:x.sellVaMode||'percent',sellMaking:x.sellMakingAmt||x.mc||'',sellMcMode:x.sellMcMode||'fixed',sellStoneWt:x.sellStoneWt??'',sellStone:x.sellStoneAmt||x.stoneAmt||'',sellDiaRate:x.sellDiaRate||'',sellOther:x.sellOtherAmt||x.otherAmt||'',sellRate:x.sellRate||'',rate:metal==='Silver'?db.rates.silver:db.rates.gold24,purity:metal==='Gold'&&/^[0-9.]+K$/i.test(x.skin)?Math.round(parseFloat(x.skin)/24*10000)/100:100};
    table.querySelector('tfoot').insertAdjacentHTML('beforebegin',rpItemMarkup(item,table.querySelectorAll('.rp-item').length,'purchase'));
  }
  if(!f.elements.reference.value)f.elements.reference.value=[...new Set(rows.map(x=>x.orderNo))].join(', ');
  f.querySelector('#rpOrderChoices').replaceChildren();rpRecalc(f);
}
function rpValidate(d){
  const refundError=rpPaymentAccountError(d.refundMethod||'Cash',d.refundAccount);if(refundError)return refundError;
  for(const [method,key] of [['Cash','Cash'],['Bank','Bank'],['Card','Card'],['UPI','Upi'],['Cheque','Cheque']]){
    if(n(d['paid'+key])<0)return 'Payment amounts cannot be negative.';
    const error=rpPaymentAccountError(method,d['paid'+key+'Account']);if(error)return error;
  }
  for(const row of d.collections||[]){const error=rpPaymentAccountError(row.method,row.accountId);if(error)return error;}

  if(d.kind==='purchase'){
    const linked=(d.items||[]).filter(x=>x.orderReceiptKey);
    if(linked.length){
      const allOrderKeys=new Set((db.retailDocuments||[]).filter(o=>o&&(o.kind==='retail-order'||o.type==='retail-order')&&o.status!=='Cancel').flatMap(o=>(o.items||[]).map((it,i)=>o.id+'/'+(it.lineKey||'legacy-'+i))));
      const seen=new Set();
      for(const row of linked){
        const key=row.orderReceiptKey;
        if(seen.has(key)||rpLinkedBill(key,d.id))return 'This order item already has a purchase bill.';
        if(!allOrderKeys.has(key))return 'Verify the linked order item.';
        seen.add(key);
      }
    }
  }
  if(d.kind!=='conversion'&&!rpSupplier(d.supplierId))return 'Select or add a supplier / seller first.';
  if(d.supplierId&&!rpSupplier(d.supplierId))return 'Select a valid supplier.';
  if(!d.when||Number.isNaN(Date.parse(d.when)))return 'Enter the document date and time.';
  if([...rpDocs(d.kind),...rpCancelledVouchers(d.kind)].some(x=>x.id!==d.id&&x.documentNo.toLowerCase()===d.documentNo.toLowerCase()))return 'This document number is already in use.';
  const old=rpDocs().find(x=>x.id===d.id);
  if(old?.partialTagReturns?.length)return 'Cancel this partial-tag return before replacing it.';
  if(old){
    const used=rpAdvanceUsed(old);
    if(used>0 && (d.supplierId!==old.supplierId || d.paymentPurpose!=='advance' || d.direction!=='paid' || !['money','mixed'].includes(d.paymentMode) || rbRound(n(d.paidAmount)-n(d.mixedCutoffAmount))<used)){
      return 'Adjust linked allocations before changing this supplier advance.';
    }
    if(['purchase','old-purchase','bill-entry'].includes(old.kind)){
      const applied=rpBillCashApplied(old);
      if(applied>0 && (d.supplierId!==old.supplierId || rbRound(n(d.amountDebit)-n(d.paidAmount)-rpBillReturnCredit(old))<applied)){
        return 'Adjust linked payments before reducing this bill below the applied amount.';
      }
    }
  }
  if(old&&rpDependencies(d.id)&&['purchase','old-purchase','bill-entry'].includes(d.kind)&&rpFinancialSignature(old)!==rpFinancialSignature(d))return 'This purchase is linked to a stock lot, return, exchange or conversion. Its financial fields are locked; reference and notes can still be corrected.';
  if(['purchase','old-purchase','bill-entry'].includes(d.kind)){
    if(['Add','Sub'].includes(d.roundMode)&&(d.manualRound<=0||d.manualRound>.99))return 'Enter a manual round-off amount between ₹0.01 and ₹0.99.';
    if(!d.items.length)return 'Add at least one purchase item.';
    for(let i=0;i<d.items.length;i++){
      const x=d.items[i];
      if(!x.product)return 'Enter the product in item '+(i+1)+'.';
      if(d.kind==='bill-entry'){
        if(x.quantity<=0||x.rate<0||x.discount<0||x.discount>x.base||x.gstRate<0||x.gstRate>100)return 'Check quantity, rate, discount and GST in item '+(i+1)+'.';
      }else if(x.grossWeight<=0||x.lessWeight<0||x.stoneWeight<0||x.diamondLessWeight<0||x.netWeight<=0||x.valueAddedWeight<0||x.purity<1||x.purity>100||x.wastage<0||(d.basis==='metal'?x.rate<0:x.rate<=0)||x.makingRate<0||x.otherAmount<0||x.diamondAmount<0||x.itemDiscount<0||x.subtotal<0||n(x.gstRate)>100||!Number.isInteger(x.pieces)||x.pieces<0)return 'Check weight, touch purity, pieces and charges in item '+(i+1)+'.';
    }
    if(d.kind==='old-purchase'&&new Set(d.items.map(x=>x.metal)).size>1)return 'Record Gold and Silver old purchases separately so source weights stay distinct.';
    if((d.taxPayments||[]).some(row=>!row.group||!['TCS','TDS'].includes(row.type)||row.rate<0||row.rate>100||row.manualAmount<0||row.amount<=0))return 'Complete a tax group and a positive amount or rate for each tax payment.';
    if(d.extraCharges.some(x=>x.amount<0||x.gstRate<0||x.gstRate>100)||d.taxGroups.some(x=>x.rate<0||x.rate>100||x.manualAmount<0)||d.taxPaidAmount<0)return 'Check other charges, tax groups and tax payment amounts.';
    if(d.discount<0||d.discount>d.subtotal||d.otherCharges<0||d.gstEnabled&&(d.gstRate<=0||d.gstRate>100)||d.amountDebit<-.001||d.paidAmount<0||d.paidAmount>Math.max(0,d.amountDebit)+.001)return 'Check discount, charges, GST and amount paid. In metal settlement, discount applies to cash charges only.';
    return '';
  }
  if(['purchase-return','old-return'].includes(d.kind)){
    if(['Add','Sub'].includes(d.returnRoundMode)&&(d.returnManualRound<=0||d.returnManualRound>.99))return 'Enter a manual round-off amount between ₹0.01 and ₹0.99.';
    const taxError=rpReturnTaxError(d.returnTax,d.creditAmount);
    if(taxError)return taxError;
    if(d.kind==='purchase-return'&&d.returnMode==='direct'){
      if(!d.directReturnItems.length||d.directReturnItems.some(item=>!item.product||!['Gold','Silver','Other'].includes(item.metal)
        ||item.quantity<=0||item.gross<0||item.less<0||item.less>0&&item.less>=item.gross||item.rate<0||item.making<0||item.amount<=0)){
        return 'Check the direct return product, quantity, weights, rate and amount.';
      }
      if(d.creditAmount<=0||d.refundReceived<0||d.refundReceived>d.creditAmount)return 'Refund cannot exceed the direct return credit.';
      return '';
    }
    const tagError=rpCheckReturnTags(d);
    if(tagError)return tagError;
    if(d.kind==='purchase-return'&&d.returnLines?.length){
      const seen=new Set();
      for(const line of d.returnLines){
        if(seen.has(line.sourceItemId))return 'Select each original item only once.';
        seen.add(line.sourceItemId);
        const error=rpValidate({...d,...line,returnLines:null,returnTax:null,returnTagCodes:[],returnTagIds:[],partialTagReturn:null,partialTagReturns:[],refundReceived:0});
        if(error)return error;
      }
      return d.refundReceived<0||d.refundReceived>d.creditAmount+.01?'Refund cannot exceed the return credit.':'';
    }
    const limit=rpReturnLimit(d.sourceId,d.sourceItemId,d.id),quantity=d.returnQuantity||d.returnWeight;
    const sourceKinds=d.kind==='old-return'?['old-purchase']:['purchase','bill-entry'];
    if(!limit||limit.source.supplierId!==d.supplierId||!sourceKinds.includes(limit.source.kind))return 'Choose a matching original purchase and item for this supplier.';
    if(quantity<=0||quantity>limit.available+.0001||d.creditAmount<0||d.creditAmount>limit.availableAmount+.01||d.creditAmount>rbRound(limit.originalAmount*quantity/limit.originalQuantity)+.01||d.refundReceived<0)return 'Return quantity or credit exceeds the remaining original purchase.';
    if(d.kind==='old-return'){
      const stock=rpStockSources().find(x=>x.id===d.sourceId),available=n(stock?.available)+(old?.sourceId===d.sourceId?n(old.returnWeight):0);
      const exchangeApplied=rpOldApplied(d.sourceId);
      if(exchangeApplied>0){
        const credited=rpDocs('old-return').filter(row=>row.sourceId===d.sourceId&&row.id!==d.id).reduce((sum,row)=>sum+n(row.creditAmount),0);
        const remaining=rbRound(Math.max(0,n(limit.source.amountDebit)-exchangeApplied-credited));
        if(d.creditAmount>remaining+.001)return 'Part of the original purchase was already used as a sales exchange. Return credit cannot exceed the unapplied amount.';
      }
      if(d.returnWeight>available+.0001)return 'Some of this old jewellery has already been converted. Return only unconverted weight.';
    }
    if(d.refundReceived>d.creditAmount+.01)return 'Refund received cannot exceed this return’s rupee credit.';
    return '';
  }
  if(d.kind==='payment'){
    if(d.direction==='paid'&&rpDocs('old-purchase',d.supplierId).some(x=>rpOldApplied(x.id)>0)&&d.amountCredit>Math.max(0,rpSupplierBalance(d.supplierId,d.id).amount)+.01)return 'This payment exceeds supplier payable after existing old-gold exchange credits. Review the supplier ledger.';
    if(d.paymentMode==='apply-advance'){
      const {advance,bill,max}=rpAdvanceLimits(d);
      if(!advance||!bill||d.direction!=='paid'||d.advanceAmount<=0)return 'Select a supplier advance, a bill and a positive amount.';
      if(d.advanceAmount>max)return 'Advance allocation exceeds the remaining advance or bill balance. Maximum: '+rateMoney(max)+'.';
      return '';
    }
    if(!['money','metal','cutoff','mixed'].includes(d.paymentMode)||!['paid','refund'].includes(d.direction))return 'Choose a valid payment type and direction.';
    if(d.collections.some(x=>x.amount<0||n(x.discount)<0||!RB_METHODS.includes(x.method)||x.billId&&!rpDocs('',d.supplierId).some(b=>b.id===x.billId&&['purchase','bill-entry','old-purchase'].includes(b.kind))))return 'Check payment amounts and methods.';
    if(d.paymentMode==='mixed'){
      if(d.mixedCutoffAmount<0||d.mixedCutoffAmount>0&&d.paymentRate<=0)return 'Check cutoff amount and agreed rate.';
      if(d.paymentWeight<0||d.paymentLess<0||d.paymentLess>0&&d.paymentLess>=d.paymentWeight||d.paymentWeight>0&&(d.paymentPurity<1||d.paymentPurity>100||d.allocation==='amount'&&d.paymentRate<=0))return 'Check metal weight, purity and agreed rate.';
      if(d.paymentDiscount<0||d.paymentDiscount>Math.max(0,rpSupplierBalance(d.supplierId,d.id).amount)+.001)return 'Check the negotiated discount.';
      if(d.amountCredit<=0&&d.goldCredit<=0&&d.silverCredit<=0)return 'Enter a positive settlement.';
    }else if(d.paymentMode==='money'){
      if(d.paidAmount+d.paymentDiscount<=0||d.paymentDiscount<0)return 'Enter a payment or negotiated discount.';
      const balance=rpSupplierBalance(d.supplierId,d.id);
      if(d.paymentDiscount>Math.max(0,balance.amount)+.001)return 'The negotiated discount exceeds the supplier’s amount payable.';
    }else if(d.paymentMode==='metal'){
      if(d.paymentWeight<=0||d.paymentLess<0||d.paymentWeight-d.paymentLess<=0||d.paymentPurity<1||d.paymentPurity>100||d.allocation==='amount'&&d.paymentRate<=0)return 'Check metal weight, testing purity and agreed rate.';
    }else if(d.paidAmount<=0||d.paymentRate<=0)return 'Enter the cash payment and agreed pure-metal rate for cutoff.';
    return '';
  }
  const available=rpStockSources(d.id);
  if(!d.sources.length)return 'Select old metal source weight for this conversion.';
  if(new Set(d.sources.map(x=>x.metal)).size!==1)return 'Convert Gold and Silver in separate batches.';
  for(const x of d.sources){
    const stock=available.find(s=>s.id===x.sourceId);
    if(!stock||x.weight<=0||x.weight>stock.available+.0001)return 'A selected source weight is no longer available. Reopen this conversion.';
  }
  if(d.stoneWeight<0||d.net<=0||d.meltedWeight<=0||d.meltedWeight>d.net+.0001||d.outputWeight<=0||d.outputWeight>d.meltedWeight+.0001||d.outputPurity<1||d.outputPurity>100||d.labourCharge<0||d.paidAmount<0||d.paidAmount>d.labourCharge+.001)return 'Check source, stone, melted/output weights, testing purity and refining charges.';
  return '';
}

window.rpRecalc=function(form){
  if(!form)return;
  const d=rpReadDocument(form),kind=d.kind,computed=form.querySelector('#rpComputed'),row=(label,value)=>'<div class="rb-total-row"><span>'+label+'</span><b>'+value+'</b></div>';
  let html='',balance='';
  form.querySelectorAll('[data-rp-tax-paid-out]').forEach((output,i)=>{output.textContent=rateMoney(d.taxPayments?.[i]?.amount||0)});

  form.querySelectorAll('[data-rp-payment]').forEach(e=>{
    const visible=e.dataset.rpPayment.split(',').includes(form.elements.paymentMode?.value);
    (e.matches('input')?e.closest('label'):e).classList.toggle('hidden',!visible);
  });

  if(['purchase','old-purchase','bill-entry'].includes(kind)){
    form.querySelectorAll('.rp-item').forEach((node,i)=>{
      for(const key of ['netWeight','pureWeight','payablePure','subtotal','lineTax','lineTotal']){
        const e=node.querySelector('[data-rp-out="'+key+'"]');
        if(e)e.textContent=['subtotal','lineTax','lineTotal'].includes(key)?rateMoney(d.items[i][key]):fmt(d.items[i][key]);
      }
      const stHint=node.querySelector('[data-rp-out="stoneLessHint"]');
      if(stHint){
        const showStCol=kind==='purchase'&&rpGetVisibleCols().stoneWeight;
        const stTot=rbGrams(n(d.items[i].stoneWeight)+n(d.items[i].diamondLessWeight));
        stHint.textContent=(!showStCol&&stTot>0)?('+ Stn/Dia '+fmt(stTot)+'g'):'';
      }
    });
    const sumPlainLess=rbGrams(d.items.reduce((sum,item)=>sum+n(item.lessWeight),0));
    const sumStoneLess=rbGrams(d.items.reduce((sum,item)=>sum+n(item.stoneWeight),0));
    const sumDiaLess=rbGrams(d.items.reduce((sum,item)=>sum+n(item.diamondLessWeight),0));
    const sumAllLess=rbGrams(sumPlainLess+sumStoneLess+sumDiaLess);
    const lessParts=[];
    if(sumPlainLess>0)lessParts.push('Less '+fmt(sumPlainLess)+'g');
    if(sumStoneLess>0)lessParts.push('Stone '+fmt(sumStoneLess)+'g');
    if(sumDiaLess>0)lessParts.push('Dia '+fmt(sumDiaLess)+'g');
    const lessDetailStr=lessParts.length?(' ('+lessParts.join(' + ')+')'):'';
    const hasStoneCol=kind==='purchase'&&rpGetVisibleCols().stoneWeight;
    const totals={rpTotalPieces:String(d.pieces),rpTotalGross:fmt(d.grossWeight),rpTotalLess:fmt(hasStoneCol?sumPlainLess:sumAllLess),rpTotalStoneWt:fmt(sumStoneLess),rpTotalDiaWt:fmt(sumDiaLess),rpTotalNet:fmt(d.netWeight),rpTotalPure:fmt(d.items.reduce((sum,item)=>sum+n(item.pureWeight),0)),rpTotalPayable:fmt(d.items.reduce((sum,item)=>sum+n(item.payablePure),0)),rpTotalStone:rateMoney(d.items.reduce((sum,item)=>sum+n(item.stoneAmount),0)),rpTotalOther:rateMoney(d.items.reduce((sum,item)=>sum+n(item.otherAmount),0)),rpItemsValue:rateMoney(d.subtotal),rpItemsTax:rateMoney(d.items.reduce((sum,item)=>sum+n(item.lineTax),0)),rpItemsTotal:rateMoney(d.items.reduce((sum,item)=>sum+n(item.lineTotal),0))};
    for(const [id,value] of Object.entries(totals)){const out=form.querySelector('#'+id);if(out)out.textContent=value;}

    html=row('Gross jewellery weight',fmt(d.grossWeight)+' g')
      +row('Total less / stone weight','− '+fmt(sumAllLess)+' g'+lessDetailStr)
      +row('Net jewellery weight',fmt(d.netWeight)+' g')
      +row('Gold payable pure',fmt(d.goldPure)+' g')
      +row('Silver payable pure',fmt(d.silverPure)+' g')
      +row('Before bill discount',rateMoney(d.subtotal))
      +row('Discount',rateMoney(d.discount))
      +row('Other charges · including Hallmark / Labour',rateMoney(d.otherCharges))
      +row('GST',rateMoney(d.gstAmount));
    if(d.gstEnabled&&['purchase','bill-entry'].includes(kind))html+=d.taxRegion==='Interstate · IGST'?row('IGST',rateMoney(d.gstAmount)):row('CGST / SGST',rateMoney(d.gstAmount/2)+' each');
    if(d.tdsAmount>0) html+=row('TDS deduction','− '+rateMoney(d.tdsAmount));
    if(d.tcsAmount>0) html+=row('TCS addition','+ '+rateMoney(d.tcsAmount));
    if(d.taxPaidAmount>0)html+=row('TCS / TDS paid separately',rateMoney(d.taxPaidAmount));
    html+=row('Round off',rateMoney(d.roundOff))
      +row('Document value',rateMoney(d.totalAmount))
      +row('Amount due',rateMoney(d.amountDebit))
      +row('Paid now',rateMoney(d.paidAmount));
    if(d.metalDelivered>0) html+=row('Pure metal delivered',fmt(d.metalDelivered)+' g '+d.metalDeliveredMetal);
    balance=rateMoney(d.balance)+(d.basis==='metal'?' + '+fmt(d.goldDebit)+' g Gold / '+fmt(d.silverDebit)+' g Silver':'');
  } else if(['purchase-return','old-return'].includes(kind)){
    const limit=rpReturnLimit(d.sourceId,d.sourceItemId,d.id),note=form.querySelector('#rpReturnLimit');
    if(note)note.textContent=d.returnMode==='direct'?'Direct return · no original bill':limit?'Available '+fmt(limit.available)+(limit.byQty?' '+(limit.item.uom||'units'):' net g')+' · Remaining credit '+rateMoney(limit.availableAmount):'Select the original purchase and item.';
    html=row('Return credit',rateMoney(d.creditAmount))+row('Gold credit',fmt(d.goldCredit)+' g')+row('Silver credit',fmt(d.silverCredit)+' g')+row('Refund received',rateMoney(d.refundReceived));
    if(kind==='purchase-return'){
      for(const [label,amount] of rpReturnSourceTaxRows(d))html+=row(label,amount);
      if(d.returnRoundMode&&d.returnRoundMode!=='none')html+=row('Voucher round-off',rateMoney(d.returnRoundOff));
      if(d.returnMode==='direct')for(const item of d.directReturnItems)html+=row(esc(item.product||'Item'),rateMoney(item.amount));
      for(const line of d.returnMode==='direct'?[]:rpPurchaseReturnBreakdown(d)){
        if(!line.product)continue;
        html+=row(esc(line.product)+' · Gross / Stone / Net',fmt(line.gross)+' / '+fmt(line.stone)+' / '+fmt(line.returnWeight)+' g');
        html+=row('Original rate / Making / GST',rateMoney(line.rate)+' / '+rateMoney(line.making)+' / '+line.gstRate+'%');
      }
    }
    balance=rateMoney(d.creditAmount-d.refundReceived);
  } else if(kind==='payment'){
    html=row('Cash / bank paid',rateMoney(d.paidAmount))+row('Negotiated discount',rateMoney(d.paymentDiscount))+row('Amount balance credit',rateMoney(d.amountCredit))+row('Gold balance credit',fmt(d.goldCredit)+' g')+row('Silver balance credit',fmt(d.silverCredit)+' g');
    if(['metal','mixed'].includes(d.paymentMode)&&d.paymentWeight>0){
      html+=row('Gross metal weight',fmt(d.paymentWeight)+' g')+row('Net metal weight',fmt(d.paymentNetWeight)+' g')+row('Pure metal delivered',fmt(d.metalPure??d.pureWeight)+' g');
    }
    if(d.paymentMode==='cutoff'||d.mixedCutoffAmount>0){
      html+=row('Cutoff cash paid',rateMoney(d.mixedCutoffAmount??d.paidAmount))+row('Cutoff pure weight',fmt(d.cutoffPure??d.pureWeight)+' g');
    }
    if(d.supplierId){
      const current=rpSupplierBalance(d.supplierId,form.elements.id.value);
      const delta=rpDelta(d);
      html+=row('Supplier rupee balance after this entry',rateMoney(rbRound(current.amount+delta.amount)));
      html+=row('Supplier gold balance after this entry',fmt(rbGrams(current.gold+delta.gold))+' g');
      html+=row('Supplier silver balance after this entry',fmt(rbGrams(current.silver+delta.silver))+' g');
    }
    if(d.paymentMode==='apply-advance'){
      const {available,due,max}=rpAdvanceLimits(d);
      const note=form.querySelector('#rpAdvanceLimit'),button=form.querySelector('#rpUseAdvance');
      if(note)note.textContent='Available advance '+rateMoney(available)+' · Bill due '+rateMoney(due);
      if(button)button.disabled=max<=0;
      form.elements.advanceAmount.max=max.toFixed(2);
      html+=row('Cash advance allocated',rateMoney(d.advanceAmount));
    }
    balance=d.paymentMode==='apply-advance'?rateMoney(d.advanceAmount):d.paymentMode==='mixed'?rateMoney(d.amountCredit)+' + '+fmt(d.goldCredit+d.silverCredit)+' g '+d.paymentMetal:d.paymentMode==='money'?rateMoney(d.amountCredit):fmt(d.pureWeight)+' pure g';
  } else {
    html=row('Old metal used',fmt(d.weight)+' g')+row('Stone / impurity',fmt(d.stoneWeight)+' g')+row('Melted weight',fmt(d.meltedWeight)+' g')+row('Melting loss',fmt(d.meltingLoss)+' g')+row('Expected tested pure',fmt(d.expectedPure)+' g')+row('Pure recovered',fmt(d.pureReceived)+' g')+row('Pure variance ±',fmt(d.pureVariance)+' g')+row('Refining charge',rateMoney(d.labourCharge));
    balance=fmt(d.pureReceived)+' pure g';
  }

  computed.innerHTML=html;
  form.querySelector('#rpBalanceLabel').textContent=kind==='conversion'?'Recovered pure metal':kind==='payment'?'Settlement recorded':kind.includes('return')?'Return credit remaining':'Document balance';
  form.querySelector('#rpBalanceValue').textContent=balance;

  // Update Supplier Dual Balance Tracker
  const supplierBefore=form.querySelector('#rpSupplierBefore');
  if(supplierBefore){
    if(d.supplierId){
      const before=rpSupplierBalance(d.supplierId,d.id,d.when);
      supplierBefore.textContent='Balance before this entry · '+rateMoney(before.amount)+' · Gold '+fmt(before.gold)+' g · Silver '+fmt(before.silver)+' g';
    }else supplierBefore.textContent='Select a supplier to see the balance at the document date.';
  }
  const b=rpSupplierBalance(d.supplierId,d.id);
  const dualCash=form.querySelector('#rpDualCash');
  const dualCashBadge=form.querySelector('#rpDualCashBadge');
  const dualGold=form.querySelector('#rpDualGold');
  const dualGoldBadge=form.querySelector('#rpDualGoldBadge');
  const dualSilver=form.querySelector('#rpDualSilver');
  const dualSilverBadge=form.querySelector('#rpDualSilverBadge');

  if(dualCash&&dualCashBadge){
    dualCash.textContent=rateMoney(Math.abs(b.amount));
    if(b.amount>0.01){
      dualCashBadge.textContent='Payable to Supplier';
      dualCashBadge.className='rp-card-badge is-payable';
    }else if(b.amount<-0.01){
      dualCashBadge.textContent='Supplier Credit (Advance)';
      dualCashBadge.className='rp-card-badge is-credit';
    }else{
      dualCashBadge.textContent='Clear / Settled';
      dualCashBadge.className='rp-card-badge is-clear';
    }
  }
  if(dualGold&&dualGoldBadge){
    dualGold.textContent=fmt(Math.abs(b.gold))+' g';
    if(b.gold>0.0001){
      dualGoldBadge.textContent='Payable '+fmt(b.gold)+' g';
      dualGoldBadge.className='rp-card-badge is-payable';
    }else if(b.gold<-0.0001){
      dualGoldBadge.textContent='Pure Credit '+fmt(Math.abs(b.gold))+' g';
      dualGoldBadge.className='rp-card-badge is-credit';
    }else{
      dualGoldBadge.textContent='Vault 0.000 g';
      dualGoldBadge.className='rp-card-badge is-clear';
    }
  }
  if(dualSilver&&dualSilverBadge){
    dualSilver.textContent=fmt(Math.abs(b.silver))+' g';
    if(b.silver>0.0001){
      dualSilverBadge.textContent='Payable '+fmt(b.silver)+' g';
      dualSilverBadge.className='rp-card-badge is-payable';
    }else if(b.silver<-0.0001){
      dualSilverBadge.textContent='Pure Credit '+fmt(Math.abs(b.silver))+' g';
      dualSilverBadge.className='rp-card-badge is-credit';
    }else{
      dualSilverBadge.textContent='Vault 0.000 g';
      dualSilverBadge.className='rp-card-badge is-clear';
    }
  }
};

window.rpSupplierChanged=function(form){
  if(form.elements.advanceSourceId){
    form.elements.advanceSourceId.innerHTML=rpAdvanceOptions(form.elements.supplierId.value);
    form.elements.advanceBillId.innerHTML=rpPaymentBillOptions(form.elements.supplierId.value);
  }
  form.querySelectorAll('[data-rp-bill-reference]').forEach(select=>{
    select.innerHTML=rpPaymentBillOptions(form.elements.supplierId.value);
  });
  if(form.elements.sourceId){
    form.elements.sourceId.innerHTML=rpSourcesOptions(form.dataset.kind,'',form.elements.supplierId.value);
    rpReturnItems(form);
  }
  rpRecalc(form);
};
window.rpReturnItems=function(form){
  const source=rpDocs().find(x=>x.id===form.elements.sourceId.value);
  form.elements.sourceItemId.innerHTML=source?(source.items||[]).map(x=>'<option value="'+x.id+'">'+esc(x.product)+'</option>').join(''):'<option value="">Select an original purchase</option>';
  form.querySelector('#rpExtraReturns')?.replaceChildren();
  form.elements.returnQuantity.value='';
  form.elements.creditAmount.value='';
  if(form.elements.returnTags)form.elements.returnTags.value='';
  form.querySelectorAll('#rpFirstPartialTag input').forEach(input=>input.value='');
  rpRecalc(form);
};
window.rpReturnCalc=function(form,fill=false){
  const limit=rpReturnLimit(form.elements.sourceId.value,form.elements.sourceItemId.value,form.elements.id.value);
  if(limit&&fill)form.elements.creditAmount.value=Math.min(limit.availableAmount,rbRound(limit.originalAmount*n(form.elements.returnQuantity.value)/limit.originalQuantity)).toFixed(2);
  rpRecalc(form);
};
window.rpSaveDocument=async function(event){
  event.preventDefault();
  const form=event.target;
  if(!form.reportValidity())return;
  const d=rpReadDocument(form),error=rpValidate(d);
  if(error)return say(error);
  if(form.elements.id.value&&!(await glModalConfirm('Save changes to this '+rpSection+' entry?')))return;
  const index=db.retailDocuments.findIndex(x=>x.id===d.id);
  const prevDoc=index>=0?JSON.parse(JSON.stringify(db.retailDocuments[index])):null;
  if(index<0)db.retailDocuments.push(d);
  else db.retailDocuments[index]=d;
  rpSyncReturnTags(d);
  // Sync actual received Purchase weights & HUID back to linked Customer Orders
  if(d.kind==='purchase'&&Array.isArray(d.items)){
    const orderDocs=(db.retailDocuments||[]).filter(x=>x&&(x.kind==='retail-order'||x.type==='retail-order'));
    d.items.forEach(pIt=>{
      if(!pIt?.orderReceiptKey)return;
      const parts=String(pIt.orderReceiptKey).split('/');
      const ordId=parts[0], lineKey=parts.slice(1).join('/');
      const ord=orderDocs.find(o=>o.id===ordId);
      if(!ord||!Array.isArray(ord.items))return;
      const oIt=ord.items.find((x,idx)=>(x.lineKey||('legacy-'+idx))===lineKey);
      if(!oIt)return;
      const grs=n(pIt.grossWeight), less=n(pIt.lessWeight), stn=n(pIt.stoneWeight), diaLess=n(pIt.diamondLessWeight);
      const totLess=Number((less+stn+diaLess).toFixed(3));
      const net=n(pIt.netWeight)||Math.max(0,Number((grs-totLess).toFixed(3)));
      const stnCost=Number((n(pIt.stoneAmount)+n(pIt.diamondAmount)).toFixed(2));
      const othCost=Number(n(pIt.otherAmount).toFixed(2));
      const mcCost=Number(n(pIt.makingTotal).toFixed(2));
      const vaCost=Number(n(pIt.wastage).toFixed(2));
      if(grs>0){ oIt.receivedWeight=grs; oIt.grossWt=grs; }
      if(n(pIt.pieces)>0) oIt.qty=n(pIt.pieces);
      oIt.lessWt=totLess; oIt.stoneWt=Number((stn+diaLess).toFixed(3)); oIt.netWt=net;
      // Option 5: Save Manager's explicit Customer Selling Prices & Selling Stone Wt separately (NEVER overwrite customer price with supplier cost!)
      if(n(pIt.sellWastage)>0) oIt.sellWastagePct=Number(n(pIt.sellWastage).toFixed(2));
      if(pIt.sellVaMode) oIt.sellVaMode=pIt.sellVaMode;
      if(n(pIt.sellMaking)>0) oIt.sellMakingAmt=Number(n(pIt.sellMaking).toFixed(2));
      if(pIt.sellMcMode) oIt.sellMcMode=pIt.sellMcMode;
      if(pIt.sellStoneWt!==''&&pIt.sellStoneWt!==undefined&&pIt.sellStoneWt!==null) oIt.sellStoneWt=Number(n(pIt.sellStoneWt).toFixed(3));
      const diaSellAmt=(n(pIt.diamondCarats)>0&&n(pIt.sellDiaRate)>0)?Number((n(pIt.diamondCarats)*n(pIt.sellDiaRate)).toFixed(2)):0;
      const finalSellStn=n(pIt.sellStone)>0?Number(n(pIt.sellStone).toFixed(2)):diaSellAmt;
      if(finalSellStn>0) oIt.sellStoneAmt=finalSellStn;
      if(n(pIt.sellDiaRate)>0) oIt.sellDiaRate=Number(n(pIt.sellDiaRate).toFixed(2));
      if(n(pIt.sellOther)>0) oIt.sellOtherAmt=Number(n(pIt.sellOther).toFixed(2));
      if(n(pIt.sellRate)>0) oIt.sellRate=Number(n(pIt.sellRate).toFixed(2));
      if(n(pIt.diamondCarats)>0) oIt.diamondCarats=Number(n(pIt.diamondCarats).toFixed(3));
      // Option 7: Store Supplier Purchase Cost silently for Estimation Below-Cost Loss Guardrail (never printed on customer bill)
      oIt.purchaseCostWastagePct=vaCost;
      oIt.purchaseCostMakingAmt=mcCost;
      oIt.purchaseCostStoneAmt=stnCost;
      oIt.purchaseCostOtherAmt=othCost;
      oIt.purchaseCostTotal=Number(n(pIt.subtotal).toFixed(2));
      if(pIt.huid) oIt.huid=pIt.huid;
      if(d.supplierId) oIt.supplierId=d.supplierId;
      oIt.purchased=true; oIt.purchaseDocNo=d.documentNo||''; oIt.purchaseId=d.id;
      oIt.status='Ready';
      ord.updatedAt=new Date().toISOString();
    });
  }
  rpEdit='';save();render();
  if(typeof window.glPushRecordChange==='function'){
    const supName=rpSupplier(d.supplierId)?.name||d.supplierName||'';
    const docWt=n(d.grossWeight||d.netWeight||d.totalWeight||(d.items||[]).reduce((s,i)=>s+n(i.grossWeight||i.weight),0));
    const oldWt=prevDoc?n(prevDoc.grossWeight||prevDoc.netWeight||prevDoc.totalWeight||(prevDoc.items||[]).reduce((s,i)=>s+n(i.grossWeight||i.weight),0)):null;
    const docAmt=n(d.totalAmount??d.amount??d.grandTotal??d.creditAmount);
    const oldAmt=prevDoc?n(prevDoc.totalAmount??prevDoc.amount??prevDoc.grandTotal??prevDoc.creditAmount):null;
    window.glPushRecordChange({module:'Purchase ('+(d.kind||rpSection)+')',action:prevDoc?'Edited':'Created',docNo:d.documentNo||d.reference||'',partyName:supName,partyLabel:'Supplier',oldAmt,newAmt:docAmt,oldWt,newWt:docWt,extra:(d.items?.length?(d.items.length+' item(s)'):''),route:'Purchase',undo:{collection:'retailDocuments',id:d.id,actionType:prevDoc?'restore':'remove',prevRecord:prevDoc}});
  }
  say(rpSection+' saved to the shop ledger.');
};

window.rpSuppliers=function(id=''){
  let old=document.getElementById('rpSupplierPanel');
  if(old)old.remove();
  const x=rpSupplier(id)||{},fields=rbInput('Supplier / seller name *','name',x.name||'','text','required maxlength="160"')+rbInput('Supplier No','supplierNo',x.supplierNo||'','text','maxlength="120"')+rbInput('Supplier Code','supplierCode',x.supplierCode||'','text','maxlength="120"')+rbInput('Hallmark License No','hallmarkLicense',x.hallmarkLicense||'','text','maxlength="120"')+rbInput('Ornaments Type','ornamentsType',x.ornamentsType||'','text','maxlength="120"')+rbInput('Business Type','businessType',x.businessType||'','text','maxlength="120"')+rbInput('Salutation','salutation',x.salutation??'','text')+rbInput('Print name','printName',x.printName??'','text')+rbInput('Contact person','contactPerson',x.contactPerson??'','text')+rbInput('Alternate phone','alternatePhone',x.alternatePhone??'','tel')+rbInput('WhatsApp','whatsapp',x.whatsapp??'','tel')+rbInput('Team','team',x.team??'','text')+rbInput('Date of birth','dateOfBirth',x.dateOfBirth??x.dob??'','date')+rbInput('Anniversary date','anniversary',x.anniversary??'','date')+rbInput('TCS / TDS','tcsTds',x.tcsTds??'','text')+rbInput('STD code','stdCode',x.stdCode??'','text')+rbInput('Landline','landline',x.landline??'','tel')+rbInput('GST registration type','gstRegistrationType',x.gstRegistrationType??x.gstRegType??'','text')+rbInput('PAN','pan',x.pan??'','text')+rbInput('Excel sheet reference','excelReference',x.excelReference??x.excelRef??'','text')+rbInput('WhatsApp group','whatsappGroup',x.whatsappGroup??'','text')+rbInput('Credit days','creditDays',x.creditDays??'','number','min="0" step="1"')+rbInput('Bank Name','bankName',x.bankName??'','text')+rbInput('Bank Account No','bankAccountNo',x.bankAccountNo??'','text')+rbInput('Bank IFSC','bankIfsc',x.bankIfsc??'','text')+rbInput('UPI ID','upiId',x.upiId??'','text')+rbInput('PIN code','pinCode',x.pinCode??'','text')+rbInput('District','district',x.district??'','text')+rbInput('State','state',x.state??'','text')+rbInput('Remarks','remarks',x.remarks??'','text')+'<label><input type="checkbox" name="allowDuplicateMobile" '+(x.allowDuplicateMobile||x.allowMobileDuplicate?'checked':'')+'> Allow duplicate mobile</label>'+rbInput('City','city',x.city||'')+rbInput('Phone','phone',x.phone||'','tel')+rbInput('Email','email',x.email||'','email')+rbInput('GSTIN · optional','gst',x.gst||'','text','maxlength="15"')+rbInput('Address','address',x.address||'')+rbInput('Opening amount payable · ₹','openingAmount',x.openingAmount||0,'number','step=".01"')+rbInput('Opening Gold payable · pure g','openingGold',x.openingGold||0,'number','step=".001"')+rbInput('Opening Silver payable · pure g','openingSilver',x.openingSilver||0,'number','step=".001"')+'<label class="rb-field"><span>Linked Retail customer · optional</span><select name="customerId">'+rbCustomerOptions(x.customerId,'Supplier only · no customer link')+'</select></label>';
  const columns=['Supplier no.','Supplier','Hallmark license','Supplier code','Mobile','Ornaments','Business type','City','Address'];
  const keys=['supplierNo','name','hallmarkLicense','supplierCode','phone','ornamentsType','businessType','city','address'];
  const list=table([...columns,'Actions'],db.retailSuppliers.map(supplier=>[
    ...keys.map(key=>esc(supplier[key]||'—')),
    '<div class="gl-icon-act-bar"><button type="button" class="gl-icon-act" data-gl-ico="edit" title="Edit Supplier" aria-label="Edit Supplier" onclick="rpSuppliers(\''+esc(supplier.id)+'\')">✏️</button></div>'
  ]));
  const sortOptions=columns.map((label,index)=>'<option value="'+index+'">'+label+'</option>').join('');
  const pagination='<nav aria-label="Supplier pages">'+['First Page','Previous Page','Next Page','Last Page'].map((label,index)=>'<button type="button" data-supplier-page="'+index+'" onclick="rpSupplierPage(this)" disabled>'+label+'</button>').join(' ')+' <output id="rpSupplierPageStatus" aria-live="polite"></output></nav>';
  const filters='<form id="rpSupplierFilters" class="rb-record-grid" onsubmit="event.preventDefault();rpFilterSupplierRegister(this)" oninput="rpFilterSupplierRegister(this)">'
    +'<label>Search suppliers<input name="search" type="search"></label><label>Created from<input name="createdFrom" type="date"></label><label>Created through<input name="createdThrough" type="date"></label>'
    +'<details><summary>Customize Filters</summary>'+columns.map((label,index)=>'<label>'+label+'<input type="search" data-supplier-filter="'+index+'"></label>').join('')+'</details>'
    +'<label>Sort by<select name="sort"><option value="">Default order</option>'+sortOptions+'</select></label>'
    +'<label>Order<select name="direction"><option value="1">Ascending</option><option value="-1">Descending</option></select></label>'
    +'<button type="submit">Filter</button><button type="button" onclick="this.form.reset();rpFilterSupplierRegister(this.form)">Reset</button></form>';
  const display='<details><summary>Display Columns</summary>'+columns.map((label,index)=>'<label><input type="checkbox" checked onchange="rpToggleSupplierColumn('+index+',this.checked)"> '+label+'</label>').join(' ')+'</details>';
  document.body.insertAdjacentHTML('beforeend',rbModal('rpSupplierPanel',x.id?'Edit supplier / seller':'Supplier register','<form id="rpSupplierForm" onsubmit="rpSaveSupplier(event)"><input type="hidden" name="id" value="'+esc(x.id||'')+'"><div class="rb-record-grid">'+fields+'</div><div class="right"><button class="primary">Save supplier</button></div></form><p class="hint">Positive opening balances are payable to the supplier. Negative balances are supplier credit. A linked customer allows an unpaid old purchase to be applied as a sales exchange.</p>'+filters+display+'<div id="rpSupplierRegister" class="row">'+list+'</div>'+pagination));
  rbDialog('rpSupplierPanel');if(typeof window.glIconifyTableActions==='function')window.glIconifyTableActions();
  const supplierRows=document.querySelectorAll('#rpSupplierRegister tbody tr');
  db.retailSuppliers.forEach((supplier,index)=>{
    if(supplierRows[index])supplierRows[index].dataset.supplierCreated=String(supplier.createdAt||'').slice(0,10);
  });
  rpFilterSupplierRegister(document.getElementById('rpSupplierFilters'));
};
function rpSupplierPageData(entries,options){
  const normalize=value=>value.trim().toLowerCase();
  const term=normalize(options.search);
  const filters=options.filters.map(normalize);
  const matched=entries.filter(({values,created})=>{
    const normalized=values.map(normalize);
    if(options.from&&(!created||created<options.from))return false;
    if(options.through&&(!created||created>options.through))return false;
    return (!term||normalized.some(value=>value.includes(term)))&&filters.every((filter,index)=>!filter||normalized[index]?.includes(filter));
  });
  if(options.sort!==''){
    const compare=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'}).compare;
    matched.sort((a,b)=>options.direction*compare(a.values[options.sort],b.values[options.sort]));
  }
  const pageCount=Math.max(1,Math.ceil(matched.length/25));
  const page=Math.min(pageCount-1,Math.max(0,options.page));
  return {matched,visible:matched.slice(page*25,(page+1)*25),page,pageCount};
}
window.rpFilterSupplierRegister=function(form,requestedPage=0){
  const entries=[...document.querySelectorAll('#rpSupplierRegister tbody tr')].filter(row=>row.cells.length>1).map((row,index)=>{
    row.dataset.supplierOrder??=index;
    return {row,created:row.dataset.supplierCreated,values:[...row.cells].slice(0,-1).map(cell=>cell.textContent)};
  }).sort((a,b)=>Number(a.row.dataset.supplierOrder)-Number(b.row.dataset.supplierOrder));
  const {matched,visible,page,pageCount}=rpSupplierPageData(entries,{
    search:form.elements.search.value,
    from:form.elements.createdFrom.value,
    through:form.elements.createdThrough.value,
    filters:[...form.querySelectorAll('[data-supplier-filter]')].map(input=>input.value),
    sort:form.elements.sort.value,
    direction:Number(form.elements.direction.value),
    page:requestedPage
  });
  form.dataset.page=page;
  const visibleRows=new Set(visible.map(entry=>entry.row));
  entries.forEach(({row})=>row.style.setProperty('display',visibleRows.has(row)?'':'none','important'));
  visible.forEach(({row})=>row.parentNode.appendChild(row));
  document.getElementById('rpSupplierPageStatus').textContent=matched.length?'Page '+(page+1)+' of '+pageCount+' · '+matched.length+' suppliers':'No matching suppliers';
  document.querySelectorAll('#rpSupplierPanel [data-supplier-page]').forEach((button,index)=>{
    button.disabled=index<2?page===0:page===pageCount-1;
  });
};
window.rpSupplierPage=function(button){
  const form=document.getElementById('rpSupplierFilters');
  const page=Number(form.dataset.page);
  rpFilterSupplierRegister(form,[0,page-1,page+1,Infinity][Number(button.dataset.supplierPage)]);
};
window.rpToggleSupplierColumn=function(index,visible){
  document.querySelectorAll('#rpSupplierRegister tr').forEach(row=>{
    const cell=row.cells[index];
    if(!cell)return;
    if(visible)cell.style.removeProperty('display');
    else cell.style.setProperty('display','none','important');
  });
};
window.rpSaveSupplier=async function(event){
  event.preventDefault();
  const form=event.target,f=new FormData(form),id=String(f.get('id')||''),name=String(f.get('name')||'').trim(),gst=String(f.get('gst')||'').trim().toUpperCase(),customerId=String(f.get('customerId')||'');
  if(!name)return say('Enter the supplier / seller name.');
  const mobile=String(f.get('phone')||'').replace(/\D/g,'');
  if(mobile&&!f.has('allowDuplicateMobile')&&db.retailSuppliers.some(supplier=>supplier.id!==id&&String(supplier.phone||'').replace(/\D/g,'')===mobile))return say('This mobile number is already used by another supplier.');

  if(gst&&!/^[A-Z0-9]{15}$/.test(gst))return say('Enter a 15-character GSTIN, or leave it blank.');
  if(customerId&&!account(customerId,'customer'))return say('Select an existing Retail customer.');
  if(db.retailSuppliers.some(x=>x.id!==id&&x.name.trim().toLowerCase()===name.toLowerCase()))return say('This supplier name already exists. Edit that profile instead.');
  if(id&&!(await glModalConfirm('Save changes to this supplier profile and opening balances?')))return;
  const now=new Date().toISOString(),old=rpSupplier(id),dobVal=String(f.get('dateOfBirth')||'').trim(),gstRegVal=String(f.get('gstRegistrationType')||'').trim(),excelVal=String(f.get('excelReference')||'').trim(),allowDup=f.has('allowDuplicateMobile'),row=Object.assign({},old||{},{id:id||crypto.randomUUID(),name,salutation:String(f.get('salutation')||'').trim(),printName:String(f.get('printName')||'').trim(),contactPerson:String(f.get('contactPerson')||'').trim(),alternatePhone:String(f.get('alternatePhone')||'').trim(),whatsapp:String(f.get('whatsapp')||'').trim(),team:String(f.get('team')||'').trim(),dateOfBirth:dobVal,dob:dobVal,anniversary:String(f.get('anniversary')||'').trim(),tcsTds:String(f.get('tcsTds')||'').trim(),stdCode:String(f.get('stdCode')||'').trim(),landline:String(f.get('landline')||'').trim(),gstRegistrationType:gstRegVal,gstRegType:gstRegVal,pan:String(f.get('pan')||'').trim().toUpperCase(),excelReference:excelVal,excelRef:excelVal,whatsappGroup:String(f.get('whatsappGroup')||'').trim(),creditDays:n(f.get('creditDays')),bankName:String(f.get('bankName')||'').trim(),bankAccountNo:String(f.get('bankAccountNo')||'').trim(),bankIfsc:String(f.get('bankIfsc')||'').trim().toUpperCase(),upiId:String(f.get('upiId')||'').trim(),pinCode:String(f.get('pinCode')||'').trim(),district:String(f.get('district')||'').trim(),state:String(f.get('state')||'').trim(),remarks:String(f.get('remarks')||'').trim(),allowDuplicateMobile:allowDup,allowMobileDuplicate:allowDup,supplierNo:String(f.get('supplierNo')||'').trim(),supplierCode:String(f.get('supplierCode')||'').trim(),hallmarkLicense:String(f.get('hallmarkLicense')||'').trim(),ornamentsType:String(f.get('ornamentsType')||'').trim(),businessType:String(f.get('businessType')||'').trim(),city:String(f.get('city')||'').trim(),phone:String(f.get('phone')||'').trim(),email:String(f.get('email')||'').trim(),gst,address:String(f.get('address')||'').trim(),openingAmount:n(f.get('openingAmount')),openingGold:n(f.get('openingGold')),openingSilver:n(f.get('openingSilver')),customerId,createdAt:old?.createdAt||now,updatedAt:now}),index=db.retailSuppliers.findIndex(x=>x.id===row.id);
  if(index<0)db.retailSuppliers.push(row);
  else db.retailSuppliers[index]=row;
  document.querySelectorAll('.rp-supplier-select').forEach(select=>{
    const selected=select.value;
    select.innerHTML=rpSupplierOptions(selected||row.id);
  });
  const doc=document.getElementById('rpDocumentForm');
  if(doc)rbMarkDirty(doc);
  document.getElementById('rpSupplierPanel')?.remove();
  save();if(doc)rpRecalc(doc);
  say('Supplier profile saved.');
};

function rpDelta(d){
  if(['purchase','old-purchase','bill-entry'].includes(d.kind))return {amount:n(d.amountDebit)-n(d.paidAmount),gold:n(d.goldDebit),silver:n(d.silverDebit)};
  if(['purchase-return','old-return'].includes(d.kind))return {amount:-n(d.creditAmount)+n(d.refundReceived),gold:-n(d.goldCredit),silver:-n(d.silverCredit)};
  if(d.kind==='payment'){
    const sign=d.direction==='refund'?1:-1;
    return {amount:sign*n(d.amountCredit),gold:sign*n(d.goldCredit),silver:sign*n(d.silverCredit)};
  }
  return {amount:n(d.labourCharge)-n(d.paidAmount),gold:0,silver:0};
}

function rpLedgerModel(id){
  const supplier=rpSupplier(id);
  if(!supplier)return null;
  const events=rpSupplierEvents(id);
  let amount=n(supplier.openingAmount),gold=n(supplier.openingGold),silver=n(supplier.openingSilver);
  const rows=events.map(x=>{
    amount=rbRound(amount+x.amount);
    gold=rbGrams(gold+x.gold);
    silver=rbGrams(silver+x.silver);
    return [whenShow(x),x.kind,x.ref,x.details,rateMoney(x.amount),fmt(x.gold),fmt(x.silver),rateMoney(amount),fmt(gold),fmt(silver)];
  });
  const op=[n(supplier.openingAmount),n(supplier.openingGold),n(supplier.openingSilver)];
  rows.unshift(['Opening','Opening Balance','OB','Balance brought forward',rateMoney(op[0]),fmt(op[1]),fmt(op[2]),rateMoney(op[0]),fmt(op[1]),fmt(op[2])]);
  rows.push(['','Closing Balance','','As on date','','','',rateMoney(amount),fmt(gold),fmt(silver)]);
  return {
    kind:'ledger',retail:true,title:'RETAIL SUPPLIER LEDGER',entityLabel:'Supplier / seller',entityName:supplier.name,
    entityDetails:[supplier.address,supplier.city,supplier.phone,supplier.gst?'GSTIN '+supplier.gst:''].filter(Boolean).join(' · '),
    reference:'All dates',date:'',
    heads:['Date','Entry','Reference','Details','Amount ±₹','Gold ±g','Silver ±g','Amount balance ₹','Gold balance g','Silver balance g'],
    rows,
    eventIds:['',...events.map(x=>x.id||''),''],
    totals:[
      ['Opening amount',rateMoney(supplier.openingAmount)],
      ['Opening Gold',fmt(supplier.openingGold)+' g'],
      ['Opening Silver',fmt(supplier.openingSilver)+' g'],
      [amount<0?'Closing supplier amount credit':'Closing amount payable',rateMoney(Math.abs(amount)),true],
      [gold<0?'Closing Gold credit':'Closing Gold payable',fmt(Math.abs(gold))+' g',true],
      [silver<0?'Closing Silver credit':'Closing Silver payable',fmt(Math.abs(silver))+' g',true]
    ]
  };
}

function rpLedgerContent(id){
  const m=rpLedgerModel(id);
  if(!m)return '<p class="hint">Select a supplier to see the transaction report.</p>';
  const b=rpSupplierBalance(id);
  const displayRows=m.rows.map((row,idx)=>{
    const docId=m.eventIds?.[idx]||'';
    const cells=row.map((cell,ci)=>ci===2&&docId
      ?'<a href="javascript:void(0)" onclick="rpPrintDocument(\''+esc(docId)+'\')" title="View PDF" style="font-weight:700;text-decoration:underline;color:#18392a">'+esc(cell)+'</a>'
      :esc(cell));
    cells.push(docId
      ?'<div class="gl-icon-act-bar"><button type="button" class="gl-icon-act" data-gl-ico="view" title="View / Print PDF" aria-label="View or Print PDF" onclick="rpPrintDocument(\''+esc(docId)+'\')">👁️</button><button type="button" class="gl-icon-act" data-gl-ico="print" title="Print 80mm POS" aria-label="Print 80mm POS" onclick="rpPrintPos(\''+esc(docId)+'\')">🖨️</button></div>'
      :'—');
    return cells;
  });
  return '<div class="rp-metrics"><span>Amount balance<b>'+rateMoney(b.amount)+'</b></span><span>Gold balance<b>'+fmt(b.gold)+' g</b></span><span>Silver balance<b>'+fmt(b.silver)+' g</b></span></div>'
    +table([...m.heads,'Actions'],displayRows)
    +'<div class="right" style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px"><button type="button" class="primary" onclick="rpPrintLedger(\''+id+'\')">📄 View PDF</button><button type="button" onclick="window.print()">🖨 Print</button><button type="button" onclick="rpShareLedger(\''+id+'\')">Share report</button></div>';
}

window.rpSupplierBalance=rpSupplierBalance;
window.rpLedgerModel=rpLedgerModel;
window.rpLedgerFor=function(id){rpSupplierFilter=id||'';rpLedger();};
window.rpLedger=function(){
  document.getElementById('rpLedgerPanel')?.remove();
  const id=document.getElementById('rpDocumentForm')?.elements.supplierId.value||rpSupplierFilter;
  document.body.insertAdjacentHTML('beforeend',rbModal('rpLedgerPanel','Supplier ledger','<label class="rb-field"><span>Supplier / seller</span><select onchange="rpSupplierFilter=this.value;document.getElementById(\'rpLedgerContent\').innerHTML=rpLedgerContent(this.value)">'+rpSupplierOptions(id)+'</select></label><div id="rpLedgerContent">'+rpLedgerContent(id)+'</div>'));
  rbDialog('rpLedgerPanel');if(typeof window.glIconifyTableActions==='function')window.glIconifyTableActions();
};
window.rpPrintLedger=function(id){
  const model=rpLedgerModel(id);
  if(model)pdfPrintModel(model,'retail',null,{preview:true});
};
window.rpShareLedger=async function(id){
  const model=rpLedgerModel(id);
  if(!model)return;
  const text=model.title+' · '+model.entityName+'\n'+model.heads.join(' | ')+'\n'+model.rows.map(x=>x.join(' | ')).join('\n')+'\n'+model.totals.map(x=>x[0]+': '+x[1]).join('\n');
  try{
    if(navigator.share)await navigator.share({title:model.title,text});
    else{await navigator.clipboard.writeText(text);say('Supplier report copied.');}
  }catch(error){if(error.name!=='AbortError')say('Sharing was unavailable. Use View PDF to save this report.');}
};

function rpPaymentLedgerName(id){
  if(!id)return '';
  const ledger=(db.retailDocuments||[]).find(x=>x.id===id&&(x.kind==='retail-ledger'||x.type==='retail-ledger'));
  return ledger?.name||'Previously selected account';
}
function rpDocumentModel(d){
  const supplier=rpSupplier(d.supplierId)||{},kind=d.kind,c=pdfConfig('retail');
  let heads=[],rows=[],totals=[];
  const b=rpSupplierBalance(d.supplierId, d.id);

  if(['purchase','old-purchase','bill-entry'].includes(kind)){
    if(kind==='bill-entry'){
      heads=['Item','HSN','Qty','UOM','Rate ₹','Discount ₹','Ledger','Tax group','Applied GST %','Tax ₹','Total ₹'];
      const rowsWithTax=rpPurchaseCalc(d.items,d).rows;
      rows=rowsWithTax.map(x=>[x.product,x.hsn||'—',x.quantity,x.uom,rateMoney(x.rate),rateMoney(x.discount),x.ledgerName||(x.ledgerId?'Previously selected ledger':'—'),x.taxGroup||'Item GST rate',x.effectiveGstRate,rateMoney(x.lineTax),rateMoney(x.lineTotal)]);
    } else if(kind==='old-purchase'){
      heads=['Scrap Description','Metal','Gross g','Less g','Net g','Melt Loss %','Touch %','Pure g','Rate / pure g ₹','Testing / Other ₹','Line amount ₹'];
      rows=d.items.map(x=>[x.product,x.metal,fmt(x.grossWeight),fmt(x.lessWeight),fmt(x.netWeight),n(x.meltingLossPercent)+'%',n(x.purity)+'%',fmt(x.pureWeight),rateMoney(x.rate),rateMoney(x.otherAmount),rateMoney(x.subtotal)]);
    } else {
      const colDefs=[
        ['Product\nHUID', x=>[x.product, x.huid].filter(Boolean).join(' · '), true],
        ['Group\nHSN', x=>[x.productGroup,x.hsn].filter(Boolean).join(' / ')||'—', d.items.some(x=>x.productGroup||x.hsn)],
        ['Metal', x=>x.metal, true],
        ['Pcs', x=>x.pieces, true],
        ['Gross\ng', x=>fmt(x.grossWeight), true],
        ['Less\ng', x=>fmt(x.lessWeight), d.items.some(x=>n(x.lessWeight)>0)],
        ['Stone Less\ng', x=>fmt(x.stoneWeight), d.items.some(x=>n(x.stoneWeight)>0)],
        ['Dia Less\ng', x=>fmt(x.diamondLessWeight), d.items.some(x=>n(x.diamondLessWeight)>0)],
        ['Net\ng', x=>fmt(x.netWeight), true],
        ['Touch\n%', x=>n(x.purity)+'%', true],
        ['Pure\ng', x=>fmt(x.pureWeight), true],
        ['Wst\n%', x=>n(x.wastage)+'%', d.items.some(x=>n(x.wastage)>0)],
        ['V.A.\ng', x=>fmt(x.valueAddedWeight), d.items.some(x=>n(x.valueAddedWeight)>0)],
        ['Payable\nPure g', x=>fmt(x.payablePure), true],
        ['Pure\nRate/g ₹', x=>rateMoney(x.rate), true],
        ['Making\n₹', x=>rateMoney(x.makingTotal), d.items.some(x=>n(x.makingTotal)>0)],
        ['Stone\n₹', x=>rateMoney(x.stoneAmount), d.items.some(x=>n(x.stoneAmount)>0)],
        ['Diamond\n₹', x=>rateMoney(x.diamondAmount), d.items.some(x=>n(x.diamondAmount)>0)],
        ['Discount\n₹', x=>rateMoney(x.itemDiscount), d.items.some(x=>n(x.itemDiscount)>0)],
        ['Line\nTotal ₹', x=>rateMoney(x.subtotal), true]
      ].filter(c=>c[2]);
      heads=colDefs.map(c=>c[0]);
      rows=d.items.map(x=>colDefs.map(c=>c[1](x)));
    }

    const prtGross=rbGrams((d.items||[]).reduce((s,x)=>s+n(x.grossWeight),0));
    const prtPlainLess=rbGrams((d.items||[]).reduce((s,x)=>s+n(x.lessWeight),0));
    const prtStoneLess=rbGrams((d.items||[]).reduce((s,x)=>s+n(x.stoneWeight),0));
    const prtDiaLess=rbGrams((d.items||[]).reduce((s,x)=>s+n(x.diamondLessWeight),0));
    const prtAllLess=rbGrams(prtPlainLess+prtStoneLess+prtDiaLess);
    const prtNet=rbGrams((d.items||[]).reduce((s,x)=>s+n(x.netWeight),0));
    const prtLessParts=[prtPlainLess>0?'Less '+fmt(prtPlainLess)+'g':'',prtStoneLess>0?'Stone '+fmt(prtStoneLess)+'g':'',prtDiaLess>0?'Dia '+fmt(prtDiaLess)+'g':''].filter(Boolean);
    totals=[
      ...(kind!=='bill-entry'?[
        ['Total Gross Weight', fmt(prtGross)+' g'],
        ['Total Less / Stone Weight', '− '+fmt(prtAllLess)+' g'+(prtLessParts.length?' ('+prtLessParts.join(' + ')+')':'')],
        ['Total Net Weight', fmt(prtNet)+' g']
      ]:[]),
      ['Prior supplier balance', rateMoney(b.amount) + ' · Gold ' + fmt(b.gold) + 'g / Silver ' + fmt(b.silver) + 'g'],
      ['Items subtotal', rateMoney(d.subtotal)],
      ['Bill discount', '− ' + rateMoney(d.discount)],
      ['Other / handling charges', rateMoney(d.otherCharges)],
      ...(d.extraCharges||[]).map(x=>[x.type+(x.hsn?' · HSN '+x.hsn:''),rateMoney(x.amount)]),
      ['GST recorded', rateMoney(d.gstAmount)],
    ];
    if(d.tdsAmount > 0) totals.push(['TDS deduction', '− ' + rateMoney(d.tdsAmount)]);
    if(d.tcsAmount > 0) totals.push(['TCS addition', '+ ' + rateMoney(d.tcsAmount)]);
    if(d.taxPaidAmount>0)totals.push(['TCS / TDS remitted'+(d.taxPaidReference?' · '+d.taxPaidReference:''),rateMoney(d.taxPaidAmount)]);
    totals.push(
      ['Round off', rateMoney(d.roundOff)],
      ['Document value', rateMoney(d.totalAmount)],
      ['Settlement basis', d.basis==='metal'?'Metal grams + cash charges':'Rupee amount'],
      ['Gold payable pure', fmt(d.goldDebit)+' g'],
      ['Silver payable pure', fmt(d.silverDebit)+' g'],
      ['Amount payable', rateMoney(d.amountDebit)]
    );

    if(d.paidCheque > 0) totals.push(['Paid via Cheque'+(d.paidChequeRef?' ('+d.paidChequeRef+')':''),rateMoney(d.paidCheque)]);
    if(d.paidCash > 0) totals.push(['Paid via Cash', rateMoney(d.paidCash)]);
    if(d.paidBank > 0) totals.push(['Paid via Bank / NEFT' + (d.paidBankRef ? ' ('+d.paidBankRef+')' : ''), rateMoney(d.paidBank)]);
    if(d.paidCard > 0) totals.push(['Paid via Card / POS', rateMoney(d.paidCard)]);
    if(d.paidUpi > 0) totals.push(['Paid via UPI' + (d.paidUpiRef ? ' ('+d.paidUpiRef+')' : ''), rateMoney(d.paidUpi)]);
    if(d.metalDelivered > 0) totals.push(['Pure bullion delivered', fmt(d.metalDelivered) + ' g ' + d.metalDeliveredMetal]);

    totals.push(
      ['Total rupee paid', rateMoney(d.paidAmount)],
      ['Document amount balance', rateMoney(n(d.amountDebit)-n(d.paidAmount)), true]
    );
  } else if(['purchase-return','old-return'].includes(kind)){
    heads=['Original purchase','Product','Quantity','Net weight g','Return credit ₹','Gold credit g','Silver credit g','Refund received ₹'];
    const source=rpDocs().find(x=>x.id===d.sourceId);
    rows=(d.returnLines||[d]).map((line,index)=>[source?.documentNo||d.sourceId,line.product,line.returnQuantity||'—',fmt(line.returnWeight),rateMoney(line.creditAmount),fmt(line.goldCredit),fmt(line.silverCredit),index===0?rateMoney(d.refundReceived):'—']);
    if(d.returnMode==='direct'){
      heads=['Product','HSN','Ornament','Qty','Gross g','Less g','Net g','Rate ₹','Making ₹','Amount ₹'];
      rows=d.directReturnItems.map(item=>[item.product,item.hsn||'—',item.metal,item.quantity,fmt(item.gross),fmt(item.less),fmt(item.net),rateMoney(item.rate),rateMoney(item.making),rateMoney(item.amount)]);
    } else if(kind==='purchase-return'){
      heads=['Original purchase','Product','HSN','Qty','Gross g','Stone g','Net g','Original rate ₹','Making ₹','Original GST %','Credit ₹','Gold credit g','Silver credit g'];
      rows=rpPurchaseReturnBreakdown(d).map(line=>[source?.documentNo||d.sourceId,line.product,line.hsn||'—',line.returnQuantity||'—',fmt(line.gross),fmt(line.stone),fmt(line.returnWeight),rateMoney(line.rate),rateMoney(line.making),line.gstRate,rateMoney(line.creditAmount),fmt(line.goldCredit),fmt(line.silverCredit)]);
    }
    totals=[['Reason',d.reason||'—'],...(kind==='purchase-return'?rpReturnSourceTaxRows(d):[]),...(d.returnRoundMode&&d.returnRoundMode!=='none'?[['Voucher round-off',rateMoney(d.returnRoundOff)]]:[]),['Supplier refund received',rateMoney(d.refundReceived)],['Unsettled rupee return credit',rateMoney(n(d.creditAmount)-n(d.refundReceived)),true]];
  } else if(kind==='payment'&&d.paymentMode==='apply-advance'){
    const {advance,bill}=rpAdvanceReferences(d);
    heads=['Supplier advance reference','Applied to bill','Cash advance allocated'];
    rows=[[advance,bill,rateMoney(d.advanceAmount)]];
    totals=[['New cash / bank payment',rateMoney(0)],['Cash advance allocated',rateMoney(d.advanceAmount),true]];
  } else if(kind==='payment'){
    heads=['Entry type','Direction','Method','Reference','Cash / bank ₹','Amount balance credit ₹','Gold credit g','Silver credit g'];
    rows=(d.collections?.length?d.collections:[{method:'Metal',amount:0,reference:d.reference}]).map((x,i)=>[d.paymentMode,d.direction,x.method,x.reference||'—',rateMoney(x.amount),i===0?rateMoney(d.amountCredit):'—',i===0?fmt(d.goldCredit):'—',i===0?fmt(d.silverCredit):'—']);
    totals=[['Negotiated discount',rateMoney(d.paymentDiscount)],['Metal testing purity',['metal','mixed'].includes(d.paymentMode)?d.paymentPurity+'%':'—'],['Agreed pure rate',rateMoney(d.paymentRate)],['Pure settlement weight',fmt(d.pureWeight)+' g',true]];
    for(const [index,row] of (d.collections||[]).entries()){
      const details=[rpPaymentLedgerName(row.accountId),row.cardType,row.provider,row.reference].filter(Boolean).join(' · ');
      if(details)totals.push(['Payment '+(index+1)+' · '+row.method,details]);
      if(row.billId){const bill=rpDocs().find(x=>x.id===row.billId);totals.push(['Applied to bill',bill?.documentNo||'Previously selected bill']);}
      if(n(row.discount))totals.push(['Payment '+(index+1)+' discount',rateMoney(row.discount)]);
    }
    if(d.paymentMode==='mixed'){
      totals.push(['Metal product',d.mixedMetalProduct||d.paymentMetal||'—'],['Metal gross / less / net g',fmt(d.paymentWeight)+' / '+fmt(d.paymentLess)+' / '+fmt(d.paymentNetWeight)],['Cutoff paid',rateMoney(d.mixedCutoffAmount)]);
    }
  } else {
    heads=['Source','Metal','Net weight used g','Expected tested pure g'];
    rows=d.sources.map(x=>[rpStockSources(d.id).find(s=>s.id===x.sourceId)?.label||x.sourceId,x.metal,fmt(x.weight),fmt(x.expectedPure)]);
    totals=[['Input net weight',fmt(d.weight)+' g'],['Stone / impurities',fmt(d.stoneWeight)+' g'],['Melted weight',fmt(d.meltedWeight)+' g'],['Melting loss',fmt(d.meltingLoss)+' g'],['Output bar',fmt(d.outputWeight)+' g @ '+d.outputPurity+'%'],['Pure recovered',fmt(d.pureReceived)+' g',true],['Pure recovery variance ±',fmt(d.pureVariance)+' g'],['Refining / labour charge',rateMoney(d.labourCharge)],['Charge paid',rateMoney(d.paidAmount)],['Refining amount balance',rateMoney(n(d.labourCharge)-n(d.paidAmount)),true]];
  }

  if(['purchase','old-purchase','bill-entry'].includes(kind)){
    const applied=rpBillCashApplied(d);
    totals.push(['Supplier payments applied',rateMoney(applied)],['Return credit applied',rateMoney(rpBillReturnCredit(d))],['Remaining bill amount',rateMoney(rpBillRemainingAmount(d)),true]);
  }
  if(kind==='payment'&&d.paymentPurpose==='advance'&&d.direction==='paid'&&['money','mixed'].includes(d.paymentMode)){
    totals.push(['Advance already allocated',rateMoney(rpAdvanceUsed(d))],['Advance remaining',rateMoney(rpAdvanceAvailable(d)),true]);
  }
  if(d.returnTagCodes?.length)totals.push(['Tags returned to supplier',d.returnTagCodes.join(', ')]);
  for(const portion of d.partialTagReturns||[])totals.push(['Partial tag '+portion.code,portion.pieces+' pcs · '+fmt(portion.gross-portion.less)+' g']);
  return {
    kind: 'purchase',
    retail: true,
    title: d.paymentMode==='apply-advance'?'SUPPLIER ADVANCE ALLOCATION VOUCHER':RP_SECTIONS[RP_KINDS.indexOf(kind)].toUpperCase() + ' VOUCHER',
    entityLabel: 'Supplier / Seller',
    entityName: supplier.name || 'Shop conversion',
    entityDetails: [supplier.address, supplier.city, supplier.phone, supplier.gst?'GSTIN: '+supplier.gst:''].filter(Boolean).join(' · '),
    reference: d.documentNo + (d.reference ? ' · Ref: ' + d.reference : ''),
    date: pdfDateText(d.when),
    invoiceItems: d.items,
    heads,
    rows,
    totals: [...totals, ...(d.notes?[['Notes',d.notes]]:[])]
  };
}

window.rpPrintPos=function(id){return window.rpPrintDocument(id,'thermal-80');};
window.rpPrintDocument=function(id,forcedTemplate=null){
  const d=rpDocs().find(x=>x.id===id);
  if(!d)return;
  if(d.kind==='cancelled-purchase-voucher'&&d.originalVoucher){
    const model=rpDocumentModel(d.originalVoucher);
    model.title='CANCELLED · '+model.title;
    model.totals.unshift(['Cancelled on',pdfDateText(d.cancelledAt),true]);
    return pdfPrintModel(model,'retail',null,{preview:true});
  }
  return pdfPrintModel(rpDocumentModel(d),'retail',forcedTemplate,{preview:!forcedTemplate});
};
window.rpPrintCurrent=function(forcedTemplate=null){
  const form=document.getElementById('rpDocumentForm');
  if(!form.reportValidity())return;
  const d=rpReadDocument(form),error=rpValidate(d);
  if(error)return say(error);
  const model=rpDocumentModel(d);
  if(!form.elements.id.value)model.reference='DRAFT · '+model.reference;
  pdfPrintModel(model,'retail',forcedTemplate);
};

function rpVoucherDependencyError(doc){
  const id=doc.id;
  for(const portion of doc.partialTagReturns||[]){
    const tag=rpDocs('retail-tagging').find(row=>row.id===portion.id);
    if(!tag||tag.supplierPartialReturnId!==id||tag.soldBySaleId||(tag.status||'In stock')!=='In stock')return 'Restore the retained tag to available stock before reversing this return.';
  }
  if(rpDocs('payment',doc.supplierId).some(p=>p.advanceSourceId===id||p.advanceBillId===id||p.collections?.some(row=>row.billId===id)))return 'Resolve linked supplier payment allocations first.';
  if(rpDependencies(id))return 'Resolve linked stock lots, returns, conversions or exchanges first.';
  return '';
}
function rpRemoveActiveVoucher(doc){
  for(const portion of doc.partialTagReturns||[]){
    const tag=rpDocs('retail-tagging').find(row=>row.id===portion.id);
    Object.assign(tag,portion.before,{updatedAt:new Date().toISOString()});
    delete tag.supplierPartialReturnId;
  }
  rpSyncReturnTags({...doc,returnTagIds:[],partialTagReturns:[]});
  if(!Array.isArray(db.deletedRetailDocumentIds))db.deletedRetailDocumentIds=[];
  if(!db.deletedRetailDocumentIds.includes(String(doc.id)))db.deletedRetailDocumentIds.push(String(doc.id));
  db.retailDocuments=db.retailDocuments.filter(x=>x.id!==doc.id);
  if(rpEdit===doc.id)rpEdit='';
}
function rpFinishVoucherChange(message){
  save();
  if(document.getElementById('rpHistoryPanel'))rpHistory();
  render();
  say(message);
}
window.rpCancelVoucher=async function(id){
  const doc=rpDocs().find(x=>x.id===id&&['purchase','bill-entry','payment','purchase-return','old-purchase','old-return'].includes(x.kind));
  if(!doc)return;
  const error=rpVoucherDependencyError(doc);
  if(error)return say(error);
  if(doc.kind!=='payment'&&(n(doc.paidAmount)>0||n(doc.refundReceived)>0||n(doc.metalDelivered)>0||n(doc.taxPaidAmount)>0)){
    return say('Resolve payments, refunds or metal already recorded on this voucher before cancelling.');
  }
  if(!(await glModalConfirm('Cancel '+doc.documentNo+'? It will stay in History and its active ledger postings will be removed.')))return;
  const now=new Date().toISOString();
  const archive={id:crypto.randomUUID(),kind:'cancelled-purchase-voucher',supplierId:doc.supplierId,
    documentNo:doc.documentNo,originalVoucher:doc,cancelledAt:now,createdAt:now,updatedAt:now};
  const prevSnap=JSON.parse(JSON.stringify(doc));
  rpRemoveActiveVoucher(doc);
  db.retailDocuments.push(archive);
  window.glPushRecordChange?.({module:'Purchase Voucher',action:'Cancelled',docNo:doc.documentNo||'',partyName:rpSupplier(doc.supplierId)?.name||'',partyLabel:'Supplier',newAmt:n(doc.totalAmount??doc.amount??doc.grandTotal),route:'Purchase',undo:{collection:'retailDocuments',id:doc.id,actionType:'restore',prevRecord:prevSnap}});
  rpFinishVoucherChange('Cancelled '+doc.documentNo+'.');
};
window.rpDeleteDocument=async function(id){
  const doc=rpDocs().find(x=>x.id===id);
  if(!doc||doc.kind==='cancelled-purchase-voucher')return;
  const error=rpVoucherDependencyError(doc);
  if(error)return say(error);
  if(!(await glModalConfirm('Delete '+doc.documentNo+'? This action cannot be undone.')))return;
  const prevSnap=JSON.parse(JSON.stringify(doc));
  rpRemoveActiveVoucher(doc);
  window.glPushRecordChange?.({module:'Purchase ('+(doc.kind||'Entry')+')',action:'Deleted',docNo:doc.documentNo||'',partyName:rpSupplier(doc.supplierId)?.name||'',partyLabel:'Supplier',newAmt:n(doc.totalAmount??doc.amount??doc.grandTotal),route:'Purchase',undo:{collection:'retailDocuments',id:doc.id,actionType:'restore',prevRecord:prevSnap}});
  rpFinishVoucherChange('Deleted '+doc.documentNo+'.');
};
function rpExcelWorkbook(headers,rows){
  const xml=value=>String(value??'').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const ns='http://schemas.openxmlformats.org/';
  const sheet=[headers,...rows].map((row,i)=>'<row r="'+(i+1)+'">'+row.map(value=>typeof value==='number'&&Number.isFinite(value)?'<c><v>'+value+'</v></c>':'<c t="inlineStr"><is><t xml:space="preserve">'+xml(value)+'</t></is></c>').join('')+'</row>').join('');
  const rel=(type,target)=>'<Relationships xmlns="'+ns+'package/2006/relationships"><Relationship Id="r1" Type="'+ns+'officeDocument/2006/relationships/'+type+'" Target="'+target+'"/></Relationships>';
  const parts={
    '[Content_Types].xml':'<Types xmlns="'+ns+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    '_rels/.rels':rel('officeDocument','xl/workbook.xml'),
    'xl/workbook.xml':'<workbook xmlns="'+ns+'spreadsheetml/2006/main" xmlns:r="'+ns+'officeDocument/2006/relationships"><sheets><sheet name="Purchase" sheetId="1" r:id="r1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels':rel('worksheet','worksheets/sheet1.xml'),
    'xl/worksheets/sheet1.xml':'<worksheet xmlns="'+ns+'spreadsheetml/2006/main"><sheetData>'+sheet+'</sheetData></worksheet>'
  };
  const local=[],central=[],encoder=new TextEncoder();
  const le=(v,n)=>Array.from({length:n},(_,i)=>(v>>>(8*i))&255);
  let offset=0,size=0;
  for(const [path,body] of Object.entries(parts)){
    const name=encoder.encode(path),bytes=encoder.encode(body);
    let crc=-1;
    for(const b of bytes){crc^=b;for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
    const fields=[20,0,0,0,0,0,0,0,33,0,...le(~crc,4),...le(bytes.length,4),...le(bytes.length,4),...le(name.length,2),0,0];
    const a=Uint8Array.from([80,75,3,4,...fields,...name]);
    const b=Uint8Array.from([80,75,1,2,20,0,...fields,0,0,0,0,0,0,0,0,0,0,...le(offset,4),...name]);
    local.push(a,bytes);central.push(b);offset+=a.length+bytes.length;size+=b.length;
  }
  const count=central.length;
  return new Blob([...local,...central,Uint8Array.from([80,75,5,6,0,0,0,0,...le(count,2),...le(count,2),...le(size,4),...le(offset,4),0,0])],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
function rpHistoryReport(docs,byDate){
  const heads=byDate?['Date','Qty','Gross g','Pure g','Net g','Net amount ₹']:['Date','Bill','Product','Qty','Gross g','Pure g','Net g','Item amount ₹'];
  const rows=[],days=new Map();
  for(const doc of docs){
    const date=String(doc.when||'').slice(0,10);
    const sums=days.get(date)||[0,0,0,0,0];
    for(const item of doc.items||[]){
      const measures=[n(item.pieces??item.quantity),n(item.grossWeight),n(item.pureWeight),n(item.netWeight)];
      measures.forEach((value,index)=>sums[index]+=value);
      rows.push([date,doc.documentNo,item.product,...measures,n(item.lineTotal??item.subtotal)]);
    }
    sums[4]+=n(doc.totalAmount);
    days.set(date,sums);
  }
  return {heads,rows:byDate?[...days].sort(([a],[b])=>b.localeCompare(a)).map(([date,values])=>[date,values[0],...values.slice(1,4).map(rbGrams),rbRound(values[4])]):rows};
}
window.rpShowHistoryReport=function(byDate){
  const panel=document.getElementById('rpHistoryPanel');
  const ids=rpHistoryMatchedIds(panel);
  const model=rpHistoryReport(rpDocs('purchase').filter(doc=>ids.has(doc.id)),byDate);
  const title=byDate?'Purchase by date':'Purchase by detail';
  const pdfModel={kind:'purchase',retail:true,title,heads:model.heads,rows:model.rows,totals:[]};
  document.getElementById('rpSummaryPanel')?.remove();
  document.body.insertAdjacentHTML('beforeend',rbModal('rpSummaryPanel',title,'<button type="button" id="rpSummaryExcel">Export Excel</button><button type="button" id="rpSummaryCsv">Export CSV</button><button type="button" id="rpSummaryPrint">Print / Save PDF</button><button type="button" id="rpSummaryDownload">Download PDF</button>'+table(model.heads,model.rows.map(row=>row.map(x=>esc(String(x??'')))))));
  document.getElementById('rpSummaryExcel').onclick=()=>{
    const url=URL.createObjectURL(rpExcelWorkbook(model.heads,model.rows));
    const link=document.createElement('a');link.href=url;link.download=title+'.xlsx';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  document.getElementById('rpSummaryCsv').onclick=()=>{
    const quote=value=>{let s=String(value??'');if(typeof value==='string'&&/^\s*[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
    const csv=[model.heads,...model.rows].map(row=>row.map(quote).join(',')).join('\r\n');
    const url=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download=title+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  document.getElementById('rpSummaryPrint').onclick=()=>pdfPrintModel(pdfModel,'retail',null,{preview:true});
  document.getElementById('rpSummaryDownload').onclick=()=>pdfShareOrDownload(pdfModel,'retail',null,'',title+'.pdf',{downloadOnly:true});
  rbDialog('rpSummaryPanel');
};
function rpHistoryMatchedIds(panel){
  return new Set([...panel.querySelectorAll('tbody tr[data-document-id]')]
    .filter(row=>row.dataset.historyMatch!=='no').map(row=>row.dataset.documentId));
}
function rpDownloadHistoryWorkbook(title,heads,rows){
  const url=URL.createObjectURL(rpExcelWorkbook(heads,rows));
  const link=document.createElement('a');
  link.href=url;
  link.download=title+'.xlsx';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function rpRegisterExportModel(panel,title){
  const headers=[...panel.querySelectorAll('thead th')].slice(0,-1).map(cell=>cell.textContent.trim());
  const ids=rpHistoryMatchedIds(panel);
  const moneyFields=new Set(['Paid amount','Discount','Advance applied','Paid / applied','Return credit','Remaining bill amount','Refund received','Unsettled credit']);
  const rows=[...panel.querySelectorAll('tbody tr[data-document-id]')].filter(row=>ids.has(row.dataset.documentId)).map(row=>
    [...row.cells].slice(0,-1).map((cell,i)=>{
      const value=cell.textContent.trim();
      const numeric=value.replace(/[₹,\s]/g,'');
      return moneyFields.has(headers[i])&&/^-?\d+(?:\.\d+)?$/.test(numeric)?Number(numeric):value;
    })
  );
  return {kind:'purchase',retail:true,title,heads:headers,rows,totals:[]};
}
window.rpExportHistory=function(format){
  const panel=document.getElementById('rpHistoryPanel');
  if(!panel)return;
  const model=rpRegisterExportModel(panel,rpSection+' register');
  if(!model.rows.length)return say('No entries match the current filters.');
  if(format==='xlsx')return rpDownloadHistoryWorkbook(model.title,model.heads,model.rows);
  if(format==='download')return pdfShareOrDownload(model,'retail',null,'',model.title+'.pdf',{downloadOnly:true});
  return pdfPrintModel(model,'retail',null,{preview:true});
};
function rpReturnDetailsModel(docs){
  const heads=['Return no.','Date','Supplier','Counter','Source bill / mode','Product','Product group','Qty','Gross g','Touch %','Pure g','Net g','Rate ₹','Item amount ₹','Voucher credit ₹'];
  const rows=docs.flatMap(doc=>{
    const source=doc.sourceId?rpDocs().find(row=>row.id===doc.sourceId):null;
    const base=[doc.documentNo,whenShow(doc),rpSupplier(doc.supplierId)?.name||'',doc.counter||'',source?.documentNo||(doc.returnMode==='direct'?'Direct return':'')];
    if(doc.returnMode==='direct')return (doc.directReturnItems||[]).map((item,index)=>[...base,item.product,'',item.quantity,item.gross,'','',item.net,item.rate,item.amount,index===0?n(doc.creditAmount):'']);
    return rpPurchaseReturnBreakdown(doc).map((line,index)=>[...base,line.product,line.group,line.returnQuantity||line.partialTagReturn?.pieces||'',line.gross,line.touch??'',line.pure,n(line.returnWeight),line.rate,n(line.creditAmount),index===0?n(doc.creditAmount):'']);
  });
  return {kind:'purchase',retail:true,title:'Purchase Return Detail List',heads,rows,totals:[]};
}
window.rpShowReturnDetails=function(){
  const panel=document.getElementById('rpHistoryPanel');
  if(!panel)return;
  const ids=rpHistoryMatchedIds(panel);
  const kind=RP_KINDS[RP_SECTIONS.indexOf(rpSection)];
  const model=rpReturnDetailsModel(rpDocs(kind).filter(doc=>ids.has(doc.id)));
  document.getElementById('rpReturnDetailPanel')?.remove();
  const unavailable=model.rows.length?'':' disabled';
  const actions='<button type="button" id="rpReturnDetailExcel"'+unavailable+'>Export Excel</button> <button type="button" id="rpReturnDetailPdf"'+unavailable+'>View PDF</button>';
  document.body.insertAdjacentHTML('beforeend',rbModal('rpReturnDetailPanel',model.title,actions+(model.rows.length?table(model.heads,model.rows.map(row=>row.map(value=>esc(value??'')))):'<p class="empty">No active return items match the current filters.</p>')));
  document.getElementById('rpReturnDetailExcel').onclick=()=>rpDownloadHistoryWorkbook(model.title,model.heads,model.rows);
  document.getElementById('rpReturnDetailPdf').onclick=()=>pdfPrintModel(model,'retail',null,{preview:true});
  rbDialog('rpReturnDetailPanel');
};
function rpHistoryPaymentLink(payment){
  return payment.advanceBillId||(payment.collections||[]).some(row=>row.billId)?'linked':'direct';
}
function rpSupplierLedgerGroup(id){
  const supplier=rpSupplier(id);
  return supplier?.parentGroup||'Sundry Creditors';
}
function rpHistoryTotals(kind,docs){
  const paymentSection=kind==='payment',billSection=['purchase','old-purchase','bill-entry'].includes(kind);
  const total=docs.reduce((s,d)=>s+n(d.kind==='conversion'?d.pureReceived:kind==='payment'?d.amountCredit:(d.totalAmount??d.creditAmount??d.amountCredit)),0);
  const totalDisplay=kind==='conversion'?fmt(total)+' pure g':kind==='payment'?rateMoney(total)+' · '+fmt(docs.reduce((s,d)=>s+n(d.pureWeight),0))+' pure g':rateMoney(total);
  return ['TOTAL · '+docs.length,'','','',totalDisplay,...(paymentSection?['','','','',rateMoney(docs.reduce((a,d)=>a+n(d.paidAmount),0)),rateMoney(docs.reduce((a,d)=>a+n(d.paymentDiscount),0)),fmt(docs.reduce((a,d)=>a+n(d.goldCredit),0)),fmt(docs.reduce((a,d)=>a+n(d.silverCredit),0)),rateMoney(docs.reduce((a,d)=>a+(d.paymentMode==='apply-advance'?n(d.advanceAmount):0),0)),'','','','']:[]),...(billSection?[rateMoney(docs.reduce((s,d)=>s+n(d.paidAmount)+rpBillCashApplied(d),0)),rateMoney(docs.reduce((s,d)=>s+rpBillReturnCredit(d),0)),rateMoney(docs.reduce((s,d)=>s+rpBillRemainingAmount(d),0))]:[]),...(kind==='bill-entry'?['','','','']:[]),...(['purchase-return','old-return'].includes(kind)?['','',rateMoney(docs.reduce((sum,doc)=>sum+n(doc.refundReceived),0)),rateMoney(docs.reduce((sum,doc)=>sum+n(doc.creditAmount)-n(doc.refundReceived),0))]:[]),''];
}
function rpHistoryItemFields(doc){
  return (doc.items||[]).map(item=>[
    String(item.product||'').toLowerCase(),
    String(item.productGroup||'').toLowerCase(),
    String(item.ornament||item.metal||doc.metal||'').trim().toLowerCase()
  ]);
}
function rpHistoryPaymentMethods(payment){
  const methods=[...new Set((payment.collections||[]).map(row=>row.method).filter(Boolean))];
  if(payment.paymentMode==='apply-advance')methods.push('Advance allocation');
  else if(payment.paymentMode==='metal'||payment.paymentMode==='mixed'&&n(payment.paymentWeight)>0)methods.push('Metal');
  return methods;
}
window.rpFilterHistory=function(form,requestedPage=0){
  const term=form.elements.query.value.trim().toLowerCase();
  const verified=form.elements.verifyFilter?.value||'',cancelled=!!form.elements.cancelFilter?.checked;
  const counter=form.elements.counter?.value||'';
  const method=form.elements.paymentMethod?.value||'';
  const account=form.elements.paymentAccount?.value||'';
  const direction=form.elements.paymentDirection?.value||'';
  const paymentLink=form.elements.paymentLink?.value||'';
  const parentGroup=form.elements.parentGroup?.value||'';
  const ornament=form.elements.ornament?.value||'';
  const product=(form.elements.product?.value||'').trim().toLowerCase();
  const group=(form.elements.productGroup?.value||'').trim().toLowerCase();
  const {supplier,from,to}=form.elements;
  const rows=[...document.querySelectorAll('#rpHistoryPanel tbody tr')];
  const dateField={created:'historyCreated',updated:'historyUpdated'}[form.elements.dateBasis?.value]||'historyDate';
  const records=rows.filter(row=>row.dataset.historyDate!==undefined);
  const matches=records.filter(row=>{
    const date=row.dataset[dateField]||'';
    const match=
      (!term||row.textContent.toLowerCase().includes(term)||row.dataset.supplierPhone.includes(term)) &&
      (!supplier.value||supplier.value===row.dataset.supplierId) &&
      (!verified||row.dataset.verification===verified) && (!cancelled||row.dataset.cancelled==='yes') && (cancelled||row.dataset.archived!=='yes') &&
      (!counter||row.dataset.counter===counter) &&
      (!(product||group||ornament)||JSON.parse(row.dataset.items||'[]').some(([name,category,metal])=>name.includes(product)&&category.includes(group)&&(!ornament||metal===ornament))) &&
      (!from.value||date&&date>=from.value) &&
      (!to.value||date&&date<=to.value) &&
      (!method||JSON.parse(row.dataset.paymentMethods||'[]').includes(method)) &&
      (!account||JSON.parse(row.dataset.paymentAccounts||'[]').includes(account)) &&
      (!direction||row.dataset.paymentDirection===direction) &&
      (!paymentLink||row.dataset.paymentLink===paymentLink) &&
      (!parentGroup||row.dataset.parentGroup===parentGroup) &&
      (!form.elements.paymentMode?.value||form.elements.paymentMode.value===row.dataset.paymentMode) &&
      (!form.elements.paymentPurpose?.value||form.elements.paymentPurpose.value===row.dataset.paymentPurpose);
    row.dataset.historyMatch=match?'yes':'no';
    return match;
  });
  const size=Number(form.elements.pageSize?.value)||Infinity;
  const pageCount=Math.max(1,Math.ceil(matches.length/size));
  const page=Math.max(0,Math.min(requestedPage,pageCount-1));
  const start=Number.isFinite(size)?page*size:0;
  const visible=new Set(matches.slice(start,start+size));
  if(form.dataset)form.dataset.historyPage=page;
  if(form.elements.pageSize){
    document.getElementById('rpHistoryPrevious').disabled=page===0;
    document.getElementById('rpHistoryNext').disabled=page===pageCount-1;
    document.getElementById('rpHistoryPageStatus').textContent=matches.length
      ?(start+1)+'–'+Math.min(start+size,matches.length)+' of '+matches.length:'0 of 0';
  }
  records.forEach(row=>{
    row.hidden=!visible.has(row);
    if(row.hidden)row.style.setProperty('display','none','important');
    else row.style.removeProperty('display');
  });
  const footer=rows.find(row=>row.dataset.historyDate===undefined);
  if(footer){
    const ids=new Set(matches.map(row=>row.dataset.documentId));
    const kind=RP_KINDS[RP_SECTIONS.indexOf(rpSection)];
    rpHistoryTotals(kind,rpDocs(kind).filter(doc=>ids.has(String(doc.id)))).forEach((value,index)=>{
      if(footer.cells[index])footer.cells[index].textContent=value;
    });
  }
};
window.rpPageHistory=function(button,direction){
  rpFilterHistory(button.form,Number(button.form.dataset.historyPage||0)+direction);
};
window.rpToggleHistoryColumn=function(index,visible){
  document.querySelectorAll('#rpHistoryPanel table tr').forEach(row=>{
    if(row.cells[index]){
      row.cells[index].hidden=!visible;
      if(visible)row.cells[index].style.removeProperty('display');
      else row.cells[index].style.setProperty('display','none','important');
    }
  });
};
window.rpHistory=function(){
  document.getElementById('rpHistoryPanel')?.remove();
  const kind=RP_KINDS[RP_SECTIONS.indexOf(rpSection)];
  const docs=[...rpDocs(kind),...rpCancelledVouchers(kind)].sort(whenCmp);
  const value=d=>d.kind==='conversion'?fmt(d.pureReceived)+' pure g':d.kind==='payment'?(rateMoney(d.amountCredit)+' · '+fmt(d.pureWeight)+' pure g'):rateMoney(d.totalAmount??d.creditAmount??d.amountCredit);
  const billSection=['purchase','old-purchase','bill-entry'].includes(kind);
  const paymentSection=kind==='payment';
  const billHistory=kind==='bill-entry';
  const returnHistory=['purchase-return','old-return'].includes(kind);
  const paged=kind==='purchase'||paymentSection||billHistory||returnHistory;
  const columns=['Entry','Date','Supplier / seller','Reference / product','Value',...(paymentSection?['Entry type','Payment purpose','Payment methods','Cash / Bank accounts','Paid amount','Discount','Gold credit g','Silver credit g','Advance applied','Created By','Created On','Updated On','Remarks']:[]),...(billSection?['Paid / applied','Return credit','Remaining bill amount']:[]),...(billHistory?['Supplier invoice no.','Reference','Created On','Updated On']:[]),...(returnHistory?['Original purchase','Quantity / net g','Refund received','Unsettled credit']:[]),'Actions'];
  const rows=docs.map(d=>[
    esc(d.documentNo)+(d.originalVoucherId?' · Cancelled':''),
    whenShow(d),
    esc(rpSupplier(d.supplierId)?.name||'Shop conversion'),
    esc(d.paymentMode==='apply-advance'?rpAdvanceDescription(d):d.supplierBillNo||d.reference||d.product||(d.items||[]).map(x=>x.product).join(' + ')),
    value(d),
    ...(paymentSection?[esc(d.paymentMode||'money'),esc(d.paymentPurpose||'balance'),esc(rpHistoryPaymentMethods(d).join(' / ')||'—'),esc((d.collections||[]).map(x=>rpPaymentLedgerName(x.accountId)).filter(Boolean).join(' / ')||'—'),rateMoney(d.paidAmount),rateMoney(d.paymentDiscount),fmt(d.goldCredit),fmt(d.silverCredit),d.paymentMode==='apply-advance'?rateMoney(d.advanceAmount):'—',esc(d.createdBy||'—'),d.createdAt?whenShow(d.createdAt):'—',d.updatedAt?whenShow(d.updatedAt):'—',esc(d.notes||'—')]:[]),
    ...(billSection?[rateMoney(n(d.paidAmount)+rpBillCashApplied(d)),rateMoney(rpBillReturnCredit(d)),rateMoney(rpBillRemainingAmount(d))]:[]),
    ...(billHistory?[esc(d.supplierBillNo||'—'),esc(d.reference||'—'),d.createdAt?whenShow(d.createdAt):'—',d.updatedAt?whenShow(d.updatedAt):'—']:[]),
    ...(returnHistory?[esc(d.returnMode==='direct'?'Direct return':rpDocs().find(source=>source.id===d.sourceId)?.documentNo||'—'),[n(d.returnQuantity)?n(d.returnQuantity)+' units':'',n(d.returnWeight)?fmt(d.returnWeight)+' g':''].filter(Boolean).join(' · ')||'—',rateMoney(d.refundReceived),rateMoney(n(d.creditAmount)-n(d.refundReceived))]:[]),
    d.originalVoucherId?'<div class="rb-history-actions gl-icon-act-bar"><button type="button" class="gl-icon-act" data-gl-ico="view" title="View cancelled voucher" aria-label="View cancelled voucher" onclick="rpPrintDocument(\''+esc(d.id)+'\')">👁️</button></div>':
    '<div class="rb-history-actions gl-icon-act-bar">'
    +'<button type="button" class="gl-icon-act" data-gl-ico="edit" title="Edit Entry" aria-label="Edit Entry" onclick="rbDialog(\'rpHistoryPanel\',false);rpEditDocument(\''+d.id+'\')">✏️</button>'
    +'<button type="button" class="gl-icon-act" data-gl-ico="view" title="View / Print PDF" aria-label="View or Print PDF" onclick="rpPrintDocument(\''+d.id+'\')">👁️</button>'
    +'<button type="button" class="gl-icon-act" data-gl-ico="print" title="Print 80mm POS" aria-label="Print 80mm POS" onclick="rpPrintPos(\''+d.id+'\')">🖨️</button>'
    +(kind==='purchase'?'<button type="button" class="gl-icon-act primary" data-gl-ico="tag" title="Create Lot from Purchase" aria-label="Create Lot from Purchase" onclick="rbDialog(\'rpHistoryPanel\',false);if(typeof rvApplyPurchaseToLot===\'function\'){rvStockOpen(\'lot-entry\');rvApplyPurchaseToLot(\''+esc(d.id)+'\');}">🏷️</button>':'')
    +(billSection?'<button type="button" class="gl-icon-act" data-gl-ico="ret" title="Start return" aria-label="Start return" onclick="rpStartReturn(\''+esc(d.id)+'\')">↩️</button>':'')
    +'<button type="button" class="gl-icon-act danger" data-gl-ico="del" title="Delete Entry" aria-label="Delete Entry" onclick="rpDeleteDocument(\''+d.id+'\')">🗑️</button>'
    +(paged||billSection?'<button type="button" class="gl-icon-act danger" data-gl-ico="close" title="Cancel voucher" aria-label="Cancel voucher" onclick="rpCancelVoucher(\''+esc(d.id)+'\')">✕</button>':'')
    +'</div>'
  ]);
  if(rows.length)rows.push(rpHistoryTotals(kind,docs));
  const paymentAccounts=[...new Set(docs.flatMap(doc=>(doc.collections||[]).map(row=>row.accountId).filter(Boolean)))];
  const paymentMethods=[...new Set(docs.flatMap(rpHistoryPaymentMethods))].sort();
  const supplierGroups=paymentSection?[...new Set(docs.map(doc=>rpSupplierLedgerGroup(doc.supplierId)))].sort():[];
  const searchBar='<form class="rb-record-grid" onsubmit="event.preventDefault()" oninput="rpFilterHistory(this)" onchange="rpFilterHistory(this)">'
    +'<label>Search<input name="query" type="search" placeholder="Entry, supplier, mobile or product"></label>'
    +'<label>Supplier<select name="supplier">'+rpSupplierOptions('','All suppliers')+'</select></label>'
    +(kind==='purchase'?'<label>Verify status<select name="verifyFilter"><option value="">All</option>'+[...new Set(docs.map(d=>String(d.verifyStatus||d.verificationStatus||(d.verified===true?'Verified':'Unverified'))))].sort().map(v=>'<option>'+esc(v)+'</option>').join('')+'</select></label><label><input type="checkbox" name="cancelFilter"> Show cancelled only</label>':(paged||billSection)?'<label><input type="checkbox" name="cancelFilter"> Show cancelled only</label>':'')
    +(billSection?'<label>Counter<select name="counter"><option value="">All counters</option>'+[...new Set(docs.map(d=>d.counter).filter(Boolean))].sort().map(c=>'<option>'+esc(c)+'</option>').join('')+'</select></label><label>Product<input type="search" name="product"></label><label>Product group<input type="search" name="productGroup"></label>':'')
    +(kind==='purchase'?'<label>Ornament<select name="ornament"><option value="">All ornaments</option>'+[...new Set(docs.flatMap(rpHistoryItemFields).map(fields=>fields[2]).filter(Boolean))].sort().map(metal=>'<option value="'+esc(metal)+'">'+esc(metal.charAt(0).toUpperCase()+metal.slice(1))+'</option>').join('')+'</select></label>':'')
    +(paged?'<label>Date filter by<select name="dateBasis"><option value="purchase">'+(paymentSection?'Payment Date':billHistory?'Bill Date':returnHistory?'Return Date':'Purchase Date')+'</option><option value="created">Created On</option><option value="updated">Updated On</option></select></label>':'')
    +'<label>From date<input name="from" type="date"></label><label>To date<input name="to" type="date"></label>'
    +(paymentSection?'<label>Entry type<select name="paymentMode">'+rbOptions(['','money','metal','cutoff','mixed','apply-advance'],'')+'</select></label><label>Payment purpose<select name="paymentPurpose">'+rbOptions(['','balance','advance'],'')+'</select></label>':'')
    +(paymentSection?'<label>Payment method<select name="paymentMethod"><option value="">All methods</option>'+paymentMethods.map(method=>'<option>'+esc(method)+'</option>').join('')+'</select></label>'
      +'<label>Payment account<select name="paymentAccount"><option value="">All accounts</option>'+paymentAccounts.map(id=>'<option value="'+esc(id)+'">'+esc(rpPaymentLedgerName(id)||'Unknown account')+'</option>').join('')+'</select></label>'
      +'<label>Parent group<select name="parentGroup"><option value="">All groups</option>'+supplierGroups.map(group=>'<option>'+esc(group)+'</option>').join('')+'</select></label>'
      +'<label>Payment applied to<select name="paymentLink"><option value="">Direct and linked</option><option value="direct">Direct payment</option><option value="linked">Linked to bill</option></select></label>'
      +'<label>Voucher direction<select name="paymentDirection"><option value="">All directions</option><option value="paid">Pay supplier</option><option value="refund">Receive supplier refund</option></select></label>':'')
    +'<button type="button" onclick="this.form.reset();rpFilterHistory(this.form)">Reset filters</button>'
    +(paged?'<div><label>Rows per page <select name="pageSize"><option>10</option><option>25</option><option selected>50</option><option>100</option></select></label> <button id="rpHistoryPrevious" type="button" onclick="rpPageHistory(this,-1)">Previous page</button> <button id="rpHistoryNext" type="button" onclick="rpPageHistory(this,1)">Next page</button> <output id="rpHistoryPageStatus" aria-live="polite"></output></div>':'')
    +(kind==='purchase'?'<button type="button" onclick="rpShowHistoryReport(false)">By detail</button><button type="button" onclick="rpShowHistoryReport(true)">By date</button>':'')+'</form>';
  const exports='<div class="rb-history-actions">'
    +'<button type="button" onclick="rpExportHistory(\'xlsx\')">Export register Excel</button>'
    +'<button type="button" onclick="rpExportHistory(\'preview\')">View register PDF</button>'
    +'<button type="button" onclick="rpExportHistory(\'download\')">Download register PDF</button>'
    +(returnHistory?'<button type="button" onclick="rpShowReturnDetails()">Detail Lists</button>':'')
    +(paymentSection?'<details><summary>New payment</summary>'+rpQuickPaymentButtons()+'</details>':'')
    +'</div>';
  const columnPicker='<details><summary>Display Columns</summary>'+columns.map((column,index)=>'<label style="display:inline-flex;gap:4px;margin:4px 12px 4px 0"><input type="checkbox" checked onchange="rpToggleHistoryColumn('+index+',this.checked)"> '+column+'</label>').join('')+'</details>';
  document.body.insertAdjacentHTML('beforeend',rbModal('rpHistoryPanel',rpSection+' history',rows.length?searchBar+exports+columnPicker+'<div class="rb-total-history">'+table(columns,rows)+'</div>':exports+'<div class="empty">No saved entries in this section yet.</div>'));if(typeof window.glIconifyTableActions==='function')window.glIconifyTableActions();
  document.querySelectorAll('#rpHistoryPanel tbody tr').forEach((row,index)=>{
    const entry=docs[index];
    if(!entry)return;
    row.dataset.historyDate=String(entry.when||entry.date||'').slice(0,10);
    row.dataset.historyCreated=String(entry.createdAt||'').slice(0,10);
    row.dataset.historyUpdated=String(entry.updatedAt||entry.createdAt||'').slice(0,10);
    row.dataset.supplierId=entry.supplierId||'';
    row.dataset.documentId=entry.id;
    row.dataset.archived=entry.originalVoucherId?'yes':'no';
    row.dataset.verification=String(entry.verifyStatus||entry.verificationStatus||(entry.verified===true?'Verified':'Unverified'));
    row.dataset.cancelled=(entry.cancelled===true||entry.isCancelled===true||/^cancelled$/i.test(entry.status||''))?'yes':'no';
    row.dataset.counter=entry.counter||'';
    row.dataset.items=JSON.stringify(rpHistoryItemFields(entry));
    row.dataset.paymentMode=entry.paymentMode||'money';
    row.dataset.paymentPurpose=entry.paymentPurpose||'balance';
    row.dataset.paymentMethods=JSON.stringify(rpHistoryPaymentMethods(entry));
    row.dataset.paymentAccounts=JSON.stringify((entry.collections||[]).map(line=>line.accountId).filter(Boolean));
    row.dataset.paymentDirection=entry.direction||'paid';
    row.dataset.paymentLink=rpHistoryPaymentLink(entry);
    row.dataset.parentGroup=rpSupplierLedgerGroup(entry.supplierId);
    const supplier=rpSupplier(entry.supplierId);
    row.dataset.supplierPhone=String(supplier?.phone||supplier?.mobile||'');
  });
  const filters=(paged||billSection)&&document.getElementById('rpHistoryPanel')?.querySelector?.('form');
  if(filters)rpFilterHistory(filters);
  if(typeof window.glIconifyTableActions==='function')window.glIconifyTableActions();
  rbDialog('rpHistoryPanel');
};

function rpOldAccountAvailable(supplierId,exclude=''){
  const own=rbCustomerSales().find(s=>s.id===exclude),restored=(own?.oldGoldItems||[]).filter(x=>rpDocs('old-purchase').some(d=>d.id===x.purchaseDocId&&d.supplierId===supplierId)).reduce((v,x)=>v+n(x.amount),0);
  return Math.max(0,rbRound(rpSupplierBalance(supplierId).amount+restored));
}
function rpOldAvailable(doc,exclude=''){
  const returned=rpDocs('old-return').filter(x=>x.sourceId===doc.id),applied=rbCustomerSales().filter(x=>x.id!==exclude).flatMap(s=>s.oldGoldItems||[]).filter(x=>x.purchaseDocId===doc.id),amount=rbRound(n(doc.amountDebit)-n(doc.paidAmount)-returned.reduce((s,x)=>s+n(x.creditAmount),0)-applied.reduce((s,x)=>s+n(x.amount),0)),weight=rbGrams(n(doc.netWeight)-returned.reduce((s,x)=>s+n(x.returnWeight),0)-applied.reduce((s,x)=>s+n(x.weight),0));
  return {amount:Math.max(0,Math.min(amount,rpOldAccountAvailable(doc.supplierId,exclude))),weight};
}

window.rpChooseOldPurchase=function(){
  const form=document.getElementById('customerSaleForm'),customer=form?.elements.partyId.value;
  if(!customer)return say('Select the billing customer first.');
  document.getElementById('rpOldChooser')?.remove();
  const docs=rpDocs('old-purchase').filter(x=>x.basis==='amount'&&x.metal==='Gold'&&rpSupplier(x.supplierId)?.customerId===customer&&rpOldAvailable(x,form.elements.id.value).amount>0);
  document.body.insertAdjacentHTML('beforeend',rbModal('rpOldChooser','Apply an existing old-gold purchase','<p class="hint">Only this customer’s linked, unpaid Gold purchases are listed. Amounts already paid, returned or applied are excluded.</p>'+(docs.length?table(['Purchase','Date','Unpaid credit','Net weight',''],docs.map(d=>{const a=rpOldAvailable(d,form.elements.id.value);return [d.documentNo,whenShow(d),rateMoney(a.amount),fmt(a.weight)+' g','<button type="button" onclick="rpApplyOldPurchase(\''+d.id+'\')">Apply to bill</button>'];})):'<div class="empty">No eligible old purchases. Link the seller’s supplier profile to this Retail customer when recording Old Jewel Purchase.</div>')));
  rbDialog('rpOldChooser');
};
window.rpApplyOldPurchase=function(id){
  const form=document.getElementById('customerSaleForm'),d=rpDocs('old-purchase').find(x=>x.id===id);
  if(!form||!d)return;
  if([...form.querySelectorAll('[data-purchase-doc-id]')].some(x=>x.dataset.purchaseDocId===id))return say('This old purchase is already on the bill. Edit its applied weight instead.');
  const a=rpOldAvailable(d,form.elements.id.value),pure=(d.items||[]).reduce((s,x)=>s+n(x.pureWeight),0),touch=n(d.netWeight)>0?pure/n(d.netWeight)*100:100,rate=a.weight*touch>0?a.amount/(a.weight*touch/100):0;
  if(a.weight<=0||rate<=0)return say('No remaining unpaid old-gold credit.');
  const list=form.querySelector('#oldGoldLines');
  for(const row of list.querySelectorAll('.exchange-line')){if(!row.dataset.purchaseDocId&&![...row.querySelectorAll('input')].some(e=>e.value))row.remove();}
  list.insertAdjacentHTML('beforeend',exchangeLineMarkup({product:d.items.map(x=>x.product).join(' + '),purity:touch.toFixed(3)+'%',weight:a.weight,testingPurity:touch,rate},list.children.length));
  const row=list.lastElementChild;
  row.dataset.purchaseDocId=id;
  rpLockOldLine(row,d);
  rbMarkDirty(form);
  rbRecalc(form);
  rbDialog('rpOldChooser',false);
};

function rpLockOldLine(row,doc){
  for(const input of row.querySelectorAll('input'))if(input.name!=='exchangeWeight')input.readOnly=true;
  let note=row.querySelector('.rp-old-source');
  if(!note){note=document.createElement('p');note.className='hint rp-old-source';row.append(note);}
  note.textContent='Existing old purchase '+doc.documentNo+' · change only the weight to apply a partial credit.';
}

const rpPreviousExchangeRows=window.exchangeRows;
window.exchangeRows=function(form){
  const rows=rpPreviousExchangeRows(form),nodes=form.querySelectorAll('.exchange-line');
  return rows.map((x,i)=>Object.assign(x,nodes[i]?.dataset.purchaseDocId?{purchaseDocId:nodes[i].dataset.purchaseDocId}:{}));
};

const rpPreviousBillValidation=window.rbValidateBill;
window.rbValidateBill=function(form,totals,forSave=true){
  const error=rpPreviousBillValidation(form,totals,forSave);
  if(error)return error;
  const groups=new Map();
  for(const x of totals.exchange.filter(x=>x.purchaseDocId)){
    const old=groups.get(x.purchaseDocId)||{amount:0,weight:0};
    old.amount+=x.amount;old.weight+=x.weight;
    groups.set(x.purchaseDocId,old);
  }
  for(const [id,use] of groups){
    const doc=rpDocs('old-purchase').find(x=>x.id===id),a=doc?rpOldAvailable(doc,form.elements.id.value):null;
    if(!doc||doc.basis!=='amount'||doc.metal!=='Gold'||rpSupplier(doc.supplierId)?.customerId!==form.elements.partyId.value||use.amount>a.amount+.01||use.weight>a.weight+.0001)return 'An existing old purchase is paid, returned, already applied, or belongs to another customer. Reopen Add existing purchase.';
  }
  const supplierUse=new Map();
  for(const [id,use] of groups){
    const supplierId=rpDocs('old-purchase').find(x=>x.id===id)?.supplierId;
    supplierUse.set(supplierId,(supplierUse.get(supplierId)||0)+use.amount);
  }
  for(const [supplierId,amount] of supplierUse)if(amount>rpOldAccountAvailable(supplierId,form.elements.id.value)+.01)return 'Existing old purchase credit exceeds the supplier account balance after payments. Review the supplier ledger.';
  return '';
};

const rpPreviousRender=window.render;
window.render=function(){
  rpEnsure();
  const result=rpPreviousRender(),allowed=!!(session&&goldleafContext?.has_access&&goldleafContext.retail_enabled&&!erpIsAdmin()&&workspaceMode==='retail');
  if(allowed&&page==='Purchase'){
    document.getElementById('app').innerHTML=rpFormView();
    document.body.classList.add('rb-active');
    document.body.dataset.erpPage='Purchase';
  }
  document.body.classList.toggle('rp-active',allowed&&page==='Purchase');
  if(allowed){
    const nav=document.getElementById('nav'),sales=nav.querySelector('button[aria-label="Customer Sales Entry"]');
    if(sales){
      sales.setAttribute('aria-label','Sales');
      sales.innerHTML='<span class="nav-icon">'+erpIcon('sale')+'</span><span>Sales</span>';
      const button=document.createElement('button');
      button.type='button';
      button.setAttribute('aria-label','Purchase');
      button.classList.toggle('active',page==='Purchase');
      button.setAttribute('onclick','rpOpen()');
      button.innerHTML='<span class="nav-icon">'+erpIcon('payment')+'</span><span>Purchase</span>';
      sales.after(button);
    }
    nav.querySelector('#moreMenu')?.insertAdjacentHTML('beforeend','<button type="button" onclick="rbOpen(\'Receipt\')">Customer receipts</button><button type="button" onclick="rpOpen()">Purchase</button>');
    erpBuildShell();
    nav.querySelector('button[aria-label="Purchase"] .nav-icon')?.replaceChildren();
    const icon=nav.querySelector('button[aria-label="Purchase"] .nav-icon');
    if(icon)icon.innerHTML=erpIcon('payment');
    for(const button of document.querySelectorAll('#nav>button:not(.more-button),.erp-shortcuts button,.erp-page-tab,.erp-rate-chip')){
      const action=button.getAttribute('onclick')||'';
      if(action&&!/rbCanLeave|rpOpen|platformSignOut/.test(action))button.setAttribute('onclick','if(rbCanLeave()){'+action+'}');
    }
  }
  const saleForm=document.querySelector('#customerSaleForm[data-retail-bill]');
  if(saleForm){
    const old=rbCustomerSales().find(x=>x.id===saleForm.elements.id.value);
    saleForm.querySelectorAll('.exchange-line').forEach((row,i)=>{
      const id=old?.oldGoldItems?.[i]?.purchaseDocId,doc=rpDocs('old-purchase').find(x=>x.id===id);
      if(doc){row.dataset.purchaseDocId=id;rpLockOldLine(row,doc);}
    });
    const scroll=saleForm.querySelector('#oldGoldPanel .retail-modal-scroll');
    if(scroll&&!scroll.querySelector('.rp-existing-button'))scroll.insertAdjacentHTML('afterbegin','<button type="button" class="rp-existing-button" onclick="rpChooseOldPurchase()">＋ Add existing purchase</button>');
    rbRecalc(saleForm);
  }
  const form=document.getElementById('rpDocumentForm');
  if(form)rpRecalc(form);
  return result;
};
render();

const rpPreviousGo=window.go;
window.go=function(target){
  const result=rpPreviousGo(target);
  if(workspaceMode==='retail')window.scrollTo?.(0,0);
  return result;
};
