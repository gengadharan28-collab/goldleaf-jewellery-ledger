// Shared ERP presentation and reliable Retail entry dialogs.
const erpThemeLink=document.getElementById('glErpThemeLink')||(()=>{const l=document.createElement('link');l.id='glErpThemeLink';l.rel='stylesheet';l.href='./erp-theme.css?v=2.16.0';document.head.append(l);return l;})();
window.toggleTheme=function(){appTheme=appTheme==='dark'?'light':'dark';document.documentElement.dataset.theme=appTheme;localStorage.setItem('goldleaf-theme',appTheme);document.querySelectorAll('[onclick="toggleTheme()"]') .forEach(button=>{button.textContent=appTheme==='dark'?'☀'+(button.closest('.retail-sale-tools')?'':' Light'):'☾'+(button.closest('.retail-sale-tools')?'':' Dark');button.setAttribute('aria-label',appTheme==='dark'?'Switch to light theme':'Switch to dark theme');});erpSyncToolbarTheme();};
function erpMarkEntryDirty(form=document.getElementById('customerSaleForm')){if(form?.dataset)form.dataset.entryDirty='1';}
for(const eventName of ['input','change'])document.addEventListener(eventName,event=>{const form=event.target.closest?.('#customerSaleForm');if(form)erpMarkEntryDirty(form);},true);
const erpPreviousEditCheck=window.v2HasFocusedEdit;
window.v2HasFocusedEdit=function(){return erpPreviousEditCheck()||document.body.classList.contains('retail-entry-dialog-open')||!!document.querySelector('#customerSaleForm[data-entry-dirty="1"],#erpNavSearch:focus');};
function erpRefreshDialogState(){const open=!!document.querySelector('#oldGoldPanel:not(.hidden),#retailGSTPanel:not(.hidden)');document.body.classList.toggle('retail-entry-dialog-open',open);return open;}
function erpSetEntryDialog(id,force,buttonId){
  const panel=document.getElementById(id),button=document.getElementById(buttonId);if(!panel)return;
  const open=typeof force==='boolean'?force:panel.classList.contains('hidden');
  if(open)for(const otherId of ['oldGoldPanel','retailGSTPanel'])if(otherId!==id){const other=document.getElementById(otherId);other?.classList.add('hidden');other?.setAttribute('aria-hidden','true');const otherButton=document.getElementById(otherId==='oldGoldPanel'?'oldGoldToggle':'retailGSTToggle');otherButton?.setAttribute('aria-expanded','false');if(otherId==='oldGoldPanel'&&otherButton&&!otherButton.querySelector('#rbExchangeBadge'))otherButton.textContent='＋ Old Gold Exchange';}
  panel.classList.toggle('hidden',!open);panel.setAttribute('aria-hidden',String(!open));button?.setAttribute('aria-expanded',String(open));erpRefreshDialogState();
  if(id==='oldGoldPanel'&&button&&!button.querySelector('#rbExchangeBadge'))button.textContent=open?'− Close exchange':'＋ Old Gold Exchange';
  if(open){const focus=id==='retailGSTPanel'?panel.querySelector('[name="gstEnabled"]'):panel.querySelector('input:not([type="hidden"]),select');focus?.focus({preventScroll:true});}
  else{button?.focus({preventScroll:true});requestAnimationFrame(()=>{if(!erpRefreshDialogState()&&page==='Sales Entry'&&workspaceMode==='retail')fitRetailSaleScreen();});}
}
window.toggleOldGold=function(force){erpSetEntryDialog('oldGoldPanel',force,'oldGoldToggle');};
window.toggleRetailGST=function(force){erpSetEntryDialog('retailGSTPanel',force,'retailGSTToggle');};
window.erpSyncGSTButton=function(form=document.getElementById('customerSaleForm')){const button=document.getElementById('retailGSTToggle');if(!button||!form)return;const enabled=!!form.elements.gstEnabled?.checked,rate=n(form.elements.gstRate?.value);button.textContent=enabled?'GST '+rate+'%':'＋ Add GST';button.classList.toggle('is-enabled',enabled);};
window.removeRetailGST=function(){const form=document.getElementById('customerSaleForm');if(!form?.elements.gstEnabled)return;form.elements.gstEnabled.checked=false;erpMarkEntryDirty(form);calcSale(form);toggleRetailGST(false);};
window.finishRetailGST=function(){const form=document.getElementById('customerSaleForm');if(!form)return;const gst=pdfGSTInputs(form);if(gst.gstEnabled&&(gst.gstRate<=0||gst.gstRate>100)){say('Enter a GST percentage above 0 and up to 100, or remove GST.');form.elements.gstRate?.focus();return;}calcSale(form);toggleRetailGST(false);};
const erpPreviousAddExchange=window.addExchangeLine,erpPreviousRemoveExchange=window.removeExchangeLine;
window.addExchangeLine=function(){erpMarkEntryDirty();return erpPreviousAddExchange();};
window.removeExchangeLine=function(button){erpMarkEntryDirty(button?.closest('form'));return erpPreviousRemoveExchange(button);};
document.addEventListener('keydown',event=>{if(event.key!=='Escape')return;if(document.querySelector('#retailGSTPanel:not(.hidden)')){event.preventDefault();toggleRetailGST(false);}else if(document.querySelector('#oldGoldPanel:not(.hidden)')){event.preventDefault();toggleOldGold(false);}});
const erpPreviousReminder=window.checkRateReminder;
window.checkRateReminder=function(){if(document.body.classList.contains('retail-entry-dialog-open')||document.getElementById('pdfTemplatePreview'))return;return erpPreviousReminder();};
const ERP_ICON_PATHS={menu:'M4 6h16M4 12h16M4 18h16',home:'m3 10 9-7 9 7M5 9v12h14V9M9 21v-7h6v7',people:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M16 3a4 4 0 0 1 0 8M22 21v-2a4 4 0 0 0-3-3.87M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',sale:'M5 3h14v18l-3-2-4 2-4-2-3 2V3ZM8 7h8M8 11h8M8 15h4',payment:'M3 6h18v14H3V6ZM3 10h18M7 16h3M6 3h12',ledger:'M4 3h16v18H4V3ZM8 7h8M8 11h8M8 15h8M8 19h5',rates:'m12 3 9 9-9 9-9-9 9-9ZM7 8h10M9 8c7 0 7 5 0 5l6 5M7 11h10',sun:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1 1M18 18l1 1M5 19l1-1M18 6l1-1',moon:'M21 13a9 9 0 1 1-10-10 7 7 0 0 0 10 10Z',search:'M21 21l-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',settings:'M4 6h16M4 12h16M4 18h16M8 3v6M16 9v6M9 15v6',arrow:'m9 5 7 7-7 7',logout:'M9 3H4v18h5M9 12h12M17 8l4 4-4 4',install:'M12 3v12M7 10l5 5 5-5M4 16v5h16v-5',plans:'M4 4h16v16H4V4ZM4 9h16M8 2v4M16 2v4M8 13h2M14 13h2M8 17h2',estimate:'M4 4h16v16H4V4ZM8 8h8M8 12h8M8 16h5M7 2v4M17 2v4',tagging:'M3 12V5a2 2 0 0 1 2-2h7l9 9-9 9-9-9ZM7 7h.01',chit:'M4 4h16v16H4V4ZM8 8h8M8 12h8M8 16h5'};
function erpIcon(name){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+(ERP_ICON_PATHS[name]||ERP_ICON_PATHS.home)+'"/></svg>';}
function erpIsAdmin(){return !!(session&&goldleafContext?.is_super_admin&&platformPage);}
let erpNavQuery='';
window.erpFilterNavigation=function(query){erpNavQuery=query;const nav=document.getElementById('nav');if(!nav)return;let count=0;nav.querySelectorAll(':scope>button:not(.more-button)').forEach(button=>{const show=button.textContent.toLowerCase().includes(query.trim().toLowerCase());button.classList.toggle('erp-nav-filtered',!show);if(show)count++;});document.getElementById('erpNavEmpty')?.classList.toggle('hidden',!!count);};
window.erpToggleSidebar=function(force){
  if(window.matchMedia('(max-width:760px)').matches){
    const open=typeof force==='boolean'?force:!document.body.classList.contains('erp-mobile-nav-open');
    document.body.classList.toggle('erp-mobile-nav-open',open);
    document.getElementById('erpSidebarToggle')?.setAttribute('aria-expanded',String(open));
    return;
  }
  const collapsed=typeof force==='boolean'?!force:document.body.classList.toggle('erp-sidebar-collapsed');
  if(typeof force==='boolean')document.body.classList.toggle('erp-sidebar-collapsed',collapsed);
  localStorage.setItem('goldleaf-sidebar-collapsed',String(collapsed));
  document.getElementById('erpSidebarToggle')?.setAttribute('aria-expanded',String(!collapsed));
  if(page==='Sales Entry'&&workspaceMode==='retail')requestAnimationFrame(fitRetailSaleScreen);
};
document.addEventListener('click',event=>{
  if(window.matchMedia('(max-width:760px)').matches && document.body.classList.contains('erp-mobile-nav-open')){
    if(event.target.closest?.('#nav button')){
      document.body.classList.remove('erp-mobile-nav-open');
      document.getElementById('erpSidebarToggle')?.setAttribute('aria-expanded','false');
    }
  }
},true);
function erpSyncToolbarTheme(){const button=document.getElementById('erpToolbarTheme');if(button){button.innerHTML=erpIcon(appTheme==='dark'?'sun':'moon');button.setAttribute('aria-label',appTheme==='dark'?'Switch to light theme':'Switch to dark theme');}}
window.erpSyncUpdatePill=function(){
  const pill=document.getElementById('erpUpdatePill');
  if(pill){
    const isPending=typeof window.glIsUpdatePending==='function'?window.glIsUpdatePending():false;
    pill.classList.toggle('hidden',!isPending);
    pill.style.setProperty('display',isPending?'inline-flex':'none','important');
  }
};
window.erpWorkspaceSwitchHtml=function(extraClass=''){
  if((typeof erpIsAdmin==='function'&&erpIsAdmin())||!session||!goldleafContext?.has_access)return '';
  const allowRetail=goldleafContext.is_super_admin||goldleafContext.retail_enabled!==false;
  const allowWholesale=goldleafContext.is_super_admin||goldleafContext.wholesale_enabled!==false;
  if(!allowRetail&&!allowWholesale)return '';
  const singleClass=!allowRetail||!allowWholesale?' erp-mode-single':'';
  return '<nav class="business-mode '+extraClass+singleClass+'" aria-label="Workspace mode">'
    +(allowRetail?'<button type="button" data-mode="retail" class="'+(workspaceMode==='retail'?'active':'')+'" aria-pressed="'+(workspaceMode==='retail')+'" onclick="setWorkspaceMode(\'retail\')">Retail</button>':'')
    +(allowWholesale?'<button type="button" data-mode="wholesale" class="'+(workspaceMode==='wholesale'?'active':'')+'" aria-pressed="'+(workspaceMode==='wholesale')+'" onclick="setWorkspaceMode(\'wholesale\')">Wholesale</button>':'')
    +'</nav>';
};
function erpBuildShell(){
  const side=document.querySelector('.side'),nav=document.getElementById('nav'),main=document.getElementById('app');if(!side||!nav||!main)return;
  if(!session){document.body.classList.add('gl-auth-active');nav.querySelectorAll(':scope>button:not(.active)').forEach(b=>b.remove());return;}document.body.classList.remove('gl-auth-active');
  document.body.classList.toggle('erp-sidebar-collapsed',localStorage.getItem('goldleaf-sidebar-collapsed')!=='false');
  let search=document.getElementById('erpSideSearch');if(!search){search=document.createElement('div');search.id='erpSideSearch';search.className='erp-side-search';search.innerHTML=erpIcon('search')+'<input id="erpNavSearch" type="search" aria-label="Find a page" placeholder="Find a page…" oninput="erpFilterNavigation(this.value)" onkeydown="if(event.key===\'Escape\'){this.value=\'\';erpFilterNavigation(\'\')}"><button type="button" aria-label="Expand navigation" onclick="erpToggleSidebar()">'+erpIcon('search')+'</button>';side.insertBefore(search,nav);}
  let caption=document.getElementById('erpSideCaption');if(!caption){caption=document.createElement('div');caption.id='erpSideCaption';caption.className='erp-side-caption';side.insertBefore(caption,nav);}
  let empty=document.getElementById('erpNavEmpty');if(!empty){empty=document.createElement('p');empty.id='erpNavEmpty';empty.className='erp-nav-empty hidden';empty.textContent='No matching page';nav.after(empty);}
  const searchInput=document.getElementById('erpNavSearch');if(searchInput&&searchInput.value!==erpNavQuery)searchInput.value=erpNavQuery;
  const capText=erpIsAdmin()?'PLATFORM CONTROL':session?(workspaceMode==='retail'?'RETAIL WORKSPACE':'WHOLESALE WORKSPACE'):'WELCOME';
  if(caption.textContent!==capText)caption.textContent=capText;
  const sideCap=caption,sideModeHtml=erpWorkspaceSwitchHtml('erp-side-mode-nav');
  let sideMode=document.getElementById('erpSideMode');
  if(sideCap&&sideModeHtml){if(!sideMode){sideMode=document.createElement('div');sideMode.id='erpSideMode';sideMode.className='erp-side-mode';sideCap.insertAdjacentElement('afterend',sideMode);}if(sideMode.__glHtml!==sideModeHtml){sideMode.__glHtml=sideModeHtml;sideMode.innerHTML=sideModeHtml;}}else sideMode?.remove();
  let sideInstall=document.getElementById('erpSideInstallWrap');if(!sideInstall){sideInstall=document.createElement('div');sideInstall.id='erpSideInstallWrap';sideInstall.className='erp-side-install-wrap';sideInstall.innerHTML='<button type="button" id="erpSideInstallBtn" class="erp-side-install-btn" onclick="installApp()" title="Install Goldleaf on your Desktop"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect><line x1="8" y1="21" x2="16" y2="21"></line><line x1="12" y1="17" x2="12" y2="21"></line></svg><span>Install Desktop App</span></button>';const foot=document.getElementById('cloudState');if(foot)foot.before(sideInstall);else side.append(sideInstall);}sideInstall.hidden=typeof isAppInstalled==='function'&&isAppInstalled();
  nav.querySelectorAll(':scope>button:not(.more-button)').forEach(button=>{const label=button.getAttribute('aria-label')||button.textContent.trim().replace(/^[⌂♙＋↙▤◷◈⚙◇↪]\s*/,''),key=/rate/i.test(label)?'rates':/register|shop|account/i.test(label)?'people':/sale/i.test(label)?'sale':/payment/i.test(label)?'payment':/ledger|summary|history/i.test(label)?'ledger':/setting|access/i.test(label)?'settings':/plan/i.test(label)?'plans':/sign out/i.test(label)?'logout':'home';button.setAttribute('title',label);button.setAttribute('aria-label',label);const nextBtnHtml='<span class="nav-icon">'+erpIcon(key)+'</span><span class="erp-nav-label">'+esc(label)+'</span>';if(button.__glHtml!==nextBtnHtml){button.__glHtml=nextBtnHtml;button.innerHTML=nextBtnHtml;}});erpFilterNavigation(erpNavQuery);
  let backdrop=document.getElementById('erpMobileBackdrop');if(!backdrop){backdrop=document.createElement('div');backdrop.id='erpMobileBackdrop';backdrop.className='erp-mobile-backdrop';side.after(backdrop);}if(!backdrop.onclick)backdrop.onclick=()=>erpToggleSidebar(false);
  let bar=document.getElementById('erpWorkbar');if(!bar){bar=document.createElement('div');bar.id='erpWorkbar';bar.className='erp-workbar';main.before(bar);}
  const admin=erpIsAdmin(),ready=!!(session&&goldleafContext?.has_access),title=admin?(platformPage==='Dashboard'?'Super Admin':platformPage):session?page:'Sign in',rateAction=admin?"platformOpen('Shared rates')":"go('Rate Book')",r=db.rates||{},g24=n(r.gold24),g22=n(r.gold22)||(g24>0?Math.round(g24*22/24):0);
  const shortcuts=ready?(admin?[["Shops & access",'people'],['Users & seats','plans'],['Payments','payment'],['Shared rates','rates'],['Platform reports','estimate']]:[['Register','people'],['Sales Entry','sale'],...(workspaceMode==='retail'?[['Estimation / Quotation','estimate'],['Products','plans'],['Stock & Tagging','tagging'],['Chit','chit'],['Accounts','ledger']]:[['Payments','payment'],['Ledger','ledger']]),['Settings','settings']]):[];
  const updatePending=typeof window.glIsUpdatePending==='function'?window.glIsUpdatePending():false;
  const updateBtnHtml='<button id="erpUpdatePill" type="button" class="erp-update-pill'+(updatePending?'':' hidden')+'" style="'+(updatePending?'display:inline-flex!important':'display:none!important')+'" onclick="glShowUpdatePrompt(\'manual\')" title="The Office Up to Speed Update · Click to view update" aria-label="Version Update">⚡ <span class="erp-update-pill-text">Update</span></button>';
  const nextBarHtml='<div class="erp-bar-left"><button id="erpSidebarToggle" type="button" class="erp-icon-button erp-sidebar-toggle" aria-label="Toggle menu" aria-expanded="'+!document.body.classList.contains('erp-sidebar-collapsed')+'" onclick="erpToggleSidebar()">'+erpIcon('menu')+'<span class="erp-menu-label">Menu</span></button><button type="button" class="erp-page-tab" onclick="'+(admin?"platformOpen('Dashboard')":"go('Dashboard')")+'">'+erpIcon('home')+'<span>'+esc(title)+'</span></button><nav class="erp-shortcuts" aria-label="Quick navigation">'+shortcuts.map(([label,icon])=>'<button type="button" class="erp-icon-button" aria-label="'+esc(label)+'" title="'+esc(label)+'" onclick="'+(admin?'platformOpen(\''+label+'\')':(['Estimation / Quotation','Products','Stock & Tagging','Tagging','Chit'].includes(label)?'rcOpenStandalone(\''+label+'\')':'go(\''+label+'\')'))+'">'+erpIcon(icon)+'</button>').join('')+'</nav></div>'+erpWorkspaceSwitchHtml('erp-workbar-mode')+'<div class="erp-bar-right">'+(ready?'<button type="button" class="erp-rate-chip" aria-label="Open '+(admin?'shared rates':'Rate Book')+'" onclick="'+rateAction+'"><span><small>24K</small><b>'+ (g24>0?g24.toLocaleString('en-IN'):'—')+'</b></span><span><small>22K</small><b>'+ (g22>0?g22.toLocaleString('en-IN'):'—')+'</b></span><span><small>SILVER</small><b>'+ (n(r.silver)>0?n(r.silver).toLocaleString('en-IN'):'—')+'</b></span><small>₹/g</small></button>':'')+updateBtnHtml+'<button id="erpToolbarTheme" type="button" class="erp-icon-button" onclick="toggleTheme()" title="Switch Dark / Night Mode"></button>'+(ready&&!(typeof isAppInstalled==='function'&&isAppInstalled())?'<button type="button" class="erp-icon-button erp-install-shortcut" onclick="installApp()" title="Install Desktop App" aria-label="Install Desktop App">'+erpIcon('install')+'</button>':'')+(session?'<span class="erp-user-badge" title="'+(admin?'Super Admin':goldleafContext?.shop_name||'Shop account')+'">'+(admin?'SA':'G')+'</span><button type="button" class="erp-icon-button erp-toolbar-signout" onclick="platformSignOut()" aria-label="Sign out" title="Sign out">'+erpIcon('logout')+'<span class="erp-signout-label">Sign out</span></button>':'')+'</div>';
  if(bar.__glHtml!==nextBarHtml){bar.__glHtml=nextBarHtml;bar.innerHTML=nextBarHtml;}
  erpSyncToolbarTheme();
  erpSyncUpdatePill();
  const metrics=main.querySelector('.platform-metrics');if(admin&&platformPage==='Dashboard'&&metrics&&!metrics.closest('.erp-admin-overview')){const section=document.createElement('section');section.className='panel erp-admin-overview';section.innerHTML='<div class="erp-panel-heading"><h2>Platform overview</h2><span class="erp-period-tag">All shops</span></div>';metrics.before(section);section.append(metrics);}
}
function erpMetric(label,value,target,tone=''){return '<button type="button" class="erp-metric '+tone+'" onclick="go(\''+target+'\')"><span>'+esc(label)+'</span><b>'+esc(value)+'</b>'+erpIcon('arrow')+'</button>';}
function erpDashboardOverview(){
  const retail=workspaceMode==='retail',type=retail?'customer':'party',accounts=retail?db.customers:db.parties,sales=db.sales.filter(x=>ownerType(x)===type),payments=db.payments.filter(x=>ownerType(x)===type),sum=(rows,fn)=>rows.reduce((total,row)=>total+n(fn(row)),0),grams=v=>fmt(v)+' g',money=rateMoney;
  const receipts=payments.filter(x=>!retail||!(['return','metal'].includes(x.retailKind))),collected=sum(sales,saleCollectionValue)+sum(receipts,accountPaymentValue),goldBalance=sum(accounts,x=>bal(x.id,type)),hallmarkPaid=sum(payments,v2PartyAmountPayment),hallmark=sum(sales,v2HallmarkAmount),collectionFor=method=>sum(sales,x=>v2CollectionByMethod(x,method))+sum(receipts,x=>(x.method||x.kind||'Cash')===method?accountPaymentValue(x):0);
  const financial=retail?[
    ['Purchase value',money(sum(sales,v2SalePurchase)),'Summary'],['Payments collected',money(collected),'Payments'],['Pending balance',money(goldBalance),'Summary','erp-metric-balance'],['Old gold credit',money(sum(sales,x=>x.exchangeAmount)),'Ledger'],['Opening balances',money(sum(accounts,x=>accountOpening(x,type))),'Ledger'],['Registered customers',accounts.length,'Register']
  ]:[['Pure gold payable',grams(sum(sales,accountSaleValue)),'Summary'],['Gold credited',grams(sum(payments,accountPaymentValue)),'Payments'],['Gold balance',grams(goldBalance),'Ledger','erp-metric-balance'],['Hallmark charged',money(hallmark),'Summary'],['Hallmark paid',money(hallmarkPaid),'Payments'],['Hallmark balance',money(sum(accounts,x=>v2PartyAmountCurrent(x.id))),'Ledger','erp-metric-balance']];
  const activity=retail?[
    ['Sales invoices',sales.length,'Sales Entry'],['Gold sold',grams(sum(sales,x=>x.weight)),'Summary'],['Pieces sold',sum(sales,x=>x.pieces),'Summary'],['Old gold received',grams(sum(sales,v2OldGoldWeight)),'Ledger'],['Cash received',money(collectionFor('Cash')),'Payments'],['Cheque received',money(collectionFor('Cheque')),'Payments'],['GPay received',money(collectionFor('GPay')),'Payments'],['Receipt entries',receipts.length+sales.filter(x=>saleCollectionValue(x)>0).length,'Payments']
  ]:[['Sales entries',sales.length,'Sales Entry'],['Gold taken',grams(sum(sales,x=>x.weight)),'Summary'],['Pieces sold',sum(sales,x=>x.pieces),'Summary'],['Payment entries',payments.length,'Payments'],['Metal received',grams(sum(payments,x=>x.kind!=='Cash'?x.weight:0)),'Payments'],['Cash for gold',money(sum(payments,x=>x.kind==='Cash'&&x.cashPurpose!=='hallmark'?x.amount:0)),'Payments'],['Hallmark received',money(hallmarkPaid),'Payments'],['Registered parties',accounts.length,'Register']];
  const actions=[[retail?'Customer register':'Party register','Contact and opening balance','Register','people'],['Sales entry',retail?'Create a customer invoice':'Record gold and hallmark','Sales Entry','sale'],[retail?'Customer payment':'Party payment','Record a receipt','Payments','payment'],['Ledger & reports','Complete transaction history','Ledger','ledger']];
  return '<section class="panel erp-financial-panel"><div class="erp-panel-heading"><h2>'+(retail?'Business balances':'Gold & hallmark balances')+'</h2><span class="erp-period-tag">All records</span></div><div class="erp-financial-grid">'+financial.map(x=>erpMetric(...x)).join('')+'</div></section><div class="erp-dashboard-lower"><section class="panel erp-activity-panel"><div class="erp-panel-heading"><h2>Sales & receipts</h2><button type="button" class="erp-period-tag" onclick="go(\'Summary\')">View summary '+erpIcon('arrow')+'</button></div><div class="erp-activity-grid">'+activity.map(x=>erpMetric(...x)).join('')+'</div></section><section class="panel erp-workspace-hub"><div class="erp-panel-heading"><h2>Workspace actions</h2></div><div class="erp-hub-actions">'+actions.map(([label,detail,target,icon])=>'<button type="button" onclick="go(\''+target+'\')"><span class="erp-hub-icon">'+erpIcon(icon)+'</span><span><b>'+label+'</b><small>'+detail+'</small></span>'+erpIcon('arrow')+'</button>').join('')+'</div></section></div>';
}
const erpPreviousDashboard=window.dash;
window.dash=function(){const source=erpPreviousDashboard(),start=source.indexOf('<div class="cards">'),recent=source.indexOf('<section class="panel"><h2>Recent ');if(start<0||recent<0)return source;let html=source.slice(0,start)+erpDashboardOverview()+source.slice(recent);return html.replace('<section class="panel hint"><b>Balance guide</b>', '<section class="panel hint erp-balance-guide"><b>Balance guide</b>');};
function erpDecorate(){
  if(!session){document.body.classList.add('gl-auth-active');document.getElementById('erpSideSearch')?.remove();document.getElementById('erpSideCaption')?.remove();document.getElementById('erpSideMode')?.remove();document.getElementById('erpWorkbar')?.remove();document.getElementById('nav')?.querySelectorAll(':scope>button:not(.active)')?.forEach(b=>b.remove());return;}document.body.classList.remove('gl-auth-active');document.body.dataset.erp='true';document.body.dataset.erpPage=page;document.body.dataset.erpMode=workspaceMode;const brand=document.querySelector('.brand');const crestSvg=window.glBrandLogoSvg||'<svg class="gl-brand-crest-svg" width="34" height="34" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="glRoyalGold" x1="15" y1="10" x2="105" y2="110" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#FCE79C"/><stop offset="45%" stop-color="#D4AF37"/><stop offset="100%" stop-color="#9A711C"/></linearGradient></defs><circle cx="60" cy="60" r="54" stroke="url(#glRoyalGold)" stroke-width="2.2" stroke-dasharray="4 2" opacity="0.55"/><polygon points="60,8 96,23 111,60 96,97 60,112 24,97 9,60 24,23" stroke="url(#glRoyalGold)" stroke-width="2.5" fill="none"/><path d="M60 20L78 35L60 66L42 35L60 20Z" fill="url(#glRoyalGold)"/><path d="M42 35H78M60 20L51 35L60 66L69 35L60 20Z" stroke="#10231B" stroke-width="1.6"/><path d="M58 72C42 72 26 60 24 42C39 43 52 54 58 72Z" fill="url(#glRoyalGold)"/><path d="M62 72C78 72 94 60 96 42C81 43 68 54 62 72Z" fill="url(#glRoyalGold)"/><path d="M58 88C43 87 31 79 27 65C40 67 51 75 58 88Z" fill="url(#glRoyalGold)" opacity="0.88"/><path d="M62 88C77 87 89 79 93 65C80 67 69 75 62 88Z" fill="url(#glRoyalGold)" opacity="0.88"/><path d="M60 66V98" stroke="url(#glRoyalGold)" stroke-width="3" stroke-linecap="round"/><circle cx="60" cy="101" r="3" fill="#FCE79C"/></svg>';if(brand&&!brand.querySelector('.gl-brand-crest-svg'))brand.innerHTML='<span class="erp-brand-mark" aria-hidden="true">'+crestSvg+'</span><span class="erp-brand-name">Goldleaf<small>JEWELLERY ERP</small></span><button type="button" class="erp-drawer-close" onclick="erpToggleSidebar(false)" aria-label="Close menu">✕</button>';const name=brand?.querySelector('.erp-brand-mark')?.nextElementSibling;name?.classList.add('erp-brand-name');erpBuildShell();erpRefreshDialogState();erpSyncGSTButton();}
const erpPreviousRender=window.render;
window.render=function(){const result=erpPreviousRender();erpDecorate();if(typeof window.glTranslateApp==='function')window.glTranslateApp();return result;};
const erpApplyWorkspaceMode=window.setWorkspaceMode;
window.setWorkspaceMode=function(mode){
  const target=mode==='retail'?'retail':'wholesale';
  if(target===workspaceMode)return;
  if(session&&goldleafContext&&!goldleafContext.is_super_admin&&!goldleafContext[target+'_enabled'])return erpApplyWorkspaceMode(target);
  const existing=document.getElementById('erpWorkspaceConfirm');if(existing)return;
  const from=workspaceMode==='retail'?'Retail':'Wholesale',to=target==='retail'?'Retail':'Wholesale',previousFocus=document.activeElement;
  const overlay=document.createElement('div');overlay.id='erpWorkspaceConfirm';overlay.className='erp-switch-confirm-backdrop';
  overlay.innerHTML='<section class="erp-switch-confirm" role="dialog" aria-modal="true" aria-labelledby="erpSwitchTitle" aria-describedby="erpSwitchMessage"><span class="erp-switch-kicker">GOLDLEAF · WORKSPACE</span><h2 id="erpSwitchTitle">Switch to '+to+'?</h2><p id="erpSwitchMessage">You are viewing '+from+'. Continue to the '+to+' workspace? Check any unfinished entry before switching.</p><div class="erp-switch-actions"><button type="button" data-action="cancel">Stay in '+from+'</button><button type="button" class="primary" data-action="confirm">Switch to '+to+'</button></div></section>';
  const close=()=>{document.removeEventListener('keydown',onKey);overlay.remove();previousFocus?.focus?.({preventScroll:true})};
  const onKey=event=>{if(event.key==='Escape'){event.preventDefault();close()}else if(event.key==='Tab'){const buttons=[...overlay.querySelectorAll('button')],first=buttons[0],last=buttons[buttons.length-1];if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus()}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus()}}};
  overlay.addEventListener('click',event=>{if(event.target===overlay||event.target.closest('[data-action="cancel"]'))close();else if(event.target.closest('[data-action="confirm"]')){close();erpApplyWorkspaceMode(target);if(window.matchMedia('(max-width:760px)').matches)erpToggleSidebar(false)}});
  document.addEventListener('keydown',onKey);document.body.append(overlay);overlay.querySelector('[data-action="cancel"]').focus({preventScroll:true});
};
erpThemeLink.addEventListener('load',()=>{if(page==='Sales Entry'&&workspaceMode==='retail'&&!erpRefreshDialogState())requestAnimationFrame(fitRetailSaleScreen);});
const erpHistoryBase=window.updateHistoryView;
window.updateHistoryView=function(){return erpHistoryBase().replace('Goldleaf v2.4.0','Goldleaf v2.6.0').replace('v2.4.4 · 6 Nov 2026 · Current','v2.4.4 · 6 Nov 2026').replace('<h2>Update history</h2>','<h2>Update history</h2><article class="release-note"><h3>v2.6.0 · 7 Nov 2026 · Current</h3><ul><li>Restored the previous cream, gold and charcoal colours across all workspaces.</li><li>Added a reference-inspired ERP sidebar with page search and collapse, a compact shortcut toolbar, and grouped financial/activity dashboards.</li><li>Dashboard cards open the matching register, entry or report page. Gold grams and cash amounts remain separate.</li></ul></article><article class="release-note"><h3>v2.5.0 · 6 Nov 2026</h3><ul><li>Applied a shared ERP theme to all workspaces.</li><li>Changed optional GST to a compact button beside Old Gold Exchange and protected unsaved invoice entries from background refresh and theme changes.</li></ul></article>');};
render();

(function(){
  const LANG_KEY='goldleaf-lang';
  try{localStorage.removeItem('goldleaf-ng-design');localStorage.removeItem('goldleaf-sidebar-user-toggled');}catch(_){}
  document.documentElement.removeAttribute('data-ng-design');
  document.getElementById('glNgDesignStyles')?.remove();
  document.getElementById('glNgRoyalStyles')?.remove();
  document.getElementById('glDesignSwitcher')?.remove();
  const TA_DICT={
    'Dashboard':'முகப்பு','Sales Entry':'விற்பனை பதிவு','Estimation / Quotation':'மதிப்பீடு / கொட்டேஷன்',
    'Register':'பதிவு','Customer Register':'வாடிக்கையாளர் பதிவு','Party Register':'பார்ட்டி பதிவு',
    'Payments':'கட்டணங்கள்','Ledger':'பேரேடு','Party Ledger':'பார்ட்டி பேரேடு','Customer Ledger':'வாடிக்கையாளர் பேரேடு',
    'Summary':'சுருக்கம்','Reports':'அறிக்கைகள்','Stock & Tagging':'இருப்பு & டேக்கிங்','Tagging':'டேக்கிங்',
    'Products':'பொருட்கள்','Purchases':'கொள்முதல்','Chit':'சீட்டு','Jewel Loan':'நகை கடன்',
    'Accounts':'கணக்குகள்','Rate Book':'விலை பட்டியல்','Settings':'அமைப்புகள்','Update History':'புதுப்பிப்பு மையம்',
    'Update Center':'புதுப்பிப்பு மையம்','CRM & Orders':'ஆர்டர்கள் & CRM','Cost Structure':'செலவு அமைப்பு',
    'Menu':'பட்டியல்','Sign out':'வெளியேறு','Retail':'சில்லறை','Wholesale':'மொத்தம்',
    'Business balances':'வணிக நிலுவைகள்','Gold & hallmark balances':'தங்கம் & ஹால்மார்க் நிலுவைகள்',
    'Sales & receipts':'விற்பனை & வரவுகள்','Workspace actions':'விரைவு செயல்கள்',
    'Recent transactions':'சமீபத்திய பரிவர்த்தனைகள்','All records':'அனைத்து பதிவுகள்',
    'View summary':'சுருக்கம் காண்க','Balance guide':'நிலுவை வழிகாட்டி',
    'Customer register':'வாடிக்கையாளர் பதிவு','Party register':'பார்ட்டி பதிவு',
    'Sales entry':'விற்பனை பதிவு','Customer payment':'வாடிக்கையாளர் கட்டணம்','Party payment':'பார்ட்டி கட்டணம்',
    'Ledger & reports':'பேரேடு & அறிக்கைகள்','Old Gold Exchange':'பழைய தங்கம் மாற்றம்',
    'Old Gold Exchange Details':'பழைய தங்கம் மாற்ற விவரம்','Weight':'எடை','Less Type':'கழிவு வகை',
    'Less':'கழிவு','Net Wt':'நிகர எடை','Pure Rate':'சுத்த விலை','Touch(%)':'டச்(%)',
    'Rate':'விலை','Amount':'தொகை','Remarks':'குறிப்பு','Save':'சேமி','Edit':'திருத்து',
    'Clear':'அழி','Add Item':'பொருள் சேர்','Clear All':'அனைத்தையும் அழி','Delete':'நீக்கு',
    'Print / Save PDF':'பிரிண்ட் / PDF சேமி','WhatsApp Customer':'வாட்ஸ்அப் வாடிக்கையாளர்',
    'New Quotation':'புதிய கொட்டேஷன்','Save Quotation':'கொட்டேஷன் சேமி','Update Quotation':'கொட்டேஷன் புதுப்பி',
    'Convert to Bill':'பில் ஆக மாற்று','Customer':'வாடிக்கையாளர்','Date':'தேதி','Actions':'செயல்கள்',
    'Total':'மொத்தம்','Discount':'தள்ளுபடி','Grand Total':'மொத்தத் தொகை','Balance':'நிலுவை',
    'Search':'தேடு','Close':'மூடு','Cancel':'ரத்து செய்','Update':'புதுப்பி','Check for Updates':'புதுப்பிப்பு சரிபார்',
    'Force Refresh Cache':'முழு ரீஃப்ரெஷ்','Install Update Now':'இப்போது புதுப்பி'
  };
  Object.assign(TA_DICT,{"Remaining":"மீதித் தொகை","Use remaining":"மீதியைத் தள்ளுபடியாகப் பயன்படுத்து","Round payable":"செலுத்தும் தொகையை முழு ரூபாயாக்கு","No round off":"முழுமைப்படுத்த வேண்டாம்","Round up":"மேல் ரூபாய்க்கு","Round down":"கீழ் ரூபாய்க்கு","Round off":"முழுமைப்படுத்தல்","Billing customer *":"பில் வாடிக்கையாளர் *","Delivery customer":"பெறுநர் வாடிக்கையாளர்","Select customer":"வாடிக்கையாளரைத் தேர்வு செய்","Same as billing customer":"பில் வாடிக்கையாளரே","Type name or mobile number":"பெயர் அல்லது மொபைல் எண்ணை உள்ளிடவும்","Search customers by name or mobile number":"பெயர் அல்லது மொபைல் எண் மூலம் வாடிக்கையாளரைத் தேடவும்","No matching customer":"பொருந்தும் வாடிக்கையாளர் இல்லை","Mobile number":"மொபைல் எண்","Phone":"தொலைபேசி","City":"நகரம்","State":"மாநிலம்","Amount":"தொகை","Amount ₹":"தொகை ₹","Weight":"எடை","Gross Weight":"மொத்த எடை","Net Weight":"நிகர எடை","Pieces":"எண்ணிக்கை","Purity":"தூய்மை","Wastage":"சேதாரம்","Making Charge":"செய்கூலி","Payment Method":"பணம் செலுத்தும் முறை","Cash":"ரொக்கம்","Bank":"வங்கி","Cheque":"காசோலை","Receipt":"ரசீது","Reference":"குறிப்பு எண்","Notes":"குறிப்புகள்","Remarks":"குறிப்புகள்","Payment Received":"பெற்ற தொகை","Paid":"செலுத்தியது","Split":"பிரித்துச் செலுத்து","Balance to collect":"வசூலிக்க வேண்டிய தொகை","Sales Bill History":"விற்பனை பில் வரலாறு","Quotation History":"கொட்டேஷன் வரலாறு","Sales Return":"விற்பனைத் திருப்பம்","Old Gold Exchange":"பழைய தங்க மாற்று","Ledger":"பேரேடு","Opening Balance":"தொடக்க இருப்பு","Journal Entry":"நாளேட்டுப் பதிவு","Contra Entry":"பணப் பரிமாற்றப் பதிவு","Bill Entry":"பில் பதிவு","Expenses":"செலவுகள்","Cashbook Report":"ரொக்கப் புத்தக அறிக்கை","Bankbook Report":"வங்கிப் புத்தக அறிக்கை","Trial Balance":"இருப்புச் சோதனை","Balance Sheet":"இருப்புநிலை அறிக்கை","Profit & Loss":"லாப நஷ்டக் கணக்கு","Outstanding Report":"நிலுவை அறிக்கை","Display Columns":"நெடுவரிசைகளைக் காட்டு","Reset":"மீட்டமை","Apply filters":"வடிகட்டிகளைப் பயன்படுத்து","Filters":"வடிகட்டிகள்","From":"தொடக்கம்","To":"முடிவு","Print / PDF":"அச்சிடு / PDF","Download PDF":"PDF பதிவிறக்கம்","Digital Gold":"டிஜிட்டல் தங்கம்","Digital Silver":"டிஜிட்டல் வெள்ளி","Chit Schemes":"சீட்டுத் திட்டங்கள்","New sales bill":"புதிய விற்பனை பில்","Edit sales bill":"விற்பனை பில் திருத்தம்","Customer *":"வாடிக்கையாளர் *","Discount ₹":"தள்ளுபடி ₹","Date & Time *":"தேதி மற்றும் நேரம் *","Add customer":"வாடிக்கையாளரைச் சேர்","＋ Add customer":"＋ வாடிக்கையாளரைச் சேர்","Item Entry Mode":"பொருள் பதிவு முறை","Save Changes":"மாற்றங்களைச் சேமி","Today":"இன்று","Active":"செயலில்","Closed":"முடிந்தது","Matured":"முதிர்வடைந்தது","All":"அனைத்தும்","Status":"நிலை","Delete":"நீக்கு","View":"பார்","Edit":"திருத்து","Save":"சேமி","Clear":"அழி","Create":"உருவாக்கு","Sign in":"உள்நுழை","Email":"மின்னஞ்சல்","Password":"கடவுச்சொல்","Customer App Access":"வாடிக்கையாளர் செயலி அணுகல்"});
  const origText=new WeakMap(),translatedText=new WeakMap();
  function getLang(){try{return localStorage.getItem(LANG_KEY)==='ta'?'ta':'en';}catch(_){return 'en';}}
  const originalAttributes=new WeakMap();
  function translateAttributes(node,lang){
    let originals=originalAttributes.get(node);
    for(const name of ['placeholder','title','aria-label']){
      const current=node.getAttribute(name);
      if(current===null)continue;
      const previous=originals?.[name];
      const base=previous&&current===previous.translated?previous.base:current;
      const translated=Object.hasOwn(TA_DICT,base)?TA_DICT[base]:base;
      const next=lang==='ta'?translated:base;
      if(next===current)continue;
      if(!originals){originals={};originalAttributes.set(node,originals)}
      originals[name]={base,translated};
      node.setAttribute(name,next);
    }
  }
  function translateNode(node,lang){
    if(node.nodeType===3){
      const cur=node.nodeValue;
      if(!cur||!cur.trim())return;
      if(!origText.has(node)||(cur!==origText.get(node)&&cur!==translatedText.get(node))){
        origText.set(node,cur);
      }
      const base=origText.get(node);
      if(lang==='en'){if(cur!==base)node.nodeValue=base;return;}
      const trimmed=base.trim();
      const hit=Object.hasOwn(TA_DICT,trimmed)?TA_DICT[trimmed]:null;
      if(hit){
        const lead=base.match(/^\s*/)[0],trail=base.match(/\s*$/)[0];
        const next=lead+hit+trail;
        translatedText.set(node,next);
        if(node.nodeValue!==next)node.nodeValue=next;
      }
    }else if(node.nodeType===1){
      const tag=node.tagName;
      if(tag==='SCRIPT'||tag==='STYLE'||tag==='CODE'||tag==='GL-ANGULAR-SHELL'||tag==='SVG'||tag==='svg'||node.namespaceURI==='http://www.w3.org/2000/svg'||node.classList?.contains('gl-ng-ico')||node.id==='glLangSwitcher'||node.id==='glDesignSwitcher')return;
      translateAttributes(node,lang);
      if(tag==='INPUT'||tag==='TEXTAREA')return;
      if(tag==='OPTION'&&!node.hasAttribute('value')&&lang==='ta'&&Object.hasOwn(TA_DICT,node.textContent.trim())){
        node.value=node.value;
      }
      for(let c=node.firstChild;c;c=c.nextSibling)translateNode(c,lang);
    }
  }
  function ensureLangSwitcher(){
    const side=document.querySelector('.side');
    if(!side)return;
    let box=document.getElementById('glLangSwitcher');
    const lang=getLang();
    if(!box){
      box=document.createElement('div');
      box.id='glLangSwitcher';
      box.style.cssText='margin:10px 8px 6px;padding:4px;border-radius:10px;border:1px solid rgba(189,151,97,.32);background:rgba(0,0,0,.08);display:grid;grid-template-columns:1fr 1fr;gap:4px';
      box.innerHTML='<button type="button" data-gl-lang="en" style="min-height:30px;padding:4px 6px;font-size:11px;font-weight:700;border-radius:7px;border:0;cursor:pointer">EN</button><button type="button" data-gl-lang="ta" style="min-height:30px;padding:4px 6px;font-size:11px;font-weight:700;border-radius:7px;border:0;cursor:pointer">தமிழ்</button>';
      box.addEventListener('click',e=>{
        const btn=e.target.closest('[data-gl-lang]');
        if(!btn)return;
        window.glSetLanguage(btn.dataset.glLang);
      });
      const foot=side.querySelector('.foot');
      if(foot)side.insertBefore(box,foot);else side.appendChild(box);
    }
    box.querySelectorAll('[data-gl-lang]').forEach(btn=>{
      const active=btn.dataset.glLang===lang;
      btn.style.background=active?'#194735':'transparent';
      btn.style.color=active?'#fff':'inherit';
    });
  }
  let translating=false,hasAppliedTamil=(getLang()==='ta'),lastRouteKey='';
  window.glTranslateApp=function(){
    if(translating)return;
    translating=true;
    try{
      ensureLangSwitcher();
      const lang=getLang();
      document.documentElement.lang=lang==='ta'?'ta':'en';
      if(lang==='ta'){
        hasAppliedTamil=true;
        if(document.body)translateNode(document.body,'ta');
      }else if(hasAppliedTamil){
        hasAppliedTamil=false;
        if(document.body)translateNode(document.body,'en');
      }
      const routeKey=(typeof page!=='undefined'?page:'')+':'+(typeof workspaceMode!=='undefined'?workspaceMode:'')+':'+(typeof platformPage!=='undefined'?platformPage:'');
      if(lastRouteKey&&lastRouteKey!==routeKey){
        const main=document.getElementById('app');
        if(main&&!document.body.classList.contains('printing-customer-bill')){
          main.classList.remove('gl-route-enter');
          void main.offsetWidth;
          main.classList.add('gl-route-enter');
        }
      }
      lastRouteKey=routeKey;
    }finally{translating=false;}
  };
  window.glSetLanguage=function(lang){
    const next=lang==='ta'?'ta':'en';
    try{localStorage.setItem(LANG_KEY,next);}catch(_){}
    if(next==='en')hasAppliedTamil=true;
    window.glTranslateApp();
    try{window.dispatchEvent(new CustomEvent('gl:lang',{detail:{lang:next}}));}catch(_){}
  };
  let timer=null;
  const obs=new MutationObserver(()=>{
    if(translating)return;
    const isTa=(getLang()==='ta');
    if(!isTa&&document.getElementById('glLangSwitcher'))return;
    clearTimeout(timer);
    timer=setTimeout(()=>{window.glTranslateApp();},60);
  });
  window.addEventListener('DOMContentLoaded',()=>{
    const style=document.createElement('style');
    style.textContent='html:lang(ta) body{font-family:"Noto Sans Tamil","Nirmala UI",system-ui,sans-serif}html:lang(ta) body[data-erp] #nav button span:last-child,html:lang(ta) body[data-erp] #app :is(label,button,th,summary){line-height:1.45!important;overflow-wrap:anywhere}html:lang(ta) body[data-erp] #app :is(button,label,th,summary){white-space:normal}html:lang(ta) body[data-erp] #app select{max-width:100%}html:lang(ta) body[data-erp] #app :is(.rc-pos-labels-row,.rc-quote-meta-card,.rb-field){min-width:0}';
    document.head.appendChild(style);
    window.glTranslateApp();
    if(document.body)obs.observe(document.body,{childList:true,characterData:true,subtree:true});
  });
})();

