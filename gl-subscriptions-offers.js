/* ============================================================================
   GOLDLEAF ERP — SUBSCRIPTION PLANS PRO & OFFER ANNOUNCEMENTS PRO (v2.39.41)
   Super Admin Plans/Add-ons/Coupons/Grace/UPI QR/GST SAC 997331 Invoice +
   Multi-Format Targeted Offer Announcements (Popup/Banner/Slide-In/Countdown/Analytics)
   ============================================================================ */
(function () {
  if (window.__glSubsOffersLoaded) return;
  window.__glSubsOffersLoaded = true;

  const LS_KEY = 'gl_sa_subs_offers_pro_v1';

  const DEFAULT_DATA = {
    plans: [
      { id: 'est-only', name: 'Estimation Only', badge: 'Starter', monthly: 499, quarterly: 1399, yearly: 4999, lifetime: 0, seats: 2, branches: 1, features: 'Live Gold Rate, Estimation/Quotation, WhatsApp Share, 80mm/58mm Print' },
      { id: 'retail-basic', name: 'Retail Basic', badge: 'Popular', monthly: 999, quarterly: 2799, yearly: 9999, lifetime: 0, seats: 3, branches: 1, features: 'Full Sales & Purchase, Tagging Stock, Old Gold, Chit, Customer Register, GST Reports' },
      { id: 'erp-pro', name: 'Full ERP Pro', badge: 'Best Value', monthly: 1499, quarterly: 4199, yearly: 14999, lifetime: 39999, seats: 6, branches: 2, features: 'Everything in Basic + Tag/Bill Format Designer, WhatsApp Marketing Pro, Jewel Loan, Cloud Sync' },
      { id: 'enterprise', name: 'Multi-Branch Enterprise', badge: 'Enterprise', monthly: 2499, quarterly: 6999, yearly: 24999, lifetime: 69999, seats: 15, branches: 5, features: 'All Modules + Unlimited Staff Roles, HO Multi-Branch Dashboard, Priority Support & Custom Setup' }
    ],
    addons: [
      { id: 'extra-seat', name: 'Extra Screen / User Seat', type: 'recurring', price: 299, unit: '/month' },
      { id: 'extra-branch', name: 'Extra Branch Counter', type: 'recurring', price: 799, unit: '/month' },
      { id: 'wa-mkt', name: 'WhatsApp Marketing Pro', type: 'recurring', price: 499, unit: '/month' },
      { id: 'jewel-loan', name: 'Jewel Loan & Auction', type: 'recurring', price: 399, unit: '/month' },
      { id: 'setup-fee', name: 'Custom Tag & Bill Format Setup', type: 'one-time', price: 1500, unit: 'one-time' }
    ],
    coupons: [
      { id: 'c1', code: 'AKSHAYA20', type: 'percent', value: 20, maxUses: 100, used: 0, expiresAt: '2027-05-31', active: true },
      { id: 'c2', code: 'GOLD1000', type: 'flat', value: 1000, maxUses: 50, used: 0, expiresAt: '2027-12-31', active: true }
    ],
    billingCfg: {
      graceDays: 5,
      softReadOnlyLock: true,
      reminderDays: '7,3,1',
      referralBonusDays: 30,
      upiId: '',
      upiName: 'Goldleaf ERP',
      paymentLink: '',
      supportWhatsapp: '',
      supplierName: 'Goldleaf Jewellery ERP Solutions',
      supplierGstin: '',
      supplierState: '33 - Tamil Nadu',
      sacCode: '997331',
      gstRate: 18
    },
    offers: [
      {
        id: 'off-default',
        active: false,
        title: 'Special Goldleaf Upgrade Offer',
        subtitle: 'Upgrade to Annual Pro Plan & get 2 Months FREE + WhatsApp Marketing Pro!',
        format: 'slide', // 'modal' | 'banner' | 'slide'
        theme: 'emerald', // 'emerald' | 'diwali' | 'pongal' | 'urgent'
        audience: 'all', // 'all' | 'trial' | 'expiring7' | 'estonly' | 'paid'
        adminOnly: true,
        priority: 'normal', // 'critical' | 'renewal' | 'normal'
        couponCode: 'AKSHAYA20',
        ctaLabel: 'Upgrade Now',
        ctaAction: 'upgrade', // 'upgrade' | 'whatsapp' | 'link'
        ctaUrl: '',
        startAt: '',
        endAt: '',
        showCountdown: true,
        intervalMins: 60,
        maxDismissals: 3,
        imageDataUrl: '',
        views: 0,
        clicks: 0,
        dismissals: 0
      }
    ]
  };

  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  function getCtx() {
    return (typeof goldleafContext !== 'undefined' && goldleafContext) ? goldleafContext : (window.goldleafContext || null);
  }

  function loadProData() {
    let local = null;
    try { local = JSON.parse(localStorage.getItem(LS_KEY) || 'null'); } catch (_) {}
    const cloud = (typeof db === 'object' && db?.sharedRates?._shopModulePrefs?.__subsOffersPro) || null;
    const src = (cloud && (!local || (Date.parse(cloud.updatedAt || '') || 0) >= (Date.parse(local.updatedAt || '') || 0))) ? cloud : local;
    const merged = {
      plans: Array.isArray(src?.plans) && src.plans.length ? src.plans : DEFAULT_DATA.plans,
      addons: Array.isArray(src?.addons) && src.addons.length ? src.addons : DEFAULT_DATA.addons,
      coupons: Array.isArray(src?.coupons) ? src.coupons : DEFAULT_DATA.coupons,
      billingCfg: Object.assign({}, DEFAULT_DATA.billingCfg, src?.billingCfg || {}),
      offers: Array.isArray(src?.offers) && src.offers.length ? src.offers : DEFAULT_DATA.offers,
      updatedAt: src?.updatedAt || ''
    };
    return merged;
  }

  async function saveProData(data) {
    data.updatedAt = new Date().toISOString();
    try { localStorage.setItem(LS_KEY, JSON.stringify(data)); } catch (_) {}
    try {
      const all = JSON.parse(localStorage.getItem('goldleaf_admin_shop_modules') || '{}');
      all.__subsOffersPro = data;
      localStorage.setItem('goldleaf_admin_shop_modules', JSON.stringify(all));
      if (typeof window.platformSyncModulePrefsToCloud === 'function') {
        await window.platformSyncModulePrefsToCloud();
      }
    } catch (_) {}
  }

  // ---- 1. GST SUBSCRIPTION INVOICE (SAC 997331) ----
  window.glGenerateSubGstInvoice = function (shopName, shopGstin, planName, baseAmt, couponDiscount, cycleLabel) {
    const cfg = loadProData().billingCfg;
    const taxable = Math.max(0, Number(baseAmt || 0) - Number(couponDiscount || 0));
    const gstPct = Number(cfg.gstRate) || 18;
    const gstAmt = Number((taxable * gstPct / 100).toFixed(2));
    const cgst = Number((gstAmt / 2).toFixed(2));
    const sgst = Number((gstAmt - cgst).toFixed(2));
    const grand = Number((taxable + gstAmt).toFixed(2));
    const invNo = 'GL-SUB-' + new Date().toISOString().slice(0, 10).replace(/-/g, '') + '-' + Math.floor(100 + Math.random() * 900);
    const w = window.open('', '_blank', 'width=820,height=700');
    if (!w) return;
    w.document.write('<!doctype html><html><head><title>Tax Invoice ' + invNo + '</title><style>body{font-family:Inter,Arial,sans-serif;padding:24px;color:#1e293b}table{width:100%;border-collapse:collapse;margin-top:14px}th,td{border:1px solid #cbd5e1;padding:8px;font-size:12.5px;text-align:left}th{background:#f0fdf4;color:#0f4c32}.r{text-align:right}.head{display:flex;justify-content:space-between;border-bottom:2px solid #0f4c32;padding-bottom:10px}</style></head><body>'
      + '<div class="head"><div><h2 style="margin:0;color:#0f4c32">' + esc(cfg.supplierName) + '</h2><div style="font-size:12px">GSTIN: ' + esc(cfg.supplierGstin || 'Unregistered / Applied') + ' · State: ' + esc(cfg.supplierState) + '</div></div>'
      + '<div style="text-align:right"><b style="font-size:16px;color:#0f4c32">TAX INVOICE</b><div style="font-size:12px">Invoice #: <b>' + invNo + '</b><br>Date: ' + new Date().toLocaleDateString('en-IN') + '</div></div></div>'
      + '<div style="margin-top:12px;font-size:12.5px"><b>Billed To:</b> ' + esc(shopName || 'Valued Jewellery Showroom') + (shopGstin ? (' · GSTIN: ' + esc(shopGstin)) : '') + '</div>'
      + '<table><thead><tr><th>Description</th><th>SAC Code</th><th class="r">Amount (₹)</th></tr></thead><tbody>'
      + '<tr><td>Goldleaf ERP Subscription — <b>' + esc(planName) + '</b> (' + esc(cycleLabel || 'Annual') + ')</td><td>' + esc(cfg.sacCode || '997331') + '</td><td class="r">' + Number(baseAmt || 0).toFixed(2) + '</td></tr>'
      + (couponDiscount > 0 ? ('<tr><td>Promo / Coupon Discount</td><td>—</td><td class="r">- ' + Number(couponDiscount).toFixed(2) + '</td></tr>') : '')
      + '<tr><td colspan="2" class="r"><b>Taxable Value</b></td><td class="r"><b>₹ ' + taxable.toFixed(2) + '</b></td></tr>'
      + '<tr><td colspan="2" class="r">CGST (' + (gstPct / 2) + '%)</td><td class="r">₹ ' + cgst.toFixed(2) + '</td></tr>'
      + '<tr><td colspan="2" class="r">SGST (' + (gstPct / 2) + '%)</td><td class="r">₹ ' + sgst.toFixed(2) + '</td></tr>'
      + '<tr style="background:#ecfdf5"><td colspan="2" class="r"><b style="font-size:14px;color:#0f4c32">Grand Total Payable</b></td><td class="r"><b style="font-size:14px;color:#0f4c32">₹ ' + grand.toFixed(2) + '</b></td></tr>'
      + '</tbody></table>'
      + '<div style="margin-top:18px;font-size:11.5px;color:#64748b">Computer-generated GST Subscription Tax Invoice · Goldleaf Jewellery ERP</div>'
      + '<script>setTimeout(()=>window.print(),300);</script></body></html>');
    w.document.close();
  };

  // ---- 2. SHOP-FACING UPGRADE / RENEW MODAL WITH UPI QR & COUPON APPLY ----
  window.glOpenUpgradePlanModal = function (prefillCoupon) {
    document.getElementById('glUpgradePlanModal')?.remove();
    const data = loadProData();
    const cfg = data.billingCfg;
    const ctx = getCtx() || {};
    let cycle = 'yearly';
    let appliedCoupon = null;

    const modal = document.createElement('div');
    modal.id = 'glUpgradePlanModal';
    modal.style.cssText = 'position:fixed;inset:0;z-index:99995;background:rgba(15,23,42,0.58);display:flex;align-items:center;justify-content:center;padding:12px;overflow:auto';

    const renderBody = () => {
      const plansHtml = data.plans.map(p => {
        const rawPrice = Number(p[cycle] || p.yearly || p.monthly || 0);
        let disc = 0;
        if (appliedCoupon) {
          disc = appliedCoupon.type === 'percent' ? Math.round(rawPrice * (Number(appliedCoupon.value) / 100)) : Math.min(rawPrice, Number(appliedCoupon.value) || 0);
        }
        const net = Math.max(0, rawPrice - disc);
        const waTxt = encodeURIComponent('Hi Goldleaf Team! Shop: ' + (ctx.shop_name || 'My Showroom') + ' wants to upgrade to ' + p.name + ' (' + cycle + ', ₹' + net + (appliedCoupon ? (' with code ' + appliedCoupon.code) : '') + ').');
        const waHref = 'https://wa.me/' + String(cfg.supportWhatsapp || '').replace(/\D/g, '') + '?text=' + waTxt;
        return '<div style="border:1.5px solid ' + (p.badge === 'Best Value' ? '#0f4c32;background:#f4fbf6' : '#e2ddd2;background:#fff') + ';border-radius:12px;padding:12px;display:grid;gap:6px;align-content:space-between">'
          + '<div><div style="display:flex;justify-content:space-between;align-items:center"><b style="color:#0f4c32;font-size:14px">' + esc(p.name) + '</b><span style="font-size:10px;padding:2px 8px;border-radius:999px;background:#fef3c7;color:#92400e;font-weight:800">' + esc(p.badge || 'Plan') + '</span></div>'
          + '<div style="margin:6px 0"><span style="font-size:22px;font-weight:900;color:#0f4c32">₹' + net.toLocaleString('en-IN') + '</span>' + (disc > 0 ? (' <s style="color:#94a3b8;font-size:12px">₹' + rawPrice.toLocaleString('en-IN') + '</s>') : '') + '<small style="color:#64748b"> /' + cycle + '</small></div>'
          + '<div style="font-size:11px;color:#475569">👥 ' + p.seats + ' Screens · 🏪 ' + p.branches + ' Branch(es)</div>'
          + '<div style="font-size:11px;color:#334155;margin-top:4px;line-height:1.4">' + esc(p.features) + '</div></div>'
          + '<div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:6px">'
          + (cfg.supportWhatsapp ? ('<a href="' + waHref + '" target="_blank" style="flex:1;text-align:center;text-decoration:none;padding:6px 10px;border-radius:8px;background:#0f4c32;color:#fff;font-size:11.5px;font-weight:750">💬 Pay / Upgrade</a>') : '')
          + '<button type="button" onclick="glGenerateSubGstInvoice(\'' + esc(ctx.shop_name || 'Shop') + '\',\'' + esc(ctx.gst_number || '') + '\',\'' + esc(p.name) + '\',' + rawPrice + ',' + disc + ',\'' + cycle + '\')" style="padding:6px 9px;border-radius:8px;border:1px solid #cbd5ce;background:#fff;color:#0f4c32;font-size:11px;font-weight:700;cursor:pointer">🧾 GST Quote</button>'
          + '</div></div>';
      }).join('');

      const addonsHtml = data.addons.map(a => '<span style="font-size:11px;padding:4px 9px;border-radius:8px;border:1px solid #e2ddd2;background:#faf9f6"><b>' + esc(a.name) + '</b> · ₹' + a.price + ' ' + esc(a.unit) + '</span>').join('');
      const upiUrl = cfg.upiId ? ('upi://pay?pa=' + encodeURIComponent(cfg.upiId) + '&pn=' + encodeURIComponent(cfg.upiName || 'Goldleaf ERP') + '&cu=INR') : '';

      modal.innerHTML = '<section style="background:#fff;border-radius:14px;width:min(920px,100%);max-height:92vh;overflow:auto;padding:16px;display:grid;gap:12px;box-shadow:0 20px 50px rgba(0,0,0,.28)">'
        + '<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #e2ddd2;padding-bottom:8px"><div><h2 style="margin:0;color:#0f4c32;font-size:17px">⭐ Upgrade / Renew Goldleaf Subscription</h2><small style="color:#64748b">Grace Period: ' + cfg.graceDays + ' days · Referral Bonus: +' + cfg.referralBonusDays + ' free days · GST SAC ' + esc(cfg.sacCode) + '</small></div>'
        + '<button type="button" onclick="document.getElementById(\'glUpgradePlanModal\')?.remove()" style="padding:5px 11px;border-radius:8px;border:1px solid #cbd5ce;background:#fff;cursor:pointer;font-weight:700">✕ Close</button></div>'
        + '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">'
        + '<div style="display:flex;gap:5px;flex-wrap:wrap">' + [['monthly', 'Monthly'], ['quarterly', 'Quarterly'], ['yearly', 'Annual (Save 20%)'], ['lifetime', 'Lifetime']].map(([k, lbl]) => '<button type="button" data-cyc="' + k + '" style="padding:5px 11px;border-radius:999px;border:1px solid ' + (cycle === k ? '#0f4c32;background:#0f4c32;color:#fff' : '#cbd5ce;background:#fff;color:#475569') + ';font-size:11.5px;font-weight:750;cursor:pointer">' + lbl + '</button>').join('') + '</div>'
        + '<div style="display:flex;gap:5px;align-items:center"><input id="glUpCouponInp" type="text" value="' + esc(appliedCoupon?.code || prefillCoupon || '') + '" placeholder="Promo code (e.g. AKSHAYA20)" style="padding:5px 9px;border:1px solid #d6cfc0;border-radius:7px;font-size:11.5px;text-transform:uppercase"><button type="button" id="glUpCouponBtn" style="padding:5px 11px;border-radius:7px;background:#0f4c32;color:#fff;border:none;font-size:11.5px;font-weight:700;cursor:pointer">Apply</button></div>'
        + '</div>'
        + (appliedCoupon ? ('<div style="font-size:11.5px;color:#15803d;font-weight:750">✓ Coupon <b>' + esc(appliedCoupon.code) + '</b> applied (' + (appliedCoupon.type === 'percent' ? (appliedCoupon.value + '% OFF') : ('₹' + appliedCoupon.value + ' OFF')) + ')</div>') : '')
        + '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:9px">' + plansHtml + '</div>'
        + '<div style="display:grid;gap:5px"><b style="font-size:12px;color:#0f4c32">🧩 Optional Add-Ons</b><div style="display:flex;gap:6px;flex-wrap:wrap">' + addonsHtml + '</div></div>'
        + (cfg.upiId || cfg.paymentLink ? ('<div style="background:#f4fbf6;border:1px solid #bbf7d0;border-radius:10px;padding:10px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;font-size:12px"><div><b>💳 Instant UPI / Online Payment:</b> ' + (cfg.upiId ? ('UPI ID: <code>' + esc(cfg.upiId) + '</code>') : '') + '</div><div style="display:flex;gap:6px">' + (upiUrl ? ('<a href="' + upiUrl + '" style="padding:5px 11px;border-radius:7px;background:#0f4c32;color:#fff;text-decoration:none;font-weight:750;font-size:11.5px">Pay via UPI App</a>') : '') + (cfg.paymentLink ? ('<a href="' + esc(cfg.paymentLink) + '" target="_blank" style="padding:5px 11px;border-radius:7px;background:#d97706;color:#fff;text-decoration:none;font-weight:750;font-size:11.5px">Open Payment Link</a>') : '') + '</div></div>') : '')
        + '</section>';

      modal.querySelectorAll('[data-cyc]').forEach(b => b.onclick = () => { cycle = b.dataset.cyc; renderBody(); });
      const cBtn = modal.querySelector('#glUpCouponBtn');
      if (cBtn) cBtn.onclick = () => {
        const code = String(modal.querySelector('#glUpCouponInp')?.value || '').trim().toUpperCase();
        const found = data.coupons.find(c => c.active !== false && String(c.code || '').toUpperCase() === code);
        if (!found) { if (typeof say === 'function') say('Invalid or expired coupon code.'); return; }
        appliedCoupon = found;
        renderBody();
      };
    };

    if (prefillCoupon) {
      const f = data.coupons.find(c => c.active !== false && String(c.code || '').toUpperCase() === String(prefillCoupon).toUpperCase());
      if (f) appliedCoupon = f;
    }
    renderBody();
    document.body.appendChild(modal);
  };

  // ---- 3. SHOP-FACING SMART OFFER ANNOUNCEMENT RENDERER (Banner / Slide-In / Modal + Countdown + Analytics) ----
  function formatCountdown(endIso) {
    const ms = new Date(endIso).getTime() - Date.now();
    if (!Number.isFinite(ms) || ms <= 0) return '';
    const d = Math.floor(ms / 86400000);
    const h = Math.floor((ms % 86400000) / 3600000);
    const m = Math.floor((ms % 3600000) / 60000);
    return (d > 0 ? (d + 'd ') : '') + String(h).padStart(2, '0') + 'h ' + String(m).padStart(2, '0') + 'm';
  }

  function offerMatchesShop(off, ctx) {
    if (!off || !off.active || !ctx || ctx.is_super_admin) return false;
    const now = Date.now();
    if (off.startAt && new Date(off.startAt).getTime() > now) return false;
    if (off.endAt && new Date(off.endAt).getTime() < now) return false;
    if (off.adminOnly && ctx.role && String(ctx.role).toLowerCase() === 'staff') return false;
    if (off.audience === 'trial' && ctx.subscription_status !== 'trial') return false;
    if (off.audience === 'paid' && ctx.subscription_status !== 'active') return false;
    if (off.audience === 'expiring7') {
      const expMs = new Date(ctx.expires_at || 0).getTime() - now;
      if (!Number.isFinite(expMs) || expMs > 7 * 86400000) return false;
    }
    if (off.audience === 'estonly' && !(typeof window.glIsEstimationOnlyShop === 'function' && window.glIsEstimationOnlyShop())) return false;
    if (off.audience === 'selected') {
      const ids = Array.isArray(off.selectedShopIds) ? off.selectedShopIds : [];
      if (!ids.includes(String(ctx.shop_id || ''))) return false;
    }
    const dismissKey = 'gl_off_dis_' + off.id;
    const lastKey = 'gl_off_last_' + off.id;
    const disCnt = Number(localStorage.getItem(dismissKey) || 0);
    if (off.maxDismissals > 0 && disCnt >= off.maxDismissals) return false;
    const lastShown = Number(localStorage.getItem(lastKey) || 0);
    const waitMs = Math.max(5, Number(off.intervalMins) || 60) * 60000;
    if (lastShown && (now - lastShown) < waitMs) return false;
    return true;
  }

  function showActiveOfferIfDue() {
    try {
      const ctx = getCtx();
      if (!ctx || ctx.is_super_admin || document.getElementById('glProOfferHost')) return;
      const data = loadProData();
      const prioOrder = { critical: 0, renewal: 1, normal: 2 };
      const candidates = data.offers.filter(o => offerMatchesShop(o, ctx)).sort((a, b) => (prioOrder[a.priority] ?? 2) - (prioOrder[b.priority] ?? 2));
      if (!candidates.length) return;
      const off = candidates[0];
      localStorage.setItem('gl_off_last_' + off.id, String(Date.now()));
      off.views = (Number(off.views) || 0) + 1;
      saveProData(data);

      const themes = {
        emerald: 'background:linear-gradient(135deg,#0f4c32,#146342);color:#fff;border:1.5px solid #d4af37',
        diwali: 'background:linear-gradient(135deg,#7c2d12,#b45309);color:#fff;border:1.5px solid #fde047',
        pongal: 'background:linear-gradient(135deg,#065f46,#b45309);color:#fff;border:1.5px solid #fcd34d',
        urgent: 'background:linear-gradient(135deg,#991b1b,#dc2626);color:#fff;border:1.5px solid #fecaca'
      };
      const tCss = themes[off.theme] || themes.emerald;
      const cd = (off.showCountdown && off.endAt) ? formatCountdown(off.endAt) : '';

      const host = document.createElement('div');
      host.id = 'glProOfferHost';
      if (off.format === 'banner') {
        host.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:99990;padding:8px 14px;display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap;font-size:12px;box-shadow:0 4px 14px rgba(0,0,0,.22);' + tCss;
      } else if (off.format === 'modal') {
        host.style.cssText = 'position:fixed;inset:0;z-index:99990;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center;padding:14px';
      } else {
        host.style.cssText = 'position:fixed;bottom:18px;right:18px;z-index:99990;width:min(360px,calc(100vw - 28px));border-radius:14px;padding:14px;box-shadow:0 12px 32px rgba(0,0,0,.28);' + tCss;
      }

      const cardInner = (off.imageDataUrl ? ('<img src="' + off.imageDataUrl + '" alt="Offer" style="width:100%;max-height:140px;object-fit:cover;border-radius:9px;margin-bottom:8px">') : '')
        + '<div style="display:flex;justify-content:space-between;align-items:start;gap:8px"><b style="font-size:14px">' + esc(off.title) + '</b><button type="button" id="glOffCloseBtn" style="background:rgba(255,255,255,.18);color:#fff;border:none;border-radius:6px;padding:2px 7px;cursor:pointer;font-weight:800">✕</button></div>'
        + (off.subtitle ? ('<div style="font-size:12px;opacity:.92;margin-top:4px">' + esc(off.subtitle) + '</div>') : '')
        + (cd ? ('<div style="font-size:11px;margin-top:6px;font-weight:800;color:#fde047">⏳ Ends in ' + cd + '</div>') : '')
        + '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-top:9px">'
        + (off.couponCode ? ('<button type="button" id="glOffCopyCpn" style="padding:4px 9px;border-radius:7px;border:1px dashed #fde047;background:rgba(0,0,0,.22);color:#fde047;font-size:11px;font-weight:800;cursor:pointer">🎟️ ' + esc(off.couponCode) + ' (Copy)</button>') : '')
        + '<button type="button" id="glOffCtaBtn" style="padding:5px 12px;border-radius:8px;border:none;background:#fde047;color:#0f172a;font-size:11.5px;font-weight:800;cursor:pointer">' + esc(off.ctaLabel || 'Claim Offer') + '</button>'
        + '</div>';

      host.innerHTML = off.format === 'modal'
        ? ('<div style="width:min(420px,100%);border-radius:14px;padding:16px;' + tCss + '">' + cardInner + '</div>')
        : (off.format === 'banner'
          ? ('<b>' + esc(off.title) + '</b><span>' + esc(off.subtitle || '') + '</span>' + (cd ? ('<span style="color:#fde047;font-weight:800">⏳ ' + cd + '</span>') : '') + (off.couponCode ? ('<button type="button" id="glOffCopyCpn" style="padding:2px 8px;border-radius:6px;border:1px dashed #fde047;background:rgba(0,0,0,.2);color:#fde047;font-size:11px;font-weight:800;cursor:pointer">' + esc(off.couponCode) + '</button>') : '') + '<button type="button" id="glOffCtaBtn" style="padding:4px 11px;border-radius:7px;border:none;background:#fde047;color:#0f172a;font-size:11px;font-weight:800;cursor:pointer">' + esc(off.ctaLabel || 'View Offer') + '</button><button type="button" id="glOffCloseBtn" style="background:rgba(255,255,255,.18);color:#fff;border:none;border-radius:6px;padding:2px 7px;cursor:pointer">✕</button>')
          : cardInner);

      document.body.appendChild(host);
      host.querySelector('#glOffCloseBtn').onclick = () => {
        localStorage.setItem('gl_off_dis_' + off.id, String((Number(localStorage.getItem('gl_off_dis_' + off.id) || 0)) + 1));
        off.dismissals = (Number(off.dismissals) || 0) + 1;
        saveProData(data);
        host.remove();
      };
      const cpnBtn = host.querySelector('#glOffCopyCpn');
      if (cpnBtn) cpnBtn.onclick = () => { navigator.clipboard?.writeText(off.couponCode); if (typeof say === 'function') say('Copied coupon: ' + off.couponCode); };
      host.querySelector('#glOffCtaBtn').onclick = () => {
        off.clicks = (Number(off.clicks) || 0) + 1;
        saveProData(data);
        host.remove();
        if (off.ctaAction === 'link' && off.ctaUrl) window.open(off.ctaUrl, '_blank', 'noopener');
        else if (off.ctaAction === 'whatsapp') {
          const wa = String(data.billingCfg.supportWhatsapp || '').replace(/\D/g, '');
          window.open('https://wa.me/' + wa + '?text=' + encodeURIComponent('Hi Goldleaf! Claiming offer: ' + off.title + (off.couponCode ? (' (' + off.couponCode + ')') : '')), '_blank', 'noopener');
        } else window.glOpenUpgradePlanModal(off.couponCode || '');
      };
    } catch (_) {}
  }

  // ---- 4. SUPER ADMIN PRO MANAGER (PLANS, ADD-ONS, COUPONS, GRACE/GST & OFFER PRO) ----
  window.glSaSavePlansPro = async function (e) {
    e.preventDefault();
    const f = new FormData(e.target);
    const data = loadProData();
    data.billingCfg = Object.assign(data.billingCfg, {
      graceDays: Math.max(0, Number(f.get('graceDays')) || 0),
      softReadOnlyLock: f.has('softReadOnlyLock'),
      reminderDays: String(f.get('reminderDays') || '7,3,1').trim(),
      referralBonusDays: Math.max(0, Number(f.get('referralBonusDays')) || 0),
      upiId: String(f.get('upiId') || '').trim(),
      upiName: String(f.get('upiName') || 'Goldleaf ERP').trim(),
      paymentLink: String(f.get('paymentLink') || '').trim(),
      supportWhatsapp: String(f.get('supportWhatsapp') || '').trim(),
      supplierName: String(f.get('supplierName') || 'Goldleaf ERP').trim(),
      supplierGstin: String(f.get('supplierGstin') || '').trim().toUpperCase(),
      sacCode: String(f.get('sacCode') || '997331').trim(),
      gstRate: Number(f.get('gstRate')) || 18
    });
    await saveProData(data);
    if (typeof say === 'function') say('✓ Subscription Billing, Grace Period, UPI & GST Settings saved to Cloud!');
  };

  window.glSaAddCouponPro = async function (e) {
    e.preventDefault();
    const f = new FormData(e.target);
    const code = String(f.get('code') || '').trim().toUpperCase();
    if (!code) return;
    const data = loadProData();
    data.coupons = data.coupons.filter(c => c.code !== code);
    data.coupons.unshift({
      id: 'cpn-' + Date.now(), code,
      type: f.get('type') === 'flat' ? 'flat' : 'percent',
      value: Number(f.get('value')) || 10,
      maxUses: Number(f.get('maxUses')) || 100,
      used: 0, expiresAt: String(f.get('expiresAt') || ''), active: true
    });
    await saveProData(data);
    if (typeof say === 'function') say('✓ Promo Coupon ' + code + ' saved!');
    if (typeof render === 'function') render();
  };

  window.glSaDeleteCouponPro = async function (code) {
    const data = loadProData();
    data.coupons = data.coupons.filter(c => c.code !== code);
    await saveProData(data);
    if (typeof render === 'function') render();
  };

  window.glSaEditOfferIdx = 0;

  window.glSaSavePlanRow = async function (e) {
    e.preventDefault();
    const f = new FormData(e.target);
    const data = loadProData();
    const id = String(f.get('id') || '').trim() || ('plan-' + Date.now());
    const row = {
      id,
      name: String(f.get('name') || 'Custom Plan').trim(),
      badge: String(f.get('badge') || 'Plan').trim(),
      monthly: Math.max(0, Number(f.get('monthly')) || 0),
      quarterly: Math.max(0, Number(f.get('quarterly')) || 0),
      yearly: Math.max(0, Number(f.get('yearly')) || 0),
      lifetime: Math.max(0, Number(f.get('lifetime')) || 0),
      seats: Math.max(1, Number(f.get('seats')) || 2),
      branches: Math.max(1, Number(f.get('branches')) || 1),
      features: String(f.get('features') || '').trim()
    };
    const idx = data.plans.findIndex(p => p.id === id);
    if (idx >= 0) data.plans[idx] = row; else data.plans.push(row);
    await saveProData(data);
    if (typeof say === 'function') say('✓ Saved plan: ' + row.name);
    if (typeof render === 'function') render();
  };

  window.glSaDeletePlan = async function (id) {
    const data = loadProData();
    if (data.plans.length <= 1) return typeof say === 'function' && say('Keep at least 1 plan.');
    data.plans = data.plans.filter(p => p.id !== id);
    await saveProData(data);
    if (typeof render === 'function') render();
  };

  window.glSaAddAddon = async function (e) {
    e.preventDefault();
    const f = new FormData(e.target);
    const name = String(f.get('name') || '').trim(); if (!name) return;
    const data = loadProData();
    const type = f.get('type') === 'one-time' ? 'one-time' : 'recurring';
    data.addons.push({ id: 'add-' + Date.now(), name, type, price: Math.max(0, Number(f.get('price')) || 0), unit: type === 'one-time' ? 'one-time' : '/month' });
    await saveProData(data);
    if (typeof say === 'function') say('✓ Added add-on: ' + name);
    if (typeof render === 'function') render();
  };

  window.glSaDeleteAddon = async function (id) {
    const data = loadProData();
    data.addons = data.addons.filter(a => a.id !== id);
    await saveProData(data);
    if (typeof render === 'function') render();
  };

  window.glSaNewOfferPro = async function () {
    const data = loadProData();
    data.offers.push(Object.assign({}, DEFAULT_DATA.offers[0], { id: 'off-' + Date.now(), active: false, title: 'New Offer Campaign #' + (data.offers.length + 1), views: 0, clicks: 0, dismissals: 0, selectedShopIds: [] }));
    window.glSaEditOfferIdx = data.offers.length - 1;
    window._glSaOfferProImg = undefined;
    await saveProData(data);
    if (typeof render === 'function') render();
  };

  window.glSaSelectOfferIdx = function (idx) {
    window.glSaEditOfferIdx = Math.max(0, Number(idx) || 0);
    window._glSaOfferProImg = undefined;
    if (typeof render === 'function') render();
  };

  window.glSaToggleOfferActive = async function (idx, checked) {
    const data = loadProData();
    if (!data.offers[idx]) return;
    data.offers[idx].active = !!checked;
    await saveProData(data);
    if (typeof say === 'function') say('Offer ' + (checked ? 'activated!' : 'paused.'));
    if (typeof render === 'function') render();
  };

  window.glSaDeleteOfferIdx = async function (idx) {
    const data = loadProData();
    if (data.offers.length <= 1) return typeof say === 'function' && say('Keep at least 1 offer slot.');
    data.offers.splice(idx, 1);
    window.glSaEditOfferIdx = 0;
    await saveProData(data);
    if (typeof render === 'function') render();
  };

  window.glSaSaveOfferPro = async function (e) {
    e.preventDefault();
    const f = new FormData(e.target);
    const data = loadProData();
    const idx = Math.min(Math.max(0, Number(window.glSaEditOfferIdx) || 0), Math.max(0, data.offers.length - 1));
    const cur = data.offers[idx] || DEFAULT_DATA.offers[0];
    const selectedShopIds = f.getAll('selectedShopIds').map(x => String(x));
    data.offers[idx] = Object.assign({}, cur, {
      active: f.has('active'),
      title: String(f.get('title') || '').trim(),
      subtitle: String(f.get('subtitle') || '').trim(),
      format: String(f.get('format') || 'slide'),
      theme: String(f.get('theme') || 'emerald'),
      audience: String(f.get('audience') || 'all'),
      selectedShopIds,
      adminOnly: f.has('adminOnly'),
      priority: String(f.get('priority') || 'normal'),
      couponCode: String(f.get('couponCode') || '').trim().toUpperCase(),
      ctaLabel: String(f.get('ctaLabel') || 'Upgrade Now').trim(),
      ctaAction: String(f.get('ctaAction') || 'upgrade'),
      ctaUrl: String(f.get('ctaUrl') || '').trim(),
      startAt: String(f.get('startAt') || ''),
      endAt: String(f.get('endAt') || ''),
      showCountdown: f.has('showCountdown'),
      intervalMins: Math.max(5, Number(f.get('intervalMins')) || 60),
      maxDismissals: Math.max(0, Number(f.get('maxDismissals')) || 3),
      imageDataUrl: window._glSaOfferProImg !== undefined ? window._glSaOfferProImg : (cur.imageDataUrl || '')
    });
    await saveProData(data);
    if (typeof say === 'function') say('✓ Offer #' + (idx + 1) + ' saved & synced across all shops!');
    if (typeof render === 'function') render();
  };

  window.glSaUploadOfferProImg = function (inp) {
    const file = inp?.files?.[0]; if (!file) return;
    const r = new FileReader();
    r.onload = () => { window._glSaOfferProImg = String(r.result || ''); if (typeof say === 'function') say('Banner image attached—click Save Offer Pro.'); };
    r.readAsDataURL(file);
  };

  window.glSaProTab = 'offers';
  window.glSaSetProTab = function (t) {
    window.glSaProTab = t;
    const host = document.getElementById('glSaSubsOffersProWrap');
    if (host) {
      const tmp = document.createElement('div');
      tmp.innerHTML = window.glRenderSaSubsOffersProPanel();
      host.replaceWith(tmp.firstElementChild);
    }
  };

  window.glRenderSaSubsOffersProPanel = function () {
    const data = loadProData();
    const cfg = data.billingCfg;
    const tab = window.glSaProTab || 'offers';
    const editIdx = Math.min(Math.max(0, Number(window.glSaEditOfferIdx) || 0), Math.max(0, data.offers.length - 1));
    const off = data.offers[editIdx] || DEFAULT_DATA.offers[0];
    const ctr = off.views > 0 ? ((off.clicks / off.views) * 100).toFixed(1) : '0.0';
    const shopsList = (typeof goldleafAdminShops !== 'undefined' && Array.isArray(goldleafAdminShops)) ? goldleafAdminShops : [];
    const selShopSet = new Set(Array.isArray(off.selectedShopIds) ? off.selectedShopIds : []);
    const liveOffersCount = data.offers.filter(o => o.active).length;
    const totViews = data.offers.reduce((s, o) => s + (Number(o.views) || 0), 0);
    const totClicks = data.offers.reduce((s, o) => s + (Number(o.clicks) || 0), 0);

    const tabBtn = (id, lbl) => '<button type="button" onclick="glSaSetProTab(\'' + id + '\')" style="padding:6px 13px;border-radius:999px;border:1px solid ' + (tab === id ? '#0f4c32;background:linear-gradient(135deg,#0f4c32,#146342);color:#fff;box-shadow:0 2px 6px rgba(15,76,50,.2)' : '#d6cfc0;background:#fff;color:#475569') + ';font-size:11.5px;font-weight:750;cursor:pointer">' + lbl + '</button>';

    const plansEditorHtml = '<div style="display:grid;gap:8px">'
      + '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px"><b style="font-size:13px;color:#0f4c32">Subscription Tiers (' + data.plans.length + ')</b>'
      + '<button type="button" class="primary" onclick="glOpenUpgradePlanModal()" style="padding:5px 12px;font-size:11.5px">👁️ Preview Shop Upgrade Modal</button></div>'
      + '<div style="display:grid;gap:6px">'
      + data.plans.map(p => '<form onsubmit="glSaSavePlanRow(event)" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(95px,1fr));gap:5px;align-items:end;padding:8px;border:1px solid #e4ddd0;border-radius:9px;background:#faf9f5;font-size:10.5px">'
          + '<input type="hidden" name="id" value="' + esc(p.id) + '">'
          + '<label style="display:grid;gap:2px;font-weight:700">Plan Name<input name="name" value="' + esc(p.name) + '" required></label>'
          + '<label style="display:grid;gap:2px;font-weight:700">Badge<input name="badge" value="' + esc(p.badge) + '"></label>'
          + '<label style="display:grid;gap:2px;font-weight:700">Monthly ₹<input name="monthly" type="number" value="' + p.monthly + '"></label>'
          + '<label style="display:grid;gap:2px;font-weight:700">Quarterly ₹<input name="quarterly" type="number" value="' + p.quarterly + '"></label>'
          + '<label style="display:grid;gap:2px;font-weight:700">Annual ₹<input name="yearly" type="number" value="' + p.yearly + '"></label>'
          + '<label style="display:grid;gap:2px;font-weight:700">Lifetime ₹<input name="lifetime" type="number" value="' + p.lifetime + '"></label>'
          + '<label style="display:grid;gap:2px;font-weight:700">Screens / Br<div style="display:flex;gap:3px"><input name="seats" type="number" value="' + p.seats + '" style="width:50%"><input name="branches" type="number" value="' + p.branches + '" style="width:50%"></div></label>'
          + '<label style="display:grid;gap:2px;font-weight:700;grid-column:1/-1">Features<input name="features" value="' + esc(p.features) + '"></label>'
          + '<div style="grid-column:1/-1;display:flex;gap:5px;justify-content:flex-end"><button class="primary" style="padding:4px 11px;font-size:11px">💾 Save Plan</button><button type="button" onclick="glSaDeletePlan(\'' + esc(p.id) + '\')" style="padding:4px 9px;font-size:11px;color:#b91c1c;border:1px solid #fca5a5;background:#fff;border-radius:7px;cursor:pointer">Delete</button></div>'
          + '</form>').join('')
      + '</div>'
      + '<form onsubmit="glSaSavePlanRow(event)" style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;padding:8px;border:1px dashed #0f4c32;border-radius:9px;background:#f4fbf6">'
      + '<input name="name" required placeholder="＋ New Plan Name" style="width:155px">'
      + '<input name="monthly" type="number" placeholder="Monthly ₹" style="width:95px">'
      + '<input name="yearly" type="number" placeholder="Annual ₹" style="width:95px">'
      + '<input name="seats" type="number" value="3" placeholder="Seats" style="width:70px">'
      + '<input name="features" placeholder="Included features..." style="flex:1;min-width:170px">'
      + '<button class="primary" style="padding:6px 12px;font-size:11px">＋ Add Plan</button></form>'
      + '<div style="border-top:1px solid #e2ddd2;padding-top:9px;display:grid;gap:7px"><b style="font-size:12.5px;color:#0f4c32">🧩 Modular Add-Ons (' + data.addons.length + ')</b>'
      + '<div style="display:flex;gap:6px;flex-wrap:wrap">'
      + data.addons.map(a => '<span style="display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;border:1px solid #cbd5ce;background:#f4fbf6;font-size:11px"><b>' + esc(a.name) + '</b> · ₹' + a.price + ' ' + esc(a.unit) + '<button type="button" onclick="glSaDeleteAddon(\'' + esc(a.id) + '\')" style="border:none;background:none;color:#b91c1c;cursor:pointer;font-weight:800">✕</button></span>').join('')
      + '</div>'
      + '<form onsubmit="glSaAddAddon(event)" style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">'
      + '<input name="name" required placeholder="Add-On Name (e.g. RFID Module)" style="width:200px">'
      + '<select name="type" style="width:110px"><option value="recurring">Monthly</option><option value="one-time">One-Time</option></select>'
      + '<input name="price" type="number" required placeholder="Price ₹" style="width:95px">'
      + '<button class="primary" style="padding:5px 12px;font-size:11px">＋ Add Add-On</button></form></div></div>';

    const couponsBillingHtml = '<div style="display:grid;gap:12px">'
      + '<div style="display:grid;gap:7px"><b style="font-size:13px;color:#0f4c32">🎟️ Promo &amp; Discount Coupons (' + data.coupons.length + ')</b>'
      + '<form onsubmit="glSaAddCouponPro(event)" style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">'
      + '<input name="code" required placeholder="CODE (e.g. PONGAL25)" style="width:150px;text-transform:uppercase">'
      + '<select name="type" style="width:110px"><option value="percent">% Off</option><option value="flat">Flat ₹ Off</option></select>'
      + '<input name="value" type="number" required placeholder="Value" style="width:90px">'
      + '<input name="expiresAt" type="date" style="width:145px">'
      + '<button class="primary" style="padding:6px 13px">＋ Add Coupon</button></form>'
      + '<div style="display:flex;gap:6px;flex-wrap:wrap">'
      + data.coupons.map(c => '<span style="display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;border:1px solid #d4af37;background:#fffdf2;font-size:11.5px"><b>' + esc(c.code) + '</b> (' + (c.type === 'percent' ? (c.value + '% OFF') : ('₹' + c.value + ' OFF')) + ')' + (c.expiresAt ? (' · Exp ' + esc(c.expiresAt)) : '') + '<button type="button" onclick="glSaDeleteCouponPro(\'' + esc(c.code) + '\')" style="border:none;background:none;color:#b91c1c;cursor:pointer;font-weight:800">✕</button></span>').join('')
      + '</div></div>'
      + '<div style="border-top:1px solid #e2ddd2;padding-top:10px;display:grid;gap:8px"><b style="font-size:13px;color:#0f4c32">⚙️ Grace Period, UPI Auto-Pay &amp; GST Tax Invoice (SAC 997331)</b>'
      + '<form onsubmit="glSaSavePlansPro(event)" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:8px">'
      + '<label style="display:grid;gap:2px;font-size:11px;font-weight:700">Grace Period (Days)<input name="graceDays" type="number" min="0" max="30" value="' + cfg.graceDays + '"></label>'
      + '<label style="display:grid;gap:2px;font-size:11px;font-weight:700">Reminder Days Before Expiry<input name="reminderDays" value="' + esc(cfg.reminderDays) + '" placeholder="7,3,1"></label>'
      + '<label style="display:grid;gap:2px;font-size:11px;font-weight:700">Referral Bonus (Free Days)<input name="referralBonusDays" type="number" min="0" value="' + cfg.referralBonusDays + '"></label>'
      + '<label style="display:grid;gap:2px;font-size:11px;font-weight:700">UPI ID (Auto Pay)<input name="upiId" value="' + esc(cfg.upiId) + '" placeholder="goldleaf@okicici"></label>'
      + '<label style="display:grid;gap:2px;font-size:11px;font-weight:700">Payment Link (Razorpay/UPI)<input name="paymentLink" type="url" value="' + esc(cfg.paymentLink) + '" placeholder="https://rzp.io/l/..."></label>'
      + '<label style="display:grid;gap:2px;font-size:11px;font-weight:700">Support WhatsApp (91...)<input name="supportWhatsapp" value="' + esc(cfg.supportWhatsapp) + '" placeholder="919876543210"></label>'
      + '<label style="display:grid;gap:2px;font-size:11px;font-weight:700">Company Name<input name="supplierName" value="' + esc(cfg.supplierName) + '"></label>'
      + '<label style="display:grid;gap:2px;font-size:11px;font-weight:700">Company GSTIN<input name="supplierGstin" value="' + esc(cfg.supplierGstin) + '" placeholder="33AAAAA0000A1Z5"></label>'
      + '<label style="display:grid;gap:2px;font-size:11px;font-weight:700">SAC Code / GST %<div style="display:flex;gap:4px"><input name="sacCode" value="' + esc(cfg.sacCode) + '" style="width:55%"><input name="gstRate" type="number" value="' + cfg.gstRate + '" style="width:45%"></div></label>'
      + '<label style="display:flex;align-items:center;gap:6px;font-size:11.5px;font-weight:700;grid-column:1/-1"><input type="checkbox" name="softReadOnlyLock" ' + (cfg.softReadOnlyLock ? 'checked' : '') + '> Enable Read-Only Soft Lock after Grace Period</label>'
      + '<div style="grid-column:1/-1"><button class="primary" style="padding:6px 14px">💾 Save Billing &amp; GST Settings</button></div>'
      + '</form></div></div>';

    const multiOffersBar = '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;padding:8px 10px;background:#f8faf9;border:1px solid #d7e6dc;border-radius:9px">'
      + '<b style="font-size:11.5px;color:#0f4c32">📋 Campaigns (' + data.offers.length + '):</b>'
      + data.offers.map((o, i) => '<span style="display:inline-flex;align-items:center;gap:4px;padding:3px 9px;border-radius:999px;border:1.5px solid ' + (i === editIdx ? '#0f4c32;background:#0f4c32;color:#fff' : '#cbd5ce;background:#fff;color:#334155') + ';font-size:11px">'
          + '<input type="checkbox" ' + (o.active ? 'checked' : '') + ' onchange="glSaToggleOfferActive(' + i + ',this.checked)" title="Toggle Live ON/OFF">'
          + '<button type="button" onclick="glSaSelectOfferIdx(' + i + ')" style="border:none;background:none;color:inherit;font-weight:750;cursor:pointer;padding:0">' + esc(o.title || ('Offer #' + (i + 1))) + '</button>'
          + (data.offers.length > 1 ? ('<button type="button" onclick="glSaDeleteOfferIdx(' + i + ')" style="border:none;background:none;color:' + (i === editIdx ? '#fecaca' : '#b91c1c') + ';cursor:pointer;font-weight:800;padding:0 2px">✕</button>') : '')
          + '</span>').join('')
      + '<button type="button" onclick="glSaNewOfferPro()" style="padding:3px 10px;border-radius:999px;border:1px dashed #0f4c32;background:#ecfdf5;color:#0f4c32;font-size:11px;font-weight:750;cursor:pointer">＋ New Offer</button></div>';

    const shopPickerHtml = '<div id="glSaOfferShopPicker" style="grid-column:1/-1;display:' + (off.audience === 'selected' ? 'grid' : 'none') + ';gap:5px;padding:8px 10px;border:1px solid #d4af37;background:#fffdf6;border-radius:8px">'
      + '<b style="font-size:11.5px;color:#92400e">🎯 Pick Specific Shops (' + shopsList.length + ' loaded)</b>'
      + '<div style="display:flex;gap:7px;flex-wrap:wrap;max-height:110px;overflow:auto">'
      + (shopsList.length
          ? shopsList.map(s => '<label style="display:inline-flex;align-items:center;gap:4px;font-size:11px;background:#fff;padding:3px 8px;border-radius:6px;border:1px solid #e2ddd2;cursor:pointer"><input type="checkbox" name="selectedShopIds" value="' + esc(s.id) + '" ' + (selShopSet.has(String(s.id)) ? 'checked' : '') + '>' + esc(s.shop_name || s.email) + '</label>').join('')
          : '<small style="color:#64748b">Open Shops &amp; Access once to load shop list.</small>')
      + '</div></div>';

    const offersTabHtml = '<div style="display:grid;gap:10px">'
      + '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px">' + multiOffersBar
      + '<span style="font-size:11px;background:#ecfdf5;color:#0f4c32;padding:4px 10px;border-radius:999px;font-weight:750">📊 Views: ' + (off.views || 0) + ' · Clicks: ' + (off.clicks || 0) + ' (' + ctr + '% CTR) · Dismissed: ' + (off.dismissals || 0) + '</span></div>'
      + '<form onsubmit="glSaSaveOfferPro(event)" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:8px">'
      + '<label style="display:flex;align-items:center;gap:6px;font-size:12px;font-weight:800;color:#0f4c32;grid-column:1/-1"><input type="checkbox" name="active" ' + (off.active ? 'checked' : '') + '> Publish This Offer Live</label>'
      + '<label style="display:grid;gap:2px;font-size:11px;font-weight:700;grid-column:span 2">Headline<input name="title" required value="' + esc(off.title) + '"></label>'
      + '<label style="display:grid;gap:2px;font-size:11px;font-weight:700">Display Format<select name="format">' + [['slide', 'Bottom-Right Slide-In'], ['banner', 'Top Sticky Banner'], ['modal', 'Center Modal Popup']].map(([k, l]) => '<option value="' + k + '" ' + (off.format === k ? 'selected' : '') + '>' + l + '</option>').join('') + '</select></label>'
      + '<label style="display:grid;gap:2px;font-size:11px;font-weight:700">Theme<select name="theme">' + [['emerald', 'Emerald & Gold'], ['diwali', 'Diwali Gold'], ['pongal', 'Pongal Harvest'], ['urgent', 'Urgent Red Alert']].map(([k, l]) => '<option value="' + k + '" ' + (off.theme === k ? 'selected' : '') + '>' + l + '</option>').join('') + '</select></label>'
      + '<label style="display:grid;gap:2px;font-size:11px;font-weight:700;grid-column:1/-1">Offer Message<input name="subtitle" value="' + esc(off.subtitle) + '"></label>'
      + '<label style="display:grid;gap:2px;font-size:11px;font-weight:700">Target Audience<select name="audience" onchange="document.getElementById(\'glSaOfferShopPicker\').style.display=this.value===\'selected\'?\'grid\':\'none\'">' + [['all', 'All Shops'], ['selected', '🎯 Specific Selected Shops'], ['trial', 'Trial Shops Only'], ['expiring7', 'Expiring in 7 Days'], ['estonly', 'Estimation-Only Shops'], ['paid', 'Paid Active Shops']].map(([k, l]) => '<option value="' + k + '" ' + (off.audience === k ? 'selected' : '') + '>' + l + '</option>').join('') + '</select></label>'
      + shopPickerHtml
      + '<label style="display:grid;gap:2px;font-size:11px;font-weight:700">Priority<select name="priority">' + [['critical', 'Critical Alert'], ['renewal', 'Renewal Reminder'], ['normal', 'Festival / Promo']].map(([k, l]) => '<option value="' + k + '" ' + (off.priority === k ? 'selected' : '') + '>' + l + '</option>').join('') + '</select></label>'
      + '<label style="display:grid;gap:2px;font-size:11px;font-weight:700">Coupon Pill<input name="couponCode" value="' + esc(off.couponCode) + '" placeholder="AKSHAYA20" style="text-transform:uppercase"></label>'
      + '<label style="display:grid;gap:2px;font-size:11px;font-weight:700">CTA Button &amp; Action<div style="display:flex;gap:4px"><input name="ctaLabel" value="' + esc(off.ctaLabel) + '" style="width:52%"><select name="ctaAction" style="width:48%">' + [['upgrade', 'Upgrade Modal'], ['whatsapp', 'WhatsApp'], ['link', 'Custom URL']].map(([k, l]) => '<option value="' + k + '" ' + (off.ctaAction === k ? 'selected' : '') + '>' + l + '</option>').join('') + '</select></div></label>'
      + '<label style="display:grid;gap:2px;font-size:11px;font-weight:700">Start Date &amp; Time<input name="startAt" type="datetime-local" value="' + esc(off.startAt) + '"></label>'
      + '<label style="display:grid;gap:2px;font-size:11px;font-weight:700">Auto-Expire Date &amp; Time<input name="endAt" type="datetime-local" value="' + esc(off.endAt) + '"></label>'
      + '<label style="display:grid;gap:2px;font-size:11px;font-weight:700">Repeat Interval (Mins)<input name="intervalMins" type="number" min="5" value="' + (off.intervalMins || 60) + '"></label>'
      + '<label style="display:grid;gap:2px;font-size:11px;font-weight:700">Max Dismissals (0=Always)<input name="maxDismissals" type="number" min="0" value="' + (off.maxDismissals ?? 3) + '"></label>'
      + '<label style="display:grid;gap:2px;font-size:11px;font-weight:700">Banner Image<input type="file" accept="image/*" onchange="glSaUploadOfferProImg(this)"></label>'
      + '<label style="display:grid;gap:2px;font-size:11px;font-weight:700">Custom URL (if Link)<input name="ctaUrl" type="url" value="' + esc(off.ctaUrl) + '" placeholder="https://..."></label>'
      + '<div style="grid-column:1/-1;display:flex;gap:14px;flex-wrap:wrap;font-size:11.5px;font-weight:700">'
      + '<label style="display:inline-flex;align-items:center;gap:5px"><input type="checkbox" name="adminOnly" ' + (off.adminOnly ? 'checked' : '') + '> Show Only to Shop Admin</label>'
      + '<label style="display:inline-flex;align-items:center;gap:5px"><input type="checkbox" name="showCountdown" ' + (off.showCountdown ? 'checked' : '') + '> Live Countdown Timer</label>'
      + '</div>'
      + '<div style="grid-column:1/-1"><button class="primary" style="padding:6px 14px">📢 Save &amp; Publish Offer</button></div>'
      + '</form></div>';

    return '<section id="glSaSubsOffersProWrap" class="panel" style="margin-top:12px;padding:14px;display:grid;gap:12px">'
      + '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;padding-bottom:8px;border-bottom:1px solid #e4ddd0">'
      + '<div><h2 style="margin:0;color:#0f4c32;font-size:16px">💎 Subscription Plans &amp; Offer Announcements Pro</h2>'
      + '<small style="color:#64748b">' + data.plans.length + ' Plans · ' + data.addons.length + ' Add-Ons · ' + data.coupons.length + ' Coupons · ' + liveOffersCount + '/' + data.offers.length + ' Live Offers · ' + totViews + ' Views / ' + totClicks + ' Clicks</small></div>'
      + '<div style="display:flex;gap:5px;flex-wrap:wrap">'
      + tabBtn('offers', '📢 Offer Announcements')
      + tabBtn('plans', '💳 Plans & Add-Ons')
      + tabBtn('billing', '🎟️ Coupons, Grace & GST')
      + '</div></div>'
      + (tab === 'plans' ? plansEditorHtml : (tab === 'billing' ? couponsBillingHtml : offersTabHtml))
      + '</section>';
  };

  const SA_PRO_PAGE = 'Offers & Plans Pro';

  function getCurPage() { return (typeof page !== 'undefined') ? page : window.page; }
  function setCurPage(p) { try { if (typeof page !== 'undefined') page = p; } catch (_) {} window.page = p; }

  function ensureSaProNavButton() {
    try {
      const ctx = getCtx();
      const nav = document.getElementById('nav');
      const existing = document.getElementById('glNavSaOffersPlansBtn');
      if (!ctx?.is_super_admin) {
        if (existing) existing.remove();
        return;
      }
      if (!nav) return;
      if (existing) {
        existing.hidden = false;
        existing.style.removeProperty('display');
        existing.classList.toggle('active', getCurPage() === SA_PRO_PAGE);
        return;
      }
      const btn = document.createElement('button');
      btn.id = 'glNavSaOffersPlansBtn';
      btn.type = 'button';
      btn.dataset.saNav = '1';
      btn.dataset.glEntOk = '1';
      btn.className = (getCurPage() === SA_PRO_PAGE ? 'active' : '');
      btn.setAttribute('aria-label', SA_PRO_PAGE);
      btn.title = 'Subscription Plans & Offer Announcements Pro';
      btn.innerHTML = '<span class="nav-icon" style="font-size:15px;line-height:1">📢</span><span class="erp-nav-label">Offers &amp; Plans Pro</span>';
      btn.onclick = (e) => {
        try { e && e.stopPropagation && e.stopPropagation(); document.body.classList.remove('erp-mobile-nav-open'); } catch (_) {}
        setCurPage(SA_PRO_PAGE);
        if (typeof render === 'function') render();
      };
      const more = nav.querySelector(':scope>.more-button');
      if (more) nav.insertBefore(btn, more); else nav.appendChild(btn);
    } catch (_) {}
  }

  function renderSaProPageIfActive() {
    try {
      const ctx = getCtx();
      if (!ctx?.is_super_admin) return;
      ensureSaProNavButton();
      if (getCurPage() !== SA_PRO_PAGE) return;
      const appEl = document.getElementById('app');
      if (appEl) appEl.innerHTML = window.glRenderSaSubsOffersProPanel();
      document.querySelectorAll('#nav button.active').forEach(b => b.classList.remove('active'));
      const b = document.getElementById('glNavSaOffersPlansBtn');
      if (b) b.classList.add('active');
    } catch (_) {}
  }

  const hookRender = () => {
    if (typeof window.render !== 'function' || window.__glSubsOffersHooked) return;
    window.__glSubsOffersHooked = true;
    const orig = window.render;
    window.render = function () {
      const out = orig.apply(this, arguments);
      setTimeout(renderSaProPageIfActive, 30);
      return out;
    };
  };

  hookRender();
  window.addEventListener('DOMContentLoaded', () => { hookRender(); setTimeout(renderSaProPageIfActive, 400); setTimeout(showActiveOfferIfDue, 4000); });
  setTimeout(() => { hookRender(); renderSaProPageIfActive(); showActiveOfferIfDue(); }, 1200);
  setInterval(ensureSaProNavButton, 2500);
  setInterval(showActiveOfferIfDue, 60000);
})();
