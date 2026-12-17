// Retail Sales: itemised invoices, returns, receipts and tracked advances.
// All records use the existing shop-owned sales/payments cloud collections.
const RB_VERSION='2.11.2';
const rbStyle=document.getElementById('glRbStyleLink')||(()=>{const l=document.createElement('link');l.id='glRbStyleLink';l.rel='stylesheet';l.href='./retail-sales.css?v='+RB_VERSION;document.head.append(l);return l;})();
let rbSection='Bill',rbSaving=false;
const RB_SECTIONS=['Bill','Sales Return','Receipt','Advance Amount','Metal Weight Advance'];
const RB_METHODS=['Cash','Cheque','GPay','PhonePe','Bank transfer','Card'];
const rbRound=value=>Math.round((Number(value)+Number.EPSILON)*100)/100;
const rbGrams=value=>Math.round((Number(value)+Number.EPSILON)*1000)/1000;
const rbNow=()=>new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,16);
function rbItemCalc(x){
  const grossWeight=n(x.grossWeight??x.weight),lessWeight=n(x.lessWeight??x.stoneWeight??0),netWeight=rbGrams(grossWeight-lessWeight),pieces=n(x.pieces||1),purity=n(x.purity||22),rate=n(x.rate??x.ratePerGram),wastage=n(x.wastage),wastageMode=x.wastageMode==='grams'?'grams':'percent',wastageGrams=wastageMode==='grams'?wastage:netWeight*wastage/100;
  const prodLower=String(x.product||'').toLowerCase(),grpLower=String(x.productGroup||'').toLowerCase(),metalType=x.metalType||(prodLower.includes('silver')||grpLower.includes('silver')?'Silver':prodLower.includes('platinum')||grpLower.includes('platinum')?'Platinum':'Gold');
  const calcProd=typeof window.glFindProductRecord==='function'?window.glFindProductRecord(x.product,x.productId):null;
  const rawStone=calcProd?.isDiamondPcsCalc&&n(x.stoneWeight)<=0&&n(x.stonePieces)>0&&n(x.stoneRate)>0?(n(x.stonePieces)*n(x.stoneRate)+n(x.certificateCharge)):(n(x.stoneWeight)*n(x.stoneRate)+n(x.certificateCharge));
  const makingMode=['piece','gram','fixed','percent'].includes(x.makingMode)?x.makingMode:'piece',makingRate=n(x.makingRate??x.makingPerPiece),goldAmount=rbRound(netWeight*rate),wastageAmount=rbRound(wastageGrams*rate),makingTotal=rbRound(makingMode==='percent'?(goldAmount*makingRate/100):(makingRate*(makingMode==='piece'?pieces:makingMode==='gram'?netWeight:1))),stoneAmount=rbRound(n(x.stoneAmount)>0?n(x.stoneAmount):rawStone),otherAmount=n(x.otherAmount),wastageGramsRounded=rbGrams(wastageGrams),subtotal=rbRound(goldAmount+wastageAmount+makingTotal+stoneAmount+otherAmount);
  return Object.assign({},x,{id:x.id||crypto.randomUUID(),product:String(x.product||'').trim(),metalType,grossWeight,lessWeight,netWeight,weight:netWeight,pieces,purity,rate,wastage,wastageMode,wastageGrams:wastageGramsRounded,rawWastageGrams:wastageGramsRounded,makingMode,makingRate,goldAmount,rawGoldAmount:goldAmount,wastageAmount,rawWastageAmount:wastageAmount,makingTotal,rawMakingTotal:makingTotal,stoneAmount,otherAmount,chitWeight:0,chitCoveredWeight:0,nonChitWeight:netWeight,chitPaidAmount:0,chitRateBenefit:0,wastageDiscountGrams:0,wastageDiscountAmount:0,makingDiscountAmount:0,pureGold:(metalType.toLowerCase()==='silver'?0:netWeight*(purity>24?purity/100:purity/24)),rawSubtotal:subtotal,subtotal});
}
function rbApplyChitToRows(rawRows,options={}){
  const empty={rows:rawRows,chitMappingId:'',chitNumber:'',chitOrnamentType:'',chitPaid:0,chitBonus:0,chitDeduction:0,chitAmount:0,considerChitWeight:false,chitMetalWeight:0,chitUsedWeight:0,chitPrincipalUsed:0,chitRateBenefit:0,chitWastageDiscount:0,chitMakingDiscount:0,chitTotalBenefit:0};
  const chit=options.chitSummary||(options.chitMappingId&&typeof window.rcChitSummary==='function'?window.rcChitSummary(options.chitMappingId,{considerChitWeight:options.considerChitWeight,bonus:options.chitBonus,deduction:options.chitDeduction}):null);
  if(!chit||!chit.mappingId)return empty;
  const rows=rawRows.map(r=>Object.assign({},r)),ornLower=String(chit.ornamentType||'Gold').toLowerCase();
  const matchIdxs=rows.map((r,i)=>(String(r.metalType||'Gold').toLowerCase()===ornLower&&r.netWeight>0)?i:-1).filter(i=>i>=0);
  const useWeight=!!(chit.considerChitWeight&&chit.metalWeight>0);
  const allocatedWt=new Array(rows.length).fill(0),coveredWt=new Array(rows.length).fill(0);
  if(useWeight){
    let rem=rbGrams(chit.metalWeight);
    for(const i of matchIdxs){
      if(rem<=0)break;
      const take=rbGrams(Math.min(rem,rows[i].netWeight));
      allocatedWt[i]=take;coveredWt[i]=take;rem=rbGrams(Math.max(0,rem-take));
    }
  }else if(!(chit.metalWeight>0)&&chit.totalChitAmount>0&&(chit.wastageBenefitPercent>0||chit.mcBenefitRate>0||chit.noMakingCharge)){
    let remCash=n(chit.totalChitAmount);
    for(const i of matchIdxs){
      if(remCash<=0||rows[i].rate<=0)break;
      const take=rbGrams(Math.min(rows[i].netWeight,remCash/rows[i].rate));
      coveredWt[i]=take;remCash=Math.max(0,remCash-take*rows[i].rate);
    }
  }
  const totalUsedWt=rbGrams(allocatedWt.reduce((s,v)=>s+v,0));
  const applicablePrincipal=totalUsedWt>0?(totalUsedWt>=rbGrams(chit.metalWeight)-0.0005?rbRound(chit.paid):rbRound(chit.paid*(totalUsedWt/chit.metalWeight))):0;
  let remPrincipal=applicablePrincipal,usedWtLeft=totalUsedWt,totalRateBenefit=0,totalWstDisc=0,totalMcDisc=0;
  for(const i of matchIdxs){
    const r=rows[i],uWt=allocatedWt[i],cWt=coveredWt[i];
    if(uWt<=0&&cWt<=0)continue;
    let paidForRow=0,newGold=r.goldAmount,nonChitWt=r.netWeight,rateBenefit=0;
    if(uWt>0&&usedWtLeft>0){
      usedWtLeft=rbGrams(Math.max(0,usedWtLeft-uWt));
      paidForRow=usedWtLeft<=0?rbRound(remPrincipal):rbRound(applicablePrincipal*(uWt/totalUsedWt));
      remPrincipal=rbRound(Math.max(0,remPrincipal-paidForRow));
      nonChitWt=rbGrams(Math.max(0,r.netWeight-uWt));
      newGold=rbRound(nonChitWt*r.rate+paidForRow);
      rateBenefit=rbRound((uWt*r.rate)-paidForRow);
    }
    const waiverRatio=Math.min(100,Math.max(0,n(chit.wastageBenefitPercent)))/100;
    const rawWstForCovered=r.wastageMode==='grams'?(r.netWeight>0?r.rawWastageGrams*(cWt/r.netWeight):0):(cWt*n(r.wastage)/100);
    const wstDiscGrams=waiverRatio>0?rbGrams(Math.min(r.rawWastageGrams,rawWstForCovered*waiverRatio)):0;
    const newWstGrams=rbGrams(Math.max(0,r.rawWastageGrams-wstDiscGrams));
    const newWstAmt=rbRound(newWstGrams*r.rate),wstDiscAmt=rbRound(r.rawWastageAmount-newWstAmt);
    let mcDiscAmt=0;
    if(chit.noMakingCharge)mcDiscAmt=rbRound(r.rawMakingTotal*(cWt/r.netWeight));
    else if(n(chit.mcBenefitRate)>0)mcDiscAmt=r.makingMode==='gram'?rbRound(cWt*Math.min(n(r.makingRate),n(chit.mcBenefitRate))):Math.min(r.rawMakingTotal,rbRound(cWt*n(chit.mcBenefitRate)));
    const newMc=rbRound(Math.max(0,r.rawMakingTotal-mcDiscAmt));
    const newSubtotal=rbRound(newGold+newWstAmt+newMc+n(r.stoneAmount)+n(r.otherAmount));
    Object.assign(r,{goldAmount:newGold,wastageGrams:newWstGrams,wastageAmount:newWstAmt,makingTotal:newMc,subtotal:newSubtotal,chitWeight:uWt,chitCoveredWeight:cWt,nonChitWeight:nonChitWt,chitPaidAmount:paidForRow,chitRateBenefit:rateBenefit,wastageDiscountGrams:wstDiscGrams,wastageDiscountAmount:wstDiscAmt,makingDiscountAmount:mcDiscAmt});
    totalRateBenefit=rbRound(totalRateBenefit+rateBenefit);
    totalWstDisc=rbRound(totalWstDisc+wstDiscAmt);
    totalMcDisc=rbRound(totalMcDisc+mcDiscAmt);
  }
  const chitAmount=rbRound(n(chit.totalChitAmount));
  return {rows,chitMappingId:chit.mappingId,chitNumber:chit.chitNumber||'',chitOrnamentType:chit.ornamentType||'Gold',chitPaid:rbRound(chit.paid),chitBonus:rbRound(chit.bonus),chitDeduction:rbRound(chit.deduction),chitAmount,considerChitWeight:useWeight,chitMetalWeight:rbGrams(chit.metalWeight),chitUsedWeight:totalUsedWt,chitPrincipalUsed:applicablePrincipal,chitRateBenefit:totalRateBenefit,chitWastageDiscount:totalWstDisc,chitMakingDiscount:totalMcDisc,chitTotalBenefit:rbRound(totalRateBenefit+totalWstDisc+totalMcDisc+n(chit.bonus))};
}
function rbBillCalc(items,options={}){
  const rawRows=items.map(rbItemCalc),chitRes=rbApplyChitToRows(rawRows,options),rows=chitRes.rows;
  const sum=key=>rbRound(rows.reduce((total,row)=>total+n(row[key]),0));
  const weight=rbGrams(rows.reduce((total,row)=>total+row.netWeight,0)),subtotal=sum('subtotal');
  const discountValue=n(options.discountValue),discountMode=options.discountMode||'amount';
  const discountOnNet=options.discountOnNet!==false;
  const calculateDiscount=base=>rbRound(discountMode==='percent'?base*discountValue/100:discountMode==='gram'?weight*discountValue:discountValue);
  const taxBase=discountOnNet?subtotal:rbRound(Math.max(0,subtotal-calculateDiscount(subtotal)));
  const gstEnabled=!!options.gstEnabled,gstRate=gstEnabled?n(options.gstRate):0,inclusive=options.taxTreatment==='inclusive';
  const taxableValue=gstEnabled&&inclusive?rbRound(taxBase/(1+gstRate/100)):taxBase;
  const gstAmount=gstEnabled?(inclusive?rbRound(taxBase-taxableValue):rbRound(taxableValue*gstRate/100)):0;
  const saleWithGST=rbRound(taxableValue+gstAmount);
  const exchangeAmount=rbRound(n(options.exchangeAmount)),metalCredit=rbRound(n(options.metalCredit)),salesReturnAmount=rbRound(n(options.salesReturnAmount));
  const discountBase=Math.max(0,rbRound(saleWithGST-exchangeAmount-salesReturnAmount-metalCredit-chitRes.chitAmount));
  const discount=calculateDiscount(discountOnNet?discountBase:subtotal);
  const saleBeforeRound=rbRound(saleWithGST-(discountOnNet?discount:0));
  const beforeRound=rbRound(saleBeforeRound-exchangeAmount-salesReturnAmount-metalCredit-chitRes.chitAmount);
  const rounded=options.roundMode==='nearest'?Math.round(beforeRound):options.roundMode==='down'?Math.floor(beforeRound):options.roundMode==='up'?Math.ceil(beforeRound):beforeRound,roundOff=rbRound(rounded-beforeRound),amount=rbRound(rounded),cashAdvance=rbRound(n(options.cashAdvance)),collectedAmount=rbRound(n(options.collectedAmount)),balance=rbRound(amount-cashAdvance-collectedAmount),gstMode=options.gstMode==='igst'?'igst':'cgst_sgst',cgst=gstMode==='cgst_sgst'?rbRound(gstAmount/2):0;
  return {rows,weight,grossWeight:rbGrams(rows.reduce((s,x)=>s+x.grossWeight,0)),pieces:rows.reduce((s,x)=>s+x.pieces,0),pureGold:rows.reduce((s,x)=>s+x.pureGold,0),goldAmount:sum('goldAmount'),wastageAmount:sum('wastageAmount'),makingTotal:sum('makingTotal'),stoneAmount:sum('stoneAmount'),otherAmount:sum('otherAmount'),subtotal,discount,discountMode,discountValue,discountBase,saleWithGST,discountOnNet,taxableValue,gstEnabled,gstRate,gstMode,gstAmount,cgst,sgst:gstMode==='cgst_sgst'?rbRound(gstAmount-cgst):0,igst:gstMode==='igst'?gstAmount:0,taxTreatment:inclusive?'inclusive':'exclusive',saleBeforeRound,roundOff,saleAmount:rbRound(saleBeforeRound+roundOff),exchangeAmount,salesReturnAmount,metalCredit,chitMappingId:chitRes.chitMappingId,chitNumber:chitRes.chitNumber,chitOrnamentType:chitRes.chitOrnamentType,chitPaid:chitRes.chitPaid,chitBonus:chitRes.chitBonus,chitDeduction:chitRes.chitDeduction,chitAmount:chitRes.chitAmount,considerChitWeight:chitRes.considerChitWeight,chitMetalWeight:chitRes.chitMetalWeight,chitUsedWeight:chitRes.chitUsedWeight,chitPrincipalUsed:chitRes.chitPrincipalUsed,chitRateBenefit:chitRes.chitRateBenefit,chitWastageDiscount:chitRes.chitWastageDiscount,chitMakingDiscount:chitRes.chitMakingDiscount,chitTotalBenefit:chitRes.chitTotalBenefit,amount,cashAdvance,collectedAmount,balance};
}
function rbInvoiceItems(sale){
  if(sale?.invoiceItems?.length)return sale.invoiceItems.map(rbItemCalc);
  if(!sale){
    const sysDef=(typeof window.glGetSystemDefaults==='function'?window.glGetSystemDefaults():{})||{};
    const defProd=(typeof rcDocs==='function'&&rcDocs('retail-product')[0]?.name)||db.products[0]||'';
    const rawPur=Number(sysDef.defaultPurity)||22;
    const purK=rawPur>24?(rawPur>=99?24:rawPur>=85?22:18):rawPur;
    const defMetal=['Gold','Silver','Platinum'].includes(sysDef.defaultMetal)?sysDef.defaultMetal:'Gold';
    return [rbItemCalc({product:defProd,metalType:defMetal,purity:purK,wastageMode:sysDef.defaultWastageMode||'percent',makingMode:sysDef.defaultMakingMode||'piece',hsn:sysDef.hsn||'',pieces:1,rate:v2RateForPurity(purK)})];
  }
  return [rbItemCalc({id:'legacy-0',product:sale.product,grossWeight:sale.weight,pieces:sale.pieces,purity:sale.purity,wastage:sale.wastage,rate:n(sale.ratePerGram)||v2RateForPurity(sale.purity),makingRate:sale.makingPerPiece,photo:sale.photo})];
}
function rbCustomerSales(id){return db.sales.filter(x=>ownerType(x)==='customer'&&(!id||x.partyId===id)&&(!window.glMatchesActiveBranch||window.glMatchesActiveBranch(x)));}
function rbRecords(kind,id){return db.payments.filter(x=>ownerType(x)==='customer'&&(x.retailKind||'receipt')===kind&&(!id||x.partyId===id)&&(!window.glMatchesActiveBranch||window.glMatchesActiveBranch(x)));}
function rbCashUsed(paymentId,excludeInvoice=''){return rbCustomerSales().filter(x=>x.id!==excludeInvoice).reduce((sum,s)=>sum+(s.advanceAllocations||[]).filter(a=>a.paymentId===paymentId).reduce((v,a)=>v+n(a.amount),0),0);}
function rbMetalUsed(paymentId,excludeInvoice=''){return rbCustomerSales().filter(x=>x.id!==excludeInvoice).reduce((sum,s)=>sum+(s.metalAllocations||[]).filter(a=>a.paymentId===paymentId).reduce((v,a)=>v+n(a.pureGrams),0),0);}
window.rbReturnUsed=function(returnId,excludeInvoice=''){if(!returnId)return 0;return rbRound(rbCustomerSales().filter(x=>x.id!==excludeInvoice).reduce((sum,s)=>sum+(s.advanceAllocations||[]).filter(a=>a.paymentId===returnId).reduce((v,a)=>v+n(a.amount),0)+(s.salesReturnAllocations||[]).filter(a=>a.returnId===returnId).reduce((v,a)=>v+n(a.amount),0),0));};
window.rbReturnUnallocatedCredit=function(rec,excludeInvoice=''){if(!rec||rec.retailKind!=='return')return 0;if(rec.appliedToSaleId&&rec.appliedToSaleId!==excludeInvoice&&!(rbCustomerSales().find(s=>s.id===rec.appliedToSaleId)?.salesReturnAllocations?.length))return 0;return rbRound(Math.max(0,n(rec.amount)-n(rec.refundAmount)-window.rbReturnUsed(rec.id,excludeInvoice)));};
window.rvSyncReturnedTag=function(rec,reversing=false){if(!rec)return;if(!Array.isArray(db.retailDocuments))db.retailDocuments=[];if(!Array.isArray(db.deletedRetailDocumentIds))db.deletedRetailDocumentIds=[];const now=new Date().toISOString();let code=String(rec.tagCode||'').trim().toLowerCase();if(!code&&rec.invoiceId&&rec.sourceItemId){const origSale=rbCustomerSales().find(s=>s.id===rec.invoiceId),origItem=origSale?rbInvoiceItems(origSale).find(i=>i.id===rec.sourceItemId):null;if(origItem?.tagCode)code=String(origItem.tagCode).trim().toLowerCase();}const tag=code?(db.retailDocuments||[]).find(d=>d&&(d.kind==='retail-tagging'||d.type==='retail-tagging')&&(String(d.tagCode||'').trim().toLowerCase()===code||String(d.huid||'').trim().toLowerCase()===code)):null;if(!reversing){if(tag){if(tag.status==='Sold'){tag.prevSoldBySaleId=tag.soldBySaleId||rec.invoiceId||'';tag.prevSoldBillNo=tag.soldBillNo||rec.invoiceNo||'';tag.prevSoldAt=tag.soldAt||'';}tag.status='In stock';tag.soldBySaleId='';tag.soldBillNo='';tag.soldAt='';tag.returnedByReturnId=rec.id;tag.returnedAt=rec.when||now;tag.updatedAt=now;}else if(rec.createLotEntry&&n(rec.returnWeight)>0){const existingIdx=db.retailDocuments.findIndex(d=>d&&(d.kind==='retail-lot'||d.type==='retail-lot')&&d.returnSourceId===rec.id),lotEntryNo=rec.lotEntryNo||('LOT-SR-'+(rec.documentNo||String(rec.id).slice(0,6)).toUpperCase()),lotDoc={id:existingIdx>=0?db.retailDocuments[existingIdx].id:crypto.randomUUID(),kind:'retail-lot',type:'retail-lot',accountType:'customer',entryNo:lotEntryNo,lotNo:lotEntryNo,date:String(rec.when||now).slice(0,10),ledgerName:'Sales Return ('+(accountName(rec.partyId,'customer')||'Customer')+')',supplier:'Sales Return ('+(accountName(rec.partyId,'customer')||'Customer')+')',entryType:'By Product',metalType:rec.metalType||'Gold',status:'Open',returnSourceId:rec.id,remarks:'Restocked from Sales Return '+(rec.documentNo||''),items:[{product:rec.product||'Jewellery',group:rec.productGroup||'General',metalType:rec.metalType||'Gold',qty:n(rec.returnPieces)||1,pieces:n(rec.returnPieces)||1,grossWeight:rbGrams(n(rec.grossWeight||rec.returnWeight)),netWeight:rbGrams(n(rec.returnWeight)),weight:rbGrams(n(rec.returnWeight))}],createdAt:existingIdx>=0?db.retailDocuments[existingIdx].createdAt:now,updatedAt:now};if(existingIdx>=0)db.retailDocuments[existingIdx]=lotDoc;else db.retailDocuments.push(lotDoc);rec.lotEntryNo=lotEntryNo;}}else{if(tag&&tag.returnedByReturnId===rec.id){const restoreSaleId=tag.prevSoldBySaleId||rec.invoiceId||'';if(restoreSaleId&&rbCustomerSales().some(s=>s.id===restoreSaleId)){tag.status='Sold';tag.soldBySaleId=restoreSaleId;tag.soldBillNo=tag.prevSoldBillNo||rec.invoiceNo||'';tag.soldAt=tag.prevSoldAt||'';}tag.returnedByReturnId='';tag.returnedAt='';tag.updatedAt=now;}const lotIds=db.retailDocuments.filter(d=>d&&(d.kind==='retail-lot'||d.type==='retail-lot')&&d.returnSourceId===rec.id).map(d=>String(d.id));for(const lid of lotIds){if(!db.deletedRetailDocumentIds.includes(lid))db.deletedRetailDocumentIds.push(lid);}if(lotIds.length)db.retailDocuments=db.retailDocuments.filter(d=>!lotIds.includes(String(d?.id||'')));}};
function rbInvoiceBalance(sale){if(!sale)return 0;const other=db.payments.filter(p=>ownerType(p)==='customer'&&p.invoiceId===sale.id&&['receipt','return'].includes(p.retailKind)).reduce((s,p)=>s+(p.retailKind==='return'?window.rbReturnUnallocatedCredit(p):n(p.amount)),0);return rbRound(n(sale.amount)-saleCollectionValue(sale)-n(sale.cashAdvanceAmount)-other);}
function rbPureWeight(sale){const calc=x=>String(x.metalType||'').toLowerCase()==='silver'?0:n(x.netWeight??x.weight)*(n(x.purity)>24?n(x.purity)/100:n(x.purity)/24);return sale.invoiceItems?.length?sale.invoiceItems.reduce((s,x)=>s+calc(x),0):calc(sale);}
function rbPurityText(sale){
  const items = sale.invoiceItems || (sale.purity ? [sale] : []);
  if(!items.length) return '—';
  const purities = items.map(x=>{
    const isSil = String(x.metalType||'').toLowerCase()==='silver' || String(x.product||'').toLowerCase().includes('silver') || String(x.productGroup||'').toLowerCase().includes('silver');
    const pVal = n(x.purity);
    return isSil ? '—' : (pVal + (String(x.purity).includes('K')||String(x.purity).includes('%')?'':(pVal>24?'%':'K')));
  });
  return [...new Set(purities)].join(' / ');
}
function rbCashChangeDue(balance,collections){
  const excess=rbRound(Math.max(0,-n(balance)));
  const cash=rbRound((collections||[]).filter(row=>String(row.method||'').trim().toLowerCase()==='cash').reduce((sum,row)=>sum+Math.max(0,n(row.amount)),0));
  return Math.min(excess,cash);
}
function rbShowCashChange(element,balance,collections){
  if(!element)return;
  const change=rbCashChangeDue(balance,collections);
  element.hidden=change<=0;
  if(change>0)element.querySelector('b').textContent=rateMoney(change);
}
function rbCollectionByMethod(sale,method){return sale.collections?.length?sale.collections.filter(x=>x.method===method).reduce((s,x)=>s+n(x.amount),0):(sale.collectedMethod||'Cash')===method?saleCollectionValue(sale):0;}
function rbCustomerSearchField(){
  return '<div class="rb-customer-search"><input type="search" autocomplete="off" placeholder="Type name or mobile number" aria-label="Search customers by name or mobile number" oninput="rbCustomerSearchInput(event)" onkeydown="rbCustomerSearchKey(event)"><div hidden data-customer-matches style="margin-top:4px;max-height:12rem;overflow:auto" aria-label="Matching customers"></div></div>';
}
function rbCustomerSearchMatches(customers,query){
  const words=String(query||'').toLowerCase().trim().split(/\s+/).filter(Boolean);
  if(!words.length)return [];
  const digits=value=>String(value||'').replace(/\D/g,'');
  const numeric=/^[+()\d\s.-]+$/.test(query)&&digits(query);
  return customers.filter(customer=>{
    const name=String(customer.name||'').toLowerCase();
    const numbers=[customer.mobile,customer.phone,customer.alternatePhone].map(digits).filter(Boolean);
    return numeric?numbers.some(number=>number.includes(numeric)):words.every(word=>name.includes(word)||(digits(word)&&/^[+()\d.-]+$/.test(word)&&numbers.some(number=>number.includes(digits(word)))));
  }).slice(0,8);
}
window.rbCustomerSearchInput=function(event){
  event.stopPropagation();
  const input=event.target,box=input.nextElementSibling,query=input.value.trim();
  const matches=rbCustomerSearchMatches(db.customers,query);
  box.hidden=!query;
  box.innerHTML=matches.length?matches.map(customer=>{
    const phone=customer.mobile||customer.phone||customer.alternatePhone;
    const label=[customer.name,phone,customer.city].filter(Boolean).join(' · ');
    return '<button type="button" data-customer-id="'+esc(customer.id)+'" style="display:block;width:100%;min-width:0;text-align:left;white-space:normal" onclick="rbSelectCustomerMatch(this)">'+esc(label)+'</button>';
  }).join(''):query?'<small role="status">No matching customer</small>':'';
};
window.rbCustomerSearchKey=function(event){
  const box=event.target.nextElementSibling;
  if(event.key==='Escape'){box.hidden=true;return;}
  const first=box.hidden?null:box.querySelector('button');
  if(event.key==='Enter')event.preventDefault();
  if(first&&(event.key==='ArrowDown'||event.key==='Enter')){
    event.preventDefault();
    if(event.key==='Enter')first.click();else first.focus();
  }
};
window.rbSelectCustomerMatch=function(button){
  const box=button.parentElement,search=box.parentElement,select=search.nextElementSibling;
  if(!select||!Array.from(select.options).some(option=>option.value===button.dataset.customerId))return;
  select.value=button.dataset.customerId;
  box.hidden=true;
  search.querySelector('input').value='';
  select.focus();
  select.dispatchEvent(new Event('change',{bubbles:true}));
};
function rbCustomerOptions(id='',empty='Select customer'){
  const list=db.customers.map(x=>({id:x.id,name:x.name+(x.city?' · '+x.city:'')}));
  return '<option value="">'+empty+'</option>'+list.map(x=>'<option value="'+esc(x.id)+'" '+(x.id===id?'selected':'')+'>'+esc(x.name)+'</option>').join('');
}
function rbOptions(items,value){return items.map(x=>'<option value="'+esc(x)+'" '+(x===value?'selected':'')+'>'+esc(x)+'</option>').join('');}
function rbKeyboard(type,extra=''){return type==='number'?' inputmode="'+(extra.includes('step="1"')?'numeric':'decimal')+'"':'';}
function rbInput(label,name,value='',type='text',extra=''){return '<label class="rb-field"><span>'+label+'</span><input name="'+name+'" type="'+type+'" value="'+esc(value)+'"'+rbKeyboard(type,extra)+' '+extra+'></label>';}
function rbMarkDirty(form){if(form)form.dataset.entryDirty='1';}
function rbDirty(){return !!document.querySelector('#customerSaleForm[data-entry-dirty="1"],#rbRecordForm[data-entry-dirty="1"]');}
function rbCanLeave(){return typeof window.glCheckCanLeave==='function'?window.glCheckCanLeave(rbDirty()):!rbDirty();}
window.rbOpen=function(section){
  if(!session||!goldleafContext?.has_access){say('Please sign in first.');return;}
  if(!RB_SECTIONS.includes(section)||!rbCanLeave())return;rbSection=section;edit=null;page='Sales Entry';render();window.scrollTo?.(0,0);};
window.rbEdit=async function(id,kind='Bill'){
  if(!session||!goldleafContext?.has_access){say('Please sign in first.');return;}
  if(!rbCanLeave())return;
  if(id&&typeof window.glRequireOtp==='function'){
    const saleObj=kind==='Bill'?rbCustomerSales().find(x=>x.id===id):null;
    const lbl=saleObj?('Bill '+(saleObj.documentNo||id.slice(0,8))):(kind+' '+String(id).slice(0,8));
    if(!(await window.glRequireOtp('otpSaleEdit','Sales Bill Edit',lbl,{cacheKey:'sale:'+id,markCache:true})))return;
  }
  rbDialog('rbHistoryPanel',false);
  rbSection=kind;
  edit=id;
  page='Sales Entry';
  render();
  document.getElementById('app')?.scrollTo(0,0);
  window.scrollTo?.(0,0);
};
function rbHeader(title){return '<header class="rb-header"><div><div class="eyebrow">GOLDLEAF · RETAIL SALES</div><h1>'+title+'</h1></div><div class="rb-tools"><button type="button" onclick="if(rbCanLeave())go(\'Dashboard\')">Home</button><button type="button" onclick="rbShowHistory()">Sales history</button><button type="button" onclick="if(rbCanLeave())go(\'Rate Book\')">Rates</button><button type="button" onclick="toggleTheme()" class="theme-toggle">'+(appTheme==='dark'?'☀':'☾')+'</button></div></header><label class="rb-mobile-section"><span>Sales section</span><select aria-label="Sales section" onchange="rbOpen(this.value);this.value=rbSection">'+RB_SECTIONS.map(x=>'<option value="'+x+'" '+(rbSection===x?'selected':'')+'>'+x+'</option>').join('')+'</select></label><nav class="rb-tabs" aria-label="Retail Sales sections">'+RB_SECTIONS.map(x=>'<button type="button" class="'+(rbSection===x?'active':'')+'" aria-current="'+(rbSection===x?'page':'false')+'" onclick="rbOpen(\''+x+'\')">'+x+'</button>').join('')+'</nav>';}
function rbModal(id,title,content,actions=''){
  const footer=actions||'<button type="button" class="primary" onclick="rbDialog(\''+id+'\',false)">Done</button>';
  return '<div id="'+id+'" class="retail-modal-backdrop rb-modal hidden" aria-hidden="true">'
    +'<section class="retail-modal" role="dialog" aria-modal="true" aria-labelledby="'+id+'Title">'
    +'<div class="retail-modal-head"><h2 id="'+id+'Title">'+title+'</h2>'
    +'<button type="button" onclick="rbDialog(\''+id+'\',false)">Close</button></div>'
    +'<div class="retail-modal-scroll">'+content+'</div>'
    +'<div class="retail-modal-actions">'+footer+'</div></section></div>';
}
window.rbDialog=function(id,open=true){const panel=document.getElementById(id);if(!panel)return;for(const p of document.querySelectorAll('.rb-modal:not(.hidden)'))if(p!==panel){p.classList.add('hidden');p.setAttribute('aria-hidden','true');}panel.classList.toggle('hidden',!open);panel.setAttribute('aria-hidden',String(!open));erpRefreshDialogState();if(open)panel.querySelector('input:not([type=hidden]),select,button')?.focus({preventScroll:true});};
const rbPreviousDialogState=window.erpRefreshDialogState;
window.erpRefreshDialogState=function(){const open=rbPreviousDialogState()||!!document.querySelector('.rb-modal:not(.hidden)');document.body.classList.toggle('retail-entry-dialog-open',open);return open;};
const rbPreviousEditCheck=window.v2HasFocusedEdit;
window.v2HasFocusedEdit=function(){return rbPreviousEditCheck()||rbDirty()||!!document.querySelector('.rb-modal:not(.hidden)');};
for(const name of ['input','change'])document.addEventListener(name,event=>{const form=event.target.closest?.('#rbRecordForm');if(form)rbMarkDirty(form);},true);
document.addEventListener('keydown',event=>{if(event.key==='Escape'){const panel=document.querySelector('.rb-modal:not(.hidden)');if(panel){event.preventDefault();rbDialog(panel.id,false);}}});

function rbAllAvailableProducts(extra=''){
  const list = [
    ...(db.products || []),
    ...(typeof rcDocs==='function' ? rcDocs('retail-product').map(p=>p.name) : []),
    ...(typeof glDocs==='function' ? glDocs('retail-product').map(p=>p.name) : []),
    ...(db.wholesaleLots || []).map(l => l.product),
    ...(typeof rcDocs==='function' ? rcDocs('retail-lot').flatMap(l => (l.items||[]).map(i=>i.product)) : []),
    extra
  ].filter(Boolean);
  return [...new Set(list)];
}
window.rbAllAvailableProducts=rbAllAvailableProducts;

function rbFindTagOrLot(raw){
  if(!raw) return null;
  const q = String(raw).trim().toLowerCase();
  const tags = typeof glDocs === 'function' ? glDocs('retail-tagging') : typeof rcDocs === 'function' ? rcDocs('retail-tagging') : (db.retailDocuments || []).filter(d => d.kind === 'retail-tagging');
  return tags.find(t => (t.tagCode && t.tagCode.toLowerCase() === q) || (t.huid && t.huid.toLowerCase() === q)) || null;
}
window.rbFindTagOrLot=rbFindTagOrLot;

function rbItemInput(key,value,type='number',extra=''){return '<input data-item="'+key+'" type="'+type+'" value="'+esc(value??'')+'"'+rbKeyboard(type,extra)+' '+extra+'>';}
function rbItemMarkup(item,index){
  const x=rbItemCalc(item),num=(key,step='.001',extra='')=>rbItemInput(key,x[key]||'', 'number','min="0" step="'+step+'" '+extra),select=(key,options)=>'<select data-item="'+key+'">'+options+'</select>',modes=(items,value)=>items.map(([v,label])=>'<option value="'+v+'" '+(v===value?'selected':'')+'>'+label+'</option>').join('');
  const isSilver=String(x.metalType||'').toLowerCase()==='silver'||String(x.product||'').toLowerCase().includes('silver')||String(x.productGroup||'').toLowerCase().includes('silver');
  return '<tbody class="rb-item" data-item-id="'+esc(x.id)+'" data-metal-type="'+(isSilver?'Silver':'Gold')+'"><tr><td class="rb-index"><span class="rb-index-num">'+(index+1)+'</span><span class="rb-index-badge">Item #'+(index+1)+' · '+(isSilver?'Silver':'Gold')+'</span></td><td class="rb-tag-cell"><div class="rc-scan-wrap"><input data-item="tagCode" value="'+esc(x.tagCode||'')+'" placeholder="Tag / HUID" autocomplete="off" onchange="rbTagRowChanged(this)"><button type="button" class="gl-scan-btn gl-scan-btn-sm" onclick="openQrScannerForTagRow(this)" title="Scan QR / Barcode" aria-label="Scan">'+(window.glScanIconSvg||'<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M2 4a2 2 0 0 1 2-2h4v2H4v4H2V4zm14-2h4a2 2 0 0 1 2 2v4h-2V4h-4V2zM2 16h2v4h4v2H4a2 2 0 0 1-2-2v-4zm18 4h-4v2h4a2 2 0 0 0 2-2v-4h-2v4zM5 8h4v4H5V8zm2 2h0v0H7v0zm8-2h4v4h-4V8zm2 2h0v0h0V10zm-8 6h4v4H7v-4zm2 2h0v0H9v0zm6-4h4v1h-4v-1zm0 3h2v1h-2v-1zm3-1h1v2h-1v-2z"/></svg>')+'</button></div></td><td class="rb-product">'+select('product',rbOptions(rbAllAvailableProducts(x.product),x.product)).replace('<select ','<select onchange="rcApplyProduct(this)" ')+'</td><td class="rb-huid-cell">'+rbItemInput('huid',x.huid,'text','placeholder="Optional" maxlength="30"')+'</td><td class="rb-pcs-cell">'+num('pieces','1','min="1" required')+'</td><td class="rb-gross-cell">'+num('grossWeight','.001','required')+'</td><td class="rb-less-cell">'+num('lessWeight')+'</td><td class="rb-net-cell"><output data-out="netWeight">'+fmt(x.netWeight)+'</output></td><td class="rb-purity-cell"><span class="rb-purity-na muted" style="display:'+(isSilver?'inline':'none')+'">—</span>'+select('purity',[...new Set([...(db.purities||[]).filter(k=>n(k)>0&&n(k)<=24),x.purity])].map(k=>'<option value="'+k+'" '+(n(k)===x.purity?'selected':'')+'>'+k+'K</option>').join('')).replace('<select ','<select '+(isSilver?'style="display:none" ':'')+'onchange="rbPurityChanged(this)" ')+'</td><td class="rb-wastage-cell">'+select('wastageMode',modes([['percent','%'],['grams','g']],x.wastageMode))+num('wastage','.01')+'</td><td class="rb-rate-cell">'+num('rate','.01','required')+'</td><td class="rb-making-cell">'+select('makingMode',modes([['piece','Per piece'],['gram','Per gram'],['fixed','Fixed']],x.makingMode))+'</td><td class="rb-making-rate-cell">'+num('makingRate','.01')+'</td><td class="rb-line-amount"><output data-out="subtotal">'+rateMoney(x.subtotal)+'</output></td><td class="rb-item-actions"><div class="gl-icon-act-bar"><button type="button" class="gl-icon-act" data-gl-ico="view" title="More item details" aria-label="More item details" aria-expanded="false" onclick="rbItemDetails(this)">👁️</button><button type="button" class="gl-icon-act danger" data-gl-ico="del" title="Remove sale item" aria-label="Remove sale item" onclick="rbRemoveItem(this)">🗑️</button></div></td></tr>'
    +'<tr class="rb-item-details hidden"><td colspan="15"><div class="rb-detail-grid">'+rbInput('Product group','unused',x.productGroup||(isSilver?'Silver jewellery':'Gold jewellery')).replace('name="unused"','data-item="productGroup"')+rbInput('Tag / barcode','unused',x.tagCode||'').replace('name="unused"','data-item="tagCode"')+rbInput('Description','unused',x.description||'').replace('name="unused"','data-item="description"')+rbInput('HSN','unused',x.hsn||'').replace('name="unused"','data-item="hsn"')+rbInput('Stone / diamond pieces','unused',x.stonePieces||0,'number','min="0" step="1"').replace('name="unused"','data-item="stonePieces"')+rbInput('Stone / diamond carats','unused',x.stoneWeight||0,'number','min="0" step=".001"').replace('name="unused"','data-item="stoneWeight"')+rbInput('Stone rate / carat · ₹','unused',x.stoneRate||0,'number','min="0" step=".01"').replace('name="unused"','data-item="stoneRate"')+rbInput('Stone charge · ₹','unused',x.stoneAmount||0,'number','min="0" step=".01"').replace('name="unused"','data-item="stoneAmount"')+rbInput('Certificate charge · ₹','unused',x.certificateCharge||0,'number','min="0" step=".01"').replace('name="unused"','data-item="certificateCharge"')+rbInput('Other item charge · ₹','unused',x.otherAmount||0,'number','min="0" step=".01"').replace('name="unused"','data-item="otherAmount"')+rbInput('Item remarks','unused',x.remarks||'').replace('name="unused"','data-item="remarks"')+'</div><p class="hint">Deduct stone or other non-gold weight in Less g. Carats above calculate the stone charge only.</p></td></tr></tbody>';
}
function rbReadItems(form){return [...form.querySelectorAll('.rb-item')].map(node=>{const item={id:node.dataset.itemId};node.querySelectorAll('[data-item]').forEach(input=>{const key=input.dataset.item,val=input.value;if(item[key]===undefined||String(item[key]).trim()===''||String(val).trim()!=='')item[key]=(String(val).trim()===''&&item[key]!==undefined)?item[key]:val;});return rbItemCalc(item);});}
document.addEventListener('input',event=>{const el=event.target;if(!el?.matches?.('.rb-item [data-item="tagCode"]'))return;el.closest('.rb-item')?.querySelectorAll('[data-item="tagCode"]').forEach(other=>{if(other!==el)other.value=el.value;});},true);
window.rbAddItem=function(){const form=document.getElementById('customerSaleForm'),table=form?.querySelector('#rbItemsTable');if(!table)return;table.querySelector('tfoot').insertAdjacentHTML('beforebegin',rbItemMarkup(rbInvoiceItems()[0],form.querySelectorAll('.rb-item').length));if(typeof window.glIconifyTableActions==='function')window.glIconifyTableActions();rbMarkDirty(form);rbRecalc(form);};
window.rbRemoveItem=function(button){const form=button.form||button.closest('form'),row=button.closest('.rb-item');if(form.querySelectorAll('.rb-item').length===1){row.insertAdjacentHTML('beforebegin',rbItemMarkup(rbInvoiceItems()[0],0));}row.remove();form.querySelectorAll('.rb-item').forEach((r,i)=>{const idx=r.querySelector('.rb-index');if(idx){const isSil=r.dataset.metalType==='Silver';idx.innerHTML='<span class="rb-index-num">'+(i+1)+'</span><span class="rb-index-badge">Item #'+(i+1)+' · '+(isSil?'Silver':'Gold')+'</span>';}});rbMarkDirty(form);rbRecalc(form);};
window.rbItemDetails=function(button){const row=button.closest('.rb-item').querySelector('.rb-item-details'),open=row.classList.toggle('hidden')===false;button.setAttribute('aria-expanded',String(open));};
window.rbPurityChanged=function(input){const row=input.closest('.rb-item');row.querySelector('[data-item="rate"]').value=v2RateForPurity(input.value).toFixed(2);rbMarkDirty(input.form);rbRecalc(input.form);};
function rbCollectionRow(x={}){const defM=(typeof window.glGetSystemDefaults==='function'&&window.glGetSystemDefaults()?.defaultPaymentMethod)||'Cash';return '<div class="rb-collection-row"><select data-collection="method" aria-label="Collection method">'+rbOptions(RB_METHODS,x.method||defM)+'</select><input data-collection="amount" type="number" inputmode="decimal" min="0" step=".01" value="'+esc(x.amount||'')+'" placeholder="Amount ₹" aria-label="Collection amount"><input data-collection="reference" value="'+esc(x.reference||'')+'" placeholder="Cheque / transaction reference" aria-label="Collection reference"><button type="button" aria-label="Remove collection" onclick="rbRemoveCollection(this)">×</button></div>';}
window.rbAddCollection=function(){const form=document.getElementById('customerSaleForm');form.querySelector('#rbCollections').insertAdjacentHTML('beforeend',rbCollectionRow());rbMarkDirty(form);};
function rbReadCollections(form){
  let rows=[...form.querySelectorAll('.rb-collection-row')].map(row=>({method:row.querySelector('[data-collection=method]')?.value||'Cash',amount:n(row.querySelector('[data-collection=amount]')?.value),reference:String(row.querySelector('[data-collection=reference]')?.value||'').trim()})).filter(x=>x.amount!==0||x.reference);
  if(!rows.length){
    const dAmt=n(form.querySelector('#rbDirectAmount')?.value||form.querySelector('#rbTotalCollectedInput')?.value);
    if(dAmt>0){
      const dMeth=form.querySelector('#rbDirectMethod')?.value||'Cash';
      const dRef=String(form.querySelector('#rbDirectRef')?.value||'').trim();
      rows=[{method:dMeth,amount:dAmt,reference:dRef}];
    }
  }
  return rows;
}
window.rbSyncDirectCollection=function(el){
  const form=el.closest('form');if(!form)return;
  const dirAmt=form.querySelector('#rbDirectAmount'),dirMeth=form.querySelector('#rbDirectMethod'),dirRef=form.querySelector('#rbDirectRef'),totIn=form.querySelector('#rbTotalCollectedInput');
  if(totIn&&dirAmt&&el!==totIn)totIn.value=dirAmt.value;
  let cRow=form.querySelector('#rbCollections .rb-collection-row');
  if(!cRow){const container=form.querySelector('#rbCollections');if(container){container.innerHTML=rbCollectionRow({method:dirMeth?.value||'Cash',amount:dirAmt?.value||0,reference:dirRef?.value||''});cRow=container.querySelector('.rb-collection-row');}}
  if(cRow){
    const rowAmt=cRow.querySelector('[data-collection="amount"]');if(rowAmt&&dirAmt)rowAmt.value=dirAmt.value;
    const rowMeth=cRow.querySelector('[data-collection="method"]');if(rowMeth&&dirMeth)rowMeth.value=dirMeth.value;
    const rowRef=cRow.querySelector('[data-collection="reference"]');if(rowRef&&dirRef)rowRef.value=dirRef.value;
  }
  rbMarkDirty(form);rbRecalc(form);
};
window.rbSyncTotalCollection=function(el){
  const form=el.closest('form');if(!form)return;
  const dirAmt=form.querySelector('#rbDirectAmount');if(dirAmt)dirAmt.value=el.value;
  let cRow=form.querySelector('#rbCollections .rb-collection-row');
  if(!cRow){const container=form.querySelector('#rbCollections');if(container){container.innerHTML=rbCollectionRow({method:form.querySelector('#rbDirectMethod')?.value||'Cash',amount:el.value||0,reference:form.querySelector('#rbDirectRef')?.value||''});cRow=container.querySelector('.rb-collection-row');}}
  if(cRow){const rowAmt=cRow.querySelector('[data-collection="amount"]');if(rowAmt)rowAmt.value=el.value;}
  rbMarkDirty(form);rbRecalc(form);
};
function rbAdvanceMarkup(sale){const id=sale?.partyId||'',exclude=sale?.id||'',cash=rbRecords('advance',id),retCredits=rbRecords('return',id).filter(p=>window.rbReturnUnallocatedCredit(p,exclude)>0||((sale?.advanceAllocations||[]).some(x=>x.paymentId===p.id))),metal=rbRecords('metal',id);return '<div id="rbAdvanceBody">'+(!id?'<p class="hint">Select a customer to see available advances &amp; return credits.</p>':'<h3>Amount advances &amp; unadjusted sales return credits</h3>'+([...cash.map(p=>{const value=n((sale?.advanceAllocations||[]).find(x=>x.paymentId===p.id)?.amount),available=rbRound(n(p.amount)-rbCashUsed(p.id,exclude)),dateLabel=p.documentNo||(p.when?p.when.replace('T',' '):(p.date||'Advance'));return '<label class="rb-allocation"><span>'+esc(dateLabel)+'<small>Advance · Available '+rateMoney(available)+'</small></span><input data-cash-advance="'+esc(p.id)+'" type="number" min="0" max="'+available+'" step=".01" value="'+(value||'')+'" placeholder="Apply ₹" aria-label="Apply amount advance"></label>';}),...retCredits.map(p=>{const value=n((sale?.advanceAllocations||[]).find(x=>x.paymentId===p.id)?.amount),available=window.rbReturnUnallocatedCredit(p,exclude),dateLabel=(p.documentNo||'SR')+(p.product?' · '+p.product:'');return '<label class="rb-allocation"><span>'+esc(dateLabel)+'<small>Sales Return Credit · Available '+rateMoney(available)+'</small></span><input data-cash-advance="'+esc(p.id)+'" type="number" min="0" max="'+available+'" step=".01" value="'+(value||'')+'" placeholder="Apply ₹" aria-label="Apply sales return credit"></label>';})].join('')||'<p class="hint">No amount advances or unadjusted return credits available.</p>')+'<h3>Metal weight advances · valued when applied</h3>'+(metal.map(p=>{const value=n((sale?.metalAllocations||[]).find(x=>x.paymentId===p.id)?.pureGrams),available=rbGrams(n(p.pureGrams)-rbMetalUsed(p.id,exclude)),dateLabel=p.documentNo||(p.when?p.when.replace('T',' '):(p.date||'Advance'));return '<label class="rb-allocation"><span>'+esc(dateLabel)+'<small>Available '+fmt(available)+' pure g</small></span><input data-metal-advance="'+esc(p.id)+'" type="number" min="0" max="'+available+'" step=".001" value="'+(value||'')+'" placeholder="Apply pure g" aria-label="Apply metal advance"></label>';}).join('')||'<p class="hint">No metal advances available.</p>')+rbInput('Agreed 24K value for applied metal · ₹/g','metalAdvanceRate',sale?.metalAdvanceRate||db.rates.gold24||0,'number','min="0" step=".01"')+'<p class="hint">Amount advances and unadjusted sales return credits settle this bill without duplicate ledger credit.</p>')+'</div>';}
function rbAllocations(form){const rate=n(form.elements.metalAdvanceRate?.value),advanceAllocations=[...form.querySelectorAll('[data-cash-advance]')].map(e=>({paymentId:e.dataset.cashAdvance,amount:n(e.value)})).filter(x=>x.amount),metalAllocations=[...form.querySelectorAll('[data-metal-advance]')].map(e=>({paymentId:e.dataset.metalAdvance,pureGrams:n(e.value),rate,amount:rbRound(n(e.value)*rate)})).filter(x=>x.pureGrams);return {advanceAllocations,metalAllocations,cashAdvance:rbRound(advanceAllocations.reduce((s,x)=>s+x.amount,0)),metalCredit:rbRound(metalAllocations.reduce((s,x)=>s+x.amount,0))};}
function rbChitSelectSafe(customerId='',selected=''){if(typeof rcChitSelect==='function')return rcChitSelect(customerId,selected);const maps=(db.retailDocuments||[]).filter(x=>x.kind==='retail-chit-mapping'&&(!customerId||x.customerId===customerId)&&((x.status||'Active')!=='Closed'||x.id===selected));return '<label>Chit Info<select name="chitMappingId"><option value="">No chit linked</option>'+maps.map(m=>'<option value="'+esc(m.id)+'" '+(m.id===selected?'selected':'')+'>'+esc(m.chitNumber)+'</option>').join('')+'</select></label>';}
function rbChitModalMarkup(customerId='',sale=null){
  const selId=sale?.chitMappingId||'';
  const details=typeof window.rcChitDetailsMarkup==='function'?window.rcChitDetailsMarkup(selId,{considerChitWeight:sale?.considerChitWeight,bonus:sale?.chitBonus,deduction:sale?.chitDeduction},'bill'):'';
  return '<p class="hint">Link this bill to the customer’s active or matured retail chit passbook. Weight chits apply rate protection, wastage/MC waivers, and deduct chit credit post-tax.</p>'
    +rbChitSelectSafe(customerId,selId).replace('<select name="chitMappingId"','<select name="chitMappingId" onchange="rbSyncChitUI(this.form,true)"')
    +'<div id="rbChitDetailsBox">'+details+'</div>';
}
window.rbSyncChitUI=function(form,resetDefaults=false){
  if(!form?.dataset.retailBill)return;
  const f=form.elements,selId=f.chitMappingId?.value||'';
  const box=form.querySelector('#rbChitDetailsBox');
  if(box&&typeof window.rcChitDetailsMarkup==='function'){
    const state=resetDefaults?{}:{considerChitWeight:f.considerChitWeight?.checked,bonus:f.chitBonus?.value,deduction:f.chitDeduction?.value};
    box.innerHTML=window.rcChitDetailsMarkup(selId,state,'bill');
  }
  rbMarkDirty(form);
  rbRecalc(form);
};
function rbGiftVoucher(code,billDate,invoiceId,amount,cashAdvance){
  if(!code)return {credit:0,id:'',code:'',error:''};
  const voucher=rcDocs('crm-voucher').find(row=>String(row.code||'').trim().toUpperCase()===code.toUpperCase());
  const fail=error=>({credit:0,id:'',code,error});
  if(!voucher)return fail('Gift voucher code was not found.');
  if(voucher.isRedeemed&&voucher.redeemedBySaleId&&voucher.redeemedBySaleId!==invoiceId)return fail('This voucher has already been redeemed.');
  if((db.sales||[]).some(row=>row&&row.accountType==='customer'&&row.id!==invoiceId&&row.giftVoucherId===voucher.id))return fail('This voucher has already been redeemed.');
  if(!billDate||!voucher.validFrom||!voucher.validTo||billDate<voucher.validFrom||billDate>voucher.validTo)return fail('Gift voucher is outside its valid dates.');
  if(amount<n(voucher.minPurchase))return fail('The bill does not meet this voucher’s minimum purchase.');
  const credit=rbRound(voucher.redeemType==='Percentage'?amount*n(voucher.amount)/100:n(voucher.amount));
  if(credit<=0||credit>rbRound(amount-cashAdvance))return fail('Voucher credit exceeds the remaining bill payable.');
  return {credit,id:voucher.id,code:voucher.code,error:''};
}
window.glGetContextSalesReturns=function(form){if(!form)return [];try{const arr=JSON.parse(form.querySelector('input[name="salesReturnItemsJson"]')?.value||'[]');return Array.isArray(arr)?arr:[];}catch(_){return [];}};
window.glSetContextSalesReturns=function(form,items){if(!form)return;let inp=form.querySelector('input[name="salesReturnItemsJson"]');if(!inp){inp=document.createElement('input');inp.type='hidden';inp.name='salesReturnItemsJson';form.appendChild(inp);}inp.value=JSON.stringify(Array.isArray(items)?items:[]);};
window.glDetachReturnPanelControls=function(section){if(!section)return;section.querySelectorAll('input,select,textarea,button').forEach(el=>el.setAttribute('form','glSrPanelDetached'));};
window.glNotifyHostReturnChanged=function(node){const hostForm=node?.closest?.('#customerSaleForm,#rcEstimateForm')||document.getElementById('customerSaleForm')||document.getElementById('rcEstimateForm');if(!hostForm)return;const fId=hostForm.getAttribute?.('id')||'';window.glDetachReturnPanelControls(hostForm.querySelector('#glSalesReturnPanel'));const run=()=>{try{if(fId==='customerSaleForm'){rbMarkDirty(hostForm);window.rbRecalc(hostForm);}else if(fId==='rcEstimateForm'){if(typeof window.rcRecalc==='function')window.rcRecalc();else if(typeof rcRecalc==='function')rcRecalc();}}catch(err){console.error('Sales return recalc failed',err);}};run();clearTimeout(hostForm._glSrTimer);hostForm._glSrTimer=setTimeout(run,0);};
window.glReadDraftReturnInPanel=function(form){
  const panel=document.getElementById('glSalesReturnPanel');
  if(!panel||!form||!form.contains(panel))return null;
  const scope=panel.querySelector('#rbRecordForm,[data-rb-record-form]');
  if(!scope)return null;
  const amt=rbRound(n(rbField(scope,'amount')?.value)),wt=rbGrams(n(rbField(scope,'returnWeight')?.value));
  if(amt<=0)return null;
  const editId=String(rbField(scope,'id')?.value||''),invoiceId=String(rbField(scope,'invoiceId')?.value||''),sourceItemId=String(rbField(scope,'sourceItemId')?.value||'');
  const sale=invoiceId?rbCustomerSales().find(x=>x.id===invoiceId):null,saleItem=sale&&sourceItemId?rbInvoiceItems(sale).find(x=>x.id===sourceItemId):null;
  const tagCode=String(rbField(scope,'tagCode')?.value||saleItem?.tagCode||'').trim();
  const product=String(rbField(scope,'product')?.value||saleItem?.product||'Sales Return').trim();
  const gstOn=rbField(scope,'returnGstEnabled')?!!rbField(scope,'returnGstEnabled').checked:(sale?!!sale.gstEnabled:true);
  const gstRate=gstOn?(n(sale?.gstRate)||3):0,taxableValue=gstOn?rbRound(amt/(1+gstRate/100)):amt,gstAmount=rbRound(amt-taxableValue);
  return {localKey:scope.dataset.localKey||'draft',returnId:editId||'',invoiceId,invoiceNo:sale?.documentNo||'',sourceItemId,tagCode,hsn:saleItem?.hsn||'7113',metalType:saleItem?.metalType||(product.toLowerCase().includes('silver')?'Silver':'Gold'),product,returnWeight:wt,grossWeight:n(saleItem?.grossWeight||wt),lessWeight:n(saleItem?.lessWeight||0),returnPieces:n(rbField(scope,'returnPieces')?.value)||(wt>0?1:0),rate:n(rbField(scope,'returnRate')?.value||saleItem?.rate||0),wastage:n(saleItem?.wastage||0),makingTotal:n(saleItem?.makingTotal||0),gstEnabled:gstOn,gstRate,taxableValue,gstAmount,cgst:sale?.gstMode==='igst'?0:rbRound(gstAmount/2),sgst:sale?.gstMode==='igst'?0:rbRound(gstAmount-rbRound(gstAmount/2)),igst:sale?.gstMode==='igst'?gstAmount:0,reason:String(rbField(scope,'reason')?.value||'').trim(),notes:String(rbField(scope,'notes')?.value||'').trim(),createLotEntry:!!rbField(scope,'createLotEntry')?.checked,amount:amt};
};
window.glComputeLiveSalesReturnData=function(form){
  const saved=window.glGetContextSalesReturns(form),draft=window.glReadDraftReturnInPanel(form);
  const filtered=draft?saved.filter(x=>(draft.returnId?x.returnId!==draft.returnId:true)&&(draft.localKey?x.localKey!==draft.localKey:true)):saved;
  const items=draft?[...filtered,draft]:saved;
  return {items,saved,draft,total:rbRound(items.reduce((s,x)=>s+n(x.amount),0)),totalWt:rbGrams(items.reduce((s,x)=>s+n(x.returnWeight),0))};
};
function rbFormTotals(form){
  const f=form.elements,collections=rbReadCollections(form),allocation=rbAllocations(form),exchange=exchangeRows(form).filter(x=>x.hasEntry),exchangeAmount=rbRound(exchange.reduce((s,x)=>s+x.amount,0));
  const chitMappingId=f.chitMappingId?.value||'',considerChitWeight=f.considerChitWeight?!!f.considerChitWeight.checked:undefined,chitBonus=f.chitBonus?f.chitBonus.value:undefined,chitDeduction=f.chitDeduction?f.chitDeduction.value:undefined;
  const srData=window.glComputeLiveSalesReturnData(form),salesReturnAmount=srData.total;
  const totals=rbBillCalc(rbReadItems(form),{discountMode:f.discountMode.value,discountValue:f.discountValue.value,gstEnabled:!!f.gstEnabled?.checked,gstRate:f.gstRate?.value,gstMode:f.gstMode?.value,taxTreatment:f.taxTreatment.value,roundMode:f.roundMode.value,exchangeAmount,salesReturnAmount,chitMappingId,considerChitWeight,chitBonus,chitDeduction,...allocation,collectedAmount:collections.reduce((s,x)=>s+x.amount,0)});
  const voucher=rbGiftVoucher(f.giftVoucherCode?.value.trim()||'',String(f.when.value||'').slice(0,10),f.id.value,totals.amount,totals.cashAdvance);
  return Object.assign(totals,{collections,exchange,salesReturnItems:srData.items,...allocation,voucher,amount:rbRound(totals.amount-voucher.credit),balance:rbRound(totals.balance-voucher.credit)});
}
function rbTotalRow(label,id,value){return '<div class="rb-total-row"><span>'+label+'</span><b id="'+id+'">'+rateMoney(value)+'</b></div>';}
window.rbOpenCustomerAdd=function(prefillArg){
  const panelId='rbAddCustomerPanel';
  document.getElementById(panelId)?.remove();

  // Auto-detect phone number or name typed in Estimation or Sales customer search input
  let rawQuery = typeof prefillArg === 'string' ? prefillArg.trim() : '';
  if(!rawQuery){
    const estInp = document.getElementById('rcQuoteCustInput');
    const estForm = document.getElementById('rcEstimateForm');
    const estCid = estForm?.elements?.customerId?.value || '';
    const estVal = String(estInp?.value || '').trim();
    if(estVal){
      const existingEst = estCid ? (db.customers || []).find(c => c.id === estCid) : null;
      const existingLbl = existingEst ? [existingEst.name, existingEst.phone].filter(Boolean).join(' · ') : '';
      if(!existingEst || (estVal !== existingEst.name && estVal !== existingLbl)) rawQuery = estVal;
    }
  }
  if(!rawQuery){
    const saleInp = document.querySelector('#customerSaleForm .rb-customer-search input[type="search"]');
    const saleVal = String(saleInp?.value || '').trim();
    if(saleVal) rawQuery = saleVal;
  }

  const digitsOnly = rawQuery.replace(/\D/g, '');
  const isPhonePrefill = digitsOnly.length >= 3 && /^[+\d\s().-]+$/.test(rawQuery);
  const prefillPhone = isPhonePrefill ? (digitsOnly.length > 10 ? digitsOnly.slice(-10) : digitsOnly) : '';
  const prefillName = (!isPhonePrefill && rawQuery) ? rawQuery : '';
  const prefillNote = prefillPhone
    ? ('Phone ' + prefillPhone + ' auto-filled — enter Customer Name & City')
    : prefillName
      ? ('Name "' + prefillName + '" auto-filled — enter Phone & City')
      : 'Quick customer registration for Estimation & Sales';

  const svgSave = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>';
  const svgCancel = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>';

  const modalHtml = '<div id="'+panelId+'" class="retail-modal-backdrop gl-cust-add-backdrop" role="dialog" aria-modal="true" aria-label="Add Customer" onclick="if(event.target===this){rbDialog(\''+panelId+'\',false);this.remove();}">'
    +'<style>'
    +'.gl-cust-add-backdrop{position:fixed;inset:0;z-index:2147482500;background:rgba(12,22,18,.54);backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center;padding:10px;overflow:hidden;box-sizing:border-box}'
    +'.gl-cust-add-card{display:flex;flex-direction:column;width:min(430px,100%);margin:auto;background:var(--white,#ffffff);color:var(--ink,#13251c);border:1.5px solid rgba(182,137,40,.46);border-radius:16px;box-shadow:0 22px 54px rgba(10,20,15,.34);overflow:hidden;box-sizing:border-box}'
    +'.gl-cust-add-head{flex:0 0 auto;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;background:linear-gradient(135deg,#0f3524 0%,#184d35 65%,#206144 100%);color:#fff;border-bottom:1px solid rgba(212,175,55,.38)}'
    +'.gl-cust-add-head-left{display:flex;align-items:center;gap:9px;min-width:0;flex:1}'
    +'.gl-cust-add-avatar{width:32px;height:32px;border-radius:9px;background:rgba(212,175,55,.22);border:1px solid rgba(212,175,55,.5);display:grid;place-items:center;font-size:16px;flex-shrink:0}'
    +'.gl-cust-add-title{font-size:14px;font-weight:800;line-height:1.2;color:#fff}'
    +'.gl-cust-add-sub{font-size:10.5px;color:#bbf7d0;margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
    +'.gl-cust-add-top-acts{display:inline-flex;align-items:center;gap:6px;flex-shrink:0}'
    +'.gl-cust-add-ico{width:34px!important;height:34px!important;min-width:34px!important;min-height:34px!important;padding:0!important;margin:0!important;border-radius:9px!important;display:inline-grid!important;place-items:center!important;cursor:pointer;flex:0 0 34px!important;transition:transform .12s ease,opacity .12s ease}'
    +'.gl-cust-add-ico.is-save{border:1.5px solid #f4cf72!important;background:linear-gradient(135deg,#d4af37,#b88728)!important;color:#0f2b1e!important;box-shadow:0 3px 10px rgba(0,0,0,.22)}'
    +'.gl-cust-add-ico.is-save:hover{transform:translateY(-1px);filter:brightness(1.06)}'
    +'.gl-cust-add-ico.is-cancel{border:1px solid rgba(255,255,255,.32)!important;background:rgba(255,255,255,.14)!important;color:#ffffff!important}'
    +'.gl-cust-add-ico.is-cancel:hover{background:rgba(220,38,38,.78)!important;border-color:#fca5a5!important}'
    +'.gl-cust-add-form{padding:11px 12px 13px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-content:start;gap:8px 9px;box-sizing:border-box;overflow:hidden}'
    +'.gl-cust-add-field{display:flex;flex-direction:column;gap:2px;min-width:0;margin:0}'
    +'.gl-cust-add-field.is-full{grid-column:1/-1}'
    +'.gl-cust-add-field>span{font-size:10.5px;font-weight:750;color:var(--muted,#4b5e54);letter-spacing:.01em}'
    +'.gl-cust-add-field input{width:100%!important;box-sizing:border-box!important;min-width:0!important;height:36px!important;min-height:36px!important;padding:4px 9px!important;border-radius:8px!important;border:1.3px solid var(--line,#d8cfbe)!important;background:var(--white,#fff)!important;color:var(--ink,#13251c)!important;font-size:13.5px!important;font-weight:600}'
    +'.gl-cust-add-field input:focus{outline:none;border-color:#0f4c32!important;box-shadow:0 0 0 2.5px rgba(15,76,50,.14)}'
    +'html[data-theme="dark"] .gl-cust-add-card{background:#1b2420;color:#eef5f0;border-color:rgba(212,175,55,.35)}'
    +'html[data-theme="dark"] .gl-cust-add-field>span{color:#a8beb1}'
    +'html[data-theme="dark"] .gl-cust-add-field input{background:#131b18!important;color:#f3efe6!important;border-color:#35443d!important}'
    +'</style>'
    +'<section class="gl-cust-add-card">'
    +'<header class="gl-cust-add-head">'
    +'<div class="gl-cust-add-head-left"><span class="gl-cust-add-avatar">👤</span><div style="min-width:0"><div class="gl-cust-add-title">Add New Customer</div><div class="gl-cust-add-sub">'+esc(prefillNote)+'</div></div></div>'
    +'<div class="gl-cust-add-top-acts">'
    +'<button type="submit" form="rbAddCustomerForm" class="gl-cust-add-ico is-save" title="Save Customer" aria-label="Save Customer">'+svgSave+'</button>'
    +'<button type="button" class="gl-cust-add-ico is-cancel" title="Cancel" aria-label="Cancel" onclick="rbDialog(\''+panelId+'\',false);document.getElementById(\''+panelId+'\')?.remove()">'+svgCancel+'</button>'
    +'</div>'
    +'</header>'
    +'<form id="rbAddCustomerForm" class="gl-cust-add-form" onsubmit="saveCustomer(event,rbUseAddedCustomer)">'
    +'<label class="gl-cust-add-field is-full"><span>Customer Name *</span><input name="name" type="text" required autocomplete="name" placeholder="e.g. Smt. Bhoomi Rani" value="'+esc(prefillName)+'"></label>'
    +'<label class="gl-cust-add-field"><span>Phone Number (WhatsApp)</span><div class="gl-wa-wrap"><input name="phone" type="tel" inputmode="numeric" maxlength="10" pattern="[0-9]{10}" title="Enter exact 10-digit numeric mobile number" autocomplete="tel" placeholder="10-digit mobile" value="'+esc(prefillPhone)+'" oninput="window.glOnWaPhoneEdit?glOnWaPhoneEdit(\'rbadd\',this):(this.value=this.value.replace(/\\D+/g,\'\').slice(0,10))">'+(window.glWaInlineBtnHtml?glWaInlineBtnHtml('rbadd','#rbAddCustomerForm input[name=phone]',prefillPhone,false):'')+'</div></label>'
    +'<label class="gl-cust-add-field"><span>2nd Mobile Number</span><input name="alternatePhone" type="tel" inputmode="numeric" maxlength="10" pattern="[0-9]{10}" title="Enter exact 10-digit numeric 2nd mobile number" placeholder="Optional 10-digit 2nd mobile" oninput="this.value=this.value.replace(/\\D+/g,\'\').slice(0,10)"></label>'
    +'<label class="gl-cust-add-field"><span>City / Town</span><input name="city" type="text" autocomplete="address-level2" placeholder="e.g. Theni, Madurai"></label>'
    +'<label class="gl-cust-add-field"><span>Address</span><input name="address" type="text" autocomplete="street-address" placeholder="Street / Area"></label>'
    +'<label class="gl-cust-add-field"><span>Notes</span><input name="notes" type="text" placeholder="Landmark / Ref"></label>'
    +'<label class="gl-cust-add-field"><span>Opening Balance \u20b9</span><span style="display:flex;gap:6px;min-width:0"><input name="openingAmount" type="number" min="0" step=".01" inputmode="decimal" placeholder="0.00" style="flex:1;min-width:0"><select name="openingSide" aria-label="Opening balance Dr or Cr" style="width:64px;flex:0 0 64px"><option value="DR">Dr</option><option value="CR">Cr</option></select></span></label>'
    +'<label class="gl-cust-add-field"><span>Opening Gold g</span><span style="display:flex;gap:6px;min-width:0"><input name="openingGold" type="number" min="0" step=".001" inputmode="decimal" placeholder="0.000" style="flex:1;min-width:0"><select name="openingGoldSide" aria-label="Opening gold Dr or Cr" style="width:64px;flex:0 0 64px"><option value="DR">Dr</option><option value="CR">Cr</option></select></span></label>'
    +'<label class="gl-cust-add-field"><span>Opening Silver g</span><span style="display:flex;gap:6px;min-width:0"><input name="openingSilver" type="number" min="0" step=".001" inputmode="decimal" placeholder="0.000" style="flex:1;min-width:0"><select name="openingSilverSide" aria-label="Opening silver Dr or Cr" style="width:64px;flex:0 0 64px"><option value="DR">Dr</option><option value="CR">Cr</option></select></span></label>'
    +'</form>'
    +'</section>'
    +'</div>';

  document.body.insertAdjacentHTML('beforeend', modalHtml);
  const f = document.getElementById('rbAddCustomerForm');
  const focusEl = prefillName ? f?.elements?.phone : f?.elements?.name;
  setTimeout(() => focusEl?.focus({ preventScroll: true }), 40);
};
window.rbUseAddedCustomer=function(customer){
  rbDialog('rbAddCustomerPanel',false);
  document.getElementById('rbAddCustomerPanel')?.remove();
  let bill=document.getElementById('customerSaleForm');
  if(!bill){
    render();
    bill=document.getElementById('customerSaleForm');
  }
  if(!bill?.dataset.retailBill)return;
  const {partyId,deliveryId}=bill.elements;
  partyId.innerHTML=rbCustomerOptions(customer.id);
  deliveryId.innerHTML=rbCustomerOptions(deliveryId.value,'Same as billing customer');
  syncSaleAccount(bill);
  partyId.focus({preventScroll:true});
};

function rbBillView(){
  const sale=rbCustomerSales().find(x=>x.id===edit),items=rbInvoiceItems(sale),customer=db.customers.find(x=>x.id===sale?.partyId)||{},exchange=sale?.oldGoldItems?.length?sale.oldGoldItems:[{}],collections=sale?.collections?.length?sale.collections:sale?.collectedAmount?[{method:sale.collectedMethod||'Cash',amount:sale.collectedAmount,reference:sale.collectedReference}]:[{}],col0=collections[0]||{},date=sale?.when||rbNow(),number=sale?.documentNo||'';
  if(!db.customers.length){
    return '<div class="retail-sale-screen rb-screen rb-bill-screen">'+rbHeader('Sales bill')
      +'<section class="panel empty"><h2>Register your first customer</h2>'
      +'<p>Add a customer in Register to start a sales bill.</p>'
      +'<button type="button" class="primary" onclick="rbOpenCustomerAdd()">＋ Add customer</button></section>'
      +rbSalesHistorySection()+'</div>';
  }
  const gst=pdfGSTEntryMarkup(sale).replace('<p class="hint">Taxable value:', '<label class="rb-field"><span>GST treatment</span><select name="taxTreatment"><option value="exclusive" '+(sale?.taxTreatment!=='inclusive'?'selected':'')+'>Add GST to price</option><option value="inclusive" '+(sale?.taxTreatment==='inclusive'?'selected':'')+'>Price includes GST</option></select></label><p class="hint">Taxable value:');
  return '<div id="retailSaleScreen" class="retail-sale-screen rb-screen rb-bill-screen">'+rbHeader(sale?'Edit sales bill':'New sales bill')+'<form id="customerSaleForm" class="rb-form" data-retail-bill="2" oninput="rbRecalc(this)" onchange="rbRecalc(this)" onsubmit="saveSale(event)"><input name="id" type="hidden" value="'+esc(sale?.id||'')+'"><input name="accountType" type="hidden" value="customer"><input name="place" type="hidden" value="'+esc(customer?.city||'')+'"><input name="amount" type="hidden"><input name="salesReturnItemsJson" type="hidden" value="'+esc(JSON.stringify(sale?.salesReturnItems||[]))+'"><input name="sourceQuoteId" type="hidden" value="'+esc(sale?.sourceQuoteId||'')+'"><input name="sourceQuoteNo" type="hidden" value="'+esc(sale?.sourceQuoteNo||'')+'"><input name="excessAdvanceAmount" type="hidden" value=""><input name="excessAdvanceMethod" type="hidden" value=""><section class="rb-account panel"><div class="rb-section-head"><h2>Bill details</h2></div><div class="rb-account-grid">'+rbInput('Bill number · optional','documentNo',number,'text','maxlength="60" placeholder="Auto after saving"')+rbInput('Bill date & time *','when',date,'datetime-local','required')+'<div class="rb-field"><div class="rb-customer-field-label"><label for="rbBillingCustomer">Billing customer *</label><button type="button" onclick="rbOpenCustomerAdd()">＋ Add customer</button></div>'+rbCustomerSearchField()+'<select id="rbBillingCustomer" name="partyId" required onchange="syncSaleAccount(this.form)">'+rbCustomerOptions(sale?.partyId)+'</select></div><label class="rb-field"><span>Delivery customer</span><select name="deliveryId">'+rbCustomerOptions(sale?.deliveryId,'Same as billing customer')+'</select></label><div class="rb-contact"><div class="rb-contact-card rb-contact-city"><label class="rb-contact-lbl">City</label><span id="rbCustomerCity">'+esc(customer?.city||'—')+'</span></div><div class="rb-contact-card rb-contact-phone"><label class="rb-contact-lbl">Phone</label><small id="rbCustomerPhone">'+esc(customer?.phone||'Select customer')+'</small></div></div></div><details class="rb-bill-details"><summary>More bill details</summary><div class="rb-detail-grid"><label class="rb-field"><span>Sales type</span><select name="salesType">'+rbOptions(['Counter sale','Order delivery','Other'],sale?.salesType||'Counter sale')+'</select></label><label class="rb-field"><span>Payment terms</span><select name="paymentTerms">'+rbOptions(['Immediate','7 Days','15 Days','30 Days','Custom'],sale?.paymentTerms||'Immediate')+'</select></label>'+rbInput('Due date','dueDate',sale?.dueDate||'','date')+rbInput('Counter','counter',sale?.counter||'')+rbInput('Salesperson','salesperson',sale?.salesperson||'')+rbInput('Place of supply','placeOfSupply',sale?.placeOfSupply||'')+rbInput('Reference','reference',sale?.reference||'')+rbInput('Bill notes','notes',sale?.notes||'')+'<label class="rb-field"><span>Product photo</span><input type="file" name="photo" accept="image/*"></label></div></details></section><section class="rb-items panel"><div class="rb-section-head"><h2>Jewellery items</h2><div><span id="rbItemCount">'+items.length+' item(s)</span><button type="button" onclick="rbAddItem()">＋ Add item</button></div></div><div class="rb-tag-field-unified"><span class="rb-tag-field-prefix" aria-hidden="true">🏷</span><input id="rbQuickTagInput" type="text" placeholder="Scan tag / HUID" autocomplete="off" onkeydown="rbQuickTagKey(event,this)"><button type="button" class="gl-scan-btn gl-scan-btn-embedded" onclick="openQrScannerForQuickTag()" title="Scan QR / Barcode with Camera" aria-label="Scan QR / Barcode">'+(window.glScanIconSvg||'<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M2 4a2 2 0 0 1 2-2h4v2H4v4H2V4zm14-2h4a2 2 0 0 1 2 2v4h-2V4h-4V2zM2 16h2v4h4v2H4a2 2 0 0 1-2-2v-4zm18 4h-4v2h4a2 2 0 0 0 2-2v-4h-2v4zM5 8h4v4H5V8zm2 2h0v0H7v0zm8-2h4v4h-4V8zm2 2h0v0h0V10zm-8 6h4v4H7v-4zm2 2h0v0H9v0zm6-4h4v1h-4v-1zm0 3h2v1h-2v-1zm3-1h1v2h-1v-2z"/></svg>')+'</button><button type="button" class="gl-add-tag-btn" onclick="rbQuickTagBtnClick(this)" title="Load Tag into Bill" aria-label="Add Tag">＋ Add Tag</button></div><div class="rb-item-scroll" role="region" aria-label="Jewellery items table" tabindex="0"><table id="rbItemsTable"><thead><tr>'+['No.','Tag / Barcode','Product','HUID','Pcs','Gross g','Less g','Net g','Purity','Wastage','Rate / g ₹','Making by','Making ₹','Amount ₹','Actions'].map(x=>'<th>'+x+'</th>').join('')+'</tr></thead>'+items.map(rbItemMarkup).join('')+'<tfoot><tr><td colspan="4">Totals</td><td id="rbTotalPieces"></td><td id="rbGrossWeight"></td><td id="rbLessWeight"></td><td id="rbNetWeight"></td><td></td><td id="rbWastageWeight"></td><td colspan="2"></td><td id="rbMakingTotal"></td><td id="rbItemsValue"></td><td></td></tr></tfoot></table></div></section><div class="rb-settlement"><section class="panel rb-adjustments"><div class="rb-section-head"><h2>Adjustments & receipts</h2></div><div class="rb-adjustment-grid"><button id="oldGoldToggle" type="button" class="exchange-toggle" aria-expanded="false" onclick="toggleOldGold(true)"><span>Old Gold Exchange</span><b id="rbExchangeBadge">'+rateMoney(sale?.exchangeAmount||0)+'</b></button><button id="rbReturnToggle" type="button" class="exchange-toggle" aria-expanded="false" aria-controls="glSalesReturnPanel" onclick="rbOpenReturnPanel(this)"><span>Sales Return</span><b id="rbReturnBadge">'+rateMoney(sale?.salesReturnAmount||0)+'</b></button><button id="rbChitToggle" type="button" class="exchange-toggle" onclick="rbDialog(\'rbChitPanel\')"><span>Chit Info</span><b id="rbChitBadge">'+(sale?.chitNumber?esc(sale.chitNumber):'Select')+'</b></button><button id="retailGSTToggle" type="button" class="exchange-toggle erp-gst-toggle" aria-expanded="false" onclick="toggleRetailGST(true)">＋ Add GST</button><button type="button" class="exchange-toggle rb-collection-toggle-highlight" onclick="rbDialog(\'rbCollectionsPanel\')"><span>💰 Split Payments</span><b id="rbCollectedBadge">'+rateMoney(sale?.collectedAmount||0)+'</b></button><button type="button" onclick="rbDialog(\'rbAdvancesPanel\')"><span>Apply advances</span><b id="rbAdvanceBadge">'+rateMoney(sale?.cashAdvanceAmount||0)+'</b></button></div><div id="rbOldGoldSummaryBanner" class="rb-og-summary-banner '+(n(sale?.exchangeAmount)>0?'':'hidden')+'"><span>Purchase Value: <b id="rbOgSumPurch">'+rateMoney(sale?.saleAmount||0)+'</b></span><span class="rb-og-sum-op">−</span><span>Old Gold: <b id="rbOgSumCredit" style="color:#92400e">'+rateMoney(sale?.exchangeAmount||0)+'</b></span><span class="rb-og-sum-op">=</span><span>Total Amount: <b id="rbOgSumNet" style="color:var(--green,#143d2b)">'+rateMoney(sale?.amount||0)+'</b></span></div><div class="rb-direct-collection-panel"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:8px"><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><span class="rb-collection-highlight-badge">💰 PAYMENT COLLECTION</span><b style="font-size:14px;color:#18392a;font-weight:800">Collected Amount / Payment Received</b></div><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><div class="rb-collection-live-total-wrap"><span class="rb-collection-live-label">Total Collected:</span><b id="rbDirectTotalDisplay" class="rb-collection-live-val">'+rateMoney(sale?.collectedAmount||0)+'</b> <span id="rbCashChangeDue" hidden aria-live="polite">Cash change to give <b>₹ 0.00</b></span></div><button type="button" style="font-size:11.5px;padding:5px 11px;font-weight:750;border-radius:6px;background:#18392a;color:#fff;border:none;cursor:pointer" onclick="rbDialog(\'rbCollectionsPanel\')">＋ Split multiple methods</button></div></div><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px"><label class="rb-field" style="margin:0"><span style="font-size:12px;font-weight:800;color:#18392a">Collected amount · ₹ *</span><input id="rbDirectAmount" class="rb-direct-amount-input" type="number" inputmode="decimal" min="0" step=".01" placeholder="0.00" value="'+(col0.amount>0?col0.amount:'')+'" oninput="rbSyncDirectCollection(this)"></label><label class="rb-field" style="margin:0"><span style="font-size:12px;font-weight:700;color:#18392a">Payment method</span><select id="rbDirectMethod" style="height:38px;font-weight:600;border:1.5px solid #2e7d32;border-radius:6px" onchange="rbSyncDirectCollection(this)">'+rbOptions(RB_METHODS,col0.method||'Cash')+'</select></label><label class="rb-field" style="margin:0"><span style="font-size:12px;font-weight:700;color:#18392a">Reference / Txn ID</span><input id="rbDirectRef" style="height:38px;border:1.5px solid #bbb;border-radius:6px" type="text" placeholder="UPI Ref / Cheque #" value="'+esc(col0.reference||'')+'" oninput="rbSyncDirectCollection(this)"></label></div></div></section><aside class="panel rb-totals"><div class="rb-section-head"><h2>Bill totals</h2></div><div class="rb-discount-controls"><label class="rb-field"><span>Discount by</span><select name="discountMode">'+[['amount','Amount ₹'],['percent','Percentage %'],['gram','₹ per gram']].map(([v,label])=>'<option value="'+v+'" '+((sale?.discountMode||'amount')===v?'selected':'')+'>'+label+'</option>').join('')+'</select></label>'+rbInput('Discount','discountValue',sale?.discountValue??sale?.discount??0,'number','min="0" step=".01"')+'</div><div class="rb-totals-scroll">'+rbTotalRow('Gold value','saleGoldAmount',0)+rbTotalRow('Wastage','saleWastageAmount',0)+rbTotalRow('Making charges','saleMakingAmount',0)+rbTotalRow('Stone / other charges','rbStoneAmount',0)+'<div class="rb-total-row hidden" id="rbChitBenefitRow" style="font-size:12px;color:#047857;background:#f0fdf4;padding:4px 8px;border-radius:6px"><span id="rbChitBenefitLabel">Chit wt & waivers saved</span><b id="rbChitBenefitVal">₹ 0.00</b></div>'+rbTotalRow('Before discount','saleSubtotal',0)+rbTotalRow('Discount','rbDiscountAmount',0)+rbTotalRow('GST','rbGSTAmount',0)+rbTotalRow('Sale value','saleAfterDiscount',0)+rbTotalRow('Old gold credit','saleExchangeAmount',0)+rbTotalRow('Sales return credit (−)','rbSalesReturnAmount',0)+rbTotalRow('Metal advance credit','rbMetalCredit',0)+rbTotalRow('Chit amount less (−)','rbChitAmount',0)+'<label class="rb-round"><span>Round off</span><select name="roundMode">'+rbOptions(['none','nearest','down','up'],sale?.roundMode||'none')+'</select><b id="rbRoundAmount">₹ 0.00</b></label>'+'<div class="rb-total-row">'+rbInput('Gift voucher code','giftVoucherCode',sale?.giftVoucherCode||'','text','maxlength="100" autocomplete="off"')+'<b id="rbGiftVoucherCredit"></b></div><small id="rbGiftVoucherStatus" role="status"></small>'+rbTotalRow('Net payable','rbNetPayable',0)+rbTotalRow('Amount advance applied','rbCashAdvance',0)+'<label class="rb-total-row rb-collected-row"><span>💵 Collected now</span><span class="rb-total-input-wrap"><b>₹</b><input id="rbTotalCollectedInput" type="number" inputmode="decimal" min="0" step=".01" placeholder="0.00" value="'+(col0.amount>0?col0.amount:'')+'" oninput="rbSyncTotalCollection(this)"></span><b id="saleCollectedAmount" class="rb-total-collected-badge">'+rateMoney(sale?.collectedAmount||0)+'</b></label></div><div class="rb-balance rb-balance-due"><div class="rb-balance-header"><span id="saleBalanceLabel">Balance to collect</span><small class="rb-balance-sub">Net balance to pay</small></div><b id="saleBalanceAmount">₹ 0.00</b><div class="rb-balance-breakdown"><span>Bill Total: <b id="rbBalanceBillTotal">₹ 0.00</b></span><span class="rb-balance-sep">•</span><span>Collected: <b id="rbBalanceCollected" class="rb-balance-col-val">₹ 0.00</b></span></div></div></aside></div><div class="rb-bill-actions rp-print-actions"><button type="button" class="primary" onclick="rbPrintCurrent()">View PDF</button><button type="button" class="rb-pill-btn" onclick="rbPrintCurrent(\'detailed\')">A4 Detailed</button><button type="button" class="rb-pill-btn" onclick="rbPrintCurrent(\'compact-a5-p\')">A5 Slip</button><button type="button" class="rb-pill-btn" onclick="rbPrintCurrent(\'thermal-80\')">80mm POS</button><button type="button" class="rb-pill-btn" onclick="rbPrintCurrent(\'thermal-58\')">58mm POS</button><button type="submit" name="action" value="save" class="primary">Save bill</button><button type="submit" name="action" value="print">Save & Print</button>'+(sale?.id?'<button type="button" class="rb-delete-btn" onclick="rbDeleteSale(\''+esc(sale.id)+'\')">Delete bill</button>':'')+'</div>'
    +gst+'<div id="oldGoldPanel" class="retail-modal-backdrop hidden" aria-hidden="true"><section class="retail-modal" role="dialog" aria-modal="true" aria-labelledby="oldGoldTitle"><div class="retail-modal-head" style="background:#0f4c32;color:#ffffff"><div><h2 id="oldGoldTitle" style="color:#ffffff !important;margin:0">Old Gold Exchange</h2><p style="color:rgba(255,255,255,.86);margin:2px 0 0">Testing purity is entered manually from 1 to 100, including decimals.</p></div><button type="button" style="background:rgba(255,255,255,.16);color:#ffffff;border-color:rgba(255,255,255,.35)" onclick="toggleOldGold(false)">Close</button></div><div class="retail-modal-scroll"><button type="button" onclick="addExchangeLine()">＋ Add item</button><div id="oldGoldLines">'+exchange.map(exchangeLineMarkup).join('')+'</div><div class="exchange-total">Old gold credit <b id="exchangeAmountTotal">₹ 0.00</b></div><div id="rbOgModalFormula" class="rb-og-modal-formula"><span>Purchase Value: <b id="rbOgModalPurch">₹ 0.00</b></span><span>− Old Gold: <b id="rbOgModalCredit">₹ 0.00</b></span><span>= Total Amount: <b id="rbOgModalNet">₹ 0.00</b></span></div><p class="hint">Pure gold: <b id="exchangePureTotal">0.000 g</b></p></div><div class="retail-modal-actions"><button type="button" class="primary" onclick="rbRecalc(document.getElementById(\'customerSaleForm\'));toggleOldGold(false)">Done</button></div></section></div>'
    +rbModal('rbChitPanel','Chit Info',rbChitModalMarkup(sale?.partyId||'',sale))
    +rbModal('rbCollectionsPanel','Collections','<p class="hint">Enter each amount received. Cheque and digital references can be recorded separately.</p><div id="rbCollections">'+collections.map(rbCollectionRow).join('')+'</div><button type="button" onclick="rbAddCollection()">＋ Add collection method</button><div class="exchange-total">Total collected <b id="rbCollectionsTotal">₹ 0.00</b></div>')
    +rbModal('rbAdvancesPanel','Apply customer advances',rbAdvanceMarkup(sale))+'</form>'+rbSalesHistorySection()+'</div>';
}
window.rbRecalc=function(form){if(!form?.dataset.retailBill)return;const t=rbFormTotals(form),set=(id,value)=>{const el=form.querySelector('#'+id);if(el)el.textContent=value;},money=(id,value)=>set(id,rateMoney(value));form.querySelectorAll('.rb-item').forEach((row,i)=>{for(const key of ['netWeight','subtotal']){const out=row.querySelector('[data-out="'+key+'"]');if(out)out.textContent=key==='subtotal'?rateMoney(t.rows[i][key]):fmt(t.rows[i][key]);}});for(const [id,key] of Object.entries({saleGoldAmount:'goldAmount',saleWastageAmount:'wastageAmount',saleMakingAmount:'makingTotal',saleSubtotal:'subtotal',rbDiscountAmount:'discount',rbGSTAmount:'gstAmount',saleAfterDiscount:'saleAmount',saleExchangeAmount:'exchangeAmount',rbMetalCredit:'metalCredit',rbChitAmount:'chitAmount',rbRoundAmount:'roundOff',rbNetPayable:'amount',rbCashAdvance:'cashAdvance',saleCollectedAmount:'collectedAmount',rbCollectedBadge:'collectedAmount',rbCollectionsTotal:'collectedAmount',rbExchangeBadge:'exchangeAmount',exchangeAmountTotal:'exchangeAmount',rbReturnBadge:'salesReturnAmount'}))money(id,t[key]);set('rbSalesReturnAmount',t.salesReturnAmount>0?'− '+rateMoney(t.salesReturnAmount):rateMoney(0));const dirAmtEl=form.querySelector('#rbDirectAmount'),totAmtEl=form.querySelector('#rbTotalCollectedInput'),colRows=form.querySelectorAll('#rbCollections .rb-collection-row');if(colRows.length<=1){if(dirAmtEl&&document.activeElement!==dirAmtEl)dirAmtEl.value=t.collectedAmount>0?t.collectedAmount:'';if(totAmtEl&&document.activeElement!==totAmtEl)totAmtEl.value=t.collectedAmount>0?t.collectedAmount:'';}money('rbStoneAmount',t.stoneAmount+t.otherAmount);money('rbAdvanceBadge',t.cashAdvance+t.metalCredit);money('rbDirectTotalDisplay',t.collectedAmount);rbShowCashChange(form.querySelector('#rbCashChangeDue'),t.balance,t.collections);money('rbBalanceBillTotal',t.amount);money('rbBalanceCollected',t.collectedAmount);money('saleBalanceAmount',Math.abs(t.balance));const ogSumBar=form.querySelector('#rbOldGoldSummaryBanner');if(ogSumBar)ogSumBar.classList.toggle('hidden',!(t.exchangeAmount>0));money('rbOgSumPurch',t.saleBeforeRound||t.saleWithGST);money('rbOgSumCredit',t.exchangeAmount);money('rbOgSumNet',t.amount);money('rbOgModalPurch',t.saleBeforeRound||t.saleWithGST);money('rbOgModalCredit',t.exchangeAmount);money('rbOgModalNet',t.amount);money('rbGiftVoucherCredit',t.voucher.credit);set('rbGiftVoucherStatus',t.voucher.error|| (t.voucher.credit?'Gift voucher applied':''));set('rbChitBadge',t.chitMappingId?(t.chitNumber+' · −'+rateMoney(t.chitAmount)+(t.chitUsedWeight>0?' · '+fmt(t.chitUsedWeight)+'g':'')):'Select');const chitBenRow=form.querySelector('#rbChitBenefitRow');if(chitBenRow){const ben=n(t.chitTotalBenefit);chitBenRow.classList.toggle('hidden',!(t.chitUsedWeight>0||ben!==0));chitBenRow.style.color=ben<0?'#b45309':'#047857';chitBenRow.style.background=ben<0?'#fffbeb':'#f0fdf4';set('rbChitBenefitLabel',t.chitUsedWeight>0?(ben<0?'Chit wt '+fmt(t.chitUsedWeight)+'g & waivers (rate < avg)':'Chit wt '+fmt(t.chitUsedWeight)+'g & waivers'):'Chit waivers & bonus');set('rbChitBenefitVal',ben<0?'− '+rateMoney(Math.abs(ben)):rateMoney(ben));}if(typeof window.rcUpdateChitLiveBox==='function')window.rcUpdateChitLiveBox(form,t,'bill');set('saleBalanceLabel',t.balance<0?'Customer credit':t.balance===0?'✓ Balance settled':'Balance to collect');const balSub=form.querySelector('.rb-balance-sub');if(balSub)balSub.textContent=t.balance<0?'Refund / advance excess':t.balance===0?'All dues settled':'Net balance to collect';const balBox=form.querySelector('.rb-balance');if(balBox){balBox.classList.remove('rb-balance-paid','rb-balance-due','rb-balance-credit');if(t.balance===0)balBox.classList.add('rb-balance-paid');else if(t.balance>0)balBox.classList.add('rb-balance-due');else balBox.classList.add('rb-balance-credit');}set('rbItemCount',t.rows.length+' item(s)');set('rbTotalPieces',t.pieces);set('rbGrossWeight',fmt(t.grossWeight));set('rbNetWeight',fmt(t.weight));set('rbLessWeight',fmt(t.rows.reduce((sum,row)=>sum+n(row.lessWeight),0)));set('rbWastageWeight',fmt(t.rows.reduce((sum,row)=>sum+n(row.wastageGrams),0)));money('rbMakingTotal',t.makingTotal);money('rbItemsValue',t.subtotal);set('exchangePureTotal',fmt(t.exchange.reduce((s,x)=>s+x.pureGrams,0))+' g');money('retailTaxableValue',t.taxableValue);money('retailGSTAmount',t.gstAmount);set('retailGSTSplit',t.gstMode==='igst'?'IGST '+rateMoney(t.igst):'CGST '+rateMoney(t.cgst)+' + SGST '+rateMoney(t.sgst));form.querySelector('.retail-gst-options')?.classList.toggle('hidden',!t.gstEnabled);form.elements.amount.value=t.amount.toFixed(2);erpSyncGSTButton(form);};

function rbValidateBill(form,t,forSave=true){
  const f=form.elements,id=f.id.value,customer=f.partyId.value;if(!account(customer,'customer'))return 'Select a registered customer.';
  if(t.voucher?.error)return t.voucher.error;
  if(!t.rows.length)return 'Add at least one jewellery item.';
  for(let i=0;i<t.rows.length;i++){
    const x=t.rows[i];
    const prod=typeof window.glFindProductRecord==='function'?window.glFindProductRecord(x.product,x.productId):null;
    const hasServiceCharge=(n(x.makingTotal)+n(x.stoneAmount)+n(x.otherAmount))>0;
    const allowZero=!!prod?.isAllowZeroValue,isRepair=!!prod?.isRepairProduct;
    if(!x.product||(!isRepair&&(x.grossWeight<=0||x.netWeight<=0))||(isRepair&&x.grossWeight<0)||(isRepair&&x.grossWeight===0&&!hasServiceCharge&&!allowZero)||x.lessWeight<0||x.purity<=0||x.purity>100||!Number.isInteger(x.pieces)||x.pieces<1||(x.rate<=0&&!hasServiceCharge&&!allowZero)||x.wastage<0||x.makingRate<0||n(x.stoneWeight)<0||n(x.stoneRate)<0||n(x.certificateCharge)<0||x.otherAmount<0)return 'Check product, weight, purity, pieces and charges in item '+(i+1)+'.';
    if(prod){
      if(prod.huidMandatory&&!String(x.huid||'').trim())return 'Item '+(i+1)+' ('+x.product+') requires a HUID code (HUID mandatory).';
      if(n(prod.minRate)>0&&x.rate>0&&x.rate<n(prod.minRate))return 'Item '+(i+1)+' ('+x.product+') rate ₹'+x.rate+' is below minimum rate ₹'+n(prod.minRate)+'.';
      const touchPct=x.purity<=24?(x.purity*100/24):x.purity;
      if(n(prod.minTouch)>0&&x.purity>0&&touchPct<n(prod.minTouch)-0.05)return 'Item '+(i+1)+' ('+x.product+') purity/touch '+touchPct.toFixed(1)+'% is below minimum '+n(prod.minTouch)+'%.';
      if(n(prod.minMcAmount)>0&&n(x.makingTotal)<n(prod.minMcAmount))return 'Item '+(i+1)+' ('+x.product+') making charge ₹'+n(x.makingTotal)+' is below minimum ₹'+n(prod.minMcAmount)+'.';
      if(n(prod.minMcRate)>0&&x.makingMode==='gram'&&n(x.makingRate)<n(prod.minMcRate))return 'Item '+(i+1)+' ('+x.product+') making rate ₹'+n(x.makingRate)+'/g is below minimum ₹'+n(prod.minMcRate)+'/g.';
      if(n(prod.salesMaxLess)>0&&x.lessWeight>0){
        if(prod.salesMaxLessType==='grams'){
          if(x.lessWeight>n(prod.salesMaxLess)+0.0005)return 'Item '+(i+1)+' ('+x.product+') less weight '+x.lessWeight.toFixed(3)+' g exceeds max '+n(prod.salesMaxLess)+' g.';
        }else if(x.grossWeight>0){
          const lessPct=(x.lessWeight/x.grossWeight)*100;
          if(lessPct>n(prod.salesMaxLess)+0.05)return 'Item '+(i+1)+' ('+x.product+') less weight '+lessPct.toFixed(1)+'% exceeds max '+n(prod.salesMaxLess)+'%.';
        }
      }
      if(Array.isArray(prod.salesRequiredFields)&&prod.salesRequiredFields.length){
        const reqMissing=prod.salesRequiredFields.find(req=>{
          if(req==='Tag / Barcode')return !String(x.tagCode||'').trim();
          if(req==='HUID')return !String(x.huid||'').trim();
          if(req==='Pieces')return n(x.pieces)<1;
          if(req==='Gross weight')return n(x.grossWeight)<=0;
          if(req==='Less weight')return n(x.lessWeight)<=0;
          if(req==='Purity')return n(x.purity)<=0;
          if(req==='Wastage')return n(x.wastage)<=0;
          if(req==='Making charge')return n(x.makingTotal)<=0&&n(x.makingRate)<=0;
          if(req==='Stone details')return n(x.stoneWeight)<=0&&n(x.stonePieces)<=0&&n(x.stoneAmount)<=0;
          return false;
        });
        if(reqMissing)return 'Item '+(i+1)+' ('+x.product+') requires "'+reqMissing+'" per Product settings.';
      }
    }
  }
  const tagCodes=t.rows.map(x=>String(x.tagCode||'').trim().toLowerCase()).filter(Boolean);if(new Set(tagCodes).size!==tagCodes.length)return 'The same tag cannot appear twice on one bill.';
  for(const row of t.rows){
    const code=String(row.tagCode||'').trim().toLowerCase();
    if(!code)continue;
    const tag=rcDocs('retail-tagging').find(x=>String(x.tagCode||'').trim().toLowerCase()===code);
    if(tag?.supplierReturnId)return 'Tag '+tag.tagCode+' was returned to its supplier.';
    if(tag&&/transit|issued|removed|reserved/i.test(String(tag.status||'')))return 'Tag '+tag.tagCode+' is currently '+tag.status+' and cannot be billed.';
    if(tag&&typeof window.rvTagRemaining==='function'){
      const rem=window.rvTagRemaining(tag,id);
      if(rem.isPartial){
        if(rem.remNet<=0.0005||rem.remPieces<=0)return 'Tag '+tag.tagCode+' has no remaining stock left (fully sold).';
        if(rem.origPieces>1&&n(row.pieces)>rem.remPieces)return 'Tag '+tag.tagCode+' only has '+rem.remPieces+' pcs remaining (entered '+n(row.pieces)+').';
        if(n(row.netWeight)>rem.remNet+0.001||n(row.grossWeight)>rem.remGross+0.001)return 'Tag '+tag.tagCode+' only has '+rem.remNet.toFixed(3)+' g remaining (entered '+n(row.netWeight).toFixed(3)+' g).';
      }else if(tag.status==='Sold'&&tag.soldBySaleId!==id){
        return 'Tag '+tag.tagCode+' is already sold.';
      }
    }else if(tag?.status==='Sold'&&tag.soldBySaleId!==id){
      return 'Tag '+tag.tagCode+' is already sold.';
    }
    if(tag?.supplierPartialReturnId&&(n(row.pieces)!==n(tag.pieces)||Math.abs(n(row.netWeight)-n(tag.netWeight))>.0005)){
      return 'Tag '+tag.tagCode+' was partly returned. Select the tag again to use its remaining pieces and weight.';
    }
  }
  if(n(f.discountValue.value)<0||t.discount>t.discountBase+.001)return 'Discount cannot exceed net payable before discount.';
  if(t.gstEnabled&&(t.gstRate<=0||t.gstRate>100))return 'Enter a GST percentage above 0 and up to 100, or remove GST.';
  for(const x of t.exchange)if(!x.product||!x.purity||x.weight<=0||x.testingPurity<1||x.testingPurity>100||x.rate<=0)return 'Complete each old gold item. Testing purity must be from 1 to 100.';
  if(t.chitMappingId){const m=rcDocs('retail-chit-mapping').find(x=>x.id===t.chitMappingId);if(!m||m.customerId!==customer)return 'Selected chit passbook does not belong to this customer.';if((m.status||'Active')==='Closed'&&m.settledBySaleId!==id)return 'Chit passbook '+m.chitNumber+' is already closed/redeemed.';if(t.chitBonus<0||t.chitDeduction<0)return 'Chit bonus and deduction cannot be negative.';}
  if(t.collections.some(x=>x.amount<0||!RB_METHODS.includes(x.method)))return 'Check each collection amount and method.';
  for(const sr of (t.salesReturnItems||[])){if(n(sr.amount)<=0)return 'Sales return credit must be greater than zero.';if(sr.invoiceId&&sr.sourceItemId){const origSale=rbCustomerSales().find(x=>x.id===sr.invoiceId);if(origSale){const lim=rbReturnLimit(origSale,sr.sourceItemId,sr.returnId||sr.localKey||'',form);const srRate=n(origSale.gstRate)||3;const maxSrAmt=(!origSale.gstEnabled&&sr.gstEnabled)?rbRound(lim.amount*(1+srRate/100)):lim.amount;if(n(sr.returnWeight)>lim.weight+.0005||n(sr.amount)>maxSrAmt+.05)return 'Sales return exceeds the remaining returnable weight or value on bill '+(origSale.documentNo||'')+'.';}}}
  for(const a of t.advanceAllocations){const p=db.payments.find(x=>x.id===a.paymentId&&x.partyId===customer&&(x.retailKind==='advance'||x.retailKind==='return'));const avail=p?(p.retailKind==='return'?window.rbReturnUnallocatedCredit(p,id):rbRound(n(p.amount)-rbCashUsed(p.id,id))):0;if(!p||a.amount<0||a.amount>avail+.001)return 'An amount advance or return credit exceeds the available customer credit. Reopen Apply advances.';}
  for(const a of t.metalAllocations){const p=db.payments.find(x=>x.id===a.paymentId&&x.partyId===customer&&x.retailKind==='metal');if(!p||a.pureGrams<0||a.rate<=0||a.pureGrams>rbGrams(n(p.pureGrams)-rbMetalUsed(p.id,id))+.0001)return 'A metal advance exceeds the available pure weight, or its agreed rate is missing.';}
  if(t.cashAdvance>Math.max(0,t.amount)+.001||t.collectedAmount>Math.max(0,rbRound(t.amount-t.cashAdvance))+.001)return 'Advance applied plus collection cannot exceed the bill payable.';
  if(forSave&&id&&db.payments.some(x=>x.invoiceId===id&&x.retailKind==='return'))return 'This bill has a sales return. Its financial entries are locked; review the linked return instead.';
  const linked=id?db.payments.filter(x=>x.invoiceId===id&&x.retailKind==='receipt'):[];if(linked.some(x=>x.partyId!==customer))return 'A linked receipt belongs to the original customer. Keep that customer on this bill.';
  if(linked.reduce((s,x)=>s+n(x.amount),0)>Math.max(0,t.balance)+.001)return 'The revised bill is below its linked receipts. Adjust those receipts first.';
  if(f.documentNo.value.trim()&&rbCustomerSales().some(x=>x.id!==id&&x.documentNo?.toLowerCase()===f.documentNo.value.trim().toLowerCase()))return 'This bill number is already in use.';
  return '';
}
function rbBuildSale(form,t,photo){const f=form.elements,id=f.id.value,old=rbCustomerSales().find(x=>x.id===id),primary=t.rows[0],products=[...new Set(t.rows.map(x=>x.product))],now=new Date().toISOString();return Object.assign({},old||{},{id:id||crypto.randomUUID(),accountType:'customer',partyId:f.partyId.value,when:f.when.value,documentNo:f.documentNo.value.trim()||(typeof window.glNextDocNo==='function'?window.glNextDocNo('sale','INV-'):'INV-1000'),deliveryId:f.deliveryId.value,salesType:f.salesType.value,paymentTerms:f.paymentTerms?.value||'Immediate',dueDate:f.dueDate?.value||'',counter:f.counter.value.trim(),salesperson:f.salesperson.value.trim(),placeOfSupply:f.placeOfSupply.value.trim(),reference:f.reference.value.trim(),notes:f.notes.value.trim(),sourceQuoteId:f.sourceQuoteId?.value||old?.sourceQuoteId||'',sourceQuoteNo:f.sourceQuoteNo?.value||old?.sourceQuoteNo||'',chitMappingId:t.chitMappingId||f.chitMappingId?.value||'',chitNumber:t.chitNumber||rcDocs('retail-chit-mapping').find(m=>m.id===f.chitMappingId?.value)?.chitNumber||'',chitPaid:t.chitPaid,chitBonus:t.chitBonus,chitDeduction:t.chitDeduction,chitAmount:t.chitAmount,considerChitWeight:t.considerChitWeight,chitMetalWeight:t.chitMetalWeight,chitUsedWeight:t.chitUsedWeight,chitPrincipalUsed:t.chitPrincipalUsed,chitRateBenefit:t.chitRateBenefit,chitWastageDiscount:t.chitWastageDiscount,chitMakingDiscount:t.chitMakingDiscount,chitTotalBenefit:t.chitTotalBenefit,product:products.join(' + '),weight:t.weight,grossWeight:t.grossWeight,pieces:t.pieces,purity:t.weight>0?t.pureGold*24/t.weight:primary.purity,purityLabel:[...new Set(t.rows.map(x=>x.purity+'K'))].join(' / '),wastage:primary.wastage,wastageLabel:t.rows.length>1?'Item-wise':primary.wastage+(primary.wastageMode==='grams'?' g':'%'),rate24:primary.rate*24/primary.purity,ratePerGram:primary.rate,makingPerPiece:primary.makingMode==='piece'?primary.makingRate:0,invoiceItems:t.rows,entryVersion:2,discount:t.discount,discountOnNet:true,discountMode:t.discountMode,discountValue:t.discountValue,subtotal:t.subtotal,goldAmount:t.goldAmount,wastageAmount:t.wastageAmount,makingTotal:t.makingTotal,stoneAmount:t.stoneAmount,otherAmount:t.otherAmount,pureGoldGrams:t.pureGold,wastageGrams:t.rows.reduce((s,x)=>s+x.wastageGrams,0),gstEnabled:t.gstEnabled,gstRate:t.gstRate,gstMode:t.gstMode,gstAmount:t.gstAmount,cgst:t.cgst,sgst:t.sgst,igst:t.igst,taxableValue:t.taxableValue,taxTreatment:t.taxTreatment,hsn:f.hsn?.value||'',roundMode:f.roundMode.value,roundOff:t.roundOff,saleBeforeRound:t.saleBeforeRound,saleAmount:t.saleAmount,amount:t.amount,giftVoucherId:t.voucher.id,giftVoucherCode:t.voucher.code,giftVoucherCredit:t.voucher.credit,exchangeAmount:t.exchangeAmount,exchangeGrossWeight:rbGrams(t.exchange.reduce((s,x)=>s+n(x.weight),0)),exchangePureGrams:t.exchange.reduce((s,x)=>s+x.pureGrams,0),oldGoldItems:t.exchange.map(({hasEntry,...x})=>x),salesReturnAmount:t.salesReturnAmount,salesReturnItems:(t.salesReturnItems||[]).map(x=>Object.assign({},x)),salesReturnAllocations:old?.salesReturnAllocations||[],collections:t.collections,collectedAmount:t.collectedAmount,collectedMethod:t.collections.map(x=>x.method).filter((x,i,a)=>a.indexOf(x)===i).join(' + ')||'Cash',collectedReference:t.collections.map(x=>x.reference?x.method+': '+x.reference:'').filter(Boolean).join(' · '),cashAdvanceAmount:t.cashAdvance,advanceAllocations:t.advanceAllocations,metalAdvanceAmount:t.metalCredit,metalAdvanceRate:n(f.metalAdvanceRate?.value),metalAllocations:t.metalAllocations,photo:photo??old?.photo??'',createdAt:old?.createdAt||now,updatedAt:now});}
const rbPreviousSaveSale=window.saveSale;
window.saveSale=async function(event){if(!event.target?.dataset.retailBill)return rbPreviousSaveSale(event);event.preventDefault();const form=event.target;if(rbSaving||!form.reportValidity())return;const t=rbFormTotals(form),error=rbValidateBill(form,t);if(error)return say(error);if(form.elements.id.value&&!(await glModalConfirm('Save changes to this sales bill?')))return;const billNoLbl=form.elements.documentNo?.value||form.elements.id.value||'Draft';if(form.elements.id.value&&typeof window.glRequireOtp==='function'&&!(await window.glRequireOtp('otpSaleEdit','Sales Bill Edit','Bill '+billNoLbl,{cacheKey:'sale:'+form.elements.id.value,consumeCache:true})))return;if(typeof window.glRequireOtp==='function'){if(t.discount>0&&!(await window.glRequireOtp('otpTillDiscount','Sale Bill · Till Discount','Discount '+rateMoney(t.discount)+' · Bill '+billNoLbl)))return;if(t.rows.some(r=>!r.isRepair&&n(r.wastage)<=0&&n(r.makingTotal)<=0)&&!(await window.glRequireOtp('otpMinWastageMc','Sale Bill · Zero Wastage / MC','Zero VA & MC on item · Bill '+billNoLbl)))return;if(t.balance>0&&!(await window.glRequireOtp('otpCreditOutstanding','Sale Bill · Credit Outstanding','Pending balance '+rateMoney(t.balance)+' · Bill '+billNoLbl)))return;if(t.chitMappingId&&!(await window.glRequireOtp('otpChitClose','Sale Bill · Chit Redemption / Close','Chit '+(t.chitNumber||t.chitMappingId)+' · Bill '+billNoLbl)))return;}rbSaving=true;try{const file=form.elements.photo?.files?.[0];let photo;if(file){if(file.size>4*1024*1024)return say('Choose a product photo below 4 MB.');photo=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);});}const currentTotals=rbFormTotals(form),currentError=rbValidateBill(form,currentTotals);if(currentError)return say(currentError);const oldSale=rbCustomerSales().find(x=>x.id===form.elements.id.value),sale=rbBuildSale(form,currentTotals,photo);const nowIso=new Date().toISOString(),keptReturnIds=new Set((currentTotals.salesReturnItems||[]).map(x=>x.returnId).filter(Boolean));if(oldSale?.salesReturnAllocations?.length){if(!Array.isArray(db.deletedPaymentIds))db.deletedPaymentIds=[];for(const alloc of oldSale.salesReturnAllocations){if(!alloc?.returnId||keptReturnIds.has(alloc.returnId))continue;const prevRet=(db.payments||[]).find(p=>p.id===alloc.returnId&&p.retailKind==='return');if(!prevRet)continue;if(prevRet.createdBySaleId===sale.id){window.rvSyncReturnedTag(prevRet,true);if(!db.deletedPaymentIds.includes(String(prevRet.id)))db.deletedPaymentIds.push(String(prevRet.id));db.payments=(db.payments||[]).filter(p=>p.id!==prevRet.id);}else{prevRet.appliedToSaleId='';prevRet.appliedToBillNo='';prevRet.updatedAt=nowIso;}}}const srAllocations=[],syncedReturnItems=[];for(let srIdx=0;srIdx<(currentTotals.salesReturnItems||[]).length;srIdx++){const entry=currentTotals.salesReturnItems[srIdx],existing=entry.returnId?(db.payments||[]).find(p=>p.id===entry.returnId&&p.retailKind==='return'):null,origSale=entry.invoiceId?rbCustomerSales().find(x=>x.id===entry.invoiceId):null,amt=rbRound(entry.amount),gstOn=entry.gstEnabled!==false,gstRate=gstOn?(n(entry.gstRate)||3):0,taxable=n(entry.taxableValue)>0?rbRound(entry.taxableValue):(gstOn?rbRound(amt/(1+gstRate/100)):amt),gstAmt=rbRound(amt-taxable);let rec;if(existing&&existing.createdBySaleId&&existing.createdBySaleId!==sale.id){rec=existing;rec.appliedToSaleId=sale.id;rec.appliedToBillNo=sale.documentNo;rec.updatedAt=nowIso;}else if(existing&&!existing.createdBySaleId){rec=existing;rec.appliedToSaleId=sale.id;rec.appliedToBillNo=sale.documentNo;rec.updatedAt=nowIso;}else{rec=Object.assign({},existing||{},{id:existing?.id||crypto.randomUUID(),accountType:'customer',retailKind:'return',kind:'Sales return',method:'Bill adjustment',partyId:sale.partyId,when:sale.when,documentNo:existing?.documentNo||('SR-'+Date.now().toString(36).toUpperCase()+(srIdx>0?'-'+(srIdx+1):'')),createdBySaleId:existing?(existing.createdBySaleId||''):sale.id,appliedToSaleId:sale.id,appliedToBillNo:sale.documentNo,invoiceId:entry.invoiceId||'',invoiceNo:entry.invoiceNo||origSale?.documentNo||'',sourceItemId:entry.sourceItemId||'',tagCode:entry.tagCode||'',hsn:entry.hsn||'7113',metalType:entry.metalType||'Gold',product:entry.product||'Sales Return',grossWeight:rbGrams(n(entry.grossWeight||entry.returnWeight)),lessWeight:rbGrams(n(entry.lessWeight)),returnWeight:rbGrams(n(entry.returnWeight)),returnPieces:n(entry.returnPieces)||(n(entry.returnWeight)>0?1:0),rate:n(entry.rate),gstEnabled:gstOn,gstRate,taxableValue:taxable,gstAmount:gstAmt,cgst:origSale?.gstMode==='igst'?0:rbRound(gstAmt/2),sgst:origSale?.gstMode==='igst'?0:rbRound(gstAmt-rbRound(gstAmt/2)),igst:origSale?.gstMode==='igst'?gstAmt:0,amount:amt,refundAmount:0,refundMethod:'',refundReference:'',reason:entry.reason||('Adjusted in Bill '+sale.documentNo),notes:entry.notes||'',reference:origSale?.documentNo||sale.documentNo,createLotEntry:!!entry.createLotEntry,createdAt:existing?.createdAt||nowIso,updatedAt:nowIso});const pIdx=(db.payments||[]).findIndex(p=>p.id===rec.id);if(pIdx>=0)db.payments[pIdx]=rec;else db.payments.push(rec);window.rvSyncReturnedTag(rec,false);}srAllocations.push({returnId:rec.id,amount:amt});syncedReturnItems.push(Object.assign({},entry,{returnId:rec.id,documentNo:rec.documentNo}));}sale.salesReturnAllocations=srAllocations;sale.salesReturnItems=syncedReturnItems;sale.salesReturnAmount=rbRound(srAllocations.reduce((s,a)=>s+n(a.amount),0));const index=db.sales.findIndex(x=>x.id===sale.id);if(index<0)db.sales.push(sale);else db.sales[index]=sale;const today=String(sale.when||'').slice(0,10)||new Date().toISOString().slice(0,10);if(oldSale?.giftVoucherId&&oldSale.giftVoucherId!==sale.giftVoucherId){const pv=(db.retailDocuments||[]).find(x=>x&&(x.kind==='crm-voucher'||x.type==='crm-voucher')&&x.id===oldSale.giftVoucherId);if(pv){pv.isRedeemed=false;pv.redeemedBySaleId='';pv.redeemedAt='';pv.updatedAt=nowIso;}}if(sale.giftVoucherId){const cv=(db.retailDocuments||[]).find(x=>x&&(x.kind==='crm-voucher'||x.type==='crm-voucher')&&x.id===sale.giftVoucherId);if(cv){cv.isRedeemed=true;cv.redeemedBySaleId=sale.id;cv.redeemedAt=today;cv.updatedAt=nowIso;}}if(oldSale?.chitMappingId&&oldSale.chitMappingId!==sale.chitMappingId){const prevMapIdx=(db.retailDocuments||[]).findIndex(x=>x.kind==='retail-chit-mapping'&&x.id===oldSale.chitMappingId&&x.settledBySaleId===sale.id);if(prevMapIdx>=0){const pm=db.retailDocuments[prevMapIdx];db.retailDocuments[prevMapIdx]=Object.assign({},pm,{status:'Active',settledAt:'',settledBySaleId:'',settledBillNo:'',settleMethod:'',settleAmount:0,settleWeight:0,updatedAt:new Date().toISOString()});if(!Array.isArray(db.deletedRetailDocumentIds))db.deletedRetailDocumentIds=[];db.retailDocuments.filter(x=>x.kind==='retail-chit-entry'&&x.entryType==='Closure'&&x.mappingId===pm.id&&x.settledBySaleId===sale.id).forEach(x=>{if(!db.deletedRetailDocumentIds.includes(String(x.id)))db.deletedRetailDocumentIds.push(String(x.id));});db.retailDocuments=db.retailDocuments.filter(x=>!(x.kind==='retail-chit-entry'&&x.entryType==='Closure'&&x.mappingId===pm.id&&x.settledBySaleId===sale.id));}}if(sale.chitMappingId){const mIdx=(db.retailDocuments||[]).findIndex(x=>x.kind==='retail-chit-mapping'&&x.id===sale.chitMappingId);if(mIdx>=0){const m=db.retailDocuments[mIdx];db.retailDocuments[mIdx]=Object.assign({},m,{status:'Closed',settledAt:today,settledBySaleId:sale.id,settledBillNo:sale.documentNo,settleMethod:'sale_bill',settleAmount:sale.chitAmount,settleWeight:sale.chitUsedWeight,updatedAt:new Date().toISOString()});const cIdx=db.retailDocuments.findIndex(x=>x.kind==='retail-chit-entry'&&x.entryType==='Closure'&&x.mappingId===m.id&&x.settledBySaleId===sale.id);const closureRow={id:cIdx>=0?db.retailDocuments[cIdx].id:crypto.randomUUID(),kind:'retail-chit-entry',accountType:'customer',customerId:sale.partyId,mappingId:m.id,when:today,entryType:'Closure',installmentNo:999,amount:sale.chitAmount,goldRate:0,metalWeight:sale.chitUsedWeight||0,method:'Sales Bill Redemption',reference:'BILL-'+sale.documentNo,settledBySaleId:sale.id,remarks:'Redeemed in Sales Bill '+sale.documentNo+(sale.chitUsedWeight>0?' ('+fmt(sale.chitUsedWeight)+' g adjusted)':''),createdAt:cIdx>=0?db.retailDocuments[cIdx].createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};if(cIdx>=0)db.retailDocuments[cIdx]=closureRow;else db.retailDocuments.push(closureRow);}}const print=event.submitter?.value==='print';if(sale.sourceQuoteId&&Array.isArray(db.retailDocuments)){const qIdx=db.retailDocuments.findIndex(x=>x&&(x.kind==='retail-estimate'||x.type==='retail-estimate')&&x.id===sale.sourceQuoteId);if(qIdx>=0){const qDoc=db.retailDocuments[qIdx];db.retailDocuments[qIdx]=Object.assign({},qDoc,{prevStatus:qDoc.prevStatus||(qDoc.status&&qDoc.status!=='Converted'?qDoc.status:'Draft'),status:'Converted',convertedSaleId:sale.id,convertedBillNo:sale.documentNo,convertedAt:nowIso,updatedAt:nowIso});}}const exAdvAmt=!oldSale?rbRound(n(form.elements.excessAdvanceAmount?.value)):0;if(exAdvAmt>0&&sale.partyId){if(!Array.isArray(db.payments))db.payments=[];db.payments.push({id:crypto.randomUUID(),accountType:'customer',retailKind:'advance',kind:'Advance amount',method:form.elements.excessAdvanceMethod?.value||sale.collectedMethod||'Cash',partyId:sale.partyId,when:sale.when,documentNo:'ADV-'+Date.now().toString(36).toUpperCase().slice(-6),sourceQuoteId:sale.sourceQuoteId||'',sourceQuoteNo:sale.sourceQuoteNo||'',createdFromSaleId:sale.id,createdFromBillNo:sale.documentNo,amount:exAdvAmt,reference:'Excess from '+(sale.sourceQuoteNo||'Quote')+' (Bill '+(sale.documentNo||'')+')',notes:'Auto-created from Quotation excess kept as advance',createdAt:nowIso,updatedAt:nowIso});}if(window.rvSyncSoldTags)rvSyncSoldTags(oldSale,sale);const sCust=(typeof account==='function'?account(sale.partyId,'customer')?.name:'')||sale.customerName||'Customer';window.glPushRecordChange?.({module:'Sales Bill',action:oldSale?'Edited':'Created',docNo:sale.documentNo||sale.id.slice(0,8),partyName:sCust,oldAmt:oldSale?n(oldSale.saleAmount??oldSale.amount):null,newAmt:n(sale.saleAmount??sale.amount),oldWt:oldSale?n(oldSale.weight):null,newWt:n(sale.weight),extra:n(sale.collectedAmount)>0?'Collected ₹'+n(sale.collectedAmount).toLocaleString('en-IN'):'',route:'Sales',undo:{collection:'sales',id:sale.id,actionType:oldSale?'restore':'remove',prevRecord:oldSale?JSON.parse(JSON.stringify(oldSale)):null}});edit=null;save();render();say('Sales bill saved. Ledger and cloud sync are updated.');if(print)rbPrintSaved(sale.id,null,{directPrint:true});}catch(error){say('Could not save this bill: '+error.message);}finally{rbSaving=false;}};

function rbInvoiceOptions(customer,id='',empty='Customer account · no bill link'){return '<option value="">'+empty+'</option>'+rbCustomerSales(customer).map(x=>'<option value="'+x.id+'" '+(x.id===id?'selected':'')+'>'+esc((x.documentNo||x.id.slice(0,8))+' · '+x.product)+' · '+rateMoney(rbInvoiceBalance(x))+'</option>').join('');}
function rbScope(el){return el?.closest?.('#rbRecordForm,[data-rb-record-form]')||el?.form||document.getElementById('rbRecordForm');}
function rbField(scope,name){return scope?.querySelector?.('[name="'+name+'"]')||null;}
function rbReturnLimit(invoice,itemId,exclude='',hostForm=null){
  const items=rbInvoiceItems(invoice),item=items.find(x=>x.id===itemId);
  if(!item)return {weight:0,amount:0,pieces:0,taxableLineValue:0,gstRate:0,lineValue:0,item:null};
  const staged=(hostForm&&typeof window.glGetContextSalesReturns==='function'?window.glGetContextSalesReturns(hostForm):[]).filter(x=>x&&x.invoiceId===invoice.id&&x.sourceItemId===itemId&&(!exclude||(x.returnId!==exclude&&x.localKey!==exclude)));
  const returns=rbRecords('return',invoice.partyId).filter(x=>x.invoiceId===invoice.id&&x.sourceItemId===itemId&&x.id!==exclude);
  const allRet=[...returns,...staged.filter(s=>!s.returnId||!returns.some(r=>r.id===s.returnId))];
  const subtotal=n(invoice.subtotal)||items.reduce((s,x)=>s+n(x.subtotal),0);
  const billNet=n(invoice.saleBeforeRound)>0?n(invoice.saleBeforeRound):(n(invoice.saleAmount)>0?Math.max(0,n(invoice.saleAmount)-n(invoice.roundOff)):subtotal);
  const lineValue=subtotal>0?rbRound(billNet*n(item.subtotal)/subtotal):rbRound(n(item.subtotal));
  const gstRate=invoice.gstEnabled?(n(invoice.gstRate)||3):0;
  const taxableLineValue=invoice.gstEnabled?rbRound(lineValue/(1+gstRate/100)):lineValue;
  return {
    weight:rbGrams(Math.max(0,n(item.netWeight)-allRet.reduce((s,x)=>s+n(x.returnWeight),0))),
    amount:rbRound(Math.max(0,lineValue-allRet.reduce((s,x)=>{const credit=(!invoice.gstEnabled&&x.gstEnabled)?n(x.taxableValue??x.amount):n(x.amount);return s+credit;},0))),
    pieces:Math.max(0,(n(item.pieces)||0)-allRet.reduce((s,x)=>s+n(x.returnPieces),0)),
    item,
    lineValue,
    taxableLineValue,
    gstRate
  };
}
function rbSoldTagOptions(customer='',selectedCode=''){
  const allTags=typeof rcDocs==='function'?rcDocs('retail-tagging'):(db.retailDocuments||[]).filter(d=>d&&(d.kind==='retail-tagging'||d.type==='retail-tagging'));
  const sold=allTags.filter(t=>t.status==='Sold'||t.status==='Partially Sold'||(t.partialSales&&t.partialSales.length)||(selectedCode&&String(t.tagCode||'').toLowerCase()===String(selectedCode).toLowerCase()));
  const filtered=customer?sold.filter(t=>{if(!t.soldBySaleId)return true;const s=rbCustomerSales().find(x=>x.id===t.soldBySaleId);return !s||s.partyId===customer;}):sold;
  return '<option value="">Select or scan sold tag (optional)</option>'+filtered.map(t=>{
    const s=t.soldBySaleId?rbCustomerSales().find(x=>x.id===t.soldBySaleId):null;
    const lbl=[t.tagCode,t.product,fmt(t.netWeight??(n(t.grossWeight)-n(t.lessWeight)))+' g',s?('Bill '+(s.documentNo||s.id.slice(0,6))):'Rate Book'].filter(Boolean).join(' · ');
    return '<option value="'+esc(t.tagCode)+'" '+(String(t.tagCode||'')===String(selectedCode||'')?'selected':'')+'>'+esc(lbl)+'</option>';
  }).join('');
}
function rbRecordView(returnPanel=false,returnId=''){
  const kind={'Sales Return':'return','Receipt':'receipt','Advance Amount':'advance','Metal Weight Advance':'metal'}[returnPanel?'Sales Return':rbSection],record=returnPanel?rbRecords('return').find(row=>row.id===returnId):db.payments.find(x=>x.id===edit&&ownerType(x)==='customer'),ret=kind==='return',metal=kind==='metal',title=returnPanel?'Sales Return':rbSection,x=record||{},customer=x.partyId||(returnPanel?(document.querySelector('#rcEstimateForm [name="customerId"],#customerSaleForm [name="partyId"]')?.value||''):'');
  const billLookupField=ret?'<label class="rb-field"><span>Quick Bill No lookup</span><div class="rc-scan-wrap"><input name="returnBillSearch" type="search" value="'+esc(x.invoiceNo||'')+'" placeholder="Bill No (e.g. S-...) & Enter" onkeydown="if(event.key===\'Enter\'){event.preventDefault();rbReturnLookupBillNo(this,this.value);}"><button type="button" class="gl-scan-btn gl-scan-btn-sm" onclick="rbReturnLookupBillNo(this,this.previousElementSibling.value)" title="Load Sales Bill">🔍</button></div></label>':'';
  const fields=rbInput('Entry number · optional','documentNo',x.documentNo||'')+rbInput('Date & time *','when',x.when||rbNow(),'datetime-local','required')+'<label class="rb-field"><span>Customer *</span><select name="partyId" required onchange="rbRecordCustomer(this)">'+rbCustomerOptions(customer)+'</select></label>'+billLookupField+(ret||kind==='receipt'?'<label class="rb-field"><span>'+(ret?'Original sales bill (or use Sold Tag / Direct)':'Apply receipt to bill · optional')+'</span><select name="invoiceId" onchange="rbReturnItems(this)">'+rbInvoiceOptions(customer,x.invoiceId,ret?'No bill link · Sold Tag / Direct Return':'Customer account · no bill link')+'</select></label>':'');
  let entry='';
  if(ret){
    const sale=rbCustomerSales().find(s=>s.id===x.invoiceId),prods=rbAllAvailableProducts(x.product||'');
    const defRate=n(x.rate)||v2RateForPurity(22)||0;
    const initGstChecked=x.id?(x.gstEnabled!==false):(sale?!!sale.gstEnabled:true);
    const initGstRate=n(sale?.gstRate||x.gstRate)||3;
    entry='<label class="rb-field"><span>Sold Tag / HUID lookup</span><select name="soldTagPicker" onchange="rbReturnSoldTagPicked(this,this.value)">'+rbSoldTagOptions(customer,x.tagCode||'')+'</select></label>'
      +'<label class="rb-field"><span>Tag / HUID code</span><div class="rc-scan-wrap"><input name="tagCode" type="text" value="'+esc(x.tagCode||'')+'" placeholder="Scan or type tag / HUID" onchange="rbReturnSoldTagPicked(this,this.value)"><button type="button" class="gl-scan-btn gl-scan-btn-sm" onclick="openQrScannerForTagRow(this)" title="Scan QR / Barcode" aria-label="Scan QR">'+(window.glScanIconSvg||'▣')+'</button></div></label>'
      +'<label class="rb-field '+(sale?'rb-wide':'')+'"><span>'+(sale?'Original jewellery item *':'Product / Ornament *')+'</span>'
      +(sale?'<select name="sourceItemId" onchange="rbReturnCalc(this,true)">'+rbInvoiceItems(sale).map(i=>'<option value="'+i.id+'" '+(i.id===x.sourceItemId?'selected':'')+'>'+esc(i.product)+' · '+fmt(i.netWeight)+' g · '+rateMoney(i.subtotal)+'</option>').join('')+'</select>'
        :'<select name="sourceItemId" class="hidden" onchange="rbReturnCalc(this,true)"><option value="">Direct return</option></select><input name="product" list="rbReturnProdList" value="'+esc(x.product||(prods[0]||'Gold Ornament'))+'" placeholder="Ring, Chain, Bangle..." oninput="rbReturnCalc(this,false)"><datalist id="rbReturnProdList">'+prods.map(p=>'<option value="'+esc(p)+'">').join('')+'</datalist>')
      +'</label>'
      +(!sale?'<label class="rb-field"><span>Rate / g · ₹ (Rate Book)</span><input name="returnRate" type="number" min="0" step=".01" value="'+(defRate>0?defRate.toFixed(2):'')+'" oninput="rbReturnCalc(this,true)"></label>':'<input name="returnRate" type="hidden" value="'+(n(x.rate)||0)+'">')
      +rbInput('Return net weight · g *','returnWeight',x.returnWeight||'','number','required min=".001" step=".001" oninput="rbReturnCalc(this,true)"')
      +rbInput('Pieces returned','returnPieces',x.returnPieces||1,'number','min="0" step="1" oninput="rbReturnCalc(this,false)"')
      +rbInput('Return credit (incl. GST) · ₹ *','amount',x.amount||'','number','required min=".01" step=".01" oninput="rbReturnCalc(this,false)"')
      +'<label class="rb-field" style="display:flex;align-items:center;gap:8px;padding-top:14px"><input type="checkbox" name="returnGstEnabled" '+(initGstChecked?'checked':'')+' onchange="rbReturnCalc(this,true)"><span id="rbReturnGstLabel">Include '+initGstRate+'% GST reversal</span></label>'
      +(!sale?'<label class="rb-field" style="display:flex;align-items:center;gap:8px;padding-top:14px"><input type="checkbox" name="createLotEntry" '+(x.createLotEntry!==false?'checked':'')+'><span>Add untagged item to Lot Stock</span></label>':'')
      +'<p id="rbReturnLimit" class="hint rb-wide" style="margin:2px 0"></p>'
      +(!returnPanel?'<label class="rb-field"><span>Refund paid now · ₹ (0 = keep credit)</span><input name="refundAmount" type="number" min="0" step=".01" value="'+(n(x.refundAmount)>0?x.refundAmount:'')+'" placeholder="0.00 (Account credit)" oninput="rbReturnCalc(this,false)"></label><label class="rb-field"><span>Refund method</span><select name="refundMethod">'+rbOptions(RB_METHODS,x.refundMethod||'Cash')+'</select></label>'+rbInput('Refund ref / UPI / Cheque','refundReference',x.refundReference||''):'')
      +rbInput('Reason','reason',x.reason||'');
  }
  else if(metal)entry=rbInput('Product / description *','product',x.product||'','text','required')+rbInput('Gross weight · g *','weight',x.weight||'','number','required min=".001" step=".001" oninput="rbMetalCalc(this)"')+rbInput('Less / stone weight · g','lessWeight',x.lessWeight||0,'number','min="0" step=".001" oninput="rbMetalCalc(this)"')+rbInput('Testing purity · % *','purity',x.purity||'','number','required min="1" max="100" step="any" oninput="rbMetalCalc(this)"')+'<div class="rb-info rb-wide" id="rbMetalValue">Net weight — · Pure weight —</div><p class="hint rb-wide">The advance is stored as pure grams. Its rupee credit is calculated once, when applied to a sales bill.</p>';
  else entry=rbInput('Amount received · ₹ *','amount',x.amount||'','number','required min=".01" step=".01"')+'<label class="rb-field"><span>Payment method</span><select name="method">'+rbOptions(RB_METHODS,x.method||x.kind||'Cash')+'</select></label>'+rbInput('Cheque / bank / UPI reference','reference',x.reference||'');
  const formTag=returnPanel?'div':'form';
  const recordForm='<'+formTag+' id="rbRecordForm" data-rb-record-form="1" data-kind="'+kind+'" data-local-key="'+esc(x.id||'draft')+'"'+(returnPanel?'':' onsubmit="rbSaveRecord(event)"')+'><input name="id" type="hidden" value="'+esc(x.id||'')+'"><div class="rb-record-grid">'+fields+entry+rbInput('Notes','notes',x.notes||'')+'</div><div class="right">'+(x.id&&!returnPanel?'<button type="button" class="rb-delete-btn" onclick="rbDeleteRecord(\''+esc(x.id)+'\')">Delete</button> ':'')+'<button type="'+(returnPanel?'button':'submit')+'" class="primary"'+(returnPanel?' onclick="rbSaveRecord(event)"':'')+'>'+(returnPanel?'Apply Return':'Save '+title.toLowerCase())+'</button></div></'+formTag+'>';
  if(returnPanel)return recordForm;
  const rows=rbRecords(kind).sort(whenCmp).map(p=>{
    const settleBadge=ret?(p.appliedToBillNo?'Adjusted in '+esc(p.appliedToBillNo):(n(p.refundAmount)>0?'Refunded '+rateMoney(p.refundAmount)+' ('+esc(p.refundMethod||'Cash')+')':'Credit · '+rateMoney(window.rbReturnUnallocatedCredit(p))+' avail')):esc(p.method||p.kind);
    return [p.documentNo||p.id.slice(0,8),whenShow(p),esc(accountName(p.partyId,'customer')),ret?esc((p.product||'Return')+(p.tagCode?' ['+p.tagCode+']':'')+' · '+fmt(p.returnWeight)+' g'):metal?fmt(p.pureGrams)+' pure g':settleBadge,metal?fmt(Math.max(0,n(p.pureGrams)-rbMetalUsed(p.id)))+' g available':(ret?rateMoney(p.amount)+' <small class="muted">· '+settleBadge+'</small>':rateMoney(p.amount)),'<div class="gl-icon-act-bar"><button type="button" class="gl-icon-act" data-gl-ico="edit" title="Edit" aria-label="Edit" onclick="rbEdit(\''+p.id+'\',\''+title+'\')">✏️</button><button type="button" class="gl-icon-act" data-gl-ico="print" title="View / Print PDF" aria-label="View or Print PDF" onclick="rbPrintRecord(\''+p.id+'\')">🖨️</button><button type="button" class="gl-icon-act danger" data-gl-ico="del" title="Delete" aria-label="Delete" onclick="rbDeleteRecord(\''+esc(p.id)+'\')">🗑️</button></div>'];
  });
  const records=rbRecords(kind),totalValue=metal?records.reduce((s,p)=>s+Math.max(0,n(p.pureGrams)-rbMetalUsed(p.id)),0):records.reduce((s,p)=>s+n(p.amount),0);
  const totalRow=['TOTAL · '+records.length,'','',metal?fmt(records.reduce((s,p)=>s+n(p.pureGrams),0))+' pure g':'',metal?fmt(totalValue)+' g available':rateMoney(totalValue),''];
  return '<div class="retail-sale-screen rb-screen rb-record-screen">'+rbHeader(title)+'<div class="rb-record-columns"><section class="panel"><div class="rb-section-head"><h2>'+(record?'Edit entry':'New entry')+'</h2><span class="erp-period-tag">'+(metal?'Pure grams':'Rupees')+'</span></div>'+recordForm+'</section><section class="panel rb-record-history"><div class="rb-section-head"><h2>Saved '+title.toLowerCase()+' entries</h2><button type="button" onclick="rbPrintRecordList(\''+kind+'\')">View PDF</button></div>'+(rows.length?'<div class="rb-total-history">'+table(['Entry','Date','Customer',ret?'Product & Weight':metal?'Pure weight':'Method',metal?'Available':'Amount & Settlement','Actions'],[...rows,totalRow])+'</div>':'<div class="empty">No entries yet.</div>')+'</section></div></div>';
}
window.rbRecordCustomer=function(el){
  const scope=rbScope(el);if(!scope)return;
  const select=rbField(scope,'invoiceId'),partyEl=rbField(scope,'partyId'),tagPicker=rbField(scope,'soldTagPicker');
  if(partyEl?.value){
    const hostBill=scope.closest('#customerSaleForm');
    if(hostBill&&!hostBill.elements.partyId.value){hostBill.elements.partyId.value=partyEl.value;syncSaleAccount(hostBill);}
    const hostQuote=scope.closest('#rcEstimateForm');
    if(hostQuote&&!hostQuote.elements.customerId.value){hostQuote.elements.customerId.value=partyEl.value;if(typeof window.rcEstimateCustomerChanged==='function')window.rcEstimateCustomerChanged(hostQuote.elements.customerId);}
  }
  if(tagPicker&&partyEl)tagPicker.innerHTML=rbSoldTagOptions(partyEl.value,rbField(scope,'tagCode')?.value||'');
  if(select&&partyEl){select.innerHTML=rbInvoiceOptions(partyEl.value,'',scope.dataset.kind==='return'?'No bill link · Sold Tag / Direct Return':'Customer account · no bill link');rbReturnItems(scope);}
};
window.rbReturnSoldTagPicked=function(el,rawCode){
  const scope=rbScope(el);if(!scope||scope.dataset.kind!=='return')return;
  const code=String(rawCode||'').trim();
  const tagIn=rbField(scope,'tagCode'),picker=rbField(scope,'soldTagPicker');
  if(tagIn&&tagIn.value!==code)tagIn.value=code;
  if(picker&&[...picker.options].some(o=>o.value===code))picker.value=code;
  if(!code){window.glNotifyHostReturnChanged(scope);return;}
  const tag=rbFindTagOrLot(code);
  if(!tag){say('Tag / HUID "'+code+'" not found in tag inventory.');window.glNotifyHostReturnChanged(scope);return;}
  const partyEl=rbField(scope,'partyId'),invEl=rbField(scope,'invoiceId');
  const linkedSale=tag.soldBySaleId?rbCustomerSales().find(s=>s.id===tag.soldBySaleId):rbCustomerSales().find(s=>(s.invoiceItems||[]).some(i=>String(i.tagCode||'').toLowerCase()===code.toLowerCase()));
  if(linkedSale){
    if(partyEl&&partyEl.value!==linkedSale.partyId){
      partyEl.value=linkedSale.partyId;
      rbRecordCustomer(partyEl);
    }
    if(invEl){
      invEl.innerHTML=rbInvoiceOptions(linkedSale.partyId,linkedSale.id,'No bill link · Sold Tag / Direct Return');
      invEl.value=linkedSale.id;
      rbReturnItems(invEl);
      const srcEl=rbField(scope,'sourceItemId');
      const matchItem=rbInvoiceItems(linkedSale).find(i=>String(i.tagCode||'').toLowerCase()===code.toLowerCase());
      if(srcEl&&matchItem){srcEl.value=matchItem.id;rbReturnCalc(scope,true);}
    }
    window.glNotifyHostReturnChanged(scope);
    return;
  }
  if(invEl)invEl.value='';
  rbReturnItems(scope);
  const prodEl=rbField(scope,'product'),wtEl=rbField(scope,'returnWeight'),pcsEl=rbField(scope,'returnPieces'),rateEl=rbField(scope,'returnRate'),amtEl=rbField(scope,'amount'),gstEl=rbField(scope,'returnGstEnabled');
  const metal=tag.metalType||(String(tag.product||'').toLowerCase().includes('silver')?'Silver':'Gold');
  const pur=n(tag.purity)||(metal==='Silver'?92.5:22);
  const liveRate=(typeof window.rcRateForMetal==='function'?window.rcRateForMetal(metal,pur):v2RateForPurity(pur))||n(tag.rate)||0;
  const netWt=rbGrams(n(tag.netWeight??(n(tag.grossWeight)-n(tag.lessWeight))));
  if(prodEl)prodEl.value=tag.product||'Jewellery';
  if(wtEl)wtEl.value=netWt>0?netWt:'';
  if(pcsEl)pcsEl.value=n(tag.pieces)||1;
  if(rateEl&&liveRate>0)rateEl.value=liveRate.toFixed(2);
  const tagBase=typeof window.rcCalcTagTotal==='function'?window.rcCalcTagTotal({netWeight:netWt,rate:liveRate,wastage:n(tag.wastage),wastageMode:tag.wastageMode||'percent',makingRate:n(tag.makingRate),makingMode:tag.makingMode||'fixed',pieces:n(tag.pieces)||1,stoneCharge:n(tag.stoneCharge)}):rbRound(netWt*liveRate);
  const withGst=gstEl?.checked!==false?rbRound(tagBase*1.03):tagBase;
  if(amtEl&&withGst>0)amtEl.value=withGst.toFixed(2);
  rbReturnCalc(scope,false);
  window.glNotifyHostReturnChanged(scope);
};
window.rbReturnLookupBillNo=function(el,rawNo){
  const scope=rbScope(el);if(!scope||scope.dataset.kind!=='return')return;
  const q=String(rawNo||'').trim().toLowerCase();
  if(!q)return say('Enter a Sales Bill number to search.');
  const allSales=rbCustomerSales();
  const sale=allSales.find(s=>String(s.documentNo||'').trim().toLowerCase()===q)||allSales.find(s=>String(s.documentNo||'').trim().toLowerCase().includes(q));
  if(!sale)return say('No saved sales bill matching "'+rawNo+'".');
  const partyEl=rbField(scope,'partyId'),invEl=rbField(scope,'invoiceId'),searchEl=rbField(scope,'returnBillSearch');
  if(partyEl&&sale.partyId){
    partyEl.value=sale.partyId;
    const hostBill=scope.closest('#customerSaleForm');
    if(hostBill&&!hostBill.elements.partyId.value){hostBill.elements.partyId.value=sale.partyId;syncSaleAccount(hostBill);}
  }
  if(invEl){
    invEl.innerHTML=rbInvoiceOptions(partyEl?.value||sale.partyId,sale.id,'No bill link · Sold Tag / Direct Return');
    invEl.value=sale.id;
  }
  if(searchEl)searchEl.value=sale.documentNo||rawNo;
  rbReturnItems(invEl||scope);
  say('Loaded bill '+(sale.documentNo||'')+' ('+(sale.gstEnabled?((n(sale.gstRate)||3)+'% GST ON'):'GST OFF')+').');
};
window.rbReturnItems=function(el){
  const scope=rbScope(el);if(!scope||scope.dataset.kind!=='return')return;
  const hostForm=scope.closest('#customerSaleForm,#rcEstimateForm');
  const invEl=rbField(scope,'invoiceId'),wtEl=rbField(scope,'returnWeight'),pcsEl=rbField(scope,'returnPieces'),amtEl=rbField(scope,'amount'),gstEl=rbField(scope,'returnGstEnabled'),sale=rbCustomerSales().find(x=>x.id===invEl?.value);
  let srcEl=rbField(scope,'sourceItemId'),prodEl=rbField(scope,'product'),rateWrap=rbField(scope,'returnRate')?.closest('label');
  const srcContainer=srcEl?.closest('label')||prodEl?.closest('label');
  const gstLbl=scope.querySelector('#rbReturnGstLabel');
  if(sale){
    const partyEl=rbField(scope,'partyId');
    if(partyEl&&!partyEl.value&&sale.partyId){
      partyEl.value=sale.partyId;
      const hostBill=scope.closest('#customerSaleForm');
      if(hostBill&&!hostBill.elements.partyId.value){hostBill.elements.partyId.value=sale.partyId;syncSaleAccount(hostBill);}
    }
    if(gstEl)gstEl.checked=!!sale.gstEnabled;
    if(gstLbl)gstLbl.textContent='Include '+(n(sale.gstRate)||3)+'% GST reversal'+(sale.gstEnabled?'':' (Bill was No-GST)');
    if(srcContainer){
      srcContainer.classList.add('rb-wide');
      const sp=srcContainer.querySelector('span');if(sp)sp.textContent='Original jewellery item *';
      let sel=srcContainer.querySelector('select[name="sourceItemId"]');
      if(!sel){sel=document.createElement('select');sel.name='sourceItemId';sel.setAttribute('onchange','rbReturnCalc(this,true)');if(scope.closest('.rc-sales-return-dropdown'))sel.className='rc-og-input';srcContainer.appendChild(sel);}
      sel.classList.remove('hidden');
      sel.innerHTML=rbInvoiceItems(sale).map(x=>'<option value="'+x.id+'">'+esc(x.product)+' · '+fmt(x.netWeight)+' g · '+rateMoney(x.subtotal)+'</option>').join('');
      srcContainer.querySelector('input[name="product"]')?.remove();
      srcEl=sel;
    }
    if(rateWrap)rateWrap.classList.add('hidden');
    if(srcEl?.value){
      const exclKey=rbField(scope,'id')?.value||scope.dataset.localKey||'';
      const lim=rbReturnLimit(sale,srcEl.value,exclKey,hostForm);
      if(wtEl)wtEl.value=lim.weight>0?lim.weight:'';
      if(pcsEl)pcsEl.value=lim.pieces>0?lim.pieces:1;
      const tc=rbField(scope,'tagCode');if(tc&&lim.item?.tagCode)tc.value=lim.item.tagCode;
      rbReturnCalc(scope,true);
    }
  }else{
    if(gstEl)gstEl.checked=true;
    if(gstLbl)gstLbl.textContent='Include 3% GST reversal';
    if(srcContainer){
      const sp=srcContainer.querySelector('span');if(sp)sp.textContent='Product / Ornament *';
      const sel=srcContainer.querySelector('select[name="sourceItemId"]');if(sel){sel.innerHTML='<option value="">Direct return</option>';sel.value='';sel.classList.add('hidden');}
      if(!srcContainer.querySelector('input[name="product"]')){
        const inp=document.createElement('input');inp.name='product';inp.setAttribute('list','rbReturnProdList');inp.value=rbAllAvailableProducts()[0]||'Gold Ornament';inp.placeholder='Ring, Chain, Bangle...';inp.setAttribute('oninput','rbReturnCalc(this,false)');
        if(scope.closest('.rc-sales-return-dropdown'))inp.className='rc-og-input';
        srcContainer.appendChild(inp);
      }
    }
    if(rateWrap)rateWrap.classList.remove('hidden');
    rbReturnCalc(scope,false);
  }
  window.glNotifyHostReturnChanged(scope);
};
window.rbReturnCalc=function(el,fill=false){
  const scope=rbScope(el);if(!scope||scope.dataset.kind!=='return')return;
  const hostForm=scope.closest('#customerSaleForm,#rcEstimateForm');
  const invEl=rbField(scope,'invoiceId'),srcEl=rbField(scope,'sourceItemId'),idEl=rbField(scope,'id'),wtEl=rbField(scope,'returnWeight'),pcsEl=rbField(scope,'returnPieces'),amtEl=rbField(scope,'amount'),rateEl=rbField(scope,'returnRate'),gstEl=rbField(scope,'returnGstEnabled'),refEl=rbField(scope,'refundAmount'),node=scope.querySelector('#rbReturnLimit'),sale=rbCustomerSales().find(x=>x.id===invEl?.value);
  const weight=n(wtEl?.value),pieces=n(pcsEl?.value),gstOn=gstEl?!!gstEl.checked:(sale?!!sale.gstEnabled:true);
  if(sale){
    const exclKey=idEl?.value||scope.dataset.localKey||'';
    const limit=rbReturnLimit(sale,srcEl?.value,exclKey,hostForm);
    const saleGstRate=n(sale.gstRate)||3;
    const targetLine=sale.gstEnabled?(gstOn?limit.lineValue:limit.taxableLineValue):(gstOn?rbRound(limit.lineValue*(1+saleGstRate/100)):limit.lineValue);
    const max=limit.item?(n(limit.item.netWeight)>0?rbRound(targetLine*weight/n(limit.item.netWeight)):(n(limit.item.pieces)>0?rbRound(targetLine*pieces/n(limit.item.pieces)):targetLine)):0;
    const cap=sale.gstEnabled?(gstOn?limit.amount:rbRound(limit.amount/(1+saleGstRate/100))):(gstOn?rbRound(limit.amount*(1+saleGstRate/100)):limit.amount);
    if(fill&&amtEl)amtEl.value=(weight>0?Math.min(cap,max):0).toFixed(2);
    const curAmt=n(amtEl?.value),gstRate=gstOn?saleGstRate:0,taxable=gstOn?rbRound(curAmt/(1+gstRate/100)):curAmt,gstAmt=rbRound(curAmt-taxable),refund=n(refEl?.value);
    const taxSplitTxt=gstOn?(sale.gstMode==='igst'?(' + IGST '+rateMoney(gstAmt)):(' + CGST '+rateMoney(rbRound(gstAmt/2))+' + SGST '+rateMoney(rbRound(gstAmt-rbRound(gstAmt/2))))):' · No GST';
    if(node)node.textContent='Available: '+fmt(limit.weight)+' g · '+limit.pieces+' pcs · Max '+rateMoney(cap)+(curAmt>0?' | Taxable '+rateMoney(taxable)+taxSplitTxt+(refEl?' · Credit '+rateMoney(Math.max(0,curAmt-refund)):''):'');
  }else{
    const rate=n(rateEl?.value)||v2RateForPurity(22)||0;
    if(fill&&amtEl&&weight>0&&rate>0){
      const base=rbRound(weight*rate);
      amtEl.value=(gstOn?rbRound(base*1.03):base).toFixed(2);
    }
    const curAmt=n(amtEl?.value),taxable=gstOn?rbRound(curAmt/1.03):curAmt,gstAmt=rbRound(curAmt-taxable),refund=n(refEl?.value);
    if(node)node.textContent=curAmt>0?('Rate Book / Direct Return · Taxable '+rateMoney(taxable)+(gstOn?' · CGST '+rateMoney(rbRound(gstAmt/2))+' + SGST '+rateMoney(rbRound(gstAmt-rbRound(gstAmt/2))):' · No GST')+(refEl?' · Customer Credit '+rateMoney(Math.max(0,curAmt-refund)):'')):'Select an original bill, pick a Sold Tag, or enter weight & rate.';
  }
  window.glNotifyHostReturnChanged(scope);
};
window.rbMetalCalc=function(el){const scope=rbScope(el);if(!scope)return;const wt=n(rbField(scope,'weight')?.value),less=n(rbField(scope,'lessWeight')?.value),pur=n(rbField(scope,'purity')?.value),net=rbGrams(wt-less),pure=rbGrams(net*pur/100),node=scope.querySelector('#rbMetalValue');if(node)node.textContent='Net weight '+fmt(net)+' g · Pure weight '+fmt(pure)+' g';};
window.rbSaveRecord=async function(event){
  event.preventDefault();event.stopPropagation();
  const scope=rbScope(event.target);if(!scope)return;
  const get=name=>String(rbField(scope,name)?.value??''),kind=scope.dataset.kind,id=get('id'),old=db.payments.find(x=>x.id===id),partyId=get('partyId'),now=new Date().toISOString();
  const panel=scope.closest('#glSalesReturnPanel');
  const hostForm=panel?.closest?.('#customerSaleForm,#rcEstimateForm');
  const effectivePartyId=partyId||(hostForm?.elements?.partyId?.value||hostForm?.elements?.customerId?.value||'');
  if(!panel&&!account(effectivePartyId,'customer'))return say('Select a registered customer.');
  if(panel&&hostForm){
    if(effectivePartyId&&rbField(scope,'partyId'))rbField(scope,'partyId').value=effectivePartyId;
    const draft=window.glReadDraftReturnInPanel(hostForm);
    if(!draft||n(draft.amount)<=0||n(draft.returnWeight)<=0)return say('Enter return weight and credit amount.');
    if(draft.invoiceId&&draft.sourceItemId){
      const sale=rbCustomerSales().find(x=>x.id===draft.invoiceId);
      if(sale){
        const excl=draft.returnId||(draft.localKey&&draft.localKey!=='draft'?draft.localKey:'');
        const limit=rbReturnLimit(sale,draft.sourceItemId,excl,hostForm);
        const sRate=n(sale.gstRate)||3;
        const maxAmt=(!sale.gstEnabled&&draft.gstEnabled)?rbRound(limit.amount*(1+sRate/100)):limit.amount;
        if(!limit.item||draft.returnWeight>limit.weight+.0005||draft.amount>maxAmt+.05)return say('Return weight or credit exceeds the remaining original item value ('+rateMoney(maxAmt)+').');
      }
    }
    const existingList=window.glGetContextSalesReturns(hostForm);
    const key=draft.localKey&&draft.localKey!=='draft'?draft.localKey:('sr-local-'+Date.now());
    const savedEntry=Object.assign({},draft,{localKey:key});
    const nextList=existingList.some(x=>(draft.returnId&&x.returnId===draft.returnId)||x.localKey===key)
      ?existingList.map(x=>((draft.returnId&&x.returnId===draft.returnId)||x.localKey===key)?savedEntry:x)
      :[...existingList,savedEntry];
    window.glSetContextSalesReturns(hostForm,nextList);
    if(rbField(scope,'returnWeight'))rbField(scope,'returnWeight').value='';
    if(rbField(scope,'amount'))rbField(scope,'amount').value='';
    scope.dataset.localKey='draft';
    if(typeof panel.refreshAppliedList==='function')panel.refreshAppliedList();
    window.glNotifyHostReturnChanged(hostForm);
    say('Sales return (−'+rateMoney(savedEntry.amount)+') applied to '+((hostForm.getAttribute?.('id')||'')==='rcEstimateForm'?'quotation':'sales bill')+'.');
    return;
  }
  let item=Object.assign({},old||{},{id:id||crypto.randomUUID(),accountType:'customer',retailKind:kind,partyId:effectivePartyId,when:get('when')||rbNow(),documentNo:get('documentNo').trim()||(kind==='return'?'SR':kind.toUpperCase())+'-'+Date.now().toString(36).toUpperCase(),notes:get('notes'),createdAt:old?.createdAt||now,updatedAt:now});
  if(kind==='metal'){const weight=n(get('weight')),lessWeight=n(get('lessWeight')),purity=n(get('purity')),net=rbGrams(weight-lessWeight),pureGrams=rbGrams(net*purity/100);if(weight<=0||lessWeight<0||net<=0||purity<1||purity>100)return say('Check gross/less weight and manual testing purity from 1 to 100.');if(id&&(pureGrams+0.0001<rbMetalUsed(id)||old.partyId!==effectivePartyId&&rbMetalUsed(id)>0))return say('This metal advance is already applied. Keep its customer and at least the used pure weight.');Object.assign(item,{kind:'Metal weight advance',amount:0,weight,lessWeight,netWeight:net,purity,pureGrams,product:get('product').trim()});}
  else if(kind==='return'){
    const invoiceId=get('invoiceId'),sale=invoiceId?rbCustomerSales(effectivePartyId).find(x=>x.id===invoiceId):null,sourceItemId=get('sourceItemId');
    const returnWeight=rbGrams(n(get('returnWeight'))),returnPieces=n(get('returnPieces'))||(returnWeight>0?1:0),amount=rbRound(n(get('amount')));
    const refundAmount=rbRound(n(get('refundAmount'))),refundMethod=get('refundMethod')||'Cash',refundReference=get('refundReference').trim();
    if(returnWeight<=0||amount<=0)return say('Enter positive return weight and return credit amount.');
    if(refundAmount<0||refundAmount>amount+.01)return say('Refund paid cannot exceed the return credit amount.');
    if(id&&rbRound(amount-refundAmount)+.01<window.rbReturnUsed(id))return say('This sales return credit is already applied to a sales bill. Keep enough credit to cover the applied amount.');
    let product=get('product').trim()||'Jewellery',tagCode=get('tagCode').trim(),hsn='7113',metalType='Gold',grossWeight=returnWeight,lessWeight=0,rate=n(get('returnRate'));
    if(sale){
      const limit=rbReturnLimit(sale,sourceItemId,id),gstOnRec=rbField(scope,'returnGstEnabled')?!!rbField(scope,'returnGstEnabled').checked:!!sale.gstEnabled,sRate=n(sale.gstRate)||3,targetLine=sale.gstEnabled?(gstOnRec?limit.lineValue:limit.taxableLineValue):(gstOnRec?rbRound(limit.lineValue*(1+sRate/100)):limit.lineValue),maxAmt=(!sale.gstEnabled&&gstOnRec)?rbRound(limit.amount*(1+sRate/100)):limit.amount,max=limit.item?(n(limit.item.netWeight)>0?rbRound(targetLine*returnWeight/n(limit.item.netWeight)):(n(limit.item.pieces)>0?rbRound(targetLine*returnPieces/n(limit.item.pieces)):maxAmt)):0;
      if(!limit.item||returnWeight>limit.weight+.0005||returnPieces<0||!Number.isInteger(returnPieces)||returnPieces>limit.pieces||amount>maxAmt+.05||amount>max+.05)return say('Return weight, pieces or credit exceeds the remaining original item value.');
      product=limit.item.product||product;
      tagCode=tagCode||limit.item.tagCode||'';
      hsn=limit.item.hsn||'7113';
      metalType=limit.item.metalType||'Gold';
      grossWeight=rbGrams(n(limit.item.grossWeight)*Math.min(1,n(limit.item.netWeight)>0?returnWeight/n(limit.item.netWeight):1))||returnWeight;
      lessWeight=rbGrams(Math.max(0,grossWeight-returnWeight));
      rate=n(limit.item.rate)||rate;
    }else if(tagCode){
      const tag=rbFindTagOrLot(tagCode);
      if(tag){product=tag.product||product;hsn=tag.hsn||'7113';metalType=tag.metalType||'Gold';}
    }
    if(product.toLowerCase().includes('silver'))metalType='Silver';
    const gstOn=rbField(scope,'returnGstEnabled')?!!rbField(scope,'returnGstEnabled').checked:(sale?!!sale.gstEnabled:true);
    const gstRate=gstOn?(n(sale?.gstRate)||3):0,taxableValue=gstOn?rbRound(amount/(1+gstRate/100)):amount,gstAmount=rbRound(amount-taxableValue);
    Object.assign(item,{
      kind:'Sales return',
      method:refundAmount>=amount-.01?('Refund · '+refundMethod):(refundAmount>0?('Partial refund · '+refundMethod):'Account credit'),
      invoiceId:sale?sale.id:'',invoiceNo:sale?.documentNo||'',sourceItemId:sale?sourceItemId:'',
      tagCode,hsn,metalType,product,grossWeight,lessWeight,returnWeight,returnPieces,rate,
      gstEnabled:gstOn,gstRate,taxableValue,gstAmount,
      cgst:sale?.gstMode==='igst'?0:rbRound(gstAmount/2),sgst:sale?.gstMode==='igst'?0:rbRound(gstAmount-rbRound(gstAmount/2)),igst:sale?.gstMode==='igst'?gstAmount:0,
      amount,refundAmount,refundMethod:refundAmount>0?refundMethod:'',refundReference:refundAmount>0?refundReference:'',
      createLotEntry:!!rbField(scope,'createLotEntry')?.checked,
      reason:get('reason'),reference:sale?.documentNo||refundReference||tagCode||''
    });
  }
  else{const amount=n(get('amount')),method=get('method')||'Cash',invoiceId=kind==='receipt'?get('invoiceId'):'';if(amount<=0||!RB_METHODS.includes(method))return say('Enter a valid amount and payment method.');if(kind==='advance'&&id&&(amount+.001<rbCashUsed(id)||old.partyId!==effectivePartyId&&rbCashUsed(id)>0))return say('This advance is already applied. Keep its customer and at least the used amount.');if(invoiceId){const sale=rbCustomerSales(effectivePartyId).find(x=>x.id===invoiceId),available=sale?rbInvoiceBalance(sale)+(old?.invoiceId===invoiceId?n(old.amount):0):0;if(!sale||amount>Math.max(0,available)+.001)return say('Receipt exceeds this bill’s remaining balance. Leave the bill link blank to record account credit.');}Object.assign(item,{kind:kind==='advance'?'Amount advance':'Receipt',method,amount:rbRound(amount),invoiceId,reference:get('reference').trim()});}
  if(id&&!(await glModalConfirm('Save changes to this '+kind+' entry?')))return;
  if(kind==='return'){if(old)window.rvSyncReturnedTag(old,true);window.rvSyncReturnedTag(item,false);}
  const index=db.payments.findIndex(x=>x.id===item.id);const oldPay=index>=0?JSON.parse(JSON.stringify(db.payments[index])):null;if(index<0)db.payments.push(item);else db.payments[index]=item;const pCust=(typeof account==='function'?account(item.partyId,'customer')?.name:'')||'Customer';window.glPushRecordChange?.({module:rbSection||'Receipt',action:id?'Edited':'Created',docNo:item.documentNo||item.id.slice(0,8),partyName:pCust,oldAmt:oldPay?n(oldPay.amount):null,newAmt:n(item.amount),extra:item.method||'',route:'Sales',undo:{collection:'payments',id:item.id,actionType:oldPay?'restore':'remove',prevRecord:oldPay}});edit=null;save();render();say(rbSection+' saved.');
};

function rbBuildChitPdfData(doc,items=[]){
  const mappingId=doc?.chitMappingId||'';
  const hasChit=!!(mappingId||doc?.chitNumber||n(doc?.chitAmount)>0||n(doc?.chitUsedWeight)>0||n(doc?.chitTotalBenefit)!==0);
  if(!hasChit)return null;
  const cs=(mappingId&&typeof window.rcChitSummary==='function')?window.rcChitSummary(mappingId,{considerChitWeight:doc?.considerChitWeight,bonus:doc?.chitBonus,deduction:doc?.chitDeduction}):null;
  const paid=rbRound(n(doc?.chitPaid??cs?.paid));
  const bonus=rbRound(n(doc?.chitBonus??cs?.bonus));
  const deduction=rbRound(n(doc?.chitDeduction??cs?.deduction));
  const amount=rbRound(n(doc?.chitAmount??Math.max(0,paid+bonus-deduction)));
  const accumWeight=rbGrams(n(doc?.chitMetalWeight??cs?.metalWeight));
  const usedWeight=rbGrams(n(doc?.chitUsedWeight));
  const avgRate=cs?.avgRate>0?cs.avgRate:(accumWeight>0&&paid>0?rbRound(paid/accumWeight):0);
  const itemRows=(items||[]).filter(x=>n(x.chitWeight)>0||n(x.chitCoveredWeight)>0||n(x.chitRateBenefit)!==0||n(x.wastageDiscountAmount)>0||n(x.makingDiscountAmount)>0).map(x=>({
    product:x.product||'Gold item',
    rate:n(x.rate),
    netWeight:n(x.netWeight??x.weight),
    chitWeight:n(x.chitWeight),
    coveredWeight:n(x.chitCoveredWeight),
    nonChitWeight:n(x.nonChitWeight??Math.max(0,n(x.netWeight??x.weight)-n(x.chitWeight))),
    chitPaidAmount:n(x.chitPaidAmount),
    rateBenefit:n(x.chitRateBenefit),
    wastageDiscountGrams:n(x.wastageDiscountGrams),
    wastageDiscountAmount:n(x.wastageDiscountAmount),
    makingDiscountAmount:n(x.makingDiscountAmount),
    subtotal:n(x.subtotal)
  }));
  return {
    mappingId,
    passbook:doc?.chitNumber||cs?.chitNumber||'',
    schemeName:cs?.typeName||'',
    scheme:cs?.scheme||'',
    mode:cs?.mode||(accumWeight>0?'Weight':'Amount'),
    ornamentType:doc?.chitOrnamentType||cs?.ornamentType||'Gold',
    duesText:cs?(cs.duesPaid+'/'+cs.totalDues):'',
    status:cs?.status||doc?.chitStatus||'',
    considerChitWeight:!!(doc?.considerChitWeight??cs?.considerChitWeight),
    accumWeight,
    usedWeight,
    principalUsed:rbRound(n(doc?.chitPrincipalUsed||(accumWeight>0&&usedWeight>0?paid*Math.min(1,usedWeight/accumWeight):0))),
    avgRate,
    paid,
    bonus,
    deduction,
    amount,
    rateBenefit:rbRound(n(doc?.chitRateBenefit)),
    wastageDiscount:rbRound(n(doc?.chitWastageDiscount)),
    makingDiscount:rbRound(n(doc?.chitMakingDiscount)),
    totalBenefit:rbRound(n(doc?.chitTotalBenefit)),
    wastageBenefitPercent:n(cs?.wastageBenefitPercent),
    mcBenefitRate:n(cs?.mcBenefitRate),
    noMakingCharge:!!cs?.noMakingCharge,
    items:itemRows
  };
}
window.rbBuildChitPdfData=rbBuildChitPdfData;
function rbBillModel(sale){
  const customer=account(sale.partyId,'customer')||{},items=(sale.invoiceItems?.length?sale.invoiceItems.map(x=>{const calc=rbItemCalc(x);return (n(sale.chitAmount)>0||n(sale.chitUsedWeight)>0||n(x.chitWeight)>0||n(x.wastageDiscountAmount)>0||n(x.makingDiscountAmount)>0)?Object.assign(calc,{goldAmount:n(x.goldAmount??calc.goldAmount),wastageGrams:n(x.wastageGrams??calc.wastageGrams),wastageAmount:n(x.wastageAmount??calc.wastageAmount),makingTotal:n(x.makingTotal??calc.makingTotal),subtotal:n(x.subtotal??calc.subtotal),chitWeight:n(x.chitWeight),chitCoveredWeight:n(x.chitCoveredWeight),nonChitWeight:x.nonChitWeight!==undefined?n(x.nonChitWeight):rbGrams(Math.max(0,calc.netWeight-n(x.chitWeight))),chitPaidAmount:n(x.chitPaidAmount),chitRateBenefit:n(x.chitRateBenefit),wastageDiscountGrams:n(x.wastageDiscountGrams),wastageDiscountAmount:n(x.wastageDiscountAmount),makingDiscountAmount:n(x.makingDiscountAmount)}):calc;}):rbInvoiceItems(sale)),balance=rbInvoiceBalance(sale),delivery=account(sale.deliveryId,'customer');
  const ogItems=(Array.isArray(sale.oldGoldItems)?sale.oldGoldItems:[]).map(x=>Object.assign({},x,{type:x.type||'',remarks:x.remarks||'',grossWeight:n(x.grossWeight??x.gross??x.weight??0),lessWeight:n(x.lessWeight??x.lessGrams??0),netWeight:n(x.netWeight??x.net??x.weight??0),testingPurity:n(x.testingPurity??x.testing??x.purity??0)}));
  const ogLbl=ogItems.map(x=>x.type||x.product||'').filter((v,i,a)=>v&&a.indexOf(v)===i).join(', ');
  const itemsSub=n(sale.subtotal)||rbRound(n(sale.goldAmount)+n(sale.wastageAmount)+n(sale.makingTotal)+n(sale.stoneAmount)+n(sale.otherAmount));
  const purchaseVal=n(sale.saleWithGST)||rbRound(itemsSub+n(sale.gstAmount));
  const totals=[];
  if(n(sale.exchangeAmount)>0)totals.push(['Old exchange'+(ogLbl?' ('+ogLbl+')':''),'− '+rateMoney(sale.exchangeAmount)]);
  totals.push(['Items total',rateMoney(itemsSub)]);
  if(sale.gstEnabled){if(sale.gstMode==='igst')totals.push(['IGST '+n(sale.gstRate)+'%',rateMoney(sale.igst)]);else totals.push(['CGST '+n(sale.gstRate)/2+'%',rateMoney(sale.cgst)],['SGST '+n(sale.gstRate)/2+'%',rateMoney(sale.sgst)]);}
  totals.push(['Purchase value',rateMoney(purchaseVal)]);
  if(n(sale.discount)>0)totals.push(['Discount','− '+rateMoney(sale.discount)]);
  if(n(sale.salesReturnAmount)>0)totals.push(['Sales return credit'+((sale.salesReturnItems?.length)?' ('+sale.salesReturnItems.map(r=>r.product||'Return').join(', ')+')':''),'− '+rateMoney(sale.salesReturnAmount)]);
  if(n(sale.metalAdvanceAmount)>0)totals.push(['Metal advance applied','− '+rateMoney(sale.metalAdvanceAmount)]);
  if(n(sale.chitAmount)>0||sale.chitMappingId||sale.chitNumber)totals.push(['Chit deduction'+(sale.chitNumber?' ('+sale.chitNumber+')':''),'− '+rateMoney(sale.chitAmount)]);
  if(n(sale.giftVoucherCredit)>0)totals.push(['Gift voucher '+String(sale.giftVoucherCode||''),'− '+rateMoney(sale.giftVoucherCredit)]);
  if(n(sale.roundOff))totals.push(['Round off',rateMoney(sale.roundOff)]);
  totals.push(['NET PAYABLE',rateMoney(sale.amount),true]);
  if(n(sale.cashAdvanceAmount)>0)totals.push(['Amount advance applied','− '+rateMoney(sale.cashAdvanceAmount)]);
  const collections=sale.collections?.length?sale.collections:sale.collectedAmount?[{method:sale.collectedMethod||'Cash',amount:sale.collectedAmount,reference:sale.collectedReference}]:[];
  for(const x of collections)if(n(x.amount)>0)totals.push(['Collected · '+x.method+(x.reference?' ('+x.reference+')':''),'− '+rateMoney(x.amount)]);
  for(const p of db.payments.filter(x=>x.invoiceId===sale.id&&['receipt','return'].includes(x.retailKind))){const creditVal=p.retailKind==='return'?window.rbReturnUnallocatedCredit(p):n(p.amount);if(creditVal>0)totals.push([p.retailKind==='return'?'Sales return credit':'Later receipt · '+(p.method||p.kind),'− '+rateMoney(creditVal)]);}
  const exMode=sale.excessReturnMethod||'Cash';
  if(balance<0&&exMode!=='Keep as Advance'){
    totals.push(['Excess returned · '+exMode+(sale.excessReturnReference?' ('+sale.excessReturnReference+')':''),rateMoney(Math.abs(balance))]);
    totals.push(['✓ Balance settled',rateMoney(0),true]);
  }else{
    totals.push([balance<0?'Customer credit':balance===0?'✓ Balance settled':'Balance to collect',rateMoney(Math.abs(balance)),true]);
  }
  const chitPdf=rbBuildChitPdfData(sale,items);
  return {kind:'bill',retail:true,title:'JEWELLERY SALES BILL',entityLabel:'Customer',entityName:customer.name||'Customer',entityDetails:[customer.address,customer.city,customer.phone,delivery?'Delivery: '+delivery.name:'',sale.placeOfSupply?'Place of supply: '+sale.placeOfSupply:'',sale.chitNumber?'Chit Passbook: '+sale.chitNumber:'',n(sale.chitUsedWeight)>0?'Chit Wt Adjusted: '+fmt(sale.chitUsedWeight)+' g':'',n(sale.chitTotalBenefit)>0?'Chit Benefits: '+rateMoney(sale.chitTotalBenefit):(n(sale.chitTotalBenefit)<0?'Chit Rate Diff: −'+rateMoney(Math.abs(sale.chitTotalBenefit)):'')].filter(Boolean).join(' · '),reference:sale.documentNo||sale.id?.slice(0,12)||'DRAFT',date:pdfDateText(sale.when),taxEnabled:!!sale.gstEnabled,invoiceItems:items,exchange:ogItems,chit:chitPdf,totals,notes:[sale.reference,sale.notes].filter(Boolean).join(' · ')};
}
const rbPreviousBillMarkup=window.pdfBillMarkup;
window.pdfBillMarkup=function(model,c,template){
  if(typeof rbPreviousBillMarkup==='function'){
    return rbPreviousBillMarkup(model,c,template);
  }
  return '';
};
window.rbPrintSaved=function(id,forcedTemplate=null,options={}){const sale=rbCustomerSales().find(x=>x.id===id);if(!sale)return;const opts=Object.assign({preview:!options?.directPrint},options||{});pdfPrintModel(rbBillModel(sale),'retail',forcedTemplate,opts);};
window.rbPrintSavedPos=function(id){return window.rbPrintSaved(id,'thermal-80',{directPrint:true,preview:false});};
window.rbPrintCurrent=function(forcedTemplate=null,options={preview:true}){const form=document.getElementById('customerSaleForm');if(!form?.dataset.retailBill)return;if(!form.reportValidity())return;const totals=rbFormTotals(form),error=rbValidateBill(form,totals,false);if(error)return say(error);const sale=rbBuildSale(form,totals);sale.id=form.elements.id.value;const model=rbBillModel(sale);if(!sale.id)model.reference='DRAFT · '+(sale.documentNo||'unsaved bill');pdfPrintModel(model,'retail',forcedTemplate,options);};
const rbPreviousPrintCustomer=window.printCustomerSaleBill;
window.printCustomerSaleBill=function(forcedTemplate=null){return document.querySelector('#customerSaleForm[data-retail-bill]')?rbPrintCurrent(forcedTemplate):rbPreviousPrintCustomer();};
function rbRecordModel(rows,title){return {kind:'ledger',retail:true,title:title.toUpperCase(),entityLabel:'Shop',entityName:goldleafContext?.shop_name||'Goldleaf',entityDetails:'Retail customer records',reference:'',date:'All recorded dates',heads:['Date','Entry','Customer','Details','Amount ₹','Pure weight g'],rows:rows.map(x=>[typeof whenShow==='function'?whenShow(x):String(x.when||'').slice(0,16).replace('T',' ')||'—',x.documentNo||x.id.slice(0,8),accountName(x.partyId,'customer'),[x.product,x.method,x.reference,x.notes].filter(Boolean).join(' · '),x.retailKind==='metal'?'—':rateMoney(x.amount),x.retailKind==='metal'?fmt(x.pureGrams):'—']),totals:[['Total recorded amount',rateMoney(rows.reduce((s,x)=>s+n(x.amount),0)),true],['Metal advance pure weight',fmt(rows.filter(x=>x.retailKind==='metal').reduce((s,x)=>s+n(x.pureGrams),0))+' g']]};}
window.rbPrintRecord=function(id){const row=db.payments.find(x=>x.id===id);if(row)pdfPrintModel(rbRecordModel([row],row.kind||'Receipt'),'retail');};
window.rbPrintRecordList=function(kind){const rows=rbRecords(kind);if(!rows.length)return say('No records to print yet.');pdfPrintModel(rbRecordModel(rows,RB_SECTIONS.find(x=>({'Sales Return':'return','Receipt':'receipt','Advance Amount':'advance','Metal Weight Advance':'metal'})[x]===kind)||'Customer records'),'retail');};
function rbSavedSales(){
  return rbCustomerSales().sort((a,b)=>String(b.when||'').localeCompare(String(a.when||''))
    ||String(b.createdAt||'').localeCompare(String(a.createdAt||'')));
}
window.rbPrewarmSaleWa=function(id){
  try{
    if(typeof window.glCanAccessWhatsApp==='function'&&!window.glCanAccessWhatsApp())return;
    if(typeof window.glPrewarmPdfShare!=='function')return;
    const sale=rbCustomerSales().find(x=>x.id===id);
    if(!sale)return;
    const fname=String(sale.documentNo||String(sale.id).slice(0,8)).replace(/[^A-Za-z0-9_-]+/g,'-')+'.pdf';
    window.glPrewarmPdfShare(rbBillModel(sale),'retail',null,fname,false);
  }catch(_){}
};
window.rbShareSaleWhatsApp=async function(id,directMode=''){
  if (typeof window.glCanAccessWhatsApp === 'function' && !window.glCanAccessWhatsApp()) {
    return say('🔒 WhatsApp Module is not enabled for this shop. Contact Super Admin.');
  }
  const sale=rbCustomerSales().find(x=>x.id===id);
  if(!sale)return say('Sales bill not found.');
  const cust=typeof account==='function'?account(sale.partyId,'customer'):null;
  const raw=String(cust?.whatsapp||cust?.phone||cust?.mobile||cust?.alternatePhone||'').replace(/\D/g,'');
  const num=raw.length===10?'91'+raw:raw;
  if(!/^\d{11,15}$/.test(num)) return say('Add a valid 10-digit WhatsApp or mobile number to this customer first.');
  const shop=(typeof goldleafContext!=='undefined'&&goldleafContext?.shop_name)||db?.shopName||'Goldleaf Jewellery';
  const docLabel=sale.documentNo||String(sale.id).slice(0,8);
  const msg=(typeof window.glFormatWaTemplate==='function')
    ?window.glFormatWaTemplate('sale',{
      shop,
      customer:cust?.name||'Customer',
      phone:raw,
      docNo:docLabel,
      date:sale.when?String(sale.when).replace('T',' '):new Date().toLocaleDateString('en-IN'),
      itemsShort:sale.product||'Jewellery',
      netWeight:fmt(sale.weight)+'g',
      total:rateMoney(sale.saleAmount??sale.amount),
      paid:rateMoney(sale.collectedAmount),
      balance:rateMoney(rbInvoiceBalance(sale))
    })
    :(shop+'\nSales Bill: '+docLabel+'\nCustomer: '+(cust?.name||'Customer')+'\nItems: '+(sale.product||'Jewellery')+' ('+fmt(sale.weight)+' g)\nTotal: '+rateMoney(sale.saleAmount??sale.amount)+'\nCollected: '+rateMoney(sale.collectedAmount)+'\nBalance: '+rateMoney(rbInvoiceBalance(sale)));
  const fname=String(docLabel).replace(/[^A-Za-z0-9_-]+/g,'-')+'.pdf';
  if(directMode==='pdf'&&typeof window.pdfShareOrDownload==='function'){
    return window.pdfShareOrDownload(rbBillModel(sale),'retail',null,num,fname);
  }
  if(directMode==='sms'){
    return window.glSendWhatsAppMessage?window.glSendWhatsAppMessage({ phone: num, text: msg, shopName: shop }):(window.glOpenSingleWhatsappTab?window.glOpenSingleWhatsappTab('https://web.whatsapp.com/send?phone='+num+'&text='+encodeURIComponent(msg),num,msg):window.open('https://web.whatsapp.com/send?phone='+num+'&text='+encodeURIComponent(msg),'gl_whatsapp_web'));
  }
  const modeInfo=typeof window.glGetWaDispatchMode==='function'?window.glGetWaDispatchMode():{apiConfigured:false,quickAction:'ask',modeLabel:'WhatsApp Web'};
  if(modeInfo.quickAction==='sms'){
    return window.glSendWhatsAppMessage?window.glSendWhatsAppMessage({ phone: num, text: msg, shopName: shop }):(window.glOpenSingleWhatsappTab?window.glOpenSingleWhatsappTab('https://web.whatsapp.com/send?phone='+num+'&text='+encodeURIComponent(msg),num,msg):window.open('https://web.whatsapp.com/send?phone='+num+'&text='+encodeURIComponent(msg),'gl_whatsapp_web'));
  }
  if(modeInfo.quickAction==='pdf'&&typeof window.pdfShareOrDownload==='function'){
    return window.pdfShareOrDownload(rbBillModel(sale),'retail',null,num,fname);
  }
  const billModel=rbBillModel(sale);
  const warm=typeof window.glPrewarmPdfShare==='function'?window.glPrewarmPdfShare(billModel,'retail',null,fname,true):null;
  document.getElementById('rbWaChoiceModal')?.remove();
  const bd=document.createElement('div');
  bd.id='rbWaChoiceModal';
  bd.className='retail-modal-backdrop';
  bd.innerHTML='<section class="retail-modal" role="dialog" aria-modal="true" style="width:min(440px,100%);padding:22px">'
    +'<header class="retail-modal-head"><div><h2>⚡ WhatsApp Sales Bill</h2><p>Send <strong>'+esc(docLabel)+'</strong> to '+esc(cust?.name||'Customer')+' (+'+esc(num)+')</p></div><button type="button" onclick="this.closest(\'.retail-modal-backdrop\').remove()">×</button></header>'
    +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px">'
    +'<button type="button" id="rbWaSendSmsBtn" class="primary" style="min-height:54px;font-weight:750">💬 SMS / Message<br><small style="font-weight:500;opacity:.88">Instant · 0ms</small></button>'
    +'<button type="button" id="rbWaSendPdfBtn" style="min-height:54px;font-weight:750;background:#143d2b;color:#f7eed6;border-color:#c89d3c">📄 Bill PDF<br><small id="rbWaPdfSpeedLbl" style="font-weight:500;opacity:.9">'+(warm?.resolvedBlob?('⚡ Ready · '+warm.kb+' KB'):'⚡ Pre-building…')+'</small></button>'
    +'</div></section>';
  bd.addEventListener('click',e=>{if(e.target===bd)bd.remove();});
  document.body.append(bd);
  if(warm?.blobPromise){
    warm.blobPromise.then(()=>{const l=document.getElementById('rbWaPdfSpeedLbl');if(l)l.textContent='⚡ Ready · '+(warm.kb||75)+' KB';}).catch(()=>{});
  }
  document.getElementById('rbWaSendSmsBtn').onclick=()=>{
    bd.remove();
    if(typeof window.glSendWhatsAppMessage==='function')window.glSendWhatsAppMessage({ phone: num, text: msg, shopName: shop });
    else if(window.glOpenSingleWhatsappTab)window.glOpenSingleWhatsappTab('https://web.whatsapp.com/send?phone='+num+'&text='+encodeURIComponent(msg),num,msg);else window.open('https://web.whatsapp.com/send?phone='+num+'&text='+encodeURIComponent(msg),'gl_whatsapp_web');
  };
  document.getElementById('rbWaSendPdfBtn').onclick=()=>{
    bd.remove();
    if(typeof window.pdfShareOrDownload==='function')window.pdfShareOrDownload(billModel,'retail',null,num,fname);
  };
};
function rbSalesHistoryTable(sales){
  if(!sales.length)return '<div class="empty">No sales bills yet.</div>';
  const waOn = typeof window.glCanAccessWhatsApp === 'function' && window.glCanAccessWhatsApp();
  const rows=sales.map(sale=>{
    const id=esc(sale.id);
    const actions='<div class="rb-history-actions gl-icon-act-bar">'
      +'<button type="button" class="gl-icon-act" data-gl-ico="edit" title="Edit Sales Bill" aria-label="Edit Sales Bill" data-bill-id="'+id+'" onclick="rbEdit(this.dataset.billId)">✏️</button>'
      +'<button type="button" class="gl-icon-act" data-gl-ico="view" title="View / Print A4 PDF" aria-label="View or Print A4 PDF" data-bill-id="'+id+'" onclick="rbPrintSaved(this.dataset.billId)">👁️</button>'
      +'<button type="button" class="gl-icon-act" data-gl-ico="print" title="Print 80mm POS Receipt" aria-label="Print 80mm POS Receipt" data-bill-id="'+id+'" onclick="rbPrintSavedPos(this.dataset.billId)">🖨️</button>'
      +(waOn?'<button type="button" class="gl-icon-act wa" data-gl-ico="wa" data-gl-wa-feature="1" title="WhatsApp Customer" aria-label="WhatsApp Customer" data-bill-id="'+id+'" onmouseenter="window.rbPrewarmSaleWa&&rbPrewarmSaleWa(this.dataset.billId)" onclick="rbShareSaleWhatsApp(this.dataset.billId)">💬</button>':'')
      +'<button type="button" class="gl-icon-act danger" data-gl-ico="del" title="Delete Sales Bill" aria-label="Delete Sales Bill" data-bill-id="'+id+'" onclick="rbDeleteSale(this.dataset.billId)">🗑️</button></div>';
    return [esc(sale.documentNo||String(sale.id).slice(0,8)),esc(String(sale.when||'').replace('T',' ')),
      esc(accountName(sale.partyId,'customer')),esc(sale.product),fmt(sale.weight)+' g',
      rateMoney(sale.saleAmount??sale.amount),rateMoney(sale.exchangeAmount),
      rateMoney(sale.collectedAmount),rateMoney(rbInvoiceBalance(sale)),actions];
  });
  const sum=(value)=>sales.reduce((total,sale)=>total+n(value(sale)),0);
  rows.push(['TOTAL · '+sales.length,'','','',fmt(sum(s=>s.weight))+' g',rateMoney(sum(s=>s.saleAmount??s.amount)),rateMoney(sum(s=>s.exchangeAmount)),rateMoney(sum(s=>s.collectedAmount)),rateMoney(sum(s=>rbInvoiceBalance(s))),'']);
  return '<div class="rb-total-history">'+table(['Bill','Date','Customer','Products','Net g','Sale ₹','Old gold ₹','Collected ₹','Pending ₹','Actions'],rows)+'</div>';
}
const rbDeleteBtnStyle=document.createElement('style');
rbDeleteBtnStyle.textContent='.rb-delete-btn:not(.gl-icon-act){background:#fff2ef!important;color:#a23b32!important;border:1px solid #e4b8b2!important;font-weight:700!important}.rb-delete-btn:not(.gl-icon-act):hover{background:#fde4de!important;border-color:#d49289!important}html[data-theme="dark"] .rb-delete-btn:not(.gl-icon-act){background:#402523!important;color:#ffc2b9!important;border-color:#744943!important}html[data-theme="dark"] .rb-delete-btn:not(.gl-icon-act):hover{background:#522e2b!important}';
document.head.append(rbDeleteBtnStyle);
window.rbDeleteSale=async function(id){
  if(!session||!goldleafContext?.has_access)return say('Please sign in first.');
  if(!goldleafContext?.is_super_admin&&typeof window.glShopHasFeature==='function'&&window.glShopHasFeature('lock_sales_delete')===true)return say('Sales bill deletion is locked by Super Admin.');
  const sale=rbCustomerSales().find(x=>x.id===id);
  if(!sale)return say('Sales bill not found.');
  const docLabel=sale.documentNo||String(sale.id).slice(0,8);
  const linkedReturns=(db.payments||[]).filter(x=>(x.invoiceId===id||x.createdBySaleId===id)&&x.retailKind==='return');
  const linkedAutoAdvances=(db.payments||[]).filter(x=>x.createdFromSaleId===id&&x.retailKind==='advance');
  const unlinkedAppliedReturns=(db.payments||[]).filter(x=>x.appliedToSaleId===id&&x.createdBySaleId!==id&&x.invoiceId!==id&&x.retailKind==='return');
  const linkedReceipts=(db.payments||[]).filter(x=>x.invoiceId===id&&x.retailKind==='receipt');
  const msg='Delete sales bill '+docLabel+' ('+rateMoney(sale.saleAmount??sale.amount)+')?'
    +(linkedReturns.length?'\n• '+linkedReturns.length+' linked sales return(s) will also be deleted.':'')
    +(linkedAutoAdvances.length?'\n• '+linkedAutoAdvances.length+' quotation excess advance receipt(s) will be removed.':'')
    +(linkedReceipts.length?'\n• '+linkedReceipts.length+' linked receipt(s) will remain as unallocated customer credit.':'')
    +(sale.sourceQuoteId?'\n• Source quotation '+(sale.sourceQuoteNo||'')+' will reopen for conversion.':'')
    +'\n• Linked stock tags will return to In Stock and customer ledger will update.';
  if(!(await glModalConfirm(msg)))return;
  if(typeof window.glRequireOtp==='function'&&!(await window.glRequireOtp('otpSaleCancelDelete','Sales Bill Delete','Bill '+docLabel)))return;
  const now=new Date().toISOString();
  // Remove sale from db.sales first so deterministic rvSyncSoldTags computes exact remaining stock for partial-sale tags!
  db.sales=(db.sales||[]).filter(x=>x&&x.id!==id);
  if(!Array.isArray(db.deletedSaleIds))db.deletedSaleIds=[];
  if(!db.deletedSaleIds.includes(String(id)))db.deletedSaleIds.push(String(id));
  if(window.rvSyncSoldTags)window.rvSyncSoldTags(sale,{invoiceItems:[]});
  for(const d of (db.retailDocuments||[])){
    if(!d)continue;
    if((d.kind==='retail-chit-mapping'||d.type==='retail-chit-mapping')&&d.settledBySaleId===id){
      d.status='Active';d.settledAt='';d.settledBySaleId='';d.settledBillNo='';d.settleMethod='';d.settleAmount=0;d.settleWeight=0;d.updatedAt=now;
    }
    if((d.kind==='crm-voucher'||d.type==='crm-voucher')&&sale.giftVoucherId&&d.id===sale.giftVoucherId){
      d.isRedeemed=false;d.redeemedBySaleId='';d.redeemedAt='';d.updatedAt=now;
    }
    if((d.kind==='retail-estimate'||d.type==='retail-estimate')&&(d.convertedSaleId===id||(sale.sourceQuoteId&&d.id===sale.sourceQuoteId))){
      d.status=d.prevStatus||'Draft';d.convertedSaleId='';d.convertedBillNo='';d.convertedAt='';d.updatedAt=now;
    }
  }
  if(!Array.isArray(db.deletedRetailDocumentIds))db.deletedRetailDocumentIds=[];
  const closureIds=(db.retailDocuments||[]).filter(d=>d&&(d.kind==='retail-chit-entry'||d.type==='retail-chit-entry')&&d.entryType==='Closure'&&d.settledBySaleId===id).map(d=>String(d.id));
  for(const cid of closureIds){if(!db.deletedRetailDocumentIds.includes(cid))db.deletedRetailDocumentIds.push(cid);}
  if(closureIds.length)db.retailDocuments=(db.retailDocuments||[]).filter(d=>!closureIds.includes(String(d?.id||'')));
  if(!Array.isArray(db.deletedPaymentIds))db.deletedPaymentIds=[];
  for(const ret of linkedReturns){window.rvSyncReturnedTag(ret,true);if(!db.deletedPaymentIds.includes(String(ret.id)))db.deletedPaymentIds.push(String(ret.id));}
  for(const adv of linkedAutoAdvances){if(!db.deletedPaymentIds.includes(String(adv.id)))db.deletedPaymentIds.push(String(adv.id));}
  if(linkedReturns.length||linkedAutoAdvances.length){const dropSet=new Set([...linkedReturns.map(r=>r.id),...linkedAutoAdvances.map(a=>a.id)]);db.payments=(db.payments||[]).filter(p=>!dropSet.has(p.id));}
  for(const ret of unlinkedAppliedReturns){ret.appliedToSaleId='';ret.appliedToBillNo='';ret.updatedAt=now;}
  for(const rec of linkedReceipts){rec.invoiceId='';rec.updatedAt=now;}
  if(!Array.isArray(db.deletedSaleIds))db.deletedSaleIds=[];
  if(!db.deletedSaleIds.includes(String(id)))db.deletedSaleIds.push(String(id));
  db.sales=(db.sales||[]).filter(x=>x.id!==id);
  if(edit===id){
    edit=null;
    const f=document.getElementById('customerSaleForm');
    if(f)delete f.dataset.entryDirty;
  }
  save();
  const histModal=document.getElementById('rbHistoryPanel');
  if(histModal&&!histModal.classList.contains('hidden')){
    const scroll=histModal.querySelector('.retail-modal-scroll');
    if(scroll)scroll.innerHTML=rbSalesHistoryTable(rbSavedSales());
  }
  const delCust=(typeof account==='function'?account(sale.partyId,'customer')?.name:'')||'Customer';
  window.glPushRecordChange?.({module:'Sales Bill',action:'Deleted',docNo:docLabel,partyName:delCust,newAmt:n(sale.saleAmount??sale.amount),newWt:n(sale.weight),route:'Sales',undo:{collection:'sales',id,actionType:'restore',prevRecord:JSON.parse(JSON.stringify(sale))}});
  render();
  say('Sales bill '+docLabel+' deleted.');
};
window.rbDeleteRecord=async function(id){
  if(!session||!goldleafContext?.has_access)return say('Please sign in first.');
  const rec=(db.payments||[]).find(x=>x.id===id&&ownerType(x)==='customer');
  if(!rec)return say('Entry not found.');
  if(rec.retailKind==='advance'&&rbCashUsed(id)>0)return say('This advance is applied to a sales bill. Edit or remove that bill allocation first.');
  if(rec.retailKind==='return'&&window.rbReturnUsed(id)>0)return say('This sales return credit is adjusted on a sales bill. Edit or delete that bill first.');
  if(rec.retailKind==='metal'&&rbMetalUsed(id)>0)return say('This metal advance is applied to a sales bill. Edit or remove that bill allocation first.');
  const label=rec.documentNo||String(rec.id).slice(0,8);
  if(!(await glModalConfirm('Delete '+(rec.kind||'entry')+' '+label+'?')))return;
  if(rec.retailKind==='return')window.rvSyncReturnedTag(rec,true);
  const prevRec=JSON.parse(JSON.stringify(rec));
  if(!Array.isArray(db.deletedPaymentIds))db.deletedPaymentIds=[];
  if(!db.deletedPaymentIds.includes(String(id)))db.deletedPaymentIds.push(String(id));
  db.payments=(db.payments||[]).filter(x=>x.id!==id);
  if(edit===id){
    edit=null;
    const f=document.getElementById('rbRecordForm');
    if(f)delete f.dataset.entryDirty;
  }
  save();
  const delRecCust=(typeof account==='function'?account(rec.partyId,'customer')?.name:'')||'Customer';
  window.glPushRecordChange?.({module:rec.kind||'Payment Entry',action:'Deleted',docNo:label,partyName:delRecCust,newAmt:n(rec.amount),extra:rec.method||'',route:'Sales',undo:{collection:'payments',id,actionType:'restore',prevRecord:prevRec}});
  render();
  say((rec.kind||'Entry')+' '+label+' deleted.');
};
let rbHistoryQuery='',rbHistoryStatus='All';
window.rbFilterSalesHistory=function(q,status){
  if(q!==undefined)rbHistoryQuery=String(q);
  if(status!==undefined)rbHistoryStatus=String(status);
  const wrap=document.getElementById('rbSalesHistoryTableWrap');
  if(!wrap)return;
  const term=rbHistoryQuery.trim().toLowerCase();
  const filtered=rbSavedSales().filter(s=>{
    const bal=rbInvoiceBalance(s);
    if(rbHistoryStatus==='Paid'&&bal>0.01)return false;
    if(rbHistoryStatus==='Due'&&bal<=0.01)return false;
    if(rbHistoryStatus==='Credit'&&bal>=-0.01)return false;
    if(!term)return true;
    const cust=account(s.partyId,'customer');
    return [s.documentNo,cust?.name,cust?.phone,s.product,s.reference,s.salesperson].some(v=>String(v||'').toLowerCase().includes(term));
  });
  const list=(term||rbHistoryStatus!=='All')?filtered:filtered.slice(0,10);
  wrap.innerHTML=rbSalesHistoryTable(list);
  if(typeof window.glIconifyTableActions==='function')window.glIconifyTableActions();
};
function rbSalesHistorySection(){
  const sales=rbSavedSales();
  const recent=sales.slice(0,10);
  const viewAll=sales.length>recent.length?'<button type="button" onclick="rbShowHistory(true)">View all '+sales.length+' bills</button>':'';
  return '<section id="rbSalesHistory" class="panel rb-sales-history" aria-labelledby="rbSalesHistoryTitle" tabindex="-1">'
    +'<div class="rb-section-head" style="flex-wrap:wrap;gap:8px"><h2 id="rbSalesHistoryTitle">Sales history</h2><div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center"><input type="search" placeholder="Search bill no, customer, phone..." value="'+esc(rbHistoryQuery)+'" oninput="rbFilterSalesHistory(this.value,undefined)" style="min-height:34px;padding:4px 9px;border-radius:8px;border:1px solid var(--line);font-size:12px"><select onchange="rbFilterSalesHistory(undefined,this.value)" style="min-height:34px;padding:4px 8px;border-radius:8px;border:1px solid var(--line);font-size:12px">'+rbOptions(['All','Paid','Due','Credit'],rbHistoryStatus)+'</select>'+viewAll+'</div></div>'
    +'<div id="rbSalesHistoryTableWrap">'+rbSalesHistoryTable(recent)+'</div></section>';
}
window.rbShowHistory=function(showAll=false){
  const section=document.getElementById('rbSalesHistory');
  if(section&&!showAll){
    section.scrollIntoView({block:'start'});
    section.focus({preventScroll:true});
    return;
  }
  document.getElementById('rbHistoryPanel')?.remove();
  document.body.insertAdjacentHTML('beforeend',rbModal('rbHistoryPanel','Sales history',rbSalesHistoryTable(rbSavedSales())));
  if(typeof window.glIconifyTableActions==='function')window.glIconifyTableActions();
  rbDialog('rbHistoryPanel');
};
const rbPreviousSalesView=window.salesView;
window.salesView=function(){
  if(workspaceMode!=='retail'){
    if(typeof window.wholesalePartySaleView==='function')return window.wholesalePartySaleView();
    return rbPreviousSalesView();
  }
  return rbSection==='Bill'?rbBillView():rbRecordView();
};
const rbPreviousPaymentsView=window.paymentsView;
window.paymentsView=function(){if(workspaceMode!=='retail')return rbPreviousPaymentsView();rbSection='Receipt';return rbRecordView();};
const rbPreviousCalc=window.calcSale;
window.calcSale=function(form){return form?.dataset.retailBill?rbRecalc(form):rbPreviousCalc(form);};
const rbPreviousAccountSync=window.syncSaleAccount;
window.syncSaleAccount=function(form){if(!form?.dataset.retailBill)return rbPreviousAccountSync(form);const customer=account(form.elements.partyId.value,'customer');form.elements.place.value=customer?.city||'';form.querySelector('#rbCustomerCity').textContent=customer?.city||'—';form.querySelector('#rbCustomerPhone').textContent=customer?.phone||'—';const body=form.querySelector('#rbAdvanceBody');if(body)body.outerHTML=rbAdvanceMarkup({partyId:customer?.id,id:form.elements.id.value});const chitBody=form.querySelector('#rbChitPanel .retail-modal-scroll');if(chitBody){chitBody.innerHTML=rbChitModalMarkup(customer?.id,null);}rbMarkDirty(form);rbRecalc(form);};
const rbPreviousFit=window.fitRetailSaleScreen;
window.fitRetailSaleScreen=function(){if(document.querySelector('.rb-screen'))return;return rbPreviousFit();};
const rbPreviousTx=window.tx;
window.tx=function(id,type='party'){const rows=rbPreviousTx(id,type);if(type!=='customer')return rows;return rows.map(row=>{const original=db.payments.find(x=>x.id===row.id);if(original?.retailKind)return Object.assign({},row,{kind:original.kind,method:original.method||original.kind,desc:original.kind+' · '+(original.product||original.method||'')+(original.reference?' · '+original.reference:'')});return row;});};
const rbPreviousRender=window.render;
window.render=function(){const result=rbPreviousRender(),active=!!document.querySelector('.rb-screen');document.body.classList.toggle('rb-active',active);if(active){const f=document.getElementById('customerSaleForm');if(f?.dataset.retailBill)rbRecalc(f);const record=document.getElementById('rbRecordForm');if(record?.dataset.kind==='metal')rbMetalCalc(record);if(record?.dataset.kind==='return')rbReturnCalc(record);}return result;};
const rbHistory=window.updateHistoryView;
window.updateHistoryView=function(){return rbHistory().replace('Goldleaf v2.6.0','Goldleaf v2.7.0').replace('v2.6.0 · 7 Nov 2026 · Current','v2.6.0 · 7 Nov 2026').replace('<h2>Update history</h2>','<h2>Update history</h2><article class="release-note"><h3>v2.7.0 · 7 Nov 2026 · Current</h3><ul><li>Added itemised Retail sales bills, sales returns, receipts, amount advances and metal weight advances.</li><li>Added split collections, advance allocation without duplicate credit, manual testing purity, GST treatment, rounding and item details in the selected PDF template.</li><li>Added the Retail Purchase workspace with its seven reference workflows and supplier reports.</li></ul></article>');};
render();

window.rbRemoveCollection=function(button){const form=button.closest('form');button.closest('.rb-collection-row').remove();rbMarkDirty(form);if(form?.dataset.retailBill)rbRecalc(form);else if(form?.getAttribute('id')==='rpDocumentForm')rpRecalc(form);};

const rbAndroidRender=window.render;
window.render=function(){const result=rbAndroidRender();if(window.innerWidth<=760){document.querySelectorAll('input[type=number]').forEach(e=>e.inputMode=e.step==='1'?'numeric':'decimal');}return result;};
function rbMobileViewport(){if(window.innerWidth<=760&&window.visualViewport)document.documentElement.style.setProperty('--gl-mobile-height',window.visualViewport.height+'px');else document.documentElement.style.removeProperty('--gl-mobile-height');}
window.visualViewport?.addEventListener('resize',rbMobileViewport,{passive:true});window.addEventListener('resize',rbMobileViewport,{passive:true});rbMobileViewport();
const rbAndroidHistory=window.updateHistoryView;
window.updateHistoryView=function(){return rbAndroidHistory().replace('Goldleaf v2.7.0','Goldleaf v'+RB_VERSION).replace('v2.7.0 · 7 Nov 2026 · Current','v2.7.0 · 7 Nov 2026').replace('<h2>Update history</h2>','<h2>Update history</h2><article class="release-note"><h3>v2.10.42 · 12 Nov 2026</h3><ul><li>Auto-hide header Update button once updated across all screens.</li><li>Added update success celebratory confirmation banner and notifications.</li></ul></article><article class="release-note"><h3>v2.10.41 · 12 Nov 2026</h3><ul><li>Added "The Office Up to Speed" update notification for mobile and desktop app, featuring new version loaded promotion with Update and Not Now controls.</li><li>Automatic update detection with service worker sync and toolbar update pill.</li></ul></article><article class="release-note"><h3>v2.10.40 · 12 Nov 2026</h3><ul><li>Customer Sale Entry bill details and jewellery items redesigned into compact Left &amp; Right cards for mobile comfort.</li><li>Desktop app install enhancements with standalone PWA support.</li></ul></article><article class="release-note"><h3>v2.8.2 · 7 Nov 2026</h3><ul><li>Finalised the manual Retail rate flow and preserved existing silver board rates by default.</li></ul><article class="release-note"><h3>v2.8.1 · 7 Nov 2026</h3><ul><li>Retail Rate Entry follows a dated multi-karat rate flow with manual 24K, 22K, 18K, 14K, silver and diamond rates, AM/PM selection, display and rate history.</li><li>Retail sales use the saved matching 22K, 18K or 14K rate when available.</li></ul><article class="release-note"><h3>v2.8.0 · 7 Nov 2026</h3><ul><li>Retail Sales Entry shows saved bills below the form and lets you add a billing customer without leaving the draft.</li><li>Adjustment buttons wrap at their natural width on phones.</li></ul></article><article class="release-note"><h3>v2.7.3 · 7 Nov 2026</h3><ul><li>Item amounts and actions in Retail sales bills scroll horizontally with their column headings and totals.</li><li>Adjustments and receipts use compact buttons with inline amounts.</li></ul></article><article class="release-note"><h3>v2.7.2 · 7 Nov 2026</h3><ul><li>Retail sales bills scroll from the item list through adjustments, totals and the Save buttons.</li><li>Removed the inline item-details instruction. The item details button still opens the extra fields.</li></ul></article><article class="release-note"><h3>v2.7.1 · 7 Nov 2026</h3><ul><li>Android layouts use simple section selectors, labelled item cards, larger entry controls and decimal number keyboards.</li><li>Mobile popups adapt to available keyboard height; desktop Purchase keeps balance and Save visible.</li></ul></article>');};


window.rbApplyTagData = function(row, tag) {
  if(!row || !tag) return;
  if (typeof window.rvRecomputeTagBalance === 'function' && window.rvTagAllowsPartial?.(tag)) {
    window.rvRecomputeTagBalance(tag);
  }
  const form = row.closest('form');
  const product = (typeof rcDocs === 'function' ? rcDocs('retail-product') : []).find(p=>p.id===tag.productId) ||
    (typeof rcDocs === 'function' ? rcDocs('retail-product') : []).find(p=>String(p.name||'').toLowerCase()===String(tag.product||'').toLowerCase());
  const set = (key,value) => {
    const el = row.querySelector('[data-item="'+key+'"]');
    if(!el || value === undefined || value === null) return;
    if(el.tagName === 'SELECT' && ![...el.options].some(o=>String(o.value)===String(value))){
      const label = key === 'purity' ? (n(value)>24 ? n(value)+'%' : n(value)+'K') : String(value);
      el.add(new Option(label,value));
    }
    el.value = value;
  };
  const modeRaw = String(tag.wastageMode ?? product?.wastageMode ?? 'percent').toLowerCase();
  const wastageMode = ['g','gm','gram','grams','weight'].includes(modeRaw) ? 'grams' : 'percent';
  const makingRaw = String(tag.makingMode ?? product?.makingMode ?? 'piece').toLowerCase();
  const makingMode = makingRaw === 'per gram' || makingRaw === '/g' ? 'gram' : makingRaw === 'per piece' || makingRaw === '/pc' ? 'piece' : ['piece','gram','fixed','percent'].includes(makingRaw) ? makingRaw : 'piece';
  const metal = tag.metalType || product?.metalType || (String(tag.product||'').toLowerCase().includes('silver') ? 'Silver' : 'Gold');
  const isSilver = metal === 'Silver';
  const resolvedGroup = tag.group || product?.group || (isSilver ? 'Silver' : metal === 'Platinum' ? 'Platinum' : 'Gold jewellery');
  const purity = n(tag.purity ?? product?.purity ?? (isSilver ? 92.5 : 22));
  const liveRate = (typeof window.glRateForProduct === 'function' && product)
    ? window.glRateForProduct(product, purity)
    : (typeof rcRateForMetal === 'function' ? rcRateForMetal(metal,purity,product?.rateType,product?.manualRate) : v2RateForPurity(purity));
  row.dataset.metalType = metal;
  row.querySelectorAll('[data-item="tagCode"]').forEach(el=>el.value=tag.tagCode||'');
  row.querySelectorAll('[data-item="huid"]').forEach(el=>el.value=tag.huid??product?.huid??'');
  set('product',tag.product||product?.name||'');
  set('productGroup', resolvedGroup);
  set('huid',tag.huid??product?.huid??'');
  set('pieces',n(tag.pieces)||1);
  set('grossWeight',n(tag.grossWeight));
  set('lessWeight',n(tag.lessWeight ?? tag.stoneWeight ?? 0));
  set('purity',purity);
  const purEl = row.querySelector('[data-item="purity"]');
  const purCell = row.querySelector('.rb-purity-cell') || purEl?.closest('td');
  let naSpan = row.querySelector('.rb-purity-na');
  if (isSilver) {
    if (purEl) purEl.style.display = 'none';
    if (!naSpan && purCell) purCell.insertAdjacentHTML('afterbegin', '<span class="rb-purity-na muted">—</span>');
    else if (naSpan) naSpan.style.display = 'inline';
  } else {
    if (naSpan) naSpan.style.display = 'none';
    if (purEl) purEl.style.display = '';
  }
  set('wastageMode',wastageMode);
  set('wastage',n(tag.wastage ?? product?.wastage ?? 0));
  set('makingMode',makingMode);
  set('makingRate',n(tag.makingRate ?? product?.makingRate ?? 0));
  set('rate',liveRate);
  const stoneChargeVal = n(tag.stoneCharge ?? tag.stoneAmount ?? 0);
  for(const [key,value] of [['description',tag.printName||product?.printName||''],['hsn',tag.hsn||product?.hsn||''],['stonePieces',n(tag.stonePieces)],['stoneWeight',n(tag.stoneCarat)],['stoneAmount',stoneChargeVal],['certificateCharge',stoneChargeVal]]) set(key,value);
  window.glApplyProductSalesHideFlags?.(row, product);
  rbMarkDirty(form);
  rbRecalc(form);
};

window.rbQuickTagKey = function(event, input) {
  if (event.key === 'Enter') {
    event.preventDefault();
    window.rbQuickTagScan(input.value, input);
  }
};
window.rbQuickTagBtnClick = function(btn) {
  const qIn = document.getElementById('rbQuickTagInput');
  window.rbQuickTagScan(qIn ? qIn.value : '', btn);
};
window.rbQuickTagScan = function(code, triggerEl) {
  const raw = String(code || '').trim();
  if (!raw) { say('Enter or scan a tag code, HUID or packet tag.'); return; }
  const tag = rbFindTagOrLot(raw);
  if (!tag) {
    say('Tag / HUID / Packet "' + raw + '" not found in inventory.');
    return;
  }
  const form = document.getElementById('customerSaleForm');
  if (!form) return;
  if (tag.supplierReturnId) { say('Tag ' + tag.tagCode + ' was returned to its supplier.'); return; }
  if (/transit|issued|removed|reserved/i.test(String(tag.status || ''))) { say('Tag ' + tag.tagCode + ' is currently ' + tag.status + '.'); return; }
  if (typeof window.rvRecomputeTagBalance === 'function' && window.rvTagAllowsPartial?.(tag)) window.rvRecomputeTagBalance(tag);
  const curId = form.elements.id.value;
  const rem = typeof window.rvTagRemaining === 'function' ? window.rvTagRemaining(tag, curId) : null;
  if (rem && rem.isPartial) {
    if (rem.remNet <= 0.0005 || rem.remPieces <= 0) { say('Tag ' + tag.tagCode + ' has 0 remaining stock (fully sold).'); return; }
  } else if (tag.status === 'Sold' && tag.soldBySaleId !== curId) {
    say('Tag ' + tag.tagCode + ' is already sold.');
    return;
  }
  const rows = [...form.querySelectorAll('.rb-item')];
  if (rows.some(r => String(r.querySelector('[data-item="tagCode"]')?.value || '').trim().toLowerCase() === String(tag.tagCode || '').trim().toLowerCase())) {
    say('Tag "' + tag.tagCode + '" is already added to this bill.');
    return;
  }
  let targetRow = rows.find(r => {
    const g = n(r.querySelector('[data-item="grossWeight"]')?.value);
    const tc = r.querySelector('[data-item="tagCode"]')?.value;
    return (!tc && g === 0);
  });
  if (!targetRow) {
    rbAddItem();
    const updatedRows = [...form.querySelectorAll('.rb-item')];
    targetRow = updatedRows[updatedRows.length - 1];
  }
  if (targetRow) {
    if (typeof window.rbApplyTagData === 'function') {
      window.rbApplyTagData(targetRow, tag);
    } else {
      const tc = targetRow.querySelector('[data-item="tagCode"]'); if (tc) tc.value = tag.tagCode || '';
      const prod = targetRow.querySelector('[data-item="product"]'); if (prod && tag.product) prod.value = tag.product;
      const gw = targetRow.querySelector('[data-item="grossWeight"]'); if (gw) gw.value = tag.grossWeight || 0;
      const lw = targetRow.querySelector('[data-item="lessWeight"]'); if (lw) lw.value = tag.lessWeight || 0;
      const pur = targetRow.querySelector('[data-item="purity"]'); if (pur && tag.purity) pur.value = tag.purity;
      rbMarkDirty(form); rbRecalc(form);
    }
    const remNote = rem && rem.isPartial ? (' (Remaining: ' + rem.remPieces + ' pcs · ' + rem.remNet.toFixed(3) + ' g)') : '';
    say('Tag "' + (tag.tagCode || raw) + '" loaded into bill' + remNote + '.');
    const qIn = document.getElementById('rbQuickTagInput');
    if (qIn) qIn.value = '';
  }
};
window.rbTagRowChanged = function(input) {
  const raw = String(input?.value || '').trim();
  if (!raw) return;
  const tag = rbFindTagOrLot(raw);
  if (!tag) {
    say('Tag / HUID / Packet "' + raw + '" not found in inventory.');
    return;
  }
  const row = input.closest('.rb-item');
  const form = input.closest('form');
  if (tag.supplierReturnId) { say('Tag ' + tag.tagCode + ' was returned to its supplier.'); input.value = ''; return; }
  if (/transit|issued|removed|reserved/i.test(String(tag.status || ''))) { say('Tag ' + tag.tagCode + ' is currently ' + tag.status + '.'); input.value = ''; return; }
  if (typeof window.rvRecomputeTagBalance === 'function' && window.rvTagAllowsPartial?.(tag)) window.rvRecomputeTagBalance(tag);
  const curId = form?.elements?.id?.value || '';
  const rem = typeof window.rvTagRemaining === 'function' ? window.rvTagRemaining(tag, curId) : null;
  if (rem && rem.isPartial) {
    if (rem.remNet <= 0.0005 || rem.remPieces <= 0) { say('Tag ' + tag.tagCode + ' has 0 remaining stock (fully sold).'); input.value = ''; return; }
  } else if (tag.status === 'Sold' && tag.soldBySaleId !== curId) {
    say('Tag ' + tag.tagCode + ' is already sold.');
    input.value = '';
    return;
  }
  if (row) {
    if (typeof window.rbApplyTagData === 'function') {
      window.rbApplyTagData(row, tag);
      rbMarkDirty(form || input.form);
    } else {
      const prod = row.querySelector('[data-item="product"]'); if (prod && tag.product) prod.value = tag.product;
      const gw = row.querySelector('[data-item="grossWeight"]'); if (gw) gw.value = tag.grossWeight || 0;
      const lw = row.querySelector('[data-item="lessWeight"]'); if (lw) lw.value = tag.lessWeight || 0;
      const pur = row.querySelector('[data-item="purity"]'); if (pur && tag.purity) pur.value = tag.purity;
      rbMarkDirty(input.form); rbRecalc(input.form);
    }
    const remNote = rem && rem.isPartial ? (' (Remaining: ' + rem.remPieces + ' pcs · ' + rem.remNet.toFixed(3) + ' g)') : '';
    say('Tag "' + (tag.tagCode || raw) + '" loaded' + remNote + '.');
  }
};
window.openQrScannerForQuickTag = function() {
  if (typeof window.openQrScanner === 'function') {
    window.openQrScanner({
      title: 'Scan Tag / QR for Sale',
      onScan: code => {
        const qIn = document.getElementById('rbQuickTagInput');
        if (qIn) qIn.value = code;
        window.rbQuickTagScan(code);
      }
    });
  } else {
    say('Camera scanner initializing...');
  }
};
window.openQrScannerForTagRow = function(btn) {
  if (!btn) return;
  const row = btn.closest('.rb-item');
  if (row) {
    const tagIn = row.querySelector('[data-item="tagCode"]');
    if (typeof window.openQrScanner === 'function') {
      window.openQrScanner({
        title: 'Scan Item Tag / QR Code',
        onScan: code => {
          if (tagIn) tagIn.value = code;
          window.rbTagRowChanged(tagIn);
        }
      });
    } else {
      say('Camera scanner initializing...');
    }
    return;
  }
  const field = btn.closest('.rc-scan-wrap')?.querySelector('input');
  if (field && typeof window.openQrScanner === 'function') {
    window.openQrScanner({
      title: 'Scan Item Tag / QR Code',
      onScan: code => {
        field.value = code;
        field.dispatchEvent(new Event('input', { bubbles: true }));
        field.dispatchEvent(new Event('change', { bubbles: true }));
        say('✓ Scanned Tag: ' + code);
      }
    });
  }
};


window.rbOpenReturnPanel=function(button){
  const open=document.getElementById('glSalesReturnPanel');
  const wasOpen=open?.returnTrigger===button;
  if(open)open.close();
  if(wasOpen)return;

  const section=document.createElement('section');
  section.id='glSalesReturnPanel';
  const quoteStyle=button.hasAttribute('data-quote-return');
  section.className=quoteStyle?'rc-old-gold-dropdown rc-sales-return-dropdown':'panel gl-sales-return-box';
  section.setAttribute('aria-label','Sales Return');
  if(!quoteStyle)section.style.cssText='margin:8px 0;flex:0 0 100%;width:100%;max-width:620px;min-width:0;height:auto;padding:10px;box-sizing:border-box;display:block';
  section.returnTrigger=button;
  section.close=()=>{
    const host=section.closest('#customerSaleForm,#rcEstimateForm');
    button.setAttribute('aria-expanded','false');
    section.remove();
    if(host)window.glNotifyHostReturnChanged(host);
  };
  section.innerHTML=`<style>
    #glSalesReturnPanel.rc-sales-return-dropdown{box-sizing:border-box;width:100%;max-width:540px;min-width:0;margin:6px 0;padding:8px;border:1px solid color-mix(in srgb,#b45309 28%,var(--line,#ddd));border-radius:8px;background:var(--paper,#fffaf2)}
    #glSalesReturnPanel.rc-sales-return-dropdown .rc-old-gold-dropdown-head{display:flex;align-items:center;justify-content:space-between;gap:6px;margin:0 0 6px;font-size:12px}
    #glSalesReturnPanel.rc-sales-return-dropdown .rc-old-gold-credit-pill{padding:2px 6px;border:1px solid currentColor;border-radius:12px;font-size:10px;white-space:nowrap}
    #glSalesReturnPanel.rc-sales-return-dropdown .rb-record-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px 8px;margin:5px 0}
    #glSalesReturnPanel.rc-sales-return-dropdown .rb-field{display:grid;gap:2px;min-width:0;margin:0}
    #glSalesReturnPanel.rc-sales-return-dropdown .rb-field>span{font-size:11px;font-weight:700;line-height:1.25}
    #glSalesReturnPanel.rc-sales-return-dropdown .rc-og-input{box-sizing:border-box;width:100%;min-width:0;min-height:32px;height:32px;padding:3px 6px;font-size:12px;border-radius:6px}
    #glSalesReturnPanel.rc-sales-return-dropdown .right{display:flex;justify-content:flex-end}
    #glSalesReturnPanel.rc-sales-return-dropdown .right button{min-height:32px;padding:4px 10px;font-size:12px}
    #glSalesReturnPanel:not(.rc-sales-return-dropdown) .rb-record-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px 8px}
    #glSalesReturnPanel:not(.rc-sales-return-dropdown) .rb-field{min-width:0;margin:0;gap:2px}
    #glSalesReturnPanel:not(.rc-sales-return-dropdown) .rb-field>span{font-size:11px;line-height:1.25}
    #glSalesReturnPanel:not(.rc-sales-return-dropdown) input:not([type=checkbox]),#glSalesReturnPanel:not(.rc-sales-return-dropdown) select{width:100%;min-width:0;min-height:34px;height:34px;padding:4px 6px;font-size:13px;box-sizing:border-box}
    #glSalesReturnPanel .rb-wide{grid-column:1/-1}
    #glSalesReturnPanel .right{margin-top:6px}
    #glSalesReturnPanel .right button{min-height:34px;padding:4px 10px;font-size:13px}
    .rb-adjustments:has(#glSalesReturnPanel){display:flex!important;flex-direction:column!important;align-items:stretch!important;height:auto!important;max-height:none!important;min-height:0!important;overflow:visible!important}
    .rb-settlement:has(#glSalesReturnPanel),.rc-pos-strip-container:has(#glSalesReturnPanel){height:auto!important;max-height:none!important;min-height:0!important;overflow:visible!important}
    #glSalesReturnPanel{position:relative;z-index:6;clear:both;display:block!important;height:auto!important;flex:0 0 auto;grid-column:1/-1;background:var(--paper,#fffaf2)}
    #glSalesReturnPanel .gl-applied-sr-box{margin:0 0 6px;padding:6px 8px;border-radius:7px;background:#ecfdf5;border:1px solid #a7f3d0;font-size:11.5px;color:#065f46}
    #glSalesReturnPanel .gl-applied-sr-row{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:2px 0}
    @media(max-width:340px){#glSalesReturnPanel .rb-record-grid{grid-template-columns:minmax(0,1fr)}}
  </style><div id="glAppliedReturnsList"></div><label class="rb-field"><span>Use unadjusted saved sales return</span><select data-return-edit><option value="">New sales return item</option></select></label><div data-return-fields></div>`;
  if(quoteStyle){
    section.insertAdjacentHTML('afterbegin','<div class="rc-old-gold-dropdown-head"><strong>Sales Return Details</strong><div style="display:flex;align-items:center;gap:6px"><span class="rc-old-gold-credit-pill">Account credit</span><button type="button" data-close-return style="min-height:22px;height:22px;padding:0 6px;font-size:11px;border-radius:5px;cursor:pointer" aria-label="Close Sales Return">✕</button></div></div>');
    const label=section.querySelector('label');
    label.classList.add('rc-og-field');
    label.querySelector('span').classList.add('rc-og-label-text');
    label.querySelector('select').classList.add('rc-og-input');
  }else{
    section.insertAdjacentHTML('afterbegin','<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px"><b style="font-size:13px">Sales Return</b><button type="button" data-close-return style="min-height:26px;height:26px;padding:0 8px;font-size:11px;border-radius:6px;cursor:pointer" aria-label="Close Sales Return">✕ Close</button></div>');
  }
  section.querySelector('[data-close-return]')?.addEventListener('click',()=>section.close());
  if(quoteStyle)section.insertAdjacentHTML('beforeend',`<style>
    #glSalesReturnPanel.rc-sales-return-dropdown{padding:9px 10px!important;margin:6px 0!important;max-width:100%!important;border-radius:9px!important;background:#fffbeb!important;border:1px solid rgba(182,137,40,0.45)!important;box-sizing:border-box!important}
    #glSalesReturnPanel.rc-sales-return-dropdown .rc-old-gold-dropdown-head{display:flex!important;flex-wrap:nowrap!important;align-items:center!important;justify-content:space-between!important;gap:6px!important;margin:0 0 7px!important;padding:0 0 6px!important;border-bottom:1px dashed rgba(182,137,40,0.35)!important}
    #glSalesReturnPanel.rc-sales-return-dropdown .rb-record-grid{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:7px 8px!important;margin:0!important;align-items:end!important}
    #glSalesReturnPanel.rc-sales-return-dropdown .rb-field{display:flex!important;flex-direction:column!important;gap:3px!important;padding:0!important;margin:0!important;min-width:0!important}
    #glSalesReturnPanel.rc-sales-return-dropdown .rb-field>span{font-size:11px!important;font-weight:700!important;line-height:1.2!important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    #glSalesReturnPanel.rc-sales-return-dropdown .rb-field:has(input[type="checkbox"]),
    #glSalesReturnPanel.rc-sales-return-dropdown label.rb-check{grid-column:1/-1!important;display:flex!important;flex-direction:row!important;align-items:center!important;justify-content:flex-start!important;gap:8px!important;padding:4px 6px!important;border-radius:7px!important;background:rgba(15,76,50,0.04)!important}
    #glSalesReturnPanel.rc-sales-return-dropdown .rb-field:has(input[type="checkbox"])>span,
    #glSalesReturnPanel.rc-sales-return-dropdown label.rb-check>span{white-space:normal!important;overflow:visible!important;text-overflow:clip!important;font-size:11.5px!important;line-height:1.25!important}
    #glSalesReturnPanel.rc-sales-return-dropdown .rc-og-input{height:32px!important;min-height:32px!important;margin:0!important;padding:4px 7px!important;font-size:12px!important;border-radius:6px!important}
    #glSalesReturnPanel.rc-sales-return-dropdown .rb-wide{grid-column:1/-1!important}
    #glSalesReturnPanel.rc-sales-return-dropdown .right{display:flex!important;flex-wrap:nowrap!important;gap:6px!important;margin:8px 0 0!important;padding-top:6px!important;border-top:1px dashed rgba(182,137,40,0.28)!important}
    #glSalesReturnPanel.rc-sales-return-dropdown .right button{height:31px!important;min-height:31px!important;margin:0!important;border-radius:7px!important}
    #glSalesReturnPanel .rb-quote-return-actions button{min-width:0!important;flex:1 1 0!important;white-space:nowrap!important;padding:3px 6px!important;font-size:11.5px!important;font-weight:700!important}
    #glSalesReturnPanel label[hidden]{display:none!important}
    html[data-theme="dark"] #glSalesReturnPanel.rc-sales-return-dropdown{background:#1f2723!important;border-color:rgba(212,175,55,0.35)!important}
  </style>`);
  const picker=section.querySelector('[data-return-edit]');
  const hostForm=button.closest('#customerSaleForm,#rcEstimateForm');
  const hostCust=hostForm?.elements?.partyId?.value||hostForm?.elements?.customerId?.value||'';
  if(quoteStyle)picker.closest('label').hidden=true;
  for(const row of rbRecords('return',hostCust||undefined).filter(r=>window.rbReturnUnallocatedCredit(r,hostForm?.elements?.id?.value||'')>0).sort(whenCmp)){
    const label=[row.documentNo||row.id.slice(0,8),accountName(row.partyId,'customer'),row.product,rateMoney(window.rbReturnUnallocatedCredit(row,hostForm?.elements?.id?.value||''))].filter(Boolean).join(' · ');
    picker.add(new Option(label,row.id));
  }
  const appliedBox=section.querySelector('#glAppliedReturnsList');
  section.refreshAppliedList=()=>{
    if(!appliedBox||!hostForm)return;
    const list=window.glGetContextSalesReturns(hostForm);
    if(!list.length){appliedBox.innerHTML='';return;}
    appliedBox.innerHTML='<div class="gl-applied-sr-box"><b>✓ Applied Sales Return ('+list.length+'): −'+rateMoney(list.reduce((s,x)=>s+n(x.amount),0))+'</b>'
      +list.map((it,idx)=>'<div class="gl-applied-sr-row"><span>#'+(idx+1)+' '+esc(it.product||'Return')+(it.tagCode?' ['+esc(it.tagCode)+']':'')+' · '+fmt(it.returnWeight)+' g · <b>−'+rateMoney(it.amount)+'</b></span><button type="button" data-remove-sr="'+idx+'" style="min-height:22px;height:22px;padding:0 6px;font-size:11px;border-radius:5px;border:1px solid #f87171;background:#fef2f2;color:#b91c1c;cursor:pointer" title="Remove return">✕</button></div>').join('')+'</div>';
    appliedBox.querySelectorAll('[data-remove-sr]').forEach(btn=>btn.addEventListener('click',()=>{
      const cur=window.glGetContextSalesReturns(hostForm);
      cur.splice(Number(btn.dataset.removeSr),1);
      window.glSetContextSalesReturns(hostForm,cur);
      section.refreshAppliedList();
      window.glNotifyHostReturnChanged(hostForm);
    }));
  };
  const fields=section.querySelector('[data-return-fields]');
  const showForm=()=>{
    fields.innerHTML=rbRecordView(true,picker.value);
    if(quoteStyle){
      fields.querySelector('.rb-record-grid').classList.add('rc-grid','rc-old-gold-fields-grid');
      fields.querySelectorAll('.rb-field').forEach(field=>field.classList.add('rc-og-field'));
      fields.querySelectorAll('.rb-field>span').forEach(label=>label.classList.add('rc-og-label-text'));
      fields.querySelectorAll('input:not([type=hidden]):not([type=checkbox]),select').forEach(control=>control.classList.add('rc-og-input'));
    }
    window.glDetachReturnPanelControls(section);
    const form=fields.querySelector('#rbRecordForm,[data-rb-record-form],form');
    if(!form)return;
    if(form.tagName==='FORM')form.addEventListener('submit',event=>event.stopPropagation());
    rbReturnCalc(form,false);
    if(quoteStyle){
      const actions=form.querySelector('.right');
      const saveButton=actions.querySelector('button');
      saveButton.textContent='Save';
      const editButton=document.createElement('button');
      editButton.type='button';
      editButton.textContent='Edit';
      editButton.addEventListener('click',()=>{
        if(picker.options.length===1){say('No unadjusted saved sales returns to load.');return;}
        picker.closest('label').hidden=false;
        picker.focus();
      });
      const grid=form.querySelector('.rb-record-grid');
      const reason=form.querySelector('[name="reason"]')?.closest('label');
      const notes=form.querySelector('[name="notes"]')?.closest('label');
      if(reason&&notes){
        const pair=document.createElement('div');
        pair.style.cssText='grid-column:1/-1;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px 8px;min-width:0';
        grid.append(pair);
        pair.append(reason,notes);
      }
      actions.style.cssText='display:flex!important;flex-flow:row nowrap!important;align-items:center!important;justify-content:space-between!important;gap:6px!important;width:100%';
      actions.classList.add('rb-quote-return-actions');
      const actionButton=(label,action)=>{
        const control=document.createElement('button');
        control.type='button';
        control.textContent=label;
        control.addEventListener('click',action);
        return control;
      };
      const startNew=focus=>{
        picker.value='';
        picker.closest('label').hidden=true;
        showForm();
        window.glNotifyHostReturnChanged(section);
        if(focus)fields.querySelector('[name="invoiceId"],[name="tagCode"],[name="returnWeight"]')?.focus();
      };
      const clearButton=actionButton('Clear',()=>{
        const wIn=fields.querySelector('[name="returnWeight"]'),aIn=fields.querySelector('[name="amount"]');
        if(!n(wIn?.value)&&!n(aIn?.value)&&hostForm&&window.glGetContextSalesReturns(hostForm).length){
          window.glSetContextSalesReturns(hostForm,[]);
          section.refreshAppliedList();
        }
        startNew(false);
      });
      const addButton=actionButton('Add Return',()=>startNew(true));
      actions.classList.add('rc-og-actions-bar');
      for(const [control,kind,icon,label] of [
        [editButton,'edit','✎','Saved'],
        [saveButton,'save','💾','Apply'],
        [addButton,'add','＋','Next'],
        [clearButton,'clear','✕','Clear']
      ]){
        control.classList.add('rc-og-btn','rc-og-btn-'+kind);
        control.style.cssText='display:inline-flex!important;flex:1 1 0!important;width:auto!important;min-width:0!important;align-items:center!important;justify-content:center!important;gap:4px!important;white-space:nowrap!important;padding:3px 6px!important;font-size:11.5px!important';

        const glyph=document.createElement('span');
        glyph.setAttribute('aria-hidden','true');
        glyph.style.display='inline';
        glyph.textContent=icon;
        control.replaceChildren(glyph,document.createTextNode(' '+label));
      }
      actions.replaceChildren(editButton,saveButton,addButton,clearButton);
    }
    window.glDetachReturnPanelControls(section);
    window.glNotifyHostReturnChanged(section);
  };
  picker.addEventListener('change',showForm);
  const anchor=button.closest('.rb-adjustment-grid,.rc-pos-pills-bar,.rc-pos-desktop-head')||button;
  anchor.after(section);
  button.setAttribute('aria-expanded','true');
  section.refreshAppliedList();
  showForm();
  for(const type of ['input','change'])section.addEventListener(type,event=>{event.stopPropagation();window.glNotifyHostReturnChanged(section);});
  section.scrollIntoView({block:'nearest'});
};

// v2.40.33: Customer opening Cr/Dr + opening Gold/Silver grams (optional fields).
// Wraps the core saveCustomer so the new optional fields are stored, and existing opening
// values are never wiped when a form without these fields is saved.
(function(){
  const OB_KEYS=['openingAmount','opening','openingSide','openingGold','openingGoldSide','openingSilver','openingSilverSide'];
  const side=v=>String(v||'DR').toUpperCase()==='CR'?'CR':'DR';
  function install(){
    const orig=window.saveCustomer;
    if(typeof orig!=='function'||orig.__glObWrapped)return !!(orig&&orig.__glObWrapped);
    const wrapped=async function(e,onSaved){
      const form=e&&e.target&&e.target.tagName==='FORM'?e.target:null;
      const fd=form?new FormData(form):null;
      const has=k=>!!(fd&&fd.has(k));
      const id=fd?String(fd.get('id')||''):'';
      const before=new Set((db.customers||[]).map(c=>c.id));
      const oldRec=id?(db.customers||[]).find(c=>c.id===id):null;
      const oldVals=oldRec?Object.fromEntries(OB_KEYS.map(k=>[k,oldRec[k]])):null;
      const result=await orig.apply(this,arguments);
      try{
        const target=id?(db.customers||[]).find(c=>c.id===id):(db.customers||[]).find(c=>!before.has(c.id));
        if(!target)return result;
        let changed=false;
        const setv=(k,v)=>{if(target[k]!==v){target[k]=v;changed=true;}};
        if(has('openingAmount')&&has('openingSide')){
          const s=side(fd.get('openingSide')),amt=Math.abs(n(fd.get('openingAmount')));
          setv('openingAmount',s==='CR'?-amt:amt);setv('opening',s==='CR'?-amt:amt);if(amt)setv('openingSide',s);
        }else if(!has('openingAmount')&&oldVals){
          for(const k of ['openingAmount','opening','openingSide'])if(oldVals[k]!==undefined)setv(k,oldVals[k]);
        }
        for(const m of ['Gold','Silver']){
          const k='opening'+m,ks=k+'Side';
          if(has(k)){const g=Math.abs(n(fd.get(k)));if(g||target[k]!==undefined||(oldVals&&oldVals[k]!==undefined)){setv(k,g);setv(ks,side(fd.get(ks)));}}
          else if(oldVals){if(oldVals[k]!==undefined)setv(k,oldVals[k]);if(oldVals[ks]!==undefined)setv(ks,oldVals[ks]);}
        }
        if(changed){try{save()}catch(_){}if(typeof render==='function'&&!onSaved)render();}
      }catch(err){console.warn('Customer opening fields not applied',err)}
      return result;
    };
    wrapped.__glObWrapped=true;
    window.saveCustomer=wrapped;
    return true;
  }
  if(!install()){document.addEventListener('DOMContentLoaded',install);window.addEventListener('load',install);}
})();
