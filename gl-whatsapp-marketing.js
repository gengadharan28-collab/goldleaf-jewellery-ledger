/* ============================================================================
   GOLDLEAF ERP — WHATSAPP MARKETING PRO SUITE (v2.39.32 / v2743)
   Auto Sender · Set-Time Scheduler · Smart Segments · Rate Card Banner ·
   Birthday/Anniversary · Bulk CSV/Paste Numbers · DND Opt-Out · Rate Book Hook
   ============================================================================ */
(function () {
  if (window.__glWaMarketingLoaded) return;
  window.__glWaMarketingLoaded = true;

  const PAGE_NAME = 'WhatsApp Marketing';
  let waState = {
    audience: 'all',
    search: '',
    selectedIds: new Set(),
    manualSelection: false,
    extraNumbersText: '',
    bannerDataUrl: '',
    bannerName: '',
    title: '',
    message: '',
    delaySec: 10,
    scheduleMode: 'once',
    scheduleAt: '',
    dailyTime: '10:00',
    running: false,
    paused: false,
    queue: [],
    queueIdx: 0,
    timerId: null
  };

  function escHtml(s) {
    return String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  function getDndSet() {
    const out = new Set();
    try {
      const local = JSON.parse(localStorage.getItem('gl_wa_dnd_list') || '[]');
      if (Array.isArray(local)) local.forEach(x => out.add(String(x)));
    } catch (_) {}
    if (typeof db !== 'undefined' && Array.isArray(db.retailDocuments)) {
      const doc = db.retailDocuments.find(d => d && d.kind === 'wa-dnd');
      if (doc && Array.isArray(doc.phones)) doc.phones.forEach(x => out.add(String(x)));
    }
    return out;
  }

  function saveDndSet(setObj) {
    const arr = Array.from(setObj);
    try { localStorage.setItem('gl_wa_dnd_list', JSON.stringify(arr)); } catch (_) {}
    if (typeof db !== 'undefined') {
      if (!Array.isArray(db.retailDocuments)) db.retailDocuments = [];
      let doc = db.retailDocuments.find(d => d && d.kind === 'wa-dnd');
      if (!doc) {
        doc = { id: 'gl-wa-dnd-list', kind: 'wa-dnd', phones: arr, updatedAt: new Date().toISOString() };
        db.retailDocuments.push(doc);
      } else {
        doc.phones = arr;
        doc.updatedAt = new Date().toISOString();
      }
      if (typeof save === 'function') save();
    }
  }

  function getCustomers() {
    const list = (typeof db !== 'undefined' && Array.isArray(db.customers)) ? db.customers : [];
    const dnd = getDndSet();
    return list.map(c => {
      const raw = String(c.whatsapp || c.phone || c.mobile || c.alternatePhone || '').replace(/\D/g, '');
      const phone10 = raw.length >= 10 ? raw.slice(-10) : '';
      return {
        id: String(c.id || ''),
        name: String(c.name || 'Customer').trim(),
        city: String(c.city || c.place || '').trim(),
        phone10,
        waNum: phone10 ? ('91' + phone10) : '',
        isDnd: phone10 ? dnd.has(phone10) : false,
        dob: String(c.dob || c.birthday || c.birthDate || '').trim(),
        anniversary: String(c.anniversary || c.anniversaryDate || '').trim(),
        raw: c
      };
    });
  }

  function parseExtraNumbers() {
    const dnd = getDndSet();
    const seen = new Set();
    const out = [];
    const tokens = String(waState.extraNumbersText || '').split(/[\n,;]+/);
    tokens.forEach((tok, idx) => {
      const digits = tok.replace(/\D/g, '');
      const p10 = digits.length >= 10 ? digits.slice(-10) : '';
      if (!p10 || seen.has(p10) || dnd.has(p10)) return;
      seen.add(p10);
      const namePart = tok.replace(/[0-9+\-\s()]/g, '').trim();
      out.push({
        id: 'ext-' + p10 + '-' + idx,
        name: namePart || 'Valued Customer',
        city: 'Walk-in / CSV',
        phone10: p10,
        waNum: '91' + p10,
        isDnd: false,
        isExternal: true
      });
    });
    return out;
  }

  function getLiveRates() {
    const r = (typeof db !== 'undefined' && db.rates) ? db.rates : {};
    const g24 = Number(r.gold24 || r.gold24k || r.rate24 || 0);
    const g22 = Number(r.gold22 || r.gold22k || r.rate22 || (g24 ? Math.round(g24 * 0.916) : 0));
    const sil = Number(r.silver || r.silver1g || 0);
    return {
      g24, g22, sil,
      rate24k: g24 ? ('₹' + g24.toLocaleString('en-IN') + '/g') : 'Today\'s 24K Rate',
      rate22k: g22 ? ('₹' + g22.toLocaleString('en-IN') + '/g') : 'Today\'s 22K Rate',
      silver: sil ? ('₹' + sil.toLocaleString('en-IN') + '/g') : 'Today\'s Silver Rate'
    };
  }

  function getShopName() {
    return String(window.goldleafContext?.shop_name || (typeof db !== 'undefined' && db.profile?.name) || 'Our Jewellery Showroom').trim();
  }

  function personalizeMsg(tpl, cust) {
    const rates = getLiveRates();
    const shop = getShopName();
    return String(tpl || '')
      .replace(/\{name\}/gi, cust?.name || 'Valued Customer')
      .replace(/\{shop\}/gi, shop)
      .replace(/\{rate22k\}/gi, rates.rate22k)
      .replace(/\{rate24k\}/gi, rates.rate24k)
      .replace(/\{silver\}/gi, rates.silver);
  }

  function getFilteredAudience() {
    const all = getCustomers().filter(c => !!c.waNum);
    const sales = (typeof db !== 'undefined' && Array.isArray(db.sales)) ? db.sales : [];
    const q = waState.search.trim().toLowerCase();
    let list = all;

    if (waState.audience === 'recent') {
      const cutoff = Date.now() - 30 * 86400000;
      const ids = new Set(sales.filter(s => new Date(s.when || s.createdAt || 0).getTime() >= cutoff).map(s => String(s.partyId || '')));
      list = all.filter(c => ids.has(c.id));
    } else if (waState.audience === 'vip') {
      const totals = {};
      sales.forEach(s => { const pid = String(s.partyId || ''); totals[pid] = (totals[pid] || 0) + (Number(s.amount) || 0); });
      list = all.filter(c => (totals[c.id] || 0) >= 50000);
    } else if (waState.audience === 'gold' || waState.audience === 'silver') {
      const want = waState.audience;
      const ids = new Set();
      sales.forEach(s => {
        const items = Array.isArray(s.items) ? s.items : [];
        const hasMetal = items.some(it => String(it.metalType || it.product || '').toLowerCase().includes(want));
        if (hasMetal) ids.add(String(s.partyId || ''));
      });
      list = all.filter(c => ids.has(c.id));
    } else if (waState.audience === 'inactive') {
      const cutoff = Date.now() - 90 * 86400000;
      const activeIds = new Set(sales.filter(s => new Date(s.when || s.createdAt || 0).getTime() >= cutoff).map(s => String(s.partyId || '')));
      list = all.filter(c => !activeIds.has(c.id));
    } else if (waState.audience === 'chit') {
      const chitIds = new Set(
        ((typeof db !== 'undefined' && Array.isArray(db.retailDocuments)) ? db.retailDocuments : [])
          .filter(d => d.kind === 'retail-chit-mapping' && (d.status || 'Active') === 'Active')
          .map(d => String(d.partyId || d.customerId || ''))
      );
      list = all.filter(c => chitIds.has(c.id));
    } else if (waState.audience === 'birthday') {
      const mmdd = new Date().toISOString().slice(5, 10);
      list = all.filter(c => (c.dob && c.dob.slice(5, 10) === mmdd) || (c.anniversary && c.anniversary.slice(5, 10) === mmdd));
    }

    if (q) {
      list = list.filter(c => c.name.toLowerCase().includes(q) || c.phone10.includes(q) || c.city.toLowerCase().includes(q));
    }
    return list;
  }

  function getTargetRecipients() {
    const list = getFilteredAudience().filter(c => !c.isDnd);
    const chosen = waState.manualSelection ? list.filter(c => waState.selectedIds.has(c.id)) : list;
    const extras = parseExtraNumbers();
    const seen = new Set(chosen.map(c => c.phone10));
    return chosen.concat(extras.filter(e => !seen.has(e.phone10)));
  }

  function getCampaignDocs() {
    if (typeof db === 'undefined' || !Array.isArray(db.retailDocuments)) return [];
    return db.retailDocuments
      .filter(d => d && d.kind === 'wa-campaign')
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  }

  function saveCampaignDoc(doc) {
    if (typeof db === 'undefined') return;
    if (!Array.isArray(db.retailDocuments)) db.retailDocuments = [];
    const idx = db.retailDocuments.findIndex(d => d.id === doc.id);
    if (idx < 0) db.retailDocuments.push(doc);
    else db.retailDocuments[idx] = doc;
    if (typeof save === 'function') save();
  }

  function sendOneWhatsApp(waNum, text) {
    const url = 'https://wa.me/' + waNum + '?text=' + encodeURIComponent(text);
    try {
      if (typeof window.glOpenWhatsAppDirect === 'function') {
        window.glOpenWhatsAppDirect(waNum, text);
        return;
      }
    } catch (_) {}
    window.open(url, '_blank', 'noopener');
  }

  function runNextInQueue() {
    if (!waState.running || waState.paused) return;
    if (waState.queueIdx >= waState.queue.length) {
      waState.running = false;
      waState.paused = false;
      clearTimeout(waState.timerId);
      waState.timerId = null;
      const sentCount = waState.queue.filter(q => q.status === 'sent').length;
      saveCampaignDoc({
        id: crypto.randomUUID ? crypto.randomUUID() : ('wac-' + Date.now()),
        kind: 'wa-campaign',
        status: 'sent',
        title: waState.title || 'WhatsApp Broadcast',
        message: waState.message,
        audience: waState.audience,
        sentCount,
        totalCount: waState.queue.length,
        createdAt: new Date().toISOString(),
        sentAt: new Date().toISOString()
      });
      if (typeof say === 'function') say('WhatsApp campaign completed: ' + sentCount + '/' + waState.queue.length + ' sent.');
      if (typeof render === 'function' && window.page === PAGE_NAME) render();
      return;
    }
    const item = waState.queue[waState.queueIdx];
    item.status = 'sending';
    updateProgressUi();
    sendOneWhatsApp(item.waNum, item.text);
    item.status = 'sent';
    waState.queueIdx++;
    updateProgressUi();
    const waitMs = Math.max(3, Number(waState.delaySec) || 10) * 1000;
    waState.timerId = setTimeout(runNextInQueue, waitMs);
  }

  function updateProgressUi() {
    const bar = document.getElementById('glWaProgFill');
    const lbl = document.getElementById('glWaProgLabel');
    const listEl = document.getElementById('glWaQueueList');
    const total = waState.queue.length;
    const done = waState.queue.filter(q => q.status === 'sent').length;
    if (bar) bar.style.width = (total ? Math.round((done / total) * 100) : 0) + '%';
    if (lbl) lbl.textContent = waState.running
      ? (waState.paused ? ('⏸ Paused · ' + done + ' / ' + total + ' sent') : ('▶ Auto Sending · ' + done + ' / ' + total + ' sent (' + waState.delaySec + 's interval)'))
      : (total ? ('✓ Completed · ' + done + ' / ' + total + ' sent') : 'Ready to send');
    if (listEl && total) {
      listEl.innerHTML = waState.queue.slice(0, 60).map(q =>
        '<div style="display:flex;justify-content:space-between;align-items:center;padding:4px 8px;border-bottom:1px solid #ece7dc;font-size:11.5px">'
        + '<span><b>' + escHtml(q.name) + '</b> <small style="color:#64748b">+' + escHtml(q.waNum) + '</small></span>'
        + '<span style="font-weight:750;font-size:10.5px;padding:1px 7px;border-radius:999px;background:'
        + (q.status === 'sent' ? '#dcfce7;color:#166534' : q.status === 'sending' ? '#fef9c3;color:#854d0e' : '#f1f5f9;color:#475569')
        + '">' + q.status.toUpperCase() + '</span></div>'
      ).join('');
    }
  }

  const TEMPLATES = [
    {
      id: 'gold-rate',
      label: '🏆 Today Gold Rate',
      title: 'Daily Gold & Silver Rate',
      text: '✨ *Today\'s Live Rate — {shop}* ✨\n\nNamaskaram {name} 🙏\n• 22K Gold: *{rate22k}*\n• 24K Gold: *{rate24k}*\n• Silver: *{silver}*\n\nVisit our showroom today for latest BIS 916 collections! 💎'
    },
    {
      id: 'gold-rate-ta',
      label: '🏆 இன்றைய தங்க விலை (Tamil)',
      title: 'இன்றைய தங்கம் & வெள்ளி விலை',
      text: '✨ *{shop} — இன்றைய விலை நிலவரம்* ✨\n\nவணக்கம் {name} 🙏\n• 22K தங்கம்: *{rate22k}*\n• 24K தங்கம்: *{rate24k}*\n• வெள்ளி: *{silver}*\n\nபுதிய BIS 916 நகைகளைப் பார்வையிட இன்றே வருகை தாருங்கள்! 💎'
    },
    {
      id: 'festival',
      label: '🎉 Festival Offer',
      title: 'Festival Special Offer',
      text: '🎉 *Special Festival Offer at {shop}!* 🎉\n\nDear {name},\nCelebrate with exclusive *Making Charge Discounts* on 916 Gold & Silver jewellery.\nToday 22K Rate: *{rate22k}*\n\nLimited period offer — visit us today! ✨'
    },
    {
      id: 'birthday',
      label: '🎂 Birthday / Anniversary',
      title: 'Birthday & Anniversary Wishes',
      text: '🎂 *Warm Wishes from {shop}!* 🎉\n\nDear {name},\nWishing you a very Happy Birthday / Anniversary! ✨\nEnjoy a *Special Gift Discount* when you visit our showroom this week. 💎🙏'
    },
    {
      id: 'new-arrival',
      label: '💎 New Arrivals',
      title: 'New Jewellery Collection',
      text: '💎 *New Arrivals at {shop}!* 💎\n\nHello {name},\nOur brand-new Bridal, Necklace, Bangles & Silver Kolusu designs have just arrived.\nDrop in today to preview the latest collection! ✨'
    },
    {
      id: 'chit',
      label: '🔔 Chit Reminder',
      title: 'Monthly Gold Chit Reminder',
      text: '🔔 *Monthly Chit Reminder — {shop}*\n\nDear {name},\nThis is a friendly reminder for your monthly Gold Savings Chit installment.\nToday 22K Rate: *{rate22k}*\nThank you for saving with us! 🙏'
    }
  ];

  // Auto-Generate Luxury Emerald & Gold Daily Rate Card Banner PNG
  window.glWaMktGenerateRateCard = function () {
    const c = document.createElement('canvas');
    c.width = 720; c.height = 420;
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 720, 420);
    grad.addColorStop(0, '#0b3a26');
    grad.addColorStop(1, '#145a3c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 720, 420);
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 6;
    ctx.strokeRect(18, 18, 684, 384);
    ctx.fillStyle = '#f6d365';
    ctx.font = 'bold 28px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(getShopName().toUpperCase(), 360, 78);
    ctx.fillStyle = '#e2f5ea';
    ctx.font = '600 17px Arial, sans-serif';
    ctx.fillText('TODAY\'S LIVE GOLD & SILVER RATE  ·  ' + new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }), 360, 114);
    const rates = getLiveRates();
    const boxes = [
      ['22K GOLD (916)', rates.rate22k, 52],
      ['24K PURE GOLD', rates.rate24k, 262],
      ['SILVER (1g)', rates.silver, 472]
    ];
    boxes.forEach(([lbl, val, x]) => {
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.fillRect(x, 152, 196, 150);
      ctx.strokeStyle = 'rgba(212,175,55,0.65)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, 152, 196, 150);
      ctx.fillStyle = '#f6d365';
      ctx.font = 'bold 14px Arial, sans-serif';
      ctx.fillText(lbl, x + 98, 196);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 28px Arial, sans-serif';
      ctx.fillText(val, x + 98, 254);
    });
    ctx.fillStyle = '#d4af37';
    ctx.font = '600 15px Arial, sans-serif';
    ctx.fillText('✨ BIS 916 HALLMARKED JEWELLERY · VISIT OUR SHOWROOM TODAY ✨', 360, 362);
    waState.bannerDataUrl = c.toDataURL('image/png');
    waState.bannerName = 'Goldleaf-Rate-Card-' + new Date().toISOString().slice(0, 10) + '.png';
    if (typeof render === 'function') render();
  };

  window.glWaMktUploadBanner = function (input) {
    const file = input?.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      waState.bannerDataUrl = String(reader.result || '');
      waState.bannerName = file.name || 'offer-banner.png';
      if (typeof render === 'function') render();
    };
    reader.readAsDataURL(file);
  };

  window.glWaMktDownloadBanner = function () {
    if (!waState.bannerDataUrl) return;
    const a = document.createElement('a');
    a.href = waState.bannerDataUrl;
    a.download = waState.bannerName || 'goldleaf-banner.png';
    a.click();
  };

  window.glWaMktCopyBanner = async function () {
    if (!waState.bannerDataUrl) return;
    try {
      const blob = await (await fetch(waState.bannerDataUrl)).blob();
      await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
      if (typeof say === 'function') say('Banner image copied! Press Ctrl+V inside WhatsApp chat to attach.');
    } catch (_) {
      window.glWaMktDownloadBanner();
      if (typeof say === 'function') say('Banner downloaded—attach it directly in WhatsApp.');
    }
  };

  window.glWaMktClearBanner = function () {
    waState.bannerDataUrl = '';
    waState.bannerName = '';
    if (typeof render === 'function') render();
  };

  window.glWaMktLoadTemplate = function (tplId) {
    const t = TEMPLATES.find(x => x.id === tplId);
    if (!t) return;
    waState.title = t.title;
    waState.message = t.text;
    const tEl = document.getElementById('glWaMktTitle');
    const mEl = document.getElementById('glWaMktMsg');
    if (tEl) tEl.value = t.title;
    if (mEl) mEl.value = t.text;
    window.glWaMktUpdatePreview();
  };

  window.glWaMktUpdatePreview = function () {
    const mEl = document.getElementById('glWaMktMsg');
    if (mEl) waState.message = mEl.value;
    const tEl = document.getElementById('glWaMktTitle');
    if (tEl) waState.title = tEl.value;
    const pEl = document.getElementById('glWaMktPreviewBubble');
    if (!pEl) return;
    const sample = getTargetRecipients()[0] || { name: 'Karthik' };
    const txt = personalizeMsg(waState.message || 'Select a template or type your message...', sample);
    pEl.innerHTML = escHtml(txt).replace(/\n/g, '<br>');
  };

  window.glWaMktSetAudience = function (aud) {
    waState.audience = aud;
    waState.manualSelection = false;
    if (typeof render === 'function') render();
  };

  window.glWaMktSearch = function (val) {
    waState.search = String(val || '');
    if (typeof render === 'function') render();
  };

  window.glWaMktExtraNumbers = function (val) {
    waState.extraNumbersText = String(val || '');
    const cnt = document.getElementById('glWaTargetCount');
    if (cnt) cnt.textContent = getTargetRecipients().length + ' recipients selected';
  };

  window.glWaMktUploadCsv = function (input) {
    const file = input?.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      waState.extraNumbersText = (waState.extraNumbersText ? (waState.extraNumbersText + '\n') : '') + String(reader.result || '');
      if (typeof render === 'function') render();
    };
    reader.readAsText(file);
  };

  window.glWaMktToggleDnd = function (phone10) {
    if (!phone10) return;
    const setObj = getDndSet();
    if (setObj.has(phone10)) setObj.delete(phone10);
    else setObj.add(phone10);
    saveDndSet(setObj);
    if (typeof render === 'function') render();
  };

  window.glWaMktToggleCust = function (id, checked) {
    if (!waState.manualSelection) {
      waState.manualSelection = true;
      waState.selectedIds = new Set(getFilteredAudience().filter(c => !c.isDnd).map(c => c.id));
    }
    if (checked) waState.selectedIds.add(id);
    else waState.selectedIds.delete(id);
    const cnt = document.getElementById('glWaTargetCount');
    if (cnt) cnt.textContent = getTargetRecipients().length + ' recipients selected';
  };

  window.glWaMktStartAutoSend = function () {
    if (typeof window.glCanAccessWhatsApp === 'function' && !window.glCanAccessWhatsApp()) {
      return typeof say === 'function' && say('🔒 WhatsApp Module is not enabled for this shop. Contact Super Admin.');
    }
    const msg = String(document.getElementById('glWaMktMsg')?.value || waState.message || '').trim();
    if (!msg) return typeof say === 'function' && say('Enter a message or choose a template first.');
    waState.message = msg;
    waState.title = String(document.getElementById('glWaMktTitle')?.value || waState.title || 'WhatsApp Broadcast').trim();
    waState.delaySec = Number(document.getElementById('glWaMktDelay')?.value || waState.delaySec || 10);
    const recips = getTargetRecipients();
    if (!recips.length) return typeof say === 'function' && say('No active (non-DND) customers with valid 10-digit WhatsApp numbers selected.');
    waState.queue = recips.map(c => ({ id: c.id, name: c.name, waNum: c.waNum, text: personalizeMsg(msg, c), status: 'pending' }));
    waState.queueIdx = 0;
    waState.running = true;
    waState.paused = false;
    updateProgressUi();
    runNextInQueue();
  };

  window.glWaMktPauseResume = function () {
    if (!waState.running) return;
    waState.paused = !waState.paused;
    if (waState.paused) {
      clearTimeout(waState.timerId);
      waState.timerId = null;
    } else {
      runNextInQueue();
    }
    updateProgressUi();
  };

  window.glWaMktStop = function () {
    waState.running = false;
    waState.paused = false;
    clearTimeout(waState.timerId);
    waState.timerId = null;
    updateProgressUi();
  };

  window.glWaMktScheduleSave = function () {
    const msg = String(document.getElementById('glWaMktMsg')?.value || waState.message || '').trim();
    if (!msg) return typeof say === 'function' && say('Enter a message before scheduling.');
    const mode = String(document.getElementById('glWaSchedMode')?.value || 'once');
    const atVal = String(document.getElementById('glWaSchedAt')?.value || '');
    const dailyVal = String(document.getElementById('glWaDailyTime')?.value || '10:00');
    if (mode === 'once' && !atVal) return typeof say === 'function' && say('Select a Date & Time for the scheduled campaign.');
    const recips = getTargetRecipients();
    if (!recips.length) return typeof say === 'function' && say('Select at least 1 customer with a valid mobile number.');
    const doc = {
      id: crypto.randomUUID ? crypto.randomUUID() : ('wac-' + Date.now()),
      kind: 'wa-campaign',
      status: 'scheduled',
      scheduleMode: mode,
      scheduleAt: mode === 'once' ? atVal : '',
      dailyTime: mode === 'daily' ? dailyVal : '',
      lastRunDate: '',
      title: String(document.getElementById('glWaMktTitle')?.value || 'Scheduled Campaign').trim(),
      message: msg,
      audience: waState.audience,
      delaySec: Number(document.getElementById('glWaMktDelay')?.value || 10),
      totalCount: recips.length,
      createdAt: new Date().toISOString()
    };
    saveCampaignDoc(doc);
    if (typeof say === 'function') say('⏰ Campaign scheduled for ' + (mode === 'daily' ? ('Daily ' + dailyVal) : atVal.replace('T', ' ')) + ' (' + recips.length + ' recipients).');
    if (typeof render === 'function') render();
  };

  window.glWaMktRunScheduledNow = function (id) {
    const doc = getCampaignDocs().find(d => d.id === id);
    if (!doc) return;
    waState.title = doc.title || 'Scheduled Campaign';
    waState.message = doc.message || '';
    waState.audience = doc.audience || 'all';
    waState.delaySec = Number(doc.delaySec) || 10;
    waState.manualSelection = false;
    if (doc.scheduleMode === 'once') {
      doc.status = 'sent';
      doc.sentAt = new Date().toISOString();
    } else {
      doc.lastRunDate = new Date().toISOString().slice(0, 10);
    }
    saveCampaignDoc(doc);
    if (typeof render === 'function') render();
    setTimeout(() => window.glWaMktStartAutoSend(), 120);
  };

  window.glWaMktDeleteCampaign = function (id) {
    if (typeof db === 'undefined' || !Array.isArray(db.retailDocuments)) return;
    db.retailDocuments = db.retailDocuments.filter(d => d.id !== id);
    if (typeof save === 'function') save();
    if (typeof render === 'function') render();
  };

  window.glWaMktReuse = function (id) {
    const doc = getCampaignDocs().find(d => d.id === id);
    if (!doc) return;
    waState.title = doc.title || '';
    waState.message = doc.message || '';
    if (typeof render === 'function') render();
  };

  window.glWaMktOpenRateBroadcast = function () {
    waState.title = TEMPLATES[0].title;
    waState.message = TEMPLATES[0].text;
    waState.audience = 'all';
    window.page = PAGE_NAME;
    if (typeof render === 'function') render();
    setTimeout(() => window.glWaMktGenerateRateCard(), 80);
  };

  // Background Set-Time Scheduler (checks every 15s while Goldleaf is open)
  setInterval(() => {
    try {
      if (waState.running) return;
      const now = new Date();
      const todayStr = now.toISOString().slice(0, 10);
      const hhmm = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
      const due = getCampaignDocs().find(d => {
        if (d.status !== 'scheduled') return false;
        if (d.scheduleMode === 'daily') return d.dailyTime === hhmm && d.lastRunDate !== todayStr;
        if (d.scheduleAt) return new Date(d.scheduleAt).getTime() <= now.getTime();
        return false;
      });
      if (due) window.glWaMktRunScheduledNow(due.id);
    } catch (_) {}
  }, 15000);

  window.glRenderWhatsAppMarketingView = function () {
    const filtered = getFilteredAudience();
    const targets = getTargetRecipients();
    const extraList = parseExtraNumbers();
    const campaigns = getCampaignDocs();
    const scheduled = campaigns.filter(c => c.status === 'scheduled');
    const history = campaigns.filter(c => c.status !== 'scheduled');
    const sample = targets[0] || { name: 'Karthik' };
    if (!waState.message) { waState.title = TEMPLATES[0].title; waState.message = TEMPLATES[0].text; }
    const previewTxt = personalizeMsg(waState.message, sample);
    const defaultSched = new Date(Date.now() + 30 * 60000).toISOString().slice(0, 16);

    const segPills = [
      ['all', 'All'],
      ['vip', '👑 VIP ₹50k+'],
      ['recent', '🛒 Recent 30d'],
      ['gold', '🟡 Gold'],
      ['silver', '⚪ Silver'],
      ['chit', '💎 Chit'],
      ['birthday', '🎂 Bday/Anniv'],
      ['inactive', '😴 Inactive 90d']
    ];

    return '<div class="gl-wa-mkt-page" style="display:grid;gap:10px">'
      + '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;padding-bottom:6px;border-bottom:1px solid rgba(15,76,50,.12)">'
      + '<div><h1 style="margin:0;font-size:19px;font-weight:800;color:#0f4c32">💬 WhatsApp Marketing Pro</h1>'
      + '<small style="color:#64748b">Auto Sender · Set-Time Scheduler · Smart Segments · Rate Card Banner · CSV Walk-ins · DND Opt-Out</small></div>'
      + '<span id="glWaTargetCount" style="background:#ecfdf5;color:#0f4c32;border:1px solid #86efac;padding:4px 11px;border-radius:999px;font-size:11.5px;font-weight:750">' + targets.length + ' recipients selected</span>'
      + '</div>'

      + '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(310px,1fr));gap:10px">'
      // LEFT COLUMN: Composer + Banner + Auto Sender + Scheduler
      + '<section class="panel" style="margin:0;padding:12px;display:grid;gap:9px;align-content:start">'
      + '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:4px"><h2 style="margin:0;font-size:13.5px;color:#0f4c32">1. Campaign Message &amp; Banner</h2><small style="color:#64748b"><code>{name}</code> <code>{shop}</code> <code>{rate22k}</code> <code>{silver}</code></small></div>'
      + '<div style="display:flex;flex-wrap:wrap;gap:5px">'
      + TEMPLATES.map(t => '<button type="button" onclick="glWaMktLoadTemplate(\'' + t.id + '\')" style="font-size:10.5px;padding:4px 9px;border-radius:999px;border:1px solid #cbd5ce;background:#f7fbf8;color:#0f4c32;font-weight:700;cursor:pointer">' + escHtml(t.label) + '</button>').join('')
      + '</div>'
      + '<label style="display:grid;gap:3px;font-size:11px;font-weight:700;color:#475569">Campaign Title<input id="glWaMktTitle" type="text" value="' + escHtml(waState.title) + '" oninput="glWaMktUpdatePreview()" style="padding:6px 8px;border:1px solid #d6cfc0;border-radius:7px;font-size:12px"></label>'
      + '<label style="display:grid;gap:3px;font-size:11px;font-weight:700;color:#475569">Message Text<textarea id="glWaMktMsg" rows="4" oninput="glWaMktUpdatePreview()" style="padding:7px 9px;border:1px solid #d6cfc0;border-radius:7px;font-size:12px;resize:vertical">' + escHtml(waState.message) + '</textarea></label>'

      // Banner / Auto Rate Card Generator
      + '<div style="background:#f9faf8;border:1px dashed #cbd5ce;border-radius:9px;padding:8px 10px;display:grid;gap:6px">'
      + '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px"><b style="font-size:11.5px;color:#0f4c32">📸 Offer Banner / Daily Rate Card</b>'
      + '<div style="display:flex;gap:5px;flex-wrap:wrap">'
      + '<button type="button" onclick="glWaMktGenerateRateCard()" style="font-size:10.5px;padding:3px 9px;border-radius:6px;background:#0f4c32;color:#fff;border:none;font-weight:700;cursor:pointer">🖼️ Auto Rate Card</button>'
      + '<label style="font-size:10.5px;padding:3px 9px;border-radius:6px;border:1px solid #cbd5ce;background:#fff;color:#0f4c32;font-weight:700;cursor:pointer">📤 Upload Photo<input type="file" accept="image/*" style="display:none" onchange="glWaMktUploadBanner(this)"></label>'
      + '</div></div>'
      + (waState.bannerDataUrl
          ? '<div style="display:grid;gap:5px"><img src="' + waState.bannerDataUrl + '" alt="Banner" style="width:100%;max-height:160px;object-fit:contain;border-radius:7px;border:1px solid #d6cfc0">'
            + '<div style="display:flex;gap:5px;flex-wrap:wrap"><button type="button" onclick="glWaMktCopyBanner()" style="font-size:10.5px;padding:3px 9px;border-radius:6px;background:#15803d;color:#fff;border:none;cursor:pointer">📋 Copy Image (Paste in WA)</button><button type="button" onclick="glWaMktDownloadBanner()" style="font-size:10.5px;padding:3px 9px;border-radius:6px;border:1px solid #cbd5ce;background:#fff;cursor:pointer">⬇ Download PNG</button><button type="button" onclick="glWaMktClearBanner()" style="font-size:10.5px;padding:3px 8px;border-radius:6px;border:1px solid #fca5a5;color:#b91c1c;background:#fff;cursor:pointer">✕ Remove</button></div></div>'
          : '<small style="color:#64748b;font-size:10.5px">Generate a luxury emerald-gold Daily Rate Card or upload a festival/product photo to share.</small>')
      + '</div>'

      + '<div style="background:#e7ffdb;border:1px solid #bbf7d0;border-radius:10px;padding:8px 10px;font-size:11.5px;color:#14532d"><div style="font-size:10px;font-weight:800;text-transform:uppercase;color:#15803d;margin-bottom:3px">Live WhatsApp Preview (' + escHtml(sample.name) + ')</div><div id="glWaMktPreviewBubble">' + escHtml(previewTxt).replace(/\n/g, '<br>') + '</div></div>'

      // Auto Sender Controls
      + '<div style="background:#f8faf9;border:1px solid #d7e6dc;border-radius:10px;padding:10px;display:grid;gap:7px">'
      + '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px"><b style="font-size:12px;color:#0f4c32">⚡ Auto Message Sender</b>'
      + '<label style="display:inline-flex;align-items:center;gap:5px;font-size:11px;font-weight:700;color:#475569">Delay:<select id="glWaMktDelay" style="padding:3px 6px;border-radius:6px;border:1px solid #cbd5ce;font-size:11px">'
      + [5, 10, 15, 30].map(s => '<option value="' + s + '" ' + (waState.delaySec === s ? 'selected' : '') + '>' + s + ' sec</option>').join('')
      + '</select></label></div>'
      + '<div style="display:flex;gap:6px;flex-wrap:wrap">'
      + '<button type="button" class="primary" onclick="glWaMktStartAutoSend()" style="padding:7px 14px;border-radius:8px;font-size:12px;font-weight:750">▶ Start Auto Send (' + targets.length + ')</button>'
      + '<button type="button" onclick="glWaMktPauseResume()" style="padding:7px 11px;border-radius:8px;font-size:11.5px">⏸ Pause / Resume</button>'
      + '<button type="button" onclick="glWaMktStop()" style="padding:7px 11px;border-radius:8px;font-size:11.5px;color:#b91c1c;border-color:#fca5a5">⏹ Stop</button>'
      + '</div>'
      + '<div style="height:7px;background:#e2e8f0;border-radius:999px;overflow:hidden"><div id="glWaProgFill" style="height:100%;width:0%;background:linear-gradient(90deg,#0f4c32,#22c55e);transition:width .25s"></div></div>'
      + '<div id="glWaProgLabel" style="font-size:11px;font-weight:700;color:#0f4c32">Ready to send</div>'
      + '<div id="glWaQueueList" style="max-height:110px;overflow:auto;border:1px solid #e2ddd2;border-radius:7px;background:#fff"></div>'
      + '</div>'

      // Set Time Sender
      + '<div style="background:#fffdf6;border:1px solid #e7d7ad;border-radius:10px;padding:10px;display:grid;gap:7px">'
      + '<b style="font-size:12px;color:#92400e">⏰ Set Time Sender (Schedule / Daily Auto)</b>'
      + '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:7px">'
      + '<label style="display:grid;gap:2px;font-size:10.5px;font-weight:700;color:#475569">Mode<select id="glWaSchedMode" onchange="document.getElementById(\'glWaOnceWrap\').style.display=this.value===\'once\'?\'grid\':\'none\';document.getElementById(\'glWaDailyWrap\').style.display=this.value===\'daily\'?\'grid\':\'none\'" style="padding:5px 7px;border-radius:6px;border:1px solid #d6cfc0;font-size:11.5px"><option value="once">One-Time Date &amp; Time</option><option value="daily">Daily Recurring Time</option></select></label>'
      + '<label id="glWaOnceWrap" style="display:grid;gap:2px;font-size:10.5px;font-weight:700;color:#475569">Send Date &amp; Time<input id="glWaSchedAt" type="datetime-local" value="' + escHtml(waState.scheduleAt || defaultSched) + '" style="padding:5px 7px;border-radius:6px;border:1px solid #d6cfc0;font-size:11.5px"></label>'
      + '<label id="glWaDailyWrap" style="display:none;gap:2px;font-size:10.5px;font-weight:700;color:#475569">Daily Time<input id="glWaDailyTime" type="time" value="' + escHtml(waState.dailyTime) + '" style="padding:5px 7px;border-radius:6px;border:1px solid #d6cfc0;font-size:11.5px"></label>'
      + '</div>'
      + '<button type="button" onclick="glWaMktScheduleSave()" style="justify-self:start;padding:6px 13px;border-radius:8px;background:#0f4c32;color:#fff;border:none;font-size:11.5px;font-weight:750;cursor:pointer">⏰ Save Scheduled Campaign</button>'
      + '</div>'
      + '</section>'

      // RIGHT COLUMN: Smart Segments + DND + Walk-in CSV + Scheduled/History
      + '<div style="display:grid;gap:10px;align-content:start">'
      + '<section class="panel" style="margin:0;padding:12px;display:grid;gap:8px">'
      + '<h2 style="margin:0;font-size:13.5px;color:#0f4c32">2. Smart Segments &amp; DND Opt-Out (' + filtered.length + ' found)</h2>'
      + '<div style="display:flex;gap:4px;flex-wrap:wrap">'
      + segPills.map(([k, lbl]) =>
          '<button type="button" onclick="glWaMktSetAudience(\'' + k + '\')" style="font-size:10.5px;padding:4px 9px;border-radius:999px;border:1px solid ' + (waState.audience === k ? '#0f4c32;background:#0f4c32;color:#fff' : '#d6cfc0;background:#fff;color:#475569') + ';font-weight:700;cursor:pointer">' + lbl + '</button>'
        ).join('')
      + '</div>'
      + '<input type="search" value="' + escHtml(waState.search) + '" oninput="glWaMktSearch(this.value)" placeholder="Search customer name, mobile, city..." style="padding:6px 9px;border:1px solid #d6cfc0;border-radius:7px;font-size:12px">'
      + '<div style="max-height:210px;overflow:auto;border:1px solid #e4ddd0;border-radius:8px">'
      + (filtered.length
          ? filtered.slice(0, 120).map(c => {
              const chk = !c.isDnd && (!waState.manualSelection || waState.selectedIds.has(c.id));
              return '<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:5px 8px;border-bottom:1px solid #f1ece2;font-size:11.5px;' + (c.isDnd ? 'opacity:.55;background:#fef2f2' : '') + '">'
                + '<label style="display:flex;align-items:center;gap:6px;cursor:pointer;flex:1;min-width:0"><input type="checkbox" ' + (chk ? 'checked' : '') + ' ' + (c.isDnd ? 'disabled' : '') + ' onchange="glWaMktToggleCust(\'' + escHtml(c.id) + '\',this.checked)"><b style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + escHtml(c.name) + '</b></label>'
                + '<small style="color:#64748b;font-family:monospace">+91 ' + escHtml(c.phone10) + '</small>'
                + '<button type="button" onclick="glWaMktToggleDnd(\'' + escHtml(c.phone10) + '\')" title="Toggle Do-Not-Disturb Opt-Out" style="font-size:9.5px;padding:2px 6px;border-radius:5px;border:1px solid ' + (c.isDnd ? '#dc2626;background:#dc2626;color:#fff' : '#cbd5ce;background:#fff;color:#64748b') + ';cursor:pointer">' + (c.isDnd ? '🚫 DND' : 'DND') + '</button>'
                + '</div>';
            }).join('')
          : '<div style="padding:14px;text-align:center;color:#64748b;font-size:12px">No customers match this segment.</div>')
      + '</div>'
      // Bulk CSV / Walk-in Numbers
      + '<div style="border-top:1px solid #e4ddd0;padding-top:7px;display:grid;gap:5px">'
      + '<div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:11.5px;color:#0f4c32">📤 Extra / Walk-in Numbers (' + extraList.length + ' added)</b>'
      + '<label style="font-size:10.5px;padding:3px 8px;border-radius:6px;border:1px solid #cbd5ce;background:#f7fbf8;color:#0f4c32;font-weight:700;cursor:pointer">📁 Upload CSV<input type="file" accept=".csv,.txt" style="display:none" onchange="glWaMktUploadCsv(this)"></label></div>'
      + '<textarea rows="2" oninput="glWaMktExtraNumbers(this.value)" placeholder="Paste extra numbers (e.g. 9876543210, Ravi 9840012345)" style="padding:6px 8px;border:1px solid #d6cfc0;border-radius:7px;font-size:11.5px">' + escHtml(waState.extraNumbersText) + '</textarea>'
      + '</div>'
      + '</section>'

      + '<section class="panel" style="margin:0;padding:12px;display:grid;gap:7px">'
      + '<h2 style="margin:0;font-size:13.5px;color:#0f4c32">3. Scheduled (' + scheduled.length + ') &amp; History (' + history.length + ')</h2>'
      + (scheduled.length
          ? scheduled.map(c => '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 9px;border:1px solid #e7d7ad;background:#fffdf6;border-radius:8px;font-size:11.5px">'
              + '<div><b>' + escHtml(c.title) + '</b><div style="color:#92400e;font-size:10.5px">⏰ ' + (c.scheduleMode === 'daily' ? ('Daily at ' + escHtml(c.dailyTime)) : escHtml(String(c.scheduleAt || '').replace('T', ' '))) + ' · ' + (c.totalCount || 0) + ' recipients</div></div>'
              + '<div style="display:flex;gap:4px"><button type="button" onclick="glWaMktRunScheduledNow(\'' + escHtml(c.id) + '\')" style="font-size:10.5px;padding:3px 8px;border-radius:6px;background:#0f4c32;color:#fff;border:none;cursor:pointer">▶ Now</button><button type="button" onclick="glWaMktDeleteCampaign(\'' + escHtml(c.id) + '\')" style="font-size:10.5px;padding:3px 7px;border-radius:6px;border:1px solid #fca5a5;color:#b91c1c;background:#fff;cursor:pointer">✕</button></div></div>').join('')
          : '<div style="font-size:11.5px;color:#64748b">No scheduled campaigns yet.</div>')
      + (history.length
          ? '<div style="margin-top:4px;display:grid;gap:5px">' + history.slice(0, 8).map(c =>
              '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 9px;border:1px solid #e4ddd0;border-radius:8px;font-size:11.5px">'
              + '<div><b>' + escHtml(c.title) + '</b><div style="color:#64748b;font-size:10.5px">✓ ' + (c.sentCount || 0) + '/' + (c.totalCount || 0) + ' sent · ' + escHtml(String(c.sentAt || c.createdAt || '').slice(0, 16).replace('T', ' ')) + '</div></div>'
              + '<button type="button" onclick="glWaMktReuse(\'' + escHtml(c.id) + '\')" style="font-size:10.5px;padding:3px 8px;border-radius:6px;border:1px solid #cbd5ce;background:#f7fbf8;color:#0f4c32;cursor:pointer">↻ Reuse</button></div>'
            ).join('') + '</div>'
          : '')
      + '</section>'
      + '</div>'
      + '</div>'
      + '</div>';
  };

  function ensureWaNavButton() {
    try {
      if (typeof window.glCanAccessWhatsApp === 'function' && !window.glCanAccessWhatsApp()) return;
      const nav = document.getElementById('nav');
      if (!nav || document.getElementById('glNavWaMarketingBtn')) return;
      const btn = document.createElement('button');
      btn.id = 'glNavWaMarketingBtn';
      btn.type = 'button';
      btn.className = (window.page === PAGE_NAME ? 'active' : '');
      btn.setAttribute('data-page', PAGE_NAME);
      btn.innerHTML = '<span>💬 WhatsApp Marketing</span>';
      btn.onclick = () => {
        window.page = PAGE_NAME;
        if (typeof render === 'function') render();
      };
      nav.appendChild(btn);
    } catch (_) {}
  }

  function injectRateBookShortcut() {
    try {
      if (window.page !== 'Rate Book') return;
      if (typeof window.glCanAccessWhatsApp === 'function' && !window.glCanAccessWhatsApp()) return;
      const appEl = document.getElementById('app');
      if (!appEl || document.getElementById('glRateBookWaBtn')) return;
      const head = appEl.querySelector('.panel h2, h1, h2');
      if (!head) return;
      const b = document.createElement('button');
      b.id = 'glRateBookWaBtn';
      b.type = 'button';
      b.onclick = () => window.glWaMktOpenRateBroadcast();
      b.style.cssText = 'margin-left:10px;padding:5px 11px;border-radius:999px;border:none;background:linear-gradient(135deg,#0f4c32,#15803d);color:#fff;font-size:11.5px;font-weight:750;cursor:pointer;vertical-align:middle';
      b.textContent = '💬 Broadcast Today\'s Rate';
      head.appendChild(b);
    } catch (_) {}
  }

  const hookRender = () => {
    if (typeof window.render !== 'function' || window.__glWaMktRenderHooked) return;
    window.__glWaMktRenderHooked = true;
    const origRender = window.render;
    window.render = function () {
      const out = origRender.apply(this, arguments);
      ensureWaNavButton();
      injectRateBookShortcut();
      if (window.page === PAGE_NAME) {
        const appEl = document.getElementById('app');
        if (appEl) appEl.innerHTML = window.glRenderWhatsAppMarketingView();
        const btn = document.getElementById('glNavWaMarketingBtn');
        if (btn) {
          document.querySelectorAll('#nav button.active').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
        }
      }
      return out;
    };
  };

  hookRender();
  window.addEventListener('DOMContentLoaded', () => { hookRender(); setTimeout(ensureWaNavButton, 400); });
  setTimeout(() => { hookRender(); ensureWaNavButton(); }, 800);
})();
