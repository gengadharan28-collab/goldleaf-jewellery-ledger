/* ============================================================================
   GOLDLEAF ERP — CUSTOMER IMPORT PRO HUB (v2.39.69 / v2780)
   Direct Android/Google Contacts · Chrome Picker · VCF · Quick Copy-Paste ·
   Auto Segment/City/Team · Smart Duplicate Merge · Auto Cleaner · Error CSV ·
   Auto Customer No · Import Batch History & 1-Click Undo
   ============================================================================ */
(function () {
  if (window.__glPhoneContactsLoaded) return;
  window.__glPhoneContactsLoaded = true;

  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  function norm10(v) {
    const d = String(v || '').replace(/\D/g, '');
    return d.length >= 10 ? d.slice(-10) : '';
  }

  function cleanName(raw, doClean) {
    let s = String(raw || '').trim();
    if (!doClean) return s;
    s = s.replace(/[^\p{L}\p{N}\s.'&-]/gu, ' ').replace(/\s+/g, ' ').trim();
    return s.replace(/\b([a-z])([a-z]*)/gi, (_, a, b) => a.toUpperCase() + b.toLowerCase());
  }

  function getExistingPhoneMap() {
    const map = new Map();
    const list = (typeof db !== 'undefined' && Array.isArray(db.customers)) ? db.customers : [];
    list.forEach(c => {
      [c.phone, c.mobile, c.whatsapp, c.alternatePhone].forEach(p => {
        const p10 = norm10(p);
        if (p10 && !map.has(p10)) map.set(p10, c);
      });
    });
    return map;
  }

  function getNextCustomerNoSeq() {
    const list = (typeof db !== 'undefined' && Array.isArray(db.customers)) ? db.customers : [];
    let maxN = 1000;
    list.forEach(c => {
      const m = String(c.customerNo || '').match(/(\d+)$/);
      if (m) maxN = Math.max(maxN, parseInt(m[1], 10) || 1000);
    });
    return maxN + 1;
  }

  function getImportBatches() {
    if (typeof db === 'undefined' || !Array.isArray(db.retailDocuments)) return [];
    return db.retailDocuments
      .filter(d => d && d.kind === 'cust-import-batch')
      .sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
  }

  function saveImportBatch(batch) {
    if (typeof db === 'undefined') return;
    if (!Array.isArray(db.retailDocuments)) db.retailDocuments = [];
    db.retailDocuments.push(batch);
  }

  function parseVcfText(vcf) {
    const cards = String(vcf || '').split(/BEGIN:VCARD/i).slice(1);
    const out = [];
    cards.forEach(card => {
      const fnM = card.match(/^FN[^:]*:(.*)$/im);
      const nM = card.match(/^N[^:]*:(.*)$/im);
      const name = (fnM ? fnM[1] : (nM ? nM[1].replace(/;/g, ' ') : '')).replace(/\r/g, '').trim();
      const telMatches = card.match(/^TEL[^:]*:(.*)$/gim) || [];
      const nums = [];
      telMatches.forEach(line => {
        const val = line.split(':').slice(1).join(':');
        const p10 = norm10(val);
        if (p10 && !nums.includes(p10)) nums.push(p10);
      });
      const emailM = card.match(/^EMAIL[^:]*:(.*)$/im);
      const email = emailM ? emailM[1].replace(/\r/g, '').trim() : '';
      out.push({ name, phone: nums[0] || '', alternatePhone: nums[1] || '', email, city: '' });
    });
    return out;
  }

  function parsePastedText(text) {
    const lines = String(text || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const out = [];
    lines.forEach(line => {
      const parts = line.includes('\t') ? line.split('\t') : line.split(/[,;|]+/);
      let name = '', phone = '', alt = '', city = '';
      parts.forEach(p => {
        const t = p.trim();
        const p10 = norm10(t);
        if (p10 && t.replace(/[\d+\-\s()]/g, '').length <= 2) {
          if (!phone) phone = p10;
          else if (!alt && p10 !== phone) alt = p10;
        } else if (!name && t) {
          name = t;
        } else if (!city && t) {
          city = t;
        }
      });
      if (!phone) {
        const m = line.match(/(\+?\d[\d\s\-]{8,14}\d)/);
        if (m) {
          phone = norm10(m[1]);
          if (!name) name = line.replace(m[1], '').replace(/[,;|\-]+/g, ' ').trim();
        }
      }
      out.push({ name: name || 'Customer', phone, alternatePhone: alt, city, email: '' });
    });
    return out;
  }

  function downloadErrorCsv(errors) {
    if (!errors.length) return;
    const q = v => '"' + String(v ?? '').replaceAll('"', '""') + '"';
    const rows = [['Name', 'Raw Phone', 'Reason'], ...errors.map(e => [e.name, e.phone, e.reason])];
    const csv = rows.map(r => r.map(q).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = 'goldleaf-skipped-contacts.csv'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function openContactsReviewModal(rawContacts, sourceLabel = 'google_contacts') {
    document.getElementById('glContactsReviewModal')?.remove();
    const existingMap = getExistingPhoneMap();
    const seen = new Set();
    const fresh = [];
    const mergeable = [];
    const errors = [];

    (rawContacts || []).forEach((c, idx) => {
      const p10 = norm10(c.phone);
      const name = String(c.name || '').trim();
      if (!name || !p10) {
        errors.push({ name: name || '(Blank)', phone: String(c.phone || ''), reason: !p10 ? 'Invalid/missing 10-digit mobile' : 'Missing name' });
        return;
      }
      if (seen.has(p10)) {
        errors.push({ name, phone: p10, reason: 'Duplicate inside upload' });
        return;
      }
      seen.add(p10);
      const ex = existingMap.get(p10);
      if (ex) {
        mergeable.push({ idx, existingId: ex.id, name, phone: p10, alternatePhone: norm10(c.alternatePhone || ''), email: String(c.email || '').trim(), city: String(c.city || '').trim() });
        return;
      }
      fresh.push({
        idx, name, phone: p10,
        alternatePhone: norm10(c.alternatePhone || ''),
        email: String(c.email || '').trim(),
        city: String(c.city || '').trim(),
        selected: true
      });
    });

    let search = '', defSegment = 'Regular', defCity = '', defTeam = '', doClean = true, doMerge = false, autoCustNo = true;
    const modal = document.createElement('div');
    modal.id = 'glContactsReviewModal';
    modal.style.cssText = 'position:fixed;inset:0;z-index:99996;background:rgba(15,23,42,.58);display:flex;align-items:center;justify-content:center;padding:12px';

    const renderList = () => {
      const q = search.trim().toLowerCase();
      const shown = q ? fresh.filter(x => x.name.toLowerCase().includes(q) || x.phone.includes(q)) : fresh;
      const selCount = fresh.filter(x => x.selected).length;

      modal.innerHTML = '<section style="background:#fff;border-radius:14px;width:min(680px,100%);max-height:92vh;display:grid;grid-template-rows:auto auto auto minmax(0,1fr) auto;overflow:hidden;box-shadow:0 20px 50px rgba(0,0,0,.3)">'
        + '<div style="padding:12px 14px;background:linear-gradient(135deg,#0f4c32,#146342);color:#fff;display:flex;justify-content:space-between;align-items:center;gap:8px">'
        + '<div><h2 style="margin:0;font-size:15px;color:#fff">📱 Customer Import Pro — Review &amp; Tag</h2>'
        + '<small style="opacity:.92">✓ ' + fresh.length + ' New · 🔄 ' + mergeable.length + ' Existing · ⚠️ ' + errors.length + ' Skipped/Invalid</small></div>'
        + '<button type="button" id="glCrmImpClose" style="background:rgba(255,255,255,.18);color:#fff;border:none;border-radius:7px;padding:4px 10px;cursor:pointer;font-weight:800">✕</button></div>'

        // Auto-Tag & Cleaner Options Bar
        + '<div style="padding:9px 12px;background:#f4fbf6;border-bottom:1px solid #d7e6dc;display:grid;gap:7px">'
        + '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:6px">'
        + '<label style="display:grid;gap:2px;font-size:10px;font-weight:750;color:#0f4c32">Auto Segment<select id="glImpSeg" style="padding:4px 6px;border-radius:6px;border:1px solid #cbd5ce;font-size:11.5px">' + ['Regular', 'VIP', 'Chit Lead', 'Festival Walk-in', 'Wholesale'].map(s => '<option ' + (s === defSegment ? 'selected' : '') + '>' + s + '</option>').join('') + '</select></label>'
        + '<label style="display:grid;gap:2px;font-size:10px;font-weight:750;color:#0f4c32">Default City<input id="glImpCity" value="' + esc(defCity) + '" placeholder="e.g. Madurai" style="padding:4px 7px;border-radius:6px;border:1px solid #cbd5ce;font-size:11.5px"></label>'
        + '<label style="display:grid;gap:2px;font-size:10px;font-weight:750;color:#0f4c32">Assign Team<select id="glImpTeam" style="padding:4px 6px;border-radius:6px;border:1px solid #cbd5ce;font-size:11.5px">' + ['', 'AK', 'Arjeeth', 'SSJ', 'SSN', 'VKL'].map(t => '<option value="' + t + '" ' + (t === defTeam ? 'selected' : '') + '>' + (t || 'None') + '</option>').join('') + '</select></label>'
        + '</div>'
        + '<div style="display:flex;gap:12px;flex-wrap:wrap;font-size:11px;font-weight:700;color:#334155">'
        + '<label style="display:inline-flex;align-items:center;gap:4px;cursor:pointer"><input type="checkbox" id="glImpClean" ' + (doClean ? 'checked' : '') + '> 🧹 Auto-Clean Names</label>'
        + '<label style="display:inline-flex;align-items:center;gap:4px;cursor:pointer"><input type="checkbox" id="glImpAutoNo" ' + (autoCustNo ? 'checked' : '') + '> 🔢 Auto Customer No.</label>'
        + (mergeable.length ? ('<label style="display:inline-flex;align-items:center;gap:4px;cursor:pointer;color:#0f4c32"><input type="checkbox" id="glImpMerge" ' + (doMerge ? 'checked' : '') + '> 🔄 Fill Missing Fields on ' + mergeable.length + ' Existing</label>') : '')
        + (errors.length ? ('<button type="button" id="glImpErrCsv" style="margin-left:auto;padding:2px 8px;border-radius:6px;border:1px solid #fca5a5;background:#fef2f2;color:#b91c1c;font-size:10.5px;font-weight:750;cursor:pointer">⬇ Error CSV (' + errors.length + ')</button>') : '')
        + '</div></div>'

        // Search & Select All
        + '<div style="padding:8px 12px;border-bottom:1px solid #e4ddd0;display:flex;gap:6px;flex-wrap:wrap;align-items:center">'
        + '<input id="glCrmImpSearch" type="search" value="' + esc(search) + '" placeholder="Search contacts by name or mobile..." style="flex:1;min-width:150px;padding:5px 9px;border:1px solid #d6cfc0;border-radius:7px;font-size:12px">'
        + '<button type="button" id="glCrmImpAll" style="padding:5px 9px;border-radius:7px;border:1px solid #cbd5ce;background:#f4fbf6;color:#0f4c32;font-size:11px;font-weight:750;cursor:pointer">Select All</button>'
        + '<button type="button" id="glCrmImpNone" style="padding:5px 9px;border-radius:7px;border:1px solid #cbd5ce;background:#fff;color:#475569;font-size:11px;font-weight:700;cursor:pointer">Clear</button>'
        + '</div>'

        // Contact Rows
        + '<div style="overflow:auto;padding:4px 0">'
        + (shown.length
            ? shown.slice(0, 300).map(c =>
                '<label style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 12px;border-bottom:1px solid #f1ece2;font-size:12px;cursor:pointer">'
                + '<span style="display:flex;align-items:center;gap:8px;min-width:0"><input type="checkbox" data-ci="' + c.idx + '" ' + (c.selected ? 'checked' : '') + '><b style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(cleanName(c.name, doClean)) + '</b></span>'
                + '<small style="color:#475569;font-family:monospace;white-space:nowrap">' + esc(c.phone) + (c.alternatePhone ? (' / ' + esc(c.alternatePhone)) : '') + '</small>'
                + '</label>'
              ).join('')
            : '<div style="padding:18px;text-align:center;color:#64748b;font-size:12px">' + (mergeable.length ? 'No brand-new contacts — tick "Fill Missing Fields" above to merge ' + mergeable.length + ' existing contacts.' : 'No contacts match your search.') + '</div>')
        + (shown.length > 300 ? ('<div style="padding:8px;text-align:center;font-size:11px;color:#64748b">Showing first 300 of ' + shown.length + ' contacts</div>') : '')
        + '</div>'

        // Footer
        + '<div style="padding:10px 14px;border-top:1px solid #e4ddd0;display:flex;justify-content:space-between;align-items:center;gap:8px;background:#faf9f6">'
        + '<span style="font-size:11.5px;font-weight:750;color:#0f4c32">' + selCount + ' new' + (doMerge && mergeable.length ? (' + ' + mergeable.length + ' merge') : '') + '</span>'
        + '<div style="display:flex;gap:6px"><button type="button" id="glCrmImpCancel" style="padding:6px 12px;border-radius:8px;border:1px solid #cbd5ce;background:#fff;cursor:pointer">Cancel</button>'
        + '<button type="button" id="glCrmImpCommit" class="primary" style="padding:7px 15px;border-radius:8px;background:linear-gradient(135deg,#0f4c32,#146342);color:#fff;border:none;font-weight:800;cursor:pointer">📥 Import Now (' + (selCount + (doMerge ? mergeable.length : 0)) + ')</button></div>'
        + '</div></section>';

      modal.querySelector('#glCrmImpClose').onclick = () => modal.remove();
      modal.querySelector('#glCrmImpCancel').onclick = () => modal.remove();
      modal.querySelector('#glImpSeg').onchange = (e) => { defSegment = e.target.value; };
      modal.querySelector('#glImpCity').oninput = (e) => { defCity = e.target.value; };
      modal.querySelector('#glImpTeam').onchange = (e) => { defTeam = e.target.value; };
      modal.querySelector('#glImpClean').onchange = (e) => { doClean = e.target.checked; renderList(); };
      modal.querySelector('#glImpAutoNo').onchange = (e) => { autoCustNo = e.target.checked; };
      const mChk = modal.querySelector('#glImpMerge'); if (mChk) mChk.onchange = (e) => { doMerge = e.target.checked; renderList(); };
      const eBtn = modal.querySelector('#glImpErrCsv'); if (eBtn) eBtn.onclick = () => downloadErrorCsv(errors);
      const sInp = modal.querySelector('#glCrmImpSearch');
      if (sInp) sInp.oninput = () => { search = sInp.value; renderList(); const n = modal.querySelector('#glCrmImpSearch'); if (n) { n.focus(); n.setSelectionRange(search.length, search.length); } };
      modal.querySelector('#glCrmImpAll').onclick = () => { fresh.forEach(x => x.selected = true); renderList(); };
      modal.querySelector('#glCrmImpNone').onclick = () => { fresh.forEach(x => x.selected = false); renderList(); };
      modal.querySelectorAll('input[data-ci]').forEach(cb => {
        cb.onchange = () => {
          const item = fresh.find(x => String(x.idx) === cb.dataset.ci);
          if (item) item.selected = cb.checked;
          const cnt = fresh.filter(x => x.selected).length + (doMerge ? mergeable.length : 0);
          const commitBtn = modal.querySelector('#glCrmImpCommit');
          if (commitBtn) commitBtn.textContent = '📥 Import Now (' + cnt + ')';
        };
      });
      modal.querySelector('#glCrmImpCommit').onclick = () => {
        const toAdd = fresh.filter(x => x.selected);
        if (!toAdd.length && !(doMerge && mergeable.length)) return;
        if (typeof db !== 'undefined' && Array.isArray(db.customers)) {
          const nowIso = new Date().toISOString();
          const batchId = 'gimp-' + Date.now();
          let seq = getNextCustomerNoSeq();
          const addedIds = [];
          toAdd.forEach(c => {
            const id = (crypto.randomUUID ? crypto.randomUUID() : ('cust-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6)));
            addedIds.push(id);
            db.customers.push({
              id,
              customerNo: autoCustNo ? ('C-' + (seq++)) : '',
              name: cleanName(c.name, doClean),
              phone: c.phone,
              mobile: c.phone,
              whatsapp: c.phone,
              alternatePhone: c.alternatePhone || '',
              email: c.email || '',
              city: c.city || defCity.trim(),
              segment: defSegment,
              team: defTeam,
              address: '',
              openingAmount: 0,
              importedFrom: sourceLabel,
              importBatchId: batchId,
              notes: sourceLabel === 'google_contacts' ? 'Imported from Google/Phone Contacts' : ('Bulk Imported (' + sourceLabel + ')'),
              createdAt: nowIso,
              updatedAt: nowIso
            });
          });
          let mergedCount = 0;
          if (doMerge && mergeable.length) {
            mergeable.forEach(m => {
              const ex = db.customers.find(x => String(x.id) === String(m.existingId));
              if (!ex) return;
              let ch = false;
              if (!ex.alternatePhone && m.alternatePhone) { ex.alternatePhone = m.alternatePhone; ch = true; }
              if (!ex.email && m.email) { ex.email = m.email; ch = true; }
              if (!ex.city && (m.city || defCity.trim())) { ex.city = m.city || defCity.trim(); ch = true; }
              if (!ex.segment && defSegment) { ex.segment = defSegment; ch = true; }
              if (ch) { ex.updatedAt = nowIso; mergedCount++; }
            });
          }
          if (addedIds.length) {
            saveImportBatch({ id: batchId, kind: 'cust-import-batch', source: sourceLabel, count: addedIds.length, mergedCount, ids: addedIds, at: nowIso });
          }
          if (typeof save === 'function') save();
          modal.remove();
          if (typeof render === 'function') render();
          if (typeof say === 'function') say('✓ Imported ' + addedIds.length + ' contacts' + (mergedCount ? (' & merged ' + mergedCount + ' existing') : '') + '!');
        }
      };
    };

    renderList();
    document.body.appendChild(modal);
  }

  // Quick Copy-Paste & Batch History Hub Modal
  window.glOpenCustomerImportHub = function () {
    document.getElementById('glCustImportHubModal')?.remove();
    const batches = getImportBatches();
    const modal = document.createElement('div');
    modal.id = 'glCustImportHubModal';
    modal.style.cssText = 'position:fixed;inset:0;z-index:99995;background:rgba(15,23,42,.58);display:flex;align-items:center;justify-content:center;padding:12px';
    modal.innerHTML = '<section style="background:#fff;border-radius:14px;width:min(620px,100%);max-height:90vh;overflow:auto;padding:15px;display:grid;gap:12px;box-shadow:0 20px 50px rgba(0,0,0,.3)">'
      + '<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #e4ddd0;padding-bottom:8px"><div><h2 style="margin:0;color:#0f4c32;font-size:16px">⚡ Customer Import Pro Hub</h2><small style="color:#64748b">Google/Phone Contacts · Quick Copy-Paste · VCF Upload · Batch Undo</small></div><button type="button" onclick="document.getElementById(\'glCustImportHubModal\')?.remove()" style="padding:4px 10px;border-radius:7px;border:1px solid #cbd5ce;background:#fff;cursor:pointer;font-weight:800">✕</button></div>'
      + '<div style="display:flex;gap:7px;flex-wrap:wrap">'
      + '<button type="button" onclick="document.getElementById(\'glCustImportHubModal\')?.remove();glStartPhoneContactImport()" style="flex:1;min-width:170px;padding:9px 12px;border-radius:9px;background:linear-gradient(135deg,#0f4c32,#15803d);color:#fff;border:none;font-weight:800;font-size:12px;cursor:pointer">📱 Direct Phone / Google Contacts</button>'
      + '<button type="button" id="glHubVcfBtn" style="flex:1;min-width:150px;padding:9px 12px;border-radius:9px;border:1.5px solid #0f4c32;background:#ecfdf5;color:#0f4c32;font-weight:750;font-size:12px;cursor:pointer">📇 Upload Google .VCF File</button>'
      + '</div>'
      + '<div style="background:#faf9f6;border:1px solid #e4ddd0;border-radius:10px;padding:10px;display:grid;gap:7px">'
      + '<b style="font-size:12.5px;color:#0f4c32">📋 Quick Copy-Paste from Excel / WhatsApp</b>'
      + '<textarea id="glHubPasteBox" rows="4" placeholder="Paste one per line (e.g.)&#10;Karthik Sundaram, 9876543210, Madurai&#10;Meena Devi, 9840012345, Theni" style="padding:7px 9px;border:1px solid #d6cfc0;border-radius:7px;font-size:12px"></textarea>'
      + '<button type="button" id="glHubPasteGo" class="primary" style="justify-self:start;padding:6px 14px;border-radius:8px;font-size:12px;font-weight:750">🔍 Validate &amp; Preview Pasted Contacts</button>'
      + '</div>'
      + '<div style="display:grid;gap:6px"><b style="font-size:12.5px;color:#0f4c32">↩️ Recent Import Batches (' + batches.length + ')</b>'
      + (batches.length
          ? batches.slice(0, 6).map(b => '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 9px;border:1px solid #e4ddd0;border-radius:8px;font-size:11.5px"><div><b>' + esc(b.source === 'google_contacts' ? '📱 Google / Phone Contacts' : '📋 Bulk Import') + '</b> · ' + (b.count || 0) + ' added<div style="font-size:10px;color:#64748b">' + esc(String(b.at || '').slice(0, 16).replace('T', ' ')) + '</div></div><button type="button" onclick="glUndoImportBatch(\'' + esc(b.id) + '\')" style="padding:4px 9px;border-radius:6px;border:1px solid #fca5a5;background:#fef2f2;color:#b91c1c;font-size:11px;font-weight:750;cursor:pointer">↩ Undo Batch</button></div>').join('')
          : '<small style="color:#64748b">No import batches recorded yet.</small>')
      + '</div></section>';

    modal.querySelector('#glHubVcfBtn').onclick = () => {
      const inp = document.createElement('input');
      inp.type = 'file'; inp.accept = '.vcf,text/vcard,text/x-vcard';
      inp.onchange = () => {
        const file = inp.files?.[0]; if (!file) return;
        const r = new FileReader();
        r.onload = () => { modal.remove(); openContactsReviewModal(parseVcfText(r.result), 'google_contacts'); };
        r.readAsText(file);
      };
      inp.click();
    };
    modal.querySelector('#glHubPasteGo').onclick = () => {
      const txt = modal.querySelector('#glHubPasteBox')?.value || '';
      const parsed = parsePastedText(txt);
      if (!parsed.length) return typeof say === 'function' && say('Paste at least 1 name & 10-digit mobile number.');
      modal.remove();
      openContactsReviewModal(parsed, 'paste');
    };
    document.body.appendChild(modal);
  };

  window.glUndoImportBatch = async function (batchId) {
    if (typeof db === 'undefined' || !Array.isArray(db.customers)) return;
    const b = getImportBatches().find(x => x.id === batchId);
    if (!b) return;
    const ids = new Set(Array.isArray(b.ids) ? b.ids.map(String) : []);
    if (typeof glModalConfirm === 'function' && !(await glModalConfirm('Undo this import batch and delete its ' + ids.size + ' contacts?'))) return;
    if (!Array.isArray(db.deletedCustomerIds)) db.deletedCustomerIds = [];
    ids.forEach(id => { if (!db.deletedCustomerIds.includes(id)) db.deletedCustomerIds.push(id); });
    db.customers = db.customers.filter(c => !ids.has(String(c.id)));
    db.retailDocuments = (db.retailDocuments || []).filter(d => d.id !== batchId);
    if (typeof save === 'function') save();
    document.getElementById('glCustImportHubModal')?.remove();
    if (typeof render === 'function') render();
    if (typeof say === 'function') say('↩ Undid import batch (' + ids.size + ' contacts removed).');
  };

  window.glDeleteGoogleContact = async function (id, name) {
    if (!id || typeof db === 'undefined' || !Array.isArray(db.customers)) return;
    if (typeof glModalConfirm === 'function' && !(await glModalConfirm('Delete Google-imported contact "' + (name || 'Customer') + '"?'))) return;
    if (!Array.isArray(db.deletedCustomerIds)) db.deletedCustomerIds = [];
    if (!db.deletedCustomerIds.includes(String(id))) db.deletedCustomerIds.push(String(id));
    db.customers = db.customers.filter(c => String(c.id) !== String(id));
    if (typeof save === 'function') save();
    if (typeof render === 'function') render();
    if (typeof say === 'function') say('Deleted contact: ' + (name || 'Customer'));
  };

  window.glDeleteAllGoogleContacts = async function () {
    if (typeof db === 'undefined' || !Array.isArray(db.customers)) return;
    const gList = db.customers.filter(c => c && (c.importedFrom === 'google_contacts' || c.notes === 'Imported from Google/Phone Contacts'));
    if (!gList.length) return typeof say === 'function' && say('No Google-imported contacts found.');
    if (typeof glModalConfirm === 'function' && !(await glModalConfirm('Delete all ' + gList.length + ' highlighted Google-imported contacts? (Existing customers are untouched.)'))) return;
    if (!Array.isArray(db.deletedCustomerIds)) db.deletedCustomerIds = [];
    const delSet = new Set(gList.map(c => String(c.id)));
    delSet.forEach(id => { if (!db.deletedCustomerIds.includes(id)) db.deletedCustomerIds.push(id); });
    db.customers = db.customers.filter(c => !delSet.has(String(c.id)));
    if (typeof save === 'function') save();
    if (typeof render === 'function') render();
    if (typeof say === 'function') say('✓ Deleted ' + gList.length + ' Google-imported contacts.');
  };

  window.glOnAndroidContactsLoaded = function (b64Json) {
    try {
      const bin = atob(String(b64Json || ''));
      const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
      const text = new TextDecoder('utf-8').decode(bytes);
      const list = JSON.parse(text);
      openContactsReviewModal(Array.isArray(list) ? list : [], 'google_contacts');
    } catch (e) {
      if (typeof say === 'function') say('Could not parse phone contacts: ' + (e?.message || e));
    }
  };

  window.glOnAndroidContactsError = function (msg) {
    if (typeof say === 'function') say(msg || 'Contacts permission required to import phone contacts.');
  };

  window.glStartPhoneContactImport = async function () {
    if (window.GoldleafContacts && typeof window.GoldleafContacts.fetchAllContacts === 'function') {
      if (typeof say === 'function') say('📱 Reading Google / Phone contacts from your device…');
      window.GoldleafContacts.fetchAllContacts();
      return;
    }
    if (navigator.contacts && typeof navigator.contacts.select === 'function') {
      try {
        const picked = await navigator.contacts.select(['name', 'tel', 'email'], { multiple: true });
        const list = (picked || []).map(p => ({
          name: (Array.isArray(p.name) ? p.name[0] : p.name) || '',
          phone: (Array.isArray(p.tel) ? p.tel[0] : p.tel) || '',
          alternatePhone: (Array.isArray(p.tel) && p.tel[1]) ? p.tel[1] : '',
          email: (Array.isArray(p.email) ? p.email[0] : p.email) || ''
        }));
        if (list.length) openContactsReviewModal(list, 'google_contacts');
        return;
      } catch (_) {}
    }
    window.glOpenCustomerImportHub();
  };
})();
