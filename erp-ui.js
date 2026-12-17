// Shared ERP presentation and reliable Retail entry dialogs.
const erpThemeLink=document.getElementById('glErpThemeLink')||(()=>{const l=document.createElement('link');l.id='glErpThemeLink';l.rel='stylesheet';l.href='./erp-theme.css?v=2.39.09';document.head.append(l);return l;})();
window.toggleTheme=function(){appTheme=appTheme==='dark'?'light':'dark';document.documentElement.dataset.theme=appTheme;localStorage.setItem('goldleaf-theme',appTheme);document.querySelectorAll('[onclick="toggleTheme()"]') .forEach(button=>{button.textContent=appTheme==='dark'?'☀'+(button.closest('.retail-sale-tools')?'':' Light'):'☾'+(button.closest('.retail-sale-tools')?'':' Dark');button.setAttribute('aria-label',appTheme==='dark'?'Switch to light theme':'Switch to dark theme');});erpSyncToolbarTheme();};
function erpMarkEntryDirty(form=document.getElementById('customerSaleForm')){if(form?.dataset)form.dataset.entryDirty='1';}
for(const eventName of ['input','change'])document.addEventListener(eventName,event=>{const form=event.target.closest?.('#customerSaleForm,#rcTagBatchForm,#rcEstimateForm,#app form:not(.gl-no-dirty)');if(form&&!event.target.closest?.('input[type="search"]'))erpMarkEntryDirty(form);},true);
document.addEventListener('submit',event=>{const form=event.target.closest?.('form[data-entry-dirty="1"]');if(form)delete form.dataset.entryDirty;},true);
const erpPreviousEditCheck=window.v2HasFocusedEdit;
window.v2HasFocusedEdit=function(){const ae=document.activeElement;if(ae&&ae.matches&&ae.matches('input:not([type="search"]),textarea,select,[contenteditable="true"]'))return true;if(document.querySelector('.retail-modal-backdrop:not(.hidden),.platform-dialog-backdrop'))return true;return erpPreviousEditCheck()||document.body.classList.contains('retail-entry-dialog-open')||!!document.querySelector('#customerSaleForm[data-entry-dirty="1"],#rcTagBatchForm[data-entry-dirty="1"],#rcEstimateForm[data-entry-dirty="1"],#app form[data-entry-dirty="1"],#erpNavSearch:focus');};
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
const ERP_ICON_PATHS={
  menu:'M4 6h16M4 12h16M4 18h16',
  home:'m3 10 9-7 9 7M5 9v12h14V9M9 21v-7h6v7',
  dashboard:'<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  shops:'<path d="M3 9l2-5h14l2 5"/><path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/><path d="M5 12v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8"/><path d="M9 21v-6h6v6"/>',
  shopAdd:'<path d="M3 21h12"/><path d="M5 21V7l8-4v18"/><path d="M19 8v6"/><path d="M16 11h6"/><path d="M9 9h.01M9 13h.01"/>',
  users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  roles:'<circle cx="7.5" cy="15.5" r="4.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/>',
  people:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M16 3a4 4 0 0 1 0 8M22 21v-2a4 4 0 0 0-3-3.87M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  sale:'M5 3h14v18l-3-2-4 2-4-2-3 2V3ZM8 7h8M8 11h8M8 15h4',
  payment:'<rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/><line x1="6" y1="15" x2="10" y2="15"/>',
  ledger:'M4 3h16v18H4V3ZM8 7h8M8 11h8M8 15h8M8 19h5',
  rates:'<polygon points="6 3 18 3 22 9 12 22 2 9"/><line x1="2" y1="9" x2="22" y2="9"/><line x1="12" y1="3" x2="12" y2="22"/>',
  bell:'<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
  shield:'<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/>',
  reports:'<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
  external:'<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>',
  bolt:'<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
  sun:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1 1M18 18l1 1M5 19l1-1M18 6l1-1',
  moon:'M21 13a9 9 0 1 1-10-10 7 7 0 0 0 10 10Z',
  search:'M21 21l-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
  settings:'M4 6h16M4 12h16M4 18h16M8 3v6M16 9v6M9 15v6',
  arrow:'m9 5 7 7-7 7',
  logout:'M9 3H4v18h5M9 12h12M17 8l4 4-4 4',
  install:'M12 3v12M7 10l5 5 5-5M4 16v5h16v-5',
  plans:'<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 12 12 17 22 12"/><polyline points="2 17 12 22 22 17"/>',
  estimate:'M4 4h16v16H4V4ZM8 8h8M8 12h8M8 16h5M7 2v4M17 2v4',
  tagging:'M3 12V5a2 2 0 0 1 2-2h7l9 9-9 9-9-9ZM7 7h.01',
  chit:'M4 4h16v16H4V4ZM8 8h8M8 12h8M8 16h5'
};
function erpIcon(name){const body=ERP_ICON_PATHS[name]||ERP_ICON_PATHS.home;return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(body.charAt(0)==='<'?body:('<path d="'+body+'"/>'))+'</svg>';}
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
function erpSyncToolbarTheme(){
  const icon=erpIcon(appTheme==='dark'?'sun':'moon');
  const lbl=appTheme==='dark'?'Switch to light theme':'Switch to dark theme';
  const b1=document.getElementById('erpToolbarTheme');if(b1){b1.innerHTML=icon;b1.setAttribute('aria-label',lbl);b1.setAttribute('title',lbl);}
  const b2=document.getElementById('glProfileThemeBtn');if(b2){b2.innerHTML=icon;b2.setAttribute('aria-label',lbl);b2.setAttribute('title',lbl);}
}
window.erpSyncUpdatePill=function(){
  const pill=document.getElementById('erpUpdatePill');
  if(pill){
    const isPending=typeof window.glShouldShowUpdatePill==='function'
      ? window.glShouldShowUpdatePill()
      : (typeof window.glIsUpdatePending==='function'?window.glIsUpdatePending():false);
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
  nav.querySelectorAll(':scope>button:not(.more-button)').forEach(button=>{const label=(button.getAttribute('aria-label')||button.querySelector('.erp-nav-label')?.textContent||button.textContent).trim().replace(/^(?:[\u2190-\u2BFF\uFE0F]|[\uD83C-\uDBFF][\uDC00-\uDFFF])+\s*/u,''),explicitKey=button.dataset.erpIcon||'',key=explicitKey||(/rate/i.test(label)?'rates':/create shop/i.test(label)?'shopAdd':/shops?\s*&/i.test(label)?'shops':/user|seat/i.test(label)?'users':/role|permission/i.test(label)?'roles':/announcement/i.test(label)?'bell':/audit|security|super admin/i.test(label)?'shield':/report/i.test(label)?'reports':/customer app/i.test(label)?'external':/register|shop|account/i.test(label)?'people':/sale/i.test(label)?'sale':/payment/i.test(label)?'payment':/ledger|summary|history/i.test(label)?'ledger':/setting|access/i.test(label)?'settings':/plan/i.test(label)?'plans':/sign out/i.test(label)?'logout':/dashboard/i.test(label)?'dashboard':'home');button.setAttribute('title',label);button.setAttribute('aria-label',label);const nextBtnHtml='<span class="nav-icon">'+erpIcon(key)+'</span><span class="erp-nav-label">'+esc(label)+'</span>';if(button.__glHtml!==nextBtnHtml){button.__glHtml=nextBtnHtml;button.innerHTML=nextBtnHtml;}});erpFilterNavigation(erpNavQuery);
  let backdrop=document.getElementById('erpMobileBackdrop');if(!backdrop){backdrop=document.createElement('div');backdrop.id='erpMobileBackdrop';backdrop.className='erp-mobile-backdrop';side.after(backdrop);}if(!backdrop.onclick)backdrop.onclick=()=>erpToggleSidebar(false);
  let bar=document.getElementById('erpWorkbar');if(!bar){bar=document.createElement('div');bar.id='erpWorkbar';bar.className='erp-workbar';main.before(bar);}
  const admin=erpIsAdmin(),ready=!!(session&&goldleafContext?.has_access),title=admin?(platformPage==='Dashboard'?'Super Admin':platformPage):session?page:'Sign in',rateAction=admin?"platformOpen('Shared rates')":"glOpenQuickRateModal()",r=db.rates||{},g24=n(r.gold24),g22=n(r.gold22)||(g24>0?Math.round(g24*22/24):0),slv=n(r.silverBoard)||n(r.silver),dia=n(r.diamond)||n(r.diamondRate);
  const appCfg=(typeof window.rgaGetAppConfig==='function'?window.rgaGetAppConfig():((db.retailDocuments||[]).find(d=>d&&(d.kind==='retail-app-config'||d.type==='retail-app-config'))||{}));
  const isMob=window.matchMedia('(max-width:760px)').matches;
  const want24=appCfg.headerRatesCustomized?!!appCfg.show24kHeader:!isMob;
  const want22=appCfg.headerRatesCustomized?!!appCfg.show22kHeader:true;
  const wantSlv=appCfg.headerRatesCustomized?!!appCfg.showSilverHeader:true;
  const wantDia=!!appCfg.showDiamondRateHeader;
  const rateSpans=[];
  const mkRateSpan=(code,val,fieldKey)=>admin
    ? ('<span><small>'+code+'</small><b>'+(val>0?val.toLocaleString('en-IN'):'—')+'</b></span>')
    : ('<span onclick="event.stopPropagation();glOpenQuickRateModal(\''+fieldKey+'\')"><small>'+code+'</small><b>'+(val>0?val.toLocaleString('en-IN'):'—')+'</b></span>');
  if(want24)rateSpans.push(mkRateSpan('24K',g24,'gold22'));
  if(want22)rateSpans.push(mkRateSpan('22K',g22,'gold22'));
  if(wantSlv)rateSpans.push(mkRateSpan('SILVER',slv,'silverBoard'));
  if(wantDia)rateSpans.push(mkRateSpan('DIA',dia,'gold22'));
  if(!rateSpans.length)rateSpans.push(mkRateSpan('22K',g22,'gold22'),mkRateSpan('SILVER',slv,'silverBoard'));
  const rateChipHtml=ready?'<div role="group" class="erp-rate-chip" aria-label="Board rates · '+(admin?'shared rates':'click Gold or Silver to edit')+'"'+(admin?' onclick="platformOpen(\'Shared rates\')"':' onclick="glOpenQuickRateModal(\'gold22\')"')+'>'+rateSpans.join('')+'<small>₹/g</small></div>':'';
  const shortcuts=ready?(admin?[['Shops & access','shops'],['Create shop','shopAdd'],['Users & seats','users'],['Payments','payment'],['Shared rates','rates'],['Audit & security','shield'],['Platform reports','reports']]:[['Register','people'],['Sales Entry','sale'],...(workspaceMode==='retail'?[['Estimation / Quotation','estimate'],['Products','plans'],['Stock & Tagging','tagging'],['Chit','chit'],['Accounts','ledger']]:[['Payments','payment'],['Ledger','ledger']]),['Settings','settings']]):[];
  const updatePending=typeof window.glShouldShowUpdatePill==='function'
    ? window.glShouldShowUpdatePill()
    : (typeof window.glIsUpdatePending==='function'?window.glIsUpdatePending():false);
  const updateBtnHtml='<button id="erpUpdatePill" type="button" class="erp-update-pill'+(updatePending?'':' hidden')+'" style="'+(updatePending?'display:inline-flex!important':'display:none!important')+'" onclick="glShowUpdatePrompt(\'waiting\')" title="New Update Available · Choose Update Now or Update Later" aria-label="Update Available"><span class="gl-upd-ico" aria-hidden="true">'+erpIcon('bolt')+'</span><span class="erp-update-pill-text">Update</span></button>';
  const navExpanded=isMob?document.body.classList.contains('erp-mobile-nav-open'):!document.body.classList.contains('erp-sidebar-collapsed');
  const humanSvg='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>';
  const pageTabIcon=admin?({Dashboard:'dashboard','Shops & access':'shops','Create shop':'shopAdd','Users & seats':'users','Roles & permissions':'roles',Payments:'payment','Subscription plans':'plans','Shared rates':'rates',Announcements:'bell','Audit & security':'shield','Platform reports':'reports'}[platformPage]||'shield'):'home';
  const nextBarHtml='<div class="erp-bar-left"><button id="erpSidebarToggle" type="button" class="erp-icon-button erp-sidebar-toggle" aria-label="Toggle menu" title="Toggle menu" aria-expanded="'+navExpanded+'" onclick="erpToggleSidebar()">'+erpIcon('menu')+'</button><button type="button" class="erp-page-tab" onclick="'+(admin?"platformOpen('Dashboard')":"go('Dashboard')")+'">'+erpIcon(pageTabIcon)+'<span>'+esc(title)+'</span></button><nav class="erp-shortcuts" aria-label="Quick navigation">'+shortcuts.map(([label,icon])=>'<button type="button" class="erp-icon-button" aria-label="'+esc(label)+'" title="'+esc(label)+'" onclick="'+(admin?'platformOpen(\''+label+'\')':(['Estimation / Quotation','Products','Stock & Tagging','Tagging','Chit'].includes(label)?'rcOpenStandalone(\''+label+'\')':'go(\''+label+'\')'))+'">'+erpIcon(icon)+'</button>').join('')+'</nav></div><div class="erp-bar-right">'+rateChipHtml+updateBtnHtml+(ready&&!(typeof isAppInstalled==='function'&&isAppInstalled())?'<button type="button" class="erp-icon-button erp-install-shortcut" onclick="installApp()" title="Install Desktop App" aria-label="Install Desktop App">'+erpIcon('install')+'</button>':'')+(session?'<button id="glProfileMenuBtn" type="button" class="erp-user-badge" style="cursor:pointer" aria-label="User Profile Menu" title="My Profile · Lock · Theme · Sign out" onclick="event.stopPropagation();glToggleProfileMenu()">'+humanSvg+'</button>':'')+'</div>';
  if(bar.__glHtml!==nextBarHtml){bar.__glHtml=nextBarHtml;bar.innerHTML=nextBarHtml;}
  erpSyncToolbarTheme();
  erpSyncUpdatePill();
  if(ready&&(admin||typeof window.glShopHasFeature!=='function'||window.glShopHasFeature('announcements'))){
    const brRight=bar.querySelector('.erp-bar-right');
    if(brRight&&!document.getElementById('glAnnBellBtn')){
      const bell=document.createElement('button');
      bell.id='glAnnBellBtn';bell.type='button';bell.className='erp-icon-button';
      bell.title='Announcements & Notifications';bell.setAttribute('aria-label','Announcements & Notifications');
      bell.innerHTML=erpIcon('bell');bell.onclick=()=>window.glOpenNotificationsPanel?window.glOpenNotificationsPanel('All'):window.glOpenAnnouncements?.();
      brRight.prepend(bell);
    }
    window.glSyncBellBadge?.();
  }
  if(typeof window.glApplyTrialWatermark==='function')window.glApplyTrialWatermark();
  const metrics=main.querySelector('.platform-metrics');if(admin&&platformPage==='Dashboard'&&metrics&&!metrics.closest('.erp-admin-overview')){const section=document.createElement('section');section.className='panel erp-admin-overview';section.innerHTML='<div class="erp-panel-heading"><h2><span class="gl-sa-sec-ico">'+erpIcon('dashboard')+'</span><span>Platform Overview</span></h2><span class="erp-period-tag">Click any card to inspect</span></div>';metrics.before(section);section.append(metrics);}
}
window.glOpenQuickRateModal = function(focusField) {
  const panelId = 'glQuickRateModal';
  document.getElementById(panelId)?.remove();
  const r = db.rates || {};
  const cur22 = n(r.gold22) || (n(r.gold24) > 0 ? Math.round(n(r.gold24) * 22 / 24) : '');
  const curSlv = n(r.silverBoard) || n(r.silver) || '';
  const updatedStr = r.updatedAt ? new Date(r.updatedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) + ' IST' : 'Not updated yet';
  const html = '<div id="' + panelId + '" class="retail-modal-backdrop gl-qrate-backdrop" role="dialog" aria-modal="true" aria-label="Quick Board Rate Update">'
    + '<style>'
    + '.gl-qrate-backdrop{position:fixed;inset:0;z-index:2147482510;background:rgba(12,22,18,.54);backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center;padding:12px;overflow-y:auto;box-sizing:border-box;-webkit-tap-highlight-color:transparent!important}'
    + '.gl-qrate-card{display:flex;flex-direction:column;width:min(410px,100%);max-height:90dvh;margin:auto;background:var(--white,#fff);color:var(--ink,#13251c);border:1px solid rgba(182,137,40,.42);border-radius:16px;box-shadow:0 22px 54px rgba(10,20,15,.34);overflow:hidden;box-sizing:border-box;-webkit-tap-highlight-color:transparent!important}'
    + '.gl-qrate-head{flex:0 0 auto;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 15px;background:linear-gradient(135deg,#0f3524 0%,#184d35 65%,#206144 100%);color:#fff}'
    + '.gl-qrate-head-l{display:flex;align-items:center;gap:10px;min-width:0}'
    + '.gl-qrate-ico{width:34px;height:34px;border-radius:10px;background:rgba(212,175,55,.22);border:1px solid rgba(212,175,55,.5);display:grid;place-items:center;font-size:17px;flex-shrink:0}'
    + '.gl-qrate-title{font-size:14.5px;font-weight:800;color:#fff;line-height:1.2}'
    + '.gl-qrate-sub{font-size:11px;color:#bbf7d0;margin-top:2px}'
    + '.gl-qrate-x{width:28px;height:28px;min-width:28px;min-height:28px;padding:0;border-radius:8px;border:1px solid rgba(255,255,255,.28);background:rgba(255,255,255,.12);color:#fff;font-size:16px;display:grid;place-items:center;cursor:pointer}'
    + '.gl-qrate-form{flex:1 1 auto;min-height:0;overflow-y:auto;padding:15px 15px 13px;display:grid;gap:12px;box-sizing:border-box}'
    + '.gl-qrate-field{display:flex;flex-direction:column;gap:4px;margin:0;-webkit-tap-highlight-color:transparent!important}'
    + '.gl-qrate-field>label{font-size:11.5px;font-weight:750;color:var(--muted,#4b5e54);cursor:default;user-select:none}'
    + '.gl-qrate-field input{width:100%;box-sizing:border-box;height:42px;min-height:42px;padding:6px 12px;border-radius:10px;border:1.5px solid var(--line,#d8cfbe);background:var(--white,#fff);color:var(--ink,#13251c);font-size:16px;font-weight:800;outline:none!important;box-shadow:none!important}'
    + '.gl-qrate-field input:focus{outline:none!important;border-color:#0f4c32!important;box-shadow:none!important}'
    + '.gl-qrate-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;padding-top:10px;border-top:1px dashed var(--line,#e2d9c6);flex-wrap:wrap}'
    + '.gl-qrate-link{background:none;border:0;color:#0f4c32;font-size:11.8px;font-weight:750;cursor:pointer;padding:4px 2px;text-decoration:underline}'
    + '.gl-qrate-btns{display:flex;gap:8px}'
    + '.gl-qrate-btns button{min-height:36px;height:36px;padding:0 14px;border-radius:9px;font-size:12.5px;font-weight:750;cursor:pointer}'
    + '.gl-qrate-cancel{border:1px solid var(--line,#d8cfbe);background:var(--paper,#faf8f3);color:var(--ink,#1f2622)}'
    + '.gl-qrate-save{border:0;background:linear-gradient(135deg,#0f4c32,#196846);color:#fff;box-shadow:0 4px 12px rgba(15,76,50,.25)}'
    + 'html[data-theme="dark"] .gl-qrate-card{background:#1b2420;color:#eef5f0;border-color:rgba(212,175,55,.35)}'
    + 'html[data-theme="dark"] .gl-qrate-field>label{color:#a8beb1}'
    + 'html[data-theme="dark"] .gl-qrate-field input{background:#131b18;color:#f3efe6;border-color:#35443d}'
    + 'html[data-theme="dark"] .gl-qrate-field input:focus{border-color:#d4af37!important}'
    + 'html[data-theme="dark"] .gl-qrate-link{color:#86efac}'
    + 'html[data-theme="dark"] .gl-qrate-cancel{background:#25312c;color:#eef5f0;border-color:#3b4b43}'
    + '</style>'
    + '<section class="gl-qrate-card">'
    + '<header class="gl-qrate-head">'
    + '<div class="gl-qrate-head-l"><span class="gl-qrate-ico">₹</span><div><div class="gl-qrate-title">Today’s Board Rates</div><div class="gl-qrate-sub">Last updated: ' + esc(updatedStr) + '</div></div></div>'
    + '<button type="button" class="gl-qrate-x" aria-label="Close" onclick="document.getElementById(\'' + panelId + '\')?.remove()">×</button>'
    + '</header>'
    + '<form id="glQuickRateForm" class="gl-qrate-form" onsubmit="glSaveQuickRates(event)">'
    + '<div class="gl-qrate-field"><label for="glQrGold22">🪙 22K Gold Board Rate (₹ / gram) *</label><input id="glQrGold22" name="gold22" type="number" step="0.01" min="1" required placeholder="e.g. 11550" value="' + esc(cur22) + '"></div>'
    + '<div class="gl-qrate-field"><label for="glQrSilverBoard">⚪ Silver Board Rate (₹ / gram) *</label><input id="glQrSilverBoard" name="silverBoard" type="number" step="0.01" min="1" required placeholder="e.g. 175" value="' + esc(curSlv) + '"></div>'
    + '<div class="gl-qrate-foot">'
    + '<button type="button" class="gl-qrate-link" onclick="document.getElementById(\'' + panelId + '\')?.remove();go(\'Rate Book\')">Full Rate Book ↗</button>'
    + '<div class="gl-qrate-btns">'
    + '<button type="button" class="gl-qrate-cancel" onclick="document.getElementById(\'' + panelId + '\')?.remove()">Cancel</button>'
    + '<button type="submit" class="gl-qrate-save">✓ Save Rates</button>'
    + '</div></div>'
    + '</form></section></div>';
  document.body.insertAdjacentHTML('beforeend', html);
  const modalEl = document.getElementById(panelId);
  modalEl?.addEventListener('pointerdown', ev => { if (ev.target === modalEl) modalEl.remove(); });
  const targetName = focusField === 'silverBoard' ? 'silverBoard' : 'gold22';
  setTimeout(() => {
    const inp = document.querySelector('#glQuickRateForm input[name="' + targetName + '"]');
    if (inp) { inp.focus({ preventScroll: true }); inp.select?.(); }
  }, 40);
};
window.glRefreshLiveRateBar = function() {
  try {
    const chip = document.querySelector('#erpWorkbar .erp-rate-chip');
    if (!chip || typeof db === 'undefined' || !db) return;
    const r = db.rates || {};
    const g24 = n(r.gold24);
    const g22 = n(r.gold22) || (g24 > 0 ? Math.round(g24 * 22 / 24) : 0);
    const slv = n(r.silverBoard) || n(r.silver);
    const dia = n(r.diamond) || n(r.diamondRate);
    chip.querySelectorAll('span').forEach(sp => {
      const code = (sp.querySelector('small')?.textContent || '').trim().toUpperCase();
      const b = sp.querySelector('b');
      if (!b) return;
      if (code === '24K') b.textContent = g24 > 0 ? g24.toLocaleString('en-IN') : '—';
      else if (code === '22K') b.textContent = g22 > 0 ? g22.toLocaleString('en-IN') : '—';
      else if (code === 'SILVER') b.textContent = slv > 0 ? slv.toLocaleString('en-IN') : '—';
      else if (code === 'DIA') b.textContent = dia > 0 ? dia.toLocaleString('en-IN') : '—';
    });
  } catch (_) {}
};
window.glSaveQuickRates = async function(e) {
  e.preventDefault();
  const f = new FormData(e.target);
  const g22 = n(f.get('gold22')), slvBoard = n(f.get('silverBoard'));
  if (g22 <= 0 || slvBoard <= 0) return say('Enter valid 22K Gold Board Rate and Silver Board Rate.');
  const prev = db.rates || {};
  const g24 = Math.round((g22 * 24 / 22) * 100) / 100;
  const g18 = Math.round((g24 * 18 / 24) * 100) / 100;
  const g14 = Math.round((g24 * 14 / 24) * 100) / 100;
  const now = new Date();
  const isoNow = now.toISOString();
  const parts = typeof istDateTime === 'function' ? istDateTime(now) : { date: isoNow.slice(0, 10), time: now.toTimeString().slice(0, 5) };
  const hr = Number(String(parts.time || '12:00').slice(0, 2));
  const timeSlot = hr < 14 ? 'AM' : 'PM';
  const live = typeof goldleafContext !== 'undefined' ? (goldleafContext?.shared_rates_enabled !== false) : false;
  const actor = String((typeof session !== 'undefined' && session?.user?.email) || (typeof goldleafContext !== 'undefined' && goldleafContext?.role) || 'shop');
  const rates = Object.assign({}, prev, {
    gold24: g24,
    gold24Cash: n(prev.gold24Cash) > 0 ? n(prev.gold24Cash) : g24,
    gold22: g22,
    gold18: g18,
    gold14: g14,
    oldGold: n(prev.oldGold) > 0 && n(prev.oldGold) !== n(prev.gold22) ? n(prev.oldGold) : g22,
    silver: n(prev.silver) > 0 && n(prev.silver) !== n(prev.silverBoard) ? n(prev.silver) : slvBoard,
    silverBoard: slvBoard,
    diamond: n(prev.diamond) || 0,
    oldSilver: n(prev.oldSilver) || slvBoard,
    entryDate: parts.date,
    entrySlot: timeSlot,
    updatedAt: isoNow,
    updatedBy: actor
  });
  // Persist into BOTH db.shopRates AND db.rates so Admin, Staff, or ANY user updating Board Rate syncs across ALL laptops, desktops & mobiles!
  db.shopRates = Object.assign({
    enabled: true,
    sharedUpdatedAt: live ? String(db.sharedRates?.updatedAt || '') : ''
  }, rates);
  db.rates = Object.assign({}, rates);
  try { localStorage.setItem('goldleaf-cached-public-rates', JSON.stringify(rates)); } catch (_) {}
  if (!Array.isArray(db.rateHistory)) db.rateHistory = [];
  db.rateHistory.unshift({ id: crypto.randomUUID(), date: parts.date, time: parts.time, slot: timeSlot, createdAt: isoNow, updatedBy: actor, rates: Object.assign({}, rates) });
  db.rateHistory = db.rateHistory.slice(0, 100);
  document.getElementById('glQuickRateModal')?.remove();
  window.glRefreshLiveRateBar?.();
  // Instant <200ms cross-device broadcast BEFORE full-ledger DB push finishes, plus post-push confirmation!
  window.glBroadcastShopRates?.(db.shopRates, db.rates);
  await save();
  if (window.v2PushPromise) await window.v2PushPromise;
  else if (typeof window.pushCloud === 'function') await window.pushCloud();
  window.glBroadcastShopRates?.(db.shopRates, db.rates);
  window.glRefreshLiveRateBar?.();
  render();
  say('✓ Board rates synced instantly across all shop devices: 22K ₹' + g22.toLocaleString('en-IN') + '/g · Silver ₹' + slvBoard.toLocaleString('en-IN') + '/g');
};
function erpMetric(label,value,target,tone=''){return '<button type="button" class="erp-metric '+tone+'" onclick="go(\''+target+'\')"><span>'+esc(label)+'</span><b>'+esc(value)+'</b>'+erpIcon('arrow')+'</button>';}
window.erpApplyModuleEntitlementsBase=function(){
  if(erpIsAdmin()||typeof window.glShopHasFeature!=='function'||workspaceMode!=='retail')return;
  const rules=[
    [/(^|\s)sales entry$|^sales$|^sale$/i,'sales_billing'],
    [/^estimation|^quotation/i,'estimation'],
    [/^purchase/i,'purchases_suppliers'],[/^suppliers$/i,'suppliers'],
    [/^products$/i,'products'],[/^cost structure$/i,'cost_structure'],
    [/^stock\s*&\s*tagging$|^tagging$/i,'stock_tagging'],[/^lot entry$/i,'lot_entry'],
    [/^chit$/i,'chit'],
    [/^order tracking$|^crm\s*&\s*orders$/i,'orders_repairs'],[/^repairs$/i,'repairs'],
    [/^crm$/i,'crm_vouchers'],
    [/^accounts$|^parent group$/i,'accounts'],
    [/^reports$|^summary$/i,'reports_gst'],
    [/^dashboard$/i,'dashboard'],
    [/(^|\s)register$/i,'customer_register'],
    [/^rate book$/i,'rate_book'],
    [/^update (history|center)$/i,'update_history'],
    [/^settings$/i,'settings_access'],
    [/^stock verification$|^rfid/i,'rfid_verification'],
    [/^gift/i,'gift_items'],
    [/^whatsapp marketing/i,'whatsapp_marketing']
  ];
  const checkBtn=(btn)=>{
    const lbl=String(btn.getAttribute('aria-label')||btn.getAttribute('title')||btn.textContent||'').replace(/[▾▸]/g,'').replace(/^[^A-Za-z]+/,'').trim();
    const match=rules.find(([re])=>re.test(lbl));
    if(!match){
      // STRICT whitelist: a top-level nav heading that maps to no ON switch is hidden (only ON modules are visible)
      const pid=btn.parentElement?.id||'';
      const top=pid==='nav'||pid==='moreMenu'||btn.parentElement?.classList?.contains('erp-shortcuts');
      const exempt=btn.classList.contains('more-button')||btn.dataset.glBackupNav||btn.dataset.retailLoanNav||btn.dataset.saNav||!lbl||/^(more|menu|sign out)$/i.test(lbl);
      if(top&&!exempt){btn.hidden=true;btn.style.setProperty('display','none','important');}
      return;
    }
    const allow=window.glShopHasFeature(match[1]);
    btn.hidden=!allow;
    if(allow){btn.dataset.glEntOk='1';btn.style.removeProperty('display');}else{delete btn.dataset.glEntOk;btn.style.setProperty('display','none','important');}
    const sib=btn.nextElementSibling;if(sib&&sib.tagName==='DIV'&&sib.id!=='moreMenu'){sib.hidden=!allow;if(allow)sib.style.removeProperty('display');else sib.style.setProperty('display','none','important');}
  };
  document.querySelectorAll('#nav button:not(.more-button)').forEach(checkBtn);
  document.querySelectorAll('#erpWorkbar .erp-shortcuts > button').forEach(checkBtn);
  document.querySelectorAll('#moreMenu button').forEach(checkBtn);
  document.querySelectorAll('#nav > button[data-rc-sidebar], #nav > button[data-rga-sidebar]').forEach(checkBtn);
  // Page guard: if the open page belongs to a module that is OFF, move to the first allowed page
  try{
    const pageRules={'Dashboard':'dashboard','Register':'customer_register','Rate Book':'rate_book','Update History':'update_history','Settings':'settings_access','Sales Entry':'sales_billing','Estimation / Quotation':'estimation','Purchase':'purchases_suppliers','Suppliers':'suppliers','Products':'products','Cost Structure':'cost_structure','Stock & Tagging':'stock_tagging','Tagging':'stock_tagging','Lot Entry':'lot_entry','Chit':'chit','Order Tracking':'orders_repairs','CRM':'crm_vouchers','Accounts':'accounts','Parent Group':'accounts','Reports':'reports_gst','Stock Verification':'rfid_verification','WhatsApp Marketing':'whatsapp_marketing'};
    const need=pageRules[page];
    const allowBackupSub=page==='Settings'&&window.rgaState?.settingsActive==='Backup'&&window.glShopHasFeature('backup_nav');
    if(need&&!allowBackupSub&&!window.glShopHasFeature(need)&&!window.__glModGuard){
      window.__glModGuard=true;
      const order=[['dashboard','Dashboard'],['estimation','Estimation / Quotation'],['sales_billing','Sales Entry'],['products','Products'],['stock_tagging','Stock & Tagging'],['chit','Chit'],['accounts','Accounts'],['reports_gst','Reports']];
      const next=order.find(([k])=>window.glShopHasFeature(k));
      setTimeout(()=>{try{edit=null;if(next&&['Estimation / Quotation','Products','Stock & Tagging','Chit'].includes(next[1])&&window.rcOpenStandalone)window.rcOpenStandalone(next[1]);else{page=next?next[1]:'Dashboard';render();}}catch(_){}setTimeout(()=>{window.__glModGuard=false;},400);},0);
    }
  }catch(_){}
};
// ===== Estimation / Quotation ONLY shop isolation (nav bar + landing page) =====
window.glIsEstimationOnlyShop=function(){
  try{
    if(typeof session==='undefined'||!session||typeof goldleafContext==='undefined'||!goldleafContext||goldleafContext.is_super_admin||!goldleafContext.has_access)return false;
    if(typeof window.glShopHasFeature!=='function')return false;
    if(typeof workspaceMode!=='undefined'&&workspaceMode!=='retail')return false;
    const h=window.glShopHasFeature;
    return !!h('estimation')&&!['sales_billing','purchases_suppliers','products','stock_tagging','chit','orders_repairs','crm_vouchers','accounts','reports_gst','dashboard','customer_register','rate_book','update_history','suppliers','cost_structure','lot_entry','repairs','backup_nav','rfid_verification'].some(k=>h(k));
  }catch(_){return false;}
};
(function(){
  if(!document.getElementById('glEstOnlyCss')){
    const st=document.createElement('style');st.id='glEstOnlyCss';
    st.textContent='body.gl-est-only #nav>*:not(button[aria-label^="Estimation"]):not(button[aria-label^="Quotation"]){display:none!important}'
      +'body.gl-est-only:not([data-est-settings="1"]) #nav>button[aria-label="Settings"]{display:none!important}'
      +'body.gl-est-only #nav>button.more-button,body.gl-est-only #moreMenu,body.gl-est-only #erpSideMode,body.gl-est-only .rga-sidebar-sub{display:none!important}'
      +'body.gl-est-only #erpWorkbar .erp-shortcuts>button:not([aria-label^="Estimation"]):not([aria-label="Settings"]){display:none!important}'
      +'body.gl-est-only:not([data-est-settings="1"]) #erpWorkbar .erp-shortcuts>button[aria-label="Settings"]{display:none!important}';
    document.head.appendChild(st);
  }
})();
window.erpApplyBackupNav=function(){
  try{
    const nav=document.getElementById('nav'); if(!nav)return;
    const retail=typeof session!=='undefined'&&session&&typeof goldleafContext!=='undefined'&&goldleafContext&&!goldleafContext.is_super_admin&&goldleafContext.has_access&&typeof workspaceMode!=='undefined'&&workspaceMode==='retail'&&typeof window.glShopHasFeature==='function';
    const want=!!retail&&window.glShopHasFeature('backup_nav')&&!window.glIsEstimationOnlyShop?.();
    let btn=nav.querySelector(':scope>button[data-gl-backup-nav]');
    if(!want){btn?.remove();return;}
    if(btn)return;
    btn=document.createElement('button');
    btn.type='button';btn.dataset.glBackupNav='1';btn.dataset.glEntOk='1';btn.setAttribute('aria-label','Backup');btn.title='Backup';
    btn.innerHTML='<span class="nav-icon"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><ellipse cx="12" cy="5" rx="8" ry="3"></ellipse><path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5"></path><path d="M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"></path></svg></span><span class="erp-nav-label">Backup</span>';
    btn.onclick=(e)=>{try{e&&e.stopPropagation&&e.stopPropagation();document.body.classList.remove('erp-mobile-nav-open');}catch(_){}window.rgaOpenSetting&&window.rgaOpenSetting('Backup','Backup & Restore (Drive / Local)');};
    const more=nav.querySelector(':scope>.more-button');
    if(more)nav.insertBefore(btn,more);else nav.appendChild(btn);
  }catch(_){}
};window.erpApplyEstOnlyIsolation=function(){
  const only=window.glIsEstimationOnlyShop();
  document.body.classList.toggle('gl-est-only',only);
  if(!only){delete document.body.dataset.estSettings;return;}
  const allowSettings=typeof window.glCanAccessFormatDesigner==='function'&&!!window.glCanAccessFormatDesigner();
  if(allowSettings)document.body.dataset.estSettings='1';else delete document.body.dataset.estSettings;
  const lblOf=b=>String(b.getAttribute('aria-label')||b.getAttribute('title')||b.textContent||'').replace(/[▾▸]/g,'').trim();
  const keep=b=>{if(b.classList.contains('more-button'))return false;const l=lblOf(b);return /^(estimation|quotation)/i.test(l)||(allowSettings&&/^settings$/i.test(l));};
  document.querySelectorAll('#nav > button, #erpWorkbar .erp-shortcuts > button').forEach(b=>{const k=keep(b);b.hidden=!k;if(k)b.style.removeProperty('display');else b.style.setProperty('display','none','important');});
  document.querySelectorAll('#moreMenu button, #nav > div:not(#moreMenu), .rga-sidebar-sub').forEach(b=>{b.hidden=true;});
  const okPage=(typeof page==='string')&&(page==='Estimation / Quotation'||(allowSettings&&page==='Settings'));
  if(!okPage&&!window.__glEstOnlyRouting){
    window.__glEstOnlyRouting=true;
    setTimeout(()=>{
      try{
        workspaceMode='retail';page='Estimation / Quotation';edit=null;
        if(typeof window.rcOpenStandalone==='function')window.rcOpenStandalone('Estimation / Quotation');else render();
      }catch(_){}
      setTimeout(()=>{window.__glEstOnlyRouting=false;},400);
    },0);
  }
};
window.addEventListener('gl:rendered',()=>{try{if(typeof session!=='undefined'&&session&&typeof window.erpApplyModuleEntitlements==='function')window.erpApplyModuleEntitlements();}catch(_){}try{window.erpApplyEstOnlyIsolation();}catch(_){}try{if(localStorage.getItem('goldleaf-lang')==='ta'&&typeof window.glTranslateApp==='function')window.glTranslateApp();}catch(_){}});
(function(){ if(!document.getElementById('glFeatureOffCss')){ const st=document.createElement('style'); st.id='glFeatureOffCss'; st.textContent='body.gl-ent-lock #nav>button:not([data-gl-ent-ok="1"]),body.gl-ent-lock #moreMenu button:not([data-gl-ent-ok="1"]){display:none!important}#nav [hidden],#moreMenu [hidden],#erpWorkbar [hidden]{display:none!important}body.gl-off-chit .rc-v2c-chit-pick,body.gl-off-chit #rcEstChitBox,body.gl-off-chit #rcChitInfoCard,body.gl-off-chit .rc-est-chit-box,body.gl-off-chit [data-chit-only]{display:none!important}'; document.head.appendChild(st);} })();
// Re-apply module switches whenever ANY script (re)builds the navigation bar after our render pass
(function(){
  if(window.__glNavObserver)return;
  window.__glNavObserver=true;
  let timer=0;
  const kick=()=>{clearTimeout(timer);timer=setTimeout(()=>{try{if(typeof session!=='undefined'&&session&&typeof window.erpApplyModuleEntitlements==='function')window.erpApplyModuleEntitlements();}catch(_){}},30);};
  const start=()=>{
    const nav=document.getElementById('nav');
    if(!nav){setTimeout(start,500);return;}
    new MutationObserver(kick).observe(nav,{childList:true,subtree:false});
    const more=document.getElementById('moreMenu');
    if(more&&!nav.contains(more))new MutationObserver(kick).observe(more,{childList:true,subtree:true});
  };
  start();
})();window.erpApplyModuleEntitlements=function(){
  window.erpApplyModuleEntitlementsBase();try{ const retail=typeof workspaceMode!=='undefined'&&workspaceMode==='retail'&&typeof goldleafContext!=='undefined'&&goldleafContext&&!goldleafContext.is_super_admin&&typeof window.glShopHasFeature==='function'; document.body.classList.toggle('gl-ent-lock',!!retail); }catch(_){}
  try{window.erpApplyBackupNav();}catch(_){}
  try{ const retail=typeof workspaceMode!=='undefined'&&workspaceMode==='retail'&&typeof goldleafContext!=='undefined'&&goldleafContext&&!goldleafContext.is_super_admin&&typeof window.glShopHasFeature==='function'; document.body.classList.toggle('gl-off-chit', !!retail&&!window.glShopHasFeature('chit')); }catch(_){}
  try{window.erpApplyEstOnlyIsolation();}catch(_){}
};
window._glHoDashState = window._glHoDashState || {
  tab: 'overview',
  range: 'all',
  from: new Date().toISOString().slice(0, 10),
  to: new Date().toISOString().slice(0, 10),
  groupBy: 'product',
  metalTab: 'Gold',
  branchFilter: '__ALL__'
};
window.glSetHoDashTab = function (tab) {
  window._glHoDashState.tab = ['overview', 'branches', 'business', 'analytics', 'targets', 'alerts'].includes(tab) ? tab : 'overview';
  render();
};
window.glSetHoDashBranchFilter = function (bid) {
  window._glHoDashState.branchFilter = bid || '__ALL__';
  render();
};
window.glSetHoDashRange = function (range, fromVal, toVal) {
  const st = window._glHoDashState;
  const now = new Date();
  const today = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const shiftDays = (d) => new Date(now.getTime() - d * 86400000 - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  st.range = range || 'all';
  if (range === 'today') { st.from = today; st.to = today; }
  else if (range === 'yesterday') { const y = shiftDays(1); st.from = y; st.to = y; }
  else if (range === '7d') { st.from = shiftDays(6); st.to = today; }
  else if (range === '30d') { st.from = shiftDays(29); st.to = today; }
  else if (range === 'month') { st.from = today.slice(0, 8) + '01'; st.to = today; }
  else if (range === 'fy') {
    const yr = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
    st.from = yr + '-04-01'; st.to = today;
  } else if (range === 'custom') {
    if (fromVal) st.from = fromVal;
    if (toVal) st.to = toVal;
  }
  render();
};
window.glHoGetBranchTargets = function () {
  try { return JSON.parse(localStorage.getItem('gl_ho_branch_targets') || '{}') || {}; } catch (_) { return {}; }
};
window.glHoSetBranchTarget = function (branchId, branchName) {
  const map = window.glHoGetBranchTargets();
  const cur = Number(map[branchId] || 0);
  const ans = prompt('Set Sales Target (₹) for ' + (branchName || 'Branch') + ':', cur ? String(cur) : '500000');
  if (ans === null) return;
  const val = Math.max(0, Number(String(ans).replace(/[^0-9.]/g, '')) || 0);
  map[branchId] = val;
  try { localStorage.setItem('gl_ho_branch_targets', JSON.stringify(map)); } catch (_) {}
  if (typeof say === 'function') say('Target updated for ' + (branchName || 'Branch') + ': ₹' + val.toLocaleString('en-IN'));
  render();
};
window.glHoExportCsv = function () {
  const snap = window._glHoLastSnap;
  if (!snap || !snap.brRows) return typeof say === 'function' && say('No HO dashboard data to export.');
  const lines = [['Branch','Code','Range Sales (INR)','Today Sales (INR)','Bills','Sold Net Wt (g)','Old Gold Wt (g)','Collected (INR)','Est->Sale %','Stock Tags','Stock Net Wt (g)','Gold Stock (g)','Silver Stock (g)','Diamond Stock (g)','Active Chits','Open Orders','Sales Target (INR)']];
  const targets = window.glHoGetBranchTargets();
  snap.brRows.forEach(g => {
    const conv = g.estTotal > 0 ? Math.round((g.estConv / g.estTotal) * 100) + '%' : '0%';
    lines.push([
      g.br.name, g.br.code || (g.br.isHeadOffice ? 'HO' : ''), Math.round(g.rangeSales), Math.round(g.todayAmt),
      g.bills, Number(g.netWt || 0).toFixed(3), Number(g.oldWt || 0).toFixed(3), Math.round(g.collected),
      conv, g.stockTags, Number(g.stockWt || 0).toFixed(3), Number(g.goldWt || 0).toFixed(3),
      Number(g.silverWt || 0).toFixed(3), Number(g.diaWt || 0).toFixed(3), g.chits, g.orders, Number(targets[g.br.id] || 0)
    ]);
  });
  const csv = lines.map(a => a.map(x => '"' + String(x ?? '').replaceAll('"', '""') + '"').join(',')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
  a.download = 'head-office-report-' + new Date().toISOString().slice(0, 10) + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
window.glHoShareWhatsappSummary = function () {
  const s = window._glHoLastSnap;
  if (!s) return typeof say === 'function' && say('No HO summary ready yet.');
  const shop = (typeof goldleafContext !== 'undefined' && goldleafContext?.shop_name) || db?.shopName || 'Goldleaf ERP';
  const brLines = (s.brRows || []).map(g => '• ' + g.br.name + ': ' + rateMoney(g.rangeSales) + ' (' + g.bills + ' bills · ' + fmt(g.netWt) + 'g)').join('\n');
  const msg = '🏛️ *' + shop + ' — Head Office Executive Summary*\n'
    + '📅 Scope: ' + s.rangeLabel + '\n\n'
    + '💰 *Total Sales:* ' + rateMoney(s.totalSalesAmt) + ' (' + s.totalSaleBills + ' bills · ' + fmt(s.saleBillWt) + 'g)\n'
    + '💵 *Cash Received:* ' + rateMoney(s.cashReceived) + '\n'
    + '📱 *Bank / UPI Received:* ' + rateMoney(s.bankUpiReceived) + '\n'
    + '🪙 *Old Gold Exchange:* ' + fmt(s.oldGoldWt) + 'g (' + rateMoney(s.oldGoldAmt) + ')\n'
    + '🏷️ *Live All-Branch Stock:* ' + s.allTagsCount + ' tags (' + fmt(s.totStockWt) + 'g)\n'
    + '⚠️ *In-Transit Transfers:* ' + s.inTransitCount + ' | *Open Orders:* ' + s.openOrdersCount + '\n\n'
    + '*Branch Breakdown:*\n' + brLines;
  const url = 'https://wa.me/?text=' + encodeURIComponent(msg);
  window.open(url, '_blank');
};
window.glHoRemindDueWhatsapp = function (name, phone, dueAmt) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length < 10) return typeof say === 'function' && say('Valid mobile number not found for ' + name);
  const full = digits.length === 10 ? ('91' + digits) : digits;
  const shop = (typeof goldleafContext !== 'undefined' && goldleafContext?.shop_name) || db?.shopName || 'our showroom';
  const msg = 'Namaste ' + name + ', gentle reminder from ' + shop + ': your pending balance is ' + rateMoney(dueAmt) + '. Thank you for your patronage!';
  window.open('https://wa.me/' + full + '?text=' + encodeURIComponent(msg), '_blank');
};
window.glSetHoDashGroup = function (g) {
  window._glHoDashState.groupBy = g === 'group' ? 'group' : 'product';
  render();
};
window.glSetHoDashMetal = function (m) {
  window._glHoDashState.metalTab = ['Gold', 'Silver', 'Diamond'].includes(m) ? m : 'Gold';
  render();
};
window.glIsHoDashboardMode = function () {
  if (workspaceMode !== 'retail' || typeof window.glShopHasFeature !== 'function' || !window.glShopHasFeature('multi_branch')) return false;
  const mbCfg = typeof window.glShopMultiBranchConfig === 'function' ? window.glShopMultiBranchConfig() : { hoDashboard: true };
  if (mbCfg.hoDashboard === false) return false;
  const activeId = typeof window.glEffectiveActiveBranchId === 'function' ? window.glEffectiveActiveBranchId() : '__ALL__';
  const activeBr = typeof window.glActiveBranchObj === 'function' ? window.glActiveBranchObj() : null;
  if (activeId === '__ALL__') return true;
  if (activeBr && activeBr.isHeadOffice && window.__glHoCounterOnly !== true) return true;
  return false;
};

function erpMultiBranchDashboardHtml() {
  if (workspaceMode !== 'retail' || typeof window.glShopHasFeature !== 'function' || !window.glShopHasFeature('multi_branch')) return '';
  const mbCfg = typeof window.glShopMultiBranchConfig === 'function' ? window.glShopMultiBranchConfig() : { hoDashboard: true, hoSwitch: true };
  const activeId = typeof window.glEffectiveActiveBranchId === 'function' ? window.glEffectiveActiveBranchId() : '__ALL__';
  const activeBr = typeof window.glActiveBranchObj === 'function' ? window.glActiveBranchObj() : null;
  const brs = typeof window.glBranches === 'function' ? window.glBranches().filter(b => (b.status || 'Active') !== 'Inactive') : [];
  const locked = typeof window.glGetLockedStaffBranch === 'function' ? window.glGetLockedStaffBranch() : null;

  if (activeBr && (!activeBr.isHeadOffice || window.__glHoCounterOnly === true) && activeId !== '__ALL__') {
    return '<section class="panel" style="border-left:4px solid #059669;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;padding:10px 14px">'
      + '<div><b style="font-size:13.5px">📍 Active Branch: ' + esc(activeBr.name) + (activeBr.code ? ' (' + esc(activeBr.code) + ')' : '') + '</b>'
      + '<div class="muted" style="font-size:11.5px">Isolated branch counter view · All new bills, tags, receipts, purchases &amp; chits save under this branch.</div></div>'
      + '<div style="display:flex;gap:6px;flex-wrap:wrap">'
      + (!locked && mbCfg.hoSwitch !== false ? '<button type="button" class="primary" onclick="window.__glHoCounterOnly=false;glSetActiveBranch(\'__ALL__\',true)">🏛️ Head Office · All Branches Dashboard</button>' : '<span class="pill">🔒 Branch Locked</span>')
      + '</div></section>';
  }
  if (mbCfg.hoDashboard === false) return '';

  const st = window._glHoDashState;
  const today = new Date().toISOString().slice(0, 10);
  const dateOf = (rec) => String(rec?.when || rec?.date || rec?.tagDate || rec?.createdAt || '').slice(0, 10);
  const inRange = (rec) => {
    if (st.range === 'all') return true;
    const d = dateOf(rec);
    if (!d) return false;
    return d >= (st.from || '0000-01-01') && d <= (st.to || '9999-12-31');
  };

  const allDocs = typeof window.rcAllDocs === 'function'
    ? window.rcAllDocs
    : (k => (db.retailDocuments || []).filter(d => d && (d.kind || d.type) === k));

  const allSalesEver = (db.sales || []).filter(s => s && s.accountType === 'customer');
  const allPaysEver = (db.payments || []).filter(p => p && p.accountType === 'customer');
  const allEstEver = allDocs('retail-estimate');
  const allPurchasesEver = (db.retailDocuments || []).filter(d => d && (d.kind === 'purchase' || d.kind === 'old-purchase' || d.kind === 'bill-entry'));
  const allReturnsEver = allPaysEver.filter(p => p.retailKind === 'return');
  const allReceiptsEver = allPaysEver.filter(p => !['return', 'metal'].includes(p.retailKind));
  const allSupplierPaysEver = (db.payments || []).filter(p => p && p.accountType === 'party');
  const allTags = allDocs('retail-tagging').filter(t => typeof window.rvIsTagSellable === 'function' ? window.rvIsTagSellable(t) : !/sold|issued|returned|removed|transit/i.test(String(t.status || '')));
  const allProducts = allDocs('retail-product');
  const allChits = allDocs('retail-chit-mapping').filter(c => (c.status || 'Active') === 'Active');
  const allChitRcptsEver = allDocs('retail-chit-receipt');
  const allOrders = allDocs('retail-order').filter(o => (o.status || 'Open') === 'Open');
  const allTransfers = allDocs('retail-branch-transfer');
  const inTransit = allTransfers.filter(tr => tr.status === 'In-Transit');
  const allLoans = allDocs('retail-jewel-loan').filter(l => (l.status || 'Active') === 'Active');
  const allFollowups = allDocs('retail-crm-followup').filter(f => (f.status || 'Open') !== 'Completed');

  const brFilterId = st.branchFilter || '__ALL__';
  const inBranchScope = (rec) => {
    if (!brFilterId || brFilterId === '__ALL__') return true;
    const bid = typeof window.glRecordBranchId === 'function' ? window.glRecordBranchId(rec) : 'branch-main';
    return String(bid) === String(brFilterId);
  };
  const sales = allSalesEver.filter(r => inRange(r) && inBranchScope(r));
  const receipts = allReceiptsEver.filter(r => inRange(r) && inBranchScope(r));
  const returns = allReturnsEver.filter(r => inRange(r) && inBranchScope(r));
  const purchases = allPurchasesEver.filter(r => inRange(r) && inBranchScope(r));
  const estimates = allEstEver.filter(r => inRange(r) && inBranchScope(r));
  const chitRcpts = allChitRcptsEver.filter(r => inRange(r) && inBranchScope(r));
  const supPays = allSupplierPaysEver.filter(r => inRange(r) && inBranchScope(r));

  // Metal classification helper
  const metalKindOf = (it) => {
    const m = String(it?.metalType || it?.metal || '').toLowerCase();
    const p = String(it?.product || it?.productName || it?.group || '').toLowerCase();
    if (m === 'diamond' || /diamond|solitaire|\bdia\b/.test(p)) return 'Diamond';
    if (m === 'silver' || /silver|chandi|925|999|anklet|kolusu/.test(p)) return 'Silver';
    return 'Gold';
  };
  const normMethod = (raw) => {
    const s = String(raw || 'Cash').toLowerCase();
    if (/upi|gpay|phonepe|paytm|qr/.test(s)) return 'UPI';
    if (/card|pos|visa|master|debit|credit\s*card/.test(s)) return 'Card';
    if (/cheque|chq|dd/.test(s)) return 'Cheque';
    if (/bank|neft|rtgs|imps|transfer/.test(s)) return 'Bank';
    return 'Cash';
  };

  // Consolidated Totals
  let totalSalesAmt = 0, totalSaleBills = sales.length, saleBillWt = 0;
  let goldSoldGrs = 0, goldSoldNet = 0, goldSoldAmt = 0;
  let silverSoldGrs = 0, silverSoldNet = 0, silverSoldAmt = 0;
  let diaSoldGrs = 0, diaSoldNet = 0, diaSoldAmt = 0;
  let oldGoldWt = 0, oldGoldAmt = 0, oldGoldBills = 0;
  let chitBills = 0, creditBills = 0, cashBills = 0, upiBills = 0, bankBills = 0;
  let creditSalesAmt = 0, oldJewelSalesAmt = 0, chitSalesAmt = 0;

  // Payment-Mode x Purpose Matrix (JewelGrow Business Dashboard exact matrix!)
  const payModes = ['Cash', 'UPI', 'Bank', 'Card', 'Cheque'];
  const payMatrix = {};
  payModes.forEach(m => { payMatrix[m] = { sales: 0, estAdv: 0, duePaid: 0, chit: 0, orderAdv: 0, total: 0 }; });
  const addPayMatrix = (modeRaw, col, amt) => {
    const val = n(amt);
    if (val <= 0) return;
    const mk = normMethod(modeRaw);
    payMatrix[mk][col] += val;
    payMatrix[mk].total += val;
  };

  // Product / Product Group breakdown map by Metal
  const prodGroupsByName = new Map();
  allProducts.forEach(pr => { if (pr?.name) prodGroupsByName.set(String(pr.name).toLowerCase(), pr.group || 'General'); });
  const breakdown = { Gold: new Map(), Silver: new Map(), Diamond: new Map() };

  sales.forEach(s => {
    const sAmt = n(s.amount);
    totalSalesAmt += sAmt;
    saleBillWt += n(s.weight);
    const ogW = typeof v2OldGoldWeight === 'function' ? n(v2OldGoldWeight(s)) : (s.oldGoldItems || []).reduce((a, x) => a + n(x.weight || x.gross), 0);
    const ogA = n(s.exchangeAmount);
    if (ogA > 0 || ogW > 0) { oldGoldWt += ogW; oldGoldAmt += ogA; oldGoldBills++; oldJewelSalesAmt += sAmt; }
    if (s.chitMappingId || n(s.chitAmount) > 0) { chitBills++; chitSalesAmt += sAmt; }
    const colVal = typeof saleCollectionValue === 'function' ? n(saleCollectionValue(s)) : n(s.collectedAmount);
    if (sAmt - colVal > 1) { creditBills++; creditSalesAmt += (sAmt - colVal); }

    if (Array.isArray(s.collections) && s.collections.length) {
      const seenModes = new Set();
      s.collections.forEach(c => {
        const ca = n(c.amount);
        if (ca > 0) {
          const mk = normMethod(c.method);
          seenModes.add(mk);
          addPayMatrix(c.method, 'sales', ca);
        }
      });
      if (seenModes.has('Cash')) cashBills++;
      if (seenModes.has('UPI')) upiBills++;
      if (seenModes.has('Bank') || seenModes.has('Card') || seenModes.has('Cheque')) bankBills++;
    } else if (colVal > 0) {
      const mk = normMethod(s.collectedMethod || 'Cash');
      if (mk === 'Cash') cashBills++;
      else if (mk === 'UPI') upiBills++;
      else bankBills++;
      addPayMatrix(s.collectedMethod || 'Cash', 'sales', colVal);
    }

    const items = Array.isArray(s.invoiceItems) && s.invoiceItems.length ? s.invoiceItems : [{ product: s.product || 'Jewellery', grossWeight: s.grossWeight || s.weight, netWeight: s.weight, pieces: s.pieces || 1, subtotal: s.amount }];
    items.forEach(it => {
      const mk = metalKindOf(it);
      const grs = n(it.grossWeight ?? it.weight);
      const net = n(it.netWeight ?? it.weight);
      const sub = n(it.subtotal ?? it.amount);
      const pcs = Math.max(1, Math.round(n(it.pieces || 1)));
      if (mk === 'Silver') { silverSoldGrs += grs; silverSoldNet += net; silverSoldAmt += sub; }
      else if (mk === 'Diamond') { diaSoldGrs += grs; diaSoldNet += net; diaSoldAmt += sub; }
      else { goldSoldGrs += grs; goldSoldNet += net; goldSoldAmt += sub; }

      const pName = String(it.product || 'Jewellery').trim() || 'Jewellery';
      const gName = it.group || prodGroupsByName.get(pName.toLowerCase()) || (mk + ' Ornaments');
      const key = st.groupBy === 'group' ? gName : pName;
      const map = breakdown[mk];
      const row = map.get(key) || { name: key, count: 0, grs: 0, net: 0, amt: 0 };
      row.count += pcs; row.grs += grs; row.net += net; row.amt += sub;
      map.set(key, row);
    });
  });

  estimates.forEach(e => {
    if (Array.isArray(e.collections) && e.collections.length) {
      e.collections.forEach(c => addPayMatrix(c.method, 'estAdv', c.amount));
    } else if (n(e.collectedAmount) > 0) {
      addPayMatrix(e.collectedMethod || 'Cash', 'estAdv', e.collectedAmount);
    }
  });
  receipts.forEach(r => {
    const val = typeof accountPaymentValue === 'function' ? n(accountPaymentValue(r)) : n(r.amount);
    addPayMatrix(r.method || r.kind || 'Cash', 'duePaid', val);
  });
  chitRcpts.forEach(cr => {
    addPayMatrix(cr.paymentMode || cr.method || 'Cash', 'chit', cr.amount || cr.paidAmount);
  });
  allOrders.filter(inRange).forEach(ord => {
    addPayMatrix(ord.paymentMethod || 'Cash', 'orderAdv', ord.advanceAmount || ord.cashAdvance);
  });

  const cashReceived = payMatrix.Cash.total;
  const bankUpiReceived = payMatrix.UPI.total + payMatrix.Bank.total + payMatrix.Card.total + payMatrix.Cheque.total;
  const supPaymentAmt = supPays.reduce((a, p) => a + n(p.amount), 0) + purchases.reduce((a, p) => a + n(p.paidAmount || p.collectedAmount), 0);
  const saleReturnWt = returns.reduce((a, r) => a + n(r.returnWeight || r.weight), 0);
  const saleReturnAmt = returns.reduce((a, r) => a + Math.abs(n(r.amount)), 0);
  const purchWt = purchases.reduce((a, p) => a + (Array.isArray(p.items) ? p.items.reduce((s, i) => s + n(i.netWeight || i.grossWeight || i.weight), 0) : n(p.netWeight || p.weight)), 0);
  const purchAmt = purchases.reduce((a, p) => a + n(p.totalAmount || p.amount), 0);

  const convRangeCnt = estimates.filter(e => /converted|billed|sold/i.test(String(e.status || '')) || e.convertedSaleId).length;
  const convRangePct = estimates.length ? ((convRangeCnt / estimates.length) * 100).toFixed(1) : '0.0';
  const convAllCnt = allEstEver.filter(e => /converted|billed|sold/i.test(String(e.status || '')) || e.convertedSaleId).length;
  const convAllPct = allEstEver.length ? ((convAllCnt / allEstEver.length) * 100).toFixed(1) : '0.0';

  // All-time Cash & Bank Running Balance
  let allTimeCashIn = 0, allTimeBankIn = 0;
  allSalesEver.forEach(s => {
    const cv = typeof saleCollectionValue === 'function' ? n(saleCollectionValue(s)) : n(s.collectedAmount);
    if (Array.isArray(s.collections) && s.collections.length) {
      s.collections.forEach(c => { if (normMethod(c.method) === 'Cash') allTimeCashIn += n(c.amount); else allTimeBankIn += n(c.amount); });
    } else if (cv > 0) {
      if (normMethod(s.collectedMethod) === 'Cash') allTimeCashIn += cv; else allTimeBankIn += cv;
    }
  });
  allReceiptsEver.forEach(r => {
    const rv = typeof accountPaymentValue === 'function' ? n(accountPaymentValue(r)) : n(r.amount);
    if (normMethod(r.method || r.kind) === 'Cash') allTimeCashIn += rv; else allTimeBankIn += rv;
  });

  // Stock by Metal & Branch
  let goldStockTags = 0, goldStockWt = 0, silverStockTags = 0, silverStockWt = 0, diaStockTags = 0, diaStockWt = 0;
  const byBr = new Map();
  const seedBranches = brs.length ? brs : [{ id: 'branch-main', name: (typeof goldleafContext !== 'undefined' && goldleafContext?.shop_name) || db?.shopName || 'Head Office', code: 'HO', isHeadOffice: true }];
  seedBranches.forEach(b => byBr.set(b.id, {
    br: b, rangeSales: 0, todayAmt: 0, bills: 0, netWt: 0, oldWt: 0, totalSales: 0, collected: 0,
    stockTags: 0, stockWt: 0, goldWt: 0, silverWt: 0, diaWt: 0, chits: 0, orders: 0, estTotal: 0, estConv: 0
  }));
  const slotOf = (rec) => {
    const bid = typeof window.glRecordBranchId === 'function' ? window.glRecordBranchId(rec) : (seedBranches[0]?.id || 'branch-main');
    if (!byBr.has(bid)) {
      byBr.set(bid, {
        br: { id: bid, name: rec?.branchName || 'Head Office', code: rec?.branchCode || 'HO', isHeadOffice: bid === 'branch-main' },
        rangeSales: 0, todayAmt: 0, bills: 0, netWt: 0, oldWt: 0, totalSales: 0, collected: 0,
        stockTags: 0, stockWt: 0, goldWt: 0, silverWt: 0, diaWt: 0, chits: 0, orders: 0, estTotal: 0, estConv: 0
      });
    }
    return byBr.get(bid);
  };

  allSalesEver.forEach(s => {
    const g = slotOf(s);
    g.totalSales += n(s.amount);
    if (dateOf(s) === today) g.todayAmt += n(s.amount);
    if (inRange(s)) {
      g.bills++;
      g.rangeSales += n(s.amount);
      g.netWt += n(s.weight);
      g.oldWt += (typeof v2OldGoldWeight === 'function' ? n(v2OldGoldWeight(s)) : 0);
      g.collected += (typeof saleCollectionValue === 'function' ? n(saleCollectionValue(s)) : n(s.collectedAmount));
    }
  });
  receipts.forEach(p => { slotOf(p).collected += (typeof accountPaymentValue === 'function' ? n(accountPaymentValue(p)) : n(p.amount)); });
  estimates.forEach(e => {
    const g = slotOf(e);
    g.estTotal++;
    if (/converted|billed|sold/i.test(String(e.status || '')) || e.convertedSaleId) g.estConv++;
  });
  allTags.forEach(t => {
    const g = slotOf(t);
    const nw = n(t.netWeight ?? (n(t.grossWeight) - n(t.lessWeight)));
    const mk = metalKindOf(t);
    g.stockTags++; g.stockWt += nw;
    if (mk === 'Silver') { silverStockTags++; silverStockWt += nw; g.silverWt += nw; }
    else if (mk === 'Diamond') { diaStockTags++; diaStockWt += nw; g.diaWt += nw; }
    else { goldStockTags++; goldStockWt += nw; g.goldWt += nw; }
  });
  allChits.forEach(c => { slotOf(c).chits++; });
  allOrders.forEach(o => { slotOf(o).orders++; });

  const brRows = [...byBr.values()];
  const grandRangeSales = brRows.reduce((a, x) => a + x.rangeSales, 0) || 0;
  const totStockWt = goldStockWt + silverStockWt + diaStockWt;
  const lim = typeof window.glBranchLimit === 'function' ? window.glBranchLimit() : seedBranches.length;
  const rangeLabel = st.range === 'today' ? 'Today (' + today + ')'
    : st.range === 'yesterday' ? 'Yesterday (' + st.from + ')'
    : st.range === '7d' ? 'Last 7 Days (' + st.from + ' → ' + st.to + ')'
    : st.range === '30d' ? 'Last 30 Days (' + st.from + ' → ' + st.to + ')'
    : st.range === 'month' ? 'This Month (' + st.from + ' → ' + st.to + ')'
    : st.range === 'fy' ? 'Financial Year (' + st.from + ' → ' + st.to + ')'
    : st.range === 'custom' ? (st.from + ' → ' + st.to)
    : 'All Time (Consolidated)';

  // Save executive snapshot for CSV Export & WhatsApp Summary
  window._glHoLastSnap = {
    rangeLabel, brRows, totalSalesAmt, totalSaleBills, saleBillWt,
    cashReceived, bankUpiReceived, oldGoldWt, oldGoldAmt,
    allTagsCount: allTags.length, totStockWt,
    inTransitCount: inTransit.length, openOrdersCount: allOrders.length
  };

  // 7-Day All-Branch Sales Trend
  const trend7 = [];
  for (let i = 6; i >= 0; i--) {
    const dt = new Date(Date.now() - i * 86400000 - new Date().getTimezoneOffset() * 60000);
    const iso = dt.toISOString().slice(0, 10);
    const lbl = dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
    const daySales = allSalesEver.filter(s => inBranchScope(s) && dateOf(s) === iso);
    trend7.push({ iso, lbl, amt: daySales.reduce((a, s) => a + n(s.amount), 0), bills: daySales.length });
  }
  const trendMax = Math.max(1, ...trend7.map(d => d.amt));

  // Staff / Salesperson Leaderboard
  const staffMap = new Map();
  sales.forEach(s => {
    const sp = String(s.salesperson || s.staffName || s.billedBy || s.createdByName || 'Counter / Admin').trim() || 'Counter / Admin';
    const row = staffMap.get(sp) || { name: sp, bills: 0, wt: 0, amt: 0 };
    row.bills++; row.wt += n(s.weight); row.amt += n(s.amount);
    staffMap.set(sp, row);
  });
  const staffRows = [...staffMap.values()].sort((a, b) => b.amt - a.amt);

  // Top Pending Customer Dues across all branches
  const dueCustRows = (db.customers || []).map(c => {
    const bVal = typeof bal === 'function' ? n(bal(c.id, 'customer')) : 0;
    return {
      id: c.id, name: c.name || 'Customer', phone: c.phone || c.mobile || '',
      br: typeof window.glRecordBranchLabel === 'function' ? window.glRecordBranchLabel(c) : 'HO',
      due: bVal
    };
  }).filter(c => c.due > 1).sort((a, b) => b.due - a.due);
  const totalPendingDues = dueCustRows.reduce((a, c) => a + c.due, 0);
  const unprintedTagsCount = allTags.filter(t => !t.lastPrintedAt).length;
  const avgBillVal = totalSaleBills > 0 ? (totalSalesAmt / totalSaleBills) : 0;
  const colEffPct = totalSalesAmt > 0 ? Math.min(100, Math.round(((cashReceived + bankUpiReceived) / totalSalesAmt) * 100)) : 0;
  const alertBadgeCount = (inTransit.length > 0 ? 1 : 0) + (dueCustRows.length > 0 ? 1 : 0) + (allOrders.length > 0 ? 1 : 0) + (unprintedTagsCount > 0 ? 1 : 0);

  const recentFeed = [
    ...sales.map(s => ({ when: s.when || s.createdAt || '', br: typeof window.glRecordBranchLabel === 'function' ? window.glRecordBranchLabel(s) : 'HO', type: 'Sale Bill', ref: s.documentNo || s.product || 'Sale', amt: n(s.amount) })),
    ...purchases.map(p => ({ when: p.when || p.createdAt || '', br: typeof window.glRecordBranchLabel === 'function' ? window.glRecordBranchLabel(p) : 'HO', type: 'Purchase', ref: p.documentNo || 'Purchase', amt: n(p.totalAmount || p.amount) })),
    ...receipts.map(p => ({ when: p.when || p.date || p.createdAt || '', br: typeof window.glRecordBranchLabel === 'function' ? window.glRecordBranchLabel(p) : 'HO', type: p.kind || 'Receipt', ref: p.method || 'Cash', amt: typeof accountPaymentValue === 'function' ? n(accountPaymentValue(p)) : n(p.amount) })),
    ...allTransfers.map(t => ({ when: t.date || t.createdAt || '', br: (t.fromBranchName || 'HO') + ' → ' + (t.toBranchName || 'Branch'), type: 'Transfer (' + (t.status || 'Sent') + ')', ref: t.transferNo || '', amt: 0, wt: t.totalWt }))
  ].sort((a, b) => String(b.when).localeCompare(String(a.when))).slice(0, 10);

  // Build Active Tab Body
  let tabBody = '';
  if (st.tab === 'overview') {
    const counterCards = [
      ['SALES BILLS', sales.length, "go('Sales Entry')"],
      ['PURCHASE', purchases.length, "window.rpOpen?rpOpen('Purchase'):go('Purchase')"],
      ['ESTIMATES', estimates.length, "window.rcOpenStandalone?rcOpenStandalone('Estimation / Quotation'):go('Estimation / Quotation')"],
      ['RECEIPTS', receipts.length, "go('Payments')"],
      ['SUPPLIER PAY', supPays.length, "window.rgaOpen?rgaOpen('Payments'):go('Payments')"],
      ['SALES RETURN', returns.length, "go('Sales Entry')"],
      ['OLD GOLD BILLS', oldGoldBills, "go('Sales Entry')"],
      ['CASH SALES', cashBills, "go('Sales Entry')"],
      ['CHIT RECEIPTS', chitRcpts.length, "window.rcOpenStandalone?rcOpenStandalone('Chit Scheme'):go('Dashboard')"],
      ['OPEN ORDERS', allOrders.length, "window.rcOpenStandalone?rcOpenStandalone('Order Tracking'):go('Dashboard')"]
    ];
    tabBody = '<div class="gl-ho-2col">'
      + '<div class="gl-ho-main">'
      + '<div class="gl-ho-hero">'
      + '<div class="gl-ho-hero-left">'
      + '<span class="gl-ho-kicker">↗ CONSOLIDATED SALES · ' + esc(rangeLabel.toUpperCase()) + '</span>'
      + '<div class="gl-ho-hero-amt">' + rateMoney(totalSalesAmt) + '</div>'
      + '<div class="gl-ho-hero-sub"><b>' + totalSaleBills + '</b> sale bill' + (totalSaleBills === 1 ? '' : 's') + ' · <b>' + fmt(saleBillWt) + ' g</b> net sold · Avg bill <b>' + rateMoney(avgBillVal) + '</b> · Collection <b>' + colEffPct + '%</b></div>'
      + '<div class="gl-ho-br-chips">'
      + brRows.map(g => '<button type="button" class="gl-ho-br-chip" onclick="window.__glHoCounterOnly=true;glSetActiveBranch(\'' + esc(g.br.id) + '\')">' + (g.br.isHeadOffice ? '🏛️ ' : '🏢 ') + esc(g.br.name) + ': <b>' + rateMoney(g.rangeSales) + '</b></button>').join('')
      + '</div>'
      + '</div>'
      + '<div class="gl-ho-hero-kv">'
      + '<div class="gl-ho-kv-row" onclick="go(\'Summary\')"><span>Sale bill wt</span><b>' + fmt(saleBillWt) + ' g</b></div>'
      + '<div class="gl-ho-kv-row" onclick="window.rcOpenStandalone&&rcOpenStandalone(\'Estimation / Quotation\')"><span>Estimate to sale (' + esc(st.range) + ')</span><b>' + convRangePct + '% (' + convRangeCnt + ' / ' + estimates.length + ')</b></div>'
      + '<div class="gl-ho-kv-row" onclick="window.rcOpenStandalone&&rcOpenStandalone(\'Estimation / Quotation\')"><span>Estimate to sale, all time</span><b>' + convAllPct + '% (' + convAllCnt + ' / ' + allEstEver.length + ')</b></div>'
      + '<div class="gl-ho-kv-row" onclick="go(\'Payments\')"><span>Cash received</span><b>' + rateMoney(cashReceived) + '</b></div>'
      + '<div class="gl-ho-kv-row" onclick="go(\'Payments\')"><span>Bank / UPI received</span><b>' + rateMoney(bankUpiReceived) + '</b></div>'
      + '<div class="gl-ho-kv-row" onclick="window.rpOpen&&rpOpen(\'Purchase\')"><span>Purchase / Supplier paid</span><b>' + rateMoney(supPaymentAmt) + '</b></div>'
      + '<div class="gl-ho-kv-row" onclick="go(\'Ledger\')"><span>Old gold exchange</span><b>' + fmt(oldGoldWt) + ' g · ' + rateMoney(oldGoldAmt) + '</b></div>'
      + '<div class="gl-ho-kv-row" onclick="window.rgaOpen&&rgaOpen(\'Ledger\')"><span>Cash balance (all-branch)</span><b>' + rateMoney(allTimeCashIn) + ' <i class="gl-ho-cr">Cr</i></b></div>'
      + '<div class="gl-ho-kv-row" onclick="window.rgaOpen&&rgaOpen(\'Ledger\')"><span>Bank &amp; UPI collected</span><b>' + rateMoney(allTimeBankIn) + ' <i class="gl-ho-cr">Cr</i></b></div>'
      + '</div></div>'

      + '<div class="gl-ho-card">'
      + '<div class="gl-ho-card-h"><h3>At the Counter (All Branches)</h3><small>tap a count to open the module</small></div>'
      + '<div class="gl-ho-counter-grid">'
      + counterCards.map(([lbl, cnt, act]) => '<button type="button" class="gl-ho-cnt-tile" onclick="' + act + '"><span># ' + esc(lbl) + '</span><b>' + cnt + '</b></button>').join('')
      + '</div></div>'

      + '<div class="gl-ho-card">'
      + '<div class="gl-ho-card-h"><h3>Weight Summary (All Branches)</h3><small>grams</small></div>'
      + '<div class="gl-ho-wt-grid">'
      + '<div class="gl-ho-wt-tile"><span>💎 SALE BILL WT</span><b>' + fmt(saleBillWt) + ' g</b><small>Gold ' + fmt(goldSoldNet) + 'g · Silver ' + fmt(silverSoldNet) + 'g</small></div>'
      + '<div class="gl-ho-wt-tile"><span>↩ SALE BILL RETURN WT</span><b>' + fmt(saleReturnWt) + ' g</b><small>' + rateMoney(saleReturnAmt) + '</small></div>'
      + '<div class="gl-ho-wt-tile"><span>📦 PURCHASE INWARD WT</span><b>' + fmt(purchWt) + ' g</b><small>' + rateMoney(purchAmt) + '</small></div>'
      + '<div class="gl-ho-wt-tile"><span>🪙 OLD GOLD EXCHANGE WT</span><b>' + fmt(oldGoldWt) + ' g</b><small>' + rateMoney(oldGoldAmt) + '</small></div>'
      + '</div></div>'

      + '<div class="gl-ho-card">'
      + '<div class="gl-ho-card-h"><h3>📅 7-Day Sales Trend (All Branches)</h3><small>Daily revenue bar chart</small></div>'
      + '<div class="gl-ho-trend">'
      + trend7.map(d => {
          const pct = d.amt > 0 ? Math.max(8, Math.round((d.amt / trendMax) * 100)) : 2;
          return '<div class="gl-ho-trend-col" title="' + esc(d.lbl + ': ' + rateMoney(d.amt) + ' (' + d.bills + ' bills)') + '">'
            + '<small class="gl-ho-trend-val">' + (d.amt > 0 ? rateMoney(d.amt).replace(/\.\d+$/, '') : '—') + '</small>'
            + '<div class="gl-ho-trend-bar-wrap"><div class="gl-ho-trend-bar" style="height:' + pct + '%"></div></div>'
            + '<span class="gl-ho-trend-lbl">' + esc(d.lbl) + '</span>'
            + '<small class="muted" style="font-size:9.5px">' + d.bills + 'b</small>'
            + '</div>';
        }).join('')
      + '</div></div>'
      + '</div>'

      + '<aside class="gl-ho-rail">'
      + '<div class="gl-ho-card">'
      + '<div class="gl-ho-card-h"><h3>Branches &amp; Follow-ups</h3><small>HO Control</small></div>'
      + '<div class="gl-ho-rail-list">'
      + '<button type="button" onclick="glSetHoDashTab(\'branches\')"><span>Active branches</span><b>' + brRows.length + ' / ' + lim + '</b></button>'
      + '<button type="button" onclick="if(window.rvStockOpen)rvStockOpen(\'branch-transfer\')"><span>In-transit stock transfers</span><b>' + inTransit.length + '</b></button>'
      + '<button type="button" onclick="if(window.rcOpenStandalone)rcOpenStandalone(\'CRM & Follow-ups\')"><span>Pending CRM follow-ups</span><b>' + allFollowups.length + '</b></button>'
      + '<button type="button" onclick="if(window.rcOpenStandalone)rcOpenStandalone(\'Chit Scheme\')"><span>Active chit accounts</span><b>' + allChits.length + '</b></button>'
      + '<button type="button" onclick="if(window.rcOpenStandalone)rcOpenStandalone(\'Jewel Loan\')"><span>Active jewel loans</span><b>' + allLoans.length + '</b></button>'
      + '</div></div>'

      + '<div class="gl-ho-card">'
      + '<div class="gl-ho-card-h"><h3>Live All-Branch Tag Stock</h3><small>' + allTags.length + ' tags</small></div>'
      + '<div class="gl-ho-rail-list">'
      + '<button type="button" onclick="if(window.rvStockOpen)rvStockOpen(\'tagging\')"><span>Gold in-stock (' + goldStockTags + ' tags)</span><b>' + fmt(goldStockWt) + ' g</b></button>'
      + '<button type="button" onclick="if(window.rvStockOpen)rvStockOpen(\'tagging\')"><span>Silver in-stock (' + silverStockTags + ' tags)</span><b>' + fmt(silverStockWt) + ' g</b></button>'
      + '<button type="button" onclick="if(window.rvStockOpen)rvStockOpen(\'tagging\')"><span>Diamond / stone (' + diaStockTags + ' tags)</span><b>' + fmt(diaStockWt) + ' g</b></button>'
      + '<button type="button" onclick="glSetHoDashTab(\'analytics\')"><span>Total net tag weight</span><b>' + fmt(totStockWt) + ' g</b></button>'
      + '</div></div>'

      + '<div class="gl-ho-card">'
      + '<div class="gl-ho-card-h"><h3>Totals</h3><small>Masters</small></div>'
      + '<div class="gl-ho-rail-list">'
      + '<button type="button" onclick="go(\'Register\')"><span>Customers</span><b>' + (db.customers || []).length + '</b></button>'
      + '<button type="button" onclick="window.rpSuppliers?rpSuppliers():go(\'Purchase\')"><span>Suppliers</span><b>' + ((db.retailSuppliers || []).length + (db.parties || []).length) + '</b></button>'
      + '<button type="button" onclick="window.rcOpenStandalone&&rcOpenStandalone(\'Products\')"><span>Products</span><b>' + allProducts.length + '</b></button>'
      + '</div></div>'
      + '</aside></div>';
  } else if (st.tab === 'branches') {
    const topBr = brRows.slice().sort((a, b) => b.rangeSales - a.rangeSales)[0];
    tabBody = '<div class="gl-ho-5strip" style="margin-bottom:10px">'
      + '<div><small>ACTIVE BRANCHES</small><b>' + brRows.length + ' / ' + lim + '</b><span>Consolidated HO ON</span></div>'
      + '<div><small>RANGE SALES (ALL)</small><b>' + rateMoney(grandRangeSales) + '</b><span>' + totalSaleBills + ' bills</span></div>'
      + '<div><small>TODAY ALL-BRANCH</small><b>' + rateMoney(brRows.reduce((a, x) => a + x.todayAmt, 0)) + '</b><span>Live today</span></div>'
      + '<div><small>ALL-BRANCH STOCK</small><b>' + fmt(totStockWt) + ' g</b><span>' + allTags.length + ' sellable tags</span></div>'
      + '<div><small>TOP BRANCH</small><b>' + esc(topBr?.br?.name || 'Head Office') + '</b><span>' + rateMoney(topBr?.rangeSales || 0) + '</span></div>'
      + '</div>'
      + '<div class="gl-ho-card">'
      + '<div class="gl-ho-card-h"><h3>🏛️ Branch-by-Branch Performance Scorecard (' + esc(rangeLabel) + ')</h3>'
      + '<div style="display:flex;gap:6px;flex-wrap:wrap">'
      + (inTransit.length ? '<button type="button" class="primary" onclick="if(window.rvStockOpen)rvStockOpen(\'branch-transfer\')">🚚 ' + inTransit.length + ' In-Transit</button>' : '')
      + '<button type="button" onclick="if(window.rgaOpenSetting){go(\'Settings\');rgaOpenSetting(\'Branch\',\'Branch\')}">＋ Add / Manage Branches</button>'
      + '</div></div>'
      + '<div class="table"><table><thead><tr><th>Branch</th><th>Range Sales ₹</th><th>Today ₹</th><th>Bills</th><th>Sold Net Wt</th><th>Old Gold Wt</th><th>Collected ₹</th><th>Est→Sale</th><th>Stock (Tags · Wt)</th><th>Chits / Orders</th><th>Share</th><th>Switch</th></tr></thead><tbody>'
      + brRows.map(g => {
          const share = grandRangeSales > 0 ? Math.round((g.rangeSales / grandRangeSales) * 100) : 0;
          const conv = g.estTotal > 0 ? Math.round((g.estConv / g.estTotal) * 100) + '%' : '—';
          return '<tr>'
            + '<td><b>' + esc(g.br.name) + '</b> ' + (g.br.code ? '<small class="muted">(' + esc(g.br.code) + ')</small>' : '') + (g.br.isHeadOffice ? ' <span class="pill">HO</span>' : '') + '</td>'
            + '<td><b>' + rateMoney(g.rangeSales) + '</b></td>'
            + '<td>' + rateMoney(g.todayAmt) + '</td>'
            + '<td>' + g.bills + '</td>'
            + '<td>' + fmt(g.netWt) + ' g</td>'
            + '<td>' + fmt(g.oldWt) + ' g</td>'
            + '<td>' + rateMoney(g.collected) + '</td>'
            + '<td>' + conv + '</td>'
            + '<td>' + g.stockTags + ' · ' + fmt(g.stockWt) + ' g</td>'
            + '<td>' + g.chits + ' / ' + g.orders + '</td>'
            + '<td style="min-width:86px"><div style="display:flex;align-items:center;gap:5px"><div style="flex:1;height:6px;border-radius:99px;background:var(--erp-soft,#eee);overflow:hidden"><i style="display:block;height:100%;width:' + share + '%;background:#059669"></i></div><small><b>' + share + '%</b></small></div></td>'
            + '<td>' + (mbCfg.hoSwitch !== false ? '<button type="button" onclick="window.__glHoCounterOnly=true;glSetActiveBranch(\'' + esc(g.br.id) + '\')">Open →</button>' : '—') + '</td>'
            + '</tr>';
        }).join('')
      + '</tbody></table></div></div>'
      + (recentFeed.length
          ? '<div class="gl-ho-card" style="margin-top:10px"><div class="gl-ho-card-h"><h3>Latest Cross-Branch Transactions &amp; Transfers</h3><small>Live stream</small></div>'
            + '<div class="table"><table><thead><tr><th>Date</th><th>Branch</th><th>Type</th><th>Reference</th><th>Value / Weight</th></tr></thead><tbody>'
            + recentFeed.map(x => '<tr><td>' + esc(String(x.when).slice(0, 16).replace('T', ' ') || '—') + '</td><td><span class="pill">' + esc(x.br) + '</span></td><td><b>' + esc(x.type) + '</b></td><td>' + esc(x.ref) + '</td><td>' + (x.amt ? rateMoney(x.amt) : (x.wt ? fmt(x.wt) + ' g' : '—')) + '</td></tr>').join('')
            + '</tbody></table></div></div>'
          : '');
  } else if (st.tab === 'business') {
    const colSum = (k) => payModes.reduce((a, m) => a + payMatrix[m][k], 0);
    const activeMetalRows = [...(breakdown[st.metalTab] || new Map()).values()].sort((a, b) => b.amt - a.amt);
    tabBody = '<div class="gl-ho-5strip" style="margin-bottom:10px">'
      + '<div onclick="go(\'Sales Entry\')" style="cursor:pointer"><small>TOTAL SALES AMOUNT</small><b>' + rateMoney(totalSalesAmt) + '</b><span>' + totalSaleBills + ' bills</span></div>'
      + '<div onclick="glSetHoDashMetal(\'Gold\')" style="cursor:pointer"><small>GOLD SALES GR.WT</small><b>' + fmt(goldSoldGrs) + ' g</b><span>' + rateMoney(goldSoldAmt) + '</span></div>'
      + '<div onclick="glSetHoDashMetal(\'Silver\')" style="cursor:pointer"><small>SILVER SALES GR.WT</small><b>' + fmt(silverSoldGrs) + ' g</b><span>' + rateMoney(silverSoldAmt) + '</span></div>'
      + '<div onclick="go(\'Ledger\')" style="cursor:pointer"><small>OLD GOLD EXCHANGE</small><b>' + fmt(oldGoldWt) + ' g</b><span>' + rateMoney(oldGoldAmt) + '</span></div>'
      + '<div onclick="go(\'Register\')" style="cursor:pointer"><small>REGISTERED CUSTOMERS</small><b>' + (db.customers || []).length + '</b><span>' + allChits.length + ' active chits</span></div>'
      + '</div>'

      + '<div class="gl-ho-card" style="margin-bottom:10px">'
      + '<div class="gl-ho-card-h"><h3>💰 Received Amount Matrix (Payment Mode × Purpose · All Branches)</h3><small>' + esc(rangeLabel) + '</small></div>'
      + '<div class="table"><table><thead><tr><th>Payment Mode</th><th>Sales Bills</th><th>Estimate Paid</th><th>Due / Receipt</th><th>Chit Scheme</th><th>Order Advance</th><th>Total Received ₹</th></tr></thead><tbody>'
      + payModes.map(m => '<tr><td><b>' + m + '</b></td><td>' + rateMoney(payMatrix[m].sales) + '</td><td>' + rateMoney(payMatrix[m].estAdv) + '</td><td>' + rateMoney(payMatrix[m].duePaid) + '</td><td>' + rateMoney(payMatrix[m].chit) + '</td><td>' + rateMoney(payMatrix[m].orderAdv) + '</td><td><b>' + rateMoney(payMatrix[m].total) + '</b></td></tr>').join('')
      + '<tr style="background:var(--erp-soft,#f3eee2);font-weight:800"><td><b>TOTAL</b></td><td><b>' + rateMoney(colSum('sales')) + '</b></td><td><b>' + rateMoney(colSum('estAdv')) + '</b></td><td><b>' + rateMoney(colSum('duePaid')) + '</b></td><td><b>' + rateMoney(colSum('chit')) + '</b></td><td><b>' + rateMoney(colSum('orderAdv')) + '</b></td><td><b style="color:#059669">' + rateMoney(colSum('total')) + '</b></td></tr>'
      + '</tbody></table></div></div>'

      + '<div class="gl-ho-card">'
      + '<div class="gl-ho-card-h">'
      + '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap"><h3>📊 ' + esc(st.metalTab) + ' Sales Breakdown</h3>'
      + '<div class="gl-ho-seg">'
      + ['Gold', 'Silver', 'Diamond'].map(m => '<button type="button" class="' + (st.metalTab === m ? 'is-on' : '') + '" onclick="glSetHoDashMetal(\'' + m + '\')">' + m + '</button>').join('')
      + '</div></div>'
      + '<div class="gl-ho-seg">'
      + '<button type="button" class="' + (st.groupBy !== 'group' ? 'is-on' : '') + '" onclick="glSetHoDashGroup(\'product\')">✓ Product</button>'
      + '<button type="button" class="' + (st.groupBy === 'group' ? 'is-on' : '') + '" onclick="glSetHoDashGroup(\'group\')">Product Group</button>'
      + '</div></div>'
      + '<div class="table"><table><thead><tr><th>' + (st.groupBy === 'group' ? 'Product Group' : 'Product') + '</th><th>Count (Pcs)</th><th>Gross Wt (g)</th><th>Net Wt (g)</th><th>Amount ₹</th></tr></thead><tbody>'
      + (activeMetalRows.length
          ? activeMetalRows.map(r => '<tr><td><b>' + esc(r.name) + '</b></td><td>' + r.count + '</td><td>' + fmt(r.grs) + ' g</td><td>' + fmt(r.net) + ' g</td><td><b>' + rateMoney(r.amt) + '</b></td></tr>').join('')
          : '<tr><td colspan="5" class="muted" style="text-align:center;padding:14px">No ' + esc(st.metalTab) + ' sales recorded in ' + esc(rangeLabel) + '.</td></tr>')
      + '</tbody></table></div></div>';
  } else if (st.tab === 'targets') {
    const targets = window.glHoGetBranchTargets();
    const totalTarget = brRows.reduce((a, g) => a + Number(targets[g.br.id] || 0), 0);
    const overallPct = totalTarget > 0 ? Math.min(100, Math.round((grandRangeSales / totalTarget) * 100)) : 0;
    tabBody = '<div class="gl-ho-5strip" style="margin-bottom:10px">'
      + '<div><small>COMBINED TARGET</small><b>' + (totalTarget > 0 ? rateMoney(totalTarget) : 'Not Set') + '</b><span>Across ' + brRows.length + ' branches</span></div>'
      + '<div><small>ACHIEVED (' + esc(st.range.toUpperCase()) + ')</small><b>' + rateMoney(grandRangeSales) + '</b><span>' + overallPct + '% of target</span></div>'
      + '<div><small>AVG BILL VALUE</small><b>' + rateMoney(avgBillVal) + '</b><span>' + totalSaleBills + ' total bills</span></div>'
      + '<div><small>COLLECTION RATE</small><b>' + colEffPct + '%</b><span>Cash + Bank/UPI</span></div>'
      + '<div><small>TOP SALESPERSON</small><b>' + esc(staffRows[0]?.name || '—') + '</b><span>' + rateMoney(staffRows[0]?.amt || 0) + '</span></div>'
      + '</div>'

      + '<div class="gl-ho-card" style="margin-bottom:10px">'
      + '<div class="gl-ho-card-h"><h3>🎯 Branch Sales Target Tracker (' + esc(rangeLabel) + ')</h3><small>Click Set Target to customize per branch</small></div>'
      + '<div class="table"><table><thead><tr><th>Branch</th><th>Target ₹</th><th>Achieved ₹</th><th>Remaining ₹</th><th>Progress</th><th>Status</th><th>Action</th></tr></thead><tbody>'
      + brRows.map(g => {
          const tgt = Number(targets[g.br.id] || 0);
          const pct = tgt > 0 ? Math.min(100, Math.round((g.rangeSales / tgt) * 100)) : 0;
          const rem = Math.max(0, tgt - g.rangeSales);
          const badge = !tgt ? '<span class="pill">No Target</span>'
            : pct >= 100 ? '<span class="pill" style="background:#dcfce7;color:#166534;font-weight:800">🏆 Achieved</span>'
            : pct >= 60 ? '<span class="pill" style="background:#fef3c7;color:#92400e;font-weight:700">🟢 On Track</span>'
            : '<span class="pill" style="background:#fee2e2;color:#991b1b;font-weight:700">🟡 Needs Push</span>';
          return '<tr><td><b>' + esc(g.br.name) + '</b></td><td>' + (tgt ? rateMoney(tgt) : '—') + '</td><td><b>' + rateMoney(g.rangeSales) + '</b></td><td>' + (tgt ? rateMoney(rem) : '—') + '</td>'
            + '<td style="min-width:110px"><div style="display:flex;align-items:center;gap:6px"><div style="flex:1;height:7px;border-radius:99px;background:var(--erp-soft,#eee);overflow:hidden"><i style="display:block;height:100%;width:' + pct + '%;background:' + (pct >= 100 ? '#16a34a' : '#d4af37') + '"></i></div><small><b>' + pct + '%</b></small></div></td>'
            + '<td>' + badge + '</td>'
            + '<td><button type="button" onclick="glHoSetBranchTarget(\'' + esc(g.br.id) + '\',\'' + esc(g.br.name) + '\')">🎯 Set Target</button></td></tr>';
        }).join('')
      + '</tbody></table></div></div>'

      + '<div class="gl-ho-card">'
      + '<div class="gl-ho-card-h"><h3>🏅 Staff / Salesperson Leaderboard (' + esc(rangeLabel) + ')</h3><small>' + staffRows.length + ' active</small></div>'
      + '<div class="table"><table><thead><tr><th>#</th><th>Salesperson</th><th>Bills</th><th>Sold Net Wt</th><th>Avg Bill ₹</th><th>Total Sales ₹</th><th>Share</th></tr></thead><tbody>'
      + (staffRows.length ? staffRows.map((sp, idx) => {
          const sh = totalSalesAmt > 0 ? Math.round((sp.amt / totalSalesAmt) * 100) : 0;
          return '<tr><td><b>' + (idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : (idx + 1)) + '</b></td><td><b>' + esc(sp.name) + '</b></td><td>' + sp.bills + '</td><td>' + fmt(sp.wt) + ' g</td><td>' + rateMoney(sp.bills ? sp.amt / sp.bills : 0) + '</td><td><b>' + rateMoney(sp.amt) + '</b></td><td><b>' + sh + '%</b></td></tr>';
        }).join('') : '<tr><td colspan="7" class="muted" style="text-align:center;padding:12px">No sales recorded in this range.</td></tr>')
      + '</tbody></table></div></div>';
  } else if (st.tab === 'alerts') {
    const lowStockBrs = brRows.filter(g => g.stockTags === 0);
    tabBody = '<div class="gl-ho-5strip" style="margin-bottom:10px">'
      + '<div onclick="if(window.rvStockOpen)rvStockOpen(\'branch-transfer\')" style="cursor:pointer"><small>IN-TRANSIT TRANSFERS</small><b>' + inTransit.length + '</b><span>Pending receipt</span></div>'
      + '<div onclick="go(\'Ledger\')" style="cursor:pointer"><small>PENDING CUSTOMER DUES</small><b>' + rateMoney(totalPendingDues) + '</b><span>' + dueCustRows.length + ' customers</span></div>'
      + '<div onclick="if(window.rcOpenStandalone)rcOpenStandalone(\'Order Tracking\')" style="cursor:pointer"><small>OPEN ORDERS / REPAIRS</small><b>' + allOrders.length + '</b><span>Active delivery queue</span></div>'
      + '<div onclick="if(window.rvStockOpen)rvStockOpen(\'tagging\')" style="cursor:pointer"><small>UNPRINTED NEW TAGS</small><b>' + unprintedTagsCount + '</b><span>Ready to print QR</span></div>'
      + '<div onclick="if(window.rcOpenStandalone)rcOpenStandalone(\'CRM & Follow-ups\')" style="cursor:pointer"><small>CRM FOLLOW-UPS</small><b>' + allFollowups.length + '</b><span>Pending calls</span></div>'
      + '</div>'

      + (lowStockBrs.length ? '<div class="gl-ho-card" style="margin-bottom:10px;border-left:4px solid #f59e0b"><div class="gl-ho-card-h"><h3>⚠️ Zero-Stock Branches Alert</h3><small>Action needed</small></div><div style="display:flex;gap:6px;flex-wrap:wrap">' + lowStockBrs.map(g => '<span class="pill" style="background:#fef3c7;color:#92400e;font-weight:700">🏢 ' + esc(g.br.name) + ' (0 sellable tags)</span>').join('') + '</div></div>' : '')

      + '<div class="gl-ho-2col">'
      + '<div class="gl-ho-card">'
      + '<div class="gl-ho-card-h"><h3>💳 Top Pending Customer Dues (All Branches)</h3><b>' + rateMoney(totalPendingDues) + '</b></div>'
      + '<div class="table"><table><thead><tr><th>Customer</th><th>Branch</th><th>Phone</th><th>Pending Due ₹</th><th>Remind</th></tr></thead><tbody>'
      + (dueCustRows.length ? dueCustRows.slice(0, 15).map(c => '<tr><td><b>' + esc(c.name) + '</b></td><td><span class="pill">' + esc(c.br) + '</span></td><td>' + esc(c.phone || '—') + '</td><td><b style="color:#b91c1c">' + rateMoney(c.due) + '</b></td><td><button type="button" onclick="glHoRemindDueWhatsapp(\'' + esc(c.name) + '\',\'' + esc(c.phone) + '\',' + c.due + ')">📲 WhatsApp</button></td></tr>').join('')
        : '<tr><td colspan="5" class="muted" style="text-align:center;padding:12px">🎉 No pending customer dues!</td></tr>')
      + '</tbody></table></div></div>'

      + '<div class="gl-ho-card">'
      + '<div class="gl-ho-card-h"><h3>🚚 In-Transit Inter-Branch Stock Transfers</h3><button type="button" onclick="if(window.rvStockOpen)rvStockOpen(\'branch-transfer\')">Open Transfers →</button></div>'
      + '<div class="table"><table><thead><tr><th>Transfer No</th><th>Route</th><th>Pcs / Wt</th><th>Date</th></tr></thead><tbody>'
      + (inTransit.length ? inTransit.map(tr => '<tr><td><b>' + esc(tr.transferNo || '—') + '</b></td><td>' + esc((tr.fromBranchName || 'HO') + ' → ' + (tr.toBranchName || 'Branch')) + '</td><td>' + (tr.totalPcs || 0) + ' pcs · <b>' + fmt(tr.totalWt) + ' g</b></td><td>' + esc(String(tr.date || tr.createdAt || '').slice(0, 10)) + '</td></tr>').join('')
        : '<tr><td colspan="4" class="muted" style="text-align:center;padding:12px">✅ All inter-branch transfers received.</td></tr>')
      + '</tbody></table></div></div>'
      + '</div>';
  } else {
    const shareRows = [
      ['Cash Sales', cashBills, payMatrix.Cash.sales],
      ['UPI / GPay Sales', upiBills, payMatrix.UPI.sales],
      ['Bank / Card / Cheque Sales', bankBills, payMatrix.Bank.sales + payMatrix.Card.sales + payMatrix.Cheque.sales],
      ['Old Jewel Exchange Bills', oldGoldBills, oldJewelSalesAmt],
      ['Chit Linked Bills', chitBills, chitSalesAmt],
      ['Credit / Pending Balance', creditBills, creditSalesAmt]
    ];
    const allTopProducts = [...breakdown.Gold.values(), ...breakdown.Silver.values(), ...breakdown.Diamond.values()].sort((a, b) => b.amt - a.amt).slice(0, 10);
    const totalLoanPrincipal = allLoans.reduce((a, l) => a + n(l.loanAmount || l.principal || l.amount), 0);
    const totalChitCollected = chitRcpts.reduce((a, c) => a + n(c.amount || c.paidAmount), 0);
    tabBody = '<div class="gl-ho-2col">'
      + '<div class="gl-ho-card">'
      + '<div class="gl-ho-card-h"><h3>📈 Sales Summary (with GST · ' + esc(rangeLabel) + ')</h3><b>' + rateMoney(totalSalesAmt) + '</b></div>'
      + '<div class="table"><table><thead><tr><th>Particulars</th><th>Bills</th><th>Amount ₹</th><th>Share</th></tr></thead><tbody>'
      + shareRows.map(([lbl, cnt, amt]) => {
          const pct = totalSalesAmt > 0 ? Math.min(100, Math.round((amt / totalSalesAmt) * 100)) : 0;
          return '<tr><td><b>' + esc(lbl) + '</b></td><td>' + cnt + '</td><td>' + rateMoney(amt) + '</td><td>' + pct + '%</td></tr>';
        }).join('')
      + '</tbody></table></div></div>'

      + '<div class="gl-ho-card">'
      + '<div class="gl-ho-card-h"><h3>🏷️ Branch × Metal Live Tag Stock Matrix</h3><b>' + allTags.length + ' tags · ' + fmt(totStockWt) + ' g</b></div>'
      + '<div class="table"><table><thead><tr><th>Branch</th><th>Gold Wt</th><th>Silver Wt</th><th>Diamond Wt</th><th>Total Tags</th><th>Total Net Wt</th></tr></thead><tbody>'
      + brRows.map(g => '<tr><td><b>' + esc(g.br.name) + '</b></td><td>' + fmt(g.goldWt) + ' g</td><td>' + fmt(g.silverWt) + ' g</td><td>' + fmt(g.diaWt) + ' g</td><td>' + g.stockTags + '</td><td><b>' + fmt(g.stockWt) + ' g</b></td></tr>').join('')
      + '</tbody></table></div></div>'
      + '</div>'

      + '<div class="gl-ho-2col" style="margin-top:10px">'
      + '<div class="gl-ho-card">'
      + '<div class="gl-ho-card-h"><h3>🔥 Top 10 Best-Selling Products (' + esc(rangeLabel) + ')</h3><small>All metals</small></div>'
      + '<div class="table"><table><thead><tr><th>#</th><th>Product</th><th>Pcs</th><th>Net Wt</th><th>Sales ₹</th></tr></thead><tbody>'
      + (allTopProducts.length ? allTopProducts.map((p, idx) => '<tr><td><b>' + (idx + 1) + '</b></td><td><b>' + esc(p.name) + '</b></td><td>' + p.count + '</td><td>' + fmt(p.net) + ' g</td><td><b>' + rateMoney(p.amt) + '</b></td></tr>').join('')
        : '<tr><td colspan="5" class="muted" style="text-align:center;padding:12px">No product sales in this range.</td></tr>')
      + '</tbody></table></div></div>'

      + '<div class="gl-ho-card">'
      + '<div class="gl-ho-card-h"><h3>🏦 Chit &amp; Jewel Loan Portfolio (All Branches)</h3><small>Live summary</small></div>'
      + '<div class="gl-ho-rail-list">'
      + '<button type="button" onclick="if(window.rcOpenStandalone)rcOpenStandalone(\'Chit Scheme\')"><span>Active Chit Accounts</span><b>' + allChits.length + '</b></button>'
      + '<button type="button" onclick="if(window.rcOpenStandalone)rcOpenStandalone(\'Chit Scheme\')"><span>Chit Collected (' + esc(st.range) + ')</span><b>' + rateMoney(totalChitCollected) + '</b></button>'
      + '<button type="button" onclick="if(window.rcOpenStandalone)rcOpenStandalone(\'Jewel Loan\')"><span>Active Jewel Loans</span><b>' + allLoans.length + '</b></button>'
      + '<button type="button" onclick="if(window.rcOpenStandalone)rcOpenStandalone(\'Jewel Loan\')"><span>Active Loan Principal</span><b>' + rateMoney(totalLoanPrincipal) + '</b></button>'
      + '<button type="button" onclick="glSetHoDashTab(\'alerts\')"><span>Pending Customer Dues</span><b style="color:#b91c1c">' + rateMoney(totalPendingDues) + '</b></button>'
      + '</div></div>'
      + '</div>';
  }

  return '<section class="panel gl-ho-dash-shell">'
    + '<style id="glHoDashCss">'
    + '.gl-ho-dash-shell{padding:14px!important;border-top:3.5px solid #d4af37;display:grid;gap:11px}'
    + '.gl-ho-head{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;padding-bottom:10px;border-bottom:1px solid var(--line,#e4ded0)}'
    + '.gl-ho-head h2{margin:0;font-size:17px;font-weight:800;display:flex;align-items:center;gap:7px}'
    + '.gl-ho-toolbar{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px}'
    + '.gl-ho-tabs,.gl-ho-seg{display:inline-flex;flex-wrap:wrap;gap:4px;padding:3px;border-radius:10px;background:var(--erp-soft,#f3eee2);border:1px solid var(--line,#e2dac8)}'
    + '.gl-ho-tabs button,.gl-ho-seg button{min-height:30px!important;height:30px!important;padding:3px 11px!important;border-radius:7px!important;border:0!important;background:transparent!important;font-size:12px!important;font-weight:700!important;cursor:pointer;color:var(--ink,#143d2b)}'
    + '.gl-ho-tabs button.is-on,.gl-ho-seg button.is-on{background:#0f4c32!important;color:#fff!important;box-shadow:0 2px 6px rgba(15,76,50,.22)}'
    + '.gl-ho-dates{display:inline-flex;align-items:center;gap:5px;flex-wrap:wrap}'
    + '.gl-ho-dates input[type="date"]{min-height:30px!important;height:30px!important;padding:2px 7px!important;font-size:11.5px!important;border-radius:7px!important}'
    + '.gl-ho-2col{display:grid;grid-template-columns:minmax(0,2.1fr) minmax(270px,1fr);gap:11px;align-items:start}'
    + '.gl-ho-main,.gl-ho-rail{display:grid;gap:11px;min-width:0}'
    + '.gl-ho-hero{display:grid;grid-template-columns:minmax(220px,1.05fr) minmax(240px,1.15fr);gap:12px;padding:14px;border-radius:12px;background:linear-gradient(135deg,#0d2b1e 0%,#143f2c 58%,#22382c 100%);color:#f6f3eb;border:1px solid rgba(212,175,55,.42)}'
    + '.gl-ho-kicker{font-size:10.5px;font-weight:800;letter-spacing:.06em;color:#f3cf75}'
    + '.gl-ho-hero-amt{font-size:28px;font-weight:900;color:#6ee7b7;margin:5px 0 4px;font-variant-numeric:tabular-nums;line-height:1.15}'
    + '.gl-ho-hero-sub{font-size:12px;color:#d1fae5;line-height:1.35}'
    + '.gl-ho-br-chips{display:flex;flex-wrap:wrap;gap:5px;margin-top:10px}'
    + '.gl-ho-br-chip{min-height:27px!important;height:auto!important;padding:3px 9px!important;border-radius:999px!important;border:1px solid rgba(243,207,117,.45)!important;background:rgba(255,255,255,.1)!important;color:#fff!important;font-size:11px!important;cursor:pointer}'
    + '.gl-ho-hero-kv{display:grid;gap:3px;background:rgba(0,0,0,.22);padding:8px 10px;border-radius:10px;border:1px solid rgba(255,255,255,.12)}'
    + '.gl-ho-kv-row{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:3.5px 4px;border-bottom:1px dashed rgba(255,255,255,.12);font-size:11.8px;cursor:pointer}'
    + '.gl-ho-kv-row:last-child{border-bottom:0}'
    + '.gl-ho-kv-row span{color:#cbd5e1}.gl-ho-kv-row b{color:#fff;font-variant-numeric:tabular-nums}'
    + '.gl-ho-cr{font-style:normal;font-size:10px;padding:1px 5px;border-radius:4px;background:rgba(245,158,11,.25);color:#fde68a;margin-left:3px}'
    + '.gl-ho-card{padding:11px 12px;border-radius:11px;border:1px solid var(--line,#e4ded0);background:var(--white,#fff);min-width:0}'
    + '.gl-ho-card-h{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px}'
    + '.gl-ho-card-h h3{margin:0;font-size:13.5px;font-weight:800}'
    + '.gl-ho-card-h small{font-size:11px;color:var(--muted,#64748b)}'
    + '.gl-ho-counter-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:7px}'
    + '.gl-ho-cnt-tile{display:flex!important;flex-direction:column!important;align-items:flex-start!important;justify-content:space-between!important;gap:4px;padding:8px 10px!important;min-height:58px!important;height:auto!important;border-radius:9px!important;border:1px solid var(--line,#e2dac8)!important;background:var(--erp-soft,#faf7f0)!important;cursor:pointer;text-align:left}'
    + '.gl-ho-cnt-tile span{font-size:10px;font-weight:800;color:var(--muted,#7b5f24);letter-spacing:.03em}'
    + '.gl-ho-cnt-tile b{font-size:18px;font-weight:850;color:var(--ink,#143d2b);font-variant-numeric:tabular-nums}'
    + '.gl-ho-wt-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px}'
    + '.gl-ho-wt-tile{padding:9px 10px;border-radius:9px;border:1px solid var(--line,#e2dac8);border-top:2.5px solid #d4af37;background:var(--erp-soft,#faf7f0);display:grid;gap:2px}'
    + '.gl-ho-wt-tile span{font-size:10px;font-weight:800;color:var(--muted,#7b5f24)}'
    + '.gl-ho-wt-tile b{font-size:16px;font-weight:850;font-variant-numeric:tabular-nums}'
    + '.gl-ho-wt-tile small{font-size:10.5px;color:var(--muted,#64748b)}'
    + '.gl-ho-rail-list{display:grid;gap:5px}'
    + '.gl-ho-rail-list button{display:flex!important;justify-content:space-between!important;align-items:center!important;width:100%;min-height:33px!important;height:auto!important;padding:5px 9px!important;border-radius:8px!important;font-size:12px!important;cursor:pointer}'
    + '.gl-ho-5strip{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px}'
    + '.gl-ho-5strip>div{padding:10px 11px;border-radius:10px;background:linear-gradient(135deg,#0f3524,#194d36);color:#fff;border:1px solid rgba(212,175,55,.38);display:grid;gap:2px}'
    + '.gl-ho-5strip small{font-size:9.8px;font-weight:800;color:#f3cf75;letter-spacing:.04em}'
    + '.gl-ho-5strip b{font-size:16.5px;font-weight:850;color:#fff;font-variant-numeric:tabular-nums}'
    + '.gl-ho-5strip span{font-size:10.8px;color:#a7f3d0}'
    + '.gl-ho-trend{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px;align-items:end;padding-top:6px}'
    + '.gl-ho-trend-col{display:flex;flex-direction:column;align-items:center;gap:3px;min-width:0}'
    + '.gl-ho-trend-val{font-size:9.5px;font-weight:700;color:var(--ink,#143d2b);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}'
    + '.gl-ho-trend-bar-wrap{width:100%;max-width:34px;height:78px;border-radius:7px;background:var(--erp-soft,#f3eee2);display:flex;align-items:flex-end;overflow:hidden;border:1px solid var(--line,#e2dac8)}'
    + '.gl-ho-trend-bar{width:100%;background:linear-gradient(180deg,#d4af37 0%,#0f4c32 100%);border-radius:6px 6px 0 0;transition:height .25s ease}'
    + '.gl-ho-trend-lbl{font-size:10px;font-weight:700;color:var(--muted,#64748b)}'
    + '@media(max-width:1100px){.gl-ho-2col,.gl-ho-hero{grid-template-columns:1fr}.gl-ho-counter-grid{grid-template-columns:repeat(3,minmax(0,1fr))}.gl-ho-wt-grid,.gl-ho-5strip{grid-template-columns:repeat(2,minmax(0,1fr))}}'
    + '@media(max-width:640px){.gl-ho-counter-grid,.gl-ho-wt-grid,.gl-ho-5strip{grid-template-columns:repeat(2,minmax(0,1fr))}}'
    + '</style>'
    + '<div class="gl-ho-head">'
    + '<div><h2>🏛️ Head Office · All Branches Dashboard</h2><div class="muted" style="font-size:11.5px">Consolidated multi-branch command center · ' + brRows.length + ' active branch' + (brRows.length === 1 ? '' : 'es') + ' · Scope: <b>' + esc(rangeLabel) + '</b></div></div>'
    + '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">'
    + '<select onchange="glSetHoDashBranchFilter(this.value)" title="Filter HO Dashboard by Branch" style="min-height:32px;height:32px;padding:2px 8px;border-radius:8px;border:1px solid var(--line);font-size:12px;font-weight:700;color:#0f4c32"><option value="__ALL__"' + (brFilterId === '__ALL__' ? ' selected' : '') + '>🏛️ All Branches (' + brRows.length + ')</option>' + brRows.map(g => '<option value="' + esc(g.br.id) + '"' + (String(brFilterId) === String(g.br.id) ? ' selected' : '') + '>🏢 ' + esc(g.br.name) + '</option>').join('') + '</select>'
    + '<button type="button" onclick="glHoExportCsv()" title="Export Multi-Branch Scorecard CSV">📊 Export CSV</button>'
    + '<button type="button" onclick="glHoShareWhatsappSummary()" style="border-color:#15803d;color:#15803d;font-weight:700" title="Send Executive Summary on WhatsApp">📲 WA Summary</button>'
    + (activeBr && activeBr.isHeadOffice ? '<button type="button" onclick="window.__glHoCounterOnly=true;render()">🏢 ' + esc(activeBr.name) + ' Counter</button>' : '')
    + '<button type="button" onclick="if(window.rgaOpenSetting){go(\'Settings\');rgaOpenSetting(\'Branch\',\'Branch\')}">⚙ Branches</button>'
    + '<button type="button" class="primary" onclick="window.print()">🖨 Print HO</button>'
    + '</div></div>'
    + '<div class="gl-ho-toolbar">'
    + '<div class="gl-ho-tabs" role="tablist">'
    + '<button type="button" class="' + (st.tab === 'overview' ? 'is-on' : '') + '" onclick="glSetHoDashTab(\'overview\')">Overview</button>'
    + '<button type="button" class="' + (st.tab === 'branches' ? 'is-on' : '') + '" onclick="glSetHoDashTab(\'branches\')">Branches (' + brRows.length + ')</button>'
    + '<button type="button" class="' + (st.tab === 'business' ? 'is-on' : '') + '" onclick="glSetHoDashTab(\'business\')">Business</button>'
    + '<button type="button" class="' + (st.tab === 'analytics' ? 'is-on' : '') + '" onclick="glSetHoDashTab(\'analytics\')">Analytics &amp; Stock</button>'
    + '<button type="button" class="' + (st.tab === 'targets' ? 'is-on' : '') + '" onclick="glSetHoDashTab(\'targets\')">🎯 Targets &amp; Staff</button>'
    + '<button type="button" class="' + (st.tab === 'alerts' ? 'is-on' : '') + '" onclick="glSetHoDashTab(\'alerts\')">⚠️ Alerts &amp; Dues' + (alertBadgeCount ? ' (' + alertBadgeCount + ')' : '') + '</button>'
    + '</div>'
    + '<div class="gl-ho-dates">'
    + '<div class="gl-ho-seg">'
    + [['today', 'Today'], ['yesterday', 'Yesterday'], ['7d', '7D'], ['30d', '30D'], ['month', 'Month'], ['fy', 'FY'], ['all', 'All']].map(([k, l]) => '<button type="button" class="' + (st.range === k ? 'is-on' : '') + '" onclick="glSetHoDashRange(\'' + k + '\')">' + l + '</button>').join('')
    + '</div>'
    + '<input type="date" value="' + esc(st.from) + '" aria-label="From Date" onchange="glSetHoDashRange(\'custom\',this.value,window._glHoDashState.to)">'
    + '<span class="muted" style="font-size:11px">to</span>'
    + '<input type="date" value="' + esc(st.to) + '" aria-label="To Date" onchange="glSetHoDashRange(\'custom\',window._glHoDashState.from,this.value)">'
    + '</div></div>'
    + tabBody
    + '</section>';
}
function erpDashboardOverview(){
  if (typeof window.glIsHoDashboardMode === 'function' && window.glIsHoDashboardMode()) {
    return erpMultiBranchDashboardHtml();
  }
  const retail=workspaceMode==='retail',type=retail?'customer':'party';
  const brF=(arr,k)=>retail&&typeof window.glFilterByBranch==='function'?window.glFilterByBranch(arr,k):arr;
  const accounts=brF(retail?db.customers:db.parties,'customer');
  const sales=brF(db.sales.filter(x=>ownerType(x)===type));
  const payments=brF(db.payments.filter(x=>ownerType(x)===type));
  const sum=(rows,fn)=>rows.reduce((total,row)=>total+n(fn(row)),0),grams=v=>fmt(v)+' g',money=rateMoney;
  const receipts=payments.filter(x=>!retail||!(['return','metal'].includes(x.retailKind))),collected=sum(sales,saleCollectionValue)+sum(receipts,accountPaymentValue),goldBalance=sum(accounts,x=>bal(x.id,type)),hallmarkPaid=sum(payments,v2PartyAmountPayment),hallmark=sum(sales,v2HallmarkAmount),collectionFor=method=>sum(sales,x=>v2CollectionByMethod(x,method))+sum(receipts,x=>(x.method||x.kind||'Cash')===method?accountPaymentValue(x):0);
  const activeBr=retail&&typeof window.glActiveBranchObj==='function'?window.glActiveBranchObj():null;
  const scopeTag=activeBr?esc(activeBr.name)+(activeBr.code?' ('+esc(activeBr.code)+')':''):'All records';
  const financial=retail?[
    ['Purchase value',money(sum(sales,v2SalePurchase)),'Summary'],['Payments collected',money(collected),'Payments'],['Pending balance',money(goldBalance),'Summary','erp-metric-balance'],['Old gold credit',money(sum(sales,x=>x.exchangeAmount)),'Ledger'],['Opening balances',money(sum(accounts,x=>accountOpening(x,type))),'Ledger'],['Registered customers',accounts.length,'Register']
  ]:[['Pure gold payable',grams(sum(sales,accountSaleValue)),'Summary'],['Gold credited',grams(sum(payments,accountPaymentValue)),'Payments'],['Gold balance',grams(goldBalance),'Ledger','erp-metric-balance'],['Hallmark charged',money(hallmark),'Summary'],['Hallmark paid',money(hallmarkPaid),'Payments'],['Hallmark balance',money(sum(accounts,x=>v2PartyAmountCurrent(x.id))),'Ledger','erp-metric-balance']];
  const activity=retail?[
    ['Sales invoices',sales.length,'Sales Entry'],['Gold sold',grams(sum(sales,x=>x.weight)),'Summary'],['Pieces sold',sum(sales,x=>x.pieces),'Summary'],['Old gold received',grams(sum(sales,x=>v2OldGoldWeight(x))),'Ledger'],['Cash received',money(collectionFor('Cash')),'Payments'],['Cheque received',money(collectionFor('Cheque')),'Payments'],['GPay received',money(collectionFor('GPay')),'Payments'],['Receipt entries',receipts.length+sales.filter(x=>saleCollectionValue(x)>0).length,'Payments']
  ]:[['Sales entries',sales.length,'Sales Entry'],['Gold taken',grams(sum(sales,x=>x.weight)),'Summary'],['Pieces sold',sum(sales,x=>x.pieces),'Summary'],['Payment entries',payments.length,'Payments'],['Metal received',grams(sum(payments,x=>x.kind!=='Cash'?x.weight:0)),'Payments'],['Cash for gold',money(sum(payments,x=>x.kind==='Cash'&&x.cashPurpose!=='hallmark'?x.amount:0)),'Payments'],['Hallmark received',money(hallmarkPaid),'Payments'],['Registered parties',accounts.length,'Register']];
  const actions=[[retail?'Customer register':'Party register','Contact and opening balance','Register','people'],['Sales entry',retail?'Create a customer invoice':'Record gold and hallmark','Sales Entry','sale'],[retail?'Customer payment':'Party payment','Record a receipt','Payments','payment'],['Ledger & reports','Complete transaction history','Ledger','ledger']];
  return erpMultiBranchDashboardHtml()+'<section class="panel erp-financial-panel"><div class="erp-panel-heading"><h2>'+(retail?'Business balances':'Gold & hallmark balances')+'</h2><span class="erp-period-tag">'+scopeTag+'</span></div><div class="erp-financial-grid">'+financial.map(x=>erpMetric(...x)).join('')+'</div></section><div class="erp-dashboard-lower"><section class="panel erp-activity-panel"><div class="erp-panel-heading"><h2>Sales & receipts</h2><button type="button" class="erp-period-tag" onclick="go(\'Summary\')">View summary '+erpIcon('arrow')+'</button></div><div class="erp-activity-grid">'+activity.map(x=>erpMetric(...x)).join('')+'</div></section><section class="panel erp-workspace-hub"><div class="erp-panel-heading"><h2>Workspace actions</h2></div><div class="erp-hub-actions">'+actions.map(([label,detail,target,icon])=>'<button type="button" onclick="go(\''+target+'\')"><span class="erp-hub-icon">'+erpIcon(icon)+'</span><span><b>'+label+'</b><small>'+detail+'</small></span>'+erpIcon('arrow')+'</button>').join('')+'</div></section></div>';
}
const erpPreviousDashboard=window.dash;
window.dash=function(){const source=erpPreviousDashboard(),start=source.indexOf('<div class="cards">'),recent=source.indexOf('<section class="panel"><h2>Recent ');if(start<0||recent<0)return source;if(typeof window.glIsHoDashboardMode==='function'&&window.glIsHoDashboardMode())return source.slice(0,start)+erpDashboardOverview();let html=source.slice(0,start)+erpDashboardOverview()+source.slice(recent);return html.replace('<section class="panel hint"><b>Balance guide</b>', '<section class="panel hint erp-balance-guide"><b>Balance guide</b>');};
function erpDecorate(){
  if(!session){document.body.classList.add('gl-auth-active');document.getElementById('erpSideSearch')?.remove();document.getElementById('erpSideCaption')?.remove();document.getElementById('erpSideMode')?.remove();document.getElementById('erpWorkbar')?.remove();document.getElementById('nav')?.querySelectorAll(':scope>button:not(.active)')?.forEach(b=>b.remove());return;}document.body.classList.remove('gl-auth-active');document.body.dataset.erp='true';document.body.dataset.erpPage=page;document.body.dataset.erpMode=workspaceMode;const brand=document.querySelector('.brand');const crestSvg=window.glBrandLogoSvg||'<svg class="gl-brand-crest-svg" width="34" height="34" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="glRoyalGold" x1="15" y1="10" x2="105" y2="110" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#FCE79C"/><stop offset="45%" stop-color="#D4AF37"/><stop offset="100%" stop-color="#9A711C"/></linearGradient></defs><circle cx="60" cy="60" r="54" stroke="url(#glRoyalGold)" stroke-width="2.2" stroke-dasharray="4 2" opacity="0.55"/><polygon points="60,8 96,23 111,60 96,97 60,112 24,97 9,60 24,23" stroke="url(#glRoyalGold)" stroke-width="2.5" fill="none"/><path d="M60 20L78 35L60 66L42 35L60 20Z" fill="url(#glRoyalGold)"/><path d="M42 35H78M60 20L51 35L60 66L69 35L60 20Z" stroke="#10231B" stroke-width="1.6"/><path d="M58 72C42 72 26 60 24 42C39 43 52 54 58 72Z" fill="url(#glRoyalGold)"/><path d="M62 72C78 72 94 60 96 42C81 43 68 54 62 72Z" fill="url(#glRoyalGold)"/><path d="M58 88C43 87 31 79 27 65C40 67 51 75 58 88Z" fill="url(#glRoyalGold)" opacity="0.88"/><path d="M62 88C77 87 89 79 93 65C80 67 69 75 62 88Z" fill="url(#glRoyalGold)" opacity="0.88"/><path d="M60 66V98" stroke="url(#glRoyalGold)" stroke-width="3" stroke-linecap="round"/><circle cx="60" cy="101" r="3" fill="#FCE79C"/></svg>';if(brand&&!brand.querySelector('.gl-brand-crest-svg'))brand.innerHTML='<span class="erp-brand-mark" aria-hidden="true">'+crestSvg+'</span><span class="erp-brand-name">Goldleaf<small>JEWELLERY ERP</small></span><button type="button" class="erp-drawer-close" onclick="erpToggleSidebar(false)" aria-label="Close menu">✕</button>';const name=brand?.querySelector('.erp-brand-mark')?.nextElementSibling;name?.classList.add('erp-brand-name');erpBuildShell();erpApplyModuleEntitlements();erpRefreshDialogState();erpSyncGSTButton();}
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
    'Update Center':'புதுப்பிப்பு மையம்','CRM & Orders':'ஆர்டர்கள் & CRM','Cost Structure':'செலவு அமைப்பு','Backup':'காப்பு (Backup)','Backup & Restore (Drive / Local)':'காப்பு மற்றும் மீட்டெடுப்பு (Drive / Local)','Jewel Loan & Auction':'நகைக் கடன் மற்றும் ஏலம்','Order Tracking':'ஆர்டர் கண்காணிப்பு','Stock & Tagging':'இருப்பு மற்றும் டேக்கிங்','Stock Verification':'இருப்பு சரிபார்ப்பு','All Settings':'அனைத்து அமைப்புகள்',
    'Quotation History':'கொட்டேஷன் வரலாறு','New Estimation':'புதிய மதிப்பீடு','Estimation':'மதிப்பீடு','Quotation':'கொட்டேஷன்','Customer':'வாடிக்கையாளர்','Mobile':'மொபைல்','Phone':'தொலைபேசி','Address':'முகவரி','Item Name':'பொருள் பெயர்','Category':'வகை','Purity':'தரம்','Gross Wt':'மொத்த எடை','Net Wt':'நிகர எடை','Stone Wt':'கல் எடை','Wastage':'சேதாரம்','Making':'செய்லக்கூலி','Making Charge':'செய்லக்கூலி','Rate':'விலை','Amount':'தொகை','Total':'மொத்தம்','Grand Total':'மொத்தத் தொகை','Discount':'தள்ளுபடி','Old Gold':'பழைய தங்கம்','Cash':'ரொக்கம்','Balance':'நிலுவை','Save':'சேமி','Cancel':'ரத்து செய்','Print':'அச்சிடு','Preview':'முன்னோட்டம்','Delete':'நீக்கு','Edit':'திருத்து','Add':'சேர்','Search':'தேடு','Date':'தேதி','Status':'நிலை','Actions':'செயல்கள்','Remarks':'குறிப்பு',
    'Quotation No':'கொட்டேஷன் எண்','Date & Time':'தேதி & நேரம்','Valid Until':'செல்லுபடியாகும் தேதி','24K Base ₹/g':'24K அடிப்படை ₹/கிராம்','Sales Rep / Reference':'விற்பனையாளர் / குறிப்பு','Grs g':'மொத்த கிராம்','Stn g':'கல் கிராம்','MC ₹':'செய்லக்கூலி ₹','Rate ₹':'விலை ₹','Amount ₹':'தொகை ₹','Gross g':'மொத்த கிராம்','Net g':'நிகர கிராம்','Rate ₹/g':'விலை ₹/கிராம்','Total ₹':'மொத்தம் ₹','Tag / HUID':'டேக் / HUID','Wst %':'சேதாரம் %','Clear All':'அனைத்தையும் அழி','Less Type':'கழிவு வகை','Pure Rate':'சுத்த விலை','Touch(%)':'டச் (%)','＋ Load Tag':'＋ டேக் ஏற்று','Select Tagged Stock for Quotation':'கொட்டேஷனுக்கான டேக் இருப்பைத் தேர்ந்தெடுக்கவும்','＋ Add Selected to Quotation':'＋ தேர்ந்தெடுத்ததை கொட்டேஷனில் சேர்','Use remaining':'மீதியை பயன்படுத்து','Find':'தேடு','New':'புதியது','Old Exchange Details':'பழைய நகை மாற்ற விவரம்','Customer WhatsApp Number':'வாடிக்கையாளர் WhatsApp எண்','Step 1':'படி 1','Step 2':'படி 2','Step 3':'படி 3','Step 4':'படி 4',
    'Items':'பொருட்கள்','Item':'பொருள்','Items Subtotal':'பொருட்கள் கூட்டுத்தொகை','Item #':'எண்','Tag / Barcode':'டேக் / பார்கோடு','Tag / Code':'டேக் / குறியீடு','Product Name':'பொருள் பெயர்','Purity %':'தூய்மை %','Gross Wt (g)':'மொத்த எடை (கி)','Stone Wt (g)':'கல் எடை (கி)','Net Wt (g)':'நிகர எடை (கி)','Making Charge':'செய்கூலி','Rate + GST':'விலை + GST','Line Amount':'வரித் தொகை','Stn':'கல்','VA /g':'VA /கிராம்','Making ₹':'செய்கூலி ₹','Stone ₹':'கல் ₹','Stone g':'கல் கிராம்','Qty (Pcs)':'எண்ணிக்கை','Pur':'தூய்மை','Tax':'வரி','Multi':'பல','Manual':'கைமுறை','Load Tag':'டேக் ஏற்று','Add Selected to Quotation':'கொட்டேஷனில் சேர்','Customer Chit Plan':'வாடிக்கையாளர் சீட்டுத் திட்டம்','Weight (g)':'எடை (கி)','Pure ₹/g':'சுத்தம் ₹/கிராம்','Collected (₹)':'வசூல் (₹)','Method':'முறை','Ref / Txn #':'குறிப்பு / Txn #','Old Exchange':'பழைய மாற்றம்','Chit Less':'சீட்டுக் கழிவு','Net Payable':'செலுத்த வேண்டியது','Collected':'வசூலித்தது','Balance Due':'மீதி நிலுவை','BALANCE DUE':'மீதி நிலுவை','Balance After Refund':'பணம் திருப்பிய பின் மீதி','Excess / Credit':'கூடுதல் வரவு','Excess / Change to Give Customer':'வாடிக்கையாளருக்குத் திருப்பித் தர வேண்டிய சில்லறை','Return Mode':'திருப்பும் முறை','Return Ref / Note':'திருப்பிய குறிப்பு','Old Gold, Return, Chit, Paid & Discount':'பழைய தங்கம், திருப்பம், சீட்டு, வசூல் & தள்ளுபடி','Old':'பழையது','Q.Return':'கொட்டேஷன் திருப்பம்','Disc':'தள்ளுபடி','Quotation notes / terms':'கொட்டேஷன் குறிப்புகள் / விதிமுறைகள்','Search customer, mobile, item, tag or Quote #':'வாடிக்கையாளர், மொபைல், பொருள், டேக் அல்லது கொட்டேஷன் # தேடு','Scan or Search Tag Code / HUID':'டேக் / HUID ஸ்கேன் அல்லது தேடு','Search tag or product':'டேக் அல்லது பொருளைத் தேடு','Type customer name or mobile':'வாடிக்கையாளர் பெயர் அல்லது மொபைல் உள்ளிடு','Auto generated':'தானாக உருவாகும்','All Settled':'முழுவதும் தீர்ந்தது','Payment Status':'கட்டண நிலை','Settled (₹ 0.00)':'தீர்க்கப்பட்டது (₹ 0.00)','Settled':'தீர்க்கப்பட்டது','No advance/payment collected':'முன்பணம் / கட்டணம் பெறவில்லை','Continue WhatsApp':'WhatsApp தொடரவும்','WhatsApp Quotation':'WhatsApp கொட்டேஷன்','PDF & Message Format':'PDF & செய்தி வடிவம்','Select Customer in Step 1':'படி 1-ல் வாடிக்கையாளரைத் தேர்வு செய்','Saved estimates':'சேமித்த மதிப்பீடுகள்','Quotation Return':'கொட்டேஷன் திருப்பம்','Remaining':'மீதி',
    'Back':'பின்செல்','Back to Lists':'பட்டியலுக்குத் திரும்பு','Back to All Settings':'அனைத்து அமைப்புகளுக்கும் திரும்பு','Back to Ledgers':'பேரேடுகளுக்குத் திரும்பு','Auto':'தானியங்கி','Tag':'டேக்','HUID':'HUID','Model':'மாதிரி','GST %':'GST %','Wst':'சேதாரம்','HSN':'HSN','MC':'செய்கூலி','Wgt':'எடை','Name':'பெயர்','Bills':'பில்கள்','Share':'பகிர்','Share report':'அறிக்கை பகிர்','CSV':'CSV','View PDF':'PDF பார்','Print PDF':'PDF அச்சிடு','Export Excel':'Excel ஏற்றுமதி','Reset filters':'வடிகட்டிகளை மீட்டமை','Filter':'வடிகட்டு','Switch':'மாற்று','Super Admin':'சூப்பர் அட்மின்','Admin':'நிர்வாகி','Team':'குழு','Branch':'கிளை','Branches':'கிளைகள்','Overview':'சுருக்கம்','Analytics & Stock':'பகுப்பாய்வு & இருப்பு','Print HO Report':'HO அறிக்கை அச்சிடு','Calculator':'கால்குலேட்டர்','GST Calculator':'GST கால்குலேட்டர்',
    'Customer Name':'வாடிக்கையாளர் பெயர்','Customer Number':'வாடிக்கையாளர் எண்','Customer No':'வாடிக்கையாளர் எண்','Customer Information':'வாடிக்கையாளர் விவரம்','1. Customer Information':'1. வாடிக்கையாளர் விவரம்','Alternate Number':'மாற்று எண்','10-digit mobile':'10-இலக்க மொபைல்','Salutation':'அழைப்பு','Gender':'பாலினம்','Date of Birth':'பிறந்த தேதி','Anniversary Date':'திருமண நாள்','Blood Group':'இரத்த வகை','Religion':'மதம்','Religion Type':'மத வகை','Profession Type':'தொழில் வகை','Vehicle Type':'வாகன வகை','Customer Base':'வாடிக்கையாளர் தளம்','Customer Segment':'வாடிக்கையாளர் பிரிவு','Segment / Group':'பிரிவு / குழு','Customer Groups':'வாடிக்கையாளர் குழுக்கள்','Aadhaar':'ஆதார்','Aadhaar Number':'ஆதார் எண்','PAN / GST':'PAN / GST','PAN Number':'PAN எண்','GST No':'GST எண்','GST Registration Type':'GST பதிவு வகை','GST Reg Type':'GST பதிவு வகை','Udyam Reg No':'உத்யம் பதிவு எண்','District':'மாவட்டம்','Pin Code':'பின் கோடு','Pincode':'பின் கோடு','Door No':'கதவு எண்','Address Line 1':'முகவரி வரி 1','Address Line 2':'முகவரி வரி 2','Address / Street Name':'முகவரி / தெரு பெயர்','Street / Area':'தெரு / பகுதி','Type / Area':'பகுதி வகை','Landmark / Ref':'அடையாளம் / குறிப்பு','Address & KYC':'முகவரி & KYC','Email ID':'மின்னஞ்சல்','Email Id':'மின்னஞ்சல்','STD Code':'STD குறியீடு','LandLine Number':'தரைவழி எண்','Landline':'தரைவழி எண்','Bank Details':'வங்கி விவரங்கள்','2. Bank Details':'2. வங்கி விவரங்கள்','Bank Name':'வங்கிப் பெயர்','Account No':'கணக்கு எண்','Bank Account Number':'வங்கி கணக்கு எண்','Re-Enter Bank Account No':'வங்கி கணக்கு எண்ணை மீண்டும் உள்ளிடு','IFSC':'IFSC','IFSC Code':'IFSC குறியீடு','Bank Branch Name':'வங்கிக் கிளைப் பெயர்','Holder':'கணக்குதாரர்','Account Holder Name':'கணக்குதாரர் பெயர்','Nominee':'நாமினி','UPI ID':'UPI ஐடி','Opening Balance ₹':'தொடக்க இருப்பு ₹','Relation Type':'உறவு வகை','Relation Name':'உறவினர் பெயர்','Add Family Member':'குடும்ப உறுப்பினர் சேர்','Member Name':'உறுப்பினர் பெயர்','Relationship':'உறவு','Occupation':'தொழில்','Marital Status':'திருமண நிலை',
    'Supplier Name':'சப்ளையர் பெயர்','Supplier Code':'சப்ளையர் குறியீடு','Supplier Number':'சப்ளையர் எண்','Supplier No':'சப்ளையர் எண்','Supplier Information':'சப்ளையர் விவரம்','1. Supplier Information':'1. சப்ளையர் விவரம்','2. Bank & Settlement Details':'2. வங்கி & செட்டில்மென்ட் விவரம்','3. Address Information':'3. முகவரி விவரம்','Save Supplier':'சப்ளையரைச் சேமி','New Supplier':'புதிய சப்ளையர்','Opening Amount':'தொடக்கத் தொகை','Opening Amount ₹':'தொடக்கத் தொகை ₹','Opening Gold / Silver':'தொடக்க தங்கம் / வெள்ளி','Opening Gold g':'தொடக்க தங்கம் (கி)','Opening Silver g':'தொடக்க வெள்ளி (கி)','Contact Person':'தொடர்பு நபர்','Contact Person Name':'தொடர்பு நபர் பெயர்','Contact Mobile':'தொடர்பு மொபைல்','Credit Days':'கடன் நாட்கள்','TCS / TDS':'TCS / TDS','Activity History':'செயல்பாட்டு வரலாறு','Closing Balance':'இறுதி இருப்பு',
    'Order No':'ஆர்டர் எண்','Order Date':'ஆர்டர் தேதி','Delivery Date':'டெலிவரி தேதி','Sales Person':'விற்பனையாளர்','Order Details':'ஆர்டர் விவரங்கள்','Order Information':'ஆர்டர் தகவல்','Order Items':'ஆர்டர் பொருட்கள்','Order Sales Amount':'ஆர்டர் விற்பனைத் தொகை','Tax Amount (GST)':'வரித் தொகை (GST)','Old Jewel / Chit Credit':'பழைய நகை / சீட்டு வரவு','Net Amount':'நிகரத் தொகை','Paid / Advance':'செலுத்தியது / முன்பணம்','Balance Amount':'மீதித் தொகை','Save Order':'ஆர்டரைச் சேமி','Convert to Quotation':'கொட்டேஷனாக மாற்று','Convert Into Sale Bill':'விற்பனை பில்லாக மாற்று','Capture Item Photo':'பொருள் படம் எடு','Capture Photo':'படம் எடு','Item Attachments':'பொருள் இணைப்புகள்','Upload Gallery':'கேலரியில் பதிவேற்று','Open Camera':'கேமரா திற','Repair No':'பழுதுபார்ப்பு எண்','Received Date':'பெற்ற தேதி','Assigned Goldsmith / Karigar':'ஒதுக்கப்பட்ட பொற்கொல்லர்','Repair Status':'பழுதுபார்ப்பு நிலை','Repair Remarks / Defect Notes':'குறைபாடு குறிப்புகள்','Save Call Log':'அழைப்புப் பதிவைச் சேமி','Call Date':'அழைப்பு தேதி','Call Type':'அழைப்பு வகை','Call Response':'அழைப்பு பதில்','Next Follow-up Date':'அடுத்த பின்தொடர்தல் தேதி','Follow-up Date':'பின்தொடர்தல் தேதி','Log Call':'அழைப்பு பதிவு','Call':'அழை','Lead Status':'லீட் நிலை','Lead Source':'லீட் மூலம்','Lead Owner':'லீட் பொறுப்பாளர்','Interested Products':'விருப்பப் பொருட்கள்','Budget ₹':'பட்ஜெட் ₹','Save Lead':'லீட் சேமி','Create Lead':'லீட் உருவாக்கு','Visit Date':'வருகை தேதி','Visitor Type':'வருகையாளர் வகை','Save Visitor':'வருகையாளர் சேமி','Create Visitor':'வருகையாளர் உருவாக்கு','Feedback':'கருத்து','Save Feedback':'கருத்தைச் சேமி','Campaign':'பிரச்சாரம்','Campaigns':'பிரச்சாரங்கள்','Campaign Name':'பிரச்சாரப் பெயர்','Save Campaign':'பிரச்சாரம் சேமி','Create Campaign':'பிரச்சாரம் உருவாக்கு','Save Question':'கேள்வியைச் சேமி','Create Question':'கேள்வி உருவாக்கு','Generate Vouchers':'வவுச்சர் உருவாக்கு','Create Vouchers':'வவுச்சர்கள் உருவாக்கு',
    'Tagging Lists':'டேக்கிங் பட்டியல்','Products info':'பொருட்கள் விவரம்','Quick Size Matrix (5–12 / Chains)':'விரைவு அளவு அட்டவணை','Gram based':'கிராம் அடிப்படை','Item based':'பொருள் அடிப்படை','Auto tag codes':'தானியங்கி டேக் குறியீடுகள்','Add new item':'புதிய பொருள் சேர்','Same product group':'அதே பொருள் குழு','Same product':'அதே பொருள்','Display / preview':'காட்சி / முன்னோட்டம்','Save & print tag':'சேமி & டேக் அச்சிடு','Save & print tags':'சேமி & டேக்குகள் அச்சிடு','Clear / new':'அழி / புதியது','Create Lot':'லாட் உருவாக்கு','Import Purchase':'கொள்முதல் இறக்குமதி','Opening Stock to Lot':'தொடக்க இருப்பை லாட்டில் சேர்','Add row':'வரிசை சேர்','Save & Print':'சேமி & அச்சிடு','Save bill':'பில்லைச் சேமி','Delete bill':'பில்லை நீக்கு','Split Payments':'பிரித்துச் செலுத்தல்','Net balance to pay':'செலுத்த வேண்டிய நிகர மீதி','Collected now':'இப்போது வசூலித்தது','Bill totals':'பில் மொத்தங்கள்','Loan No':'கடன் எண்','Save draft':'வரைவைச் சேமி','Personal Info':'தனிப்பட்ட விவரம்','Edit Profile Details':'சுயவிவரத்தைத் திருத்து','Old Password':'பழைய கடவுச்சொல்','New Password':'புதிய கடவுச்சொல்','Confirm Password':'கடவுச்சொல்லை உறுதி செய்','Change Password':'கடவுச்சொல் மாற்று','Change PIN & Auto-Lock':'PIN & தானியங்கி பூட்டு','Old PIN':'பழைய PIN','New PIN (4–6 digits)':'புதிய PIN (4–6 இலக்கங்கள்)','Confirm PIN':'PIN உறுதி செய்','Save PIN':'PIN சேமி','Lock Now':'இப்போது பூட்டு','Fingerprint Register & Change':'கைரேகை பதிவு & மாற்றம்','Register Fingerprint':'கைரேகை பதிவு செய்','Change Fingerprint':'கைரேகையை மாற்று','Test Fingerprint':'கைரேகை சோதனை','Device Information':'சாதன விவரம்','My Login Sessions':'என் உள்நுழைவு அமர்வுகள்','First Name':'முதல் பெயர்','Last Name':'கடைசிப் பெயர்','Txn No':'பரிவர்த்தனை எண்','Narration':'விளக்கம்','Debit':'பற்று (Dr)','Credit':'வரவு (Cr)','Total Debit':'மொத்தப் பற்று','Total Credit':'மொத்த வரவு','Print Statement':'அறிக்கை அச்சிடு','Setup Cash/Bank/Expense Ledgers':'ரொக்கம்/வங்கி/செலவு பேரேடு அமை','Create Ledger':'பேரேடு உருவாக்கு','Save Ledger':'பேரேடு சேமி','Save All':'அனைத்தையும் சேமி','Cash / Bank':'ரொக்கம் / வங்கி','Search By Ledger Name':'பேரேடு பெயரால் தேடு','Search By Group Name':'குழு பெயரால் தேடு','CASH BALANCE':'ரொக்க இருப்பு','PURE GOLD BALANCE':'சுத்தத் தங்க இருப்பு','PURE SILVER BALANCE':'சுத்த வெள்ளி இருப்பு','TOTAL INCOME':'மொத்த வருமானம்','TOTAL EXPENSE':'மொத்த செலவு','TOTAL LIABILITIES':'மொத்த பொறுப்புகள்','TOTAL ASSETS':'மொத்த சொத்துகள்','Net Profit':'நிகர லாபம்','Net Loss':'நிகர நஷ்டம்',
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
  Object.assign(TA_DICT,{"Home":"முகப்பு","Sales history":"விற்பனை வரலாறு","Sales section":"விற்பனைப் பகுதி","Rates":"விலைகள்","Done":"முடிந்தது","Details":"விவரங்கள்","Chit Info":"சீட்டு விவரம்","No chit linked":"சீட்டு இணைக்கப்படவில்லை","Save customer":"வாடிக்கையாளரைச் சேமி","Register your first customer":"முதல் வாடிக்கையாளரைப் பதிவு செய்","GST treatment":"GST கணக்கீடு","Add GST to price":"விலையில் GST சேர்","Price includes GST":"விலையில் GST அடங்கும்","Bill details":"பில் விவரங்கள்","More bill details":"மேலும் பில் விவரங்கள்","Sales type":"விற்பனை வகை","Payment terms":"கட்டண விதிமுறைகள்","Product photo":"பொருள் படம்","Jewellery items":"நகைப் பொருட்கள்","Totals":"மொத்தங்கள்","Adjustments & receipts":"சரிசெய்தல் மற்றும் ரசீதுகள்","Apply advances":"முன்பணத்தைப் பயன்படுத்து","Purchase Value":"கொள்முதல் மதிப்பு","Cash change to give":"திருப்பித் தர வேண்டிய ரொக்கம்","Payment collection":"பணம் வசூல்","Total Collected":"மொத்த வசூல்","Net balance to collect":"வசூலிக்க வேண்டிய நிகரத் தொகை","Balance settled":"நிலுவை தீர்க்கப்பட்டது","Customer credit":"வாடிக்கையாளர் வரவு","Refund / advance excess":"திருப்பித் தரும் தொகை / கூடுதல் முன்பணம்","Editing":"திருத்தப்படுகிறது","Saved":"சேமிக்கப்பட்டது","Saved Old Gold Items":"சேமித்த பழைய தங்கப் பொருட்கள்","Type":"வகை","Total Old Gold":"பழைய தங்க மொத்தம்","Product":"பொருள்","Select product":"பொருளைத் தேர்வு செய்","Tag / barcode":"டேக் / பார்கோடு","No tag":"டேக் இல்லை","Gross g":"மொத்த எடை (கி)","Less g":"கழிவு எடை (கி)","Net g":"நிகர எடை (கி)","Purity K":"தூய்மை (கேரட்)","Wastage %":"சேதாரம் %","Rate / g ₹":"கிராம் விலை ₹","Making / piece ₹":"ஒரு பொருளின் செய்கூலி ₹","Remove":"அகற்று","OFF":"ஆஃப்","ON":"ஆன்","Consider Chit Weight":"சீட்டு எடையைக் கணக்கில் எடு","Chit Bonus ₹":"சீட்டு போனஸ் ₹","Deduction ₹":"கழிப்பு ₹","Net Chit Less":"நிகர சீட்டுக் கழிப்பு","Gold":"தங்கம்","Silver":"வெள்ளி","Platinum":"பிளாட்டினம்","Select Tagged Stock for Quotation":"கொட்டேஷனுக்கான டேக் இருப்பைத் தேர்வு செய்","Select shown":"காட்டியவற்றைத் தேர்வு செய்","NET ESTIMATE PAYABLE":"செலுத்த வேண்டிய நிகர மதிப்பீடு","BALANCE FULLY SETTLED":"நிலுவை முழுவதும் தீர்க்கப்பட்டது","Lot purchase":"லாட் கொள்முதல்","Tax type":"வரி வகை","Before GST":"GST-க்கு முன்","Manual amount":"கைமுறையில் தொகை","Other charges":"பிற கட்டணங்கள்","Suppliers":"சப்ளையர்கள்","Supplier":"சப்ளையர்","History":"வரலாறு","Purchase section":"கொள்முதல் பகுதி","Select original purchase":"அசல் கொள்முதலைத் தேர்வு செய்","Original purchase":"அசல் கொள்முதல்","Original item":"அசல் பொருள்","Direction":"பரிவர்த்தனை திசை","Payment entry type":"கட்டணப் பதிவு வகை","Payment methods":"கட்டண முறைகள்","Metal":"உலோகம்","Cash Ledger Balance":"ரொக்கப் பேரேடு இருப்பு","Pure Gold Vault":"சுத்தத் தங்க இருப்பு","Pure Silver Vault":"சுத்த வெள்ளி இருப்பு","Group Name":"குழுப் பெயர்","Group Type":"குழு வகை","Ledger Groups :: Hierarchy":"பேரேட்டுக் குழு வரிசை","Group-wise":"குழு வாரியாக","List-wise":"பட்டியல் வாரியாக","System":"அமைப்பு","Groups":"குழுக்கள்","Group":"குழு","Action":"செயல்","Parent Group":"முதன்மைக் குழு","Product Group":"பொருள் குழு","Ornament Type":"நகை வகை","Ornaments Type":"நகை வகை","Base Group":"அடிப்படைக் குழு","Sizes":"அளவுகள்","Description":"விளக்கம்","Created":"உருவாக்கப்பட்டது","Updated":"புதுப்பிக்கப்பட்டது","Product Sizes":"பொருள் அளவுகள்","Save Product Group":"பொருள் குழுவைச் சேமி","Yes":"ஆம்","No":"இல்லை","All Sales Invoices":"அனைத்து விற்பனை பில்கள்","View JSON":"JSON பார்க்கவும்","Horizontal":"கிடைமட்டம்","Vertical":"செங்குத்து","All Ledgers":"அனைத்து பேரேடுகள்","OPENING BALANCE (CASH & BANK)":"தொடக்க இருப்பு (ரொக்கம் மற்றும் வங்கி)","RETAIL SALES COLLECTIONS":"சில்லறை விற்பனை வசூல்","CUSTOMER RECEIPTS & ADVANCES":"வாடிக்கையாளர் ரசீதுகள் மற்றும் முன்பணம்","CHIT SCHEME COLLECTIONS":"சீட்டுத் திட்ட வசூல்","ORDER & REPAIR ADVANCES":"ஆர்டர் மற்றும் பழுதுபார்ப்பு முன்பணம்","RETAIL SUPPLIER PAYMENTS & PURCHASES":"சில்லறை சப்ளையர் கட்டணங்கள் மற்றும் கொள்முதல்","OLD JEWEL PURCHASES":"பழைய நகைக் கொள்முதல்","SALES RETURNS / REFUNDS":"விற்பனைத் திருப்பம் / பணம் திருப்புதல்","Group code":"குழுக் குறியீடு","Print name":"அச்சுப் பெயர்","Ornament / metal":"நகை / உலோகம்","Product size":"பொருள் அளவு","Product groups":"பொருள் குழுக்கள்","Required Fields Configuration":"கட்டாயப் புல அமைப்பு","Product code / SKU":"பொருள் குறியீடு / SKU","Select group":"குழுவைத் தேர்வு செய்","Category":"வகைப்பாடு","Product name":"பொருள் பெயர்","Metal / ornament":"உலோகம் / நகை","Product type":"பொருள் வகை","Base unit":"அடிப்படை அலகு","Rate source":"விலை மூலம்","Manual rate":"கைமுறை விலை","Default weight":"இயல்புநிலை எடை","Tag prefix / series":"டேக் முன்னொட்டு / தொடர்","Next tag number":"அடுத்த டேக் எண்","Wastage minimum":"குறைந்தபட்ச சேதாரம்","Wastage maximum":"அதிகபட்ச சேதாரம்","Wastage type":"சேதார வகை","Default wastage":"இயல்புநிலை சேதாரம்","Making charge type":"செய்கூலி வகை","Making charge value":"செய்கூலி மதிப்பு","Stone type":"கல் வகை","Export CSV":"CSV ஏற்றுமதி","Print":"அச்சிடு","Copy":"நகலெடு","Open":"திற","Verify date":"சரிபார்ப்பு தேதி","Available":"கிடைக்கிறது","Verified":"சரிபார்க்கப்பட்டது","Invalid":"செல்லாதது","Missing":"காணவில்லை","Counter":"கவுண்டர்","Audit name":"தணிக்கை பெயர்","Undo":"மீட்டெடு","Tag No":"டேக் எண்","Qty":"எண்ணிக்கை","Weight g":"எடை (கி)","Verify tag":"டேக்கைச் சரிபார்","Loan No.":"கடன் எண்","Payment Mode":"கட்டண முறை","Save Interest Payment":"வட்டிக் கட்டணத்தைச் சேமி","Transaction Type":"பரிவர்த்தனை வகை","Release Type":"விடுவிப்பு வகை","Save Redemption / Release":"மீட்பு / விடுவிப்பைச் சேமி","Notice Status":"அறிவிப்பு நிலை","Delivery Mode":"விநியோக முறை","Save Auction Notice":"ஏல அறிவிப்பைச் சேமி","More":"மேலும்","Refresh":"புதுப்பி","Validity / extend plan":"செல்லுபடி / திட்ட நீட்டிப்பு","Shop signup link":"கடைப் பதிவு இணைப்பு","Copy link":"இணைப்பை நகலெடு","Create shop invitation":"கடை அழைப்பை உருவாக்கு","Recent registrations":"சமீபத்திய பதிவுகள்","Seat usage by shop":"கடை வாரியான பயனர் பயன்பாடு","Payment summary":"கட்டணச் சுருக்கம்","Platform account report":"தளக் கணக்கு அறிக்கை","Edit registration":"பதிவைத் திருத்து","Address":"முகவரி","Shops & access":"கடைகள் மற்றும் அணுகல்","Create shop":"கடை உருவாக்கு","Users & seats":"பயனர்கள் மற்றும் இடங்கள்","Subscription plans":"சந்தா திட்டங்கள்","Shared rates":"பகிரப்பட்ட விலைகள்","Platform reports":"தள அறிக்கைகள்","Tag Reports":"டேக் அறிக்கைகள்","Group by":"குழுவாக்கு","As of":"தேதி வரை","Tags":"டேக்குகள்","Gross":"மொத்தம்","Net":"நிகரம்","More filters":"மேலும் வடிகட்டிகள்","Print view":"அச்சுப் பார்வை","View tagged items in group":"குழுவில் உள்ள டேக்குகளைப் பார்","Chit type":"சீட்டு வகை","All types":"அனைத்து வகைகள்","All statuses":"அனைத்து நிலைகள்","No matching Chit records.":"பொருந்தும் சீட்டுப் பதிவுகள் இல்லை.","Chit Reports":"சீட்டு அறிக்கைகள்","Retail Reports":"சில்லறை அறிக்கைகள்","Sales Reports":"விற்பனை அறிக்கைகள்","Purchase Reports":"கொள்முதல் அறிக்கைகள்","Select party":"பார்ட்டியைத் தேர்வு செய்","Select packet tag":"பாக்கெட் டேக்கைத் தேர்வு செய்","Wholesale only":"மொத்த விற்பனைக்கு மட்டும்","Total lots received":"பெற்ற மொத்த லாட்கள்","Opening stock":"தொடக்க இருப்பு","Live stock balance":"தற்போதைய சரக்கு இருப்பு","Remaining pieces":"மீதமுள்ள எண்ணிக்கை","Supplier lot received":"பெற்ற சப்ளையர் லாட்","Lot no.":"லாட் எண்","Total pieces":"மொத்த எண்ணிக்கை","Stone":"கல்","Touch %":"டச் %","Pure weight":"சுத்த எடை","Pure rate":"சுத்த விலை","Settlement":"செட்டில்மென்ட்","Cash converted to gold":"தங்கமாக மாற்றிய ரொக்கம்","Packet tag":"பாக்கெட் டேக்","Lot / packet photos":"லாட் / பாக்கெட் படங்கள்","Save lot & create packet tag":"லாட்டைச் சேமித்து பாக்கெட் டேக் உருவாக்கு","Wholesale lot stock":"மொத்த விற்பனை லாட் இருப்பு","Lot":"லாட்","Packet":"பாக்கெட்"});
  Object.assign(TA_DICT,{"Find a page…":"பக்கத்தைத் தேடு","Find a page...":"பக்கத்தைத் தேடு","Retail workspace":"சில்லறைப் பகுதி","Sales":"விற்பனை","Sale":"விற்பனை","Purchase":"கொள்முதல்","Payment":"கட்டணம்","Order Tracking":"ஆர்டர் கண்காணிப்பு","Jewel Loan & Auction":"நகைக் கடன் மற்றும் ஏலம்","Install Desktop App":"செயலியை நிறுவு","Open Rate Book":"விலைப் பட்டியலைத் திற","Toggle menu":"பட்டியலைத் திற / மூடு","Payments collected":"வசூல் தொகை","Pending balance":"மீதித் தொகை","Old gold credit":"பழைய தங்க வரவு","Opening balances":"தொடக்க இருப்பு","Registered customers":"பதிவு செய்த வாடிக்கையாளர்கள்","Sales invoices":"விற்பனை பில்கள்","Gold sold":"விற்ற தங்கம்","Pieces sold":"விற்ற எண்ணிக்கை","Old gold received":"பெற்ற பழைய தங்கம்","Cash received":"பெற்ற ரொக்கம்","Cheque received":"பெற்ற காசோலை","GPay received":"GPay வரவு","Receipt entries":"ரசீதுப் பதிவுகள்","Contact and opening balance":"தொடர்பு மற்றும் தொடக்க இருப்பு","Create a customer invoice":"வாடிக்கையாளர் பில்லை உருவாக்கு","Record a receipt":"ரசீதைப் பதிவு செய்","Complete transaction history":"முழு பரிவர்த்தனை வரலாறு","Recent retail transactions":"சமீபத்திய சில்லறைப் பரிவர்த்தனைகள்","Search table rows…":"அட்டவணையில் தேடு","Search table rows...":"அட்டவணையில் தேடு","Filter":"வடிகட்டு","Value":"மதிப்பு","Bill":"பில்","Customer Sales Entry":"வாடிக்கையாளர் விற்பனை பதிவு","Advance Amount":"முன்பணத் தொகை","Metal Weight Advance":"உலோக எடை முன்பணம்","Bill number · optional":"பில் எண் · விருப்பம்","Bill date & time":"பில் தேதி மற்றும் நேரம்","Auto after saving":"சேமித்ததும் உருவாகும்","Display":"காட்சி","Scan tag / HUID":"டேக் / HUID ஸ்கேன்","Add Tag":"டேக் சேர்","No.":"எண்","Pcs":"எண்ணிக்கை","Making by":"செய்கூலி முறை","Tag / HUID":"டேக் / HUID","Per piece":"ஒன்றுக்கு","Quotation :: New":"புதிய கொட்டேஷன்","Quotation :: Edit":"கொட்டேஷன் திருத்தம்","Quotation No":"கொட்டேஷன் எண்","Live Rate Book prices & quotation details":"தற்போதைய விலை மற்றும் கொட்டேஷன் விவரங்கள்","Draft":"வரைவு","New":"புதியது","Valid until":"செல்லுபடியாகும் தேதி","24K base rate ₹/g":"24K அடிப்படை விலை ₹/கி","Reference / notes":"குறிப்பு எண் / குறிப்புகள்","Sales rep / notes":"விற்பனையாளர் / குறிப்புகள்","Tag Mode":"டேக் முறை","Manual Mode":"கைமுறை","Multi Tag Mode":"பல டேக் முறை","Scan or search Tag Code / HUID…":"டேக் / HUID தேடு","Scan or search Tag Code / HUID...":"டேக் / HUID தேடு","Quotation Items":"கொட்டேஷன் பொருட்கள்","Ledgers":"பேரேடுகள்","Entries & Expenses":"பதிவுகள் மற்றும் செலவுகள்","Statements & Setup":"அறிக்கைகள் மற்றும் அமைப்பு","Ledger Groups":"பேரேட்டுக் குழுக்கள்","Financial Statements":"நிதிநிலை அறிக்கைகள்","Cash / Bank / DayBook":"ரொக்கம் / வங்கி / நாளேடு","Shop Masters":"கடைத் தரவுகள்","Ledger :: Lists":"பேரேட்டுப் பட்டியல்","Search Ledger, Mobile, GST or City":"பேரேடு, மொபைல், GST அல்லது நகரம் தேடு","-- Select Parent Group --":"முதன்மைக் குழுவைத் தேர்வு செய்","Inc. 0 Balance":"பூஜ்ய இருப்பையும் சேர்","Show Disabled":"முடக்கியவற்றைக் காட்டு","Include Customers & Suppliers":"வாடிக்கையாளர்கள், சப்ளையர்களைச் சேர்","Ledger name":"பேரேட்டுப் பெயர்","Mobile":"மொபைல்","Current balance":"தற்போதைய இருப்பு","Statement":"கணக்கு அறிக்கை","Vouchers":"பதிவுச் சீட்டுகள்","Purchase Return":"கொள்முதல் திருப்பம்","Old Jewel Purchase":"பழைய நகைக் கொள்முதல்","Old Jewel Purchase Return":"பழைய நகைக் கொள்முதல் திருப்பம்","Purchase Entry (Bills)":"கொள்முதல் பில் பதிவு","Kacha Pure Conversion":"சுத்த எடைக்கு மாற்று","Document date & time":"ஆவணத் தேதி மற்றும் நேரம்","Entry / bill number":"பதிவு / பில் எண்","Supplier / seller":"சப்ளையர் / விற்பவர்","Reference / supplier document":"குறிப்பு / சப்ளையர் ஆவணம்","Select supplier / seller":"சப்ளையர் / விற்பவரைத் தேர்வு செய்","Supplier invoice no.":"சப்ளையர் பில் எண்","Supplier document date":"சப்ளையர் ஆவணத் தேதி","Due date":"தவணைத் தேதி","Expected item rows":"எதிர்பார்க்கும் பொருள் வரிசைகள்","Common rate ₹":"பொது விலை ₹","Common rate unit":"பொது விலை அலகு","Immediate":"உடனடி","Optional":"விருப்பம்","Add supplier / seller":"சப்ளையர் / விற்பவரைச் சேர்","Edit selected supplier":"தேர்ந்த சப்ளையரைத் திருத்து","Supplier Ledger":"சப்ளையர் பேரேடு","Apply common rate to all items":"எல்லாப் பொருட்களுக்கும் பொது விலை","Clear / Settled":"நிலுவை இல்லை","Purchase inward items":"கொள்முதலில் வந்த பொருட்கள்","Net jewellery weight":"நிகர நகை எடை","Chit overview":"சீட்டுச் சுருக்கம்","Active plans":"செயலில் உள்ள திட்டங்கள்","Customers enrolled":"சேர்ந்த வாடிக்கையாளர்கள்","Entries received":"பெற்ற பதிவுகள்","Retail Chit":"சில்லறைச் சீட்டு","Mapping":"வாடிக்கையாளர் இணைப்பு","Entry":"பதிவு","Create chit group":"சீட்டுக் குழுவை உருவாக்கு","Display sequence / order":"காட்சி வரிசை","Start date":"தொடக்க தேதி","End date":"முடிவுத் தேதி","Member limit":"உறுப்பினர் வரம்பு","Shop Admin":"கடை நிர்வாகி","Staff Counter":"கவுண்டர் ஊழியர்","Registered Email":"பதிவு செய்த மின்னஞ்சல்","Staff Counter Email":"ஊழியர் மின்னஞ்சல்","Super Admin Email":"தள நிர்வாகி மின்னஞ்சல்","Owner Email":"உரிமையாளர் மின்னஞ்சல்","Enter showroom":"கடைக்குள் நுழை","New Showroom?":"புதிய கடையா?","Register shop":"கடையைப் பதிவு செய்","Refresh Rates":"விலைகளைப் புதுப்பி","Live rate":"தற்போதைய விலை","Accounts & Books":"கணக்குகள் மற்றும் பேரேடுகள்","Stock & Tags":"இருப்பு மற்றும் டேக்குகள்","Sales & Analysis":"விற்பனை மற்றும் பகுப்பாய்வு","Purchase & Payments":"கொள்முதல் மற்றும் கட்டணங்கள்","Reorder & Gift":"மறுஆர்டர் மற்றும் பரிசு","Orders, CRM & Dashboards":"ஆர்டர்கள், CRM மற்றும் சுருக்கங்கள்","Business Dashboard":"வணிகச் சுருக்கம்","DayBook Reports":"நாளேட்டு அறிக்கைகள்","DayBook Report (V1)":"நாளேட்டு அறிக்கை (V1)","DayBook Report V2 (Close/Open)":"நாளேடு V2 (முடிவு / தொடக்கம்)","DayBook Report V3 (By Voucher)":"நாளேடு V3 (பதிவுச் சீட்டு வாரியாக)","DayBook Report V4 (By Ledger)":"நாளேடு V4 (பேரேடு வாரியாக)","DayBook Abstract":"நாளேட்டுச் சுருக்கம்","Bill Entry Report":"பில் பதிவு அறிக்கை","Trial Balance Report":"இருப்புச் சோதனை அறிக்கை","Balance Sheet Report":"இருப்புநிலை அறிக்கை","Profit Loss Report":"லாப நஷ்ட அறிக்கை","Advance Reports":"முன்பண அறிக்கைகள்","Books & Outstanding":"பேரேடுகள் மற்றும் நிலுவைகள்","Stock Overview":"இருப்புச் சுருக்கம்","Tag Stock Overview":"டேக் இருப்புப் பார்வை","Tag Stock Analysis":"டேக் இருப்புப் பகுப்பாய்வு","Tag Stock Summary":"டேக் இருப்புச் சுருக்கம்","Chit Status & Summary":"சீட்டு நிலை மற்றும் சுருக்கம்","Chit Analysis":"சீட்டுப் பகுப்பாய்வு","Ledger Reports":"பேரேட்டு அறிக்கைகள்","Customer Reports":"வாடிக்கையாளர் அறிக்கைகள்","Expense Reports":"செலவு அறிக்கைகள்","Analysis Reports":"பகுப்பாய்வு அறிக்கைகள்","Sales Overview":"விற்பனைச் சுருக்கம்","Top Sales Reports":"அதிக விற்பனை அறிக்கைகள்","Sales Analysis":"விற்பனைப் பகுப்பாய்வு","Sales Register":"விற்பனைப் பதிவேடு","Payment Reports":"கட்டண அறிக்கைகள்","GSTR1 Reports":"GSTR1 அறிக்கைகள்","HSN/SAC Reports":"HSN / SAC அறிக்கைகள்","GSTR3B Reports":"GSTR3B அறிக்கைகள்","Reorder Reports":"மறுஆர்டர் அறிக்கைகள்","Gift Voucher Report":"பரிசுச் சீட்டு அறிக்கை","Jewel Loan & Auction Reports":"நகைக் கடன், ஏல அறிக்கைகள்","Executive Dashboards & Rate History":"நிர்வாகச் சுருக்கம் மற்றும் விலை வரலாறு","Order, Repair & Estimation Reports":"ஆர்டர், பழுதுபார்ப்பு, மதிப்பீட்டு அறிக்கைகள்","Old Metal, Melting & Workshop Reports":"பழைய உலோகம், உருக்கல், பட்டறை அறிக்கைகள்","Tagging, Lot & Stock Audit Reports":"டேக், லாட், இருப்புத் தணிக்கை அறிக்கைகள்","CRM, Visitor, Call Log & Reminder Reports":"CRM, வருகை, அழைப்பு, நினைவூட்டல் அறிக்கைகள்"});
  Object.assign(TA_DICT,{
    "Accounting Groups":"கணக்கு குழுக்கள்","Accounts & Reports":"கணக்குகள் மற்றும் அறிக்கைகள்","Books & DayBook":"புத்தகங்கள் மற்றும் நாளேடு","Product Groups":"பொருள் குழுக்கள்",
    "Tagging & Movement":"டேக்கிங் மற்றும் இயக்கம்","Lot Entry":"லாட் பதிவு","Sold Tags":"விற்ற டேக்குகள்",
    "Issue Voucher":"வெளியீட்டு வவுச்சர்","Receipt Voucher":"ரசீது வவுச்சர்","Metal Voucher":"உலோக வவுச்சர்","Stock Journal":"இருப்பு நாளேடு","Branch Transfer":"கிளை மாற்றம்",
    "Verification":"சரிபார்ப்பு","By Product Group":"பொருள் குழு வாரியாக","By Product":"பொருள் வாரியாக","By Counter":"கவுண்டர் வாரியாக","RFID Stock Verification":"RFID இருப்பு சரிபார்ப்பு","RFID Verification Audit":"RFID சரிபார்ப்பு தணிக்கை",
    "Re-order":"மறு-ஆர்டர்","Entry By Weight":"எடை வாரியான பதிவு","Entry By Size":"அளவு வாரியான பதிவு","Entry By Default":"இயல்புநிலை பதிவு","Weight Range":"எடை வரம்பு",
    "Gift Items & Opening":"பரிசு பொருட்கள் & தொடக்க இருப்பு","Gift Item":"பரிசு பொருள்","Gift Purchase Item":"பரிசு கொள்முதல் பொருள்","Gift Item Lot Entry":"பரிசு பொருள் லாட் பதிவு","Gift Item Tagging":"பரிசு பொருள் டேக்கிங்",
    "Directory & Books":"அட்டவணை & புத்தகங்கள்","All Directory":"அனைத்து அறிக்கைகள்","DayBook Report":"நாளேட்டு அறிக்கை","DayBook Report (V1–V4)":"நாளேட்டு அறிக்கை (V1–V4)","Advance Amount Report":"முன்பண அறிக்கை","Ledger Report":"பேரேட்டு அறிக்கை","Expense Report":"செலவு அறிக்கை",
    "Stock, Tag & Reorder":"இருப்பு, டேக் & மறுஆர்டர்","Stock & Overall Stock":"இருப்பு & மொத்த இருப்பு","Stock Transactions":"இருப்பு பரிவர்த்தனைகள்","Tag Stocks & V1":"டேக் இருப்பு & V1","Tag Purchase Report":"டேக் கொள்முதல் அறிக்கை","Tag Age Wise Report":"டேக் வயது வாரியான அறிக்கை","Overall Available Tag":"மொத்த கிடைக்கும் டேக்","Reorder By Weight / Size":"எடை / அளவு வாரியான மறுஆர்டர்",
    "Sales, Purchase & Chit":"விற்பனை, கொள்முதல் & சீட்டு","Sale Bill Summary":"விற்பனை பில் சுருக்கம்","Sales Register & Abstract":"விற்பனை பதிவேடு & சுருக்கம்","Top Sales":"அதிக விற்பனை","Top Sales (All 11 Views)":"அதிக விற்பனை (11 பார்வைகள்)","Retail Purchase Report":"சில்லறை கொள்முதல் அறிக்கை","Chit Reports (All 11)":"சீட்டு அறிக்கைகள் (11)",
    "GST, Loan, Gift & CRM":"GST, கடன், பரிசு & CRM","GSTR1":"GSTR1","GSTR1 (All 8 Sections)":"GSTR1 (8 பிரிவுகள்)","HSN/SAC Summary":"HSN / SAC சுருக்கம்","GSTR3B Report":"GSTR3B அறிக்கை","Gift Stock & Voucher":"பரிசு இருப்பு & வவுச்சர்","Jewel Loan Reports":"நகைக் கடன் அறிக்கைகள்","Orders, Repair & CRM":"ஆர்டர்கள், பழுது & CRM",
    "Quick Sub-Menu":"விரைவு துணைப் பட்டியல்"
  });
  const tamilLabels=new Map(Object.entries(TA_DICT).map(([label,translation])=>[label.toLowerCase(),translation]));
  function tamilLabel(value){
    const numbered=value.match(/^(\d+\.\s+)(.+)$/u);
    if(numbered){const translated=tamilLabel(numbered[2]);if(translated!==numbered[2])return numbered[1]+translated;}
    const rows=value.match(/^(\d+) (rows|item\(s\))$/i);
    if(rows)return rows[1]+(rows[2].toLowerCase()==='rows'?' வரிசைகள்':' பொருட்கள்');
    const reportSearch=value.match(/^Search all (\d+) reports by name or category/i);
    if(reportSearch)return reportSearch[1]+' அறிக்கைகளில் தேடு';
    const direct=tamilLabels.get(value.toLowerCase());
    if(direct)return direct;
    const gstM=value.match(/^GST\s*\(([\d.]+%)\)$/i);if(gstM)return 'GST ('+gstM[1]+')';
    const match=value.match(/^(?<icon>[^\p{L}\p{N}]*)?(?<label>.*?)(?<suffix>\s*(?:\([^)]+\)|[:*▾▸▼▶►….\s]+|·\s*[\d,.]+(?:\s*\w+)?))*$/u);
    const label=match?.groups?.label;
    const translated=label&&tamilLabels.get(label.trim().toLowerCase());
    return translated?(match.groups.icon||'')+translated+(match.groups.suffix||''):value;
  }
  const origText=new WeakMap(),translatedText=new WeakMap();
  function getLang(){try{return localStorage.getItem(LANG_KEY)==='ta'?'ta':'en';}catch(_){return 'en';}}
  const originalAttributes=new WeakMap();
  function translateAttributes(node,lang){
    let originals=originalAttributes.get(node);
    for(const name of ['placeholder','title','aria-label','data-label']){
      const current=node.getAttribute(name);
      if(current===null)continue;
      const previous=originals?.[name];
      const base=previous&&current===previous.translated?previous.base:current;
      const translated=tamilLabel(base);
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
      const hit=tamilLabel(trimmed);
      if(hit!==trimmed){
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
      if(tag==='OPTION'&&!node.hasAttribute('value')&&lang==='ta'&&tamilLabel(node.textContent.trim())!==node.textContent.trim()){
        node.value=node.value;
      }
      for(let c=node.firstChild;c;c=c.nextSibling)translateNode(c,lang);
    }
  }
  function ensureLangSwitcher(){
    const side=document.querySelector('.side');
    const login=document.body?.classList.contains('gl-auth-active')&&document.querySelector('#app .platform-login');
    const host=login||side;
    if(!host)return;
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
    }
    if(box.parentElement!==host){
      const foot=host===side?side.querySelector('.foot'):null;
      if(foot)side.insertBefore(box,foot);else host.appendChild(box);
    }
    box.querySelectorAll('[data-gl-lang]').forEach(btn=>{
      const active=btn.dataset.glLang===lang;
      btn.classList.toggle('gl-lang-active',active);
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
    if(translating||window.__glInRender)return;
    const isTa=(getLang()==='ta');
    if(!isTa&&!hasAppliedTamil){
      const switcher=document.getElementById('glLangSwitcher');
      if(switcher&&Boolean(switcher.closest('#app'))===document.body.classList.contains('gl-auth-active'))return;
    }
    clearTimeout(timer);
    timer=setTimeout(()=>{window.glTranslateApp();},180);
  });
  window.addEventListener('DOMContentLoaded',()=>{
    const style=document.createElement('style');
    style.textContent='html:lang(ta) body{font-family:"Noto Sans Tamil","Nirmala UI",system-ui,sans-serif}html:lang(ta) body[data-erp] #nav button span:last-child,html:lang(ta) body[data-erp] #app :is(label,button,th,summary){line-height:1.45!important;overflow-wrap:normal}html:lang(ta) body[data-erp] #app :is(button,label,th,summary){white-space:normal}html:lang(ta) body[data-erp] #app select{max-width:100%}html:lang(ta) body[data-erp] #app :is(.rc-pos-labels-row,.rc-quote-meta-card,.rb-field){min-width:0}html:lang(ta) body[data-erp] #app th{min-width:84px;word-break:normal}';
    document.head.appendChild(style);
    window.glTranslateApp();
    if(document.body)obs.observe(document.body,{childList:true,subtree:true});
  });
})();

/* Global Icon-Only Table & Action SVG Normalizer (Option D: Circular Solid Filled White Glyphs) */
(function(){
  const svg=d=>'<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">'+d+'</svg>';
  const ICONS={
    edit:svg('<path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zm17.71-10.21a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/>'),
    view:svg('<path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zm0 12.5a5 5 0 1 1 0-10 5 5 0 0 1 0 10zm0-8a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"/>'),
    pdf:svg('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6zm1 7V3.5L19.5 9H15zM8 13h8v1.8H8V13zm0 3.5h5v1.8H8v-1.8z"/>'),
    pos:svg('<path d="M19.5 3.5L18 2l-1.5 1.5L15 2l-1.5 1.5L12 2l-1.5 1.5L9 2 7.5 3.5 6 2 4.5 3.5 3 2v20l1.5-1.5L6 22l1.5-1.5L9 22l1.5-1.5L12 22l1.5-1.5L15 22l1.5-1.5L18 22l1.5-1.5L21 22V2l-1.5 1.5zM16 16H8v-2h8v2zm0-4H8v-2h8v2zm0-4H8V6h8v2z"/>'),
    print:svg('<path d="M19 8H5c-1.66 0-3 1.34-3 3v6h4v4h12v-4h4v-6c0-1.66-1.34-3-3-3zm-3 11H8v-5h8v5zm3-7a1 1 0 1 1 0-2 1 1 0 0 1 0 2zM18 3H6v4h12V3z"/>'),
    wa:svg('<path d="M20 2H4a2 2 0 0 0-2 2v18l4-4h14a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2zm-3 10H7v-2h10v2zm-3 3H7v-2h7v2zm3-6H7V7h10v2z"/>'),
    convert:svg('<path d="M13 2L3 14h7l-1 8 10-12h-7l1-8z"/>'),
    del:svg('<path d="M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/>'),
    plus:svg('<path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/>'),
    save:svg('<path d="M17 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V7l-4-4zm-5 16a3 3 0 1 1 0-6 3 3 0 0 1 0 6zm3-10H5V5h10v4z"/>'),
    collect:svg('<path d="M21 6H3a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h18a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2zm-9 9a3 3 0 1 1 0-6 3 3 0 0 1 0 6z"/>'),
    ledger:svg('<path d="M18 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2zM6 4h5v8l-2.5-1.5L6 12V4z"/>'),
    tag:svg('<path d="M21.41 11.58l-9-9C12.05 2.22 11.55 2 11 2H4a2 2 0 0 0-2 2v7c0 .55.22 1.05.59 1.42l9 9c.36.36.86.58 1.41.58s1.05-.22 1.41-.59l7-7c.37-.36.59-.86.59-1.41s-.23-1.06-.59-1.42zM5.5 7A1.5 1.5 0 1 1 7 5.5 1.5 1.5 0 0 1 5.5 7z"/>'),
    check:svg('<path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z"/>'),
    close:svg('<path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12 19 6.41z"/>'),
    lock:svg('<path d="M18 8h-1V6a5 5 0 0 0-10 0v2H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10a2 2 0 0 0-2-2zm-6 9a2 2 0 1 1 0-4 2 2 0 0 1 0 4zM9 8V6a3 3 0 0 1 6 0v2H9z"/>'),
    copy:svg('<path d="M16 1H4a2 2 0 0 0-2 2v14h2V3h12V1zm3 4H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2zm0 16H8V7h11v14z"/>'),
    reset:svg('<path d="M17.65 6.35A7.958 7.958 0 0 0 12 4a8 8 0 1 0 7.73 10h-2.08A6 6 0 1 1 12 6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z"/>'),
    call:svg('<path d="M6.62 10.79a15.05 15.05 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.01-.24 11.36 11.36 0 0 0 3.58.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1 11.36 11.36 0 0 0 .57 3.58 1 1 0 0 1-.25 1.01l-2.2 2.2z"/>'),
    note:svg('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6zm2 14H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z"/>'),
    toggle:svg('<path d="M12 4V1L8 5l4 4V6c3.31 0 6 2.69 6 6 0 1.01-.25 1.97-.7 2.8l1.46 1.46A7.93 7.93 0 0 0 20 12c0-4.42-3.58-8-8-8zm0 14c-3.31 0-6-2.69-6-6 0-1.01.25-1.97.7-2.8L5.24 7.74A7.93 7.93 0 0 0 4 12c0 4.42 3.58 8 8 8v3l4-4-4-4v3z"/>'),
    history:svg('<path d="M13 3a9 9 0 0 0-9 9H1l3.89 3.89.07.14L9 12H6a7 7 0 1 1 7 7 6.96 6.96 0 0 1-4.95-2.05l-1.42 1.42A8.99 8.99 0 1 0 13 3zm-1 5v5l4.28 2.54.72-1.21-3.5-2.08V8H12z"/>'),
    cart:svg('<path d="M7 18a2 2 0 1 0 2 2 2 2 0 0 0-2-2zm10 0a2 2 0 1 0 2 2 2 2 0 0 0-2-2zM7.16 14.26l.03-.12.9-1.64h7.45a2 2 0 0 0 1.75-1.03l3.58-6.49A1 1 0 0 0 20 3.5H5.21l-.94-2H1v2h2l3.6 7.59-1.35 2.45A2 2 0 0 0 7 16.5h12v-2H7.42a.25.25 0 0 1-.26-.24z"/>'),
    ret:svg('<path d="M19 7v4H5.83l3.58-3.59L8 6l-6 6 6 6 1.41-1.41L5.83 13H21V7h-2z"/>'),
    user:svg('<path d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zm0 2.25c-4.14 0-8 2.08-8 4.75V21h16v-2c0-2.67-3.86-4.75-8-4.75z"/>'),
    logout:svg('<path d="M17 7l-1.41 1.41L18.17 11H8v2h10.17l-2.58 2.58L17 17l5-5-5-5zM4 5h8V3H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h8v-2H4V5z"/>'),
    scan:svg('<path d="M2 4a2 2 0 0 1 2-2h4v2H4v4H2V4zm14-2h4a2 2 0 0 1 2 2v4h-2V4h-4V2zM2 16h2v4h4v2H4a2 2 0 0 1-2-2v-4zm18 4h-4v2h4a2 2 0 0 0 2-2v-4h-2v4zM5 8h4v4H5V8zm8 0h4v4h-4V8zm-8 6h4v4H5v-4zm8-1h4v2h-4v-2zm0 3h2v2h-2v-2zm3 0h1v2h-1v-2z"/>')
  };
  const EMOJI_MAP={
    '✏️':'edit','✏':'edit','✎':'edit',
    '👁️':'view','👁':'view',
    '📄':'pdf',
    '🧾':'pos',
    '🖨️':'print','🖨':'print','⎙':'print',
    '💬':'wa','📲':'wa',
    '⚡':'convert','▤':'convert',
    '🗑️':'del','🗑':'del','⌫':'del',
    '＋':'plus','+':'plus',
    '💾':'save',
    '💰':'collect','↓':'collect',
    '📒':'ledger',
    '🏷️':'tag','🏷':'tag','📥':'tag',
    '📷':'scan','▣':'scan',
    '✓':'check','✅':'check',
    '✕':'close','×':'del',
    '🔒':'lock','🔓':'lock','🔑':'lock','🔐':'lock',
    '📋':'copy',
    '↺':'reset',
    '📞':'call',
    '📝':'note',
    '🔄':'toggle',
    '🕒':'history',
    '🛒':'cart',
    '↩️':'ret','↩':'ret',
    '⏏':'logout'
  };
  const RULES=[
    [/^(delete|del|remove|×|⌫)$/i,'del','danger'],
    [/^(cancel|reject|deny|close|✕\s*reject|✕\s*deny|✕)$/i,'close','danger'],
    [/^(logout|disconnect|kick|revoke|⏏\s*logout|✕\s*disconnect)$/i,'logout','danger'],
    [/^(edit|modify|✎\s*edit)$/i,'edit',''],
    [/^(view|view bill|open|open\s*→|open bill|details|preview)$/i,'view',''],
    [/^(pdf|view pdf|download pdf|invoice|bill)$/i,'pdf',''],
    [/^(pos|thermal|receipt|80mm)$/i,'pos',''],
    [/^(print|print \/ pdf|print label)$/i,'print',''],
    [/^(wa|whatsapp|share)$/i,'wa','wa'],
    [/^(convert|convert to|quote)$/i,'convert','convert'],
    [/^(save)$/i,'save','primary'],
    [/^(add|sub-group|add sub-group|＋\s*sub-group|＋\s*add sub-group|＋)$/i,'plus','primary'],
    [/^(collect|pay|payment|receive|✓\s*receive)$/i,'collect','primary'],
    [/^(ledger|statement|passbook)$/i,'ledger',''],
    [/^(customer|supplier|party|account|profile|register)$/i,'user',''],
    [/^(scan|scan qr|scan tag|qr scan|▣\s*scan)$/i,'scan',''],
    [/^(tag|tag lot|＋\s*tag|＋\s*tag lot|label|barcode|import)$/i,'tag','primary'],
    [/^(approve|allow|✓\s*allow|verify|verified|settle|mark valid|redeem|✓)$/i,'check','primary'],
    [/^(pin|reset pwd|lock|unlock)$/i,'lock',''],
    [/^(copy|duplicate|clone)$/i,'copy',''],
    [/^(reset|restore|undo|↺)$/i,'reset',''],
    [/^(call|log call|phone)$/i,'call',''],
    [/^(feedback|note|notes)$/i,'note',''],
    [/^(disable|enable|toggle|active|inactive|pause|activate|switch)$/i,'toggle',''],
    [/^(history|audit|log|hours)$/i,'history',''],
    [/^(purchase|order|cart)$/i,'cart',''],
    [/^(return)$/i,'ret','']
  ];
  const PRIMARY_ICO_KEYS=new Set(['save','plus','collect','check','tag']);
  function matchIcon(raw){
    const text=String(raw||'').replace(/\s+/g,' ').trim();
    if(!text)return null;
    if(EMOJI_MAP[text])return {key:EMOJI_MAP[text],cls:'',label:text};
    const stripped=text.replace(/^[^\w]+/,'').trim();
    for(const [re,key,cls] of RULES){
      if(re.test(text)||re.test(stripped))return {key,cls,label:stripped||text};
    }
    const low=stripped.toLowerCase();
    if(low.includes('delete')||low.includes('remove'))return {key:'del',cls:'danger',label:stripped||text};
    if(low.includes('logout')||low.includes('disconnect')||low.includes('revoke'))return {key:'logout',cls:'danger',label:stripped||text};
    if(low.includes('edit'))return {key:'edit',cls:'',label:stripped||text};
    if(low.includes('whatsapp'))return {key:'wa',cls:'wa',label:stripped||text};
    if(low.includes('convert')||low.includes('quote'))return {key:'convert',cls:'convert',label:stripped||text};
    if(low.includes('print'))return {key:'print',cls:'',label:stripped||text};
    if(low.includes('pdf'))return {key:'pdf',cls:'',label:stripped||text};
    if(low.includes('receipt')||low.includes('pos'))return {key:'pos',cls:'',label:stripped||text};
    if(low.includes('ledger')||low.includes('statement')||low.includes('passbook'))return {key:'ledger',cls:'',label:stripped||text};
    if(low.includes('customer')||low.includes('supplier'))return {key:'user',cls:'',label:stripped||text};
    if(low.includes('tag')||low.includes('label')||low.includes('import'))return {key:'tag',cls:'primary',label:stripped||text};
    if(low.includes('sub-group')||low.includes('subgroup'))return {key:'plus',cls:'primary',label:stripped||text};
    if(low.includes('collect')||low.includes('pay')||low.includes('receive'))return {key:'collect',cls:'primary',label:stripped||text};
    if(low.includes('approve')||low.includes('allow')||low.includes('verify')||low.includes('settle')||low.includes('deliver')||low.includes('redeem')||low.includes('release')||low.includes('complete')||low.includes('valid'))return {key:'check',cls:'primary',label:stripped||text};
    if(low.includes('pin')||low.includes('pwd')||low.includes('password')||low.includes('lock'))return {key:'lock',cls:'',label:stripped||text};
    if(low.includes('hours')||low.includes('history')||low.includes('audit')||low.includes('log'))return {key:'history',cls:'',label:stripped||text};
    if(low.includes('view')||low.includes('detail')||low.includes('preview')||low.includes('open'))return {key:'view',cls:'',label:stripped||text};
    if(low.includes('return')||low.includes('refund'))return {key:'ret',cls:'',label:stripped||text};
    if(low.includes('scan'))return {key:'scan',cls:'',label:stripped||text};
    if(low.includes('qr')||low.includes('barcode'))return {key:'tag',cls:'primary',label:stripped||text};
    if(low.includes('download')||low.includes('export')||low.includes('invoice')||low.includes('bill'))return {key:'pdf',cls:'',label:stripped||text};
    if(low.includes('call')||low.includes('phone'))return {key:'call',cls:'',label:stripped||text};
    if(low.includes('reset')||low.includes('restore')||low.includes('renew')||low.includes('undo'))return {key:'reset',cls:'',label:stripped||text};
    if(low.includes('cancel')||low.includes('reject')||low.includes('deny')||low.includes('close'))return {key:'close',cls:'danger',label:stripped||text};
    if(low.includes('disable')||low.includes('enable')||low.includes('toggle')||low.includes('pause')||low.includes('activate')||low.includes('switch'))return {key:'toggle',cls:'',label:stripped||text};
    if(low.includes('copy')||low.includes('duplicate')||low.includes('clone'))return {key:'copy',cls:'',label:stripped||text};
    if(low.includes('note')||low.includes('feedback')||low.includes('remark'))return {key:'note',cls:'',label:stripped||text};
    if(low.includes('interest')||low.includes('emi')||low.includes('due'))return {key:'collect',cls:'primary',label:stripped||text};
    if(low.includes('save'))return {key:'save',cls:'primary',label:stripped||text};
    return null;
  }
  function isActionHeader(th){
    const t=(th?.textContent||'').replace(/[⇅↑↓▲▼↕]/g,'').trim().toLowerCase();
    return t==='actions'||t==='action'||t==='user actions'||t==='status / action'||t==='voucher actions'||t==='row actions'||t==='receipt'||t==='manage'||t==='options'||t==='controls'||t==='decision'||t==='செயல்கள்'||t==='';
  }
  function applyIconSemanticClasses(btn, key){
    btn.classList.add('gl-icon-act');
    btn.classList.remove('gl-ng-has-ico','rb-delete-btn','platform-icon-action','rc-og-table-btn','rc-og-table-btn-edit','rc-og-table-btn-del','rc-og-table-btn-reset');
    if(!PRIMARY_ICO_KEYS.has(key))btn.classList.remove('primary');
    else btn.classList.add('primary');
    if(key==='del'||key==='close'||key==='logout')btn.classList.add('danger');
    if(key==='wa')btn.classList.add('wa');
    if(key==='convert')btn.classList.add('convert');
  }
  let busy=false;
  window.glIconifyTableActions=function(){
    if(busy)return;
    busy=true;
    try{
      // 1. Upgrade EVERY existing .gl-icon-act and .platform-icon-action button across BOTH #app and all modals
      document.querySelectorAll('button.gl-icon-act, button.platform-icon-action').forEach(btn=>{
        if(btn.closest('#pdfPrintArea,#rcTagPrintSheet,.gl-pdf'))return;
        if(btn.dataset.glKeepText==='1'||btn.classList.contains('gl-keep-text')||btn.classList.contains('gl-add-tag-btn')||btn.classList.contains('gl-scan-btn'))return;
        const existingKey=(btn.dataset.glIco&&ICONS[btn.dataset.glIco])?btn.dataset.glIco:'';
        const hasRealSvg=!!btn.querySelector('svg:not(.gl-ng-ico)');
        if(hasRealSvg&&existingKey){
          applyIconSemanticClasses(btn,existingKey);
          return;
        }
        const txt=(btn.textContent||'').replace(/\s+/g,' ').trim();
        const key=existingKey||EMOJI_MAP[txt]||(matchIcon(txt)?.key)||(matchIcon(btn.getAttribute('title')||btn.getAttribute('aria-label')||'')||{}).key;
        if(key&&ICONS[key]){
          btn.dataset.glIco=key;
          btn.innerHTML=ICONS[key];
          applyIconSemanticClasses(btn,key);
        }
      });
      // 2. Convert ALL table Actions column buttons across BOTH #app AND all .retail-modal history/register dialogs!
      document.querySelectorAll('#app table, .retail-modal table, .retail-modal-backdrop table').forEach(tbl=>{
        if(tbl.closest('#pdfPrintArea,#rcTagPrintSheet,.gl-pdf,.gl-ths-wrap'))return;
        if(tbl.id==='rcQuoteTable'||tbl.id==='rbItemsTable'||tbl.id==='rpItemsTable')return;
        let ths=[...tbl.querySelectorAll('thead tr:last-child th')];
        if(!ths.length)ths=[...tbl.querySelectorAll('tr:first-child > th')];
        if(!ths.length)return;
        const actionIdx=[];
        ths.forEach((th,i)=>{if(isActionHeader(th))actionIdx.push(i);});
        if(!actionIdx.length)return;
        tbl.querySelectorAll('tbody tr').forEach(tr=>{
          if(tr.classList.contains('gl-drill-row'))return;
          const tds=tr.children;
          for(const idx of actionIdx){
            const td=tds[idx];
            if(!td||td.tagName!=='TD')continue;
            const btns=[...td.querySelectorAll('button:not(.gl-icon-act):not(.gl-drill-btn):not([data-gl-keep-text]):not(.gl-keep-text)')];
            if(!btns.length)continue;
            for(const btn of btns){
              if(btn.querySelector('input,select,svg:not(.gl-ng-ico)'))continue;
              const origText=(btn.textContent||'').replace(/\s+/g,' ').trim();
              if(!origText||origText.length>42)continue;
              // Skip tree expand/collapse toggles (+ / −) in column 0
              if(idx===0&&(origText==='+'||origText==='−'||origText==='-'||origText==='·'))continue;
              const titleAttr=btn.getAttribute('title')||btn.getAttribute('aria-label')||'';
              const mapped=matchIcon(origText)||matchIcon(titleAttr);
              if(!mapped||!ICONS[mapped.key])continue;
              if(!btn.getAttribute('title'))btn.setAttribute('title',mapped.label);
              if(!btn.getAttribute('aria-label'))btn.setAttribute('aria-label',mapped.label);
              btn.dataset.glIco=mapped.key;
              btn.innerHTML=ICONS[mapped.key];
              btn.removeAttribute('style');
              applyIconSemanticClasses(btn,mapped.key);
            }
            const wrap=td.querySelector(':scope > div, :scope > span');
            if(wrap&&wrap.querySelector('button.gl-icon-act')){
              wrap.classList.add('gl-icon-act-bar');
            }else if(td.querySelectorAll(':scope > button.gl-icon-act').length>=1){
              td.classList.add('gl-act-td');
              td.style.whiteSpace='nowrap';
            }
          }
        });
      });
    }finally{busy=false;}
  };
  let t=null;
  const run=()=>{clearTimeout(t);t=setTimeout(()=>{window.glIconifyTableActions();},160);};
  window.addEventListener('DOMContentLoaded',()=>{
    window.glIconifyTableActions();
    if(document.body){
      new MutationObserver(muts=>{
        if(busy||window.__glInRender)return;
        for(const m of muts){
          const el=m.target;
          if(el?.id==='toast'||el?.id==='glPrivacyCurtain'||el?.id==='glSecurityWatermark'||el?.closest?.('gl-angular-shell,.gl-ng-ico,svg')) continue;
          if(m.addedNodes&&m.addedNodes.length){
            for(const nd of m.addedNodes){
              if(nd.nodeType===1&&(nd.tagName==='TABLE'||nd.tagName==='TR'||nd.tagName==='TBODY'||nd.tagName==='BUTTON'||nd.querySelector?.('table,button'))){run();return;}
            }
          }
        }
      }).observe(document.body,{childList:true,subtree:true});
    }
  });
})();

// ============================================================================
// JEWELGROW-PARITY TOP-RIGHT HUMAN PROFILE MENU, MY PROFILE, CALCULATOR & GST
// ============================================================================
(function(){
  if(window.__glProfileMenuInstalled)return;
  window.__glProfileMenuInstalled=true;

  function getAppCfg(){
    if(typeof window.rgaGetAppConfig==='function')return window.rgaGetAppConfig();
    return (db?.retailDocuments||[]).find(d=>d&&(d.kind==='retail-app-config'||d.type==='retail-app-config'))||{};
  }
  function getUserProfile(){
    const cfg=getAppCfg();
    const prof=cfg.userProfile||{};
    const email=String(session?.user?.email||'');
    const shop=String(goldleafContext?.shop_name||db?.shopName||'Goldleaf Showroom');
    const pdf=(typeof pdfConfig==='function'?pdfConfig('retail'):{})||{};
    const firstName=prof.firstname||email.split('@')[0]||'Admin';
    const lastName=prof.lastname||'';
    return {
      firstname:firstName,
      lastname:lastName,
      fullName:[firstName,lastName].filter(Boolean).join(' ').trim()||firstName,
      displayName:shop,
      mobilenumber:prof.mobilenumber||pdf.phone||'',
      emailid:prof.emailid||email,
      address_line1:prof.address_line1||pdf.address||'',
      address_line2:prof.address_line2||'',
      city:prof.city||'',
      state:prof.state||'Tamil Nadu',
      pincode:prof.pincode||'',
      lastPasswordChangeAt:prof.lastPasswordChangeAt||''
    };
  }
  function closeProfileMenu(){document.getElementById('glProfilePopover')?.remove();}
  document.addEventListener('click',(ev)=>{
    const pop=document.getElementById('glProfilePopover');
    if(pop&&!pop.contains(ev.target)&&!ev.target.closest?.('#glProfileMenuBtn'))pop.remove();
  });
  document.addEventListener('keydown',(ev)=>{if(ev.key==='Escape')closeProfileMenu();});

  window.glToggleProfileMenu=function(){
    const existing=document.getElementById('glProfilePopover');
    if(existing){existing.remove();return;}
    const svgUser='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>';
    const svgSessions='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="20" height="14" rx="2"></rect><line x1="8" y1="21" x2="16" y2="21"></line><line x1="12" y1="17" x2="12" y2="21"></line></svg>';
    const svgLock='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>';
    const svgOut='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg>';
    const svgTheme=erpIcon(appTheme==='dark'?'sun':'moon');
    const themeLbl=appTheme==='dark'?'Switch to light theme':'Switch to dark theme';
    const html='<div id="glProfilePopover" role="menu" aria-label="Profile quick icons">'
      +'<style>'
      +'#glProfilePopover{position:fixed;top:50px;right:8px;z-index:16000;display:inline-flex;align-items:center;gap:5px;padding:5px 6px;background:var(--white,#ffffff);border:1.5px solid rgba(182,137,40,.48);border-radius:999px;box-shadow:0 12px 30px rgba(10,20,15,.24);max-width:calc(100vw - 16px);box-sizing:border-box}'
      +'#glProfilePopover .gl-pm-ico{width:36px!important;height:36px!important;min-width:36px!important;min-height:36px!important;padding:0!important;margin:0!important;border-radius:50%!important;border:1px solid #e3dac7!important;background:#faf7f0!important;color:#143d2b!important;display:inline-grid!important;place-items:center!important;cursor:pointer;flex:0 0 36px!important;transition:transform .12s ease,background .12s ease,border-color .12s ease}'
      +'#glProfilePopover .gl-pm-ico svg{width:18px;height:18px}'
      +'#glProfilePopover .gl-pm-ico:hover,#glProfilePopover .gl-pm-ico:focus-visible{background:#0f4c32!important;color:#ffffff!important;border-color:#d4af37!important;transform:translateY(-1px);outline:none}'
      +'#glProfilePopover .gl-pm-ico.is-lock{color:#9a6b12!important;border-color:rgba(182,137,40,.45)!important;background:#fdf8eb!important}'
      +'#glProfilePopover .gl-pm-ico.is-lock:hover{background:#b88728!important;color:#ffffff!important;border-color:#b88728!important}'
      +'#glProfilePopover .gl-pm-ico.is-theme{color:#1e3a5f!important;border-color:rgba(30,58,95,.28)!important;background:#f0f6ff!important}'
      +'#glProfilePopover .gl-pm-ico.is-theme:hover{background:#1e3a5f!important;color:#fde68a!important;border-color:#d4af37!important}'
      +'#glProfilePopover .gl-pm-ico.is-out{color:#b91c1c!important;border-color:rgba(220,38,38,.32)!important;background:#fef2f2!important}'
      +'#glProfilePopover .gl-pm-ico.is-out:hover{background:#dc2626!important;color:#ffffff!important;border-color:#dc2626!important}'
      +'html[data-theme="dark"] #glProfilePopover{background:#18231e;border-color:rgba(212,175,55,.42)}'
      +'html[data-theme="dark"] #glProfilePopover .gl-pm-ico{background:#223029!important;color:#e7f3ec!important;border-color:#35473e!important}'
      +'html[data-theme="dark"] #glProfilePopover .gl-pm-ico.is-lock{color:#f3cf72!important;border-color:rgba(212,175,55,.45)!important}'
      +'html[data-theme="dark"] #glProfilePopover .gl-pm-ico.is-theme{color:#fde68a!important;border-color:rgba(212,175,55,.42)!important;background:#263022!important}'
      +'html[data-theme="dark"] #glProfilePopover .gl-pm-ico.is-out{color:#fca5a5!important;border-color:rgba(248,113,113,.38)!important}'
      +'</style>'
      +'<button type="button" class="gl-pm-ico" title="My Profile" aria-label="My Profile" onclick="document.getElementById(\'glProfilePopover\')?.remove();glOpenMyProfile(\'My Details\')">'+svgUser+'</button>'
      +'<button type="button" class="gl-pm-ico" title="Login Sessions" aria-label="Login Sessions" onclick="document.getElementById(\'glProfilePopover\')?.remove();glOpenMyProfile(\'My Login Sessions\')">'+svgSessions+'</button>'
      +'<button type="button" class="gl-pm-ico is-lock" title="Lock Screen" aria-label="Lock Screen" onclick="document.getElementById(\'glProfilePopover\')?.remove();window.rgaLockAppWithPin&&rgaLockAppWithPin()">'+svgLock+'</button>'
      +'<button type="button" class="gl-pm-ico" title="Force Refresh (clear cache & reload latest)" aria-label="Force Refresh" onclick="event.stopPropagation();document.getElementById(\'glProfilePopover\')?.remove();window.glForceHardRefresh&&glForceHardRefresh()"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="23 4 23 10 17 10"></polyline><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path></svg></button>'
      +'<button type="button" id="glProfileThemeBtn" class="gl-pm-ico is-theme" title="'+themeLbl+'" aria-label="'+themeLbl+'" onclick="event.stopPropagation();toggleTheme()">'+svgTheme+'</button>'
      +'<button type="button" class="gl-pm-ico is-out" title="Sign Out" aria-label="Sign Out" onclick="document.getElementById(\'glProfilePopover\')?.remove();try{localStorage.removeItem(\'gl_pin_locked_\'+(goldleafContext?.shop_id||\'default\'));}catch(_){}window.platformSignOut&&platformSignOut()">'+svgOut+'</button>'
      +'</div>';
    document.body.insertAdjacentHTML('beforeend',html);
  };

  window.glOpenQuickCalculator=function(){
    document.getElementById('glCalcModal')?.remove();
    const html='<div id="glCalcModal" class="retail-modal-backdrop" role="dialog" aria-modal="true" onclick="if(event.target===this)this.remove()">'
      +'<section class="retail-modal" style="width:min(330px,100%)">'
      +'<div class="retail-modal-head"><div><h2>🧮 Calculator</h2><p>Quick jewellery math</p></div><button type="button" onclick="document.getElementById(\'glCalcModal\')?.remove()">Close</button></div>'
      +'<div class="retail-modal-scroll">'
      +'<input id="glCalcDisp" type="text" readonly value="0" style="width:100%;box-sizing:border-box;text-align:right;font-size:22px;font-weight:800;padding:10px 12px;margin-bottom:10px;border-radius:10px">'
      +'<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px">'
      +['C','⌫','%','/','7','8','9','*','4','5','6','-','1','2','3','+','00','0','.','='].map(k=>'<button type="button" class="'+(k==='='?'primary':'')+'" style="min-height:42px;font-size:15px;font-weight:800" onclick="glCalcPress(\''+k+'\')">'+k+'</button>').join('')
      +'</div></div></section></div>';
    document.body.insertAdjacentHTML('beforeend',html);
  };
  window.glCalcPress=function(k){
    const d=document.getElementById('glCalcDisp');if(!d)return;
    if(k==='C'){d.value='0';return;}
    if(k==='⌫'){d.value=d.value.length>1?d.value.slice(0,-1):'0';return;}
    if(k==='='){
      try{
        const expr=String(d.value).replace(/[^0-9+\-*/.%() ]/g,'').replace(/(\d+(?:\.\d+)?)%/g,'($1/100)');
        const val=Function('"use strict";return ('+expr+')')();
        d.value=Number.isFinite(val)?String(Math.round(val*10000)/10000):'Error';
      }catch(_){d.value='Error';}
      return;
    }
    d.value=(d.value==='0'||d.value==='Error')&&!/[+\-*/.%]/.test(k)?k:(d.value+k);
  };

  window.glOpenQuickGstCalc=function(){
    document.getElementById('glGstCalcModal')?.remove();
    const html='<div id="glGstCalcModal" class="retail-modal-backdrop" role="dialog" aria-modal="true" onclick="if(event.target===this)this.remove()">'
      +'<section class="retail-modal" style="width:min(420px,100%)">'
      +'<div class="retail-modal-head"><div><h2>% GST Calculator</h2><p>Jewellery 3% / 5% / 18% Inclusive &amp; Exclusive</p></div><button type="button" onclick="document.getElementById(\'glGstCalcModal\')?.remove()">Close</button></div>'
      +'<div class="retail-modal-scroll" style="display:grid;gap:10px">'
      +'<label class="field">Amount (₹)<input id="glGstAmt" type="number" step="0.01" value="100000" oninput="glCalcGstNow()"></label>'
      +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">'
      +'<label class="field">GST %<select id="glGstRate" onchange="glCalcGstNow()"><option value="3" selected>3% (Jewellery · 1.5% + 1.5%)</option><option value="5">5% (2.5% + 2.5%)</option><option value="12">12%</option><option value="18">18% (Making / Repair)</option></select></label>'
      +'<label class="field">Mode<select id="glGstMode" onchange="glCalcGstNow()"><option value="excl">Exclusive (+ GST)</option><option value="incl">Inclusive (Reverse GST)</option></select></label>'
      +'</div>'
      +'<div id="glGstOut" style="padding:11px 12px;border-radius:10px;border:1px solid var(--line,#dfd5c3);background:var(--paper,#faf8f3);font-size:13px;display:grid;gap:5px"></div>'
      +'</div></section></div>';
    document.body.insertAdjacentHTML('beforeend',html);
    window.glCalcGstNow();
  };
  window.glCalcGstNow=function(){
    const amt=Number(document.getElementById('glGstAmt')?.value)||0;
    const rate=Number(document.getElementById('glGstRate')?.value)||3;
    const mode=document.getElementById('glGstMode')?.value||'excl';
    const base=mode==='incl'?(amt/(1+rate/100)):amt;
    const gst=mode==='incl'?(amt-base):(base*rate/100);
    const total=mode==='incl'?amt:(base+gst);
    const fm=v=>'₹ '+Number(v||0).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
    const out=document.getElementById('glGstOut');
    if(out)out.innerHTML='<div>Taxable Value: <b>'+fm(base)+'</b></div><div>CGST ('+(rate/2)+'%): <b>'+fm(gst/2)+'</b> · SGST ('+(rate/2)+'%): <b>'+fm(gst/2)+'</b></div><div>Total GST ('+rate+'%): <b>'+fm(gst)+'</b></div><div style="padding-top:6px;border-top:1px dashed var(--line,#d6cfc0);font-size:15px;color:#0f4c32">Grand Total: <b>'+fm(total)+'</b></div>';
  };

  window._glProfileTab='My Details';
  window.glOpenMyProfile=function(tab){
    window._glProfileTab=tab||window._glProfileTab||'My Details';
    document.getElementById('glMyProfileModal')?.remove();
    const prof=getUserProfile();
    const cfg=getAppCfg();
    const admin=typeof erpIsAdmin==='function'&&erpIsAdmin();
    const pfIco=(body)=>'<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+body+'</svg>';
    const tabs=[
      {id:'My Details',ico:pfIco('<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>'),lbl:'My Details'},
      {id:'Edit Details',ico:pfIco('<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>'),lbl:'Edit Details'},
      {id:'Change Password',ico:pfIco('<circle cx="7.5" cy="15.5" r="4.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/>'),lbl:'Password'},
      {id:'Change PIN',ico:pfIco('<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>'),lbl:'Change PIN'},
      {id:'Fingerprint',ico:pfIco('<path d="M12 11c0 3.517-1.009 6.799-2.753 9.571m-3.44-2.04l.054-.09A13.916 13.916 0 0 0 8 11a4 4 0 1 1 8 0c0 1.017-.07 2.019-.203 3m-2.118 6.844A21.88 21.88 0 0 0 15.171 17m3.839 1.132c.645-2.266.99-4.659.99-7.132A8 8 0 0 0 8 4.07M3 15.364c.64-1.319 1-2.8 1-4.364 0-1.457.39-2.823 1.07-4"/>'),lbl:'Fingerprint'},
      {id:'Activities',ico:pfIco('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/>'),lbl:'Activities'},
      {id:'Device Information',ico:pfIco('<rect x="5" y="2" width="14" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18"/>'),lbl:'Device Info'},
      {id:'My Login Sessions',ico:pfIco('<rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/>'),lbl:'Sessions'},
      {id:'Logout',ico:pfIco('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>'),lbl:'Logout'}
    ];
    let body='';
    if(window._glProfileTab==='My Details'){
      const row=(ico,lbl,val)=>'<div class="gl-pf-row"><span class="gl-pf-ico">'+pfIco(ico)+'</span><div style="min-width:0;flex:1"><small class="muted" style="display:block;font-size:10.5px">'+lbl+'</small><b style="font-size:13px;overflow-wrap:anywhere;word-break:break-word">'+esc(val||'—')+'</b></div></div>';
      const addr=[prof.address_line1,prof.address_line2,prof.city,prof.state,prof.pincode].filter(Boolean).join(', ');
      body='<h3 class="gl-pf-title">Personal Info</h3><div style="display:grid;gap:8px">'
        +row('<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>','Username / Name',prof.fullName)
        +row('<path d="M3 9l2-5h14l2 5"/><path d="M5 12v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8"/>','Display / Business Name',prof.displayName)
        +row('<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>','Mobile Number',prof.mobilenumber||'Not set')
        +row('<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>','Email',prof.emailid)
        +row('<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>','Address',addr||'Not set')
        +row('<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>','Current Session Time',new Date().toLocaleString('en-IN',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:true}))
        +'</div>';
    }else if(window._glProfileTab==='Edit Details'){
      body='<h3 class="gl-pf-title">Edit Profile Details</h3><form id="glEditProfileForm" class="gl-pf-form-grid" onsubmit="glSaveMyProfile(event)">'
        +'<label class="gl-pf-field"><span>First Name *</span><input name="firstname" value="'+esc(prof.firstname)+'" required placeholder="First Name"></label>'
        +'<label class="gl-pf-field"><span>Last Name</span><input name="lastname" value="'+esc(prof.lastname)+'" placeholder="Last Name"></label>'
        +'<label class="gl-pf-field"><span>Mobile Number</span><input name="mobilenumber" type="tel" inputmode="tel" value="'+esc(prof.mobilenumber)+'" placeholder="10-digit mobile"></label>'
        +'<label class="gl-pf-field"><span>Email ID</span><input name="emailid" type="email" value="'+esc(prof.emailid)+'" placeholder="name@example.com"></label>'
        +'<label class="gl-pf-field is-wide"><span>Address Line 1</span><input name="address_line1" value="'+esc(prof.address_line1)+'" placeholder="Door no, street"></label>'
        +'<label class="gl-pf-field is-wide"><span>Address Line 2</span><input name="address_line2" value="'+esc(prof.address_line2)+'" placeholder="Area / landmark"></label>'
        +'<label class="gl-pf-field"><span>City</span><input name="city" value="'+esc(prof.city)+'" placeholder="City"></label>'
        +'<label class="gl-pf-field"><span>State</span><input name="state" value="'+esc(prof.state)+'" placeholder="State"></label>'
        +'<label class="gl-pf-field"><span>Pincode</span><input name="pincode" inputmode="numeric" maxlength="10" value="'+esc(prof.pincode)+'" placeholder="Pincode"></label>'
        +'<div class="gl-pf-actions is-wide"><button type="reset">Reset</button><button type="submit" class="primary">💾 Save Changes</button></div>'
        +'</form>';
    }else if(window._glProfileTab==='Change Password'){
      const lastChg=prof.lastPasswordChangeAt?new Date(prof.lastPasswordChangeAt).toLocaleString('en-IN'):'Not changed in this session';
      body='<h3 class="gl-pf-title">Change Password</h3><p class="muted" style="margin:0 0 10px;font-size:12px">Last Password Change: <b>'+esc(lastChg)+'</b></p>'
        +'<form id="glChangePwdForm" class="gl-pf-stack" onsubmit="glSubmitChangePassword(event)">'
        +'<label class="gl-pf-field"><span>Old Password</span><input name="oldPwd" type="password" placeholder="Enter Old Password" autocomplete="current-password"></label>'
        +'<label style="display:inline-flex;align-items:center;gap:8px;font-size:12.5px;cursor:pointer;padding:2px 0"><input type="checkbox" style="width:16px!important;height:16px!important;min-height:16px!important;flex:0 0 16px" onchange="document.querySelectorAll(\'#glChangePwdForm input[data-pwd]\').forEach(i=>i.type=this.checked?\'text\':\'password\')"> Show Password</label>'
        +'<label class="gl-pf-field"><span style="display:flex;justify-content:space-between"><span>New Password</span><small id="glPwdCounter" class="muted">0 / 30</small></span><input name="newPwd" data-pwd type="password" required minlength="8" maxlength="30" placeholder="Min 8 characters" oninput="const c=document.getElementById(\'glPwdCounter\');if(c)c.textContent=this.value.length+\' / 30\'"></label>'
        +'<label class="gl-pf-field"><span>Confirm Password</span><input name="confirmPwd" data-pwd type="password" required minlength="8" maxlength="30" placeholder="Confirm New Password"></label>'
        +'<div id="glPwdMsg" style="font-size:12px;font-weight:700"></div>'
        +'<div class="gl-pf-actions"><button type="reset">Reset</button><button type="submit" class="primary">Change Password</button></div>'
        +'</form>';
    }else if(window._glProfileTab==='Change PIN'){
      const hasPin=!!String(cfg.appLockPin||'').trim();
      const mins=Number(cfg.autoLockIdleMins||0);
      const bio=typeof window.rgaBioStatus==='function'?window.rgaBioStatus():{supported:false,enabled:false};
      body='<h3 class="gl-pf-title">Change PIN &amp; Auto-Lock</h3>'
        +'<div class="gl-pf-status-pills">'
        +'<span class="gl-pf-pill '+(hasPin?'is-on':'')+'">🔐 PIN: '+(hasPin?'Active':'Not Set')+'</span>'
        +'<span class="gl-pf-pill '+(mins>0?'is-on':'')+'">⏱️ '+(mins>0?(mins+' Min Idle'):'Manual Lock')+'</span>'
        +'<span class="gl-pf-pill '+(bio.enabled?'is-on':'')+'" style="cursor:pointer" onclick="glOpenMyProfile(\'Fingerprint\')">👆 Fingerprint: '+(bio.enabled?'ON':'OFF')+' ↗</span>'
        +'</div>'
        +'<form id="glChangePinProfileForm" class="gl-pf-stack" onsubmit="glSubmitProfilePin(event)">'
        +(hasPin?'<label class="gl-pf-field"><span>Old PIN</span><input name="oldPin" class="gl-pin-masked" type="'+(window.glPinInputType?glPinInputType():'tel')+'" inputmode="numeric" maxlength="6" autocomplete="off" data-lpignore="true" placeholder="••••" required></label>':'')
        +'<label class="gl-pf-field"><span>New PIN (4–6 digits)</span><input name="newPin" class="gl-pin-masked" type="'+(window.glPinInputType?glPinInputType():'tel')+'" inputmode="numeric" maxlength="6" autocomplete="off" data-lpignore="true" placeholder="••••" required></label>'
        +'<label class="gl-pf-field"><span>Confirm PIN</span><input name="confirmPin" class="gl-pin-masked" type="'+(window.glPinInputType?glPinInputType():'tel')+'" inputmode="numeric" maxlength="6" autocomplete="off" data-lpignore="true" placeholder="••••" required></label>'
        +'<label class="gl-pf-field"><span>Screen Lock PIN Timeout (Idle)</span><select name="autoLockIdleMins">'
        +[[0,'Off (Manual Lock Only)'],[1,'1 Minute'],[2,'2 Minutes'],[5,'5 Minutes'],[10,'10 Minutes'],[15,'15 Minutes'],[30,'30 Minutes'],[60,'60 Minutes']].map(([v,lbl])=>'<option value="'+v+'" '+(mins===v?'selected':'')+'>'+lbl+'</option>').join('')
        +'</select></label>'
        +'<div id="glPinProfMsg" style="font-size:12px;font-weight:700"></div>'
        +'<div class="gl-pf-actions-3"><button type="reset">Reset</button><button type="submit" class="primary">💾 Save PIN</button><button type="button" onclick="document.getElementById(\'glMyProfileModal\')?.remove();window.rgaLockAppWithPin&&rgaLockAppWithPin()">🔒 Lock Now</button></div>'
        +'</form>';
    }else if(window._glProfileTab==='Fingerprint'){
      const hasPin=!!String(cfg.appLockPin||'').trim();
      if(typeof window.rgaProbeWindowsNativeBio==='function'&&!window._glWinBioCache?.checked){
        window.rgaProbeWindowsNativeBio(false).then((wb)=>{if(wb?.available&&document.getElementById('glMyProfileModal')&&window._glProfileTab==='Fingerprint')glOpenMyProfile('Fingerprint');});
      }
      const bio=typeof window.rgaBioStatus==='function'?window.rgaBioStatus():{supported:false,enabled:false};
      const regTime=bio.registeredAt?new Date(bio.registeredAt).toLocaleString('en-IN',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',hour12:true}):'';
      body='<h3 class="gl-pf-title">👆 Fingerprint Register &amp; Change</h3>'
        +'<div class="gl-pf-status-pills">'
        +'<span class="gl-pf-pill '+(bio.enabled?'is-on':'')+'">'+(bio.enabled?'🟢 Fingerprint Active':'⚪ Not Registered')+'</span>'
        +'<span class="gl-pf-pill '+(hasPin?'is-on':'')+'">🔐 Fallback PIN: '+(hasPin?'Active':'Not Set')+'</span>'
        +(bio.nativeAndroid?'<span class="gl-pf-pill is-on">📱 Native Android Sensor</span>':(bio.nativeWindows?'<span class="gl-pf-pill is-on">💻 Direct Windows Fingerprint</span>':''))
        +'</div>'
        +'<div class="gl-pf-bio-card '+(bio.enabled?'is-on':'')+'">'
        +'<div style="min-width:0">'
        +'<b style="font-size:13.5px;display:block">'+(bio.enabled?'Fingerprint Registered on This Device':(bio.needsApkUpdate?'Android App Update Required for Phone Fingerprint':'Register Device Fingerprint / Biometric'))+'</b>'
        +'<div class="muted" style="font-size:12px;margin-top:3px">'+(bio.supported?(bio.enabled?('Sensor: '+(bio.deviceLabel||(bio.nativeAndroid?'Android System Fingerprint':'Device Biometric'))+(regTime?(' · Updated '+regTime):'')):(bio.nativeAndroid?(bio.nativeStatus==='NONE_ENROLLED'?'Add a fingerprint in Android Settings -> Security first, then tap Register Fingerprint below.':'Uses your phone\'s built-in Android Fingerprint sensor directly (no extra popups).'):'Touch your Laptop Fingerprint / Windows Hello or Mobile sensor to register 1-touch unlock.')):(bio.needsApkUpdate?'Tap Update Android App below to install Goldleaf App v2.38.25 with native Android System Fingerprint support (updates in-place, keeps your login).':'Open Goldleaf in Chrome / Edge / Safari over HTTPS with device Fingerprint enabled.'))+'</div>'
        +'</div>'
        +(bio.supported
          ? (bio.enabled
            ? '<div class="gl-pf-bio-btns">'
              +'<button type="button" class="primary" onclick="rgaRegisterBiometricUnlock(true).then(()=>glOpenMyProfile(\'Fingerprint\'))">🔄 Change Fingerprint</button>'
              +'<button type="button" onclick="rgaTestBiometricUnlock()">✅ Test Fingerprint</button>'
              +'<button type="button" onclick="rgaDisableBiometricUnlock();glOpenMyProfile(\'Fingerprint\')" style="color:#b91c1c;border-color:rgba(220,38,38,.35)">🔴 Turn Off Fingerprint</button>'
              +'</div>'
            : '<div class="gl-pf-bio-btns"><button type="button" class="primary" onclick="rgaRegisterBiometricUnlock(false).then(()=>glOpenMyProfile(\'Fingerprint\'))">👆 Register Fingerprint</button></div>')
          : (bio.needsApkUpdate
            ? '<div class="gl-pf-bio-btns">'
              +'<a href="https://github.com/gengadharan28-collab/goldleaf-jewellery-ledger/raw/main/Goldleaf-ERP-v12.apk" onclick="window.say&&say(\'Downloading Goldleaf-ERP-v12.apk… Tap the downloaded file to update in-place.\')" style="display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:42px;padding:8px 12px;border-radius:9px;background:linear-gradient(135deg,#0f3d28,#196846);color:#ffffff;border:1.5px solid #d4af37;font-size:12.8px;font-weight:800;text-decoration:none;text-align:center">📲 Download Secure Android App (v12)</a>'
              +'</div>'
            : ''))
        +'</div>'
        +(!hasPin
          ? '<div class="gl-pf-row" style="align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px"><div style="font-size:12px"><b>Note:</b> Set a Screen Lock PIN first to activate automatic &amp; manual screen locking.</div><button type="button" class="primary" style="min-height:34px;padding:6px 12px;font-size:12px;border-radius:8px" onclick="glOpenMyProfile(\'Change PIN\')">🔐 Set PIN</button></div>'
          : '<div class="gl-pf-actions"><button type="button" onclick="glOpenMyProfile(\'Change PIN\')">🔐 Change PIN / Timeout</button><button type="button" class="primary" onclick="document.getElementById(\'glMyProfileModal\')?.remove();window.rgaLockAppWithPin&&rgaLockAppWithPin()">🔒 Lock Now</button></div>');
    }else if(window._glProfileTab==='Activities'){
      const q=String(window._glProfActSearch||'');
      const cat=String(window._glProfActCat||'all');
      const items=typeof window.glCollectRecentActivities==='function'?window.glCollectRecentActivities({limit:80,search:q,category:cat}):[];
      body='<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px">'
        +'<h3 class="gl-pf-title" style="margin:0!important">Live Activities ('+items.length+')</h3>'
        +'<button type="button" onclick="glOpenMyProfile(\'Activities\')" style="min-height:30px;padding:4px 10px;font-size:11.5px;font-weight:750;border-radius:8px">↻ Refresh</button>'
        +'</div>'
        +'<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">'
        +'<input type="search" placeholder="Search bill, tag, customer, setting…" value="'+esc(q)+'" oninput="window._glProfActSearch=this.value;glRefreshProfileActivitiesTable()" style="flex:1 1 160px;min-height:34px;height:34px;padding:4px 9px;border-radius:8px;font-size:12.5px">'
        +'<select onchange="window._glProfActCat=this.value;glRefreshProfileActivitiesTable()" style="min-height:34px;height:34px;padding:4px 8px;border-radius:8px;font-size:12px">'
        +[['all','All Modules'],['sales','Sales & Bills'],['estimates','Estimations'],['tags','Tagging & Stock'],['purchases','Purchases & Lots'],['chit','Chit & Loans'],['parties','Customers & Parties'],['settings','Settings & Printers'],['security','Security']].map(([v,lbl])=>'<option value="'+v+'" '+(cat===v?'selected':'')+'>'+lbl+'</option>').join('')
        +'</select></div>'
        +'<div id="glProfileActWrap">'+(typeof window.glRenderActivitiesTable==='function'?window.glRenderActivitiesTable(items,false):'<p class="empty">No Histories Found</p>')+'</div>';
    }else if(window._glProfileTab==='Device Information'){
      const ua=String(navigator.userAgent||'');
      const isApk=/GoldleafAPK\//i.test(ua);
      const isAndroid=/Android/i.test(ua);
      const isMob=/Android|iPhone|iPad|Mobile|GoldleafAPK/i.test(ua);
      const apkVer=(ua.match(/GoldleafAPK\/(\d+)/i)||[])[1]||'';
      const sr=typeof window.glGetEffectiveSizeRoutes==='function'?window.glGetEffectiveSizeRoutes():{};
      const activePr=Object.entries(sr).map(([k,v])=>k+': '+v.printerName).join(' · ')||'None assigned';
      const spState = typeof window.glGetScreenProtectionState === 'function' ? window.glGetScreenProtectionState() : { enabled: true, policyKnown: false };
      const protHtml = !spState.enabled
        ? '<span style="color:#dc2626">🔓 OFF by Super Admin — Screenshots &amp; Screen Recording are currently ALLOWED across all devices. Turn ON in Super Admin -&gt; Audit &amp; Security.</span>'
        : isApk
          ? '<span style="color:#15803d">🛡️ Active (ON) — Native Secure Android APK'+(apkVer?(' v'+apkVer):'')+' (OS Screenshots &amp; Screen Recording Blocked)</span>'
          : isAndroid
            ? '<span style="color:#b45309">⚠️ Running in Chrome Web App (Android OS allows screenshots inside Chrome)</span><div style="margin-top:6px"><a href="https://github.com/gengadharan28-collab/goldleaf-jewellery-ledger/raw/main/Goldleaf-ERP-Secure.apk?v=2.38.33" style="display:inline-flex;align-items:center;gap:5px;padding:6px 11px;border-radius:8px;background:#0f4c32;color:#fff;font-size:12px;font-weight:800;text-decoration:none">📲 Install Secure Android APK (Blocks Screenshots &amp; Recording)</a></div>'
            : '<span style="color:#15803d">🛡️ Active (ON) — Web Privacy Curtain, Shortcut &amp; Tab-Capture Shield</span>';
      const row=(lbl,val)=>'<div class="gl-pf-row"><div style="min-width:0;flex:1"><small class="muted" style="display:block;font-size:10.5px">'+lbl+'</small><b style="font-size:12.5px;overflow-wrap:anywhere;word-break:break-word">'+val+'</b></div></div>';
      body='<h3 class="gl-pf-title">Device Information</h3><div style="display:grid;gap:7px">'
        +row('Device Type',isApk?('Secure Android App (APK v'+(apkVer||'6')+')'):(isMob?'Mobile Browser / Chrome Web App':'Desktop / Laptop'))
        +row('Screen Protection Status',protHtml)
        +row('Screen Resolution',window.innerWidth+' × '+window.innerHeight)
        +row('Online Status',navigator.onLine?'🟢 Online':'🔴 Offline')
        +row('Active Printers',esc(activePr))
        +row('App Version','Goldleaf v'+esc(window.GOLDLEAF_VERSION||'2.38.33'))
        +row('Browser / Agent','<small class="muted" style="font-weight:500">'+esc(ua)+'</small>')
        +'</div>';
    }else if(window._glProfileTab==='My Login Sessions'){
      const st=window.glScreenState||{};
      const liveList=Array.isArray(st.screens)&&st.screens.length?st.screens:[];
      const curSc=liveList.length||st.activeCount||1;
      const maxSc=Math.max(1,Number(st.maxScreens)||Number(goldleafContext?.user_seats)||Number(goldleafContext?.owner_seats)||1);
      const myScreenId=st.screenId||'';
      const rowsHtml=liveList.length
        ? liveList.map((sc,idx)=>{
            const isMe=myScreenId&&sc.screen_id===myScreenId;
            const seen=sc.last_seen_at?new Date(sc.last_seen_at).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'}):'Now';
            return [
              esc(sc.user_email||prof.emailid),
              (sc.app_type==='apk'?'📱 Android APK':'💻 Web')+' · '+esc(sc.device_label||'Device'),
              esc(seen),
              isMe
                ? '<span class="rco-badge rco-badge-open">This Device · Active</span>'
                : '<button type="button" style="min-height:26px;padding:2px 8px;font-size:11px;border-radius:6px;border:1px solid #dc2626;background:#fef2f2;color:#b91c1c;font-weight:700;cursor:pointer" onclick="glReleaseScreenSlot(\''+esc(sc.screen_id||'')+'\').then(()=>glClaimScreenSlot(false)).then(()=>glRenderMyProfileModal())">✕ Disconnect</button>'
            ];
          })
        : [[esc(prof.emailid),esc((navigator.userAgent||'').slice(0,42)),'Now','<span class="rco-badge rco-badge-open">This Device · Active</span>']];
      body='<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px"><h3 class="gl-pf-title" style="margin:0">My Login Sessions</h3>'
        +'<button type="button" style="min-height:30px;padding:3px 10px;font-size:11.5px;border-radius:8px" onclick="window.glClaimScreenSlot&&glClaimScreenSlot(false).then(()=>glRenderMyProfileModal())">↻ Refresh Live</button></div>'
        +'<p class="muted" style="margin:0 0 10px;font-size:12.5px">Concurrent Active Screens: <b style="color:'+(curSc>=maxSc?'#b45309':'#059669')+'">'+curSc+' / '+maxSc+'</b></p>'
        +'<div class="gl-pf-table-wrap">'+table(['User','Device / App','Last Active','Status / Action'],rowsHtml)+'</div>';
    }else if(window._glProfileTab==='Logout'){
      document.getElementById('glMyProfileModal')?.remove();
      try{localStorage.removeItem('gl_pin_locked_'+(goldleafContext?.shop_id||'default'));}catch(_){}
      if(typeof window.platformSignOut==='function')window.platformSignOut();
      return;
    }

    const modalHtml='<div id="glMyProfileModal" class="retail-modal-backdrop" role="dialog" aria-modal="true" aria-label="My Profile" onclick="if(event.target===this)this.remove()">'
      +'<style>'
      +'#glMyProfileModal{z-index:16500!important;padding:8px!important;box-sizing:border-box!important}'
      +'#glMyProfileModal *{box-sizing:border-box}'
      +'#glMyProfileModal > .retail-modal{width:min(820px,calc(100vw - 16px))!important;max-width:100%!important;max-height:calc(100dvh - 16px)!important}'
      +'#glMyProfileBody{display:grid;grid-template-columns:196px minmax(0,1fr);gap:14px;align-items:start}'
      +'#glMyProfileNav{display:grid;gap:5px}'
      +'#glMyProfileNav button{width:100%!important;min-width:0!important;min-height:37px!important;height:auto!important;padding:7px 10px!important;margin:0!important;border-radius:9px!important;border:1px solid var(--line,#dfd5c3)!important;background:var(--paper,#f6f2e8)!important;color:var(--ink,#1d2b24)!important;font-size:12.3px!important;font-weight:700!important;display:flex!important;align-items:center!important;justify-content:flex-start!important;gap:7px!important;text-align:left!important;cursor:pointer;line-height:1.2!important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
      +'#glMyProfileNav button.is-active{background:linear-gradient(135deg,#0f3d28 0%,#196846 100%)!important;color:#ffffff!important;border:1.5px solid #d4af37!important;box-shadow:0 3px 10px rgba(15,61,40,.28)!important;font-weight:800!important}'
      +'#glMyProfileNav button.is-logout{color:#b91c1c!important;border-color:rgba(220,38,38,.3)!important;background:#fef2f2!important}'
      +'html[data-theme="dark"] #glMyProfileNav button{background:#223029!important;color:#e7f2ec!important;border-color:#34463d!important}'
      +'html[data-theme="dark"] #glMyProfileNav button.is-active{background:linear-gradient(135deg,#0f4c32 0%,#1d7a52 100%)!important;color:#ffffff!important;border-color:#d4af37!important}'
      +'html[data-theme="dark"] #glMyProfileNav button.is-logout{background:#341c1c!important;color:#fca5a5!important;border-color:rgba(248,113,113,.35)!important}'
      +'.gl-pf-title{margin:0 0 10px!important;font-size:15px!important;font-weight:800!important;color:var(--ink,#14251d)!important}'
      +'html[data-theme="dark"] .gl-pf-title{color:#f3f7f4!important}'
      +'.gl-pf-row{display:flex;align-items:flex-start;gap:10px;padding:9px 11px;border:1px solid var(--line,#e6dfd0);border-radius:10px;background:var(--paper,#faf8f3);min-width:0}'
      +'.gl-pf-ico{font-size:16px;flex:0 0 auto;line-height:1.3}'
      +'.gl-pf-form-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;width:100%}'
      +'.gl-pf-form-grid .is-wide{grid-column:1/-1}'
      +'.gl-pf-stack{display:grid;gap:10px;width:100%;max-width:440px}'
      +'.gl-pf-field{display:flex;flex-direction:column;gap:4px;min-width:0;width:100%;font-size:11.5px;font-weight:700;color:var(--muted,#5c574d)}'
      +'.gl-pf-field input,.gl-pf-field select{width:100%!important;min-width:0!important;max-width:100%!important;min-height:40px!important;height:40px!important;padding:7px 10px!important;border:1px solid var(--line,#d6cfc0)!important;border-radius:9px!important;font-size:15px!important;background:var(--white,#ffffff)!important;color:var(--ink,#17231d)!important}'
      +'html[data-theme="dark"] .gl-pf-field{color:#b6c7be}'
      +'html[data-theme="dark"] .gl-pf-field input,html[data-theme="dark"] .gl-pf-field select{background:#121b17!important;color:#eef5f0!important;border-color:#34463d!important}'
      +'html[data-theme="dark"] .gl-pf-row{background:#141e19;border-color:#2d3d35}'
      +'.gl-pf-actions{display:grid;grid-template-columns:1fr 1.6fr;gap:8px;margin-top:4px;width:100%}'
      +'.gl-pf-actions-3{display:grid;grid-template-columns:1fr 1.4fr 1.2fr;gap:8px;margin-top:4px;width:100%}'
      +'.gl-pf-actions button,.gl-pf-actions-3 button,.gl-pf-bio-btns button{min-height:40px!important;height:auto!important;padding:8px 10px!important;border-radius:9px!important;font-size:12.5px!important;font-weight:750!important;width:100%!important;margin:0!important}'
      +'.gl-pf-status-pills{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}'
      +'.gl-pf-pill{font-size:11px;font-weight:750;padding:4px 9px;border-radius:999px;border:1px solid var(--line,#d6cfc0);background:var(--paper,#f6f2e8);color:var(--muted,#5c574d)}'
      +'.gl-pf-pill.is-on{background:#e7f7ee;border-color:#86efac;color:#14532d}'
      +'html[data-theme="dark"] .gl-pf-pill{background:#223029;border-color:#34463d;color:#cfe0d6}'
      +'html[data-theme="dark"] .gl-pf-pill.is-on{background:#123824;border-color:#22c55e;color:#bbf7d0}'
      +'.gl-pf-bio-card{padding:11px 12px;border-radius:11px;border:1.5px solid var(--line,#d6cfc0);background:var(--paper,#faf8f3);margin-bottom:12px;display:grid;gap:9px}'
      +'.gl-pf-bio-card.is-on{border-color:#0f4c32;background:#f0fdf4}'
      +'html[data-theme="dark"] .gl-pf-bio-card{background:#141e19;border-color:#34463d}'
      +'html[data-theme="dark"] .gl-pf-bio-card.is-on{background:#102b1d;border-color:#22c55e}'
      +'.gl-pf-bio-btns{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:7px}'
      +'.gl-pf-table-wrap{width:100%;max-width:100%;overflow-x:auto;-webkit-overflow-scrolling:touch;border:1px solid var(--line,#e6dfd0);border-radius:10px}'
      +'.gl-pf-table-wrap .table{border:0!important;border-radius:0!important;margin:0!important}'
      +'.gl-pf-table-wrap table{min-width:440px!important;width:100%!important}'
      +'@media(max-width:680px){'
      +'#glMyProfileModal > .retail-modal > .retail-modal-head{padding:10px 12px!important}'
      +'#glMyProfileModal > .retail-modal > .retail-modal-scroll{padding:10px 11px!important}'
      +'#glMyProfileBody{grid-template-columns:1fr!important;gap:12px!important}'
      +'#glMyProfileNav{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:6px!important;padding-bottom:10px;border-bottom:1px dashed var(--line,#dfd5c3)}'
      +'#glMyProfileNav button{font-size:11.8px!important;padding:7px 8px!important;min-height:36px!important}'
      +'.gl-pf-form-grid{grid-template-columns:1fr!important;gap:9px!important}'
      +'.gl-pf-stack{max-width:none!important}'
      +'.gl-pf-actions-3{grid-template-columns:1fr 1fr!important}'
      +'.gl-pf-actions-3 button:last-child{grid-column:1/-1!important}'
      +'}'
      +'</style>'
      +'<section class="retail-modal">'
      +'<div class="retail-modal-head"><div style="min-width:0"><h2>My Profile · '+esc(prof.fullName)+'</h2><p style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+esc(prof.displayName)+' · '+(admin?'SUPER ADMIN':'ADMIN')+'</p></div><button type="button" onclick="document.getElementById(\'glMyProfileModal\')?.remove()" aria-label="Close">✕</button></div>'
      +'<div class="retail-modal-scroll" id="glMyProfileBody">'
      +'<div id="glMyProfileNav" role="tablist">'
      +tabs.map(t=>'<button type="button" role="tab" aria-selected="'+(window._glProfileTab===t.id)+'" class="'+(window._glProfileTab===t.id?'is-active':'')+(t.id==='Logout'?' is-logout':'')+'" onclick="glOpenMyProfile(\''+t.id+'\')"><span>'+t.ico+'</span><span style="overflow:hidden;text-overflow:ellipsis">'+esc(t.lbl)+'</span></button>').join('')
      +'</div>'
      +'<div style="min-width:0;width:100%">'+body+'</div>'
      +'</div></section></div>';
    document.body.insertAdjacentHTML('beforeend',modalHtml);
  };

  window.glSaveMyProfile=function(ev){
    ev.preventDefault();
    const d=Object.fromEntries(new FormData(ev.target));
    const oldCfg=getAppCfg();
    const next=Object.assign({},oldCfg,{
      id:'retail-app-config-main',type:'retail-app-config',accountType:'customer',
      userProfile:Object.assign({},oldCfg.userProfile||{},d,{updatedAt:new Date().toISOString()}),
      updatedAt:new Date().toISOString()
    });
    if(typeof window.rcSaveDoc==='function')window.rcSaveDoc('retail-app-config',next);
    else{
      const idx=(db.retailDocuments||[]).findIndex(x=>x&&x.id===next.id);
      if(idx<0)db.retailDocuments.unshift(next);else db.retailDocuments[idx]=next;
      save();
    }
    if(typeof window.glRecordActivity==='function')window.glRecordActivity('Profile Updated',String(d.fullName||d.displayName||session?.user?.email||'My Profile'));
    say('Profile details saved.');
    window.glOpenMyProfile('My Details');
  };

  window.glSubmitChangePassword=async function(ev){
    ev.preventDefault();
    const f=ev.target,msg=document.getElementById('glPwdMsg');
    const newPwd=String(f.elements.newPwd?.value||'');
    const confirmPwd=String(f.elements.confirmPwd?.value||'');
    if(newPwd.length<8){if(msg){msg.style.color='#dc2626';msg.textContent='Password must be at least 8 characters.';}return;}
    if(newPwd!==confirmPwd){if(msg){msg.style.color='#dc2626';msg.textContent='New Password and Confirm Password do not match.';}return;}
    if(!client||!session){if(msg){msg.style.color='#dc2626';msg.textContent='Please sign in to change your cloud login password.';}return;}
    if(msg){msg.style.color='#0f4c32';msg.textContent='Updating login password…';}
    try{
      const {error}=await client.auth.updateUser({password:newPwd});
      if(error)throw error;
      const oldCfg=getAppCfg();
      const next=Object.assign({},oldCfg,{
        id:'retail-app-config-main',type:'retail-app-config',accountType:'customer',
        userProfile:Object.assign({},oldCfg.userProfile||{},{lastPasswordChangeAt:new Date().toISOString()}),
        updatedAt:new Date().toISOString()
      });
      if(typeof window.rcSaveDoc==='function')window.rcSaveDoc('retail-app-config',next);
      f.reset();
      if(msg){msg.style.color='#166534';msg.textContent='✓ Login password updated successfully!';}
      say('Login password changed successfully.');
    }catch(err){
      if(msg){msg.style.color='#dc2626';msg.textContent=String(err?.message||err||'Could not update password.');}
    }
  };

  window.glSubmitProfilePin=function(ev){
    ev.preventDefault();
    const f=ev.target,msg=document.getElementById('glPinProfMsg');
    const cfg=getAppCfg();
    const curPin=String(cfg.appLockPin||'').trim();
    const oldPin=String(f.elements.oldPin?.value||'').trim();
    const newPin=String(f.elements.newPin?.value||'').trim();
    const confirmPin=String(f.elements.confirmPin?.value||'').trim();
    const mins=Math.max(0,Number(f.elements.autoLockIdleMins?.value)||0);
    if(curPin&&oldPin!==curPin){if(msg){msg.style.color='#dc2626';msg.textContent='Old PIN is incorrect.';}return;}
    if(!/^\d{4,6}$/.test(newPin)){if(msg){msg.style.color='#dc2626';msg.textContent='Enter a valid 4 to 6 digit numeric PIN.';}return;}
    if(newPin!==confirmPin){if(msg){msg.style.color='#dc2626';msg.textContent='New PIN and Confirm PIN do not match.';}return;}
    const next=Object.assign({},cfg,{
      id:'retail-app-config-main',type:'retail-app-config',accountType:'customer',
      appLockPin:newPin,autoLockIdleMins:mins,updatedAt:new Date().toISOString()
    });
    if(typeof window.rcSaveDoc==='function')window.rcSaveDoc('retail-app-config',next);
    else{
      const idx=(db.retailDocuments||[]).findIndex(x=>x&&x.id===next.id);
      if(idx<0)db.retailDocuments.unshift(next);else db.retailDocuments[idx]=next;
      save();
    }
    try{
      const sk='gl_pin_cfg_'+(goldleafContext?.shop_id||'default');
      localStorage.setItem(sk,JSON.stringify({appLockPin:newPin,autoLockIdleMins:mins,updatedAt:next.updatedAt}));
    }catch(_){}
    if(typeof window.rgaMarkPinActivity==='function')window.rgaMarkPinActivity(true);
    if(typeof window.glRecordActivity==='function')window.glRecordActivity('Security PIN Updated','Auto-lock: '+(mins>0?(mins+' min'):'Manual'));
    say('Screen Lock PIN & Auto-Lock Timeout ('+(mins>0?(mins+' min'):'Manual')+') saved.');
    window.glOpenMyProfile('Change PIN');
  };

  // Unified Real-Time Activity Trail (Strictly sorted newest-first in IST across ALL Goldleaf modules)
  function glActivityStorageKey(){
    const sid=(typeof goldleafContext!=='undefined'&&goldleafContext?.shop_id)||'default';
    return 'goldleaf_live_activity_log_v1:'+sid;
  }
  window.glRecordActivity=function(moduleName,detail,category){
    try{
      const nowIso=new Date().toISOString();
      const entry={
        at:nowIso,
        ts:Date.now(),
        user:(typeof session!=='undefined'&&session?.user?.email)||'owner',
        module:String(moduleName||'Activity'),
        detail:String(detail||''),
        cat:String(category||'settings')
      };
      const key=glActivityStorageKey();
      let list=[];
      try{list=JSON.parse(localStorage.getItem(key)||'[]');if(!Array.isArray(list))list=[];}catch(_){list=[];}
      list.unshift(entry);
      localStorage.setItem(key,JSON.stringify(list.slice(0,120)));
      if(typeof db!=='undefined'&&db){
        if(!Array.isArray(db.activityTrail))db.activityTrail=[];
        db.activityTrail.unshift(entry);
        db.activityTrail=db.activityTrail.slice(0,100);
      }
    }catch(_){}
  };
  function glParseActTs(val){
    if(typeof val==='number'&&isFinite(val)&&val>0)return val;
    if(!val)return 0;
    const s=String(val).trim();
    if(!s)return 0;
    const ms=Date.parse(s);
    if(isFinite(ms)&&ms>0)return ms;
    const m=s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if(m){const d=Date.parse(m[1]+'-'+m[2]+'-'+m[3]+'T00:00:00+05:30');if(isFinite(d))return d;}
    return 0;
  }
  function glFormatActIst(ts){
    if(!ts)return '—';
    const d=new Date(ts);
    const diffSec=Math.max(0,Math.floor((Date.now()-ts)/1000));
    let rel='';
    if(diffSec<60)rel='Just now';
    else if(diffSec<3600)rel=Math.floor(diffSec/60)+'m ago';
    else if(diffSec<86400)rel=Math.floor(diffSec/3600)+'h ago';
    else if(diffSec<7*86400)rel=Math.floor(diffSec/86400)+'d ago';
    const ist=d.toLocaleString('en-IN',{timeZone:'Asia/Kolkata',day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',hour12:true});
    return rel?(ist+' · '+rel):ist;
  }
  function glKindInfo(kind){
    const k=String(kind||'record').toLowerCase();
    const map={
      'retail-sale':['Sales Bill','sales'],
      'retail-sales':['Sales Bill','sales'],
      'retail-estimate':['Estimation','estimates'],
      'retail-quotation':['Estimation','estimates'],
      'retail-tagging':['Tagging','tags'],
      'retail-product':['Product Master','tags'],
      'retail-product-group':['Product Group','tags'],
      'retail-stock-verification':['Stock Verification','tags'],
      'retail-lot':['Lot Entry','purchases'],
      'retail-purchase':['Purchase','purchases'],
      'retail-purchase-return':['Purchase Return','purchases'],
      'retail-chit':['Chit Scheme','chit'],
      'retail-chit-entry':['Chit Payment','chit'],
      'retail-jewel-loan':['Jewel Loan','chit'],
      'retail-repair':['Repair Order','sales'],
      'retail-order':['Custom Order','sales'],
      'retail-advance':['Customer Advance','sales'],
      'retail-old-gold':['Old Gold Purchase','purchases'],
      'retail-app-config':['App & Profile Settings','settings'],
      'retail-voucher':['Accounts Voucher','sales']
    };
    if(map[k])return map[k];
    if(k.includes('sale')||k.includes('bill'))return [kind,'sales'];
    if(k.includes('estim')||k.includes('quot'))return [kind,'estimates'];
    if(k.includes('tag')||k.includes('stock')||k.includes('prod'))return [kind,'tags'];
    if(k.includes('purch')||k.includes('lot')||k.includes('supp'))return [kind,'purchases'];
    if(k.includes('chit')||k.includes('loan'))return [kind,'chit'];
    if(k.includes('cust')||k.includes('part'))return [kind,'parties'];
    if(k.includes('sec')||k.includes('alert')||k.includes('pin')||k.includes('login'))return [kind,'security'];
    return [kind.replace(/^retail-/i,'').replace(/-/g,' ').replace(/\b\w/g,c=>c.toUpperCase()),'settings'];
  }
  window.glCollectRecentActivities=function(opts){
    const o=opts||{};
    const limit=Math.max(10,Math.min(200,Number(o.limit)||80));
    const search=String(o.search||'').trim().toLowerCase();
    const category=String(o.category||'all').toLowerCase();
    const out=[];
    const seen=new Set();
    const defUser=(typeof session!=='undefined'&&session?.user?.email)||'owner';
    const pushItem=(ts,mod,detail,user,cat)=>{
      const t=glParseActTs(ts);
      if(!t)return;
      const m=String(mod||'Activity').trim();
      const d=String(detail||'—').trim();
      const c=String(cat||'settings').toLowerCase();
      const key=m+'|'+d+'|'+Math.floor(t/1000);
      if(seen.has(key))return;
      seen.add(key);
      out.push({ts:t,timeText:glFormatActIst(t),module:m,detail:d,user:String(user||defUser),cat:c});
    };

    try{
      const localLogs=JSON.parse(localStorage.getItem(glActivityStorageKey())||'[]');
      if(Array.isArray(localLogs))localLogs.forEach(x=>{if(x)pushItem(x.ts||x.at,x.module,x.detail,x.user,x.cat);});
    }catch(_){}
    try{
      if(Array.isArray(db?.activityTrail))db.activityTrail.forEach(x=>{if(x)pushItem(x.ts||x.at,x.module,x.detail,x.user,x.cat);});
    }catch(_){}
    try{
      (db?.retailDocuments||[]).forEach(d=>{
        if(!d)return;
        const [lbl,cat]=glKindInfo(d.kind||d.type||'record');
        const ts=d.updatedAt||d.createdAt||d.when||d.billDate||d.tagDate||d.date||d.entryDate;
        const rec=d.documentNo||d.billNo||d.invoiceNo||d.estimateNo||d.entryNo||d.tagCode||d.chitNumber||d.loanNo||d.name||d.customerName||d.ledgerName||d.product||(d.id?String(d.id).slice(0,12):'Record');
        const sub=[];
        if(d.customerName&&rec!==d.customerName)sub.push(d.customerName);
        if(d.product&&rec!==d.product)sub.push(d.product);
        if(Number(d.netPayable||d.totalAmount||d.amount)>0)sub.push('₹'+Math.round(Number(d.netPayable||d.totalAmount||d.amount)).toLocaleString('en-IN'));
        else if(Number(d.grossWeight)>0)sub.push(Number(d.grossWeight).toFixed(3)+'g');
        const detail=rec+(sub.length?(' · '+sub.join(' · ')):'');
        pushItem(ts,lbl,detail,d.updatedBy||d.createdBy||defUser,cat);
      });
    }catch(_){}
    try{
      (db?.sales||[]).forEach(s=>{
        if(!s)return;
        const p=typeof person==='function'?person(s.partyId):null;
        pushItem(s.updatedAt||s.createdAt||s.when||s.date,'Wholesale Sale',(p?.name||s.partyName||'Party')+(Number(s.weight)>0?(' · '+Number(s.weight).toFixed(3)+'g'):''),defUser,'sales');
      });
      (db?.payments||[]).forEach(p=>{
        if(!p)return;
        const pt=typeof person==='function'?person(p.partyId):null;
        pushItem(p.updatedAt||p.createdAt||p.when||p.date,'Payment ('+(p.kind||'Receipt')+')',(pt?.name||'Party')+(Number(p.amount)>0?(' · ₹'+Math.round(Number(p.amount)).toLocaleString('en-IN')):''),defUser,'sales');
      });
      (db?.customers||[]).forEach(c=>{if(c)pushItem(c.updatedAt||c.createdAt,'Customer',c.name||c.phone||'Customer',defUser,'parties');});
      (db?.parties||[]).forEach(p=>{if(p)pushItem(p.updatedAt||p.createdAt,'Party',p.name||p.phone||'Party',defUser,'parties');});
      (db?.retailSuppliers||[]).forEach(s=>{if(s)pushItem(s.updatedAt||s.createdAt,'Supplier',s.name||s.company||'Supplier',defUser,'parties');});
      (db?.wholesaleLots||[]).forEach(l=>{if(l)pushItem(l.updatedAt||l.createdAt||l.date,'Wholesale Lot',l.lotNo||l.name||'Lot',defUser,'purchases');});
      (db?.wholesalePacketSales||[]).forEach(s=>{if(s)pushItem(s.updatedAt||s.createdAt||s.date,'Packet Sale',s.invoiceNo||s.partyName||'Packet Sale',defUser,'sales');});
      (db?.rateHistory||[]).forEach(r=>{if(r)pushItem(r.updatedAt||r.createdAt||r.date,'Rate Book Update',r.label||('22K: ₹'+(r.gold22||r.rate||'')),defUser,'settings');});
      ['retail','wholesale'].forEach(m=>{
        const ps=db?.pdfSettings?.[m];
        if(ps&&ps.updatedAt)pushItem(ps.updatedAt,'Print & Printer Settings',m.toUpperCase()+(ps.tagLabelConfig?(' · Tag '+ps.tagLabelConfig.widthMm+'×'+ps.tagLabelConfig.heightMm+'mm'):''),defUser,'settings');
      });
      const curShopId=String((typeof goldleafContext!=='undefined'&&goldleafContext?.shop_id)||'');
      const secAlerts=Array.isArray(db?.securityAlerts)?db.securityAlerts:[];
      let localSec=[];try{localSec=JSON.parse(localStorage.getItem('goldleaf-security-alerts')||'[]');}catch(_){}
      const scopedLocalSec=(Array.isArray(localSec)?localSec:[]).filter(a=>a&&(!curShopId||!a.shopId||String(a.shopId)===curShopId));
      [...secAlerts,...scopedLocalSec].slice(0,30).forEach(a=>{
        if(a)pushItem(a.at,a.eventType||'Security Alert',a.detail||a.page||'Security event',a.user||defUser,'security');
      });
      if(typeof goldleafContext!=='undefined'&&goldleafContext?.is_super_admin){
        let audit=[];try{audit=JSON.parse(localStorage.getItem('goldleaf_admin_audit_logs')||'[]');}catch(_){}
        if(Array.isArray(audit))audit.forEach(a=>{if(a)pushItem(a.at,a.action||'Audit',a.target||'',a.actor||defUser,'security');});
      }
    }catch(_){}

    out.sort((a,b)=>b.ts-a.ts);
    return out.filter(item=>{
      if(category!=='all'&&item.cat!==category)return false;
      if(search&&!(item.module+' '+item.detail+' '+item.user+' '+item.timeText).toLowerCase().includes(search))return false;
      return true;
    }).slice(0,limit);
  };
  window.glRenderActivitiesTable=function(items,showUser){
    if(!items||!items.length)return '<p class="empty">No matching activities found.</p>';
    const cols=showUser?['Time (IST)','User','Module','Details']:['Time (IST)','Module','Details'];
    const rows=items.map(it=>showUser
      ?[esc(it.timeText),esc(it.user),'<b>'+esc(it.module)+'</b>',esc(it.detail)]
      :[esc(it.timeText),'<b>'+esc(it.module)+'</b>',esc(it.detail)]);
    return '<div class="gl-pf-table-wrap">'+table(cols,rows)+'</div>';
  };
  window.glRefreshProfileActivitiesTable=function(){
    const wrap=document.getElementById('glProfileActWrap');
    if(!wrap)return;
    const items=window.glCollectRecentActivities({limit:80,search:window._glProfActSearch||'',category:window._glProfActCat||'all'});
    wrap.innerHTML=window.glRenderActivitiesTable(items,false);
  };
  window.glApplyTrialWatermark=function(){
    const show=typeof session!=='undefined'&&!!session&&!goldleafContext?.is_super_admin&&typeof window.glShopHasFeature==='function'&&window.glShopHasFeature('trial_watermark')===true;
    let layer=document.getElementById('glTrialWatermarkLayer');
    if(!show){layer?.remove();return;}
    if(!layer&&document.body){
      layer=document.createElement('div');
      layer.id='glTrialWatermarkLayer';
      layer.setAttribute('aria-hidden','true');
      layer.style.cssText='position:fixed;inset:0;z-index:8400;pointer-events:none;overflow:hidden;display:grid;grid-template-columns:repeat(3,1fr);gap:64px 36px;padding:32px;opacity:.085;user-select:none;-webkit-user-select:none';
      const cells=Array.from({length:12},()=>'<div style="display:grid;place-items:center;transform:rotate(-26deg);font:850 18px/1.2 system-ui,sans-serif;letter-spacing:2px;color:#9a7432;white-space:nowrap">GOLDLEAF FREE TRIAL</div>').join('');
      layer.innerHTML=cells;
      document.body.appendChild(layer);
    }
  };
  window.glMaybeShowDailyTrialOfferPopup=function(forcePreview=false){
    try{
      const cfg=typeof window.platformGetTrialOfferPopup==='function'?window.platformGetTrialOfferPopup():null;
      if(!cfg)return;
      if(!forcePreview){
        if(!cfg.active||typeof session==='undefined'||!session||goldleafContext?.is_super_admin)return;
        const plan=String(goldleafContext?.plan||'').toLowerCase();
        const st=String(goldleafContext?.subscription_status||'').toLowerCase();
        const wm=typeof window.glShopHasFeature==='function'&&window.glShopHasFeature('trial_watermark')===true;
        if(plan!=='trial'&&plan!=='demo'&&st!=='trial'&&!wm)return;
        const d=new Date();
        const ivMin=Math.max(0,Number(cfg.intervalMinutes||0));if(ivMin>0){const lastAt=Number(localStorage.getItem('gl_trial_popup_last_at')||0);if(lastAt&&(Date.now()-lastAt)<ivMin*60000)return;localStorage.setItem('gl_trial_popup_last_at',String(Date.now()));}else{const dayKey='gl_trial_popup_seen_'+[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');if(localStorage.getItem(dayKey)==='1')return;localStorage.setItem(dayKey,'1');}if(document.getElementById('glTrialOfferModal'))return;
        // handled above
        // handled above
      }
      if(!cfg.title&&!cfg.message&&!cfg.imageData){
        if(forcePreview&&typeof say==='function')say('Add a headline, message or upload an image first to preview.');
        return;
      }
      document.getElementById('glTrialOfferModal')?.remove();
      const waDigits=String(cfg.whatsapp||'').replace(/\D/g,'');
      const shopName=String(goldleafContext?.shop_name||'Showroom');
      const subUrl=waDigits?('https://wa.me/'+(waDigits.length===10?'91'+waDigits:waDigits)+'?text='+encodeURIComponent('Hello Goldleaf Team, I would like to subscribe for '+shopName+'.')):'';
      const modal=document.createElement('div');
      modal.id='glTrialOfferModal';
      modal.className='retail-modal-backdrop';
      modal.setAttribute('role','dialog');
      modal.setAttribute('aria-modal','true');
      modal.style.cssText='z-index:10050;display:flex;align-items:center;justify-content:center;padding:14px';
      modal.innerHTML='<section class="retail-modal" style="max-width:440px;width:100%;padding:0;border-radius:16px;overflow:hidden;border:1.5px solid #d4af37;box-shadow:0 22px 60px rgba(0,0,0,.45)">'
        +'<div style="background:linear-gradient(135deg,#133726,#0a1f15);color:#fff;padding:12px 15px;display:flex;align-items:center;justify-content:space-between;gap:10px">'
        +'<b style="font-size:15px;color:#fde68a">✨ '+esc(cfg.title||'Special Goldleaf Plan Offer')+'</b>'
        +'<button type="button" aria-label="Close" onclick="document.getElementById(\'glTrialOfferModal\')?.remove()" style="background:transparent;border:0;color:#f3ead9;font-size:20px;line-height:1;min-height:28px;height:28px;width:28px;padding:0;cursor:pointer">✕</button>'
        +'</div>'
        +'<div style="padding:14px;background:var(--white,#fff);color:var(--ink,#172a21);display:grid;gap:11px">'
        +((cfg.packagePrice||cfg.discountText)?'<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">'+(cfg.packagePrice?'<span style="padding:4px 10px;border-radius:999px;background:#ecfdf5;border:1px solid #10b981;color:#065f46;font-weight:800;font-size:12.5px">💎 '+esc(cfg.packagePrice)+'</span>':'')+(cfg.discountText?'<span style="padding:4px 10px;border-radius:999px;background:#fef3c7;border:1px solid #f59e0b;color:#92400e;font-weight:800;font-size:12.5px">🏷️ '+esc(cfg.discountText)+'</span>':'')+'</div>':'')
        +(cfg.imageData?'<img src="'+esc(cfg.imageData)+'" alt="Goldleaf Offer" style="width:100%;max-height:280px;object-fit:contain;border-radius:10px;border:1px solid var(--line,#e2e8f0)">':'')
        +(cfg.message?'<p style="margin:0;font-size:13px;line-height:1.5">'+esc(cfg.message)+'</p>':'')
        +'<div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap">'
        +'<button type="button" onclick="document.getElementById(\'glTrialOfferModal\')?.remove()" style="min-height:38px;padding:0 14px">Close</button>'
        +'<button type="button" id="glTrialOfferSubscribeBtn" class="primary" style="min-height:38px;padding:0 16px;background:linear-gradient(135deg,#059669,#047857);border-color:#059669;color:#fff;font-weight:750">⚡ '+esc(cfg.ctaLabel||'Subscribe Now')+'</button>'
        +'</div></div></section>';
      modal.addEventListener('click',e=>{if(e.target===modal)modal.remove();});
      document.body.appendChild(modal);
      if(cfg.pushNotify!==false){const pTitle='✨ '+(cfg.title||'Special Goldleaf Offer'),pBody=[cfg.packagePrice,cfg.discountText,cfg.message].filter(Boolean).join(' · ')||'Upgrade your Goldleaf plan today!';try{if(typeof window.glNotifyDevice==='function')window.glNotifyDevice(pTitle,pBody);else if('Notification'in window&&Notification.permission==='granted')new Notification(pTitle,{body:pBody});else if('Notification'in window&&Notification.permission==='default')Notification.requestPermission().then(p=>{if(p==='granted')new Notification(pTitle,{body:pBody});}).catch(()=>{});}catch(_){}}
      document.getElementById('glTrialOfferSubscribeBtn')?.addEventListener('click',()=>{
        if(subUrl)window.open(subUrl,'_blank','noopener');
        else if(typeof say==='function')say('Subscription request noted — contact Super Admin to activate your paid plan.');
        modal.remove();
      });
    }catch(_){}
  };
  setTimeout(()=>window.glMaybeShowDailyTrialOfferPopup?.(false),3200);
  if(!window.__glTrialOfferTimer){window.__glTrialOfferTimer=setInterval(()=>window.glMaybeShowDailyTrialOfferPopup?.(false),60000);}
})();

// ===== Pull-to-refresh (phone / tablet / APK): smooth rotatable SVG icon + crisp Web Audio sound =====
(function () {
  if (window.__glPtr || !(('ontouchstart' in window) || (navigator.maxTouchPoints || 0) > 0)) return;
  window.__glPtr = true;
  if (!document.getElementById('glPtrSpinCss')) {
    const st = document.createElement('style');
    st.id = 'glPtrSpinCss';
    st.textContent = '@keyframes glPtrSpin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}#glPtrInd svg.is-spinning{animation:glPtrSpin .6s cubic-bezier(.4,0,.2,1) infinite}';
    document.head.appendChild(st);
  }
  let startY = 0, pull = 0, active = false, ind = null, armedSoundPlayed = false;
  const THRESHOLD = 100;
  const playPtrTone = (kind) => {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = window.__glPtrAudioCtx || (window.__glPtrAudioCtx = new AC());
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const now = ctx.currentTime;
      const playNote = (freq, startOff, dur, vol) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + startOff);
        gain.gain.setValueAtTime(0.001, now + startOff);
        gain.gain.exponentialRampToValueAtTime(vol, now + startOff + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + startOff + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + startOff);
        osc.stop(now + startOff + dur + 0.02);
      };
      if (kind === 'arm') {
        playNote(620, 0, 0.055, 0.07);
        try { navigator.vibrate && navigator.vibrate(14); } catch (_) {}
      } else {
        playNote(660, 0, 0.09, 0.09);
        playNote(920, 0.075, 0.13, 0.09);
        try { navigator.vibrate && navigator.vibrate([12, 30, 18]); } catch (_) {}
      }
    } catch (_) {}
  };
  const mk = () => {
    if (ind && ind.isConnected) return ind;
    ind = document.createElement('div');
    ind.id = 'glPtrInd';
    ind.style.cssText = 'position:fixed;top:0;left:50%;transform:translate(-50%,-60px) scale(.85);z-index:2147482900;width:44px;height:44px;border-radius:50%;background:linear-gradient(135deg,#0f4c32 0%,#14532d 100%);color:#f7e29c;border:1.5px solid #d4af37;display:grid;place-items:center;box-shadow:0 8px 24px rgba(15,76,50,.35),0 0 0 3px rgba(212,175,55,.18);pointer-events:none;opacity:0;will-change:transform,opacity;transition:background .16s ease,box-shadow .16s ease';
    ind.innerHTML = '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="will-change:transform;transition:transform 40ms linear" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>';
    document.body.appendChild(ind);
    return ind;
  };
  const atTop = (t) => {
    let el = t;
    while (el && el !== document.body && el !== document.documentElement) { if (el.scrollTop > 0) return false; el = el.parentElement; }
    return (window.scrollY || document.documentElement.scrollTop || 0) <= 0;
  };
  const blocked = (t) => !!(document.querySelector('.retail-modal-backdrop:not(.hidden),.platform-dialog-backdrop,#glPinLockOverlay,#glScreenLimitModal,#glTrialEndedModal,#pdfDocumentPreview,#glTagDesignerModal')
    || (t && t.closest && t.closest('input,textarea,select,canvas,#pdfPrintArea,.gl-no-ptr')));
  document.addEventListener('touchstart', (e) => {
    active = false; pull = 0; armedSoundPlayed = false;
    if (e.touches.length !== 1 || blocked(e.target)) return;
    active = atTop(e.target);
    startY = e.touches[0].clientY;
  }, { passive: true });
  document.addEventListener('touchmove', (e) => {
    if (!active) return;
    pull = e.touches[0].clientY - startY;
    if (pull <= 8) { if (ind) ind.style.opacity = '0'; return; }
    const i = mk();
    const svg = i.querySelector('svg');
    const ratio = Math.min(1, pull / THRESHOLD);
    const y = Math.min(pull * 0.55, 82) - 48;
    const sc = (0.85 + ratio * 0.22).toFixed(2);
    i.style.transition = 'background .16s ease,box-shadow .16s ease';
    i.style.opacity = String(ratio);
    i.style.transform = 'translate(-50%,' + y + 'px) scale(' + sc + ')';
    if (svg) {
      svg.classList.remove('is-spinning');
      svg.style.transform = 'rotate(' + Math.round(pull * 3.2) + 'deg)';
    }
    const ready = pull >= THRESHOLD;
    i.style.background = ready ? 'linear-gradient(135deg,#15803d,#16a34a)' : 'linear-gradient(135deg,#0f4c32,#14532d)';
    if (ready && !armedSoundPlayed) { armedSoundPlayed = true; playPtrTone('arm'); }
    else if (!ready) { armedSoundPlayed = false; }
  }, { passive: true });
  const resetInd = () => {
    active = false; pull = 0; armedSoundPlayed = false;
    if (ind) {
      const svg = ind.querySelector('svg');
      if (svg) svg.classList.remove('is-spinning');
      ind.style.transition = 'opacity .18s ease, transform .2s ease';
      ind.style.opacity = '0';
      ind.style.transform = 'translate(-50%,-60px) scale(.85)';
    }
  };
  document.addEventListener('touchcancel', resetInd, { passive: true });
  document.addEventListener('touchend', () => {
    if (!active) return;
    const done = pull >= THRESHOLD;
    active = false;
    if (!done) { resetInd(); return; }
    if (document.querySelector('form[data-entry-dirty="1"]')) {
      resetInd();
      try { window.say && say('Finish or save the entry first, then pull to refresh.'); } catch (_) {}
      return;
    }
    playPtrTone('refresh');
    if (ind) {
      ind.style.transition = 'transform .22s cubic-bezier(.22,1,.36,1)';
      ind.style.transform = 'translate(-50%,26px) scale(1.05)';
      const svg = ind.querySelector('svg');
      if (svg) { svg.style.transform = ''; svg.classList.add('is-spinning'); }
    }
    setTimeout(() => { try { location.reload(); } catch (_) {} }, 240);
    setTimeout(resetInd, 1600);
  }, { passive: true });
})();

/* Floating Flyout Card Controller (Type 2 Navigation Dropdown across platform) */
(function () {
  let activeFlyout = null;
  function closeFlyout(silent) {
    const bd = document.getElementById('glNavFlyoutBackdrop');
    const card = document.getElementById('glNavFlyout');
    if (bd) bd.remove();
    if (card) card.remove();
    const prev = activeFlyout;
    activeFlyout = null;
    if (prev?.anchorEl && prev.anchorEl.isConnected) {
      prev.anchorEl.setAttribute('aria-expanded', 'false');
      const sm = prev.anchorEl.querySelector('.erp-nav-label small');
      if (sm) sm.textContent = '▸';
    }
    if (!silent && typeof prev?.onClose === 'function') {
      try { prev.onClose(); } catch (_) {}
    }
  }
  window.glCloseNavFlyout = closeFlyout;
  window.glIsNavFlyoutOpen = function (id) {
    return !!(activeFlyout && activeFlyout.id === id && document.getElementById('glNavFlyout'));
  };
  window.glOpenNavFlyout = function (opts) {
    const { id, anchorEl, title, html, wide, onClose } = opts || {};
    closeFlyout(true);
    if (!anchorEl || !document.body) return;
    const isMob = window.innerWidth <= 760;
    let bd = null;
    if (isMob) {
      bd = document.createElement('div');
      bd.id = 'glNavFlyoutBackdrop';
      bd.onclick = () => closeFlyout(false);
    }
    const card = document.createElement('div');
    card.id = 'glNavFlyout';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-label', String(title || 'Submenu'));
    if (wide) card.classList.add('gl-flyout-wide');
    card.innerHTML = '<div class="gl-flyout-head"><div class="gl-flyout-title">'
      + String(title || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      + '</div><button type="button" class="gl-flyout-close" aria-label="Close">×</button></div>'
      + '<div class="gl-flyout-body">' + (html || '') + '</div>';
    if (bd) document.body.append(bd, card); else document.body.append(card);
    card.querySelector('.gl-flyout-close')?.addEventListener('click', () => closeFlyout(false));
    card.querySelector('.gl-flyout-body')?.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      setTimeout(() => {
        closeFlyout(false);
        document.body.classList.remove('erp-mobile-nav-open');
      }, 0);
    });
    const positionCard = () => {
      if (window.innerWidth <= 760) {
        card.style.left = '';
        card.style.top = '';
        return;
      }
      const r = anchorEl.getBoundingClientRect();
      const side = anchorEl.closest('.side');
      const sr = side ? side.getBoundingClientRect() : r;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const left = Math.min(Math.max(12, sr.right + 10), vw - card.offsetWidth - 12);
      const top = Math.min(Math.max(12, r.top - 8), Math.max(12, vh - card.offsetHeight - 12));
      card.style.left = left + 'px';
      card.style.top = top + 'px';
    };
    positionCard();
    activeFlyout = { id, anchorEl, onClose };
    anchorEl.setAttribute('aria-expanded', 'true');
    const sm = anchorEl.querySelector('.erp-nav-label small');
    if (sm) sm.textContent = '▾';
    if (typeof window.glTranslateApp === 'function') window.glTranslateApp();
    requestAnimationFrame(positionCard);
  };
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && activeFlyout) closeFlyout(false);
  });
  document.addEventListener('pointerdown', (e) => {
    if (!activeFlyout) return;
    const card = document.getElementById('glNavFlyout');
    if (card && card.contains(e.target)) return;
    if (e.target.closest?.('#nav')) return;
    closeFlyout(false);
  });
  window.addEventListener('resize', () => {
    if (activeFlyout && !document.getElementById('glNavFlyout')) activeFlyout = null;
  });
})();