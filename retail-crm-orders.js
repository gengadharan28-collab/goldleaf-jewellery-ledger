// Retail-only Order Tracking, CRM (8 modules), Customer Registration + 360 View, and Supplier Registration + View.
(function(){
  const RCO_STATES = ['TAMIL NADU','KERALA','KARNATAKA','ANDHRA PRADESH','TELANGANA','PUDUCHERRY','MAHARASHTRA','DELHI','GUJARAT','OTHER'];
  const RCO_ORNS = ['Gold','Silver','Diamond','Alloy','Stone','Platinum','Gift Item'];
  const RCO_LEAD_STATUS = ['Under Review','Open','In Follow-up','Converted','Lost'];
  const RCO_LEAD_SOURCES = ['Walk-in','YouTube','Instagram','Email','Referral','Web','Phone','Chat','Blogs','Display Ads','Events','Webinar','Visitor','Estimation','Other'];
  const RCO_DISPLAY_GROUPS = {
    'Document Details': [['estimate','Estimate']],
    'Item Details': [['tagging','Tagging'],['productGroup','Product Group'],['model','Model'],['stoneWt','Stone Weight'],['wst','Wst'],['stoneAmt','Stone Amount']],
    'Diamond': [['diaPcs','Diamond Pcs'],['diaCarat','Diamond Carat'],['diaRate','Diamond Rate'],['diaAmt','Diamond Amt'],['diaCert','Diamond Certificate Charges']],
    'Quantity & Weight': [['less','Less'],['netWt','Net Weight'],['chitWt','Chit Wt']],
    'Charges': [['mc','MC']],
    'Old Jewel': [['oldJewel','Old Jewel Purchase']],
    'Amounts': [['goldRate','Gold Rate'],['silverRate','Silver Rate']],
    'Chit': [['chit','Chit']],
    'Dates & Status': [['deliveryDate','Delivery Date'],['orderRef','Order Tracking Reference']],
    'Other': [['huid','HUID'],['skin','Skin'],['size','Length/Size'],['salesReturn','Sales Return'],['salesPerson','Sales Person']]
  };

  window.rcoState = window.rcoState || {
    orderTab: 'All', orderFilterOpen: false, orderDetailMode: false, orderShowForm: false, orderEditId: '', orderViewId: '', orderViewTab: 'Details',
    expandedOrders: new Set(),
    orderDisplay: JSON.parse(localStorage.getItem('goldleaf-order-display') || '{"oldJewel":true,"chit":true,"huid":true,"deliveryDate":true,"mc":true,"wst":true,"netWt":true}'),
    orderFilter: { q:'', dateBy:'orderDate', from:'', to:'', supplierId:'', ornament:'All', product:'', salesPerson:'' },
    repairSearch: '', repairStatusFilter: 'All', repairDueFrom: '', repairDueTo: '', repairColumnsOpen: false, repairFiltersOpen: false, repairReceivedFrom: '', repairReceivedTo: '', repairMetal: '', repairService: '', hiddenRepairColumns: new Set(),
    crmTab: 'Leads', crmShowForm: false, crmEditId: '', crmFilterOpen: false, crmSearch: '', callTypeFilter: 'All',
    calMonth: new Date().toISOString().slice(0,7),
    custViewId: '', custViewTab: 'Details', custEditId: '', custShowForm: false, custSearch: '', custFilterOpen: false,
    custFilter: { city:'', team:'', group:'', gender:'', segment:'', dnd:'', verified:'' },
    supViewId: '', supViewTab: 'Details', supEditId: '', supShowForm: false, supSearch: '', supFilterOpen: false,
    supFilter: { ornament:'', businessType:'', city:'' }
  };

  const docs = (type) => {
    if(typeof rcEnsure === 'function') rcEnsure();
    return (db.retailDocuments||[]).filter(d=>d&&(d.kind===type||d.type===type));
  };
  const saveDoc = (type, doc) => {
    if(window.rcSaveDoc) return window.rcSaveDoc(type, doc);
    if(!Array.isArray(db.retailDocuments)) db.retailDocuments=[];
    const now = new Date().toISOString();
    const clean = Object.assign({}, doc);
    if(!clean.id) delete clean.id;
    const row = Object.assign({ id: crypto.randomUUID(), type, accountType: 'customer', createdAt: doc.createdAt || now, updatedAt: now }, clean, { type, updatedAt: now });
    if(typeof RC_SQL_KINDS !== 'undefined' && RC_SQL_KINDS.has(type)) row.kind = type; else delete row.kind;
    if(Array.isArray(db.deletedRetailDocumentIds)){
      db.deletedRetailDocumentIds = db.deletedRetailDocumentIds.filter(id => String(id) !== String(row.id));
    }
    if(type === 'retail-order' && row.orderNo){
      // Remove any older duplicate clones with the same orderNo so the updated order with receipts always wins
      db.retailDocuments = db.retailDocuments.filter(x => {
        if(!x) return false;
        if(x.id !== row.id && (x.kind === 'retail-order' || x.type === 'retail-order') && String(x.orderNo || '').trim().toLowerCase() === String(row.orderNo).trim().toLowerCase()){
          if(!Array.isArray(db.deletedRetailDocumentIds)) db.deletedRetailDocumentIds = [];
          if(x.id && !db.deletedRetailDocumentIds.includes(String(x.id))) db.deletedRetailDocumentIds.push(String(x.id));
          return false;
        }
        return true;
      });
    }
    const idx = db.retailDocuments.findIndex(x=>x&&x.id===row.id);
    const prevRec = idx >= 0 ? JSON.parse(JSON.stringify(db.retailDocuments[idx])) : null;
    if(idx<0) db.retailDocuments.unshift(row); else db.retailDocuments[idx] = row;
    if(typeof rcEnsure === 'function') rcEnsure();
    save();
    if(typeof window.glPushRecordChange === 'function'){
      const modMap = { 'retail-order':'Order', 'retail-repair':'Repair', 'crm-lead':'CRM Lead', 'crm-visit':'Customer Visit', 'crm-call':'Call Log', 'crm-voucher':'Gift Voucher', 'crm-followup':'Follow-up' };
      const routeMap = { 'retail-order':'Order Tracking', 'retail-repair':'Repair', 'crm-lead':'CRM', 'crm-visit':'CRM', 'crm-call':'CRM', 'crm-voucher':'CRM', 'crm-followup':'CRM' };
      const cName = row.customerName || (row.customerId && typeof accountName==='function' ? accountName(row.customerId,'customer') : '') || row.name || '';
      window.glPushRecordChange({
        module: modMap[type] || type,
        action: prevRec ? 'Edited' : 'Created',
        docNo: row.orderNo || row.repairNo || row.code || row.documentNo || row.id.slice(0,8),
        partyName: cName,
        oldAmt: prevRec ? n(prevRec.netAmount ?? prevRec.totalCharge ?? prevRec.amount) : null,
        newAmt: n(row.netAmount ?? row.totalCharge ?? row.amount),
        oldWt: prevRec ? n(prevRec.grossWt ?? prevRec.weight) : null,
        newWt: n(row.grossWt ?? row.weight),
        extra: row.status ? ('Status: ' + row.status) : '',
        route: routeMap[type] || 'Order Tracking',
        undo: { collection: 'retailDocuments', id: row.id, actionType: prevRec ? 'restore' : 'remove', prevRecord: prevRec }
      });
    }
    return row;
  };
  const delDoc = (type, id) => {
    if(type==='crm-voucher'&&rbCustomerSales().some(sale=>sale.giftVoucherId===id))return say('This voucher is linked to a saved sales bill.');
    if(window.rcDeleteDoc) return window.rcDeleteDoc(type, id);
    const target = (db.retailDocuments||[]).find(x=>x&&x.id===id);
    const prevTarget = target ? JSON.parse(JSON.stringify(target)) : null;
    const matchOrderNo = type==='retail-order' && target?.orderNo ? target.orderNo : '';
    if(!Array.isArray(db.deletedRetailDocumentIds)) db.deletedRetailDocumentIds = [];
    (db.retailDocuments||[]).forEach(x => {
      if(x && (x.id===id || (matchOrderNo && x.orderNo===matchOrderNo))){
        if(x.id && !db.deletedRetailDocumentIds.includes(String(x.id))) db.deletedRetailDocumentIds.push(String(x.id));
      }
    });
    db.retailDocuments = (db.retailDocuments||[]).filter(x=>x&&x.id!==id&&!(matchOrderNo&&x.orderNo===matchOrderNo));
    save();
    if(prevTarget && typeof window.glPushRecordChange === 'function'){
      const modMap = { 'retail-order':'Order', 'retail-repair':'Repair', 'crm-lead':'CRM Lead', 'crm-visit':'Customer Visit', 'crm-call':'Call Log', 'crm-voucher':'Gift Voucher', 'crm-followup':'Follow-up' };
      const cName = prevTarget.customerName || (prevTarget.customerId && typeof accountName==='function' ? accountName(prevTarget.customerId,'customer') : '') || prevTarget.name || '';
      window.glPushRecordChange({
        module: modMap[type] || type,
        action: 'Deleted',
        docNo: prevTarget.orderNo || prevTarget.repairNo || prevTarget.code || id.slice(0,8),
        partyName: cName,
        newAmt: n(prevTarget.netAmount ?? prevTarget.totalCharge ?? prevTarget.amount),
        route: type==='retail-repair' ? 'Repair' : type.startsWith('crm-') ? 'CRM' : 'Order Tracking',
        undo: { collection: 'retailDocuments', id, actionType: 'restore', prevRecord: prevTarget }
      });
    }
  };
  const opts = (arr, cur, emptyLabel) => (emptyLabel!==undefined?'<option value="">'+esc(emptyLabel)+'</option>':'') + arr.map(v=>'<option value="'+esc(v)+'" '+(String(cur||'')===String(v)?'selected':'')+'>'+esc(v)+'</option>').join('');
  const custOpts = (cur, empty='-- Select Customer --') => '<option value="">'+esc(empty)+'</option>' + (db.customers||[]).map(c=>'<option value="'+esc(c.id)+'" '+(c.id===cur?'selected':'')+'>'+esc(c.name)+(c.phone?' · '+esc(c.phone):'')+'</option>').join('');
  const supOpts = (cur, empty='-- Select Supplier --') => '<option value="">'+esc(empty)+'</option>' + (db.retailSuppliers||[]).map(s=>'<option value="'+esc(s.id)+'" '+(s.id===cur?'selected':'')+'>'+esc(s.name)+'</option>').join('');
  const prodOpts = (cur) => {
    const names = [...new Set([...docs('retail-product').map(p=>p.name), ...(db.products||[])].filter(Boolean))];
    if(cur && !names.includes(cur)) names.unshift(cur);
    return '<option value="">-- Select Product --</option>' + names.map(name=>'<option value="'+esc(name)+'" '+(name===cur?'selected':'')+'>'+esc(name)+'</option>').join('');
  };
  const defaultGold22Rate = () => n(db.rates?.gold22) || (typeof v2RateForPurity==='function' ? n(v2RateForPurity(22)) : 0) || Math.round(n(db.rates?.gold24)*22/24*100)/100 || 0;
  const todayStr = () => new Date().toISOString().slice(0,10);

  // ======================== 1. ORDER TRACKING ========================
  window.rcoOpenOrderForm = (id='') => { rcoState.orderEditId = id; rcoState.orderViewId = ''; rcoState.orderShowForm = true; render(); };
  window.rcoCloseOrderForm = () => { rcoState.orderShowForm = false; rcoState.orderEditId = ''; render(); };
  window.rcoToggleOrderExpand = (id) => { if(rcoState.expandedOrders.has(id)) rcoState.expandedOrders.delete(id); else rcoState.expandedOrders.add(id); render(); };
  window.rcoSetOrderTab = (tab) => { rcoState.orderTab = tab; render(); };
  window.rcoViewOrder = (id) => { rcoState.orderViewId = id; rcoState.orderViewTab = 'Details'; render(); };
  window.rcoCloseOrderView = () => { rcoState.orderViewId = ''; render(); };

  window.rcoOpenDisplayCustomizer = () => {
    document.getElementById('rcoDisplayModal')?.remove();
    let html = '<div id="rcoDisplayModal" class="retail-modal-backdrop" role="dialog" aria-modal="true"><section class="retail-modal" style="max-width:780px">'
      + '<div class="retail-modal-head"><div><h2>Customize Order Columns & Fields</h2><p>Select fields to show in Order Tracking creation</p></div><button type="button" onclick="document.getElementById(\'rcoDisplayModal\').remove()">Close</button></div>'
      + '<div class="rco-display-cols">';
    for(const [grp, items] of Object.entries(RCO_DISPLAY_GROUPS)){
      html += '<div class="rco-display-group"><h4>'+esc(grp)+'</h4>';
      for(const [k, lbl] of items){
        html += '<label><input type="checkbox" data-disp-key="'+esc(k)+'" '+(rcoState.orderDisplay[k]?'checked':'')+'> <span>'+esc(lbl)+'</span></label>';
      }
      html += '</div>';
    }
    html += '</div><div class="retail-modal-actions"><button type="button" class="primary" onclick="rcoSaveDisplayCustomizer()">Apply Columns</button></div></section></div>';
    document.body.insertAdjacentHTML('beforeend', html);
  };
  window.rcoSaveDisplayCustomizer = () => {
    document.querySelectorAll('#rcoDisplayModal [data-disp-key]').forEach(cb => { rcoState.orderDisplay[cb.dataset.dispKey] = cb.checked; });
    localStorage.setItem('goldleaf-order-display', JSON.stringify(rcoState.orderDisplay));
    document.getElementById('rcoDisplayModal')?.remove();
    render();
  };

  window.rcoAddOrderRow = () => {
    const tb = document.getElementById('rcoOrderItemsBody'); if(!tb) return;
    tb.insertAdjacentHTML('beforeend', rcoOrderRowMarkup({}));
    rcoRecalcOrder();
  };
  window.rcoAddOrderReceiptRow = () => {
    const tb = document.getElementById('rcoOrderReceiptsBody'); if(!tb) return;
    tb.insertAdjacentHTML('beforeend', rcoOrderReceiptMarkup({}));
    rcoRecalcOrder();
  };
  window.rcoAddOrderOldJewelRow = () => {
    const tb = document.getElementById('rcoOrderOldBody'); if(!tb) return;
    tb.insertAdjacentHTML('beforeend', rcoOrderOldMarkup({}));
    rcoRecalcOrder();
  };
  window.rcoAddOrderChitRow = () => {
    const tb = document.getElementById('rcoOrderChitBody'); if(!tb) return;
    tb.insertAdjacentHTML('beforeend', rcoOrderChitMarkup({}));
    rcoRecalcOrder();
  };


  const rcoPhotoPattern = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;
  let rcoCameraStream = null;
  let rcoCameraFacing = 'environment';
  let rcoCameraTarget = null;
  let rcoActiveAttachRow = null;

  function rcoEnsureGlobalFileInput(){
    let inp = document.getElementById('rcoGlobalFileInput');
    if(!inp){
      inp = document.createElement('input');
      inp.id = 'rcoGlobalFileInput';
      inp.type = 'file';
      inp.accept = 'image/*';
      inp.setAttribute('aria-hidden', 'true');
      inp.tabIndex = -1;
      // Keep 1x1 opacity:0.01 inside document.body (NOT display:none) so Android WebView onShowFileChooser ALWAYS opens!
      inp.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0.01;pointer-events:none;z-index:-1;';
      document.body.append(inp);
    }
    return inp;
  }

  function rcoCompressImageToJpeg(imgEl){
    const canvas = document.createElement('canvas');
    for(const edge of [900, 600, 360]){
      const scale = Math.min(1, edge / Math.max(imgEl.naturalWidth || imgEl.width || 1, imgEl.naturalHeight || imgEl.height || 1));
      canvas.width = Math.max(1, Math.round((imgEl.naturalWidth || imgEl.width || 1) * scale));
      canvas.height = Math.max(1, Math.round((imgEl.naturalHeight || imgEl.height || 1) * scale));
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(imgEl, 0, 0, canvas.width, canvas.height);
      const photo = canvas.toDataURL('image/jpeg', 0.76);
      if(photo.length <= 120000 && rcoPhotoPattern.test(photo)) return photo;
    }
    return '';
  }

  function rcoDecodeFileToImage(file){
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read file'));
      reader.onload = () => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('Invalid image'));
        img.src = String(reader.result || '');
      };
      reader.readAsDataURL(file);
    });
  }

  function rcoSyncOrderAttachBadge(row){
    if(!row) return;
    const cnt = rcoOrderPhotos(row).length;
    const badge = row.querySelector('.rco-att-cnt');
    if(badge){ badge.textContent = cnt ? String(cnt) : ''; badge.hidden = !cnt; }
  }

  function rcoApplyPhotoToTarget(photo){
    if(!rcoPhotoPattern.test(photo || '')) return say('Could not process photo. Try another image.');
    if(!rcoCameraTarget) return;
    if(rcoCameraTarget.kind === 'order'){
      const row = rcoCameraTarget.row;
      const store = row?.querySelector('.rco-order-photo-list');
      if(!store) return;
      if(store.children.length >= rcoOrderPhotoLimit) return say('Maximum '+rcoOrderPhotoLimit+' photos per item. Remove one first.');
      store.insertAdjacentHTML('beforeend', rcoOrderPhotoTile(photo));
      rcoSyncOrderAttachBadge(row);
      rcoRefreshOrderAttachModal();
      say('Photo attached to order item.');
    } else if(rcoCameraTarget.kind === 'repair'){
      const field = rcoCameraTarget.field;
      const preview = field?.querySelector('img');
      const remove = field?.querySelector('.rco-photo-remove');
      if(preview){ preview.src = photo; preview.hidden = false; }
      if(remove) remove.hidden = false;
      say('Photo attached to repair item.');
    }
  }

  window.rcoPickItemPhoto = function(kind, el, useCapture){
    const row = kind === 'order' ? (rcoActiveAttachRow || el?.closest?.('tr')) : null;
    const field = kind === 'repair' ? (el?.closest?.('.rco-item-photo') || null) : null;
    if(kind === 'order' && row && rcoOrderPhotos(row).length >= rcoOrderPhotoLimit){
      return say('Remove a photo before adding another (max '+rcoOrderPhotoLimit+').');
    }
    rcoCameraTarget = { kind, row, field };
    const inp = rcoEnsureGlobalFileInput();
    inp.value = '';
    if(useCapture) inp.setAttribute('capture', 'environment');
    else inp.removeAttribute('capture');
    inp.onchange = async () => {
      const file = inp.files && inp.files[0];
      if(!file) return;
      const looksImg = !file.type || file.type.startsWith('image/') || file.type === 'application/octet-stream' || /\.(jpe?g|png|webp|gif|bmp|heic|heif)$/i.test(file.name || '');
      if(!looksImg || file.size > 16 * 1024 * 1024){
        inp.value = '';
        return say('Choose an image up to 16 MB.');
      }
      try {
        const img = await rcoDecodeFileToImage(file);
        const photo = rcoCompressImageToJpeg(img);
        if(!photo) return say('This photo is too large. Try a smaller image.');
        rcoApplyPhotoToTarget(photo);
      } catch {
        say('Could not read the photo. Try a JPG or PNG image.');
      } finally {
        inp.value = '';
      }
    };
    inp.click();
  };

  window.rcoCloseLiveCamera = function(){
    if(rcoCameraStream){
      try { rcoCameraStream.getTracks().forEach(t => t.stop()); } catch {}
      rcoCameraStream = null;
    }
    document.getElementById('rcoCameraModal')?.remove();
  };

  window.rcoStartCameraStream = async function(facing){
    rcoCameraFacing = facing || rcoCameraFacing || 'environment';
    if(rcoCameraStream){
      try { rcoCameraStream.getTracks().forEach(t => t.stop()); } catch {}
      rcoCameraStream = null;
    }
    const video = document.getElementById('rcoCameraVideo');
    const status = document.getElementById('rcoCameraStatus');
    if(!video) return;
    if(status) status.textContent = 'Starting camera…';
    try {
      let stream = null;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: rcoCameraFacing }, width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }
      rcoCameraStream = stream;
      video.srcObject = stream;
      await video.play().catch(()=>{});
      if(status) status.textContent = 'Camera ready — tap Capture Photo.';
    } catch (err) {
      if(status) status.textContent = 'Live webcam/camera permission unavailable here — tap "Use Device Camera / Gallery" below.';
    }
  };

  window.rcoCaptureLiveCamera = function(){
    const video = document.getElementById('rcoCameraVideo');
    if(!video || !video.videoWidth || !video.videoHeight) return say('Camera is still loading — or tap "Use Device Camera / Gallery".');
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 900 / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const photo = canvas.toDataURL('image/jpeg', 0.78);
    rcoCloseLiveCamera();
    rcoApplyPhotoToTarget(photo);
  };

  window.rcoOpenLiveCamera = function(kind, el){
    const row = kind === 'order' ? (rcoActiveAttachRow || el?.closest?.('tr')) : null;
    const field = kind === 'repair' ? (el?.closest?.('.rco-item-photo') || null) : null;
    if(kind === 'order' && row && rcoOrderPhotos(row).length >= rcoOrderPhotoLimit){
      return say('Remove a photo before adding another (max '+rcoOrderPhotoLimit+').');
    }
    rcoCameraTarget = { kind, row, field };
    if(!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function'){
      return window.rcoPickItemPhoto(kind, el, true);
    }
    rcoCloseLiveCamera();
    const back = document.createElement('div');
    back.id = 'rcoCameraModal';
    back.className = 'retail-modal-backdrop';
    back.style.zIndex = '12150';
    back.onclick = e => { if(e.target === back) rcoCloseLiveCamera(); };
    back.innerHTML = '<section class="retail-modal" role="dialog" aria-modal="true" aria-label="Take item photo" style="width:min(440px,94vw);padding:16px">'
      + '<div class="retail-modal-head"><div><h2 style="margin:0;font-size:15px">📷 Capture Item Photo</h2><p id="rcoCameraStatus" style="margin:2px 0 0;font-size:12px">Starting camera…</p></div>'
      + '<button type="button" onclick="rcoCloseLiveCamera()">Close</button></div>'
      + '<div style="margin:10px 0;background:#111;border-radius:10px;overflow:hidden;aspect-ratio:4/3;display:flex;align-items:center;justify-content:center">'
      + '<video id="rcoCameraVideo" autoplay playsinline muted style="width:100%;height:100%;object-fit:cover"></video></div>'
      + '<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:space-between;align-items:center">'
      + '<button type="button" onclick="rcoStartCameraStream(rcoCameraFacing===\'environment\'?\'user\':\'environment\')">🔄 Flip</button>'
      + '<button type="button" onclick="rcoCloseLiveCamera();rcoPickItemPhoto(\''+kind+'\',null,true)">📁 Device Camera / Gallery</button>'
      + '<button type="button" class="primary" onclick="rcoCaptureLiveCamera()">📸 Capture Photo</button>'
      + '</div></section>';
    document.body.append(back);
    rcoStartCameraStream('environment');
  };

  function rcoRefreshOrderAttachModal(){
    const box = document.getElementById('rcoOrderAttachList');
    if(!box || !rcoActiveAttachRow) return;
    const photos = rcoOrderPhotos(rcoActiveAttachRow);
    box.innerHTML = photos.length
      ? photos.map((src, idx) => '<div style="display:inline-flex;flex-direction:column;align-items:center;gap:4px;padding:6px;border:1px solid var(--line,#ddd);border-radius:9px;background:var(--paper,#faf8f4)">'
          + '<img src="'+esc(src)+'" alt="Order photo" style="width:92px;height:92px;object-fit:cover;border-radius:6px;cursor:pointer" onclick="window.open(this.src,\'_blank\')">'
          + '<button type="button" style="padding:2px 8px;font-size:11px" onclick="rcoRemoveOrderAttachAt('+idx+')">✕ Remove</button></div>').join('')
      : '<p class="muted" style="margin:4px 0;font-size:12px">No photos attached yet. Upload from Gallery or tap Camera below.</p>';
  }

  window.rcoRemoveOrderAttachAt = function(idx){
    if(!rcoActiveAttachRow) return;
    const store = rcoActiveAttachRow.querySelector('.rco-order-photo-list');
    if(store && store.children[idx]) store.children[idx].remove();
    rcoSyncOrderAttachBadge(rcoActiveAttachRow);
    rcoRefreshOrderAttachModal();
  };

  window.rcoOpenOrderAttachModal = function(btn){
    rcoActiveAttachRow = btn?.closest?.('tr') || null;
    if(!rcoActiveAttachRow) return;
    document.getElementById('rcoOrderAttachModal')?.remove();
    const back = document.createElement('div');
    back.id = 'rcoOrderAttachModal';
    back.className = 'retail-modal-backdrop';
    back.style.zIndex = '12100';
    back.onclick = e => { if(e.target === back) back.remove(); };
    back.innerHTML = '<section class="retail-modal" role="dialog" aria-modal="true" aria-label="Order item attachments" style="width:min(420px,94vw);padding:16px">'
      + '<div class="retail-modal-head"><div><h2 style="margin:0;font-size:15px">📎 Item Attachments</h2><p style="margin:2px 0 0;font-size:12px">Up to '+rcoOrderPhotoLimit+' photos per item. Save the order to keep them.</p></div>'
      + '<button type="button" onclick="document.getElementById(\'rcoOrderAttachModal\')?.remove()">Done</button></div>'
      + '<div id="rcoOrderAttachList" style="display:flex;flex-wrap:wrap;gap:10px;margin:12px 0;min-height:48px"></div>'
      + '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">'
      + '<button type="button" class="primary" onclick="rcoPickItemPhoto(\'order\',null,false)">📁 Upload Gallery</button>'
      + '<button type="button" onclick="rcoOpenLiveCamera(\'order\',null)">📷 Open Camera</button>'
      + '</div></section>';
    document.body.append(back);
    rcoRefreshOrderAttachModal();
  };

  function rcoPhotoMarkup(photo){
    const visible = rcoPhotoPattern.test(photo || '');
    return '<div class="rco-item-photo">'
      + '<button type="button" class="rco-photo-action" title="Upload item photo" aria-label="Upload item photo" onclick="rcoPickItemPhoto(\'repair\',this,false)">↑</button>'
      + '<button type="button" class="rco-photo-action" title="Take photo with camera" aria-label="Take photo" onclick="rcoOpenLiveCamera(\'repair\',this)">📷</button>'
      + '<img alt="Item photo"'+(visible?' src="'+esc(photo)+'"':' hidden')+' onclick="if(this.src)window.open(this.src,\'_blank\')" style="cursor:pointer">'
      + '<button type="button" class="rco-photo-remove" title="Remove photo" aria-label="Remove photo"'
      + (visible?'':' hidden')+' onclick="rcoRemoveItemPhoto(this)">×</button></div>';
  }
  const rcoOrderPhotoLimit = 3;
  function rcoOrderPhotoTile(photo){
    return '<span style="display:inline-grid;gap:4px;justify-items:center">'
      + '<img src="'+esc(photo)+'" alt="Order item attachment" style="width:88px;height:88px;object-fit:cover;border-radius:6px">'
      + '<button type="button" aria-label="Remove attachment" title="Remove attachment" onclick="this.parentElement.remove()">×</button></span>';
  }
  function rcoOrderPhotoMarkup(item){
    const photos = (Array.isArray(item.photos) ? item.photos : [item.photo])
      .filter(photo => rcoPhotoPattern.test(photo || '')).slice(0,rcoOrderPhotoLimit);
    return '<div class="rco-item-photo">'
      + '<button type="button" class="rco-att-btn" aria-label="Order item attachments" title="Upload or take item photos" onclick="rcoOpenOrderAttachModal(this)">📎<span class="rco-att-cnt"'+(photos.length?'':' hidden')+' style="font-size:10px;font-weight:800;margin-left:2px">'+(photos.length||'')+'</span></button>'
      + '<div class="rco-order-photo-list" hidden>'+photos.map(rcoOrderPhotoTile).join('')+'</div>'
      + '</div>';
  }
  function rcoOrderPhotos(row){
    return [...row.querySelectorAll('.rco-order-photo-list img')]
      .map(image => image.getAttribute('src')).filter(photo => rcoPhotoPattern.test(photo || ''));
  }

  function rcoItemPhoto(container){
    return container.querySelector('.rco-item-photo img')?.getAttribute('src') || '';
  }
  window.rcoRemoveItemPhoto = button => {
    const preview = button.parentElement.querySelector('img');
    preview.removeAttribute('src');
    preview.hidden = button.hidden = true;
  };
  window.rcoLoadItemPhoto = async input => {
    const file = input?.files?.[0];
    if(!file) return;
    const field = input.closest?.('.rco-item-photo');
    rcoCameraTarget = { kind: field?.querySelector('.rco-order-photo-list') ? 'order' : 'repair', row: input.closest?.('tr'), field };
    try {
      const img = await rcoDecodeFileToImage(file);
      const photo = rcoCompressImageToJpeg(img);
      if(photo) rcoApplyPhotoToTarget(photo);
      else say('This photo is too large. Try a smaller image.');
    } catch {
      say('Could not read the photo. Try a JPG or PNG image.');
    } finally {
      if(input) input.value = '';
    }
  };

  window.rcoWeightDelta = field => {
    const planned=Number(field.closest('tr').querySelector('[name="item_gross"]').value);
    field.nextElementSibling.textContent=field.value?' Δ '+(Number(field.value)-planned).toFixed(3)+' g':'';
  };
  window.rcoReceiveOrderItem = button => {
    const row = button.closest('.rco-order-row');
    const supplier = row.querySelector('[name="item_supplier"]');
    const status = row.querySelector('[name="item_status"]');
    const received = row.querySelector('[name="item_received_date"]');
    if(!supplier.value){ supplier.focus(); return say('Select the supplier for this item first.'); }
    if(['Closed','Cancel'].includes(status.value)) return say('Reopen the item before recording supplier receipt.');
    received.value = received.value || todayStr();
    status.value = 'Ready';
    row.querySelector('[name="actualWeight"]').focus();
  };
  function rcoOrderRowMarkup(it){
    const d = rcoState.orderDisplay;
    return '<tr class="rco-order-row" data-line-key="'+esc(it.lineKey||crypto.randomUUID())+'">'
      + '<td><div class="rco-product-line"><select aria-label="Select product" name="item_product" onchange="if(this.value&&this.nextElementSibling)this.nextElementSibling.value=this.value;rcoRecalcOrder()">'+prodOpts(it.product)+'</select>'
      + '<input name="item_product_text" aria-label="Product name" placeholder="Or type product" value="'+esc(it.product||'')+'" oninput="rcoRecalcOrder()"></div></td>'
      + (d.huid?'<td><input name="item_huid" value="'+esc(it.huid||'')+'" placeholder="HUID" style="width:76px"></td>':'')
      + (d.tagging?'<td><input name="item_tag" value="'+esc(it.tagCode||'')+'" placeholder="Tag" style="width:76px"></td>':'')
      + '<td><select name="item_ornament">'+opts(RCO_ORNS, it.ornament||'Gold')+'</select></td>'
      + '<td><input name="item_qty" type="number" min="1" step="1" value="'+(it.qty||1)+'" style="width:55px" oninput="rcoRecalcOrder()"></td>'
      + '<td><input name="item_gross" type="number" min="0" step=".001" value="'+(it.grossWt||0)+'" style="width:74px" oninput="rcoRecalcOrder()"></td>'
      + (d.less?'<td><input name="item_less" type="number" min="0" step=".001" value="'+(it.lessWt||0)+'" style="width:68px" oninput="rcoRecalcOrder()"></td>':'')
      + (d.stoneWt?'<td><input name="item_stoneWt" type="number" min="0" step=".001" value="'+(it.stoneWt||0)+'" style="width:68px" oninput="rcoRecalcOrder()"></td>':'')
      + (d.netWt?'<td><input name="item_net" type="number" step=".001" readonly value="'+(it.netWt||0)+'" style="width:74px;background:#f4f4f4"></td>':'')
      + '<td><input name="item_rate" type="number" min="0" step=".01" value="'+(it.rate||defaultGold22Rate())+'" style="width:82px" oninput="rcoRecalcOrder()"></td>'
      + (d.skin?'<td><input name="item_skin" value="'+esc(it.skin||'22K')+'" style="width:60px"></td>':'')
      + (d.wst?'<td><input name="item_wst" type="number" min="0" step=".01" value="'+(it.wst||0)+'" style="width:60px" oninput="rcoRecalcOrder()"></td>':'')
      + (d.mc?'<td><input name="item_mc" type="number" min="0" step=".01" value="'+(it.mc||0)+'" style="width:70px" oninput="rcoRecalcOrder()"></td>':'')
      + (d.stoneAmt?'<td><input name="item_stoneAmt" type="number" min="0" step=".01" value="'+(it.stoneAmt||0)+'" style="width:70px" oninput="rcoRecalcOrder()"></td>':'')
      + '<td><select name="item_supplier" aria-label="Supplier">'+supOpts(it.supplierId,'-- Supplier --')+'</select></td>'
      + '<td><input name="item_received_date" type="date" aria-label="Received from supplier on" value="'+esc(it.supplierReceivedDate||'')+'"></td>'
      + '<td><input name="actualWeight" oninput="rcoWeightDelta(this)" aria-label="Received weight (g)" type="number" min=".001" step=".001" value="'+esc(String(it.receivedWeight??''))+'" style="width:82px"><small class="rco-weight-delta">'+(it.receivedWeight!=null?' Δ '+(Number(it.receivedWeight)-Number(it.grossWt)).toFixed(3)+' g':'')+'</small></td>'
      + '<td><input name="item_challan" aria-label="Supplier challan or reference" placeholder="Challan / ref" value="'+esc(it.supplierChallan||'')+'" style="width:110px"></td>'
      + '<td><select name="item_status">'+opts(['Open','In Progress','Ready','Closed','Cancel'], it.status||'Open')+'</select></td>'
      + '<td><input name="item_amt" type="number" step=".01" value="'+(it.amount||0)+'" style="width:90px;font-weight:700" oninput="this.dataset.manual=\'1\';rcoRecalcOrder()"></td>'
      + '<td><input name="item_notes" value="'+esc(it.notes||'')+'" placeholder="Notes" style="width:100px"></td>'
      + '<td><div class="rco-row-actions gl-icon-act-bar">'+rcoOrderPhotoMarkup(it)+'<button type="button" class="gl-icon-act primary" data-gl-ico="collect" title="Receive from supplier" aria-label="Receive from supplier" onclick="rcoReceiveOrderItem(this)">↓</button><button type="button" class="gl-icon-act danger" data-gl-ico="del" title="Remove item row" aria-label="Remove item row" onclick="this.closest(\'tr\').remove();rcoRecalcOrder()">🗑️</button></div></td>'
      + '</tr>';
  }
  function rcoOrderReceiptMarkup(r){
    return '<tr class="rco-rcpt-row">'
      + '<td><select name="rcpt_type">'+opts(['Cash','Bank','Card','UPI'], r.type||'Cash')+'</select></td>'
      + '<td><input name="rcpt_bank" value="'+esc(r.bankCash||'')+'" placeholder="Account / Cash"></td>'
      + '<td><input name="rcpt_amt" type="number" min="0" step=".01" value="'+(r.amount||0)+'" oninput="rcoRecalcOrder()"></td>'
      + '<td><input name="rcpt_card" value="'+esc(r.cardType||'')+'" placeholder="Visa / UPI ID"></td>'
      + '<td style="text-align:center"><input name="rcpt_adv" type="checkbox" '+(r.advance!==false?'checked':'')+'></td>'
      + '<td><input name="rcpt_ref" value="'+esc(r.ref||'')+'" placeholder="Ref #"></td>'
      + '<td><button type="button" class="gl-icon-act danger" data-gl-ico="del" title="Remove row" aria-label="Remove row" onclick="this.closest(\'tr\').remove();rcoRecalcOrder()">🗑️</button></td>'
      + '</tr>';
  }
  function rcoOrderOldMarkup(o){
    return '<tr class="rco-old-row">'
      + '<td><input name="old_type" value="'+esc(o.product||'Old Gold')+'" placeholder="Product"></td>'
      + '<td><input name="old_wt" type="number" min="0" step=".001" value="'+(o.weight||0)+'" oninput="rcoRecalcOrder()"></td>'
      + '<td><input name="old_less" type="number" min="0" step=".001" value="'+(o.less||0)+'" oninput="rcoRecalcOrder()"></td>'
      + '<td><input name="old_touch" type="number" min="0" max="100" step=".01" value="'+(o.touch||91.6)+'" oninput="rcoRecalcOrder()"></td>'
      + '<td><input name="old_rate" type="number" min="0" step=".01" value="'+(o.rate||defaultGold22Rate())+'" oninput="rcoRecalcOrder()"></td>'
      + '<td><input name="old_amt" type="number" min="0" step=".01" value="'+(o.amount||0)+'" oninput="this.dataset.manual=\'1\';rcoRecalcOrder()"></td>'
      + '<td><button type="button" class="gl-icon-act danger" data-gl-ico="del" title="Remove row" aria-label="Remove row" onclick="this.closest(\'tr\').remove();rcoRecalcOrder()">🗑️</button></td>'
      + '</tr>';
  }
  function rcoOrderChitMarkup(c){
    return '<tr class="rco-chit-row">'
      + '<td><input name="chit_ledger" value="'+esc(c.ledger||'Chit')+'" placeholder="Ledger"></td>'
      + '<td><input name="chit_no" value="'+esc(c.chitNo||'')+'" placeholder="Chit #"></td>'
      + '<td><input name="chit_amt" type="number" min="0" step=".01" value="'+(c.amount||0)+'" oninput="rcoRecalcOrder()"></td>'
      + '<td><button type="button" class="gl-icon-act danger" data-gl-ico="del" title="Remove row" aria-label="Remove row" onclick="this.closest(\'tr\').remove();rcoRecalcOrder()">🗑️</button></td>'
      + '</tr>';
  }

  window.rcoRecalcOrder = () => {
    const f = document.getElementById('rcoOrderForm'); if(!f) return;
    let salesAmt = 0, totalQty = 0, totalGross = 0;
    f.querySelectorAll('.rco-order-row').forEach(tr => {
      const qty = Math.max(1, n(tr.querySelector('[name="item_qty"]')?.value));
      const gross = n(tr.querySelector('[name="item_gross"]')?.value);
      const less = n(tr.querySelector('[name="item_less"]')?.value);
      const stWt = n(tr.querySelector('[name="item_stoneWt"]')?.value);
      const net = Math.max(0, gross - less - stWt);
      const netEl = tr.querySelector('[name="item_net"]'); if(netEl) netEl.value = net.toFixed(3);
      const rate = n(tr.querySelector('[name="item_rate"]')?.value);
      const wst = n(tr.querySelector('[name="item_wst"]')?.value);
      const mc = n(tr.querySelector('[name="item_mc"]')?.value);
      const stAmt = n(tr.querySelector('[name="item_stoneAmt"]')?.value);
      const calcAmt = Math.round((net * (1 + wst/100) * rate + mc + stAmt) * 100) / 100;
      const amtEl = tr.querySelector('[name="item_amt"]');
      let amt = calcAmt;
      if(amtEl){
        if(net > 0 && rate > 0 && !amtEl.dataset.manual){
          amtEl.value = calcAmt.toFixed(2);
        } else if(amtEl.dataset.manual || (calcAmt === 0 && n(amtEl.value) > 0)){
          amt = n(amtEl.value);
        } else {
          amtEl.value = calcAmt.toFixed(2);
        }
      }
      salesAmt += amt; totalQty += qty; totalGross += gross;
    });
    let oldAmt = 0;
    f.querySelectorAll('.rco-old-row').forEach(tr => {
      const wt = n(tr.querySelector('[name="old_wt"]')?.value);
      const less = n(tr.querySelector('[name="old_less"]')?.value);
      const touch = n(tr.querySelector('[name="old_touch"]')?.value) || 100;
      const rate = n(tr.querySelector('[name="old_rate"]')?.value);
      const amtEl = tr.querySelector('[name="old_amt"]');
      if(amtEl && !amtEl.dataset.manual && wt > 0 && rate > 0){
        amtEl.value = (Math.round(Math.max(0, wt - less) * (touch / 100) * rate * 100) / 100).toFixed(2);
      }
      oldAmt += n(amtEl?.value);
    });
    let chitAmt = 0;
    f.querySelectorAll('.rco-chit-row').forEach(tr => { chitAmt += n(tr.querySelector('[name="chit_amt"]')?.value); });
    let rcptAmt = 0;
    f.querySelectorAll('.rco-rcpt-row').forEach(tr => { rcptAmt += n(tr.querySelector('[name="rcpt_amt"]')?.value); });

    const disc = n(f.discount?.value);
    const taxable = Math.max(0, salesAmt - disc);
    const gstOn = f.gstEnabled?.checked;
    const taxAmt = gstOn ? Math.round(taxable * 0.03 * 100) / 100 : 0;
    const totalAmt = Math.max(0, taxable + taxAmt - oldAmt - chitAmt);
    const roundVal = n(f.roundOff?.value);
    const roundType = f.roundType?.value || 'Add';
    const netAmt = Math.max(0, totalAmt + (roundType === 'Sub' ? -roundVal : roundVal));
    const balAmt = Math.round((netAmt - rcptAmt) * 100) / 100;

    const set = (id, v) => { const el = document.getElementById(id); if(el) el.textContent = v; };
    set('rcoTotQty', totalQty);
    set('rcoTotGross', totalGross.toFixed(3) + ' g');
    set('rcoTotSales', rateMoney(salesAmt));
    set('rcoTotTax', rateMoney(taxAmt));
    set('rcoTotOld', rateMoney(oldAmt));
    set('rcoTotChit', rateMoney(chitAmt));
    set('rcoTotNet', rateMoney(netAmt));
    set('rcoTotRcpt', rateMoney(rcptAmt));
    set('rcoTotBal', rateMoney(balAmt));
  };

  window.rcoSaveOrder = (e) => {
    e.preventDefault();
    const f = e.target;
    if(f.querySelector('.rco-item-photo input:disabled')) return say('Wait for the item photo to finish loading.');
    if([...f.querySelectorAll('.rco-order-row')].some(row => rcoOrderPhotos(row).length && !row.querySelector('[name="item_product_text"]').value.trim() && !row.querySelector('[name="item_product"]').value)) return say('Enter a product name for each item with a photo.');
    let customerId = f.customerId?.value || '';
    const quickName = f.customerName?.value?.trim() || '';
    const quickMobile = f.customerMobile?.value?.trim() || '';
    if(!customerId && quickName){
      if(!Array.isArray(db.customers)) db.customers = [];
      let match = db.customers.find(c => (quickMobile && String(c.phone||c.mobile||'')===quickMobile) || String(c.name||'').toLowerCase()===quickName.toLowerCase());
      if(!match){
        match = { id: crypto.randomUUID(), customerNo: 'C-' + Date.now().toString().slice(-5), name: quickName, phone: quickMobile, mobile: quickMobile, state: 'TAMIL NADU', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
        db.customers.push(match);
      }
      customerId = match.id;
    }
    if(!customerId) return say('Please select a Customer or enter a New / Walk-in Customer Name.');
    const items = [];
    f.querySelectorAll('.rco-order-row').forEach(tr => {
      const pSel = tr.querySelector('[name="item_product"]')?.value || '';
      const pTxt = tr.querySelector('[name="item_product_text"]')?.value?.trim() || '';
      const grossWt = n(tr.querySelector('[name="item_gross"]')?.value);
      const lessWt = n(tr.querySelector('[name="item_less"]')?.value);
      const stoneWt = n(tr.querySelector('[name="item_stoneWt"]')?.value);
      const rowAmt = n(tr.querySelector('[name="item_amt"]')?.value);
      const product = pTxt || pSel || ((grossWt > 0 || rowAmt > 0) ? 'Gold Ornament' : '');
      if(!product) return;
      items.push({
        product,
        huid: tr.querySelector('[name="item_huid"]')?.value || '',
        tagCode: tr.querySelector('[name="item_tag"]')?.value || '',
        ornament: tr.querySelector('[name="item_ornament"]')?.value || 'Gold',
        qty: Math.max(1, n(tr.querySelector('[name="item_qty"]')?.value)),
        grossWt, lessWt, stoneWt,
        netWt: Math.max(0, grossWt - lessWt - stoneWt),
        rate: n(tr.querySelector('[name="item_rate"]')?.value),
        skin: tr.querySelector('[name="item_skin"]')?.value || '22K',
        wst: n(tr.querySelector('[name="item_wst"]')?.value),
        mc: n(tr.querySelector('[name="item_mc"]')?.value),
        stoneAmt: n(tr.querySelector('[name="item_stoneAmt"]')?.value),
        supplierId: tr.querySelector('[name="item_supplier"]')?.value || '',
        lineKey: tr.dataset.lineKey,
        receivedWeight: tr.querySelector('[name="actualWeight"]').value ? Number(tr.querySelector('[name="actualWeight"]').value) : null,
        supplierReceivedDate: tr.querySelector('[name="item_received_date"]')?.value || '',
        supplierChallan: tr.querySelector('[name="item_challan"]')?.value.trim() || '',
        status: tr.querySelector('[name="item_status"]')?.value || 'Open',
        amount: n(tr.querySelector('[name="item_amt"]')?.value),
        photos: rcoOrderPhotos(tr),
        notes: tr.querySelector('[name="item_notes"]')?.value || ''
      });
    });
    const receipts = [], oldJewels = [], chits = [];
    f.querySelectorAll('.rco-rcpt-row').forEach(tr => {
      const amt = n(tr.querySelector('[name="rcpt_amt"]')?.value);
      if(amt > 0) receipts.push({
        type: tr.querySelector('[name="rcpt_type"]')?.value || 'Cash',
        bankCash: tr.querySelector('[name="rcpt_bank"]')?.value || 'Cash',
        amount: amt,
        cardType: tr.querySelector('[name="rcpt_card"]')?.value || '',
        advance: tr.querySelector('[name="rcpt_adv"]') ? tr.querySelector('[name="rcpt_adv"]').checked : true,
        ref: tr.querySelector('[name="rcpt_ref"]')?.value || ''
      });
    });
    if(!items.length && receipts.length){
      items.push({ product: 'Order Advance Booking', huid: '', tagCode: '', ornament: 'Gold', qty: 1, grossWt: 0, lessWt: 0, stoneWt: 0, netWt: 0, rate: n(f.goldRate?.value) || defaultGold22Rate(), skin: '22K', wst: 0, mc: 0, stoneAmt: 0, supplierId: '', status: 'Open', amount: receipts.reduce((s,x)=>s+x.amount, 0), notes: 'Advance Receipt' });
    }
    if(!items.length) return say('Add at least one order item or receipt amount.');
    f.querySelectorAll('.rco-old-row').forEach(tr => {
      const amt = n(tr.querySelector('[name="old_amt"]')?.value);
      if(amt > 0) oldJewels.push({ product: tr.querySelector('[name="old_type"]').value, weight: n(tr.querySelector('[name="old_wt"]').value), less: n(tr.querySelector('[name="old_less"]').value), touch: n(tr.querySelector('[name="old_touch"]').value), rate: n(tr.querySelector('[name="old_rate"]').value), amount: amt });
    });
    f.querySelectorAll('.rco-chit-row').forEach(tr => {
      const amt = n(tr.querySelector('[name="chit_amt"]')?.value);
      if(amt > 0) chits.push({ ledger: tr.querySelector('[name="chit_ledger"]').value, chitNo: tr.querySelector('[name="chit_no"]').value, amount: amt });
    });

    const salesAmt = items.reduce((s,x)=>s+x.amount, 0);
    const disc = n(f.discount.value);
    const taxable = Math.max(0, salesAmt - disc);
    const gstEnabled = !!f.gstEnabled?.checked;
    const taxAmt = gstEnabled ? Math.round(taxable * 0.03 * 100)/100 : 0;
    const oldAmt = oldJewels.reduce((s,x)=>s+x.amount, 0);
    const chitAmt = chits.reduce((s,x)=>s+x.amount, 0);
    const totalAmt = Math.max(0, taxable + taxAmt - oldAmt - chitAmt);
    const roundOff = n(f.roundOff.value), roundType = f.roundType.value;
    const netAmount = Math.max(0, totalAmt + (roundType==='Sub'?-roundOff:roundOff));
    const paidAmount = receipts.reduce((s,x)=>s+x.amount, 0);
    const advanceAmount = receipts.filter(x=>x.advance!==false).reduce((s,x)=>s+x.amount, 0);

    const existing = rcoState.orderEditId ? docs('retail-order').find(x=>x.id===rcoState.orderEditId || x.orderNo===rcoState.orderEditId) : null;
    const history = Array.isArray(existing?.history) ? existing.history.slice() : [];
    history.unshift({ at: new Date().toISOString(), action: existing ? 'Updated Order' : 'Created Order', status: f.status.value, by: goldleafContext?.user_email || 'Staff' });

    saveDoc('retail-order', {
      id: existing?.id,
      orderNo: existing?.orderNo || (typeof window.glNextDocNo === 'function' ? window.glNextDocNo('order', 'ORD-') : ('ORD-' + Date.now().toString().slice(-6))),
      orderDate: f.orderDate.value,
      deliveryDate: f.deliveryDate.value,
      customerId,
      status: f.status.value,
      salesPerson: f.salesPerson.value,
      orderRef: f.orderRef.value,
      reference: f.reference.value,
      goldRate: n(f.goldRate.value),
      silverRate: n(f.silverRate.value),
      items, receipts, oldJewels, chits,
      discount: disc, gstEnabled, taxAmount: taxAmt, salesAmount: salesAmt,
      oldJewelAmount: oldAmt, chitAmount: chitAmt, totalAmount: totalAmt,
      roundType, roundOff, netAmount, paidAmount, advanceAmount,
      balanceAmount: Math.round((netAmount - paidAmount)*100)/100,
      history
    });
    rcoState.orderShowForm = false; rcoState.orderEditId = '';
    say('Order saved successfully.');
    render();
  };

  window.rcoPrintOrderPdf = (id, copyType='Original') => {
    const o = docs('retail-order').find(x=>x.id===id);
    if(!o) return say('Order not found.');
    const cust = (db.customers||[]).find(c=>c.id===o.customerId) || {};
    const cgst = o.gstEnabled ? Math.round(o.taxAmount * 50) / 100 : 0;
    const sgst = o.gstEnabled ? Math.round((o.taxAmount - cgst)*100)/100 : 0;
    const totals = [
      ['Amount', rateMoney(o.salesAmount)],
      ...(o.discount>0 ? [['Discount', '− '+rateMoney(o.discount)]] : []),
      ...(o.gstEnabled ? [['CGST (1.5%)', rateMoney(cgst)], ['SGST (1.5%)', rateMoney(sgst)], ['Total Tax Amount', rateMoney(o.taxAmount)]] : []),
      ...(o.oldJewelAmount>0 ? [['Old Jewel Amount', '− '+rateMoney(o.oldJewelAmount)]] : []),
      ...(o.chitAmount>0 ? [['Chit Amount', '− '+rateMoney(o.chitAmount)]] : []),
      ['Total Amount', rateMoney(o.totalAmount)],
      ...(o.roundOff>0 ? [['Round Off ('+o.roundType+')', rateMoney(o.roundOff)]] : []),
      ['Net Amount', rateMoney(o.netAmount), true],
      ['Advance / Paid Cash', rateMoney(o.paidAmount)],
      ['Balance Amount', rateMoney(o.balanceAmount), true]
    ];
    const model = {
      kind: 'order',
      retail: true,
      title: 'ORDER SALES',
      copyType,
      entityLabel: 'Customer',
      entityName: cust.name || 'Customer',
      customerAddress: [cust.doorNo, cust.address, cust.city].filter(Boolean).join(', '),
      customerMobile: cust.phone || cust.mobile || '',
      customerState: cust.state || 'TAMIL NADU',
      reference: o.orderNo,
      date: o.orderDate,
      deliveryDate: o.deliveryDate,
      goldRate: o.goldRate,
      notes: o.reference || o.orderRef || '',
      netAmount: o.netAmount,
      invoiceItems: (o.items||[]).map(x=>({ product:x.product, huid:x.huid, pieces:x.qty, grossWeight:x.grossWt, rate:x.rate, makingTotal:x.mc, wastage:x.wst, subtotal:x.amount, notes:x.notes })),
      totals
    };
    pdfPrintModel(model, 'retail', 'classic');
  };

  function rcoSkinToPurity(skin, ornament){
    if(ornament==='Silver') return 92.5;
    const s = String(skin||'').trim().toUpperCase();
    if(s.includes('24')) return 99.9;
    if(s.includes('22')) return 91.6;
    if(s.includes('18')) return 75;
    if(s.includes('14')) return 58.5;
    const num = parseFloat(s);
    if(Number.isFinite(num) && num > 30 && num <= 100) return num;
    return 91.6;
  }

  window.rcoConvertOrderToBill = async (id) => {
    const o = docs('retail-order').find(x=>x.id===id);
    if(!o) return;
    if(!(await glModalConfirm('Convert Order ' + o.orderNo + ' to Sales Bill and mark as Converted?'))) return;
    o.convertedToBill = true;
    o.status = 'Closed';
    o.history = [{ at: new Date().toISOString(), action: 'Converted to Sales Bill', status: 'Closed', by: goldleafContext?.user_email||'Staff' }, ...(o.history||[])];
    saveDoc('retail-order', o);
    localStorage.setItem('goldleaf-pending-order-bill', JSON.stringify(o));
    if(typeof window.rbOpen === 'function') window.rbOpen('Bill');
    else if(window.rcOpen) rcOpen('Bill');
    setTimeout(()=>{
      const f = document.getElementById('customerSaleForm');
      if(!f) return;
      if(f.elements.partyId) f.elements.partyId.value = o.customerId || '';
      if(typeof syncSaleAccount === 'function') syncSaleAccount(f);
      if(f.elements.reference) f.elements.reference.value = 'Order: ' + o.orderNo;
      const tb = f.querySelector('#rbItemsTable');
      if(tb && typeof rbItemMarkup === 'function' && Array.isArray(o.items) && o.items.length){
        tb.querySelectorAll('.rb-item').forEach(r => r.remove());
        const mapped = o.items.map((x, i) => rbItemMarkup({
          product: x.product,
          huid: x.huid || '',
          tagCode: x.tagCode || '',
          metalType: x.ornament === 'Silver' ? 'Silver' : 'Gold',
          pieces: n(x.qty) || 1,
          grossWeight: n(x.receivedWeight ?? x.grossWt),
          lessWeight: n(x.lessWt),
          stoneWeight: n(x.stoneWt),
          netWeight: Math.max(0,n(x.receivedWeight ?? x.grossWt)-n(x.lessWt)-n(x.stoneWt)),
          purity: rcoSkinToPurity(x.skin, x.ornament),
          rate: n(x.rate),
          wastage: n(x.wst),
          wastageMode: 'percent',
          makingRate: n(x.mc),
          makingMode: 'fixed',
          certificateCharge: n(x.stoneAmt),
          subtotal: n(x.amount)
        }, i)).join('');
        tb.querySelector('tfoot')?.insertAdjacentHTML('beforebegin', mapped);
      }
      if(f.elements.discountMode) f.elements.discountMode.value = 'amount';
      if(f.elements.discountValue) f.elements.discountValue.value = n(o.discount);
      if(f.elements.gstEnabled) f.elements.gstEnabled.checked = !!o.gstEnabled;
      if(Array.isArray(o.oldJewels) && o.oldJewels.length && typeof toggleOldGold === 'function'){
        toggleOldGold(true);
        const ogContainer = document.getElementById('oldGoldLines');
        if(ogContainer && typeof exchangeLineMarkup === 'function'){
          ogContainer.innerHTML = o.oldJewels.map(item => exchangeLineMarkup({
            product: item.product || 'Old Gold',
            weight: Math.max(0, n(item.weight) - n(item.less)),
            purity: 22,
            testingPurity: n(item.touch || 91.6),
            rate: n(item.rate || o.goldRate),
            amount: n(item.amount)
          })).join('');
        }
      }
      if(n(o.paidAmount) > 0){
        const dirAmt = f.querySelector('#rbDirectAmount'); if(dirAmt) dirAmt.value = o.paidAmount;
        const dirRef = f.querySelector('#rbDirectRef'); if(dirRef) dirRef.value = 'Advance from Order ' + o.orderNo;
        const totIn = f.querySelector('#rbTotalCollectedInput'); if(totIn) totIn.value = o.paidAmount;
      }
      if(typeof rbMarkDirty === 'function') rbMarkDirty(f);
      if(typeof rbRecalc === 'function') rbRecalc(f);
      say('Order ' + o.orderNo + ' converted into Retail Sales Bill.');
    }, 60);
  };

  window.rcoIsOrderPurchased = (o) => {
    if (!o) return false;
    if ((o.items || []).some(it => it && it.purchased)) return true;
    const prefix = String(o.id || '') + '/';
    return (db.retailDocuments || []).some(d => d && d.kind === 'purchase' && Array.isArray(d.items) && d.items.some(pi => pi && String(pi.orderReceiptKey || '').startsWith(prefix)));
  };
  window.rcoLinkedPurchaseForOrder = (o) => {
    if (!o) return null;
    const prefix = String(o.id || '') + '/';
    return (db.retailDocuments || []).find(d => d && d.kind === 'purchase' && Array.isArray(d.items) && d.items.some(pi => pi && String(pi.orderReceiptKey || '').startsWith(prefix))) || null;
  };
  window.rcoSendOrderToPurchase = (orderId) => {
    const o = docs('retail-order').find(x => x.id === orderId);
    if (!o) return;
    const existingPur = window.rcoLinkedPurchaseForOrder(o);
    if (existingPur && typeof window.rpEditDocument === 'function') {
      return window.rpEditDocument(existingPur.id);
    }
    if (typeof window.rpFromOrderDirect === 'function') {
      return window.rpFromOrderDirect(o.id);
    }
    if (typeof say === 'function') say('Purchase module is not loaded.');
  };
  window.rcoConvertOrderToQuotation = async (id) => {
    const o = docs('retail-order').find(x=>x.id===id);
    if(!o) return;
    if(!window.rcoIsOrderPurchased(o)){
      const goPur = await glModalConfirm('Order ' + o.orderNo + ' has not been entered in Purchase yet! Actual received weight must be entered in Purchase before Estimation. Open Purchase for ' + o.orderNo + ' now?');
      if(goPur) window.rcoSendOrderToPurchase(o.id);
      return;
    }
    if(typeof window.rcOpenStandalone === 'function') window.rcOpenStandalone('Estimation / Quotation');
    else if(typeof window.rcOpen === 'function') window.rcOpen('Estimation / Quotation');
    else if(typeof go === 'function') go('Estimation / Quotation');
    setTimeout(() => {
      if(typeof window.rcLoadOrderIntoEstimate === 'function') window.rcLoadOrderIntoEstimate(o.orderNo);
    }, 80);
  };
  window.rcoConvertOrderToQuotationLegacy = async (id) => {
    const o = docs('retail-order').find(x=>x.id===id);
    if(!o) return;
    if(!(await glModalConfirm('Create / open Estimation / Quotation from Order ' + o.orderNo + '?'))) return;
    if(!Array.isArray(db.retailDocuments)) db.retailDocuments = [];
    const existingQuote = o.linkedQuotationId ? db.retailDocuments.find(d => d.id === o.linkedQuotationId && d.kind === 'retail-estimate') : null;
    const estItems = (o.items || []).map(x => ({
      id: crypto.randomUUID(),
      product: x.product || '',
      tagCode: x.tagCode || '',
      metalType: x.ornament === 'Silver' ? 'Silver' : 'Gold',
      pieces: n(x.qty) || 1,
      grossWeight: n(x.grossWt),
      lessWeight: n(x.lessWt),
      stoneWeight: n(x.stoneWt),
      netWeight: n(x.netWt) || Math.max(0, n(x.grossWt) - n(x.lessWt)),
      purity: rcoSkinToPurity(x.skin, x.ornament),
      rate: n(x.rate) || (typeof v2RateForPurity === 'function' ? v2RateForPurity(22) : n(db.rates?.gold22 || db.rates?.gold24)),
      wastage: n(x.wst),
      wastageMode: 'percent',
      makingRate: n(x.mc),
      makingMode: 'fixed',
      stoneAmount: n(x.stoneAmt),
      certificateCharge: 0,
      subtotal: n(x.amount)
    }));
    const ogItems = (o.oldJewels || []).map(item => ({
      id: crypto.randomUUID(),
      product: item.product || 'Old Gold',
      metalType: 'Gold',
      grossWeight: n(item.weight),
      lessWeight: n(item.less),
      purity: 22,
      testingPurity: n(item.touch || 91.6),
      rate: n(item.rate || o.goldRate || db.rates?.oldGold || db.rates?.gold22),
      amount: n(item.amount)
    }));
    const exchangeAmount = ogItems.reduce((s, it) => s + n(it.amount), 0);
    const subtotal = rbRound(estItems.reduce((s, it) => s + n(it.subtotal), 0));
    const disc = n(o.discount);
    const taxableValue = Math.max(0, rbRound(subtotal - disc));
    const gstAmount = o.gstEnabled ? rbRound(taxableValue * 0.03) : 0;
    const totalAmt = Math.max(0, rbRound(taxableValue + gstAmount - exchangeAmount));
    const totalWeight = rbGrams(estItems.reduce((s, it) => s + n(it.netWeight), 0));
    const quoteNo = existingQuote?.documentNo || existingQuote?.estimateNo || (typeof window.glNextDocNo === 'function' ? window.glNextDocNo('estimate', 'Q-') : ('Q-1000'));
    const quoteDoc = Object.assign({}, existingQuote || {}, {
      id: existingQuote?.id || crypto.randomUUID(),
      kind: 'retail-estimate',
      type: 'retail-estimate',
      documentNo: quoteNo,
      estimateNo: quoteNo,
      when: new Date().toISOString().slice(0, 16),
      customerId: o.customerId || '',
      salesPerson: o.salesPerson || '',
      reference: 'Order: ' + (o.orderNo || ''),
      items: estItems,
      oldGoldItems: ogItems,
      weight: totalWeight,
      subtotal: subtotal,
      taxableValue: taxableValue,
      gstAmount: gstAmount,
      amount: totalAmt,
      exchangeAmount: exchangeAmount,
      discount: disc,
      discountOnNet: false,
      gstEnabled: !!o.gstEnabled,
      gstRate: o.gstEnabled ? 3 : 0,
      collectedAmount: n(o.paidAmount),
      notes: 'Converted from Order ' + (o.orderNo || ''),
      sourceOrderId: o.id,
      sourceOrderNo: o.orderNo || '',
      updatedAt: new Date().toISOString()
    });
    const idx = db.retailDocuments.findIndex(d => d.id === quoteDoc.id);
    if(idx < 0) db.retailDocuments.push(quoteDoc);
    else db.retailDocuments[idx] = quoteDoc;
    o.linkedQuotationId = quoteDoc.id;
    o.linkedQuotationNo = quoteDoc.estimateNo;
    o.history = [{ at: new Date().toISOString(), action: 'Converted to Quotation (' + quoteDoc.estimateNo + ')', status: o.status || 'Open', by: goldleafContext?.user_email||'Staff' }, ...(o.history||[])];
    saveDoc('retail-order', o);
    save();
    if(typeof window.rcEstimateEdit !== 'undefined') window.rcEstimateEdit = quoteDoc.id;
    if(typeof window.rcOpenStandalone === 'function') window.rcOpenStandalone('Estimation / Quotation');
    else if(typeof window.rcOpen === 'function') window.rcOpen('Estimation / Quotation');
    else if(typeof go === 'function') go('Estimation / Quotation');
    setTimeout(() => {
      if(typeof rcEditEstimate === 'function') rcEditEstimate(quoteDoc.id);
      else if(typeof render === 'function') render();
      say('Order ' + o.orderNo + ' opened in Estimation / Quotation (' + quoteDoc.estimateNo + ').');
    }, 60);
  };

  window.rcoPurchaseReceipts = () => docs('retail-order').filter(o=>o.status!=='Cancel').flatMap(o=>(o.items||[]).map((it,i)=>({...it,orderId:o.id,orderNo:o.orderNo,key:o.id+'/'+(it.lineKey||'legacy-'+i)}))).filter(it=>it.supplierId && it.status==='Ready');
  function orderPurchaseButtons(o){
    const linked = window.rcoLinkedPurchaseForOrder ? window.rcoLinkedPurchaseForOrder(o) : null;
    if (linked) {
      return '<button type="button" onclick="rcoSendOrderToPurchase(\''+esc(o.id)+'\')" style="background:#dcfce7;border:1px solid #16a34a;color:#166534;font-weight:800">✅ View Purchase ('+esc(linked.documentNo||'Saved')+')</button> ';
    }
    return '<button type="button" onclick="rcoSendOrderToPurchase(\''+esc(o.id)+'\')" style="background:linear-gradient(135deg,#0f4c32,#15803d);color:#fff;border:1.5px solid #d4af37;font-weight:800">📦 Convert to Purchase</button> ';
  }
  function rcoOrderTrackingView(){
    const all = docs('retail-order');
    if(rcoState.orderViewId){
      const o = all.find(x=>x.id===rcoState.orderViewId);
      if(!o){ rcoState.orderViewId=''; }
      else {
        const cust = (db.customers||[]).find(c=>c.id===o.customerId) || {};
        const ordBtns = orderPurchaseButtons(o) + '<button type="button" onclick="rcoOpenOrderForm(\''+esc(o.id)+'\')">Edit</button> '
          + '<select id="rcoCopyType" style="min-height:36px;border-radius:8px;padding:0 8px"><option>Original</option><option>Duplicate</option><option>Triplicate</option></select> '
          + '<button type="button" class="primary" onclick="rcoPrintOrderPdf(\''+esc(o.id)+'\',document.getElementById(\'rcoCopyType\').value)">🖨️ Print / PDF</button> '
          + '<button type="button" onclick="rcoConvertOrderToQuotation(\''+esc(o.id)+'\')">📋 Convert to Quotation</button> '
          + '<button type="button" onclick="rcoConvertOrderToBill(\''+esc(o.id)+'\')">⚡ Convert Into Sale Bill</button> '
          + '<button type="button" onclick="rcoCloseOrderView()">← Back</button>';
        return header('Order Details · ' + o.orderNo, '')
          + '<div class="rco-toolbar"><div class="rco-toolbar-left"><b>Order '+esc(o.orderNo)+'</b></div><div class="rco-toolbar-right">'+ordBtns+'</div></div>'
          + '<div class="rco-tabs"><button type="button" class="'+(rcoState.orderViewTab==='Details'?'active':'')+'" onclick="rcoState.orderViewTab=\'Details\';render()">Order Details</button><button type="button" class="'+(rcoState.orderViewTab==='History'?'active':'')+'" onclick="rcoState.orderViewTab=\'History\';render()">History ('+(o.history?.length||0)+')</button></div>'
          + (rcoState.orderViewTab==='History'
            ? '<section class="panel"><h2>Audit History</h2>'+table(['Date & Time','Action','Status','User'], (o.history||[]).map(h=>[esc(String(h.at).replace('T',' ').slice(0,19)), esc(h.action), '<span class="rco-badge rco-badge-open">'+esc(h.status)+'</span>', esc(h.by)]))+'</section>'
            : '<div class="rco-grid-2">'
              + '<section class="rco-section-card"><h3>Order Information</h3><p><b>Order No:</b> '+esc(o.orderNo)+'</p><p><b>Order Date:</b> '+esc(o.orderDate)+'</p><p><b>Delivery Date:</b> '+esc(o.deliveryDate||'—')+'</p><p><b>Customer:</b> '+esc(cust.name||'—')+' ('+esc(cust.phone||'')+')</p><p><b>Status:</b> <span class="rco-badge rco-badge-'+(o.status==='Cancel'?'cancel':o.status==='Closed'?'closed':'open')+'">'+esc(o.status)+'</span></p><p><b>Sales Person:</b> '+esc(o.salesPerson||'—')+'</p><p><b>Reference:</b> '+esc(o.reference||o.orderRef||'—')+'</p></section>'
              + '<section class="rco-section-card"><h3>Payment & Tax Summary</h3><p><b>Order Gold Rate:</b> '+rateMoney(n(o.goldRate)||(n(db.rates?.gold22)||0))+' / g'+(n(o.paidAmount)>0&&(n(o.goldRate)||n(db.rates?.gold22))>0?' · <span style="color:#0f4c32;font-weight:800">🔒 Booked: '+(n(o.paidAmount)/(n(o.goldRate)||n(db.rates?.gold22))).toFixed(3)+' g</span>':'')+'</p><p><b>Order Sales Amount:</b> '+rateMoney(o.salesAmount)+'</p><p><b>Discount:</b> '+rateMoney(o.discount)+'</p><p><b>Tax Amount (GST):</b> '+rateMoney(o.taxAmount)+'</p><p><b>Old Jewel / Chit Credit:</b> '+rateMoney(n(o.oldJewelAmount)+n(o.chitAmount))+'</p><p><b>Net Amount:</b> <b>'+rateMoney(o.netAmount)+'</b></p><p><b>Paid / Advance:</b> '+rateMoney(o.paidAmount)+'</p><p><b>Balance Amount:</b> <b style="color:#b45309">'+rateMoney(o.balanceAmount)+'</b></p></section>'
              + '</div>'
              + '<section class="panel"><h2>Order Items</h2>'+table(['Product','Ornament','Qty','Order Wt','Actual Wt','Net Wt','Rate','Wst %','MC ₹','Stone ₹','Supplier','Purchase','Status','Amount'], (o.items||[]).map(x=>[esc(x.product), esc(x.ornament), x.qty, fmt(x.grossWt)+' g', (x.receivedWeight!=null&&Number(x.receivedWeight)>0?('<b>'+fmt(x.receivedWeight)+' g</b>'):'—'), fmt(x.netWt)+' g', rateMoney(x.rate), x.wst+'%', rateMoney(x.mc), rateMoney(x.stoneAmt||0), esc(((db.retailSuppliers||[]).find(s=>s.id===x.supplierId)||{}).name||'—'), esc(x.purchaseDocNo||x.supplierChallan||'—'), esc(x.status), '<b>'+rateMoney(x.amount)+'</b>']))+'</section>'
              + '<section class="panel"><h2>Receipts</h2>'+((o.receipts||[]).length ? table(['Type','Bank/Cash','Amount','Card/Ref','Advance'], o.receipts.map(r=>[esc(r.type), esc(r.bankCash||'—'), rateMoney(r.amount), esc(r.cardType||r.ref||'—'), r.advance?'Yes':'No'])) : '<p class="muted">No receipts recorded.</p>')+'</section>'
            );
      }
    }

    if(rcoState.orderShowForm){
      const o = rcoState.orderEditId ? all.find(x=>x.id===rcoState.orderEditId) : null;
      const d = rcoState.orderDisplay;
      const items = o?.items?.length ? o.items.map((it,i)=>({...it,lineKey:it.lineKey||'legacy-'+i})) : [{}];
      const receipts = o?.receipts?.length ? o.receipts : [{}];
      const oldJ = o?.oldJewels?.length ? o.oldJewels : [];
      const chits = o?.chits?.length ? o.chits : [];
      return header(o ? 'Edit Order · '+o.orderNo : 'Create Order', '')
        + '<form id="rcoOrderForm" onsubmit="rcoSaveOrder(event)" onkeydown="if(event.key===\'Enter\'&&event.target.tagName===\'INPUT\'&&event.target.type!==\'submit\'){event.preventDefault();rcoRecalcOrder();}">'
        + '<section class="rco-section-card"><h3><span>'+(o ? 'Edit Order · '+esc(o.orderNo) : 'Create Order')+'</span><span class="rco-compact-actions"><button type="button" title="Display columns" aria-label="Display columns" onclick="rcoOpenDisplayCustomizer()">⚙︎</button><button type="button" title="Back to orders" aria-label="Back to orders" onclick="rcoCloseOrderForm()">←</button></span></h3><div class="rco-grid">'
        + '<label class="rco-field"><span>Order Date *</span><input name="orderDate" type="date" required value="'+esc(o?.orderDate||todayStr())+'"></label>'
        + '<label class="rco-field"><span>Customer Name *</span><select name="customerId" onchange="if(this.value){const c=(db.customers||[]).find(x=>x.id===this.value);if(c&&this.form.customerMobile)this.form.customerMobile.value=c.phone||c.mobile||\'\';}">'+custOpts(o?.customerId)+'</select></label>'
        + '<label class="rco-field"><span>Or Quick Walk-in / New Customer</span><input name="customerName" placeholder="Type name if not in list"></label>'
        + '<label class="rco-field"><span>Customer Mobile</span><input name="customerMobile" type="tel" placeholder="Mobile number" value="'+esc(((db.customers||[]).find(x=>x.id===o?.customerId)||{}).phone||'')+'"></label>'
        + '<label class="rco-field"><span>Status *</span><select name="status" required>'+opts(['Open','Closed','Cancel'], o?.status||'Open')+'</select></label>'
        + '<label class="rco-field"><span>Delivery Date</span><input name="deliveryDate" type="date" value="'+esc(o?.deliveryDate||'')+'"></label>'
        + '<label class="rco-field"><span>Gold Rate ₹/g</span><input name="goldRate" type="number" step=".01" value="'+(o?.goldRate||defaultGold22Rate())+'"></label>'
        + '<label class="rco-field"><span>Silver Rate ₹/g</span><input name="silverRate" type="number" step=".01" value="'+(o?.silverRate||db.rates?.silver||0)+'"></label>'
        + '<label class="rco-field"><span>Sales Person</span><input name="salesPerson" value="'+esc(o?.salesPerson||'')+'" placeholder="Staff name"></label>'
        + '<label class="rco-field"><span>Order Tracking Ref</span><input name="orderRef" value="'+esc(o?.orderRef||'')+'" placeholder="Ref #"></label>'
        + '</div></section>'

        + '<section class="rco-section-card"><h3>Line Items <span class="rco-compact-actions"><button type="button" title="Add item row" aria-label="Add item row" onclick="rcoAddOrderRow()">+</button></span></h3>'
        + '<div class="table rco-order-lines" tabindex="0" role="region" aria-label="Order line items"><table><thead><tr>'
        + '<th>Product</th>'+(d.huid?'<th>HUID</th>':'')+(d.tagging?'<th>Tag</th>':'')+'<th>Ornament</th><th>Qty</th><th>Gross Wt</th>'+(d.less?'<th>Less</th>':'')+(d.stoneWt?'<th>St.Wt</th>':'')+(d.netWt?'<th>Net Wt</th>':'')+'<th>Rate</th>'+(d.skin?'<th>Skin</th>':'')+(d.wst?'<th>Wst %</th>':'')+(d.mc?'<th>MC ₹</th>':'')+(d.stoneAmt?'<th>St.Amt</th>':'')+'<th>Supplier</th><th>Received from supplier</th><th>Received wt (g)</th><th>Challan / Ref</th><th>Status</th><th>Amount</th><th>Notes</th><th>Actions</th>'
        + '</tr></thead><tbody id="rcoOrderItemsBody">'+items.map(rcoOrderRowMarkup).join('')+'</tbody></table></div></section>'

        + '<div class="rco-grid-2">'
        + '<section class="rco-section-card"><h3>Receipts <button type="button" onclick="rcoAddOrderReceiptRow()">＋ Add</button></h3>'
        + '<div class="table"><table><thead><tr><th>Type</th><th>Bank/Cash</th><th>Amount</th><th>Card/UPI</th><th>Adv</th><th>Ref</th><th></th></tr></thead><tbody id="rcoOrderReceiptsBody">'+receipts.map(rcoOrderReceiptMarkup).join('')+'</tbody></table></div></section>'
        + '<section class="rco-section-card"><h3>Old Jewel & Chit <button type="button" onclick="rcoAddOrderOldJewelRow()">＋ Old Jewel</button> <button type="button" onclick="rcoAddOrderChitRow()">＋ Chit</button></h3>'
        + '<div class="table"><table><thead><tr><th>Old Jewel</th><th>Wt</th><th>Less</th><th>Touch</th><th>Rate</th><th>Amt</th><th></th></tr></thead><tbody id="rcoOrderOldBody">'+oldJ.map(rcoOrderOldMarkup).join('')+'</tbody></table></div>'
        + '<div class="table" style="margin-top:8px"><table><thead><tr><th>Chit Ledger</th><th>Chit #</th><th>Amount</th><th></th></tr></thead><tbody id="rcoOrderChitBody">'+chits.map(rcoOrderChitMarkup).join('')+'</tbody></table></div></section>'
        + '</div>'

        + '<section class="rco-section-card"><h3>Totals & Calculations</h3><div class="rco-grid">'
        + '<label class="rco-field"><span>Reference / Remarks</span><input name="reference" value="'+esc(o?.reference||'')+'"></label>'
        + '<label class="rco-field"><span>Discount ₹</span><input name="discount" type="number" min="0" step=".01" value="'+(o?.discount||0)+'" oninput="rcoRecalcOrder()"></label>'
        + '<label class="rco-field"><span>Round Type</span><select name="roundType" onchange="rcoRecalcOrder()">'+opts(['Add','Sub'], o?.roundType||'Add')+'</select></label>'
        + '<label class="rco-field"><span>Round Off ₹</span><input name="roundOff" type="number" min="0" step=".01" value="'+(o?.roundOff||0)+'" oninput="rcoRecalcOrder()"></label>'
        + '<div class="rco-field" style="justify-content:flex-end"><label class="rco-gst-switch-box"><input name="gstEnabled" type="checkbox" '+(o?.gstEnabled?'checked':'')+' onchange="rcoRecalcOrder()"><span>Include 3% GST (1.5% + 1.5%)</span></label></div>'
        + '</div>'
        + '<div class="cards" style="margin-top:12px">'
        + '<div class="card"><label>SALES AMOUNT</label><b id="rcoTotSales">₹ 0.00</b></div>'
        + '<div class="card"><label>TAX (GST)</label><b id="rcoTotTax">₹ 0.00</b></div>'
        + '<div class="card"><label>NET AMOUNT</label><b id="rcoTotNet">₹ 0.00</b></div>'
        + '<div class="card"><label>PAID / ADVANCE</label><b id="rcoTotRcpt">₹ 0.00</b></div>'
        + '<div class="card"><label>BALANCE DUE</label><b id="rcoTotBal">₹ 0.00</b></div>'
        + '</div>'
        + '<div class="right" style="margin-top:14px"><button type="submit" class="primary" style="min-width:160px;font-weight:750">Save Order</button></div></section></form>';
    }

    // List View
    const filtered = all.filter(o => {
      if(rcoState.orderTab === 'Open' && o.status !== 'Open') return false;
      if(rcoState.orderTab === 'Closed' && o.status !== 'Closed') return false;
      if(rcoState.orderTab === 'Cancel' && o.status !== 'Cancel') return false;
      if(rcoState.orderTab === 'By Due Date' && !o.deliveryDate) return false;
      if(rcoState.orderTab === 'Convert Into Sale Bill' && !o.convertedToBill) return false;
      const cust = (db.customers||[]).find(c=>c.id===o.customerId) || {};
      const q = rcoState.orderFilter.q.trim().toLowerCase();
      if(q && !(String(o.orderNo).toLowerCase().includes(q) || String(cust.name||'').toLowerCase().includes(q) || String(cust.phone||'').includes(q))) return false;
      if(rcoState.orderFilter.supplierId && !(o.items||[]).some(it=>it.supplierId===rcoState.orderFilter.supplierId)) return false;
      if(rcoState.orderFilter.ornament !== 'All' && !(o.items||[]).some(it=>it.ornament===rcoState.orderFilter.ornament)) return false;
      if(rcoState.orderFilter.salesPerson && !String(o.salesPerson||'').toLowerCase().includes(rcoState.orderFilter.salesPerson.toLowerCase())) return false;
      const dt = o[rcoState.orderFilter.dateBy] || o.orderDate || '';
      if(rcoState.orderFilter.from && dt < rcoState.orderFilter.from) return false;
      if(rcoState.orderFilter.to && dt > rcoState.orderFilter.to) return false;
      return true;
    }).sort((a,b)=>String(b.orderDate||'').localeCompare(String(a.orderDate||'')));

    let tableHtml = '';
    if(rcoState.orderDetailMode){
      const flatRows = [];
      filtered.forEach(o => (o.items||[]).forEach((it, idx) => {
        const sup = (db.retailSuppliers||[]).find(s=>s.id===it.supplierId)?.name || '—';
        flatRows.push([esc(o.orderNo), idx+1, esc(it.product), esc(it.ornament), it.qty, fmt(it.grossWt)+' g', fmt(it.netWt)+' g', rateMoney(it.rate), it.wst+'%', rateMoney(it.mc), esc(sup), '<span class="rco-badge rco-badge-open">'+esc(it.status)+'</span>', '<b>'+rateMoney(it.amount)+'</b>', esc(o.orderDate)]);
      }));
      tableHtml = flatRows.length ? table(['Order No','#','Product','Ornament','Qty','Gross Wt','Net Wt','Rate','Wst %','MC','Supplier','Status','Amount','Date'], flatRows) : '<p class="empty">No order items match filters.</p>';
    } else {
      let body = '';
      filtered.forEach(o => {
        const cust = (db.customers||[]).find(c=>c.id===o.customerId) || {};
        const goldWt = (o.items||[]).filter(x=>x.ornament==='Gold').reduce((s,x)=>s+n(x.netWt),0);
        const silvWt = (o.items||[]).filter(x=>x.ornament==='Silver').reduce((s,x)=>s+n(x.netWt),0);
        const goldAmt = (o.items||[]).filter(x=>x.ornament==='Gold').reduce((s,x)=>s+n(x.amount),0);
        const silvAmt = (o.items||[]).filter(x=>x.ornament==='Silver').reduce((s,x)=>s+n(x.amount),0);
        const exp = rcoState.expandedOrders.has(o.id);
        body += '<tr>'
          + '<td><button type="button" onclick="rcoToggleOrderExpand(\''+esc(o.id)+'\')">'+(exp?'−':'+')+'</button></td>'
          + '<td><b>'+esc(o.orderNo)+'</b></td>'
          + '<td>'+esc(cust.name||'—')+(cust.phone?' <small>· '+esc(cust.phone)+'</small>':'')+'</td>'
          + '<td>'+esc(o.orderDate)+'</td>'
          + '<td>'+esc(o.deliveryDate||'—')+'</td>'
          + '<td>'+rateMoney(o.advanceAmount)+'</td>'
          + '<td>'+rateMoney(o.paidAmount)+'</td>'
          + '<td>'+fmt(goldWt)+' g</td>'
          + '<td>'+fmt(silvWt)+' g</td>'
          + '<td>'+rateMoney(goldAmt)+'</td>'
          + '<td>'+rateMoney(silvAmt)+'</td>'
          + '<td><b>'+rateMoney(o.netAmount)+'</b></td>'
          + '<td><span class="rco-badge rco-badge-'+(o.status==='Cancel'?'cancel':o.status==='Closed'?'closed':'open')+'">'+esc(o.status)+'</span>'+(window.rcoIsOrderPurchased && window.rcoIsOrderPurchased(o) ? ' <span class="rco-badge" style="background:#dcfce7;color:#166534;font-size:10px">📦 Purchased ✓</span>' : ' <span class="rco-badge" style="background:#fef3c7;color:#92400e;font-size:10px">⏳ Pending Purchase</span>')+'</td>'
          + '<td style="white-space:nowrap"><button type="button" onclick="rcoSendOrderToPurchase(\''+esc(o.id)+'\')" style="'+(window.rcoIsOrderPurchased && window.rcoIsOrderPurchased(o) ? 'background:#dcfce7;border-color:#16a34a;color:#166534;font-weight:700' : 'background:#0f4c32;border-color:#0f4c32;color:#fff;font-weight:700')+'" title="Enter actual received weight in Purchase">'+(window.rcoIsOrderPurchased && window.rcoIsOrderPurchased(o) ? '✅ Purchase' : '📦 Purchase')+'</button> <button type="button" onclick="rcoOpenOrderForm(\''+esc(o.id)+'\')">Edit</button> <button type="button" class="primary" onclick="rcoViewOrder(\''+esc(o.id)+'\')">View</button> <button type="button" onclick="rcoConvertOrderToQuotation(\''+esc(o.id)+'\')" title="Convert to Estimation (after Purchase)">📋 Est</button> <button type="button" class="rb-delete-btn" onclick="glConfirmAction(\'Delete order?\',()=>rcoDelOrder(\''+esc(o.id)+'\'))">×</button></td>'
          + '</tr>';
        if(exp){
          body += '<tr class="rco-subtable-row"><td colspan="14">'+table(['Product','Qty','Order Wt','Actual Wt','Stone Wt','Net Wt','Stone ₹','Rate','Wst','Supplier','Status'], (o.items||[]).map(it=>[esc(it.product), it.qty, fmt(it.grossWt)+' g', (it.receivedWeight!=null&&Number(it.receivedWeight)>0?('<b style="color:#0f4c32">'+fmt(it.receivedWeight)+' g</b>'):'—'), fmt(it.stoneWt)+' g', fmt(it.netWt)+' g', rateMoney(it.stoneAmt||0), rateMoney(it.rate), it.wst+'%', esc(((db.retailSuppliers||[]).find(s=>s.id===it.supplierId)||{}).name||'—'), esc(it.status)]))+'</td></tr>';
        }
      });
      tableHtml = filtered.length ? '<div class="table"><table><thead><tr><th></th><th>Order No</th><th>Customer</th><th>Order Date</th><th>Delivery Date</th><th>Advance Amt</th><th>Paid Amt</th><th>Gold Wt</th><th>Silver Wt</th><th>Gold Amt</th><th>Silver Amt</th><th>Estimated Amt</th><th>Status</th><th>Actions</th></tr></thead><tbody>'+body+'</tbody></table></div>' : '<p class="empty">No orders yet. Click + Create to add your first retail order.</p>';
    }

    return header('Order Tracking & Jewellery Repair', '')
      + '<div class="rco-tabs">' + ['All','By Due Date','Open','Cancel','Closed','Convert Into Sale Bill','Repair & Service'].map(t=>'<button type="button" class="'+(rcoState.orderTab===t?'active':'')+'" onclick="rcoSetOrderTab(\''+t+'\')">'+esc(t)+'</button>').join('') + '</div>'
      + (rcoState.orderTab==='Repair & Service' ? rcoRepairView() : '<section class="panel"><div class="rco-toolbar"><div class="rco-toolbar-left"><input class="rco-search" placeholder="Search by Customer Name, Mobile, Order No..." value="'+esc(rcoState.orderFilter.q)+'" oninput="rcoState.orderFilter.q=this.value;render()"></div>'
      + '<div class="rco-toolbar-right"><button type="button" class="primary rco-create-order" title="Create Order" aria-label="Create Order" onclick="rcoOpenOrderForm()">+</button><button type="button" onclick="rcoState.orderDetailMode=!rcoState.orderDetailMode;render()">'+(rcoState.orderDetailMode?'View Lists':'Detail Lists')+'</button><button type="button" onclick="rcoState.orderFilterOpen=!rcoState.orderFilterOpen;render()">🔍 Filter</button><button type="button" onclick="rcoState.orderFilter={q:\'\',dateBy:\'orderDate\',from:\'\',to:\'\',supplierId:\'\',ornament:\'All\',product:\'\',salesPerson:\'\'};render()">Reset</button></div></div>'
      + (rcoState.orderFilterOpen ? '<div class="rco-filter-box">'
        + '<label class="rco-field"><span>Date Filter By</span><select onchange="rcoState.orderFilter.dateBy=this.value;render()">'+opts(['orderDate','deliveryDate','createdAt'], rcoState.orderFilter.dateBy)+'</select></label>'
        + '<label class="rco-field"><span>From Date</span><input type="date" value="'+esc(rcoState.orderFilter.from)+'" onchange="rcoState.orderFilter.from=this.value;render()"></label>'
        + '<label class="rco-field"><span>To Date</span><input type="date" value="'+esc(rcoState.orderFilter.to)+'" onchange="rcoState.orderFilter.to=this.value;render()"></label>'
        + '<label class="rco-field"><span>Supplier</span><select onchange="rcoState.orderFilter.supplierId=this.value;render()">'+supOpts(rcoState.orderFilter.supplierId,'All Suppliers')+'</select></label>'
        + '<label class="rco-field"><span>Ornament Type</span><select onchange="rcoState.orderFilter.ornament=this.value;render()">'+opts(['All','Gold','Silver','Diamond','Alloy'], rcoState.orderFilter.ornament)+'</select></label>'
        + '<label class="rco-field"><span>Sales Person</span><input value="'+esc(rcoState.orderFilter.salesPerson)+'" oninput="rcoState.orderFilter.salesPerson=this.value;render()"></label>'
        + '</div>' : '')
      + tableHtml + '</section>');
  }
  window.rcoDelOrder = (id) => { delDoc('retail-order', id); render(); };

  const rcoRepairServices = ['Soldering & Polishing','Stone Fixing / Tightening','Ring / Bangle Resizing','Rhodium / Gold Plating','Laser Welding','Engraving','Cleaning & Buffing','Custom Repair'];
  function rcoRepairItems(ticket){
    if(Array.isArray(ticket?.items) && ticket.items.length) return ticket.items;
    return ticket ? [{...ticket, pieces: 1, lessWt: 0}] : [{}];
  }
  function rcoRepairReceipts(ticket){
    if(Array.isArray(ticket?.receipts)) return ticket.receipts;
    return n(ticket?.advancePaid) > 0 ? [{type:'Unspecified', amount:ticket.advancePaid}] : [];
  }
  function rcoRepairItemRow(it){
    const field = (name, label, value, attrs='') => '<input name="'+name+'" aria-label="'+label+'" value="'+esc(value??'')+'" '+attrs+'>';
    const grams = 'type="number" min="0" step=".001"';
    const money = 'type="number" min="0" step=".01"';
    return '<tr class="rco-repair-item"><td>'+field('item','Item',it.item,'required placeholder="Ornament"')+'</td>'
      + '<td><select name="metal" aria-label="Metal">'+opts(['Gold','Silver','Diamond','Platinum'],it.metal||'Gold')+'</select></td>'
      + '<td>'+field('group','Product group',it.group)+'</td>'
      + '<td>'+field('pieces','Pieces',it.pieces||1,'type="number" min="1" step="1" required')+'</td>'
      + '<td>'+field('grossWt','Gross weight',it.grossWt??0,grams+' required')+'</td>'
      + '<td>'+field('lessWt','Less weight',it.lessWt??0,grams)+'</td>'
      + '<td><output aria-label="Net weight">'+fmt(Math.max(0,n(it.grossWt)-n(it.lessWt)))+' g</output></td>'
      + '<td><select name="serviceType" aria-label="Service">'+opts(rcoRepairServices,it.serviceType)+'</select></td>'
      + '<td>'+field('serviceCharge','Service charge',it.serviceCharge??0,money)+'</td>'
      + '<td>'+field('addedWt','Added metal weight',it.addedWt??0,grams)+'</td>'
      + '<td>'+field('addedMetalCharge','Added metal charge',it.addedMetalCharge??0,money)+'</td>'
      + '<td>'+field('stockSource','Stock source',it.stockSource)+'</td>'
      + '<td>'+field('itemRemarks','Item remarks',it.itemRemarks)+'</td>'
      + '<td><div class="rco-row-actions">'+rcoPhotoMarkup(it.photo)
      + '<button type="button" title="Remove item" aria-label="Remove item" onclick="rcoRemoveRepairRow(this)">×</button></div></td></tr>';
  }
  function rcoRepairReceiptRow(r){
    return '<tr class="rco-repair-receipt"><td><select name="receiptType" aria-label="Receipt type">'+opts(['Cash','Bank Transfer','UPI','Card','Cheque','Unspecified'],r.type||'Cash')+'</select></td>'
      + '<td><input name="receiptAccount" aria-label="Cash or bank account" value="'+esc(r.account||'')+'"></td>'
      + '<td><input name="receiptAmount" aria-label="Amount" type="number" min=".01" step=".01" required value="'+esc(r.amount??'')+'"></td>'
      + '<td><input name="receiptCard" aria-label="Card type" value="'+esc(r.card||'')+'"></td>'
      + '<td><input name="receiptRef" aria-label="Reference" value="'+esc(r.reference||'')+'"></td>'
      + '<td><button type="button" class="gl-icon-act danger" data-gl-ico="del" title="Remove payment" aria-label="Remove payment" onclick="rcoRemoveRepairRow(this)">🗑️</button></td></tr>';
  }
  const rcoRepairRowValue = (row, name) => row.querySelector('[name="'+name+'"]').value.trim();
  const rcoRepairWeight = (row) => Math.max(0,n(rcoRepairRowValue(row,'grossWt'))-n(rcoRepairRowValue(row,'lessWt')));
  window.rcoRecalcRepair = form => {
    if(!form) return;
    let charges=0, paid=0;
    for(const row of form.querySelectorAll('.rco-repair-item')){
      row.querySelector('output').textContent = fmt(rcoRepairWeight(row))+' g';
      charges += n(rcoRepairRowValue(row,'serviceCharge')) + n(rcoRepairRowValue(row,'addedMetalCharge'));
    }
    for(const row of form.querySelectorAll('.rco-repair-receipt')) paid += n(rcoRepairRowValue(row,'receiptAmount'));
    form.querySelector('.rco-repair-totals').textContent = 'Total '+rateMoney(rbRound(charges))+' · Paid '+rateMoney(rbRound(paid))+' · Balance '+rateMoney(Math.max(0,rbRound(charges-paid)));
  };
  window.rcoAddRepairRow = (button, receipt) => {
    const form = button.form;
    form.querySelector(receipt?'.rco-repair-receipts':'.rco-repair-items')
      .insertAdjacentHTML('beforeend',receipt?rcoRepairReceiptRow({}):rcoRepairItemRow({}));
    rcoRecalcRepair(form);
  };
  window.rcoRemoveRepairRow = button => {
    const form = button.form, row = button.closest('tr');
    if(row.matches('.rco-repair-item') && row.parentElement.children.length===1) return say('Keep at least one repair item.');
    row.remove();
    rcoRecalcRepair(form);
  };
  window.rcoSaveRepair = (e) => {
    e.preventDefault(); const f = e.target, v = Object.fromEntries(new FormData(f));
    if(f.querySelector('.rco-item-photo input:disabled')) return say('Wait for the item photo to finish loading.');
    const c = (db.customers||[]).find(x=>x.id===v.customerId) || {};
    const itemRows = [...f.querySelectorAll('.rco-repair-item')];
    if(itemRows.some(row => n(rcoRepairRowValue(row,'lessWt')) > n(rcoRepairRowValue(row,'grossWt')))) return say('Less weight cannot exceed gross weight.');
    const items = itemRows.map(row => {
      const val = name => rcoRepairRowValue(row,name);
      return {item:val('item'),metal:val('metal'),group:val('group'),pieces:n(val('pieces')),grossWt:n(val('grossWt')),
        lessWt:n(val('lessWt')),netWt:rcoRepairWeight(row),serviceType:val('serviceType'),serviceCharge:n(val('serviceCharge')),
        addedWt:n(val('addedWt')),addedMetalCharge:n(val('addedMetalCharge')),stockSource:val('stockSource'),
        itemRemarks:val('itemRemarks'),photo:rcoItemPhoto(row)};
    });
    if(!items.length || items.some(item=>!item.item)) return say('Enter a name for each repair item.');
    const receipts = [...f.querySelectorAll('.rco-repair-receipt')].map(row => {
      const val = name => rcoRepairRowValue(row,name);
      return {type:val('receiptType'),account:val('receiptAccount'),amount:n(val('receiptAmount')),card:val('receiptCard'),reference:val('receiptRef')};
    });
    const sum = (rows,key) => rbRound(rows.reduce((total,row)=>total+n(row[key]),0));
    const addChg = sum(items,'addedMetalCharge'), srvChg = sum(items,'serviceCharge'), adv = sum(receipts,'amount');
    const total = rbRound(addChg + srvChg), bal = Math.max(0, rbRound(total - adv));
    saveDoc('retail-repair', {
      id: rcoState.repairEditId || undefined,
      repairNo: String(v.repairNo||'').trim() || ('REP-' + Date.now().toString(36).toUpperCase().slice(-5)),
      date: v.date || todayStr(),
      dueDate: v.dueDate || '',
      deliveryDate: v.deliveryDate || todayStr(),
      contactPerson: String(v.contactPerson||'').trim(),
      contactMobile: String(v.contactMobile||'').trim(),
      customerId: v.customerId || '',
      customerName: c.name || String(v.customerName||'').trim() || 'Walk-in Customer',
      mobile: c.phone || c.mobile || String(v.mobile||'').trim(),
      items, receipts,
      serviceType: items[0].serviceType,
      item: items.map(item=>item.item).join(', '),
      metal: items[0].metal,
      grossWt: Number(items.reduce((total,item)=>total+item.grossWt,0).toFixed(3)),
      addedWt: Number(items.reduce((total,item)=>total+item.addedWt,0).toFixed(3)),
      addedMetalCharge: addChg,
      serviceCharge: srvChg,
      totalCharge: total,
      advancePaid: adv,
      balance: bal,
      karigar: String(v.karigar||'').trim(),
      status: v.status || 'Received',
      photo: items[0].photo,
      remarks: String(v.remarks||'').trim()
    });
    rcoState.repairEditId = ''; say('Jewellery repair entry saved.'); render();
  };
  window.rcoRepairReceiptModel = (r, fields, cust = {}) => {
    const show = field => !Array.isArray(fields) || fields.includes(field);
    const receipts = show('payments') ? rcoRepairReceipts(r) : [];
    const contact = [r.contactPerson,r.contactMobile].filter(Boolean).join(' / ');
    const totals = [
      ['Service / Labour Charge', rateMoney(r.serviceCharge)],
      ...(n(r.addedMetalCharge) > 0 ? [['Added Metal Charge (' + fmt(r.addedWt) + ' g)', rateMoney(r.addedMetalCharge)]] : []),
      ['Total Repair Charge', rateMoney(r.totalCharge), true],
      ...receipts.map((payment,index)=>[
        'Payment '+(index+1)+(payment.type && payment.type!=='Unspecified'?' · '+payment.type:'')
          +(payment.card?' · '+payment.card:'')+(show('paymentReferences') && payment.reference?' · Ref '+payment.reference:''),
        rateMoney(payment.amount)
      ]),
      ['Total Paid', rateMoney(r.advancePaid)],
      ['Balance Due', rateMoney(r.balance), true]
    ];
    return {
      kind: 'order',
      retail: true,
      title: 'JEWELLERY REPAIR RECEIPT',
      copyType: 'Customer Copy',
      entityLabel: 'Customer',
      entityName: r.customerName || cust.name || 'Walk-in Customer',
      customerAddress: [cust.doorNo, cust.address, cust.city].filter(Boolean).join(', '),
      customerMobile: r.mobile || cust.phone || cust.mobile || '',
      customerState: cust.state || 'TAMIL NADU',
      reference: r.repairNo,
      date: r.date,
      deliveryDate: show('deliveryDate') ? r.deliveryDate : '',
      notes: [show('dueDate') && r.dueDate ? 'Due date: ' + r.dueDate : '',
        show('contact') && contact ? 'Repair contact: ' + contact : '',
        show('remarks') && r.karigar ? 'Karigar: ' + r.karigar : '',
        show('remarks') ? r.remarks : ''].filter(Boolean).join(' · '),
      netAmount: r.totalCharge,
      invoiceItems: rcoRepairItems(r).map(item=>({
        product: (item.item || 'Jewellery Ornament') + ' (' + (item.serviceType || 'Repair') + ')',
        metalType: item.metal || 'Gold',
        pieces: n(item.pieces) || 1,
        grossWeight: n(item.grossWt),
        lessWeight: n(item.lessWt),
        netWeight: n(item.netWt ?? item.grossWt) + n(item.addedWt),
        rate: 0,
        makingTotal: rbRound(n(item.serviceCharge) + n(item.addedMetalCharge)),
        wastage: 0,
        subtotal: rbRound(n(item.serviceCharge) + n(item.addedMetalCharge)),
        notes: show('remarks') ? item.itemRemarks || '' : ''
      })),
      totals
    };
  };
  window.rcoPrintRepairPdf = (id) => {
    const r = docs('retail-repair').find(x=>x.id===id);
    if(!r) return say('Repair ticket not found.');
    const cust = (db.customers||[]).find(c=>c.id===r.customerId) || {};
    const fields = typeof pdfConfig==='function' ? pdfConfig('retail').repairReceiptFields : null;
    if(typeof pdfPrintModel === 'function') pdfPrintModel(window.rcoRepairReceiptModel(r,fields,cust), 'retail', 'classic');
    else say('Print module not ready.');
  };
  window.rcoConvertRepairToBill = async (id) => {
    const r = docs('retail-repair').find(x=>x.id===id);
    if(!r) return;
    if(!(await glModalConfirm('Convert Repair ' + r.repairNo + ' to Sales Bill and mark as Delivered?'))) return;
    r.status = 'Delivered';
    r.convertedToBill = true;
    saveDoc('retail-repair', r);
    if(typeof window.rbOpen === 'function') window.rbOpen('Bill');
    else if(window.rcOpen) rcOpen('Bill');
    setTimeout(()=>{
      const f = document.getElementById('customerSaleForm');
      if(!f) return;
      if(f.elements.partyId && r.customerId) f.elements.partyId.value = r.customerId;
      if(typeof syncSaleAccount === 'function') syncSaleAccount(f);
      if(f.elements.reference) f.elements.reference.value = 'Repair: ' + r.repairNo;
      const tb = f.querySelector('#rbItemsTable');
      if(tb && typeof rbItemMarkup === 'function'){
        tb.querySelectorAll('.rb-item').forEach(row => row.remove());
        const itemHtml = rcoRepairItems(r).map((item,index)=>{
          const charge = rbRound(n(item.serviceCharge) + n(item.addedMetalCharge));
          const weight = n(item.addedWt) || 0.001;
          return rbItemMarkup({
            product: (item.item || 'Jewellery Repair') + ' (' + (item.serviceType || 'Service') + ')',
            metalType: item.metal === 'Silver' ? 'Silver' : 'Gold',
            pieces: n(item.pieces) || 1,
            grossWeight: weight,
            lessWeight: 0,
            stoneWeight: 0,
            netWeight: weight,
            purity: item.metal === 'Silver' ? 92.5 : 91.6,
            rate: 0,
            wastage: 0,
            wastageMode: 'percent',
            makingRate: charge,
            makingMode: 'fixed',
            certificateCharge: 0,
            subtotal: charge
          },index);
        }).join('');
        tb.querySelector('tfoot')?.insertAdjacentHTML('beforebegin', itemHtml);
      }
      if(n(r.advancePaid) > 0){
        const dirAmt = f.querySelector('#rbDirectAmount'); if(dirAmt) dirAmt.value = r.advancePaid;
        const dirRef = f.querySelector('#rbDirectRef'); if(dirRef) dirRef.value = 'Repair Advance ' + r.repairNo;
        const totIn = f.querySelector('#rbTotalCollectedInput'); if(totIn) totIn.value = r.advancePaid;
      }
      if(typeof rbMarkDirty === 'function') rbMarkDirty(f);
      if(typeof rbRecalc === 'function') rbRecalc(f);
      say('Repair ' + r.repairNo + ' converted into Retail Sales Bill.');
    }, 60);
  };
  function rcoFilteredRepairs(allList){
    const q = String(rcoState.repairSearch || '').trim().toLowerCase();
    const stFilter = rcoState.repairStatusFilter || 'All';
    return allList.filter(r => {
      if(stFilter === 'By Due Date'){
        const due = r.dueDate || r.deliveryDate || '';
        if(!due || (rcoState.repairDueFrom && due < rcoState.repairDueFrom)
          || (rcoState.repairDueTo && due > rcoState.repairDueTo)) return false;
      } else if(stFilter !== 'All' && r.status !== stFilter) return false;
      const {repairReceivedFrom: from, repairReceivedTo: to, repairMetal: metal, repairService: service} = rcoState;
      const received = String(r.date||'').slice(0,10);
      if((from || to) && (!received || (from && received < from) || (to && received > to))) return false;
      if((metal || service) && !rcoRepairItems(r).some(item=>(!metal || item.metal===metal) && (!service || item.serviceType===service))) return false;
      if(!q) return true;
      return [r.repairNo, r.customerName, r.mobile, r.contactPerson, r.contactMobile, r.item, r.serviceType, r.karigar].some(v => String(v||'').toLowerCase().includes(q));
    });
  }
  window.rcoExportRepairs = () => {
    if(typeof rvCsvDownload!=='function') return say('CSV export is unavailable. Reload Goldleaf and try again.');
    const rows = rcoFilteredRepairs(docs('retail-repair'));
    if(!rows.length) return say('No repair tickets match the current filters.');
    const safe = value => /^[\s]*[=+@-]|^[\t\r\n]/.test(String(value??'')) ? "'"+value : String(value??'');
    rvCsvDownload('repair-tickets.csv', [
      ['Repair No','Received','Due','Delivery','Customer','Mobile','Contact Person','Contact Mobile','Items','Gross g','Added g','Total','Paid','Balance','Status'],
      ...rows.map(r=>[r.repairNo,r.date,r.dueDate,r.deliveryDate,r.customerName,r.mobile,r.contactPerson,r.contactMobile,r.item]
        .map(safe).concat([n(r.grossWt),n(r.addedWt),n(r.totalCharge),n(r.advancePaid),n(r.balance),safe(r.status)]))
    ]);
  };
  const rcoRepairColumns = ['Repair No','Date','Due','Delivery','Customer','Mobile','Service Type','Item','Item Wt g','Added Wt g','Total Charge ₹','Advance ₹','Balance ₹','Karigar','Status','Action'];
  window.rcoToggleRepairColumn = (index, show) => {
    if(show) rcoState.hiddenRepairColumns.delete(index);
    else rcoState.hiddenRepairColumns.add(index);
    render();
    document.getElementById('rcoRepairColumn'+index)?.focus();
  };
  window.rcoResetRepairFilters = () => {
    Object.assign(rcoState,{repairSearch:'',repairStatusFilter:'All',repairDueFrom:'',repairDueTo:'',
      repairReceivedFrom:'',repairReceivedTo:'',repairMetal:'',repairService:''});
    render();
  };
  function rcoRepairFilterMarkup(){
    if(!rcoState.repairFiltersOpen) return '';
    const date = (label,key) => '<label class="rco-field"><span>'+label+'</span><input type="date" value="'
      +esc(rcoState[key])+'" onchange="rcoState.'+key+'=this.value;render()"></label>';
    const select = (label,key,options) => '<label class="rco-field"><span>'+label+'</span><select onchange="rcoState.'
      +key+'=this.value;render()"><option value="">All</option>'+opts(options,rcoState[key])+'</select></label>';
    return '<div class="rco-filter-box">'+date('Received from','repairReceivedFrom')+date('Received to','repairReceivedTo')
      +select('Metal','repairMetal',['Gold','Silver','Diamond','Platinum'])
      +select('Service type','repairService',rcoRepairServices)+'</div>';
  }
  function rcoRepairView(){
    const allList = docs('retail-repair');
    const list = rcoFilteredRepairs(allList);
    const visible = rcoRepairColumns.map((_,index)=>index).filter(index=>!rcoState.hiddenRepairColumns.has(index));
    const columnSettings = rcoState.repairColumnsOpen ? '<div class="rco-display-cols" aria-label="Repair columns">'
      + rcoRepairColumns.slice(0,-1).map((name,index)=>'<label><input id="rcoRepairColumn'+index+'" type="checkbox" '
          +(visible.includes(index)?'checked':'')+' onchange="rcoToggleRepairColumn('+index+',this.checked)"> '+esc(name)+'</label>').join('')
      + '</div>' : '';
    const stFilter = rcoState.repairStatusFilter || 'All';
    const cur = rcoState.repairEditId ? allList.find(x=>x.id===rcoState.repairEditId) : null;
    const statuses = ['All','By Due Date','Received','In Workshop','Ready for Delivery','Delivered','Cancelled'];
    return '<section class="panel rco-repair-panel"><h3>'+(cur?'Edit Repair · '+esc(cur.repairNo):'Create Repair')+'</h3>'
      + '<form class="rco-repair-form" oninput="rcoRecalcRepair(this)" onsubmit="rcoSaveRepair(event)"><div class="rco-grid">'
      + '<label class="rco-field"><span>Repair No.</span><input name="repairNo" placeholder="Auto" value="'+esc(cur?.repairNo||'')+'"></label>'
      + '<label class="rco-field"><span>Received Date *</span><input type="date" name="date" required value="'+esc(cur?.date||todayStr())+'"></label>'
      + '<label class="rco-field"><span>Due Date</span><input type="date" name="dueDate" value="'+esc(cur?.dueDate||'')+'"></label>'
      + '<label class="rco-field"><span>Delivery Date *</span><input type="date" name="deliveryDate" required value="'+esc(cur?.deliveryDate||todayStr())+'"></label>'
      + '<label class="rco-field"><span>Customer</span><select name="customerId">'+custOpts(cur?.customerId)+'</select></label>'
      + '<label class="rco-field"><span>Walk-in Name (if not in list)</span><input name="customerName" value="'+esc(cur?.customerName||'')+'"></label>'
      + '<label class="rco-field"><span>Mobile No.</span><input name="mobile" type="tel" value="'+esc(cur?.mobile||'')+'"></label>'
      + '<label class="rco-field"><span>Contact Person</span><input name="contactPerson" value="'+esc(cur?.contactPerson||'')+'"></label>'
      + '<label class="rco-field"><span>Contact Mobile</span><input name="contactMobile" type="tel" value="'+esc(cur?.contactMobile||'')+'"></label>'
      + '<label class="rco-field"><span>Assigned Goldsmith / Karigar</span><input name="karigar" value="'+esc(cur?.karigar||'')+'"></label>'
      + '<label class="rco-field"><span>Repair Status</span><select name="status">'+opts(['Received','In Workshop','Ready for Delivery','Delivered','Cancelled'], cur?.status||'Received')+'</select></label>'
      + '<label class="rco-field wide"><span>Repair Remarks / Defect Notes</span><input name="remarks" value="'+esc(cur?.remarks||'')+'"></label>'
      + '</div><section class="rco-section-card" style="margin-top:8px"><h3>Repair Items <button type="button" title="Add item" aria-label="Add item" onclick="rcoAddRepairRow(this,false)">+</button></h3>'
      + '<div class="table rco-order-lines"><table><thead><tr><th>Item</th><th>Metal</th><th>Group</th><th>Pcs</th><th>Gross g</th><th>Less g</th><th>Net g</th><th>Service</th><th>Service ₹</th><th>Added g</th><th>Added ₹</th><th>Stock source</th><th>Remarks</th><th>Actions</th></tr></thead>'
      + '<tbody class="rco-repair-items">'+rcoRepairItems(cur).map(rcoRepairItemRow).join('')+'</tbody></table></div></section>'
      + '<section class="rco-section-card"><h3>Payments <button type="button" title="Add payment" aria-label="Add payment" onclick="rcoAddRepairRow(this,true)">+</button></h3>'
      + '<div class="table rco-order-lines"><table><thead><tr><th>Type</th><th>Cash / Bank</th><th>Amount</th><th>Card type</th><th>Reference</th><th>Actions</th></tr></thead>'
      + '<tbody class="rco-repair-receipts">'+rcoRepairReceipts(cur).map(rcoRepairReceiptRow).join('')+'</tbody></table></div></section>'
      + '<strong class="rco-repair-totals" aria-live="polite">Total '+rateMoney(cur?.totalCharge||0)+' · Paid '+rateMoney(cur?.advancePaid||0)+' · Balance '+rateMoney(cur?.balance||0)+'</strong>'
      + '<div class="rco-compact-actions rco-repair-submit"><button type="submit" class="primary" title="Save repair ticket" aria-label="Save repair ticket">✓</button> '+(cur?'<button type="button" title="Cancel edit" aria-label="Cancel edit" onclick="rcoState.repairEditId=\'\';render()">×</button>':'')+'</div></form></section>'
      + '<section class="panel"><div class="rco-toolbar"><div class="rco-toolbar-left"><h3 style="margin:0">Repair & Service Tickets · '+list.length+' / '+allList.length+'</h3></div>'
      + '<div class="rco-toolbar-right"><input class="rco-search" placeholder="Search Repair No, Customer, Mobile, Karigar..." value="'+esc(rcoState.repairSearch||'')+'" oninput="rcoState.repairSearch=this.value;render()"><button type="button" aria-expanded="'+rcoState.repairFiltersOpen+'" onclick="rcoState.repairFiltersOpen=!rcoState.repairFiltersOpen;render()">Filters</button><button type="button" onclick="rcoResetRepairFilters()">Reset filters</button><button type="button" aria-expanded="'+rcoState.repairColumnsOpen+'" onclick="rcoState.repairColumnsOpen=!rcoState.repairColumnsOpen;render()">Display Columns</button><button type="button" onclick="rcoExportRepairs()">Export CSV</button></div></div>'
      + '<div class="rco-tabs" style="margin:8px 0 12px">'+statuses.map(s=>'<button type="button" class="'+(stFilter===s?'active':'')+'" onclick="rcoState.repairStatusFilter=\''+s+'\';render()">'+esc(s)+'</button>').join('')+'</div>'
      + (stFilter==='By Due Date' ? '<div class="rco-grid-2">'
        + '<label class="rco-field"><span>Due from</span><input type="date" value="'+esc(rcoState.repairDueFrom)+'" onchange="rcoState.repairDueFrom=this.value;render()"></label>'
        + '<label class="rco-field"><span>Due to</span><input type="date" value="'+esc(rcoState.repairDueTo)+'" onchange="rcoState.repairDueTo=this.value;render()"></label></div>' : '')
      + rcoRepairFilterMarkup()
      + columnSettings
      + (list.length ? table(visible.map(index=>rcoRepairColumns[index]), list.map(r=>[
        '<b>'+esc(r.repairNo)+'</b>',esc(r.date),esc(r.dueDate||'—'),esc(r.deliveryDate),'<b>'+esc(r.customerName)+'</b>',esc(r.mobile||'—'),esc(r.serviceType),esc(r.item),fmt(r.grossWt)+' g',fmt(r.addedWt)+' g','<b>'+rateMoney(r.totalCharge)+'</b>',rateMoney(r.advancePaid),'<b>'+rateMoney(r.balance)+'</b>',esc(r.karigar||'—'),'<span class="rco-badge '+(r.status==='Delivered'?'rco-badge-open':r.status==='Cancelled'?'rco-badge-cancel':'rco-badge-wait')+'">'+esc(r.status)+'</span>','<span class="rco-row-actions rco-compact-actions"><button type="button" onclick="rcoState.repairEditId=\''+esc(r.id)+'\';render()" title="Edit repair" aria-label="Edit repair">✎</button> <button type="button" onclick="rcoPrintRepairPdf(\''+esc(r.id)+'\')" title="Print repair receipt" aria-label="Print repair receipt">⎙</button> <button type="button" onclick="rcoConvertRepairToBill(\''+esc(r.id)+'\')" title="Convert to sales bill" aria-label="Convert to sales bill">▤</button> <button type="button" class="rb-delete-btn" title="Delete repair ticket" aria-label="Delete repair ticket" onclick="rcoDelCrm(\'retail-repair\',\''+esc(r.id)+'\')">×</button></span>'
      ].filter((_,index)=>visible.includes(index)))) : '<p class="empty">No jewellery repair tickets match your filter.</p>') + '</section>';
  }

  // ======================== 2. CRM MODULE (8 SUB-PAGES) ========================
  window.rcoSetCrmTab = (t) => { rcoState.crmTab = t; rcoState.crmEditId = ''; rcoState.crmShowForm = false; rcoState.crmSearch = ''; render(); };
  window.rcoOpenCrmForm = (id='') => { rcoState.crmEditId = id; rcoState.crmShowForm = true; render(); };
  window.rcoCloseCrmForm = () => { rcoState.crmShowForm = false; rcoState.crmEditId = ''; render(); };

  window.rcoSaveLead = (e) => {
    e.preventDefault(); const f = e.target;
    saveDoc('crm-lead', {
      id: rcoState.crmEditId || undefined,
      leadNo: (rcoState.crmEditId && docs('crm-lead').find(x=>x.id===rcoState.crmEditId)?.leadNo) || ('LD-' + Date.now().toString().slice(-5)),
      campaign: f.campaign.value, status: f.status.value, source: f.source.value, owner: f.owner.value,
      name: f.name.value.trim(), mobile: f.mobile.value.trim(), email: f.email.value.trim(), city: f.city.value.trim(),
      interestedProducts: f.interestedProducts.value.trim(), budget: n(f.budget.value), followupDate: f.followupDate.value, notes: f.notes.value.trim()
    });
    rcoCloseCrmForm(); say('Lead saved.');
  };
  window.rcoConvertLeadToCustomer = async (id) => {
    const l = docs('crm-lead').find(x=>x.id===id); if(!l) return;
    if(!(await glModalConfirm('Convert lead ' + l.name + ' to a Retail Customer?'))) return;
    db.customers.push({ id: crypto.randomUUID(), name: l.name, phone: l.mobile, mobile: l.mobile, email: l.email, city: l.city, state: 'TAMIL NADU', createdAt: new Date().toISOString() });
    l.status = 'Converted'; saveDoc('crm-lead', l); save(); pushCloud(); say('Lead converted to Customer.'); render();
  };

  window.rcoOpenVisitorDisplay = () => {
    const vd = JSON.parse(localStorage.getItem('goldleaf-visitor-display') || '{"event":true,"products":true}');
    document.getElementById('rcoVisDispModal')?.remove();
    const html = '<div id="rcoVisDispModal" class="retail-modal-backdrop" role="dialog" aria-modal="true"><section class="retail-modal" style="max-width:420px">'
      + '<div class="retail-modal-head"><div><h2>Visitor Form Display</h2><p>Toggle optional visitor form sections</p></div><button type="button" onclick="document.getElementById(\'rcoVisDispModal\').remove()">Close</button></div>'
      + '<div class="rco-check-row" style="flex-direction:column;align-items:flex-start">'
      + '<label><input id="rcoVdEvent" type="checkbox" '+(vd.event!==false?'checked':'')+'> Show Event Information Section</label>'
      + '<label><input id="rcoVdProds" type="checkbox" '+(vd.products!==false?'checked':'')+'> Show Product Information Table</label>'
      + '</div><div class="retail-modal-actions"><button type="button" class="primary" onclick="localStorage.setItem(\'goldleaf-visitor-display\',JSON.stringify({event:document.getElementById(\'rcoVdEvent\').checked,products:document.getElementById(\'rcoVdProds\').checked}));document.getElementById(\'rcoVisDispModal\').remove();render()">Apply</button></div></section></div>';
    document.body.insertAdjacentHTML('beforeend', html);
  };

  window.rcoSaveVisitor = (e) => {
    e.preventDefault(); const f = e.target;
    const prods = [];
    f.querySelectorAll('.rco-vis-prod').forEach(tr => {
      const p = tr.querySelector('[name="vp_prod"]')?.value?.trim();
      if(p) prods.push({ product:p, ornament:tr.querySelector('[name="vp_orn"]').value, qty:n(tr.querySelector('[name="vp_qty"]').value), weight:n(tr.querySelector('[name="vp_wt"]').value), wst:n(tr.querySelector('[name="vp_wst"]').value), amount:n(tr.querySelector('[name="vp_amt"]').value) });
    });
    saveDoc('crm-visitor', {
      id: rcoState.crmEditId || undefined,
      visitDate: f.visitDate.value, customerNo: f.customerNo.value, mobile: f.mobile.value.trim(), name: f.name.value.trim(), email: f.email.value.trim(),
      contactPerson: f.contactPerson.value, contactMobile: f.contactMobile.value, doorNo: f.doorNo.value, street: f.street.value, area: f.area.value, city: f.city.value, district: f.district.value, pinCode: f.pinCode.value, state: f.state.value,
      businessType: f.businessType.value, religion: f.religion.value, gender: f.gender.value, refName: f.refName.value, refMobile: f.refMobile.value,
      areaRange: f.areaRange.value, festivalType: f.festivalType.value, profession: f.profession.value, visitorType: f.visitorType.value, vehicleType: f.vehicleType.value,
      customerBase: f.customerBase.value, status: f.status.value, referredBy: f.referredBy.value, empRef: f.empRef.value,
      dob: f.dob.value, anniversary: f.anniversary.value, followupDate: f.followupDate.value, age: f.age.value,
      attendBy: f.attendBy.value, supervisedBy: f.supervisedBy.value, visitStatus: f.visitStatus.value, segment: f.segment.value,
      privilegeCard: f.privilegeCard.value, reason: f.reason.value, feedback: f.feedback.value,
      eventType: f.eventType.value, eventDate: f.eventDate.value, eventArea: f.eventArea.value, eventCity: f.eventCity.value, eventHall: f.eventHall.value, eventContact: f.eventContact.value, eventContactMobile: f.eventContactMobile.value,
      products: prods
    });
    rcoCloseCrmForm(); say('Visitor saved.');
  };

  window.rcoOpenCallModal = (name='', mobile='', targetType='Customers', targetId='') => {
    document.getElementById('rcoCallModal')?.remove();
    const html = '<div id="rcoCallModal" class="retail-modal-backdrop" role="dialog" aria-modal="true"><section class="retail-modal" style="max-width:520px">'
      + '<div class="retail-modal-head"><div><h2>Log Call</h2><p>Record follow-up call activity</p></div><button type="button" onclick="document.getElementById(\'rcoCallModal\').remove()">Close</button></div>'
      + '<form onsubmit="rcoSaveCallLog(event)"><div class="rco-grid-2">'
      + '<label class="rco-field"><span>Type</span><select name="callTargetType">'+opts(['Customers','Visitors','Leads'], targetType)+'</select></label>'
      + '<label class="rco-field"><span>Call Date</span><input name="callDate" type="date" required value="'+todayStr()+'"></label>'
      + '<label class="rco-field"><span>Name *</span><input name="name" required value="'+esc(name)+'"></label>'
      + '<label class="rco-field"><span>Mobile *</span><input name="mobile" required value="'+esc(mobile)+'"></label>'
      + '<label class="rco-field"><span>Call Type</span><select name="callType">'+opts(['Outgoing','Incoming','Missed','WhatsApp'], 'Outgoing')+'</select></label>'
      + '<label class="rco-field"><span>Call Response</span><select name="callResponse">'+opts(['Interested','Callback Requested','Not Reachable','Not Interested','Converted','Follow-up Scheduled'], 'Interested')+'</select></label>'
      + '<label class="rco-field"><span>Employee</span><input name="employee" value="'+esc(goldleafContext?.user_email||'Staff')+'"></label>'
      + '<label class="rco-field"><span>Next Follow-up Date</span><input name="followupDate" type="date"></label>'
      + '<label class="rco-field wide"><span>Notes / Remarks</span><textarea name="notes" rows="2"></textarea></label>'
      + '</div><input type="hidden" name="targetId" value="'+esc(targetId)+'">'
      + '<div class="retail-modal-actions"><button type="submit" class="primary">Save Call Log</button></div></form></section></div>';
    document.body.insertAdjacentHTML('beforeend', html);
  };
  window.rcoSaveCallLog = (e) => {
    e.preventDefault(); const f = e.target;
    saveDoc('crm-call-log', {
      callTargetType: f.callTargetType.value, targetId: f.targetId.value, callDate: f.callDate.value,
      name: f.name.value.trim(), mobile: f.mobile.value.trim(), callType: f.callType.value,
      callResponse: f.callResponse.value, employee: f.employee.value.trim(), followupDate: f.followupDate.value, notes: f.notes.value.trim()
    });
    document.getElementById('rcoCallModal')?.remove();
    say('Call log saved.'); render();
  };

  window.rcoSaveQuestion = (e) => {
    e.preventDefault(); const f = e.target;
    saveDoc('crm-question', { id: rcoState.crmEditId||undefined, question: f.question.value.trim(), questionType: f.questionType.value, isRequired: f.isRequired.value });
    rcoCloseCrmForm(); say('Feedback question saved.');
  };
  window.rcoSaveCampaign = (e) => {
    e.preventDefault(); const f = e.target;
    const qIds = Array.from(f.querySelectorAll('[name="camp_q"]:checked')).map(c=>c.value);
    saveDoc('crm-campaign', { id: rcoState.crmEditId||undefined, name: f.name.value.trim(), description: f.description.value.trim(), questionIds: qIds });
    rcoCloseCrmForm(); say('Campaign saved.');
  };
  window.rcoSaveFeedback = (e) => {
    e.preventDefault(); const f = e.target;
    const cust = (db.customers||[]).find(c=>c.id===f.customerId.value) || {};
    saveDoc('crm-feedback', {
      customerId: f.customerId.value, customerName: cust.name || f.customerName.value, mobile: cust.phone || f.mobile.value,
      campaign: f.campaign.value, source: f.source.value, saleBillNo: f.saleBillNo.value, response: f.response.value,
      status: f.status.value, description: f.description.value, filledBy: goldleafContext?.user_email || 'Staff', sentOn: todayStr()
    });
    rcoCloseCrmForm(); say('Feedback saved.');
  };
  window.rcoSaveVoucher = event => {
    event.preventDefault();
    const form=event.currentTarget;
    if(!session||!goldleafContext?.has_access||workspaceMode!=='retail'||!form.reportValidity())return;
    const f=form.elements;
    const from=Number(f.fromNo.value),to=Number(f.toNo.value),width=Number(f.prefixDigits.value),randomDigits=Number(f.randDigits.value);
    const name=f.name.value.trim(),ledgerName=f.ledgerName.value.trim(),prefix=f.prefix.value.trim(),suffix=f.suffix.value.trim();
    const validFrom=f.validFrom.value,validTo=f.validTo.value,redeemType=f.redeemType.value;
    const amount=n(f.amount.value),minPurchase=n(f.minPurchase.value);
    if(!name||!ledgerName||!validFrom||!validTo||validTo<validFrom)return say('Enter a name, ledger, and a valid voucher date range.');
    if(!['Amount','Percentage'].includes(redeemType)||amount<=0||(redeemType==='Percentage'&&amount>100)||minPurchase<0)return say('Enter a positive value and valid minimum purchase. Percentage must be at most 100.');
    if(!Number.isSafeInteger(from)||!Number.isSafeInteger(to)||from<1||to<from||to-from>=51)return say('Choose a range of 1 to 51 voucher numbers per batch.');
    if(!Number.isInteger(width)||width<1||width>16||!Number.isInteger(randomDigits)||randomDigits<0||randomDigits>8)return say('Use 1–16 number digits and 0–8 random digits.');
    const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const randomText=()=>Array.from(crypto.getRandomValues(new Uint8Array(randomDigits)),value=>alphabet[value&31]).join('');
    const used=new Set(docs('crm-voucher').map(row=>String(row.code||'').trim().toUpperCase()));
    const now=new Date().toISOString(),batch=[];
    for(let index=from;index<=to;index++){
      const number=String(index).padStart(width,'0');
      let code='';
      for(let attempt=0;attempt<(randomDigits?12:1);attempt++){
        const extra=randomText();
        code=prefix+(f.randPos.value==='Prefix'?extra+number:number+extra)+suffix;
        if(!used.has(code.toUpperCase()))break;
      }
      if(used.has(code.toUpperCase()))return say('Voucher code '+code+' already exists. Choose a different prefix or number range.');
      used.add(code.toUpperCase());
      batch.push({id:crypto.randomUUID(),kind:'crm-voucher',accountType:'customer',name,ledgerName,code,validFrom,validTo,
        redeemType,amount,minPurchase,isRedeemed:false,createdAt:now,updatedAt:now});
    }
    db.retailDocuments.push(...batch);
    let saving;
    try{saving=save()}catch(error){saving=Promise.reject(error)}
    rcoCloseCrmForm();
    if(typeof rcSaveStatus==='function')rcSaveStatus(saving,batch.length+' gift voucher(s)');
    else Promise.resolve(saving).then(()=>say(batch.length+' gift voucher(s) saved.')).catch(()=>say('Saved here. Cloud sync needs attention.'));
  };

  window.rcoExportCrmCsv = (tab) => {
    const q = v => '"'+String(v??'').replaceAll('"','""')+'"';
    let cols = [], rows = [];
    if(tab === 'Call Logs'){ cols = ['Date','Type','Name','Mobile','Call Type','Response','Employee','Follow-up','Notes']; rows = docs('crm-call-log').map(c=>[c.callDate||'',c.callTargetType||'',c.name||'',c.mobile||'',c.callType||'',c.callResponse||'',c.employee||'',c.followupDate||'',c.notes||'']); }
    else if(tab === 'Feedback'){ cols = ['Customer','Mobile','Campaign','Source','Bill No','Sent On','Response','Status','Description']; rows = docs('crm-feedback').map(f=>[f.customerName||'',f.mobile||'',f.campaign||'',f.source||'',f.saleBillNo||'',f.sentOn||'',f.response||'',f.status||'',f.description||'']); }
    else if(tab === 'Campaign'){ cols = ['Campaign Name','Description','Questions Count']; rows = docs('crm-campaign').map(c=>[c.name||'',c.description||'',c.questionIds?.length||0]); }
    else if(tab === 'Questions'){ cols = ['Question','Type','Required']; rows = docs('crm-question').map(x=>[x.question||'',x.questionType||'',x.isRequired||'Yes']); }
    const csv = [cols, ...rows].map(r=>r.map(q).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\ufeff'+csv], {type:'text/csv;charset=utf-8'}));
    const a = document.createElement('a'); a.href = url; a.download = 'goldleaf-crm-'+tab.toLowerCase().replace(/\s+/g,'-')+'.csv'; a.click(); setTimeout(()=>URL.revokeObjectURL(url), 1000);
  };
  function rcoCrmView(){
    const subTabs = ['Leads','Visitors','Call Logs','Calendar','Feedback','Campaign','Questions','Gift Voucher'];
    let body = '';

    if(rcoState.crmTab === 'Leads'){
      const list = docs('crm-lead').filter(l=>!rcoState.crmSearch || (l.name+l.mobile+l.leadNo).toLowerCase().includes(rcoState.crmSearch.toLowerCase()));
      if(rcoState.crmShowForm){
        const l = rcoState.crmEditId ? docs('crm-lead').find(x=>x.id===rcoState.crmEditId) : null;
        body = '<section class="rco-section-card"><h3>'+(l?'Edit Lead':'New Lead')+' <button type="button" onclick="rcoCloseCrmForm()">← Back</button></h3><form onsubmit="rcoSaveLead(event)"><div class="rco-grid">'
          + '<label class="rco-field"><span>Campaign</span><select name="campaign">'+opts(['None (Walk-in)', ...docs('crm-campaign').map(c=>c.name)], l?.campaign||'None (Walk-in)')+'</select></label>'
          + '<label class="rco-field"><span>Lead Status *</span><select name="status" required>'+opts(RCO_LEAD_STATUS, l?.status||'Open')+'</select></label>'
          + '<label class="rco-field"><span>Lead Source</span><select name="source">'+opts(RCO_LEAD_SOURCES, l?.source||'Walk-in')+'</select></label>'
          + '<label class="rco-field"><span>Lead Owner</span><input name="owner" value="'+esc(l?.owner||'')+'"></label>'
          + '<label class="rco-field"><span>Name *</span><input name="name" required value="'+esc(l?.name||'')+'"></label>'
          + '<label class="rco-field"><span>Mobile *</span><input name="mobile" type="tel" required value="'+esc(l?.mobile||'')+'"></label>'
          + '<label class="rco-field"><span>Email</span><input name="email" type="email" value="'+esc(l?.email||'')+'"></label>'
          + '<label class="rco-field"><span>City</span><input name="city" value="'+esc(l?.city||'')+'"></label>'
          + '<label class="rco-field"><span>Interested Products</span><input name="interestedProducts" value="'+esc(l?.interestedProducts||'')+'" placeholder="e.g. Necklace, Bangles"></label>'
          + '<label class="rco-field"><span>Budget ₹</span><input name="budget" type="number" step=".01" value="'+(l?.budget||'')+'"></label>'
          + '<label class="rco-field"><span>Follow-up Date</span><input name="followupDate" type="date" value="'+esc(l?.followupDate||'')+'"></label>'
          + '<label class="rco-field wide"><span>Notes</span><textarea name="notes" rows="2">'+esc(l?.notes||'')+'</textarea></label>'
          + '</div><div class="right" style="margin-top:12px"><button type="submit" class="primary">Save Lead</button></div></form></section>';
      } else {
        body = '<div class="rco-toolbar"><input class="rco-search" placeholder="Search Name / Mobile / Lead No..." value="'+esc(rcoState.crmSearch)+'" oninput="rcoState.crmSearch=this.value;render()"><button type="button" class="primary" onclick="rcoOpenCrmForm()">＋ Create Lead</button></div>'
          + (list.length ? table(['Lead No','Name','Mobile','Campaign','Source','Owner','Status','Follow-up','Actions'], list.map(l=>[esc(l.leadNo), '<b>'+esc(l.name)+'</b>', esc(l.mobile), esc(l.campaign), esc(l.source), esc(l.owner||'—'), '<span class="rco-badge rco-badge-open">'+esc(l.status)+'</span>', esc(l.followupDate||'—'), '<button type="button" onclick="rcoOpenCrmForm(\''+esc(l.id)+'\')">Edit</button> <button type="button" onclick="rcoOpenCallModal(\''+esc(l.name)+'\',\''+esc(l.mobile)+'\',\'Leads\',\''+esc(l.id)+'\')">📞 Call</button> <button type="button" class="primary" onclick="rcoConvertLeadToCustomer(\''+esc(l.id)+'\')">Convert</button> <button type="button" class="rb-delete-btn" onclick="rcoDelCrm(\'crm-lead\',\''+esc(l.id)+'\')">×</button>'])) : '<p class="empty">No leads yet.</p>');
      }
    }
    else if(rcoState.crmTab === 'Visitors'){
      const list = docs('crm-visitor').filter(v=>!rcoState.crmSearch || (v.name+v.mobile).toLowerCase().includes(rcoState.crmSearch.toLowerCase()));
      if(rcoState.crmShowForm){
        const v = rcoState.crmEditId ? docs('crm-visitor').find(x=>x.id===rcoState.crmEditId) : null;
        const vd = JSON.parse(localStorage.getItem('goldleaf-visitor-display') || '{"event":true,"products":true}');
        body = '<section class="rco-section-card"><h3><span>'+(v?'Edit Visitor':'New Visitor')+'</span><span><button type="button" onclick="rcoOpenVisitorDisplay()">⚙️ Display</button> <button type="button" onclick="rcoCloseCrmForm()">← Back</button></span></h3><form onsubmit="rcoSaveVisitor(event)">'
          + '<h4 style="margin:6px 0">Customer Information</h4><div class="rco-grid">'
          + '<label class="rco-field"><span>Visit Date</span><input name="visitDate" type="date" value="'+esc(v?.visitDate||todayStr())+'"></label>'
          + '<label class="rco-field"><span>Customer Number</span><input name="customerNo" value="'+esc(v?.customerNo||'')+'"></label>'
          + '<label class="rco-field"><span>Mobile Number *</span><input name="mobile" type="tel" required value="'+esc(v?.mobile||'')+'"></label>'
          + '<label class="rco-field"><span>Name *</span><input name="name" required value="'+esc(v?.name||'')+'"></label>'
          + '<label class="rco-field"><span>Email</span><input name="email" type="email" value="'+esc(v?.email||'')+'"></label>'
          + '<label class="rco-field"><span>Contact Person</span><input name="contactPerson" value="'+esc(v?.contactPerson||'')+'"></label>'
          + '<label class="rco-field"><span>Contact Mobile</span><input name="contactMobile" value="'+esc(v?.contactMobile||'')+'"></label>'
          + '<label class="rco-field"><span>Door No</span><input name="doorNo" value="'+esc(v?.doorNo||'')+'"></label>'
          + '<label class="rco-field"><span>Street Name</span><input name="street" value="'+esc(v?.street||'')+'"></label>'
          + '<label class="rco-field"><span>Type / Area</span><input name="area" value="'+esc(v?.area||'')+'"></label>'
          + '<label class="rco-field"><span>City</span><input name="city" value="'+esc(v?.city||'')+'"></label>'
          + '<label class="rco-field"><span>District</span><input name="district" value="'+esc(v?.district||'')+'"></label>'
          + '<label class="rco-field"><span>Pin Code</span><input name="pinCode" value="'+esc(v?.pinCode||'')+'"></label>'
          + '<label class="rco-field"><span>State</span><select name="state">'+opts(RCO_STATES, v?.state||'TAMIL NADU')+'</select></label>'
          + '<label class="rco-field"><span>Gender</span><select name="gender">'+opts(['Male','Female','Others'], v?.gender||'Female')+'</select></label>'
          + '<label class="rco-field"><span>Business Type</span><select name="businessType">'+opts(['','LARGE','MEDIUM','SMALL'], v?.businessType||'')+'</select></label>'
          + '<label class="rco-field"><span>Religion Type</span><select name="religion">'+opts(['','HINDU','MUSLIM','CHRISTIAN','OTHER'], v?.religion||'')+'</select></label>'
          + '<label class="rco-field"><span>Profession Type</span><input name="profession" value="'+esc(v?.profession||'')+'"></label>'
          + '<label class="rco-field"><span>Visitor Type</span><input name="visitorType" value="'+esc(v?.visitorType||'Walk-in')+'"></label>'
          + '<label class="rco-field"><span>Vehicle Type</span><input name="vehicleType" value="'+esc(v?.vehicleType||'')+'"></label>'
          + '<label class="rco-field"><span>Area Range</span><input name="areaRange" value="'+esc(v?.areaRange||'')+'"></label>'
          + '<label class="rco-field"><span>Festival Type</span><input name="festivalType" value="'+esc(v?.festivalType||'')+'"></label>'
          + '<label class="rco-field"><span>Customer Base</span><input name="customerBase" value="'+esc(v?.customerBase||'')+'"></label>'
          + '<label class="rco-field"><span>Customer Segment</span><input name="segment" value="'+esc(v?.segment||'')+'"></label>'
          + '<label class="rco-field"><span>Reference Name</span><input name="refName" value="'+esc(v?.refName||'')+'"></label>'
          + '<label class="rco-field"><span>Reference Mobile</span><input name="refMobile" value="'+esc(v?.refMobile||'')+'"></label>'
          + '<label class="rco-field"><span>Referred By</span><input name="referredBy" value="'+esc(v?.referredBy||'')+'"></label>'
          + '<label class="rco-field"><span>Employee Reference</span><input name="empRef" value="'+esc(v?.empRef||'')+'"></label>'
          + '<label class="rco-field"><span>Date of Birth</span><input name="dob" type="date" value="'+esc(v?.dob||'')+'"></label>'
          + '<label class="rco-field"><span>Anniversary Date</span><input name="anniversary" type="date" value="'+esc(v?.anniversary||'')+'"></label>'
          + '<label class="rco-field"><span>Follow-up Date</span><input name="followupDate" type="date" value="'+esc(v?.followupDate||'')+'"></label>'
          + '<label class="rco-field"><span>Age</span><input name="age" type="number" value="'+esc(v?.age||'')+'"></label>'
          + '<label class="rco-field"><span>Attend By</span><input name="attendBy" value="'+esc(v?.attendBy||'')+'"></label>'
          + '<label class="rco-field"><span>Supervised By</span><input name="supervisedBy" value="'+esc(v?.supervisedBy||'')+'"></label>'
          + '<label class="rco-field"><span>Visit Status</span><select name="visitStatus">'+opts(['Just Visit','Order','Purchase'], v?.visitStatus||'Just Visit')+'</select></label>'
          + '<label class="rco-field"><span>Status</span><input name="status" value="'+esc(v?.status||'Active')+'"></label>'
          + '<label class="rco-field"><span>Privilege Card No</span><input name="privilegeCard" value="'+esc(v?.privilegeCard||'')+'"></label>'
          + '<label class="rco-field"><span>Reason</span><input name="reason" value="'+esc(v?.reason||'')+'"></label>'
          + '<label class="rco-field"><span>Feedback</span><input name="feedback" value="'+esc(v?.feedback||'')+'"></label>'
          + '</div>'
          + (vd.event!==false ? '<h4 style="margin:14px 0 6px">Event Information</h4><div class="rco-grid">'
          + '<label class="rco-field"><span>Event Type</span><input name="eventType" value="'+esc(v?.eventType||'')+'"></label>'
          + '<label class="rco-field"><span>Event Date</span><input name="eventDate" type="date" value="'+esc(v?.eventDate||'')+'"></label>'
          + '<label class="rco-field"><span>Event Area</span><input name="eventArea" value="'+esc(v?.eventArea||'')+'"></label>'
          + '<label class="rco-field"><span>Event City</span><input name="eventCity" value="'+esc(v?.eventCity||'')+'"></label>'
          + '<label class="rco-field"><span>Event Hall Name</span><input name="eventHall" value="'+esc(v?.eventHall||'')+'"></label>'
          + '<label class="rco-field"><span>Event Contact Person</span><input name="eventContact" value="'+esc(v?.eventContact||'')+'"></label>'
          + '<label class="rco-field"><span>Event Contact Mobile</span><input name="eventContactMobile" value="'+esc(v?.eventContactMobile||'')+'"></label>'
          + '</div>' : '<input type="hidden" name="eventType"><input type="hidden" name="eventDate"><input type="hidden" name="eventArea"><input type="hidden" name="eventCity"><input type="hidden" name="eventHall"><input type="hidden" name="eventContact"><input type="hidden" name="eventContactMobile">')
          + (vd.products!==false ? '<h4 style="margin:14px 0 6px">Product Information <button type="button" onclick="document.getElementById(\'rcoVisProds\').insertAdjacentHTML(\'beforeend\',\'<tr class=rco-vis-prod><td><input name=vp_prod placeholder=Product></td><td><select name=vp_orn>'+opts(RCO_ORNS,'Gold').replace(/"/g,'&quot;')+'</select></td><td><input name=vp_qty type=number value=1></td><td><input name=vp_wt type=number step=.001></td><td><input name=vp_wst type=number step=.01></td><td><input name=vp_amt type=number step=.01></td><td><button type=button class=rb-delete-btn onclick=this.closest(&quot;tr&quot;).remove()>×</button></td></tr>\')">＋ Add</button></h4>'
          + '<div class="table"><table><thead><tr><th>Product</th><th>Ornament</th><th>Qty</th><th>Weight</th><th>Wst %</th><th>Amount</th><th></th></tr></thead><tbody id="rcoVisProds">'+(v?.products||[{}]).map(p=>'<tr class="rco-vis-prod"><td><input name="vp_prod" value="'+esc(p.product||'')+'"></td><td><select name="vp_orn">'+opts(RCO_ORNS,p.ornament||'Gold')+'</select></td><td><input name="vp_qty" type="number" value="'+(p.qty||1)+'"></td><td><input name="vp_wt" type="number" step=".001" value="'+(p.weight||0)+'"></td><td><input name="vp_wst" type="number" step=".01" value="'+(p.wst||0)+'"></td><td><input name="vp_amt" type="number" step=".01" value="'+(p.amount||0)+'"></td><td><button type="button" class="rb-delete-btn" onclick="this.closest(\'tr\').remove()">×</button></td></tr>').join('')+'</tbody></table></div>' : '')
          + '<div class="right" style="margin-top:12px"><button type="submit" class="primary">Save Visitor</button></div></form></section>';
      } else {
        body = '<div class="rco-toolbar"><input class="rco-search" placeholder="Search Visitor Name / Mobile..." value="'+esc(rcoState.crmSearch)+'" oninput="rcoState.crmSearch=this.value;render()"><button type="button" class="primary" onclick="rcoOpenCrmForm()">＋ Create Visitor</button></div>'
          + (list.length ? table(['Visit Date','Name','Mobile','City','Attend By','Visit Status','Follow-up','Actions'], list.map(v=>[esc(v.visitDate), '<b>'+esc(v.name)+'</b>', esc(v.mobile), esc(v.city||'—'), esc(v.attendBy||'—'), '<span class="rco-badge rco-badge-open">'+esc(v.visitStatus)+'</span>', esc(v.followupDate||'—'), '<button type="button" onclick="rcoOpenCrmForm(\''+esc(v.id)+'\')">Edit</button> <button type="button" class="rb-delete-btn" onclick="rcoDelCrm(\'crm-visitor\',\''+esc(v.id)+'\')">×</button>'])) : '<p class="empty">No visitors recorded yet.</p>');
      }
    }
    else if(rcoState.crmTab === 'Call Logs'){
      const list = docs('crm-call-log').filter(c=>(rcoState.callTypeFilter==='All'||c.callTargetType===rcoState.callTypeFilter) && (!rcoState.crmSearch || (c.name+c.mobile+c.notes).toLowerCase().includes(rcoState.crmSearch.toLowerCase())));
      body = '<div class="rco-toolbar"><div class="rco-toolbar-left"><input class="rco-search" placeholder="Search Customer Name / Mobile..." value="'+esc(rcoState.crmSearch)+'" oninput="rcoState.crmSearch=this.value;render()"><select onchange="rcoState.callTypeFilter=this.value;render()">'+opts(['All','Customers','Visitors','Leads'], rcoState.callTypeFilter)+'</select></div><div class="rco-toolbar-right"><button type="button" onclick="rcoExportCrmCsv(\'Call Logs\')">Export CSV</button><button type="button" class="primary" onclick="rcoOpenCallModal()">＋ Log Call</button></div></div>'
        + (list.length ? table(['Date','Type','Name','Mobile','Call Type','Response','Employee','Follow-up','Notes',''], list.map(c=>[esc(c.callDate), esc(c.callTargetType), '<b>'+esc(c.name)+'</b>', esc(c.mobile), esc(c.callType), '<span class="rco-badge rco-badge-open">'+esc(c.callResponse)+'</span>', esc(c.employee), esc(c.followupDate||'—'), esc(c.notes||'—'), '<button type="button" class="rb-delete-btn" onclick="rcoDelCrm(\'crm-call-log\',\''+esc(c.id)+'\')">×</button>'])) : '<p class="empty">No call logs yet.</p>');
    }
    else if(rcoState.crmTab === 'Calendar'){
      const [yr, mo] = rcoState.calMonth.split('-').map(Number);
      const first = new Date(yr, mo-1, 1), startDay = first.getDay(), daysInMo = new Date(yr, mo, 0).getDate();
      const eventsByDay = {};
      const addEv = (dt, label, cls='') => { if(!dt||!dt.startsWith(rcoState.calMonth)) return; const d = parseInt(dt.slice(8,10),10); (eventsByDay[d]=eventsByDay[d]||[]).push({label,cls}); };
      docs('crm-lead').forEach(l=>addEv(l.followupDate, 'Lead: '+l.name));
      docs('crm-visitor').forEach(v=>addEv(v.followupDate, 'Visit: '+v.name));
      docs('crm-call-log').forEach(c=>addEv(c.followupDate, 'Call: '+c.name));
      docs('retail-order').forEach(o=>addEv(o.deliveryDate, 'Order Due: '+o.orderNo, 'order'));
      (db.customers||[]).forEach(c=>{
        if(c.dob && c.dob.slice(5,7)===rcoState.calMonth.slice(5,7)) addEv(rcoState.calMonth+'-'+c.dob.slice(8,10), '🎂 '+c.name, 'bday');
        if(c.anniversary && c.anniversary.slice(5,7)===rcoState.calMonth.slice(5,7)) addEv(rcoState.calMonth+'-'+c.anniversary.slice(8,10), '💍 '+c.name, 'bday');
      });
      const prevM = new Date(Date.UTC(yr, mo-2, 1)).toISOString().slice(0,7), nextM = new Date(Date.UTC(yr, mo, 1)).toISOString().slice(0,7);
      let cells = '';
      for(let i=0;i<startDay;i++) cells += '<div class="rco-cal-cell muted"></div>';
      const tod = todayStr();
      for(let d=1; d<=daysInMo; d++){
        const dStr = rcoState.calMonth + '-' + String(d).padStart(2,'0');
        const evs = (eventsByDay[d]||[]).map(e=>'<div class="rco-cal-ev '+e.cls+'" title="'+esc(e.label)+'">'+esc(e.label)+'</div>').join('');
        cells += '<div class="rco-cal-cell '+(dStr===tod?'today':'')+'"><b>'+d+'</b>'+evs+'</div>';
      }
      body = '<div class="rco-toolbar"><div class="rco-toolbar-left"><button type="button" onclick="rcoState.calMonth=\''+prevM+'\';render()">◀</button><b>'+first.toLocaleString('en-IN',{month:'long',year:'numeric'})+'</b><button type="button" onclick="rcoState.calMonth=\''+nextM+'\';render()">▶</button><button type="button" onclick="rcoState.calMonth=\''+todayStr().slice(0,7)+'\';render()">Today</button></div></div>'
        + '<div class="rco-cal-wrap"><div class="rco-cal-grid">'+['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(w=>'<div class="rco-cal-head">'+w+'</div>').join('')+cells+'</div></div>';
    }
    else if(rcoState.crmTab === 'Feedback'){
      const list = docs('crm-feedback');
      if(rcoState.crmShowForm){
        body = '<section class="rco-section-card"><h3>Record Feedback <button type="button" onclick="rcoCloseCrmForm()">← Back</button></h3><form onsubmit="rcoSaveFeedback(event)"><div class="rco-grid">'
          + '<label class="rco-field"><span>Customer</span><select name="customerId">'+custOpts('','Walk-in / Manual')+'</select></label>'
          + '<label class="rco-field"><span>Customer Name</span><input name="customerName"></label>'
          + '<label class="rco-field"><span>Mobile</span><input name="mobile" type="tel"></label>'
          + '<label class="rco-field"><span>Campaign</span><select name="campaign">'+opts(['General', ...docs('crm-campaign').map(c=>c.name)], 'General')+'</select></label>'
          + '<label class="rco-field"><span>Source</span><select name="source">'+opts(['Sale Bill','Walk-in','WhatsApp'], 'Sale Bill')+'</select></label>'
          + '<label class="rco-field"><span>Sale Bill No</span><input name="saleBillNo"></label>'
          + '<label class="rco-field"><span>Response</span><select name="response">'+opts(['Excellent','Good','Average','Needs Attention'], 'Excellent')+'</select></label>'
          + '<label class="rco-field"><span>Status</span><select name="status">'+opts(['Completed','Pending'], 'Completed')+'</select></label>'
          + '<label class="rco-field wide"><span>Description / Comments</span><textarea name="description" rows="2"></textarea></label>'
          + '</div><div class="right" style="margin-top:12px"><button type="submit" class="primary">Save Feedback</button></div></form></section>';
      } else {
        body = '<div class="rco-toolbar"><span>Customer Feedback Responses</span><div class="rco-toolbar-right"><button type="button" onclick="rcoExportCrmCsv(\'Feedback\')">Export CSV</button><button type="button" class="primary" onclick="rcoOpenCrmForm()">＋ Record Feedback</button></div></div>'
          + (list.length ? table(['Customer','Mobile','Campaign','Source','Bill No','Sent On','Response','Status','Description',''], list.map(f=>['<b>'+esc(f.customerName)+'</b>', esc(f.mobile), esc(f.campaign), esc(f.source), esc(f.saleBillNo||'—'), esc(f.sentOn), '<span class="rco-badge rco-badge-open">'+esc(f.response)+'</span>', esc(f.status), esc(f.description||'—'), '<button type="button" class="rb-delete-btn" onclick="rcoDelCrm(\'crm-feedback\',\''+esc(f.id)+'\')">×</button>'])) : '<p class="empty">No feedback entries yet.</p>');
      }
    }
    else if(rcoState.crmTab === 'Campaign'){
      const list = docs('crm-campaign'), qs = docs('crm-question');
      if(rcoState.crmShowForm){
        const c = rcoState.crmEditId ? list.find(x=>x.id===rcoState.crmEditId) : null;
        body = '<section class="rco-section-card"><h3>'+(c?'Edit Campaign':'Create Campaign')+' <button type="button" onclick="rcoCloseCrmForm()">← Back</button></h3><form onsubmit="rcoSaveCampaign(event)"><div class="rco-grid-2">'
          + '<label class="rco-field"><span>Campaign Name *</span><input name="name" required value="'+esc(c?.name||'')+'"></label>'
          + '<label class="rco-field wide"><span>Description</span><textarea name="description" rows="2">'+esc(c?.description||'')+'</textarea></label>'
          + '</div><div class="rco-field" style="margin-top:10px"><span>Select Questions</span><div class="rco-check-row">'+(qs.length?qs.map(q=>'<label><input type="checkbox" name="camp_q" value="'+esc(q.id)+'" '+((c?.questionIds||[]).includes(q.id)?'checked':'')+'> '+esc(q.question)+' ('+esc(q.questionType)+')</label>').join(''):'<span class="muted">Create questions in the Questions tab first.</span>')+'</div></div>'
          + '<div class="right" style="margin-top:12px"><button type="submit" class="primary">Save Campaign</button></div></form></section>';
      } else {
        body = '<div class="rco-toolbar"><span>Campaigns</span><div class="rco-toolbar-right"><button type="button" onclick="rcoExportCrmCsv(\'Campaign\')">Export CSV</button><button type="button" class="primary" onclick="rcoOpenCrmForm()">＋ Create Campaign</button></div></div>'
          + (list.length ? table(['Campaign Name','Description','Questions','Actions'], list.map(c=>['<b>'+esc(c.name)+'</b>', esc(c.description||'—'), (c.questionIds?.length||0)+' questions', '<button type="button" onclick="rcoOpenCrmForm(\''+esc(c.id)+'\')">Edit</button> <button type="button" class="rb-delete-btn" onclick="rcoDelCrm(\'crm-campaign\',\''+esc(c.id)+'\')">×</button>'])) : '<p class="empty">No campaigns yet.</p>');
      }
    }
    else if(rcoState.crmTab === 'Questions'){
      const list = docs('crm-question');
      if(rcoState.crmShowForm){
        const q = rcoState.crmEditId ? list.find(x=>x.id===rcoState.crmEditId) : null;
        body = '<section class="rco-section-card"><h3>'+(q?'Edit Question':'Create Question')+' <button type="button" onclick="rcoCloseCrmForm()">← Back</button></h3><form onsubmit="rcoSaveQuestion(event)"><div class="rco-grid-3">'
          + '<label class="rco-field wide"><span>Question *</span><input name="question" required value="'+esc(q?.question||'')+'"></label>'
          + '<label class="rco-field"><span>Question Type *</span><select name="questionType" required>'+opts(['Smiley','Thumbs','Rating','Options','Notes'], q?.questionType||'Rating')+'</select></label>'
          + '<label class="rco-field"><span>Is Required</span><select name="isRequired">'+opts(['Yes','No'], q?.isRequired||'Yes')+'</select></label>'
          + '</div><div class="right" style="margin-top:12px"><button type="submit" class="primary">Save Question</button></div></form></section>';
      } else {
        body = '<div class="rco-toolbar"><span>Feedback Questions</span><div class="rco-toolbar-right"><button type="button" onclick="rcoExportCrmCsv(\'Questions\')">Export CSV</button><button type="button" class="primary" onclick="rcoOpenCrmForm()">＋ Create Question</button></div></div>'
          + (list.length ? table(['Question','Type','Required','Actions'], list.map(q=>['<b>'+esc(q.question)+'</b>', esc(q.questionType), esc(q.isRequired), '<button type="button" onclick="rcoOpenCrmForm(\''+esc(q.id)+'\')">Edit</button> <button type="button" class="rb-delete-btn" onclick="rcoDelCrm(\'crm-question\',\''+esc(q.id)+'\')">×</button>'])) : '<p class="empty">No questions yet.</p>');
      }
    }
    else if(rcoState.crmTab === 'Gift Voucher'){
      const list = docs('crm-voucher').map(row=>({...row,isRedeemed:row.isRedeemed||rbCustomerSales().some(sale=>sale.giftVoucherId===row.id)}));
      if(rcoState.crmShowForm){
        body = '<section class="rco-section-card"><h3>Create Gift Vouchers <button type="button" onclick="rcoCloseCrmForm()">← Back</button></h3><form onsubmit="rcoSaveVoucher(event)"><div class="rco-grid">'
          + '<label class="rco-field"><span>Name *</span><input name="name" required placeholder="e.g. Diwali Gift"></label>'
          + '<label class="rco-field"><span>Ledger Name *</span><input name="ledgerName" required value="Gift Voucher Account"></label>'
          + '<label class="rco-field"><span>Valid From *</span><input name="validFrom" type="date" required value="'+todayStr()+'"></label>'
          + '<label class="rco-field"><span>Valid To *</span><input name="validTo" type="date" required></label>'
          + '<label class="rco-field"><span>Redeem Type *</span><select name="redeemType" required>'+opts(['Amount','Percentage'],'Amount')+'</select></label>'
          + '<label class="rco-field"><span>Amount / % *</span><input name="amount" type="number" required step=".01"></label>'
          + '<label class="rco-field"><span>Min Purchased Value</span><input name="minPurchase" type="number" step=".01" value="0"></label>'
          + '<label class="rco-field"><span>From No *</span><input name="fromNo" type="number" required value="1"></label>'
          + '<label class="rco-field"><span>To No *</span><input name="toNo" type="number" required value="5"></label>'
          + '<label class="rco-field"><span>Code Prefix</span><input name="prefix" value="GL-"></label>'
          + '<label class="rco-field"><span>Code Suffix</span><input name="suffix"></label>'
          + '<label class="rco-field"><span>Prefix Digits</span><input name="prefixDigits" type="number" value="3"></label>'
          + '<label class="rco-field"><span>Random String Position</span><select name="randPos">'+opts(['Suffix','Prefix'],'Suffix')+'</select></label>'
          + '<label class="rco-field"><span>Random String Digits</span><input name="randDigits" type="number" value="4"></label>'
          + '</div><div class="right" style="margin-top:12px"><button type="submit" class="primary">Generate Vouchers</button></div></form></section>';
      } else {
        body = '<div class="rco-toolbar"><span>Gift Vouchers ('+list.length+')</span><button type="button" class="primary" onclick="rcoOpenCrmForm()">＋ Create Vouchers</button></div>'
          + (list.length ? table(['Name','Code','Ledger','Value','Valid From','Valid To','Status','Actions'], list.map(v=>['<b>'+esc(v.name)+'</b>', '<code>'+esc(v.code)+'</code>', esc(v.ledgerName), v.redeemType==='Percentage'?v.amount+'%':rateMoney(v.amount), esc(v.validFrom), esc(v.validTo), '<span class="rco-badge '+(v.isRedeemed?'rco-badge-closed':'rco-badge-open')+'">'+(v.isRedeemed?'Redeemed':'Valid')+'</span>', '<button type="button" onclick="rcoToggleVoucher(\''+esc(v.id)+'\')">'+(v.isRedeemed?'Mark Valid':'Redeem')+'</button> <button type="button" class="rb-delete-btn" onclick="rcoDelCrm(\'crm-voucher\',\''+esc(v.id)+'\')">×</button>'])) : '<p class="empty">No gift vouchers created yet.</p>');
      }
    }

    return header('Retail CRM', '')
      + '<div class="rco-tabs">' + subTabs.map(t=>'<button type="button" class="'+(rcoState.crmTab===t?'active':'')+'" onclick="rcoSetCrmTab(\''+t+'\')">'+esc(t)+'</button>').join('') + '</div>'
      + '<section class="panel">' + body + '</section>';
  }
  window.rcoDelCrm = async (t, id) => { if(await glModalConfirm('Delete this record?')){ delDoc(t, id); render(); } };
  window.rcoToggleVoucher = (id) => { if(rbCustomerSales().some(sale=>sale.giftVoucherId===id))return say('This voucher is linked to a saved sales bill.'); const v = docs('crm-voucher').find(x=>x.id===id); if(v){ v.isRedeemed=!v.isRedeemed; saveDoc('crm-voucher', v); render(); } };

  // ======================== 3. RETAIL CUSTOMER REGISTRATION & 360 VIEW ========================
  window.rcoAddFamilyRow = () => {
    const c = document.getElementById('rcoFamilyList'); if(!c) return;
    c.insertAdjacentHTML('beforeend', rcoFamilyCardMarkup({}));
  };
  function rcoFamilyCardMarkup(fm){
    return '<div class="rco-family-card"><button type="button" class="rb-delete-btn" style="position:absolute;top:8px;right:8px" onclick="this.closest(\'.rco-family-card\').remove()">×</button>'
      + '<div class="rco-grid">'
      + '<label class="rco-field"><span>Member Name *</span><input name="fm_name" required value="'+esc(fm.name||'')+'"></label>'
      + '<label class="rco-field"><span>Mobile No *</span><input name="fm_mobile" type="tel" inputmode="numeric" maxlength="10" pattern="[0-9]{10}" title="Enter exact 10-digit numeric mobile number" placeholder="10-digit mobile" required value="'+esc(String(fm.mobile||'').replace(/\D/g,'').slice(0,10))+'" oninput="this.value=this.value.replace(/\\D+/g,\'\').slice(0,10)"></label>'
      + '<label class="rco-field"><span>Relationship *</span><select name="fm_rel" required>'+opts(['Spouse','Son','Daughter','Father','Mother','Guardian'], fm.relationship||'Spouse')+'</select></label>'
      + '<label class="rco-field"><span>Gender</span><select name="fm_gender">'+opts(['FEMALE','MALE','OTHER'], fm.gender||'FEMALE')+'</select></label>'
      + '<label class="rco-field"><span>Occupation *</span><input name="fm_occ" required value="'+esc(fm.occupation||'Homemaker')+'"></label>'
      + '<label class="rco-field"><span>Marital Status *</span><select name="fm_marital" required>'+opts(['MARRIED','UNMARRIED','DIVORCED','WIDOWED'], fm.maritalStatus||'MARRIED')+'</select></label>'
      + '<label class="rco-field"><span>Date of Birth</span><input name="fm_dob" type="date" value="'+esc(fm.dob||'')+'"></label>'
      + '<label class="rco-field"><span>Anniversary Date</span><input name="fm_anniv" type="date" value="'+esc(fm.anniversary||'')+'"></label>'
      + '<label class="rco-field"><span>Blood Group</span><select name="fm_blood">'+opts(['','O+','O-','A+','A-','B+','B-','AB+','AB-','Unknown'], fm.bloodGroup||'')+'</select></label>'
      + '<label class="rco-field"><span>Religion</span><select name="fm_relig">'+opts(['','HINDU','MUSLIM','CHRISTIAN'], fm.religion||'')+'</select></label>'
      + '<label class="rco-field"><span>Email Id</span><input name="fm_email" type="email" value="'+esc(fm.email||'')+'"></label>'
      + '<label class="rco-field"><span style="margin-top:20px"><input name="fm_nominee" type="checkbox" '+(fm.nominee?'checked':'')+'> Nominee</span></label>'
      + '</div></div>';
  }

  window.rcoSaveRetailCustomer = (e) => {
    e.preventDefault(); const f = e.target;
    const name = f.name.value.trim(), rawPhone = f.phone.value.trim(), rawAlt = f.alternatePhone.value.trim(), rawWa = f.whatsapp.value.trim();
    if(!name) return say('Customer Name is required.');
    const phone = rawPhone.replace(/\D/g,''), altPhone = rawAlt.replace(/\D/g,''), whatsapp = rawWa.replace(/\D/g,'');
    if(rawPhone && (phone !== rawPhone || phone.length !== 10)) return say('Customer mobile number must be exact 10 numeric digits.');
    if(rawAlt && (altPhone !== rawAlt || altPhone.length !== 10)) return say('Alternate number must be exact 10 numeric digits.');
    if(rawWa && (whatsapp !== rawWa || whatsapp.length !== 10)) return say('WhatsApp number must be exact 10 numeric digits.');
    const allowDup = f.allowMobileDuplicate?.checked;
    if(!allowDup && phone && db.customers.some(c=>c.id!==rcoState.custEditId && String(c.phone||c.mobile||'').replace(/\D/g,'').slice(-10)===phone)){
      return say('Mobile number already registered. Tick "Is Allow Mobile Duplicate" if intentional.');
    }
    if(f.bankAccNo.value && f.bankAccNo.value !== f.bankAccConfirm.value){
      return say('Bank Account Numbers do not match.');
    }
    const family = [];
    for (const card of f.querySelectorAll('.rco-family-card')) {
      const mName = card.querySelector('[name="fm_name"]')?.value?.trim();
      if(mName) {
        const rawFmMob = card.querySelector('[name="fm_mobile"]')?.value?.trim() || '';
        const cleanFmMob = rawFmMob.replace(/\D/g,'');
        if(rawFmMob && (cleanFmMob !== rawFmMob || cleanFmMob.length !== 10)) return say('Family member mobile number must be exact 10 numeric digits.');
        family.push({
          nominee: !!card.querySelector('[name="fm_nominee"]')?.checked,
          name: mName, mobile: cleanFmMob,
          gender: card.querySelector('[name="fm_gender"]')?.value||'', religion: card.querySelector('[name="fm_relig"]')?.value||'',
          relationship: card.querySelector('[name="fm_rel"]')?.value||'', occupation: card.querySelector('[name="fm_occ"]')?.value||'',
          dob: card.querySelector('[name="fm_dob"]')?.value||'', anniversary: card.querySelector('[name="fm_anniv"]')?.value||'',
          bloodGroup: card.querySelector('[name="fm_blood"]')?.value||'', email: card.querySelector('[name="fm_email"]')?.value||'',
          maritalStatus: card.querySelector('[name="fm_marital"]')?.value||'MARRIED'
        });
      }
    }
    const old = rcoState.custEditId ? db.customers.find(c=>c.id===rcoState.custEditId) : null;
    const waVer = (window.glReadCustomerWaVerified && glReadCustomerWaVerified('rcophone', phone))
      || (window.glReadCustomerWaVerified && glReadCustomerWaVerified('rcowa', whatsapp))
      || (old?.whatsappVerified ? { whatsappVerified: true, whatsappVerifiedPhone: old.whatsappVerifiedPhone, whatsappVerifiedAt: old.whatsappVerifiedAt } : null);
    const row = Object.assign({}, old || {}, waVer || {}, {
      id: old?.id || crypto.randomUUID(),
      customerNo: f.customerNo.value.trim() || old?.customerNo || ('C-' + Date.now().toString().slice(-5)),
      salutation: f.salutation.value, name, printName: f.printName.value.trim() || name,
      doorNo: f.doorNo.value.trim(), address: f.address.value.trim(), city: f.city.value.trim(), area: f.area.value.trim(),
      pinCode: f.pinCode.value.trim(), district: f.district.value.trim(), state: f.state.value,
      phone, mobile: phone, alternatePhone: altPhone, whatsapp, email: f.email.value.trim(),
      team: f.team.value, relationType: f.relationType.value, relationName: f.relationName.value.trim(),
      allowMobileDuplicate: !!allowDup, isDnd: !!f.isDnd?.checked, isAddressVerified: !!f.isAddressVerified?.checked, isEnableLogin: !!f.isEnableLogin?.checked,
      dob: f.dob.value, gender: f.gender.value, bloodGroup: f.bloodGroup.value, anniversary: f.anniversary.value,
      customerGroup: f.customerGroup.value.trim(), parentGroup: f.parentGroup?.value || 'Sundry Debtors', businessType: f.businessType.value, religion: f.religion.value, tcsTds: f.tcsTds.value, ornamentsType: f.ornamentsType.value,
      contactPerson: f.contactPerson.value.trim(), stdCode: f.stdCode.value.trim(), landline: f.landline.value.trim(),
      aadhaar: f.aadhaar.value.trim(), gstRegType: f.gstRegType.value, gst: f.gst.value.trim().toUpperCase(), pan: f.pan.value.trim().toUpperCase(), udyam: f.udyam.value.trim(),
      excelRef: f.excelRef.value.trim(), whatsappGroup: f.whatsappGroup.value.trim(), segment: f.segment.value.trim(),
      profession: f.profession.value.trim(), vehicleType: f.vehicleType.value.trim(), customerBase: f.customerBase.value.trim(),
      influenceBy: f.influenceBy.value.trim(), assignedBy: f.assignedBy.value.trim(), referrer: f.referrer.value, remarks: f.remarks.value.trim(),
      opening: n(f.opening.value),
      bankName: f.bankName.value.trim(), bankAccNo: f.bankAccNo.value.trim(), bankBranch: f.bankBranch.value.trim(), ifsc: f.ifsc.value.trim().toUpperCase(), bankHolder: f.bankHolder.value.trim(),
      family,
      updatedAt: new Date().toISOString(), createdAt: old?.createdAt || new Date().toISOString()
    });
    const idx = db.customers.findIndex(c=>c.id===row.id);
    if(idx<0) db.customers.push(row); else db.customers[idx] = row;
    save(); pushCloud();
    rcoState.custShowForm = false; rcoState.custEditId = '';
    say('Customer profile saved.'); render();
  };

  window.rcoDownloadCustomerTemplate = () => {
    const q = v => '"' + String(v ?? '').replaceAll('"', '""') + '"';
    const headers = ['Customer No', 'Salutation', 'Name', 'Mobile', 'WhatsApp', 'Alternate Phone', 'Email', 'Gender', 'DOB', 'Anniversary', 'Door No', 'Address', 'Area', 'City', 'District', 'State', 'Pin Code', 'PAN', 'GST', 'Aadhaar', 'Opening Balance', 'Customer Group', 'Segment', 'Team', 'Remarks'];
    const sample = ['C-1001', 'Mr.', 'Karthik Sundaram', '9876543210', '9876543210', '', 'karthik@example.com', 'Male', '1990-05-14', '', '12', 'Anna Salai', 'T. Nagar', 'Chennai', 'Chennai', 'TAMIL NADU', '600017', 'ABCDE1234F', '', '', '0', 'Retail', 'VIP', 'AK', 'Sample row - replace or add rows below'];
    const csv = [headers, sample].map(r => r.map(q).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = 'goldleaf-customer-upload-format.csv'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    say('Downloaded customer upload format (goldleaf-customer-upload-format.csv).');
  };
  function rcoParseCsvRows(text) {
    const rows = [];
    let row = [], cur = '', inQ = false;
    const s = String(text || '').replace(/^\uFEFF/, '');
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (inQ) {
        if (ch === '"' && s[i + 1] === '"') { cur += '"'; i++; }
        else if (ch === '"') inQ = false;
        else cur += ch;
      } else {
        if (ch === '"') inQ = true;
        else if (ch === ',') { row.push(cur.trim()); cur = ''; }
        else if (ch === '\r' || ch === '\n') {
          if (ch === '\r' && s[i + 1] === '\n') i++;
          row.push(cur.trim());
          if (row.some(c => c !== '')) rows.push(row);
          row = []; cur = '';
        } else cur += ch;
      }
    }
    row.push(cur.trim());
    if (row.some(c => c !== '')) rows.push(row);
    return rows;
  }
  window.rcoUploadCustomerCsv = async (input) => {
    const file = input?.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const rows = rcoParseCsvRows(text);
      if (rows.length < 2) return say('CSV file has no customer rows.');
      const hdr = rows[0].map(h => String(h || '').toLowerCase().replace(/[^a-z0-9]+/g, ''));
      const col = (...names) => {
        for (const nm of names) {
          const idx = hdr.indexOf(nm.toLowerCase().replace(/[^a-z0-9]+/g, ''));
          if (idx >= 0) return idx;
        }
        return -1;
      };
      const iNo = col('customerno', 'custno', 'code');
      const iSal = col('salutation', 'title');
      const iName = col('name', 'customername', 'fullname');
      const iMob = col('mobile', 'phone', 'mobilenumber', 'phonenumber');
      const iWa = col('whatsapp', 'whatsappno');
      const iAlt = col('alternatephone', 'altphone', 'alternatenumber');
      const iEmail = col('email', 'emailid');
      const iGen = col('gender');
      const iDob = col('dob', 'dateofbirth');
      const iAnn = col('anniversary', 'anniversarydate');
      const iDoor = col('doorno');
      const iAddr = col('address', 'addressline1', 'street');
      const iArea = col('area', 'streetarea');
      const iCity = col('city');
      const iDist = col('district');
      const iState = col('state');
      const iPin = col('pincode', 'pin');
      const iPan = col('pan', 'pannumber');
      const iGst = col('gst', 'gstno', 'gstin');
      const iAad = col('aadhaar', 'aadhaarnumber');
      const iOb = col('openingbalance', 'opening', 'openingbalance');
      const iGrp = col('customergroup', 'group');
      const iSeg = col('segment');
      const iTeam = col('team');
      const iRem = col('remarks', 'notes');
      if (iName < 0) return say('CSV must include a "Name" column. Download the Format CSV first.');
      if (!Array.isArray(db.customers)) db.customers = [];
      let added = 0, updated = 0, skipped = 0;
      const now = new Date().toISOString();
      for (let r = 1; r < rows.length; r++) {
        const v = rows[r];
        const get = idx => (idx >= 0 && idx < v.length) ? String(v[idx] || '').trim() : '';
        const name = get(iName);
        if (!name) { skipped++; continue; }
        const rawPhone = get(iMob).replace(/\D+/g, '').slice(-10);
        const custNo = get(iNo);
        const existing = db.customers.find(c =>
          (rawPhone && String(c.phone || c.mobile || '').replace(/\D+/g, '').slice(-10) === rawPhone)
          || (custNo && String(c.customerNo || '').toLowerCase() === custNo.toLowerCase())
        );
        const row = Object.assign({}, existing || {}, {
          id: existing?.id || crypto.randomUUID(),
          customerNo: custNo || existing?.customerNo || ('C-' + Date.now().toString().slice(-5) + '-' + r),
          salutation: get(iSal) || existing?.salutation || 'Mr.',
          name,
          printName: existing?.printName || name,
          phone: rawPhone || get(iMob) || existing?.phone || '',
          mobile: rawPhone || get(iMob) || existing?.mobile || '',
          whatsapp: get(iWa).replace(/\D+/g, '').slice(-10) || rawPhone || existing?.whatsapp || '',
          alternatePhone: get(iAlt) || existing?.alternatePhone || '',
          email: get(iEmail) || existing?.email || '',
          gender: get(iGen) || existing?.gender || '',
          dob: get(iDob) || existing?.dob || '',
          anniversary: get(iAnn) || existing?.anniversary || '',
          doorNo: get(iDoor) || existing?.doorNo || '',
          address: get(iAddr) || existing?.address || '',
          area: get(iArea) || existing?.area || '',
          city: get(iCity) || existing?.city || '',
          district: get(iDist) || existing?.district || '',
          state: get(iState) || existing?.state || 'TAMIL NADU',
          pinCode: get(iPin) || existing?.pinCode || '',
          pan: get(iPan).toUpperCase() || existing?.pan || '',
          gst: get(iGst).toUpperCase() || existing?.gst || '',
          aadhaar: get(iAad) || existing?.aadhaar || '',
          opening: iOb >= 0 && get(iOb) !== '' ? n(get(iOb)) : (existing?.opening || 0),
          customerGroup: get(iGrp) || existing?.customerGroup || '',
          parentGroup: existing?.parentGroup || 'Sundry Debtors',
          segment: get(iSeg) || existing?.segment || '',
          team: get(iTeam) || existing?.team || '',
          remarks: get(iRem) || existing?.remarks || '',
          updatedAt: now,
          createdAt: existing?.createdAt || now
        });
        if (existing) {
          const idx = db.customers.findIndex(c => c.id === existing.id);
          if (idx >= 0) db.customers[idx] = row;
          updated++;
        } else {
          db.customers.push(row);
          added++;
        }
      }
      save(); pushCloud(); render();
      say('Customer upload complete: ' + added + ' added, ' + updated + ' updated' + (skipped ? (', ' + skipped + ' skipped') : '') + '.');
    } catch (err) {
      say(err?.message || 'Could not parse customer CSV file.');
    } finally {
      if (input) input.value = '';
    }
  };
  function rcoRetailCustomerView(){
    if(rcoState.custViewId){
      const c = (db.customers||[]).find(x=>x.id===rcoState.custViewId);
      if(!c) { rcoState.custViewId = ''; }
      else {
        const cTabs = ['Details','Transactions','Chit Mappings','Similar Address','Call Logs','Visitors','Recent Transactions','Feedback','History'];
        const chits = docs('retail-chit-mapping').filter(m=>m.customerId===c.id);
        const calls = docs('crm-call-log').filter(l=>l.targetId===c.id || (c.phone && l.mobile===c.phone));
        const vis = docs('crm-visitor').filter(v=>c.phone && v.mobile===c.phone);
        const fbs = docs('crm-feedback').filter(f=>f.customerId===c.id || (c.phone && f.mobile===c.phone));
        const similar = (db.customers||[]).filter(o=>o.id!==c.id && ((c.address && o.address===c.address) || (c.city && o.city===c.city && c.pinCode && o.pinCode===c.pinCode)));
        const txs = typeof tx==='function' ? tx(c.id,'customer') : [];
        let tabContent = '';
        if(rcoState.custViewTab==='Details'){
          tabContent = '<div class="rco-grid-2">'
            + '<section class="rco-section-card"><h3>Customer Information</h3><p><b>Customer No:</b> '+esc(c.customerNo||'—')+'</p><p><b>Name:</b> '+esc((c.salutation?c.salutation+' ':'')+c.name)+'</p><p><b>Mobile:</b> '+esc(c.phone||'—')+' | <b>WhatsApp:</b> '+esc(c.whatsapp||'—')+'</p><p><b>Email:</b> '+esc(c.email||'—')+'</p><p><b>Team:</b> '+esc(c.team||'—')+'</p><p><b>DOB / Anniversary:</b> '+esc(c.dob||'—')+' / '+esc(c.anniversary||'—')+'</p></section>'
            + '<section class="rco-section-card"><h3>Address & KYC</h3><p><b>Address:</b> '+esc([c.doorNo,c.address,c.area,c.city,c.district,c.state,c.pinCode].filter(Boolean).join(', ')||'—')+'</p><p><b>Aadhaar:</b> '+esc(c.aadhaar||'—')+'</p><p><b>PAN / GST:</b> '+esc(c.pan||'—')+' / '+esc(c.gst||'—')+'</p><p><b>Segment / Group:</b> '+esc(c.segment||'—')+' / '+esc(c.customerGroup||'—')+'</p></section>'
            + '<section class="rco-section-card"><h3>Bank Details</h3><p><b>Bank:</b> '+esc(c.bankName||'—')+' ('+esc(c.bankBranch||'—')+')</p><p><b>Account No:</b> '+esc(c.bankAccNo||'—')+'</p><p><b>IFSC:</b> '+esc(c.ifsc||'—')+'</p><p><b>Holder:</b> '+esc(c.bankHolder||'—')+'</p></section>'
            + '<section class="rco-section-card"><h3>Family Members ('+(c.family?.length||0)+')</h3>'+((c.family||[]).length?(c.family.map(fm=>'<p><b>'+esc(fm.name)+'</b> ('+esc(fm.relationship)+') · '+esc(fm.mobile)+(fm.nominee?' · <span class="pill">Nominee</span>':'')+'</p>').join('')):'<p class="muted">No family members added.</p>')+'</section>'
            + '</div>';
        }
        else if(rcoState.custViewTab==='Transactions'||rcoState.custViewTab==='Recent Transactions') tabContent = '<section class="panel">'+(txs.length?table(['Date','Type','Details','Amount'], txs.map(r=>[esc(String(r.when||r.date||'').slice(0,16)), esc(r.type), esc(r.product||r.desc||'—'), rateMoney(r.amount)])):'<p class="empty">No transactions found.</p>')+'</section>';
        else if(rcoState.custViewTab==='Chit Mappings') {
          const cGrps = docs('retail-chit-group'), cTypes = docs('retail-chit-type');
          tabContent = '<section class="panel">'+(chits.length?table(['Chit #','Group','Type','Instalment','Status'], chits.map(m=>[esc(m.chitNumber), esc(m.groupName||cGrps.find(g=>g.id===m.groupId)?.name||'—'), esc(m.schemeName||cTypes.find(t=>t.id===m.typeId)?.name||'—'), rateMoney(m.installmentAmount??m.instalmentAmount), esc(m.status||'Active')])):'<p class="empty">No chit mappings.</p>')+'</section>';
        }
        else if(rcoState.custViewTab==='Similar Address') tabContent = '<section class="panel">'+(similar.length?table(['Name','Mobile','Address','City'], similar.map(s=>[esc(s.name), esc(s.phone||'—'), esc(s.address||'—'), esc(s.city||'—')])):'<p class="empty">No customers with similar address.</p>')+'</section>';
        else if(rcoState.custViewTab==='Call Logs') tabContent = '<section class="panel"><div class="right" style="margin-bottom:8px"><button type="button" class="primary" onclick="rcoOpenCallModal(\''+esc(c.name)+'\',\''+esc(c.phone||'')+'\',\'Customers\',\''+esc(c.id)+'\')">＋ Log Call</button></div>'+(calls.length?table(['Date','Type','Response','Follow-up','Notes'], calls.map(l=>[esc(l.callDate), esc(l.callType), esc(l.callResponse), esc(l.followupDate||'—'), esc(l.notes||'—')])):'<p class="empty">No call logs.</p>')+'</section>';
        else if(rcoState.custViewTab==='Visitors') tabContent = '<section class="panel">'+(vis.length?table(['Visit Date','Attend By','Status','Feedback'], vis.map(v=>[esc(v.visitDate), esc(v.attendBy||'—'), esc(v.visitStatus), esc(v.feedback||'—')])):'<p class="empty">No visitor records.</p>')+'</section>';
        else if(rcoState.custViewTab==='Feedback') tabContent = '<section class="panel">'+(fbs.length?table(['Date','Campaign','Source','Response','Comments'], fbs.map(f=>[esc(f.sentOn), esc(f.campaign), esc(f.source), esc(f.response), esc(f.description||'—')])):'<p class="empty">No feedback.</p>')+'</section>';
        else tabContent = '<section class="panel"><p><b>Created:</b> '+esc(c.createdAt||'—')+'</p><p><b>Last Updated:</b> '+esc(c.updatedAt||'—')+'</p></section>';

        return header('Customer 360° · ' + c.name, '')
          + '<div class="rco-toolbar"><div class="rco-toolbar-left"><b>'+esc(c.name)+'</b></div><div class="rco-toolbar-right"><button type="button" onclick="rcoState.custEditId=\''+esc(c.id)+'\';rcoState.custShowForm=true;rcoState.custViewId=\'\';render()">Edit</button><button type="button" onclick="rcoOpenCallModal(\''+esc(c.name)+'\',\''+esc(c.phone||'')+'\',\'Customers\',\''+esc(c.id)+'\')">📞 Call</button><button type="button" onclick="rcoState.custViewId=\'\';render()">← Back</button></div></div>'
          + '<div class="rco-tabs">'+cTabs.map(t=>'<button type="button" class="'+(rcoState.custViewTab===t?'active':'')+'" onclick="rcoState.custViewTab=\''+t+'\';render()">'+esc(t)+'</button>').join('')+'</div>'
          + tabContent;
      }
    }

    if(rcoState.custShowForm){
      const c = rcoState.custEditId ? (db.customers||[]).find(x=>x.id===rcoState.custEditId) : null;
      return header(c ? 'Edit Customer · ' + c.name : 'Add Retail Customer', '')
        + '<form onsubmit="rcoSaveRetailCustomer(event)">'
        + '<section class="rco-section-card"><h3><span>1. Customer Information</span><button type="button" onclick="rcoState.custShowForm=false;rcoState.custEditId=\'\';render()">← Back</button></h3><div class="rco-grid">'
        + '<label class="rco-field"><span>Salutation</span><select name="salutation">'+opts(['MR.','MRS.','Ms'], c?.salutation||'MR.')+'</select></label>'
        + '<label class="rco-field"><span>Customer Name *</span><input name="name" required value="'+esc(c?.name||'')+'"></label>'
        + '<label class="rco-field"><span>Print Name</span><input name="printName" value="'+esc(c?.printName||'')+'"></label>'
        + '<label class="rco-field"><span>Customer Number</span><input name="customerNo" value="'+esc(c?.customerNo||'')+'" placeholder="Auto if blank"></label>'
        + '<label class="rco-field"><span>Mobile Number</span><div class="gl-wa-wrap"><input name="phone" type="tel" inputmode="numeric" maxlength="10" pattern="[0-9]{10}" title="Enter exact 10-digit numeric mobile number" placeholder="10-digit mobile" value="'+esc(String(c?.phone||c?.mobile||'').replace(/\D/g,'').slice(0,10))+'" oninput="window.glOnWaPhoneEdit?glOnWaPhoneEdit(\'rcophone\',this):(this.value=this.value.replace(/\\D+/g,\'\').slice(0,10))">'+(window.glWaInlineBtnHtml?glWaInlineBtnHtml('rcophone','#app form input[name=phone]',c?.phone||c?.mobile||'',c?.whatsappVerified&&c?.whatsappVerifiedPhone===(c?.phone||c?.mobile||'')):'')+'</div></label>'
        + '<label class="rco-field"><span>Alternate Number</span><input name="alternatePhone" type="tel" inputmode="numeric" maxlength="10" pattern="[0-9]{10}" title="Enter exact 10-digit numeric alternate number" placeholder="10-digit number" value="'+esc(String(c?.alternatePhone||'').replace(/\D/g,'').slice(0,10))+'" oninput="this.value=this.value.replace(/\\D+/g,\'\').slice(0,10)"></label>'
        + '<label class="rco-field"><span>WhatsApp</span><div class="gl-wa-wrap"><input name="whatsapp" type="tel" inputmode="numeric" maxlength="10" pattern="[0-9]{10}" title="Enter exact 10-digit numeric WhatsApp number" placeholder="10-digit WhatsApp" value="'+esc(String(c?.whatsapp||'').replace(/\D/g,'').slice(0,10))+'" oninput="window.glOnWaPhoneEdit?glOnWaPhoneEdit(\'rcowa\',this):(this.value=this.value.replace(/\\D+/g,\'\').slice(0,10))">'+(window.glWaInlineBtnHtml?glWaInlineBtnHtml('rcowa','#app form input[name=whatsapp]',c?.whatsapp||'',c?.whatsappVerified&&c?.whatsappVerifiedPhone===(c?.whatsapp||'')):'')+'</div></label>'
        + '<label class="rco-field"><span>Email ID</span><input name="email" type="email" value="'+esc(c?.email||'')+'"></label>'
        + '<label class="rco-field"><span>Door No</span><input name="doorNo" value="'+esc(c?.doorNo||'')+'"></label>'
        + '<label class="rco-field"><span>Address / Street Name</span><input name="address" value="'+esc(c?.address||'')+'"></label>'
        + '<label class="rco-field"><span>Type / Area</span><input name="area" value="'+esc(c?.area||'')+'"></label>'
        + '<label class="rco-field"><span>City</span><input name="city" value="'+esc(c?.city||'')+'"></label>'
        + '<label class="rco-field"><span>Pin Code</span><input name="pinCode" value="'+esc(c?.pinCode||'')+'"></label>'
        + '<label class="rco-field"><span>District</span><input name="district" value="'+esc(c?.district||'')+'"></label>'
        + '<label class="rco-field"><span>State</span><select name="state">'+opts(RCO_STATES, c?.state||'TAMIL NADU')+'</select></label>'
        + '<label class="rco-field"><span>Team *</span><select name="team" required>'+opts(['AK','Arjeeth','SSJ','SSN','VKL'], c?.team||'AK')+'</select></label>'
        + '<label class="rco-field"><span>Relation Type</span><select name="relationType">'+opts(['','Daughter','Father','Guardian','Mother','Son','Spouse'], c?.relationType||'')+'</select></label>'
        + '<label class="rco-field"><span>Relation Name</span><input name="relationName" value="'+esc(c?.relationName||'')+'"></label>'
        + '<label class="rco-field"><span>Date of Birth</span><input name="dob" type="date" value="'+esc(c?.dob||'')+'"></label>'
        + '<label class="rco-field"><span>Gender</span><select name="gender">'+opts(['Female','Male','Others'], c?.gender||'Female')+'</select></label>'
        + '<label class="rco-field"><span>Blood Group</span><select name="bloodGroup">'+opts(['','O+','O-','A+','A-','B+','B-','AB+','AB-','Unknown'], c?.bloodGroup||'')+'</select></label>'
        + '<label class="rco-field"><span>Anniversary Date</span><input name="anniversary" type="date" value="'+esc(c?.anniversary||'')+'"></label>'
        + '<label class="rco-field"><span>Customer Groups</span><input name="customerGroup" value="'+esc(c?.customerGroup||'')+'"></label>'
        + '<label class="rco-field"><span>Parent Group (Accounts)</span><select name="parentGroup">'+(window.rgaAccountingGroupOptions?window.rgaAccountingGroupOptions(c?.parentGroup||'Sundry Debtors'):'<option value="Sundry Debtors">Sundry Debtors</option>')+'</select></label>'
        + '<label class="rco-field"><span>Business Type</span><select name="businessType">'+opts(['','LARGE','MEDIUM','SMALL'], c?.businessType||'')+'</select></label>'
        + '<label class="rco-field"><span>Religion Type</span><select name="religion">'+opts(['','HINDU','MUSLIM','CHRISTIAN'], c?.religion||'')+'</select></label>'
        + '<label class="rco-field"><span>TCS / TDS</span><select name="tcsTds">'+opts(['','TCS @ 0.01%'], c?.tcsTds||'')+'</select></label>'
        + '<label class="rco-field"><span>Ornaments Type</span><select name="ornamentsType">'+opts(['-- None --','GOLD','SILVER'], c?.ornamentsType||'-- None --')+'</select></label>'
        + '<label class="rco-field"><span>Contact Person Name</span><input name="contactPerson" value="'+esc(c?.contactPerson||'')+'"></label>'
        + '<label class="rco-field"><span>STD Code</span><input name="stdCode" value="'+esc(c?.stdCode||'')+'"></label>'
        + '<label class="rco-field"><span>LandLine Number</span><input name="landline" value="'+esc(c?.landline||'')+'"></label>'
        + '<label class="rco-field"><span>Aadhaar Number</span><input name="aadhaar" value="'+esc(c?.aadhaar||'')+'"></label>'
        + '<label class="rco-field"><span>GST Registration Type</span><select name="gstRegType">'+opts(['Un Registered','Regular'], c?.gstRegType||'Un Registered')+'</select></label>'
        + '<label class="rco-field"><span>GST No</span><input name="gst" maxlength="15" value="'+esc(c?.gst||'')+'"></label>'
        + '<label class="rco-field"><span>PAN Number</span><input name="pan" maxlength="10" value="'+esc(c?.pan||'')+'"></label>'
        + '<label class="rco-field"><span>Udyam Reg No</span><input name="udyam" value="'+esc(c?.udyam||'')+'"></label>'
        + '<label class="rco-field"><span>Excel Sheet Reference</span><input name="excelRef" value="'+esc(c?.excelRef||'')+'"></label>'
        + '<label class="rco-field"><span>WhatsApp Group</span><input name="whatsappGroup" value="'+esc(c?.whatsappGroup||'')+'"></label>'
        + '<label class="rco-field"><span>Customer Segment</span><input name="segment" value="'+esc(c?.segment||'')+'"></label>'
        + '<label class="rco-field"><span>Profession Type</span><input name="profession" value="'+esc(c?.profession||'')+'"></label>'
        + '<label class="rco-field"><span>Vehicle Type</span><input name="vehicleType" value="'+esc(c?.vehicleType||'')+'"></label>'
        + '<label class="rco-field"><span>Customer Base</span><input name="customerBase" value="'+esc(c?.customerBase||'')+'"></label>'
        + '<label class="rco-field"><span>Influence By</span><input name="influenceBy" value="'+esc(c?.influenceBy||'')+'"></label>'
        + '<label class="rco-field"><span>Assigned By</span><input name="assignedBy" value="'+esc(c?.assignedBy||'')+'"></label>'
        + '<label class="rco-field"><span>Referrer</span><select name="referrer">'+opts(['','Customer','Employee'], c?.referrer||'')+'</select></label>'
        + '<label class="rco-field"><span>Opening Balance ₹</span><input name="opening" type="number" step=".01" value="'+(c?.opening||0)+'"></label>'
        + '<label class="rco-field wide"><span>Remarks</span><textarea name="remarks" rows="2">'+esc(c?.remarks||'')+'</textarea></label>'
        + '<div class="rco-field wide"><div class="rco-check-row">'
        + '<label><input name="allowMobileDuplicate" type="checkbox" '+(c?.allowMobileDuplicate?'checked':'')+'> Is Allow Mobile Duplicate</label>'
        + '<label><input name="isDnd" type="checkbox" '+(c?.isDnd?'checked':'')+'> Is DND</label>'
        + '<label><input name="isAddressVerified" type="checkbox" '+(c?.isAddressVerified?'checked':'')+'> Is Address Verified</label>'
        + '<label><input name="isEnableLogin" type="checkbox" '+(c?.isEnableLogin?'checked':'')+'> Is Enable Login</label>'
        + '</div></div></div></section>'

        + '<section class="rco-section-card"><h3>2. Bank Details</h3><div class="rco-grid-3">'
        + '<label class="rco-field"><span>Bank Name</span><input name="bankName" value="'+esc(c?.bankName||'')+'"></label>'
        + '<label class="rco-field"><span>Bank Account Number</span><input name="bankAccNo" value="'+esc(c?.bankAccNo||'')+'"></label>'
        + '<label class="rco-field"><span>Re-Enter Bank Account No</span><input name="bankAccConfirm" value="'+esc(c?.bankAccNo||'')+'"></label>'
        + '<label class="rco-field"><span>Bank Branch Name</span><input name="bankBranch" value="'+esc(c?.bankBranch||'')+'"></label>'
        + '<label class="rco-field"><span>IFSC Code</span><input name="ifsc" value="'+esc(c?.ifsc||'')+'"></label>'
        + '<label class="rco-field"><span>Account Holder Name</span><input name="bankHolder" value="'+esc(c?.bankHolder||'')+'"></label>'
        + '</div></section>'

        + '<section class="rco-section-card"><h3>3. Family Details <button type="button" onclick="rcoAddFamilyRow()">＋ Add Family Member</button></h3>'
        + '<div id="rcoFamilyList">'+(c?.family||[]).map(rcoFamilyCardMarkup).join('')+'</div></section>'
        + '<div class="rco-cust-sticky-bar"><button type="button" onclick="rcoState.custShowForm=false;rcoState.custEditId=\'\';render()">← Back to List</button><button type="submit" class="primary" style="min-width:170px;font-weight:800">💾 Save Customer</button></div></form>';
    }

    const list = (db.customers||[]).filter(c => {
      const q = rcoState.custSearch.trim().toLowerCase();
      if(q && !(String(c.name||'').toLowerCase().includes(q) || String(c.phone||c.mobile||'').includes(q) || String(c.customerNo||'').toLowerCase().includes(q))) return false;
      if(rcoState.custFilter.city && !String(c.city||'').toLowerCase().includes(rcoState.custFilter.city.toLowerCase())) return false;
      if(rcoState.custFilter.team && c.team !== rcoState.custFilter.team) return false;
      if(rcoState.custFilter.gender && c.gender !== rcoState.custFilter.gender) return false;
      return true;
    });
    const googleCount = list.filter(c => c && (c.importedFrom === 'google_contacts' || c.notes === 'Imported from Google/Phone Contacts')).length;
    return header('Customer Register', '')
      + '<section class="panel"><div class="rco-toolbar"><div class="rco-toolbar-left"><input class="rco-search" placeholder="Search Customer Name, Mobile, Customer No..." value="'+esc(rcoState.custSearch)+'" oninput="rcoState.custSearch=this.value;render()"></div><div class="rco-toolbar-right"><button type="button" onclick="rcoDownloadCustomerTemplate()">⬇ Format CSV</button><label class="gl-dt-btn" style="display:inline-flex;align-items:center;gap:5px;min-height:38px;padding:6px 12px;border:1px solid #0f4c32;border-radius:9px;background:#ecfdf5;color:#0f4c32;font-weight:700;cursor:pointer">📤 Upload Customers<input type="file" accept=".csv,text/csv" hidden onchange="rcoUploadCustomerCsv(this)"></label><button type="button" id="glImportGoogleContactsBtn" onclick="window.glStartPhoneContactImport&&glStartPhoneContactImport()" style="display:inline-flex;align-items:center;gap:5px;min-height:38px;padding:6px 12px;border:1.5px solid #0f4c32;border-radius:9px;background:linear-gradient(135deg,#0f4c32,#15803d);color:#fff;font-weight:750;cursor:pointer">📱 Import Phone / Google Contacts</button><button type="button" onclick="window.glOpenCustomerImportHub&&glOpenCustomerImportHub()" style="display:inline-flex;align-items:center;gap:4px;min-height:38px;padding:6px 11px;border:1px solid #d4af37;border-radius:9px;background:#fffdf2;color:#92400e;font-weight:750;cursor:pointer">⚡ Paste / Undo Hub</button>'+(googleCount?'<button type="button" onclick="window.glDeleteAllGoogleContacts&&glDeleteAllGoogleContacts()" style="display:inline-flex;align-items:center;gap:4px;min-height:38px;padding:6px 11px;border:1px solid #fca5a5;border-radius:9px;background:#fef2f2;color:#b91c1c;font-weight:750;cursor:pointer">🗑 Clear Google ('+googleCount+')</button>':'')+'<button type="button" class="primary" onclick="rcoState.custEditId=\'\';rcoState.custShowForm=true;render()">＋ Add Customer</button><button type="button" onclick="rcoState.custFilterOpen=!rcoState.custFilterOpen;render()">🔍 Filter</button></div></div>'
      + (rcoState.custFilterOpen ? '<div class="rco-filter-box"><label class="rco-field"><span>City</span><input value="'+esc(rcoState.custFilter.city)+'" oninput="rcoState.custFilter.city=this.value;render()"></label><label class="rco-field"><span>Team</span><select onchange="rcoState.custFilter.team=this.value;render()">'+opts(['','AK','Arjeeth','SSJ','SSN','VKL'], rcoState.custFilter.team)+'</select></label><label class="rco-field"><span>Gender</span><select onchange="rcoState.custFilter.gender=this.value;render()">'+opts(['','Female','Male','Others'], rcoState.custFilter.gender)+'</select></label></div>' : '')
      + (list.length ? table(['Customer No','Name','Mobile','City','Team','Segment','Actions'], list.map(c=>{const isG=c&&(c.importedFrom==='google_contacts'||c.notes==='Imported from Google/Phone Contacts');return [esc(c.customerNo||'—'), (isG?'<span style="display:inline-flex;align-items:center;gap:5px;background:#ecfdf5;border:1px solid #86efac;padding:2px 7px;border-radius:7px"><b style="color:#0f4c32">'+esc(c.name)+'</b><small style="font-size:9.5px;font-weight:800;color:#15803d">📱 Google</small></span>':'<b>'+esc(c.name)+'</b>'), esc(c.phone||c.mobile||'—'), esc(c.city||'—'), esc(c.team||'—'), esc(c.segment||'—'), '<button type="button" onclick="rcoState.custEditId=\''+esc(c.id)+'\';rcoState.custShowForm=true;render()">Edit</button> <button type="button" class="primary" onclick="rcoState.custViewId=\''+esc(c.id)+'\';rcoState.custViewTab=\'Details\';render()">View</button> <button type="button" onclick="rcoOpenCallModal(\''+esc(c.name)+'\',\''+esc(c.phone||'')+'\',\'Customers\',\''+esc(c.id)+'\')">📞 Call</button>'+(isG?' <button type="button" onclick="window.glDeleteGoogleContact&&glDeleteGoogleContact(\''+esc(c.id)+'\',\''+esc(c.name)+'\')" style="background:#fef2f2;color:#b91c1c;border:1px solid #fca5a5;border-radius:6px;padding:4px 8px;font-weight:750;cursor:pointer">🗑 Del</button>':'')];})) : '<p class="empty">No customers yet.</p>')
      + '</section>';
  }

  // ======================== 4. RETAIL SUPPLIER REGISTRATION & VIEW ========================
  window.rcoDeleteRetailSupplier = async (id) => {
    const s = (db.retailSuppliers||[]).find(x=>x.id===id);
    if(!s) return;
    const hasDocs = (db.retailDocuments||[]).some(d=>d&&d.supplierId===id);
    if(hasDocs) return say('Cannot delete supplier "'+s.name+'" because purchases or payments exist in their ledger.');
    if(!(await glModalConfirm('Delete supplier "'+s.name+'"? This cannot be undone.'))) return;
    db.retailSuppliers = (db.retailSuppliers||[]).filter(x=>x.id!==id);
    if(rcoState.supViewId===id) rcoState.supViewId = '';
    save(); pushCloud();
    say('Supplier deleted.'); render();
  };
  window.rcoExportSuppliersCsv = () => {
    const q = v => '"'+String(v??'').replaceAll('"','""')+'"';
    const cols = ['Supplier No','Name','Code','Mobile','WhatsApp','Ornaments','GST','PAN','Hallmark Lic','City','Bank Name','Account No','IFSC','Cash Balance ₹','Gold Balance g','Silver Balance g','Status'];
    const rows = (db.retailSuppliers||[]).map(s => {
      const b = typeof window.rpSupplierBalance==='function' ? window.rpSupplierBalance(s.id) : {amount:n(s.openingAmount),gold:n(s.openingGold),silver:n(s.openingSilver)};
      return [s.supplierNo||'',s.name,s.supplierCode||'',s.phone||'',s.whatsapp||'',s.ornamentsType||'',s.gst||'',s.pan||'',s.hallmarkLicense||'',s.city||'',s.bankName||'',s.bankAccountNo||'',s.bankIfsc||'',b.amount,fmt(b.gold),fmt(b.silver),s.status||'Active'];
    });
    const csv = [cols,...rows].map(r=>r.map(q).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));
    const a = document.createElement('a'); a.href = url; a.download = 'goldleaf-suppliers.csv'; a.click();
    setTimeout(()=>URL.revokeObjectURL(url), 1000);
  };
  window.rcoSaveRetailSupplier = (e) => {
    e.preventDefault(); const f = e.target;
    const name = f.name.value.trim(), city = f.city.value.trim();
    if(!name || !city) return say('Supplier Name and City are required.');
    const phone = f.phone.value.trim();
    const allowDup = !!f.allowMobileDuplicate?.checked;
    if(!allowDup && phone && (db.retailSuppliers||[]).some(s=>s.id!==rcoState.supEditId && String(s.phone||'')===phone)){
      return say('Mobile number already exists for another supplier.');
    }
    const old = rcoState.supEditId ? (db.retailSuppliers||[]).find(s=>s.id===rcoState.supEditId) : null;
    const dobVal = f.dob.value, gstRegVal = f.gstRegType.value, excelVal = f.excelRef.value.trim();
    const row = Object.assign({}, old || {}, {
      id: old?.id || crypto.randomUUID(),
      supplierNo: f.supplierNo.value.trim() || old?.supplierNo || ('SUP-' + Date.now().toString().slice(-5)),
      salutation: f.salutation.value, name, printName: f.printName.value.trim() || name,
      supplierCode: f.supplierCode.value.trim(), contactPerson: f.contactPerson.value.trim(),
      phone, alternatePhone: f.alternatePhone.value.trim(), whatsapp: f.whatsapp.value.trim(), email: f.email.value.trim(),
      team: f.team.value, dob: dobVal, dateOfBirth: dobVal, anniversary: f.anniversary.value,
      businessType: f.businessType.value, tcsTds: f.tcsTds.value, ornamentsType: f.ornamentsType.value,
      stdCode: f.stdCode.value.trim(), landline: f.landline.value.trim(),
      gstRegType: gstRegVal, gstRegistrationType: gstRegVal, taxGroup: f.taxGroup?.value || '', gst: f.gst.value.trim().toUpperCase(), pan: f.pan.value.trim().toUpperCase(),
      excelRef: excelVal, excelReference: excelVal, whatsappGroup: f.whatsappGroup.value.trim(),
      hallmarkLicense: f.hallmarkLicense.value.trim(), creditDays: f.creditDays.value.trim(),
      bankName: f.bankName?.value?.trim() || '', bankAccountNo: f.bankAccountNo?.value?.trim() || '',
      bankIfsc: f.bankIfsc?.value?.trim().toUpperCase() || '', bankBranch: f.bankBranch?.value?.trim() || '',
      upiId: f.upiId?.value?.trim() || '', customerId: f.customerId?.value || '', status: f.status?.value || 'Active',
      allowMobileDuplicate: allowDup, allowDuplicateMobile: allowDup,
      address: f.address.value.trim(), city, pinCode: f.pinCode.value.trim(), district: f.district.value.trim(), state: f.state.value, remarks: f.remarks.value.trim(),
      parentGroup: f.parentGroup?.value || 'Sundry Creditors',
      openingAmount: n(f.openingAmount.value), openingGold: n(f.openingGold.value), openingSilver: n(f.openingSilver.value),
      updatedAt: new Date().toISOString(), createdAt: old?.createdAt || new Date().toISOString()
    });
    if(!Array.isArray(db.retailSuppliers)) db.retailSuppliers = [];
    const idx = db.retailSuppliers.findIndex(s=>s.id===row.id);
    if(idx<0) db.retailSuppliers.push(row); else db.retailSuppliers[idx] = row;
    save(); pushCloud();
    rcoState.supShowForm = false; rcoState.supEditId = '';
    say('Supplier saved.'); render();
  };

  function rcoRetailSupplierView(){
    if(rcoState.supViewId){
      const s = (db.retailSuppliers||[]).find(x=>x.id===rcoState.supViewId);
      if(!s) { rcoState.supViewId = ''; }
      else {
        const bal = typeof window.rpSupplierBalance==='function' ? window.rpSupplierBalance(s.id) : {amount:n(s.openingAmount),gold:n(s.openingGold),silver:n(s.openingSilver)};
        const ledgerModel = typeof window.rpLedgerModel==='function' ? window.rpLedgerModel(s.id) : null;
        const maskVal = v => { const str=String(v||''); if(!str) return '—'; if(rcoState.supUnmasked) return esc(str); return esc(str.length>4 ? '••••' + str.slice(-4) : '••••'); };
        return header('Supplier · ' + s.name, '')
          + '<div class="rco-toolbar"><div class="rco-toolbar-left"><b>'+esc(s.name)+'</b> <span class="pill">'+esc(s.status||'Active')+'</span></div><div class="rco-toolbar-right"><button type="button" onclick="rcoState.supUnmasked=!rcoState.supUnmasked;render()">'+(rcoState.supUnmasked?'Mask':'UnMask')+'</button><button type="button" onclick="if(window.rpOpen)rpOpen(\'Purchase\')">＋ New Purchase</button><button type="button" onclick="if(window.rpOpen)rpOpen(\'Payment\')">↙ Record Payment</button>'+(typeof window.rpPrintLedger==='function'?'<button type="button" class="primary" onclick="rpPrintLedger(\''+esc(s.id)+'\')">📄 View PDF</button>':'')+'<button type="button" onclick="window.print()">🖨 Print</button><button type="button" onclick="rcoState.supEditId=\''+esc(s.id)+'\';rcoState.supShowForm=true;rcoState.supViewId=\'\';render()">Edit</button><button type="button" onclick="rcoState.supViewId=\'\';rcoState.supUnmasked=false;render()">← Back</button></div></div>'
          + '<div class="cards" style="margin-bottom:12px">'
          + '<div class="card"><label>CASH BALANCE</label><b>'+rateMoney(Math.abs(bal.amount))+'</b><small class="muted">'+(bal.amount>0.01?'Payable':bal.amount<-0.01?'Credit / Advance':'Settled')+'</small></div>'
          + '<div class="card"><label>PURE GOLD BALANCE</label><b>'+fmt(Math.abs(bal.gold))+' g</b><small class="muted">'+(bal.gold>0.0001?'Payable':bal.gold<-0.0001?'Credit':'Clear')+'</small></div>'
          + '<div class="card"><label>PURE SILVER BALANCE</label><b>'+fmt(Math.abs(bal.silver))+' g</b><small class="muted">'+(bal.silver>0.0001?'Payable':bal.silver<-0.0001?'Credit':'Clear')+'</small></div>'
          + '</div>'
          + '<div class="rco-tabs"><button type="button" class="'+(rcoState.supViewTab==='Details'?'active':'')+'" onclick="rcoState.supViewTab=\'Details\';render()">Details</button><button type="button" class="'+(rcoState.supViewTab==='History'?'active':'')+'" onclick="rcoState.supViewTab=\'History\';render()">Ledger &amp; Statement ('+(ledgerModel?.rows?.length||0)+')</button></div>'
          + (rcoState.supViewTab==='History'
            ? '<section class="panel">'+(ledgerModel?.rows?.length ? table([...ledgerModel.heads,'Actions'], ledgerModel.rows.map((r,idx)=>{
                const docId = ledgerModel.eventIds?.[idx] || '';
                const cells = r.map((cell,ci) => ci===2 && docId && typeof window.rpPrintDocument==='function'
                  ? '<a href="javascript:void(0)" onclick="rpPrintDocument(\''+esc(docId)+'\')" title="Click to open PDF" style="font-weight:700;text-decoration:underline;color:#18392a">'+esc(cell)+'</a>'
                  : esc(cell));
                cells.push(docId && typeof window.rpPrintDocument==='function'
                  ? '<div class="gl-icon-act-bar"><button type="button" class="gl-icon-act" data-gl-ico="view" title="View / Print PDF" aria-label="View or Print PDF" onclick="rpPrintDocument(\''+esc(docId)+'\')">👁️</button><button type="button" class="gl-icon-act" data-gl-ico="print" title="Print 80mm POS" aria-label="Print 80mm POS" onclick="rpPrintPos(\''+esc(docId)+'\')">🖨️</button></div>'
                  : '—');
                return cells;
              })) : '<p class="empty">No purchase or payment transactions recorded for this supplier yet.</p>')+'<div class="right" style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px">'+(typeof window.rpPrintLedger==='function'?'<button type="button" class="primary" onclick="rpPrintLedger(\''+esc(s.id)+'\')">📄 View Ledger PDF</button>':'')+'<button type="button" onclick="window.print()">🖨 Print Statement</button></div><p class="muted" style="margin-top:10px">Created: '+esc(s.createdAt||'—')+' · Updated: '+esc(s.updatedAt||'—')+'</p></section>'
            : '<div class="rco-grid-2">'
              + '<section class="rco-section-card"><h3>Supplier Information</h3><p><b>Supplier No:</b> '+esc(s.supplierNo||'—')+'</p><p><b>Name:</b> '+esc((s.salutation?s.salutation+' ':'')+s.name)+'</p><p><b>Code:</b> '+esc(s.supplierCode||'—')+'</p><p><b>Hallmark License No:</b> '+esc(s.hallmarkLicense||'—')+'</p><p><b>Mobile:</b> '+maskVal(s.phone)+' | <b>WhatsApp:</b> '+maskVal(s.whatsapp)+'</p><p><b>Ornaments Type:</b> '+esc(s.ornamentsType||'—')+' | <b>Tax Group:</b> '+esc(s.taxGroup||'—')+'</p><p><b>GST / PAN:</b> '+maskVal(s.gst)+' / '+maskVal(s.pan)+'</p><p><b>Credit Days:</b> '+esc(s.creditDays||'—')+'</p></section>'
              + '<section class="rco-section-card"><h3>Address, Bank &amp; Opening Balances</h3><p><b>Address:</b> '+esc([s.address,s.city,s.district,s.state,s.pinCode].filter(Boolean).join(', '))+'</p><p><b>Bank / A/c:</b> '+esc([s.bankName,s.bankAccountNo,s.bankIfsc,s.bankBranch].filter(Boolean).join(' · ')||'—')+'</p><p><b>UPI ID:</b> '+esc(s.upiId||'—')+'</p><p><b>Opening Amount:</b> '+rateMoney(s.openingAmount)+'</p><p><b>Opening Gold / Silver:</b> '+fmt(s.openingGold)+' g / '+fmt(s.openingSilver)+' g</p><p><b>Remarks:</b> '+esc(s.remarks||'—')+'</p><p class="muted" style="font-size:11.5px;margin-top:8px">Created: '+esc(s.createdAt||'—')+' · Updated: '+esc(s.updatedAt||'—')+'</p></section>'
              + '</div>');
      }
    }

    if(rcoState.supShowForm){
      const s = rcoState.supEditId ? (db.retailSuppliers||[]).find(x=>x.id===rcoState.supEditId) : null;
      return header(s ? 'Edit Supplier · ' + s.name : 'New Supplier Registration', '')
        + '<form onsubmit="rcoSaveRetailSupplier(event)">'
        + '<section class="rco-section-card"><h3><span>1. Supplier Information</span><button type="button" onclick="rcoState.supShowForm=false;rcoState.supEditId=\'\';render()">← Back</button></h3><div class="rco-grid">'
        + '<label class="rco-field"><span>Salutation</span><select name="salutation">'+opts(['MR.','MRS.','Ms','M/S'], s?.salutation||'M/S')+'</select></label>'
        + '<label class="rco-field"><span>Supplier Name *</span><input name="name" required value="'+esc(s?.name||'')+'"></label>'
        + '<label class="rco-field"><span>Print Name</span><input name="printName" value="'+esc(s?.printName||'')+'"></label>'
        + '<label class="rco-field"><span>Supplier Code</span><input name="supplierCode" value="'+esc(s?.supplierCode||'')+'"></label>'
        + '<label class="rco-field"><span>Supplier Number</span><input name="supplierNo" value="'+esc(s?.supplierNo||'')+'" placeholder="Auto if blank"></label>'
        + '<label class="rco-field"><span>Parent Group (Accounts)</span><select name="parentGroup">'+(window.rgaAccountingGroupOptions?window.rgaAccountingGroupOptions(s?.parentGroup||'Sundry Creditors'):'<option value="Sundry Creditors">Sundry Creditors</option>')+'</select></label>'
        + '<label class="rco-field"><span>Contact Person Name</span><input name="contactPerson" value="'+esc(s?.contactPerson||'')+'"></label>'
        + '<label class="rco-field"><span>Mobile Number</span><input name="phone" type="tel" value="'+esc(s?.phone||'')+'"></label>'
        + '<label class="rco-field"><span>Alternate Number</span><input name="alternatePhone" type="tel" value="'+esc(s?.alternatePhone||'')+'"></label>'
        + '<label class="rco-field"><span>WhatsApp</span><input name="whatsapp" type="tel" value="'+esc(s?.whatsapp||'')+'"></label>'
        + '<label class="rco-field"><span>Email ID</span><input name="email" type="email" value="'+esc(s?.email||'')+'"></label>'
        + '<label class="rco-field"><span>Team *</span><select name="team" required>'+opts(['AK','Arjeeth','SSJ','SSN','VKL'], s?.team||'AK')+'</select></label>'
        + '<label class="rco-field"><span>Date of Birth</span><input name="dob" type="date" value="'+esc(s?.dob||s?.dateOfBirth||'')+'"></label>'
        + '<label class="rco-field"><span>Anniversary Date</span><input name="anniversary" type="date" value="'+esc(s?.anniversary||'')+'"></label>'
        + '<label class="rco-field"><span>Business Type</span><select name="businessType">'+opts(['','LARGE','MEDIUM','SMALL'], s?.businessType||'')+'</select></label>'
        + '<label class="rco-field"><span>TCS / TDS</span><select name="tcsTds">'+opts(['','TCS @ 0.01%','TDS @ 0.1%'], s?.tcsTds||'')+'</select></label>'
        + '<label class="rco-field"><span>Ornaments Type</span><select name="ornamentsType">'+opts(['-- None --','GOLD','SILVER','ALLOY','DIAMOND','STONE','PLATINUM','GIFT ITEM'], s?.ornamentsType||'-- None --')+'</select></label>'
        + '<label class="rco-field"><span>STD Code</span><input name="stdCode" value="'+esc(s?.stdCode||'')+'"></label>'
        + '<label class="rco-field"><span>LandLine Number</span><input name="landline" value="'+esc(s?.landline||'')+'"></label>'
        + '<label class="rco-field"><span>GST Registration Type</span><select name="gstRegType">'+opts(['Regular','Un Registered','Composition'], s?.gstRegType||s?.gstRegistrationType||'Regular')+'</select></label>'
        + '<label class="rco-field"><span>Tax Group</span><select name="taxGroup">'+opts(['','GST 3%','GST 5%','GST 12%','GST 18%','Exempt','Reverse Charge'], s?.taxGroup||'')+'</select></label>'
        + '<label class="rco-field"><span>GST No</span><input name="gst" maxlength="15" value="'+esc(s?.gst||'')+'"></label>'
        + '<label class="rco-field"><span>PAN Number</span><input name="pan" maxlength="10" value="'+esc(s?.pan||'')+'"></label>'
        + '<label class="rco-field"><span>Hallmark License No</span><input name="hallmarkLicense" value="'+esc(s?.hallmarkLicense||'')+'"></label>'
        + '<label class="rco-field"><span>Credit Days</span><input name="creditDays" type="number" value="'+esc(s?.creditDays||'')+'"></label>'
        + '<label class="rco-field"><span>Excel Sheet Reference</span><input name="excelRef" value="'+esc(s?.excelRef||s?.excelReference||'')+'"></label>'
        + '<label class="rco-field"><span>WhatsApp Group</span><input name="whatsappGroup" value="'+esc(s?.whatsappGroup||'')+'"></label>'
        + '<label class="rco-field"><span>Status</span><select name="status">'+opts(['Active','Inactive'], s?.status||'Active')+'</select></label>'
        + '<label class="rco-field"><span>Opening Amount ₹</span><input name="openingAmount" type="number" step=".01" value="'+(s?.openingAmount||0)+'"></label>'
        + '<label class="rco-field"><span>Opening Gold g</span><input name="openingGold" type="number" step=".001" value="'+(s?.openingGold||0)+'"></label>'
        + '<label class="rco-field"><span>Opening Silver g</span><input name="openingSilver" type="number" step=".001" value="'+(s?.openingSilver||0)+'"></label>'
        + '<label class="rco-field"><span>Linked Retail Customer</span><select name="customerId">'+(typeof rbCustomerOptions==='function'?rbCustomerOptions(s?.customerId,'Supplier only · no link'):'<option value="">None</option>')+'</select></label>'
        + '<div class="rco-field wide"><div class="rco-check-row"><label><input name="allowMobileDuplicate" type="checkbox" '+(s?.allowMobileDuplicate||s?.allowDuplicateMobile?'checked':'')+'> Is Allow Mobile Duplicate</label></div></div>'
        + '</div></section>'
        + '<section class="rco-section-card"><h3>2. Bank &amp; Settlement Details</h3><div class="rco-grid">'
        + '<label class="rco-field"><span>Bank Name</span><input name="bankName" value="'+esc(s?.bankName||'')+'" placeholder="e.g. HDFC Bank"></label>'
        + '<label class="rco-field"><span>Account Number</span><input name="bankAccountNo" value="'+esc(s?.bankAccountNo||'')+'"></label>'
        + '<label class="rco-field"><span>IFSC Code</span><input name="bankIfsc" maxlength="15" value="'+esc(s?.bankIfsc||'')+'" placeholder="HDFC0001234"></label>'
        + '<label class="rco-field"><span>Branch</span><input name="bankBranch" value="'+esc(s?.bankBranch||'')+'"></label>'
        + '<label class="rco-field"><span>UPI ID</span><input name="upiId" value="'+esc(s?.upiId||'')+'" placeholder="supplier@upi"></label>'
        + '</div></section>'
        + '<section class="rco-section-card"><h3>3. Address Information</h3><div class="rco-grid">'
        + '<label class="rco-field wide"><span>Address</span><input name="address" value="'+esc(s?.address||'')+'"></label>'
        + '<label class="rco-field"><span>City *</span><input name="city" required value="'+esc(s?.city||'')+'"></label>'
        + '<label class="rco-field"><span>Pin Code</span><input name="pinCode" value="'+esc(s?.pinCode||'')+'"></label>'
        + '<label class="rco-field"><span>District</span><input name="district" value="'+esc(s?.district||'')+'"></label>'
        + '<label class="rco-field"><span>State</span><select name="state">'+opts(RCO_STATES, s?.state||'TAMIL NADU')+'</select></label>'
        + '<label class="rco-field wide"><span>Remarks</span><textarea name="remarks" rows="2">'+esc(s?.remarks||'')+'</textarea></label>'
        + '</div></section>'
        + '<div class="right" style="display:flex;gap:8px;justify-content:flex-end"><button type="reset">Reset</button><button type="submit" class="primary" style="min-width:160px;font-weight:750">Save Supplier</button></div></form>';
    }

    const list = (db.retailSuppliers||[]).filter(s => {
      const q = rcoState.supSearch.trim().toLowerCase();
      if(q && ![s.name,s.phone,s.supplierCode,s.supplierNo,s.gst,s.hallmarkLicense,s.city,s.address].some(value=>String(value||'').toLowerCase().includes(q))) return false;
      if(rcoState.supFilter.ornament && String(s.ornamentsType||'').toUpperCase() !== rcoState.supFilter.ornament.toUpperCase()) return false;
      if(rcoState.supFilter.businessType && String(s.businessType||'').toUpperCase() !== rcoState.supFilter.businessType.toUpperCase()) return false;
      if(rcoState.supFilter.city && !String(s.city||'').toLowerCase().includes(rcoState.supFilter.city.toLowerCase())) return false;
      return true;
    });
    const balOf = s => typeof window.rpSupplierBalance==='function' ? window.rpSupplierBalance(s.id) : {amount:n(s.openingAmount),gold:n(s.openingGold),silver:n(s.openingSilver)};
    const headings=['Supplier No','Supplier Name','Hallmark License No','Code','Mobile','Ornaments','Business Type','City','Address','Cash Bal ₹','Gold g','Silver g'];
    const entries=list.map(supplier=>{
      const balance=balOf(supplier);
      return {supplier,created:String(supplier.createdAt||'').slice(0,10),values:[
        supplier.supplierNo,supplier.name,supplier.hallmarkLicense,supplier.supplierCode,supplier.phone,
        supplier.ornamentsType,supplier.businessType,supplier.city,supplier.address,balance.amount,balance.gold,balance.silver
      ].map(value=>String(value??''))};
    });
    const {visible,page,pageCount,matched}=rpSupplierPageData(entries,{
      search:'',filters:[],sort:rcoState.supSort??'',direction:rcoState.supDirection??1,
      from:rcoState.supFilter.from,through:rcoState.supFilter.through,page:rcoState.supPage??0
    });
    const displayed=headings.map((label,index)=>({label,index})).filter(({index})=>!rcoState.supHiddenColumns?.includes(index));
    const updateFilter=";rcoState.supPage=0;render()";
    const dateInput=(label,key)=>'<label class="rco-field"><span>'+label+'</span><input type="date" value="'+esc(rcoState.supFilter[key]||'')+'" onchange="rcoState.supFilter.'+key+'=this.value'+updateFilter+'"></label>';
    const tools='<details id="rcoSupplierColumns"><summary>Display Columns</summary>'+headings.map((label,index)=>'<label style="margin-right:12px"><input type="checkbox" '+(displayed.some(col=>col.index===index)?'checked':'')+' onchange="rcoSetSupplierColumn('+index+',this.checked)"> '+label+'</label>').join('')+'</details>'
      + '<label>Sort by <select onchange="rcoState.supSort=this.value'+updateFilter+'"><option value="">Default order</option>'+headings.map((label,index)=>'<option value="'+index+'" '+(String(index)===rcoState.supSort?'selected':'')+'>'+label+'</option>').join('')+'</select></label>'
      + '<label>Order <select onchange="rcoState.supDirection=Number(this.value)'+updateFilter+'"><option value="1">Ascending</option><option value="-1" '+(rcoState.supDirection===-1?'selected':'')+'>Descending</option></select></label>';
    const pager='<nav aria-label="Supplier pages">'+[['First Page',0],['Previous Page',page-1],['Next Page',page+1],['Last Page',pageCount-1]].map(([label,target],index)=>'<button type="button" '+((index<2?page===0:page===pageCount-1)?'disabled':'')+' onclick="rcoState.supPage='+target+';render()">'+label+'</button>').join(' ')+' <span>Page '+(page+1)+' of '+pageCount+' · '+matched.length+' suppliers</span></nav>';
    const matching=matched.map(entry=>entry.supplier);
    const totCash = matching.reduce((a,s)=>a+balOf(s).amount, 0), totGold = matching.reduce((a,s)=>a+balOf(s).gold, 0), totSilver = matching.reduce((a,s)=>a+balOf(s).silver, 0);
    return header('Retail Suppliers', '')
      + '<div class="cards" style="margin-bottom:12px"><div class="card"><label>SUPPLIERS</label><b>'+matched.length+'</b></div><div class="card"><label>NET CASH BALANCE</label><b>'+rateMoney(totCash)+'</b></div><div class="card"><label>NET PURE GOLD</label><b>'+fmt(totGold)+' g</b></div><div class="card"><label>NET PURE SILVER</label><b>'+fmt(totSilver)+' g</b></div></div>'
      + '<section class="panel"><div class="rco-toolbar"><form class="rco-toolbar-left" onsubmit="event.preventDefault();rcoState.supSearch=this.elements.supplierSearch.value;rcoState.supPage=0;render()"><input class="rco-search" name="supplierSearch" placeholder="Search Supplier Name, Code, Mobile, GST..." value="'+esc(rcoState.supSearch)+'"><button type="submit">Search</button></form><div class="rco-toolbar-right"><button type="button" onclick="rcoExportSuppliersCsv()">Export CSV</button><button type="button" onclick="rcoState.supFilterOpen=!rcoState.supFilterOpen;render()">🔍 Filter</button><button type="button" class="primary" onclick="rcoState.supEditId=\'\';rcoState.supShowForm=true;render()">＋ New Supplier</button></div></div>'
      + (rcoState.supFilterOpen ? '<div class="rco-filter-box"><label class="rco-field"><span>Ornaments Type</span><select onchange="rcoState.supFilter.ornament=this.value;rcoState.supPage=0;render()">'+opts(['','GOLD','SILVER','ALLOY','DIAMOND','STONE','PLATINUM','GIFT ITEM'], rcoState.supFilter.ornament)+'</select></label><label class="rco-field"><span>Business Type</span><select onchange="rcoState.supFilter.businessType=this.value;rcoState.supPage=0;render()">'+opts(['','LARGE','MEDIUM','SMALL'], rcoState.supFilter.businessType)+'</select></label><label class="rco-field"><span>City</span><input value="'+esc(rcoState.supFilter.city)+'" onchange="rcoState.supFilter.city=this.value;rcoState.supPage=0;render()"></label>'+dateInput('Created from','from')+dateInput('Created through','through')+'<button type="button" onclick="rcoResetSupplierFilters()">Reset filters</button></div>' : '')
      + tools
      + (visible.length ? table([...displayed.map(col=>col.label),'Actions'], visible.map(({supplier:s,values})=>{
          const b = balOf(s);
          const cells=values.map(value=>esc(value||'—'));
          cells[9]=rateMoney(b.amount);
          cells[10]=fmt(b.gold)+' g';
          cells[11]=fmt(b.silver)+' g';
          return [...displayed.map(col=>cells[col.index]),'<span style="white-space:nowrap"><button type="button" onclick="rcoState.supEditId=\''+esc(s.id)+'\';rcoState.supShowForm=true;render()">Edit</button> <button type="button" class="primary" onclick="rcoState.supViewId=\''+esc(s.id)+'\';rcoState.supViewTab=\'Details\';render()">View</button> '+(typeof window.rpLedgerFor==='function'?'<button type="button" onclick="rpLedgerFor(\''+esc(s.id)+'\')">Ledger</button> ':'')+'<button type="button" class="rb-delete-btn" onclick="rcoDeleteRetailSupplier(\''+esc(s.id)+'\')">×</button></span>'];
        })) : '<p class="empty">No suppliers match these filters.</p>')
      + pager
      + '</section>';
  }

  window.rcoOrderTrackingView = rcoOrderTrackingView;
  window.rcoCrmView = rcoCrmView;
  window.rcoSetSupplierColumn = (index,visible) => {
    const hidden=new Set(rcoState.supHiddenColumns||[]);
    if(visible) hidden.delete(index);
    else hidden.add(index);
    rcoState.supHiddenColumns=[...hidden];
    render();
    document.getElementById('rcoSupplierColumns')?.setAttribute('open','');
  };
  window.rcoResetSupplierFilters = () => {
    rcoState.supFilter={ornament:'',businessType:'',city:'',from:'',through:''};
    rcoState.supSearch='';
    rcoState.supPage=0;
    render();
  };
  window.rcoRetailSupplierView = rcoRetailSupplierView;
  window.rcoRetailCustomerView = rcoRetailCustomerView;

  // ======================== NAVIGATION & RENDER HOOK ========================
  window.rcoOpenPage = (p) => {
    if(!session||!goldleafContext?.has_access){ say('Please sign in first.'); return; }
    if(typeof window.rbCanLeave==='function' && !window.rbCanLeave()) return;
    if(typeof window.go === 'function') window.go(p);
    window.scrollTo?.(0,0);
  };

  function rcoNavigation(){
    const nav = document.getElementById('nav'); if(!nav) return;
    nav.querySelectorAll('[data-rco-sidebar]').forEach(b=>b.remove());
    const more = document.getElementById('moreMenu');
    if(more) more.querySelectorAll('[data-rco-nav]').forEach(b=>b.remove());
    if(!session || !goldleafContext?.has_access || workspaceMode !== 'retail') return;
    const anchor = nav.querySelector('[data-rc-sidebar="Estimation / Quotation"]') || nav.querySelector('button[aria-label*="Sales"]') || nav.firstElementChild;
    const frag = document.createDocumentFragment();
    for(const [label, icon] of [['Order Tracking','plans'],['CRM','customers'],['Suppliers','parties']]){
      const btn = document.createElement('button'); btn.type = 'button'; btn.dataset.rcoSidebar = label;
      btn.setAttribute('aria-label', label); btn.title = label;
      btn.classList.toggle('active', page === label);
      if(page === label) btn.setAttribute('aria-current', 'page');
      btn.onclick = () => rcoOpenPage(label);
      btn.innerHTML = '<span class="nav-icon">'+erpIcon(icon)+'</span><span class="erp-nav-label">'+esc(label)+'</span>';
      frag.append(btn);
    }
    if(anchor) anchor.after(frag); else nav.append(frag);
    if(more){
      for(const label of ['Order Tracking','CRM','Suppliers']){
        const btn = document.createElement('button'); btn.type = 'button'; btn.dataset.rcoNav = label;
        btn.textContent = label; btn.onclick = () => { more.classList.remove('open'); rcoOpenPage(label); };
        more.append(btn);
      }
    }
    if(typeof erpFilterNavigation==='function') erpFilterNavigation(window.erpNavQuery||'');
  }

  const rcoPrevFocusedEdit = window.v2HasFocusedEdit;
  window.v2HasFocusedEdit = function(){
    if(rcoState.orderShowForm || rcoState.crmShowForm || rcoState.custShowForm || rcoState.supShowForm) return true;
    return typeof rcoPrevFocusedEdit === 'function' ? rcoPrevFocusedEdit() : false;
  };
  const rcoPrevRender = window.render;
  window.render = function(){
    const res = rcoPrevRender.apply(this, arguments);
    if(session && typeof goldleafContext !== 'undefined' && goldleafContext?.has_access && workspaceMode === 'retail'){
      const appEl = document.getElementById('app');
      if(appEl){
        if(page === 'Order Tracking'){
          appEl.innerHTML = rcoOrderTrackingView();
          if(rcoState.orderShowForm) rcoRecalcOrder();
        } else if(page === 'CRM'){
          appEl.innerHTML = rcoCrmView();
        } else if(page === 'Suppliers'){
          appEl.innerHTML = rcoRetailSupplierView();
        } else if(page === 'Register' || page === 'Customer Register'){
          appEl.innerHTML = rcoRetailCustomerView();
        }
      }
    }
    rcoNavigation();
    return res;
  };
  render();
})();
