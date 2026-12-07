// Separate platform controls from each shop's jewellery workspace.
let platformPage = (new URLSearchParams(location.search).get('admin') === '1' || /super-admin\.html$/i.test(location.pathname)) ? 'Dashboard' : '';
let platformError = '', platformLoadedUser = '', platformInvites = [], platformPlans = [];
const platformBaseRender = window.render, platformBaseGo = window.go;
const platformBaseSettings = window.settingsView, platformBaseHeader = window.header;
const platformBaseSetMode = window.setWorkspaceMode;
const platformPreviousHistory=window.updateHistoryView;
window.updateHistoryView=function(){return platformPreviousHistory().replace('<h2>Update history</h2>','<h2>Update history</h2><article class="release-note"><h3>v2.4.1 · 6 Nov 2026 · Current</h3><ul><li>Added reset protection so erased shop entries cannot return from an older device.</li></ul></article>').replace('<section class="panel"><h2>Update history</h2>','<section class="panel"><h2>Update history</h2><article class="release-note"><h3>v2.4.0 · 6 Nov 2026</h3><ul><li>Separate Super Admin dashboard with signup, paid-shop and subscription controls.</li><li>Approve Retail, Wholesale or both; create shop invitations; edit subscription plans and shared rates.</li><li>Workspace permissions are checked in the cloud. Local records stay with their shop.</li></ul></article>').replace('v2.3.0 · 6 Nov 2026 · Current','v2.3.0 · 6 Nov 2026').replace('v2.0.9 · 6 Nov 2026 · Current','v2.0.9 · 6 Nov 2026').replace('Goldleaf v2.3.0','Goldleaf v2.4.0');};
const platformDate = value => value ? new Date(value).toLocaleDateString('en-IN') : '—';
const platformDateTime = value => {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-IN') + ', ' + d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
};
function platformShopExpiryState(s) {
  const ms = s?.expires_at ? Date.parse(s.expires_at) : 0;
  const isExpired = !ms || ms <= Date.now();
  const statusActive = ['active', 'trial'].includes(s?.subscription_status);
  const hasWorkspace = !!(s?.retail_enabled || s?.wholesale_enabled);
  return { ms, isExpired, statusActive, hasWorkspace, canEnter: statusActive && !isExpired && hasWorkspace };
}
const platformShopLoanEnabled = shop => !!(shop && (platformLoanEntitlements.has(shop.id) ? platformLoanEntitlements.get(shop.id) : shop.jewel_loan_enabled));
const platformShopThemeStudioEnabled = shop => !!(shop?.id && typeof platformGetModulePrefs === 'function' && platformGetModulePrefs(shop.id).modules.theme_studio === true);
window.platformShopThemeStudioEnabled = platformShopThemeStudioEnabled;
const platformShopFormatDesignerEnabled = shop => !!(shop?.id && typeof platformGetModulePrefs === 'function' && platformGetModulePrefs(shop.id).modules.format_designer === true);
window.platformShopFormatDesignerEnabled = platformShopFormatDesignerEnabled;
const platformModules = shop => [shop.retail_enabled && 'Retail', shop.wholesale_enabled && 'Wholesale', platformShopLoanEnabled(shop) && 'Jewel Loan', platformShopThemeStudioEnabled(shop) && 'Fonts & Theme', platformShopFormatDesignerEnabled(shop) && 'Format Designer'].filter(Boolean).join(' + ') || 'Awaiting approval';
const platformIsDemo = () => session?.user?.id === 'demo-shop-1' && session.access_token === 'demo';
const platformLink = () => location.origin + location.pathname;
const platformInput = (label, name, type = 'text', value = '', extra = '') => `<div class="field"><label>${label}<input name="${name}" type="${type}" value="${esc(value)}" ${extra}></label></div>`;
function platformNav(active) {
  const items = ['Dashboard', 'Shops & access', 'Create shop', 'Users & seats', 'Roles & permissions', 'Payments', 'Subscription plans', 'Shared rates', 'Announcements', 'Audit & security', 'Platform reports'];
  const icons = ['⌂','♙','＋','♟','⚷','₹','◷','◈','🔔','⛨','▥'];
  document.getElementById('nav').innerHTML = items.map((label, index) => `<button class="${active === label ? 'active' : ''}" onclick="platformOpen('${label}')"><span class="nav-icon">${icons[index]}</span><span>${label}</span></button>`).join('') + '<button type="button" onclick="window.open(\'./sri-renuga-management.html?_prewarm=1\',\'_blank\',\'noopener\')"><span class="nav-icon">◇</span><span>Customer App Access</span></button><button onclick="platformSignOut()">↪ Sign out</button><button class="more-button" onclick="toggleMore()" aria-expanded="false"><span class="nav-icon">•••</span><span>More</span></button><div id="moreMenu" class="more-menu"><button onclick="platformOpen(\'Roles & permissions\')">Roles &amp; permissions</button><button onclick="platformOpen(\'Shared rates\')">Shared rates</button><button onclick="platformOpen(\'Announcements\')">Announcements</button><button onclick="platformOpen(\'Audit & security\')">Audit &amp; security</button><button onclick="platformOpen(\'Platform reports\')">Platform reports</button><button onclick="platformSignOut()">Sign out</button></div>';
}
window.platformOpen = function(target = 'Dashboard') { platformPage = target; window.history.replaceState(null, '', platformLink() + '?admin=1'); render(); };
window.platformWorkspace = function() { platformPage = ''; window.history.replaceState(null, '', platformLink()); page = 'Dashboard'; render(); };
window.glResetTenantRuntimeState = function() {
  try { window.teardownGoldleafRealtimeSync?.(); } catch (_) {}
  try { window.glVoiceCall?.disconnect?.(); } catch (_) {}
  try { _glKnownRecordIds.clear(); } catch (_) {}
  try { v2LastCloudUpdatedAt = ''; } catch (_) {}
  try { window.glLastContextSyncAt = 0; } catch (_) {}
  try { window.__glDirectLedgerSelectDenied = false; } catch (_) {}
  try {
    window._glBillDesignerDraft = null;
    window._glTagDesignerDraft = null;
    window._glTagDesignerStock = null;
    window._glTagDesignerSample = null;
    window._glLastDetectedPrinters = [];
    window._glPrinterChannelFilter = null;
    window._glLastHelperBannerHtml = '';
    window._glLastHelperMetaText = '';
    window._glPrinterToastMsg = '';
    window.glActiveBranchId = '__ALL__';
    window.__glEstDraftDocNos = {};
    if (Array.isArray(window.rcQuoteTabs)) {
      window.rcQuoteTabs = [{ id: 'qt-1', label: 'Customer 1', draft: null, editId: null, items: null, ogItems: [] }];
      window.rcQuoteActiveTabId = 'qt-1';
    }
    if (typeof window.rcSetEstRuntime === 'function') {
      window.rcSetEstRuntime({ editId: '', itemsCache: null, ogItems: [], ogEditId: '', ogLocked: false, syncedId: null });
    }
    document.getElementById('glCustomPrintFormatCss')?.remove();
    document.getElementById('rcQuickSlipBackdrop')?.remove();
    document.getElementById('pdfDocumentPreview')?.remove();
    document.getElementById('glTagDesignerModal')?.remove();
  } catch (_) {}
  try {
    sessionStorage.removeItem('goldleaf-active-branch');
    sessionStorage.removeItem('gl_est_split_pct');
    localStorage.removeItem('goldleaf-pending-order-bill');
  } catch (_) {}
};
window.platformSignOut = async function() {
  if (platformIsDemo()) {
    localStorage.removeItem('goldleaf_demo_active');
    window.glResetTenantRuntimeState();
    session = null;
    goldleafContext = null;
    platformLoadedUser = '';
    platformPage = '';
    db = init();
    ensureExtendedData();
    window.history.replaceState(null, '', platformLink());
    render();
    return;
  }
  try {
    if (typeof window.glReleaseScreenSlot === 'function') await window.glReleaseScreenSlot();
    try { window.GoldleafNotifications?.clearSessionForAlerts?.(); } catch (_) {}
    const result = await client.auth.signOut();
    if (result.error) throw result.error;
    window.glResetTenantRuntimeState();
    window.glScreenState = { checked: false, allowed: true, activeCount: 0, maxScreens: 1, screens: [], screenId: '' };
    session = null; goldleafContext = null; platformLoadedUser = ''; platformLedgerShop = ''; platformPage = 'Dashboard'; platformError = '';
    localStorage.removeItem(dbkey); localStorage.removeItem(V2_CLOUD_PENDING_KEY); localStorage.removeItem('goldleaf-ctx-v2'); db = init(); ensureExtendedData(); render();
  } catch (error) { say('Could not sign out. '+error.message); }
};
function platformQuickSignOut(){return session?'<button type="button" class="platform-sign-out" onclick="platformSignOut()" aria-label="Sign out">↪ Sign out</button>':'';}
window.platformRefresh = async function(announce = false) {
  if (!session || !client) return;
  if (announce) { try { window.dispatchEvent(new CustomEvent('gl:manual-sync-start')); } catch {} }
  try {
  let waited = 0;
  while (v2CloudBusy && waited < 25) {
    await new Promise(r => setTimeout(r, 100));
    waited++;
  }
  await window.pullCloud();
  render();
  if (announce && !goldleafContext?.is_super_admin) {
    if (goldleafContext?.has_access && (goldleafContext.retail_enabled || goldleafContext.wholesale_enabled)) say('Workspace access active.');
    else if (goldleafContext && !goldleafContext.has_access) say('Subscription expired (' + platformDateTime(goldleafContext.expires_at) + '). Ask Super Admin to extend validity.');
    else say('Access status refreshed.');
  }
  } finally {
    if (announce) { try { window.dispatchEvent(new CustomEvent('gl:manual-sync-end')); } catch {} }
  }
};

function platformTop(title, subtitle) {
  document.body.classList.remove('compact-customer-sale');document.documentElement.classList.remove('compact-customer-sale');
  return (() => { const signup = new URLSearchParams(location.search).has('signup') || !!window.goldleafShopInvite; const adminEntry = new URLSearchParams(location.search).has('admin'); const eyebrow = signup ? 'GOLDLEAF · SHOP REGISTRATION' : adminEntry ? 'GOLDLEAF · SUPER ADMIN' : 'GOLDLEAF · JEWELLERY ERP'; return `<header class="top"><div><div class="eyebrow">${eyebrow}</div><h1>${title}</h1><div class="muted">${subtitle}</div></div><div class="header-actions">${platformQuickSignOut()}<button onclick="toggleTheme()">${appTheme === 'dark' ? '☀ Light' : '☾ Dark'}</button><button onclick="platformRefresh(true)">Refresh</button></div></header>`; })();
}
function platformPlanOptions(current = 'trial') {
  return ['trial','demo','monthly','yearly'].map(plan => `<option value="${plan}" ${plan === current ? 'selected' : ''}>${plan === 'trial' ? 'Free trial · 7 days' : plan === 'demo' ? 'Demo · 7 days' : plan === 'monthly' ? 'Monthly · 1 month' : 'Yearly · 1 year'}</option>`).join('');
}
function platformExtendSelectHtml(shop, isExpired) {
  const defaultPlan = isExpired ? (['trial','demo','monthly','yearly'].includes(shop?.plan) ? shop.plan : 'trial') : '';
  return `<div class="field"><label>Validity / extend plan<select name="extend_plan">`
    + `<option value="" ${!defaultPlan ? 'selected' : ''}>${isExpired ? 'Keep expired (stays blocked)' : 'Keep current expiry (' + platformDateTime(shop?.expires_at) + ')'}</option>`
    + `<option value="trial" ${defaultPlan === 'trial' ? 'selected' : ''}>Extend +7 days (Free trial)</option>`
    + `<option value="demo" ${defaultPlan === 'demo' ? 'selected' : ''}>Extend +7 days (Demo)</option>`
    + `<option value="monthly" ${defaultPlan === 'monthly' ? 'selected' : ''}>Extend +1 month (Monthly)</option>`
    + `<option value="yearly" ${defaultPlan === 'yearly' ? 'selected' : ''}>Extend +1 year (Yearly)</option>`
    + `</select></label></div>`;
}
const platformLoanEntitlements=new Map();
const platformCustomerAppShop='00fa7910-a1f9-4dbc-84a5-181e73d4a821';
let platformCustomerAppEnabled=null;
let platformCustomerAppSaving=false;
window.platformSetCustomerAppAccess=async function(input){
  const enabled=input.checked;
  if(!client||!goldleafContext?.is_super_admin||input.dataset.shopId!==platformCustomerAppShop||platformCustomerAppSaving){
    input.checked=platformCustomerAppEnabled===true;return;
  }
  input.disabled=true;
  platformCustomerAppSaving=true;
  try{
    const {data,error}=await client.rpc('goldleaf_sri_renuga_portal_access',{p_enabled:enabled});
    if(error||data?.enabled!==enabled)throw error||new Error('Customer app setting was not confirmed.');
    platformCustomerAppEnabled=data.enabled;
    say('Customer app access '+(enabled?'enabled':'disabled')+'.');
  }catch(error){
    say(error.message||'Could not save customer app access.');
  }finally{
    platformCustomerAppSaving=false;
    input.checked=platformCustomerAppEnabled===true;
    input.disabled=platformCustomerAppEnabled===null;
    const current=document.querySelector('input[name="customer_app"]');
    if(current&&current!==input){current.checked=input.checked;current.disabled=input.disabled;}
  }
};
window.platformSaveLoanEntitlement=async function(shopId,enabled){
  const flag=!!enabled;
  const rpcRes=await client.rpc('goldleaf_admin_set_loan_access',{p_shop_id:shopId,p_enabled:flag});
  if(!rpcRes.error)return null;
  const tblRes=await client.from('goldleaf_jewel_loan_access').upsert({shop_id:shopId,enabled:flag},{onConflict:'shop_id'});
  return tblRes.error||null;
};
window.platformSetLoanAccess=async function(input){
  const shopId=input.dataset.shopId,enabled=input.checked;
  if(!client||!goldleafContext?.is_super_admin||!shopId){input.checked=!enabled;return;}
  input.disabled=true;
  try{
    const error=await window.platformSaveLoanEntitlement(shopId,enabled);
    if(error)throw error;
    platformLoanEntitlements.set(shopId,enabled);
    const shop=goldleafAdminShops.find(s=>s.id===shopId);
    if(shop)shop.jewel_loan_enabled=enabled;
    say('Jewel Loan & Auction access '+(enabled?'enabled':'disabled')+'.');
  }catch(error){
    input.checked=!enabled;
    say(error.message||'Could not save loan access.');
  }finally{
    input.disabled=false;
  }
};
const PLATFORM_MODULE_LIST = [
  ['app_updates', 'Software Updates', 'Allow this shop to receive ERP version updates', true],
  ['screen_protection', 'Screen Protection', 'Block screenshots, recording & DevTools for this shop (default ON)', true],
  ['lock_sales_delete', 'Lock Sales Delete', 'Prevent shop users from deleting saved sales bills', false],
  ['trial_watermark', 'Trial Watermark', 'Show Free Trial watermark overlay (Super Admin manual toggle)', false],
  ['multi_branch', 'Multi-Branch Access', 'Branch switcher, separate branch data, HO overview & transfers', false],
  ['theme_studio', 'Fonts, Sizes & Colours', 'Allow Shop Admin to customize fonts, sizes & colours', false],
  ['format_designer', 'Print & Label Format Designer', 'Allow Shop Admin to customize Barcode/Tag & A4/A5/POS Bill formats', false],
  ['sales_billing', 'Sales Billing & Returns', 'Retail bills, receipts & sales returns', true],
  ['estimation', 'Estimation / Quotation', 'Quick slips, quotation history & conversion', true],
  ['purchases_suppliers', 'Purchase & Suppliers', 'Retail purchase, old gold & supplier ledgers', true],
  ['products', 'Products & Cost Structure', 'Product masters, groups & 22-col cost slabs', true],
  ['stock_tagging', 'Stock, Lot Entry & Tagging', 'Lot entry, QR tagging & stock vouchers', true],
  ['chit', 'Chit & Savings Plans', 'Chit groups, passbooks, receipts & maturity', true],
  ['orders_repairs', 'Order Tracking & Repairs', 'Custom orders, job work & repair tickets', true],
  ['crm_vouchers', 'CRM, Visitors & Vouchers', 'Visitors, leads, follow-ups & gift vouchers', true],
  ['accounts', 'Accounts, Ledgers & Books', 'Ledgers, journal/contra/expenses & DayBook', true],
  ['reports_gst', 'Reports & GST (129+)', 'Trade reports, DayBook & GSTR-1 / 3B', true],
  ['rfid_verification', 'RFID & Stock Verification', 'Barcode/RFID stock audit & variance', true],
  ['gift_items', 'Gift Items & Tagging', 'Promotional gifts purchase & tag stock', true],
  ['announcements', 'Announcements Bell', 'Header broadcast notification bell', true],
  ['backup_drive', 'Local & Google Drive Backup', 'JSON backup, restore & Drive export', true],
  ['whatsapp_print', 'WhatsApp & Thermal Print', 'WhatsApp bill share & thermal receipts', true]
];
window.PLATFORM_MODULE_LIST = PLATFORM_MODULE_LIST;
const PLATFORM_DEFAULT_MODULES = Object.fromEntries(PLATFORM_MODULE_LIST.map(([k, , , def]) => [k, def !== false]));
const PLATFORM_DEFAULT_MB_CFG = {
  branchLimit: 2,
  usersPerBranch: 2,
  isolationMode: 'strict',
  hoDashboard: true,
  hoSwitch: true,
  branchTransfer: true,
  separateNumbering: true,
  branchUserLock: true
};
const PLATFORM_ROLE_MODULES = ['Sales','Estimation','Purchase','Products','Stock & Tagging','Branch Transfer','Chit','Suppliers','Accounts','Reports','Branch Dashboard','CRM','Orders & Repairs','Jewel Loan','Settings'];
const PLATFORM_ROLE_ACTIONS = ['Create','Edit','Delete','Export CSV','Print','Back-Dated Entry','Edit Access For 5 Mins','Edit Access With OTP Approval','UnMask Customer/Supplier PII'];
let platformShopSearch = '', platformShopFilter = 'All', platformRoleEditId = '', platformAuditSearch = '';

function platformCsvExport(filename, headers, rows) {
  const q = v => '"' + String(v ?? '').replaceAll('"', '""') + '"';
  const csv = [headers, ...rows].map(r => r.map(q).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function platformGetModulePrefs(shopId) {
  const baseMods = Object.assign({}, PLATFORM_DEFAULT_MODULES);
  const baseMb = Object.assign({}, PLATFORM_DEFAULT_MB_CFG);
  try {
    const all = JSON.parse(localStorage.getItem('goldleaf_admin_shop_modules') || '{}');
    const rec = all[shopId];
    if (rec && typeof rec === 'object') {
      const mergedMods = Object.assign({}, baseMods, rec.modules || {});
      // Multi-branch, Theme Studio, Format Designer, Lock Sales Delete & Trial Watermark are strictly opt-in
      mergedMods.multi_branch = rec.modules?.multi_branch === true;
      mergedMods.theme_studio = rec.modules?.theme_studio === true;
      mergedMods.format_designer = rec.modules?.format_designer === true;
      mergedMods.lock_sales_delete = rec.modules?.lock_sales_delete === true;
      mergedMods.trial_watermark = rec.modules?.trial_watermark === true;
      // Software Updates & Screen Protection default ON unless explicitly disabled
      mergedMods.app_updates = rec.modules?.app_updates !== false;
      mergedMods.screen_protection = rec.modules?.screen_protection !== false;
      const mergedMb = Object.assign({}, baseMb, rec.multiBranch || {}, {
        branchLimit: Math.max(1, Number(rec.branchLimit ?? rec.multiBranch?.branchLimit) || (mergedMods.multi_branch ? 2 : 1))
      });
      return { branchLimit: mergedMb.branchLimit, modules: mergedMods, multiBranch: mergedMb };
    }
  } catch {}
  return { branchLimit: 1, modules: baseMods, multiBranch: Object.assign({}, baseMb, { branchLimit: 1 }) };
}
window.platformGetModulePrefs = platformGetModulePrefs;
function platformSaveModulePrefs(shopId, branchLimit, modules, multiBranch) {
  try {
    const all = JSON.parse(localStorage.getItem('goldleaf_admin_shop_modules') || '{}');
    const mergedMods = Object.assign({}, PLATFORM_DEFAULT_MODULES, modules || {});
    mergedMods.multi_branch = mergedMods.multi_branch === true;
    mergedMods.theme_studio = mergedMods.theme_studio === true;
    mergedMods.format_designer = mergedMods.format_designer === true;
    mergedMods.lock_sales_delete = mergedMods.lock_sales_delete === true;
    mergedMods.trial_watermark = mergedMods.trial_watermark === true;
    mergedMods.app_updates = mergedMods.app_updates !== false;
    mergedMods.screen_protection = mergedMods.screen_protection !== false;
    const lim = Math.max(mergedMods.multi_branch ? 2 : 1, Number(branchLimit) || (mergedMods.multi_branch ? 2 : 1));
    const mb = Object.assign({}, PLATFORM_DEFAULT_MB_CFG, multiBranch || {}, { branchLimit: lim });
    all[shopId] = { branchLimit: lim, modules: mergedMods, multiBranch: mb, updatedAt: new Date().toISOString() };
    localStorage.setItem('goldleaf_admin_shop_modules', JSON.stringify(all));
    if (typeof goldleafContext !== 'undefined' && goldleafContext && goldleafContext.shop_id === shopId) {
      goldleafContext.shop_modules = mergedMods;
      goldleafContext.multi_branch_enabled = mergedMods.multi_branch;
      goldleafContext.branch_limit = lim;
      goldleafContext.multi_branch_config = mb;
    }
  } catch {}
}
window.platformSaveModulePrefs = platformSaveModulePrefs;
function platformGetPlatformSecurityMeta() {
  try {
    const localAll = JSON.parse(localStorage.getItem('goldleaf_admin_shop_modules') || '{}');
    const sharedRec = (typeof db === 'object' && db?.sharedRates?._shopModulePrefs?.__platformSecurity) || null;
    const localRec = localAll.__platformSecurity || null;
    const r = (Date.parse(sharedRec?.updatedAt || '') || 0) > (Date.parse(localRec?.updatedAt || '') || 0) ? sharedRec : (localRec || sharedRec);
    return { highAlert: !!(r && r.highAlert === true), superAdmin: r ? (r.superAdmin !== false) : true, updatedAt: r?.updatedAt || '' };
  } catch {}
  return { highAlert: false, superAdmin: true, updatedAt: '' };
}
window.platformGetPlatformSecurityMeta = platformGetPlatformSecurityMeta;
function platformSavePlatformSecurityMeta(patch) {
  try {
    const all = JSON.parse(localStorage.getItem('goldleaf_admin_shop_modules') || '{}');
    const cur = platformGetPlatformSecurityMeta();
    all.__platformSecurity = {
      highAlert: patch && 'highAlert' in patch ? !!patch.highAlert : !!cur.highAlert,
      superAdmin: patch && 'superAdmin' in patch ? !!patch.superAdmin : cur.superAdmin !== false,
      updatedAt: new Date().toISOString()
    };
    localStorage.setItem('goldleaf_admin_shop_modules', JSON.stringify(all));
    return all.__platformSecurity;
  } catch {}
  return { highAlert: false, superAdmin: true, updatedAt: new Date().toISOString() };
}
window.platformGetTrialOfferPopup = function() {
  try {
    const localAll = JSON.parse(localStorage.getItem('goldleaf_admin_shop_modules') || '{}');
    const sharedRec = (typeof db === 'object' && db?.sharedRates?._shopModulePrefs?.__trialOfferPopup) || null;
    const localRec = localAll.__trialOfferPopup || null;
    const r = (Date.parse(sharedRec?.updatedAt || '') || 0) > (Date.parse(localRec?.updatedAt || '') || 0) ? sharedRec : (localRec || sharedRec);
    if (r && typeof r === 'object') {
      return {
        active: !!r.active,
        title: String(r.title || ''),
        message: String(r.message || ''),
        imageData: String(r.imageData || ''),
        ctaLabel: String(r.ctaLabel || 'Subscribe Now'),
        whatsapp: String(r.whatsapp || ''),
        updatedAt: r.updatedAt || ''
      };
    }
  } catch {}
  return { active: false, title: '', message: '', imageData: '', ctaLabel: 'Subscribe Now', whatsapp: '', updatedAt: '' };
};
function platformSaveTrialOfferPopupMeta(cfg) {
  try {
    const all = JSON.parse(localStorage.getItem('goldleaf_admin_shop_modules') || '{}');
    all.__trialOfferPopup = Object.assign({}, cfg, { updatedAt: new Date().toISOString() });
    localStorage.setItem('goldleaf_admin_shop_modules', JSON.stringify(all));
    return all.__trialOfferPopup;
  } catch {}
  return cfg;
}
window.platformIngestCloudModulePrefs = function(cloudMap) {
  let changed = false;
  try {
    if (cloudMap && typeof cloudMap === 'object') {
      const localAll = JSON.parse(localStorage.getItem('goldleaf_admin_shop_modules') || '{}');
      for (const [sid, cRec] of Object.entries(cloudMap)) {
        if (!sid || !cRec || typeof cRec !== 'object') continue;
        const lRec = localAll[sid];
        const cTs = Date.parse(cRec.updatedAt || '') || 0;
        const lTs = Date.parse(lRec?.updatedAt || '') || 0;
        if (!lRec || cTs > lTs || (cTs === lTs && JSON.stringify(cRec) !== JSON.stringify(lRec))) {
          localAll[sid] = cRec;
          changed = true;
        }
      }
      if (changed) localStorage.setItem('goldleaf_admin_shop_modules', JSON.stringify(localAll));
    }
    if (typeof goldleafContext !== 'undefined' && goldleafContext?.shop_id) {
      const prefs = platformGetModulePrefs(goldleafContext.shop_id);
      goldleafContext.shop_modules = prefs.modules;
      goldleafContext.multi_branch_enabled = prefs.modules.multi_branch === true;
      goldleafContext.branch_limit = prefs.branchLimit;
      goldleafContext.multi_branch_config = prefs.multiBranch;
    }
  } catch {}
  return changed;
};
window.platformSyncModulePrefsToCloud = async function() {
  if (!client || !goldleafContext?.is_super_admin || platformIsDemo()) return null;
  try {
    const localAll = JSON.parse(localStorage.getItem('goldleaf_admin_shop_modules') || '{}');
    let baseShared = Object.assign({}, (typeof db === 'object' && db?.sharedRates) ? db.sharedRates : {});
    try {
      const latest = await client.rpc('goldleaf_get_shared_rates');
      if (!latest?.error && latest?.data && typeof latest.data === 'object') {
        baseShared = Object.assign({}, baseShared, latest.data);
      }
    } catch {}
    const mergedMap = Object.assign({}, (baseShared._shopModulePrefs && typeof baseShared._shopModulePrefs === 'object') ? baseShared._shopModulePrefs : {});
    for (const [sid, lRec] of Object.entries(localAll)) {
      if (!sid || !lRec || typeof lRec !== 'object') continue;
      const cRec = mergedMap[sid];
      const lTs = Date.parse(lRec.updatedAt || '') || 0;
      const cTs = Date.parse(cRec?.updatedAt || '') || 0;
      if (!cRec || lTs >= cTs) mergedMap[sid] = lRec;
    }
    const nextShared = Object.assign({}, baseShared, { _shopModulePrefs: mergedMap });
    const { error } = await client.rpc('goldleaf_admin_set_shared_rates', { p_rates: nextShared });
    if (error) return error;
    if (typeof db === 'object' && db) db.sharedRates = nextShared;
    try { localStorage.setItem('goldleaf-cached-public-rates', JSON.stringify(nextShared)); } catch {}
    try {
      window._glGlobalEntChannel?.send?.({ type: 'broadcast', event: 'entitlements_updated', payload: { at: Date.now() } });
    } catch {}
    return null;
  } catch (err) {
    return err;
  }
};
window.setupGlobalEntitlementsRealtime = function() {
  if (!client || window._glGlobalEntChannel) return;
  try {
    window._glGlobalEntChannel = client.channel('public:goldleaf_global_entitlements', { config: { broadcast: { self: false } } })
      .on('broadcast', { event: 'entitlements_updated' }, () => {
        if (session) window.v2CheckCloudForChanges?.(true);
        setTimeout(() => {
          window.glApplyEffectiveScreenProtectionNow?.();
          window.glRefreshScreenProtectionControl?.();
          window.erpSyncUpdatePill?.();
          window.glApplyTrialWatermark?.();
          if (typeof window.glIsShopUpdatesEnabled === 'function' && !window.glIsShopUpdatesEnabled()) {
            window.glCloseUpdatePrompt?.();
          }
        }, 250);
      })
      .on('broadcast', { event: 'shared_rates_updated' }, (msg) => {
        const sr = msg?.payload?.sharedRates || msg?.sharedRates;
        if (session && sr && Number(sr.gold24) > 0) {
          db.sharedRates = Object.assign({}, sr);
          if (typeof glApplySharedOrShopRates === 'function') glApplySharedOrShopRates(db.sharedRates);
          try { if (goldleafContext?.shared_rates_enabled !== false) localStorage.setItem('goldleaf-cached-public-rates', JSON.stringify(sr)); } catch {}
          window.glRefreshLiveRateBar?.();
          if (typeof v2HasFocusedEdit === 'function' && !v2HasFocusedEdit()) render();
        }
      })
      .subscribe();
  } catch (_) {}
};
window.platformSetThemeStudioAccess = async function(input) {
  const shopId = input?.dataset?.shopId;
  const enabled = !!input?.checked;
  const form = input?.closest?.('form');
  if (form) {
    const mbCb = form.querySelector('input[name="mod_multi_branch"]');
    if (mbCb) window.platformToggleMultiBranchCard(mbCb);
  }
  if (!shopId || !goldleafContext?.is_super_admin) return;
  input.disabled = true;
  try {
    const cur = platformGetModulePrefs(shopId);
    const nextMods = Object.assign({}, cur.modules, { theme_studio: enabled });
    platformSaveModulePrefs(shopId, cur.branchLimit, nextMods, cur.multiBranch);
    if (!platformIsDemo()) {
      const err = await window.platformSyncModulePrefsToCloud();
      if (err) throw err;
    }
    const shop = (typeof goldleafAdminShops !== 'undefined' && Array.isArray(goldleafAdminShops)) ? goldleafAdminShops.find(s => s.id === shopId) : null;
    platformLogAudit('Fonts & Theme Module Access', shop?.shop_name || shopId, enabled ? 'Enabled for Shop Admin' : 'Disabled');
    say('Fonts, Sizes & Colours access ' + (enabled ? 'enabled' : 'disabled') + (shop?.shop_name ? ' for ' + shop.shop_name : '') + '.');
  } catch (error) {
    input.checked = !enabled;
    say(error?.message || 'Could not save Fonts, Sizes & Colours access.');
  } finally {
    input.disabled = false;
  }
};
window.platformSetFormatDesignerAccess = async function(input) {
  const shopId = input?.dataset?.shopId;
  const enabled = !!input?.checked;
  const form = input?.closest?.('form');
  if (form) {
    const mbCb = form.querySelector('input[name="mod_multi_branch"]');
    if (mbCb) window.platformToggleMultiBranchCard(mbCb);
  }
  if (!shopId || !goldleafContext?.is_super_admin) return;
  input.disabled = true;
  try {
    const cur = platformGetModulePrefs(shopId);
    const nextMods = Object.assign({}, cur.modules, { format_designer: enabled });
    platformSaveModulePrefs(shopId, cur.branchLimit, nextMods, cur.multiBranch);
    if (!platformIsDemo()) {
      const err = await window.platformSyncModulePrefsToCloud();
      if (err) throw err;
    }
    const shop = (typeof goldleafAdminShops !== 'undefined' && Array.isArray(goldleafAdminShops)) ? goldleafAdminShops.find(s => s.id === shopId) : null;
    platformLogAudit('Format Designer Module Access', shop?.shop_name || shopId, enabled ? 'Enabled for Shop Admin' : 'Disabled');
    say('Print & Label Format Designer access ' + (enabled ? 'enabled' : 'disabled') + (shop?.shop_name ? ' for ' + shop.shop_name : '') + '.');
  } catch (error) {
    input.checked = !enabled;
    say(error?.message || 'Could not save Print & Label Format Designer access.');
  } finally {
    input.disabled = false;
  }
};
window.glShopHasFeature = function(key) {
  if (!key) return true;
  const ctx = typeof goldleafContext !== 'undefined' ? goldleafContext : null;
  if (key === 'multi_branch') {
    if (ctx && typeof ctx.multi_branch_enabled === 'boolean') return ctx.multi_branch_enabled;
    if (ctx?.shop_modules && typeof ctx.shop_modules.multi_branch === 'boolean') return ctx.shop_modules.multi_branch;
    const sid = ctx?.shop_id;
    if (sid) {
      const prefs = platformGetModulePrefs(sid);
      return prefs.modules.multi_branch === true;
    }
    return false;
  }
  if (key === 'theme_studio' || key === 'format_designer' || key === 'lock_sales_delete' || key === 'trial_watermark') {
    if (ctx?.shop_modules && typeof ctx.shop_modules[key] === 'boolean') return ctx.shop_modules[key] === true;
    const sid = ctx?.shop_id;
    if (sid) {
      const prefs = platformGetModulePrefs(sid);
      return prefs.modules[key] === true;
    }
    return false;
  }
  if (ctx?.shop_modules && typeof ctx.shop_modules[key] === 'boolean') return ctx.shop_modules[key];
  const sid = ctx?.shop_id;
  if (sid) {
    const prefs = platformGetModulePrefs(sid);
    if (typeof prefs.modules[key] === 'boolean') return prefs.modules[key];
  }
  return PLATFORM_DEFAULT_MODULES[key] !== false;
};
window.glShopMultiBranchConfig = function() {
  const enabled = window.glShopHasFeature('multi_branch');
  const ctx = typeof goldleafContext !== 'undefined' ? goldleafContext : null;
  const sid = ctx?.shop_id;
  const prefs = sid ? platformGetModulePrefs(sid) : { branchLimit: 1, multiBranch: PLATFORM_DEFAULT_MB_CFG };
  const mb = Object.assign({}, PLATFORM_DEFAULT_MB_CFG, prefs.multiBranch || {}, ctx?.multi_branch_config || {});
  return Object.assign({}, mb, {
    enabled,
    branchLimit: Math.max(enabled ? 2 : 1, Number(ctx?.branch_limit || mb.branchLimit || prefs.branchLimit) || (enabled ? 2 : 1))
  });
};
window.platformToggleMultiBranchCard = function(cb) {
  const form = cb?.closest?.('form');
  const box = form?.querySelector?.('.platform-mb-config');
  if (box) box.hidden = !cb.checked;
  const limIn = form?.querySelector?.('input[name="branch_limit"]');
  if (limIn && cb.checked && Number(limIn.value) < 2) limIn.value = '2';
  const sumEl = form?.querySelector?.('.platform-mod-summary');
  if (sumEl && form) {
    const cbs = [...form.querySelectorAll('input[name^="mod_"]')];
    const onCount = cbs.filter(x => x.checked).length;
    sumEl.textContent = onCount + '/' + cbs.length + ' modules enabled';
  }
};
window.platformBulkModules = function(btn, mode) {
  const form = btn?.closest?.('form');
  if (!form) return;
  const liteKeys = new Set(['sales_billing', 'estimation', 'whatsapp_print', 'announcements', 'app_updates', 'screen_protection']);
  PLATFORM_MODULE_LIST.forEach(([k, , , def]) => {
    const el = form.querySelector('input[name="mod_' + k + '"]');
    if (!el) return;
    if (mode === 'all') el.checked = true;
    else if (mode === 'defaults') el.checked = def !== false;
    else if (mode === 'lite') el.checked = liteKeys.has(k);
  });
  const mbCb = form.querySelector('input[name="mod_multi_branch"]');
  if (mbCb) window.platformToggleMultiBranchCard(mbCb);
  else {
    const sumEl = form.querySelector('.platform-mod-summary');
    if (sumEl) {
      const cbs = [...form.querySelectorAll('input[name^="mod_"]')];
      sumEl.textContent = cbs.filter(x => x.checked).length + '/' + cbs.length + ' modules enabled';
    }
  }
};
async function platformToggleShopPrefFlag(input, modKey, label, auditAction) {
  const shopId = input?.dataset?.shopId;
  const enabled = !!input?.checked;
  if (!shopId || !goldleafContext?.is_super_admin) return;
  if (modKey === 'screen_protection' && !enabled && typeof window.glModalConfirm === 'function') {
    const ok = await window.glModalConfirm('Turn off Screen Protection for this shop admin (only takes effect when High Alert is OFF)?', { title: 'Turn Off Shop Screen Protection', confirmText: 'Turn Off', danger: true });
    if (!ok) { input.checked = true; return; }
  }
  input.disabled = true;
  try {
    const cur = platformGetModulePrefs(shopId);
    const nextMods = Object.assign({}, cur.modules, { [modKey]: enabled });
    platformSaveModulePrefs(shopId, cur.branchLimit, nextMods, cur.multiBranch);
    if (!platformIsDemo()) {
      const err = await window.platformSyncModulePrefsToCloud();
      if (err) throw err;
    }
    const shop = (typeof goldleafAdminShops !== 'undefined' && Array.isArray(goldleafAdminShops)) ? goldleafAdminShops.find(s => s.id === shopId) : null;
    platformLogAudit(auditAction || label, shop?.shop_name || shopId, enabled ? 'Enabled' : 'Disabled');
    window.glApplyEffectiveScreenProtectionNow?.();
    if (typeof window.erpSyncUpdatePill === 'function') window.erpSyncUpdatePill();
    window.glApplyTrialWatermark?.();
    say(label + ' ' + (enabled ? 'enabled' : 'disabled') + (shop?.shop_name ? ' for ' + shop.shop_name : '') + '.');
    if (platformPage === 'Audit & security' && modKey === 'screen_protection') render();
  } catch (error) {
    input.checked = !enabled;
    say(error?.message || ('Could not save ' + label + '.'));
  } finally {
    input.disabled = false;
  }
}
window.platformSetShopUpdatesAccess = input => platformToggleShopPrefFlag(input, 'app_updates', 'Software Updates', 'Shop Software Updates');
window.platformSetShopScreenProtection = input => platformToggleShopPrefFlag(input, 'screen_protection', 'Screen Protection', 'Shop Screen Protection');
window.platformSetShopLockSalesDelete = input => platformToggleShopPrefFlag(input, 'lock_sales_delete', 'Lock Sales Delete', 'Lock Sales Delete');
window.platformSetShopTrialWatermark = input => platformToggleShopPrefFlag(input, 'trial_watermark', 'Trial Watermark', 'Free Trial Watermark');
window.platformSetHighAlertScreenProtection = async function(enabled) {
  if (!goldleafContext?.is_super_admin) return;
  if (!enabled && typeof window.glModalConfirm === 'function') {
    const ok = await window.glModalConfirm('Turn OFF High Alert Global Lock? Per-admin Screen Protection switches (all ON by default) will control each shop.', { title: 'Disable High Alert Global Lock', confirmText: 'Use Per-Admin Controls' });
    if (!ok) { render(); return; }
  }
  const meta = platformSavePlatformSecurityMeta({ highAlert: !!enabled });
  try {
    if (!platformIsDemo() && client) {
      if (enabled) await client.rpc('goldleaf_set_screen_protection', { p_enabled: true }).catch(() => {});
      await window.platformSyncModulePrefsToCloud?.();
    }
  } catch (_) {}
  platformLogAudit('High Alert Screen Protection', 'Entire Platform', meta.highAlert ? 'HIGH ALERT ON (All Software Locked)' : 'High Alert OFF (Per-Admin Controls Active)');
  window.glApplyEffectiveScreenProtectionNow?.();
  if (typeof window.glRefreshScreenProtectionControl === 'function') window.glRefreshScreenProtectionControl();
  say(meta.highAlert ? '🚨 HIGH ALERT ON · Screen Protection forced ON across the entire software!' : 'High Alert OFF · Using per-admin Screen Protection switches (default ON).');
  render();
};
window.platformSetSuperAdminScreenProtection = async function(enabled) {
  if (!goldleafContext?.is_super_admin) return;
  const meta = platformSavePlatformSecurityMeta({ superAdmin: !!enabled });
  try {
    if (!platformIsDemo() && client) await window.platformSyncModulePrefsToCloud?.();
  } catch (_) {}
  platformLogAudit('Super Admin Screen Protection', 'Super Admin Console', meta.superAdmin ? 'ON' : 'OFF');
  window.glApplyEffectiveScreenProtectionNow?.();
  if (typeof window.glRefreshScreenProtectionControl === 'function') window.glRefreshScreenProtectionControl();
  say('Super Admin Screen Protection turned ' + (meta.superAdmin ? 'ON.' : 'OFF.'));
  render();
};
function platformLogAudit(action, target, details = '') {
  try {
    const logs = JSON.parse(localStorage.getItem('goldleaf_admin_audit_logs') || '[]');
    logs.unshift({
      id: crypto.randomUUID(),
      at: new Date().toISOString(),
      actor: session?.user?.email || 'super-admin',
      action, target, details
    });
    localStorage.setItem('goldleaf_admin_audit_logs', JSON.stringify(logs.slice(0, 300)));
  } catch {}
}
function platformGetRoles() {
  try {
    const saved = JSON.parse(localStorage.getItem('goldleaf_admin_roles') || 'null');
    if (Array.isArray(saved) && saved.length) return saved;
  } catch {}
  return [
    { id: 'role-admin', name: 'Shop Admin', isAdmin: true, modules: [...PLATFORM_ROLE_MODULES], actions: [...PLATFORM_ROLE_ACTIONS] },
    { id: 'role-mgr', name: 'Branch Manager', isAdmin: false, modules: PLATFORM_ROLE_MODULES.filter(m => m !== 'Settings'), actions: ['Create','Edit','Export CSV','Print','Edit Access For 5 Mins','Edit Access With OTP Approval','UnMask Customer/Supplier PII'] },
    { id: 'role-sales', name: 'Sales Executive', isAdmin: false, modules: ['Sales','Estimation','Products','Chit','CRM','Orders & Repairs'], actions: ['Create','Print'] },
    { id: 'role-acct', name: 'Accountant', isAdmin: false, modules: ['Purchase','Suppliers','Accounts','Reports'], actions: ['Create','Edit','Export CSV','Print','UnMask Customer/Supplier PII'] },
    { id: 'role-chit', name: 'Chit Collector', isAdmin: false, modules: ['Chit','CRM'], actions: ['Create','Print'] },
    { id: 'role-stock', name: 'Stock / Tagging Operator', isAdmin: false, modules: ['Products','Stock & Tagging','Purchase'], actions: ['Create','Edit','Print'] },
    { id: 'role-audit', name: 'Auditor (Read-Only)', isAdmin: false, modules: ['Accounts','Reports','Stock & Tagging'], actions: ['Export CSV','Print'] }
  ];
}
function platformSaveRolesList(roles) {
  try { localStorage.setItem('goldleaf_admin_roles', JSON.stringify(roles)); } catch {}
}
function platformGetSecurityPolicy() {
  try {
    return Object.assign({ maxWrongLogins: 5, idleLockMins: 15, minPasswordLen: 12, otpHighValue: true, singleDeviceLogin: false }, JSON.parse(localStorage.getItem('goldleaf_admin_security_policy') || '{}'));
  } catch { return { maxWrongLogins: 5, idleLockMins: 15, minPasswordLen: 12, otpHighValue: true, singleDeviceLogin: false }; }
}
window.platformSaveSecurityPolicy = function(e) {
  e.preventDefault(); const f = e.target;
  const pol = {
    maxWrongLogins: Math.max(3, n(f.maxWrongLogins.value) || 5),
    idleLockMins: Math.max(5, n(f.idleLockMins.value) || 15),
    minPasswordLen: Math.max(8, n(f.minPasswordLen.value) || 12),
    otpHighValue: !!f.otpHighValue?.checked,
    singleDeviceLogin: !!f.singleDeviceLogin?.checked
  };
  try { localStorage.setItem('goldleaf_admin_security_policy', JSON.stringify(pol)); } catch {}
  platformLogAudit('Security Policy Updated', 'Platform', `Lockout ${pol.maxWrongLogins}, Idle ${pol.idleLockMins}m, OTP=${pol.otpHighValue}`);
  say('Platform security policy saved.'); render();
};
window.platformSaveRole = function(e) {
  e.preventDefault(); const f = e.target;
  const name = String(f.roleName.value || '').trim();
  if (!name) return say('Enter a role name.');
  const roles = platformGetRoles();
  const isAdmin = !!f.isAdmin?.checked;
  const modules = isAdmin ? [...PLATFORM_ROLE_MODULES] : [...f.querySelectorAll('input[name="role_mod"]:checked')].map(el => el.value);
  const actions = isAdmin ? [...PLATFORM_ROLE_ACTIONS] : [...f.querySelectorAll('input[name="role_act"]:checked')].map(el => el.value);
  const id = platformRoleEditId || ('role-' + Date.now().toString(36));
  const row = { id, name, isAdmin, modules, actions };
  const idx = roles.findIndex(r => r.id === id);
  if (idx < 0) roles.push(row); else roles[idx] = row;
  platformSaveRolesList(roles);
  platformRoleEditId = '';
  platformLogAudit('Role Saved', name, `${modules.length} modules, ${actions.length} actions`);
  say('Role "' + name + '" saved.'); render();
};
window.platformDeleteRole = async function(id) {
  const roles = platformGetRoles();
  const r = roles.find(x => x.id === id);
  if (!r) return;
  if (!(await glModalConfirm('Delete role "' + r.name + '"?'))) return;
  platformSaveRolesList(roles.filter(x => x.id !== id));
  if (platformRoleEditId === id) platformRoleEditId = '';
  platformLogAudit('Role Deleted', r.name, '');
  say('Role deleted.'); render();
};
window.platformCloneRole = function(sel) {
  const src = platformGetRoles().find(r => r.id === sel.value);
  if (!src) return;
  const f = sel.form;
  if (f.isAdmin) f.isAdmin.checked = !!src.isAdmin;
  f.querySelectorAll('input[name="role_mod"]').forEach(cb => cb.checked = src.isAdmin || (src.modules || []).includes(cb.value));
  f.querySelectorAll('input[name="role_act"]').forEach(cb => cb.checked = src.isAdmin || (src.actions || []).includes(cb.value));
};
function platformRolesView() {
  const roles = platformGetRoles();
  const ed = platformRoleEditId ? roles.find(r => r.id === platformRoleEditId) : null;
  return platformTop('Roles & permissions', 'Configure granular ERP module access, time-limited edit rights, OTP approvals, and PII masking per role.')
    + `<section class="panel"><div class="goldleaf-admin-head"><h2>${ed ? 'Edit Role · ' + esc(ed.name) : 'Create Role'}</h2>${ed ? '<button type="button" onclick="platformRoleEditId=\'\';render()">Cancel edit</button>' : ''}</div>`
    + `<form onsubmit="platformSaveRole(event)"><div class="grid">`
    + platformInput('Role name *', 'roleName', 'text', ed?.name || '', 'required placeholder="e.g. Showroom Cashier"')
    + `<div class="field"><label>Clone permissions from<select onchange="platformCloneRole(this)"><option value="">Select existing role...</option>${roles.map(r => `<option value="${esc(r.id)}">${esc(r.name)}</option>`).join('')}</select></label></div>`
    + `<div class="field wide" style="grid-column:1/-1"><label style="display:inline-flex;align-items:center;gap:8px;font-weight:700"><input type="checkbox" name="isAdmin" ${ed?.isAdmin ? 'checked' : ''}> Administrator Access (Full unrestricted permissions)</label></div>`
    + `<div class="field wide" style="grid-column:1/-1"><label><b>Module Access (${PLATFORM_ROLE_MODULES.length})</b></label><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:6px;margin-top:6px">${PLATFORM_ROLE_MODULES.map(m => `<label style="display:flex;align-items:center;gap:6px;font-size:12.5px"><input type="checkbox" name="role_mod" value="${esc(m)}" ${(ed?.isAdmin || (ed?.modules || []).includes(m)) ? 'checked' : ''}> ${esc(m)}</label>`).join('')}</div></div>`
    + `<div class="field wide" style="grid-column:1/-1"><label><b>Action &amp; Security Controls (${PLATFORM_ROLE_ACTIONS.length})</b></label><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:6px;margin-top:6px">${PLATFORM_ROLE_ACTIONS.map(a => `<label style="display:flex;align-items:center;gap:6px;font-size:12.5px"><input type="checkbox" name="role_act" value="${esc(a)}" ${(ed?.isAdmin || (ed?.actions || []).includes(a)) ? 'checked' : ''}> ${esc(a)}</label>`).join('')}</div></div>`
    + `</div><div class="right" style="margin-top:12px"><button type="submit" class="primary">${ed ? 'Update Role' : 'Save Role'}</button></div></form></section>`
    + `<section class="panel"><h2>Configured Roles (${roles.length})</h2>`
    + table(['Role Name','Admin','Modules Allowed','Action & Security Controls','Actions'], roles.map(r => [
      '<b>' + esc(r.name) + '</b>',
      r.isAdmin ? '<span class="pill">Full Admin</span>' : 'Scoped',
      r.isAdmin ? 'All 13 modules' : esc((r.modules || []).join(', ') || 'None'),
      r.isAdmin ? 'All controls' : esc((r.actions || []).join(', ') || 'View only'),
      `<button type="button" onclick="platformRoleEditId='${esc(r.id)}';render()">Edit</button> <button type="button" class="rb-delete-btn" onclick="platformDeleteRole('${esc(r.id)}')">Delete</button>`
    ])) + `</section>`;
}
let platformSecurityAlerts = [], platformSecRealtimeActive = false, platformSecAlertsLoaded = false;
window.platformRefreshSecurityAlerts = async function(silent = false) {
  if (!client || !goldleafContext?.is_super_admin) return;
  try {
    const { data, error } = await client.rpc('goldleaf_admin_list_security_alerts', { p_limit: 100 });
    if (!error && Array.isArray(data)) {
      platformSecurityAlerts = data;
      platformSecAlertsLoaded = true;
      if (platformPage === 'Audit & security') render();
      if (!silent) say('Security breach feed refreshed (' + data.length + ' events).');
    }
  } catch (_) {}
};
window.platformAckSecurityAlert = async function(id) {
  if (!client || !goldleafContext?.is_super_admin) return;
  try {
    await client.rpc('goldleaf_admin_ack_security_alert', { p_id: id });
    platformSecurityAlerts = platformSecurityAlerts.map(a => a.id === id ? Object.assign({}, a, { acknowledged: true }) : a);
    render();
    say('Security alert acknowledged.');
  } catch (e) { say('Could not acknowledge alert: ' + (e.message || e)); }
};
window.platformSetupSecurityRealtime = function() {
  if (!client || !goldleafContext?.is_super_admin || platformSecRealtimeActive) return;
  platformSecRealtimeActive = true;
  try {
    client.channel('public:goldleaf_security_alerts')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'goldleaf_security_alerts' }, payload => {
        const row = payload?.new;
        if (!row) return;
        platformSecurityAlerts.unshift(row);
        platformSecurityAlerts = platformSecurityAlerts.slice(0, 150);
        if (typeof window.glNotifyDevice === 'function') {
          window.glNotifyDevice(
            '🚨 BREACH ALERT: ' + (row.event_type || 'Security Event'),
            (row.shop_name || 'Shop') + ' (' + (row.user_email || 'Guest') + ') · ' + (row.detail || row.host || ''),
            'gl-admin-breach-' + (row.id || Date.now()),
            'Dashboard',
            true
          );
        }
        if (typeof say === 'function') say('🚨 Security Breach Alert: ' + (row.event_type || '') + ' · ' + (row.shop_name || ''));
        if (platformPage === 'Audit & security') render();
      })
      .subscribe();
  } catch (_) {}
};

function platformAuditView() {
  const pol = platformGetSecurityPolicy();
  const secMeta = platformGetPlatformSecurityMeta();
  const highAlertOn = !!secMeta.highAlert;
  const superAdminOn = highAlertOn || secMeta.superAdmin !== false;
  if (goldleafContext?.is_super_admin) {
    platformSetupSecurityRealtime();
    setTimeout(() => window.glRefreshScreenProtectionControl?.(), 0);
    if (!platformSecAlertsLoaded) { platformSecAlertsLoaded = true; setTimeout(() => platformRefreshSecurityAlerts(true), 40); }
  }
  let logs = [];
  try { logs = JSON.parse(localStorage.getItem('goldleaf_admin_audit_logs') || '[]'); } catch {}
  const q = platformAuditSearch.trim().toLowerCase();
  const filtered = q ? logs.filter(l => [l.actor, l.action, l.target, l.details].join(' ').toLowerCase().includes(q)) : logs;
  const openBreaches = platformSecurityAlerts.filter(a => !a.acknowledged).length;
  const breachPanel = `<section class="panel" style="border-left:4px solid #dc2626"><div class="goldleaf-admin-head"><div><h2>🚨 Real-Time Security Breach &amp; Anti-Mirror Alerts (${openBreaches} unacknowledged · ${platformSecurityAlerts.length} total)</h2><p class="muted">Instant cloud telemetry for Screenshot attempts, DevTools inspection, View Source, Save Page, AI Scraper bots &amp; Unauthorized Mirror domains.</p></div><div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" onclick="if(window.glEnableMobileNotifications)glEnableMobileNotifications()">🔔 Enable Breach Push Alerts</button><button type="button" onclick="window.glNotifyDevice&&glNotifyDevice('🚨 Test Security Breach Alert','Goldleaf Android Notification Panel test alert active!','gl-test-alert','Audit & security',true)">📲 Test Notification Bar</button><button type="button" onclick="platformRefreshSecurityAlerts(false)">↻ Refresh Feed</button></div></div>`
    + (platformSecurityAlerts.length
      ? table(['Time','Severity','Event','Shop / User','Page / Host','Details','Status'], platformSecurityAlerts.map(a => [
          platformDateTime(a.created_at),
          '<span class="pill ' + (a.severity === 'CRITICAL' ? 'platform-pill-expired' : 'platform-pill-warn') + '">' + esc(a.severity || 'HIGH') + '</span>',
          '<b>' + esc(a.event_type) + '</b>',
          esc(a.shop_name || 'Unknown') + '<br><small class="muted">' + esc(a.user_email || 'Guest') + '</small>',
          esc(a.page_name || '—') + '<br><small class="muted">' + esc(a.host || '') + '</small>',
          esc(a.detail || '—'),
          a.acknowledged ? '<span class="pill platform-pill-ok">✓ Ack</span>' : '<button type="button" class="primary" onclick="platformAckSecurityAlert(\'' + esc(a.id) + '\')">Ack</button>'
        ]))
      : '<div class="empty">No security breach alerts recorded yet. All shops are clean.</div>')
    + `</section>`;
  const shopProtRows = [
    [
      '<b>👑 Super Admin Console</b>',
      esc(session?.user?.email || 'Super Admin'),
      highAlertOn ? '<span class="pill platform-pill-expired">🚨 Locked ON (High Alert)</span>' : (superAdminOn ? '<span class="pill platform-pill-ok">🛡️ ON (Default)</span>' : '<span class="pill platform-pill-warn">OFF</span>'),
      `<label class="platform-access-toggle" style="margin:0"><input id="glSuperAdminSecSwitch" type="checkbox" role="switch" ${superAdminOn ? 'checked' : ''} ${highAlertOn ? 'disabled' : ''} onchange="platformSetSuperAdminScreenProtection(this.checked)"><span class="platform-toggle-track" aria-hidden="true"><span></span></span><span><small>${highAlertOn ? 'Locked ON' : (superAdminOn ? 'Protected' : 'Disabled')}</small></span></label>`
    ],
    ...goldleafAdminShops.map(s => {
      const shopMod = platformGetModulePrefs(s.id).modules;
      const shopOwnOn = shopMod.screen_protection !== false;
      const effOn = highAlertOn || shopOwnOn;
      return [
        '<b>' + esc(s.shop_name) + '</b>',
        esc(s.email || '—'),
        highAlertOn ? '<span class="pill platform-pill-expired">🚨 Locked ON (High Alert)</span>' : (shopOwnOn ? '<span class="pill platform-pill-ok">🛡️ ON (Default)</span>' : '<span class="pill platform-pill-warn">OFF by Super Admin</span>'),
        `<label class="platform-access-toggle" style="margin:0"><input class="gl-per-shop-sec-switch" type="checkbox" role="switch" data-shop-id="${esc(s.id)}" ${effOn ? 'checked' : ''} ${highAlertOn ? 'disabled' : ''} onchange="platformSetShopScreenProtection(this)"><span class="platform-toggle-track" aria-hidden="true"><span></span></span><span><small>${highAlertOn ? 'Locked ON' : (shopOwnOn ? 'Protected' : 'Disabled')}</small></span></label>`
      ];
    })
  ];
  const protPanel = `<section class="panel" ${highAlertOn ? 'style="border-left:4px solid #dc2626"' : ''}>
    <div class="goldleaf-admin-head"><div><h2>🛡️ Screen Protection Controls</h2><p class="muted"><b>High Alert</b> locks Screen Protection ON across the entire software. When High Alert is OFF, each shop admin stays ON by default until you turn it OFF individually.</p></div></div>
    <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;padding:10px 12px;margin:8px 0 12px;border-radius:10px;border:1.5px solid ${highAlertOn ? '#dc2626' : 'var(--line,#ddd)'};background:${highAlertOn ? 'rgba(220,38,38,0.08)' : 'rgba(15,61,40,0.04)'}">
      <label class="platform-access-toggle" style="min-width:290px">
        <input id="glHighAlertSwitch" type="checkbox" role="switch" ${highAlertOn ? 'checked' : ''} onchange="platformSetHighAlertScreenProtection(this.checked)">
        <span class="platform-toggle-track" aria-hidden="true"><span></span></span>
        <span><b>🚨 High Alert — Lock Entire Software</b><small>${highAlertOn ? 'ACTIVE · All admins & shops forced ON' : 'OFF · Individual shop switches active (Default ON)'}</small></span>
      </label>
      <output id="glScreenProtectionStatus" class="muted" aria-live="polite" style="font-size:12px">${highAlertOn ? 'HIGH ALERT ACTIVE · Blank black screen forced everywhere' : 'Per-Admin Mode · New admins start ON by default'}</output>
    </div>
    <h3 style="margin:6px 0 8px;font-size:14px">Per-Admin Screen Protection (${goldleafAdminShops.length + 1} accounts)</h3>
    ${table(['Admin / Shop','Email','Effective Status','Toggle Switch'], shopProtRows)}
  </section>`;
  return platformTop('Audit & security', 'Monitor real-time security breach alerts, manage High Alert & per-admin screen protection, and inspect audit logs.')
    + protPanel
    + breachPanel
    + `<details class="panel gl-sa-collapse"><summary class="gl-sa-collapse-sum"><b>⚙️ Platform Security &amp; Session Policy</b><small class="muted">Lockout ${pol.maxWrongLogins} · Idle ${pol.idleLockMins}m · Min Pwd ${pol.minPasswordLen}</small></summary><form onsubmit="platformSaveSecurityPolicy(event)" style="margin-top:10px"><div class="grid">`
    + platformInput('Wrong login lockout limit', 'maxWrongLogins', 'number', pol.maxWrongLogins, 'min="3" max="20" required')
    + platformInput('Auto-lock idle timeout (mins)', 'idleLockMins', 'number', pol.idleLockMins, 'min="5" max="120" required')
    + platformInput('Minimum password length', 'minPasswordLen', 'number', pol.minPasswordLen, 'min="8" max="32" required')
    + `<div class="field wide" style="grid-column:1/-1;display:flex;flex-wrap:wrap;gap:12px;font-size:12px"><label style="display:inline-flex;align-items:center;gap:6px"><input type="checkbox" name="otpHighValue" ${pol.otpHighValue ? 'checked' : ''}> Require OTP on high-value bill edits / deletions / chit settlement</label><label style="display:inline-flex;align-items:center;gap:6px"><input type="checkbox" name="singleDeviceLogin" ${pol.singleDeviceLogin ? 'checked' : ''}> Enforce single active device per staff login</label></div>`
    + `</div><div class="right" style="margin-top:8px"><button type="submit" class="primary">Save security policy</button></div></form></details>`
    + `<details class="panel gl-sa-collapse"><summary class="gl-sa-collapse-sum"><b>📜 Admin Activity Audit Log (${filtered.length})</b><small class="muted">Click to inspect &amp; export Super Admin audit trail</small></summary><div class="goldleaf-admin-head" style="margin-top:10px"><input type="search" placeholder="Search action, shop, actor..." value="${esc(platformAuditSearch)}" oninput="platformAuditSearch=this.value;render()" style="min-height:32px;padding:4px 10px"><button type="button" onclick="platformExportAuditCsv()">Export CSV</button></div>`
    + (filtered.length ? table(['Timestamp','Actor','Action','Target','Details'], filtered.map(l => [platformDateTime(l.at), esc(l.actor), '<b>' + esc(l.action) + '</b>', esc(l.target), esc(l.details || '—')])) : '<div class="empty">No admin activity logged yet. Changes to shop access, renewals, roles, and security policies appear here automatically.</div>')
    + `</details>`;
}
window.platformExportAuditCsv = function() {
  let logs = []; try { logs = JSON.parse(localStorage.getItem('goldleaf_admin_audit_logs') || '[]'); } catch {}
  platformCsvExport('goldleaf-admin-audit.csv', ['Timestamp','Actor','Action','Target','Details'], logs.map(l => [l.at, l.actor, l.action, l.target, l.details || '']));
};
window.platformExportShopsCsv = function() {
  platformCsvExport('goldleaf-shops.csv', ['Shop','Owner Email','Phone','GST','Plan','Status','Expires','Workspaces','Owner Seats','User Seats','Total Paid'], goldleafAdminShops.map(s => [s.shop_name, s.email, s.phone, s.gst_number, s.plan, s.subscription_status, s.expires_at, platformModules(s), s.owner_seats, s.user_seats, s.total_paid || 0]));
};
function platformAccessFields(shop = {}) {
  const toggle=(name,label,checked,help,extra='')=>`<label class="platform-access-toggle"><input type="checkbox" name="${name}" ${checked?'checked':''} ${extra}><span class="platform-toggle-track" aria-hidden="true"><span></span></span><span><b>${label}</b><small>${help}</small></span></label>`;
  const loanChecked=platformShopLoanEnabled(shop);
  const customerApp=shop.id===platformCustomerAppShop?`<label class="platform-access-toggle"><input type="checkbox" role="switch" name="customer_app" data-shop-id="${esc(shop.id)}" ${platformCustomerAppEnabled===true?'checked':''} ${platformCustomerAppEnabled===null||platformCustomerAppSaving?'disabled':''} onchange="platformSetCustomerAppAccess(this)"><span class="platform-toggle-track" aria-hidden="true"><span></span></span><span><b>Customer App</b><small>Allow staff setup and customer passbooks</small></span></label>`:'';
  const modPrefs = shop.id ? platformGetModulePrefs(shop.id) : { branchLimit: 1, modules: Object.assign({}, PLATFORM_DEFAULT_MODULES), multiBranch: Object.assign({}, PLATFORM_DEFAULT_MB_CFG, { branchLimit: 1 }) };
  const mbOn = modPrefs.modules.multi_branch === true;
  const themeStudioOn = modPrefs.modules.theme_studio === true;
  const formatDesignerOn = modPrefs.modules.format_designer === true;
  const appUpdatesOn = modPrefs.modules.app_updates !== false;
  const screenProtOn = modPrefs.modules.screen_protection !== false;
  const lockSalesDelOn = modPrefs.modules.lock_sales_delete === true;
  const trialWatermarkOn = modPrefs.modules.trial_watermark === true;
  const mb = modPrefs.multiBranch || PLATFORM_DEFAULT_MB_CFG;
  const optInKeys = new Set(['multi_branch', 'theme_studio', 'format_designer', 'lock_sales_delete', 'trial_watermark']);
  const enabledCount = PLATFORM_MODULE_LIST.filter(([k]) => optInKeys.has(k) ? modPrefs.modules[k] === true : modPrefs.modules[k] !== false).length;
  const otherMods = PLATFORM_MODULE_LIST.filter(([k]) => !['multi_branch', 'theme_studio', 'format_designer', 'app_updates', 'screen_protection', 'lock_sales_delete', 'trial_watermark'].includes(k));
  const mbConfigBox = `<div class="platform-mb-config" ${mbOn ? '' : 'hidden'} style="grid-column:1/-1;margin-top:8px;padding:12px;border:1.5px solid #d4af37;border-radius:11px;background:rgba(212,175,55,0.06)">
    <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px;margin-bottom:8px">
      <b style="font-size:13px">🏢 Multi-Branch &amp; Head Office Access Controls</b>
      <span class="pill">Cap: ${Math.max(2, Number(modPrefs.branchLimit) || 2)} branches · ${Number(mb.usersPerBranch || 2)} users/branch</span>
    </div>
    <div class="grid" style="gap:8px;margin-bottom:10px">
      <div class="field"><label>Allowed Branches (incl. Head Office)<input type="number" name="branch_limit" min="2" max="50" value="${Math.max(2, Number(modPrefs.branchLimit) || 2)}"></label></div>
      <div class="field"><label>Max Users / Screens per Branch<input type="number" name="users_per_branch" min="1" max="50" value="${Math.max(1, Number(mb.usersPerBranch) || 2)}"></label></div>
      <div class="field"><label>Branch Data Isolation<select name="branch_isolation_mode"><option value="strict" ${mb.isolationMode !== 'shared_masters' ? 'selected' : ''}>Strict Separate Branch Data (Bills, Stock, Cash, Customers)</option><option value="shared_masters" ${mb.isolationMode === 'shared_masters' ? 'selected' : ''}>Separate Transactions · Shared Products &amp; Customers</option></select></label></div>
    </div>
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:6px">
      <label style="display:flex;align-items:center;gap:6px;font-size:12px"><input type="checkbox" name="mb_ho_dashboard" ${mb.hoDashboard !== false ? 'checked' : ''}> Head Office Consolidated Dashboard Overview</label>
      <label style="display:flex;align-items:center;gap:6px;font-size:12px"><input type="checkbox" name="mb_ho_switch" ${mb.hoSwitch !== false ? 'checked' : ''}> HO Admin Can Switch Into Any Branch</label>
      <label style="display:flex;align-items:center;gap:6px;font-size:12px"><input type="checkbox" name="mb_branch_transfer" ${mb.branchTransfer !== false ? 'checked' : ''}> Inter-Branch Stock Transfer (In-Transit → Receive)</label>
      <label style="display:flex;align-items:center;gap:6px;font-size:12px"><input type="checkbox" name="mb_separate_numbering" ${mb.separateNumbering !== false ? 'checked' : ''}> Separate Invoice Prefix per Branch</label>
      <label style="display:flex;align-items:center;gap:6px;font-size:12px"><input type="checkbox" name="mb_branch_user_lock" ${mb.branchUserLock !== false ? 'checked' : ''}> Lock Staff Users to Assigned Branch Only</label>
    </div>
  </div>`;
  const granularHtml = `<details style="grid-column:1/-1;margin-top:6px;padding:8px 10px;border:1px solid var(--line,#ddd);border-radius:9px">
    <summary style="cursor:pointer;font-weight:750;font-size:12.5px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px">
      <span>⚙ Granular ERP Module Switches (<span class="platform-mod-summary">${enabledCount}/${PLATFORM_MODULE_LIST.length} modules enabled</span>)</span>
      <span style="display:inline-flex;gap:5px" onclick="event.preventDefault();event.stopPropagation()">
        <button type="button" style="min-height:24px;padding:2px 8px;font-size:11px" onclick="platformBulkModules(this,'all')">Enable All</button>
        <button type="button" style="min-height:24px;padding:2px 8px;font-size:11px;background:#fef3c7;color:#92400e;border-color:#f59e0b" onclick="platformBulkModules(this,'lite')">⚡ Lite Preset</button>
        <button type="button" style="min-height:24px;padding:2px 8px;font-size:11px" onclick="platformBulkModules(this,'defaults')">Reset Defaults</button>
      </span>
    </summary>
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(225px,1fr));gap:7px;margin-top:10px">${otherMods.map(([k, lbl, help]) => `<label class="platform-access-toggle" style="padding:7px 9px"><input type="checkbox" name="mod_${k}" ${modPrefs.modules[k] !== false ? 'checked' : ''} onchange="platformToggleMultiBranchCard(this.form?.querySelector('input[name=mod_multi_branch]'))"><span class="platform-toggle-track" aria-hidden="true"><span></span></span><span><b style="font-size:12px">${lbl}</b><small style="font-size:10.5px">${help || ''}</small></span></label>`).join('')}</div>
  </details>`;
  const themeStudioToggle = `<label class="platform-access-toggle"><input type="checkbox" name="mod_theme_studio" data-shop-id="${esc(shop.id || '')}" ${themeStudioOn ? 'checked' : ''} onchange="${shop.id ? 'platformSetThemeStudioAccess(this)' : 'platformToggleMultiBranchCard(this.form?.querySelector(\'input[name=mod_multi_branch]\'))'}"><span class="platform-toggle-track" aria-hidden="true"><span></span></span><span><b>Fonts, Sizes &amp; Colours</b><small>Admin-only theme, font &amp; size studio</small></span></label>`;
  const formatDesignerToggle = `<label class="platform-access-toggle"><input type="checkbox" name="mod_format_designer" data-shop-id="${esc(shop.id || '')}" ${formatDesignerOn ? 'checked' : ''} onchange="${shop.id ? 'platformSetFormatDesignerAccess(this)' : 'platformToggleMultiBranchCard(this.form?.querySelector(\'input[name=mod_multi_branch]\'))'}"><span class="platform-toggle-track" aria-hidden="true"><span></span></span><span><b>Print &amp; Label Format Designer</b><small>Admin-only Tag Barcode &amp; A4/A5/POS Bill Designer</small></span></label>`;
  const appUpdatesToggle = `<label class="platform-access-toggle"><input type="checkbox" name="mod_app_updates" data-shop-id="${esc(shop.id || '')}" ${appUpdatesOn ? 'checked' : ''} onchange="${shop.id ? 'platformSetShopUpdatesAccess(this)' : ''}"><span class="platform-toggle-track" aria-hidden="true"><span></span></span><span><b>Software Updates</b><small>Turn OFF to pause all updates for this shop</small></span></label>`;
  const screenProtToggle = `<label class="platform-access-toggle"><input type="checkbox" name="mod_screen_protection" data-shop-id="${esc(shop.id || '')}" ${screenProtOn ? 'checked' : ''} onchange="${shop.id ? 'platformSetShopScreenProtection(this)' : ''}"><span class="platform-toggle-track" aria-hidden="true"><span></span></span><span><b>Screen Protection</b><small>Default ON · Can turn OFF when High Alert is OFF</small></span></label>`;
  const lockSalesDelToggle = `<label class="platform-access-toggle"><input type="checkbox" name="mod_lock_sales_delete" data-shop-id="${esc(shop.id || '')}" ${lockSalesDelOn ? 'checked' : ''} onchange="${shop.id ? 'platformSetShopLockSalesDelete(this)' : ''}"><span class="platform-toggle-track" aria-hidden="true"><span></span></span><span><b>Lock Sales Delete</b><small>Block users from deleting sales bills</small></span></label>`;
  const trialWatermarkToggle = `<label class="platform-access-toggle"><input type="checkbox" name="mod_trial_watermark" data-shop-id="${esc(shop.id || '')}" ${trialWatermarkOn ? 'checked' : ''} onchange="${shop.id ? 'platformSetShopTrialWatermark(this)' : ''}"><span class="platform-toggle-track" aria-hidden="true"><span></span></span><span><b>Free Trial Watermark</b><small>Manual ON/OFF trial watermark overlay</small></span></label>`;
  return `<div class="platform-checks">${toggle('retail','Retail',!!shop.retail_enabled,'Customer workspace')}${toggle('wholesale','Wholesale',!!shop.wholesale_enabled,'Party workspace')}${toggle('shared_rates','Live shared rate',shop.shared_rates_enabled!==false,'Auto-update from Super Admin')}${appUpdatesToggle}${screenProtToggle}${lockSalesDelToggle}${trialWatermarkToggle}${toggle('mod_multi_branch','Multi-Branch Access',mbOn,'Off by default · Show Branch Switcher & HO Overview','onchange="platformToggleMultiBranchCard(this)"')}${themeStudioToggle}${formatDesignerToggle}${shop.id?`<label class="platform-access-toggle"><input type="checkbox" name="jewel_loan" data-shop-id="${esc(shop.id)}" ${loanChecked?'checked':''} onchange="platformSetLoanAccess(this)"><span class="platform-toggle-track" aria-hidden="true"><span></span></span><span><b>Jewel Loan &amp; Auction</b><small>Allow Jewel Loan &amp; Auction module</small></span></label>`:''}${customerApp}</div>${mbConfigBox}${granularHtml}`;
}
function platformDashboard() {
  const shops = goldleafAdminShops, paid = shops.filter(s => s.payment_count > 0), active = shops.filter(s => ['active','trial'].includes(s.subscription_status) && Date.parse(s.expires_at) > Date.now());
  return platformTop('Super Admin', 'Your shop registrations, subscriptions, access and shared rates.') + `<div class="cards platform-metrics">${card('SIGNED-UP SHOPS', shops.length)}${card('PAID SHOPS', paid.length)}${card('ACTIVE SHOPS', active.length)}${card('AWAITING ACCESS', shops.filter(s => !s.retail_enabled && !s.wholesale_enabled).length)}${card('TOTAL USERS', shops.reduce((sum,s) => sum + n(s.owner_count) + n(s.member_count), 0))}${card('PAYMENTS RECORDED', rateMoney(shops.reduce((sum,s) => sum + n(s.total_paid), 0)))}</div><section class="panel"><h2>Shop signup link</h2><p>Share this link. Shops register their details and receive a 7-day trial. You approve Retail, Wholesale, or both.</p><div class="platform-link"><input readonly aria-label="Shop signup link" value="${esc(platformLink() + '?signup=1')}"><button onclick="platformCopySignup()">Copy link</button><button class="primary" onclick="platformOpen('Create shop')">Create shop invitation</button></div></section><section class="panel"><h2>Recent registrations</h2>${shops.length ? table(['Shop','Owner email','Registered','Plan','Workspace access','Payment','Actions'], shops.slice(0,8).map(s => { const st = platformShopExpiryState(s); return [esc(s.shop_name),esc(s.email),platformDate(s.created_at),esc(s.plan) + (st.isExpired ? ' · EXPIRED' : !st.statusActive ? ' · ' + esc(s.subscription_status) : ''),platformModules(s),s.payment_count > 0 ? 'Paid · ' + rateMoney(s.total_paid) : 'No payment recorded',`<div class="platform-row-actions"><button type="button" class="platform-icon-action" title="Edit registration" aria-label="Edit ${esc(s.shop_name)}" onclick="platformEditRegistration('${s.id}')">✎</button><button type="button" class="platform-icon-action danger" title="Delete registration" aria-label="Delete ${esc(s.shop_name)}" onclick="platformDeleteRegistration('${s.id}')">⌫</button></div>`]; })) : '<div class="empty">No shops registered yet.</div>'}</section><p class="hint">Paid counts use payments you record after receiving money. Renewing a trial or changing seats does not mark a shop as paid.</p><div id="platformRegistrationDialog"></div>`;
}
function platformUsersView(){
  const shops=goldleafAdminShops,totalOwners=shops.reduce((s,x)=>s+n(x.owner_count),0),totalMembers=shops.reduce((s,x)=>s+n(x.member_count),0);
  const liveScreens = Array.isArray(window.platformActiveScreens) ? window.platformActiveScreens : [];
  const shopNameById = new Map(shops.map(s => [s.id, s.shop_name]));
  const screenCountByShop = new Map();
  liveScreens.forEach(sc => screenCountByShop.set(sc.shop_id, (screenCountByShop.get(sc.shop_id) || 0) + 1));
  return platformTop('Users & seats','Review shop owners, staff usage, live concurrent screens and Super Admin-controlled limits.')
    + `<div class="cards platform-metrics">${card('LIVE SCREENS',liveScreens.length)}${card('TOTAL OWNERS',totalOwners)}${card('TOTAL STAFF',totalMembers)}${card('OWNER SEATS',shops.reduce((s,x)=>s+n(x.owner_seats),0))}${card('MAX SCREEN SEATS',shops.reduce((s,x)=>s+Math.max(1,n(x.user_seats)>0?n(x.user_seats):n(x.owner_seats)),0))}</div>`
    + `<section class="panel"><div class="goldleaf-admin-head"><h2>Seat &amp; active screen limits by shop</h2><button type="button" onclick="platformExportShopsCsv()">Export CSV</button></div>${shops.length?table(['Shop','Owner email','Live screens / Allowed','Owners used / allowed','Users used / allowed','Access'],shops.map(x=>{const maxSc=Math.max(1,n(x.user_seats)>0?n(x.user_seats):n(x.owner_seats));const curSc=screenCountByShop.get(x.id)||0;return [esc(x.shop_name),esc(x.email),`<b style="color:${curSc>=maxSc?'#b45309':'#059669'}">${curSc} / ${maxSc}</b>`,n(x.owner_count)+' / '+n(x.owner_seats),n(x.member_count)+' / '+n(x.user_seats),platformModules(x)];})):'<div class="empty">No registered shops yet.</div>'}</section>`
    + `<section class="panel"><div class="goldleaf-admin-head"><h2>Live open screens right now (${liveScreens.length})</h2><button type="button" onclick="platformRefresh(true)">↻ Refresh live screens</button></div>${liveScreens.length?table(['Shop','User Email','Device / App','Opened','Last Seen','Action'],liveScreens.map(sc=>[esc(shopNameById.get(sc.shop_id)||sc.shop_id),esc(sc.user_email||'-'),`${sc.app_type==='apk'?'📱':'💻'} ${esc(sc.device_label||'Browser')}`,platformDateTime(sc.created_at),platformDateTime(sc.last_seen_at),`<button type="button" class="platform-icon-action danger" title="Disconnect this screen" onclick="platformKickScreen('${esc(sc.screen_id)}')">✕</button>`])):'<div class="empty">No active shop screens open right now.</div>'}</section>`;
}
function platformGetAnnouncements() {
  try { return JSON.parse(localStorage.getItem('goldleaf_platform_announcements') || '[]'); } catch { return []; }
}
window.platformSaveAnnouncement = function(e) {
  e.preventDefault();
  const f = e.target, title = String(f.elements.title?.value || '').trim(), message = String(f.elements.message?.value || '').trim();
  if (!title || !message) return say('Enter announcement title and message.');
  const list = platformGetAnnouncements();
  list.unshift({
    id: crypto.randomUUID(),
    title, message,
    severity: f.elements.severity?.value || 'info',
    targetShop: f.elements.targetShop?.value || 'ALL',
    active: true,
    createdAt: new Date().toISOString()
  });
  localStorage.setItem('goldleaf_platform_announcements', JSON.stringify(list.slice(0, 50)));
  platformLogAudit('Announcement Published', title, f.elements.targetShop?.value || 'ALL');
  say('Announcement published to shop notification bell.');
  render();
};
window.platformToggleAnnouncement = function(id) {
  const list = platformGetAnnouncements().map(a => a.id === id ? Object.assign({}, a, { active: a.active === false }) : a);
  localStorage.setItem('goldleaf_platform_announcements', JSON.stringify(list));
  render();
};
window.platformDeleteAnnouncement = function(id) {
  const list = platformGetAnnouncements().filter(a => a.id !== id);
  localStorage.setItem('goldleaf_platform_announcements', JSON.stringify(list));
  render();
};
window._platformPendingTrialImg = null;
window.platformUploadTrialOfferImage = function(input) {
  const file = input?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      try {
        const maxW = 720;
        const scale = img.width > maxW ? (maxW / img.width) : 1;
        const cw = Math.max(1, Math.round(img.width * scale));
        const ch = Math.max(1, Math.round(img.height * scale));
        const c = document.createElement('canvas');
        c.width = cw; c.height = ch;
        c.getContext('2d').drawImage(img, 0, 0, cw, ch);
        window._platformPendingTrialImg = c.toDataURL('image/jpeg', 0.74);
        const prev = document.getElementById('glTrialOfferImgPreview');
        if (prev) { prev.src = window._platformPendingTrialImg; prev.hidden = false; }
      } catch (_) {}
    };
    img.src = String(reader.result || '');
  };
  reader.readAsDataURL(file);
};
window.platformClearTrialOfferImage = function() {
  window._platformPendingTrialImg = '';
  const prev = document.getElementById('glTrialOfferImgPreview');
  if (prev) { prev.src = ''; prev.hidden = true; }
};
window.platformSaveTrialOfferPopup = async function(e) {
  e.preventDefault();
  const f = e.target;
  const cur = window.platformGetTrialOfferPopup();
  const imgData = window._platformPendingTrialImg !== null ? window._platformPendingTrialImg : cur.imageData;
  const cfg = {
    active: !!f.elements.active?.checked,
    title: String(f.elements.title?.value || '').trim(),
    message: String(f.elements.message?.value || '').trim(),
    ctaLabel: String(f.elements.ctaLabel?.value || 'Subscribe Now').trim() || 'Subscribe Now',
    whatsapp: String(f.elements.whatsapp?.value || '').trim(),
    imageData: imgData || ''
  };
  platformSaveTrialOfferPopupMeta(cfg);
  window._platformPendingTrialImg = null;
  if (!platformIsDemo() && typeof window.platformSyncModulePrefsToCloud === 'function') {
    const err = await window.platformSyncModulePrefsToCloud();
    if (err) { say(err.message || 'Could not sync trial offer popup.'); return; }
  }
  platformLogAudit('Daily Trial Offer Popup Updated', cfg.active ? 'Active' : 'Paused', cfg.title || 'Graphic Offer');
  say('Daily Free-Trial Offer Popup saved' + (cfg.active ? ' & published!' : ' (paused).'));
  render();
};
function platformAnnouncementsView() {
  const list = platformGetAnnouncements();
  const offer = window.platformGetTrialOfferPopup();
  const imgSrc = window._platformPendingTrialImg !== null ? window._platformPendingTrialImg : offer.imageData;
  const shopOpts = '<option value="ALL">All Shops (Global Broadcast)</option>' + goldleafAdminShops.map(s => `<option value="${esc(s.id)}">${esc(s.shop_name)}</option>`).join('');
  return platformTop('Announcements & Broadcasts', 'Publish release notices, daily free-trial graphic popups, or billing reminders to every shop.')
    + `<section class="panel" style="border-left:4px solid #d4af37">
      <div class="goldleaf-admin-head"><div><h2>🎁 Daily Free-Trial Offer Popup (Graphic Image + Subscribe)</h2><p class="muted">Upload an offer graphic shown once daily to Trial/Demo shops with a Subscribe button and Close (✕) control.</p></div></div>
      <form onsubmit="platformSaveTrialOfferPopup(event)" class="grid">
        <div class="field wide" style="grid-column:1/-1"><label class="platform-access-toggle"><input type="checkbox" name="active" ${offer.active ? 'checked' : ''}><span class="platform-toggle-track" aria-hidden="true"><span></span></span><span><b>Enable Daily Trial Offer Popup</b><small>Shows once per day on Trial &amp; Demo accounts</small></span></label></div>
        ${platformInput('Offer Headline', 'title', 'text', offer.title || 'Special Goldleaf Offer — Upgrade Today!', 'maxlength="120" placeholder="e.g. Limited-Time Yearly Plan Offer!"')}
        ${platformInput('Subscribe Button Text', 'ctaLabel', 'text', offer.ctaLabel || 'Subscribe Now', 'maxlength="40"')}
        ${platformInput('WhatsApp / Contact No.', 'whatsapp', 'tel', offer.whatsapp || '', 'maxlength="20" placeholder="e.g. 919876543210"')}
        <div class="field"><label>Upload Offer Graphic Image<input type="file" accept="image/*" onchange="platformUploadTrialOfferImage(this)"></label></div>
        <div class="field wide"><label>Offer Message<textarea name="message" rows="2" placeholder="Highlight plan discounts, GST filing, thermal tag print, etc.">${esc(offer.message || '')}</textarea></label></div>
        <div class="field wide" style="grid-column:1/-1;display:flex;align-items:center;gap:12px;flex-wrap:wrap">
          <img id="glTrialOfferImgPreview" src="${esc(imgSrc)}" ${imgSrc ? '' : 'hidden'} alt="Offer preview" style="max-height:110px;max-width:240px;border-radius:10px;border:1px solid var(--line);object-fit:contain">
          <button type="button" onclick="platformClearTrialOfferImage()">✕ Remove Image</button>
          <button type="button" onclick="window.glMaybeShowDailyTrialOfferPopup&&glMaybeShowDailyTrialOfferPopup(true)">👁️ Preview Popup</button>
          <button type="submit" class="primary">💾 Save Offer Popup</button>
        </div>
      </form>
    </section>
    <section class="panel"><h2>Publish New Announcement</h2><form onsubmit="platformSaveAnnouncement(event)" class="grid">${platformInput('Title *','title','text','','required maxlength="120" placeholder="e.g. GST Update / Maintenance Window"')}<div class="field"><label>Severity<select name="severity"><option value="info">Info / Release</option><option value="urgent">Urgent Alert</option></select></label></div><div class="field"><label>Audience<select name="targetShop">${shopOpts}</select></label></div><div class="field wide"><label>Message *<textarea name="message" required rows="2" placeholder="Visible inside every shop header 🔔 Announcements bell..."></textarea></label></div><div class="right" style="grid-column:1/-1"><button type="submit" class="primary">🔔 Publish Announcement</button></div></form></section>`
    + `<section class="panel"><h2>Published Announcements (${list.length})</h2>${list.length ? table(['Date','Title','Severity','Audience','Status','Actions'], list.map(a => [platformDate(a.createdAt), '<b>'+esc(a.title)+'</b><br><small class="muted">'+esc(a.message)+'</small>', esc(a.severity||'info'), esc(a.targetShop==='ALL'?'All Shops':(goldleafAdminShops.find(s=>s.id===a.targetShop)?.shop_name||a.targetShop)), a.active!==false?'<span class="pill platform-pill-ok">Active</span>':'<span class="pill">Paused</span>', `<button type="button" onclick="platformToggleAnnouncement('${esc(a.id)}')">${a.active!==false?'Pause':'Activate'}</button> <button type="button" class="rb-delete-btn" onclick="platformDeleteAnnouncement('${esc(a.id)}')">×</button>`])) : '<div class="empty">No announcements published yet.</div>'}</section>`;
}
window.platformExportShopJson = function(shopId) {
  const s = goldleafAdminShops.find(x => x.id === shopId);
  if (!s) return;
  const prefs = platformGetModulePrefs(shopId);
  const payload = { exportedAt: new Date().toISOString(), shop: s, entitlements: prefs };
  const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a'); a.href = url; a.download = 'goldleaf-tenant-' + String(s.shop_name || shopId).toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.json'; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  say('Exported tenant profile & entitlements JSON for ' + s.shop_name + '.');
};
function platformPaymentsView(){
  const shops=goldleafAdminShops,paid=shops.filter(x=>n(x.payment_count)>0),total=shops.reduce((s,x)=>s+n(x.total_paid),0);
  const nowMs=Date.now(), soonMs=nowMs+30*86400000;
  const expiringSoon=shops.filter(x=>{const ms=x.expires_at?Date.parse(x.expires_at):0; return ms>nowMs && ms<=soonMs;});
  return platformTop('Payments & Billing Ledger','Monitor recorded subscription receipts, MRR/revenue, expiring renewals, and unpaid shops.')
    + `<div class="cards platform-metrics">${card('PAYING SHOPS',paid.length)}${card('UNPAID SHOPS',shops.length-paid.length)}${card('EXPIRING ≤ 30D',expiringSoon.length)}${card('PAYMENTS RECORDED',shops.reduce((s,x)=>s+n(x.payment_count),0))}${card('TOTAL RECEIVED',rateMoney(total))}</div>`
    + `<section class="panel"><div class="goldleaf-admin-head"><h2>Payment &amp; Renewal Summary</h2><button type="button" onclick="platformExportShopsCsv()">Export CSV</button></div>${shops.length?table(['Shop','Plan','Branches Cap','Payment records','Received','Expires','Status'],shops.map(x=>{const pr=platformGetModulePrefs(x.id);return [esc(x.shop_name),esc(x.plan),n(pr.branchLimit||1)+' br',n(x.payment_count),rateMoney(x.total_paid),platformDate(x.expires_at),esc(x.subscription_status)];})):'<div class="empty">No payment information yet.</div>'}</section>`;
}
function platformReportsView(){
  const shops=goldleafAdminShops,retail=shops.filter(x=>x.retail_enabled).length,wholesale=shops.filter(x=>x.wholesale_enabled).length,both=shops.filter(x=>x.retail_enabled&&x.wholesale_enabled).length,expired=shops.filter(x=>platformShopExpiryState(x).isExpired).length;
  return platformTop('Platform reports','A compact overview of registrations, access, subscriptions and adoption.')+`<div class="cards platform-metrics">${card('REGISTERED SHOPS',shops.length)}${card('RETAIL ENABLED',retail)}${card('WHOLESALE ENABLED',wholesale)}${card('BOTH WORKSPACES',both)}${card('EXPIRED',expired)}${card('AWAITING ACCESS',shops.filter(x=>!x.retail_enabled&&!x.wholesale_enabled).length)}</div><section class="panel"><div class="goldleaf-admin-head"><h2>Platform account report</h2><button type="button" onclick="platformExportShopsCsv()">Export CSV</button></div>${shops.length?table(['Shop','Registered','Plan','Workspace','Users','Payments','Expiry'],shops.map(x=>[esc(x.shop_name),platformDate(x.created_at),esc(x.plan),platformModules(x),n(x.owner_count)+n(x.member_count),rateMoney(x.total_paid),platformDate(x.expires_at)])):'<div class="empty">No platform records yet.</div>'}</section>`;
}
window.platformEditRegistration=function(shopId){const s=goldleafAdminShops.find(x=>x.id===shopId);if(!s)return;const host=document.getElementById('platformRegistrationDialog');if(!host)return;host.innerHTML=`<div class="platform-dialog-backdrop" onclick="if(event.target===this)platformCloseRegistrationDialog()"><section class="platform-dialog" role="dialog" aria-modal="true" aria-labelledby="platformEditTitle"><div class="goldleaf-admin-head"><div><h2 id="platformEditTitle">Edit registration</h2><div class="muted">${esc(s.email)}</div></div><button type="button" aria-label="Close" onclick="platformCloseRegistrationDialog()">×</button></div><form onsubmit="platformSaveRegistration(event)"><input type="hidden" name="shop_id" value="${s.id}"><div class="grid">${platformInput('Shop name *','shop_name','text',s.shop_name,'required maxlength="120"')}${platformInput('GST number *','gst_number','text',s.gst_number,'required maxlength="15" pattern="[A-Za-z0-9]{15}"')}${platformInput('Phone *','phone','tel',s.phone,'required minlength="10" maxlength="20"')}<div class="field wide"><label>Address *<textarea name="address" required maxlength="500">${esc(s.address)}</textarea></label></div></div><div class="right"><button type="button" onclick="platformCloseRegistrationDialog()">Cancel</button><button class="primary">Save changes</button></div></form></section></div>`;};
window.platformCloseRegistrationDialog=function(){const host=document.getElementById('platformRegistrationDialog');if(host)host.innerHTML='';};
window.platformSaveRegistration=async function(event){event.preventDefault();const f=new FormData(event.target);await platformMutation('goldleaf_admin_update_registration',{p_shop_id:f.get('shop_id'),p_shop_name:String(f.get('shop_name')).trim(),p_gst_number:String(f.get('gst_number')).trim(),p_address:String(f.get('address')).trim(),p_phone:String(f.get('phone')).trim()},'Shop registration updated.');platformCloseRegistrationDialog();};
window.platformDeleteRegistration=async function(shopId){const s=goldleafAdminShops.find(x=>x.id===shopId);if(!s)return;if(!(await glModalConfirm(`Delete ${s.shop_name} from active registrations?\n\nIts login access will be suspended immediately. The cloud data is retained for recovery.`)))return;await platformMutation('goldleaf_admin_archive_shop',{p_shop_id:shopId},'Shop registration deleted and access suspended.');};
window.platformCopySignup = async function() { try { await navigator.clipboard.writeText(platformLink() + '?signup=1'); say('Shop signup link copied.'); } catch { say('Copy the signup link shown on this page.'); } };
function platformShops() {
  const q = platformShopSearch.trim().toLowerCase();
  const filtered = goldleafAdminShops.filter(s => {
    const st = platformShopExpiryState(s);
    if (q && ![s.shop_name, s.email, s.phone, s.gst_number, s.address].join(' ').toLowerCase().includes(q)) return false;
    if (platformShopFilter === 'Active' && !st.canEnter) return false;
    if (platformShopFilter === 'Trial' && s.subscription_status !== 'trial') return false;
    if (platformShopFilter === 'Expired' && !st.isExpired) return false;
    if (platformShopFilter === 'Suspended' && s.subscription_status !== 'suspended') return false;
    if (platformShopFilter === 'Awaiting Access' && st.hasWorkspace) return false;
    return true;
  });
  const curCallDur = window.glVoiceCall?.getPref?.()?.defaultDurationSec ?? 300;
  const durOpts = [[60,'1 Min'],[300,'5 Min'],[900,'15 Min'],[1800,'30 Min'],[3600,'1 Hour'],[0,'Manual End']].map(([s,l]) => `<option value="${s}" ${curCallDur===s?'selected':''}>⏱ Call Limit: ${l}</option>`).join('');
  const filterBar = `<section class="panel" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between"><div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center"><input type="search" placeholder="Search shop, email, GST, phone..." value="${esc(platformShopSearch)}" oninput="platformShopSearch=this.value;render()" style="min-height:36px;padding:4px 10px;min-width:220px"><select onchange="platformShopFilter=this.value;render()" style="min-height:36px">${['All','Active','Trial','Expired','Suspended','Awaiting Access'].map(v => `<option ${v===platformShopFilter?'selected':''}>${v}</option>`).join('')}</select>${(q || platformShopFilter !== 'All') ? '<button type="button" onclick="platformShopSearch=\'\';platformShopFilter=\'All\';render()">Reset</button>' : ''}</div><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span class="muted">${filtered.length} of ${goldleafAdminShops.length} shops</span><select onchange="window.glVoiceCall&&glVoiceCall.setPref({defaultDurationSec:Number(this.value)})" style="min-height:34px;height:34px;font-size:12px" title="Auto-end duration for 2-way live support calls">${durOpts}</select><button type="button" onclick="window.glVoiceCall&&glVoiceCall.previewConsentFlow()" title="Preview the 2-way Ring -> Accept -> Live Call experience">📞 Preview Call</button><button type="button" onclick="platformExportShopsCsv()">Export CSV</button></div></section>`;
  return platformTop('Shops & access', 'Approve workspaces, manage granular ERP modules, branch limits, seats, renewals and payments.') + filterBar + (filtered.map(s => {
    const st = platformShopExpiryState(s);
    const pillClass = (st.isExpired || !st.statusActive) ? 'platform-pill-expired' : !st.hasWorkspace ? 'platform-pill-warn' : 'platform-pill-ok';
    const pillLabel = st.isExpired ? `${s.plan} · EXPIRED` : !st.statusActive ? `${s.plan} · ${s.subscription_status}` : !st.hasWorkspace ? `${s.plan} · awaiting workspace` : `${s.plan} · ${s.subscription_status} (active)`;
    const alertHtml = st.isExpired
      ? `<div class="platform-expiry-alert"><b>Access blocked — EXPIRED on ${platformDateTime(s.expires_at)}.</b> Changing Account status alone does not extend an expired date. Pick an extension under <i>Validity / extend plan</i> below and click <b>Save access &amp; seats</b>.</div>`
      : !st.statusActive
        ? `<div class="platform-expiry-alert"><b>Access paused (${esc(s.subscription_status)}).</b> Set Account status to <i>active</i> or <i>trial</i> and click <b>Save access &amp; seats</b> to restore access.</div>`
        : !st.hasWorkspace
          ? `<div class="platform-expiry-alert platform-expiry-warn"><b>Workspace approval needed.</b> Enable Retail, Wholesale, or both below and click <b>Save access &amp; seats</b>.</div>`
          : '';
    const liveShopScreens = (Array.isArray(window.platformActiveScreens) ? window.platformActiveScreens : []).filter(sc => sc.shop_id === s.id);
    const maxShopScreens = Math.max(1, n(s.user_seats) > 0 ? n(s.user_seats) : n(s.owner_seats));
    const screenBadge = `<span class="pill ${liveShopScreens.length >= maxShopScreens ? 'platform-pill-warn' : 'platform-pill-ok'}" style="font-size:10.5px">🖥️ ${liveShopScreens.length}/${maxShopScreens}</span> <button type="button" style="min-height:24px;padding:2px 8px;font-size:10.5px;background:#0f4c32;color:#fff;border-color:#0f4c32;font-weight:750" onclick="event.stopPropagation();window.glVoiceCall&&glVoiceCall.startCall('${esc(s.id)}','${esc(s.shop_name)}')" title="Start 2-way consented live support voice call">📞 Call</button>${liveShopScreens.length > 0 ? ` <button type="button" style="min-height:24px;padding:2px 7px;font-size:10.5px" onclick="event.stopPropagation();platformKickShopScreens('${s.id}','${esc(s.shop_name)}')">Kick</button>` : ''} <button type="button" style="min-height:24px;padding:2px 7px;font-size:10.5px" onclick="event.stopPropagation();platformExportShopJson('${esc(s.id)}')">⬇ JSON</button>`;
    return `<details class="panel platform-shop gl-sa-shop-card" ${filtered.length <= 2 ? 'open' : ''}><summary class="gl-sa-shop-summary"><div class="gl-sa-shop-title"><b>${esc(s.shop_name)}</b><small>${esc(s.email)} · ${esc(s.phone)} · Exp <b>${platformDate(s.expires_at)}</b></small></div><div class="gl-sa-shop-badges"><span class="pill ${pillClass}">${esc(pillLabel)}</span>${screenBadge}</div></summary><div class="gl-sa-shop-body"><p class="muted" style="margin:4px 0 8px;font-size:11.5px">GST ${esc(s.gst_number)} · ${esc(s.address)} · Registered ${platformDate(s.created_at)} · ${platformModules(s)} · ${s.payment_count > 0 ? 'Paid ' + rateMoney(s.total_paid) : 'Unpaid'}</p>${alertHtml}<form onsubmit="platformSaveAccess(event)"><input type="hidden" name="shop_id" value="${s.id}"><div class="grid"><div class="field wide" style="grid-column:1/-1">${platformAccessFields(s)}</div><div class="field"><label>Account status<select name="status">${['trial','active','expired','suspended'].map(v=>`<option ${v===s.subscription_status?'selected':''}>${v}</option>`).join('')}</select></label></div>${platformExtendSelectHtml(s, st.isExpired)}${platformInput('Max Users / Active Screens','user_seats','number',s.user_seats,'min="1" step="1" required title="Maximum simultaneous screens (web or mobile app) allowed for this shop; extra screens show Subscription Needed"')}${platformInput('Owner seats','owner_seats','number',s.owner_seats,'min="1" step="1" required')}</div><div class="right" style="margin-top:10px"><button class="primary">💾 Save access &amp; seats</button></div></form><div class="platform-shop-actions"><form onsubmit="platformRenew(event)"><input type="hidden" name="shop_id" value="${s.id}"><label>Quick renew<select name="plan">${platformPlanOptions(s.plan)}</select></label><button>Apply renewal</button></form><form onsubmit="platformRecordPayment(event)"><input type="hidden" name="shop_id" value="${s.id}"><label>Payment · ₹<input name="amount" type="number" min=".01" step=".01" required></label><label>Receipt / ref<input name="reference" maxlength="160" required></label><button>Record payment</button></form></div></div></details>`;
  }).join('') || '<section class="panel empty">No shop registrations yet. Share the signup link from your Dashboard.</section>');
}
async function platformMutation(name, args, message) {
  const result = await client.rpc(name, args); if (result.error) { say(result.error.message); return false; }
  await platformRefresh(); say(message); return true;
}
window.platformSaveAccess = async function(event) {
  event.preventDefault(); const f = new FormData(event.target);
  const shopId = f.get('shop_id'), status = String(f.get('status') || ''), extendPlan = String(f.get('extend_plan') || '');
  const shop = goldleafAdminShops.find(s => s.id === shopId), st = platformShopExpiryState(shop);
  const willExtend = !!extendPlan && ['active', 'trial'].includes(status);
  if (!willExtend && st.isExpired && ['active', 'trial'].includes(status)) {
    if (!(await glModalConfirm('This shop’s expiry date (' + platformDateTime(shop?.expires_at) + ') has already passed. Without choosing an extension plan, the shop will STILL see "Subscription needs renewal". Save without extending?'))) return;
  } else {
    if (!(await glModalConfirm(willExtend ? 'Save workspace permissions, set status to "' + status + '", and extend validity (' + extendPlan + ')?' : 'Save this shop’s workspace permissions, status and seat limits?'))) return;
  }
  if (willExtend) {
    const renew = await client.rpc('goldleaf_admin_renew', { p_shop_id: shopId, p_plan: extendPlan });
    if (renew.error) { say(renew.error.message); return; }
  }
  if (shopId) {
    const mods = {};
    PLATFORM_MODULE_LIST.forEach(([k]) => { mods[k] = f.has('mod_' + k); });
    const mbCfg = {
      branchLimit: Math.max(mods.multi_branch ? 2 : 1, Number(f.get('branch_limit')) || (mods.multi_branch ? 2 : 1)),
      usersPerBranch: Math.max(1, Number(f.get('users_per_branch')) || 2),
      isolationMode: f.get('branch_isolation_mode') === 'shared_masters' ? 'shared_masters' : 'strict',
      hoDashboard: f.has('mb_ho_dashboard'),
      hoSwitch: f.has('mb_ho_switch'),
      branchTransfer: f.has('mb_branch_transfer'),
      separateNumbering: f.has('mb_separate_numbering'),
      branchUserLock: f.has('mb_branch_user_lock')
    };
    platformSaveModulePrefs(shopId, mbCfg.branchLimit, mods, mbCfg);
    if (!platformIsDemo()) {
      const modErr = await window.platformSyncModulePrefsToCloud?.();
      if (modErr) { say(modErr.message || 'Could not sync module access to cloud.'); return; }
    }
    const loanEnabled = f.has('jewel_loan');
    if (!platformIsDemo()) {
      const loanErr = await window.platformSaveLoanEntitlement(shopId, loanEnabled);
      if (loanErr) { say(loanErr.message || 'Could not save Jewel Loan access.'); return; }
    }
    platformLoanEntitlements.set(shopId, loanEnabled);
    if (shop) {
      shop.jewel_loan_enabled = loanEnabled;
      shop.multi_branch_enabled = mods.multi_branch;
      shop.branch_limit = mbCfg.branchLimit;
    }
  }
  platformLogAudit('Shop Access Updated', shop?.shop_name || shopId, `Status=${status}, Retail=${f.has('retail')}, Wholesale=${f.has('wholesale')}, MultiBranch=${f.has('mod_multi_branch')}, ThemeStudio=${f.has('mod_theme_studio')}, FormatDesigner=${f.has('mod_format_designer')}, Seats=${f.get('user_seats')}/${f.get('owner_seats')}`);
  if (platformIsDemo()) {
    if (shop) { shop.retail_enabled = f.has('retail'); shop.wholesale_enabled = f.has('wholesale'); shop.shared_rates_enabled = f.has('shared_rates'); shop.subscription_status = status; shop.user_seats = n(f.get('user_seats')); shop.owner_seats = n(f.get('owner_seats')); }
    say('Demo shop access saved.'); render(); return;
  }
  await platformMutation('goldleaf_admin_save_access_v2',{p_shop_id:shopId,p_retail:f.has('retail'),p_wholesale:f.has('wholesale'),p_shared_rates:f.has('shared_rates'),p_status:status,p_users:n(f.get('user_seats')),p_owners:n(f.get('owner_seats'))}, willExtend ? 'Shop access saved and validity extended.' : 'Shop access saved.');
};
window.platformRenew = async function(event) {
  event.preventDefault(); const f = new FormData(event.target);
  if (!(await glModalConfirm('Apply the selected subscription renewal?'))) return;
  const shop = goldleafAdminShops.find(s => s.id === f.get('shop_id'));
  const note = (!shop?.retail_enabled && !shop?.wholesale_enabled) ? 'Subscription renewed. Remember to enable Retail/Wholesale above and save.' : 'Subscription renewed.';
  await platformMutation('goldleaf_admin_renew',{p_shop_id:f.get('shop_id'),p_plan:f.get('plan')}, note);
};
window.platformRecordPayment = async function(event) { event.preventDefault(); const f=new FormData(event.target); if (!(await glModalConfirm('Record ₹'+f.get('amount')+' as already received? This does not collect money or renew the plan.'))) return; await platformMutation('goldleaf_admin_record_payment',{p_shop_id:f.get('shop_id'),p_amount:n(f.get('amount')),p_reference:String(f.get('reference')).trim()},'Payment receipt saved.'); };
function platformCreateShop() {
  return platformTop('Create shop', 'Prepare the shop details and share a secure signup invitation. The owner chooses their password.') + `<section class="panel"><form onsubmit="platformCreateInvite(event)"><div class="grid">${platformInput('Shop name *','shop_name','text','','required')}${platformInput('Owner email *','email','email','','required')}${platformInput('GST number *','gst','text','','required maxlength="15" pattern="[A-Za-z0-9]{15}"')}${platformInput('Phone *','phone','tel','','required minlength="10"')}<div class="field wide"><label>Shop address *<textarea name="address" required></textarea></label></div><div class="field wide" style="grid-column:1/-1"><label>Allowed workspaces</label>${platformAccessFields()}</div><div class="field"><label>Starting plan<select name="plan">${platformPlanOptions()}</select></label></div></div><div class="right"><button class="primary">Create invitation link</button></div></form><div id="platformInviteOutput" hidden></div></section><section class="panel"><h2>Pending invitations</h2>${platformInvites.length ? table(['Shop','Owner email','Access','Plan','Link expires'],platformInvites.map(i=>[esc(i.shop_name),esc(i.email),platformModules(i),esc(i.plan),platformDate(i.expires_at)])) : '<div class="empty">No pending shop invitations.</div>'}</section>`;
}
window.platformCreateInvite = async function(event) {
  event.preventDefault(); const f=new FormData(event.target); const {data,error}=await client.rpc('goldleaf_admin_prepare_shop',{p_details:{shop_name:f.get('shop_name'),email:f.get('email'),gst_number:f.get('gst'),address:f.get('address'),phone:f.get('phone'),plan:f.get('plan'),retail_enabled:f.has('retail'),wholesale_enabled:f.has('wholesale')}});
  if(error)return say(error.message); const output=document.getElementById('platformInviteOutput'); output.hidden=false; output.innerHTML='<p>Share this invitation privately with the shop owner. It expires in 7 days.</p><input readonly aria-label="New shop invitation" value="'+esc(platformLink()+'?shop_invite='+encodeURIComponent(data))+'">'; say('Shop invitation created.');
};
function platformPlansView() {
  return platformTop('Subscription plans','These plan details also appear on each shop’s account dashboard.') + '<div class="gl-sa-plans-grid">' + platformPlans.map(p=>`<section class="panel" style="margin-bottom:0;padding:14px"><form onsubmit="platformSavePlan(event)"><input type="hidden" name="code" value="${esc(p.code)}"><h2 style="margin-bottom:10px;font-size:15.5px">${esc(p.name)}</h2><div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px">${platformInput('Plan name','name','text',p.name,'required')}${platformInput('Price · ₹ (blank = contact)','price','number',p.price??'','min="0" step=".01"')}<div class="field wide" style="grid-column:1/-1"><label>Description<textarea name="description" rows="2" maxlength="500" style="width:100%">${esc(p.description)}</textarea></label></div></div><div class="right" style="margin-top:8px"><button class="primary" style="min-height:34px;padding:4px 12px;font-size:12px">💾 Save plan</button></div></form></section>`).join('') + '</div>';
}
window.platformSavePlan=async function(event){event.preventDefault();const f=new FormData(event.target);await platformMutation('goldleaf_admin_save_plan',{p_code:f.get('code'),p_name:f.get('name'),p_price:f.get('price')===''?null:n(f.get('price')),p_description:f.get('description')},'Plan details saved.');};
window.glLoginRole = window.glLoginRole || 'admin';
window.glSwitchLoginRole = function(role) {
  window.glLoginRole = role === 'staff' ? 'staff' : 'admin';
  document.querySelectorAll('.c2-tab[data-role]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.role === window.glLoginRole);
  });
  const lbl = document.getElementById('glLoginEmailLabel');
  const inp = document.getElementById('email');
  const btn = document.getElementById('glLoginSubmitBtn');
  if (lbl) lbl.textContent = window.glLoginRole === 'staff' ? 'Staff Counter Email' : 'Registered Email';
  if (inp) inp.placeholder = window.glLoginRole === 'staff' ? 'staff@showroom.com' : 'contact@showroom.com';
  if (btn) btn.textContent = window.glLoginRole === 'staff' ? 'Enter Staff Counter' : 'Enter Showroom';
};
window.glGetLoginRates = function() {
  let r = (typeof db !== 'undefined' && db?.rates) ? db.rates : {};
  if (!Number(r.gold24)) {
    try {
      const cached = JSON.parse(localStorage.getItem('goldleaf-cached-public-rates') || 'null');
      if (cached && Number(cached.gold24) > 0) r = cached;
    } catch {}
  }
  const g24 = Number(r.gold24) || 7850;
  const g22 = Number(r.gold22) || Math.round(g24 * 0.916);
  const slv = Number(r.silverBoard) || Number(r.silver) || 95;
  const fmtR = v => '₹' + Number(v).toLocaleString('en-IN', { maximumFractionDigits: 2 }) + '/g';
  return { g24: fmtR(g24), g22: fmtR(g22), slv: fmtR(slv) };
};
window.glRefreshLoginRates = async function() {
  try {
    if (client) {
      const res = await client.rpc('goldleaf_get_shared_rates');
      if (res?.data && Number(res.data.gold24) > 0) {
        db.rates = Object.assign({}, db.rates, res.data);
        localStorage.setItem('goldleaf-cached-public-rates', JSON.stringify(db.rates));
      }
    }
  } catch {}
  const rates = window.glGetLoginRates();
  const el24 = document.getElementById('glLoginRate24');
  const el22 = document.getElementById('glLoginRate22');
  const elSlv = document.getElementById('glLoginRateSilver');
  if (el24) el24.textContent = rates.g24;
  if (el22) el22.textContent = rates.g22;
  if (elSlv) elSlv.textContent = rates.slv;
  say('Live market rates refreshed.');
};
window.glBrandLogoSvg = '<svg class="gl-brand-crest-svg" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="glRoyalGold" x1="15" y1="10" x2="105" y2="110" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#FCE79C"/><stop offset="45%" stop-color="#D4AF37"/><stop offset="100%" stop-color="#9A711C"/></linearGradient></defs><circle cx="60" cy="60" r="54" stroke="url(#glRoyalGold)" stroke-width="2.2" stroke-dasharray="4 2" opacity="0.55"/><polygon points="60,8 96,23 111,60 96,97 60,112 24,97 9,60 24,23" stroke="url(#glRoyalGold)" stroke-width="2.5" fill="none"/><path d="M60 20L78 35L60 66L42 35L60 20Z" fill="url(#glRoyalGold)"/><path d="M42 35H78M60 20L51 35L60 66L69 35L60 20Z" stroke="#10231B" stroke-width="1.6"/><path d="M58 72C42 72 26 60 24 42C39 43 52 54 58 72Z" fill="url(#glRoyalGold)"/><path d="M62 72C78 72 94 60 96 42C81 43 68 54 62 72Z" fill="url(#glRoyalGold)"/><path d="M58 88C43 87 31 79 27 65C40 67 51 75 58 88Z" fill="url(#glRoyalGold)" opacity="0.88"/><path d="M62 88C77 87 89 79 93 65C80 67 69 75 62 88Z" fill="url(#glRoyalGold)" opacity="0.88"/><path d="M60 66V98" stroke="url(#glRoyalGold)" stroke-width="3" stroke-linecap="round"/><circle cx="60" cy="101" r="3" fill="#FCE79C"/></svg>';
function platformLoginView() {
  const signup = new URLSearchParams(location.search).has('signup') || !!window.goldleafShopInvite;
  const adminEntry = new URLSearchParams(location.search).has('admin') || /super-admin\.html$/i.test(location.pathname);
  const rates = window.glGetLoginRates();
  const isStaff = window.glLoginRole === 'staff';
  const subText = signup ? 'Showroom Registration • ERP' : adminEntry ? 'Super Admin • Platform Console' : 'Jewellery Atelier • ERP';
  const tabsHtml = signup
    ? '<div class="c2-tabs"><button type="button" class="c2-tab active" style="cursor:default">Register New Showroom</button></div>'
    : adminEntry
      ? '<div class="c2-tabs"><button type="button" class="c2-tab active" style="cursor:default">Super Admin Login</button></div>'
      : '<div class="c2-tabs" role="tablist" aria-label="Account role"><button type="button" class="c2-tab ' + (!isStaff ? 'active' : '') + '" data-role="admin" onclick="glSwitchLoginRole(\'admin\')">Shop Admin</button><button type="button" class="c2-tab ' + (isStaff ? 'active' : '') + '" data-role="staff" onclick="glSwitchLoginRole(\'staff\')">Staff Counter</button></div>';
  const emailLabel = signup ? 'Owner Email *' : adminEntry ? 'Super Admin Email' : (isStaff ? 'Staff Counter Email' : 'Registered Email');
  const emailPlaceholder = signup ? 'owner@showroom.com' : adminEntry ? 'admin@goldleaf.in' : (isStaff ? 'staff@showroom.com' : 'contact@showroom.com');
  const emailVal = (!signup && adminEntry) ? 'gengadharan28@gmail.com' : '';
  const passLabel = signup ? 'Choose Password *' : adminEntry ? 'Master Password' : 'Password';
  const submitLabel = signup ? 'Create Shop Account' : adminEntry ? 'Enter Super Admin' : (isStaff ? 'Enter Staff Counter' : 'Enter Showroom');
  const extraSignupFields = (signup && !window.goldleafShopInvite)
    ? '<div class="c2-signup-grid">'
      + '<div class="c2-group"><label class="c2-label" for="shopName">Shop Name *</label><input class="c2-input" id="shopName" name="shop_name" type="text" placeholder="Showroom Name" required></div>'
      + '<div class="c2-group"><label class="c2-label" for="shopGst">GST Number *</label><input class="c2-input" id="shopGst" name="gst" type="text" pattern="[A-Za-z0-9]{15}" maxlength="15" placeholder="15-digit GSTIN" required></div>'
      + '<div class="c2-group c2-wide"><label class="c2-label" for="shopPhone">Phone Number *</label><input class="c2-input" id="shopPhone" name="phone" type="tel" minlength="10" placeholder="10-digit mobile number" required></div>'
      + '<div class="c2-group c2-wide"><label class="c2-label" for="shopAddress">Showroom Address *</label><textarea class="c2-input" id="shopAddress" name="address" placeholder="Full street & city address" required></textarea></div>'
      + '</div>'
    : '';
  const footerLeft = signup
    ? '<span>Already registered? <a href="./">Sign in</a></span>'
    : adminEntry
      ? '<span><a href="./">← Showroom Login</a></span>'
      : '<span>New Showroom? <a href="?signup=1">Register shop</a></span>';
  return `<section class="c2-auth-card platform-login"><div class="c2-rate-bar"><div class="c2-rate-items"><span>24K <b id="glLoginRate24">${esc(rates.g24)}</b></span><span class="c2-rate-dot">•</span><span>22K <b id="glLoginRate22">${esc(rates.g22)}</b></span><span class="c2-rate-dot">•</span><span>Silver <b id="glLoginRateSilver">${esc(rates.slv)}</b></span></div><span class="c2-live-pill"><span class="c2-live-dot"></span>Live Rate</span></div><div class="c2-body"><div class="c2-header"><div class="c2-logo-mark" aria-hidden="true">${window.glBrandLogoSvg}</div><h1 class="c2-title">GOLDLEAF</h1><p class="c2-sub">${subText}</p></div>${tabsHtml}<form onsubmit="platformLogin(event)"><div class="c2-group"><label class="c2-label" id="glLoginEmailLabel" for="email">${emailLabel}</label><input class="c2-input" id="email" name="email" type="email" value="${esc(emailVal)}" placeholder="${emailPlaceholder}" autocomplete="username" required></div><div class="c2-group"><label class="c2-label" for="password">${passLabel}</label><input class="c2-input" id="password" name="password" type="password" placeholder="••••••••••••" autocomplete="${signup ? 'new-password' : 'current-password'}" required minlength="${signup ? 12 : 8}"></div>${extraSignupFields}<input id="url" hidden value="${esc(db.cloud.url)}"><input id="key" hidden value="${esc(db.cloud.key)}"><button type="submit" id="glLoginSubmitBtn" class="c2-btn primary">${submitLabel}</button><p id="cloudMsg" class="c2-msg" role="status">${esc(platformError)}</p></form><div class="c2-links">${footerLeft}<a href="javascript:void(0)" onclick="glRefreshLoginRates()">Refresh Rates</a></div></div></section>`;
}
window.platformLoginView = platformLoginView;
window.platformLogin=async function(event){event.preventDefault();await window.auth(new URLSearchParams(location.search).has('signup')||window.goldleafShopInvite?'signup':'login');};
window.settingsView=function(){return platformBaseSettings().replace(/<section class="panel goldleaf-admin">[\s\S]*?(?=<section class="panel"><h2>Products<\/h2>)/,'');};
window.header=function(sub,buttons=''){let html=platformBaseHeader(sub,buttons);if(session&&goldleafContext){if(!goldleafContext.retail_enabled&&!goldleafContext.is_super_admin)html=html.replace(/<button[^>]*onclick="setWorkspaceMode\('retail'\)"[^>]*>Retail<\/button>/,'');if(!goldleafContext.wholesale_enabled&&!goldleafContext.is_super_admin)html=html.replace(/<button[^>]*onclick="setWorkspaceMode\('wholesale'\)"[^>]*>Wholesale<\/button>/,'');if(page==='Dashboard')html=html.replace('<div class="header-actions">','<div class="header-actions">'+platformQuickSignOut());}return html;};
window.setWorkspaceMode=function(mode){if(session&&goldleafContext&&!goldleafContext.is_super_admin&&!goldleafContext[mode+'_enabled'])return say('This workspace has not been enabled by Super Admin.');return platformBaseSetMode(mode);};
function platformViewStateKey(){return 'goldleaf-view-'+(goldleafContext?.shop_id||session?.user?.id||'');}
window.goldleafRememberView=function(){if(!session||!goldleafContext||goldleafContext.is_super_admin)return;try{localStorage.setItem(platformViewStateKey(),JSON.stringify({page,workspaceMode,retailSection:localStorage.getItem('goldleaf-retail-section')||'Bill'}));}catch{}}
window.setWorkspaceMode=function(mode){if(session&&goldleafContext&&!goldleafContext.is_super_admin&&!goldleafContext[mode+'_enabled'])return say('This workspace has not been enabled by Super Admin.');const result=platformBaseSetMode(mode);goldleafRememberView();return result;};
window.go=function(target){if(!session){return render();}if(target==='Super Admin')return platformOpen();if(session&&goldleafContext&&!goldleafContext.is_super_admin){if(/^Customer/.test(target)&&!goldleafContext.retail_enabled||/^Party/.test(target)&&!goldleafContext.wholesale_enabled)return say('Ask Super Admin to enable this workspace.');}const result=platformBaseGo(target);goldleafRememberView();return result;};
const platformOriginalDash=window.dash;
window.dash=function(){
  let html=platformOriginalDash().replace(/<section class="panel goldleaf-plan-card">[\s\S]*?<\/section>/g,'');
  if(session&&goldleafContext){
    const c=goldleafContext,maxSc=Math.max(1,Number(c.user_seats)>0?Number(c.user_seats):Number(c.owner_seats||1)),curSc=window.glScreenState?.activeCount||1,text=[c.shop_name,c.plan+' · '+c.subscription_status,'Expires '+platformDate(c.expires_at),'Access: '+platformModules(c),`Screens: ${curSc}/${maxSc} (extra screens need subscription)`,c.plan_description,c.plan_price!=null?rateMoney(c.plan_price):'Contact Super Admin for pricing'].filter(Boolean).join('  ·  ');
    html+='<div class="platform-subscription-runner" role="note" aria-label="Shop subscription" tabindex="0"><span class="subscription-readable">'+esc(text)+'</span><div class="subscription-ticker" aria-hidden="true" style="--ticker-duration:'+Math.max(28,Math.ceil(text.length/4))+'s"><span>'+esc(text)+'</span><span>'+esc(text)+'</span></div></div>';
  }
  return html;
};
window.render=function(){
  const urlParams=new URLSearchParams(location.search);
  const adminLink=urlParams.has('admin')||/super-admin\.html$/i.test(location.pathname),signupLink=urlParams.has('signup')||!!window.goldleafShopInvite;
  if(!session && (urlParams.has('demo') || urlParams.has('chit') || localStorage.getItem('goldleaf_demo_active') === '1')){
    session = { user: { id: 'demo-shop-1', email: 'owner@goldleaf.com' }, access_token: 'demo' };
    goldleafContext = {
      shop_id: 'demo-shop-1',
      role: window.glLoginRole === 'staff' ? 'staff' : 'owner',
      has_access: true,
      is_super_admin: false,
      retail_enabled: true,
      wholesale_enabled: true,
      shop_name: 'Goldleaf Jewellery Atelier',
      shop_modules: platformGetModulePrefs('demo-shop-1').modules
    };
    db = init();
    try {
      db = Object.assign(db, JSON.parse(localStorage.getItem(platformStorageKey()) || 'null'));
    } catch {}
    ensureExtendedData();
    setCloudStatus('Demo · this device');
    workspaceMode = 'retail';
    localStorage.setItem('goldleaf_demo_active', '1');
    localStorage.setItem('goldleaf-workspace-mode', 'retail');
    if(urlParams.has('admin')){
      goldleafContext.is_super_admin = true;
      if(!goldleafAdminShops.length){
        goldleafAdminShops = [
          { id:'demo-shop-1', shop_name:'Goldleaf Jewellery Atelier', email:'owner@goldleaf.com', phone:'9840011223', gst_number:'33AABCG1234F1Z5', address:'T. Nagar, Chennai', plan:'yearly', subscription_status:'active', retail_enabled:true, wholesale_enabled:true, shared_rates_enabled:true, jewel_loan_enabled:true, owner_count:1, owner_seats:2, member_count:4, user_seats:10, payment_count:1, total_paid:24000, created_at:new Date(Date.now()-86400000*45).toISOString(), expires_at:new Date(Date.now()+86400000*320).toISOString() },
          { id:'demo-shop-2', shop_name:'Sri Mahalakshmi Jewellers', email:'admin@srimahalakshmi.in', phone:'9443211009', gst_number:'33AAECS5566K1Z2', address:'Cross Cut Rd, Coimbatore', plan:'trial', subscription_status:'trial', retail_enabled:true, wholesale_enabled:false, shared_rates_enabled:true, jewel_loan_enabled:false, owner_count:1, owner_seats:1, member_count:1, user_seats:3, payment_count:0, total_paid:0, created_at:new Date(Date.now()-86400000*3).toISOString(), expires_at:new Date(Date.now()+86400000*4).toISOString() }
        ];
      }
      platformPage = platformPage || 'Dashboard';
    } else if(!page || page === 'Dashboard' || urlParams.has('chit')) page = 'Chit';
  }
  if(!session&&!window.goldleafAuthReady){document.body.classList.add('gl-auth-active');document.getElementById('nav').innerHTML='';document.getElementById('app').innerHTML='<div class="gl-boot-state" role="status" aria-live="polite"><span class="gl-boot-dot" aria-hidden="true"></span><span>Opening Goldleaf…</span></div>';return;}
  if(!session){document.body.classList.add('gl-auth-active');document.body.classList.remove('rb-active','rc-active','compact-customer-sale');document.getElementById('nav').innerHTML='<button class="active">'+(signupLink?'Shop registration':adminLink?'Super Admin':'Sign in')+'</button>';document.getElementById('app').innerHTML=platformLoginView();return;}document.body.classList.remove('gl-auth-active');
  if(session&&!goldleafContext){document.getElementById('nav').innerHTML='';document.getElementById('app').innerHTML=platformTop('Loading your account','Checking your shop and access permissions…')+'<section class="panel"><p role="status">'+esc(platformError||'Connecting to Goldleaf cloud…')+'</p><button onclick="platformRefresh()">Try again</button><button onclick="platformSignOut()">Sign out</button></section>';return;}
  if(session&&goldleafContext){
    if(platformLoadedUser!==session.user.id){platformLoadedUser=session.user.id;if(goldleafContext.is_super_admin)platformPage='Dashboard';else{platformPage='';let saved=null;try{saved=JSON.parse(localStorage.getItem(platformViewStateKey())||'null')}catch{}if(saved&&['retail','wholesale'].includes(saved.workspaceMode)&&goldleafContext[saved.workspaceMode+'_enabled']){workspaceMode=saved.workspaceMode;if(typeof saved.page==='string'&&saved.page.length<80)page=saved.page;if(saved.retailSection)localStorage.setItem('goldleaf-retail-section',saved.retailSection)}else if(goldleafContext.retail_enabled&&!goldleafContext.wholesale_enabled)workspaceMode='retail';else if(goldleafContext.wholesale_enabled)workspaceMode='wholesale';}if(!goldleafContext.is_super_admin)window.history.replaceState(null,'',platformLink());}
    if(goldleafContext.is_super_admin){if(!platformPage)platformPage='Dashboard';platformNav(platformPage);let html=platformPage==='Shops & access'?platformShops():platformPage==='Create shop'?platformCreateShop():platformPage==='Users & seats'?platformUsersView():platformPage==='Roles & permissions'?platformRolesView():platformPage==='Payments'?platformPaymentsView():platformPage==='Subscription plans'?platformPlansView():platformPage==='Shared rates'?platformTop('Shared rates','Save rates here to update every shop’s Rate Book.')+rateBookView().replace(/^[\s\S]*?<\/header>/,''):platformPage==='Announcements'?platformAnnouncementsView():platformPage==='Audit & security'?platformAuditView():platformPage==='Platform reports'?platformReportsView():platformDashboard();document.getElementById('app').innerHTML=html+(platformError?'<section class="panel" role="alert">'+esc(platformError)+'</section>':'')+'<footer class="app-version">Goldleaf v'+(window.GOLDLEAF_VERSION||'2.28.0')+'</footer>';return;}
    if(!goldleafContext.is_super_admin&&(!goldleafContext.has_access||!goldleafContext.retail_enabled&&!goldleafContext.wholesale_enabled)){document.getElementById('nav').innerHTML='<button class="active">My subscription</button><button onclick="platformRefresh(true)">Refresh access</button><button onclick="platformSignOut()">Sign out</button>';document.getElementById('app').innerHTML=platformTop(goldleafContext.has_access?'Waiting for workspace approval':'Subscription needs renewal',goldleafContext.shop_name)+`<section class="panel"><h2>${esc(goldleafContext.plan)} plan</h2><p>Expires ${platformDateTime(goldleafContext.expires_at)} · Status: <b>${esc(goldleafContext.subscription_status||'trial')}</b> · Workspaces: <b>${platformModules(goldleafContext)}</b></p><p>${esc(goldleafContext.plan_description||'')}</p><p>${goldleafContext.has_access?'Your shop is registered. Super Admin will enable Retail, Wholesale, or both.':'Your records remain saved. Ask Super Admin to extend validity / apply renewal (changing Account status without extending the expiry date will still show expired).'}</p><div class="platform-subscription"><button type="button" class="primary" onclick="platformRefresh(true)">↻ Refresh access</button><a href="mailto:gengadharan28@gmail.com">Contact Super Admin</a></div></section>`;return;}
    if(!goldleafContext.is_super_admin && window.glScreenState && window.glScreenState.checked && !window.glScreenState.allowed){
      const st = window.glScreenState;
      const myEmail = String(session?.user?.email || '').toLowerCase();
      const ownScreens = (st.screens || []).filter(sc => !myEmail || String(sc.user_email || '').toLowerCase() === myEmail);
      const listHtml = (st.screens || []).map((sc, idx) => {
        const isOwn = !myEmail || String(sc.user_email || '').toLowerCase() === myEmail;
        return `<li style="padding:8px 10px;border:1px solid var(--line);border-radius:8px;margin-bottom:6px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px"><span><b>Screen #${idx + 1}</b> · ${sc.app_type === 'apk' ? '📱 Android App' : '💻 Web Browser'} (${esc(sc.device_label || 'Device')}) · ${esc(sc.user_email || '')}</span><span style="display:inline-flex;align-items:center;gap:8px"><span class="muted">Active ${platformDateTime(sc.last_seen_at)}</span>${isOwn && sc.screen_id ? `<button type="button" style="min-height:28px;padding:2px 9px;font-size:11.5px;border-radius:7px;border:1px solid #d97706;background:#fffbeb;color:#92400e;font-weight:750;cursor:pointer" onclick="glTakeOverScreenSlot('${esc(sc.screen_id)}')">🔄 Use Here</button>` : ''}</span></li>`;
      }).join('');
      const reqSubject = encodeURIComponent(`Extra Screen Subscription Request — ${goldleafContext.shop_name || 'Shop'}`);
      const reqBody = encodeURIComponent(`Hello Super Admin,\n\nWe need extra concurrent screens for ${goldleafContext.shop_name || 'our shop'}.\nCurrent allowed screens: ${st.maxScreens}\nCurrently open screens: ${st.activeCount}\nPlease upgrade our screen subscription.\n`);
      document.getElementById('nav').innerHTML='<button class="active">🔒 Screen Limit</button><button onclick="glClaimScreenSlot(true)">↻ Check Free Slot</button><button onclick="platformSignOut()">↪ Sign out</button>';
      document.getElementById('app').innerHTML = platformTop('Extra Screen Subscription Needed', goldleafContext.shop_name)
        + `<section class="panel" style="border-left:4px solid #d97706">`
        + `<h2 style="margin-top:0;color:#b45309">🔒 Screen Limit Reached (${st.activeCount} / ${st.maxScreens} Screens Active)</h2>`
        + `<p style="font-size:14px;line-height:1.55">Your current plan allows only <b>${st.maxScreens} active screen${st.maxScreens === 1 ? '' : 's'}</b> at the same time on website or mobile app. <b>Every extra screen requires an additional screen subscription.</b></p>`
        + `<p class="muted">If you previously closed this app or switched browsers, click <b>Switch to This Screen</b> below to release your previous stale slot immediately, or close another open device and click <b>Check Free Slot</b>.</p>`
        + (listHtml ? `<div style="margin:14px 0"><div style="font-size:12px;font-weight:700;text-transform:uppercase;color:var(--muted);margin-bottom:8px">Currently Open Screens (${st.activeCount})</div><ul style="list-style:none;padding:0;margin:0">${listHtml}</ul></div>` : '')
        + `<div class="platform-subscription" style="margin-top:16px;display:flex;gap:8px;flex-wrap:wrap">`
        + (ownScreens.length && ownScreens[0].screen_id ? `<button type="button" class="primary" onclick="glTakeOverScreenSlot('${esc(ownScreens[0].screen_id)}')">🔄 Switch to This Screen</button>` : '')
        + `<button type="button" class="${ownScreens.length ? '' : 'primary'}" onclick="glClaimScreenSlot(true)">↻ Check Free Slot</button><a class="button" style="display:inline-flex;align-items:center;padding:8px 14px;border-radius:8px;border:1px solid #059669;background:#ecfdf5;color:#065f46;font-weight:700;text-decoration:none" href="mailto:gengadharan28@gmail.com?subject=${reqSubject}&body=${reqBody}">📞 Request Extra Screen Subscription</a><button type="button" class="platform-sign-out" onclick="platformSignOut()">↪ Sign out</button></div>`
        + `</section>`;
      return;
    }
    if(!goldleafContext.is_super_admin&&!goldleafContext[workspaceMode+'_enabled']){workspaceMode=goldleafContext.retail_enabled?'retail':'wholesale';page='Dashboard';}
  }
  platformBaseRender();
  if(goldleafContext?.is_super_admin){const nav=document.getElementById('nav');nav.insertAdjacentHTML('beforeend','<button onclick="platformOpen()">◈ Super Admin</button>');nav.querySelector('#moreMenu')?.insertAdjacentHTML('beforeend','<button onclick="platformOpen()">Super Admin</button>');}
};
window.goldleafShopInvite=new URLSearchParams(location.search).get('shop_invite')||'';
// Keep local records bound to the shop that created them. A different login
// starts from its own cloud ledger rather than importing this browser's records.
function platformStorageKey(){return goldleafContext?.shop_id?'goldleaf-shop-'+goldleafContext.shop_id:'';}
function platformReadShopCache(shopId){
  try{
    const cached=JSON.parse(localStorage.getItem('goldleaf-shop-'+shopId)||'null');
    if(!cached||cached.cacheVersion!==2||cached.shop_id!==shopId||cached.user_id!==session?.user?.id||!cached.payload||typeof cached.payload!=='object')return null;
    return cached.payload;
  }catch{return null}
}
function platformWriteShopCache(){
  const key=platformStorageKey();
  if(!key||!session?.user?.id||platformIsDemo())return;
  localStorage.setItem(key,JSON.stringify({cacheVersion:2,shop_id:goldleafContext.shop_id,user_id:session.user.id,payload:db,saved_at:new Date().toISOString()}));
}
let platformLedgerShop='';
const GL_CTX_CACHE_KEY='goldleaf-ctx-v2';
function platformWriteContextCache(){
  if(!session?.user?.id||!goldleafContext||platformIsDemo())return;
  try{
    localStorage.setItem(GL_CTX_CACHE_KEY,JSON.stringify({
      v:2,
      user_id:session.user.id,
      context:goldleafContext,
      updated_at:v2LastCloudUpdatedAt||'',
      admin:goldleafContext.is_super_admin?{
        shops:goldleafAdminShops,
        invites:platformInvites,
        plans:platformPlans,
        loans:[...platformLoanEntitlements.entries()]
      }:null
    }));
  }catch{}
}
window.glTryInstantHydrate=function(sess){
  if(!sess?.user?.id||platformIsDemo())return false;
  try{
    const raw=JSON.parse(localStorage.getItem(GL_CTX_CACHE_KEY)||'null');
    if(!raw||raw.v!==2||raw.user_id!==sess.user.id||!raw.context)return false;
    goldleafContext=raw.context;
    if(raw.updated_at)v2LastCloudUpdatedAt=raw.updated_at;
    if(goldleafContext.is_super_admin&&raw.admin){
      goldleafAdminShops=Array.isArray(raw.admin.shops)?raw.admin.shops:[];
      platformInvites=Array.isArray(raw.admin.invites)?raw.admin.invites:[];
      platformPlans=Array.isArray(raw.admin.plans)?raw.admin.plans:[];
      platformLoanEntitlements.clear();
      for(const [k,val] of raw.admin.loans||[])platformLoanEntitlements.set(k,!!val);
    }
    if(goldleafContext.shop_id){
      const local=platformReadShopCache(goldleafContext.shop_id);
      if(local){
        db=Object.assign(init(),local);
        ensureExtendedData();
        window.glIndexExistingRecordIds?.();
        platformLedgerShop=goldleafContext.shop_id;
      }
      try{
        const sr=JSON.parse(localStorage.getItem('goldleaf-cached-public-rates')||'null');
        if(sr&&typeof sr==='object'){
          window.platformIngestCloudModulePrefs?.(sr._shopModulePrefs);
          if(Number(sr.gold24)>0){
            db.sharedRates=sr;
            if(typeof glApplySharedOrShopRates==='function')glApplySharedOrShopRates(sr);
            else if(goldleafContext.shared_rates_enabled!==false)db.rates=Object.assign({},sr);
          }
        }else{
          window.platformIngestCloudModulePrefs?.(null);
        }
      }catch{}
      window.glApplySavedAppearance?.();
      setCloudStatus('Cloud · '+(goldleafContext.shop_name||sess.user.email));
    }
    return true;
  }catch{return false;}
};
window.GL_BRANCH_SCOPED_KINDS = new Set([
  'retail-tagging','retail-lot','retail-estimate','purchase','retail-purchase','bill-entry',
  'old-purchase','purchase-return','old-return','payment','retail-chit-mapping','retail-chit-entry',
  'retail-order','retail-repair','retail-visitor','retail-crm-lead','retail-gift-voucher',
  'retail-issue-voucher','retail-receipt-voucher','retail-metal-voucher','retail-stock-journal',
  'retail-expense','retail-journal','retail-contra','retail-bill-entry','retail-stock-verification',
  'retail-gift-purchase','retail-gift-tag','retail-jewel-loan-draft','retail-jewel-loan-interest',
  'retail-jewel-loan-redemption','retail-jewel-loan-notice','retail-jewel-loan-auction','retail-ledger'
]);
const _glKnownRecordIds = new Set();
window.glIndexExistingRecordIds = function() {
  if (typeof db !== 'object' || !db) return;
  for (const key of ['sales', 'payments', 'customers', 'retailDocuments']) {
    for (const row of db[key] || []) {
      if (row && row.id) _glKnownRecordIds.add(String(row.id));
    }
  }
};
window.glHeadOfficeBranch = function() {
  const brs = typeof window.glBranches === 'function' ? window.glBranches() : [];
  return brs.find(b => b && b.isHeadOffice) || brs[0] || {
    id: 'branch-main',
    name: (typeof goldleafContext !== 'undefined' && goldleafContext?.shop_name) || 'Head Office',
    code: 'HO-01',
    isHeadOffice: true
  };
};
window.glRecordBranchId = function(rec) {
  if (!rec) return window.glHeadOfficeBranch().id;
  if (rec.branchId) return rec.branchId;
  return window.glHeadOfficeBranch().id;
};
window.glRecordBranchLabel = function(rec) {
  if (rec?.branchCode || rec?.branchName) return rec.branchCode || rec.branchName;
  const bid = window.glRecordBranchId(rec);
  const brs = typeof window.glBranches === 'function' ? window.glBranches() : [];
  const found = brs.find(b => b.id === bid);
  return found ? (found.code || found.name) : 'HO';
};
window.glGetLockedStaffBranch = function() {
  try {
    if (!window.glShopHasFeature?.('multi_branch')) return null;
    const cfg = window.glShopMultiBranchConfig?.() || {};
    if (cfg.branchUserLock === false) return null;
    const email = String(session?.user?.email || '').trim().toLowerCase();
    if (!email || goldleafContext?.is_super_admin) return null;
    const users = (db?.retailDocuments || []).filter(d => d && (d.kind === 'retail-master-item' || d.type === 'retail-master-item') && d.masterCat === 'Login Users');
    const me = users.find(u => String(u.code || '').trim().toLowerCase() === email);
    if (!me || !me.metalType || me.metalType === 'All Branches') return null;
    const brs = typeof window.glBranches === 'function' ? window.glBranches() : [];
    return brs.find(b => b.name === me.metalType || b.id === me.metalType) || null;
  } catch { return null; }
};
window.glEffectiveActiveBranchId = function() {
  if (!window.glShopHasFeature?.('multi_branch')) return '__ALL__';
  const locked = window.glGetLockedStaffBranch();
  if (locked) return locked.id;
  return window.glActiveBranchId || '__ALL__';
};
window.glMatchesActiveBranch = function(rec, kindHint = '') {
  if (!rec) return false;
  if (!window.glShopHasFeature?.('multi_branch')) return true;
  const activeId = window.glEffectiveActiveBranchId();
  if (!activeId || activeId === '__ALL__') return true;
  const k = kindHint || rec.kind || rec.type || '';
  if (k && !window.GL_BRANCH_SCOPED_KINDS.has(k)) {
    if (k === 'customer') {
      const cfg = window.glShopMultiBranchConfig?.() || {};
      if (cfg.isolationMode === 'shared_masters') return true;
    } else {
      return true;
    }
  }
  const recBid = window.glRecordBranchId(rec);
  return recBid === activeId;
};
window.glFilterByBranch = function(rows, kindHint = '') {
  if (!Array.isArray(rows)) return [];
  if (!window.glShopHasFeature?.('multi_branch')) return rows;
  const activeId = window.glEffectiveActiveBranchId();
  if (!activeId || activeId === '__ALL__') return rows;
  return rows.filter(r => window.glMatchesActiveBranch(r, kindHint));
};
window.glStampNewBranchRecords = function() {
  if (typeof db !== 'object' || !db) return;
  const mbOn = !!window.glShopHasFeature?.('multi_branch');
  const cfg = mbOn ? (window.glShopMultiBranchConfig?.() || {}) : {};
  const activeId = mbOn ? window.glEffectiveActiveBranchId() : '__ALL__';
  const brs = typeof window.glBranches === 'function' ? window.glBranches() : [];
  const targetBr = (activeId && activeId !== '__ALL__') ? (brs.find(b => b.id === activeId) || window.glHeadOfficeBranch()) : window.glHeadOfficeBranch();
  const stampRow = (row, allowPrefix = false) => {
    if (!row || !row.id) return;
    const rid = String(row.id);
    if (!row.branchId && !_glKnownRecordIds.has(rid)) {
      if (mbOn) {
        row.branchId = targetBr.id;
        row.branchName = targetBr.name;
        row.branchCode = targetBr.code || '';
        if (allowPrefix && cfg.separateNumbering !== false && !targetBr.isHeadOffice && targetBr.invoicePrefix && row.documentNo && !String(row.documentNo).startsWith(targetBr.invoicePrefix)) {
          row.documentNo = targetBr.invoicePrefix + String(row.documentNo);
        }
      }
    }
    _glKnownRecordIds.add(rid);
  };
  for (const s of db.sales || []) stampRow(s, true);
  for (const p of db.payments || []) stampRow(p, false);
  if (mbOn && cfg.isolationMode !== 'shared_masters') {
    for (const c of db.customers || []) stampRow(c, false);
  }
  for (const d of db.retailDocuments || []) {
    const k = d && (d.kind || d.type);
    if (k && window.GL_BRANCH_SCOPED_KINDS.has(k)) stampRow(d, k === 'retail-estimate');
    else if (d && d.id) _glKnownRecordIds.add(String(d.id));
  }
};
const platformPreviousSave=window.save;
const platformPreviousAuthForm=window.authForm;
window.authForm=function(){if(session){window.glResetTenantRuntimeState?.();goldleafContext=null;platformLoadedUser='';platformLedgerShop='';localStorage.removeItem(GL_CTX_CACHE_KEY);}return platformPreviousAuthForm();};
window.save = function () {
  window.glStampNewBranchRecords();
  if (platformIsDemo()) {
    localStorage.setItem(platformStorageKey(), JSON.stringify(db));
    return;
  }
  if (db.recordsResetToken) {
    for (const key of ['parties', 'customers', 'sales', 'payments', 'retailSuppliers', 'retailDocuments']) {
      for (const row of db[key] || []) row.recordsResetToken = db.recordsResetToken;
    }
  }
  const result = platformPreviousSave();
  if (session && platformStorageKey()) platformWriteShopCache();
  localStorage.removeItem(dbkey);
  return result;
};
function platformStoreLedger(){platformWriteShopCache();localStorage.removeItem(dbkey);}
function platformAdoptCloudReset(payload){
  if(!payload?.recordsResetToken||payload.recordsResetToken===db.recordsResetToken)return false;
  db=Object.assign(init(),payload);ensureExtendedData();edit=null;
  localStorage.removeItem('goldleaf-device-backup-before-shop-login');
  localStorage.removeItem(V2_CLOUD_PENDING_KEY);platformStoreLedger();return true;
}
window.glLastContextSyncAt = window.glLastContextSyncAt || 0;
function glUiSyncSignature() {
  try {
    return JSON.stringify({
      r: db.rates || {},
      sr: db.sharedRates || {},
      pdf: [db.pdfSettings?.retail?.updatedAt || '', db.pdfSettings?.retail?.uiThemeShopDefault?.broadcastId || '', db.pdfSettings?.retail?.uiThemeShopDefault?.savedAt || 0],
      p: (db.parties || []).length,
      c: (db.customers || []).length,
      s: (db.sales || []).length,
      pay: (db.payments || []).length,
      rd: (db.retailDocuments || []).map(d => [d.id, d.updatedAt || d.createdAt || '']),
      rs: (db.retailSuppliers || []).length,
      wl: (db.wholesaleLots || []).length,
      wps: (db.wholesalePacketSales || []).length,
      wpr: (db.wholesalePacketReturns || []).length,
      ctx: goldleafContext ? [goldleafContext.has_access, goldleafContext.retail_enabled, goldleafContext.wholesale_enabled, goldleafContext.shared_rates_enabled, goldleafContext.shop_name, goldleafContext.shop_modules || null] : null,
      scr: window.glScreenState ? !!window.glScreenState.allowed : true
    });
  } catch (_) {
    return String(Date.now());
  }
}
window.pullCloud=async function(){
  if(!session||!client||v2CloudBusy||platformIsDemo())return;
  v2CloudBusy=true;
  const previous=goldleafContext;
  const beforeSig=glUiSyncSignature();
  try{
    const context=await client.rpc('goldleaf_my_context');if(context.error)throw context.error;
    goldleafContext=context.data;
    if(goldleafContext&&typeof goldleafContext.jewel_loan_enabled!=='boolean'&&typeof previous?.jewel_loan_enabled==='boolean'){
      goldleafContext.jewel_loan_enabled=previous.jewel_loan_enabled;
    }
    if(!goldleafContext?.shop_id&&!goldleafContext?.is_super_admin)throw new Error('This login does not have a shop. Contact Super Admin.');
    const needsLedger=goldleafContext.has_access&&(goldleafContext.retail_enabled||goldleafContext.wholesale_enabled);
    const adminRequests=goldleafContext.is_super_admin
      ? Promise.all([client.rpc('goldleaf_admin_list_shops'),client.rpc('goldleaf_admin_list_onboarding'),client.rpc('goldleaf_list_plans'),client.from('goldleaf_jewel_loan_access').select('shop_id,enabled'),client.rpc('goldleaf_sri_renuga_portal_access'),client.rpc('goldleaf_admin_list_screens')])
      : Promise.resolve(null);
    const [shared,response,adminResponses]=await Promise.all([
      client.rpc('goldleaf_get_shared_rates'),
      needsLedger?client.rpc('goldleaf_read_ledger'):Promise.resolve(null),
      adminRequests
    ]);
    if(adminResponses){
      platformSetupSecurityRealtime();
      setTimeout(()=>window.glSyncNativeAndroidAlerts?.(),150);
      const [shops,onboarding,plans,loanAccess,customerAccess,activeScreensRes]=adminResponses;
      if(!activeScreensRes?.error && Array.isArray(activeScreensRes?.data)) window.platformActiveScreens = activeScreensRes.data;
      if(!platformCustomerAppSaving&&typeof customerAccess?.data?.enabled==='boolean')platformCustomerAppEnabled=customerAccess.data.enabled;
      for(const result of [shops,onboarding,plans])if(result.error)throw result.error;
      [goldleafAdminShops,platformInvites,platformPlans]=[shops,onboarding,plans].map(result=>result.data||[]);
      platformLoanEntitlements.clear();
      for(const s of goldleafAdminShops)if(typeof s.jewel_loan_enabled==='boolean')platformLoanEntitlements.set(s.id,s.jewel_loan_enabled);
      if(!loanAccess.error){for(const row of loanAccess.data||[])platformLoanEntitlements.set(row.shop_id,!!row.enabled);}
    }
    platformWriteContextCache();
    if(shared.error)throw shared.error;
    window.platformIngestCloudModulePrefs?.(shared.data?._shopModulePrefs);
    window.setupGlobalEntitlementsRealtime?.();
    if(shared.data&&Number(shared.data.gold24)>0 && goldleafContext?.shared_rates_enabled!==false)try{localStorage.setItem('goldleaf-cached-public-rates',JSON.stringify(shared.data));}catch{}
    if(!goldleafContext.has_access||!goldleafContext.retail_enabled&&!goldleafContext.wholesale_enabled){db.rates=shared.data||{};platformError='';setCloudStatus((goldleafContext.has_access?'Awaiting workspace · ':'Subscription expired · ')+(goldleafContext.shop_name||session.user.email));if(glUiSyncSignature()!==beforeSig)render();return;}
    if(response.error)throw response.error;
    const remote=response.data||{},shop=goldleafContext.shop_id;
    const unchangedHydrated=!!(previous&&platformLedgerShop===shop&&v2LastCloudUpdatedAt&&remote.updated_at&&v2LastCloudUpdatedAt===remote.updated_at&&localStorage.getItem(V2_CLOUD_PENDING_KEY)!=='1'&&previous.retail_enabled===goldleafContext.retail_enabled&&previous.wholesale_enabled===goldleafContext.wholesale_enabled&&previous.jewel_loan_enabled===goldleafContext.jewel_loan_enabled&&previous.shared_rates_enabled===goldleafContext.shared_rates_enabled&&JSON.stringify(db.sharedRates||{})===JSON.stringify(shared.data||{}));
    const resetApplied=platformAdoptCloudReset(remote.payload);
    if(platformLedgerShop!==shop){
      window.glResetTenantRuntimeState?.();
      localStorage.removeItem('goldleaf-device-backup-before-shop-login');
      const local=platformReadShopCache(shop);
      db=local&&(!remote.payload?.recordsResetToken||local.recordsResetToken===remote.payload.recordsResetToken)?v2MergeCloudLedgers(remote.payload,local,true):Object.assign(init(),remote.payload||{});
      platformLedgerShop=shop;if(JSON.stringify(db)!==JSON.stringify(remote.payload||{}))localStorage.setItem(V2_CLOUD_PENDING_KEY,'1');
    }else if(previous?.retail_enabled!==goldleafContext.retail_enabled||previous?.wholesale_enabled!==goldleafContext.wholesale_enabled){db=Object.assign(init(),remote.payload||{});localStorage.removeItem(V2_CLOUD_PENDING_KEY);}
    else if(!unchangedHydrated){const pending=localStorage.getItem(V2_CLOUD_PENDING_KEY)==='1';db=v2MergeCloudLedgers(remote.payload,db,pending);if(JSON.stringify(db.retailDocuments||[])!==JSON.stringify(remote.payload?.retailDocuments||[])||JSON.stringify(db.retailSuppliers||[])!==JSON.stringify(remote.payload?.retailSuppliers||[])||JSON.stringify(db.wholesaleLots||[])!==JSON.stringify(remote.payload?.wholesaleLots||[])||JSON.stringify(db.wholesalePacketSales||[])!==JSON.stringify(remote.payload?.wholesalePacketSales||[])||JSON.stringify(db.shopRates||null)!==JSON.stringify(remote.payload?.shopRates||null)||JSON.stringify(db.pdfSettings?.retail?.uiThemeShopDefault||null)!==JSON.stringify(remote.payload?.pdfSettings?.retail?.uiThemeShopDefault||null))localStorage.setItem(V2_CLOUD_PENDING_KEY,'1');}
    ensureExtendedData();window.glIndexExistingRecordIds?.();window.glApplyCustomBillFormatCss?.();window.glApplySavedAppearance?.();db.sharedRates=shared.data||{};if(typeof glApplySharedOrShopRates==='function')glApplySharedOrShopRates(db.sharedRates);else db.rates=goldleafContext?.shared_rates_enabled!==false?Object.assign({},db.sharedRates):(db.shopRates?.enabled?Object.assign({},db.shopRates):db.rates);window.glRefreshLiveRateBar?.();if(goldleafContext?.shared_rates_enabled===false && db.shopRates?.enabled && Number(db.shopRates.gold24)>0){try{localStorage.setItem('goldleaf-cached-public-rates',JSON.stringify(Object.assign({},db.shopRates,shared.data?._shopModulePrefs?{_shopModulePrefs:shared.data._shopModulePrefs}:{})));}catch{}}v2LastCloudUpdatedAt=remote.updated_at||'';window.glLastContextSyncAt=Date.now();platformStoreLedger();platformWriteContextCache();platformError='';
    if (!goldleafContext.is_super_admin && typeof window.glClaimScreenSlot === 'function') await window.glClaimScreenSlot(false);
    if (typeof window.setupGoldleafRealtimeSync === 'function') window.setupGoldleafRealtimeSync();
    setCloudStatus(localStorage.getItem(V2_CLOUD_PENDING_KEY)==='1'?'Entry saved here · waiting to sync':'Cloud · '+goldleafContext.shop_name);
    const dataChanged = glUiSyncSignature() !== beforeSig;
    const bootRendered = !!window.__glSyncHydrated && !previous && !resetApplied;
    const ctxChanged = previous?.has_access!==goldleafContext.has_access||previous?.retail_enabled!==goldleafContext.retail_enabled||previous?.wholesale_enabled!==goldleafContext.wholesale_enabled||(window.glScreenState&&!window.glScreenState.allowed);
    if(resetApplied||(!unchangedHydrated&&dataChanged&&!v2HasFocusedEdit())||(!bootRendered&&!previous)||ctxChanged)render();
  }catch(error){window.glLastContextSyncAt=Date.now();platformError=error.message;window.v2LastSyncError=error.message;setCloudStatus('Cloud connection needs attention');if(!previous&&!v2HasFocusedEdit())render();}
  finally{v2CloudBusy=false;}
};
window.pushCloud=async function(){
  if(!session||!client||!goldleafContext?.shop_id||!goldleafContext.has_access||platformIsDemo())return;
  if(v2CloudBusy){v2CloudQueuedPush=true;return window.v2PushPromise;}v2CloudBusy=true;localStorage.setItem(V2_CLOUD_PENDING_KEY,'1');
  let resolvePush;window.v2PushPromise=new Promise(r=>{resolvePush=r;});
  try{
    do{v2CloudQueuedPush=false;let written=false;
      for(let attempt=0;attempt<4&&!written;attempt++){
        let expected=v2LastCloudUpdatedAt||null;
        if(attempt>0||!expected){
          const remote=await client.rpc('goldleaf_read_ledger');if(remote.error)throw remote.error;
          if(platformAdoptCloudReset(remote.data?.payload)){say('Old shop entries were cleared. Please enter your new record again.');render();return;}
          db=v2MergeCloudLedgers(remote.data?.payload,db,true);
          expected=remote.data?.updated_at||null;
        }
        const write=await client.rpc('goldleaf_save_ledger',{p_payload:db,p_expected:expected});if(write.error)throw write.error;
        if(write.data){
          written=true;v2LastCloudUpdatedAt=write.data;
        }
      }
      if(!written)throw new Error('Records changed on another device. Your entry is saved here and will retry.');
      platformStoreLedger();platformWriteContextCache();localStorage.removeItem(V2_CLOUD_PENDING_KEY);window.v2LastSyncError='';const cloudEl=document.getElementById('cloudState');if(cloudEl)cloudEl.title='';setCloudStatus('Cloud · '+goldleafContext.shop_name);window.glNotifyShopRealtime?.();
    }while(v2CloudQueuedPush);
  }catch(error){const rawMsg=String(error?.message||'');const needsSql=/Retail supplier is missing/i.test(rawMsg)&&(db.retailDocuments||[]).some(d=>d?.kind==='retail-product-group'||d?.kind==='retail-model');platformError=needsSql?'Cloud Retail schema needs supabase_retail_features.sql update to sync Product Group / Model records.':rawMsg;window.v2LastSyncError=platformError;const cloudEl=document.getElementById('cloudState');if(cloudEl)cloudEl.title=platformError;setCloudStatus('Entry saved here · waiting to sync');}
  finally{v2CloudBusy=false;if(resolvePush)resolvePush();window.v2PushPromise=null;}
};
window.v2CheckCloudForChanges=async function(forceNow = false){
  if(!session||!client||platformIsDemo()||v2CloudBusy||v2CloudCheckBusy||document.visibilityState!=='visible')return;
  v2CloudCheckBusy=true;
  try{
    const hasPending=localStorage.getItem(V2_CLOUD_PENDING_KEY)==='1';
    const deniedKey=goldleafContext?.shop_id?'gl_direct_ledger_denied_'+goldleafContext.shop_id:'';
    if(deniedKey&&!window.__glDirectLedgerSelectDenied){try{if(sessionStorage.getItem(deniedKey)==='1')window.__glDirectLedgerSelectDenied=true;}catch(_){}}
    if(!forceNow&&!hasPending&&goldleafContext?.shop_id&&v2LastCloudUpdatedAt){
      const pollWait=(window.__glDirectLedgerSelectDenied||window.goldleafRealtimeActive)?15000:8000;
      if((Date.now()-(window.glLastContextSyncAt||0))<pollWait)return;
      if(!window.__glDirectLedgerSelectDenied){
        const {data,error}=await client.from('goldleaf_shop_ledgers').select('updated_at').eq('shop_id',goldleafContext.shop_id).maybeSingle();
        if(error){
          if(Number(error.status)===403||/permission denied|42501|forbidden/i.test(String(error.message||error.details||error.code||''))){
            window.__glDirectLedgerSelectDenied=true;
            if(deniedKey)try{sessionStorage.setItem(deniedKey,'1');}catch(_){}
          }
        }else if(data?.updated_at&&Date.parse(data.updated_at)<=Date.parse(v2LastCloudUpdatedAt)){
          window.glLastContextSyncAt=Date.now();
          return;
        }
      }
    }
    await pullCloud();
    if(localStorage.getItem(V2_CLOUD_PENDING_KEY)==='1')await pushCloud();
  }finally{v2CloudCheckBusy=false;}
};
// Prevent rate reminders from covering the platform sign-in and control screens.
const platformCheckRateReminder=window.checkRateReminder;
window.checkRateReminder=function(){if(platformPage||new URLSearchParams(location.search).has('signup'))return;return platformCheckRateReminder();};
document.querySelector('[aria-label="Daily rate reminder"]')?.remove();
// Render the administrative route before any jewellery workspace.
const platformStyle=document.createElement('style');platformStyle.textContent=`.platform-metrics{grid-template-columns:repeat(3,minmax(0,1fr))!important}.platform-metrics .card{min-width:0!important}.platform-link{display:flex;gap:10px;flex-wrap:wrap}.platform-link input{flex:1;min-width:200px}.platform-login{max-width:640px;margin:35px auto!important}.platform-login .field{margin-bottom:16px}.platform-login input,.platform-login textarea{width:100%;margin-top:7px}.platform-checks{display:flex;gap:20px;padding:12px 0}.platform-checks label{display:flex;align-items:center;gap:8px}.platform-checks input{width:20px;height:20px}.platform-shop-actions{display:flex;flex-wrap:wrap;gap:24px;border-top:1px solid #d6d2c8;margin-top:16px;padding-top:16px}.platform-shop-actions form{display:flex;align-items:end;flex-wrap:wrap;gap:10px}.platform-shop-actions label{display:grid;gap:6px}.platform-subscription{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.platform-subscription p{margin:0}.platform-shop .grid input,.platform-shop .grid select{width:100%;margin-top:6px}.platform-pill-expired{background:#fdf0ed!important;color:#983c32!important;border:1px solid #d8a8a2!important;font-weight:700}.platform-pill-warn{background:#fdf6e7!important;color:#7a5812!important;border:1px solid #dfd0a8!important;font-weight:700}.platform-pill-ok{background:#edf7f0!important;color:#17593a!important;border:1px solid #9ed0b4!important;font-weight:700}.platform-expiry-alert{margin:10px 0 14px;padding:10px 12px;border-radius:8px;border:1px solid #d8a8a2;background:#fdf0ed;color:#7b2b22;font-size:13px;line-height:1.45}.platform-expiry-warn{border-color:#dfd0a8;background:#fdf6e7;color:#6c4c0e}html[data-theme="dark"] .platform-pill-expired{background:#3d2421!important;color:#ffc6be!important;border-color:#80514a!important}html[data-theme="dark"] .platform-pill-warn{background:#3a311e!important;color:#f5d58c!important;border-color:#746032!important}html[data-theme="dark"] .platform-pill-ok{background:#1b3326!important;color:#9ee0ba!important;border-color:#3a6b50!important}html[data-theme="dark"] .platform-expiry-alert{background:#3a2220;color:#ffd0ca;border-color:#7c4d47}html[data-theme="dark"] .platform-expiry-warn{background:#382e1d;color:#f7d996;border-color:#6d5932}@media(max-width:760px){.platform-metrics{grid-template-columns:repeat(2,minmax(0,1fr))!important}.platform-metrics .card b{font-size:22px!important}.platform-shop-actions form,.platform-shop-actions label{width:100%}.platform-shop-actions button{width:100%}.platform-login{margin:15px 0!important}.platform-link button{width:100%}.platform-checks{gap:16px}.goldleaf-admin-head{flex-wrap:wrap}}`;document.head.append(platformStyle);
render();

const quickSignOutHistory=window.updateHistoryView;
window.updateHistoryView=function(){return quickSignOutHistory().replace('v2.4.1 · 6 Nov 2026 · Current','v2.4.1 · 6 Nov 2026').replace('<h2>Update history</h2>','<h2>Update history</h2><article class="release-note"><h3>v2.4.2 · 6 Nov 2026 · Current</h3><ul><li>Added a visible Sign out button at the top of shop and Super Admin dashboards on phone and desktop.</li><li>Arranged all six Super Admin counts in one compact row.</li></ul></article>');};
const quickSignOutStyle=document.createElement('style');quickSignOutStyle.textContent='.platform-metrics{display:grid!important;grid-template-columns:repeat(6,minmax(0,1fr))!important;gap:8px!important;margin-bottom:14px}.platform-metrics .card{padding:11px 10px!important;min-width:0!important;min-height:76px!important;border-radius:12px!important;display:flex;flex-direction:column;justify-content:space-between;gap:6px}.platform-metrics .card label{font-size:10px!important;line-height:1.3;letter-spacing:.04em!important;margin:0;white-space:normal}.platform-metrics .card b{font-size:23px!important;line-height:1.1;margin:0;white-space:nowrap}.platform-metrics .card:last-child b{font-size:19px!important}@media(max-width:760px){.platform-metrics{gap:4px!important}.platform-metrics .card{padding:8px 5px!important;min-height:68px!important;border-radius:8px!important;gap:5px}.platform-metrics .card label{font-size:7px!important;letter-spacing:0!important;line-height:1.35;min-height:20px}.platform-metrics .card b{font-size:18px!important}.platform-metrics .card:last-child b{font-size:11px!important}}.platform-sign-out{min-height:44px!important;white-space:nowrap;color:#983c32;border-color:#d8a8a2;background:#fff5f2;font-weight:600}html[data-theme="dark"] .platform-sign-out{color:#ffc6be;border-color:#80514a;background:#3d2824}';document.head.append(quickSignOutStyle);
const subscriptionFooterHistory=window.updateHistoryView;
window.updateHistoryView=function(){return subscriptionFooterHistory().replace('v2.4.2 · 6 Nov 2026 · Current','v2.4.2 · 6 Nov 2026').replace('<h2>Update history</h2>','<h2>Update history</h2><article class="release-note"><h3>v2.4.3 · 6 Nov 2026 · Current</h3><ul><li>Moved shop, plan, expiry and access information from the top panels to a small running line at the bottom of each shop dashboard.</li></ul></article>');};
const subscriptionFooterStyle=document.createElement('style');subscriptionFooterStyle.textContent='.platform-subscription-runner{max-width:100%;margin:18px 0 0;padding:7px 0;border-top:1px solid #d9d5cb;overflow:hidden;color:#686c64;font-size:10px;line-height:1.5;white-space:nowrap}.subscription-ticker{display:flex;width:max-content;animation:subscription-scroll var(--ticker-duration,40s) linear infinite}.subscription-ticker>span{flex-shrink:0;padding-right:60px}.platform-subscription-runner:hover .subscription-ticker,.platform-subscription-runner:focus .subscription-ticker{animation-play-state:paused}.subscription-readable{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}html[data-theme="dark"] .platform-subscription-runner{color:#b5b9b1;border-color:#454b45}@keyframes subscription-scroll{from{transform:translateX(0)}to{transform:translateX(-50%)}}@media(prefers-reduced-motion:reduce){.platform-subscription-runner{overflow-x:auto}.subscription-ticker{animation:none}.subscription-ticker>span+span{display:none}}';document.head.append(subscriptionFooterStyle);
const registrationActionStyle=document.createElement('style');registrationActionStyle.textContent='.platform-row-actions{display:flex;align-items:center;gap:6px;white-space:nowrap}.platform-icon-action{width:32px!important;height:32px!important;min-height:32px!important;padding:0!important;border-radius:9px!important;font-size:17px!important;display:inline-grid!important;place-items:center;background:#f7f3e9;color:#72562a;border-color:#dfd2b8}.platform-icon-action.danger{background:#fff2ef;color:#a23b32;border-color:#e4b8b2}.platform-dialog-backdrop{position:fixed;inset:0;z-index:500;background:rgba(15,25,21,.62);display:grid;place-items:center;padding:16px}.platform-dialog{width:min(680px,100%);max-height:90dvh;overflow:auto;background:var(--white);color:var(--ink);border:1px solid var(--line);border-radius:16px;padding:18px;box-shadow:0 24px 80px rgba(0,0,0,.32)}.platform-dialog textarea{width:100%;min-height:88px;margin-top:6px}html[data-theme="dark"] .platform-icon-action{background:#302d25;color:#f1dca9;border-color:#5b523f}html[data-theme="dark"] .platform-icon-action.danger{background:#402523;color:#ffc2b9;border-color:#744943}@media(max-width:760px){.platform-row-actions{gap:4px}.platform-icon-action{width:29px!important;height:29px!important;min-height:29px!important;font-size:15px!important}.platform-dialog{padding:13px;border-radius:13px}}';document.head.append(registrationActionStyle);
const platformLayoutStyle=document.createElement('style');platformLayoutStyle.textContent='.platform-metrics{display:grid!important;grid-template-columns:repeat(auto-fit,minmax(145px,1fr))!important;gap:10px!important;margin:0 0 14px!important}.platform-metrics .card{min-width:0!important;min-height:74px!important;padding:12px 13px!important;border-radius:10px!important;overflow:hidden}.platform-metrics .card label{min-height:0!important;font-size:9px!important;line-height:1.25!important;letter-spacing:.035em!important;white-space:normal!important}.platform-metrics .card b,.platform-metrics .card:last-child b{font-size:18px!important;line-height:1.15!important;white-space:normal!important;overflow-wrap:anywhere}.platform-shop{padding:12px 14px!important;margin-bottom:10px!important}.gl-sa-shop-summary{list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}.gl-sa-shop-summary::-webkit-details-marker{display:none}.gl-sa-shop-title{display:grid;gap:2px;min-width:0}.gl-sa-shop-title b{font-size:15px;color:var(--ink)}.gl-sa-shop-title small{font-size:11.5px;color:var(--muted)}.gl-sa-shop-badges{display:flex;align-items:center;gap:6px;flex-wrap:wrap}.gl-sa-shop-body{margin-top:10px;padding-top:10px;border-top:1px solid var(--line,#e4e9e2)}.platform-checks{display:grid!important;grid-template-columns:repeat(auto-fill,minmax(190px,1fr))!important;gap:6px!important;padding:4px 0!important}.platform-access-toggle{display:inline-flex;align-items:center;gap:7px;padding:6px 8px!important;border:1px solid var(--line,#e4e9e2);border-radius:8px;min-height:36px!important;font-size:11.5px;line-height:1.25;background:var(--white)}.platform-access-toggle b{display:block;font-size:11.5px}.platform-access-toggle small{display:block;font-size:10px;color:var(--muted)}.gl-sa-plans-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:10px}.gl-sa-collapse{padding:11px 14px!important}.gl-sa-collapse-sum{cursor:pointer;list-style:none;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:14px}.gl-sa-collapse-sum::-webkit-details-marker{display:none}.platform-shop .grid{grid-template-columns:repeat(auto-fit,minmax(150px,1fr))!important;gap:8px!important}.platform-shop .field{min-width:0;gap:4px}.platform-shop .field label{font-size:10.5px}.platform-shop .field input,.platform-shop .field select,.gl-sa-collapse input,.gl-sa-collapse select,.gl-sa-collapse button{min-height:34px!important;padding:5px 9px!important;font-size:12px!important}.platform-shop-actions{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px!important;margin-top:10px!important;padding-top:10px!important}.platform-shop-actions form{display:grid!important;grid-template-columns:minmax(130px,1fr) auto;gap:8px!important;align-items:end}.platform-shop-actions label{min-width:0;font-size:11px}.platform-shop-actions input,.platform-shop-actions select,.platform-shop-actions button{width:100%;min-width:0;min-height:34px!important;padding:4px 10px!important;font-size:12px!important}.platform-shop-actions button{white-space:nowrap}.platform-link{align-items:center}.platform-link input{min-height:36px}.main>.panel>.table,.main>.panel .table{max-width:100%;overflow-x:auto}.main>.panel table{width:100%}.main>.panel th,.main>.panel td{vertical-align:middle;padding:7px 10px!important;font-size:12px!important}.top{align-items:center}.top .header-actions{align-items:center}@media(min-width:1180px){.platform-metrics{grid-template-columns:repeat(6,minmax(0,1fr))!important}}@media(max-width:900px){.platform-metrics{grid-template-columns:repeat(3,minmax(0,1fr))!important}.platform-shop-actions{grid-template-columns:1fr!important}}@media(max-width:760px){.platform-metrics{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:7px!important}.platform-metrics .card{min-height:72px!important;padding:10px!important}.platform-metrics .card label{font-size:8px!important}.platform-metrics .card b,.platform-metrics .card:last-child b{font-size:16px!important}.platform-shop{padding:11px!important}.platform-shop .grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:7px!important}.platform-shop .field.wide{grid-column:1/-1}.platform-shop-actions form{grid-template-columns:1fr!important}.platform-shop-actions button{width:100%}.platform-checks{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:5px!important}.platform-expiry-alert{font-size:10px!important;padding:8px!important}.platform-link{display:grid!important;grid-template-columns:1fr 1fr!important}.platform-link input{grid-column:1/-1;min-width:0!important;width:100%}.platform-link button{width:100%!important}.top{padding:9px 10px!important;margin-bottom:9px!important}.top h1{font-size:17px!important}.top .muted{font-size:9px!important}.top .header-actions button{min-height:33px!important;padding:5px 8px!important;font-size:9px!important}}@media(max-width:390px){.platform-shop .grid,.platform-checks,.gl-sa-plans-grid{grid-template-columns:1fr!important}.platform-shop .field.wide{grid-column:auto}.platform-metrics .card b,.platform-metrics .card:last-child b{font-size:14px!important}}';document.head.append(platformLayoutStyle);

// --- Concurrent Active Screen / Device Limit Enforcement (v2.20.4) ---
window.platformActiveScreens = window.platformActiveScreens || [];
window.glScreenState = window.glScreenState || { checked: false, allowed: true, activeCount: 0, maxScreens: 1, screens: [], screenId: '' };

function glGetScreenId() {
  try {
    // Persistent per-device ID in localStorage (prevents reload / reopen / 2nd tab on the SAME device from burning a new screen slot!)
    let id = localStorage.getItem('gl_device_screen_id') || sessionStorage.getItem('gl_active_screen_id');
    if (!id) {
      id = (typeof crypto !== 'undefined' && crypto.randomUUID)
        ? crypto.randomUUID()
        : ('scr-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10));
    }
    localStorage.setItem('gl_device_screen_id', id);
    sessionStorage.setItem('gl_active_screen_id', id);
    return id;
  } catch (_) {
    return 'scr-fallback-' + Math.random().toString(36).slice(2, 10);
  }
}

function glGetScreenMeta() {
  const ua = navigator.userAgent || '';
  const isApk = /GoldleafAPK\/|; wv\)/i.test(ua) && /Android/i.test(ua);
  const os = /Android/i.test(ua) ? 'Android' : /iPhone|iPad/i.test(ua) ? 'iOS' : /Windows/i.test(ua) ? 'Windows' : /Mac OS/i.test(ua) ? 'Mac' : 'Device';
  const browser = isApk ? 'Goldleaf APK' : /Edg\//i.test(ua) ? 'Edge' : /Chrome\//i.test(ua) ? 'Chrome' : /Safari\//i.test(ua) ? 'Safari' : /Firefox\//i.test(ua) ? 'Firefox' : 'Browser';
  return { appType: isApk ? 'apk' : 'web', deviceLabel: `${os} · ${browser}` };
}

window.glClaimScreenSlot = async function (forceRender = false) {
  if (!session || !client || !goldleafContext?.shop_id || goldleafContext.is_super_admin || platformIsDemo()) return true;
  const screenId = glGetScreenId();
  const meta = glGetScreenMeta();
  try {
    const res = await client.rpc('goldleaf_claim_screen', {
      p_shop_id: goldleafContext.shop_id,
      p_screen_id: screenId,
      p_device_label: meta.deviceLabel,
      p_app_type: meta.appType
    });
    if (res.error || !res.data) return true;
    const prevAllowed = window.glScreenState.allowed;
    window.glScreenState = {
      checked: true,
      allowed: res.data.allowed !== false,
      activeCount: Number(res.data.active_count || 0),
      maxScreens: Number(res.data.max_screens || 1),
      screens: Array.isArray(res.data.screens) ? res.data.screens : [],
      screenId
    };
    if (forceRender || prevAllowed !== window.glScreenState.allowed) render();
    return window.glScreenState.allowed;
  } catch (_) {
    return true;
  }
};

window.glReleaseScreenSlot = async function (targetId) {
  const screenId = targetId || window.glScreenState?.screenId || (() => { try { return localStorage.getItem('gl_device_screen_id') || sessionStorage.getItem('gl_active_screen_id'); } catch (_) { return ''; } })();
  if (!screenId || !client || !session || platformIsDemo()) return;
  try { await client.rpc('goldleaf_release_screen', { p_screen_id: screenId }); } catch (_) {}
};

window.glTakeOverScreenSlot = async function (staleScreenId) {
  if (!staleScreenId || !client || !session) return window.glClaimScreenSlot(true);
  try { await client.rpc('goldleaf_release_screen', { p_screen_id: staleScreenId }); } catch (_) {}
  return await window.glClaimScreenSlot(true);
};

window.platformKickScreen = async function (screenId) {
  if (!screenId || !(await glModalConfirm('Disconnect this active screen immediately?'))) return;
  await platformMutation('goldleaf_admin_kick_screen', { p_screen_id: screenId, p_shop_id: null }, 'Screen disconnected.');
};

window.platformKickShopScreens = async function (shopId, shopName) {
  if (!shopId || !(await glModalConfirm(`Disconnect ALL currently open screens for ${shopName}?`))) return;
  await platformMutation('goldleaf_admin_kick_screen', { p_screen_id: null, p_shop_id: shopId }, `All active screens disconnected for ${shopName}.`);
};

if (!window.__glScreenHeartbeatStarted) {
  window.__glScreenHeartbeatStarted = true;
  setInterval(() => {
    if (session && goldleafContext && !goldleafContext.is_super_admin && !platformIsDemo() && document.visibilityState === 'visible') {
      window.glClaimScreenSlot(false);
    }
  }, 25000);
  window.addEventListener('pagehide', () => {
    try {
      const screenId = sessionStorage.getItem('gl_active_screen_id');
      if (!screenId || !session?.access_token || !db?.cloud?.url || !db?.cloud?.key || goldleafContext?.is_super_admin) return;
      fetch(`${db.cloud.url.replace(/\/$/, '')}/rest/v1/rpc/goldleaf_release_screen`, {
        method: 'POST',
        keepalive: true,
        headers: {
          'Content-Type': 'application/json',
          'apikey': db.cloud.key,
          'Authorization': 'Bearer ' + session.access_token
        },
        body: JSON.stringify({ p_screen_id: screenId })
      });
    } catch (_) {}
  });
}


