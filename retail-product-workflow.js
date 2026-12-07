// Retail Product Group, Product and Model workflows. Records stay in the shop's
// normal synced retailDocuments collection so phone and desktop share them.
const GL_PRODUCT_VERSION = '2.10.46';
let glProductStep=['Group','Product','Model'].includes(sessionStorage.getItem('gl-product-step'))?sessionStorage.getItem('gl-product-step'):'Product';
let glGroupEdit='',glModelEdit='',glViewKind='',glViewId='',glViewTab='Details';
let glProdTxFilter={search:'',from:'',to:'',ref:'',metal:'All',type:'All',counter:'',skipOb:false};
let glProdFilter={groupSearch:'',groupMetal:'',groupStatus:'',prodSearch:'',prodGroup:'',prodMetal:'',prodType:'',prodOnlySpecial:false,prodShowDisabled:false,modelSearch:'',modelGroup:'',modelStatus:'',modelShowDisabled:false};
function glActorName(){return String((typeof goldleafContext!=='undefined'&&goldleafContext?.shop_name)||(typeof session!=='undefined'&&session?.user?.email)||'Admin').split('@')[0];}
function glBuildActivityEntry(oldObj,newObj,kindLabel,targetName,trackFields){
  const by=glActorName(),at=new Date().toISOString();
  if(!oldObj)return {at,by,action:'Created '+kindLabel,target:targetName,changes:[]};
  const changes=[];
  (trackFields||[]).forEach(([k,lbl])=>{
    const a=oldObj[k]??'',b=newObj[k]??'';
    if(String(a)!==String(b))changes.push({field:lbl,from:String(a===''?'—':a),to:String(b===''?'—':b)});
  });
  return {at,by,action:'Updated '+kindLabel,target:targetName,changes};
}
function glRenderActivityHistoryCard(item,fallbackLabel){
  const list=Array.isArray(item?.activityHistory)?item.activityHistory:[];
  const entries=list.length?list:(item?.createdAt?[{at:item.createdAt,by:'System',action:'Created '+fallbackLabel,target:item.name||'',changes:[]}]:[]);
  if(!entries.length)return '<section class="panel"><div class="rc-section-title"><h3>Activity History</h3><span class="pill">0 ACTIVITY</span></div><p class="empty">No Histories Found</p></section>';
  return '<section class="panel"><div class="rc-section-title"><h3>Activity History</h3><span class="pill">'+entries.length+' ACTIVITY</span></div>'
    +entries.map(h=>'<div style="padding:10px 12px;border:1px solid var(--line,#e2dccf);border-radius:10px;margin-bottom:8px;background:var(--paper,#faf8f3)">'
      +'<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">'
      +'<span><b>'+esc(h.by||'User')+'</b> -('+esc(h.action||'Updated')+')- <b>'+esc(h.target||item.name||'')+'</b></span>'
      +'<small class="muted">'+esc(h.at?new Date(h.at).toLocaleString('en-IN',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',hour12:true}):'—')+'</small>'
      +'</div>'
      +(Array.isArray(h.changes)&&h.changes.length?'<details style="margin-top:6px"><summary style="cursor:pointer;font-size:12px;font-weight:750;color:#0f4c32">View changes ('+h.changes.length+')</summary><div style="margin-top:6px;display:grid;gap:4px;font-size:12px">'+h.changes.map(c=>'<div><b>'+esc(c.field)+':</b> <span class="muted">'+esc(c.from)+'</span> → <b>'+esc(c.to)+'</b></div>').join('')+'</div></details>':'')
      +'</div>').join('')
    +'</section>';
}
window.glCollectProductStockTxs=function(productObj,filterObj){
  const f=filterObj||glProdTxFilter;
  const pName=String(productObj?.name||'').trim().toLowerCase();
  const pId=String(productObj?.id||'');
  const matchProd=(nm,id)=>{
    if(!pName&&!pId)return true;
    if(id&&pId&&String(id)===pId)return true;
    return String(nm||'').trim().toLowerCase()===pName;
  };
  const dayOf=v=>{const s=String(v||'');const m=s.match(/\d{4}-\d{2}-\d{2}/);return m?m[0]:'';};
  const allDocs=k=>(db.retailDocuments||[]).filter(d=>d&&(d.kind===k||d.type===k));
  const getCust=id=>(db.customers||[]).find(c=>c&&c.id===id)||((db.parties||[]).find(p=>p&&p.id===id))||{};
  const getSup=id=>(db.retailSuppliers||[]).find(s=>s&&s.id===id)||{};
  const raw=[];
  const pushTx=(dt,txnNo,ledger,ref,prod,metal,narration,counter,debitQty,debitWgt,creditQty,creditWgt,isSpecial)=>{
    const d=dayOf(dt)||'';
    raw.push({
      date:d,txnNo:String(txnNo||'—'),ledger:String(ledger||'Showroom'),ref:String(ref||''),
      product:String(prod||productObj?.name||'Jewellery'),metal:String(metal||productObj?.metalType||'Gold'),
      narration:String(narration||'—'),counter:String(counter||productObj?.defaultCounter||'—'),
      dQty:n(debitQty),dWgt:n(debitWgt),cQty:n(creditQty),cWgt:n(creditWgt),isSpecial:!!isSpecial
    });
  };
  // 1. Opening Stock from Product Master
  const obPcs=n(productObj?.openingPieces),obWgt=n(productObj?.openingNet||productObj?.openingGross);
  const lots=allDocs('retail-lot'),tags=allDocs('retail-tagging');
  const taggedPurchIds=new Set(lots.filter(l=>l.purchaseId&&tags.some(t=>t.lotId===l.id||String(t.lotEntry||'').trim().toLowerCase()===String(l.entryNo||l.lotNo||'').trim().toLowerCase())).map(l=>l.purchaseId));
  // 2. Tagging (Stock IN -> Credit)
  tags.forEach(t=>{
    if(!matchProd(t.product,t.productId))return;
    const pcs=t.origPieces!==undefined?n(t.origPieces):(n(t.pieces)||1);
    const wgt=t.origNetWeight!==undefined?n(t.origNetWeight):n(t.netWeight??(n(t.grossWeight)-n(t.lessWeight)));
    pushTx(t.tagDate||t.createdAt,t.tagCode||'TAG',t.supplier||'Tagging Stock','TAGGING',t.product,t.metalType,'Tag '+(t.tagCode||'')+(t.huid?' · HUID '+t.huid:''),t.counter||t.defaultCounter,0,0,pcs,wgt,productObj?.isSpecial);
  });
  // 3. Lot Entry (only if not yet tagged, or always visible as LOT ENTRY reference)
  lots.forEach(l=>{
    (Array.isArray(l.items)&&l.items.length?l.items:[l]).forEach(it=>{
      if(!matchProd(it.product||l.product,it.productId||l.productId))return;
      const lNo=String(l.entryNo||l.lotNo||'').trim().toLowerCase();
      const hasTags=tags.some(t=>(t.lotId===l.id||(lNo&&String(t.lotEntry||t.lotNo||'').trim().toLowerCase()===lNo))&&matchProd(t.product,t.productId));
      if(hasTags)return;
      pushTx(l.date||l.createdAt,l.entryNo||l.lotNo||l.id?.slice(0,8),l.ledgerName||l.supplier||'Lot Inward','LOT ENTRY',it.product||l.product,it.metal||it.metalType||l.metalType,l.remarks||'Lot Entry',it.counter||l.counter,0,0,n(it.qty??it.pieces)||1,n(it.weight??it.netWeight??it.grossWeight),productObj?.isSpecial);
    });
  });
  // 4. Purchases & Old Gold (Stock IN -> Credit; skip purchases already expanded via tags)
  allDocs('purchase').forEach(p=>{
    if(taggedPurchIds.has(p.id))return;
    const sup=getSup(p.supplierId).name||p.supplierName||'Supplier';
    const items=Array.isArray(p.items)&&p.items.length?p.items:[p];
    items.forEach(it=>{
      if(!matchProd(it.product,it.productId))return;
      pushTx(p.when||p.date||p.createdAt,p.documentNo||p.invoiceNo||p.id?.slice(0,8),sup,'RETAIL PURCHASE',it.product,it.metal||it.metalType,p.notes||'Purchase Bill',it.counter,0,0,n(it.pieces||it.qty)||1,n(it.netWeight||it.weight||it.grossWeight),productObj?.isSpecial);
    });
  });
  allDocs('old-purchase').forEach(p=>{
    const sup=getSup(p.supplierId).name||p.customerName||'Old Gold';
    const items=Array.isArray(p.items)&&p.items.length?p.items:[p];
    items.forEach(it=>{
      if(!matchProd(it.product,it.productId))return;
      pushTx(p.when||p.date||p.createdAt,p.documentNo||p.id?.slice(0,8),sup,'OLD GOLD',it.product,it.metal||it.metalType,p.notes||'Old Jewel Purchase',it.counter,0,0,n(it.pieces||1),n(it.netWeight||it.weight),productObj?.isSpecial);
    });
  });
  // 5. Sales Bills (Stock OUT -> Debit)
  (db.sales||[]).filter(s=>s&&s.accountType==='customer').forEach(s=>{
    const cust=getCust(s.partyId).name||s.customerName||'Walk-in Customer';
    const items=Array.isArray(s.invoiceItems)&&s.invoiceItems.length?s.invoiceItems:[s];
    items.forEach(it=>{
      if(!matchProd(it.product,it.productId))return;
      pushTx(s.when||s.createdAt,s.documentNo||s.id?.slice(0,8),cust,'SALE BILL',it.product,it.metalType,(it.tagCode?'Tag '+it.tagCode+' · ':'')+(s.notes||'Sales Invoice'),it.counter||s.counter,n(it.pieces)||1,n(it.netWeight||it.weight),0,0,productObj?.isSpecial);
    });
  });
  // 6. Sales Returns (Stock IN -> Credit) & Purchase Returns (Stock OUT -> Debit)
  (db.payments||[]).filter(r=>r&&r.accountType==='customer'&&r.retailKind==='return').forEach(r=>{
    if(!matchProd(r.product,r.productId))return;
    const cust=getCust(r.partyId).name||'Customer';
    pushTx(r.when||r.date||r.createdAt,r.documentNo||r.id?.slice(0,8),cust,'SALE BILL RETURN',r.product,r.metalType,r.notes||'Sales Return',r.counter,0,0,n(r.returnPieces)||1,n(r.returnWeight||r.weight),productObj?.isSpecial);
  });
  allDocs('purchase-return').forEach(r=>{
    if(!matchProd(r.product,r.productId))return;
    const sup=getSup(r.supplierId).name||'Supplier';
    pushTx(r.when||r.date||r.createdAt,r.documentNo||r.id?.slice(0,8),sup,'PURCHASE BILL RETURN',r.product,r.metal,r.notes||'Purchase Return',r.counter,n(r.returnQuantity)||1,n(r.returnWeight||r.weight),0,0,productObj?.isSpecial);
  });
  // 7. Vouchers & Repairs (Issue/Receipt/Metal/Stock Journal/Transfer/Repair)
  allDocs('retail-issue-voucher').filter(v=>v.status!=='Cancelled').forEach(v=>{
    (Array.isArray(v.items)&&v.items.length?v.items:[v]).forEach(it=>{
      if(!matchProd(it.product||v.item,it.productId))return;
      pushTx(v.date||v.createdAt,v.voucherNo||v.id?.slice(0,8),v.ledgerName||v.partyName||'Karigar','ISSUE VOUCHER',it.product||v.item,v.metal,v.remarks||'Issue Voucher',v.counter,n(it.pieces||v.totalPcs)||1,n(it.netWt||v.totalNet||v.totalGross||v.weight),0,0,productObj?.isSpecial);
    });
  });
  allDocs('retail-receipt-voucher').filter(v=>v.status!=='Cancelled').forEach(v=>{
    (Array.isArray(v.items)&&v.items.length?v.items:[v]).forEach(it=>{
      if(!matchProd(it.product||v.item,it.productId))return;
      pushTx(v.date||v.createdAt,v.voucherNo||v.id?.slice(0,8),v.ledgerName||v.partyName||'Karigar','RECEIPT VOUCHER',it.product||v.item,v.metal,v.remarks||'Receipt Voucher',v.counter,0,0,n(it.pieces||v.totalPcs)||1,n(it.netWt||v.totalNet||v.totalGross||v.weight),productObj?.isSpecial);
    });
  });
  allDocs('retail-metal-voucher').filter(v=>v.status!=='Cancelled').forEach(v=>{
    (Array.isArray(v.items)&&v.items.length?v.items:[v]).forEach(it=>{
      if(!matchProd(it.product||v.item,it.productId))return;
      pushTx(v.date||v.createdAt,v.voucherNo||v.id?.slice(0,8),v.ledgerName||v.partyName||'Bullion','METAL VOUCHER ITEMS',it.product||v.item,v.metal,v.remarks||'Metal Voucher',v.counter,0,n(v.outwardPure),n(it.pieces||v.totalPcs)||1,n(v.inwardPure||v.totalNet||v.totalGross),productObj?.isSpecial);
    });
  });
  allDocs('retail-branch-transfer').filter(v=>v.status!=='Cancelled').forEach(v=>{
    (Array.isArray(v.items)&&v.items.length?v.items:[v]).forEach(it=>{
      if(!matchProd(it.product,it.productId))return;
      pushTx(v.date||v.createdAt,v.transferNo||v.id?.slice(0,8),v.toBranchName||'Branch Transfer','STOCK TRANSFER',it.product,it.metalType,v.remarks||'Stock Transfer',v.fromBranchName,n(it.pieces)||1,n(it.netWeight||it.grossWeight),0,0,productObj?.isSpecial);
    });
  });
  allDocs('retail-repair').forEach(r=>{
    (Array.isArray(r.items)&&r.items.length?r.items:[r]).forEach(it=>{
      if(!matchProd(it.product||r.item,it.productId))return;
      pushTx(r.date||r.createdAt,r.repairNo||r.id?.slice(0,8),getCust(r.customerId).name||r.customerName||'Repair Customer','REPAIR',it.product||r.item,it.metal||r.metalType,r.remarks||'Repair Job',r.counter,0,0,n(it.pieces)||1,n(it.weight||r.weight),productObj?.isSpecial);
    });
  });
  raw.sort((a,b)=>a.date.localeCompare(b.date)||a.txnNo.localeCompare(b.txnNo));
  const sq=String(f.search||'').trim().toLowerCase();
  const counters=[...new Set(raw.map(x=>x.counter).filter(c=>c&&c!=='—'))].sort();
  let obQty=f.skipOb?0:obPcs,obWt=f.skipOb?0:obWgt;
  const rows=[];
  raw.forEach(tx=>{
    if(f.from&&tx.date&&tx.date<f.from){
      if(!f.skipOb){obQty+=(tx.cQty-tx.dQty);obWt+=(tx.cWgt-tx.dWgt);}
      return;
    }
    if(f.to&&tx.date&&tx.date>f.to)return;
    if(sq&&![tx.ledger,tx.txnNo,tx.narration,tx.product].join(' ').toLowerCase().includes(sq))return;
    if(f.ref&&tx.ref!==f.ref)return;
    if(f.metal&&f.metal!=='All'&&tx.metal.toLowerCase()!==f.metal.toLowerCase())return;
    if(f.type==='Only Special'&&!tx.isSpecial)return;
    if(f.type==='Ornaments'&&tx.isSpecial)return;
    if(f.counter&&tx.counter!==f.counter)return;
    rows.push(tx);
  });
  return {obQty,obWt,rows,counters};
};
window.glExportProductTxCsv=function(prodId){
  const p=glProductRows().find(x=>x.id===prodId);
  if(!p)return;
  const {obQty,obWt,rows}=window.glCollectProductStockTxs(p,glProdTxFilter);
  let rQty=obQty,rWt=obWt;
  const out=[['','Opening Balance','','','','','','',obQty<0?Math.abs(obQty):0,obWt<0?fmt(Math.abs(obWt)):fmt(0),obQty>=0?obQty:0,obWt>=0?fmt(obWt):fmt(0),rQty,fmt(Math.abs(rWt))+(rWt>=0?' Cr':' Dr')]];
  rows.forEach((tx,i)=>{
    rQty+=tx.cQty-tx.dQty;rWt+=tx.cWgt-tx.dWgt;
    out.push([i+1,tx.date,tx.txnNo,tx.ledger,tx.ref,tx.product,tx.narration,tx.counter,tx.dQty,fmt(tx.dWgt),tx.cQty,fmt(tx.cWgt),rQty,fmt(Math.abs(rWt))+(rWt>=0?' Cr':' Dr')]);
  });
  glCsvExport('product-stock-transactions-'+String(p.name||'item').replace(/[^a-z0-9]+/gi,'-')+'.csv',['No','Date','Txn No','Ledger Name','Reference','Product Name','Narration','Counter','Debit Qty','Debit Wgt','Credit Qty','Credit Wgt','Closing Balance Qty','Closing Balance Wgt'],out);
};
window.glViewProduct=function(id,tab='Details'){glViewKind='Product';glViewId=id;glViewTab=tab;glProductStep='Product';render();window.scrollTo?.(0,0)};
window.glViewGroup=function(id,tab='Details'){glViewKind='Group';glViewId=id;glViewTab=tab;glProductStep='Group';render();window.scrollTo?.(0,0)};
window.glViewModel=function(id,tab='Details'){glViewKind='Model';glViewId=id;glViewTab=tab;glProductStep='Model';render();window.scrollTo?.(0,0)};
function glProductDetailView(){
  const all=glProductRows(),idx=all.findIndex(x=>x.id===glViewId),p=all[idx];
  if(!p){glViewKind='';glViewId='';return glProductPage();}
  const prevId=idx>0?all[idx-1].id:'',nextId=idx>=0&&idx<all.length-1?all[idx+1].id:'';
  const stockMap=glLiveTagStockMap(),st=stockMap.get(String(p.id||'').toLowerCase())||stockMap.get(String(p.name||'').toLowerCase())||{tags:0,pcs:0,net:0};
  const headerBar='<section class="panel" style="padding:12px 14px"><div class="rc-section-title" style="margin:0;flex-wrap:wrap;gap:8px">'
    +'<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">'
    +'<button type="button" '+(prevId?'':'disabled')+' onclick="glViewProduct(\''+esc(prevId)+'\',\''+esc(glViewTab)+'\')" title="Previous Product">‹</button>'
    +'<button type="button" '+(nextId?'':'disabled')+' onclick="glViewProduct(\''+esc(nextId)+'\',\''+esc(glViewTab)+'\')" title="Next Product">›</button>'
    +'<div><h2 style="margin:0">Product :: '+esc(p.name)+(p.productCode?' <small class="muted">('+esc(p.productCode)+')</small>':'')+'</h2><small class="muted">'+esc(p.group||'General')+' · '+esc(p.metalType||'Gold')+' · '+n(p.purity)+'% · Live Tags: '+st.tags+' ('+st.pcs+' pcs / '+fmt(st.net)+' g)</small></div>'
    +'</div>'
    +'<div style="display:flex;gap:6px;flex-wrap:wrap">'
    +'<button type="button" onclick="glViewKind=\'\';glViewId=\'\';rcProductEdit=\'\';render()">＋ Create</button>'
    +'<button type="button" class="primary" onclick="glViewKind=\'\';glViewId=\'\';rcEditProduct(\''+esc(p.id)+'\')">Edit</button>'
    +'<button type="button" class="rb-delete-btn" onclick="glDeleteMasterDoc(\'retail-product\',\''+esc(p.id)+'\',\'Product\').then(ok=>{if(ok){glViewKind=\'\';glViewId=\'\';render();}})">Delete</button>'
    +'<button type="button" onclick="glViewKind=\'\';glViewId=\'\';render()">← Back</button>'
    +'</div></div>'
    +'<div class="rco-tabs" style="margin-top:10px">'
    +['Details','Stock Transactions','History'].map(t=>'<button type="button" class="'+(glViewTab===t?'active':'')+'" onclick="glViewTab=\''+t+'\';render()">'+esc(t)+'</button>').join('')
    +'</div></section>';

  let body='';
  if(glViewTab==='Details'){
    const kv=(k,v)=>'<div style="padding:7px 10px;border:1px solid var(--line,#e6dfd0);border-radius:8px;background:var(--paper,#faf8f3)"><small class="muted" style="display:block;font-size:10.5px;font-weight:700;text-transform:uppercase">'+esc(k)+'</small><b style="font-size:12.8px">'+esc(v||'—')+'</b></div>';
    const boolList=(items)=>items.filter(([,on])=>on).map(([lbl])=>lbl).join(' · ')||'None';
    const behaviourOn=boolList([['Special',p.isSpecial],['Dashboard Stock',p.stockReflectDashboard!==false],['Rate Display',p.isRateDisplaySaleBill!==false],['Non-Tag',p.isNonTagItem],['Partial Sale',p.isAllowPartialSales||p.isPartialSaleProduct],['Zero Value',p.isAllowZeroValue],['Repair Item',p.isRepairProduct],['Diamond Pcs',p.isDiamondPcsCalc],['Track Inventory',p.trackInventory!==false],['HUID Mandatory',p.huidMandatory],['E-Com',p.isEcommerce]]);
    const salesHideOn=boolList([['Weight',p.salesHideWeight],['MC',p.salesHideMc],['Wastage',p.salesHideWastage],['Other Charges',p.salesHideOtherCharges],['VA',p.salesHideVa]]);
    const printHideOn=boolList([['Weight',p.printHideWeight||p.isHideWeightPrint],['MC',p.printHideMc||p.isHideMcPrint],['Wastage',p.printHideWastage],['Other Charges',p.printHideOtherCharges],['VA',p.printHideVa],['Hide Rate',p.isRateDisplaySaleBill===false]]);
    const rateRules=[n(p.minRate)>0?'Min ₹'+n(p.minRate):'',n(p.minTouch)>0?'Min Touch '+n(p.minTouch)+'%':'',n(p.minMcAmount)>0?'Min MC ₹'+n(p.minMcAmount):'',n(p.minMcRate)>0?'Min MC ₹'+n(p.minMcRate)+'/g':'',n(p.rateAddAmount)?'Add ₹'+n(p.rateAddAmount):'',n(p.rateAddPercent)?'Add '+n(p.rateAddPercent)+'%':''].filter(Boolean).join(' · ')||'None';
    body='<section class="panel"><h3 style="margin:0 0 10px">Product Details</h3><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:8px">'
      +kv('Product Name',p.name)+kv('Product Code / SKU',p.productCode)+kv('Product Group',p.group)+kv('Sub-Group / Category',[p.subGroup,p.category].filter(Boolean).join(' / '))
      +kv('Print / Tag Name',[p.printName||p.name,p.tagPrintName].filter(Boolean).join(' / '))+kv('Metal / Ornament',p.metalType||'Gold')+kv('Product Type',p.productType==='ITEM_BASED'?'Item Based':'Gram Based')+kv('Purity %',n(p.purity)+'%')
      +kv('HSN / SAC',p.hsn)+kv('GST %',(p.gstRate??3)+'%')+kv('Default Wastage',(p.wastageMode==='grams'?'g ':'% ')+n(p.wastage)+' (Min '+n(p.minWastage)+' · Max '+n(p.maxWastage)+')')+kv('Making Charge',(p.makingMode||'piece')+' · '+rateMoney(p.makingRate))
      +kv('Closing Valuation',p.closingValuation||'FIFO')+kv('Default Counter / Tray',[p.defaultCounter,p.defaultTray].filter(Boolean).join(' / '))
      +kv('Opening Stock',n(p.openingPieces)+' pcs · '+fmt(p.openingNet)+' g')+kv('Live Tag Stock',st.pcs+' pcs · '+fmt(st.net)+' g ('+st.tags+' tags)')
      +kv('Rate / Min Constraints',rateRules)+kv('Special / Status',(p.isSpecial?'Special · ':'')+(p.status||'Active'))
      +'</div><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:8px;margin-top:10px">'
      +kv('Behaviour Switches ON',behaviourOn)+kv('Sales Screen Hide Flags',salesHideOn)+kv('Bill / Tag Print Hide Flags',printHideOn)
      +'</div></section>';
  }else if(glViewTab==='Stock Transactions'){
    const {obQty,obWt,rows,counters}=window.glCollectProductStockTxs(p,glProdTxFilter);
    const refOpts=['','ISSUE VOUCHER','JOB WORKS','METAL VOUCHER ITEMS','OLD GOLD','PURCHASE BILL','PURCHASE BILL RETURN','RECEIPT VOUCHER','REPAIR','RETAIL PURCHASE','SALE BILL','SALE BILL RETURN','STOCK TRANSFER','TAGGING','LOT ENTRY'];
    let runQty=obQty,runWt=obWt,totDQ=0,totDW=0,totCQ=0,totCW=0;
    const fmtSign=(w)=>fmt(Math.abs(w))+(w>=0?' Cr':' Dr');
    const bodyRows=rows.map((tx,i)=>{
      totDQ+=tx.dQty;totDW+=tx.dWgt;totCQ+=tx.cQty;totCW+=tx.cWgt;
      runQty+=(tx.cQty-tx.dQty);runWt+=(tx.cWgt-tx.dWgt);
      return '<tr><td>'+(i+1)+'</td><td>'+esc(tx.date||'—')+'</td><td><b>'+esc(tx.txnNo)+'</b></td><td>'+esc(tx.ledger)+'</td><td><span class="pill" style="font-size:10px">'+esc(tx.ref)+'</span></td><td>'+esc(tx.product)+'</td><td>'+esc(tx.narration)+'</td><td>'+esc(tx.counter)+'</td>'
        +'<td style="text-align:right">'+(tx.dQty||'')+'</td><td style="text-align:right">'+(tx.dWgt?fmt(tx.dWgt):'')+'</td>'
        +'<td style="text-align:right">'+(tx.cQty||'')+'</td><td style="text-align:right">'+(tx.cWgt?fmt(tx.cWgt):'')+'</td>'
        +'<td style="text-align:right"><b>'+runQty+'</b></td><td style="text-align:right"><b>'+fmtSign(runWt)+'</b></td></tr>';
    }).join('');
    body='<section class="panel">'
      +'<div class="filters" style="margin-bottom:10px;align-items:flex-end">'
      +'<div class="field"><label>Search By Ledger Name</label><input type="search" placeholder="Search By Ledger Name" value="'+esc(glProdTxFilter.search)+'" oninput="glProdTxFilter.search=this.value;render()"></div>'
      +'<div class="field"><label>From Date</label><input type="date" value="'+esc(glProdTxFilter.from)+'" onchange="glProdTxFilter.from=this.value;render()"></div>'
      +'<div class="field"><label>To Date</label><input type="date" value="'+esc(glProdTxFilter.to)+'" onchange="glProdTxFilter.to=this.value;render()"></div>'
      +'<div class="field"><label>Reference</label><select onchange="glProdTxFilter.ref=this.value;render()">'+refOpts.map(r=>'<option value="'+esc(r)+'" '+(glProdTxFilter.ref===r?'selected':'')+'>'+(r||'All References')+'</option>').join('')+'</select></div>'
      +'<div class="field"><label>Ornaments Type</label><select onchange="glProdTxFilter.metal=this.value;render()">'+['All','Gold','Silver','Diamond','Alloy'].map(m=>'<option value="'+m+'" '+(glProdTxFilter.metal===m?'selected':'')+'>'+m+'</option>').join('')+'</select></div>'
      +'<div class="field"><label>Type</label><select onchange="glProdTxFilter.type=this.value;render()">'+['All','Only Special','Ornaments'].map(m=>'<option value="'+m+'" '+(glProdTxFilter.type===m?'selected':'')+'>'+m+'</option>').join('')+'</select></div>'
      +'<div class="field"><label>Counter</label><select onchange="glProdTxFilter.counter=this.value;render()"><option value="">All Counters</option>'+counters.map(c=>'<option value="'+esc(c)+'" '+(glProdTxFilter.counter===c?'selected':'')+'>'+esc(c)+'</option>').join('')+'</select></div>'
      +'<label style="display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:650;padding-bottom:8px"><input type="checkbox" '+(glProdTxFilter.skipOb?'checked':'')+' onchange="glProdTxFilter.skipOb=this.checked;render()"> Skip OB</label>'
      +'<button type="button" onclick="glProdTxFilter={search:\'\',from:\'\',to:\'\',ref:\'\',metal:\'All\',type:\'All\',counter:\'\',skipOb:false};render()">Reset</button>'
      +'<button type="button" class="primary" onclick="glExportProductTxCsv(\''+esc(p.id)+'\')">Export</button>'
      +'</div>'
      +'<div class="table"><table style="min-width:1080px"><thead>'
      +'<tr><th rowspan="2">No</th><th rowspan="2">Date</th><th rowspan="2">Txn No</th><th rowspan="2">Ledger Name</th><th rowspan="2">Reference</th><th rowspan="2">Product Name</th><th rowspan="2">Narration</th><th rowspan="2">Counter</th><th colspan="2" style="text-align:center">Debit</th><th colspan="2" style="text-align:center">Credit</th><th colspan="2" style="text-align:center">Closing Balance</th></tr>'
      +'<tr><th style="text-align:right">Qty</th><th style="text-align:right">Wgt</th><th style="text-align:right">Qty</th><th style="text-align:right">Wgt</th><th style="text-align:right">Qty</th><th style="text-align:right">Wgt</th></tr>'
      +'</thead><tbody>'
      +'<tr style="background:var(--paper,#f6f3ec);font-weight:700"><td colspan="8">Opening Balance</td><td style="text-align:right">'+(obQty<0?Math.abs(obQty):0)+'</td><td style="text-align:right">'+(obWt<0?fmt(Math.abs(obWt)):'0.000')+'</td><td style="text-align:right">'+(obQty>=0?obQty:0)+'</td><td style="text-align:right">'+(obWt>=0?fmt(obWt):'0.000')+'</td><td style="text-align:right">'+obQty+'</td><td style="text-align:right">'+fmtSign(obWt)+'</td></tr>'
      +(bodyRows||'<tr><td colspan="14" style="text-align:center;padding:18px" class="muted">No stock transactions found for the selected filters.</td></tr>')
      +'</tbody><tfoot>'
      +'<tr style="background:#f3efe6;font-weight:800"><td colspan="8">Total ('+rows.length+' txns)</td><td style="text-align:right">'+totDQ+'</td><td style="text-align:right">'+fmt(totDW)+'</td><td style="text-align:right">'+totCQ+'</td><td style="text-align:right">'+fmt(totCW)+'</td><td style="text-align:right">'+runQty+'</td><td style="text-align:right">'+fmtSign(runWt)+'</td></tr>'
      +'<tr style="background:#ecfdf5;font-weight:800;color:#0f4c32"><td colspan="12" style="text-align:right">Closing</td><td style="text-align:right">'+runQty+'</td><td style="text-align:right">'+fmtSign(runWt)+'</td></tr>'
      +'</tfoot></table></div></section>';
  }else{
    body=glRenderActivityHistoryCard(p,'product');
  }
  return headerBar+body;
}
function glGroupDetailView(){
  const all=glGroupRows(),idx=all.findIndex(x=>x.id===glViewId),g=all[idx];
  if(!g){glViewKind='';glViewId='';return glGroupPage();}
  const prevId=idx>0?all[idx-1].id:'',nextId=idx>=0&&idx<all.length-1?all[idx+1].id:'';
  const linked=glProductRows().filter(p=>String(p.group||'').toLowerCase()===String(g.name||'').toLowerCase());
  return '<section class="panel" style="padding:12px 14px"><div class="rc-section-title" style="margin:0;flex-wrap:wrap;gap:8px">'
    +'<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">'
    +'<button type="button" '+(prevId?'':'disabled')+' onclick="glViewGroup(\''+esc(prevId)+'\',\''+esc(glViewTab)+'\')" title="Previous Group">‹</button>'
    +'<button type="button" '+(nextId?'':'disabled')+' onclick="glViewGroup(\''+esc(nextId)+'\',\''+esc(glViewTab)+'\')" title="Next Group">›</button>'
    +'<h2 style="margin:0">Product Group :: '+esc(g.name)+'</h2></div>'
    +'<div style="display:flex;gap:6px;flex-wrap:wrap">'
    +'<button type="button" onclick="glViewKind=\'\';glViewId=\'\';glGroupEdit=\'\';render()">＋ Create</button>'
    +'<button type="button" class="primary" onclick="glViewKind=\'\';glViewId=\'\';glEditGroup(\''+esc(g.id)+'\')">Edit</button>'
    +'<button type="button" class="rb-delete-btn" onclick="glDeleteMasterDoc(\'retail-product-group\',\''+esc(g.id)+'\',\'Product group\').then(ok=>{if(ok){glViewKind=\'\';glViewId=\'\';render();}})">Delete</button>'
    +'<button type="button" onclick="glViewKind=\'\';glViewId=\'\';render()">← Back</button>'
    +'</div></div>'
    +'<div class="rco-tabs" style="margin-top:10px">'+['Details','Products ('+linked.length+')','History'].map((lbl,i)=>{const k=['Details','Products','History'][i];return '<button type="button" class="'+(glViewTab===k?'active':'')+'" onclick="glViewTab=\''+k+'\';render()">'+esc(lbl)+'</button>';}).join('')+'</div></section>'
    +(glViewTab==='Details'?'<section class="panel"><p><b>Group Code:</b> '+esc(g.groupCode||'—')+'</p><p><b>Parent Group:</b> '+esc(g.parentGroup||'Top-level')+'</p><p><b>Ornament / Metal:</b> '+esc(g.metalType||'Gold')+'</p><p><b>HSN / SAC:</b> '+esc(g.hsn||'—')+'</p><p><b>Sizes:</b> '+esc(g.size||g.productSize||'—')+'</p><p><b>Status:</b> '+esc(g.status||'Active')+'</p><p><b>Notes:</b> '+esc(g.remarks||'—')+'</p></section>'
      :glViewTab==='Products'?'<section class="panel">'+(linked.length?table(['Product','Metal','Purity','Wastage','Making','Actions'],linked.map(p=>['<b>'+esc(p.name)+'</b>',esc(p.metalType||'Gold'),n(p.purity)+'%',n(p.wastage)+(p.wastageMode==='grams'?' g':'%'),rateMoney(p.makingRate),'<button type="button" class="primary" onclick="glViewProduct(\''+esc(p.id)+'\',\'Stock Transactions\')">View History</button>'])):'<p class="empty">No products in this group yet.</p>')+'</section>'
      :glRenderActivityHistoryCard(g,'product group'));
}
function glModelDetailView(){
  const all=glModelRows(),idx=all.findIndex(x=>x.id===glViewId),m=all[idx];
  if(!m){glViewKind='';glViewId='';return glModelPage();}
  const prevId=idx>0?all[idx-1].id:'',nextId=idx>=0&&idx<all.length-1?all[idx+1].id:'';
  return '<section class="panel" style="padding:12px 14px"><div class="rc-section-title" style="margin:0;flex-wrap:wrap;gap:8px">'
    +'<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">'
    +'<button type="button" '+(prevId?'':'disabled')+' onclick="glViewModel(\''+esc(prevId)+'\',\''+esc(glViewTab)+'\')" title="Previous Model">‹</button>'
    +'<button type="button" '+(nextId?'':'disabled')+' onclick="glViewModel(\''+esc(nextId)+'\',\''+esc(glViewTab)+'\')" title="Next Model">›</button>'
    +'<h2 style="margin:0">Model :: '+esc(m.name)+'</h2></div>'
    +'<div style="display:flex;gap:6px;flex-wrap:wrap">'
    +'<button type="button" onclick="glViewKind=\'\';glViewId=\'\';glModelEdit=\'\';render()">＋ Create</button>'
    +'<button type="button" class="primary" onclick="glViewKind=\'\';glViewId=\'\';glEditModel(\''+esc(m.id)+'\')">Edit</button>'
    +'<button type="button" class="rb-delete-btn" onclick="glDeleteMasterDoc(\'retail-model\',\''+esc(m.id)+'\',\'Model\').then(ok=>{if(ok){glViewKind=\'\';glViewId=\'\';render();}})">Delete</button>'
    +'<button type="button" onclick="glViewKind=\'\';glViewId=\'\';render()">← Back</button>'
    +'</div></div>'
    +'<div class="rco-tabs" style="margin-top:10px">'+['Details','History'].map(k=>'<button type="button" class="'+(glViewTab===k?'active':'')+'" onclick="glViewTab=\''+k+'\';render()">'+esc(k)+'</button>').join('')+'</div></section>'
    +(glViewTab==='Details'?'<section class="panel"><p><b>Product Group:</b> '+esc(m.group||'—')+'</p><p><b>Product:</b> '+esc(m.productName||'—')+'</p><p><b>Code:</b> '+esc(m.code||'—')+'</p><p><b>Metal / Purity:</b> '+esc(m.metalType||'Gold')+' · '+n(m.purity)+'%</p><p><b>Wastage:</b> '+n(m.minWastage)+' – '+n(m.maxWastage)+'</p><p><b>Making:</b> '+(m.makingMode||'piece')+' · '+rateMoney(m.makingRate)+'</p><p><b>Show in Print:</b> '+(m.isShownInPrint!==false?'Yes':'No')+'</p><p><b>Status:</b> '+esc(m.status||'Active')+'</p></section>'
      :glRenderActivityHistoryCard(m,'model'));
}
const glDocs=kind=>rcDocs(kind);
const glEsc=esc;
function glProductRows(){return glDocs('retail-product')}
function glGroupRows(){return glDocs('retail-product-group')}
function glModelRows(){return glDocs('retail-model')}
function glOption(items,value){return items.map(x=>'<option value="'+esc(x[0])+'" '+(String(x[0])===String(value)?'selected':'')+'>'+esc(x[1])+'</option>').join('')}
function glSaveDoc(kind,row,label){const i=db.retailDocuments.findIndex(x=>x.id===row.id);if(i<0)db.retailDocuments.push(row);else db.retailDocuments[i]=row;const pending=save();render();rcSaveStatus(pending,label)}
function glCsvExport(filename,headers,rows){const q=v=>'"'+String(v??'').replaceAll('"','""')+'"';const csv=[headers,...rows].map(r=>r.map(q).join(',')).join('\r\n');const url=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
window.glMasterDocUsageSummary=function(kind,row){
  if(!row)return {blocked:false,reasons:[]};
  const norm=v=>String(v||'').trim().toLowerCase();
  const nm=norm(row.name),id=String(row.id||'');
  const reasons=[];
  const tags=glDocs('retail-tagging');
  const lots=glDocs('retail-lot');
  const costs=glDocs('retail-cost-structure');
  const quotes=glDocs('retail-estimate');
  const purchases=glDocs('purchase');
  const sales=(db.sales||[]).filter(Boolean);
  const itemsOf=doc=>Array.isArray(doc?.items)&&doc.items.length?doc.items:(Array.isArray(doc?.invoiceItems)&&doc.invoiceItems.length?doc.invoiceItems:[doc]);
  if(kind==='retail-product-group'){
    const childGroups=glGroupRows().filter(g=>g.id!==id&&norm(g.parentGroup)===nm);
    const prods=glProductRows().filter(p=>norm(p.group)===nm||String(p.groupId||'')===id);
    const prodIds=new Set(prods.map(p=>String(p.id||'')));
    const prodNames=new Set(prods.map(p=>norm(p.name)).filter(Boolean));
    const models=glModelRows().filter(m=>norm(m.group)===nm||prodIds.has(String(m.productId||'')));
    const usedTags=tags.filter(t=>norm(t.group)===nm||norm(t.productGroup)===nm||String(t.groupId||'')===id||(t.productId&&prodIds.has(String(t.productId)))||(t.product&&prodNames.has(norm(t.product))));
    const usedLots=lots.filter(l=>norm(l.group)===nm||norm(l.productGroup)===nm||itemsOf(l).some(it=>norm(it.group)===nm||norm(it.productGroup)===nm||(it.product&&prodNames.has(norm(it.product)))));
    const usedCosts=costs.filter(c=>norm(c.group)===nm||norm(c.productGroup)===nm);
    const usedTx=[...quotes,...purchases,...sales].filter(doc=>itemsOf(doc).some(it=>norm(it.group)===nm||norm(it.productGroup)===nm));
    if(usedTags.length)reasons.push(usedTags.length+' stock tag(s)');
    if(prods.length)reasons.push(prods.length+' product(s)');
    if(models.length)reasons.push(models.length+' model(s)');
    if(childGroups.length)reasons.push(childGroups.length+' sub-group(s)');
    if(usedLots.length)reasons.push(usedLots.length+' lot entry(s)');
    if(usedCosts.length)reasons.push(usedCosts.length+' cost structure rule(s)');
    if(usedTx.length)reasons.push(usedTx.length+' bill / quotation(s)');
  }else if(kind==='retail-product'){
    const usedTags=tags.filter(t=>String(t.productId||'')===id||norm(t.product)===nm);
    const usedModels=glModelRows().filter(m=>String(m.productId||'')===id||norm(m.productName)===nm);
    const usedLots=lots.filter(l=>String(l.productId||'')===id||norm(l.product)===nm||itemsOf(l).some(it=>String(it.productId||'')===id||norm(it.product)===nm));
    const usedCosts=costs.filter(c=>String(c.productId||'')===id||norm(c.product)===nm||norm(c.productName)===nm);
    const usedTx=[...quotes,...purchases,...sales].filter(doc=>itemsOf(doc).some(it=>String(it.productId||'')===id||norm(it.product)===nm));
    const hasOpening=n(row.openingPieces)>0||n(row.openingGross)>0||n(row.openingNet)>0;
    if(usedTags.length)reasons.push(usedTags.length+' stock tag(s)');
    if(usedModels.length)reasons.push(usedModels.length+' model(s)');
    if(usedLots.length)reasons.push(usedLots.length+' lot entry(s)');
    if(usedCosts.length)reasons.push(usedCosts.length+' cost structure rule(s)');
    if(usedTx.length)reasons.push(usedTx.length+' bill / quotation(s)');
    if(hasOpening)reasons.push('opening stock balance');
  }else if(kind==='retail-model'){
    const usedTags=tags.filter(t=>String(t.modelId||'')===id||norm(t.model)===nm);
    const usedLots=lots.filter(l=>norm(l.model)===nm||itemsOf(l).some(it=>norm(it.model)===nm));
    const usedCosts=costs.filter(c=>String(c.modelId||'')===id||norm(c.model)===nm);
    const usedTx=[...quotes,...purchases,...sales].filter(doc=>itemsOf(doc).some(it=>norm(it.model)===nm));
    if(usedTags.length)reasons.push(usedTags.length+' stock tag(s)');
    if(usedLots.length)reasons.push(usedLots.length+' lot entry(s)');
    if(usedCosts.length)reasons.push(usedCosts.length+' cost structure rule(s)');
    if(usedTx.length)reasons.push(usedTx.length+' bill / quotation(s)');
  }
  return {blocked:reasons.length>0,reasons};
};
window.glDeleteMasterDoc=async function(kind,id,label){
  const row=(db.retailDocuments||[]).find(x=>x&&x.id===id);
  if(!row)return false;
  const usage=window.glMasterDocUsageSummary(kind,row);
  if(usage.blocked){
    const msg='Cannot delete '+label+' "'+row.name+'" because it is still linked to '+usage.reasons.join(', ')+'. Remove or reassign those records first.';
    say(msg);
    if(typeof glModalAlert==='function')await glModalAlert(msg,'Delete Blocked · Stock & Master Protected');
    return false;
  }
  if(!(await glModalConfirm('Delete '+label+' "'+row.name+'"? This cannot be undone.')))return false;
  if(!Array.isArray(db.deletedRetailDocumentIds))db.deletedRetailDocumentIds=[];
  if(!db.deletedRetailDocumentIds.includes(String(id)))db.deletedRetailDocumentIds.push(String(id));
  db.retailDocuments=(db.retailDocuments||[]).filter(x=>x&&x.id!==id);
  if(glGroupEdit===id)glGroupEdit='';
  if(rcProductEdit===id)rcProductEdit='';
  if(glModelEdit===id)glModelEdit='';
  const pending=save();render();rcSaveStatus(pending,label+' deleted');
  return true;
};
function glLiveTagStockMap(forDashboard=false){
  if(typeof window.rvSyncAllPartialTags==='function')window.rvSyncAllPartialTags();
  const map=new Map();
  for(const t of glDocs('retail-tagging')){
    const sellable=typeof window.rvIsTagSellable==='function'?window.rvIsTagSellable(t):(t.status||'In stock')==='In stock';
    if(!sellable)continue;
    if(forDashboard){
      const prod=glFindProduct(t.product,t.productId);
      if(prod&&(prod.stockReflectDashboard===false||prod.trackInventory===false))continue;
    }
    const key=String(t.productId||t.product||'').toLowerCase();
    const cur=map.get(key)||{tags:0,pcs:0,net:0};
    cur.tags++;cur.pcs+=n(t.pieces)||1;cur.net+=n(t.netWeight??(n(t.grossWeight)-n(t.lessWeight)));
    map.set(key,cur);
    if(t.product){
      const nameKey=String(t.product).toLowerCase();
      if(nameKey!==key){
        const cur2=map.get(nameKey)||{tags:0,pcs:0,net:0};
        cur2.tags++;cur2.pcs+=n(t.pieces)||1;cur2.net+=n(t.netWeight??(n(t.grossWeight)-n(t.lessWeight)));
        map.set(nameKey,cur2);
      }
    }
  }
  return map;
}
window.glExportProductGroupsCsv=function(){
  const rows=glGroupRows();
  glCsvExport('goldleaf-product-groups.csv',['Code','Group','Parent Group','Print Name','Metal','Default HSN','Product Size','Status','Notes'],rows.map(g=>[g.groupCode||'',g.name,g.parentGroup||'',g.printName||g.name,g.metalType||'Gold',g.hsn||'',g.size||g.productSize||'',g.status||'Active',g.remarks||'']));
};
window.glExportProductsCsv=function(){
  const rows=glProductRows(),stockMap=glLiveTagStockMap();
  glCsvExport('goldleaf-products.csv',['Code','Group','Sub-Group','Category','Product','Metal','Type','Purity %','HSN','Wastage','Making','Opening Pcs','Opening Net g','Live Tag Pcs','Live Tag Net g','Counter'],rows.map(p=>{
    const st=stockMap.get(String(p.id||'').toLowerCase())||stockMap.get(String(p.name||'').toLowerCase())||{pcs:0,net:0};
    return [p.productCode||'',p.group||'',p.subGroup||'',p.category||'',p.name,p.metalType||'Gold',p.productType||'GRAM_BASED',n(p.purity),p.hsn||'',n(p.wastage),n(p.makingRate),n(p.openingPieces),fmt(p.openingNet),st.pcs,fmt(st.net),p.defaultCounter||''];
  }));
};
window.glExportModelsCsv=function(){
  const rows=glModelRows(),products=glProductRows();
  glCsvExport('goldleaf-models.csv',['Group','Product','Model','Print Name','Code','Metal','Purity %','Default Wt g','Min Wastage','Max Wastage','Making Mode','Making Rate','Tag Prefix','Status'],rows.map(m=>[m.group||'',products.find(p=>p.id===m.productId)?.name||m.productName||'',m.name,m.printName||'',m.code||'',m.metalType||'Gold',n(m.purity),n(m.defaultWeight),n(m.minWastage),n(m.maxWastage),m.makingMode||'',n(m.makingRate),m.tagPrefix||'',m.status||'Active']));
};
function glProductTabs(){return '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin:0 0 8px"><small class="muted" style="font-weight:650">Master Setup Flow: 1. Product Group → 2. Product → 3. Model → 4. Cost Structure</small><a href="./docs/Goldleaf-ERP-Step-by-Step-Guide.pdf?v=2.38.94" target="_blank" rel="noopener" download="Goldleaf-ERP-Step-by-Step-Guide.pdf" class="primary" style="display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:8px;text-decoration:none;font-size:12px;font-weight:750;background:#0f4c32;color:#fff">📘 Download Step-by-Step PDF Guide (தமிழ் + EN)</a></div><nav class="gl-product-switch" aria-label="Product workflows">'+[['Group','1. Product Group','▦','Groups & HSN'],['Product','2. Product','◇','Catalog & SKU'],['Model','3. Model','✦','Design & code'],['CostStructure','4. Cost Structure','⚖','Weight-slab MC & Wst']].map(([id,label,icon,sub])=>'<button type="button" class="gl-product-card '+(glProductStep===id?'active':'')+'" aria-current="'+(glProductStep===id?'page':'false')+'" onclick="'+(id==='CostStructure'?'go(\'Cost Structure\')':'glProductOpen(\''+id+'\')')+'"><span>'+icon+'</span><b>'+label+'</b><small>'+sub+'</small></button>').join('')+'</nav>'}
window.glProductOpen=function(step){
  if(!session||!goldleafContext?.has_access){say('Please sign in first.');return;}
  if(!['Group','Product','Model'].includes(step)||!rbCanLeave())return;glProductStep=step;sessionStorage.setItem('gl-product-step',step);rcProductEdit='';glGroupEdit='';glModelEdit='';glViewKind='';glViewId='';render();window.scrollTo?.(0,0)};
function glGroupPage(){
  const allRows=glGroupRows(),x=allRows.find(g=>g.id===glGroupEdit);
  const q=glProdFilter.groupSearch.trim().toLowerCase();
  const rows=allRows.filter(g=>{
    if(q&&![g.groupCode,g.name,g.printName,g.parentGroup,g.hsn].join(' ').toLowerCase().includes(q))return false;
    if(glProdFilter.groupMetal&&(g.metalType||'Gold')!==glProdFilter.groupMetal)return false;
    if(glProdFilter.groupStatus&&(g.status||'Active')!==glProdFilter.groupStatus)return false;
    return true;
  });
  const parentOpts='<option value="">None (Top-level group)</option>'+allRows.filter(g=>g.id!==x?.id).map(g=>'<option value="'+esc(g.name)+'" '+(g.name===(x?.parentGroup||'')?'selected':'')+'>'+esc(g.name)+'</option>').join('');
  const prodCountByGroup=new Map();
  glProductRows().forEach(p=>{const k=String(p.group||'').toLowerCase();if(k)prodCountByGroup.set(k,(prodCountByGroup.get(k)||0)+1);});
  const isParentChecked=x?(x.isParent!==undefined?!!x.isParent:!x.parentGroup):true;
  return '<section class="panel"><div class="rc-section-title"><div><h2>'+(x?'Edit product group':'Create product group')+'</h2><p class="muted">Set up group codes, parent hierarchy, default HSN, product sizes and e-commerce flags. Groups appear in Product and Tagging selectors.</p></div><span>'+allRows.length+' groups</span></div><form class="rc-grid rc-master-form" onsubmit="glSaveGroup(event)"><input type="hidden" name="id" value="'+esc(x?.id||'')+'"><label>Group code<input name="groupCode" maxlength="30" value="'+esc(x?.groupCode||'')+'" placeholder="e.g. CHAINS"></label><label>Group name *<input name="name" required maxlength="80" value="'+esc(x?.name||'')+'" placeholder="Gold Chains"></label><label>Parent group<select name="parentGroup" '+(isParentChecked?'disabled':'')+'>'+parentOpts+'</select></label><label>Print name<input name="printName" maxlength="80" value="'+esc(x?.printName||'')+'"></label><label>Ornament / metal<select name="metalType">'+glOption([['Gold','Gold'],['Silver','Silver'],['Diamond','Diamond'],['Platinum','Platinum'],['Alloy','Alloy'],['Stone','Stone'],['Gift Item','Gift Item'],['Other','Other']],x?.metalType||'Gold')+'</select></label><label>Default HSN / SAC<input name="hsn" maxlength="20" value="'+esc(x?.hsn||'')+'" placeholder="e.g. 7113"></label><label>Product sizes <small style="font-weight:600;text-transform:none">(<a href="#" onclick="event.preventDefault();const inp=this.closest(\'label\').querySelector(\'input\');if(inp)inp.value=\'5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10, 10.5, 11, 11.5, 12\'">＋Kolusu 5–12</a> · <a href="#" onclick="event.preventDefault();const inp=this.closest(\'label\').querySelector(\'input\');if(inp)inp.value=\'16 in, 18 in, 20 in, 22 in, 24 in, 26 in, 28 in, 30 in\'">＋Chain 16–30</a>)</small><input name="size" maxlength="240" value="'+esc(x?.size||x?.productSize||'')+'" placeholder="e.g. 5, 5.5, 6 ... 12 or 18 in, 20 in, 24 in"></label><label>Status<select name="status">'+glOption([['Active','Active'],['Disabled','Disabled']],x?.status||'Active')+'</select></label><label class="rc-check"><input name="isParent" type="checkbox" '+(isParentChecked?'checked':'')+' onchange="if(this.form.elements.parentGroup){this.form.elements.parentGroup.disabled=this.checked;if(this.checked)this.form.elements.parentGroup.value=\'\';}"> Is parent group</label><label class="rc-check"><input name="isEcommerce" type="checkbox" '+(x?.isEcommerce!==false?'checked':'')+'> Available for e-commerce</label><label class="rc-wide">Description / notes<input name="remarks" value="'+esc(x?.remarks||'')+'"></label><div class="rc-actions rc-wide"><button class="primary">'+(x?'Update group':'Save group')+'</button><button type="button" onclick="glGroupEdit=\'\';render()">Clear</button></div></form></section>'
    +'<section class="panel"><div class="rc-section-title" style="flex-wrap:wrap;gap:8px"><h2>Product groups · '+rows.length+(rows.length!==allRows.length?' of '+allRows.length:'')+'</h2><div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" onclick="glExportProductGroupsCsv()">Export CSV</button></div></div>'
    +'<div class="filters" style="margin-bottom:10px"><div class="field"><label>Search</label><input type="search" placeholder="Code, name, HSN..." value="'+esc(glProdFilter.groupSearch)+'" oninput="glProdFilter.groupSearch=this.value;render()"></div><div class="field"><label>Metal</label><select onchange="glProdFilter.groupMetal=this.value;render()">'+glOption([['','All Metals'],['Gold','Gold'],['Silver','Silver'],['Diamond','Diamond'],['Platinum','Platinum'],['Alloy','Alloy'],['Stone','Stone'],['Gift Item','Gift Item'],['Other','Other']],glProdFilter.groupMetal)+'</select></div><div class="field"><label>Status</label><select onchange="glProdFilter.groupStatus=this.value;render()">'+glOption([['','All Status'],['Active','Active'],['Disabled','Disabled']],glProdFilter.groupStatus)+'</select></div><button type="button" onclick="glProdFilter.groupSearch=glProdFilter.groupMetal=glProdFilter.groupStatus=\'\';render()">Reset</button></div>'
    +(rows.length?table(['Code','Group','Parent','Products','Ornament','HSN','Sizes','E-Com','Status','Actions'],rows.map(g=>[esc(g.groupCode||'—'),'<b>'+esc(g.name)+'</b>',g.parentGroup?esc(g.parentGroup):'<i>Top-level</i>',String(prodCountByGroup.get(String(g.name||'').toLowerCase())||0),esc(g.metalType||'Gold'),esc(g.hsn||'—'),esc(g.size||g.productSize||'—'),g.isEcommerce!==false?'Yes':'No',esc(g.status||'Active'),'<span style="white-space:nowrap"><button type="button" class="primary" onclick="glViewGroup(\''+esc(g.id)+'\')">View</button> <button type="button" onclick="glEditGroup(\''+esc(g.id)+'\')">Edit</button> <button type="button" class="rb-delete-btn" onclick="glDeleteMasterDoc(\'retail-product-group\',\''+esc(g.id)+'\',\'Product group\')">×</button></span>'])):'<p class="muted">No matching product groups.</p>')+'</section>';
}
window.glEditGroup=id=>{glGroupEdit=id;glProductStep='Group';sessionStorage.setItem('gl-product-step','Group');glViewKind='';glViewId='';render();window.scrollTo?.({top:0,behavior:'smooth'})};
window.rcEditProduct=id=>{rcProductEdit=id;glProductStep='Product';sessionStorage.setItem('gl-product-step','Product');glViewKind='';glViewId='';render();window.scrollTo?.({top:0,behavior:'smooth'})};
window.glSaveGroup=async function(e){
  e.preventDefault();
  const f=e.target,d=Object.fromEntries(new FormData(f)),name=String(d.name||'').trim(),code=String(d.groupCode||'').trim(),allGroups=glGroupRows(),old=allGroups.find(x=>x.id===d.id);
  if(!name)return say('Enter a group name.');
  if(allGroups.some(x=>x.id!==d.id&&String(x.name||'').trim().toLowerCase()===name.toLowerCase()))return say('That product group already exists.');
  if(code&&allGroups.some(x=>x.id!==d.id&&String(x.groupCode||'').trim().toLowerCase()===code.toLowerCase()))return say('That group code is already in use.');
  const isParent=!!f.elements.isParent?.checked,parentGroup=isParent?'':String(d.parentGroup||'').trim();
  if(parentGroup){
    const seen=new Set([String(old?.name||name).trim().toLowerCase(),name.toLowerCase()]);
    let cur=parentGroup;
    while(cur){
      const curLow=cur.toLowerCase();
      if(seen.has(curLow))return say('Circular parent group is not allowed.');
      seen.add(curLow);
      cur=String(allGroups.find(g=>g.id!==d.id&&String(g.name||'').trim().toLowerCase()===curLow)?.parentGroup||'').trim();
    }
  }
  if(d.id&&!(await glModalConfirm('Save changes to this product group?')))return;
  const now=new Date().toISOString(),row={...(old||{}),id:d.id||crypto.randomUUID(),kind:'retail-product-group',accountType:'customer',name,groupCode:code,isParent,parentGroup,printName:String(d.printName||'').trim(),metalType:d.metalType||'Gold',hsn:String(d.hsn||'').trim(),size:String(d.size||d.productSize||'').trim(),productSize:String(d.size||d.productSize||'').trim(),isEcommerce:!!f.elements.isEcommerce?.checked,status:d.status||'Active',remarks:String(d.remarks||'').trim(),createdAt:old?.createdAt||now,updatedAt:now};
  delete row.productType;
  row.activityHistory=[glBuildActivityEntry(old,row,'product group',name,[['name','Group Name'],['groupCode','Code'],['parentGroup','Parent Group'],['metalType','Metal'],['hsn','HSN'],['size','Sizes'],['isEcommerce','E-Commerce'],['status','Status']]),...(Array.isArray(old?.activityHistory)?old.activityHistory.slice(0,49):[])];
  if(old&&old.name!==name){
    const oldLow=String(old.name||'').trim().toLowerCase();
    (db.retailDocuments||[]).forEach(doc=>{
      if(!doc)return;
      if(doc.kind==='retail-product-group'&&doc.id!==row.id&&String(doc.parentGroup||'').trim().toLowerCase()===oldLow){doc.parentGroup=name;doc.updatedAt=now;}
      if(doc.kind==='retail-product'&&String(doc.group||'').trim().toLowerCase()===oldLow){doc.group=name;doc.updatedAt=now;}
      if(doc.kind==='retail-model'&&String(doc.group||'').trim().toLowerCase()===oldLow){doc.group=name;doc.updatedAt=now;}
      if(doc.kind==='retail-tagging'){
        let ch=false;
        if(String(doc.group||'').trim().toLowerCase()===oldLow){doc.group=name;ch=true;}
        if(String(doc.productGroup||'').trim().toLowerCase()===oldLow){doc.productGroup=name;ch=true;}
        if(ch)doc.updatedAt=now;
      }
      if(doc.kind==='retail-cost-structure'){
        let ch=false;
        if(String(doc.group||'').trim().toLowerCase()===oldLow){doc.group=name;ch=true;}
        if(String(doc.productGroup||'').trim().toLowerCase()===oldLow){doc.productGroup=name;ch=true;}
        if(ch)doc.updatedAt=now;
      }
    });
  }
  glGroupEdit='';glSaveDoc('retail-product-group',row,'Retail product group');
};
window.glProductGroupChanged=function(sel){const g=glGroupRows().find(x=>x.name===sel.value),f=sel.form;if(!g||!f)return;if(g.metalType&&f.elements.metalType)f.elements.metalType.value=g.metalType;if(g.hsn&&f.elements.hsn&&!f.elements.hsn.value)f.elements.hsn.value=g.hsn;if((g.size||g.productSize)&&f.elements.size&&!f.elements.size.value){f.elements.size.value=g.size||g.productSize||''}};
window.glToggleReqDropdown=function(btn){if(window.innerWidth>760)return;const grp=btn?.closest('.gl-req-group');if(!grp)return;const isOpen=grp.classList.toggle('is-open');btn.setAttribute('aria-expanded',String(isOpen));const caret=btn.querySelector('.gl-req-caret');if(caret)caret.textContent=isOpen?'▴':'▾'};
window.glUpdateReqCount=function(chk){const grp=chk?.closest('.gl-req-group');if(!grp)return;const count=grp.querySelectorAll('input[type="checkbox"]:checked').length;const badge=grp.querySelector('.gl-req-count-badge');if(badge){badge.textContent=count>0?(count+' selected'):'0 selected';badge.classList.toggle('has-selected',count>0)}};
function glRenderReqDropdowns(attrName,x,thirdLabel){const fields=['Tag / Barcode','HUID','Pieces','Gross weight','Less weight','Purity','Wastage','Making charge','Stone details'];const buildGroup=(title,key)=>{const chosen=Array.isArray(x?.[key])?x[key]:[];const count=chosen.length;return '<div class="gl-req-group gl-span-two" data-req-group="'+key+'"><button type="button" class="gl-req-dropdown-btn" onclick="glToggleReqDropdown(this)" aria-expanded="false"><span class="gl-req-title">'+title+'</span><span class="gl-req-right-meta"><span class="gl-req-count-badge '+(count>0?'has-selected':'')+'">'+(count>0?(count+' selected'):'0 selected')+'</span><span class="gl-req-caret">▾</span></span></button><div class="gl-req-dropdown-body"><div class="gl-check-list">'+fields.map(label=>'<label class="gl-tick-chip"><input type="checkbox" '+attrName+'="'+key+'" value="'+label+'" '+(chosen.includes(label)?'checked':'')+' onchange="glUpdateReqCount(this)"><span>'+label+'</span></label>').join('')+'</div></div></div>'};return '<div class="gl-req-separated-section rc-wide"><div class="gl-req-sep-header"><span>Required Fields Configuration</span><small>Tap each category below to select required fields</small></div>'+buildGroup('Sales required fields','salesRequiredFields')+buildGroup('Purchase required fields','purchaseRequiredFields')+buildGroup(thirdLabel||'Old jewellery required fields','oldJewelRequiredFields')+'</div>'}
function glProductPage(){
  const allRows=glProductRows(),x=allRows.find(p=>p.id===rcProductEdit),groups=glGroupRows().filter(g=>(g.status||'Active')==='Active'),groupNames=[...new Set([...groups.map(g=>g.name),...allRows.map(p=>p.group).filter(Boolean),x?.group].filter(Boolean))],selectedGroup=x?.group||'';
  const stockMap=glLiveTagStockMap();
  const q=glProdFilter.prodSearch.trim().toLowerCase();
  const rows=allRows.filter(p=>{
    if(q&&![p.productCode,p.name,p.printName,p.tagPrintName,p.group,p.subGroup,p.category,p.hsn].join(' ').toLowerCase().includes(q))return false;
    if(glProdFilter.prodGroup&&p.group!==glProdFilter.prodGroup)return false;
    if(glProdFilter.prodMetal&&(p.metalType||'Gold')!==glProdFilter.prodMetal)return false;
    if(glProdFilter.prodType&&(p.productType||'GRAM_BASED')!==glProdFilter.prodType)return false;
    if(glProdFilter.prodOnlySpecial&&!p.isSpecial)return false;
    if(!glProdFilter.prodShowDisabled&&(p.status||'Active')==='Disabled')return false;
    return true;
  });
  const chk=(k,def=false)=>((x?.[k]!==undefined?x[k]:def)?'checked':'');
  const chkAny=(keys,def=false)=>{for(const k of keys){if(x?.[k]!==undefined)return x[k]?'checked':'';}return def?'checked':'';};
  const syncPair=(otherName)=>` onchange="if(this.form?.elements.${otherName})this.form.elements.${otherName}.checked=this.checked;"`;
  const advSettings='<details class="rc-wide" style="border:1px solid var(--line,#ddd);border-radius:10px;padding:10px 12px;background:var(--surface,#faf8f3)"><summary style="cursor:pointer;font-weight:700;font-size:13px">⚙ Advanced Jewellery, Less Config, Sales/Print Hide Flags, Valuation, Tax &amp; E-Commerce Settings</summary>'
    +'<div style="display:grid;gap:12px;margin-top:10px">'
    +'<div><div style="font-size:12px;font-weight:700;margin-bottom:6px;color:var(--muted,#666)">Product Behaviour Switches</div><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:6px">'
    +'<label class="rc-check"><input name="isSpecial" type="checkbox" '+chk('isSpecial')+'> Special product</label>'
    +'<label class="rc-check"><input name="stockReflectDashboard" type="checkbox" '+chk('stockReflectDashboard',true)+'> Stock reflect in dashboard</label>'
    +'<label class="rc-check"><input name="isRateDisplaySaleBill" type="checkbox" '+chk('isRateDisplaySaleBill',true)+'> Rate display on sale bill</label>'
    +'<label class="rc-check"><input name="isNonTagItem" type="checkbox" '+chk('isNonTagItem')+'> Non-tag item</label>'
    +'<label class="rc-check"><input name="isAllowPartialSales" type="checkbox" '+chkAny(['isAllowPartialSales','isPartialSaleProduct'])+syncPair('isPartialSaleProduct')+'> Allow partial sales</label>'
    +'<label class="rc-check"><input name="isPartialSaleProduct" type="checkbox" '+chkAny(['isPartialSaleProduct','isAllowPartialSales'])+syncPair('isAllowPartialSales')+'> Partial sale product</label>'
    +'<label class="rc-check"><input name="isAllowZeroValue" type="checkbox" '+chk('isAllowZeroValue')+'> Allow zero value</label>'
    +'<label class="rc-check"><input name="isRepairProduct" type="checkbox" '+chk('isRepairProduct')+'> Repair product</label>'
    +'<label class="rc-check"><input name="isHideWeightPrint" type="checkbox" '+chkAny(['isHideWeightPrint','printHideWeight'])+syncPair('printHideWeight')+'> Hide weight in print</label>'
    +'<label class="rc-check"><input name="isHideMcPrint" type="checkbox" '+chkAny(['isHideMcPrint','printHideMc'])+syncPair('printHideMc')+'> Hide MC in print</label>'
    +'<label class="rc-check"><input name="isDiamondPcsCalc" type="checkbox" '+chk('isDiamondPcsCalc')+'> Diamond pcs in diamond calc</label>'
    +'<label class="rc-check"><input name="trackInventory" type="checkbox" '+chk('trackInventory',true)+'> Track inventory for item</label>'
    +'</div></div>'
    +'<div class="rc-grid">'
    +'<label>Sales max less type<select name="salesMaxLessType">'+glOption([['percent','Percentage (%)'],['grams','Weight (g)']],x?.salesMaxLessType||'percent')+'</select></label>'
    +'<label>Sales max less<input name="salesMaxLess" type="number" min="0" step=".01" value="'+(x?.salesMaxLess??0)+'"></label>'
    +'<label>Purchase max less type<select name="purchaseMaxLessType">'+glOption([['percent','Percentage (%)'],['grams','Weight (g)']],x?.purchaseMaxLessType||'percent')+'</select></label>'
    +'<label>Purchase max less<input name="purchaseMaxLess" type="number" min="0" step=".01" value="'+(x?.purchaseMaxLess??0)+'"></label>'
    +'<label>Old jewel min less type<select name="oldMinLessType">'+glOption([['percent','Percentage (%)'],['grams','Weight (g)']],x?.oldMinLessType||'percent')+'</select></label>'
    +'<label>Old jewel min less<input name="oldMinLess" type="number" min="0" step=".01" value="'+(x?.oldMinLess??0)+'"></label>'
    +'<label>Old jewel max less type<select name="oldMaxLessType">'+glOption([['percent','Percentage (%)'],['grams','Weight (g)']],x?.oldMaxLessType||'percent')+'</select></label>'
    +'<label>Old jewel max less<input name="oldMaxLess" type="number" min="0" step=".01" value="'+(x?.oldMaxLess??0)+'"></label>'
    +'<label>Closing stock valuation<select name="closingValuation">'+glOption([['FIFO','FIFO (Last Purchase Cost)'],['LIFO','LIFO (First Purchase Cost)'],['STANDARD','STANDARD (Average Cost)']],x?.closingValuation||'FIFO')+'</select></label>'
    +'<label>MC sale rate · ₹<input name="mcSaleRate" type="number" min="0" step=".01" value="'+(x?.mcSaleRate??'')+'"></label>'
    +'<label>MC purchase rate · ₹<input name="mcPurchaseRate" type="number" min="0" step=".01" value="'+(x?.mcPurchaseRate??'')+'"></label>'
    +'<label>Min rate · ₹<input name="minRate" type="number" min="0" step=".01" value="'+(x?.minRate??'')+'"></label>'
    +'<label>Min touch · %<input name="minTouch" type="number" min="0" max="100" step=".01" value="'+(x?.minTouch??'')+'"></label>'
    +'<label>Min MC amount · ₹<input name="minMcAmount" type="number" min="0" step=".01" value="'+(x?.minMcAmount??'')+'"></label>'
    +'<label>Min MC rate · ₹/g<input name="minMcRate" type="number" min="0" step=".01" value="'+(x?.minMcRate??'')+'"></label>'
    +'<label>Rate add amount · ₹<input name="rateAddAmount" type="number" step=".01" value="'+(x?.rateAddAmount??'')+'"></label>'
    +'<label>Rate add %<input name="rateAddPercent" type="number" step=".01" value="'+(x?.rateAddPercent??'')+'"></label>'
    +'<label>Section<input name="section" value="'+esc(x?.section||'')+'" placeholder="e.g. Bridal, Daily"></label>'
    +'<label>GST %<select name="gstRate">'+glOption([['3','3% (1.5% + 1.5%)'],['0','0% (Exempt)'],['0.25','0.25%'],['1.5','1.5%'],['5','5%'],['12','12%'],['18','18%'],['28','28%']],String(x?.gstRate??'3'))+'</select></label>'
    +'<label>Reference<input name="reference" value="'+esc(x?.reference||'')+'"></label>'
    +'<label>Occasion (E-Com)<input name="occasion" value="'+esc(x?.occasion||'')+'" placeholder="Wedding, Casual"></label>'
    +'<label>Metal color (E-Com)<input name="metalColor" value="'+esc(x?.metalColor||'')+'" placeholder="Yellow, Rose, White"></label>'
    +'<label>Design (E-Com)<input name="design" value="'+esc(x?.design||'')+'" placeholder="Antique, Casting"></label>'
    +'<label>Gender (E-Com)<select name="gender">'+glOption([['','Any'],['Women','Women'],['Men','Men'],['Kids','Kids'],['Unisex','Unisex']],x?.gender||'')+'</select></label>'
    +'</div>'
    +'<div><div style="font-size:12px;font-weight:700;margin-bottom:6px;color:var(--muted,#666)">Sales Screen Hide Flags</div><div style="display:flex;flex-wrap:wrap;gap:10px">'
    +'<label class="rc-check"><input name="salesHideWeight" type="checkbox" '+chk('salesHideWeight')+'> Hide Weight</label>'
    +'<label class="rc-check"><input name="salesHideMc" type="checkbox" '+chk('salesHideMc')+'> Hide MC</label>'
    +'<label class="rc-check"><input name="salesHideWastage" type="checkbox" '+chk('salesHideWastage')+'> Hide Wastage</label>'
    +'<label class="rc-check"><input name="salesHideOtherCharges" type="checkbox" '+chk('salesHideOtherCharges')+'> Hide Other Charges</label>'
    +'<label class="rc-check"><input name="salesHideVa" type="checkbox" '+chk('salesHideVa')+'> Hide Value Added</label>'
    +'</div></div>'
    +'<div><div style="font-size:12px;font-weight:700;margin-bottom:6px;color:var(--muted,#666)">Bill / Tag Print Hide Flags</div><div style="display:flex;flex-wrap:wrap;gap:10px">'
    +'<label class="rc-check"><input name="printHideWeight" type="checkbox" '+chkAny(['printHideWeight','isHideWeightPrint'])+syncPair('isHideWeightPrint')+'> Hide Print Weight</label>'
    +'<label class="rc-check"><input name="printHideMc" type="checkbox" '+chkAny(['printHideMc','isHideMcPrint'])+syncPair('isHideMcPrint')+'> Hide Print MC</label>'
    +'<label class="rc-check"><input name="printHideWastage" type="checkbox" '+chk('printHideWastage')+'> Hide Print Wastage</label>'
    +'<label class="rc-check"><input name="printHideOtherCharges" type="checkbox" '+chk('printHideOtherCharges')+'> Hide Print Other Charges</label>'
    +'<label class="rc-check"><input name="printHideVa" type="checkbox" '+chk('printHideVa')+'> Hide Print Value Added</label>'
    +'</div><div style="margin-top:8px;padding:7px 10px;border-radius:8px;border:1px dashed #b88728;background:#fffcf5;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap"><span style="font-size:11.5px;color:#5c4d35">These flags automatically hide fields per product when <b>Respect Product Print-Hide Flags</b> is ON in Tag &amp; Bill Format Designer.</span><button type="button" onclick="window.glOpenPrintFormatDesigner&&glOpenPrintFormatDesigner(\'tag\')" style="min-height:28px;padding:4px 10px;font-size:11.5px;font-weight:750">🎨 Open Print &amp; Label Format Designer →</button></div></div>'
    +'</div></details>';
  return '<section class="panel"><div class="rc-section-title"><div><h2>'+(x?'Edit product':'Product master')+'</h2><p class="muted">Product details, metal rates, stock and charge defaults carry into tags, Retail bills and quotations.</p></div><div style="display:flex;gap:6px;align-items:center"><span>'+allRows.length+' products</span><button type="button" onclick="go(\'Cost Structure\')">Cost Structure</button></div></div><form class="rc-grid rc-master-form" onsubmit="glSaveProduct(event)"><input type="hidden" name="id" value="'+esc(x?.id||'')+'"><label>Item type<select name="itemKind">'+glOption([['Product','Product'],['Service','Service']],x?.itemKind||'Product')+'</select></label><label>Product code / SKU<input name="productCode" maxlength="40" value="'+esc(x?.productCode||'')+'" placeholder="Optional unique code"></label><label>Product group *<select name="group" required onchange="glProductGroupChanged(this)"><option value="">Select group</option>'+groupNames.map(g=>'<option '+(g===selectedGroup?'selected':'')+'>'+esc(g)+'</option>').join('')+'</select></label><label>Sub-group / brand<input name="subGroup" value="'+esc(x?.subGroup||'')+'" placeholder="Optional sub-group"></label><label>Category<input name="category" value="'+esc(x?.category||'')+'" placeholder="Ring, chain, bangle"></label><label>Product name *<input name="name" required maxlength="100" value="'+esc(x?.name||'')+'"></label><label>Bill print name<input name="printName" value="'+esc(x?.printName||'')+'"></label><label>Tag print name<input name="tagPrintName" value="'+esc(x?.tagPrintName||'')+'" placeholder="Short label for tag"></label><label>Default qty<input name="defaultQty" type="number" min="1" step="1" value="'+(x?.defaultQty??1)+'"></label><label>Metal / ornament *<select name="metalType">'+glOption([['Gold','Gold'],['Silver','Silver'],['Diamond','Diamond'],['Platinum','Platinum'],['Alloy','Alloy'],['Stone','Stone'],['Gift Item','Gift Item'],['Other','Other']],x?.metalType||groups.find(g=>g.name===selectedGroup)?.metalType||'Gold')+'</select></label><label>Product type<select name="productType">'+glOption([['GRAM_BASED','Gram based'],['ITEM_BASED','Item based']],x?.productType||'GRAM_BASED')+'</select></label><label>Base unit<select name="unit">'+glOption([['piece','Piece'],['gram','Gram'],['pair','Pair'],['set','Set']],x?.unit||'piece')+'</select></label><label>Purity · %<input name="purity" type="number" min="1" max="100" step=".01" value="'+(x?.purity??92)+'"></label><label>Rate source<select name="rateType">'+glOption([['metal-default','Use metal rate'],['silver-board','Silver board rate'],['silver-pure','Silver pure rate'],['manual','Manual product rate']],x?.rateType||'metal-default')+'</select></label><label>Manual rate · ₹/g<input name="manualRate" type="number" min="0" step=".01" value="'+(x?.manualRate??'')+'"></label><label>Default weight · g<input name="defaultWeight" type="number" min="0" step=".001" value="'+(x?.defaultWeight??'')+'"></label><label>HSN / SAC<input name="hsn" value="'+esc(x?.hsn||groups.find(g=>g.name===selectedGroup)?.hsn||'')+'"></label><label>Product size<input name="size" value="'+esc(x?.size||groups.find(g=>g.name===selectedGroup)?.size||groups.find(g=>g.name===selectedGroup)?.productSize||'')+'"></label><label>HUID default<input name="huid" value="'+esc(x?.huid||'')+'"></label><label>Default counter<input name="defaultCounter" value="'+esc(x?.defaultCounter||'')+'" placeholder="e.g. Gold Counter 1"></label><label>Default tray<input name="defaultTray" value="'+esc(x?.defaultTray||'')+'" placeholder="e.g. Tray A1"></label><label>Tag prefix / series<input name="tagPrefix" value="'+esc(x?.tagPrefix||'')+'"></label><label>Next tag number<input name="tagNextNumber" type="number" min="0" step="1" value="'+(x?.tagNextNumber??'')+'"></label><label>Status<select name="status">'+glOption([['Active','Active'],['Disabled','Disabled']],x?.status||'Active')+'</select></label><label>Wastage minimum<input name="minWastage" type="number" min="0" step=".01" value="'+(x?.minWastage??x?.wastage??0)+'"></label><label>Wastage maximum<input name="maxWastage" type="number" min="0" step=".01" value="'+(x?.maxWastage??x?.wastage??0)+'"></label><label>Wastage type<select name="wastageMode">'+glOption([['percent','Percentage (%)'],['grams','Weight (g)']],x?.wastageMode||'percent')+'</select></label><label>Default wastage<input name="wastage" type="number" min="0" step=".001" value="'+(x?.wastage||0)+'"></label><label>Making charge type<select name="makingMode">'+glOption([['fixed','Fixed amount'],['piece','Per piece'],['gram','Per gram'],['percent','Percentage'],['percent-gram','Percentage per gram']],x?.makingMode||'piece')+'</select></label><label>Making charge value<input name="makingRate" type="number" min="0" step=".01" value="'+(x?.makingRate||0)+'"></label><label>Stone type<select name="stoneType">'+glOption([['none','None'],['diamond','Diamond'],['stone','Stone'],['other','Other']],x?.stoneType||'none')+'</select></label><label>Stone / diamond pieces<input name="stonePieces" type="number" min="0" step="1" value="'+(x?.stonePieces||0)+'"></label><label>Stone / diamond carats<input name="stoneCarat" type="number" min="0" step=".001" value="'+(x?.stoneCarat||0)+'"></label><label>Stone / certificate charge · ₹<input name="stoneCharge" type="number" min="0" step=".01" value="'+(x?.stoneCharge||0)+'"></label><label>Ornament purity / touch<input name="ornamentPurity" type="number" min="0" max="100" step=".01" value="'+(x?.ornamentPurity??'')+'"></label><label>Opening stock · pieces<input name="openingPieces" type="number" min="0" step="1" value="'+(x?.openingPieces||0)+'"></label><label>Opening gross · g<input name="openingGross" type="number" min="0" step=".001" value="'+(x?.openingGross||0)+'"></label><label>Opening net · g<input name="openingNet" type="number" min="0" step=".001" value="'+(x?.openingNet||0)+'"></label>'+glRenderReqDropdowns('data-gl-required',x,'Old jewellery required fields')+advSettings+'<label class="rc-check"><input name="huidMandatory" type="checkbox" '+(x?.huidMandatory?'checked':'')+'> HUID mandatory</label><label class="rc-check"><input name="isEcommerce" type="checkbox" '+(x?.isEcommerce?'checked':'')+'> Available for e-commerce</label><label class="rc-wide">Description / remarks<input name="description" value="'+esc(x?.description||'')+'"></label><div class="rc-actions rc-wide"><button class="primary">'+(x?'Update product':'Save product')+'</button><button type="button" onclick="rcProductEdit=\'\';render()">Clear</button></div></form></section>'
    +'<section class="panel"><div class="rc-section-title" style="flex-wrap:wrap;gap:8px"><h2>Product list · '+rows.length+(rows.length!==allRows.length?' of '+allRows.length:'')+'</h2><div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" onclick="glExportProductsCsv()">Export CSV</button></div></div>'
    +'<div class="filters" style="margin-bottom:10px"><div class="field"><label>Search</label><input type="search" placeholder="Code, product, HSN..." value="'+esc(glProdFilter.prodSearch)+'" oninput="glProdFilter.prodSearch=this.value;render()"></div><div class="field"><label>Group</label><select onchange="glProdFilter.prodGroup=this.value;render()"><option value="">All Groups</option>'+groupNames.map(g=>'<option '+(g===glProdFilter.prodGroup?'selected':'')+'>'+esc(g)+'</option>').join('')+'</select></div><div class="field"><label>Metal</label><select onchange="glProdFilter.prodMetal=this.value;render()">'+glOption([['','All Metals'],['Gold','Gold'],['Silver','Silver'],['Diamond','Diamond'],['Platinum','Platinum'],['Other','Other']],glProdFilter.prodMetal)+'</select></div><div class="field"><label>Type</label><select onchange="glProdFilter.prodType=this.value;render()">'+glOption([['','All Types'],['GRAM_BASED','Gram based'],['ITEM_BASED','Item based']],glProdFilter.prodType)+'</select></div><label style="display:inline-flex;align-items:center;gap:5px;font-size:12px"><input type="checkbox" '+(glProdFilter.prodOnlySpecial?'checked':'')+' onchange="glProdFilter.prodOnlySpecial=this.checked;render()"> Only Special</label><label style="display:inline-flex;align-items:center;gap:5px;font-size:12px"><input type="checkbox" '+(glProdFilter.prodShowDisabled?'checked':'')+' onchange="glProdFilter.prodShowDisabled=this.checked;render()"> Show Disabled</label><button type="button" onclick="glProdFilter.prodSearch=glProdFilter.prodGroup=glProdFilter.prodMetal=glProdFilter.prodType=\'\';glProdFilter.prodOnlySpecial=glProdFilter.prodShowDisabled=false;render()">Reset</button></div>'
    +(rows.length?table(['Code','Group','Product','Metal','Valuation','Purity','Wastage','Making','Opening Net g','Live Tag Stock','Tag Next','Status','Actions'],rows.map(p=>{
      const st=stockMap.get(String(p.id||'').toLowerCase())||stockMap.get(String(p.name||'').toLowerCase())||{tags:0,pcs:0,net:0};
      return [esc(p.productCode||'—'),esc(p.group||'—'),'<b>'+esc(p.name)+'</b>'+(p.isSpecial?' <span class="pill" style="font-size:10px">★</span>':'')+(p.subGroup?'<br><small class="muted">'+esc(p.subGroup)+'</small>':''),esc(p.metalType||'Gold'),esc(p.closingValuation||'FIFO'),n(p.purity)+'%',(p.wastageMode==='grams'?'g ':'% ')+n(p.wastage),esc(p.makingMode||'piece')+' · '+rateMoney(p.makingRate),fmt(p.openingNet)+' g',st.tags>0?('<b>'+st.pcs+' pcs · '+fmt(st.net)+' g</b><br><small class="muted">'+st.tags+' tag(s)</small>'):'<span class="muted">0 tags</span>',esc(p.tagNextNumber||p.tagPrefix||'—'),esc(p.status||'Active'),'<span style="white-space:nowrap"><button type="button" class="primary" onclick="glViewProduct(\''+esc(p.id)+'\')">View</button> <button type="button" onclick="rcEditProduct(\''+esc(p.id)+'\')">Edit</button> <button type="button" class="rb-delete-btn" onclick="glDeleteMasterDoc(\'retail-product\',\''+esc(p.id)+'\',\'Product\')">×</button></span>'];
    })):'<p class="muted">No matching products. Add a Product Group, then save your first item.</p>')+'</section>';
}
window.rcProductsView=function(){
  if(glViewKind==='Product'&&glViewId)return '<div class="gl-product-page">'+glProductTabs()+glProductDetailView()+'</div>';
  if(glViewKind==='Group'&&glViewId)return '<div class="gl-product-page">'+glProductTabs()+glGroupDetailView()+'</div>';
  if(glViewKind==='Model'&&glViewId)return '<div class="gl-product-page">'+glProductTabs()+glModelDetailView()+'</div>';
  return '<div class="gl-product-page">'+glProductTabs()+(glProductStep==='Group'?glGroupPage():glProductStep==='Model'?glModelPage():glProductPage())+'</div>';
};
window.glSaveProduct=async function(e){
  e.preventDefault();
  const f=e.target,d=Object.fromEntries(new FormData(f)),name=String(d.name||'').trim(),group=String(d.group||'').trim(),purity=n(d.purity),allProds=glProductRows(),old=allProds.find(p=>p.id===d.id);
  if(!group||!name)return say('Select a product group and enter the product name.');
  if(purity<1||purity>100)return say('Enter product purity from 1 to 100%.');
  if(allProds.some(p=>p.id!==d.id&&String(p.name||'').trim().toLowerCase()===name.toLowerCase()))return say('A product with this name already exists.');
  if(d.productCode&&allProds.some(p=>p.id!==d.id&&String(p.productCode||'').trim().toLowerCase()===d.productCode.trim().toLowerCase()))return say('That product code is already in use.');
  if(d.id&&!(await glModalConfirm('Save changes to this product?')))return;
  const required=key=>[...f.querySelectorAll('[data-gl-required="'+key+'"]:checked')].map(el=>el.value),bool=k=>!!f.elements[k]?.checked,pickSync=(a,b)=>{const va=bool(a),vb=bool(b);if(va===vb)return va;const was=!!(old?.[a]??old?.[b]);return va!==was?va:vb;},allowPartial=pickSync('isAllowPartialSales','isPartialSaleProduct'),hideWtPrint=pickSync('isHideWeightPrint','printHideWeight'),hideMcPrint=pickSync('isHideMcPrint','printHideMc'),now=new Date().toISOString();
  const p={...(old||{}),id:d.id||crypto.randomUUID(),kind:'retail-product',accountType:'customer',itemKind:d.itemKind||'Product',productCode:String(d.productCode||'').trim(),group,subGroup:String(d.subGroup||'').trim(),category:String(d.category||'').trim(),name,printName:String(d.printName||'').trim(),tagPrintName:String(d.tagPrintName||'').trim(),defaultQty:Math.max(1,n(d.defaultQty)||1),metalType:d.metalType||'Gold',productType:d.productType||'GRAM_BASED',unit:d.unit||'piece',purity,rateType:d.rateType||'metal-default',manualRate:n(d.manualRate),defaultWeight:n(d.defaultWeight),hsn:String(d.hsn||'').trim(),size:String(d.size||'').trim(),huid:String(d.huid||'').trim(),defaultCounter:String(d.defaultCounter||'').trim(),defaultTray:String(d.defaultTray||'').trim(),tagPrefix:String(d.tagPrefix||'').trim(),tagNextNumber:n(d.tagNextNumber),status:d.status||'Active',minWastage:n(d.minWastage),maxWastage:n(d.maxWastage),wastage:n(d.wastage),wastageMode:d.wastageMode==='grams'?'grams':'percent',makingRate:n(d.makingRate),makingMode:d.makingMode||'piece',stoneType:d.stoneType||'none',stonePieces:n(d.stonePieces),stoneCarat:n(d.stoneCarat),stoneCharge:n(d.stoneCharge),ornamentPurity:n(d.ornamentPurity),openingPieces:n(d.openingPieces),openingGross:n(d.openingGross),openingNet:n(d.openingNet),salesRequiredFields:required('salesRequiredFields'),purchaseRequiredFields:required('purchaseRequiredFields'),oldJewelRequiredFields:required('oldJewelRequiredFields'),huidMandatory:bool('huidMandatory'),isEcommerce:bool('isEcommerce'),isSpecial:bool('isSpecial'),stockReflectDashboard:bool('stockReflectDashboard'),isRateDisplaySaleBill:bool('isRateDisplaySaleBill'),isNonTagItem:bool('isNonTagItem'),isAllowPartialSales:allowPartial,isPartialSaleProduct:allowPartial,isAllowZeroValue:bool('isAllowZeroValue'),isRepairProduct:bool('isRepairProduct'),isHideWeightPrint:hideWtPrint,isHideMcPrint:hideMcPrint,isDiamondPcsCalc:bool('isDiamondPcsCalc'),trackInventory:bool('trackInventory'),salesMaxLessType:d.salesMaxLessType||'percent',salesMaxLess:n(d.salesMaxLess),purchaseMaxLessType:d.purchaseMaxLessType||'percent',purchaseMaxLess:n(d.purchaseMaxLess),oldMinLessType:d.oldMinLessType||'percent',oldMinLess:n(d.oldMinLess),oldMaxLessType:d.oldMaxLessType||'percent',oldMaxLess:n(d.oldMaxLess),closingValuation:d.closingValuation||'FIFO',mcSaleRate:n(d.mcSaleRate),mcPurchaseRate:n(d.mcPurchaseRate),minRate:n(d.minRate),minTouch:n(d.minTouch),minMcAmount:n(d.minMcAmount),minMcRate:n(d.minMcRate),rateAddAmount:n(d.rateAddAmount),rateAddPercent:n(d.rateAddPercent),section:String(d.section||'').trim(),gstRate:n(d.gstRate??3),reference:String(d.reference||'').trim(),occasion:String(d.occasion||'').trim(),metalColor:String(d.metalColor||'').trim(),design:String(d.design||'').trim(),gender:String(d.gender||'').trim(),salesHideWeight:bool('salesHideWeight'),salesHideMc:bool('salesHideMc'),salesHideWastage:bool('salesHideWastage'),salesHideOtherCharges:bool('salesHideOtherCharges'),salesHideVa:bool('salesHideVa'),printHideWeight:hideWtPrint,printHideMc:hideMcPrint,printHideWastage:bool('printHideWastage'),printHideOtherCharges:bool('printHideOtherCharges'),printHideVa:bool('printHideVa'),description:String(d.description||'').trim(),createdAt:old?.createdAt||now,updatedAt:now};
  p.activityHistory=[glBuildActivityEntry(old,p,'product',name,[
    ['name','Product Name'],['group','Group'],['metalType','Metal'],['purity','Purity %'],
    ['wastage','Wastage'],['makingRate','Making Rate'],['openingNet','Opening Net g'],
    ['huidMandatory','HUID Mandatory'],['isAllowZeroValue','Allow Zero Value'],['isRepairProduct','Repair Product'],
    ['isRateDisplaySaleBill','Rate Display Bill'],['isHideWeightPrint','Hide Weight Print'],['isHideMcPrint','Hide MC Print'],
    ['printHideWastage','Hide Wastage Print'],['printHideOtherCharges','Hide Other Print'],['printHideVa','Hide VA Print'],
    ['salesHideWeight','Sales Hide Weight'],['salesHideMc','Sales Hide MC'],
    ['stockReflectDashboard','Dashboard Stock'],['trackInventory','Track Inventory'],
    ['minRate','Min Rate'],['rateAddAmount','Rate Add Amt'],['rateAddPercent','Rate Add %'],['gstRate','GST %'],['status','Status']
  ]),...(Array.isArray(old?.activityHistory)?old.activityHistory.slice(0,49):[])];
  if(old&&old.name!==name){
    const oldLow=String(old.name||'').trim().toLowerCase();
    (db.retailDocuments||[]).forEach(doc=>{
      if(!doc)return;
      if(doc.kind==='retail-model'&&(doc.productId===p.id||String(doc.productName||'').trim().toLowerCase()===oldLow)){doc.productName=name;doc.updatedAt=now;}
      if(doc.kind==='retail-tagging'&&(doc.productId===p.id||String(doc.product||'').trim().toLowerCase()===oldLow)){doc.product=name;doc.updatedAt=now;}
      if(doc.kind==='retail-cost-structure'&&(doc.productId===p.id||String(doc.product||'').trim().toLowerCase()===oldLow||String(doc.productName||'').trim().toLowerCase()===oldLow)){doc.product=name;doc.productName=name;doc.updatedAt=now;}
    });
  }
  rcProductEdit='';glSaveDoc('retail-product',p,'Retail product');
};
function glModelPage(){
  const allRows=glModelRows(),x=allRows.find(m=>m.id===glModelEdit),products=glProductRows(),groups=[...new Set([...glGroupRows().map(g=>g.name),...products.map(p=>p.group)].filter(Boolean))];
  const selModelGrp=String(x?.group||'').trim();
  const modelProducts=selModelGrp?products.filter(p=>String(p.group||'').trim().toLowerCase()===selModelGrp.toLowerCase()||p.id===x?.productId):products;
  const q=glProdFilter.modelSearch.trim().toLowerCase();
  const rows=allRows.filter(m=>{
    if(q&&![m.name,m.printName,m.code,m.group,m.productName].join(' ').toLowerCase().includes(q))return false;
    if(glProdFilter.modelGroup&&m.group!==glProdFilter.modelGroup)return false;
    if(glProdFilter.modelStatus&&(m.status||'Active')!==glProdFilter.modelStatus)return false;
    if(!glProdFilter.modelShowDisabled&&(m.status||'Active')==='Disabled')return false;
    return true;
  });
  return '<section class="panel"><div class="rc-section-title"><div><h2>'+(x?'Edit model':'Create model')+'</h2><p class="muted">Models connect to a Product and carry standard print, purity, wastage, making charge and tag defaults.</p></div><span>'+allRows.length+' models</span></div><form class="rc-grid rc-master-form" onsubmit="glSaveModel(event)"><input type="hidden" name="id" value="'+esc(x?.id||'')+'"><label>Product group *<select name="group" required onchange="glModelGroupChanged(this)"><option value="">Select group</option>'+groups.map(g=>'<option '+(g===(x?.group||'')?'selected':'')+'>'+esc(g)+'</option>').join('')+'</select></label><label>Product *<select name="productId" required onchange="glModelProductChanged(this)"><option value="">Select product</option>'+modelProducts.map(p=>'<option value="'+esc(p.id)+'" '+(p.id===x?.productId?'selected':'')+'>'+esc(p.name)+' · '+esc(p.metalType||'Gold')+'</option>').join('')+'</select></label><label>Model name *<input name="name" required maxlength="100" value="'+esc(x?.name||'')+'"></label><label>Model print name<input name="printName" value="'+esc(x?.printName||'')+'"></label><label>Model code<input name="code" maxlength="30" value="'+esc(x?.code||'')+'"></label><label>Metal<select name="metalType">'+glOption([['Gold','Gold'],['Silver','Silver'],['Diamond','Diamond'],['Platinum','Platinum'],['Alloy','Alloy'],['Stone','Stone'],['Gift Item','Gift Item'],['Other','Other']],x?.metalType||'Gold')+'</select></label><label>Ornament purity · %<input name="purity" type="number" min="1" max="100" step=".01" value="'+(x?.purity??92)+'"></label><label>Default weight · g<input name="defaultWeight" type="number" min="0" step=".001" value="'+(x?.defaultWeight??'')+'"></label><label>Minimum wastage<input name="minWastage" type="number" min="0" step=".01" value="'+(x?.minWastage??0)+'"></label><label>Minimum wastage type<select name="minWastageType">'+glOption([['percent','Percentage (%)'],['grams','Weight (g)']],x?.minWastageType||'percent')+'</select></label><label>Maximum wastage<input name="maxWastage" type="number" min="0" step=".01" value="'+(x?.maxWastage??0)+'"></label><label>Maximum wastage type<select name="maxWastageType">'+glOption([['percent','Percentage (%)'],['grams','Weight (g)']],x?.maxWastageType||'percent')+'</select></label><label>Default MC type<select name="makingMode">'+glOption([['piece','Per piece'],['gram','Per gram'],['fixed','Fixed amount'],['percent','Percentage']],x?.makingMode||'piece')+'</select></label><label>Default MC value<input name="makingRate" type="number" min="0" step=".01" value="'+(x?.makingRate??0)+'"></label><label>Tag prefix<input name="tagPrefix" value="'+esc(x?.tagPrefix||'')+'"></label><label>Tag next number<input name="tagNextNumber" type="number" min="0" step="1" value="'+(x?.tagNextNumber??'')+'"></label><label>Status<select name="status">'+glOption([['Active','Active'],['Disabled','Disabled']],x?.status||'Active')+'</select></label><label class="rc-check"><input name="isShownInPrint" type="checkbox" '+(x?.isShownInPrint!==false?'checked':'')+'> Show model in print</label><label class="rc-wide">Remarks<input name="remarks" value="'+esc(x?.remarks||'')+'" placeholder="Optional model notes"></label>'+glRenderReqDropdowns('data-gl-model-required',x,'Old jewellery required fields')+'<div class="rc-actions rc-wide"><button class="primary">'+(x?'Update model':'Save model')+'</button><button type="button" onclick="glModelEdit=\'\';render()">Clear</button></div></form></section>'
    +'<section class="panel"><div class="rc-section-title" style="flex-wrap:wrap;gap:8px"><h2>Model list · '+rows.length+(rows.length!==allRows.length?' of '+allRows.length:'')+'</h2><div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" onclick="glExportModelsCsv()">Export CSV</button></div></div>'
    +'<div class="filters" style="margin-bottom:10px"><div class="field"><label>Search</label><input type="search" placeholder="Model, code, product..." value="'+esc(glProdFilter.modelSearch)+'" oninput="glProdFilter.modelSearch=this.value;render()"></div><div class="field"><label>Group</label><select onchange="glProdFilter.modelGroup=this.value;render()"><option value="">All Groups</option>'+groups.map(g=>'<option '+(g===glProdFilter.modelGroup?'selected':'')+'>'+esc(g)+'</option>').join('')+'</select></div><div class="field"><label>Status</label><select onchange="glProdFilter.modelStatus=this.value;render()">'+glOption([['','All Status'],['Active','Active'],['Disabled','Disabled']],glProdFilter.modelStatus)+'</select></div><label style="display:inline-flex;align-items:center;gap:5px;font-size:12px"><input type="checkbox" '+(glProdFilter.modelShowDisabled?'checked':'')+' onchange="glProdFilter.modelShowDisabled=this.checked;render()"> Show Disabled</label><button type="button" onclick="glProdFilter.modelSearch=glProdFilter.modelGroup=glProdFilter.modelStatus=\'\';glProdFilter.modelShowDisabled=false;render()">Reset</button></div>'
    +(rows.length?table(['Group','Product','Model','Print Name','Code','Metal','Purity','Wastage','MC','Tag next','Status','Actions'],rows.map(m=>[esc(m.group||'—'),esc(products.find(p=>p.id===m.productId)?.name||m.productName||'—'),'<b>'+esc(m.name)+'</b>',esc(m.printName||'—'),esc(m.code||'—'),esc(m.metalType||'Gold'),n(m.purity)+'%',n(m.minWastage)+'–'+n(m.maxWastage)+(m.maxWastageType==='grams'?' g':'%'),n(m.makingRate)?rateMoney(m.makingRate):'—',esc(m.tagNextNumber||m.tagPrefix||'—'),esc(m.status||'Active'),'<span style="white-space:nowrap"><button type="button" class="primary" onclick="glViewModel(\''+esc(m.id)+'\')">View</button> <button type="button" onclick="glEditModel(\''+esc(m.id)+'\')">Edit</button> <button type="button" class="rb-delete-btn" onclick="glDeleteMasterDoc(\'retail-model\',\''+esc(m.id)+'\',\'Model\')">×</button></span>'])):'<p class="muted">Create a Product first, then add its models here.</p>')+'</section>';
}
window.glModelGroupChanged=function(sel){
  const f=sel?.form;if(!f||!f.elements.productId)return;
  const gLow=String(sel.value||'').trim().toLowerCase(),pSel=f.elements.productId,curVal=pSel.value;
  const all=glProductRows(),list=gLow?all.filter(p=>String(p.group||'').trim().toLowerCase()===gLow):all;
  const optsList=list.length?list:all;
  pSel.innerHTML='<option value="">Select product</option>'+optsList.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+' · '+esc(p.metalType||'Gold')+'</option>').join('');
  if(curVal&&optsList.some(p=>p.id===curVal))pSel.value=curVal;
  else pSel.value='';
};
window.glModelProductChanged=function(s){const p=glProductRows().find(x=>x.id===s.value),f=s.form;if(!p)return;f.elements.group.value=p.group||'';f.elements.metalType.value=p.metalType||'Gold';f.elements.purity.value=p.purity||92;f.elements.minWastage.value=p.minWastage??p.wastage??0;f.elements.maxWastage.value=p.maxWastage??p.wastage??0;f.elements.minWastageType.value=p.wastageMode||'percent';f.elements.maxWastageType.value=p.wastageMode||'percent';if(f.elements.makingMode)f.elements.makingMode.value=p.makingMode||'piece';if(f.elements.makingRate)f.elements.makingRate.value=p.makingRate??0;f.elements.tagPrefix.value=p.tagPrefix||'';f.elements.tagNextNumber.value=p.tagNextNumber||''};
window.glEditModel=id=>{glModelEdit=id;glProductStep='Model';sessionStorage.setItem('gl-product-step','Model');glViewKind='';glViewId='';render();window.scrollTo?.({top:0,behavior:'smooth'})};
window.glSaveModel=async function(e){
  e.preventDefault();
  const f=e.target,d=Object.fromEntries(new FormData(f)),name=String(d.name||'').trim(),p=glProductRows().find(x=>x.id===d.productId),allModels=glModelRows(),old=allModels.find(x=>x.id===d.id);
  if(!p||!name)return say('Select a Product and enter a Model name.');
  if(allModels.some(x=>x.id!==d.id&&x.productId===p.id&&String(x.name||'').trim().toLowerCase()===name.toLowerCase()))return say('That model already exists for this product.');
  const code=String(d.code||'').trim();
  if(code&&allModels.some(x=>x.id!==d.id&&String(x.code||'').trim().toLowerCase()===code.toLowerCase()))return say('That model code is already in use.');
  if(d.id&&!(await glModalConfirm('Save changes to this model?')))return;
  const picked=key=>[...f.querySelectorAll('[data-gl-model-required="'+key+'"]:checked')].map(el=>el.value),now=new Date().toISOString(),row={...(old||{}),id:d.id||crypto.randomUUID(),kind:'retail-model',accountType:'customer',group:String(d.group||p.group||'').trim(),productId:p.id,productName:p.name,name,printName:String(d.printName||'').trim(),code,metalType:d.metalType||p.metalType||'Gold',purity:n(d.purity),defaultWeight:n(d.defaultWeight),minWastage:n(d.minWastage),minWastageType:d.minWastageType||'percent',maxWastage:n(d.maxWastage),maxWastageType:d.maxWastageType||'percent',makingMode:d.makingMode||'piece',makingRate:n(d.makingRate),tagPrefix:String(d.tagPrefix||'').trim(),tagNextNumber:n(d.tagNextNumber),isShownInPrint:!!f.elements.isShownInPrint?.checked,status:d.status||'Active',remarks:String(d.remarks||'').trim(),salesRequiredFields:picked('salesRequiredFields'),purchaseRequiredFields:picked('purchaseRequiredFields'),oldJewelRequiredFields:picked('oldJewelRequiredFields'),createdAt:old?.createdAt||now,updatedAt:now};
  row.activityHistory=[glBuildActivityEntry(old,row,'model',name,[['name','Model Name'],['productName','Product'],['metalType','Metal'],['purity','Purity %'],['makingRate','Making Rate'],['isShownInPrint','Show in Print'],['status','Status']]),...(Array.isArray(old?.activityHistory)?old.activityHistory.slice(0,49):[])];
  if(old&&old.name!==name){
    const oldLow=String(old.name||'').trim().toLowerCase();
    (db.retailDocuments||[]).forEach(doc=>{
      if(doc&&doc.kind==='retail-tagging'&&(doc.modelId===row.id||((!doc.productId||doc.productId===p.id)&&String(doc.model||'').trim().toLowerCase()===oldLow))){doc.model=name;doc.updatedAt=now;}
    });
  }
  glModelEdit='';glSaveDoc('retail-model',row,'Retail model');
};
// Remember each product category in Retail tagging; product metal controls the
// matching manual Retail rate (silver board/pure or purity-based gold).
function glRateForProduct(product,purity){
  let base=0;
  if(typeof window.rcRateForMetal==='function'){
    const m=product?.metalType||(String(product?.name||'').toLowerCase().includes('silver')?'Silver':'Gold');
    base=n(window.rcRateForMetal(m,purity||product?.purity,product?.rateType,product?.manualRate));
  }else if(!product){
    base=n(v2RateForPurity(purity));
  }else if(product.rateType==='manual'&&n(product.manualRate)>0){
    base=n(product.manualRate);
  }else if(String(product.metalType||'').toLowerCase()==='silver'){
    base=product.rateType==='silver-pure'?n(db.rates.silver):n(db.rates.silverBoard)||n(db.rates.silver);
  }else{
    base=n(v2RateForPurity(purity||product.purity||92));
  }
  if(product&&base>0){
    const addPct=n(product.rateAddPercent),addAmt=n(product.rateAddAmount),minR=n(product.minRate);
    if(addPct)base=base*(1+addPct/100);
    if(addAmt)base=base+addAmt;
    if(minR>0&&base<minR)base=minR;
  }
  return base;
}
window.glRateForProduct=glRateForProduct;
function glFindProduct(name,id){
  if(name&&typeof name==='object'){id=id||name.productId;name=name.product||name.name;}
  const list=glProductRows();
  return list.find(p=>id&&p.id===id)||list.find(p=>String(p.name||'').trim().toLowerCase()===String(name||'').trim().toLowerCase())||null;
}
window.glFindProductRecord=glFindProduct;
window.glGetProductPrintFlags=function(itemOrTag){
  const item=itemOrTag||{};
  const p=glFindProduct(item,item.productId);
  const mName=String(item.model||'').trim().toLowerCase();
  const m=mName?glModelRows().find(x=>(!p?.id||x.productId===p.id)&&String(x.name||'').trim().toLowerCase()===mName):null;
  return {
    product:p,
    tagPrintName:String(p?.tagPrintName||'').trim(),
    billPrintName:String(p?.printName||'').trim(),
    hideWeight:!!(p?.printHideWeight||p?.isHideWeightPrint),
    hideMc:!!(p?.printHideMc||p?.isHideMcPrint),
    hideWastage:!!(p?.printHideWastage),
    hideOtherCharges:!!(p?.printHideOtherCharges),
    hideVa:!!(p?.printHideVa),
    hideRate:p?(p.isRateDisplaySaleBill===false):false,
    hideModel:m?(m.isShownInPrint===false):false
  };
};
window.glApplyProductSalesHideFlags=function(row,product){
  if(!row)return;
  const p=typeof product==='string'?glFindProduct(product):product;
  const setFlag=(selectors,hidden,titleText)=>{
    selectors.forEach(sel=>{
      row.querySelectorAll(sel).forEach(el=>{
        el.classList.toggle('gl-prod-flag-hidden',!!hidden);
        if(hidden)el.setAttribute('title',titleText);
        else if(el.getAttribute('title')===titleText)el.removeAttribute('title');
      });
    });
  };
  setFlag(['.rb-gross-cell','.rb-less-cell','.rb-net-cell','.rc-q-cell-gross','.rc-q-cell-stone','.rc-q-cell-net','[data-rc="grossWeight"]','[data-rc="lessWeight"]','[data-rc="netWeight"]'],!!p?.salesHideWeight,'Hidden by Product Advanced Sales Hide Weight');
  setFlag(['.rb-making-cell','.rb-making-rate-cell','.rc-q-cell-making','[data-rc="makingMode"]','[data-rc="makingRate"]'],!!p?.salesHideMc,'Hidden by Product Advanced Sales Hide MC');
  setFlag(['.rb-wastage-cell','.rc-q-cell-wastage','[data-rc="wastageMode"]','[data-rc="wastage"]'],!!(p?.salesHideWastage||p?.salesHideVa),'Hidden by Product Advanced Sales Hide Wastage/VA');
  setFlag(['[data-item="otherAmount"]','[data-item="stonePieces"]','[data-item="stoneWeight"]','[data-item="stoneRate"]','[data-item="certificateCharge"]'],!!p?.salesHideOtherCharges,'Hidden by Product Advanced Sales Hide Other Charges');
};
const glOldApplyProduct=window.rcApplyProduct;
window.rcApplyProduct=function(select){glOldApplyProduct(select);const p=glFindProduct(select.value),row=select.closest('.rb-item');if(!row)return;window.glApplyProductSalesHideFlags?.(row,p);if(!p)return;row.dataset.metalType=p.metalType||'Gold';const rate=row.querySelector('[data-item="rate"]');if(rate)rate.value=glRateForProduct(p,p.purity||row.querySelector('[data-item="purity"]')?.value).toFixed(2);for(const [k,v] of Object.entries({metalType:p.metalType||'Gold',rateType:p.rateType||'metal-default'})){let el=row.querySelector('[data-item="'+k+'"]');if(!el){row.insertAdjacentHTML('beforeend','<input type="hidden" data-item="'+k+'">');el=row.querySelector('[data-item="'+k+'"]')}el.value=v}rbMarkDirty(select.form);rbRecalc(select.form)};
const glOldQuoteItemRow=window.rcItemRow;
window.rcItemRow=function(x={}){const html=glOldQuoteItemRow(x);return html.replace('<select data-rc="product" required','<select data-rc="product" required onchange="glQuoteProductChanged(this)"')};
window.glQuoteProductChanged=function(select){const p=glFindProduct(select.value),row=select.closest('.rc-item,.rc-quote-row');if(!row)return;window.glApplyProductSalesHideFlags?.(row,p);if(!p)return;const values={purity:p.ornamentPurity||p.purity||92,wastage:p.wastage||0,wastageMode:p.wastageMode||'percent',makingRate:p.makingRate||0,makingMode:p.makingMode||'piece',rate:glRateForProduct(p,p.ornamentPurity||p.purity)};for(const [key,value] of Object.entries(values)){let el=row.querySelector('[data-rc="'+key+'"]');if(el)el.value=value}row.dataset.metalType=p.metalType||'Gold';row.closest('form').dataset.entryDirty='1';rcRecalc()};
const glOldApplyTag=window.rcApplyTag;
window.rcApplyTag=function(select){glOldApplyTag(select);const tag=glDocs('retail-tagging').find(t=>t.tagCode===select.value),row=select.closest('.rc-item,.rc-quote-row'),p=glFindProduct(tag?.product,tag?.productId);if(!tag||!row)return;window.glApplyProductSalesHideFlags?.(row,p);const rate=row.querySelector('[data-rc="rate"]');if(rate)rate.value=glRateForProduct(p,tag.purity).toFixed(2);row.dataset.metalType=tag.metalType||p?.metalType||'Gold';row.closest('form').dataset.entryDirty='1';rcRecalc()};
// Tag scanning & rbApplyTagData are handled centrally by retail-sales.js (with Sold-tag & HUID protection).
// Retail sales bill now has native rb-tag-field-unified directly in rbBillView
const glProductStyle=document.createElement('style');glProductStyle.textContent=`
.gl-product-switch{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:0 0 12px}
button.gl-product-card{display:grid!important;grid-template-columns:40px 1fr;grid-template-rows:auto auto;align-items:center;text-align:left;gap:2px 10px;min-height:64px;padding:10px 14px;border:1px solid var(--line,#ddd);border-radius:12px;background:var(--white,#fff);color:var(--ink,#222);box-shadow:0 2px 8px #2d25200a}
button.gl-product-card .gl-ng-ico{display:none!important}
.gl-product-card>span{grid-row:1/3;display:grid;place-items:center;width:38px;height:38px;border-radius:11px;background:#f4ead7;color:#8d651f;font-size:20px}
.gl-product-card b{font-size:14px}
.gl-product-card small{font-size:11px;color:var(--muted,#777)}
.gl-product-card.active{border-color:#a77a33;box-shadow:0 0 0 2px #a77a331f;background:linear-gradient(135deg,#fffcf6,#fff)}
.gl-req-separated-section{display:contents}
.gl-req-sep-header{display:none}
.gl-req-group{display:flex;flex-direction:column;gap:6px;padding:10px 12px;border:1px solid var(--line,#e2d9c8);border-radius:10px;background:#faf7f1}
.gl-req-dropdown-btn{display:flex;align-items:center;justify-content:space-between;width:100%;min-height:0;padding:0;border:0;border-radius:0;background:transparent;text-align:left;cursor:default;pointer-events:none}
.gl-req-right-meta{display:none}
.gl-req-dropdown-body{display:block}
.gl-req-title{font-size:11px;font-weight:750;text-transform:uppercase;letter-spacing:.04em;color:#5c4d35}
.gl-check-list{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px 8px;margin-top:2px}
.gl-check-list label.gl-tick-chip{display:inline-flex!important;flex-direction:row!important;align-items:center!important;justify-content:flex-start!important;gap:6px!important;min-height:32px!important;height:auto!important;padding:5px 8px!important;margin:0!important;border:1px solid #dfd5c3!important;border-radius:8px!important;background:#fff!important;font-size:11.5px!important;font-weight:600!important;line-height:1.2!important;color:#2c251d!important;cursor:pointer;user-select:none;box-sizing:border-box}
.gl-check-list label.gl-tick-chip:has(input:checked){border-color:#b88728!important;background:#fdf6e4!important;color:#6e4d0c!important}
.gl-check-list label.gl-tick-chip input[type="checkbox"]{margin:0!important}
.gl-check-list label.gl-tick-chip span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gl-span-two{grid-column:span 2}
.gl-prod-flag-hidden{opacity:.32;filter:grayscale(.6);transition:opacity .15s}
@media(max-width:760px){
  .gl-product-switch{gap:6px;margin-bottom:8px}
  .gl-product-card{display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:center!important;text-align:center!important;gap:4px!important;min-height:58px;padding:7px 4px;border-radius:10px;overflow:hidden}
  .gl-product-card>span{grid-row:auto;width:24px;height:24px;font-size:13px;border-radius:7px;flex-shrink:0}
  .gl-product-card b{font-size:10.5px!important;line-height:1.18!important;white-space:normal!important;overflow:visible!important;text-overflow:clip!important;max-width:100%;word-break:normal!important;overflow-wrap:normal!important}
  .gl-product-card small{display:none!important}
  .gl-span-two{grid-column:1/-1}
  .gl-req-separated-section{grid-column:1/-1!important;display:flex!important;flex-direction:column!important;gap:10px!important;margin:6px 0 4px!important;padding:12px!important;border:1.5px solid #e2d5c1!important;border-radius:14px!important;background:#faf6ee!important;box-sizing:border-box!important}
  .gl-req-sep-header{display:flex!important;flex-direction:column!important;gap:2px!important;padding-bottom:6px!important;border-bottom:1px dashed #d8c9b0!important}
  .gl-req-sep-header span{font-size:11.5px!important;font-weight:800!important;text-transform:uppercase!important;letter-spacing:.04em!important;color:#4a3b24!important}
  .gl-req-sep-header small{font-size:10.5px!important;color:#786851!important}
  .gl-req-group{padding:0!important;border:1.5px solid #dfd5c3!important;border-radius:11px!important;background:#fff!important;overflow:hidden!important;box-shadow:0 2px 6px rgba(45,35,18,0.04)!important;gap:0!important}
  .gl-req-group.is-open{border-color:#b88728!important;box-shadow:0 4px 12px rgba(184,135,40,0.12)!important}
  .gl-req-dropdown-btn{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:8px!important;width:100%!important;min-height:46px!important;padding:10px 13px!important;border:0!important;border-radius:0!important;background:linear-gradient(180deg,#fffefa 0%,#f7f1e4 100%)!important;cursor:pointer!important;pointer-events:auto!important;box-sizing:border-box!important}
  .gl-req-group.is-open .gl-req-dropdown-btn{background:linear-gradient(180deg,#fdf6e4 0%,#f5e8c7 100%)!important;border-bottom:1px solid #e6d4a7!important}
  .gl-req-title{font-size:12px!important;font-weight:800!important;color:#3d2f1a!important}
  .gl-req-right-meta{display:inline-flex!important;align-items:center!important;gap:8px!important;flex-shrink:0!important}
  .gl-req-count-badge{display:inline-flex!important;align-items:center!important;padding:2px 8px!important;border-radius:999px!important;background:#efe7d6!important;border:1px solid #d9cbb3!important;color:#655640!important;font-size:10.5px!important;font-weight:750!important}
  .gl-req-count-badge.has-selected{background:#18392a!important;border-color:#18392a!important;color:#fff!important}
  .gl-req-caret{font-size:13px!important;font-weight:900!important;color:#785a28!important;line-height:1!important}
  .gl-req-dropdown-body{display:none!important;padding:10px 11px 12px!important;background:#fffdfa!important}
  .gl-req-group.is-open .gl-req-dropdown-body{display:block!important}
  .gl-check-list{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px 8px;margin-top:0}
  .gl-check-list label.gl-tick-chip{min-height:34px!important;padding:5px 8px!important;font-size:11.5px!important;gap:6px!important}
  .gl-check-list label.gl-tick-chip input[type="checkbox"]{margin:0!important}
}
@media(max-width:360px){
  .gl-product-card{grid-template-columns:1fr;text-align:center;padding:6px 3px;gap:2px}
  .gl-product-card>span{grid-row:auto;justify-self:center;width:25px;height:25px}
  .gl-product-card small{display:none}
}`;
document.head.append(glProductStyle);
const glOldHistory=window.updateHistoryView;
window.updateHistoryView=function(){
  const current=window.GOLDLEAF_VERSION||'2.10.76';
  let html=window.goldleafCanonicalHistory?window.goldleafCanonicalHistory():glOldHistory();
  html=html.replace(/(<h3>v[^<]+?) · Current(<\/h3>)/g,'$1$2');
  const latest='<article class="release-note"><h3>v'+current+' · 16 Nov 2026 · Current</h3><ul><li>Reduced Customer Sales Entry spacing, card height and mobile field height.</li><li>Unified sales tabs, fields, adjustment cards and totals into one restrained Goldleaf neutral palette, keeping only the balance as a functional highlight.</li></ul></article><article class="release-note"><h3>v2.10.95 · 16 Nov 2026</h3><ul><li>Removed the Demo Showroom login action.</li><li>Kept all live rates in one compact line and reduced the complete mobile login layout for faster, clearer sign-in.</li></ul></article><article class="release-note"><h3>v2.10.94 · 16 Nov 2026</h3><ul><li>Added compact Edit and Delete icon actions to Super Admin Recent Registrations.</li><li>Edit updates registration details; Delete suspends access and safely archives the registration while retaining cloud data for recovery.</li></ul></article><article class="release-note"><h3>v2.10.93 · 16 Nov 2026</h3><ul><li>Restricted Super Admin to platform controls while keeping every shop ledger private to its own members.</li><li>Blocked all direct browser access to sensitive database tables and added browser content/permission security rules.</li><li>New shop registrations now require a minimum 12-character password.</li></ul></article><article class="release-note"><h3>v2.10.92 · 16 Nov 2026</h3><ul><li>Locked each browser cache to its exact shop ID and signed-in user ID, and cleared active shop data from memory on sign-out.</li><li>Added database tenant isolation guards, forced RLS and blocked anonymous ledger/API access.</li></ul></article><article class="release-note"><h3>v2.10.91 · 16 Nov 2026</h3><ul><li>Arranged all eight Stock Verification views in one compact desktop row.</li><li>Kept search, verify date, reset, CSV and Print/PDF controls together in one row and reduced unused spacing.</li></ul></article><article class="release-note"><h3>v2.10.90 · 16 Nov 2026</h3><ul><li>Added Retail Stock Verification with eight views, scan totals and saved audit sessions.</li><li>Added Sold Tags and Lot Entry with quantity and weight reconciliation.</li></ul></article><article class="release-note"><h3>v2.10.89 · 15 Nov 2026</h3><ul><li>Put the four Estimation/Quotation actions in one compact mobile row and aligned Rate + GST inside each item card.</li></ul></article><article class="release-note"><h3>v2.10.75 · 15 Nov 2026</h3><ul><li>Expanded Retail Purchase fields, charge and tax rows, payment tracking and PDF details.</li></ul></article><article class="release-note"><h3>v2.10.74 · 15 Nov 2026</h3><ul><li>Tightened the Sales settled/due and Purchase balance cards.</li></ul></article><article class="release-note"><h3>v2.10.73 · 15 Nov 2026</h3><ul><li>Added an installed-app display rule so the Install App button stays hidden in Windows app mode even when the navigation rebuilds.</li></ul></article><article class="release-note"><h3>v2.10.72 · 15 Nov 2026</h3><ul><li>Made Sales, Purchase and Estimation/Quotation totals and balance cards compact and consistent on desktop and mobile.</li><li>Hidden the Install App buttons when Goldleaf is running as an installed app.</li></ul></article><article class="release-note"><h3>v2.10.71 · 14 Nov 2026</h3><ul><li>Kept the mobile loading screen in place until the cloud account and workspace finish loading.</li></ul></article><article class="release-note"><h3>v2.10.70 · 14 Nov 2026</h3><ul><li>Covered the mobile refresh period with a small text loading screen.</li></ul></article><article class="release-note"><h3>v2.10.69 · 14 Nov 2026</h3><ul><li>Removed the temporary sign-in screen on refresh while cloud session is checked.</li></ul></article><article class="release-note"><h3>v2.10.68 · 14 Nov 2026</h3><ul><li>Corrected Update History so it shows the live version and one chronological release list.</li></ul></article><article class="release-note"><h3>v2.10.67 · 14 Nov 2026</h3><ul><li>Moved Sales, Chit Receipt and Estimation/Quotation print format selection into Settings.</li></ul></article>';
  return html.replace('<h2>Update history</h2>','<h2>Update history</h2>'+latest);
};
render();






