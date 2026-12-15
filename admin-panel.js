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
const GL_SA_ICONS = {
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  shops: '<path d="M3 9l2-5h14l2 5"/><path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/><path d="M5 12v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8"/><path d="M9 21v-6h6v6"/>',
  shopAdd: '<path d="M3 21h12"/><path d="M5 21V7l8-4v18"/><path d="M19 8v6"/><path d="M16 11h6"/><path d="M9 9h.01M9 13h.01"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  roles: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/>',
  payment: '<rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/><line x1="6" y1="15" x2="10" y2="15"/>',
  plans: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 12 12 17 22 12"/><polyline points="2 17 12 22 22 17"/>',
  rates: '<polygon points="6 3 18 3 22 9 12 22 2 9"/><line x1="2" y1="9" x2="22" y2="9"/><line x1="12" y1="3" x2="12" y2="22"/>',
  bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/>',
  shieldAlert: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>',
  reports: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
  external: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
  more: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
  refresh: '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
  moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  check: '<polyline points="20 6 9 17 4 12"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
  eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
  phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  monitor: '<rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/>',
  smartphone: '<rect x="5" y="2" width="14" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18"/>',
  zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
  sliders: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  fileText: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
  gitBranch: '<line x1="6" y1="3" x2="6" y2="15"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M18 9a9 9 0 0 1-9 9"/>',
  save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>',
  chevronDown: '<polyline points="6 9 12 15 18 9"/>',
  chevronRight: '<polyline points="9 18 15 12 9 6"/>',
  power: '<path d="M18.36 6.64a9 9 0 1 1-12.73 0"/><line x1="12" y1="2" x2="12" y2="12"/>',
  crown: '<path d="m2 4 3 12h14l3-12-6 7-4-7-4 7-6-7zm3 16h14"/>',
  sparkles: '<path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/>',
  alertTriangle: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
  plus: '<circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/>',
  x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>'
};
function saIcon(name, size = 15, cls = '') {
  const body = GL_SA_ICONS[name] || GL_SA_ICONS.dashboard;
  return `<svg class="gl-sa-svg ${cls}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}
window.saIcon = saIcon;
function saKpiCard(label, value, iconName, targetPage = '', filterVal = '', accent = '') {
  const actAttr = targetPage
    ? ` role="button" tabindex="0" onclick="${filterVal ? `platformShopFilter='${filterVal}';platformShopSearch='';` : ''}platformOpen('${targetPage}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();this.click()}"`
    : '';
  return `<div class="card gl-sa-kpi ${accent ? 'gl-sa-kpi-' + accent : ''}"${actAttr}>`
    + `<div class="gl-sa-kpi-top"><label>${esc(label)}</label><span class="gl-sa-kpi-ico">${saIcon(iconName, 14)}</span></div>`
    + `<b>${esc(String(value))}</b>`
    + (targetPage ? `<span class="gl-sa-kpi-go">${saIcon('chevronRight', 12)}</span>` : '')
    + `</div>`;
}
function platformNav(active) {
  const navSpec = [
    ['Dashboard', 'dashboard'],
    ['Shops & access', 'shops'],
    ['Create shop', 'shopAdd'],
    ['Users & seats', 'users'],
    ['Roles & permissions', 'roles'],
    ['Payments', 'payment'],
    ['Subscription plans', 'plans'],
    ['Shared rates', 'rates'],
    ['Announcements', 'bell'],
    ['Audit & security', 'shield'],
    ['Platform reports', 'reports'],
    ['Update History', 'refresh']
  ];
  const moreSpec = [
    ['Roles & permissions', 'roles'],
    ['Shared rates', 'rates'],
    ['Announcements', 'bell'],
    ['Audit & security', 'shield'],
    ['Platform reports', 'reports'],
    ['Update History', 'refresh']
  ];
  document.getElementById('nav').innerHTML = navSpec.map(([label, icon]) =>
    `<button data-sa-nav="1" data-erp-icon="${icon}" class="${active === label ? 'active' : ''}" onclick="platformOpen('${label}')"><span class="nav-icon">${saIcon(icon, 18)}</span><span class="erp-nav-label">${label}</span></button>`
  ).join('')
    + `<button type="button" data-sa-nav="1" data-erp-icon="external" onclick="window.open('./sri-renuga-management.html?_prewarm=1','_blank','noopener')"><span class="nav-icon">${saIcon('external', 18)}</span><span class="erp-nav-label">Customer App Access</span></button>`
    + `<button data-sa-nav="1" data-erp-icon="logout" onclick="platformSignOut()"><span class="nav-icon">${saIcon('logout', 18)}</span><span class="erp-nav-label">Sign out</span></button>`
    + `<button class="more-button" onclick="toggleMore()" aria-expanded="false"><span class="nav-icon">${saIcon('more', 18)}</span><span>More</span></button>`
    + `<div id="moreMenu" class="more-menu">${moreSpec.map(([lbl, ic]) => `<button onclick="platformOpen('${lbl}')">${saIcon(ic, 15)} <span>${esc(lbl)}</span></button>`).join('')}<button onclick="platformSignOut()">${saIcon('logout', 15)} <span>Sign out</span></button></div>`;
}
window.platformOpen = function(target = 'Dashboard') { if (typeof page !== 'undefined') page = 'Dashboard'; platformPage = target; window.history.replaceState(null, '', platformLink() + '?admin=1'); render(); window.scrollTo?.(0, 0); };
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
    // Zero-data-loss safeguard: flush unsynced local data to cloud first, or stash in per-shop recovery vault
    const preSignOutShopId = goldleafContext?.shop_id || '';
    if (localStorage.getItem(V2_CLOUD_PENDING_KEY) === '1' && typeof window.pushCloud === 'function') {
      try {
        await Promise.race([window.pushCloud(), new Promise(r => setTimeout(r, 4000))]);
      } catch (_) {}
    }
    if (preSignOutShopId && localStorage.getItem(V2_CLOUD_PENDING_KEY) === '1') {
      try {
        localStorage.setItem('goldleaf_unsynced_vault_' + preSignOutShopId, JSON.stringify({ savedAt: new Date().toISOString(), db }));
      } catch (_) {}
    }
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
function platformQuickSignOut(){return session?`<button type="button" class="platform-sign-out gl-sa-btn-ico" onclick="platformSignOut()" aria-label="Sign out">${saIcon('logout', 14)}<span>Sign out</span></button>`:'';}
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

function platformTop(title, subtitle, iconKey = 'dashboard') {
  document.body.classList.remove('compact-customer-sale');document.documentElement.classList.remove('compact-customer-sale');
  return (() => { const signup = new URLSearchParams(location.search).has('signup') || !!window.goldleafShopInvite; const adminEntry = new URLSearchParams(location.search).has('admin'); const eyebrow = signup ? 'GOLDLEAF · SHOP REGISTRATION' : adminEntry ? 'GOLDLEAF · SUPER ADMIN' : 'GOLDLEAF · JEWELLERY ERP'; const saProtOff = !!(goldleafContext?.is_super_admin && typeof window.glComputeEffectiveScreenProtection === 'function' && !window.glComputeEffectiveScreenProtection()); const saProtBadge = saProtOff ? `<button type="button" class="gl-sa-btn-ico gl-sa-btn-danger" title="Super Admin Screen Protection is currently OFF — Click to turn ON immediately" onclick="platformSetSuperAdminScreenProtection(true)">${saIcon('shieldAlert', 14)}<span>Screen Shield OFF · Enable</span></button>` : ''; return `<header class="top"><div class="gl-sa-top-title"><span class="gl-sa-hero-ico">${saIcon(iconKey, 20)}</span><div><div class="eyebrow">${eyebrow}</div><h1 data-gl-ico="1">${title}</h1><div class="muted">${subtitle}</div></div></div><div class="header-actions">${saProtBadge}${platformQuickSignOut()}<button onclick="toggleTheme()">${appTheme === 'dark' ? saIcon('sun', 14) + '<span>Light</span>' : saIcon('moon', 14) + '<span>Dark</span>'}</button><button class="gl-sa-btn-ico" onclick="platformRefresh(true)">${saIcon('refresh', 14)}<span>Refresh Sync</span></button></div></header>`; })();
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
    try{window._glGlobalEntChannel?.send?.({type:'broadcast',event:'entitlements_updated',payload:{at:Date.now(),shopId}});}catch(_){}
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
  ['dashboard', 'Dashboard (Navigation)', 'Home dashboard tab in navigation bar', true],
  ['customer_register', 'Customer Register (Navigation)', 'Customer register tab in navigation bar', true],
  ['rate_book', 'Rate Book (Navigation)', 'Rate Book tab in navigation bar', true],
  ['update_history', 'Update History (Navigation)', 'Update History tab in navigation bar', true],
  ['settings_access', 'Settings (Navigation)', 'Settings tab in navigation bar', true],
  ['backup_nav', 'Backup (Navigation)', 'Small Backup shortcut in the navigation bar (Local & Google Drive backup / restore) - OFF by default', false],
  ['lot_entry', 'Lot Entry (Navigation)', 'Lot Entry tab in navigation bar', true],
  ['repairs', 'Repairs (Navigation)', 'Repairs tab in navigation bar', true],
  ['suppliers', 'Suppliers (Navigation)', 'Suppliers tab in navigation bar', true],
  ['cost_structure', 'Cost Structure (Navigation)', 'Cost Structure tab in navigation bar', true],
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
  ['whatsapp_print', 'Thermal Print & Receipts', '80mm & 58mm thermal receipt printing', true],
  ['whatsapp', 'WhatsApp Integration', 'Opt-in · WhatsApp icons (Estimation, Sales, Chit, Customer 4-digit check) & API Settings', false],
  ['whatsapp_marketing', 'WhatsApp Marketing Pro', 'Opt-in · Bulk Auto Sender, Time Scheduler, Rate Card Banner & Segments', false]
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
      // Multi-branch, Theme Studio, Format Designer, Lock Sales Delete, Trial Watermark & WhatsApp are strictly opt-in
      mergedMods.multi_branch = rec.modules?.multi_branch === true;
      mergedMods.theme_studio = rec.modules?.theme_studio === true;
      mergedMods.format_designer = rec.modules?.format_designer === true;
      mergedMods.lock_sales_delete = rec.modules?.lock_sales_delete === true;
      mergedMods.trial_watermark = rec.modules?.trial_watermark === true;
      mergedMods.whatsapp = rec.modules?.whatsapp === true;
      mergedMods.whatsapp_marketing = rec.modules?.whatsapp_marketing === true;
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
    mergedMods.whatsapp = mergedMods.whatsapp === true;
    mergedMods.whatsapp_marketing = mergedMods.whatsapp_marketing === true;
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
      const rf = prefs.lastRateFetch;
      if (rf && rf.ok && rf.at && goldleafContext.shared_rates_enabled !== false && typeof db === 'object' && db) {
        const appKey = 'gl_last_applied_url_rate_' + goldleafContext.shop_id;
        if (localStorage.getItem(appKey) !== rf.at) {
          localStorage.setItem(appKey, rf.at);
          db.rates = Object.assign({}, db.rates || {});
          if (rf.gold24) db.rates.gold24 = rf.gold24;
          if (rf.gold22) db.rates.gold22 = rf.gold22;
          if (rf.gold18) db.rates.gold18 = rf.gold18;
          if (rf.silver) db.rates.silver = rf.silver;
          db.rates.updatedAt = rf.at;
          if (!Array.isArray(db.rateHistory)) db.rateHistory = [];
          const istNow = new Date(rf.at);
          const istDate = istNow.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
          const istTime = istNow.toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false });
          db.rateHistory.unshift({ id: crypto.randomUUID(), date: istDate, time: istTime, slot: 'URL Scrape', rates: Object.assign({}, db.rates) });
          db.rateHistory = db.rateHistory.slice(0, 100);
          try { if (typeof save === 'function') save(); } catch (_) {}
          try { if (typeof window.pushCloud === 'function') setTimeout(() => window.pushCloud(), 50); } catch (_) {}
        }
      }
    }
    window.glApplyEffectiveScreenProtectionNow?.();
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
      window.setupGlobalEntitlementsRealtime?.();
      await window._glGlobalEntChannel?.send?.({ type: 'broadcast', event: 'entitlements_updated', payload: { at: Date.now() } });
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
          window.glSyncWhatsappVisibility?.();
          if (typeof window.glIsShopUpdatesEnabled === 'function' && !window.glIsShopUpdatesEnabled()) {
            window.glCloseUpdatePrompt?.();
          }
          if (typeof render === 'function' && !goldleafContext?.is_super_admin) render();
        }, 250);
      })
      .on('broadcast', { event: 'kick_screen' }, (msg) => {
        try {
          const p = msg?.payload || msg || {};
          if (!session || goldleafContext?.is_super_admin) return;
          const hit = (p.screen_id && p.screen_id === glGetScreenId()) || (p.shop_id && p.shop_id === goldleafContext?.shop_id);
          if (!hit) return;
          try { platformWriteShopCache(); window.glCaptureSafetyVault?.(); } catch (_) {}
          window.glShowBackgroundIntimation?.(
            'Admin Disconnect Notice',
            'Super Admin requested to disconnect this screen. Your local data is safely saved on this device. Please sync any pending entries before signing out.',
            { showSignOut: true, showSync: true, showContinue: true }
          );
        } catch (_) {}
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
  if (key === 'theme_studio' || key === 'format_designer' || key === 'lock_sales_delete' || key === 'trial_watermark' || key === 'whatsapp') {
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
window.PLATFORM_EST_ONLY_OFF = ['sales_billing','purchases_suppliers','products','stock_tagging','chit','orders_repairs','crm_vouchers','accounts','reports_gst','rfid_verification','gift_items','announcements','backup_drive','dashboard','customer_register','rate_book','update_history','suppliers','cost_structure','lot_entry','repairs'];
window.platformIsEstOnlyMods = function(m) { return !!m && m.estimation !== false && window.PLATFORM_EST_ONLY_OFF.every(k => m[k] === false); };
window.platformEstOnlyToggle = function(cb) {
  const f = cb?.closest?.('form'); if (!f || !cb.checked) return;
  const set = (n, v) => { const el = f.querySelector('input[name="' + n + '"]'); if (el) el.checked = v; };
  set('retail', true); set('wholesale', false); set('jewel_loan', false);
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
    else if (mode === 'estonly') {
      if (['whatsapp', 'format_designer', 'theme_studio', 'multi_branch', 'lock_sales_delete', 'trial_watermark'].includes(k)) return;
      el.checked = ['estimation', 'whatsapp_print', 'app_updates', 'screen_protection'].includes(k);
    }
    else if (mode === 'lite') el.checked = liteKeys.has(k);
  });
  if (mode === 'estonly') {
    const setCb = (n, v) => { const el = form.querySelector('input[name="' + n + '"]'); if (el) el.checked = v; };
    setCb('retail', true); setCb('wholesale', false); setCb('jewel_loan', false);
    if (typeof say === 'function') say('Estimation / Quotation Only mode selected — click Save to apply. Shop will see ONLY Estimation / Quotation.');
  }
  PLATFORM_MODULE_LIST.forEach(() => {});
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
    window.glSyncWhatsappVisibility?.();
    say(label + ' ' + (enabled ? 'enabled' : 'disabled') + (shop?.shop_name ? ' for ' + shop.shop_name : '') + '.');
    if (platformPage === 'Audit & security' && modKey === 'screen_protection') render();
  } catch (error) {
    input.checked = !enabled;
    say(error?.message || ('Could not save ' + label + '.'));
  } finally {
    input.disabled = false;
  }
}
window.platformSetShopModule = function(input, key) {
  try {
    if (!input) return;
    if (!input.dataset.shopId) input.dataset.shopId = input.form?.querySelector('input[name="shop_id"]')?.value || '';
    const meta = PLATFORM_MODULE_LIST.find(m => m[0] === key);
    const label = meta ? meta[1] : key;
    return platformToggleShopPrefFlag(input, key, label, 'Module Switch');
  } catch (_) {}
};
window.platformSetShopUpdatesAccess = input => platformToggleShopPrefFlag(input, 'app_updates', 'Software Updates', 'Shop Software Updates');
window.platformSetShopScreenProtection = input => platformToggleShopPrefFlag(input, 'screen_protection', 'Screen Protection', 'Shop Screen Protection');
window.platformSetShopLockSalesDelete = input => platformToggleShopPrefFlag(input, 'lock_sales_delete', 'Lock Sales Delete', 'Lock Sales Delete');
window.platformSetShopTrialWatermark = input => platformToggleShopPrefFlag(input, 'trial_watermark', 'Trial Watermark', 'Free Trial Watermark');
window.platformSetShopWhatsappAccess = input => platformToggleShopPrefFlag(input, 'whatsapp', 'WhatsApp Integration', 'WhatsApp Module Access');
window.platformSetShopWaMarketingAccess = input => platformToggleShopPrefFlag(input, 'whatsapp_marketing', 'WhatsApp Marketing Pro', 'WhatsApp Marketing Pro');
window.platformSetHighAlertScreenProtection = async function(enabled) {
  if (!goldleafContext?.is_super_admin) return;
  if (!enabled && typeof window.glModalConfirm === 'function') {
    const ok = await window.glModalConfirm('Turn OFF High Alert Global Lock? Per-admin Screen Protection switches (all ON by default) will control each shop.', { title: 'Disable High Alert Global Lock', confirmText: 'Use Per-Admin Controls' });
    if (!ok) { render(); return; }
  }
  const meta = platformSavePlatformSecurityMeta({ highAlert: !!enabled });
  try {
    if (!platformIsDemo() && client) {
      if (enabled) { try { await client.rpc('goldleaf_set_screen_protection', { p_enabled: true }); } catch (_) {} }
      await window.platformSyncModulePrefsToCloud?.();
    }
  } catch (_) {}
  platformLogAudit('High Alert Screen Protection', 'Entire Platform', meta.highAlert ? 'HIGH ALERT ON (All Software Locked)' : 'High Alert OFF (Per-Admin Controls Active)');
  window.glApplyEffectiveScreenProtectionNow?.();
  if (typeof window.glRefreshScreenProtectionControl === 'function') window.glRefreshScreenProtectionControl();
  say(meta.highAlert ? 'HIGH ALERT ON · Screen Protection forced ON across the entire software.' : 'High Alert OFF · Using per-admin Screen Protection switches (default ON).');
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
  const setAll = (name, val) => `const box=this.closest('.field');box&&box.querySelectorAll('input[name=\\'${name}\\']').forEach(c=>c.checked=${val})`;
  return platformTop('Roles & permissions', 'Configure granular ERP module access, time-limited edit rights, OTP approvals, and PII masking per role.', 'roles')
    + `<section class="panel"><div class="goldleaf-admin-head"><h2 class="gl-sa-h2">${saIcon('roles', 17)}<span>${ed ? 'Edit Role · ' + esc(ed.name) : 'Create Role'}</span></h2>${ed ? `<button type="button" class="gl-sa-btn-ico" onclick="platformRoleEditId='';render()">${saIcon('x', 13)}<span>Cancel Edit</span></button>` : ''}</div>`
    + `<form onsubmit="platformSaveRole(event)"><div class="grid">`
    + platformInput('Role name *', 'roleName', 'text', ed?.name || '', 'required placeholder="e.g. Showroom Cashier"')
    + `<div class="field"><label>Clone permissions from<select onchange="platformCloneRole(this)"><option value="">Select existing role...</option>${roles.map(r => `<option value="${esc(r.id)}">${esc(r.name)}</option>`).join('')}</select></label></div>`
    + `<div style="grid-column:1/-1"><label class="platform-access-toggle" style="width:fit-content"><input type="checkbox" name="isAdmin" ${ed?.isAdmin ? 'checked' : ''}><span class="platform-toggle-track" aria-hidden="true"><span></span></span><span><b>Administrator Access</b><small>Full unrestricted permissions across all modules</small></span></label></div>`
    + `<div class="field wide" style="grid-column:1/-1"><div class="gl-sa-role-sec-head"><label>${saIcon('sliders', 14)}<span>Module Access (${PLATFORM_ROLE_MODULES.length})</span></label><span class="gl-sa-inline-btns"><button type="button" class="gl-sa-mini-btn" onclick="${setAll('role_mod', 'true')}">Select All</button><button type="button" class="gl-sa-mini-btn" onclick="${setAll('role_mod', 'false')}">Clear</button></span></div><div class="gl-sa-role-grid">${PLATFORM_ROLE_MODULES.map(m => `<label class="gl-sa-check-chip"><input type="checkbox" name="role_mod" value="${esc(m)}" ${(ed?.isAdmin || (ed?.modules || []).includes(m)) ? 'checked' : ''}><span>${esc(m)}</span></label>`).join('')}</div></div>`
    + `<div class="field wide" style="grid-column:1/-1"><div class="gl-sa-role-sec-head"><label>${saIcon('shield', 14)}<span>Action &amp; Security Controls (${PLATFORM_ROLE_ACTIONS.length})</span></label><span class="gl-sa-inline-btns"><button type="button" class="gl-sa-mini-btn" onclick="${setAll('role_act', 'true')}">Select All</button><button type="button" class="gl-sa-mini-btn" onclick="${setAll('role_act', 'false')}">Clear</button></span></div><div class="gl-sa-role-grid is-wide">${PLATFORM_ROLE_ACTIONS.map(a => `<label class="gl-sa-check-chip"><input type="checkbox" name="role_act" value="${esc(a)}" ${(ed?.isAdmin || (ed?.actions || []).includes(a)) ? 'checked' : ''}><span>${esc(a)}</span></label>`).join('')}</div></div>`
    + `</div><div class="right" style="margin-top:12px"><button type="submit" class="primary gl-sa-btn-ico">${saIcon('save', 14)}<span>${ed ? 'Update Role' : 'Save Role'}</span></button></div></form></section>`
    + `<section class="panel"><h2 class="gl-sa-h2">${saIcon('shield', 17)}<span>Configured Roles (${roles.length})</span></h2>`
    + table(['Role Name','Admin','Modules Allowed','Action & Security Controls','Actions'], roles.map(r => [
      '<b>' + esc(r.name) + '</b>',
      r.isAdmin ? `<span class="gl-sa-status gl-sa-status-ok"><i class="gl-sa-dot"></i>Full Admin</span>` : '<span class="gl-sa-status gl-sa-status-muted">Scoped</span>',
      r.isAdmin ? '<span class="muted">All 13 modules</span>' : esc((r.modules || []).join(', ') || 'None'),
      r.isAdmin ? '<span class="muted">All controls</span>' : esc((r.actions || []).join(', ') || 'View only'),
      `<div class="platform-row-actions"><button type="button" class="platform-icon-action gl-sa-act-btn" data-gl-keep-text="1" title="Edit Role" aria-label="Edit ${esc(r.name)}" onclick="platformRoleEditId='${esc(r.id)}';render()">${saIcon('edit', 14)}</button><button type="button" class="platform-icon-action gl-sa-act-btn danger" data-gl-keep-text="1" title="Delete Role" aria-label="Delete ${esc(r.name)}" onclick="platformDeleteRole('${esc(r.id)}')">${saIcon('trash', 14)}</button></div>`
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
            'BREACH ALERT: ' + (row.event_type || 'Security Event'),
            (row.shop_name || 'Shop') + ' (' + (row.user_email || 'Guest') + ') · ' + (row.detail || row.host || ''),
            'gl-admin-breach-' + (row.id || Date.now()),
            'Dashboard',
            true
          );
        }
        if (typeof say === 'function') say('Security Breach Alert: ' + (row.event_type || '') + ' · ' + (row.shop_name || ''));
        if (platformPage === 'Audit & security') render();
      })
      .subscribe();
  } catch (_) {}
};

function platformAuditView() {
  try { window.platformCheckTrialEnds(); } catch (_) {}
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
  const breachPanel = `<section class="panel gl-sa-breach-panel"><div class="goldleaf-admin-head"><div><h2 class="gl-sa-h2 gl-sa-h2-danger">${saIcon('shieldAlert', 18)}<span>Real-Time Security Breach &amp; Anti-Mirror Alerts</span><span class="gl-sa-count-pill">${openBreaches} open · ${platformSecurityAlerts.length} total</span></h2><p class="muted">Instant cloud telemetry for Screenshot attempts, DevTools inspection, View Source, Save Page, AI Scraper bots &amp; Unauthorized Mirror domains.</p></div><div class="gl-sa-inline-btns"><button type="button" class="gl-sa-btn-ico" onclick="if(window.glEnableMobileNotifications)glEnableMobileNotifications()">${saIcon('bell', 14)}<span>Enable Push Alerts</span></button><button type="button" class="gl-sa-btn-ico" onclick="window.glNotifyDevice&&glNotifyDevice('Security Breach Alert Test','Goldleaf Android Notification Panel alert test is active.','gl-test-alert','Audit & security',true)">${saIcon('smartphone', 14)}<span>Test Notification Bar</span></button><button type="button" class="gl-sa-btn-ico" onclick="platformRefreshSecurityAlerts(false)">${saIcon('refresh', 14)}<span>Refresh Feed</span></button></div></div>`
    + (platformSecurityAlerts.length
      ? table(['Time','Severity','Event','Shop / User','Page / Host','Details','Status'], platformSecurityAlerts.map(a => [
          platformDateTime(a.created_at),
          '<span class="pill ' + (a.severity === 'CRITICAL' ? 'platform-pill-expired' : 'platform-pill-warn') + '">' + esc(a.severity || 'HIGH') + '</span>',
          '<b>' + esc(a.event_type) + '</b>',
          esc(a.shop_name || 'Unknown') + '<br><small class="muted">' + esc(a.user_email || 'Guest') + '</small>',
          esc(a.page_name || '—') + '<br><small class="muted">' + esc(a.host || '') + '</small>',
          esc(a.detail || '—'),
          a.acknowledged ? `<span class="gl-sa-status gl-sa-status-ok">${saIcon('check', 12)}Ack</span>` : `<button type="button" class="primary gl-sa-mini-btn gl-sa-btn-ico" onclick="platformAckSecurityAlert('${esc(a.id)}')">${saIcon('check', 12)}<span>Ack</span></button>`
        ]))
      : `<div class="empty gl-sa-empty">${saIcon('shield', 22)}<span>No security breach alerts recorded yet. All shops are clean.</span></div>`)
    + `</section>`;
  const shopProtRows = [
    [
      `<span class="gl-sa-admin-cell">${saIcon('crown', 14)}<b>Super Admin Console</b></span>`,
      esc(session?.user?.email || 'Super Admin'),
      highAlertOn ? `<span class="gl-sa-status gl-sa-status-expired">${saIcon('shieldAlert', 12)}Locked ON (High Alert)</span>` : (superAdminOn ? `<span class="gl-sa-status gl-sa-status-ok">${saIcon('shield', 12)}ON (Default)</span>` : '<span class="gl-sa-status gl-sa-status-warn">OFF</span>'),
      `<label class="platform-access-toggle" style="margin:0"><input id="glSuperAdminSecSwitch" type="checkbox" role="switch" ${superAdminOn ? 'checked' : ''} ${highAlertOn ? 'disabled' : ''} onchange="platformSetSuperAdminScreenProtection(this.checked)"><span class="platform-toggle-track" aria-hidden="true"><span></span></span><span><small>${highAlertOn ? 'Locked ON' : (superAdminOn ? 'Protected' : 'Disabled')}</small></span></label>`
    ],
    ...goldleafAdminShops.map(s => {
      const shopMod = platformGetModulePrefs(s.id).modules;
      const shopOwnOn = shopMod.screen_protection !== false;
      const effOn = highAlertOn || shopOwnOn;
      return [
        '<b>' + esc(s.shop_name) + '</b>',
        esc(s.email || '—'),
        highAlertOn ? `<span class="gl-sa-status gl-sa-status-expired">${saIcon('shieldAlert', 12)}Locked ON (High Alert)</span>` : (shopOwnOn ? `<span class="gl-sa-status gl-sa-status-ok">${saIcon('shield', 12)}ON (Default)</span>` : '<span class="gl-sa-status gl-sa-status-warn">OFF by Super Admin</span>'),
        `<label class="platform-access-toggle" style="margin:0"><input class="gl-per-shop-sec-switch" type="checkbox" role="switch" data-shop-id="${esc(s.id)}" ${effOn ? 'checked' : ''} ${highAlertOn ? 'disabled' : ''} onchange="platformSetShopScreenProtection(this)"><span class="platform-toggle-track" aria-hidden="true"><span></span></span><span><small>${highAlertOn ? 'Locked ON' : (shopOwnOn ? 'Protected' : 'Disabled')}</small></span></label>`
      ];
    })
  ];
  const protPanel = `<section class="panel ${highAlertOn ? 'gl-sa-breach-panel' : ''}">
    <div class="goldleaf-admin-head"><div><h2 class="gl-sa-h2">${saIcon('shield', 18)}<span>Screen Protection Controls</span></h2><p class="muted"><b>High Alert</b> locks Screen Protection ON across the entire software. When High Alert is OFF, each shop admin stays ON by default until turned OFF individually.</p></div></div>
    <div class="gl-sa-alert-banner ${highAlertOn ? 'is-active' : ''}">
      <label class="platform-access-toggle" style="min-width:290px">
        <input id="glHighAlertSwitch" type="checkbox" role="switch" ${highAlertOn ? 'checked' : ''} onchange="platformSetHighAlertScreenProtection(this.checked)">
        <span class="platform-toggle-track" aria-hidden="true"><span></span></span>
        <span><b>${saIcon('shieldAlert', 14)} High Alert — Lock Entire Software</b><small>${highAlertOn ? 'ACTIVE · All admins & shops forced ON' : 'OFF · Individual shop switches active (Default ON)'}</small></span>
      </label>
      <output id="glScreenProtectionStatus" class="muted" aria-live="polite" style="font-size:12px">${highAlertOn ? 'HIGH ALERT ACTIVE · Blank black screen forced everywhere' : 'Per-Admin Mode · New admins start ON by default'}</output>
    </div>
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:10px 12px;margin:10px 0;border-radius:10px;background:rgba(15,76,50,.06);border:1px solid rgba(15,76,50,.22)">
      <div style="font-size:12px"><b>Goldleaf Secure Apps</b></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <a href="https://github.com/gengadharan28-collab/goldleaf-jewellery-ledger/raw/main/Goldleaf-ERP-Windows-v12.exe" class="button primary" style="min-height:30px;padding:4px 10px;font-size:11.5px;font-weight:800;text-decoration:none">Download Secure Windows App (v12)</a>
        <a href="https://github.com/gengadharan28-collab/goldleaf-jewellery-ledger/raw/main/Goldleaf-ERP-v12.apk" class="button" style="min-height:30px;padding:4px 10px;font-size:11.5px;font-weight:750;text-decoration:none">Download Secure Android App (v12)</a>
        <a href="https://github.com/gengadharan28-collab/goldleaf-jewellery-ledger/raw/main/Goldleaf-ERP-Secure-macOS.zip?v=2.39.16-mac11" class="button" style="min-height:30px;padding:4px 10px;font-size:11.5px;font-weight:750;text-decoration:none">Download Secure macOS App</a>
        <a href="https://github.com/gengadharan28-collab/goldleaf-jewellery-ledger/raw/main/Goldleaf-ERP-Secure-Linux.sh?v=2.39.16-lin11" class="button" style="min-height:30px;padding:4px 10px;font-size:11.5px;font-weight:750;text-decoration:none">Download Secure Linux App</a>
      </div>
    </div>
    <h3 class="gl-sa-subh">Per-Admin Screen Protection (${goldleafAdminShops.length + 1} accounts)</h3>
    ${table(['Admin / Shop','Email','Effective Status','Toggle Switch'], shopProtRows)}
  </section>`;
  return platformTop('Audit & security', 'Monitor real-time security breach alerts, manage High Alert & per-admin screen protection, and inspect audit logs.', 'shield')
    + protPanel
    + breachPanel
    + `<details class="panel gl-sa-collapse"><summary class="gl-sa-collapse-sum"><span class="gl-sa-collapse-l">${saIcon('lock', 15)}<b>Platform Security &amp; Session Policy</b></span><span class="gl-sa-collapse-r"><small class="muted">Lockout ${pol.maxWrongLogins} · Idle ${pol.idleLockMins}m · Min Pwd ${pol.minPasswordLen}</small>${saIcon('chevronDown', 15, 'gl-sa-chev')}</span></summary><form onsubmit="platformSaveSecurityPolicy(event)" style="margin-top:12px"><div class="grid">`
    + platformInput('Wrong login lockout limit', 'maxWrongLogins', 'number', pol.maxWrongLogins, 'min="3" max="20" required')
    + platformInput('Auto-lock idle timeout (mins)', 'idleLockMins', 'number', pol.idleLockMins, 'min="5" max="120" required')
    + platformInput('Minimum password length', 'minPasswordLen', 'number', pol.minPasswordLen, 'min="8" max="32" required')
    + `<div class="field wide" style="grid-column:1/-1;display:flex;flex-wrap:wrap;gap:10px;font-size:12px"><label class="gl-sa-check-chip"><input type="checkbox" name="otpHighValue" ${pol.otpHighValue ? 'checked' : ''}><span>Require OTP on high-value bill edits / deletions / chit settlement</span></label><label class="gl-sa-check-chip"><input type="checkbox" name="singleDeviceLogin" ${pol.singleDeviceLogin ? 'checked' : ''}><span>Enforce single active device per staff login</span></label></div>`
    + `</div><div class="right" style="margin-top:8px"><button type="submit" class="primary gl-sa-btn-ico">${saIcon('save', 14)}<span>Save security policy</span></button></div></form></details>`
    + `<details class="panel gl-sa-collapse"><summary class="gl-sa-collapse-sum"><span class="gl-sa-collapse-l">${saIcon('fileText', 15)}<b>Admin Activity Audit Log (${filtered.length})</b></span><span class="gl-sa-collapse-r"><small class="muted">Inspect &amp; export Super Admin audit trail</small>${saIcon('chevronDown', 15, 'gl-sa-chev')}</span></summary><div class="goldleaf-admin-head" style="margin-top:12px"><div class="gl-sa-search-wrap">${saIcon('search', 14)}<input type="search" placeholder="Search action, shop, actor..." value="${esc(platformAuditSearch)}" oninput="platformAuditSearch=this.value;render()"></div><button type="button" class="gl-sa-btn-ico" onclick="platformExportAuditCsv()">${saIcon('download', 14)}<span>Export CSV</span></button></div>`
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
  const whatsappOn = modPrefs.modules.whatsapp === true;
  const waMktOn = modPrefs.modules.whatsapp_marketing === true;
  const mb = modPrefs.multiBranch || PLATFORM_DEFAULT_MB_CFG;
  const optInKeys = new Set(['multi_branch', 'theme_studio', 'format_designer', 'lock_sales_delete', 'trial_watermark', 'whatsapp']);
  const enabledCount = PLATFORM_MODULE_LIST.filter(([k]) => optInKeys.has(k) ? modPrefs.modules[k] === true : modPrefs.modules[k] !== false).length;
  const otherMods = PLATFORM_MODULE_LIST.filter(([k]) => !['multi_branch', 'theme_studio', 'format_designer', 'app_updates', 'screen_protection', 'lock_sales_delete', 'trial_watermark', 'whatsapp'].includes(k));
  const mbConfigBox = `<div class="platform-mb-config" ${mbOn ? '' : 'hidden'} style="grid-column:1/-1;margin-top:8px;padding:12px;border:1.5px solid #d4af37;border-radius:11px;background:rgba(212,175,55,0.06)">
    <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px;margin-bottom:8px">
      <b class="gl-sa-h2" style="font-size:13px">${saIcon('gitBranch', 14)}<span>Multi-Branch &amp; Head Office Access Controls</span></b>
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
  const granularHtml = `<details style="grid-column:1/-1;margin-top:6px;padding:8px 10px;border:1px solid var(--line,#ddd);border-radius:10px" class="gl-sa-granular" open>
    <summary class="gl-sa-collapse-sum" style="font-weight:750;font-size:12.5px">
      <span class="gl-sa-collapse-l">${saIcon('sliders', 14)}<span>Granular ERP Module Switches (<span class="platform-mod-summary">${enabledCount}/${PLATFORM_MODULE_LIST.length} modules enabled</span>)</span></span>
      <span class="gl-sa-inline-btns" onclick="event.preventDefault();event.stopPropagation()">
        <button type="button" class="gl-sa-mini-btn" onclick="platformBulkModules(this,'all')">${saIcon('check', 12)}<span>Enable All</span></button>
        <button type="button" class="gl-sa-mini-btn gl-sa-btn-lite" onclick="platformBulkModules(this,'lite')">${saIcon('zap', 12)}<span>Lite Preset</span></button>
        <button type="button" class="gl-sa-mini-btn" onclick="platformBulkModules(this,'defaults')">${saIcon('refresh', 12)}<span>Reset Defaults</span></button>
        ${saIcon('chevronDown', 14, 'gl-sa-chev')}
      </span>
    </summary>
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(225px,1fr));gap:7px;margin-top:10px">${otherMods.map(([k, lbl, help]) => `<label class="platform-access-toggle" style="padding:7px 9px"><input type="checkbox" name="mod_${k}" data-shop-id="${esc(shop.id || '')}" ${modPrefs.modules[k] !== false ? 'checked' : ''} onchange="${shop.id ? 'platformSetShopModule(this,\'' + k + '\');' : ''}platformToggleMultiBranchCard(this.form?.querySelector('input[name=mod_multi_branch]'))"><span class="platform-toggle-track" aria-hidden="true"><span></span></span><span><b style="font-size:12px">${lbl}</b><small style="font-size:10.5px">${help || ''}</small></span></label>`).join('')}</div>
  </details>`;
  const themeStudioToggle = `<label class="platform-access-toggle"><input type="checkbox" name="mod_theme_studio" data-shop-id="${esc(shop.id || '')}" ${themeStudioOn ? 'checked' : ''} onchange="${shop.id ? 'platformSetThemeStudioAccess(this)' : 'platformToggleMultiBranchCard(this.form?.querySelector(\'input[name=mod_multi_branch]\'))'}"><span class="platform-toggle-track" aria-hidden="true"><span></span></span><span><b>Fonts, Sizes &amp; Colours</b><small>Admin-only theme, font &amp; size studio</small></span></label>`;
  const formatDesignerToggle = `<label class="platform-access-toggle"><input type="checkbox" name="mod_format_designer" data-shop-id="${esc(shop.id || '')}" ${formatDesignerOn ? 'checked' : ''} onchange="${shop.id ? 'platformSetFormatDesignerAccess(this)' : 'platformToggleMultiBranchCard(this.form?.querySelector(\'input[name=mod_multi_branch]\'))'}"><span class="platform-toggle-track" aria-hidden="true"><span></span></span><span><b>Print &amp; Label Format Designer</b><small>Admin-only Tag Barcode &amp; A4/A5/POS Bill Designer</small></span></label>`;
  const appUpdatesToggle = `<label class="platform-access-toggle"><input type="checkbox" name="mod_app_updates" data-shop-id="${esc(shop.id || '')}" ${appUpdatesOn ? 'checked' : ''} onchange="${shop.id ? 'platformSetShopUpdatesAccess(this)' : ''}"><span class="platform-toggle-track" aria-hidden="true"><span></span></span><span><b>Software Updates</b><small>Turn OFF to pause all updates for this shop</small></span></label>`;
  const screenProtToggle = `<label class="platform-access-toggle"><input type="checkbox" name="mod_screen_protection" data-shop-id="${esc(shop.id || '')}" ${screenProtOn ? 'checked' : ''} onchange="${shop.id ? 'platformSetShopScreenProtection(this)' : ''}"><span class="platform-toggle-track" aria-hidden="true"><span></span></span><span><b>Screen Protection</b><small>Default ON · Can turn OFF when High Alert is OFF</small></span></label>`;
  const lockSalesDelToggle = `<label class="platform-access-toggle"><input type="checkbox" name="mod_lock_sales_delete" data-shop-id="${esc(shop.id || '')}" ${lockSalesDelOn ? 'checked' : ''} onchange="${shop.id ? 'platformSetShopLockSalesDelete(this)' : ''}"><span class="platform-toggle-track" aria-hidden="true"><span></span></span><span><b>Lock Sales Delete</b><small>Block users from deleting sales bills</small></span></label>`;
  const trialWatermarkToggle = `<label class="platform-access-toggle"><input type="checkbox" name="mod_trial_watermark" data-shop-id="${esc(shop.id || '')}" ${trialWatermarkOn ? 'checked' : ''} onchange="${shop.id ? 'platformSetShopTrialWatermark(this)' : ''}"><span class="platform-toggle-track" aria-hidden="true"><span></span></span><span><b>Free Trial Watermark</b><small>Manual ON/OFF trial watermark overlay</small></span></label>`;
  const whatsappToggle = `<label class="platform-access-toggle"><input type="checkbox" name="mod_whatsapp" data-shop-id="${esc(shop.id || '')}" ${whatsappOn ? 'checked' : ''} onchange="${shop.id ? 'platformSetShopWhatsappAccess(this)' : 'platformToggleMultiBranchCard(this.form?.querySelector(\'input[name=mod_multi_branch]\'))'}"><span class="platform-toggle-track" aria-hidden="true"><span></span></span><span><b>WhatsApp Module</b><small>Opt-in per shop · Enable WhatsApp icons, 4-digit check &amp; Settings</small></span></label>`;
  const waMktToggle = `<label class="platform-access-toggle"><input type="checkbox" name="mod_whatsapp_marketing" data-shop-id="${esc(shop.id || '')}" ${waMktOn ? 'checked' : ''} onchange="${shop.id ? 'platformSetShopWaMarketingAccess(this)' : ''}"><span class="platform-toggle-track" aria-hidden="true"><span></span></span><span><b>WhatsApp Marketing Pro</b><small>Opt-in per shop · Bulk Auto Sender, Time Scheduler &amp; Rate Card</small></span></label>`;
  const loanToggle = `<label class="platform-access-toggle"><input type="checkbox" name="jewel_loan" data-shop-id="${esc(shop.id || '')}" ${loanChecked ? 'checked' : ''} onchange="${shop.id ? 'platformSetLoanAccess(this)' : 'platformToggleMultiBranchCard(this.form?.querySelector(\'input[name=mod_multi_branch]\'))'}"><span class="platform-toggle-track" aria-hidden="true"><span></span></span><span><b>Jewel Loan &amp; Auction</b><small>Allow Jewel Loan &amp; Auction module</small></span></label>`;
  const estOnlyNow = window.platformIsEstOnlyMods(modPrefs.modules);
  const customModes = typeof window.platformGetCustomWorkspaceModes === 'function' ? window.platformGetCustomWorkspaceModes() : [];
  const customModeBtns = customModes.map(m => `<span class="gl-sa-cmode-wrap" style="display:inline-flex;align-items:center;gap:2px"><button type="button" class="gl-sa-mini-btn" onclick="platformApplyCustomWorkspaceMode(this,'${esc(m.id)}')">★ ${esc(m.name)}</button><button type="button" class="gl-sa-mini-btn" style="padding:2px 6px;color:#b91c1c" title="Delete ${esc(m.name)}" onclick="platformDeleteCustomWorkspaceMode('${esc(m.id)}',this)">×</button></span>`).join('');
  const estOnlyBar = `<div class="gl-sa-estonly-bar" style="grid-column:1/-1;margin:2px 0 8px;padding:9px 12px;border:1.5px dashed #0f4c32;border-radius:10px;background:rgba(15,76,50,.05);display:flex;align-items:center;gap:8px;flex-wrap:wrap"><b style="font-size:12.5px">Retail workspace mode:</b><button type="button" class="${estOnlyNow ? 'primary' : ''} gl-sa-mini-btn" onclick="platformBulkModules(this,'estonly')">🧾 Estimation / Quotation Only</button><button type="button" class="gl-sa-mini-btn" onclick="platformBulkModules(this,'defaults')">Full Retail ERP</button>${customModeBtns}<button type="button" class="gl-sa-mini-btn" style="border-color:#b88728;color:#7b5f24;font-weight:700" onclick="platformSaveCustomWorkspaceMode(this)">+ Save Current as Mode</button><small class="muted">${estOnlyNow ? 'Currently: Estimation / Quotation Only — shop sees only this module.' : 'Pick a preset or turn modules ON/OFF below and save as your own named mode.'}</small></div>`;
  const rateUrl = String(modPrefs.rateSourceUrl || '');
  const rf = modPrefs.lastRateFetch || null;
  const rateStatusHtml = rf
    ? (rf.ok
      ? `<div class="gl-sa-rateurl-status" style="flex:1 1 100%;font-size:11.5px;color:#15803d;font-weight:700">✓ Last Fetched (${esc(platformDateTime(rf.at))}): 24K ₹${esc(rf.gold24 || '—')} · 22K ₹${esc(rf.gold22 || '—')} · 18K ₹${esc(rf.gold18 || '—')} · Silver ₹${esc(rf.silver || '—')}</div>`
      : `<div class="gl-sa-rateurl-status" style="flex:1 1 100%;font-size:11.5px;color:#b91c1c;font-weight:700">✕ Fetch Failed (${esc(platformDateTime(rf.at))}): ${esc(rf.error || 'Error')}</div>`)
    : `<div class="gl-sa-rateurl-status muted" style="flex:1 1 100%;font-size:11px">Paste a bullion/jewellery website URL and click <b>Fetch &amp; Update Rate</b> to test &amp; view live fetched rates here.</div>`;
  const rateUrlBox = `<div class="gl-sa-rateurl-box" style="grid-column:1/-1;margin:2px 0 8px;padding:9px 12px;border:1px solid #d4af37;border-radius:10px;background:rgba(212,175,55,.07);display:${shop.shared_rates_enabled!==false?'flex':'none'};align-items:center;gap:8px;flex-wrap:wrap"><b style="font-size:12px">🌐 Live Rate Website URL:</b><input type="url" name="rate_source_url" value="${esc(rateUrl)}" placeholder="https://example.com/gold-rate-today" style="flex:1;min-width:220px;min-height:34px;padding:5px 10px;border-radius:8px;border:1px solid var(--line,#d4c9b4)"><button type="button" class="primary gl-sa-mini-btn" onclick="platformFetchShopRateFromUrl(this,'${esc(shop.id || '')}')">Fetch &amp; Update Rate</button>${rateStatusHtml}</div>`;
  return `<div class="platform-checks">${toggle('retail','Retail',!!shop.retail_enabled,'Customer workspace')}${toggle('wholesale','Wholesale',!!shop.wholesale_enabled,'Party workspace')}${toggle('shared_rates','Live shared rate',shop.shared_rates_enabled!==false,'Auto-update from Super Admin','onchange="platformToggleRateUrlBox(this)"')}${appUpdatesToggle}${screenProtToggle}${lockSalesDelToggle}${trialWatermarkToggle}${toggle('mod_multi_branch','Multi-Branch Access',mbOn,'Off by default · Show Branch Switcher & HO Overview','onchange="platformToggleMultiBranchCard(this);' + (shop.id ? 'platformSetShopModule(this,\'multi_branch\')' : '') + '"')}${themeStudioToggle}${formatDesignerToggle}${whatsappToggle}${waMktToggle}${loanToggle}${customerApp}</div>${rateUrlBox}${estOnlyBar}${mbConfigBox}${granularHtml}`;
}
window.platformToggleRateUrlBox = function(cb) {
  const form = cb?.closest?.('form');
  const box = form?.querySelector?.('.gl-sa-rateurl-box');
  if (box) box.style.display = cb.checked ? 'flex' : 'none';
};
window.platformFetchShopRateFromUrl = async function(btn, shopId) {
  const form = btn?.closest?.('form');
  const inp = form?.querySelector?.('input[name="rate_source_url"]');
  const url = String(inp?.value || '').trim();
  if (!url || !/^https?:\/\//i.test(url)) { say('Enter a valid website URL starting with https:// or http://'); return; }
  if (shopId) {
    try {
      const all = JSON.parse(localStorage.getItem('goldleaf_admin_shop_modules') || '{}');
      all[shopId] = Object.assign({}, all[shopId] || {}, { rateSourceUrl: url, updatedAt: new Date().toISOString() });
      localStorage.setItem('goldleaf_admin_shop_modules', JSON.stringify(all));
      await window.platformSyncModulePrefsToCloud?.();
    } catch (_) {}
  }
  if (!client || !session) { say('Rate URL saved locally.'); return; }
  const statusEl = form?.querySelector?.('.gl-sa-rateurl-status');
  const setSt = (ok, txt) => { if (statusEl) { statusEl.style.color = ok ? '#15803d' : '#b91c1c'; statusEl.style.fontWeight = '700'; statusEl.textContent = txt; } };
  const prev = btn.textContent; btn.disabled = true; btn.textContent = 'Fetching…'; setSt(true, '⏳ Fetching rates from website…');
  try {
    const res = await client.functions.invoke('fetch-gold-rate', { body: { shop_id: shopId, url } });
    if (res.error) throw res.error;
    const d = res.data || {};
    if (!d.ok) throw new Error(d.error || 'Could not extract rates from this URL.');
    const nowIso = new Date().toISOString();
    if (shopId) {
      try {
        const all = JSON.parse(localStorage.getItem('goldleaf_admin_shop_modules') || '{}');
        all[shopId] = Object.assign({}, all[shopId] || {}, { rateSourceUrl: url, updatedAt: nowIso, lastRateFetch: { ok: true, gold24: d.gold24, gold22: d.gold22, gold18: d.gold18, silver: d.silver, at: nowIso } });
        localStorage.setItem('goldleaf_admin_shop_modules', JSON.stringify(all));
        await window.platformSyncModulePrefsToCloud?.();
      } catch (_) {}
    }
    const msg = '✓ Fetched & Updated: 24K ₹' + (d.gold24 || '—') + ' · 22K ₹' + (d.gold22 || '—') + ' · 18K ₹' + (d.gold18 || '—') + ' · Silver ₹' + (d.silver || '—');
    setSt(true, msg);
    say(msg);
  } catch (e) {
    const errMsg = e?.message || 'Could not fetch rate from URL.';
    if (shopId) {
      try {
        const all = JSON.parse(localStorage.getItem('goldleaf_admin_shop_modules') || '{}');
        all[shopId] = Object.assign({}, all[shopId] || {}, { rateSourceUrl: url, lastRateFetch: { ok: false, error: errMsg, at: new Date().toISOString() } });
        localStorage.setItem('goldleaf_admin_shop_modules', JSON.stringify(all));
        await window.platformSyncModulePrefsToCloud?.();
      } catch (_) {}
    }
    setSt(false, '✕ Fetch Failed: ' + errMsg);
    say(errMsg);
  } finally {
    btn.disabled = false; btn.textContent = prev;
  }
};
window.platformGetCustomWorkspaceModes = function() {
  try {
    const arr = JSON.parse(localStorage.getItem('gl_custom_workspace_modes') || '[]');
    return Array.isArray(arr) ? arr : [];
  } catch (_) { return []; }
};
window.platformSaveCustomWorkspaceMode = function(btn) {
  const form = btn?.closest?.('form') || document;
  const mods = {};
  form.querySelectorAll('input[type="checkbox"][name^="mod_"]').forEach(cb => {
    const k = cb.name.slice(4);
    if (k) mods[k] = !!cb.checked;
  });
  const name = (window.prompt('Enter a name for this Retail Workspace Mode (e.g. Estimation + Backup):') || '').trim();
  if (!name) return;
  const modes = window.platformGetCustomWorkspaceModes().filter(m => m && m.name !== name);
  modes.push({ id: 'cm_' + Date.now().toString(36), name, modules: mods });
  try { localStorage.setItem('gl_custom_workspace_modes', JSON.stringify(modes)); } catch (_) {}
  if (typeof say === 'function') say('Saved "' + name + '" to Retail Workspace Modes.');
  if (typeof render === 'function') render();
};
window.platformApplyCustomWorkspaceMode = function(btn, id) {
  const mode = window.platformGetCustomWorkspaceModes().find(m => m && m.id === id);
  if (!mode || !mode.modules) return;
  const form = btn?.closest?.('form') || document;
  const retailCb = form.querySelector('input[name="retail"]');
  if (retailCb) retailCb.checked = true;
  form.querySelectorAll('input[type="checkbox"][name^="mod_"]').forEach(cb => {
    const k = cb.name.slice(4);
    if (k in mode.modules) cb.checked = !!mode.modules[k];
  });
  const anyMod = form.querySelector('input[type="checkbox"][name^="mod_"][data-shop-id]');
  const shopId = anyMod?.getAttribute('data-shop-id') || '';
  if (shopId && typeof window.platformSaveShopModulesMap === 'function') {
    window.platformSaveShopModulesMap(shopId, mode.modules, 'Custom mode "' + mode.name + '" applied & synced live');
  } else if (typeof say === 'function') {
    say('"' + mode.name + '" applied — click Save to apply.');
  }
};
window.platformDeleteCustomWorkspaceMode = function(id, btn) {
  const modes = window.platformGetCustomWorkspaceModes().filter(m => m && m.id !== id);
  try { localStorage.setItem('gl_custom_workspace_modes', JSON.stringify(modes)); } catch (_) {}
  btn?.closest?.('.gl-sa-cmode-wrap')?.remove();
  if (typeof say === 'function') say('Custom workspace mode removed.');
};
window.platformCheckTrialEnds = function() {
  try {
    if (!goldleafContext?.is_super_admin || !Array.isArray(goldleafAdminShops)) return;
    let seen = {}; try { seen = JSON.parse(localStorage.getItem('gl_trial_end_logged') || '{}') || {}; } catch (_) {}
    let changed = false;
    goldleafAdminShops.forEach(s => {
      const isTrial = /trial|demo/i.test(String(s.plan || '')) || String(s.subscription_status || '') === 'trial';
      if (!isTrial) return;
      let st = null; try { st = platformShopExpiryState(s); } catch (_) {}
      if (!st || !st.isExpired) return;
      const key = s.id + '|' + String(s.expires_at || '');
      if (seen[key]) return;
      seen[key] = Date.now(); changed = true;
      platformLogAudit('Trial Ended', s.shop_name || s.id, 'Trial expired ' + platformDateTime(s.expires_at) + ' · Owner: ' + (s.email || '—'));
      try { say('Trial ended: ' + (s.shop_name || 'a shop') + ' (' + (s.email || '') + ')'); } catch (_) {}
      try { window.glNotifyDevice?.('Trial ended', (s.shop_name || 'Shop') + ' — free trial has expired.', 'gl-trial-end-' + s.id, 'Audit & security', true); } catch (_) {}
    });
    if (changed) localStorage.setItem('gl_trial_end_logged', JSON.stringify(seen));
  } catch (_) {}
};
function platformDashboard() {
  try { window.platformCheckTrialEnds(); } catch (_) {}
  const shops = goldleafAdminShops, paid = shops.filter(s => s.payment_count > 0), active = shops.filter(s => ['active','trial'].includes(s.subscription_status) && Date.parse(s.expires_at) > Date.now());
  const awaitingShops = shops.filter(s => !s.retail_enabled && !s.wholesale_enabled);
  const awaitingCount = awaitingShops.length;
  const pendingNotifPanel = awaitingCount > 0 ? `<section class="panel" style="border:2px solid #d97706;background:rgba(245,158,11,.08);margin-bottom:12px"><div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px"><h2 class="gl-sa-h2" style="margin:0;color:#b45309">${saIcon('bell', 18)}<span>Pending Shop Registrations (${awaitingCount}) — Approval Required</span></h2><button type="button" class="primary gl-sa-mini-btn" onclick="platformShopFilter='Awaiting Access';platformShopSearch='';platformOpen('Shops & access')">Review All Pending →</button></div><div style="display:grid;gap:8px">${awaitingShops.map(s => `<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:9px 12px;border-radius:10px;background:var(--white,#fff);border:1px solid rgba(217,119,6,.35)"><div><b>${esc(s.shop_name)}</b> <small class="muted">· ${esc(s.email || '—')} · ${esc(s.phone || '—')}</small><div class="muted" style="font-size:12px;margin-top:2px">GST: <b>${esc(s.gst_number || '—')}</b> · Address: ${esc(s.address || '—')} · Registered: ${platformDateTime(s.created_at)}</div></div><button type="button" class="primary gl-sa-mini-btn" onclick="platformShopFilter='Awaiting Access';platformShopSearch='${esc(s.shop_name)}';platformOpen('Shops & access')">Approve &amp; Set Modules →</button></div>`).join('')}</div></section>` : '';
  const expiredCount = shops.filter(s => platformShopExpiryState(s).isExpired).length;
  const totalUsers = shops.reduce((sum, s) => sum + n(s.owner_count) + n(s.member_count), 0);
  const totalPaid = rateMoney(shops.reduce((sum, s) => sum + n(s.total_paid), 0));
  const attentionHtml = (awaitingCount > 0 || expiredCount > 0)
    ? `<div class="gl-sa-attention-bar">${awaitingCount > 0 ? `<button type="button" class="gl-sa-attn-chip is-warn" onclick="platformShopFilter='Awaiting Access';platformShopSearch='';platformOpen('Shops & access')">${saIcon('clock', 13)}<span><b>${awaitingCount}</b> awaiting workspace approval</span>${saIcon('chevronRight', 13)}</button>` : ''}${expiredCount > 0 ? `<button type="button" class="gl-sa-attn-chip is-danger" onclick="platformShopFilter='Expired';platformShopSearch='';platformOpen('Shops & access')">${saIcon('alertTriangle', 13)}<span><b>${expiredCount}</b> expired subscriptions</span>${saIcon('chevronRight', 13)}</button>` : ''}</div>`
    : '';
  return platformTop('Super Admin', 'Your shop registrations, subscriptions, access and shared rates.', 'dashboard')
    + attentionHtml + pendingNotifPanel
    + `<div class="cards platform-metrics">`
    + saKpiCard('SIGNED-UP SHOPS', shops.length, 'shops', 'Shops & access', 'All')
    + saKpiCard('PAID SHOPS', paid.length, 'check', 'Payments', '', 'ok')
    + saKpiCard('ACTIVE SHOPS', active.length, 'shield', 'Shops & access', 'Active', 'ok')
    + saKpiCard('AWAITING ACCESS', awaitingCount, 'clock', 'Shops & access', 'Awaiting Access', awaitingCount ? 'warn' : '')
    + saKpiCard('TOTAL USERS', totalUsers, 'users', 'Users & seats')
    + saKpiCard('PAYMENTS RECORDED', totalPaid, 'payment', 'Payments', '', 'gold')
    + `</div>`
    + `<section class="panel gl-sa-invite-panel"><div class="goldleaf-admin-head"><h2 class="gl-sa-h2">${saIcon('link', 17)}<span>Shop Signup &amp; Onboarding Link</span></h2><span class="gl-sa-status gl-sa-status-muted">7-day trial · owner signup</span></div><p class="muted" style="margin:0 0 10px">Share this link with new showrooms to register their details. You approve Retail, Wholesale, or both.</p><div class="platform-link"><input readonly aria-label="Shop signup link" value="${esc(platformLink() + '?signup=1')}"><button type="button" class="gl-sa-btn-ico" onclick="platformCopySignup(this)">${saIcon('copy', 14)}<span>Copy Link</span></button><button type="button" class="primary gl-sa-btn-ico" onclick="platformOpen('Create shop')">${saIcon('shopAdd', 14)}<span>Create Shop Invitation</span></button></div></section>`
    + `<section class="panel"><div class="goldleaf-admin-head"><h2 class="gl-sa-h2">${saIcon('shops', 17)}<span>Recent Registrations</span></h2><button type="button" class="gl-sa-btn-ico gl-sa-mini-btn" onclick="platformOpen('Shops & access')"><span>Manage All Shops</span>${saIcon('chevronRight', 13)}</button></div>${shops.length ? table(['Shop','Owner email','Registered','Plan','Workspace access','Payment','Actions'], shops.slice(0,8).map(s => { const st = platformShopExpiryState(s); const ini = esc((s.shop_name || 'G').trim().slice(0, 2).toUpperCase()); const stCls = (st.isExpired || !st.statusActive) ? 'expired' : !st.hasWorkspace ? 'warn' : 'ok'; const stLbl = esc(s.plan) + (st.isExpired ? ' · EXPIRED' : !st.statusActive ? ' · ' + esc(s.subscription_status) : ''); return [`<div class="gl-sa-shop-cell"><span class="gl-sa-avatar">${ini}</span><b>${esc(s.shop_name)}</b></div>`,esc(s.email),platformDate(s.created_at),`<span class="gl-sa-status gl-sa-status-${stCls}"><i class="gl-sa-dot"></i>${stLbl}</span>`,platformModules(s),s.payment_count > 0 ? '<span class="gl-sa-status gl-sa-status-ok">Paid · ' + rateMoney(s.total_paid) + '</span>' : '<span class="muted">No payment</span>',`<div class="platform-row-actions"><button type="button" class="platform-icon-action gl-sa-act-btn" data-gl-keep-text="1" title="Edit registration" aria-label="Edit ${esc(s.shop_name)}" onclick="platformEditRegistration('${s.id}')">${saIcon('edit', 14)}</button><button type="button" class="platform-icon-action gl-sa-act-btn danger" data-gl-keep-text="1" title="Delete registration" aria-label="Delete ${esc(s.shop_name)}" onclick="platformDeleteRegistration('${s.id}')">${saIcon('trash', 14)}</button></div>`]; })) : '<div class="empty">No shops registered yet.</div>'}</section>`
    + `<p class="hint">Paid counts use payments recorded after receiving money. Renewing a trial or changing seats does not mark a shop as paid.</p><div id="platformRegistrationDialog"></div>`;
}
function platformUsersView(){
  const shops=goldleafAdminShops,totalOwners=shops.reduce((s,x)=>s+n(x.owner_count),0),totalMembers=shops.reduce((s,x)=>s+n(x.member_count),0);
  const liveScreens = Array.isArray(window.platformActiveScreens) ? window.platformActiveScreens : [];
  const shopNameById = new Map(shops.map(s => [s.id, s.shop_name]));
  const screenCountByShop = new Map();
  liveScreens.forEach(sc => screenCountByShop.set(sc.shop_id, (screenCountByShop.get(sc.shop_id) || 0) + 1));
  const maxTotalScreens = shops.reduce((s,x)=>s+Math.max(1,n(x.user_seats)>0?n(x.user_seats):n(x.owner_seats)),0);
  return platformTop('Users & seats','Review shop owners, staff usage, live concurrent screens and Super Admin-controlled limits.', 'users')
    + `<div class="cards platform-metrics">${saKpiCard('LIVE SCREENS',liveScreens.length,'monitor','','','ok')}${saKpiCard('TOTAL OWNERS',totalOwners,'crown')}${saKpiCard('TOTAL STAFF',totalMembers,'users')}${saKpiCard('OWNER SEATS',shops.reduce((s,x)=>s+n(x.owner_seats),0),'roles')}${saKpiCard('MAX SCREEN SEATS',maxTotalScreens,'plans','','','gold')}</div>`
    + `<section class="panel"><div class="goldleaf-admin-head"><h2 class="gl-sa-h2">${saIcon('users', 17)}<span>Seat &amp; Active Screen Limits by Shop</span></h2><button type="button" class="gl-sa-btn-ico" onclick="platformExportShopsCsv()">${saIcon('download', 14)}<span>Export CSV</span></button></div>${shops.length?table(['Shop','Owner email','Live screens / Allowed','Owners used / allowed','Users used / allowed','Access'],shops.map(x=>{const maxSc=Math.max(1,n(x.user_seats)>0?n(x.user_seats):n(x.owner_seats));const curSc=screenCountByShop.get(x.id)||0;const pct=Math.min(100,Math.round((curSc/maxSc)*100));const tone=curSc>=maxSc?'warn':'ok';return ['<b>'+esc(x.shop_name)+'</b>',esc(x.email),`<div class="gl-sa-meter-cell"><span class="gl-sa-status gl-sa-status-${tone}">${curSc} / ${maxSc}</span><span class="gl-sa-meter"><i style="width:${pct}%"></i></span></div>`,n(x.owner_count)+' / '+n(x.owner_seats),n(x.member_count)+' / '+n(x.user_seats),platformModules(x)];})):'<div class="empty">No registered shops yet.</div>'}</section>`
    + `<section class="panel"><div class="goldleaf-admin-head"><h2 class="gl-sa-h2">${saIcon('monitor', 17)}<span>Live Open Screens Right Now (${liveScreens.length})</span></h2><button type="button" class="gl-sa-btn-ico" onclick="platformRefresh(true)">${saIcon('refresh', 14)}<span>Refresh Live Screens</span></button></div>${liveScreens.length?table(['Shop','User Email','Device / App','Opened','Last Seen','Action'],liveScreens.map(sc=>[esc(shopNameById.get(sc.shop_id)||sc.shop_id),esc(sc.user_email||'-'),`<span class="gl-sa-device-cell">${saIcon(sc.app_type==='apk'?'smartphone':'monitor', 14)}<span>${esc(sc.device_label||'Browser')}</span></span>`,platformDateTime(sc.created_at),platformDateTime(sc.last_seen_at),`<button type="button" class="platform-icon-action gl-sa-act-btn danger" data-gl-keep-text="1" title="Disconnect this screen" aria-label="Disconnect screen" onclick="platformKickScreen('${esc(sc.screen_id)}')">${saIcon('power', 14)}</button>`])):'<div class="empty">No active shop screens open right now.</div>'}</section>`;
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
    packagePrice: String(f.elements.packagePrice?.value || '').trim(),
    discountText: String(f.elements.discountText?.value || '').trim(),
    intervalMinutes: Math.max(0, Math.round(Number(f.elements.intervalMinutes?.value || 0))),
    pushNotify: !!f.elements.pushNotify?.checked,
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
  return platformTop('Announcements & Broadcasts', 'Publish release notices, daily free-trial graphic popups, or billing reminders to every shop.', 'bell')
    + `<section class="panel gl-sa-gold-panel">
      <div class="goldleaf-admin-head"><div><h2 class="gl-sa-h2">${saIcon('sparkles', 18)}<span>Daily Free-Trial Offer Popup (Graphic Image + Subscribe)</span></h2><p class="muted">Upload an offer graphic shown once daily to Trial/Demo shops with a Subscribe button and Close control.</p></div></div>
      <form onsubmit="platformSaveTrialOfferPopup(event)" class="grid">
        <div style="grid-column:1/-1"><label class="platform-access-toggle" style="width:fit-content"><input type="checkbox" name="active" ${offer.active ? 'checked' : ''}><span class="platform-toggle-track" aria-hidden="true"><span></span></span><span><b>Enable Daily Trial Offer Popup</b><small>Shows once per day on Trial &amp; Demo accounts</small></span></label></div>
        ${platformInput('Offer Headline', 'title', 'text', offer.title || 'Special Goldleaf Offer — Upgrade Today!', 'maxlength="120" placeholder="e.g. Limited-Time Yearly Plan Offer!"')}
        ${platformInput('Subscribe Button Text', 'ctaLabel', 'text', offer.ctaLabel || 'Subscribe Now', 'maxlength="40"')}
        ${platformInput('WhatsApp / Contact No.', 'whatsapp', 'tel', offer.whatsapp || '', 'maxlength="20" placeholder="e.g. 919876543210"')}
        ${platformInput('Package Price (Optional)', 'packagePrice', 'text', offer.packagePrice || '', 'maxlength="40" placeholder="e.g. ₹14,999 / Year"')}
        ${platformInput('Discount Offer (Optional)', 'discountText', 'text', offer.discountText || '', 'maxlength="40" placeholder="e.g. 25% OFF / ₹3,000 OFF"')}
        ${platformInput('Repeat Every (Minutes · 0 = Once/Day)', 'intervalMinutes', 'number', String(offer.intervalMinutes ?? 60), 'min="0" max="1440" step="1" title="e.g. 60 = Every 1 Hour, 30 = Every 30 Mins, 0 = Once per day"')}
        <div class="field"><label class="platform-access-toggle" style="margin-top:16px"><input type="checkbox" name="pushNotify" ${offer.pushNotify !== false ? 'checked' : ''}><span class="platform-toggle-track" aria-hidden="true"><span></span></span><span><b>Send Push Notification</b><small>Notify Android App &amp; Browser on each trigger</small></span></label></div>
        <div class="field"><label>Upload Offer Graphic Image<input type="file" accept="image/*" onchange="platformUploadTrialOfferImage(this)"></label></div>
        <div class="field wide"><label>Offer Message<textarea name="message" rows="2" placeholder="Highlight plan discounts, GST filing, thermal tag print, etc.">${esc(offer.message || '')}</textarea></label></div>
        <div class="gl-sa-form-actions" style="grid-column:1/-1;display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <img id="glTrialOfferImgPreview" src="${esc(imgSrc)}" ${imgSrc ? '' : 'hidden'} alt="Offer preview" style="max-height:84px;max-width:200px;border-radius:9px;border:1px solid var(--line);object-fit:contain">
          <button type="button" class="gl-sa-btn-ico" onclick="platformClearTrialOfferImage()">${saIcon('trash', 14)}<span>Remove Image</span></button>
          <button type="button" class="gl-sa-btn-ico" onclick="window.glMaybeShowDailyTrialOfferPopup&&glMaybeShowDailyTrialOfferPopup(true)">${saIcon('eye', 14)}<span>Preview Popup</span></button>
          <button type="submit" class="primary gl-sa-btn-ico">${saIcon('save', 14)}<span>Save Offer Popup</span></button>
        </div>
      </form>
    </section>
    <section class="panel"><h2 class="gl-sa-h2">${saIcon('bell', 17)}<span>Publish New Announcement</span></h2><form onsubmit="platformSaveAnnouncement(event)" class="grid">${platformInput('Title *','title','text','','required maxlength="120" placeholder="e.g. GST Update / Maintenance Window"')}<div class="field"><label>Severity<select name="severity"><option value="info">Info / Release</option><option value="urgent">Urgent Alert</option></select></label></div>        <div class="field"><label>Audience<select name="targetShop">${shopOpts}</select></label></div>
        <div class="field"><label>Publish Action<button type="submit" class="primary gl-sa-btn-ico" style="width:100%;height:36px;min-height:36px;margin:0">${saIcon('bell', 14)}<span>Publish Announcement</span></button></label></div>
        <div class="field wide" style="grid-column:1/-1"><label>Message *<textarea name="message" required rows="2" placeholder="Visible inside every shop header Announcements bell..."></textarea></label></div>
      </form></section>`
    + `<section class="panel"><h2 class="gl-sa-h2">${saIcon('fileText', 17)}<span>Published Announcements (${list.length})</span></h2>${list.length ? table(['Date','Title','Severity','Audience','Status','Actions'], list.map(a => [platformDate(a.createdAt), '<b>'+esc(a.title)+'</b><br><small class="muted">'+esc(a.message)+'</small>', esc(a.severity||'info'), esc(a.targetShop==='ALL'?'All Shops':(goldleafAdminShops.find(s=>s.id===a.targetShop)?.shop_name||a.targetShop)), a.active!==false?`<span class="gl-sa-status gl-sa-status-ok"><i class="gl-sa-dot"></i>Active</span>`:`<span class="gl-sa-status gl-sa-status-muted">Paused</span>`, `<div class="platform-row-actions"><button type="button" class="gl-sa-mini-btn" data-gl-keep-text="1" onclick="platformToggleAnnouncement('${esc(a.id)}')">${a.active!==false?'Pause':'Activate'}</button><button type="button" class="platform-icon-action gl-sa-act-btn danger" data-gl-keep-text="1" title="Delete Announcement" aria-label="Delete" onclick="platformDeleteAnnouncement('${esc(a.id)}')">${saIcon('trash', 14)}</button></div>`])) : '<div class="empty">No announcements published yet.</div>'}</section>`;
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
  return platformTop('Payments & Billing Ledger','Monitor recorded subscription receipts, MRR/revenue, expiring renewals, and unpaid shops.', 'payment')
    + `<div class="cards platform-metrics">${saKpiCard('PAYING SHOPS',paid.length,'check','','','ok')}${saKpiCard('UNPAID SHOPS',shops.length-paid.length,'alertTriangle','','',shops.length-paid.length?'warn':'')}${saKpiCard('EXPIRING ≤ 30D',expiringSoon.length,'clock','','',expiringSoon.length?'warn':'')}${saKpiCard('PAYMENTS RECORDED',shops.reduce((s,x)=>s+n(x.payment_count),0),'fileText')}${saKpiCard('TOTAL RECEIVED',rateMoney(total),'payment','','','gold')}</div>`
    + `<section class="panel"><div class="goldleaf-admin-head"><h2 class="gl-sa-h2">${saIcon('payment', 17)}<span>Payment &amp; Renewal Summary</span></h2><button type="button" class="gl-sa-btn-ico" onclick="platformExportShopsCsv()">${saIcon('download', 14)}<span>Export CSV</span></button></div>${shops.length?table(['Shop','Plan','Branches Cap','Payment records','Received','Expires','Status'],shops.map(x=>{const pr=platformGetModulePrefs(x.id);const st=platformShopExpiryState(x);const stCls=st.isExpired?'expired':!st.statusActive?'warn':'ok';return ['<b>'+esc(x.shop_name)+'</b>',esc(x.plan),n(pr.branchLimit||1)+' br',n(x.payment_count),rateMoney(x.total_paid),platformDate(x.expires_at),`<span class="gl-sa-status gl-sa-status-${stCls}"><i class="gl-sa-dot"></i>${esc(x.subscription_status)}</span>`];})):'<div class="empty">No payment information yet.</div>'}</section>`;
}
function platformReportsView(){
  const shops=goldleafAdminShops,retail=shops.filter(x=>x.retail_enabled).length,wholesale=shops.filter(x=>x.wholesale_enabled).length,both=shops.filter(x=>x.retail_enabled&&x.wholesale_enabled).length,expired=shops.filter(x=>platformShopExpiryState(x).isExpired).length;
  const awaiting=shops.filter(x=>!x.retail_enabled&&!x.wholesale_enabled).length;
  return platformTop('Platform reports','A compact overview of registrations, access, subscriptions and adoption.', 'reports')+`<div class="cards platform-metrics">${saKpiCard('REGISTERED SHOPS',shops.length,'shops','Shops & access','All')}${saKpiCard('RETAIL ENABLED',retail,'check')}${saKpiCard('WHOLESALE ENABLED',wholesale,'plans')}${saKpiCard('BOTH WORKSPACES',both,'crown','','','gold')}${saKpiCard('EXPIRED',expired,'alertTriangle','Shops & access','Expired',expired?'warn':'')}${saKpiCard('AWAITING ACCESS',awaiting,'clock','Shops & access','Awaiting Access',awaiting?'warn':'')}</div><section class="panel"><div class="goldleaf-admin-head"><h2 class="gl-sa-h2">${saIcon('reports', 17)}<span>Platform Account Report</span></h2><button type="button" class="gl-sa-btn-ico" onclick="platformExportShopsCsv()">${saIcon('download', 14)}<span>Export CSV</span></button></div>${shops.length?table(['Shop','Registered','Plan','Workspace','Users','Payments','Expiry'],shops.map(x=>['<b>'+esc(x.shop_name)+'</b>',platformDate(x.created_at),esc(x.plan),platformModules(x),n(x.owner_count)+n(x.member_count),rateMoney(x.total_paid),platformDate(x.expires_at)])):'<div class="empty">No platform records yet.</div>'}</section>`;
}
window.platformEditRegistration=function(shopId){const s=goldleafAdminShops.find(x=>x.id===shopId);if(!s)return;const host=document.getElementById('platformRegistrationDialog');if(!host)return;host.innerHTML=`<div class="platform-dialog-backdrop" onclick="if(event.target===this)platformCloseRegistrationDialog()"><section class="platform-dialog" role="dialog" aria-modal="true" aria-labelledby="platformEditTitle"><div class="goldleaf-admin-head"><div><h2 id="platformEditTitle" class="gl-sa-h2">${saIcon('edit', 16)}<span>Edit Registration</span></h2><div class="muted">${esc(s.email)}</div></div><button type="button" class="platform-icon-action gl-sa-act-btn" data-gl-keep-text="1" aria-label="Close" onclick="platformCloseRegistrationDialog()">${saIcon('x', 15)}</button></div><form onsubmit="platformSaveRegistration(event)"><input type="hidden" name="shop_id" value="${s.id}"><div class="grid">${platformInput('Shop name *','shop_name','text',s.shop_name,'required maxlength="120"')}${platformInput('GST number *','gst_number','text',s.gst_number,'required maxlength="15" pattern="[A-Za-z0-9]{15}"')}${platformInput('Phone *','phone','tel',s.phone,'required minlength="10" maxlength="20"')}<div class="field wide"><label>Address *<textarea name="address" required maxlength="500">${esc(s.address)}</textarea></label></div></div><div class="right"><button type="button" onclick="platformCloseRegistrationDialog()">Cancel</button><button class="primary gl-sa-btn-ico">${saIcon('save', 14)}<span>Save Changes</span></button></div></form></section></div>`;};
window.platformCloseRegistrationDialog=function(){const host=document.getElementById('platformRegistrationDialog');if(host)host.innerHTML='';};
window.platformSaveRegistration=async function(event){event.preventDefault();const f=new FormData(event.target);await platformMutation('goldleaf_admin_update_registration',{p_shop_id:f.get('shop_id'),p_shop_name:String(f.get('shop_name')).trim(),p_gst_number:String(f.get('gst_number')).trim(),p_address:String(f.get('address')).trim(),p_phone:String(f.get('phone')).trim()},'Shop registration updated.');platformCloseRegistrationDialog();};
window.platformDeleteRegistration=async function(shopId){const s=goldleafAdminShops.find(x=>x.id===shopId);if(!s)return;if(!(await glModalConfirm(`Delete ${s.shop_name} from active registrations?\n\nIts login access will be suspended immediately. The cloud data is retained for recovery.`)))return;await platformMutation('goldleaf_admin_archive_shop',{p_shop_id:shopId},'Shop registration deleted and access suspended.');};
window.glSaCopyText = async function(text, btn, msg = 'Copied to clipboard.') {
  try {
    await navigator.clipboard.writeText(text);
    if (btn) {
      const prev = btn.innerHTML;
      btn.innerHTML = saIcon('check', 14) + '<span>Copied</span>';
      btn.classList.add('is-copied');
      setTimeout(() => { btn.innerHTML = prev; btn.classList.remove('is-copied'); }, 1800);
    }
    say(msg);
  } catch { say(msg); }
};
window.platformCopySignup = function(btn) { return window.glSaCopyText(platformLink() + '?signup=1', btn, 'Shop signup link copied.'); };
window.glSaToggleAllShops = function(btn) {
  const cards = [...document.querySelectorAll('details.gl-sa-shop-card')];
  if (!cards.length) return;
  const openAny = cards.some(c => !c.open);
  cards.forEach(c => { c.open = openAny; });
  if (btn) btn.querySelector('span') && (btn.querySelector('span').textContent = openAny ? 'Collapse All' : 'Expand All');
};
const glShopCode = id => { const raw = String(id || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase(); return raw ? ('GL-' + raw.slice(0, 6)) : 'GL-000000'; };
window.glShopCode = glShopCode;
function platformShops() {
  const q = platformShopSearch.trim().toLowerCase();
  const counts = { All: goldleafAdminShops.length, Active: 0, Trial: 0, 'Awaiting Access': 0, Expired: 0, Suspended: 0 };
  goldleafAdminShops.forEach(s => {
    const st = platformShopExpiryState(s);
    if (st.canEnter) counts.Active++;
    if (s.subscription_status === 'trial') counts.Trial++;
    if (!st.hasWorkspace) counts['Awaiting Access']++;
    if (st.isExpired) counts.Expired++;
    if (s.subscription_status === 'suspended') counts.Suspended++;
  });
  const filtered = goldleafAdminShops.filter(s => {
    const st = platformShopExpiryState(s);
    if (q && ![s.shop_name, s.email, s.phone, s.gst_number, s.address, s.id, glShopCode(s.id)].join(' ').toLowerCase().includes(q)) return false;
    if (platformShopFilter === 'Active' && !st.canEnter) return false;
    if (platformShopFilter === 'Trial' && s.subscription_status !== 'trial') return false;
    if (platformShopFilter === 'Expired' && !st.isExpired) return false;
    if (platformShopFilter === 'Suspended' && s.subscription_status !== 'suspended') return false;
    if (platformShopFilter === 'Awaiting Access' && st.hasWorkspace) return false;
    return true;
  });
  const curCallDur = window.glVoiceCall?.getPref?.()?.defaultDurationSec ?? 300;
  const durOpts = [[60,'Call Limit: 1 Min'],[300,'Call Limit: 5 Min'],[900,'Call Limit: 15 Min'],[1800,'Call Limit: 30 Min'],[3600,'Call Limit: 1 Hour'],[0,'Call Limit: Manual End']].map(([s,l]) => `<option value="${s}" ${curCallDur===s?'selected':''}>${l}</option>`).join('');
  const statusChips = ['All','Active','Trial','Awaiting Access','Expired','Suspended'].map(v => `<button type="button" class="gl-sa-filter-chip ${v===platformShopFilter?'active':''}" onclick="platformShopFilter='${v}';render()"><span>${v}</span><b>${counts[v]||0}</b></button>`).join('');
  const filterBar = `<section class="panel gl-sa-toolbar-panel"><div class="gl-sa-toolbar-row"><div class="gl-sa-toolbar-l"><div class="gl-sa-search-wrap">${saIcon('search', 14)}<input type="search" placeholder="Search shop, email, GST, phone..." value="${esc(platformShopSearch)}" oninput="platformShopSearch=this.value;render()"></div><select onchange="platformShopFilter=this.value;render()" aria-label="Filter status">${['All','Active','Trial','Expired','Suspended','Awaiting Access'].map(v => `<option ${v===platformShopFilter?'selected':''}>${v}</option>`).join('')}</select>${(q || platformShopFilter !== 'All') ? `<button type="button" class="gl-sa-btn-ico gl-sa-mini-btn" onclick="platformShopSearch='';platformShopFilter='All';render()">${saIcon('x', 13)}<span>Reset</span></button>` : ''}</div><div class="gl-sa-toolbar-r"><span class="muted" style="font-size:12px">${filtered.length} of ${goldleafAdminShops.length} shops</span><button type="button" class="gl-sa-btn-ico gl-sa-mini-btn" onclick="glSaToggleAllShops(this)">${saIcon('chevronDown', 13)}<span>${filtered.length <= 2 ? 'Collapse All' : 'Expand All'}</span></button><div class="gl-sa-select-ico">${saIcon('clock', 13)}<select onchange="window.glVoiceCall&&glVoiceCall.setPref({defaultDurationSec:Number(this.value)})" title="Auto-end duration for 2-way live support calls">${durOpts}</select></div><button type="button" class="gl-sa-btn-ico gl-sa-mini-btn" onclick="window.glVoiceCall&&glVoiceCall.previewConsentFlow()" title="Preview the 2-way Ring -> Accept -> Live Call experience">${saIcon('phone', 13)}<span>Preview Call</span></button><button type="button" class="gl-sa-btn-ico gl-sa-mini-btn" onclick="platformExportShopsCsv()">${saIcon('download', 13)}<span>Export CSV</span></button></div></div><div class="gl-sa-chip-strip" role="group" aria-label="Quick status filter">${statusChips}</div></section>`;
  return platformTop('Shops & access', 'Approve workspaces, manage granular ERP modules, branch limits, seats, renewals and payments.', 'shops') + filterBar + (filtered.map(s => {
    const st = platformShopExpiryState(s);
    const stTone = (st.isExpired || !st.statusActive) ? 'expired' : !st.hasWorkspace ? 'warn' : 'ok';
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
    const scrTone = liveShopScreens.length >= maxShopScreens ? 'warn' : 'ok';
    const screenBadge = `<span class="gl-sa-status gl-sa-status-${scrTone}" title="Live screens / allowed">${saIcon('monitor', 12)}<span>${liveShopScreens.length}/${maxShopScreens}</span></span>`
      + `<button type="button" class="gl-sa-mini-btn gl-sa-btn-call" onclick="event.stopPropagation();platformConfirmShopCall('${esc(s.id)}','${esc(s.shop_name)}','${esc(s.email || '')}')" title="Call Shop Admin (2-click confirm)">${saIcon('phone', 12)}<span>Call</span></button>`
      + (`<button type="button" class="gl-sa-mini-btn" style="border-color:#0f4c32;color:#0f4c32;font-weight:700" onclick="event.stopPropagation();platformLoginAsShop('${s.id}','${esc(s.email || '')}','${esc(s.shop_name)}')" title="Open this shop directly as Shop Admin"><span>🔑 Login</span></button>`)
      + (`<button type="button" class="gl-sa-mini-btn gl-sa-btn-danger" onclick="event.stopPropagation();platformKickShopScreens('${s.id}','${esc(s.shop_name)}')" title="Disconnect all screens of this shop (live now: ${liveShopScreens.length})">${saIcon('power', 12)}<span>Kick</span></button>`)
      + `<button type="button" class="gl-sa-mini-btn" onclick="event.stopPropagation();platformExportShopJson('${esc(s.id)}')" title="Export Tenant JSON">${saIcon('download', 12)}<span>JSON</span></button>`
      + `${saIcon('chevronDown', 15, 'gl-sa-chev')}`;
    const ini = esc((s.shop_name || 'G').trim().slice(0, 2).toUpperCase());
    const shopCode = glShopCode(s.id);
    return `<details class="panel platform-shop gl-sa-shop-card" ${filtered.length <= 2 ? 'open' : ''}><summary class="gl-sa-shop-summary"><div class="gl-sa-shop-cell"><span class="gl-sa-avatar gl-sa-avatar-${stTone}">${ini}</span><div class="gl-sa-shop-title"><b>${esc(s.shop_name)} <button type="button" class="gl-sa-mini-btn" style="font-size:10.5px;padding:1px 6px;margin-left:4px;font-family:monospace;background:#f0fdf4;border-color:#86efac;color:#166534" onclick="event.stopPropagation();event.preventDefault();window.glSaCopyText('${esc(shopCode + ' (' + s.id + ')')}',this,'Shop ID copied')" title="Click to copy Shop ID: ${esc(s.id)}">ID: ${esc(shopCode)}</button></b><small>${esc(s.email)} · ${esc(s.phone)} · Exp <b>${platformDate(s.expires_at)}</b></small></div></div><div class="gl-sa-shop-badges"><span class="gl-sa-status gl-sa-status-${stTone}"><i class="gl-sa-dot"></i>${esc(pillLabel)}</span>${screenBadge}</div></summary><div class="gl-sa-shop-body"><p class="muted" style="margin:4px 0 8px;font-size:11.5px"><b>Shop ID:</b> <code>${esc(shopCode)}</code> (<code>${esc(s.id)}</code>) · GST ${esc(s.gst_number)} · ${esc(s.address)} · Registered ${platformDate(s.created_at)} · ${platformModules(s)} · ${s.payment_count > 0 ? 'Paid ' + rateMoney(s.total_paid) : 'Unpaid'}</p>${alertHtml}<form onsubmit="platformSaveAccess(event)"><input type="hidden" name="shop_id" value="${s.id}"><div class="grid"><div class="field wide" style="grid-column:1/-1">${platformAccessFields(s)}</div><div class="field"><label>Account status<select name="status">${['trial','active','expired','suspended'].map(v=>`<option ${v===s.subscription_status?'selected':''}>${v}</option>`).join('')}</select></label></div>${platformExtendSelectHtml(s, st.isExpired)}${platformInput('Max Users / Active Screens','user_seats','number',s.user_seats,'min="1" step="1" required title="Maximum simultaneous screens (web or mobile app) allowed for this shop; extra screens show Subscription Needed"')}${platformInput('Owner seats','owner_seats','number',s.owner_seats,'min="1" step="1" required')}</div><div class="right" style="margin-top:10px"><button class="primary gl-sa-btn-ico">${saIcon('save', 14)}<span>Save access &amp; seats</span></button></div></form><div class="platform-shop-actions"><form class="gl-sa-renew-form" onsubmit="platformRenew(event)"><input type="hidden" name="shop_id" value="${s.id}"><label><span class="gl-sa-lbl-ico">${saIcon('refresh', 12)}Quick renew</span><select name="plan">${platformPlanOptions(s.plan)}</select></label><button class="gl-sa-btn-ico">${saIcon('check', 13)}<span>Apply renewal</span></button></form><form class="gl-sa-pay-form" onsubmit="platformRecordPayment(event)"><input type="hidden" name="shop_id" value="${s.id}"><label><span class="gl-sa-lbl-ico">${saIcon('payment', 12)}Payment · ₹</span><input name="amount" type="number" min=".01" step=".01" required></label><label>Receipt / ref<input name="reference" maxlength="160" required></label><button class="gl-sa-btn-ico">${saIcon('check', 13)}<span>Record payment</span></button></form></div></div></details>`;
  }).join('') || '<section class="panel empty">No shop registrations match your current filter.</section>');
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
function platformGenStrongPass() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789@#';
  let out = 'GL@';
  for (let i = 0; i < 8; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}
window.glSaGenInvitePass = function() {
  const inp = document.getElementById('glSaInvPass');
  if (!inp) return;
  inp.value = platformGenStrongPass();
  inp.type = 'text';
  const btn = document.getElementById('glSaInvPassEye');
  if (btn) btn.textContent = 'Hide';
};
window.glSaToggleInvitePass = function() {
  const inp = document.getElementById('glSaInvPass');
  const btn = document.getElementById('glSaInvPassEye');
  if (!inp) return;
  const show = inp.type === 'password';
  inp.type = show ? 'text' : 'password';
  if (btn) btn.textContent = show ? 'Hide' : 'Show';
};
function platformIsInvalidShortGmail(email) {
  const clean = String(email || '').trim().toLowerCase();
  return /@gmail\.com$/i.test(clean) && clean.split('@')[0].length < 6;
}
function platformReadPendingInviteMaps() {
  let localAll = {};
  try { localAll = JSON.parse(localStorage.getItem('goldleaf_admin_shop_modules') || '{}'); } catch {}
  const localPend = (localAll.__pendingInviteModules && typeof localAll.__pendingInviteModules === 'object') ? localAll.__pendingInviteModules : {};
  const cloudPend = (typeof db === 'object' && db?.sharedRates?._pendingInviteModules && typeof db.sharedRates._pendingInviteModules === 'object') ? db.sharedRates._pendingInviteModules : {};
  const pendMap = Object.assign({}, cloudPend);
  for (const [em, lRec] of Object.entries(localPend)) {
    if (!em || !lRec || typeof lRec !== 'object') continue;
    const cRec = pendMap[em];
    if (!cRec || (Date.parse(lRec.updatedAt || '') || 0) >= (Date.parse(cRec.updatedAt || '') || 0)) {
      pendMap[em] = lRec;
    }
  }
  const localDel = (localAll.__deletedPendingInvites && typeof localAll.__deletedPendingInvites === 'object') ? localAll.__deletedPendingInvites : {};
  const cloudDel = (typeof db === 'object' && db?.sharedRates?._deletedPendingInvites && typeof db.sharedRates._deletedPendingInvites === 'object') ? db.sharedRates._deletedPendingInvites : {};
  const delMap = Object.assign({}, cloudDel);
  for (const [k, ts] of Object.entries(localDel)) {
    const nTs = Number(ts) || 0;
    if (nTs > (Number(delMap[k]) || 0)) delMap[k] = nTs;
  }
  return { pendMap, delMap };
}
async function platformPersistPendingInviteMaps(pendPatch, delPatch, removePendEmails = []) {
  try {
    const all = JSON.parse(localStorage.getItem('goldleaf_admin_shop_modules') || '{}');
    const cur = platformReadPendingInviteMaps();
    const nextPend = Object.assign({}, cur.pendMap, pendPatch || {});
    for (const rem of removePendEmails || []) {
      const rk = String(rem || '').trim().toLowerCase();
      if (rk) delete nextPend[rk];
    }
    const nextDel = Object.assign({}, cur.delMap, delPatch || {});
    all.__pendingInviteModules = nextPend;
    all.__deletedPendingInvites = nextDel;
    localStorage.setItem('goldleaf_admin_shop_modules', JSON.stringify(all));
    if (!platformIsDemo() && client && goldleafContext?.is_super_admin) {
      let baseShared = Object.assign({}, (typeof db === 'object' && db?.sharedRates) ? db.sharedRates : {});
      try {
        const latest = await client.rpc('goldleaf_get_shared_rates');
        if (!latest?.error && latest?.data) baseShared = Object.assign({}, baseShared, latest.data);
      } catch {}
      const cloudPend = Object.assign({}, (baseShared._pendingInviteModules && typeof baseShared._pendingInviteModules === 'object') ? baseShared._pendingInviteModules : {}, nextPend);
      for (const rem of removePendEmails || []) {
        const rk = String(rem || '').trim().toLowerCase();
        if (rk) delete cloudPend[rk];
      }
      const cloudDel = Object.assign({}, (baseShared._deletedPendingInvites && typeof baseShared._deletedPendingInvites === 'object') ? baseShared._deletedPendingInvites : {}, nextDel);
      const nextShared = Object.assign({}, baseShared, { _pendingInviteModules: cloudPend, _deletedPendingInvites: cloudDel });
      await client.rpc('goldleaf_admin_set_shared_rates', { p_rates: nextShared });
      if (typeof db === 'object' && db) db.sharedRates = nextShared;
    }
  } catch {}
}
function platformNormalizePendingInvites(rawList) {
  const list = Array.isArray(rawList) ? rawList : [];
  const { pendMap, delMap } = platformReadPendingInviteMaps();
  const seenEmails = new Set();
  const sorted = [...list].sort((a, b) => (Date.parse(b?.created_at || '') || 0) - (Date.parse(a?.created_at || '') || 0));
  const out = [];
  for (const raw of sorted) {
    if (!raw || typeof raw !== 'object') continue;
    const em = String(raw.email || '').trim().toLowerCase();
    if (!em) continue;
    const rowTok = String(raw.token || '').trim();
    const createdMs = Date.parse(raw.created_at || '') || 0;
    if (rowTok && delMap['tok:' + rowTok]) continue;
    const delEmailTs = Number(delMap['em:' + em]) || 0;
    if (delEmailTs && (!createdMs || createdMs <= delEmailTs + 1500)) continue;
    if (seenEmails.has(em)) continue;
    seenEmails.add(em);
    const meta = pendMap[em] || {};
    const mergedTok = rowTok || String(meta.token || '').trim();
    const invUrl = mergedTok
      ? (platformLink() + '?shop_invite=' + encodeURIComponent(mergedTok) + '&invite_email=' + encodeURIComponent(em))
      : '';
    out.push(Object.assign({}, raw, {
      email: em,
      token: mergedTok,
      invUrl,
      shop_name: meta.shopName || raw.shop_name || '',
      gst_number: meta.gst || raw.gst_number || '',
      phone: meta.phone || raw.phone || '',
      address: meta.address || raw.address || '',
      plan: meta.plan || raw.plan || 'trial',
      retail_enabled: typeof meta.retail === 'boolean' ? meta.retail : !!raw.retail_enabled,
      wholesale_enabled: typeof meta.wholesale === 'boolean' ? meta.wholesale : !!raw.wholesale_enabled,
      shared_rates_enabled: meta.sharedRates !== false,
      jewel_loan_enabled: !!meta.jewelLoan,
      _pendModules: meta.modules || null,
      _pendBranchLimit: meta.branchLimit || 1,
      _pendMultiBranch: meta.multiBranch || null
    }));
  }
  return out;
}
function platformInviteModulesSummary(inv) {
  const mods = inv?._pendModules || {};
  return [
    inv?.retail_enabled && 'Retail',
    inv?.wholesale_enabled && 'Wholesale',
    inv?.jewel_loan_enabled && 'Jewel Loan',
    mods.whatsapp === true && 'WhatsApp',
    mods.whatsapp_marketing === true && 'WA Marketing',
    mods.format_designer === true && 'Format Designer',
    mods.theme_studio === true && 'Fonts & Theme',
    mods.multi_branch === true && 'Multi-Branch'
  ].filter(Boolean).join(' + ') || 'Awaiting approval';
}
async function platformSavePendingInviteMeta(email, mods, branchLimit, multiBranch, meta) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail) return;
  const rec = Object.assign({}, meta || {}, { branchLimit, modules: mods, multiBranch, updatedAt: new Date().toISOString() });
  await platformPersistPendingInviteMaps({ [cleanEmail]: rec }, null, []);
}
window.glCreateEphemeralAuthClient = function() {
  if (!window.supabase || !db?.cloud?.url || !db?.cloud?.key) return null;
  return window.supabase.createClient(db.cloud.url, db.cloud.key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'gl-ephem-' + Date.now() }
  });
};
window.platformCheckInviteLink = async function() {
  const inv = window._glLastCreatedInvite;
  const box = document.getElementById('platformInviteCheckResult');
  if (!inv || !box) return;
  box.hidden = false;
  box.innerHTML = '<div class="muted" style="font-size:12px">Checking link route, module permissions &amp; login credentials...</div>';
  const ephem = window.glCreateEphemeralAuthClient();
  let loginOk = false, loginErr = '', peekOk = false, peekMsg = '', ctxShopName = '';
  try {
    if (client && inv.token) {
      const pk = await client.rpc('goldleaf_peek_shop_invite', { p_token: inv.token });
      if (!pk.error && pk.data) {
        peekOk = !!(pk.data.valid || pk.data.accepted);
        peekMsg = pk.data.accepted ? 'Shop provisioned & accepted' : (pk.data.valid ? 'Invite token active (7-day window)' : String(pk.data.reason || 'Token check'));
      }
    }
  } catch (_) {}
  try {
    if (ephem && inv.email && inv.password) {
      const res = await ephem.auth.signInWithPassword({ email: inv.email, password: inv.password });
      if (res?.error) {
        loginErr = String(res.error.message || res.error);
      } else if (res?.data?.session) {
        loginOk = true;
        const ctxRes = await ephem.rpc('goldleaf_my_context');
        ctxShopName = ctxRes?.data?.shop_name || inv.shopName;
        await ephem.auth.signOut().catch(() => {});
      }
    }
  } catch (e) { loginErr = String(e?.message || e); }
  const needsEmailConfirm = /email not confirmed/i.test(loginErr);
  const accessPills = [
    inv.retail ? 'Retail' : '',
    inv.wholesale ? 'Wholesale' : '',
    inv.jewelLoan ? 'Jewel Loan' : '',
    inv.sharedRates !== false ? 'Live Shared Rates' : '',
    ...(inv.optInNames || [])
  ].filter(Boolean);
  box.innerHTML = `<div style="margin-top:8px;padding:10px 12px;border-radius:10px;border:1.5px solid ${loginOk ? '#16a34a' : needsEmailConfirm ? '#d97706' : '#0f4c32'};background:${loginOk ? '#f0fdf4' : needsEmailConfirm ? '#fffbeb' : '#f8fafc'}">`
    + `<div style="font-weight:800;font-size:12.5px;color:${loginOk ? '#166534' : needsEmailConfirm ? '#92400e' : '#0f4c32'}">${loginOk ? '✅ Live Login &amp; Link Verified — Owner Can Sign In Immediately!' : needsEmailConfirm ? '⚠️ Shop Created, Email Confirmation Pending in Supabase' : '🔗 Link Ready · ' + esc(peekMsg || (inv.shopId ? 'Shop Provisioned' : '7-Day Invite Active'))}</div>`
    + `<div style="font-size:11.8px;margin-top:4px"><b>Link URL Check:</b> <code>${esc(inv.invUrl)}</code> ${peekOk ? '(Token verified ✅)' : ''}</div>`
    + `<div style="font-size:11.8px;margin-top:4px"><b>Access Granted (${accessPills.length}):</b> ${accessPills.length ? accessPills.map(x => `<span class="pill" style="font-size:11px;padding:2px 7px;margin:2px">${esc(x)}</span>`).join('') : 'Awaiting module selection'}</div>`
    + (loginOk ? `<div style="font-size:11.5px;color:#166534;margin-top:4px">Verified direct sign-in for <b>${esc(ctxShopName || inv.shopName)}</b> (${esc(inv.email)}). Share link &amp; credentials now!</div>` : '')
    + (loginErr && !loginOk ? `<div style="font-size:11.5px;color:#b91c1c;margin-top:5px"><b>Login Probe Result:</b> ${esc(loginErr)}${needsEmailConfirm ? ' — Supabase Auth has email confirmation ON, so owner must click the inbox confirmation link OR you can run <code>supabase_admin_invite_credentials.sql</code> once in Supabase SQL Editor for 1-click confirmed password creation.' : ''}</div>` : '')
    + `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><a class="button" href="${esc(inv.invUrl)}" target="_blank" rel="noopener" style="min-height:32px;padding:5px 12px;font-size:12px">↗ Open Link in New Tab</a></div>`
    + `</div>`;
};
function platformRenderPendingInviteRows() {
  const list = platformNormalizePendingInvites(platformInvites);
  platformInvites = list;
  return list.map((i, idx) => {
    const badGmail = platformIsInvalidShortGmail(i.email);
    const emailCell = `<div><code>${esc(i.email)}</code>${badGmail ? `<div style="margin-top:3px;font-size:10.5px;color:#b45309;font-weight:750">⚠️ Gmail needs 6+ chars before @gmail.com — Click Edit</div>` : ''}</div>`;
    const linkCell = i.invUrl
      ? `<div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;min-width:210px">`
        + `<input readonly aria-label="Invitation URL for ${esc(i.shop_name)}" value="${esc(i.invUrl)}" onclick="this.select()" style="width:155px;min-width:120px;height:28px!important;min-height:28px!important;padding:2px 7px!important;font-size:11px!important;border-radius:6px!important">`
        + `<button type="button" class="gl-sa-mini-btn gl-sa-btn-ico" onclick="glSaCopyText('${esc(i.invUrl)}', this, 'Invitation link copied.')">${saIcon('copy', 12)}<span>Copy</span></button>`
        + `<a class="button gl-sa-mini-btn gl-sa-btn-ico" href="${esc(i.invUrl)}" target="_blank" rel="noopener" style="text-decoration:none">${saIcon('external', 12)}<span>Open</span></a>`
        + `</div>`
      : `<div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap">`
        + `<button type="button" class="gl-sa-mini-btn gl-sa-btn-ico" onclick="platformEnsureInviteTokenAndAct(${idx}, 'copy', this)">${saIcon('link', 12)}<span>Get &amp; Copy Link</span></button>`
        + `<button type="button" class="gl-sa-mini-btn gl-sa-btn-ico" onclick="platformEnsureInviteTokenAndAct(${idx}, 'open', this)">${saIcon('external', 12)}<span>Open Link</span></button>`
        + `</div>`;
    const actionsCell = `<div class="platform-row-actions">`
      + `<button type="button" class="platform-icon-action gl-sa-act-btn" data-gl-keep-text="1" title="Edit Pending Invitation" aria-label="Edit invitation for ${esc(i.shop_name)}" onclick="platformOpenEditPendingInvite(${idx})">${saIcon('edit', 14)}</button>`
      + `<button type="button" class="platform-icon-action gl-sa-act-btn danger" data-gl-keep-text="1" title="Delete Pending Invitation" aria-label="Delete invitation for ${esc(i.shop_name)}" onclick="platformDeletePendingInvite(${idx})">${saIcon('trash', 14)}</button>`
      + `</div>`;
    return [
      '<b>' + esc(i.shop_name) + '</b>' + (i.phone ? '<br><small class="muted">' + esc(i.phone) + '</small>' : ''),
      emailCell,
      platformInviteModulesSummary(i),
      esc(i.plan),
      linkCell,
      platformDate(i.expires_at),
      actionsCell
    ];
  });
}
window.platformEnsureInviteTokenAndAct = async function(idx, action = 'copy', btnEl = null) {
  const list = platformNormalizePendingInvites(platformInvites);
  const inv = list[idx];
  if (!inv) return say('Invitation not found.');
  if (inv.invUrl) {
    if (action === 'open') window.open(inv.invUrl, '_blank', 'noopener');
    else window.glSaCopyText?.(inv.invUrl, btnEl, 'Invitation link copied.');
    return;
  }
  if (platformIsInvalidShortGmail(inv.email)) {
    say('Owner email "' + inv.email + '" has fewer than 6 letters before @gmail.com. Please update the Owner Email in Edit first.');
    window.platformOpenEditPendingInvite(idx);
    return;
  }
  if (btnEl) btnEl.disabled = true;
  try {
    let tok = '';
    if (platformIsDemo()) {
      tok = 'demo-tok-' + Date.now();
    } else {
      const upd = await client.rpc('goldleaf_admin_update_onboarding', {
        p_details: {
          old_email: inv.email,
          email: inv.email,
          shop_name: inv.shop_name,
          gst_number: inv.gst_number,
          address: inv.address,
          phone: inv.phone,
          plan: inv.plan || 'trial',
          retail_enabled: !!inv.retail_enabled,
          wholesale_enabled: !!inv.wholesale_enabled
        }
      });
      if (!upd.error && upd.data?.token) {
        tok = String(upd.data.token);
      } else {
        const oldCreatedMs = Date.parse(inv.created_at || '') || (Date.now() - 2000);
        const prep = await client.rpc('goldleaf_admin_prepare_shop', {
          p_details: {
            shop_name: inv.shop_name,
            email: inv.email,
            gst_number: inv.gst_number,
            address: inv.address,
            phone: inv.phone,
            plan: inv.plan || 'trial',
            retail_enabled: !!inv.retail_enabled,
            wholesale_enabled: !!inv.wholesale_enabled
          }
        });
        if (prep.error) throw prep.error;
        tok = String(prep.data || '');
        await platformPersistPendingInviteMaps(null, { ['em:' + inv.email]: oldCreatedMs }, []);
      }
    }
    const url = platformLink() + '?shop_invite=' + encodeURIComponent(tok) + '&invite_email=' + encodeURIComponent(inv.email);
    await platformSavePendingInviteMeta(inv.email, inv._pendModules || Object.assign({}, PLATFORM_DEFAULT_MODULES), inv._pendBranchLimit || 1, inv._pendMultiBranch || PLATFORM_DEFAULT_MB_CFG, {
      token: tok, invUrl: url, shopName: inv.shop_name, gst: inv.gst_number, phone: inv.phone, address: inv.address, plan: inv.plan,
      retail: !!inv.retail_enabled, wholesale: !!inv.wholesale_enabled, sharedRates: inv.shared_rates_enabled !== false, jewelLoan: !!inv.jewel_loan_enabled
    });
    if (!platformIsDemo()) await platformRefresh();
    else { inv.token = tok; inv.invUrl = url; render(); }
    if (action === 'open') window.open(url, '_blank', 'noopener');
    else window.glSaCopyText?.(url, null, 'Invitation link ready & copied!');
  } catch (err) {
    say(err?.message || 'Could not generate invitation link.');
  } finally {
    if (btnEl) btnEl.disabled = false;
  }
};
window.platformDeletePendingInvite = async function(idx) {
  const list = platformNormalizePendingInvites(platformInvites);
  const inv = list[idx];
  if (!inv) return;
  if (!(await glModalConfirm(`Delete pending invitation for "${inv.shop_name}" (${inv.email})?`, { title: 'Delete Pending Invitation', confirmText: 'Delete Invitation', danger: true }))) return;
  try {
    const delPatch = { ['em:' + inv.email]: Math.max(Date.now(), Date.parse(inv.created_at || '') || 0) };
    if (inv.token) delPatch['tok:' + inv.token] = Date.now();
    if (!platformIsDemo() && client) {
      try { await client.rpc('goldleaf_admin_delete_onboarding', { p_token: inv.token || null, p_email: inv.email }); } catch (_) {}
    }
    await platformPersistPendingInviteMaps(null, delPatch, [inv.email]);
    platformInvites = platformInvites.filter(r => String(r?.email || '').trim().toLowerCase() !== inv.email && (!inv.token || r?.token !== inv.token));
    platformWriteContextCache();
    platformLogAudit('Pending Invitation Deleted', inv.shop_name || inv.email, 'Owner email: ' + inv.email);
    render();
    say('Pending invitation deleted for ' + (inv.shop_name || inv.email) + '.');
  } catch (err) {
    say(err?.message || 'Could not delete pending invitation.');
  }
};
window.platformOpenEditPendingInvite = function(idx) {
  const list = platformNormalizePendingInvites(platformInvites);
  const inv = list[idx];
  if (!inv) return say('Pending invitation not found.');
  document.getElementById('glEditPendingInviteModal')?.remove();
  const mods = Object.assign({}, PLATFORM_DEFAULT_MODULES, inv._pendModules || {});
  const badGmail = platformIsInvalidShortGmail(inv.email);
  const chk = (name, lbl, on) => `<label class="gl-sa-check-chip"><input type="checkbox" name="${name}" ${on ? 'checked' : ''}><span>${lbl}</span></label>`;
  const backdrop = document.createElement('div');
  backdrop.id = 'glEditPendingInviteModal';
  backdrop.className = 'platform-dialog-backdrop';
  backdrop.style.zIndex = '16500';
  backdrop.addEventListener('click', e => { if (e.target === backdrop) backdrop.remove(); });
  backdrop.innerHTML = `<section class="platform-dialog" role="dialog" aria-modal="true" aria-label="Edit Pending Invitation" style="width:min(700px,100%)">`
    + `<div class="goldleaf-admin-head" style="margin-bottom:10px"><h2 class="gl-sa-h2">${saIcon('edit', 17)}<span>Edit Pending Invitation · ${esc(inv.shop_name)}</span></h2><button type="button" class="gl-sa-mini-btn" onclick="document.getElementById('glEditPendingInviteModal')?.remove()">✕ Close</button></div>`
    + (badGmail ? `<div style="margin-bottom:10px;padding:8px 11px;border-radius:9px;background:#fffbeb;border:1px solid #f59e0b;color:#92400e;font-size:12px"><b>⚠️ Why "${esc(inv.email)}" showed Invalid:</b> Gmail requires at least <b>6 characters</b> before <code>@gmail.com</code> (e.g. <code>diamondgate@gmail.com</code>). Update the Owner Email &amp; set Owner Password below to activate instant login!</div>` : '')
    + `<form onsubmit="platformSaveEditedPendingInvite(event, ${idx})">`
    + `<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:9px">`
    + platformInput('Shop name *', 'shop_name', 'text', inv.shop_name || '', 'required')
    + platformInput('Owner email *', 'email', 'email', inv.email || '', 'required placeholder="owner@showroom.com"')
    + `<div class="field"><label>Owner password (set / reset login)<div style="display:flex;gap:5px;align-items:center"><input id="glSaEditInvPass" name="owner_password" type="text" minlength="8" placeholder="${badGmail ? 'Required to create login (min 8)' : 'Optional: enter to provision/update'}" ${badGmail ? 'required' : ''} style="flex:1"><button type="button" class="gl-sa-mini-btn" onclick="const el=document.getElementById('glSaEditInvPass');if(el)el.value='${platformGenStrongPass()}'">Generate</button></div></label></div>`
    + platformInput('GST number *', 'gst', 'text', inv.gst_number || '', 'required maxlength="15" pattern="[A-Za-z0-9]{15}"')
    + platformInput('Phone *', 'phone', 'tel', inv.phone || '', 'required minlength="10"')
    + `<div class="field"><label>Starting plan<select name="plan">${platformPlanOptions(inv.plan || 'trial')}</select></label></div>`
    + `<div class="field wide" style="grid-column:1/-1"><label>Shop address *<input name="address" type="text" required value="${esc(inv.address || '')}"></label></div>`
    + `<div class="field wide" style="grid-column:1/-1"><label style="font-weight:700;font-size:11.5px">Workspaces &amp; Key Modules</label><div class="gl-sa-role-grid">`
    + chk('retail', 'Retail Workspace', !!inv.retail_enabled)
    + chk('est_only', '🧾 Estimation / Quotation Only (under Retail)', window.platformIsEstOnlyMods(mods)).replace('<input type="checkbox"', '<input type="checkbox" onchange="platformEstOnlyToggle(this)"')
    + (window.platformIsEstOnlyMods(mods) ? '<input type="hidden" name="est_was" value="1">' : '')
    + chk('wholesale', 'Wholesale Workspace', !!inv.wholesale_enabled)
    + chk('shared_rates', 'Live Shared Rates', inv.shared_rates_enabled !== false)
    + chk('jewel_loan', 'Jewel Loan & Auction', !!inv.jewel_loan_enabled)
    + chk('mod_whatsapp', 'WhatsApp Module', mods.whatsapp === true)
    + chk('mod_whatsapp_marketing', 'WhatsApp Marketing Pro', mods.whatsapp_marketing === true)
    + chk('mod_format_designer', 'Format Designer', mods.format_designer === true)
    + chk('mod_theme_studio', 'Fonts & Theme Studio', mods.theme_studio === true)
    + chk('mod_multi_branch', 'Multi-Branch Access', mods.multi_branch === true)
    + chk('mod_screen_protection', 'Screen Protection', mods.screen_protection !== false)
    + chk('mod_app_updates', 'Software Updates', mods.app_updates !== false)
    + `</div></div>`
    + `</div>`
    + `<div class="right" style="margin-top:12px;display:flex;justify-content:flex-end;gap:8px">`
    + `<button type="button" onclick="document.getElementById('glEditPendingInviteModal')?.remove()">Cancel</button>`
    + `<button type="submit" class="primary gl-sa-btn-ico">${saIcon('save', 14)}<span>Save Invitation &amp; Update Link</span></button>`
    + `</div></form></section>`;
  document.body.appendChild(backdrop);
};
window.platformSaveEditedPendingInvite = async function(event, idx) {
  event.preventDefault();
  const list = platformNormalizePendingInvites(platformInvites);
  const oldInv = list[idx];
  if (!oldInv) return;
  const f = new FormData(event.target);
  const email = String(f.get('email') || '').trim().toLowerCase();
  const password = String(f.get('owner_password') || '');
  const shopName = String(f.get('shop_name') || '').trim();
  const gst = String(f.get('gst') || '').trim().toUpperCase();
  const phone = String(f.get('phone') || '').trim();
  const address = String(f.get('address') || '').trim();
  const plan = String(f.get('plan') || 'trial');
  const retail = f.has('retail');
  const wholesale = f.has('wholesale');
  const sharedRates = f.has('shared_rates');
  const jewelLoan = f.has('jewel_loan');
  if (platformIsInvalidShortGmail(email)) {
    return say('Gmail addresses must have at least 6 characters before @gmail.com (for example, diamondgate@gmail.com).');
  }
  if (password && password.length < 8) {
    return say('Owner password must be at least 8 characters.');
  }
  const mods = Object.assign({}, PLATFORM_DEFAULT_MODULES, oldInv._pendModules || {}, {
    whatsapp: f.has('mod_whatsapp'),
    whatsapp_marketing: f.has('mod_whatsapp_marketing'),
    format_designer: f.has('mod_format_designer'),
    theme_studio: f.has('mod_theme_studio'),
    multi_branch: f.has('mod_multi_branch'),
    screen_protection: f.has('mod_screen_protection'),
    app_updates: f.has('mod_app_updates'),
    ...(f.has('est_only')
      ? Object.assign(Object.fromEntries(window.PLATFORM_EST_ONLY_OFF.map(k => [k, false])), { estimation: true, whatsapp_print: true })
      : (f.has('est_was') ? Object.fromEntries(window.PLATFORM_EST_ONLY_OFF.map(k => [k, true])) : {}))
  });
  const branchLimit = mods.multi_branch ? Math.max(2, Number(oldInv._pendBranchLimit) || 2) : 1;
  const multiBranch = Object.assign({}, PLATFORM_DEFAULT_MB_CFG, oldInv._pendMultiBranch || {}, { branchLimit });

  try {
    let newTok = oldInv.token || '';
    let authNote = '';
    if (platformIsDemo()) {
      newTok = newTok || ('demo-tok-' + Date.now());
      platformInvites = platformInvites.filter((_, i) => i !== idx);
      platformInvites.unshift({
        token: newTok, email, shop_name: shopName, gst_number: gst, phone, address, plan,
        retail_enabled: retail, wholesale_enabled: wholesale,
        created_at: new Date().toISOString(),
        expires_at: new Date(Date.now() + 7 * 86400000).toISOString()
      });
    } else {
      const oldDelPatch = { ['em:' + oldInv.email]: Math.max(Date.parse(oldInv.created_at || '') || 0, Date.now() - 1000) };
      if (oldInv.token && email !== oldInv.email) oldDelPatch['tok:' + oldInv.token] = Date.now();
      const upd = await client.rpc('goldleaf_admin_update_onboarding', {
        p_details: {
          token: oldInv.token || null,
          old_email: oldInv.email,
          email,
          shop_name: shopName,
          gst_number: gst,
          address,
          phone,
          plan,
          retail_enabled: retail,
          wholesale_enabled: wholesale
        }
      });
      if (!upd.error && upd.data?.token) {
        newTok = String(upd.data.token);
        if (email !== oldInv.email) {
          await platformPersistPendingInviteMaps(null, oldDelPatch, [oldInv.email]);
        }
      } else {
        try { await client.rpc('goldleaf_admin_delete_onboarding', { p_token: oldInv.token || null, p_email: oldInv.email }); } catch (_) {}
        await platformPersistPendingInviteMaps(null, oldDelPatch, email !== oldInv.email ? [oldInv.email] : []);
        if (password) {
          const rpcCred = await client.rpc('goldleaf_admin_create_shop_owner', {
            p_details: { shop_name: shopName, email, password, gst_number: gst, address, phone, plan, retail_enabled: retail, wholesale_enabled: wholesale }
          });
          if (!rpcCred.error && rpcCred.data?.ok) {
            newTok = String(rpcCred.data.invite_token || '');
            authNote = 'Confirmed Owner Login Ready!';
            if (rpcCred.data.shop_id) {
              platformSaveModulePrefs(String(rpcCred.data.shop_id), branchLimit, mods, multiBranch);
              if (jewelLoan) await window.platformSaveLoanEntitlement?.(String(rpcCred.data.shop_id), true);
              await window.platformSyncModulePrefsToCloud?.();
            }
          }
        }
        if (!authNote) {
          const prep = await client.rpc('goldleaf_admin_prepare_shop', {
            p_details: { shop_name: shopName, email, gst_number: gst, address, phone, plan, retail_enabled: retail, wholesale_enabled: wholesale }
          });
          if (prep.error) throw prep.error;
          newTok = String(prep.data || '');
        }
      }
      if (password && !authNote) {
        const ephem = window.glCreateEphemeralAuthClient();
        if (ephem) {
          const su = await ephem.auth.signUp({
            email, password,
            options: { data: { shop_name: shopName, gst_number: gst, address, phone, shop_invite_token: newTok } }
          });
          if (su?.data?.session) {
            authNote = 'Owner login created & active!';
            await ephem.auth.signOut().catch(() => {});
          } else if (su?.error) {
            authNote = su.error.message;
          }
        }
      }
    }

    const invUrl = newTok ? (platformLink() + '?shop_invite=' + encodeURIComponent(newTok) + '&invite_email=' + encodeURIComponent(email)) : '';
    await platformSavePendingInviteMeta(email, mods, branchLimit, multiBranch, {
      token: newTok, invUrl, shopName, gst, phone, address, plan, retail, wholesale, sharedRates, jewelLoan
    });
    document.getElementById('glEditPendingInviteModal')?.remove();
    platformLogAudit('Pending Invitation Updated', shopName, `Email=${email}, Plan=${plan}`);
    if (!platformIsDemo()) await platformRefresh();
    else render();

    if (invUrl) {
      const optInNames = PLATFORM_MODULE_LIST.filter(([k, , , def]) => def === false && mods[k] === true).map(([, lbl]) => lbl);
      window._glLastCreatedInvite = { token: newTok, invUrl, shopId: '', shopName, email, password, retail, wholesale, sharedRates, jewelLoan, optInNames, instantConfirmed: false };
      const out = document.getElementById('platformInviteOutput');
      if (out) {
        out.hidden = false;
        out.innerHTML = `<div style="padding:12px 14px;border-radius:12px;border:1.5px solid #d4af37;background:rgba(212,175,55,0.07)">`
          + `<div style="font-weight:800;font-size:13px;color:#0f4c32;margin-bottom:4px">✅ ${esc(shopName)} — Invitation Updated</div>`
          + (authNote ? `<p class="muted" style="margin:0 0 6px;font-size:12px">${esc(authNote)}</p>` : '')
          + `<div class="platform-link"><input readonly value="${esc(invUrl)}"><button type="button" class="gl-sa-btn-ico" onclick="glSaCopyText('${esc(invUrl)}', this, 'Updated invitation link copied.')">${saIcon('copy', 14)}<span>Copy Link</span></button><a class="button gl-sa-btn-ico" href="${esc(invUrl)}" target="_blank" rel="noopener" style="text-decoration:none">${saIcon('external', 14)}<span>Open Link</span></a></div>`
          + `</div>`;
      }
    }
    say('✓ Pending invitation updated for ' + shopName + '.');
  } catch (err) {
    say(err?.message || 'Could not update pending invitation.');
  }
};
function platformCreateShop() {
  const rows = platformRenderPendingInviteRows();
  return platformTop('Create shop', 'Prepare shop details, create Owner Email + Password, choose workspace/modules &amp; share the invitation link.', 'shopAdd') + `<section class="panel"><h2 class="gl-sa-h2" style="margin-bottom:8px">${saIcon('shopAdd', 17)}<span>New Shop Details, Credentials &amp; Invitation</span></h2><form onsubmit="platformCreateInvite(event)"><div class="grid gl-sa-create-grid">${platformInput('Shop name *','shop_name','text','','required placeholder="e.g. Sri Mahalakshmi Jewellers"')}${platformInput('Owner email *','email','email','','required placeholder="owner@showroom.com"')}<div class="field"><label>Owner password * (shared)<div style="display:flex;gap:4px;align-items:center"><input id="glSaInvPass" name="owner_password" type="password" minlength="8" required placeholder="Min 8 chars" style="flex:1;min-width:105px"><button type="button" id="glSaInvPassEye" class="gl-sa-mini-btn" onclick="glSaToggleInvitePass()" style="min-height:35px!important;padding:3px 7px!important">Show</button><button type="button" class="gl-sa-mini-btn" onclick="glSaGenInvitePass()" style="min-height:35px!important;padding:3px 7px!important" title="Generate strong password">Auto</button></div></label></div>${platformInput('GST number *','gst','text','','required maxlength="15" pattern="[A-Za-z0-9]{15}" placeholder="15-digit GSTIN"')}${platformInput('Phone *','phone','tel','','required minlength="10" placeholder="10-digit mobile"')}<div class="field"><label>Starting plan<select name="plan">${platformPlanOptions()}</select></label></div><div class="field" style="grid-column:span 2"><label>Shop address *<input name="address" type="text" required placeholder="Full showroom street &amp; city address"></label></div><div class="field wide" style="grid-column:1/-1"><label style="margin-bottom:2px;display:block">Allowed workspaces &amp; initial modules</label>${platformAccessFields()}</div></div><div class="right"><button class="primary gl-sa-btn-ico">${saIcon('link', 14)}<span>Create Invitation &amp; Owner Credentials</span></button></div></form><div id="platformInviteOutput" class="gl-sa-invite-out" hidden></div></section><section class="panel"><h2 class="gl-sa-h2">${saIcon('clock', 17)}<span>Pending Invitations (${rows.length})</span></h2>${rows.length ? table(['Shop','Owner email','Access','Plan','Invitation Link','Link expires','Actions'], rows) : '<div class="empty">No pending shop invitations.</div>'}</section>`;
}
window.platformCreateInvite = async function(event) {
  event.preventDefault();
  const f = new FormData(event.target);
  const email = String(f.get('email') || '').trim().toLowerCase();
  const password = String(f.get('owner_password') || '');
  const shopName = String(f.get('shop_name') || '').trim();
  const gst = String(f.get('gst') || '').trim().toUpperCase();
  const address = String(f.get('address') || '').trim();
  const phone = String(f.get('phone') || '').trim();
  const plan = String(f.get('plan') || 'trial');
  const retail = f.has('retail');
  const wholesale = f.has('wholesale');
  const sharedRates = f.has('shared_rates');
  const jewelLoan = f.has('jewel_loan');
  if (password.length < 8) return say('Owner password must be at least 8 characters.');
  if (platformIsInvalidShortGmail(email)) {
    return say('Gmail addresses must have at least 6 characters before @gmail.com (for example, diamondgate@gmail.com).');
  }

  const mods = {};
  PLATFORM_MODULE_LIST.forEach(([k]) => { mods[k] = f.has('mod_' + k); });
  const branchLimit = Math.max(mods.multi_branch ? 2 : 1, Number(f.get('branch_limit')) || (mods.multi_branch ? 2 : 1));
  const multiBranch = {
    branchLimit,
    usersPerBranch: Math.max(1, Number(f.get('users_per_branch')) || 2),
    isolationMode: f.get('branch_isolation_mode') === 'shared_masters' ? 'shared_masters' : 'strict',
    hoDashboard: f.has('mb_ho_dashboard'),
    hoSwitch: f.has('mb_ho_switch'),
    branchTransfer: f.has('mb_branch_transfer'),
    separateNumbering: f.has('mb_separate_numbering'),
    branchUserLock: f.has('mb_branch_user_lock')
  };
  await platformSavePendingInviteMeta(email, mods, branchLimit, multiBranch, { retail, wholesale, sharedRates, jewelLoan, shopName, plan });

  let invToken = '', createdShopId = '', instantConfirmed = false, authStatusMsg = '';
  if (platformIsDemo()) {
    invToken = 'demo-inv-' + Date.now();
    instantConfirmed = true;
    authStatusMsg = 'Demo invitation & credentials prepared — Ready to test!';
    platformInvites.unshift({
      token: invToken, email, shop_name: shopName, gst_number: gst, address, phone, plan,
      retail_enabled: retail, wholesale_enabled: wholesale,
      created_at: new Date().toISOString(),
      expires_at: new Date(Date.now() + 7 * 86400000).toISOString()
    });
  } else {
  // Path A: Try SECURITY DEFINER RPC (creates confirmed owner + shop immediately with no email delay)
  const rpcCred = await client.rpc('goldleaf_admin_create_shop_owner', {
    p_details: { shop_name: shopName, email, password, gst_number: gst, address, phone, plan, retail_enabled: retail, wholesale_enabled: wholesale }
  });
  if (!rpcCred.error && rpcCred.data?.ok) {
    invToken = String(rpcCred.data.invite_token || '');
    createdShopId = String(rpcCred.data.shop_id || '');
    instantConfirmed = true;
    authStatusMsg = 'Confirmed Owner Account & Shop Created — Ready to Log In Immediately!';
  } else {
    const rpcErr = String(rpcCred.error?.message || '');
    if (rpcCred.error && !/function .*goldleaf_admin_create_shop_owner|42883|could not find the function/i.test(rpcErr)) {
      return say(rpcErr || 'Could not create shop invitation.');
    }
    // Path B: Prepare invite row + provision via ephemeral client (preserves Super Admin session)
    const { data, error } = await client.rpc('goldleaf_admin_prepare_shop', {
      p_details: { shop_name: shopName, email, gst_number: gst, address, phone, plan, retail_enabled: retail, wholesale_enabled: wholesale }
    });
    if (error) return say(error.message);
    invToken = String(data || '');
    const ephem = window.glCreateEphemeralAuthClient();
    if (ephem) {
      const su = await ephem.auth.signUp({
        email, password,
        options: { data: { shop_name: shopName, gst_number: gst, address, phone, shop_invite_token: invToken } }
      });
      if (su.error) {
        authStatusMsg = 'Invite link created (Owner Auth note: ' + su.error.message + ')';
      } else if (su.data?.session) {
        instantConfirmed = true;
        authStatusMsg = 'Owner account created & signed cleanly — Ready to Log In!';
        await ephem.auth.signOut().catch(() => {});
      } else {
        authStatusMsg = 'Invite link & Owner Auth created! (Confirm email link sent to ' + email + ' unless SQL fix is installed)';
      }
    }
  }
  }

  const invUrl = platformLink() + '?shop_invite=' + encodeURIComponent(invToken) + '&invite_email=' + encodeURIComponent(email);
  await platformSavePendingInviteMeta(email, mods, branchLimit, multiBranch, { token: invToken, invUrl, gst, address, phone, retail, wholesale, sharedRates, jewelLoan, shopName, plan });

  if (createdShopId) {
    platformSaveModulePrefs(createdShopId, branchLimit, mods, multiBranch);
    if (jewelLoan) await window.platformSaveLoanEntitlement?.(createdShopId, true);
    await window.platformSyncModulePrefsToCloud?.();
  }
  if (!platformIsDemo()) await platformRefresh();
  else render();
  if (!createdShopId) {
    const matchedShop = goldleafAdminShops.find(s => String(s.email || '').toLowerCase() === email);
    if (matchedShop?.id) {
      createdShopId = matchedShop.id;
      platformSaveModulePrefs(createdShopId, branchLimit, mods, multiBranch);
      if (jewelLoan) await window.platformSaveLoanEntitlement?.(createdShopId, true);
      await window.platformSyncModulePrefsToCloud?.();
    }
  }

  const optInNames = PLATFORM_MODULE_LIST.filter(([k, , , def]) => def === false && mods[k] === true).map(([, lbl]) => lbl);
  window._glLastCreatedInvite = { token: invToken, invUrl, shopId: createdShopId, shopName, email, password, retail, wholesale, sharedRates, jewelLoan, optInNames, instantConfirmed };
  const credCopyText = `Goldleaf ERP Login\nShop: ${shopName}\nLink: ${invUrl}\nOwner Email: ${email}\nPassword: ${password}`;

  const output = document.getElementById('platformInviteOutput');
  output.hidden = false;
  output.innerHTML = `<div style="padding:12px 14px;border-radius:12px;border:1.5px solid #d4af37;background:rgba(212,175,55,0.07)">`
    + `<div style="font-weight:800;font-size:13px;color:#0f4c32;margin-bottom:4px">🎉 ${esc(shopName)} — Invitation &amp; Credentials Ready</div>`
    + `<p class="muted" style="margin:0 0 8px;font-size:12px">${esc(authStatusMsg || 'Share link + Email & Password privately with shop owner.')}</p>`
    + `<div class="platform-link" style="margin-bottom:8px"><input readonly aria-label="New shop invitation" value="${esc(invUrl)}"><button type="button" class="gl-sa-btn-ico" onclick="glSaCopyText('${esc(invUrl)}', this, 'Invitation link copied.')">${saIcon('copy', 14)}<span>Copy Link</span></button></div>`
    + `<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;padding:8px 10px;border-radius:9px;background:var(--white,#fff);border:1px solid var(--line,#ddd);font-size:12px">`
    + `<div><b>Owner Email:</b> <code>${esc(email)}</code> &nbsp;|&nbsp; <b>Password:</b> <code>${esc(password)}</code></div>`
    + `<div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" class="gl-sa-btn-ico" onclick="glSaCopyText(${esc(JSON.stringify(credCopyText))}, this, 'Link + ID & Password copied.')">${saIcon('copy', 13)}<span>Copy ID &amp; Password</span></button><button type="button" class="primary gl-sa-btn-ico" onclick="platformCheckInviteLink()">${saIcon('check', 13)}<span>Check Link &amp; Access</span></button></div>`
    + `</div>`
    + `<div id="platformInviteCheckResult" hidden></div>`
    + `</div>`;
  say('Shop invitation & owner credentials prepared.');
  window.platformCheckInviteLink();
};
function platformPlansView() {
  const planIcons = { trial: 'clock', demo: 'sparkles', monthly: 'calendar', yearly: 'crown' };
  return platformTop('Subscription plans','These plan details also appear on each shop’s account dashboard.', 'plans') + '<div class="gl-sa-plans-grid">' + platformPlans.map(p=>`<section class="panel gl-sa-plan-card"><form onsubmit="platformSavePlan(event)"><input type="hidden" name="code" value="${esc(p.code)}"><div class="gl-sa-plan-head"><h2 class="gl-sa-h2">${saIcon(planIcons[p.code] || 'plans', 16)}<span>${esc(p.name)}</span></h2><span class="gl-sa-status gl-sa-status-gold">${p.price != null ? rateMoney(p.price) : 'Custom Pricing'}</span></div><div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px">${platformInput('Plan name','name','text',p.name,'required')}${platformInput('Price · ₹ (blank = contact)','price','number',p.price??'','min="0" step=".01"')}<div class="field wide" style="grid-column:1/-1"><label>Description<textarea name="description" rows="2" maxlength="500" style="width:100%">${esc(p.description)}</textarea></label></div></div><div class="right" style="margin-top:8px"><button class="primary gl-sa-btn-ico" style="min-height:34px;padding:4px 12px;font-size:12px">${saIcon('save', 14)}<span>Save Plan</span></button></div></form></section>`).join('') + '</div>';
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
  const qs = new URLSearchParams(location.search);
  const signup = qs.has('signup') || !!window.goldleafShopInvite;
  const inviteMode = !!window.goldleafShopInvite;
  const inviteEmail = String(qs.get('invite_email') || '').trim();
  const adminEntry = qs.has('admin') || /super-admin\.html$/i.test(location.pathname);
  const rates = window.glGetLoginRates();
  const isStaff = window.glLoginRole === 'staff';
  const subText = signup ? 'Showroom Portal • Registration & Sign In' : adminEntry ? 'Super Admin • Platform Console' : 'Jewellery Atelier • ERP';
  const tabsHtml = signup
    ? `<div class="c2-tabs"><button type="button" class="c2-tab active" style="cursor:default">${inviteMode ? 'Showroom Invitation Access' : 'Register New Showroom'}</button></div>`
    : adminEntry
      ? '<div class="c2-tabs"><button type="button" class="c2-tab active" style="cursor:default">Super Admin Login</button></div>'
      : '<div class="c2-tabs" role="tablist" aria-label="Account role"><button type="button" class="c2-tab ' + (!isStaff ? 'active' : '') + '" data-role="admin" onclick="glSwitchLoginRole(\'admin\')">Shop Admin</button><button type="button" class="c2-tab ' + (isStaff ? 'active' : '') + '" data-role="staff" onclick="glSwitchLoginRole(\'staff\')">Staff Counter</button></div>';
  const emailLabel = signup ? 'Owner Email *' : adminEntry ? 'Super Admin Email' : (isStaff ? 'Staff Counter Email' : 'Registered Email');
  const emailPlaceholder = signup ? 'owner@showroom.com' : adminEntry ? 'admin@goldleaf.in' : (isStaff ? 'staff@showroom.com' : 'contact@showroom.com');
  const emailVal = signup ? inviteEmail : (adminEntry ? 'gengadharan28@gmail.com' : '');
  const passLabel = inviteMode ? 'Password *' : (signup ? 'Choose Password *' : adminEntry ? 'Master Password' : 'Password');
  const submitLabel = inviteMode ? 'Enter Showroom' : (signup ? 'Create Shop Account' : adminEntry ? 'Enter Super Admin' : (isStaff ? 'Enter Staff Counter' : 'Enter Showroom'));
  const extraSignupFields = (signup && !inviteMode)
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
  return `<section class="c2-auth-card platform-login"><div class="c2-rate-bar"><div class="c2-rate-items"><span>24K <b id="glLoginRate24">${esc(rates.g24)}</b></span><span class="c2-rate-dot">•</span><span>22K <b id="glLoginRate22">${esc(rates.g22)}</b></span><span class="c2-rate-dot">•</span><span>Silver <b id="glLoginRateSilver">${esc(rates.slv)}</b></span></div></div><div class="c2-body"><div class="c2-header"><div class="c2-logo-mark" aria-hidden="true">${window.glBrandLogoSvg}</div><h1 class="c2-title">GOLDLEAF</h1></div>${tabsHtml}<form onsubmit="platformLogin(event)"><div class="c2-group"><label class="c2-label" id="glLoginEmailLabel" for="email">${emailLabel}</label><input class="c2-input" id="email" name="email" type="email" value="${esc(emailVal)}" placeholder="${emailPlaceholder}" autocomplete="username" required></div><div class="c2-group"><label class="c2-label" for="password">${passLabel}</label><input class="c2-input" id="password" name="password" type="password" placeholder="••••••••••••" autocomplete="${signup ? 'new-password' : 'current-password'}" required minlength="8"></div>${extraSignupFields}<input id="url" hidden value="${esc(db.cloud.url)}"><input id="key" hidden value="${esc(db.cloud.key)}"><button type="submit" id="glLoginSubmitBtn" class="c2-btn primary">${submitLabel}</button><p id="cloudMsg" class="c2-msg" role="status">${esc(platformError)}</p></form><div class="c2-links">${footerLeft}<a href="javascript:void(0)" onclick="glRefreshLoginRates()">Refresh Rates</a></div></div></section>`;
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
      if(!platformPlans.length){
        platformPlans = [
          { code:'trial', name:'Free Trial', price:0, description:'7-day full jewellery ERP trial for new showrooms.' },
          { code:'demo', name:'Demo Sandbox', price:0, description:'7-day guided demo showroom sandbox access.' },
          { code:'monthly', name:'Monthly Plan', price:2500, description:'Monthly retail & wholesale billing, tagging, chit & GST.' },
          { code:'yearly', name:'Yearly Enterprise', price:24000, description:'Annual multi-branch ERP, format designer, priority support.' }
        ];
      }
      platformPage = platformPage || 'Dashboard';
    } else if(!page || page === 'Dashboard' || urlParams.has('chit')) page = 'Chit';
  }
  if(!session&&!window.goldleafAuthReady){document.body.classList.add('gl-auth-active');document.getElementById('nav').innerHTML='';document.getElementById('app').innerHTML='<div class="gl-boot-state" role="status" aria-live="polite"><span class="gl-boot-dot" aria-hidden="true"></span></div>';return;}
  if(!session){document.body.classList.remove('gl-sa-active');document.body.classList.add('gl-auth-active');document.body.classList.remove('rb-active','rc-active','compact-customer-sale');document.getElementById('nav').innerHTML='<button class="active">'+(signupLink?'Shop registration':adminLink?'Super Admin':'Sign in')+'</button>';document.getElementById('app').innerHTML=platformLoginView();return;}document.body.classList.remove('gl-auth-active');
  if(session&&!goldleafContext){document.body.classList.remove('gl-sa-active');document.getElementById('nav').innerHTML='';document.getElementById('app').innerHTML=platformError?('<section class="panel" style="max-width:420px;margin:40px auto"><p role="status">'+esc(platformError)+'</p><div style="display:flex;gap:8px;margin-top:10px"><button onclick="platformRefresh()">Try again</button><button onclick="platformSignOut()">Sign out</button></div></section>'):'<div class="gl-boot-state" role="status" aria-live="polite"><span class="gl-boot-dot" aria-hidden="true"></span></div>';return;}
  if(session&&goldleafContext){
    if(platformLoadedUser!==session.user.id){platformLoadedUser=session.user.id;if(goldleafContext.is_super_admin)platformPage='Dashboard';else{platformPage='';let saved=null;try{saved=JSON.parse(localStorage.getItem(platformViewStateKey())||'null')}catch{}if(saved&&['retail','wholesale'].includes(saved.workspaceMode)&&goldleafContext[saved.workspaceMode+'_enabled']){workspaceMode=saved.workspaceMode;if(typeof saved.page==='string'&&saved.page.length<80)page=saved.page;if(saved.retailSection)localStorage.setItem('goldleaf-retail-section',saved.retailSection)}else if(goldleafContext.retail_enabled&&!goldleafContext.wholesale_enabled)workspaceMode='retail';else if(goldleafContext.wholesale_enabled)workspaceMode='wholesale';}if(!goldleafContext.is_super_admin)window.history.replaceState(null,'',platformLink());}
    document.body.classList.toggle('gl-sa-active', !!(goldleafContext.is_super_admin && platformPage));
    window.glApplyEffectiveScreenProtectionNow?.();
    if(goldleafContext.is_super_admin){if(!platformPage)platformPage='Dashboard';platformNav(platformPage);let html=platformPage==='Shops & access'?platformShops():platformPage==='Create shop'?platformCreateShop():platformPage==='Users & seats'?platformUsersView():platformPage==='Roles & permissions'?platformRolesView():platformPage==='Payments'?platformPaymentsView():platformPage==='Subscription plans'?platformPlansView():platformPage==='Shared rates'?platformTop('Shared rates','Save rates here to update every shop’s Rate Book.','rates')+rateBookView().replace(/^[\s\S]*?<\/header>/,''):platformPage==='Announcements'?platformAnnouncementsView():platformPage==='Audit & security'?platformAuditView():platformPage==='Platform reports'?platformReportsView():platformPage==='Update History'?(typeof window.updateHistoryView==='function'?window.updateHistoryView():platformTop('Update History','Software updates & release notes','refresh')):platformDashboard();document.getElementById('app').innerHTML=html+(platformError?'<section class="panel" role="alert">'+esc(platformError)+'</section>':'')+'<footer class="app-version">Goldleaf v'+(window.GOLDLEAF_VERSION||'2.28.0')+'</footer>';return;}
    if(!(goldleafContext && !goldleafContext.is_super_admin && goldleafContext.has_access===false))document.getElementById('glTrialEndedModal')?.remove();
    if(!goldleafContext.is_super_admin && goldleafContext.has_access===false){
      document.getElementById('nav').innerHTML='';
      document.getElementById('app').innerHTML='';
      document.getElementById('glScreenLimitModal')?.remove();
      document.getElementById('glTrialEndedModal')?.remove();
      const isTrial=/trial|demo/i.test(String(goldleafContext.plan||goldleafContext.subscription_status||''));
      const teSubj=encodeURIComponent((isTrial?'Trial ended':'Subscription expired')+' — '+(goldleafContext.shop_name||'Shop'));
      const teBody=encodeURIComponent(`Hello Super Admin,\n\nOur ${isTrial?'free trial':'subscription'} for ${goldleafContext.shop_name||'our shop'} (${session?.user?.email||''}) has ended. Please renew / activate our plan.\n`);
      const tem=document.createElement('div');
      tem.id='glTrialEndedModal';
      tem.setAttribute('role','alertdialog');tem.setAttribute('aria-modal','true');
      tem.style.cssText='position:fixed;inset:0;z-index:2147483640;background:rgba(11,26,19,.94);display:grid;place-items:center;padding:16px';
      tem.innerHTML=`<div style="background:var(--white,#fff);color:var(--ink,#13251c);width:min(420px,100%);border-radius:18px;border:2px solid #d4af37;padding:26px 22px 20px;text-align:center;box-shadow:0 26px 70px rgba(0,0,0,.55)"><div style="font-size:38px;line-height:1">${saIcon('clock', 38)}</div><h2 style="margin:10px 0 6px;font-size:19px">Contact Admin</h2><p style="margin:0 0 4px;font-size:13.5px;line-height:1.5">Your ${isTrial?'free trial':'subscription'} has ended.</p><p style="margin:0 0 16px;font-size:12.5px;color:var(--muted,#5c6962)">Please contact your Admin to continue using Goldleaf.</p><a href="mailto:gengadharan28@gmail.com?subject=${teSubj}&body=${teBody}" style="display:block;padding:11px 14px;border-radius:11px;background:#0f3d28;border:1.5px solid #d4af37;color:#fdf2d0;font-weight:800;font-size:14px;text-decoration:none">Contact Admin</a><button type="button" onclick="platformSignOut()" style="margin-top:8px;width:100%;min-height:36px;border-radius:9px;background:transparent;border:1px solid var(--line,#dfd5c3);color:var(--muted,#64748b);font-size:12px;cursor:pointer">Sign out</button></div>`;
      document.body.appendChild(tem);
      return;
    }
    if(!goldleafContext || goldleafContext.is_super_admin || (goldleafContext.has_access && (goldleafContext.retail_enabled || goldleafContext.wholesale_enabled)))document.getElementById('glPendingApprovalModal')?.remove();
    if(!goldleafContext.is_super_admin && goldleafContext.has_access && !goldleafContext.retail_enabled && !goldleafContext.wholesale_enabled){
      document.getElementById('nav').innerHTML='';
      document.getElementById('app').innerHTML='';
      document.getElementById('glScreenLimitModal')?.remove();
      document.getElementById('glTrialEndedModal')?.remove();
      document.getElementById('glPendingApprovalModal')?.remove();
      const pam=document.createElement('div');
      pam.id='glPendingApprovalModal';
      pam.setAttribute('role','alertdialog');pam.setAttribute('aria-modal','true');
      pam.style.cssText='position:fixed;inset:0;z-index:2147483640;background:rgba(11,26,19,.95);display:grid;place-items:center;padding:16px';
      pam.innerHTML=`<div style="background:var(--white,#fff);color:var(--ink,#13251c);width:min(430px,100%);border-radius:18px;border:2px solid #d4af37;padding:28px 22px 22px;text-align:center;box-shadow:0 26px 70px rgba(0,0,0,.55)"><div style="font-size:38px;line-height:1">${saIcon('clock', 38)}</div><h2 style="margin:12px 0 6px;font-size:19px">Waiting for Super Admin Approval</h2><p style="margin:0 0 6px;font-size:13.5px;line-height:1.5"><b>${esc(goldleafContext.shop_name||'Your shop')}</b> is registered.</p><p style="margin:0 0 18px;font-size:12.5px;color:var(--muted,#5c6962);line-height:1.5">Access is awaiting approval from Owner / Super Admin. Once Super Admin reviews your details and activates your modules, your account will open automatically.</p><button type="button" onclick="platformRefresh(true)" style="width:100%;padding:11px 14px;border-radius:11px;background:#0f3d28;border:1.5px solid #d4af37;color:#fdf2d0;font-weight:800;font-size:14px;cursor:pointer">Check Approval Status</button><button type="button" onclick="platformSignOut()" style="margin-top:8px;width:100%;min-height:36px;border-radius:9px;background:transparent;border:1px solid var(--line,#dfd5c3);color:var(--muted,#64748b);font-size:12px;cursor:pointer">Sign out</button></div>`;
      document.body.appendChild(pam);
      return;
    }
    if(!(window.glScreenState && window.glScreenState.checked && !window.glScreenState.allowed))document.getElementById('glScreenLimitModal')?.remove();
    if(!goldleafContext.is_super_admin && window.glScreenState && window.glScreenState.checked && !window.glScreenState.allowed){
      const st = window.glScreenState;
      const myEmail = String(session?.user?.email || '').toLowerCase();
      const ownScreens = (st.screens || []).filter(sc => !myEmail || String(sc.user_email || '').toLowerCase() === myEmail);
      const listHtml = (st.screens || []).map((sc, idx) => {
        const isOwn = !myEmail || String(sc.user_email || '').toLowerCase() === myEmail;
        return `<li style="padding:8px 10px;border:1px solid var(--line);border-radius:8px;margin-bottom:6px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px"><span class="gl-sa-device-cell"><b>Screen #${idx + 1}</b> · ${saIcon(sc.app_type === 'apk' ? 'smartphone' : 'monitor', 14)}<span>${sc.app_type === 'apk' ? 'Android App' : 'Web Browser'} (${esc(sc.device_label || 'Device')}) · ${esc(sc.user_email || '')}</span></span><span style="display:inline-flex;align-items:center;gap:8px"><span class="muted">Active ${platformDateTime(sc.last_seen_at)}</span>${isOwn && sc.screen_id ? `<button type="button" class="gl-sa-mini-btn gl-sa-btn-lite" onclick="glTakeOverScreenSlot('${esc(sc.screen_id)}')">${saIcon('refresh', 12)}<span>Use Here</span></button>` : ''}</span></li>`;
      }).join('');
      const reqSubject = encodeURIComponent(`Extra Screen Subscription Request — ${goldleafContext.shop_name || 'Shop'}`);
      const reqBody = encodeURIComponent(`Hello Super Admin,\n\nWe need extra concurrent screens for ${goldleafContext.shop_name || 'our shop'}.\nCurrent allowed screens: ${st.maxScreens}\nCurrently open screens: ${st.activeCount}\nPlease upgrade our screen subscription.\n`);
      document.getElementById('nav').innerHTML='';
      document.getElementById('app').innerHTML='';
      document.getElementById('glScreenLimitModal')?.remove();
      const slm = document.createElement('div');
      slm.id = 'glScreenLimitModal';
      slm.setAttribute('role', 'alertdialog');
      slm.setAttribute('aria-modal', 'true');
      slm.style.cssText = 'position:fixed;inset:0;z-index:2147483640;background:rgba(11,26,19,.94);display:grid;place-items:center;padding:16px';
      const staleId = (Array.isArray(st.screens) && st.screens.find(x => x && x.screen_id && x.screen_id !== st.screenId)?.screen_id) || '';
      slm.innerHTML = `<div style="background:var(--white,#fff);color:var(--ink,#13251c);width:min(420px,100%);border-radius:18px;border:2px solid #d4af37;padding:26px 22px 20px;text-align:center;box-shadow:0 26px 70px rgba(0,0,0,.55)"><div style="font-size:38px;line-height:1">${saIcon('lock', 38)}</div><h2 style="margin:10px 0 6px;font-size:19px">Contact Admin</h2><p style="margin:0 0 4px;font-size:13.5px;line-height:1.5">Screen limit reached (${st.activeCount} / ${st.maxScreens}). This shop is already open on ${st.maxScreens} screen${st.maxScreens === 1 ? '' : 's'}.</p><p style="margin:0 0 14px;font-size:12.5px;color:var(--muted,#5c6962)">If Admin recently increased your limit, tap Refresh Limit below.</p><button type="button" onclick="window.pullCloud&&pullCloud().then(()=>glClaimScreenSlot(true))" style="width:100%;min-height:40px;margin-bottom:8px;border-radius:11px;background:#0f4c32;border:1.5px solid #d4af37;color:#fdf2d0;font-weight:800;font-size:13.5px;cursor:pointer">🔄 Refresh Screen Limit</button>${staleId ? `<button type="button" onclick="glTakeOverScreenSlot('${esc(staleId)}')" style="width:100%;min-height:38px;margin-bottom:8px;border-radius:10px;background:#fef3c7;border:1px solid #d4af37;color:#92400e;font-weight:750;font-size:12.5px;cursor:pointer">⚡ Disconnect Oldest Screen &amp; Enter</button>` : ''}<a href="mailto:gengadharan28@gmail.com?subject=${reqSubject}&body=${reqBody}" style="display:block;padding:10px 14px;border-radius:11px;background:transparent;border:1px solid #0f3d28;color:#0f3d28;font-weight:750;font-size:13px;text-decoration:none">Contact Admin</a><button type="button" onclick="platformSignOut()" style="margin-top:8px;width:100%;min-height:36px;border-radius:9px;background:transparent;border:1px solid var(--line,#dfd5c3);color:var(--muted,#64748b);font-size:12px;cursor:pointer">Sign out</button></div>`;
      document.body.appendChild(slm);
      return;
    }
    if(!goldleafContext.is_super_admin&&!goldleafContext[workspaceMode+'_enabled']){workspaceMode=goldleafContext.retail_enabled?'retail':'wholesale';page='Dashboard';}
  }
  platformBaseRender();
  if(goldleafContext?.is_super_admin){const nav=document.getElementById('nav');nav.insertAdjacentHTML('beforeend',`<button data-erp-icon="shield" onclick="platformOpen()">${saIcon('shield', 18)}<span>Super Admin</span></button>`);nav.querySelector('#moreMenu')?.insertAdjacentHTML('beforeend',`<button onclick="platformOpen()">${saIcon('shield', 15)}<span>Super Admin</span></button>`);}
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
  // Always persist locally FIRST (Shop Cache + Permanent Local Safety Vault) so offline / power-cut never loses data
  if (session && platformStorageKey()) platformWriteShopCache();
  try { window.glCaptureSafetyVault?.(); } catch (_) {}
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    localStorage.setItem(V2_CLOUD_PENDING_KEY, '1');
    setCloudStatus('Offline · saved safely on this device');
    window.glRefreshUnsyncedBanner?.(true, 'Offline Mode — Saved safely on this device, will auto-sync when internet returns');
    localStorage.removeItem(dbkey);
    return;
  }
  const result = platformPreviousSave();
  if (session && platformStorageKey()) platformWriteShopCache();
  try { window.glCaptureSafetyVault?.(); } catch (_) {}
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
      if(shared?.data && typeof db === 'object' && db) db.sharedRates = Object.assign({}, db.sharedRates || {}, shared.data);
      platformInvites = platformNormalizePendingInvites(platformInvites);
      platformLoanEntitlements.clear();
      for(const s of goldleafAdminShops)if(typeof s.jewel_loan_enabled==='boolean')platformLoanEntitlements.set(s.id,s.jewel_loan_enabled);
      if(!loanAccess.error){for(const row of loanAccess.data||[])platformLoanEntitlements.set(row.shop_id,!!row.enabled);}
    }
    if(shared.data?._pendingInviteModules && typeof shared.data._pendingInviteModules==='object'){
      const myEmailKey=String(session?.user?.email||'').trim().toLowerCase();
      if(goldleafContext?.shop_id && myEmailKey && shared.data._pendingInviteModules[myEmailKey] && !(shared.data._shopModulePrefs && shared.data._shopModulePrefs[goldleafContext.shop_id])){
        const pend=shared.data._pendingInviteModules[myEmailKey];
        platformSaveModulePrefs(goldleafContext.shop_id, pend.branchLimit, pend.modules, pend.multiBranch);
      }
      if(goldleafContext?.is_super_admin && Array.isArray(goldleafAdminShops)){
        let promoted=false;
        for(const s of goldleafAdminShops){
          const em=String(s.email||'').trim().toLowerCase();
          const pend=em?shared.data._pendingInviteModules[em]:null;
          if(s.id && pend && !(shared.data._shopModulePrefs && shared.data._shopModulePrefs[s.id])){
            platformSaveModulePrefs(s.id, pend.branchLimit, pend.modules, pend.multiBranch);
            if(pend.jewelLoan) await window.platformSaveLoanEntitlement?.(s.id, true);
            promoted=true;
          }
        }
        if(promoted) setTimeout(()=>window.platformSyncModulePrefsToCloud?.(),50);
      }
    }
    platformWriteContextCache();
    if(shared.error)throw shared.error;
    window.platformIngestCloudModulePrefs?.(shared.data?._shopModulePrefs);
    window.setupGlobalEntitlementsRealtime?.();
    if(shared.data&&Number(shared.data.gold24)>0 && goldleafContext?.shared_rates_enabled!==false)try{localStorage.setItem('goldleaf-cached-public-rates',JSON.stringify(shared.data));}catch{}
    if(!goldleafContext.has_access||!goldleafContext.retail_enabled&&!goldleafContext.wholesale_enabled){db.rates=shared.data||{};platformError='';setCloudStatus((goldleafContext.has_access?'Awaiting workspace · ':'Subscription expired · ')+(goldleafContext.shop_name||session.user.email));if(glUiSyncSignature()!==beforeSig)render();return;}
    if(response.error)throw response.error;
    const remote=response.data||{},shop=goldleafContext.shop_id;
    const prevModsJson=JSON.stringify(previous?.shop_modules||null);
    const nextModsJson=JSON.stringify(goldleafContext?.shop_modules||null);
    const unchangedHydrated=!!(previous&&platformLedgerShop===shop&&v2LastCloudUpdatedAt&&remote.updated_at&&v2LastCloudUpdatedAt===remote.updated_at&&localStorage.getItem(V2_CLOUD_PENDING_KEY)!=='1'&&previous.retail_enabled===goldleafContext.retail_enabled&&previous.wholesale_enabled===goldleafContext.wholesale_enabled&&previous.jewel_loan_enabled===goldleafContext.jewel_loan_enabled&&previous.shared_rates_enabled===goldleafContext.shared_rates_enabled&&prevModsJson===nextModsJson&&JSON.stringify(db.sharedRates||{})===JSON.stringify(shared.data||{}));
    const resetApplied=platformAdoptCloudReset(remote.payload);
    if(platformLedgerShop!==shop){
      window.glResetTenantRuntimeState?.();
      localStorage.removeItem('goldleaf-device-backup-before-shop-login');
      const local=platformReadShopCache(shop);
      db=local&&(!remote.payload?.recordsResetToken||local.recordsResetToken===remote.payload.recordsResetToken)?v2MergeCloudLedgers(remote.payload,local,true):Object.assign(init(),remote.payload||{});
      try{const vKey='goldleaf_unsynced_vault_'+shop;const vRaw=localStorage.getItem(vKey);if(vRaw){const vObj=JSON.parse(vRaw);if(vObj&&vObj.db)db=v2MergeCloudLedgers(db,vObj.db,true);localStorage.removeItem(vKey);}}catch(_){}
      platformLedgerShop=shop;if(JSON.stringify(db)!==JSON.stringify(remote.payload||{}))localStorage.setItem(V2_CLOUD_PENDING_KEY,'1');
    }else if(previous?.retail_enabled!==goldleafContext.retail_enabled||previous?.wholesale_enabled!==goldleafContext.wholesale_enabled){db=Object.assign(init(),remote.payload||{});localStorage.removeItem(V2_CLOUD_PENDING_KEY);}
    else if(!unchangedHydrated){const pending=localStorage.getItem(V2_CLOUD_PENDING_KEY)==='1';db=v2MergeCloudLedgers(remote.payload,db,pending);if(JSON.stringify(db.retailDocuments||[])!==JSON.stringify(remote.payload?.retailDocuments||[])||JSON.stringify(db.retailSuppliers||[])!==JSON.stringify(remote.payload?.retailSuppliers||[])||JSON.stringify(db.wholesaleLots||[])!==JSON.stringify(remote.payload?.wholesaleLots||[])||JSON.stringify(db.wholesalePacketSales||[])!==JSON.stringify(remote.payload?.wholesalePacketSales||[])||JSON.stringify(db.wholesalePacketReturns||[])!==JSON.stringify(remote.payload?.wholesalePacketReturns||[])||JSON.stringify(db.shopRates||null)!==JSON.stringify(remote.payload?.shopRates||null)||JSON.stringify(db.pdfSettings?.retail?.uiThemeShopDefault||null)!==JSON.stringify(remote.payload?.pdfSettings?.retail?.uiThemeShopDefault||null))localStorage.setItem(V2_CLOUD_PENDING_KEY,'1');}
    ensureExtendedData();window.glIndexExistingRecordIds?.();window.glApplyCustomBillFormatCss?.();window.glApplySavedAppearance?.();db.sharedRates=shared.data||{};if(typeof glApplySharedOrShopRates==='function')glApplySharedOrShopRates(db.sharedRates);else db.rates=goldleafContext?.shared_rates_enabled!==false?Object.assign({},db.sharedRates):(db.shopRates?.enabled?Object.assign({},db.shopRates):db.rates);window.glRefreshLiveRateBar?.();if(goldleafContext?.shared_rates_enabled===false && db.shopRates?.enabled && Number(db.shopRates.gold24)>0){try{localStorage.setItem('goldleaf-cached-public-rates',JSON.stringify(Object.assign({},db.shopRates,shared.data?._shopModulePrefs?{_shopModulePrefs:shared.data._shopModulePrefs}:{})));}catch{}}v2LastCloudUpdatedAt=remote.updated_at||'';window.glLastContextSyncAt=Date.now();platformStoreLedger();platformWriteContextCache();platformError='';
    if (!goldleafContext.is_super_admin && typeof window.glClaimScreenSlot === 'function') Promise.resolve(window.glClaimScreenSlot(false)).catch(() => {});
    if (typeof window.setupGoldleafRealtimeSync === 'function') setTimeout(() => { try { window.setupGoldleafRealtimeSync(); } catch (_) {} }, 0);
    const hasPendingPush = localStorage.getItem(V2_CLOUD_PENDING_KEY)==='1';
    setCloudStatus(hasPendingPush?'Entry saved here · syncing now…':'Cloud · '+goldleafContext.shop_name);
    // Intimate user clearly if a Local vs Cloud mismatch was detected and auto-merged
    try {
      const remoteRd = Array.isArray(remote.payload?.retailDocuments) ? remote.payload.retailDocuments.length : 0;
      const localRd = Array.isArray(db?.retailDocuments) ? db.retailDocuments.length : 0;
      const remoteSales = Array.isArray(remote.payload?.sales) ? remote.payload.sales.length : 0;
      const localSales = Array.isArray(db?.sales) ? db.sales.length : 0;
      if (hasPendingPush && (localRd > remoteRd || localSales > remoteSales)) {
        const diff = Math.max(0, localRd - remoteRd) + Math.max(0, localSales - remoteSales);
        window.glRefreshUnsyncedBanner?.(true, 'Local has ' + diff + ' unsynced record(s) not yet in Cloud — Auto-syncing now…');
      } else if (!hasPendingPush) {
        window.glRefreshUnsyncedBanner?.(false);
      }
    } catch (_) {}
    const dataChanged = glUiSyncSignature() !== beforeSig;
    const bootRendered = !!window.__glSyncHydrated && !previous && !resetApplied;
    const ctxChanged = previous?.has_access!==goldleafContext.has_access||previous?.retail_enabled!==goldleafContext.retail_enabled||previous?.wholesale_enabled!==goldleafContext.wholesale_enabled||previous?.jewel_loan_enabled!==goldleafContext.jewel_loan_enabled||prevModsJson!==nextModsJson||(window.glScreenState&&!window.glScreenState.allowed);
    if(ctxChanged) window.erpApplyModuleEntitlements?.();
    if(resetApplied||(!unchangedHydrated&&dataChanged&&!v2HasFocusedEdit())||(!bootRendered&&!previous)||(ctxChanged&&!v2HasFocusedEdit()))render();
    if(hasPendingPush) setTimeout(()=>{ try{ window.pushCloud?.(); }catch(_){} }, 120);
  }catch(error){window.glLastContextSyncAt=Date.now();platformError=error.message;window.v2LastSyncError=error.message;const isOff=(typeof navigator!=='undefined'&&navigator.onLine===false);setCloudStatus(isOff?'Offline · using local device storage':'Cloud connection needs attention');window.glRefreshUnsyncedBanner?.(true, isOff?'Offline Mode — Working safely on local device storage; will auto-sync when internet returns':error.message);if(!previous&&!v2HasFocusedEdit())render();}
  finally{v2CloudBusy=false;}
};
window.pushCloud=async function(){
  if(!session||!client||!goldleafContext?.shop_id||!goldleafContext.has_access||platformIsDemo())return;
  if(typeof navigator!=='undefined'&&navigator.onLine===false){
    localStorage.setItem(V2_CLOUD_PENDING_KEY,'1');
    try{platformWriteShopCache();window.glCaptureSafetyVault?.();}catch(_){}
    setCloudStatus('Offline · saved safely on this device');
    window.glRefreshUnsyncedBanner?.(true,'Offline Mode — Saved safely on this device; will auto-sync when internet returns');
    return;
  }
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
      platformStoreLedger();platformWriteContextCache();localStorage.removeItem(V2_CLOUD_PENDING_KEY);window.v2LastSyncError='';const cloudEl=document.getElementById('cloudState');if(cloudEl)cloudEl.title='';setCloudStatus('Cloud · '+goldleafContext.shop_name);window.glRefreshUnsyncedBanner?.(false);window.glNotifyShopRealtime?.();
    }while(v2CloudQueuedPush);
  }catch(error){const rawMsg=String(error?.message||'');const needsSql=/Retail supplier is missing/i.test(rawMsg)&&(db.retailDocuments||[]).some(d=>d?.kind==='retail-product-group'||d?.kind==='retail-model');platformError=needsSql?'Cloud Retail schema needs supabase_retail_features.sql update to sync Product Group / Model records.':rawMsg;window.v2LastSyncError=platformError;const cloudEl=document.getElementById('cloudState');if(cloudEl)cloudEl.title=platformError;setCloudStatus('Entry saved here · waiting to sync');window.glRefreshUnsyncedBanner?.(true, platformError);}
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
const platformStyle=document.createElement('style');
platformStyle.textContent=`
.gl-sa-svg{display:inline-block;vertical-align:middle;flex-shrink:0}
body.gl-sa-active #app.main{padding:12px 16px 20px!important}
body.gl-sa-active .top{min-height:0!important;padding:0 0 10px!important;margin:0 0 11px!important;gap:10px!important}
body.gl-sa-active .top h1{font-size:19px!important;margin:0 0 2px!important;line-height:1.2!important}
body.gl-sa-active .panel{padding:12px 14px!important;margin-bottom:10px!important;border-radius:10px!important}
body.gl-sa-active .goldleaf-admin-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:8px}
body.gl-sa-active .goldleaf-admin-head p.muted{margin:2px 0 0!important;font-size:11.5px!important}
body.gl-sa-active .panel .grid{display:grid!important;grid-template-columns:repeat(auto-fit,minmax(200px,1fr))!important;gap:8px 11px!important;align-items:start!important}
body.gl-sa-active .panel .field{margin:0!important;display:grid!important;align-content:start!important;gap:4px!important;min-width:0!important}
body.gl-sa-active .panel .field>label:not(.platform-access-toggle):not(.gl-sa-check-chip){display:grid!important;align-content:start!important;gap:4px!important;margin:0!important;font-size:11px!important;font-weight:700!important;line-height:1.25!important;min-width:0!important;color:var(--muted)}
body.gl-sa-active .gl-sa-form-actions button,body.gl-sa-active .gl-sa-form-actions .primary{width:auto!important;flex:0 0 auto!important;min-height:35px!important;height:35px!important;padding:5px 14px!important;font-size:12.5px!important}
body.gl-sa-active .platform-shop-actions{grid-template-columns:1fr 1.5fr!important;gap:12px!important;align-items:end!important}
body.gl-sa-active .platform-shop-actions form.gl-sa-renew-form{display:grid!important;grid-template-columns:minmax(150px,1fr) auto!important;gap:8px!important;align-items:end!important}
body.gl-sa-active .platform-shop-actions form.gl-sa-pay-form{display:grid!important;grid-template-columns:120px minmax(130px,1fr) auto!important;gap:8px!important;align-items:end!important}
body.gl-sa-active .platform-shop-actions label{display:grid!important;gap:4px!important;margin:0!important;font-size:11px!important;font-weight:700!important;color:var(--muted)!important}
body.gl-sa-active .platform-shop-actions input,body.gl-sa-active .platform-shop-actions select,body.gl-sa-active .platform-shop-actions button{height:35px!important;min-height:35px!important;margin:0!important;font-size:12px!important}
@media(max-width:980px){body.gl-sa-active .platform-shop-actions{grid-template-columns:1fr!important}}
@media(max-width:600px){body.gl-sa-active .platform-shop-actions form.gl-sa-renew-form,body.gl-sa-active .platform-shop-actions form.gl-sa-pay-form{grid-template-columns:1fr!important}}
body.gl-sa-active .panel .field input:not([type="checkbox"]):not([type="radio"]):not([type="file"]),
body.gl-sa-active .panel .field select{width:100%!important;min-width:0!important;height:35px!important;min-height:35px!important;margin:0!important;padding:5px 10px!important;font-size:12.5px!important;border-radius:8px!important;box-sizing:border-box!important}
body.gl-sa-active .panel .field input[type="file"]{width:100%!important;min-width:0!important;height:35px!important;min-height:35px!important;margin:0!important;padding:5px 8px!important;font-size:11.5px!important;border-radius:8px!important;box-sizing:border-box!important}
body.gl-sa-active .panel .field textarea{width:100%!important;min-width:0!important;min-height:56px!important;margin:0!important;padding:6px 10px!important;font-size:12.5px!important;line-height:1.35!important;border-radius:8px!important;box-sizing:border-box!important}
body.gl-sa-active .panel .field.wide{grid-column:1/-1!important}
body.gl-sa-active .panel .right{margin-top:9px!important;gap:8px!important}
body.gl-sa-active .panel .right>button,
body.gl-sa-active .panel .right>.primary{min-height:35px!important;height:35px!important;padding:5px 14px!important;font-size:12.5px!important;min-width:0!important}
body.gl-sa-active .erp-admin-overview{padding:11px 13px!important;margin-bottom:10px!important}
body.gl-sa-active .erp-admin-overview .erp-panel-heading{margin-bottom:8px!important}
body.gl-sa-active .platform-metrics{gap:8px!important;margin:0 0 10px!important}
body.gl-sa-active .platform-metrics .card{min-height:66px!important;padding:9px 11px!important}
body.gl-sa-active .hint{margin:4px 0 8px!important;font-size:11.5px!important}
@media(max-width:760px){body.gl-sa-active #app.main{padding:9px 10px 24px!important}body.gl-sa-active .panel{padding:10px!important;margin-bottom:8px!important}body.gl-sa-active .panel .grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:7px!important}body.gl-sa-active .panel .right>button{width:100%!important}}
@media(max-width:440px){body.gl-sa-active .panel .grid{grid-template-columns:1fr!important}}
.gl-sa-top-title{display:flex;align-items:center;gap:12px;min-width:0}
.gl-sa-hero-ico{width:40px;height:40px;flex:0 0 40px;border-radius:11px;display:inline-grid;place-items:center;background:linear-gradient(135deg,#143d2b,#1f5a3f);color:#f4d37e;border:1.5px solid rgba(212,175,55,.55);box-shadow:0 4px 12px rgba(20,61,43,.16)}
.gl-sa-h2{display:inline-flex!important;align-items:center!important;gap:7px!important;flex-wrap:wrap;margin:0!important}
.gl-sa-h2>.gl-sa-svg{color:var(--gold,#b38728)}
.gl-sa-h2-danger>.gl-sa-svg{color:#dc2626}
.gl-sa-sec-ico{display:inline-grid;place-items:center;width:22px;height:22px;border-radius:6px;background:rgba(200,157,60,.16);color:#9a7424}
.gl-sa-sec-ico svg{width:14px;height:14px}
.gl-sa-subh{margin:8px 0 8px;font-size:13.5px;font-weight:750;color:var(--ink)}
.gl-sa-btn-ico,.gl-sa-lbl-ico,.gl-sa-device-cell,.gl-sa-admin-cell,.gl-sa-shop-cell{display:inline-flex!important;align-items:center!important;gap:6px!important}
.gl-sa-mini-btn{display:inline-flex!important;align-items:center!important;gap:4px!important;min-height:28px!important;height:auto!important;padding:3px 9px!important;font-size:11px!important;font-weight:650!important;border-radius:7px!important;white-space:nowrap}
.gl-sa-btn-call{background:#143d2b!important;color:#fff!important;border-color:#143d2b!important}
.gl-sa-btn-call:hover{background:#1c523a!important}
.gl-sa-btn-danger{background:#fef2f2!important;color:#b91c1c!important;border-color:#fecaca!important}
.gl-sa-btn-lite{background:#fef3c7!important;color:#92400e!important;border-color:#f59e0b!important}
.gl-sa-btn-ico.is-copied{background:#ecfdf5!important;color:#047857!important;border-color:#6ee7b7!important}
.gl-sa-inline-btns{display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap}
.gl-sa-count-pill{font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;background:rgba(220,38,38,.1);color:#b91c1c;border:1px solid rgba(220,38,38,.25)}
.gl-sa-attention-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0 0 12px}
.gl-sa-attn-chip{display:inline-flex!important;align-items:center!important;gap:6px!important;min-height:32px!important;padding:4px 11px!important;border-radius:999px!important;font-size:12px!important;font-weight:650!important}
.gl-sa-attn-chip.is-warn{background:#fffbeb!important;color:#92400e!important;border-color:#fde68a!important}
.gl-sa-attn-chip.is-danger{background:#fef2f2!important;color:#b91c1c!important;border-color:#fecaca!important}
.platform-metrics{display:grid!important;grid-template-columns:repeat(auto-fit,minmax(145px,1fr))!important;gap:10px!important;margin:0 0 14px!important}
.platform-metrics .card{min-width:0!important;min-height:78px!important;padding:12px 13px!important;border-radius:11px!important;display:flex;flex-direction:column;justify-content:space-between;gap:6px;overflow:hidden;position:relative;transition:transform .14s ease,border-color .14s ease,box-shadow .14s ease}
.gl-sa-kpi[role="button"]{cursor:pointer}
.gl-sa-kpi[role="button"]:hover{transform:translateY(-2px);border-color:#c89d3c!important;box-shadow:0 6px 16px rgba(20,61,43,.09)!important}
.gl-sa-kpi-top{display:flex;align-items:flex-start;justify-content:space-between;gap:6px}
.platform-metrics .card label{min-height:0!important;font-size:9px!important;font-weight:750;line-height:1.25!important;letter-spacing:.04em!important;margin:0;white-space:normal!important;color:var(--muted)}
.gl-sa-kpi-ico{width:26px;height:26px;flex:0 0 26px;border-radius:8px;display:inline-grid;place-items:center;background:rgba(189,151,97,.15);color:#8f6d24}
.gl-sa-kpi-ok .gl-sa-kpi-ico{background:#dcfce7;color:#15803d}
.gl-sa-kpi-warn .gl-sa-kpi-ico{background:#fef3c7;color:#b45309}
.gl-sa-kpi-gold .gl-sa-kpi-ico{background:rgba(20,61,43,.14);color:#143d2b}
.platform-metrics .card b,.platform-metrics .card:last-child b{font-size:20px!important;line-height:1.15!important;margin:0;font-variant-numeric:tabular-nums;white-space:normal!important;overflow-wrap:anywhere}
.gl-sa-kpi-go{position:absolute;right:10px;bottom:10px;color:var(--muted);opacity:.45;transition:opacity .15s,transform .15s}
.gl-sa-kpi[role="button"]:hover .gl-sa-kpi-go{opacity:1;transform:translateX(2px);color:#143d2b}
.gl-sa-avatar{width:30px;height:30px;flex:0 0 30px;border-radius:8px;display:inline-grid;place-items:center;font-size:11px;font-weight:800;letter-spacing:.03em;background:#ede5d4;color:#5f4719;border:1px solid #dccba6}
.gl-sa-avatar-ok{background:#e7f6ee;color:#14532d;border-color:#9ed0b4}
.gl-sa-avatar-warn{background:#fef6e4;color:#854d0e;border-color:#ebd29c}
.gl-sa-avatar-expired{background:#fee2e2;color:#991b1b;border-color:#fca5a5}
.gl-sa-status{display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;font-size:11px;font-weight:700;line-height:1.3;white-space:nowrap;border:1px solid transparent}
.gl-sa-dot{width:6px;height:6px;border-radius:50%;background:currentColor;display:inline-block}
.gl-sa-status-ok{background:#edf7f0;color:#17593a;border-color:#9ed0b4}
.gl-sa-status-warn{background:#fdf6e7;color:#8a560b;border-color:#e5cfa0}
.gl-sa-status-expired{background:#fdf0ed;color:#983c32;border-color:#d8a8a2}
.gl-sa-status-gold{background:#faf2df;color:#785314;border-color:#e0c383}
.gl-sa-status-muted{background:var(--paper,#f4f0e8);color:var(--muted);border-color:var(--line)}
.gl-sa-toolbar-panel{padding:12px 14px!important;display:grid;gap:9px}
.gl-sa-toolbar-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between}
.gl-sa-toolbar-l,.gl-sa-toolbar-r{display:flex;flex-wrap:wrap;gap:7px;align-items:center}
.gl-sa-search-wrap{display:inline-flex;align-items:center;gap:7px;padding:0 10px;border:1px solid var(--line,#d9d5cb);border-radius:8px;background:var(--white);min-height:34px;min-width:220px}
.gl-sa-search-wrap input{border:0!important;background:transparent!important;padding:4px 0!important;min-height:30px!important;box-shadow:none!important;flex:1;min-width:0;font-size:12.5px}
.gl-sa-select-ico{display:inline-flex;align-items:center;gap:5px;padding-left:8px;border:1px solid var(--line);border-radius:8px;background:var(--white)}
.gl-sa-select-ico select{border:0!important;background:transparent!important;min-height:32px!important;height:32px!important;padding:2px 8px 2px 2px!important;font-size:11.5px!important}
.gl-sa-chip-strip{display:flex;flex-wrap:wrap;gap:6px;padding-top:4px;border-top:1px dashed var(--line,#e4ded0)}
.gl-sa-filter-chip{display:inline-flex!important;align-items:center!important;gap:5px!important;min-height:28px!important;height:28px!important;padding:2px 10px!important;border-radius:999px!important;font-size:11.5px!important;font-weight:650!important;border:1px solid var(--line)!important;background:var(--paper,#faf8f3)!important;color:var(--ink)!important}
.gl-sa-filter-chip b{font-size:10.5px;opacity:.75;font-weight:750}
.gl-sa-filter-chip.active{background:#143d2b!important;border-color:#143d2b!important;color:#fff!important}
.gl-sa-filter-chip.active b{opacity:1;color:#f5d58c}
.gl-sa-chev{transition:transform .18s ease;opacity:.65}
details[open]>summary .gl-sa-chev{transform:rotate(180deg);opacity:1}
.gl-sa-role-sec-head{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px}
.gl-sa-role-sec-head>label{display:inline-flex;align-items:center;gap:6px;font-weight:750;color:var(--ink)!important;font-size:12.5px!important}
.gl-sa-role-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(175px,1fr));gap:6px}
.gl-sa-role-grid.is-wide{grid-template-columns:repeat(auto-fill,minmax(225px,1fr))}
.gl-sa-check-chip{display:inline-flex!important;align-items:center!important;gap:7px!important;padding:6px 9px;border:1px solid var(--line);border-radius:8px;background:var(--paper,#faf8f3);font-size:12px!important;cursor:pointer}
.gl-sa-check-chip input{width:15px!important;height:15px!important;min-height:15px!important;margin:0!important}
.gl-sa-alert-banner{display:flex;align-items:center;gap:14px;flex-wrap:wrap;padding:10px 12px;margin:8px 0 12px;border-radius:10px;border:1.5px solid var(--line,#ddd);background:rgba(15,61,40,.04)}
.gl-sa-alert-banner.is-active{border-color:#dc2626;background:rgba(220,38,38,.08)}
.gl-sa-breach-panel{border-left:4px solid #dc2626!important}
.gl-sa-gold-panel{border-left:4px solid #d4af37!important}
.gl-sa-empty{display:flex;align-items:center;justify-content:center;gap:10px;padding:24px!important}
.gl-sa-meter-cell{display:inline-flex;align-items:center;gap:8px}
.gl-sa-meter{width:54px;height:6px;border-radius:999px;background:rgba(0,0,0,.09);overflow:hidden;display:inline-block}
.gl-sa-meter>i{display:block;height:100%;background:linear-gradient(90deg,#15803d,#22c55e);border-radius:999px}
.gl-sa-plan-card{margin-bottom:0!important;padding:14px!important}
.gl-sa-plan-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px}
.gl-sa-invite-out{margin-top:12px;padding:10px 12px;border-radius:10px;border:1px solid #9ed0b4;background:#edf7f0}
.platform-link{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.platform-link input{flex:1;min-width:200px;min-height:36px}
.platform-login{max-width:640px;margin:35px auto!important}
.platform-login .field{margin-bottom:16px}
.platform-login input,.platform-login textarea{width:100%;margin-top:7px}
.platform-checks{display:grid!important;grid-template-columns:repeat(auto-fill,minmax(190px,1fr))!important;gap:6px!important;padding:4px 0!important}
.platform-access-toggle{display:inline-flex;align-items:center;gap:7px;padding:6px 8px!important;border:1px solid var(--line,#e4e9e2);border-radius:8px;min-height:36px!important;font-size:11.5px;line-height:1.25;background:var(--white)}
.platform-access-toggle b{display:flex;align-items:center;gap:5px;font-size:11.5px}
.platform-access-toggle small{display:block;font-size:10px;color:var(--muted)}
.platform-shop{padding:12px 14px!important;margin-bottom:10px!important;transition:border-color .15s ease}
.platform-shop[open]{border-color:#c89d3c!important}
.gl-sa-shop-summary{list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.gl-sa-shop-summary::-webkit-details-marker{display:none}
.gl-sa-shop-title{display:grid;gap:2px;min-width:0}
.gl-sa-shop-title b{font-size:14.5px;color:var(--ink)}
.gl-sa-shop-title small{font-size:11.5px;color:var(--muted)}
.gl-sa-shop-badges{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.gl-sa-shop-body{margin-top:10px;padding-top:10px;border-top:1px solid var(--line,#e4e9e2)}
.gl-sa-plans-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:10px}
.gl-sa-collapse{padding:11px 14px!important}
.gl-sa-collapse-sum{cursor:pointer;list-style:none;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:14px}
.gl-sa-collapse-sum::-webkit-details-marker{display:none}
.gl-sa-collapse-l,.gl-sa-collapse-r{display:inline-flex;align-items:center;gap:7px;flex-wrap:wrap}
.platform-shop .grid{grid-template-columns:repeat(auto-fit,minmax(150px,1fr))!important;gap:8px!important}
.platform-shop .field{min-width:0;gap:4px}
.platform-shop .field label{font-size:10.5px}
.platform-shop .field input,.platform-shop .field select,.gl-sa-collapse input,.gl-sa-collapse select,.gl-sa-collapse button{min-height:34px!important;padding:5px 9px!important;font-size:12px!important}
.platform-shop-actions{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px!important;margin-top:10px!important;padding-top:10px!important;border-top:1px solid var(--line,#d6d2c8)}
.platform-shop-actions form{display:grid!important;grid-template-columns:minmax(130px,1fr) auto;gap:8px!important;align-items:end}
.platform-shop-actions label{display:grid;gap:5px;min-width:0;font-size:11px}
.platform-shop-actions input,.platform-shop-actions select,.platform-shop-actions button{width:100%;min-width:0;min-height:34px!important;padding:4px 10px!important;font-size:12px!important}
.platform-shop-actions button{white-space:nowrap}
.platform-subscription{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.platform-subscription p{margin:0}
.platform-pill-expired{background:#fdf0ed!important;color:#983c32!important;border:1px solid #d8a8a2!important;font-weight:700}
.platform-pill-warn{background:#fdf6e7!important;color:#7a5812!important;border:1px solid #dfd0a8!important;font-weight:700}
.platform-pill-ok{background:#edf7f0!important;color:#17593a!important;border:1px solid #9ed0b4!important;font-weight:700}
.platform-expiry-alert{margin:10px 0 14px;padding:10px 12px;border-radius:8px;border:1px solid #d8a8a2;background:#fdf0ed;color:#7b2b22;font-size:13px;line-height:1.45}
.platform-expiry-warn{border-color:#dfd0a8;background:#fdf6e7;color:#6c4c0e}
.platform-sign-out{min-height:40px!important;white-space:nowrap;color:#983c32;border-color:#d8a8a2;background:#fff5f2;font-weight:600}
.platform-subscription-runner{max-width:100%;margin:18px 0 0;padding:7px 0;border-top:1px solid #d9d5cb;overflow:hidden;color:#686c64;font-size:10px;line-height:1.5;white-space:nowrap}
.subscription-ticker{display:flex;width:max-content;animation:subscription-scroll var(--ticker-duration,40s) linear infinite}
.subscription-ticker>span{flex-shrink:0;padding-right:60px}
.platform-subscription-runner:hover .subscription-ticker,.platform-subscription-runner:focus .subscription-ticker{animation-play-state:paused}
.subscription-readable{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
@keyframes subscription-scroll{from{transform:translateX(0)}to{transform:translateX(-50%)}}
@media(prefers-reduced-motion:reduce){.platform-subscription-runner{overflow-x:auto}.subscription-ticker{animation:none}.subscription-ticker>span+span{display:none}}
.platform-row-actions{display:flex;align-items:center;gap:6px;white-space:nowrap}
.platform-icon-action,.gl-sa-act-btn{width:32px!important;height:32px!important;min-height:32px!important;padding:0!important;border-radius:9px!important;display:inline-grid!important;place-items:center;background:#f7f3e9;color:#72562a;border:1px solid #dfd2b8;cursor:pointer;transition:transform .12s,background .12s,border-color .12s}
.platform-icon-action:hover,.gl-sa-act-btn:hover{transform:translateY(-1px);background:#efe4ce;border-color:#c89d3c}
.platform-icon-action.danger,.gl-sa-act-btn.danger{background:#fff2ef;color:#a23b32;border-color:#e4b8b2}
.platform-icon-action.danger:hover,.gl-sa-act-btn.danger:hover{background:#fee2e2;border-color:#dc2626}
.platform-dialog-backdrop{position:fixed;inset:0;z-index:500;background:rgba(15,25,21,.62);display:grid;place-items:center;padding:16px}
.platform-dialog{width:min(680px,100%);max-height:90dvh;overflow:auto;background:var(--white);color:var(--ink);border:1px solid var(--line);border-radius:16px;padding:18px;box-shadow:0 24px 80px rgba(0,0,0,.32)}
.platform-dialog textarea{width:100%;min-height:88px;margin-top:6px}
.main>.panel>.table,.main>.panel .table{max-width:100%;overflow-x:auto}
.main>.panel table{width:100%}
.main>.panel th,.main>.panel td{vertical-align:middle;padding:7px 10px!important;font-size:12px!important}
.top{align-items:center}.top .header-actions{align-items:center}
.erp-update-pill .gl-upd-ico{display:inline-flex;align-items:center}.erp-update-pill .gl-upd-ico svg{width:13px;height:13px}
html[data-theme="dark"] .gl-sa-hero-ico{background:linear-gradient(135deg,#1d382c,#0d1b14);color:#f3cf72;border-color:rgba(212,175,55,.45)}
html[data-theme="dark"] .gl-sa-kpi-ico{background:rgba(212,175,55,.16);color:#f0cf7b}
html[data-theme="dark"] .gl-sa-kpi-ok .gl-sa-kpi-ico{background:#123824;color:#6ee7b7}
html[data-theme="dark"] .gl-sa-kpi-warn .gl-sa-kpi-ico{background:#3a2c15;color:#fcd34d}
html[data-theme="dark"] .gl-sa-kpi-gold .gl-sa-kpi-ico{background:#2d341f;color:#f3cf72}
html[data-theme="dark"] .gl-sa-kpi[role="button"]:hover .gl-sa-kpi-go{color:#f3cf72}
html[data-theme="dark"] .gl-sa-avatar{background:#302d25;color:#f1dca9;border-color:#5b523f}
html[data-theme="dark"] .gl-sa-avatar-ok{background:#153626;color:#9ee0ba;border-color:#3a6b50}
html[data-theme="dark"] .gl-sa-avatar-warn{background:#3a311e;color:#f5d58c;border-color:#746032}
html[data-theme="dark"] .gl-sa-avatar-expired{background:#3d2421;color:#ffc6be;border-color:#80514a}
html[data-theme="dark"] .gl-sa-status-ok{background:#1b3326;color:#9ee0ba;border-color:#3a6b50}
html[data-theme="dark"] .gl-sa-status-warn{background:#3a311e;color:#f5d58c;border-color:#746032}
html[data-theme="dark"] .gl-sa-status-expired{background:#3d2421;color:#ffc6be;border-color:#80514a}
html[data-theme="dark"] .gl-sa-status-gold{background:#342d1b;color:#f5d58c;border-color:#75603c}
html[data-theme="dark"] .gl-sa-status-muted{background:#222825;color:#b8c2bc;border-color:#38423d}
html[data-theme="dark"] .gl-sa-filter-chip{background:#232927!important;border-color:#3b4540!important;color:#e7e4dc!important}
html[data-theme="dark"] .gl-sa-filter-chip.active{background:#c3a06c!important;border-color:#c3a06c!important;color:#171c1b!important}
html[data-theme="dark"] .gl-sa-filter-chip.active b{color:#171c1b}
html[data-theme="dark"] .gl-sa-search-wrap,html[data-theme="dark"] .gl-sa-select-ico,html[data-theme="dark"] .gl-sa-check-chip{background:#1d2320;border-color:#39433e}
html[data-theme="dark"] .gl-sa-btn-lite{background:#3c3014!important;color:#fcd34d!important;border-color:#a16207!important}
html[data-theme="dark"] .gl-sa-btn-danger{background:#3d2220!important;color:#fca5a5!important;border-color:#7f1d1d!important}
html[data-theme="dark"] .gl-sa-btn-call{background:#0f5132!important;border-color:#15803d!important;color:#ecfdf5!important}
html[data-theme="dark"] .gl-sa-meter{background:rgba(255,255,255,.12)}
html[data-theme="dark"] .gl-sa-invite-out{background:#163125;border-color:#3a6b50}
html[data-theme="dark"] .platform-pill-expired{background:#3d2421!important;color:#ffc6be!important;border-color:#80514a!important}
html[data-theme="dark"] .platform-pill-warn{background:#3a311e!important;color:#f5d58c!important;border-color:#746032!important}
html[data-theme="dark"] .platform-pill-ok{background:#1b3326!important;color:#9ee0ba!important;border-color:#3a6b50!important}
html[data-theme="dark"] .platform-expiry-alert{background:#3a2220;color:#ffd0ca;border-color:#7c4d47}
html[data-theme="dark"] .platform-expiry-warn{background:#382e1d;color:#f7d996;border-color:#6d5932}
html[data-theme="dark"] .platform-sign-out{color:#ffc6be;border-color:#80514a;background:#3d2824}
html[data-theme="dark"] .platform-subscription-runner{color:#b5b9b1;border-color:#454b45}
html[data-theme="dark"] .platform-icon-action,html[data-theme="dark"] .gl-sa-act-btn{background:#302d25;color:#f1dca9;border-color:#5b523f}
html[data-theme="dark"] .platform-icon-action.danger,html[data-theme="dark"] .gl-sa-act-btn.danger{background:#402523;color:#ffc2b9;border-color:#744943}
@media(min-width:1180px){.platform-metrics{grid-template-columns:repeat(6,minmax(0,1fr))!important}}
@media(max-width:900px){.platform-metrics{grid-template-columns:repeat(3,minmax(0,1fr))!important}.platform-shop-actions{grid-template-columns:1fr!important}}
@media(max-width:760px){.platform-metrics{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:7px!important}.platform-metrics .card{min-height:70px!important;padding:10px!important}.platform-metrics .card label{font-size:8px!important}.platform-metrics .card b,.platform-metrics .card:last-child b{font-size:16px!important}.gl-sa-hero-ico{width:34px;height:34px;flex-basis:34px}.gl-sa-search-wrap{min-width:0;width:100%}.platform-shop{padding:11px!important}.platform-shop .grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:7px!important}.platform-shop .field.wide{grid-column:1/-1}.platform-shop-actions form{grid-template-columns:1fr!important}.platform-shop-actions button{width:100%}.platform-checks{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:5px!important}.platform-expiry-alert{font-size:10px!important;padding:8px!important}.platform-link{display:grid!important;grid-template-columns:1fr 1fr!important}.platform-link input{grid-column:1/-1;min-width:0!important;width:100%}.platform-link button{width:100%!important}.top{padding:9px 10px!important;margin-bottom:9px!important}.top h1{font-size:17px!important}.top .muted{font-size:9px!important}.top .header-actions button{min-height:33px!important;padding:5px 8px!important;font-size:10px!important}.platform-row-actions{gap:4px}.platform-icon-action,.gl-sa-act-btn{width:29px!important;height:29px!important;min-height:29px!important}.platform-dialog{padding:13px;border-radius:13px}}
@media(max-width:390px){.platform-shop .grid,.platform-checks,.gl-sa-plans-grid{grid-template-columns:1fr!important}.platform-shop .field.wide{grid-column:auto}.platform-metrics .card b,.platform-metrics .card:last-child b{font-size:14px!important}}
`;
document.head.append(platformStyle);
render();

const quickSignOutHistory=window.updateHistoryView;
window.updateHistoryView=function(){return quickSignOutHistory().replace('v2.4.1 · 6 Nov 2026 · Current','v2.4.1 · 6 Nov 2026').replace('<h2>Update history</h2>','<h2>Update history</h2><article class="release-note"><h3>v2.4.2 · 6 Nov 2026 · Current</h3><ul><li>Added a visible Sign out button at the top of shop and Super Admin dashboards on phone and desktop.</li><li>Arranged all six Super Admin counts in one compact row.</li></ul></article>');};
const subscriptionFooterHistory=window.updateHistoryView;
window.updateHistoryView=function(){return subscriptionFooterHistory().replace('v2.4.2 · 6 Nov 2026 · Current','v2.4.2 · 6 Nov 2026').replace('<h2>Update history</h2>','<h2>Update history</h2><article class="release-note"><h3>v2.4.3 · 6 Nov 2026 · Current</h3><ul><li>Moved shop, plan, expiry and access information from the top panels to a small running line at the bottom of each shop dashboard.</li></ul></article>');};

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

function glLoginSessionKey() {
  try {
    const tok = session?.access_token || '';
    const sid = tok ? (JSON.parse(atob(tok.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).session_id || '') : '';
    return 'gl_screen_ok_' + (session?.user?.id || '') + '_' + sid;
  } catch (_) { return 'gl_screen_ok_' + (session?.user?.id || ''); }
}
window.glHardBlockUi = function () {
  try {
    if (document.getElementById('glDisconnectOverlay')) return;
    if (!document.getElementById('glHardBlockCss')) {
      const st = document.createElement('style');
      st.id = 'glHardBlockCss';
      st.textContent = 'body:has(#glScreenLimitModal) #erpWorkbar,body:has(#glScreenLimitModal) .side,body:has(#glTrialEndedModal) #erpWorkbar,body:has(#glTrialEndedModal) .side,body:has(#glDisconnectOverlay) #erpWorkbar,body:has(#glDisconnectOverlay) .side{display:none!important}';
      document.head.appendChild(st);
    }
    const ov = document.createElement('div');
    ov.id = 'glDisconnectOverlay';
    ov.style.cssText = 'position:fixed;inset:0;z-index:2147483641;background:#0b1a13;color:#fdf2d0;display:grid;place-items:center;font:700 15px system-ui,sans-serif';
    ov.textContent = 'Signing out\u2026';
    document.body.appendChild(ov);
    setTimeout(() => { try { ov.remove(); } catch (_) {} }, 6000);
  } catch (_) {}
};
if (!document.getElementById('glHardBlockCss')) { try { window.glHardBlockUi(); document.getElementById('glDisconnectOverlay')?.remove(); } catch (_) {} }
window.glClaimScreenSlot = async function (forceRender = false) {
  if (!session || !client || !goldleafContext?.shop_id || goldleafContext.is_super_admin || platformIsDemo()) return true;
  try { if (sessionStorage.getItem('gl_sa_impersonate') === goldleafContext.shop_id) return true; } catch (_) {}
  const screenId = glGetScreenId();
  const meta = glGetScreenMeta();
  try {
    const res = await client.rpc('goldleaf_claim_screen', {
      p_shop_id: goldleafContext.shop_id,
      p_screen_id: screenId,
      p_device_label: meta.deviceLabel,
      p_app_type: meta.appType
    });
    if (res.error || !res.data) { try { console.warn('[Goldleaf] Screen limit RPC unavailable:', res.error?.message || 'no data'); } catch (_) {} return true; }
    if (res.data.kicked) {
      try { platformWriteShopCache(); window.glCaptureSafetyVault?.(); } catch (_) {}
      window.glShowBackgroundIntimation?.(
        'Screen Disconnect Notice',
        'Admin requested to disconnect this screen. You have NOT been signed out automatically so your work stays safe. Sync your data or continue working.',
        { showSignOut: true, showSync: true, showContinue: true }
      );
      return true;
    }
    const ctxMax = Math.max(1, Number(goldleafContext?.user_seats || 0), Number(goldleafContext?.owner_seats || 0));
    const effectiveMax = Math.max(Number(res.data.max_screens || 1), ctxMax);
    const activeCnt = Number(res.data.active_count || 0);
    const isAllowed = (res.data.allowed !== false) || (activeCnt < effectiveMax);
    // Never silently sign out an active user; intimate clearly and let the user choose.
    if (!isAllowed && !window.__glScreenTakeover) {
      if (localStorage.getItem(V2_CLOUD_PENDING_KEY) === '1') {
        try { window.glRefreshUnsyncedBanner?.(true, 'Unsynced entries detected — syncing to Cloud now.'); } catch (_) {}
        try { window.pushCloud?.(); } catch (_) {}
        return true;
      }
      const okKey = glLoginSessionKey();
      let hadSlot = false; try { hadSlot = localStorage.getItem(okKey) === '1'; } catch (_) {}
      const me = String(session?.user?.email || '').toLowerCase();
      if (hadSlot) {
        try { platformWriteShopCache(); window.glCaptureSafetyVault?.(); } catch (_) {}
        window.glShowBackgroundIntimation?.(
          'Another Device Active Notice',
          'This account was also opened on another device. You have NOT been auto-signed out. Choose "Continue Here" to keep this screen active or "Sign Out" after syncing.',
          { showSignOut: true, showSync: true, showContinue: true }
        );
        return true;
      }
      const mine = (Array.isArray(res.data.screens) ? res.data.screens : []).filter(sc => String(sc.user_email || '').toLowerCase() === me && sc.screen_id && sc.screen_id !== screenId);
      if (mine.length && me) {
        window.__glScreenTakeover = true;
        for (const sc of mine) { try { await client.rpc('goldleaf_release_screen', { p_screen_id: sc.screen_id }); } catch (_) {} }
        window.__glScreenTakeover = false;
        return await window.glClaimScreenSlot(true);
      }
    }
    if (isAllowed) { window.__glSlotHeldAt = Date.now(); try { localStorage.setItem(glLoginSessionKey(), '1'); } catch (_) {} }
    const prevAllowed = window.glScreenState.allowed;
    window.glScreenState = {
      checked: true,
      allowed: isAllowed,
      activeCount: activeCnt,
      maxScreens: effectiveMax,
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
  const __ok1 = await platformMutation('goldleaf_admin_kick_screen', { p_screen_id: screenId, p_shop_id: null }, 'Screen disconnected.');
  try { window.setupGlobalEntitlementsRealtime?.(); await window._glGlobalEntChannel?.send?.({ type: 'broadcast', event: 'kick_screen', payload: { screen_id: screenId, shop_id: null, at: Date.now() } }); } catch (_) {}
};

window.platformConfirmShopCall = async function (shopId, shopName, email) {
  if (!window.glVoiceCall) { say('Voice call module is still loading.'); return; }
  const ok = typeof window.glModalConfirm === 'function'
    ? await window.glModalConfirm('Do you want to call "' + (shopName || 'this shop') + '" Shop Admin' + (email ? ' (' + email + ')' : '') + '?\n\nOnly the Shop Admin will receive the ring.', { title: '📞 Call Shop Admin', okText: '📞 Call Now', cancelText: 'Cancel' })
    : window.confirm('Call "' + (shopName || 'this shop') + '" Shop Admin' + (email ? ' (' + email + ')' : '') + '?');
  if (!ok) return;
  window.glVoiceCall.startCall(shopId, shopName, undefined, email || '');
};
window.platformLoginAsShop = async function (shopId, email, shopName) {
  if (!client || !session || !goldleafContext?.is_super_admin) { say('Super Admin session required.'); return; }
  if (!email) { say('No owner email found for ' + (shopName || 'this shop') + '.'); return; }
  try {
    say('Opening ' + (shopName || email) + '…');
    const res = await client.functions.invoke('super-admin-impersonate', { body: { shop_id: shopId, email } });
    if (res.error) throw res.error;
    const tokenHash = res.data?.hashed_token || res.data?.token_hash;
    if (!tokenHash) throw new Error(res.data?.error || 'Impersonation token not returned. Deploy super-admin-impersonate Edge Function.');
    try { localStorage.setItem('gl_sa_return_email', session.user?.email || ''); } catch (_) {}
    const v = await client.auth.verifyOtp({ token_hash: tokenHash, type: 'magiclink' });
    if (v.error) throw v.error;
    try { sessionStorage.setItem('gl_sa_impersonate', shopId); } catch (_) {}
    location.reload();
  } catch (e) {
    say(e?.message || 'Could not login as shop. Ensure super-admin-impersonate Edge Function is deployed.');
  }
};
window.platformKickShopScreens = async function (shopId, shopName) {
  if (!shopId || !(await glModalConfirm(`Disconnect ALL currently open screens for ${shopName}?`))) return;
  const __ok2 = await platformMutation('goldleaf_admin_kick_screen', { p_screen_id: null, p_shop_id: shopId }, `All active screens disconnected for ${shopName}.`);
  try { window.setupGlobalEntitlementsRealtime?.(); await window._glGlobalEntChannel?.send?.({ type: 'broadcast', event: 'kick_screen', payload: { screen_id: null, shop_id: shopId, at: Date.now() } }); } catch (_) {}
};

// ---- Live module sync: shop devices pick up Super Admin module/navigation switch changes within seconds ----
if (!window.__glModuleLiveSyncStarted) {
  window.__glModuleLiveSyncStarted = true;
  let busy = false;
  const syncModulesNow = async () => {
    if (busy) return;
    if (!session || !client || !goldleafContext?.shop_id || goldleafContext.is_super_admin || platformIsDemo()) return;
    busy = true;
    try {
      const r = await client.rpc('goldleaf_get_shared_rates');
      const sr = r && !r.error ? r.data : null;
      if (!sr || !sr._shopModulePrefs) return;
      const before = JSON.stringify(goldleafContext.shop_modules || {});
      window.platformIngestCloudModulePrefs?.(sr._shopModulePrefs);
      const after = JSON.stringify(goldleafContext.shop_modules || {});
      if (before !== after) {
        try { window.glApplyEffectiveScreenProtectionNow?.(); window.erpSyncUpdatePill?.(); window.glSyncWhatsappVisibility?.(); } catch (_) {}
        if (typeof v2HasFocusedEdit !== 'function' || !v2HasFocusedEdit()) render();
        else try { window.erpApplyModuleEntitlements?.(); } catch (_) {}
      }
    } catch (_) {
    } finally { busy = false; }
  };
  window.glSyncModulesNow = syncModulesNow;
  setInterval(() => { if (document.visibilityState === 'visible') syncModulesNow(); }, 30000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncModulesNow(); });
}
if (!window.__glScreenHeartbeatStarted) {
  window.__glScreenHeartbeatStarted = true;
  setInterval(() => {
    if (session && goldleafContext && !goldleafContext.is_super_admin && !platformIsDemo() && document.visibilityState === 'visible' && navigator.onLine !== false) {
      // Never auto-sign-out on transient DB/network hiccups; just refresh slot cleanly.
      window.glClaimScreenSlot(false);
    }
  }, 30000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && session && goldleafContext && !goldleafContext.is_super_admin && !platformIsDemo()) window.glClaimScreenSlot(false);
  });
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




// ======================== PERMANENT LOCAL SAFETY VAULT & LOUD CLOUD-SYNC ALERT BAR (v2.39.86) ========================
(function () {
  const VAULT_KEY = 'goldleaf_permanent_safety_vault_v1';

  window.glCaptureSafetyVault = function () {
    try {
      const shopId = goldleafContext?.shop_id || 'local';
      const shopName = goldleafContext?.shop_name || db?.shopName || 'Shop';
      let vault = {};
      try { vault = JSON.parse(localStorage.getItem(VAULT_KEY) || '{}') || {}; } catch (_) { vault = {}; }
      const list = Array.isArray(vault[shopId]) ? vault[shopId] : [];
      const byId = new Map(list.map(x => [x.id, x]));
      const keepKinds = new Set(['retail-estimate', 'purchase', 'old-purchase', 'bill-entry', 'retail-order']);
      const nowIso = new Date().toISOString();

      for (const d of (db?.retailDocuments || [])) {
        const k = d && (d.kind || d.type);
        if (!d || !d.id || !keepKinds.has(k)) continue;
        const ts = Date.parse(d.updatedAt || d.createdAt || d.when || '') || 0;
        const prev = byId.get(d.id);
        if (!prev || ts >= (prev._ts || 0)) {
          byId.set(d.id, {
            id: d.id, collection: 'retailDocuments', kind: k,
            docNo: d.documentNo || d.estimateNo || d.orderNo || d.id.slice(0, 8),
            when: d.when || d.orderDate || d.createdAt || nowIso,
            amount: Number(d.amount ?? d.totalAmount ?? d.netAmount ?? 0),
            shopName, _ts: ts || Date.now(), savedAt: nowIso,
            record: d
          });
        }
      }
      for (const s of (db?.sales || [])) {
        if (!s || !s.id || s.accountType !== 'customer') continue;
        const ts = Date.parse(s.updatedAt || s.createdAt || s.when || '') || 0;
        const prev = byId.get(s.id);
        if (!prev || ts >= (prev._ts || 0)) {
          byId.set(s.id, {
            id: s.id, collection: 'sales', kind: 'sale-bill',
            docNo: s.documentNo || s.id.slice(0, 8),
            when: s.when || s.createdAt || nowIso,
            amount: Number(s.amount || 0),
            shopName, _ts: ts || Date.now(), savedAt: nowIso,
            record: s
          });
        }
      }

      // Keep latest 60 permanent local records per shop (never cleared on sign-out!)
      vault[shopId] = [...byId.values()].sort((a, b) => (b._ts || 0) - (a._ts || 0)).slice(0, 60);
      localStorage.setItem(VAULT_KEY, JSON.stringify(vault));
    } catch (_) {}
  };

  window.glRefreshUnsyncedBanner = function (isPending, errMsg = '') {
    try {
      const pending = isPending !== undefined ? !!isPending : (localStorage.getItem(V2_CLOUD_PENDING_KEY) === '1');
      let bar = document.getElementById('glUnsyncedAlertBar');
      if (!pending) {
        if (bar) bar.remove();
        return;
      }
      if (!bar) {
        bar = document.createElement('div');
        bar.id = 'glUnsyncedAlertBar';
        bar.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:2147483000;background:linear-gradient(90deg,#991b1b,#b45309);color:#fff;padding:8px 14px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;font:700 12.5px/1.35 system-ui,sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.35)';
        document.body.appendChild(bar);
      }
      const detail = errMsg ? (' (' + String(errMsg).slice(0, 80) + ')') : '';
      bar.innerHTML = '<span>⚠️ <b>CLOUD SYNC PENDING</b> — Saved safely in Local Vault on this device, NOT yet uploaded to Cloud' + esc(detail) + '. Do not clear browser data!</span>'
        + '<span style="display:flex;gap:6px;flex-wrap:wrap">'
        + '<button type="button" onclick="window.pushCloud&&pushCloud()" style="padding:5px 10px;border-radius:7px;border:1.5px solid #fde68a;background:#0f4c32;color:#fff;font-weight:800;font-size:12px;cursor:pointer">🔄 Retry Cloud Sync Now</button>'
        + '<button type="button" onclick="window.glOpenSafetyVaultModal&&glOpenSafetyVaultModal()" style="padding:5px 10px;border-radius:7px;border:1px solid #fff;background:rgba(255,255,255,.15);color:#fff;font-weight:700;font-size:12px;cursor:pointer">🛡️ Local Safety Vault</button>'
        + '<button type="button" onclick="window.backup&&backup()" style="padding:5px 10px;border-radius:7px;border:1px solid #fff;background:rgba(255,255,255,.15);color:#fff;font-weight:700;font-size:12px;cursor:pointer">💾 Backup JSON</button>'
        + '</span>';
    } catch (_) {}
  };

  window.glOpenSafetyVaultModal = function () {
    document.getElementById('glSafetyVaultModal')?.remove();
    let vault = {};
    try { vault = JSON.parse(localStorage.getItem(VAULT_KEY) || '{}') || {}; } catch (_) {}
    const shopId = goldleafContext?.shop_id || Object.keys(vault)[0] || 'local';
    const items = Array.isArray(vault[shopId]) ? vault[shopId] : [];
    const existingIds = new Set([
      ...(db?.retailDocuments || []).map(d => d?.id),
      ...(db?.sales || []).map(s => s?.id)
    ].filter(Boolean));
    const rows = items.map(it => {
      const inDb = existingIds.has(it.id);
      return '<tr><td><b>' + esc(it.docNo) + '</b></td><td>' + esc(it.kind) + '</td><td>' + esc(String(it.when || '').slice(0, 16).replace('T', ' ')) + '</td><td><b>' + (typeof rateMoney === 'function' ? rateMoney(it.amount) : ('₹' + Math.round(it.amount))) + '</b></td>'
        + '<td>' + (inDb ? '<span style="color:#15803d;font-weight:700">✓ In Ledger</span>' : '<button type="button" onclick="glRestoreFromSafetyVault(\'' + esc(shopId) + '\',\'' + esc(it.id) + '\')" style="background:#0f4c32;color:#fff;border:0;padding:4px 9px;border-radius:6px;font-weight:700;cursor:pointer">♻️ Restore</button>') + '</td></tr>';
    }).join('');
    const ov = document.createElement('div');
    ov.id = 'glSafetyVaultModal';
    ov.style.cssText = 'position:fixed;inset:0;z-index:2147483100;background:rgba(10,20,15,.72);display:grid;place-items:center;padding:14px';
    ov.innerHTML = '<div style="background:var(--white,#fff);color:var(--ink,#13251c);width:min(760px,100%);max-height:86vh;overflow:auto;border-radius:14px;border:2px solid #d4af37;padding:16px;box-shadow:0 24px 60px rgba(0,0,0,.45)">'
      + '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px"><h2 style="margin:0;font-size:16px">🛡️ Permanent Local Safety Vault (' + items.length + ' saved records)</h2><button type="button" onclick="document.getElementById(\'glSafetyVaultModal\')?.remove()" style="padding:5px 10px;border-radius:8px;cursor:pointer">✕ Close</button></div>'
      + '<p style="margin:0 0 10px;font-size:12px;color:#475569">Every saved Quotation, Purchase, Order, and Sales Bill is permanently backed up on this device (even across sign-outs &amp; cloud outages). Click <b>♻️ Restore</b> on any missing record to bring it back and sync to Cloud.</p>'
      + (items.length ? '<div class="table"><table><thead><tr><th>Doc No</th><th>Type</th><th>Date</th><th>Amount</th><th>Status / Action</th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '<p class="muted">No local vault records saved on this device yet.</p>')
      + '</div>';
    document.body.appendChild(ov);
  };

  window.glRestoreFromSafetyVault = function (shopId, recId) {
    try {
      const vault = JSON.parse(localStorage.getItem(VAULT_KEY) || '{}') || {};
      const item = (vault[shopId] || []).find(x => x.id === recId);
      if (!item || !item.record) return;
      if (item.collection === 'sales') {
        if (!Array.isArray(db.sales)) db.sales = [];
        if (!db.sales.some(s => s && s.id === item.id)) db.sales.push(item.record);
      } else {
        if (!Array.isArray(db.retailDocuments)) db.retailDocuments = [];
        if (!db.retailDocuments.some(d => d && d.id === item.id)) db.retailDocuments.push(item.record);
        if (Array.isArray(db.deletedRetailDocumentIds)) db.deletedRetailDocumentIds = db.deletedRetailDocumentIds.filter(x => String(x) !== String(item.id));
      }
      save();
      if (typeof window.pushCloud === 'function') window.pushCloud();
      window.glOpenSafetyVaultModal();
      render();
      if (typeof say === 'function') say('♻️ Restored ' + item.docNo + ' and syncing to Cloud!');
    } catch (e) {
      if (typeof say === 'function') say('Restore failed: ' + e.message);
    }
  };

  // Clear Background Intimation Modal (never silently auto-sign-out or take hidden background action)
  window.glShowBackgroundIntimation = function (title, message, opts = {}) {
    try {
      if (document.getElementById('glBgIntimationModal')) return;
      const ov = document.createElement('div');
      ov.id = 'glBgIntimationModal';
      ov.style.cssText = 'position:fixed;inset:0;z-index:2147483200;background:rgba(10,20,15,.72);display:grid;place-items:center;padding:14px';
      const pending = localStorage.getItem(V2_CLOUD_PENDING_KEY) === '1';
      ov.innerHTML = '<div style="background:var(--white,#fff);color:var(--ink,#13251c);width:min(460px,100%);border-radius:14px;border:2px solid #d4af37;padding:18px;box-shadow:0 24px 60px rgba(0,0,0,.45)">'
        + '<h2 style="margin:0 0 8px;font-size:17px">🔔 ' + esc(title || 'Background Sync Notice') + '</h2>'
        + '<p style="margin:0 0 12px;font-size:13px;line-height:1.5">' + esc(message || '') + '</p>'
        + (pending ? '<p style="margin:0 0 12px;padding:8px 10px;border-radius:8px;background:#fef3c7;color:#92400e;font-size:12px;font-weight:700">⚠️ You have unsynced local entries saved safely on this device. Please click Sync Now before signing out.</p>' : '')
        + '<div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end">'
        + (opts.showContinue !== false ? '<button type="button" onclick="document.getElementById(\'glBgIntimationModal\')?.remove();try{window.glClaimScreenSlot?.(false);}catch(_){}" style="padding:7px 12px;border-radius:8px;border:0;background:#0f4c32;color:#fff;font-weight:700;cursor:pointer">✅ Continue Working Here</button>' : '')
        + (opts.showSync ? '<button type="button" onclick="window.pushCloud?.();window.pullCloud?.();document.getElementById(\'glBgIntimationModal\')?.remove();" style="padding:7px 12px;border-radius:8px;border:1px solid #0f4c32;background:#ecfdf5;color:#0f4c32;font-weight:700;cursor:pointer">🔄 Sync Now</button>' : '')
        + '<button type="button" onclick="window.glOpenSafetyVaultModal?.()" style="padding:7px 12px;border-radius:8px;border:1px solid #cbd5e1;background:#f8fafc;color:#1e293b;font-weight:700;cursor:pointer">🛡️ Local Vault</button>'
        + (opts.showSignOut ? '<button type="button" onclick="document.getElementById(\'glBgIntimationModal\')?.remove();window.platformSignOut?.()" style="padding:7px 12px;border-radius:8px;border:1px solid #fecaca;background:#fef2f2;color:#b91c1c;font-weight:700;cursor:pointer">🚪 Sign Out Safely</button>' : '')
        + '</div></div>';
      document.body.appendChild(ov);
    } catch (_) {}
  };

  // Fast Offline / Online Auto-Sync & Pending Retry Engine (v2.39.91)
  if (!window.__glOfflineSyncEngineStarted) {
    window.__glOfflineSyncEngineStarted = true;
    window.addEventListener('offline', () => {
      if (!session || platformIsDemo()) return;
      try { platformWriteShopCache(); window.glCaptureSafetyVault?.(); } catch (_) {}
      setCloudStatus('Offline · saved safely on this device');
      window.glRefreshUnsyncedBanner?.(true, 'Offline Mode — All entries are saved safely on this device and will auto-sync as soon as internet returns');
    });
    window.addEventListener('online', () => {
      if (!session || platformIsDemo()) return;
      const hadPending = localStorage.getItem(V2_CLOUD_PENDING_KEY) === '1';
      setCloudStatus('Internet restored · syncing fast…');
      setTimeout(async () => {
        try {
          if (hadPending && typeof window.pushCloud === 'function') await window.pushCloud();
          if (typeof window.pullCloud === 'function') await window.pullCloud();
          if (localStorage.getItem(V2_CLOUD_PENDING_KEY) !== '1') {
            window.glRefreshUnsyncedBanner?.(false);
            if (hadPending && typeof say === 'function') say('✅ Internet restored — All offline local entries synced to Cloud!');
          }
        } catch (_) {}
      }, 300);
    });
    // Fast 8s auto-retry ONLY when local unsynced entries are waiting and internet is available
    setInterval(() => {
      if (!session || !client || platformIsDemo() || v2CloudBusy) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      if (localStorage.getItem(V2_CLOUD_PENDING_KEY) === '1') {
        try { window.pushCloud?.(); } catch (_) {}
      }
    }, 8000);
  }
})();
