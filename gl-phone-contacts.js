/* ============================================================================
   GOLDLEAF ERP — DIRECT GOOGLE / PHONE CONTACTS IMPORTER (v2.39.61)
   1. Native Android APK (GoldleafContacts.fetchAllContacts via READ_CONTACTS)
   2. Android Chrome Contact Picker API (navigator.contacts.select)
   3. Google Contacts .vcf (vCard) Upload (Desktop / iOS / Fallback)
   + Smart Review, Deduplication & Selective Import Modal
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

  function getExistingPhoneSet() {
    const set = new Set();
    const list = (typeof db !== 'undefined' && Array.isArray(db.customers)) ? db.customers : [];
    list.forEach(c => {
      [c.phone, c.mobile, c.whatsapp, c.alternatePhone].forEach(p => {
        const p10 = norm10(p);
        if (p10) set.add(p10);
      });
    });
    return set;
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
      if (name && nums.length) {
        out.push({ name, phone: nums[0], alternatePhone: nums[1] || '', email });
      }
    });
    return out;
  }

  function openContactsReviewModal(rawContacts) {
    document.getElementById('glContactsReviewModal')?.remove();
    const existing = getExistingPhoneSet();
    const seen = new Set();
    const fresh = [];
    let skippedDup = 0;

    (rawContacts || []).forEach((c, idx) => {
      const p10 = norm10(c.phone);
      const name = String(c.name || '').trim();
      if (!name || !p10) return;
      if (existing.has(p10) || seen.has(p10)) { skippedDup++; return; }
      seen.add(p10);
      fresh.push({
        idx,
        name,
        phone: p10,
        alternatePhone: norm10(c.alternatePhone || ''),
        email: String(c.email || '').trim(),
        selected: true
      });
    });

    if (!fresh.length) {
      if (typeof say === 'function') say('All ' + skippedDup + ' valid contacts are already in your Customer Register!');
      return;
    }

    let search = '';
    const modal = document.createElement('div');
    modal.id = 'glContactsReviewModal';
    modal.style.cssText = 'position:fixed;inset:0;z-index:99996;background:rgba(15,23,42,.58);display:flex;align-items:center;justify-content:center;padding:12px';

    const renderList = () => {
      const q = search.trim().toLowerCase();
      const shown = q ? fresh.filter(x => x.name.toLowerCase().includes(q) || x.phone.includes(q)) : fresh;
      const selCount = fresh.filter(x => x.selected).length;

      modal.innerHTML = '<section style="background:#fff;border-radius:14px;width:min(620px,100%);max-height:90vh;display:grid;grid-template-rows:auto auto minmax(0,1fr) auto;overflow:hidden;box-shadow:0 20px 50px rgba(0,0,0,.3)">'
        + '<div style="padding:12px 14px;background:linear-gradient(135deg,#0f4c32,#146342);color:#fff;display:flex;justify-content:space-between;align-items:center;gap:8px">'
        + '<div><h2 style="margin:0;font-size:15px;color:#fff">📱 Import Google / Phone Contacts</h2>'
        + '<small style="opacity:.9">' + fresh.length + ' new contacts found · ' + skippedDup + ' duplicates auto-skipped</small></div>'
        + '<button type="button" id="glCrmImpClose" style="background:rgba(255,255,255,.18);color:#fff;border:none;border-radius:7px;padding:4px 10px;cursor:pointer;font-weight:800">✕</button></div>'
        + '<div style="padding:9px 12px;border-bottom:1px solid #e4ddd0;display:flex;gap:6px;flex-wrap:wrap;align-items:center">'
        + '<input id="glCrmImpSearch" type="search" value="' + esc(search) + '" placeholder="Filter by name or mobile..." style="flex:1;min-width:160px;padding:6px 9px;border:1px solid #d6cfc0;border-radius:7px;font-size:12px">'
        + '<button type="button" id="glCrmImpAll" style="padding:5px 9px;border-radius:7px;border:1px solid #cbd5ce;background:#f4fbf6;color:#0f4c32;font-size:11px;font-weight:750;cursor:pointer">Select All</button>'
        + '<button type="button" id="glCrmImpNone" style="padding:5px 9px;border-radius:7px;border:1px solid #cbd5ce;background:#fff;color:#475569;font-size:11px;font-weight:700;cursor:pointer">Clear</button>'
        + '</div>'
        + '<div style="overflow:auto;padding:4px 0">'
        + shown.slice(0, 300).map(c =>
            '<label style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 12px;border-bottom:1px solid #f1ece2;font-size:12px;cursor:pointer">'
            + '<span style="display:flex;align-items:center;gap:8px;min-width:0"><input type="checkbox" data-ci="' + c.idx + '" ' + (c.selected ? 'checked' : '') + '><b style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(c.name) + '</b></span>'
            + '<small style="color:#475569;font-family:monospace;white-space:nowrap">' + esc(c.phone) + (c.alternatePhone ? (' / ' + esc(c.alternatePhone)) : '') + '</small>'
            + '</label>'
          ).join('')
        + (shown.length > 300 ? ('<div style="padding:8px;text-align:center;font-size:11px;color:#64748b">Showing first 300 of ' + shown.length + ' contacts (all selected will be imported)</div>') : '')
        + '</div>'
        + '<div style="padding:10px 14px;border-top:1px solid #e4ddd0;display:flex;justify-content:space-between;align-items:center;gap:8px;background:#faf9f6">'
        + '<span style="font-size:11.5px;font-weight:750;color:#0f4c32">' + selCount + ' selected</span>'
        + '<div style="display:flex;gap:6px"><button type="button" id="glCrmImpCancel" style="padding:6px 12px;border-radius:8px;border:1px solid #cbd5ce;background:#fff;cursor:pointer">Cancel</button>'
        + '<button type="button" id="glCrmImpCommit" class="primary" style="padding:7px 15px;border-radius:8px;background:linear-gradient(135deg,#0f4c32,#146342);color:#fff;border:none;font-weight:800;cursor:pointer">📥 Import ' + selCount + ' Contacts</button></div>'
        + '</div></section>';

      modal.querySelector('#glCrmImpClose').onclick = () => modal.remove();
      modal.querySelector('#glCrmImpCancel').onclick = () => modal.remove();
      const sInp = modal.querySelector('#glCrmImpSearch');
      if (sInp) {
        sInp.oninput = () => { search = sInp.value; renderList(); const nInp = modal.querySelector('#glCrmImpSearch'); if (nInp) { nInp.focus(); nInp.setSelectionRange(search.length, search.length); } };
      }
      modal.querySelector('#glCrmImpAll').onclick = () => { fresh.forEach(x => x.selected = true); renderList(); };
      modal.querySelector('#glCrmImpNone').onclick = () => { fresh.forEach(x => x.selected = false); renderList(); };
      modal.querySelectorAll('input[data-ci]').forEach(cb => {
        cb.onchange = () => {
          const item = fresh.find(x => String(x.idx) === cb.dataset.ci);
          if (item) item.selected = cb.checked;
          const cnt = fresh.filter(x => x.selected).length;
          const commitBtn = modal.querySelector('#glCrmImpCommit');
          if (commitBtn) commitBtn.textContent = '📥 Import ' + cnt + ' Contacts';
        };
      });
      modal.querySelector('#glCrmImpCommit').onclick = () => {
        const toAdd = fresh.filter(x => x.selected);
        if (!toAdd.length) return;
        if (typeof db !== 'undefined' && Array.isArray(db.customers)) {
          const nowIso = new Date().toISOString();
          const batchId = 'gimp-' + Date.now();
          toAdd.forEach(c => {
            db.customers.push({
              id: (crypto.randomUUID ? crypto.randomUUID() : ('cust-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6))),
              name: c.name,
              phone: c.phone,
              mobile: c.phone,
              whatsapp: c.phone,
              alternatePhone: c.alternatePhone || '',
              email: c.email || '',
              city: '',
              address: '',
              openingAmount: 0,
              importedFrom: 'google_contacts',
              importBatchId: batchId,
              notes: 'Imported from Google/Phone Contacts',
              createdAt: nowIso,
              updatedAt: nowIso
            });
          });
          if (typeof save === 'function') save();
          modal.remove();
          if (typeof render === 'function') render();
          if (typeof say === 'function') say('✓ Imported ' + toAdd.length + ' Google/Phone contacts (highlighted with 📱 Google badge & Delete option)!');
        }
      };
    };

    renderList();
    document.body.appendChild(modal);
  }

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
      openContactsReviewModal(Array.isArray(list) ? list : []);
    } catch (e) {
      if (typeof say === 'function') say('Could not parse phone contacts: ' + (e?.message || e));
    }
  };

  window.glOnAndroidContactsError = function (msg) {
    if (typeof say === 'function') say(msg || 'Contacts permission required to import phone contacts.');
  };

  window.glStartPhoneContactImport = async function () {
    // 1. Native Goldleaf Android APK (Direct 1-Tap ALL Google/Phone Contacts)
    if (window.GoldleafContacts && typeof window.GoldleafContacts.fetchAllContacts === 'function') {
      if (typeof say === 'function') say('📱 Reading Google / Phone contacts from your device…');
      window.GoldleafContacts.fetchAllContacts();
      return;
    }
    // 2. Android Chrome Native Contact Picker API
    if (navigator.contacts && typeof navigator.contacts.select === 'function') {
      try {
        const picked = await navigator.contacts.select(['name', 'tel', 'email'], { multiple: true });
        const list = (picked || []).map(p => ({
          name: (Array.isArray(p.name) ? p.name[0] : p.name) || '',
          phone: (Array.isArray(p.tel) ? p.tel[0] : p.tel) || '',
          alternatePhone: (Array.isArray(p.tel) && p.tel[1]) ? p.tel[1] : '',
          email: (Array.isArray(p.email) ? p.email[0] : p.email) || ''
        }));
        if (list.length) openContactsReviewModal(list);
        return;
      } catch (_) {}
    }
    // 3. Universal Fallback: Google Contacts .vcf (vCard) Upload
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = '.vcf,text/vcard,text/x-vcard';
    inp.onchange = () => {
      const file = inp.files?.[0]; if (!file) return;
      const r = new FileReader();
      r.onload = () => openContactsReviewModal(parseVcfText(r.result));
      r.readAsText(file);
    };
    inp.click();
  };

  function injectPhoneContactsButton() {
    try {
      const appEl = document.getElementById('app');
      if (!appEl || document.getElementById('glImportGoogleContactsBtn')) return;
      const uploadBtn = Array.from(appEl.querySelectorAll('button')).find(b => /Upload Customers|rcoImportCustomerCsv/i.test((b.textContent || '') + ' ' + (b.getAttribute('onclick') || '')));
      const regHead = !uploadBtn ? Array.from(appEl.querySelectorAll('section.panel h2')).find(h => /Customer register|Register a customer|வாடிக்கையாளர் பதிவு/i.test(h.textContent || '')) : null;
      const anchor = uploadBtn || regHead;
      if (!anchor || !anchor.parentElement) return;
      const btn = document.createElement('button');
      btn.id = 'glImportGoogleContactsBtn';
      btn.type = 'button';
      btn.onclick = () => window.glStartPhoneContactImport();
      btn.style.cssText = 'display:inline-flex;align-items:center;gap:5px;padding:6px 12px;margin-left:6px;border-radius:8px;border:1.5px solid #0f4c32;background:linear-gradient(135deg,#0f4c32,#15803d);color:#ffffff;font-weight:750;font-size:11.5px;cursor:pointer;box-shadow:0 2px 6px rgba(15,76,50,.2)';
      btn.textContent = '📱 Import Phone / Google Contacts';
      if (uploadBtn) uploadBtn.parentElement.insertBefore(btn, uploadBtn.nextSibling);
      else regHead.appendChild(btn);
    } catch (_) {}
  }

  const hookRender = () => {
    if (typeof window.render !== 'function' || window.__glPhoneContactsHooked) return;
    window.__glPhoneContactsHooked = true;
    const orig = window.render;
    window.render = function () {
      const out = orig.apply(this, arguments);
      setTimeout(injectPhoneContactsButton, 80);
      return out;
    };
  };

  hookRender();
  window.addEventListener('DOMContentLoaded', () => { hookRender(); setTimeout(injectPhoneContactsButton, 400); });
  setInterval(injectPhoneContactsButton, 1800);
})();
