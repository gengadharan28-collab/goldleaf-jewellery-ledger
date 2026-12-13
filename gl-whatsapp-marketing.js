/* ============================================================================
   GOLDLEAF ERP — WHATSAPP MARKETING SUITE (Auto Message Sender & Time Sender)
   Works across Web App, Windows App & Android App with Cloud Sync persistence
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
    title: '',
    message: '',
    delaySec: 10,
    scheduleMode: 'once', // 'once' | 'daily'
    scheduleAt: '',
    dailyTime: '10:00',
    running: false,
    paused: false,
    queue: [],
    queueIdx: 0,
    timerId: null
  };

  function getCustomers() {
    const list = (typeof db !== 'undefined' && Array.isArray(db.customers)) ? db.customers : [];
    return list.map(c => {
      const raw = String(c.whatsapp || c.phone || c.mobile || c.alternatePhone || '').replace(/\D/g, '');
      const phone10 = raw.length >= 10 ? raw.slice(-10) : '';
      return {
        id: String(c.id || ''),
        name: String(c.name || 'Customer').trim(),
        city: String(c.city || c.place || '').trim(),
        phone10,
        waNum: phone10 ? ('91' + phone10) : '',
        raw: c
      };
    });
  }

  function getLiveRates() {
    const r = (typeof db !== 'undefined' && db.rates) ? db.rates : {};
    const g24 = Number(r.gold24 || r.gold24k || r.rate24 || 0);
    const g22 = Number(r.gold22 || r.gold22k || r.rate22 || (g24 ? Math.round(g24 * 0.916) : 0));
    const sil = Number(r.silver || r.silver1g || 0);
    return {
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
    const q = waState.search.trim().toLowerCase();
    let list = all;
    if (waState.audience === 'recent') {
      const cutoff = Date.now() - 30 * 86400000;
      const recentIds = new Set(
        ((typeof db !== 'undefined' && Array.isArray(db.sales)) ? db.sales : [])
          .filter(s => new Date(s.when || s.createdAt || 0).getTime() >= cutoff)
          .map(s => String(s.partyId || ''))
      );
      list = all.filter(c => recentIds.has(c.id));
    } else if (waState.audience === 'chit') {
      const chitIds = new Set(
        ((typeof db !== 'undefined' && Array.isArray(db.retailDocuments)) ? db.retailDocuments : [])
          .filter(d => d.kind === 'retail-chit-mapping' && (d.status || 'Active') === 'Active')
          .map(d => String(d.partyId || d.customerId || ''))
      );
      list = all.filter(c => chitIds.has(c.id));
    }
    if (q) {
      list = list.filter(c => c.name.toLowerCase().includes(q) || c.phone10.includes(q) || c.city.toLowerCase().includes(q));
    }
    return list;
  }

  function getTargetRecipients() {
    const list = getFilteredAudience();
    if (!waState.manualSelection) return list;
    return list.filter(c => waState.selectedIds.has(c.id));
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

  function escHtml(s) {
    return String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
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

  window.glWaMktToggleCust = function (id, checked) {
    if (!waState.manualSelection) {
      waState.manualSelection = true;
      waState.selectedIds = new Set(getFilteredAudience().map(c => c.id));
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
    if (!recips.length) return typeof say === 'function' && say('No customers with valid 10-digit WhatsApp numbers selected.');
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
    const campaigns = getCampaignDocs();
    const scheduled = campaigns.filter(c => c.status === 'scheduled');
    const history = campaigns.filter(c => c.status !== 'scheduled');
    const sample = targets[0] || { name: 'Karthik' };
    const previewTxt = personalizeMsg(waState.message || TEMPLATES[0].text, sample);
    if (!waState.message) { waState.title = TEMPLATES[0].title; waState.message = TEMPLATES[0].text; }
    const defaultSched = new Date(Date.now() + 30 * 60000).toISOString().slice(0, 16);

    return '<div class="gl-wa-mkt-page" style="display:grid;gap:10px">'
      + '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;padding-bottom:6px;border-bottom:1px solid rgba(15,76,50,.12)">'
      + '<div><h1 style="margin:0;font-size:19px;font-weight:800;color:#0f4c32">💬 WhatsApp Marketing &amp; Auto Sender</h1>'
      + '<small style="color:#64748b">Bulk personalized broadcasts, live gold rate alerts &amp; scheduled time sender across Web, Windows &amp; Android</small></div>'
      + '<span id="glWaTargetCount" style="background:#ecfdf5;color:#0f4c32;border:1px solid #86efac;padding:4px 11px;border-radius:999px;font-size:11.5px;font-weight:750">' + targets.length + ' recipients selected</span>'
      + '</div>'

      + '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(310px,1fr));gap:10px">'
      // LEFT: Composer + Templates + Auto Sender + Time Scheduler
      + '<section class="panel" style="margin:0;padding:12px;display:grid;gap:9px;align-content:start">'
      + '<div style="display:flex;justify-content:space-between;align-items:center"><h2 style="margin:0;font-size:13.5px;color:#0f4c32">1. Campaign Message &amp; Templates</h2><small style="color:#64748b">Placeholders: <code>{name}</code> <code>{shop}</code> <code>{rate22k}</code> <code>{silver}</code></small></div>'
      + '<div style="display:flex;flex-wrap:wrap;gap:5px">'
      + TEMPLATES.map(t => '<button type="button" onclick="glWaMktLoadTemplate(\'' + t.id + '\')" style="font-size:11px;padding:4px 9px;border-radius:999px;border:1px solid #cbd5ce;background:#f7fbf8;color:#0f4c32;font-weight:700;cursor:pointer">' + escHtml(t.label) + '</button>').join('')
      + '</div>'
      + '<label style="display:grid;gap:3px;font-size:11px;font-weight:700;color:#475569">Campaign Title<input id="glWaMktTitle" type="text" value="' + escHtml(waState.title) + '" oninput="glWaMktUpdatePreview()" placeholder="e.g. Today Gold Rate Update" style="padding:6px 8px;border:1px solid #d6cfc0;border-radius:7px;font-size:12px"></label>'
      + '<label style="display:grid;gap:3px;font-size:11px;font-weight:700;color:#475569">Message Text<textarea id="glWaMktMsg" rows="5" oninput="glWaMktUpdatePreview()" style="padding:7px 9px;border:1px solid #d6cfc0;border-radius:7px;font-size:12px;resize:vertical">' + escHtml(waState.message) + '</textarea></label>'
      + '<div style="background:#e7ffdb;border:1px solid #bbf7d0;border-radius:10px;padding:9px 11px;font-size:11.5px;color:#14532d"><div style="font-size:10px;font-weight:800;text-transform:uppercase;color:#15803d;margin-bottom:3px">Live WhatsApp Preview (' + escHtml(sample.name) + ')</div><div id="glWaMktPreviewBubble">' + escHtml(previewTxt).replace(/\n/g, '<br>') + '</div></div>'

      // Auto Sender Controls
      + '<div style="background:#f8faf9;border:1px solid #d7e6dc;border-radius:10px;padding:10px;display:grid;gap:8px">'
      + '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px"><b style="font-size:12px;color:#0f4c32">⚡ Auto Message Sender</b>'
      + '<label style="display:inline-flex;align-items:center;gap:5px;font-size:11px;font-weight:700;color:#475569">Delay:<select id="glWaMktDelay" onchange="window.__glWaDelay=this.value" style="padding:3px 6px;border-radius:6px;border:1px solid #cbd5ce;font-size:11px">'
      + [5, 10, 15, 30].map(s => '<option value="' + s + '" ' + (waState.delaySec === s ? 'selected' : '') + '>' + s + ' sec</option>').join('')
      + '</select></label></div>'
      + '<div style="display:flex;gap:6px;flex-wrap:wrap">'
      + '<button type="button" class="primary" onclick="glWaMktStartAutoSend()" style="padding:7px 14px;border-radius:8px;font-size:12px;font-weight:750">▶ Start Auto Send (' + targets.length + ')</button>'
      + '<button type="button" onclick="glWaMktPauseResume()" style="padding:7px 12px;border-radius:8px;font-size:12px">⏸ Pause / Resume</button>'
      + '<button type="button" onclick="glWaMktStop()" style="padding:7px 12px;border-radius:8px;font-size:12px;color:#b91c1c;border-color:#fca5a5">⏹ Stop</button>'
      + '</div>'
      + '<div style="height:7px;background:#e2e8f0;border-radius:999px;overflow:hidden"><div id="glWaProgFill" style="height:100%;width:0%;background:linear-gradient(90deg,#0f4c32,#22c55e);transition:width .25s"></div></div>'
      + '<div id="glWaProgLabel" style="font-size:11px;font-weight:700;color:#0f4c32">Ready to send</div>'
      + '<div id="glWaQueueList" style="max-height:130px;overflow:auto;border:1px solid #e2ddd2;border-radius:7px;background:#fff"></div>'
      + '</div>'

      // Set Time Sender (Scheduler)
      + '<div style="background:#fffdf6;border:1px solid #e7d7ad;border-radius:10px;padding:10px;display:grid;gap:8px">'
      + '<b style="font-size:12px;color:#92400e">⏰ Set Time Sender (Schedule / Daily Auto)</b>'
      + '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:7px">'
      + '<label style="display:grid;gap:2px;font-size:10.5px;font-weight:700;color:#475569">Mode<select id="glWaSchedMode" onchange="document.getElementById(\'glWaOnceWrap\').style.display=this.value===\'once\'?\'grid\':\'none\';document.getElementById(\'glWaDailyWrap\').style.display=this.value===\'daily\'?\'grid\':\'none\'" style="padding:5px 7px;border-radius:6px;border:1px solid #d6cfc0;font-size:11.5px"><option value="once">One-Time Date &amp; Time</option><option value="daily">Daily Recurring Time</option></select></label>'
      + '<label id="glWaOnceWrap" style="display:grid;gap:2px;font-size:10.5px;font-weight:700;color:#475569">Send Date &amp; Time<input id="glWaSchedAt" type="datetime-local" value="' + escHtml(waState.scheduleAt || defaultSched) + '" style="padding:5px 7px;border-radius:6px;border:1px solid #d6cfc0;font-size:11.5px"></label>'
      + '<label id="glWaDailyWrap" style="display:none;gap:2px;font-size:10.5px;font-weight:700;color:#475569">Daily Time<input id="glWaDailyTime" type="time" value="' + escHtml(waState.dailyTime) + '" style="padding:5px 7px;border-radius:6px;border:1px solid #d6cfc0;font-size:11.5px"></label>'
      + '</div>'
      + '<button type="button" onclick="glWaMktScheduleSave()" style="justify-self:start;padding:6px 13px;border-radius:8px;background:#0f4c32;color:#fff;border:none;font-size:11.5px;font-weight:750;cursor:pointer">⏰ Save Scheduled Campaign</button>'
      + '</div>'
      + '</section>'

      // RIGHT: Audience Selector + Scheduled & History
      + '<div style="display:grid;gap:10px;align-content:start">'
      + '<section class="panel" style="margin:0;padding:12px;display:grid;gap:8px">'
      + '<h2 style="margin:0;font-size:13.5px;color:#0f4c32">2. Select Audience (' + filtered.length + ' valid WhatsApp)</h2>'
      + '<div style="display:flex;gap:5px;flex-wrap:wrap">'
      + [['all', 'All Customers'], ['recent', 'Recent Buyers (30d)'], ['chit', 'Chit Members']].map(([k, lbl]) =>
          '<button type="button" onclick="glWaMktSetAudience(\'' + k + '\')" style="font-size:11px;padding:4px 10px;border-radius:999px;border:1px solid ' + (waState.audience === k ? '#0f4c32;background:#0f4c32;color:#fff' : '#d6cfc0;background:#fff;color:#475569') + ';font-weight:700;cursor:pointer">' + lbl + '</button>'
        ).join('')
      + '</div>'
      + '<input type="search" value="' + escHtml(waState.search) + '" oninput="glWaMktSearch(this.value)" placeholder="Search customer name, mobile, city..." style="padding:6px 9px;border:1px solid #d6cfc0;border-radius:7px;font-size:12px">'
      + '<div style="max-height:240px;overflow:auto;border:1px solid #e4ddd0;border-radius:8px">'
      + (filtered.length
          ? filtered.slice(0, 120).map(c => {
              const chk = !waState.manualSelection || waState.selectedIds.has(c.id);
              return '<label style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 9px;border-bottom:1px solid #f1ece2;font-size:12px;cursor:pointer">'
                + '<span style="display:flex;align-items:center;gap:7px"><input type="checkbox" ' + (chk ? 'checked' : '') + ' onchange="glWaMktToggleCust(\'' + escHtml(c.id) + '\',this.checked)"><b>' + escHtml(c.name) + '</b></span>'
                + '<small style="color:#64748b;font-family:monospace">+91 ' + escHtml(c.phone10) + '</small></label>';
            }).join('')
          : '<div style="padding:14px;text-align:center;color:#64748b;font-size:12px">No customers with valid 10-digit mobile numbers in this filter.</div>')
      + '</div>'
      + '</section>'

      + '<section class="panel" style="margin:0;padding:12px;display:grid;gap:7px">'
      + '<h2 style="margin:0;font-size:13.5px;color:#0f4c32">3. Scheduled Campaigns (' + scheduled.length + ') &amp; History (' + history.length + ')</h2>'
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

  // Inject into sidebar nav & hook render() cleanly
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

  const hookRender = () => {
    if (typeof window.render !== 'function' || window.__glWaMktRenderHooked) return;
    window.__glWaMktRenderHooked = true;
    const origRender = window.render;
    window.render = function () {
      const out = origRender.apply(this, arguments);
      ensureWaNavButton();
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
