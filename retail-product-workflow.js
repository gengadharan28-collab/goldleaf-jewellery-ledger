// Retail Product Group, Product and Model workflows. Records stay in the shop's
// normal synced retailDocuments collection so phone and desktop share them.
const GL_PRODUCT_VERSION = '2.10.46';
let glProductStep=['Group','Product','Model'].includes(sessionStorage.getItem('gl-product-step'))?sessionStorage.getItem('gl-product-step'):'Product';
let glGroupEdit='',glModelEdit='';
let glProdFilter={groupSearch:'',groupMetal:'',groupStatus:'',prodSearch:'',prodGroup:'',prodMetal:'',prodType:'',prodOnlySpecial:false,prodShowDisabled:false,modelSearch:'',modelGroup:'',modelStatus:'',modelShowDisabled:false};
const glDocs=kind=>rcDocs(kind);
const glEsc=esc;
function glProductRows(){return glDocs('retail-product')}
function glGroupRows(){return glDocs('retail-product-group')}
function glModelRows(){return glDocs('retail-model')}
function glOption(items,value){return items.map(x=>'<option value="'+esc(x[0])+'" '+(String(x[0])===String(value)?'selected':'')+'>'+esc(x[1])+'</option>').join('')}
function glSaveDoc(kind,row,label){const i=db.retailDocuments.findIndex(x=>x.id===row.id);if(i<0)db.retailDocuments.push(row);else db.retailDocuments[i]=row;const pending=save();render();rcSaveStatus(pending,label)}
function glCsvExport(filename,headers,rows){const q=v=>'"'+String(v??'').replaceAll('"','""')+'"';const csv=[headers,...rows].map(r=>r.map(q).join(',')).join('\r\n');const url=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
window.glDeleteMasterDoc=function(kind,id,label){
  const row=(db.retailDocuments||[]).find(x=>x&&x.id===id);
  if(!row)return;
  if(kind==='retail-product-group'){
    const usedByProd=glProductRows().some(p=>String(p.group||'').toLowerCase()===String(row.name||'').toLowerCase());
    if(usedByProd)return say('Cannot delete group "'+row.name+'" while products are assigned to it.');
  }else if(kind==='retail-product'){
    const usedByTag=glDocs('retail-tagging').some(t=>t.productId===id||String(t.product||'').toLowerCase()===String(row.name||'').toLowerCase());
    const usedByModel=glModelRows().some(m=>m.productId===id);
    if(usedByTag||usedByModel)return say('Cannot delete product "'+row.name+'" while tags or models reference it.');
  }else if(kind==='retail-model'){
    const usedByTag=glDocs('retail-tagging').some(t=>String(t.model||'').toLowerCase()===String(row.name||'').toLowerCase());
    if(usedByTag)return say('Cannot delete model "'+row.name+'" while tags reference it.');
  }
  if(!confirm('Delete '+label+' "'+row.name+'"? This cannot be undone.'))return;
  if(!Array.isArray(db.deletedRetailDocumentIds))db.deletedRetailDocumentIds=[];
  if(!db.deletedRetailDocumentIds.includes(String(id)))db.deletedRetailDocumentIds.push(String(id));
  db.retailDocuments=(db.retailDocuments||[]).filter(x=>x&&x.id!==id);
  if(glGroupEdit===id)glGroupEdit='';
  if(rcProductEdit===id)rcProductEdit='';
  if(glModelEdit===id)glModelEdit='';
  const pending=save();render();rcSaveStatus(pending,label+' deleted');
};
function glLiveTagStockMap(){
  const map=new Map();
  for(const t of glDocs('retail-tagging')){
    if((t.status||'In stock')!=='In stock')continue;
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
function glProductTabs(){return '<nav class="gl-product-switch" aria-label="Product workflows">'+[['Group','Product Group','▦'],['Product','Product','◇'],['Model','Model','✦']].map(([id,label,icon])=>'<button type="button" class="gl-product-card '+(glProductStep===id?'active':'')+'" aria-current="'+(glProductStep===id?'page':'false')+'" onclick="glProductOpen(\''+id+'\')"><span>'+icon+'</span><b>'+label+'</b><small>'+({Group:'Groups & codes',Product:'Catalog & stock',Model:'Design & tag defaults'}[id])+'</small></button>').join('')+'</nav>'}
window.glProductOpen=function(step){
  if(!session||!goldleafContext?.has_access){say('Please sign in first.');return;}
  if(!['Group','Product','Model'].includes(step)||!rbCanLeave())return;glProductStep=step;sessionStorage.setItem('gl-product-step',step);rcProductEdit='';glGroupEdit='';glModelEdit='';render();window.scrollTo?.(0,0)};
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
  return '<section class="panel"><div class="rc-section-title"><div><h2>'+(x?'Edit product group':'Create product group')+'</h2><p class="muted">Set up group codes, parent hierarchy, default HSN, product sizes and e-commerce flags. Groups appear in Product and Tagging selectors.</p></div><span>'+allRows.length+' groups</span></div><form class="rc-grid rc-master-form" onsubmit="glSaveGroup(event)"><input type="hidden" name="id" value="'+esc(x?.id||'')+'"><label>Group code<input name="groupCode" maxlength="30" value="'+esc(x?.groupCode||'')+'" placeholder="e.g. CHAINS"></label><label>Group name *<input name="name" required maxlength="80" value="'+esc(x?.name||'')+'" placeholder="Gold Chains"></label><label>Parent group<select name="parentGroup" '+(isParentChecked?'disabled':'')+'>'+parentOpts+'</select></label><label>Print name<input name="printName" maxlength="80" value="'+esc(x?.printName||'')+'"></label><label>Ornament / metal<select name="metalType">'+glOption([['Gold','Gold'],['Silver','Silver'],['Diamond','Diamond'],['Platinum','Platinum'],['Alloy','Alloy'],['Stone','Stone'],['Gift Item','Gift Item'],['Other','Other']],x?.metalType||'Gold')+'</select></label><label>Default HSN / SAC<input name="hsn" maxlength="20" value="'+esc(x?.hsn||'')+'" placeholder="e.g. 7113"></label><label>Product sizes<input name="size" maxlength="80" value="'+esc(x?.size||x?.productSize||'')+'" placeholder="e.g. 2.4, 2.6, 18 in, 22 in"></label><label>Status<select name="status">'+glOption([['Active','Active'],['Disabled','Disabled']],x?.status||'Active')+'</select></label><label class="rc-check"><input name="isParent" type="checkbox" '+(isParentChecked?'checked':'')+' onchange="if(this.form.elements.parentGroup){this.form.elements.parentGroup.disabled=this.checked;if(this.checked)this.form.elements.parentGroup.value=\'\';}"> Is parent group</label><label class="rc-check"><input name="isEcommerce" type="checkbox" '+(x?.isEcommerce!==false?'checked':'')+'> Available for e-commerce</label><label class="rc-wide">Description / notes<input name="remarks" value="'+esc(x?.remarks||'')+'"></label><div class="rc-actions rc-wide"><button class="primary">'+(x?'Update group':'Save group')+'</button><button type="button" onclick="glGroupEdit=\'\';render()">Clear</button></div></form></section>'
    +'<section class="panel"><div class="rc-section-title" style="flex-wrap:wrap;gap:8px"><h2>Product groups · '+rows.length+(rows.length!==allRows.length?' of '+allRows.length:'')+'</h2><div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" onclick="glExportProductGroupsCsv()">Export CSV</button></div></div>'
    +'<div class="filters" style="margin-bottom:10px"><div class="field"><label>Search</label><input type="search" placeholder="Code, name, HSN..." value="'+esc(glProdFilter.groupSearch)+'" oninput="glProdFilter.groupSearch=this.value;render()"></div><div class="field"><label>Metal</label><select onchange="glProdFilter.groupMetal=this.value;render()">'+glOption([['','All Metals'],['Gold','Gold'],['Silver','Silver'],['Diamond','Diamond'],['Platinum','Platinum'],['Alloy','Alloy'],['Stone','Stone'],['Gift Item','Gift Item'],['Other','Other']],glProdFilter.groupMetal)+'</select></div><div class="field"><label>Status</label><select onchange="glProdFilter.groupStatus=this.value;render()">'+glOption([['','All Status'],['Active','Active'],['Disabled','Disabled']],glProdFilter.groupStatus)+'</select></div><button type="button" onclick="glProdFilter.groupSearch=glProdFilter.groupMetal=glProdFilter.groupStatus=\'\';render()">Reset</button></div>'
    +(rows.length?table(['Code','Group','Parent','Products','Ornament','HSN','Sizes','E-Com','Status','Actions'],rows.map(g=>[esc(g.groupCode||'—'),'<b>'+esc(g.name)+'</b>',g.parentGroup?esc(g.parentGroup):'<i>Top-level</i>',String(prodCountByGroup.get(String(g.name||'').toLowerCase())||0),esc(g.metalType||'Gold'),esc(g.hsn||'—'),esc(g.size||g.productSize||'—'),g.isEcommerce!==false?'Yes':'No',esc(g.status||'Active'),'<span style="white-space:nowrap"><button type="button" onclick="glEditGroup(\''+esc(g.id)+'\')">Edit</button> <button type="button" class="rb-delete-btn" onclick="glDeleteMasterDoc(\'retail-product-group\',\''+esc(g.id)+'\',\'Product group\')">×</button></span>'])):'<p class="muted">No matching product groups.</p>')+'</section>';
}
window.glEditGroup=id=>{glGroupEdit=id;render()};
window.glSaveGroup=function(e){e.preventDefault();const f=e.target,d=Object.fromEntries(new FormData(f)),name=String(d.name||'').trim(),code=String(d.groupCode||'').trim(),old=glGroupRows().find(x=>x.id===d.id);if(!name)return say('Enter a group name.');if(glGroupRows().some(x=>x.id!==d.id&&x.name.toLowerCase()===name.toLowerCase()))return say('That product group already exists.');if(code&&glGroupRows().some(x=>x.id!==d.id&&String(x.groupCode||'').toLowerCase()===code.toLowerCase()))return say('That group code is already in use.');if(d.id&&!confirm('Save changes to this product group?'))return;const isParent=!!f.elements.isParent?.checked,now=new Date().toISOString(),row={...(old||{}),id:d.id||crypto.randomUUID(),kind:'retail-product-group',accountType:'customer',name,groupCode:code,isParent,parentGroup:isParent?'':String(d.parentGroup||'').trim(),printName:String(d.printName||'').trim(),metalType:d.metalType||'Gold',hsn:String(d.hsn||'').trim(),size:String(d.size||d.productSize||'').trim(),productSize:String(d.size||d.productSize||'').trim(),isEcommerce:!!f.elements.isEcommerce?.checked,status:d.status||'Active',remarks:String(d.remarks||'').trim(),createdAt:old?.createdAt||now,updatedAt:now};delete row.productType;glGroupEdit='';glSaveDoc('retail-product-group',row,'Retail product group')};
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
  const advSettings='<details class="rc-wide" style="border:1px solid var(--line,#ddd);border-radius:10px;padding:10px 12px;background:var(--surface,#faf8f3)"><summary style="cursor:pointer;font-weight:700;font-size:13px">⚙ Advanced Jewellery, Less Config, Sales/Print Hide Flags, Valuation, Tax &amp; E-Commerce Settings</summary>'
    +'<div style="display:grid;gap:12px;margin-top:10px">'
    +'<div><div style="font-size:12px;font-weight:700;margin-bottom:6px;color:var(--muted,#666)">Product Behaviour Switches</div><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:6px">'
    +'<label class="rc-check"><input name="isSpecial" type="checkbox" '+chk('isSpecial')+'> Special product</label>'
    +'<label class="rc-check"><input name="stockReflectDashboard" type="checkbox" '+chk('stockReflectDashboard',true)+'> Stock reflect in dashboard</label>'
    +'<label class="rc-check"><input name="isRateDisplaySaleBill" type="checkbox" '+chk('isRateDisplaySaleBill',true)+'> Rate display on sale bill</label>'
    +'<label class="rc-check"><input name="isNonTagItem" type="checkbox" '+chk('isNonTagItem')+'> Non-tag item</label>'
    +'<label class="rc-check"><input name="isAllowPartialSales" type="checkbox" '+chk('isAllowPartialSales')+'> Allow partial sales</label>'
    +'<label class="rc-check"><input name="isPartialSaleProduct" type="checkbox" '+chk('isPartialSaleProduct')+'> Partial sale product</label>'
    +'<label class="rc-check"><input name="isAllowZeroValue" type="checkbox" '+chk('isAllowZeroValue')+'> Allow zero value</label>'
    +'<label class="rc-check"><input name="isRepairProduct" type="checkbox" '+chk('isRepairProduct')+'> Repair product</label>'
    +'<label class="rc-check"><input name="isHideWeightPrint" type="checkbox" '+chk('isHideWeightPrint')+'> Hide weight in print</label>'
    +'<label class="rc-check"><input name="isHideMcPrint" type="checkbox" '+chk('isHideMcPrint')+'> Hide MC in print</label>'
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
    +'<label class="rc-check"><input name="printHideWeight" type="checkbox" '+chk('printHideWeight')+'> Hide Print Weight</label>'
    +'<label class="rc-check"><input name="printHideMc" type="checkbox" '+chk('printHideMc')+'> Hide Print MC</label>'
    +'<label class="rc-check"><input name="printHideWastage" type="checkbox" '+chk('printHideWastage')+'> Hide Print Wastage</label>'
    +'<label class="rc-check"><input name="printHideOtherCharges" type="checkbox" '+chk('printHideOtherCharges')+'> Hide Print Other Charges</label>'
    +'<label class="rc-check"><input name="printHideVa" type="checkbox" '+chk('printHideVa')+'> Hide Print Value Added</label>'
    +'</div></div>'
    +'</div></details>';
  return '<section class="panel"><div class="rc-section-title"><div><h2>'+(x?'Edit product':'Product master')+'</h2><p class="muted">Product details, metal rates, stock and charge defaults carry into tags, Retail bills and quotations.</p></div><div style="display:flex;gap:6px;align-items:center"><span>'+allRows.length+' products</span><button type="button" onclick="go(\'Cost Structure\')">Cost Structure</button></div></div><form class="rc-grid rc-master-form" onsubmit="glSaveProduct(event)"><input type="hidden" name="id" value="'+esc(x?.id||'')+'"><label>Item type<select name="itemKind">'+glOption([['Product','Product'],['Service','Service']],x?.itemKind||'Product')+'</select></label><label>Product code / SKU<input name="productCode" maxlength="40" value="'+esc(x?.productCode||'')+'" placeholder="Optional unique code"></label><label>Product group *<select name="group" required onchange="glProductGroupChanged(this)"><option value="">Select group</option>'+groupNames.map(g=>'<option '+(g===selectedGroup?'selected':'')+'>'+esc(g)+'</option>').join('')+'</select></label><label>Sub-group / brand<input name="subGroup" value="'+esc(x?.subGroup||'')+'" placeholder="Optional sub-group"></label><label>Category<input name="category" value="'+esc(x?.category||'')+'" placeholder="Ring, chain, bangle"></label><label>Product name *<input name="name" required maxlength="100" value="'+esc(x?.name||'')+'"></label><label>Bill print name<input name="printName" value="'+esc(x?.printName||'')+'"></label><label>Tag print name<input name="tagPrintName" value="'+esc(x?.tagPrintName||'')+'" placeholder="Short label for tag"></label><label>Default qty<input name="defaultQty" type="number" min="1" step="1" value="'+(x?.defaultQty??1)+'"></label><label>Metal / ornament *<select name="metalType">'+glOption([['Gold','Gold'],['Silver','Silver'],['Diamond','Diamond'],['Platinum','Platinum'],['Alloy','Alloy'],['Stone','Stone'],['Gift Item','Gift Item'],['Other','Other']],x?.metalType||groups.find(g=>g.name===selectedGroup)?.metalType||'Gold')+'</select></label><label>Product type<select name="productType">'+glOption([['GRAM_BASED','Gram based'],['ITEM_BASED','Item based']],x?.productType||'GRAM_BASED')+'</select></label><label>Base unit<select name="unit">'+glOption([['piece','Piece'],['gram','Gram'],['pair','Pair'],['set','Set']],x?.unit||'piece')+'</select></label><label>Purity · %<input name="purity" type="number" min="1" max="100" step=".01" value="'+(x?.purity??92)+'"></label><label>Rate source<select name="rateType">'+glOption([['metal-default','Use metal rate'],['silver-board','Silver board rate'],['silver-pure','Silver pure rate'],['manual','Manual product rate']],x?.rateType||'metal-default')+'</select></label><label>Manual rate · ₹/g<input name="manualRate" type="number" min="0" step=".01" value="'+(x?.manualRate??'')+'"></label><label>Default weight · g<input name="defaultWeight" type="number" min="0" step=".001" value="'+(x?.defaultWeight??'')+'"></label><label>HSN / SAC<input name="hsn" value="'+esc(x?.hsn||groups.find(g=>g.name===selectedGroup)?.hsn||'')+'"></label><label>Product size<input name="size" value="'+esc(x?.size||groups.find(g=>g.name===selectedGroup)?.size||groups.find(g=>g.name===selectedGroup)?.productSize||'')+'"></label><label>HUID default<input name="huid" value="'+esc(x?.huid||'')+'"></label><label>Default counter<input name="defaultCounter" value="'+esc(x?.defaultCounter||'')+'" placeholder="e.g. Gold Counter 1"></label><label>Default tray<input name="defaultTray" value="'+esc(x?.defaultTray||'')+'" placeholder="e.g. Tray A1"></label><label>Tag prefix / series<input name="tagPrefix" value="'+esc(x?.tagPrefix||'')+'"></label><label>Next tag number<input name="tagNextNumber" type="number" min="0" step="1" value="'+(x?.tagNextNumber??'')+'"></label><label>Status<select name="status">'+glOption([['Active','Active'],['Disabled','Disabled']],x?.status||'Active')+'</select></label><label>Wastage minimum<input name="minWastage" type="number" min="0" step=".01" value="'+(x?.minWastage??x?.wastage??0)+'"></label><label>Wastage maximum<input name="maxWastage" type="number" min="0" step=".01" value="'+(x?.maxWastage??x?.wastage??0)+'"></label><label>Wastage type<select name="wastageMode">'+glOption([['percent','Percentage (%)'],['grams','Weight (g)']],x?.wastageMode||'percent')+'</select></label><label>Default wastage<input name="wastage" type="number" min="0" step=".001" value="'+(x?.wastage||0)+'"></label><label>Making charge type<select name="makingMode">'+glOption([['fixed','Fixed amount'],['piece','Per piece'],['gram','Per gram'],['percent','Percentage'],['percent-gram','Percentage per gram']],x?.makingMode||'piece')+'</select></label><label>Making charge value<input name="makingRate" type="number" min="0" step=".01" value="'+(x?.makingRate||0)+'"></label><label>Stone type<select name="stoneType">'+glOption([['none','None'],['diamond','Diamond'],['stone','Stone'],['other','Other']],x?.stoneType||'none')+'</select></label><label>Stone / diamond pieces<input name="stonePieces" type="number" min="0" step="1" value="'+(x?.stonePieces||0)+'"></label><label>Stone / diamond carats<input name="stoneCarat" type="number" min="0" step=".001" value="'+(x?.stoneCarat||0)+'"></label><label>Stone / certificate charge · ₹<input name="stoneCharge" type="number" min="0" step=".01" value="'+(x?.stoneCharge||0)+'"></label><label>Ornament purity / touch<input name="ornamentPurity" type="number" min="0" max="100" step=".01" value="'+(x?.ornamentPurity??'')+'"></label><label>Opening stock · pieces<input name="openingPieces" type="number" min="0" step="1" value="'+(x?.openingPieces||0)+'"></label><label>Opening gross · g<input name="openingGross" type="number" min="0" step=".001" value="'+(x?.openingGross||0)+'"></label><label>Opening net · g<input name="openingNet" type="number" min="0" step=".001" value="'+(x?.openingNet||0)+'"></label>'+glRenderReqDropdowns('data-gl-required',x,'Old jewellery required fields')+advSettings+'<label class="rc-check"><input name="huidMandatory" type="checkbox" '+(x?.huidMandatory?'checked':'')+'> HUID mandatory</label><label class="rc-check"><input name="isEcommerce" type="checkbox" '+(x?.isEcommerce?'checked':'')+'> Available for e-commerce</label><label class="rc-wide">Description / remarks<input name="description" value="'+esc(x?.description||'')+'"></label><div class="rc-actions rc-wide"><button class="primary">'+(x?'Update product':'Save product')+'</button><button type="button" onclick="rcProductEdit=\'\';render()">Clear</button></div></form></section>'
    +'<section class="panel"><div class="rc-section-title" style="flex-wrap:wrap;gap:8px"><h2>Product list · '+rows.length+(rows.length!==allRows.length?' of '+allRows.length:'')+'</h2><div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" onclick="glExportProductsCsv()">Export CSV</button></div></div>'
    +'<div class="filters" style="margin-bottom:10px"><div class="field"><label>Search</label><input type="search" placeholder="Code, product, HSN..." value="'+esc(glProdFilter.prodSearch)+'" oninput="glProdFilter.prodSearch=this.value;render()"></div><div class="field"><label>Group</label><select onchange="glProdFilter.prodGroup=this.value;render()"><option value="">All Groups</option>'+groupNames.map(g=>'<option '+(g===glProdFilter.prodGroup?'selected':'')+'>'+esc(g)+'</option>').join('')+'</select></div><div class="field"><label>Metal</label><select onchange="glProdFilter.prodMetal=this.value;render()">'+glOption([['','All Metals'],['Gold','Gold'],['Silver','Silver'],['Diamond','Diamond'],['Platinum','Platinum'],['Other','Other']],glProdFilter.prodMetal)+'</select></div><div class="field"><label>Type</label><select onchange="glProdFilter.prodType=this.value;render()">'+glOption([['','All Types'],['GRAM_BASED','Gram based'],['ITEM_BASED','Item based']],glProdFilter.prodType)+'</select></div><label style="display:inline-flex;align-items:center;gap:5px;font-size:12px"><input type="checkbox" '+(glProdFilter.prodOnlySpecial?'checked':'')+' onchange="glProdFilter.prodOnlySpecial=this.checked;render()"> Only Special</label><label style="display:inline-flex;align-items:center;gap:5px;font-size:12px"><input type="checkbox" '+(glProdFilter.prodShowDisabled?'checked':'')+' onchange="glProdFilter.prodShowDisabled=this.checked;render()"> Show Disabled</label><button type="button" onclick="glProdFilter.prodSearch=glProdFilter.prodGroup=glProdFilter.prodMetal=glProdFilter.prodType=\'\';glProdFilter.prodOnlySpecial=glProdFilter.prodShowDisabled=false;render()">Reset</button></div>'
    +(rows.length?table(['Code','Group','Product','Metal','Valuation','Purity','Wastage','Making','Opening Net g','Live Tag Stock','Tag Next','Status','Actions'],rows.map(p=>{
      const st=stockMap.get(String(p.id||'').toLowerCase())||stockMap.get(String(p.name||'').toLowerCase())||{tags:0,pcs:0,net:0};
      return [esc(p.productCode||'—'),esc(p.group||'—'),'<b>'+esc(p.name)+'</b>'+(p.isSpecial?' <span class="pill" style="font-size:10px">★</span>':'')+(p.subGroup?'<br><small class="muted">'+esc(p.subGroup)+'</small>':''),esc(p.metalType||'Gold'),esc(p.closingValuation||'FIFO'),n(p.purity)+'%',(p.wastageMode==='grams'?'g ':'% ')+n(p.wastage),esc(p.makingMode||'piece')+' · '+rateMoney(p.makingRate),fmt(p.openingNet)+' g',st.tags>0?('<b>'+st.pcs+' pcs · '+fmt(st.net)+' g</b><br><small class="muted">'+st.tags+' tag(s)</small>'):'<span class="muted">0 tags</span>',esc(p.tagNextNumber||p.tagPrefix||'—'),esc(p.status||'Active'),'<span style="white-space:nowrap"><button type="button" onclick="rcEditProduct(\''+esc(p.id)+'\')">Edit</button> <button type="button" class="rb-delete-btn" onclick="glDeleteMasterDoc(\'retail-product\',\''+esc(p.id)+'\',\'Product\')">×</button></span>'];
    })):'<p class="muted">No matching products. Add a Product Group, then save your first item.</p>')+'</section>';
}
window.rcProductsView=function(){return '<div class="gl-product-page">'+glProductTabs()+(glProductStep==='Group'?glGroupPage():glProductStep==='Model'?glModelPage():glProductPage())+'</div>'};
window.glSaveProduct=function(e){e.preventDefault();const f=e.target,d=Object.fromEntries(new FormData(f)),name=String(d.name||'').trim(),group=String(d.group||'').trim(),purity=n(d.purity),old=glProductRows().find(p=>p.id===d.id);if(!group||!name)return say('Select a product group and enter the product name.');if(purity<1||purity>100)return say('Enter product purity from 1 to 100%.');if(d.productCode&&glProductRows().some(p=>p.id!==d.id&&String(p.productCode||'').toLowerCase()===d.productCode.trim().toLowerCase()))return say('That product code is already in use.');if(d.id&&!confirm('Save changes to this product?'))return;const required=key=>[...f.querySelectorAll('[data-gl-required="'+key+'"]:checked')].map(el=>el.value),bool=k=>!!f.elements[k]?.checked,now=new Date().toISOString(),p={...(old||{}),id:d.id||crypto.randomUUID(),kind:'retail-product',accountType:'customer',itemKind:d.itemKind||'Product',productCode:String(d.productCode||'').trim(),group,subGroup:String(d.subGroup||'').trim(),category:String(d.category||'').trim(),name,printName:String(d.printName||'').trim(),tagPrintName:String(d.tagPrintName||'').trim(),defaultQty:Math.max(1,n(d.defaultQty)||1),metalType:d.metalType||'Gold',productType:d.productType||'GRAM_BASED',unit:d.unit||'piece',purity,rateType:d.rateType||'metal-default',manualRate:n(d.manualRate),defaultWeight:n(d.defaultWeight),hsn:String(d.hsn||'').trim(),size:String(d.size||'').trim(),huid:String(d.huid||'').trim(),defaultCounter:String(d.defaultCounter||'').trim(),defaultTray:String(d.defaultTray||'').trim(),tagPrefix:String(d.tagPrefix||'').trim(),tagNextNumber:n(d.tagNextNumber),status:d.status||'Active',minWastage:n(d.minWastage),maxWastage:n(d.maxWastage),wastage:n(d.wastage),wastageMode:d.wastageMode==='grams'?'grams':'percent',makingRate:n(d.makingRate),makingMode:d.makingMode||'piece',stoneType:d.stoneType||'none',stonePieces:n(d.stonePieces),stoneCarat:n(d.stoneCarat),stoneCharge:n(d.stoneCharge),ornamentPurity:n(d.ornamentPurity),openingPieces:n(d.openingPieces),openingGross:n(d.openingGross),openingNet:n(d.openingNet),salesRequiredFields:required('salesRequiredFields'),purchaseRequiredFields:required('purchaseRequiredFields'),oldJewelRequiredFields:required('oldJewelRequiredFields'),huidMandatory:bool('huidMandatory'),isEcommerce:bool('isEcommerce'),isSpecial:bool('isSpecial'),stockReflectDashboard:bool('stockReflectDashboard'),isRateDisplaySaleBill:bool('isRateDisplaySaleBill'),isNonTagItem:bool('isNonTagItem'),isAllowPartialSales:bool('isAllowPartialSales'),isPartialSaleProduct:bool('isPartialSaleProduct'),isAllowZeroValue:bool('isAllowZeroValue'),isRepairProduct:bool('isRepairProduct'),isHideWeightPrint:bool('isHideWeightPrint'),isHideMcPrint:bool('isHideMcPrint'),isDiamondPcsCalc:bool('isDiamondPcsCalc'),trackInventory:bool('trackInventory'),salesMaxLessType:d.salesMaxLessType||'percent',salesMaxLess:n(d.salesMaxLess),purchaseMaxLessType:d.purchaseMaxLessType||'percent',purchaseMaxLess:n(d.purchaseMaxLess),oldMinLessType:d.oldMinLessType||'percent',oldMinLess:n(d.oldMinLess),oldMaxLessType:d.oldMaxLessType||'percent',oldMaxLess:n(d.oldMaxLess),closingValuation:d.closingValuation||'FIFO',mcSaleRate:n(d.mcSaleRate),mcPurchaseRate:n(d.mcPurchaseRate),minRate:n(d.minRate),minTouch:n(d.minTouch),minMcAmount:n(d.minMcAmount),minMcRate:n(d.minMcRate),rateAddAmount:n(d.rateAddAmount),rateAddPercent:n(d.rateAddPercent),section:String(d.section||'').trim(),gstRate:n(d.gstRate??3),reference:String(d.reference||'').trim(),occasion:String(d.occasion||'').trim(),metalColor:String(d.metalColor||'').trim(),design:String(d.design||'').trim(),gender:String(d.gender||'').trim(),salesHideWeight:bool('salesHideWeight'),salesHideMc:bool('salesHideMc'),salesHideWastage:bool('salesHideWastage'),salesHideOtherCharges:bool('salesHideOtherCharges'),salesHideVa:bool('salesHideVa'),printHideWeight:bool('printHideWeight'),printHideMc:bool('printHideMc'),printHideWastage:bool('printHideWastage'),printHideOtherCharges:bool('printHideOtherCharges'),printHideVa:bool('printHideVa'),description:String(d.description||'').trim(),createdAt:old?.createdAt||now,updatedAt:now};rcProductEdit='';glSaveDoc('retail-product',p,'Retail product')};
function glModelPage(){
  const allRows=glModelRows(),x=allRows.find(m=>m.id===glModelEdit),products=glProductRows(),groups=[...new Set([...glGroupRows().map(g=>g.name),...products.map(p=>p.group)].filter(Boolean))];
  const q=glProdFilter.modelSearch.trim().toLowerCase();
  const rows=allRows.filter(m=>{
    if(q&&![m.name,m.printName,m.code,m.group,m.productName].join(' ').toLowerCase().includes(q))return false;
    if(glProdFilter.modelGroup&&m.group!==glProdFilter.modelGroup)return false;
    if(glProdFilter.modelStatus&&(m.status||'Active')!==glProdFilter.modelStatus)return false;
    if(!glProdFilter.modelShowDisabled&&(m.status||'Active')==='Disabled')return false;
    return true;
  });
  return '<section class="panel"><div class="rc-section-title"><div><h2>'+(x?'Edit model':'Create model')+'</h2><p class="muted">Models connect to a Product and carry standard print, purity, wastage, making charge and tag defaults.</p></div><span>'+allRows.length+' models</span></div><form class="rc-grid rc-master-form" onsubmit="glSaveModel(event)"><input type="hidden" name="id" value="'+esc(x?.id||'')+'"><label>Product group *<select name="group" required><option value="">Select group</option>'+groups.map(g=>'<option '+(g===(x?.group||'')?'selected':'')+'>'+esc(g)+'</option>').join('')+'</select></label><label>Product *<select name="productId" required onchange="glModelProductChanged(this)"><option value="">Select product</option>'+products.map(p=>'<option value="'+esc(p.id)+'" '+(p.id===x?.productId?'selected':'')+'>'+esc(p.name)+' · '+esc(p.metalType||'Gold')+'</option>').join('')+'</select></label><label>Model name *<input name="name" required maxlength="100" value="'+esc(x?.name||'')+'"></label><label>Model print name<input name="printName" value="'+esc(x?.printName||'')+'"></label><label>Model code<input name="code" maxlength="30" value="'+esc(x?.code||'')+'"></label><label>Metal<select name="metalType">'+glOption([['Gold','Gold'],['Silver','Silver'],['Platinum','Platinum'],['Other','Other']],x?.metalType||'Gold')+'</select></label><label>Ornament purity · %<input name="purity" type="number" min="1" max="100" step=".01" value="'+(x?.purity??92)+'"></label><label>Default weight · g<input name="defaultWeight" type="number" min="0" step=".001" value="'+(x?.defaultWeight??'')+'"></label><label>Minimum wastage<input name="minWastage" type="number" min="0" step=".01" value="'+(x?.minWastage??0)+'"></label><label>Minimum wastage type<select name="minWastageType">'+glOption([['percent','Percentage (%)'],['grams','Weight (g)']],x?.minWastageType||'percent')+'</select></label><label>Maximum wastage<input name="maxWastage" type="number" min="0" step=".01" value="'+(x?.maxWastage??0)+'"></label><label>Maximum wastage type<select name="maxWastageType">'+glOption([['percent','Percentage (%)'],['grams','Weight (g)']],x?.maxWastageType||'percent')+'</select></label><label>Default MC type<select name="makingMode">'+glOption([['piece','Per piece'],['gram','Per gram'],['fixed','Fixed amount'],['percent','Percentage']],x?.makingMode||'piece')+'</select></label><label>Default MC value<input name="makingRate" type="number" min="0" step=".01" value="'+(x?.makingRate??0)+'"></label><label>Tag prefix<input name="tagPrefix" value="'+esc(x?.tagPrefix||'')+'"></label><label>Tag next number<input name="tagNextNumber" type="number" min="0" step="1" value="'+(x?.tagNextNumber??'')+'"></label><label>Status<select name="status">'+glOption([['Active','Active'],['Disabled','Disabled']],x?.status||'Active')+'</select></label><label class="rc-check"><input name="isShownInPrint" type="checkbox" '+(x?.isShownInPrint!==false?'checked':'')+'> Show model in print</label><label class="rc-wide">Remarks<input name="remarks" value="'+esc(x?.remarks||'')+'" placeholder="Optional model notes"></label>'+glRenderReqDropdowns('data-gl-model-required',x,'Old jewellery required fields')+'<div class="rc-actions rc-wide"><button class="primary">'+(x?'Update model':'Save model')+'</button><button type="button" onclick="glModelEdit=\'\';render()">Clear</button></div></form></section>'
    +'<section class="panel"><div class="rc-section-title" style="flex-wrap:wrap;gap:8px"><h2>Model list · '+rows.length+(rows.length!==allRows.length?' of '+allRows.length:'')+'</h2><div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" onclick="glExportModelsCsv()">Export CSV</button></div></div>'
    +'<div class="filters" style="margin-bottom:10px"><div class="field"><label>Search</label><input type="search" placeholder="Model, code, product..." value="'+esc(glProdFilter.modelSearch)+'" oninput="glProdFilter.modelSearch=this.value;render()"></div><div class="field"><label>Group</label><select onchange="glProdFilter.modelGroup=this.value;render()"><option value="">All Groups</option>'+groups.map(g=>'<option '+(g===glProdFilter.modelGroup?'selected':'')+'>'+esc(g)+'</option>').join('')+'</select></div><div class="field"><label>Status</label><select onchange="glProdFilter.modelStatus=this.value;render()">'+glOption([['','All Status'],['Active','Active'],['Disabled','Disabled']],glProdFilter.modelStatus)+'</select></div><label style="display:inline-flex;align-items:center;gap:5px;font-size:12px"><input type="checkbox" '+(glProdFilter.modelShowDisabled?'checked':'')+' onchange="glProdFilter.modelShowDisabled=this.checked;render()"> Show Disabled</label><button type="button" onclick="glProdFilter.modelSearch=glProdFilter.modelGroup=glProdFilter.modelStatus=\'\';glProdFilter.modelShowDisabled=false;render()">Reset</button></div>'
    +(rows.length?table(['Group','Product','Model','Print Name','Code','Metal','Purity','Wastage','MC','Tag next','Status','Actions'],rows.map(m=>[esc(m.group||'—'),esc(products.find(p=>p.id===m.productId)?.name||m.productName||'—'),'<b>'+esc(m.name)+'</b>',esc(m.printName||'—'),esc(m.code||'—'),esc(m.metalType||'Gold'),n(m.purity)+'%',n(m.minWastage)+'–'+n(m.maxWastage)+(m.maxWastageType==='grams'?' g':'%'),n(m.makingRate)?rateMoney(m.makingRate):'—',esc(m.tagNextNumber||m.tagPrefix||'—'),esc(m.status||'Active'),'<span style="white-space:nowrap"><button type="button" onclick="glEditModel(\''+esc(m.id)+'\')">Edit</button> <button type="button" class="rb-delete-btn" onclick="glDeleteMasterDoc(\'retail-model\',\''+esc(m.id)+'\',\'Model\')">×</button></span>'])):'<p class="muted">Create a Product first, then add its models here.</p>')+'</section>';
}
window.glModelProductChanged=function(s){const p=glProductRows().find(x=>x.id===s.value),f=s.form;if(!p)return;f.elements.group.value=p.group||'';f.elements.metalType.value=p.metalType||'Gold';f.elements.purity.value=p.purity||92;f.elements.minWastage.value=p.minWastage??p.wastage??0;f.elements.maxWastage.value=p.maxWastage??p.wastage??0;f.elements.minWastageType.value=p.wastageMode||'percent';f.elements.maxWastageType.value=p.wastageMode||'percent';if(f.elements.makingMode)f.elements.makingMode.value=p.makingMode||'piece';if(f.elements.makingRate)f.elements.makingRate.value=p.makingRate??0;f.elements.tagPrefix.value=p.tagPrefix||'';f.elements.tagNextNumber.value=p.tagNextNumber||''};
window.glEditModel=id=>{glModelEdit=id;glProductStep='Model';render()};
window.glSaveModel=function(e){e.preventDefault();const f=e.target,d=Object.fromEntries(new FormData(f)),name=String(d.name||'').trim(),p=glProductRows().find(x=>x.id===d.productId),old=glModelRows().find(x=>x.id===d.id);if(!p||!name)return say('Select a Product and enter a Model name.');const code=String(d.code||'').trim();if(code&&glModelRows().some(x=>x.id!==d.id&&String(x.code||'').toLowerCase()===code.toLowerCase()))return say('That model code is already in use.');if(d.id&&!confirm('Save changes to this model?'))return;const picked=key=>[...f.querySelectorAll('[data-gl-model-required="'+key+'"]:checked')].map(el=>el.value),now=new Date().toISOString(),row={...(old||{}),id:d.id||crypto.randomUUID(),kind:'retail-model',accountType:'customer',group:String(d.group||p.group||'').trim(),productId:p.id,productName:p.name,name,printName:String(d.printName||'').trim(),code,metalType:d.metalType||p.metalType||'Gold',purity:n(d.purity),defaultWeight:n(d.defaultWeight),minWastage:n(d.minWastage),minWastageType:d.minWastageType||'percent',maxWastage:n(d.maxWastage),maxWastageType:d.maxWastageType||'percent',makingMode:d.makingMode||'piece',makingRate:n(d.makingRate),tagPrefix:String(d.tagPrefix||'').trim(),tagNextNumber:n(d.tagNextNumber),isShownInPrint:!!f.elements.isShownInPrint?.checked,status:d.status||'Active',remarks:String(d.remarks||'').trim(),salesRequiredFields:picked('salesRequiredFields'),purchaseRequiredFields:picked('purchaseRequiredFields'),oldJewelRequiredFields:picked('oldJewelRequiredFields'),createdAt:old?.createdAt||now,updatedAt:now};glModelEdit='';glSaveDoc('retail-model',row,'Retail model')};
// Remember each product category in Retail tagging; product metal controls the
// matching manual Retail rate (silver board/pure or purity-based gold).
function glRateForProduct(product,purity){
  if(typeof window.rcRateForMetal==='function'){
    const m=product?.metalType||(String(product?.name||'').toLowerCase().includes('silver')?'Silver':'Gold');
    return window.rcRateForMetal(m,purity||product?.purity,product?.rateType,product?.manualRate);
  }
  if(!product)return v2RateForPurity(purity);
  if(product.rateType==='manual'&&n(product.manualRate)>0)return n(product.manualRate);
  if(String(product.metalType||'').toLowerCase()==='silver')return product.rateType==='silver-pure'?n(db.rates.silver):n(db.rates.silverBoard)||n(db.rates.silver);
  return v2RateForPurity(purity||product.purity||92);
}
function glFindProduct(name,id){return glProductRows().find(p=>id&&p.id===id)||glProductRows().find(p=>String(p.name).toLowerCase()===String(name||'').toLowerCase())}
const glOldApplyProduct=window.rcApplyProduct;
window.rcApplyProduct=function(select){glOldApplyProduct(select);const p=glFindProduct(select.value),row=select.closest('.rb-item');if(!p||!row)return;row.dataset.metalType=p.metalType||'Gold';const rate=row.querySelector('[data-item="rate"]');if(rate)rate.value=glRateForProduct(p,p.purity||row.querySelector('[data-item="purity"]')?.value).toFixed(2);for(const [k,v] of Object.entries({metalType:p.metalType||'Gold',rateType:p.rateType||'metal-default'})){let el=row.querySelector('[data-item="'+k+'"]');if(!el){row.insertAdjacentHTML('beforeend','<input type="hidden" data-item="'+k+'">');el=row.querySelector('[data-item="'+k+'"]')}el.value=v}rbMarkDirty(select.form);rbRecalc(select.form)};
const glOldQuoteItemRow=window.rcItemRow;
window.rcItemRow=function(x={}){const html=glOldQuoteItemRow(x);return html.replace('<select data-rc="product" required','<select data-rc="product" required onchange="glQuoteProductChanged(this)"')};
window.glQuoteProductChanged=function(select){const p=glFindProduct(select.value),row=select.closest('.rc-item');if(!p||!row)return;const values={purity:p.ornamentPurity||p.purity||92,wastage:p.wastage||0,wastageMode:p.wastageMode||'percent',makingRate:p.makingRate||0,makingMode:p.makingMode||'piece',rate:glRateForProduct(p,p.ornamentPurity||p.purity)};for(const [key,value] of Object.entries(values)){let el=row.querySelector('[data-rc="'+key+'"]');if(el)el.value=value}row.dataset.metalType=p.metalType||'Gold';row.closest('form').dataset.entryDirty='1';rcRecalc()};
const glOldApplyTag=window.rcApplyTag;
window.rcApplyTag=function(select){glOldApplyTag(select);const tag=glDocs('retail-tagging').find(t=>t.tagCode===select.value),row=select.closest('.rc-item'),p=glFindProduct(tag?.product,tag?.productId);if(!tag||!row)return;const rate=row.querySelector('[data-rc="rate"]');if(rate)rate.value=glRateForProduct(p,tag.purity).toFixed(2);row.dataset.metalType=tag.metalType||p?.metalType||'Gold';row.closest('form').dataset.entryDirty='1';rcRecalc()};
// Scan/type a Retail tag in the bill: fill the linked product's identity and
// stock values, then switch to its metal's rate book entry.
window.rbApplyTagData=function(row,tag){
  if(!row||!tag)return;
  const form=row.closest('form');
  const p=glFindProduct(tag.product,tag.productId);
  const metalType=tag.metalType||p?.metalType||(String(tag.product||'').toLowerCase().includes('silver')?'Silver':'Gold');

  // 1. Ensure product option exists and select it
  const prodSel=row.querySelector('[data-item="product"]');
  if(prodSel&&tag.product){
    if(![...prodSel.options].some(o=>o.value===tag.product)){
      prodSel.add(new Option(tag.product,tag.product));
    }
    prodSel.value=tag.product;
  }

  // 2. Weights & pieces
  const gross=n(tag.grossWeight??tag.netWeight);
  const less=n(tag.lessWeight||0);
  const net=Math.max(0,gross-less);
  const pcs=n(tag.pieces||1);
  const grossIn=row.querySelector('[data-item="grossWeight"]');if(grossIn)grossIn.value=gross;
  const lessIn=row.querySelector('[data-item="lessWeight"]');if(lessIn)lessIn.value=less;
  const pcsIn=row.querySelector('[data-item="pieces"]');if(pcsIn)pcsIn.value=pcs;
  const netOut=row.querySelector('[data-out="netWeight"]');if(netOut)netOut.textContent=fmt(net);

  // 3. Purity option & value
  const isSilver = metalType==='Silver'||String(tag.product||'').toLowerCase().includes('silver');
  const purityVal=tag.purity||(isSilver?92.5:22);
  const purSel=row.querySelector('[data-item="purity"]');
  const purCell=row.querySelector('.rb-purity-cell')||purSel?.closest('td');
  let naSpan=row.querySelector('.rb-purity-na');
  if(isSilver){
    if(purSel) purSel.style.display='none';
    if(!naSpan&&purCell){
      purCell.insertAdjacentHTML('afterbegin','<span class="rb-purity-na muted">—</span>');
    } else if(naSpan){
      naSpan.style.display='inline';
    }
  } else {
    if(purSel) purSel.style.display='';
    if(naSpan) naSpan.style.display='none';
  }
  if(purSel){
    if(![...purSel.options].some(o=>Number(o.value)===Number(purityVal))){
      purSel.add(new Option(purityVal+(Number(purityVal)<=24?'K':'%'),purityVal));
    }
    purSel.value=purityVal;
  }

  // 4. Wastage & Making
  const wstIn=row.querySelector('[data-item="wastage"]');if(wstIn)wstIn.value=tag.wastage||0;
  const wstMode=row.querySelector('[data-item="wastageMode"]');if(wstMode)wstMode.value=tag.wastageMode||'percent';
  const mcIn=row.querySelector('[data-item="makingRate"]');if(mcIn)mcIn.value=tag.makingRate||0;
  const mcMode=row.querySelector('[data-item="makingMode"]');if(mcMode)mcMode.value=tag.makingMode||'piece';

  // 5. Details
  const huidIn=row.querySelector('[data-item="huid"]');if(huidIn)huidIn.value=tag.huid||'';
  const tagIn=row.querySelector('[data-item="tagCode"]');if(tagIn)tagIn.value=tag.tagCode;
  const hsnIn=row.querySelector('[data-item="hsn"]');if(hsnIn)hsnIn.value=tag.hsn||'';
  const descIn=row.querySelector('[data-item="description"]');if(descIn)descIn.value=tag.printName||'';
  const grpIn=row.querySelector('[data-item="productGroup"]');if(grpIn)grpIn.value=tag.group||'';
  const stoneChg=row.querySelector('[data-item="certificateCharge"]');if(stoneChg)stoneChg.value=tag.stoneCharge||0;
  const stonePcs=row.querySelector('[data-item="stonePieces"]');if(stonePcs)stonePcs.value=tag.stonePieces||0;
  const stoneWt=row.querySelector('[data-item="stoneWeight"]');if(stoneWt)stoneWt.value=tag.stoneCarat||0;

  // 6. Rate from Rate Book (or tag.rate)
  let rate=typeof window.rcRateForMetal==='function'?window.rcRateForMetal(metalType,purityVal,p?.rateType,p?.manualRate):glRateForProduct(p,purityVal);
  if((!rate||rate<=0)&&n(tag.rate)>0)rate=n(tag.rate);
  const rateIn=row.querySelector('[data-item="rate"]');if(rateIn)rateIn.value=Number(rate||0).toFixed(2);

  // 7. Metal type attribute & hidden input
  row.dataset.metalType=metalType;
  let mField=row.querySelector('[data-item="metalType"]');
  if(!mField){
    row.insertAdjacentHTML('beforeend','<input type="hidden" data-item="metalType">');
    mField=row.querySelector('[data-item="metalType"]');
  }
  if(mField)mField.value=metalType;

  // 8. Immediately mark dirty and recalculate bill
  if(form){
    rbMarkDirty(form);
    rbRecalc(form);
  }
};

window.rbQuickTagScan=function(code,triggerEl){
  const clean=String(code||'').trim();
  if(!clean)return say('Enter or scan a tag / barcode.');
  const tag=glDocs('retail-tagging').find(t=>String(t.tagCode).toLowerCase()===clean.toLowerCase());
  if(!tag)return say('Tag "'+clean+'" not found in stock.');
  const form=document.getElementById('customerSaleForm');
  if(!form)return say('Open Retail Sales Entry to load tags.');

  // Find an empty row or add one
  let rows=[...form.querySelectorAll('.rb-item')];
  let targetRow=rows.find(r=>!r.querySelector('[data-item="tagCode"]')?.value&&!r.querySelector('[data-item="grossWeight"]')?.value);
  if(!targetRow){
    window.rbAddItem();
    rows=[...form.querySelectorAll('.rb-item')];
    targetRow=rows.at(-1);
  }
  if(targetRow){
    window.rbApplyTagData(targetRow,tag);
    const qIn=document.getElementById('rbQuickTagInput');
    if(qIn){qIn.value='';qIn.focus();}
    say('✓ Loaded '+(tag.metalType||'Gold')+' tag '+tag.tagCode+': '+(tag.product||'item')+' · Rate '+rateMoney(tag.rate||targetRow.querySelector('[data-item="rate"]')?.value||0)+'/g');
  }
};

// Listen on change, input, and keydown for tagCode inside items table
document.addEventListener('change',event=>{
  const field=event.target;
  if(field?.dataset?.item!=='tagCode'||!field.closest('.rb-item')||workspaceMode!=='retail')return;
  const tag=glDocs('retail-tagging').find(t=>String(t.tagCode).toLowerCase()===String(field.value).trim().toLowerCase());
  if(tag)window.rbApplyTagData(field.closest('.rb-item'),tag);
},true);

document.addEventListener('keydown',event=>{
  const field=event.target;
  if(event.key==='Enter'&&field?.dataset?.item==='tagCode'&&field.closest('.rb-item')&&workspaceMode==='retail'){
    event.preventDefault();
    const tag=glDocs('retail-tagging').find(t=>String(t.tagCode).toLowerCase()===String(field.value).trim().toLowerCase());
    if(tag)window.rbApplyTagData(field.closest('.rb-item'),tag);
    else say('Tag "'+field.value+'" not found in stock.');
  }
},true);

// Retail sales bill now has native rb-tag-field-unified directly in rbBillView
const glProductStyle=document.createElement('style');glProductStyle.textContent=`
.gl-product-switch{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:0 0 12px}
.gl-product-card{display:grid;grid-template-columns:40px 1fr;grid-template-rows:auto auto;align-items:center;text-align:left;gap:2px 10px;min-height:64px;padding:10px 14px;border:1px solid var(--line,#ddd);border-radius:12px;background:var(--white,#fff);color:var(--ink,#222);box-shadow:0 2px 8px #2d25200a}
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
.gl-check-list label.gl-tick-chip input[type="checkbox"]{width:15px!important;height:15px!important;min-width:15px!important;min-height:15px!important;max-width:15px!important;max-height:15px!important;padding:0!important;margin:0!important;flex:0 0 15px!important;accent-color:#18392a;border-radius:4px}
.gl-check-list label.gl-tick-chip span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gl-span-two{grid-column:span 2}
@media(max-width:760px){
  .gl-product-switch{gap:6px;margin-bottom:8px}
  .gl-product-card{grid-template-columns:28px 1fr;gap:2px 6px;min-height:56px;padding:7px;border-radius:10px}
  .gl-product-card>span{width:28px;height:28px;font-size:16px;border-radius:8px}
  .gl-product-card b{font-size:12px;white-space:nowrap}
  .gl-product-card small{font-size:9px;line-height:1.1}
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
  .gl-check-list label.gl-tick-chip input[type="checkbox"]{width:15px!important;height:15px!important;min-width:15px!important;min-height:15px!important;flex:0 0 15px!important}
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






