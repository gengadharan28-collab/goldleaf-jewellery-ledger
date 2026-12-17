// Retail Accounts Module: Dedicated Accounts workspace with expandable sidebar navigation,
// Ledger Lists & Statements, Bulk Inline Opening Balance, Accounting Groups, Expenses,
// Journal Entry, Contra Entry, Bill Entry, Cash/Bank/DayBook Books, Financial Statements & Shop Masters.
(function(){
  const RGA_PRIMARY_GROUPS = [
    { id:'pg-branch', name:'Branch / Divisions', type:'ASSET', system:true, children:[] },
    { id:'pg-capital', name:'Capital Account', type:'EQUITY', system:true, children:[
      { id:'pg-reserves', name:'Reserves and Surplus', type:'EQUITY', system:true }
    ]},
    { id:'pg-curr-assets', name:'Current Assets', type:'ASSET', system:true, children:[
      { id:'pg-bank', name:'Bank Accounts', type:'ASSET', system:true },
      { id:'pg-cash', name:'Cash in hand', type:'ASSET', system:true },
      { id:'pg-deposits', name:'Deposits (Asset)', type:'ASSET', system:true },
      { id:'pg-loans-adv', name:'Loans & Advances(Assets)', type:'ASSET', system:true },
      { id:'pg-stock', name:'Stock in hand', type:'ASSET', system:true },
      { id:'pg-debtors', name:'Sundry Debtors', type:'ASSET', system:true }
    ]},
    { id:'pg-curr-liab', name:'Current Liabilities', type:'LIABILITY', system:true, children:[
      { id:'pg-duties', name:'Duties & Taxes', type:'LIABILITY', system:true },
      { id:'pg-provisions', name:'Provisions', type:'LIABILITY', system:true },
      { id:'pg-creditors', name:'Sundry Creditors', type:'LIABILITY', system:true }
    ]},
    { id:'pg-dir-exp', name:'Direct Expenses', type:'EXPENSE', system:true, children:[] },
    { id:'pg-dir-inc', name:'Direct Incomes', type:'INCOME', system:true, children:[] },
    { id:'pg-fixed-assets', name:'Fixed Assets', type:'ASSET', system:true, children:[] },
    { id:'pg-ind-exp', name:'Indirect Expenses', type:'EXPENSE', system:true, children:[] },
    { id:'pg-ind-inc', name:'Indirect Incomes', type:'INCOME', system:true, children:[] },
    { id:'pg-investments', name:'Investments', type:'ASSET', system:true, children:[] },
    { id:'pg-loans-liab', name:'Loans(Liability)', type:'LIABILITY', system:true, children:[
      { id:'pg-bank-od', name:'Bank OD A/c', type:'LIABILITY', system:true },
      { id:'pg-sec-loans', name:'Secured Loans', type:'LIABILITY', system:true },
      { id:'pg-unsec-loans', name:'Unsecured Loans', type:'LIABILITY', system:true }
    ]},
    { id:'pg-misc-exp', name:'Misc.Expenses (Asset)', type:'ASSET', system:true, children:[] },
    { id:'pg-pnl', name:'Profit & Loss A/c', type:'EQUITY', system:true, children:[] },
    { id:'pg-purchase', name:'Purchase Accounts', type:'EXPENSE', system:true, children:[] },
    { id:'pg-sales', name:'Sales Accounts', type:'INCOME', system:true, children:[] },
    { id:'pg-suspense', name:'Suspense A/c', type:'LIABILITY', system:true, children:[] }
  ];

  const RGA_NAV_SECTIONS = [
    {
      heading: 'Ledgers',
      items: [
        ['Ledger', 'Ledger'],
        ['Opening Balance', 'Opening Balance'],
        ['Accounting Groups', 'Ledger Groups']
      ]
    },
    {
      heading: 'Entries & Expenses',
      items: [
        ['Expenses', 'Expenses'],
        ['Journal Entry', 'Journal Entry'],
        ['Contra Entry', 'Contra Entry'],
        ['Bill Entry', 'Bill Entry']
      ]
    },
    {
      heading: 'Statements & Setup',
      items: [
        ['Accounts & Reports', 'Financial Statements'],
        ['Books & DayBook', 'Cash / Bank / DayBook'],
        ['Product Groups', 'Product Groups'],
        ['Shop Masters', 'Shop Masters']
      ]
    }
  ];

  window.rgaState = Object.assign({
    mainTab: 'Ledger',
    sidebarOpen: false,
    grpSearch: '', grpViewMode: 'group', grpExpanded: new Set(['pg-curr-assets','pg-curr-liab','pg-loans-liab','pg-capital']),
    pgSearch: '', pgViewMode: 'group', pgShowForm: false, pgEditId: '', pgViewId: '', pgViewTab: 'Details', pgFilterOpen: false,
    pgFilter: { parentId:'', ornament:'', isParent:'All', isEcom:'All' }, pgExpanded: new Set(),
    ledSearch: '', ledShowForm: false, ledEditId: '', ledViewId: '', ledFilterGroup: '', ledShowZero: true, ledShowDisabled: false, ledShowOB: true, ledIncludeParties: true,
    obSearch: '', obFilterGroup: '', obScope: 'All',
    postingEditId: '', postingShowForm: false, postingSearch: '', postingFrom: '', postingTo: '', postingFilter: '',
    bookTab: 'Cashbook', bookFrom: '', bookTo: '', bookSearch: '',
    repTab: 'Trial Balance', repShowDetail: false, repExpanded: new Set(['Current Assets','Current Liabilities']),
    repPayGroup: '', repPaySearch: '', repStockGroupBy: 'Product Group', repStockMetal: 'All', repStockZero: false, repStockExpanded: new Set(),
    masterCat: 'Ornament Purity', masterEditId: ''
  }, window.rgaState || {});

  const normalizeTab = (t) => {
    if (t === 'Ledgers') return 'Ledger';
    return t || 'Ledger';
  };

  const isAccountsPage = () => page === 'Accounts' || page === 'Parent Group';

  // Inject Accounts sidebar & hub styles once
  if (!document.getElementById('rgaAccountsStyle')) {
    const st = document.createElement('style');
    st.id = 'rgaAccountsStyle';
    st.textContent = `
      .rga-sidebar-sub{display:grid;gap:2px;margin:2px 0 6px 12px;padding:6px 6px 6px 10px;border-left:2px solid rgba(195,160,108,0.45);background:rgba(24,57,42,0.04);border-radius:0 8px 8px 0}
      html[data-theme="dark"] .rga-sidebar-sub{background:rgba(255,255,255,0.03);border-left-color:rgba(195,160,108,0.5)}
      body.erp-sidebar-collapsed:not(.erp-mobile-nav-open) .rga-sidebar-sub{display:none!important}
      .rga-sidebar-sub-head{font-size:9.5px;font-weight:800;text-transform:uppercase;letter-spacing:.06em;color:var(--muted,#6b7280);padding:5px 6px 2px;margin-top:2px}
      .rga-sidebar-sub-head:first-child{margin-top:0}
      .rga-sidebar-sub button{display:flex!important;align-items:center!important;justify-content:space-between!important;width:100%!important;min-height:29px!important;padding:4px 8px!important;border:0!important;border-radius:6px!important;background:transparent!important;color:var(--ink,#1f2937)!important;font-size:12px!important;font-weight:600!important;text-align:left!important;cursor:pointer!important}
      .rga-sidebar-sub button:hover{background:rgba(24,57,42,0.08)!important}
      .rga-sidebar-sub button.active{background:#18392a!important;color:#fff!important;font-weight:750!important}
      html[data-theme="dark"] .rga-sidebar-sub button.active{background:#c3a06c!important;color:#181c1a!important}

      .rga-compact-roof{background:var(--white,#fff);border:1px solid var(--line,#e2dccf);border-radius:11px;padding:8px 12px;margin:0 0 10px;display:grid;gap:7px;box-shadow:0 1px 4px rgba(0,0,0,0.03)}
      .rga-roof-top{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding-bottom:6px;border-bottom:1px dashed var(--line,#e6dfd2)}
      .rga-roof-cats{display:flex;flex-wrap:wrap;gap:5px;align-items:center}
      .rga-roof-cat-btn{min-height:30px!important;padding:4px 11px!important;font-size:11.5px!important;font-weight:750!important;border-radius:999px!important;border:1px solid var(--line,#dfd8c8)!important;background:var(--paper,#faf8f3)!important;color:var(--muted,#57534e)!important;cursor:pointer;white-space:nowrap}
      .rga-roof-cat-btn.active{background:#18392a!important;border-color:#18392a!important;color:#fff!important}
      html[data-theme="dark"] .rga-roof-cat-btn.active{background:#c3a06c!important;border-color:#c3a06c!important;color:#181c1a!important}
      .rga-roof-inline-kpis{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
      .rga-inline-kpi{display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;background:var(--paper,#f6f3ec);border:1px solid var(--line,#e2dccf);font-size:11px;color:var(--muted,#57534e);white-space:nowrap}
      .rga-inline-kpi b{color:var(--ink,#111827);font-weight:750}
      .rga-roof-pills{display:flex;flex-wrap:wrap;gap:5px;align-items:center}
      .rga-roof-pills button{min-height:30px!important;padding:4px 11px!important;font-size:12px!important;font-weight:650!important;border-radius:7px!important;border:1px solid var(--line,#dfd8c8)!important;background:var(--paper,#faf8f3)!important;color:var(--ink,#1e293b)!important;cursor:pointer;white-space:nowrap}
      .rga-roof-pills button.active{background:#18392a!important;border-color:#18392a!important;color:#fff!important;font-weight:750!important}
      html[data-theme="dark"] .rga-roof-pills button.active{background:#c3a06c!important;border-color:#c3a06c!important;color:#181c1a!important}

      .rga-ob-input{width:106px!important;min-height:32px!important;padding:4px 7px!important;font-size:12.5px!important}
      .rga-ob-select{width:68px!important;min-height:32px!important;padding:4px 5px!important;font-size:12px!important}
      .rga-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-bottom:10px}
      @media(max-width:900px){.rga-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}}
      .rga-kpi{padding:8px 11px;border-radius:9px;border:1px solid var(--line,#e2dccf);background:var(--paper,#faf8f3);min-width:0}
      .rga-kpi small{display:block;font-size:10px;font-weight:750;text-transform:uppercase;color:var(--muted,#6b7280)}
      .rga-kpi b{font-size:14.5px;color:var(--ink,#111827)}

      /* Prevent header & toolbar horizontal overflow and fix Tagging action bar overlap */
      .top{min-width:0;max-width:100%;box-sizing:border-box}
      .top>div:first-child{min-width:0;overflow-wrap:anywhere}
      .rco-toolbar{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;max-width:100%}
      .rco-toolbar-left,.rco-toolbar-right{display:flex;flex-wrap:wrap;align-items:center;gap:6px;min-width:0}
      .rco-toolbar button,.rv-filters button,.rc-section-title button{white-space:nowrap!important}
      .rv-filters{display:flex!important;flex-wrap:wrap!important;align-items:flex-end!important;gap:8px!important}
      .rv-filters label{min-width:135px;flex:0 1 auto}
      .rv-filters input[type="search"]{min-width:190px}
      .rv-filters input[type="date"]{min-width:138px}
      body .rc-tag-actions,body[data-erp] .rc-tag-actions,body[data-erp] .rc-tag-actions .primary{position:static!important;inset:auto!important;bottom:auto!important;top:auto!important;z-index:auto!important;box-shadow:none!important;margin-top:12px!important}
      .rb-collected-row{box-sizing:border-box!important;max-width:100%!important;min-width:0!important;overflow:hidden!important}
      .rb-collected-row .rb-total-input-wrap{min-width:0!important;max-width:115px!important}
      .rb-collected-row input{min-width:0!important;width:100%!important;box-sizing:border-box!important}
    `;
    document.head.appendChild(st);
  }

  const docs = (t) => {
    if (typeof rcEnsure === 'function') rcEnsure();
    const list = (db.retailDocuments || []).filter(d => d && (d.kind === t || d.type === t));
    return typeof window.glFilterByBranch === 'function' ? window.glFilterByBranch(list, t) : list;
  };
  const saveDoc = (t, d) => {
    if (window.rcSaveDoc) return window.rcSaveDoc(t, d);
    if (!Array.isArray(db.retailDocuments)) db.retailDocuments = [];
    const now = new Date().toISOString();
    const clean = Object.assign({}, d);
    if (!clean.id) delete clean.id;
    const row = Object.assign({ id: crypto.randomUUID(), type: t, accountType: 'customer', createdAt: d.createdAt || now, updatedAt: now }, clean, { type: t, updatedAt: now });
    if (typeof RC_SQL_KINDS !== 'undefined' && RC_SQL_KINDS.has(t)) row.kind = t; else delete row.kind;
    const i = db.retailDocuments.findIndex(x => x && x.id === row.id);
    if (i < 0) db.retailDocuments.unshift(row); else db.retailDocuments[i] = row;
    if (typeof rcEnsure === 'function') rcEnsure();
    save(); return row;
  };
  const delDoc = (t, id) => {
    if (t === 'retail-ledger' && docs('retail-account-posting').some(row => row.lines?.some(line => line.ledgerId === id))) {
      return say('This ledger has account entries and cannot be deleted.');
    }
    if (window.rcDeleteDoc) return window.rcDeleteDoc(t, id);
    if (!Array.isArray(db.deletedRetailDocumentIds)) db.deletedRetailDocumentIds = [];
    if (id && !db.deletedRetailDocumentIds.includes(String(id))) db.deletedRetailDocumentIds.push(String(id));
    db.retailDocuments = (db.retailDocuments || []).filter(x => x && x.id !== id);
    save();
  };
  const opts = (arr, cur, empty) => (empty !== undefined ? '<option value="">' + esc(empty) + '</option>' : '') + arr.map(v => '<option value="' + esc(v) + '" ' + (String(cur || '') === String(v) ? 'selected' : '') + '>' + esc(v) + '</option>').join('');
  const csvDownload = (filename, rows) => {
    const csv = rows.map(r => r.map(v => '"' + String(v ?? '').replaceAll('"', '""') + '"').join(',')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  window.rgaOpen = function(tab) {
    if (typeof rbCanLeave === 'function' && !rbCanLeave()) return;
    workspaceMode = 'retail';
    localStorage.setItem('goldleaf-workspace-mode', 'retail');
    rgaState.mainTab = normalizeTab(tab);
    rgaState.sidebarOpen = false;
    rgaState.postingEditId = '';
    rgaState.postingShowForm = false;
    rgaState.ledShowForm = false;
    rgaState.ledViewId = '';
    page = 'Accounts';
    window.goldleafRememberView?.();
    render();
    window.scrollTo?.(0, 0);
  };

  // Standard starter ledgers helper (1-click setup if shop has no Cash/Bank/Expense ledgers yet)
  window.rgaSeedStandardLedgers = function() {
    const existing = new Set(docs('retail-ledger').map(l => String(l.name || '').trim().toLowerCase()));
    const starters = [
      { name: 'Main Cash in Hand', parentGroup: 'Cash in hand', ornamentsType: 'None' },
      { name: 'Petty Cash Drawer', parentGroup: 'Cash in hand', ornamentsType: 'None' },
      { name: 'Main Bank Current A/c', parentGroup: 'Bank Accounts', ornamentsType: 'None' },
      { name: 'UPI / Card Settlement Bank A/c', parentGroup: 'Bank Accounts', ornamentsType: 'None' },
      { name: 'Showroom Electricity & Rent', parentGroup: 'Indirect Expenses', ornamentsType: 'None' },
      { name: 'Staff Salary & Tea Welfare', parentGroup: 'Indirect Expenses', ornamentsType: 'None' },
      { name: 'Hallmarking & Making Charges', parentGroup: 'Direct Expenses', ornamentsType: 'GOLD' },
      { name: 'Proprietor Capital A/c', parentGroup: 'Capital Account', ornamentsType: 'None' }
    ];
    let added = 0;
    for (const s of starters) {
      if (!existing.has(s.name.toLowerCase())) {
        saveDoc('retail-ledger', {
          salutation: '', name: s.name, printName: s.name, parentGroup: s.parentGroup,
          ornamentsType: s.ornamentsType, gstRegType: 'Un Registered', state: 'TAMIL NADU',
          openingAmount: 0, openingSide: 'DR', pureWeight: 0, pureSide: 'DR', disabled: false
        });
        added++;
      }
    }
    say(added ? ('Created ' + added + ' standard Cash, Bank, Expense & Capital ledgers.') : 'Standard ledgers already exist.');
    render();
  };

  // Build full accounting group hierarchy (16 primary + built-in children + custom sub-groups)
  window.rgaAllAccountingGroups = () => {
    const custom = docs('retail-ledger-group');
    const tree = RGA_PRIMARY_GROUPS.map(p => {
      const childCustom = custom.filter(c => c.parentId === p.id).map(c => ({ id: c.id, name: c.name, type: c.groupType || p.type, parentId: p.id, parentName: p.name, system: false }));
      const childBuiltIn = (p.children || []).map(c => ({ id: c.id, name: c.name, type: c.type, parentId: p.id, parentName: p.name, system: true }));
      return { id: p.id, name: p.name, type: p.type, system: true, children: [...childBuiltIn, ...childCustom] };
    });
    const flat = [];
    tree.forEach(p => {
      flat.push({ id: p.id, name: p.name, type: p.type, parentId: '', parentName: '', system: true });
      p.children.forEach(c => flat.push(c));
    });
    flat.sort((a, b) => a.name.localeCompare(b.name));
    return { tree, flat };
  };

  window.rgaAccountingGroupOptions = (selected = '') => {
    const { flat } = window.rgaAllAccountingGroups();
    return '<option value="">-- Select Parent Group --</option>' + flat.map(g => '<option value="' + esc(g.name) + '" ' + (g.name === selected ? 'selected' : '') + '>' + esc(g.name) + ' (' + esc(g.type) + ')</option>').join('');
  };

  window.rgaProductGroupOptions = (selected = '', onlyParents = false) => {
    const list = docs('retail-product-group').filter(g => !onlyParents || g.isParent !== false).sort((a, b) => String(a.name).localeCompare(String(b.name)));
    return '<option value="">-- Select Product Group --</option>' + list.map(g => '<option value="' + esc(g.name) + '" ' + (g.name === selected ? 'selected' : '') + '>' + esc(g.name) + (g.parentName ? ' (' + esc(g.parentName) + ')' : '') + '</option>').join('');
  };

  // ======================== 1. ACCOUNTING / LEDGER GROUPS ========================
  window.rgaOpenGroupModal = (parentId, editId = '') => {
    const { tree } = window.rgaAllAccountingGroups();
    const parent = tree.find(p => p.id === parentId);
    const custom = editId ? docs('retail-ledger-group').find(c => c.id === editId) : null;
    const grpType = custom?.groupType || parent?.type || 'ASSET';
    const parentName = parent?.name || custom?.parentName || '';
    document.getElementById('rgaGroupModal')?.remove();
    const html = '<div id="rgaGroupModal" class="retail-modal-backdrop" role="dialog" aria-modal="true"><section class="retail-modal" style="max-width:460px">'
      + '<div class="retail-modal-head"><div><h2>' + (custom ? 'Group :: Edit' : 'Group :: Add') + '</h2><p>Under: <b>' + esc(parentName) + '</b></p></div><button type="button" onclick="document.getElementById(\'rgaGroupModal\').remove()">Close</button></div>'
      + '<form onsubmit="rgaSaveAccountingGroup(event)">'
      + '<input type="hidden" name="id" value="' + esc(custom?.id || '') + '">'
      + '<input type="hidden" name="parentId" value="' + esc(parentId || custom?.parentId || '') + '">'
      + '<input type="hidden" name="parentName" value="' + esc(parentName) + '">'
      + '<input type="hidden" name="groupType" value="' + esc(grpType) + '">'
      + '<div class="rco-grid-2">'
      + '<label class="rco-field wide"><span>Group Name *</span><input name="name" required placeholder="Enter Group Name" value="' + esc(custom?.name || '') + '"></label>'
      + '<label class="rco-field wide"><span>Group Type</span><select disabled>' + opts(['ASSET','EQUITY','LIABILITY','EXPENSE','INCOME'], grpType) + '</select></label>'
      + '</div><div class="retail-modal-actions"><button type="button" onclick="document.getElementById(\'rgaGroupModal\').remove()">Cancel</button><button type="submit" class="primary">Save</button></div></form></section></div>';
    document.body.insertAdjacentHTML('beforeend', html);
  };
  window.rgaSaveAccountingGroup = (e) => {
    e.preventDefault(); const f = e.target;
    const name = f.name.value.trim(); if (!name) return say('Group Name is required.');
    saveDoc('retail-ledger-group', { id: f.id.value || undefined, name, parentId: f.parentId.value, parentName: f.parentName.value, groupType: f.groupType.value });
    document.getElementById('rgaGroupModal')?.remove();
    say('Accounting group saved.'); render();
  };

  function rgaAccountingGroupsView() {
    const { tree, flat } = window.rgaAllAccountingGroups();
    const q = rgaState.grpSearch.trim().toLowerCase();
    let html = '<div class="rco-toolbar"><div class="rco-toolbar-left"><h3>Ledger Groups :: Hierarchy</h3><input class="rco-search" placeholder="Search By Group Name..." value="' + esc(rgaState.grpSearch) + '" oninput="rgaState.grpSearch=this.value;render()"></div>'
      + '<div class="rco-toolbar-right"><button type="button" class="' + (rgaState.grpViewMode === 'group' ? 'primary' : '') + '" onclick="rgaState.grpViewMode=\'group\';render()">Group-wise</button><button type="button" class="' + (rgaState.grpViewMode === 'list' ? 'primary' : '') + '" onclick="rgaState.grpViewMode=\'list\';render()">List-wise</button>'
      + (rgaState.grpViewMode === 'group' ? '<button type="button" onclick="rgaToggleAllAcctExpand()">' + (rgaState.grpExpanded.size ? 'Collapse All' : 'Expand All') + '</button>' : '')
      + '</div></div>';

    if (rgaState.grpViewMode === 'list') {
      const rows = flat.filter(g => !q || g.name.toLowerCase().includes(q) || g.parentName.toLowerCase().includes(q));
      html += table(['Group Name','Parent Group','Type','Origin','Action'], rows.map(g => [
        '<b>' + esc(g.name) + '</b>', esc(g.parentName || 'Primary Group'),
        '<span class="rco-badge rco-badge-open">' + esc(g.type) + '</span>',
        g.system ? 'System' : 'Custom',
        !g.parentId ? '<button type="button" onclick="rgaOpenGroupModal(\'' + esc(g.id) + '\')">＋ Sub-Group</button>' : (!g.system ? '<button type="button" onclick="rgaOpenGroupModal(\'' + esc(g.parentId) + '\',\'' + esc(g.id) + '\')">Edit</button> <button type="button" class="rb-delete-btn" onclick="rgaConfirmDel(\'retail-ledger-group\',\'' + esc(g.id) + '\',\'Ledger Group\')">Delete</button>' : '—')
      ]));
    } else {
      let body = '';
      tree.forEach(p => {
        const matchP = !q || p.name.toLowerCase().includes(q) || p.children.some(c => c.name.toLowerCase().includes(q));
        if (!matchP) return;
        const exp = q ? true : rgaState.grpExpanded.has(p.id);
        body += '<tr>'
          + '<td><button type="button" onclick="rgaToggleAcct(\'' + esc(p.id) + '\')">' + (p.children.length ? (exp ? '−' : '+') : '·') + '</button> <b>' + esc(p.name) + '</b> <small class="muted">(' + (p.children.length) + ')</small></td>'
          + '<td><span class="rco-badge rco-badge-open">' + esc(p.type) + '</span></td>'
          + '<td><button type="button" onclick="rgaOpenGroupModal(\'' + esc(p.id) + '\')" title="Add Sub-Group">＋ Add Sub-Group</button></td>'
          + '</tr>';
        if (exp) {
          p.children.forEach(c => {
            if (q && !c.name.toLowerCase().includes(q) && !p.name.toLowerCase().includes(q)) return;
            body += '<tr style="background:var(--paper,#faf8f4)">'
              + '<td style="padding-left:34px">↳ ' + esc(c.name) + '</td>'
              + '<td><span class="pill">' + esc(c.type) + '</span></td>'
              + '<td>' + (c.system ? '<span class="muted">System</span>' : '<button type="button" onclick="rgaOpenGroupModal(\'' + esc(p.id) + '\',\'' + esc(c.id) + '\')">Edit</button> <button type="button" class="rb-delete-btn" onclick="rgaConfirmDel(\'retail-ledger-group\',\'' + esc(c.id) + '\',\'Sub-Group\')">Delete</button>') + '</td>'
              + '</tr>';
          });
        }
      });
      html += '<div class="table"><table><thead><tr><th>Groups</th><th>Type</th><th>Action</th></tr></thead><tbody>' + body + '</tbody></table></div>';
    }
    return html;
  }
  window.rgaToggleAcct = (id) => { if (rgaState.grpExpanded.has(id)) rgaState.grpExpanded.delete(id); else rgaState.grpExpanded.add(id); render(); };
  window.rgaToggleAllAcctExpand = () => { if (rgaState.grpExpanded.size) rgaState.grpExpanded.clear(); else RGA_PRIMARY_GROUPS.forEach(p => rgaState.grpExpanded.add(p.id)); render(); };

  // ======================== 2. PRODUCT GROUPS ========================
  window.rgaSaveProductGroup = (e) => {
    e.preventDefault(); const f = e.target;
    const name = f.name.value.trim(); if (!name) return say('Group Name is required.');
    const isParent = !!f.isParent.checked;
    const parentId = isParent ? '' : f.parentId.value;
    if (!isParent && !parentId) return say('Select a Parent Group when Is Parent is unchecked.');
    const parentObj = parentId ? docs('retail-product-group').find(g => g.id === parentId) : null;
    saveDoc('retail-product-group', {
      id: rgaState.pgEditId || undefined,
      name, isParent, parentId, parentName: parentObj?.name || '',
      ornamentType: f.ornamentType.value, baseGroup: f.baseGroup.value.trim(),
      sizes: f.sizes.value.trim(), description: f.description.value.trim(),
      isEcommerce: !!f.isEcommerce.checked
    });
    rgaState.pgShowForm = false; rgaState.pgEditId = '';
    say('Product Group saved.'); render();
  };

  function rgaProductGroupsView() {
    const all = docs('retail-product-group');
    const prods = docs('retail-product');
    const prodCount = (gName) => prods.filter(p => String(p.group || '').toLowerCase() === String(gName || '').toLowerCase()).length;

    if (rgaState.pgViewId) {
      const g = all.find(x => x.id === rgaState.pgViewId);
      if (!g) rgaState.pgViewId = '';
      else {
        const children = all.filter(c => c.parentId === g.id);
        const linkedProds = prods.filter(p => String(p.group || '').toLowerCase() === g.name.toLowerCase());
        return '<div class="rco-toolbar"><h3>Product Group · ' + esc(g.name) + '</h3><div class="rco-toolbar-right"><button type="button" onclick="rgaState.pgEditId=\'' + esc(g.id) + '\';rgaState.pgShowForm=true;rgaState.pgViewId=\'\';render()">Edit</button><button type="button" onclick="rgaState.pgViewId=\'\';render()">← Back</button></div></div>'
          + '<div class="rco-tabs">' + ['Details','Child Groups (' + children.length + ')','Products (' + linkedProds.length + ')','History'].map((t, i) => { const k = ['Details','Child','Products','History'][i]; return '<button type="button" class="' + (rgaState.pgViewTab === k ? 'active' : '') + '" onclick="rgaState.pgViewTab=\'' + k + '\';render()">' + esc(t) + '</button>'; }).join('') + '</div>'
          + (rgaState.pgViewTab === 'Details'
            ? '<div class="rco-section-card"><p><b>Group Name:</b> ' + esc(g.name) + '</p><p><b>Is Parent:</b> ' + (g.isParent !== false ? 'Yes' : 'No') + '</p><p><b>Parent Group:</b> ' + esc(g.parentName || '—') + '</p><p><b>Ornament Type:</b> ' + esc(g.ornamentType || 'None') + '</p><p><b>Base Group:</b> ' + esc(g.baseGroup || '—') + '</p><p><b>Sizes:</b> ' + esc(g.sizes || '—') + '</p><p><b>Ecommerce:</b> ' + (g.isEcommerce ? 'Yes' : 'No') + '</p><p><b>Description:</b> ' + esc(g.description || '—') + '</p></div>'
            : rgaState.pgViewTab === 'Child'
            ? (children.length ? table(['Child Group','Ornament Type','Products','Actions'], children.map(c => ['<b>' + esc(c.name) + '</b>', esc(c.ornamentType || '—'), prodCount(c.name), '<button type="button" onclick="rgaState.pgViewId=\'' + esc(c.id) + '\';render()">View</button>'])) : '<p class="empty">No child product groups.</p>')
            : rgaState.pgViewTab === 'Products'
            ? (linkedProds.length ? table(['Product','Purity','Wastage','Making','Stock Net g'], linkedProds.map(p => ['<b>' + esc(p.name) + '</b>', n(p.purity) + '%', n(p.wastage) + (p.wastageMode === 'grams' ? ' g' : '%'), rateMoney(p.makingRate), fmt(p.openingNet) + ' g'])) : '<p class="empty">No products assigned to this group.</p>')
            : '<div class="rco-section-card">'
              + (Array.isArray(g.activityHistory) && g.activityHistory.length
                ? '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px"><b>Activity History</b><span class="pill">' + g.activityHistory.length + ' ACTIVITY</span></div>'
                  + g.activityHistory.map(h => '<div style="padding:8px 10px;border:1px solid var(--line,#e2dccf);border-radius:9px;margin-bottom:6px;background:var(--paper,#faf8f3)"><div><b>' + esc(h.by || 'User') + '</b> -(' + esc(h.action || 'Updated group') + ')- <b>' + esc(h.target || g.name) + '</b></div><small class="muted">' + esc(String(h.at || '').replace('T', ' ').slice(0, 19)) + '</small>'
                  + (Array.isArray(h.changes) && h.changes.length ? '<details style="margin-top:4px"><summary style="cursor:pointer;font-size:11.5px;color:#0f4c32;font-weight:700">View changes (' + h.changes.length + ')</summary><div style="margin-top:4px;font-size:11.5px">' + h.changes.map(c => '<div><b>' + esc(c.field) + ':</b> <span class="muted">' + esc(c.from ?? '—') + '</span> → <b>' + esc(c.to ?? '—') + '</b></div>').join('') + '</div></details>' : '') + '</div>').join('')
                : '<p class="empty">No Histories Found</p><p class="muted" style="margin-top:6px"><b>Created:</b> ' + esc(g.createdAt || '—') + ' · <b>Updated:</b> ' + esc(g.updatedAt || '—') + '</p>')
              + '</div>');
      }
    }

    if (rgaState.pgShowForm) {
      const g = rgaState.pgEditId ? all.find(x => x.id === rgaState.pgEditId) : null;
      const isPar = g ? g.isParent !== false : true;
      const parentOpts = '<option value="">-- Select Parent Group --</option>' + all.filter(x => x.id !== g?.id && x.isParent !== false).map(x => '<option value="' + esc(x.id) + '" ' + (x.id === g?.parentId ? 'selected' : '') + '>' + esc(x.name) + '</option>').join('');
      return '<section class="rco-section-card"><h3>' + (g ? 'Edit Product Group' : 'Create Product Group') + ' <button type="button" onclick="rgaState.pgShowForm=false;rgaState.pgEditId=\'\';render()">← Back</button></h3>'
        + '<form onsubmit="rgaSaveProductGroup(event)"><div class="rco-grid">'
        + '<div class="rco-field wide"><div class="rco-check-row"><label><input name="isParent" type="checkbox" ' + (isPar ? 'checked' : '') + ' onchange="document.getElementById(\'rgaPgParentWrap\').classList.toggle(\'hidden\', this.checked)"> Is Parent Group</label><label><input name="isEcommerce" type="checkbox" ' + (g?.isEcommerce !== false ? 'checked' : '') + '> Is Ecommerce</label></div></div>'
        + '<label id="rgaPgParentWrap" class="rco-field ' + (isPar ? 'hidden' : '') + '"><span>Parent Group *</span><select name="parentId">' + parentOpts + '</select></label>'
        + '<label class="rco-field"><span>Group Name *</span><input name="name" required placeholder="e.g. CHAINS, 12G Chain" value="' + esc(g?.name || '') + '"></label>'
        + '<label class="rco-field"><span>Ornaments Type</span><select name="ornamentType">' + opts(['None','Gold','Silver','Diamond','Alloy','Stone','Platinum','Gift Item'], g?.ornamentType || 'None') + '</select></label>'
        + '<label class="rco-field"><span>Base Group (optional)</span><input name="baseGroup" placeholder="e.g. 92.5 JEWELLERY, ORD" value="' + esc(g?.baseGroup || '') + '"></label>'
        + '<label class="rco-field"><span>Product Sizes</span><input name="sizes" placeholder="e.g. 16 In, 18 In, 20 In" value="' + esc(g?.sizes || '') + '"></label>'
        + '<label class="rco-field wide"><span>Description</span><textarea name="description" rows="2">' + esc(g?.description || '') + '</textarea></label>'
        + '</div><div class="right" style="margin-top:12px"><button type="submit" class="primary">Save Product Group</button></div></form></section>';
    }

    const q = rgaState.pgSearch.trim().toLowerCase();
    const filtered = all.filter(g => {
      if (q && !(g.name || '').toLowerCase().includes(q) && !(g.parentName || '').toLowerCase().includes(q)) return false;
      if (rgaState.pgFilter.parentId && g.parentId !== rgaState.pgFilter.parentId) return false;
      if (rgaState.pgFilter.ornament && g.ornamentType !== rgaState.pgFilter.ornament) return false;
      if (rgaState.pgFilter.isParent === 'Yes' && g.isParent === false) return false;
      if (rgaState.pgFilter.isParent === 'No' && g.isParent !== false) return false;
      return true;
    });

    let content = '';
    if (rgaState.pgViewMode === 'group' && !q && !rgaState.pgFilter.parentId && rgaState.pgFilter.isParent === 'All') {
      const parents = filtered.filter(g => g.isParent !== false);
      let rowsHtml = '';
      parents.forEach(p => {
        const kids = filtered.filter(c => c.parentId === p.id);
        const exp = rgaState.pgExpanded.has(p.id);
        rowsHtml += '<tr><td>' + (kids.length ? '<button type="button" onclick="if(rgaState.pgExpanded.has(\'' + esc(p.id) + '\'))rgaState.pgExpanded.delete(\'' + esc(p.id) + '\');else rgaState.pgExpanded.add(\'' + esc(p.id) + '\');render()">' + (exp ? '−' : '+') + '</button> ' : '') + '<b>' + esc(p.name) + '</b></td><td>—</td><td>' + prodCount(p.name) + '</td><td><span class="rco-badge rco-badge-open">Yes</span></td><td>' + esc(p.ornamentType || '—') + '</td><td>' + (p.isEcommerce ? 'Yes' : 'No') + '</td><td>' + esc(p.description || '—') + '</td><td><button type="button" onclick="rgaState.pgEditId=\'' + esc(p.id) + '\';rgaState.pgShowForm=true;render()">Edit</button> <button type="button" class="primary" onclick="rgaState.pgViewId=\'' + esc(p.id) + '\';render()">View</button> <button type="button" class="rb-delete-btn" onclick="rgaConfirmDel(\'retail-product-group\',\'' + esc(p.id) + '\',\'Product Group\')">Delete</button></td></tr>';
        if (exp) {
          kids.forEach(c => {
            rowsHtml += '<tr style="background:var(--paper,#faf8f4)"><td style="padding-left:32px">↳ <b>' + esc(c.name) + '</b></td><td>' + esc(p.name) + '</td><td>' + prodCount(c.name) + '</td><td><span class="pill">No</span></td><td>' + esc(c.ornamentType || '—') + '</td><td>' + (c.isEcommerce ? 'Yes' : 'No') + '</td><td>' + esc(c.description || '—') + '</td><td><button type="button" onclick="rgaState.pgEditId=\'' + esc(c.id) + '\';rgaState.pgShowForm=true;render()">Edit</button> <button type="button" class="primary" onclick="rgaState.pgViewId=\'' + esc(c.id) + '\';render()">View</button> <button type="button" class="rb-delete-btn" onclick="rgaConfirmDel(\'retail-product-group\',\'' + esc(c.id) + '\',\'Sub-Group\')">Delete</button></td></tr>';
          });
        }
      });
      content = parents.length ? '<div class="table"><table><thead><tr><th>Group Name</th><th>Parent Group</th><th>Products</th><th>Parent</th><th>Ornament Type</th><th>Ecommerce</th><th>Description</th><th>Actions</th></tr></thead><tbody>' + rowsHtml + '</tbody></table></div>' : '<p class="empty">No product groups yet. Click ＋ Create Product Group.</p>';
    } else {
      content = filtered.length ? table(['Group Name','Parent Group','Products','Parent','Ornament Type','Ecommerce','Description','Actions'], filtered.map(g => ['<b>' + esc(g.name) + '</b>', esc(g.parentName || '—'), prodCount(g.name), g.isParent !== false ? 'Yes' : 'No', esc(g.ornamentType || '—'), g.isEcommerce ? 'Yes' : 'No', esc(g.description || '—'), '<button type="button" onclick="rgaState.pgEditId=\'' + esc(g.id) + '\';rgaState.pgShowForm=true;render()">Edit</button> <button type="button" class="primary" onclick="rgaState.pgViewId=\'' + esc(g.id) + '\';render()">View</button> <button type="button" class="rb-delete-btn" onclick="rgaConfirmDel(\'retail-product-group\',\'' + esc(g.id) + '\',\'Product Group\')">Delete</button>'])) : '<p class="empty">No product groups match.</p>';
    }

    return '<div class="rco-toolbar"><div class="rco-toolbar-left"><input class="rco-search" placeholder="Search By Group Name..." value="' + esc(rgaState.pgSearch) + '" oninput="rgaState.pgSearch=this.value;render()"></div>'
      + '<div class="rco-toolbar-right"><button type="button" class="' + (rgaState.pgViewMode === 'group' ? 'primary' : '') + '" onclick="rgaState.pgViewMode=\'group\';render()">Group-wise</button><button type="button" class="' + (rgaState.pgViewMode === 'list' ? 'primary' : '') + '" onclick="rgaState.pgViewMode=\'list\';render()">List-wise</button><button type="button" onclick="rgaState.pgFilterOpen=!rgaState.pgFilterOpen;render()">Filter</button><button type="button" class="primary" onclick="rgaState.pgEditId=\'\';rgaState.pgShowForm=true;render()">＋ Create Product Group</button></div></div>'
      + (rgaState.pgFilterOpen ? '<div class="rco-filter-box"><label class="rco-field"><span>Ornament Type</span><select onchange="rgaState.pgFilter.ornament=this.value;render()">' + opts(['','Gold','Silver','Diamond','Alloy','Stone','Platinum','Gift Item'], rgaState.pgFilter.ornament) + '</select></label><label class="rco-field"><span>Parent</span><select onchange="rgaState.pgFilter.isParent=this.value;render()">' + opts(['All','Yes','No'], rgaState.pgFilter.isParent) + '</select></label></div>' : '')
      + content;
  }

  // ======================== 3. LEDGER :: LISTS, CREATE & STATEMENT ========================
  const postingTabs = ['Journal Entry','Contra Entry','Expenses','Bill Entry'];
  const postingKind = 'retail-account-posting';
  const cashGroup = 'Cash in hand', bankGroup = 'Bank Accounts';
  const billEntryTypes = ['Debit','Credit','Advance'];
  const billEntryStatuses = ['Delivered','Undelivered','Old Gold'];
  const billEntryDirection = value => value === 'Receipt' ? 'Credit' : value === 'Payment' ? 'Debit' : value;
  const transferTypes = ['Bank to Bank','Cash to Cash','Cash Deposit to Bank','Cash Withdrawal from Bank'];
  const retailLedgers = () => docs('retail-ledger');
  const cashBank = rows => rows.filter(l => [cashGroup, bankGroup].includes(l.parentGroup));

  const isCashStrict = m => /^cash$/i.test(String(m || 'Cash').trim());
  const isInternalXfer = (p, m) => !!(p?.isInternalTransfer || /chit transfer|advance transfer|bill adjustment|internal/i.test(String(m || p?.method || '')));
  const rgaBrMatch = r => typeof window.glMatchesActiveBranch === 'function' ? window.glMatchesActiveBranch(r) : true;
  function rgaPrimaryCashLedgerId() {
    const leds = retailLedgers().filter(l => !l.disabled && l.parentGroup === cashGroup);
    return (leds.find(l => /main\s*cash/i.test(l.name)) || leds[0])?.id || '';
  }
  function rgaPrimaryBankLedgerId() {
    const leds = retailLedgers().filter(l => !l.disabled && (l.parentGroup === bankGroup || l.parentGroup === 'Bank OD A/c'));
    return (leds.find(l => /main\s*bank/i.test(l.name)) || leds[0])?.id || '';
  }
  function rgaCollectRetailCashBankEvents(asOfDate = '') {
    const evs = [];
    const okDate = d => !asOfDate || !d || String(d).slice(0, 10) <= asOfDate;
    const pCashId = rgaPrimaryCashLedgerId(), pBankId = rgaPrimaryBankLedgerId();
    const push = (date, ref, voucher, party, mode, dr, cr, explicitLedgerId = '') => {
      const d = String(date || '').slice(0, 10);
      if (!okDate(d) || (n(dr) <= 0 && n(cr) <= 0)) return;
      const isCash = explicitLedgerId ? (retailLedgers().find(l => l.id === explicitLedgerId)?.parentGroup === cashGroup) : isCashStrict(mode);
      const ledgerId = explicitLedgerId || (isCash ? pCashId : pBankId);
      evs.push({ date: d, ref, voucher, party, mode: mode || (isCash ? 'Cash' : 'Bank'), dr: n(dr), cr: n(cr), isCash, ledgerId });
    };
    // 1. Shop opening cash/bank
    for (const row of docs('retail-shop-opening')) {
      if (!['Cash in hand', 'Bank'].includes(row.category)) continue;
      push(row.when, 'OB', 'Shop Opening', row.description || row.category, row.category === 'Bank' ? 'Bank' : 'Cash', n(row.amount), 0);
    }
    // 2. Customer sales collections
    (db.sales || []).filter(s => s && s.accountType === 'customer' && rgaBrMatch(s)).forEach(s => {
      const cols = s.collections?.length ? s.collections : (n(s.collectedAmount) > 0 ? [{ method: s.collectedMethod || 'Cash', amount: s.collectedAmount }] : []);
      cols.forEach(c => {
        if (n(c.amount) > 0 && !isInternalXfer(null, c.method)) {
          push(s.when || s.createdAt, s.documentNo || s.id.slice(0, 8), 'Bill Receipt', accountName(s.partyId, 'customer'), c.method, c.amount, 0);
        }
      });
    });
    // 3. Customer receipts, cash advances & return refunds (skip metal & internal chit transfers!)
    (db.payments || []).filter(p => p && p.accountType === 'customer' && p.retailKind !== 'metal' && rgaBrMatch(p)).forEach(p => {
      const custLabel = accountName(p.partyId, 'customer');
      if (p.retailKind === 'return') {
        if (n(p.refundAmount) > 0) push(p.when || p.date || p.createdAt, p.documentNo || p.id.slice(0, 8), 'Return Refund', custLabel, p.refundMethod || 'Cash', 0, p.refundAmount);
        return;
      }
      const m = p.method || p.kind || 'Cash';
      if (isInternalXfer(p, m)) return;
      push(p.when || p.date || p.createdAt, p.documentNo || p.id.slice(0, 8), p.kind || 'Receipt', custLabel, m, p.amount, 0);
    });
    // 4. Purchase / Supplier cash & bank events
    for (const e of (typeof rpCashBankEvents === 'function' ? rpCashBankEvents(asOfDate) : [])) {
      push(e.when, e.ref, e.kind, e.details || e.kind, e.method, Math.max(0, e.amount), Math.max(0, -e.amount), e.ledgerId || '');
    }
    // 5. Chit installments, refunds & cash payouts
    docs('retail-chit-entry').forEach(e => {
      const et = String(e.entryType || 'Instalment');
      if (et === 'Bonus Credit') return;
      const custLabel = accountName(e.customerId, 'customer');
      if (et === 'Closure') {
        if (e.settleMethod === 'payout' || (!e.settleMethod && e.method === 'Cash' && String(e.reference || '').startsWith('SETTLE-'))) {
          push(e.when || e.date || e.createdAt, e.reference || 'CHIT', 'Chit Cash Payout', custLabel, e.method || 'Cash', 0, n(e.amount));
        }
        return;
      }
      if (et === 'Refund') {
        push(e.when || e.date || e.createdAt, e.reference || 'CHIT', 'Chit Refund', custLabel, e.method || 'Cash', 0, n(e.amount));
      } else if (n(e.amount) > 0) {
        push(e.when || e.date || e.createdAt, e.reference || ('CHIT #' + (e.installmentNo || '')), 'Chit ' + et, custLabel, e.method || 'Cash', n(e.amount), 0);
      }
    });
    // 6. Order advances/receipts (for open/non-converted orders not yet in db.payments)
    docs('retail-order').filter(o => o.status !== 'Cancel' && !o.convertedToBill).forEach(o => {
      const custLabel = o.customerName || accountName(o.customerId, 'customer');
      if (Array.isArray(o.receipts) && o.receipts.length) {
        o.receipts.forEach(r => { if (n(r.amount) > 0) push(r.date || o.orderDate || o.createdAt, o.orderNo || 'ORD', 'Order Advance', custLabel, r.mode || r.type || 'Cash', r.amount, 0); });
      } else if (n(o.paidAmount || o.advanceAmount) > 0) {
        push(o.orderDate || o.createdAt, o.orderNo || 'ORD', 'Order Advance', custLabel, 'Cash', n(o.paidAmount || o.advanceAmount), 0);
      }
    });
    // 7. Repair receipts (for non-cancelled, non-converted repairs)
    docs('retail-repair').filter(r => r.status !== 'Cancelled' && !r.convertedToBill).forEach(r => {
      const custLabel = r.customerName || accountName(r.customerId, 'customer');
      if (Array.isArray(r.receipts) && r.receipts.length) {
        r.receipts.forEach(rc => { if (n(rc.amount) > 0) push(rc.date || r.date || r.createdAt, r.repairNo || 'REP', 'Repair Receipt', custLabel, rc.type || rc.mode || 'Cash', rc.amount, 0); });
      } else if (n(r.advancePaid) > 0) {
        push(r.date || r.createdAt, r.repairNo || 'REP', 'Repair Receipt', custLabel, 'Cash', n(r.advancePaid), 0);
      }
    });
    // 8. Jewel Loan disbursals, topups, interest & redemptions
    if (typeof window.glAllJewelLoans === 'function') {
      (window.glAllJewelLoans() || []).forEach(l => {
        const baseP = n(l.basePrincipal ?? l.principal);
        if (baseP > 0) push(l.date || l.createdAt, l.reference || 'LOAN', 'Jewel Loan Disbursal', l.customerName || 'Borrower', l.paymentMode || 'Cash', 0, baseP);
        if (n(l.charges) > 0) push(l.date || l.createdAt, l.reference || 'LOAN', 'Loan Charges', l.customerName || 'Borrower', l.paymentMode || 'Cash', n(l.charges), 0);
      });
    }
    docs('retail-jewel-loan-topup').forEach(t => {
      if (n(t.amount) > 0) {
        if (/part/i.test(String(t.type || ''))) push(t.date || t.createdAt, t.loanRef || 'LOAN', 'Loan Part Principal', t.customerName || 'Borrower', t.paymentMode || 'Cash', n(t.amount), 0);
        else push(t.date || t.createdAt, t.loanRef || 'LOAN', 'Loan Topup', t.customerName || 'Borrower', t.paymentMode || 'Cash', 0, n(t.amount));
      }
    });
    if (typeof window.glJewelLoanInterests === 'function') {
      (window.glJewelLoanInterests() || []).forEach(x => {
        if (n(x.netAmount || x.interestAmount) > 0) push(x.date || x.createdAt, x.loanRef || 'LOAN', 'Loan Interest', x.customerName || 'Borrower', x.paymentMode || 'Cash', n(x.netAmount || x.interestAmount), 0);
      });
    }
    if (typeof window.glJewelLoanRedemptions === 'function') {
      (window.glJewelLoanRedemptions() || []).forEach(x => {
        if (n(x.netAmount) > 0) push(x.date || x.createdAt, x.loanRef || 'LOAN', 'Loan Redemption', x.customerName || 'Borrower', x.paymentMode || 'Cash', n(x.netAmount), 0);
      });
    }
    return evs;
  }
  function rgaLedgerCurrentBalance(ledger) {
    let dr = ledger.openingSide === 'DR' ? n(ledger.openingAmount) : 0;
    let cr = ledger.openingSide === 'CR' ? n(ledger.openingAmount) : 0;
    let wtDr = ledger.pureSide === 'DR' ? n(ledger.pureWeight) : 0;
    let wtCr = ledger.pureSide === 'CR' ? n(ledger.pureWeight) : 0;
    for (const v of docs(postingKind)) {
      for (const line of v.lines || []) {
        if (line.ledgerId !== ledger.id) continue;
        if (v.measure === 'Amount') { dr += n(line.debit); cr += n(line.credit); }
        else { wtDr += n(line.debit); wtCr += n(line.credit); }
      }
    }
    for (const e of rgaCollectRetailCashBankEvents('').filter(ev => ev.ledgerId === ledger.id)) {
      dr += e.dr; cr += e.cr;
    }
    const netAmt = dr - cr;
    const netWt = wtDr - wtCr;
    return { dr, cr, netAmt, side: netAmt >= 0 ? 'DR' : 'CR', absAmt: Math.abs(netAmt), netWt, wtSide: netWt >= 0 ? 'DR' : 'CR', absWt: Math.abs(netWt) };
  }

  function rgaLedgerStatementEntries(targetId) {
    const led = retailLedgers().find(x => x.id === targetId);
    if (led) {
      const txRows = [];
      if (n(led.openingAmount) > 0 || n(led.pureWeight) > 0) {
        txRows.push({
          date: led.openingEffectiveDate || 'Opening',
          ref: 'OB',
          type: 'Opening Balance' + (led.openingIsAdvance ? ' (Advance)' : ''),
          particulars: 'Opening Balance brought forward',
          dr: led.openingSide === 'DR' ? n(led.openingAmount) : 0,
          cr: led.openingSide === 'CR' ? n(led.openingAmount) : 0,
          wt: (led.pureSide === 'CR' ? -1 : 1) * n(led.pureWeight)
        });
      }
      for (const v of docs(postingKind)) {
        for (const line of v.lines || []) {
          if (line.ledgerId !== led.id) continue;
          txRows.push({
            date: line.date || v.date || '',
            ref: v.billNumber || v.number || '',
            type: v.voucherType,
            particulars: line.remarks || v.description || v.detail || v.direction || v.voucherType,
            dr: v.measure === 'Amount' ? n(line.debit) : 0,
            cr: v.measure === 'Amount' ? n(line.credit) : 0,
            wt: v.measure !== 'Amount' ? (n(line.debit) - n(line.credit)) : n(v.billWeight || 0)
          });
        }
      }
      for (const e of rgaCollectRetailCashBankEvents('').filter(ev => ev.ledgerId === led.id)) {
        txRows.push({ date: e.date, ref: e.ref, type: e.voucher, particulars: [e.party, e.mode].filter(Boolean).join(' · '), dr: e.dr, cr: e.cr, wt: 0 });
      }
      txRows.sort((a,b)=>(a.ref==='OB'?-1:b.ref==='OB'?1:String(a.date).localeCompare(String(b.date))));
      return { name: led.name, group: led.parentGroup, mobile: led.mobile || '', rows: txRows };
    }
    const cust = (db.customers || []).find(c => 'cust:' + c.id === targetId || c.id === targetId);
    if (cust) {
      const txRows = [];
      const custOpen = typeof accountOpening === 'function' ? accountOpening(cust, 'customer') : n(cust.openingAmount ?? cust.opening);
      const cSide = v => String(v || 'DR').toUpperCase() === 'CR' ? -1 : 1;
      const custOpenWt = cSide(cust.openingGoldSide) * n(cust.openingGold) + cSide(cust.openingSilverSide) * n(cust.openingSilver);
      if (custOpen !== 0 || custOpenWt !== 0) {
        txRows.push({ date: 'Opening', ref: 'OB', type: 'Opening Balance', particulars: 'Customer opening balance', dr: custOpen > 0 ? custOpen : 0, cr: custOpen < 0 ? Math.abs(custOpen) : 0, wt: custOpenWt });
      }
      (db.sales || []).filter(s => s.partyId === cust.id && s.accountType === 'customer').forEach(s => {
        const srNote = n(s.salesReturnAmount) > 0 ? ' (after Sales Return −' + rateMoney(s.salesReturnAmount) + ')' : '';
        txRows.push({ date: String(s.when || '').slice(0, 10), ref: s.documentNo || s.id.slice(0, 8), type: 'Sales Bill', particulars: (s.product || 'Jewellery Sale') + srNote, dr: n(s.amount), cr: 0, wt: n(s.weight) });
        if (n(s.collectedAmount) > 0) {
          txRows.push({ date: String(s.when || '').slice(0, 10), ref: s.documentNo || s.id.slice(0, 8), type: 'Bill Receipt', particulars: 'Collected · ' + (s.collectedMethod || 'Cash'), dr: 0, cr: n(s.collectedAmount), wt: 0 });
        }
      });
      (db.payments || []).filter(p => p.partyId === cust.id && p.accountType === 'customer').forEach(p => {
        if (p.retailKind === 'return') {
          const unalloc = typeof window.rbReturnUnallocatedCredit === 'function' ? window.rbReturnUnallocatedCredit(p) : Math.max(0, n(p.amount) - n(p.refundAmount));
          if (p.appliedToSaleId) {
            txRows.push({ date: String(p.when || p.date || '').slice(0, 10), ref: p.documentNo || p.id.slice(0, 8), type: 'Sales Return (Bill Adj.)', particulars: [p.product, 'Adjusted in Bill ' + (p.appliedToBillNo || '')].filter(Boolean).join(' · '), dr: n(p.amount), cr: n(p.amount), wt: -n(p.returnWeight) });
          } else {
            txRows.push({ date: String(p.when || p.date || '').slice(0, 10), ref: p.documentNo || p.id.slice(0, 8), type: 'Sales Return', particulars: [p.product, p.tagCode ? '[' + p.tagCode + ']' : '', p.reason, p.notes].filter(Boolean).join(' · '), dr: 0, cr: n(p.amount), wt: -n(p.returnWeight) });
            if (n(p.refundAmount) > 0) {
              txRows.push({ date: String(p.when || p.date || '').slice(0, 10), ref: p.documentNo || p.id.slice(0, 8), type: 'Return Refund Paid', particulars: 'Refund · ' + (p.refundMethod || 'Cash') + (p.refundReference ? ' · ' + p.refundReference : ''), dr: n(p.refundAmount), cr: 0, wt: 0 });
            }
          }
          return;
        }
        if (p.retailKind === 'metal') return;
        const usedAdv = p.retailKind === 'advance' && typeof rbCashUsed === 'function' ? rbCashUsed(p.id) : 0;
        const advNote = usedAdv > 0 ? ('Applied ₹' + usedAdv.toLocaleString('en-IN', { maximumFractionDigits: 2 })) : '';
        txRows.push({ date: String(p.when || p.date || '').slice(0, 10), ref: p.documentNo || p.id.slice(0, 8), type: p.kind || 'Receipt', particulars: [p.method, p.product, p.reference, advNote, p.notes].filter(Boolean).join(' · '), dr: 0, cr: n(p.amount), wt: n(p.pureGrams) });
      });
      txRows.sort((a,b)=>(a.ref==='OB'?-1:b.ref==='OB'?1:String(a.date).localeCompare(String(b.date))));
      return { name: cust.name, group: cust.parentGroup || 'Sundry Debtors', mobile: cust.phone || '', rows: txRows };
    }
    const sup = (db.retailSuppliers || []).find(s => 'sup:' + s.id === targetId || s.id === targetId);
    if (sup) {
      const txRows = [];
      if (n(sup.openingAmount) !== 0 || n(sup.openingGold) !== 0 || n(sup.openingSilver) !== 0) {
        txRows.push({ date: 'Opening', ref: 'OB', type: 'Opening Balance', particulars: 'Supplier opening', dr: n(sup.openingAmount) < 0 ? Math.abs(n(sup.openingAmount)) : 0, cr: n(sup.openingAmount) > 0 ? n(sup.openingAmount) : 0, wt: n(sup.openingGold) + n(sup.openingSilver) });
      }
      if(typeof rpSupplierEvents==='function')rpSupplierEvents(sup.id).forEach(p=>{
        txRows.push({date:String(p.when||'').slice(0,10),ref:p.ref,type:p.kind,particulars:p.details||'',dr:p.amount<0?-p.amount:0,cr:p.amount>0?p.amount:0,wt:n(p.gold)+n(p.silver)});
      });
      txRows.sort((a,b)=>(a.ref==='OB'?-1:b.ref==='OB'?1:String(a.date).localeCompare(String(b.date))));
      return { name: sup.name, group: sup.parentGroup || 'Sundry Creditors', mobile: sup.phone || '', rows: txRows };
    }
    return null;
  }

  window.rgaPrintLedgerStatement = (targetId) => {
    const st = rgaLedgerStatementEntries(targetId);
    if (!st) return say('Ledger not found.');
    let run = 0;
    const rows = st.rows.map(r => {
      run += (r.dr - r.cr);
      return [r.date, r.ref, r.type, r.particulars, rateMoney(r.dr), rateMoney(r.cr), rateMoney(Math.abs(run)) + ' ' + (run >= 0 ? 'DR' : 'CR')];
    });
    const totDr = st.rows.reduce((s, r) => s + r.dr, 0);
    const totCr = st.rows.reduce((s, r) => s + r.cr, 0);
    pdfPrintModel({
      kind: 'ledger', retail: true, title: 'LEDGER ACCOUNT STATEMENT',
      entityLabel: 'Ledger', entityName: st.name, entityDetails: st.group + (st.mobile ? ' · ' + st.mobile : ''),
      reference: 'Statement', date: new Date().toLocaleDateString('en-IN'),
      heads: ['Date','Voucher / Ref','Type','Particulars','Debit ₹','Credit ₹','Closing Balance'],
      rows,
      totals: [['Total Debit', rateMoney(totDr)], ['Total Credit', rateMoney(totCr)], ['Closing Balance', rateMoney(Math.abs(totDr - totCr)) + ' ' + (totDr >= totCr ? 'DR' : 'CR'), true]]
    }, 'retail', 'classic');
  };

  window.rgaSaveLedger = (e) => {
    e.preventDefault(); const f = e.target;
    const name = f.name.value.trim(), parentGroup = f.parentGroup.value;
    if (!name || !parentGroup) return say('Ledger Name and Parent Group are required.');
    saveDoc('retail-ledger', {
      id: rgaState.ledEditId || undefined,
      salutation: f.salutation.value, name, printName: f.printName.value.trim() || name,
      parentGroup, team: f.team.value, mobile: f.mobile.value.trim(), landline: f.landline.value.trim(),
      businessType: f.businessType.value, gstRegType: f.gstRegType.value, gst: f.gst.value.trim().toUpperCase(), pan: f.pan.value.trim().toUpperCase(),
      address: f.address.value.trim(), city: f.city.value.trim(), pinCode: f.pinCode.value.trim(), district: f.district.value.trim(), state: f.state.value,
      tcsTds: f.tcsTds.value, ornamentsType: f.ornamentsType.value,
      openingEffectiveDate: f.openingEffectiveDate.value, openingIsAdvance: f.openingIsAdvance.checked,
      openingAmount: n(f.openingAmount.value), openingSide: f.openingSide.value,
      pureWeight: n(f.pureWeight.value), pureSide: f.pureSide.value,
      creditDays: f.creditDays.value, creditLimit: n(f.creditLimit.value), remarks: f.remarks.value.trim(),
      skipReceivedCashValidation: !!f.skipReceivedCashValidation?.checked,
      mobileCatalogueEnabled: !!f.mobileCatalogueEnabled?.checked,
      disabled: !!f.disabled?.checked
    });
    rgaState.ledShowForm = false; rgaState.ledEditId = '';
    say('Ledger saved.'); render();
  };

  window.rgaExportLedgers = () => {
    const lines = [['Ledger Name','Print Name','Parent Group','Mobile','GST','Opening Balance','Opening Side','Current Balance','Current Side','Pure Weight g','Status']];
    retailLedgers().forEach(l => {
      const b = rgaLedgerCurrentBalance(l);
      lines.push([l.name, l.printName || l.name, l.parentGroup, l.mobile || '', l.gst || '', n(l.openingAmount).toFixed(2), l.openingSide || 'DR', b.absAmt.toFixed(2), b.side, b.absWt.toFixed(3), l.disabled ? 'Disabled' : 'Active']);
    });
    csvDownload('accounts-ledgers.csv', lines);
  };

  function rgaLedgersView() {
    if (rgaState.ledViewId) {
      const st = rgaLedgerStatementEntries(rgaState.ledViewId);
      if (!st) rgaState.ledViewId = '';
      else {
        const sFrom = rgaState.ledStmtFrom || '', sTo = rgaState.ledStmtTo || '', sQ = (rgaState.ledStmtSearch || '').trim().toLowerCase();
        const skipOb = !!rgaState.ledStmtSkipOb, skipAdv = !!rgaState.ledStmtSkipAdv, showRun = rgaState.ledStmtShowRun !== false;
        const isObRow = r => r.ref === 'OB' || /^(opening balance|shop opening)/i.test(String(r.type || ''));
        const obRows = skipOb ? [] : st.rows.filter(r => isObRow(r) || (sFrom && r.date && r.date !== 'Opening' && r.date < sFrom));
        const filteredRows = st.rows.filter(r => {
          if (isObRow(r)) return false;
          if (skipOb && /opening/i.test(String(r.type || '') + ' ' + String(r.particulars || ''))) return false;
          if (skipAdv && /advance/i.test(String(r.type || '') + ' ' + String(r.particulars || ''))) return false;
          if (sFrom && r.date && r.date < sFrom) return false;
          if (sTo && r.date && r.date > sTo) return false;
          if (sQ && ![r.ref, r.type, r.particulars].join(' ').toLowerCase().includes(sQ)) return false;
          return true;
        });
        const obAmt = obRows.reduce((s, r) => s + n(r.dr) - n(r.cr), 0);
        const obWt = obRows.reduce((s, r) => s + n(r.wt), 0);
        const sideAmt = v => rateMoney(Math.abs(v)) + ' ' + (v >= 0 ? 'DR' : 'CR');
        const sideWt = v => fmt(Math.abs(v)) + ' g ' + (v >= 0 ? 'Dr' : 'Cr');
        let run = obAmt, runWt = obWt;
        const totDr = filteredRows.reduce((s, r) => s + r.dr, 0);
        const totCr = filteredRows.reduce((s, r) => s + r.cr, 0);
        const totWt = filteredRows.reduce((s, r) => s + n(r.wt), 0);
        const rows = filteredRows.map(r => {
          run += (r.dr - r.cr); runWt += n(r.wt);
          const base = [esc(r.date), '<b>' + esc(r.ref) + '</b>', esc(r.type), esc(r.particulars), rateMoney(r.dr), rateMoney(r.cr), r.wt ? fmt(r.wt) + ' g' : '—'];
          if (showRun) base.push('<b>' + sideAmt(run) + '</b>', '<b>' + sideWt(runWt) + '</b>');
          return base;
        });
        const pin = (label, dr, cr, wt, ra, rw) => { const b = ['<b>' + label + '</b>', '', '', '', '<b>' + rateMoney(dr) + '</b>', '<b>' + rateMoney(cr) + '</b>', '<b>' + (wt ? fmt(wt) + ' g' : '—') + '</b>']; if (showRun) b.push('<b>' + sideAmt(ra) + '</b>', '<b>' + sideWt(rw) + '</b>'); return b; };
        if (!skipOb) rows.unshift(pin('Opening Balance', obAmt > 0 ? obAmt : 0, obAmt < 0 ? -obAmt : 0, obWt, obAmt, obWt));
        if (filteredRows.length) rows.push(pin('Total', totDr, totCr, totWt, run, runWt));
        rows.push(pin('Closing Balance', run > 0 ? run : 0, run < 0 ? -run : 0, runWt, run, runWt));
        const heads = showRun
          ? ['Date','Voucher / Ref','Type','Particulars','Debit ₹','Credit ₹','Weight g','Running Balance ₹','Running Balance g']
          : ['Date','Voucher / Ref','Type','Particulars','Debit ₹','Credit ₹','Weight g'];
        return '<div class="rco-toolbar"><div class="rco-toolbar-left"><h3>Ledger Statement :: ' + esc(st.name) + ' <small class="muted">(' + esc(st.group) + ')</small></h3></div>'
          + '<div class="rco-toolbar-right"><button type="button" class="primary" onclick="rgaPrintLedgerStatement(\'' + esc(rgaState.ledViewId) + '\')">Print Statement</button><button type="button" onclick="rgaState.ledViewId=\'\';render()">← Back to Ledgers</button></div></div>'
          + '<div class="rco-toolbar" style="padding:0 0 8px"><div class="rco-toolbar-left">'
          + '<input type="date" value="' + esc(sFrom) + '" onchange="rgaState.ledStmtFrom=this.value;render()" title="From date">'
          + '<input type="date" value="' + esc(sTo) + '" onchange="rgaState.ledStmtTo=this.value;render()" title="To date">'
          + '<input type="search" class="rco-search" placeholder="Search narration / ref..." value="' + esc(rgaState.ledStmtSearch || '') + '" oninput="rgaState.ledStmtSearch=this.value;render()">'
          + '<button type="button" onclick="rgaState.ledStmtFrom=rgaState.ledStmtTo=rgaState.ledStmtSearch=\'\';rgaState.ledStmtSkipOb=rgaState.ledStmtSkipAdv=false;rgaState.ledStmtShowRun=true;render()">Reset</button>'
          + '</div><div class="rco-check-row">'
          + '<label><input type="checkbox" ' + (skipOb ? 'checked' : '') + ' onchange="rgaState.ledStmtSkipOb=this.checked;render()"> Skip Opening Balance</label>'
          + '<label><input type="checkbox" ' + (skipAdv ? 'checked' : '') + ' onchange="rgaState.ledStmtSkipAdv=this.checked;render()"> Skip Advance</label>'
          + '<label><input type="checkbox" ' + (showRun ? 'checked' : '') + ' onchange="rgaState.ledStmtShowRun=this.checked;render()"> Show Running Balance</label>'
          + '</div></div>'
          + '<div class="rga-kpis"><div class="rga-kpi"><small>Opening Balance</small><b>' + sideAmt(obAmt) + '</b><small>' + sideWt(obWt) + '</small></div><div class="rga-kpi"><small>Total Debit</small><b>' + rateMoney(totDr) + '</b></div><div class="rga-kpi"><small>Total Credit</small><b>' + rateMoney(totCr) + '</b></div><div class="rga-kpi"><small>Closing Balance</small><b>' + sideAmt(run) + '</b></div><div class="rga-kpi"><small>Closing Balance g</small><b>' + sideWt(runWt) + '</b></div></div>'
          + table(heads, rows);
      }
    }

    const list = retailLedgers();
    if (rgaState.ledShowForm) {
      const l = rgaState.ledEditId ? list.find(x => x.id === rgaState.ledEditId) : null;
      return '<section class="rco-section-card"><div class="rco-toolbar"><h3>' + (l ? 'Ledger :: Edit · ' + esc(l.name) : 'Ledger :: Create') + '</h3><button type="button" onclick="rgaState.ledShowForm=false;rgaState.ledEditId=\'\';render()">← Back to Lists</button></div>'
        + '<form onsubmit="rgaSaveLedger(event)"><div class="rco-grid">'
        + '<label class="rco-field"><span>Parent Group *</span><select name="parentGroup" required>' + window.rgaAccountingGroupOptions(l?.parentGroup || '') + '</select></label>'
        + '<label class="rco-field"><span>Salutation</span><select name="salutation">' + opts(['','MR.','MRS.','Ms','M/S'], l?.salutation || '') + '</select></label>'
        + '<label class="rco-field"><span>Ledger Name *</span><input name="name" required value="' + esc(l?.name || '') + '"></label>'
        + '<label class="rco-field"><span>Print Name</span><input name="printName" value="' + esc(l?.printName || '') + '"></label>'
        + '<label class="rco-field"><span>Team</span><select name="team">' + opts(['','AK','Arjeeth','SSJ','SSN','VKL'], l?.team || '') + '</select></label>'
        + '<label class="rco-field"><span>Mobile</span><input name="mobile" type="tel" value="' + esc(l?.mobile || '') + '"></label>'
        + '<label class="rco-field"><span>Landline</span><input name="landline" value="' + esc(l?.landline || '') + '"></label>'
        + '<label class="rco-field"><span>Business Type</span><select name="businessType">' + opts(['','LARGE','MEDIUM','SMALL'], l?.businessType || '') + '</select></label>'
        + '<label class="rco-field"><span>GST Reg Type</span><select name="gstRegType">' + opts(['Un Registered','Regular','Composition'], l?.gstRegType || 'Un Registered') + '</select></label>'
        + '<label class="rco-field"><span>GST No</span><input name="gst" maxlength="15" value="' + esc(l?.gst || '') + '"></label>'
        + '<label class="rco-field"><span>PAN Number</span><input name="pan" maxlength="10" value="' + esc(l?.pan || '') + '"></label>'
        + '<label class="rco-field"><span>TCS / TDS</span><select name="tcsTds">' + opts(['','TCS @ 0.01%','TDS @ 1%','TDS @ 2%'], l?.tcsTds || '') + '</select></label>'
        + '<label class="rco-field"><span>Ornaments Type</span><select name="ornamentsType">' + opts(['None','GOLD','SILVER','DIAMOND'], l?.ornamentsType || 'None') + '</select></label>'
        + '<label class="rco-field"><span>Opening effective date</span><input type="date" name="openingEffectiveDate" value="' + esc(l?.openingEffectiveDate || '') + '"></label>'
        + '<label class="rco-field"><span>Opening balance is an advance</span><input type="checkbox" name="openingIsAdvance" ' + (l?.openingIsAdvance ? 'checked' : '') + '></label>'
        + '<label class="rco-field"><span>Opening Balance (₹)</span><input name="openingAmount" type="number" step=".01" value="' + (l?.openingAmount || 0) + '"></label>'
        + '<label class="rco-field"><span>Balance Type</span><select name="openingSide">' + opts(['DR','CR'], l?.openingSide || 'DR') + '</select></label>'
        + '<label class="rco-field"><span>Pure Weight (g)</span><input name="pureWeight" type="number" step=".001" value="' + (l?.pureWeight || 0) + '"></label>'
        + '<label class="rco-field"><span>Pure Side</span><select name="pureSide">' + opts(['DR','CR'], l?.pureSide || 'DR') + '</select></label>'
        + '<label class="rco-field"><span>Address</span><input name="address" value="' + esc(l?.address || '') + '"></label>'
        + '<label class="rco-field"><span>City</span><input name="city" value="' + esc(l?.city || '') + '"></label>'
        + '<label class="rco-field"><span>Pin Code</span><input name="pinCode" value="' + esc(l?.pinCode || '') + '"></label>'
        + '<label class="rco-field"><span>District</span><input name="district" value="' + esc(l?.district || '') + '"></label>'
        + '<label class="rco-field"><span>State</span><input name="state" value="' + esc(l?.state || 'TAMIL NADU') + '"></label>'
        + '<label class="rco-field"><span>Credit Days</span><input name="creditDays" type="number" value="' + esc(l?.creditDays || '') + '"></label>'
        + '<label class="rco-field"><span>Credit Limit ₹</span><input name="creditLimit" type="number" step=".01" value="' + (l?.creditLimit || 0) + '"></label>'
        + '<label class="rco-field wide"><span>Remarks</span><textarea name="remarks" rows="2">' + esc(l?.remarks || '') + '</textarea></label>'
        + (typeof window.rgaBuildBarcodeScannerSetupHtml === 'function' ? window.rgaBuildBarcodeScannerSetupHtml(false) : '')
        + '<div class="rco-field wide"><div class="rco-check-row">'
        + '<label><input name="skipReceivedCashValidation" type="checkbox" ' + (l?.skipReceivedCashValidation ? 'checked' : '') + '> Skip Received Cash Validation</label>'
        + '<label><input name="mobileCatalogueEnabled" type="checkbox" ' + (l?.mobileCatalogueEnabled ? 'checked' : '') + '> Mobile Catalogue Enabled</label>'
        + '<label><input name="disabled" type="checkbox" ' + (l?.disabled ? 'checked' : '') + '> Disable Ledger</label>'
        + '</div></div>'
        + '</div><div class="right" style="margin-top:12px"><button type="reset">Reset</button> <button type="button" onclick="rgaState.ledShowForm=false;rgaState.ledEditId=\'\';render()">Cancel</button> <button type="submit" class="primary">Save Ledger</button></div></form></section>';
    }

    const q = rgaState.ledSearch.trim().toLowerCase();
    const combinedRows = [];
    list.forEach(l => {
      const b = rgaLedgerCurrentBalance(l);
      if (rgaState.ledOnlyPrimary && !['Cash in hand','Bank Accounts','Capital Account','Sales Accounts','Purchase Accounts','Direct Expenses','Indirect Expenses','Duties & Taxes','Stock in hand'].includes(l.parentGroup)) return;
      if (rgaState.ledShowObOnly && n(l.openingAmount) === 0 && n(l.pureWeight) === 0) return;
      if (!rgaState.ledShowDisabled && l.disabled) return;
      if (!rgaState.ledShowZero && b.absAmt === 0 && b.absWt === 0 && n(l.openingAmount) === 0) return;
      if (rgaState.ledFilterGroup && l.parentGroup !== rgaState.ledFilterGroup) return;
      if (q && !(l.name.toLowerCase().includes(q) || (l.parentGroup || '').toLowerCase().includes(q) || (l.mobile || '').includes(q) || (l.gst || '').toLowerCase().includes(q))) return;
      combinedRows.push([
        '<b>' + esc(l.name) + '</b>',
        esc(l.printName || l.name),
        '<span class="rco-badge rco-badge-open">' + esc(l.parentGroup) + '</span>',
        esc(l.mobile || '—'),
        rateMoney(l.openingAmount) + ' ' + esc(l.openingSide || 'DR'),
        '<b>' + rateMoney(b.absAmt) + ' ' + b.side + '</b>',
        fmt(b.absWt) + ' g ' + b.wtSide,
        l.disabled ? '<span class="rco-badge rco-badge-cancel">Disabled</span>' : '<span class="rco-badge rco-badge-open">Active</span>',
        '<button type="button" onclick="rgaState.ledViewId=\'' + esc(l.id) + '\';render()">Statement</button> '
        + '<button type="button" onclick="rgaState.ledEditId=\'' + esc(l.id) + '\';rgaState.ledShowForm=true;render()">Edit</button> '
        + '<button type="button" class="rb-delete-btn" onclick="rgaConfirmDel(\'retail-ledger\',\'' + esc(l.id) + '\',\'Ledger\')">Delete</button>'
      ]);
    });

    if (rgaState.ledIncludeParties) {
      (db.customers || []).forEach(c => {
        const grp = c.parentGroup || 'Sundry Debtors';
        const custOpen = typeof accountOpening === 'function' ? accountOpening(c, 'customer') : n(c.openingAmount ?? c.opening);
        const balVal = typeof bal === 'function' ? rbRound(bal(c.id, 'customer')) : custOpen;
        if (!rgaState.ledShowZero && Math.abs(balVal) < 0.005 && custOpen === 0) return;
        if (rgaState.ledFilterGroup && grp !== rgaState.ledFilterGroup) return;
        if (q && !(String(c.name || '').toLowerCase().includes(q) || grp.toLowerCase().includes(q) || String(c.phone || '').includes(q))) return;
        combinedRows.push([
          '<b>' + esc(c.name) + '</b> <small class="muted">(Customer)</small>',
          esc(c.name),
          '<span class="pill">' + esc(grp) + '</span>',
          esc(c.phone || '—'),
          rateMoney(Math.abs(custOpen)) + ' ' + (custOpen >= 0 ? 'DR' : 'CR'),
          '<b>' + rateMoney(Math.abs(balVal)) + ' ' + (balVal >= 0 ? 'DR' : 'CR') + '</b>',
          '—',
          '<span class="rco-badge rco-badge-open">Customer</span>',
          '<button type="button" onclick="rgaState.ledViewId=\'cust:' + esc(c.id) + '\';render()">Statement</button> <button type="button" onclick="go(\'Register\')">Customer</button>'
        ]);
      });
      (db.retailSuppliers || []).forEach(s => {
        const grp = s.parentGroup || 'Sundry Creditors';
        const pur = docs('retail-purchase').filter(p => p.supplierId === s.id).reduce((a, p) => a + n(p.netAmount || p.amount) - n(p.paidAmount), 0);
        const balance = typeof rpSupplierBalance==='function'?rpSupplierBalance(s.id):{amount:n(s.openingAmount)+pur,gold:n(s.openingGold),silver:n(s.openingSilver)};
        const balVal = balance.amount;
        const wtVal = balance.gold + balance.silver;
        if (!rgaState.ledShowZero && Math.abs(balVal) < 0.005 && wtVal === 0) return;
        if (rgaState.ledFilterGroup && grp !== rgaState.ledFilterGroup) return;
        if (q && !(String(s.name || '').toLowerCase().includes(q) || grp.toLowerCase().includes(q) || String(s.phone || '').includes(q))) return;
        combinedRows.push([
          '<b>' + esc(s.name) + '</b> <small class="muted">(Supplier)</small>',
          esc(s.name),
          '<span class="pill">' + esc(grp) + '</span>',
          esc(s.phone || '—'),
          rateMoney(Math.abs(n(s.openingAmount))) + ' ' + (n(s.openingAmount) >= 0 ? 'CR' : 'DR'),
          '<b>' + rateMoney(Math.abs(balVal)) + ' ' + (balVal >= 0 ? 'CR' : 'DR') + '</b>',
          fmt(wtVal) + ' g',
          '<span class="rco-badge rco-badge-open">Supplier</span>',
          '<button type="button" onclick="rgaState.ledViewId=\'sup:' + esc(s.id) + '\';render()">Statement</button> <button type="button" onclick="go(\'Suppliers\')">Supplier</button>'
        ]);
      });
    }

    const seedBtn = !cashBank(list).length ? '<button type="button" onclick="rgaSeedStandardLedgers()" title="Create Cash in Hand, Bank A/c & Expense Ledgers">⚡ Setup Cash/Bank/Expense Ledgers</button>' : '';
    return '<div class="rco-toolbar"><div class="rco-toolbar-left"><h3>Ledger :: Lists (' + combinedRows.length + ')</h3><input class="rco-search" placeholder="Search Ledger, Mobile, GST or Group..." value="' + esc(rgaState.ledSearch) + '" oninput="rgaState.ledSearch=this.value;render()">'
      + '<select onchange="rgaState.ledFilterGroup=this.value;render()">' + window.rgaAccountingGroupOptions(rgaState.ledFilterGroup) + '</select>'
      + '<button type="button" onclick="rgaState.ledSearch=\'\';rgaState.ledFilterGroup=\'\';render()">Reset</button></div>'
      + '<div class="rco-toolbar-right">' + seedBtn + '<button type="button" onclick="rgaExportLedgers()">Export CSV</button><button type="button" onclick="window.print()">Print</button><button type="button" class="primary" onclick="rgaState.ledEditId=\'\';rgaState.ledShowForm=true;render()">＋ Create</button></div></div>'
      + '<div class="rco-check-row" style="margin-bottom:10px">'
      + '<label><input type="checkbox" ' + (rgaState.ledOnlyPrimary ? 'checked' : '') + ' onchange="rgaState.ledOnlyPrimary=this.checked;render()"> Only Primary</label>'
      + '<label><input type="checkbox" ' + (rgaState.ledShowZero ? 'checked' : '') + ' onchange="rgaState.ledShowZero=this.checked;render()"> Inc. 0 Balance</label>'
      + '<label><input type="checkbox" ' + (rgaState.ledShowDisabled ? 'checked' : '') + ' onchange="rgaState.ledShowDisabled=this.checked;render()"> Show Disabled</label>'
      + '<label><input type="checkbox" ' + (rgaState.ledShowObOnly ? 'checked' : '') + ' onchange="rgaState.ledShowObOnly=this.checked;render()"> Show OB</label>'
      + '<label><input type="checkbox" ' + (rgaState.ledIncludeParties ? 'checked' : '') + ' onchange="rgaState.ledIncludeParties=this.checked;render()"> Include Customers &amp; Suppliers</label>'
      + '</div>'
      + (combinedRows.length ? table(['Ledger Name','Print Name','Parent Group','Mobile','Opening Balance','Current Balance','Pure Weight','Status','Actions'], combinedRows) : '<p class="empty">No matching ledgers. Click <b>＋ Create</b> or <b>⚡ Setup Cash/Bank/Expense Ledgers</b> to add ledgers.</p>');
  }

  // ======================== 4. OPENING BALANCE (INLINE BULK GRID) ========================
  window.rgaSaveSingleOB = function(btn) {
    const tr = btn.closest('tr[data-ob-row]');
    if (!tr) return;
    rgaApplyOBRow(tr);
    save();
    render();
    say('Opening balance saved.');
  };
  window.rgaSaveAllOpeningBalances = function() {
    const trs = [...document.querySelectorAll('tr[data-ob-row]')];
    if (!trs.length) return say('No rows to update.');
    trs.forEach(rgaApplyOBRow);
    save();
    render();
    say('Saved opening balances for ' + trs.length + ' account(s).');
  };
  function rgaApplyOBRow(tr) {
    const kind = tr.dataset.obKind, id = tr.dataset.obId;
    const amt = Math.max(0, n(tr.querySelector('[data-ob-amt]')?.value));
    const side = tr.querySelector('[data-ob-side]')?.value || 'DR';
    const wt = Math.max(0, n(tr.querySelector('[data-ob-wt]')?.value));
    const wtSide = tr.querySelector('[data-ob-wtside]')?.value || 'DR';
    const adv = !!tr.querySelector('[data-ob-adv]')?.checked;
    const effDate = tr.querySelector('[data-ob-date]')?.value || '';
    const orn = tr.querySelector('[data-ob-orn]')?.value || 'None';
    if (kind === 'ledger') {
      const l = retailLedgers().find(x => x.id === id);
      if (l) saveDoc('retail-ledger', Object.assign({}, l, { openingAmount: amt, openingSide: side, pureWeight: wt, pureSide: wtSide, openingIsAdvance: adv, openingEffectiveDate: effDate, ornamentsType: orn }));
    } else if (kind === 'customer') {
      const c = (db.customers || []).find(x => x.id === id);
      if (c) { const obVal = side === 'CR' ? -amt : amt; c.openingAmount = obVal; c.opening = obVal; c.openingSide = side; if (wt > 0 || n(c.openingGold)) { c.openingGold = wt; c.openingGoldSide = wtSide; } c.openingEffectiveDate = effDate; c.updatedAt = new Date().toISOString(); }
    } else if (kind === 'shop-opening') {
      // Same record as Stock & Tagging / Accounts -> Opening Cash & Bank Direct Entries (retail-shop-opening)
      const r = (db.retailDocuments || []).find(x => x && (x.kind || x.type) === 'retail-shop-opening' && String(x.id) === String(id));
      if (r && amt > 0) { r.amount = amt; if (effDate) r.when = effDate; r.updatedAt = new Date().toISOString(); }
    } else if (kind === 'supplier') {
      const s = (db.retailSuppliers || []).find(x => x.id === id);
      if (s) { s.openingAmount = side === 'DR' ? -amt : amt; s.openingGold = wtSide === 'DR' ? -wt : wt; s.openingEffectiveDate = effDate; s.updatedAt = new Date().toISOString(); }
    }
  }
  window.rgaExportOpeningBalances = function() {
    const lines = [['Account Type','Ledger Name','Parent Group','Ornaments Type','OB Amount','Amt Cr/Dr','OB Weight g','Wt Cr/Dr','Is Advance','Effective Date']];
    retailLedgers().forEach(l => lines.push(['Ledger', l.name, l.parentGroup, l.ornamentsType || 'None', n(l.openingAmount).toFixed(2), l.openingSide || 'DR', n(l.pureWeight).toFixed(3), l.pureSide || 'DR', l.openingIsAdvance ? 'Yes' : 'No', l.openingEffectiveDate || '']));
    (db.customers || []).forEach(c => { const ob = n(c.openingAmount ?? c.opening); lines.push(['Customer', c.name, c.parentGroup || 'Sundry Debtors', 'GOLD', Math.abs(ob).toFixed(2), ob < 0 ? 'CR' : 'DR', '0.000', 'DR', ob < 0 ? 'Yes' : 'No', c.openingEffectiveDate || '']); });
    (db.retailSuppliers || []).forEach(s => lines.push(['Supplier', s.name, s.parentGroup || 'Sundry Creditors', 'GOLD', Math.abs(n(s.openingAmount)).toFixed(2), n(s.openingAmount) < 0 ? 'DR' : 'CR', Math.abs(n(s.openingGold)).toFixed(3), n(s.openingGold) < 0 ? 'DR' : 'CR', 'No', s.openingEffectiveDate || '']));
    csvDownload('opening-balances.csv', lines);
  };

  function openingBalancesView() {
    const q = (rgaState.obSearch || '').trim().toLowerCase();
    const grpFilter = rgaState.obFilterGroup || '';
    const scope = rgaState.obScope || 'All';
    const items = [];
    if (scope === 'All' || scope === 'General Ledgers') {
      retailLedgers().forEach(l => items.push({ kind: 'ledger', id: l.id, name: l.name, mobile: l.mobile || '', group: l.parentGroup, orn: l.ornamentsType || 'None', amt: Math.abs(n(l.openingAmount)), side: l.openingSide || 'DR', wt: Math.abs(n(l.pureWeight)), wtSide: l.pureSide || 'DR', adv: !!l.openingIsAdvance, date: l.openingEffectiveDate || '' }));
      // Shop Opening cash / bank (same records as Opening Cash & Bank Direct Entries) so totals match
      docs('retail-shop-opening').filter(r => r && ['Cash in hand','Bank'].includes(r.category)).forEach(r => items.push({ kind: 'shop-opening', id: r.id, name: (r.description || r.category) + ' (Shop Opening)', mobile: '', group: r.category === 'Bank' ? bankGroup : cashGroup, orn: 'None', amt: Math.abs(n(r.amount)), side: 'DR', wt: 0, wtSide: 'DR', adv: false, date: r.when || '' }));
    }
    if (scope === 'All' || scope === 'Customers') {
      (db.customers || []).forEach(c => { const ob = n(c.openingAmount ?? c.opening); items.push({ kind: 'customer', id: c.id, name: c.name, mobile: c.phone || '', group: c.parentGroup || 'Sundry Debtors', orn: 'GOLD', amt: Math.abs(ob), side: ob < 0 ? 'CR' : 'DR', wt: Math.abs(n(c.openingGold)), wtSide: String(c.openingGoldSide || 'DR').toUpperCase() === 'CR' ? 'CR' : 'DR', adv: ob < 0, date: c.openingEffectiveDate || '' }); });
    }
    if (scope === 'All' || scope === 'Suppliers') {
      (db.retailSuppliers || []).forEach(s => items.push({ kind: 'supplier', id: s.id, name: s.name, mobile: s.phone || '', group: s.parentGroup || 'Sundry Creditors', orn: 'GOLD', amt: Math.abs(n(s.openingAmount)), side: n(s.openingAmount) < 0 ? 'DR' : 'CR', wt: Math.abs(n(s.openingGold)), wtSide: n(s.openingGold) < 0 ? 'DR' : 'CR', adv: false, date: s.openingEffectiveDate || '' }));
    }
    const filtered = items.filter(it => {
      if (grpFilter && it.group !== grpFilter) return false;
      if (q && !(it.name.toLowerCase().includes(q) || it.group.toLowerCase().includes(q) || it.mobile.includes(q))) return false;
      return true;
    });

    const totDr = filtered.filter(i => i.side === 'DR').reduce((s, i) => s + i.amt, 0);
    const totCr = filtered.filter(i => i.side === 'CR').reduce((s, i) => s + i.amt, 0);

    const rowsHtml = filtered.map(it => '<tr data-ob-row data-ob-kind="' + esc(it.kind) + '" data-ob-id="' + esc(it.id) + '">'
      + '<td><b>' + esc(it.name) + '</b>' + (it.mobile ? ' <small class="muted">· ' + esc(it.mobile) + '</small>' : '') + '</td>'
      + '<td><span class="pill">' + esc(it.group) + '</span></td>'
      + '<td><select data-ob-orn class="rga-ob-select" style="width:92px!important" ' + (it.kind !== 'ledger' ? 'disabled' : '') + '>' + opts(['None','GOLD','SILVER','DIAMOND'], it.orn) + '</select></td>'
      + '<td><input type="number" step=".01" min="0" data-ob-amt class="rga-ob-input" value="' + (it.amt || 0) + '"></td>'
      + '<td><select data-ob-side class="rga-ob-select" ' + (it.kind === 'shop-opening' ? 'disabled' : '') + '>' + opts(['DR','CR'], it.side) + '</select></td>'
      + '<td><input type="number" step=".001" min="0" data-ob-wt class="rga-ob-input" value="' + (it.wt || 0) + '" ' + (it.kind === 'shop-opening' ? 'disabled' : '') + '></td>'
      + '<td><select data-ob-wtside class="rga-ob-select" ' + (it.kind === 'shop-opening' ? 'disabled' : '') + '>' + opts(['DR','CR'], it.wtSide) + '</select></td>'
      + '<td style="text-align:center"><input type="checkbox" data-ob-adv ' + (it.adv ? 'checked' : '') + '></td>'
      + '<td><input type="date" data-ob-date class="rga-ob-input" style="width:136px!important" value="' + esc(it.date) + '"></td>'
      + '<td><button type="button" onclick="rgaSaveSingleOB(this)">Save</button>' + (it.kind === 'ledger' ? ' <button type="button" onclick="rgaEditOpeningLedger(\'' + esc(it.id) + '\')">Edit</button>' : '') + '</td>'
      + '</tr>').join('');

    return '<div class="rco-toolbar"><div class="rco-toolbar-left"><h3>Ledger :: Opening Balance</h3>'
      + '<input class="rco-search" placeholder="Search by Ledger Name or Mobile..." value="' + esc(rgaState.obSearch) + '" oninput="rgaState.obSearch=this.value;render()">'
      + '<select onchange="rgaState.obFilterGroup=this.value;render()">' + window.rgaAccountingGroupOptions(rgaState.obFilterGroup) + '</select>'
      + '<select onchange="rgaState.obScope=this.value;render()">' + opts(['All','General Ledgers','Customers','Suppliers'], rgaState.obScope) + '</select>'
      + '<button type="button" onclick="rgaState.obSearch=\'\';rgaState.obFilterGroup=\'\';rgaState.obScope=\'All\';render()">Reset</button></div>'
      + '<div class="rco-toolbar-right"><button type="button" onclick="rgaExportOpeningBalances()">Export CSV</button><button type="button" onclick="rgaState.mainTab=\'Ledger\';rgaState.ledEditId=\'\';rgaState.ledShowForm=true;render()">＋ Create Ledger</button><button type="button" class="primary" onclick="rgaSaveAllOpeningBalances()">💾 Save All</button></div></div>'
      + '<div class="rga-kpis"><div class="rga-kpi"><small>Accounts Shown</small><b>' + filtered.length + '</b></div><div class="rga-kpi"><small>Total OB Debit</small><b>' + rateMoney(totDr) + '</b></div><div class="rga-kpi"><small>Total OB Credit</small><b>' + rateMoney(totCr) + '</b></div><div class="rga-kpi"><small>OB Difference</small><b>' + rateMoney(Math.abs(totDr - totCr)) + '</b></div></div>'
      + (filtered.length
        ? '<div class="table"><table><thead><tr><th>Ledger Name</th><th>Parent Group</th><th>Ornaments Type</th><th>OB Amount ₹</th><th>OB Amt Cr/Dr</th><th>OB Weight g</th><th>OB Wt Cr/Dr</th><th>Is Advance</th><th>Effective Date</th><th>Actions</th></tr></thead><tbody>' + rowsHtml + '</tbody></table></div>'
        : '<p class="empty">No ledgers match. Click <b>＋ Create Ledger</b> to add a ledger.</p>')
      + (window.rcOpeningView ? '<details class="rco-section-card" style="margin-top:14px"><summary style="font-weight:750;cursor:pointer">Opening Cash &amp; Bank Direct Entries</summary>' + rcOpeningView('accounts') + '</details>' : '');
  }
  window.rgaEditOpeningLedger = id => {
    if (typeof rbCanLeave === 'function' && !rbCanLeave()) return;
    rgaState.mainTab = 'Ledger'; rgaState.ledShowForm = true; rgaState.ledEditId = id; render();
  };

  // ======================== 5. VOUCHERS: EXPENSES, JOURNAL, CONTRA & BILL ENTRY ========================
  function postingOptions(rows, value) {
    return '<option value="">Select ledger</option>' + rows.map(l => '<option value="' + esc(l.id) + '" ' + (l.id === value ? 'selected' : '') + '>' + esc(l.name) + ' · ' + esc(l.parentGroup) + '</option>').join('');
  }
  function postingField(label, content) {
    return '<label class="rco-field"><span>' + label + '</span>' + content + '</label>';
  }
  function postingInput(label, name, value, type = 'text', attrs = '') {
    return postingField(label, '<input name="' + name + '" type="' + type + '" value="' + esc(value ?? '') + '" ' + attrs + '>');
  }
  function postingLedger(label, name, rows, value) {
    return postingField(label, '<select name="' + name + '" required>' + postingOptions(rows, value) + '</select>');
  }
  function journalRow(row = {}) {
    const active = retailLedgers().filter(l => !l.disabled || l.id === row.ledgerId);
    return '<div class="rco-grid" data-journal-row oninput="rgaRecalcJournalTotals()">'
      + postingLedger('Ledger *', 'ledgerId', active, row.ledgerId)
      + postingInput('Debit', 'debit', row.debit, 'number', 'min="0" step=".001"')
      + postingInput('Credit', 'credit', row.credit, 'number', 'min="0" step=".001"')
      + postingInput('Remarks', 'lineRemarks', row.remarks)
      + postingField('Is advance', '<input type="checkbox" name="lineAdvance" ' + (row.advance ? 'checked' : '') + '>')
      + '<button type="button" class="rb-delete-btn" onclick="if(document.querySelectorAll(\'[data-journal-row]\').length>2){this.closest(\'[data-journal-row]\').remove();rgaRecalcJournalTotals();}">Remove</button></div>';
  }
  window.rgaAddJournalRow = button => { button.previousElementSibling.insertAdjacentHTML('beforeend', journalRow()); rgaRecalcJournalTotals(); };
  window.rgaRecalcJournalTotals = () => {
    const rows = [...document.querySelectorAll('[data-journal-row]')];
    const dr = rows.reduce((s, r) => s + n(r.querySelector('[name="debit"]')?.value), 0);
    const cr = rows.reduce((s, r) => s + n(r.querySelector('[name="credit"]')?.value), 0);
    const el = document.getElementById('rgaJournalLiveTotals');
    if (el) el.innerHTML = 'Total Debit: <b>' + fmt(dr) + '</b> · Total Credit: <b>' + fmt(cr) + '</b> · Difference: <b style="color:' + (Math.abs(dr - cr) < 0.001 ? '#15803d' : '#b91c1c') + '">' + fmt(Math.abs(dr - cr)) + '</b>';
  };

  function expenseLedgers(rows) {
    const groups = new Set(window.rgaAllAccountingGroups().flat.filter(group => group.type === 'EXPENSE').map(group => group.name));
    return rows.filter(ledger => groups.has(ledger.parentGroup));
  }
  function expenseRow(row = {}, ledgers = expenseLedgers(retailLedgers().filter(ledger => !ledger.disabled))) {
    const expTypes = docs('retail-master-item').filter(m => m.masterCat === 'Expense Types').map(m => m.name);
    return '<div class="rco-grid" data-expense-row>'
      + postingLedger('Expense ledger *', 'expenseLedger', ledgers, row.ledgerId)
      + postingField('Expense type *', '<input name="expenseDetail" list="rgaExpTypesDl" value="' + esc(row.detail ?? '') + '" required placeholder="e.g. Electricity, Tea, Courier"><datalist id="rgaExpTypesDl">' + expTypes.map(t => '<option value="' + esc(t) + '">').join('') + '</datalist>')
      + postingInput('Amount · ₹ *', 'expenseAmount', row.amount, 'number', 'min=".01" step=".01" required')
      + postingInput('Expense date *', 'expenseDate', row.date || rbNow().slice(0, 10), 'date', 'required')
      + '<button type="button" class="rb-delete-btn" onclick="rgaRemoveExpenseRow(this)">Remove</button></div>';
  }
  window.rgaAddExpenseRow = button => button.previousElementSibling.insertAdjacentHTML('beforeend', expenseRow());
  window.rgaRemoveExpenseRow = button => {
    const row = button.closest('[data-expense-row]');
    if (row.parentElement.children.length > 1) row.remove();
  };

  window.rgaEditPosting = id => {
    if (typeof rbCanLeave === 'function' && !rbCanLeave()) return;
    rgaState.postingEditId = id;
    rgaState.postingShowForm = !!id;
    render();
  };
  window.rgaDeletePosting = async id => {
    const row = docs(postingKind).find(r => r.id === id);
    if (!row) return;
    if (!(await glModalConfirm('Delete ' + row.voucherType + ' ' + (row.billNumber || row.number || '') + '?'))) return;
    const prevRow = JSON.parse(JSON.stringify(row));
    delDoc(postingKind, id);
    window.glPushRecordChange?.({
      module: row.voucherType || 'Accounts Voucher',
      action: 'Deleted',
      docNo: row.billNumber || row.number || id.slice(0, 8),
      partyName: row.description || row.detail || '',
      partyLabel: 'Notes',
      newAmt: row.measure === 'Amount' ? n(row.total || row.amount) : null,
      newWt: row.measure !== 'Amount' ? n(row.total) : null,
      route: 'Accounts',
      undo: { collection: 'retailDocuments', id, actionType: 'restore', prevRecord: prevRow }
    });
    if (rgaState.postingEditId === id) { rgaState.postingEditId = ''; rgaState.postingShowForm = false; }
    render();
    say(row.voucherType + ' deleted.');
  };
  window.rgaPrintPosting = id => {
    const row = docs(postingKind).find(r => r.id === id);
    if (!row) return;
    const ledMap = new Map(retailLedgers().map(l => [l.id, l.name]));
    const lines = (row.lines || []).map(l => [
      ledMap.get(l.ledgerId) || 'Ledger',
      l.remarks || row.description || row.detail || '—',
      row.measure === 'Amount' ? rateMoney(l.debit) : fmt(l.debit) + ' g',
      row.measure === 'Amount' ? rateMoney(l.credit) : fmt(l.credit) + ' g'
    ]);
    pdfPrintModel({
      kind: 'ledger', retail: true, title: (row.voucherType || 'ACCOUNTING VOUCHER').toUpperCase(),
      entityLabel: 'Voucher No', entityName: row.billNumber || row.number,
      entityDetails: [row.direction, row.paymentMode, row.attendedBy ? 'Attended: ' + row.attendedBy : '', row.billStatus ? 'Status: ' + row.billStatus : ''].filter(Boolean).join(' · '),
      reference: row.number, date: row.date,
      heads: ['Ledger Account','Narration / Detail','Debit','Credit'],
      rows: lines,
      totals: [['Total', row.measure === 'Amount' ? rateMoney(row.total) : fmt(row.total) + ' g', true]]
    }, 'retail', 'classic');
  };
  window.rgaExportPostings = tab => {
    const ledMap = new Map(retailLedgers().map(l => [l.id, l.name]));
    const rows = docs(postingKind).filter(r => r.voucherType === tab);
    const csv = [['Date','Voucher No','Type / Mode','Primary Ledger','Counter Ledger','Amount / Weight','Reference / Description']];
    rows.forEach(r => csv.push([r.date, r.billNumber || r.number, r.direction || r.paymentMode || r.measure || '', ledMap.get(r.destination) || '', ledMap.get(r.source) || '', r.total, r.description || (r.expenseItems || []).map(x => x.detail).join('; ')]));
    csvDownload(tab.toLowerCase().replace(/\s+/g, '-') + '.csv', csv);
  };

  function postingView(tab) {
    const allRows = docs(postingKind).filter(row => row.voucherType === tab).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
    const ledgers = retailLedgers();
    const ledMap = new Map(ledgers.map(l => [l.id, l.name]));
    const active = ledgers.filter(l => !l.disabled);
    const cash = cashBank(active);
    const expenses = expenseLedgers(active);
    const needSeedBanner = (!cash.length || (tab === 'Expenses' && !expenses.length))
      ? '<div class="rco-section-card" style="margin-bottom:10px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap"><span><b>Quick Setup:</b> Standard Cash, Bank &amp; Expense ledgers help you record vouchers immediately.</span><button type="button" class="primary" onclick="rgaSeedStandardLedgers()">⚡ Create Standard Cash, Bank &amp; Expense Ledgers</button></div>'
      : '';

    if (rgaState.postingShowForm || rgaState.postingEditId) {
      const entry = allRows.find(row => row.id === rgaState.postingEditId) || {};
      const activeForEdit = ledgers.filter(l => !l.disabled || entry.lines?.some(row => row.ledgerId === l.id));
      const cashEdit = cashBank(activeForEdit);
      const expEdit = expenseLedgers(activeForEdit);
      const number = postingInput('Entry number', 'number', entry.number, 'text', 'maxlength="50" placeholder="Automatic"');
      let fields = '';
      if (tab === 'Journal Entry') {
        fields = postingField('Measure', '<select name="measure">' + opts(['Amount','Gold weight','Silver weight'], entry.measure || 'Amount') + '</select>')
          + '<div style="grid-column:1/-1" data-journal-lines>' + (entry.lines || [{}, {}]).map(journalRow).join('') + '</div>'
          + '<div style="grid-column:1/-1;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px"><button type="button" onclick="rgaAddJournalRow(this)">＋ Add ledger row</button><span id="rgaJournalLiveTotals" class="muted">Enter matching Debit &amp; Credit rows</span></div>';
      } else if (tab === 'Expenses') {
        const expenseItems = entry.expenseItems || (entry.id ? [{ ledgerId: entry.destination, detail: entry.detail, amount: entry.amount, date: entry.date }] : [{}]);
        fields = '<div style="grid-column:1/-1" data-expense-lines>' + expenseItems.map(row => expenseRow(row, expEdit)).join('') + '</div>'
          + '<div style="grid-column:1/-1"><button type="button" onclick="rgaAddExpenseRow(this)">＋ Add expense line</button></div>'
          + postingLedger('Paid from (Cash / Bank) *', 'source', cashEdit, entry.source)
          + postingField('Payment mode', '<select name="paymentMode">' + opts(['Cash','Bank transfer','Cheque','UPI','Card'], entry.paymentMode || 'Cash') + '</select>');
      } else {
        const types = tab === 'Contra Entry' ? transferTypes : tab === 'Bill Entry' ? billEntryTypes : ['Expense'];
        fields = postingField('Transaction type', '<select name="direction">' + opts(types, billEntryDirection(entry.direction) || types[0]) + '</select>')
          + postingLedger(tab === 'Contra Entry' ? 'Withdraw from (Cr) *' : 'Cash / bank ledger *', 'source', cashEdit, entry.source)
          + postingLedger(tab === 'Contra Entry' ? 'Deposit to (Dr) *' : 'Billing ledger *', 'destination', tab === 'Contra Entry' ? cashEdit : activeForEdit, entry.destination)
          + postingInput('Amount · ₹ *', 'amount', entry.amount, 'number', 'min=".01" step=".01" required');
        if (tab === 'Bill Entry') {
          fields += postingInput('Due date', 'dueDate', entry.dueDate, 'date')
            + postingInput('Attended by', 'attendedBy', entry.attendedBy)
            + postingInput('Bill number', 'billNumber', entry.billNumber, 'text', 'maxlength="60"')
            + postingField('Bill status', '<select name="billStatus">' + opts(billEntryStatuses, entry.billStatus, 'Select status') + '</select>')
            + postingInput('Weight · g', 'billWeight', entry.billWeight, 'number', 'min="0" step=".001"')
            + postingField('Payment mode', '<select name="paymentMode">' + opts(['Cash','Bank transfer','Cheque','UPI','Card'], entry.paymentMode || 'Cash') + '</select>');
        }
      }
      return needSeedBanner + '<section class="rco-section-card"><div class="rco-toolbar"><h3>' + esc(tab) + ' :: ' + (entry.id ? 'Edit (' + esc(entry.number) + ')' : 'Create') + '</h3>'
        + '<div class="rco-toolbar-right"><button type="button" onclick="rgaState.postingShowForm=false;rgaState.postingEditId=\'\';render()">← Back to Lists</button></div></div>'
        + '<form onsubmit="rgaSavePosting(event)" data-entry-type="' + esc(tab) + '"><div class="rco-grid">'
        + number + postingInput('Date *', 'date', entry.date || rbNow().slice(0, 10), 'date', 'required') + postingInput('Reference / description', 'description', entry.description) + fields
        + '</div><div class="right" style="margin-top:12px"><button type="button" onclick="rgaState.postingShowForm=false;rgaState.postingEditId=\'\';render()">Cancel</button> <button type="submit" class="primary">Save ' + esc(tab) + '</button></div></form></section>';
    }

    // LIST VIEW
    const q = (rgaState.postingSearch || '').trim().toLowerCase();
    const from = rgaState.postingFrom || '', to = rgaState.postingTo || '', subFilter = rgaState.postingFilter || '';
    const rows = allRows.filter(r => {
      if (from && r.date < from) return false;
      if (to && r.date > to) return false;
      if (subFilter) {
        if (tab === 'Journal Entry' && r.measure !== subFilter) return false;
        if (tab === 'Contra Entry' && r.direction !== subFilter) return false;
        if (tab === 'Bill Entry' && billEntryDirection(r.direction) !== subFilter && r.billStatus !== subFilter) return false;
        if (tab === 'Expenses' && r.paymentMode !== subFilter) return false;
      }
      if (q) {
        const hay = [r.number, r.billNumber, r.description, r.detail, r.attendedBy, ledMap.get(r.source), ledMap.get(r.destination), ...(r.expenseItems || []).map(x => x.detail + ' ' + (ledMap.get(x.ledgerId) || '')), ...(r.lines || []).map(x => (ledMap.get(x.ledgerId) || '') + ' ' + (x.remarks || ''))].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const totalAmt = rows.filter(r => (r.measure || 'Amount') === 'Amount').reduce((s, r) => s + n(r.total), 0);
    const filterOpts = tab === 'Journal Entry' ? ['Amount','Gold weight','Silver weight']
      : tab === 'Contra Entry' ? transferTypes
      : tab === 'Bill Entry' ? [...billEntryTypes, ...billEntryStatuses]
      : ['Cash','Bank transfer','Cheque','UPI','Card'];

    const actionBtns = row => '<button type="button" data-id="' + esc(row.id) + '" onclick="rgaEditPosting(this.dataset.id)">Edit</button> '
      + '<button type="button" onclick="rgaPrintPosting(\'' + esc(row.id) + '\')">Print</button> '
      + '<button type="button" class="rb-delete-btn" onclick="rgaDeletePosting(\'' + esc(row.id) + '\')">Delete</button>';

    let listTable = '<p class="empty">No ' + esc(tab.toLowerCase()) + ' records match. Click <b>＋ Create</b> to add one.</p>';
    if (rows.length) {
      if (tab === 'Expenses') {
        listTable = table(['Expense Date','Voucher No.','Expense Type(s)','Expense Ledger','Paid From','Mode','Amount ₹','Description','Actions'], rows.map(r => {
          const items = r.expenseItems || [];
          const types = items.length ? items.map(x => x.detail).join(', ') : (r.detail || '—');
          const expLeds = items.length ? [...new Set(items.map(x => ledMap.get(x.ledgerId) || '—'))].join(', ') : (ledMap.get(r.destination) || '—');
          return [esc(r.date), '<b>' + esc(r.number) + '</b>', esc(types), esc(expLeds), esc(ledMap.get(r.source) || '—'), esc(r.paymentMode || 'Cash'), '<b>' + rateMoney(r.total) + '</b>', esc(r.description || '—'), actionBtns(r)];
        }));
      } else if (tab === 'Journal Entry') {
        listTable = table(['Date','Entry No.','Measure','Particulars (Dr / Cr)','Total Debit','Total Credit','Description','Actions'], rows.map(r => {
          const parts = (r.lines || []).map(l => (ledMap.get(l.ledgerId) || 'Ledger') + (n(l.debit) > 0 ? ' (Dr)' : ' (Cr)')).join(' · ');
          const valTxt = r.measure === 'Amount' ? rateMoney(r.total) : fmt(r.total) + ' g';
          return [esc(r.date), '<b>' + esc(r.number) + '</b>', esc(r.measure || 'Amount'), esc(parts), '<b>' + valTxt + '</b>', '<b>' + valTxt + '</b>', esc(r.description || '—'), actionBtns(r)];
        }));
      } else if (tab === 'Contra Entry') {
        listTable = table(['Date','Entry No.','Transfer Type','Withdraw From (Cr)','Deposit To (Dr)','Amount ₹','Reference','Actions'], rows.map(r => [
          esc(r.date), '<b>' + esc(r.number) + '</b>', esc(r.direction || 'Transfer'), esc(ledMap.get(r.source) || '—'), esc(ledMap.get(r.destination) || '—'), '<b>' + rateMoney(r.total) + '</b>', esc(r.description || '—'), actionBtns(r)
        ]));
      } else {
        listTable = table(['Bill No.','Date','Billing Ledger','Type','Debit ₹','Credit ₹','Weight g','Attended By','Due Date','Status','Actions'], rows.map(row => {
          const billing = (row.lines || []).find(line => line.ledgerId === row.destination) || {};
          return ['<b>' + esc(row.billNumber || row.number) + '</b>', esc(row.date), esc(ledMap.get(row.destination) || '—'), esc(billEntryDirection(row.direction)),
            rateMoney(n(billing.debit)), rateMoney(n(billing.credit)), row.billWeight ? fmt(row.billWeight) + ' g' : '—',
            esc(row.attendedBy || '—'), esc(row.dueDate || '—'), esc(row.billStatus || '—'), actionBtns(row)];
        }));
      }
    }

    return needSeedBanner
      + '<div class="rco-toolbar"><div class="rco-toolbar-left"><h3>' + esc(tab === 'Expenses' ? 'Expense' : tab) + ' :: Lists (' + rows.length + ')</h3>'
      + '<input class="rco-search" placeholder="Search voucher, ledger, remarks..." value="' + esc(rgaState.postingSearch) + '" onchange="rgaState.postingSearch=this.value;render()">'
      + '<input type="date" value="' + esc(from) + '" onchange="rgaState.postingFrom=this.value;render()" title="From date">'
      + '<input type="date" value="' + esc(to) + '" onchange="rgaState.postingTo=this.value;render()" title="To date">'
      + '<select onchange="rgaState.postingFilter=this.value;render()">' + opts(filterOpts, subFilter, 'All Types') + '</select>'
      + '<button type="button" onclick="rgaState.postingSearch=rgaState.postingFrom=rgaState.postingTo=rgaState.postingFilter=\'\';render()">Reset</button></div>'
      + '<div class="rco-toolbar-right"><button type="button" onclick="rgaExportPostings(\'' + esc(tab) + '\')">Export CSV</button><button type="button" onclick="window.print()">Print</button><button type="button" class="primary" onclick="rgaState.postingEditId=\'\';rgaState.postingShowForm=true;render()">＋ Create</button></div></div>'
      + '<div class="rga-kpis"><div class="rga-kpi"><small>Entries</small><b>' + rows.length + '</b></div><div class="rga-kpi"><small>Total Value</small><b>' + rateMoney(totalAmt) + '</b></div></div>'
      + listTable;
  }

  window.rgaSavePosting = function(event) {
    event.preventDefault();
    if (!session || !goldleafContext?.has_access || workspaceMode !== 'retail') return;
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const voucherType = form.dataset.entryType;
    if (!postingTabs.includes(voucherType)) return;
    const v = Object.fromEntries(new FormData(form)), measure = voucherType === 'Journal Entry' ? v.measure : 'Amount';
    if (!['Amount','Gold weight','Silver weight'].includes(measure)) return;
    const scale = measure === 'Amount' ? 100 : 1000;
    const unit = x => Math.round(n(x) * scale);
    const ledgers = retailLedgers(), byId = id => ledgers.find(l => l.id === id);
    let lines = [], expenseItems;
    if (voucherType === 'Journal Entry') {
      lines = [...form.querySelectorAll('[data-journal-row]')].map(row => {
        const field = name => row.querySelector('[name="' + name + '"]');
        return { ledgerId: field('ledgerId').value, debit: unit(field('debit').value), credit: unit(field('credit').value), remarks: field('lineRemarks').value.trim(), advance: field('lineAdvance').checked };
      });
    } else if (voucherType === 'Expenses') {
      const source = byId(v.source);
      if (!source || !cashBank([source]).length) return say('Choose a cash or bank payment ledger.');
      const allowed = new Set(expenseLedgers(ledgers).map(ledger => ledger.id));
      expenseItems = [...form.querySelectorAll('[data-expense-row]')].map(row => {
        const field = name => row.querySelector('[name="' + name + '"]').value;
        return { ledgerId: field('expenseLedger'), detail: field('expenseDetail').trim(), amount: unit(field('expenseAmount')) / scale, date: field('expenseDate') };
      });
      if (!expenseItems.length || expenseItems.some(row => !allowed.has(row.ledgerId) || row.amount <= 0 || !row.date || !row.detail)) return say('Complete the ledger, type, date and amount on every expense row.');
      lines = expenseItems.flatMap(row => [
        { ledgerId: row.ledgerId, debit: unit(row.amount), credit: 0, date: row.date, remarks: row.detail },
        { ledgerId: source.id, debit: 0, credit: unit(row.amount), date: row.date, remarks: row.detail }
      ]);
    } else {
      const source = byId(v.source), destination = byId(v.destination);
      const amount = unit(v.amount);
      if (!source || !destination || source.id === destination.id || amount <= 0) return say('Select two different ledgers and enter a positive amount.');
      if (!cashBank([source]).length) return say('Select a cash or bank ledger.');
      if (voucherType === 'Contra Entry') {
        const sides = [[bankGroup,bankGroup],[cashGroup,cashGroup],[cashGroup,bankGroup],[bankGroup,cashGroup]][transferTypes.indexOf(v.direction)];
        if (!sides || source.parentGroup !== sides[0] || destination.parentGroup !== sides[1]) return say('Choose cash and bank ledgers that match the transfer type.');
      }
      const billDirection = billEntryDirection(v.direction);
      if (voucherType === 'Bill Entry' && (!billEntryTypes.includes(billDirection) || n(v.billWeight) < 0 || v.billStatus && !billEntryStatuses.includes(v.billStatus))) return say('Check transaction type, bill status and weight.');
      const receipt = voucherType === 'Bill Entry' && ['Credit','Advance'].includes(billDirection);
      lines = [{ ledgerId: receipt ? source.id : destination.id, debit: amount, credit: 0 }, { ledgerId: receipt ? destination.id : source.id, debit: 0, credit: amount, advance: voucherType === 'Bill Entry' && billDirection === 'Advance' }];
    }
    const debit = lines.reduce((sum, row) => sum + row.debit, 0), credit = lines.reduce((sum, row) => sum + row.credit, 0);
    if (lines.length < 2 || debit <= 0 || debit !== credit || lines.some(row => !byId(row.ledgerId) || row.debit < 0 || row.credit < 0 || !!row.debit === !!row.credit)) return say('Each row needs one side. Total debits and credits must match.');
    const old = docs(postingKind).find(row => row.id === rgaState.postingEditId && row.voucherType === voucherType);
    if (lines.some(row => byId(row.ledgerId).disabled && !old?.lines?.some(line => line.ledgerId === row.ledgerId))) return say('Choose active ledgers.');
    const now = new Date().toISOString(), id = old?.id || crypto.randomUUID();
    const number = v.number.trim() || 'AC-' + id.slice(0, 8).toUpperCase();
    if (docs(postingKind).some(row => row.id !== id && row.number.toLowerCase() === number.toLowerCase())) return say('That entry number already exists.');
    const saved = {
      id, kind: postingKind, accountType: 'customer', voucherType, measure, total: debit / scale, date: v.date, number,
      source: v.source, destination: v.destination, amount: voucherType === 'Expenses' ? (debit / scale) : n(v.amount), direction: voucherType === 'Bill Entry' ? billEntryDirection(v.direction) : v.direction, description: v.description.trim(), detail: v.detail,
      dueDate: v.dueDate, attendedBy: v.attendedBy, paymentMode: v.paymentMode, expenseItems,
      billNumber: v.billNumber?.trim() || '', billStatus: v.billStatus || '', billWeight: n(v.billWeight),
      lines: lines.map(row => ({ ...row, debit: row.debit / scale, credit: row.credit / scale })), createdAt: old?.createdAt || now, updatedAt: now
    };
    const prevPost = old ? JSON.parse(JSON.stringify(old)) : null;
    if (old) db.retailDocuments[db.retailDocuments.indexOf(old)] = saved;
    else db.retailDocuments.push(saved);
    window.glPushRecordChange?.({
      module: voucherType,
      action: prevPost ? 'Edited' : 'Created',
      docNo: saved.billNumber || saved.number,
      partyName: saved.description || saved.detail || '',
      partyLabel: 'Notes',
      oldAmt: prevPost && prevPost.measure === 'Amount' ? n(prevPost.total || prevPost.amount) : null,
      newAmt: saved.measure === 'Amount' ? n(saved.total || saved.amount) : null,
      oldWt: prevPost && prevPost.measure !== 'Amount' ? n(prevPost.total) : null,
      newWt: saved.measure !== 'Amount' ? n(saved.total) : null,
      route: 'Accounts',
      undo: { collection: 'retailDocuments', id: saved.id, actionType: prevPost ? 'restore' : 'remove', prevRecord: prevPost }
    });
    rgaState.postingEditId = '';
    rgaState.postingShowForm = false;
    let saving;
    try { saving = save(); } catch (error) { saving = Promise.reject(error); }
    render();
    if (typeof rcSaveStatus === 'function') rcSaveStatus(saving, voucherType);
    else Promise.resolve(saving).then(() => say(voucherType + ' saved.')).catch(() => say('Saved on this device. Cloud sync needs attention.'));
  };

  // ======================== 6. CASHBOOK / BANKBOOK / DAYBOOK QUICK BOOKS ========================
  function rgaBooksView() {
    const bTab = rgaState.bookTab || 'Cashbook';
    const from = rgaState.bookFrom || '', to = rgaState.bookTo || '', q = (rgaState.bookSearch || '').trim().toLowerCase();
    const ledMap = new Map(retailLedgers().map(l => [l.id, l]));
    const entries = [];
    const ob = { dr: 0, cr: 0, wd: 0, wc: 0 };
    const pushTx = (date, ref, voucher, party, mode, dr, cr, wd = 0, wc = 0) => {
      const d = String(date || '').slice(0, 10);
      // Opening rows (ref OB / Shop Opening) and anything before From-date roll into the pinned Opening Balance row
      if (ref === 'OB' || (from && d && d !== 'Opening' && d < from)) { ob.dr += n(dr); ob.cr += n(cr); ob.wd += n(wd); ob.wc += n(wc); return; }
      if (to && d > to) return;
      if (q && ![ref, voucher, party, mode].join(' ').toLowerCase().includes(q)) return;
      entries.push({ date: d, ref, voucher, party, mode, dr: n(dr), cr: n(cr), wd: n(wd), wc: n(wc) });
    };

    const isCashMode = m => isCashStrict(m);
    if (bTab === 'DayBook') {
      (db.sales || []).filter(s => s && s.accountType === 'customer' && rgaBrMatch(s)).forEach(s => {
        pushTx(s.when, s.documentNo || s.id.slice(0, 8), 'Sales Bill', accountName(s.partyId, 'customer'), s.collectedMethod || 'Bill', s.amount, s.collectedAmount, n(s.weight), 0);
      });
      (db.payments || []).filter(p => p && p.accountType === 'customer' && p.retailKind === 'return' && rgaBrMatch(p)).forEach(p => {
        pushTx(p.when || p.date, p.documentNo || p.id.slice(0, 8), 'Sales Return', accountName(p.partyId, 'customer') + (p.product ? ' · ' + p.product : ''), p.appliedToBillNo ? ('Adj. ' + p.appliedToBillNo) : (p.method || 'Credit Note'), 0, p.amount, 0, n(p.returnWeight));
      });
      rgaCollectRetailCashBankEvents('').forEach(ev => {
        if (ev.voucher === 'Bill Receipt') return;
        pushTx(ev.date, ev.ref, ev.voucher, ev.party, ev.mode, ev.dr, ev.cr);
      });
    } else {
      // Include cash/bank ledger opening balances
      retailLedgers().filter(l => !l.disabled && ((bTab === 'Cashbook' && l.parentGroup === cashGroup) || (bTab === 'Bankbook' && (l.parentGroup === bankGroup || l.parentGroup === 'Bank OD A/c')))).forEach(l => {
        if (n(l.openingAmount) > 0) pushTx(l.openingEffectiveDate || 'Opening', 'OB', 'Opening Balance', l.name, bTab === 'Cashbook' ? 'Cash' : 'Bank', l.openingSide === 'DR' ? l.openingAmount : 0, l.openingSide === 'CR' ? l.openingAmount : 0);
      });
      rgaCollectRetailCashBankEvents('').forEach(ev => {
        if ((bTab === 'Cashbook' && ev.isCash) || (bTab === 'Bankbook' && !ev.isCash)) {
          pushTx(ev.date, ev.ref, ev.voucher, ev.party, ev.mode, ev.dr, ev.cr);
        }
      });
    }
    docs(postingKind).filter(v => (v.measure || 'Amount') === 'Amount').forEach(v => {
      if (bTab === 'DayBook') {
        pushTx(v.date, v.billNumber || v.number, v.voucherType, v.description || v.detail || v.voucherType, v.paymentMode || v.direction || 'Journal', v.total, v.total);
      } else {
        (v.lines || []).forEach(l => {
          const led = ledMap.get(l.ledgerId);
          if (!led) return;
          if ((bTab === 'Cashbook' && led.parentGroup === cashGroup) || (bTab === 'Bankbook' && (led.parentGroup === bankGroup || led.parentGroup === 'Bank OD A/c'))) {
            pushTx(l.date || v.date, v.billNumber || v.number, v.voucherType, led.name + (l.remarks ? ' · ' + l.remarks : ''), v.paymentMode || v.direction || 'Voucher', l.debit, l.credit);
          }
        });
      }
    });
    entries.sort((a, b) => String(a.date).localeCompare(String(b.date)));
    const isDay = bTab === 'DayBook';
    if (isDay) docs(postingKind).filter(v => /weight/i.test(String(v.measure || ''))).forEach(v => {
      const wd = (v.lines || []).reduce((s, l) => s + n(l.debit), 0), wc = (v.lines || []).reduce((s, l) => s + n(l.credit), 0);
      pushTx(v.date, v.billNumber || v.number, v.voucherType + ' (' + v.measure + ')', v.description || v.detail || v.voucherType, 'Metal', 0, 0, wd, wc);
    });
    if (isDay) entries.sort((a, b) => String(a.date).localeCompare(String(b.date)));
    const obAmt = ob.dr - ob.cr, obWt = ob.wd - ob.wc;
    const side = v => rateMoney(Math.abs(v)) + ' ' + (v >= 0 ? 'DR' : 'CR');
    const sideG = v => fmt(Math.abs(v)) + ' g ' + (v >= 0 ? 'Dr' : 'Cr');
    let run = obAmt, runWt = obWt;
    const totDr = entries.reduce((s, e) => s + e.dr, 0), totCr = entries.reduce((s, e) => s + e.cr, 0);
    const totWd = entries.reduce((s, e) => s + e.wd, 0), totWc = entries.reduce((s, e) => s + e.wc, 0);
    const wCols = (wd, wc) => isDay ? [wd ? fmt(wd) : '', wc ? fmt(wc) : ''] : [];
    const rows = entries.map(e => {
      run += (e.dr - e.cr); runWt += (e.wd - e.wc);
      return [esc(e.date), '<b>' + esc(e.ref) + '</b>', esc(e.voucher), esc(e.party), esc(e.mode), rateMoney(e.dr), rateMoney(e.cr), ...wCols(e.wd, e.wc), '<b>' + side(run) + '</b>'];
    });
    const pin = (label, dr, cr, wd, wc, bal) => ['<b>' + label + '</b>', '', '', '', '', '<b>' + rateMoney(dr) + '</b>', '<b>' + rateMoney(cr) + '</b>', ...wCols(wd, wc).map(x => '<b>' + x + '</b>'), '<b>' + side(bal) + '</b>'];
    rows.unshift(pin('Opening Balance', ob.dr, ob.cr, ob.wd, ob.wc, obAmt));
    if (entries.length) rows.push(pin('Total', totDr, totCr, totWd, totWc, run));
    rows.push(pin('Closing Balance', run > 0 ? run : 0, run < 0 ? -run : 0, runWt > 0 ? runWt : 0, runWt < 0 ? -runWt : 0, run));
    const bookHeads = ['Date','Ref / Voucher No','Voucher Type','Particulars / Party','Mode','Receipt / Dr ₹','Payment / Cr ₹', ...(isDay ? ['Weight Dr g','Weight Cr g'] : []), 'Running Balance'];

    return '<div class="rco-tabs" style="margin-bottom:10px">'
      + ['Cashbook','Bankbook','DayBook'].map(t => '<button type="button" class="' + (bTab === t ? 'active' : '') + '" onclick="rgaState.bookTab=\'' + t + '\';render()">' + t + '</button>').join('')
      + '<button type="button" onclick="go(\'Reports\');if(window.rarOpen)rarOpen(\'DayBook Report\',\'V2\')">📊 Open Full DayBook (V1–V4 &amp; Abstract)</button>'
      + '</div>'
      + '<div class="rco-toolbar"><div class="rco-toolbar-left"><h3>' + esc(bTab) + '</h3><input class="rco-search" placeholder="Search ref, ledger, mode..." value="' + esc(rgaState.bookSearch) + '" onchange="rgaState.bookSearch=this.value;render()"><input type="date" value="' + esc(from) + '" onchange="rgaState.bookFrom=this.value;render()"><input type="date" value="' + esc(to) + '" onchange="rgaState.bookTo=this.value;render()"><button type="button" onclick="rgaState.bookSearch=rgaState.bookFrom=rgaState.bookTo=\'\';render()">Reset</button></div>'
      + '<div class="rco-toolbar-right"><button type="button" onclick="window.print()">Print</button></div></div>'
      + '<div class="rga-kpis"><div class="rga-kpi"><small>Opening Balance</small><b>' + side(obAmt) + '</b>' + (isDay ? '<small>' + sideG(obWt) + '</small>' : '') + '</div><div class="rga-kpi"><small>Receipts / Debit</small><b>' + rateMoney(totDr) + '</b></div><div class="rga-kpi"><small>Payments / Credit</small><b>' + rateMoney(totCr) + '</b></div><div class="rga-kpi"><small>Closing Balance</small><b>' + side(run) + '</b>' + (isDay ? '<small>' + sideG(runWt) + '</small>' : '') + '</div></div>'
      + table(bookHeads, rows);
  }

  // ======================== 7. FINANCIAL & GROUP REPORTS ========================
  function rgaComputeAccountLines(asOfDate) {
    const { flat } = window.rgaAllAccountingGroups();
    const grpTypeMap = {};
    flat.forEach(g => grpTypeMap[g.name] = g.type);

    const lines = [];
    const addLine = (ledgerName, parentGroup, debit, credit, grossWt = 0, pureWt = 0) => {
      if (debit === 0 && credit === 0 && grossWt === 0 && pureWt === 0) return;
      lines.push({ ledgerName, parentGroup, groupType: grpTypeMap[parentGroup] || 'ASSET', debit: n(debit), credit: n(credit), grossWt: n(grossWt), pureWt: n(pureWt) });
    };

    const asOf = asOfDate || rbNow().slice(0, 10);
    docs('retail-ledger').filter(l => !l.disabled && (!l.openingEffectiveDate || l.openingEffectiveDate <= asOf)).forEach(l => {
      const amt = n(l.openingAmount);
      addLine(l.name, l.parentGroup, l.openingSide === 'DR' ? amt : 0, l.openingSide === 'CR' ? amt : 0, 0, (l.pureSide === 'CR' ? -1 : 1) * n(l.pureWeight));
    });

    for (const row of docs('retail-shop-opening')) {
      if (row.when > asOf || !['Cash in hand','Bank'].includes(row.category)) continue;
      addLine(row.description, row.category === 'Bank' ? bankGroup : cashGroup, n(row.amount), 0);
    }
    const postingLedgers = retailLedgers();
    docs(postingKind).forEach(row => {
      for (const entry of row.lines || []) {
        if ((entry.date || row.date) > asOf) continue;
        const ledger = postingLedgers.find(item => item.id === entry.ledgerId);
        if (!ledger) continue;
        if (row.measure === 'Amount') addLine(ledger.name, ledger.parentGroup, entry.debit, entry.credit);
      }
    });
    const custSales = (db.sales || []).filter(s => s && s.accountType === 'customer' && rgaBrMatch(s) && String(s.when || s.createdAt || '').slice(0, 10) <= asOf);
    const custPays = (db.payments || []).filter(p => p && p.accountType === 'customer' && rgaBrMatch(p) && String(p.when || p.date || p.createdAt || '').slice(0, 10) <= asOf);
    const custReturns = custPays.filter(p => p.retailKind === 'return');
    const custReceiptsAndAdv = custPays.filter(p => p.retailKind !== 'return' && p.retailKind !== 'metal' && !isInternalXfer(p, p.method));

    (db.customers || []).forEach(c => {
      const cBal = typeof bal === 'function' ? rbRound(bal(c.id, 'customer')) : rbRound(n(c.openingAmount ?? c.opening));
      addLine(c.name, c.parentGroup || 'Sundry Debtors', cBal > 0 ? cBal : 0, cBal < 0 ? Math.abs(cBal) : 0);
    });
    const allPurDocs = (() => {
      const combined = [...docs('retail-purchase'), ...docs('purchase'), ...docs('bill-entry')].filter(p => String(p.when || p.date || p.createdAt || '').slice(0, 10) <= asOf);
      const seen = new Set();
      return combined.filter(x => { if (!x || seen.has(x.id)) return false; seen.add(x.id); return true; });
    })();
    const oldPurDocs = docs('old-purchase').filter(p => String(p.when || p.date || p.createdAt || '').slice(0, 10) <= asOf);
    const purRetDocs = [...docs('purchase-return'), ...docs('old-return')].filter(p => String(p.when || p.date || p.createdAt || '').slice(0, 10) <= asOf);
    (db.retailSuppliers || []).forEach(s => {
      const balance=typeof rpSupplierBalance==='function'?rpSupplierBalance(s.id,'',asOf):{amount:n(s.openingAmount),gold:n(s.openingGold),silver:n(s.openingSilver)};
      const sBal=balance.amount;
      addLine(s.name,s.parentGroup||'Sundry Creditors',sBal<0?Math.abs(sBal):0,sBal>0?sBal:0,balance.gold+balance.silver,balance.gold+balance.silver);
    });

    const grossSalesIncGst = rbRound(custSales.reduce((a, s) => a + n(s.amount) + n(s.salesReturnAmount) + n(s.exchangeAmount) + n(s.metalAdvanceAmount) + n(s.chitAmount) + n(s.giftVoucherCredit), 0));
    const salesGstOut = rbRound(custSales.reduce((a, s) => a + n(s.gstAmount), 0));
    const salesNetExGst = rbRound(Math.max(0, grossSalesIncGst - salesGstOut));
    if (salesNetExGst > 0) addLine('Retail Jewellery Sales', 'Sales Accounts', 0, salesNetExGst);

    const returnsGross = rbRound(custReturns.reduce((a, r) => a + n(r.amount), 0));
    const returnsGst = rbRound(custReturns.reduce((a, r) => a + (r.gstAmount !== undefined ? n(r.gstAmount) : (r.gstEnabled === false ? 0 : rbRound(n(r.amount) - n(r.amount) / 1.03))), 0));
    const returnsExGst = rbRound(Math.max(0, returnsGross - returnsGst));
    if (returnsExGst > 0) addLine('Sales Return A/c', 'Sales Accounts', returnsExGst, 0);

    const purGstIn = rbRound(allPurDocs.reduce((a, p) => a + n(p.gstAmount || p.taxAmount), 0));
    const purRetGst = rbRound(purRetDocs.reduce((a, r) => a + n(r.returnTax ? (n(r.returnTax.cgst) + n(r.returnTax.sgst) + n(r.returnTax.igst)) : 0), 0));
    const netGstPayable = rbRound(salesGstOut - returnsGst - purGstIn + purRetGst);
    if (netGstPayable !== 0) addLine('GST Net Tax (Output − Input ITC)', 'Duties & Taxes', netGstPayable < 0 ? Math.abs(netGstPayable) : 0, netGstPayable > 0 ? netGstPayable : 0);

    const directOldGoldStock = rbRound(custSales.reduce((a, s) => a + (s.oldGoldItems?.length ? s.oldGoldItems.filter(x => !x.purchaseDocId).reduce((m, x) => m + n(x.amount), 0) : n(s.exchangeAmount)), 0));
    const oldPurNetVal = rbRound(oldPurDocs.reduce((a, p) => a + n(p.totalAmount ?? p.amount), 0) - docs('old-return').filter(r => String(r.when || r.date || r.createdAt || '').slice(0, 10) <= asOf).reduce((a, r) => a + n(r.creditAmount), 0));
    if (directOldGoldStock + oldPurNetVal > 0) addLine('Old Gold & Silver Stock', 'Stock in hand', rbRound(directOldGoldStock + oldPurNetVal), 0);
    // Opening Stock entries (Stock & Tagging -> Opening Stock) carry their value into Stock in hand (read-only).
    docs('retail-shop-opening').forEach(row => {
      if (!row || ['Cash in hand','Bank'].includes(row.category) || String(row.when || '') > asOf) return;
      const amt = rbRound(n(row.amount));
      if (amt > 0) addLine('Opening Stock · ' + (row.category || 'Other stock'), 'Stock in hand', amt, 0, n(row.weight), 0);
    });

    // Chit liability (Installments Cr - Refunds/Payouts/Redemptions Dr)
    const chitCollected = rbRound(docs('retail-chit-entry').filter(e => String(e.when || e.date || e.createdAt || '').slice(0, 10) <= asOf && e.entryType !== 'Closure' && e.entryType !== 'Bonus Credit').reduce((a, e) => a + (e.entryType === 'Refund' ? -1 : 1) * n(e.amount), 0));
    const chitPayouts = rbRound(docs('retail-chit-entry').filter(e => String(e.when || e.date || e.createdAt || '').slice(0, 10) <= asOf && e.entryType === 'Closure' && (e.settleMethod === 'payout' || (!e.settleMethod && e.method === 'Cash' && String(e.reference || '').startsWith('SETTLE-')))).reduce((a, e) => a + n(e.amount), 0));
    const chitRedeemed = rbRound(custSales.reduce((a, s) => a + n(s.chitAmount), 0));
    const netChitLiab = rbRound(chitCollected - chitPayouts - chitRedeemed);
    if (netChitLiab !== 0) addLine('Chit Scheme Deposits', 'Current Liabilities', netChitLiab < 0 ? Math.abs(netChitLiab) : 0, netChitLiab > 0 ? netChitLiab : 0);

    const metalAdvApplied = rbRound(custSales.reduce((a, s) => a + n(s.metalAdvanceAmount), 0));
    if (metalAdvApplied > 0) addLine('Metal Advance Adjusted', 'Current Liabilities', metalAdvApplied, 0);

    const voucherDisc = rbRound(custSales.reduce((a, s) => a + n(s.giftVoucherCredit), 0));
    if (voucherDisc > 0) addLine('Gift Voucher Promotional Discount', 'Direct Expenses', voucherDisc, 0);

    // Open Order Advances (Current Liabilities) & Repair Income (Direct Incomes)
    const openOrderAdv = rbRound(docs('retail-order').filter(o => o.status !== 'Cancel' && !o.convertedToBill && String(o.orderDate || o.createdAt || '').slice(0, 10) <= asOf).reduce((a, o) => a + n(o.paidAmount || o.advanceAmount), 0));
    if (openOrderAdv > 0) addLine('Customer Order Advances', 'Current Liabilities', 0, openOrderAdv);
    const repairRev = rbRound(docs('retail-repair').filter(r => r.status !== 'Cancelled' && !r.convertedToBill && String(r.date || r.createdAt || '').slice(0, 10) <= asOf).reduce((a, r) => a + n(r.advancePaid), 0));
    if (repairRev > 0) addLine('Repair & Service Income', 'Direct Incomes', 0, repairRev);

    // Jewel Loan Principal Receivable & Interest Income
    if (typeof window.glAllJewelLoans === 'function') {
      const loanOut = rbRound((window.glAllJewelLoans() || []).filter(l => String(l.date || l.createdAt || '').slice(0, 10) <= asOf).reduce((a, l) => a + n(l.basePrincipal ?? l.principal), 0));
      const loanTop = rbRound(docs('retail-jewel-loan-topup').filter(t => String(t.date || t.createdAt || '').slice(0, 10) <= asOf).reduce((a, t) => a + (/part/i.test(String(t.type || '')) ? -n(t.amount) : n(t.amount)), 0));
      const loanRedPrin = rbRound((typeof window.glJewelLoanRedemptions === 'function' ? window.glJewelLoanRedemptions() : []).filter(r => String(r.date || r.createdAt || '').slice(0, 10) <= asOf).reduce((a, r) => a + n(r.principal || r.principalPaid), 0));
      const netLoanAsset = rbRound(Math.max(0, loanOut + loanTop - loanRedPrin));
      if (netLoanAsset > 0) addLine('Jewel Loans Receivable', 'Loans & Advances(Assets)', netLoanAsset, 0);
      const loanIntInc = rbRound((typeof window.glJewelLoanInterests === 'function' ? window.glJewelLoanInterests() : []).filter(x => String(x.date || x.createdAt || '').slice(0, 10) <= asOf).reduce((a, x) => a + n(x.netAmount || x.interestAmount), 0) + (typeof window.glJewelLoanRedemptions === 'function' ? window.glJewelLoanRedemptions() : []).filter(x => String(x.date || x.createdAt || '').slice(0, 10) <= asOf).reduce((a, x) => a + n(x.interestAmount), 0));
      if (loanIntInc > 0) addLine('Jewel Loan Interest Income', 'Direct Incomes', 0, loanIntInc);
    }

    // Route ALL retail cash/bank movements into the actual active Cash/Bank ledgers (eliminating Main Cash = ₹0 vs Cashbook mismatch!)
    const ledById = new Map(postingLedgers.map(l => [l.id, l]));
    rgaCollectRetailCashBankEvents(asOf).forEach(ev => {
      if (ev.voucher === 'Shop Opening') return; // already posted above from retail-shop-opening
      const led = ev.ledgerId ? ledById.get(ev.ledgerId) : null;
      if (led) addLine(led.name, led.parentGroup, ev.dr, ev.cr);
      else addLine(ev.isCash ? 'Retail Cash Counter' : 'Retail Bank & UPI Settlements', ev.isCash ? cashGroup : bankGroup, ev.dr, ev.cr);
    });

    const totalPurExGst = rbRound(allPurDocs.reduce((a, p) => a + Math.max(0, n(p.basis === 'metal' ? p.amountDebit : (p.totalAmount ?? p.netAmount ?? p.amount)) - n(p.gstAmount || p.taxAmount)), 0));
    const purRetExGst = rbRound(docs('purchase-return').filter(r => String(r.when || r.date || r.createdAt || '').slice(0, 10) <= asOf).reduce((a, r) => a + Math.max(0, n(r.creditAmount) - n(r.returnTax ? (n(r.returnTax.cgst) + n(r.returnTax.sgst) + n(r.returnTax.igst)) : 0)), 0));
    if (totalPurExGst > 0) addLine('Retail Jewellery Purchases', 'Purchase Accounts', totalPurExGst, 0);
    if (purRetExGst > 0) addLine('Purchase Return A/c', 'Purchase Accounts', 0, purRetExGst);
    const convLabour = rbRound(docs('conversion').filter(c => String(c.when || c.date || c.createdAt || '').slice(0, 10) <= asOf).reduce((a, c) => a + n(c.labourCharge), 0));
    if (convLabour > 0) addLine('Refining & Conversion Charges', 'Direct Expenses', convLabour, 0);

    // Aggregate duplicate ledger rows cleanly by (ledgerName, parentGroup)
    const aggMap = new Map();
    lines.forEach(l => {
      const k = l.ledgerName + '||' + l.parentGroup;
      if (!aggMap.has(k)) aggMap.set(k, { ...l });
      else {
        const cur = aggMap.get(k);
        cur.debit = rbRound(cur.debit + l.debit);
        cur.credit = rbRound(cur.credit + l.credit);
        cur.grossWt = rbGrams(cur.grossWt + l.grossWt);
        cur.pureWt = rbGrams(cur.pureWt + l.pureWt);
      }
    });
    const merged = [...aggMap.values()].map(l => {
      const net = rbRound(l.debit - l.credit);
      return { ...l, debit: net > 0 ? net : 0, credit: net < 0 ? Math.abs(net) : 0 };
    }).filter(l => l.debit > 0 || l.credit > 0 || l.grossWt !== 0 || l.pureWt !== 0);

    const sumDr = rbRound(merged.reduce((a, l) => a + n(l.debit), 0));
    const sumCr = rbRound(merged.reduce((a, l) => a + n(l.credit), 0));
    const openDiff = rbRound(sumDr - sumCr);
    if (Math.abs(openDiff) >= 0.01) {
      merged.push({ ledgerName: 'Opening Capital Balance', parentGroup: 'Capital Account', groupType: grpTypeMap['Capital Account'] || 'LIABILITY', debit: openDiff < 0 ? Math.abs(openDiff) : 0, credit: openDiff > 0 ? openDiff : 0, grossWt: 0, pureWt: 0 });
    }

    return merged;
  }
  window.rgaComputeAccountLines = rgaComputeAccountLines;

  function rgaMetalLines(metal, asOf) {
    const ledgers = retailLedgers(), byId = new Map(ledgers.map(ledger => [ledger.id, ledger]));
    const totals = new Map();
    function add(ledger, debit, credit) {
      const row = totals.get(ledger.id) || { name: ledger.name, group: ledger.parentGroup, debit: 0, credit: 0 };
      row.debit += Math.round(n(debit) * 1000);
      row.credit += Math.round(n(credit) * 1000);
      totals.set(ledger.id, row);
    }
    for (const ledger of ledgers) {
      if (!ledger.pureWeight || String(ledger.ornamentsType).toLowerCase() !== metal.toLowerCase()) continue;
      if (ledger.openingEffectiveDate && ledger.openingEffectiveDate > asOf) continue;
      const weight = Math.abs(n(ledger.pureWeight));
      const credit = (ledger.pureSide === 'CR') !== (n(ledger.pureWeight) < 0);
      add(ledger, credit ? 0 : weight, credit ? weight : 0);
    }
    // Opening Stock (Old / Loose metal) -> shop's own metal in hand (Dr). Uses pure g when purity was entered, else gross g.
    for (const row of docs('retail-shop-opening')) {
      if (!row || !/^(old|loose)\s/i.test(String(row.category || '')) || String(row.when || '') > asOf) continue;
      if (!new RegExp(metal, 'i').test(String(row.category))) continue;
      const pur = n(row.purity), wt = pur > 0 ? n(row.weight) * pur / 100 : n(row.weight);
      if (wt > 0) add({ id: 'opening-stock:' + row.category, name: 'Opening Stock · ' + row.category + (pur > 0 ? '' : ' (gross)'), parentGroup: 'Stock in hand' }, wt, 0);
    }
    for (const voucher of docs(postingKind)) {
      if (voucher.measure !== metal + ' weight' || voucher.date > asOf) continue;
      for (const line of voucher.lines || []) {
        const ledger = byId.get(line.ledgerId);
        if (ledger) add(ledger, line.debit, line.credit);
      }
    }
    // Supplier & customer metal balances (read-only). Supplier +ve balance = metal payable (Cr).
    const isGold = /gold/i.test(metal);
    (db.retailSuppliers || []).forEach(s => {
      const b = typeof rpSupplierBalance === 'function' ? rpSupplierBalance(s.id, '', asOf) : { gold: n(s.openingGold), silver: n(s.openingSilver) };
      const g = n(isGold ? b.gold : b.silver);
      if (Math.abs(g) >= 0.0005) add({ id: 'sup:' + s.id, name: s.name, parentGroup: s.parentGroup || 'Sundry Creditors' }, g < 0 ? -g : 0, g > 0 ? g : 0);
    });
    (db.customers || []).forEach(c => {
      const sideOf = v => String(v || 'DR').toUpperCase() === 'CR' ? -1 : 1;
      let g = isGold ? sideOf(c.openingGoldSide) * n(c.openingGold) : sideOf(c.openingSilverSide) * n(c.openingSilver);
      if (isGold) (db.payments || []).filter(p => p && p.accountType === 'customer' && p.partyId === c.id && p.retailKind === 'metal' && String(p.when || p.date || p.createdAt || '').slice(0, 10) <= asOf).forEach(p => { g -= n(p.pureGrams); });
      if (Math.abs(g) >= 0.0005) add({ id: 'cust:' + c.id, name: c.name, parentGroup: c.parentGroup || 'Sundry Debtors' }, g > 0 ? g : 0, g < 0 ? -g : 0);
    });
    return [...totals.values()].sort((a, b) => a.name.localeCompare(b.name));
  }

  const metalHeads = ['Ledger','Parent group','Debit g','Credit g','Balance g'];
  function rgaMetalReport() {
    const metal = rgaState.metalReportType || 'Gold';
    const asOf = rgaState.metalReportAsOf || rbNow().slice(0, 10);
    const lines = rgaMetalLines(metal, asOf);
    const grams = value => fmt(value / 1000);
    const rows = lines.map(line => [line.name, line.group, grams(line.debit), grams(line.credit), grams(line.debit - line.credit)]);
    const debit = lines.reduce((sum, line) => sum + line.debit, 0), credit = lines.reduce((sum, line) => sum + line.credit, 0);
    return { metal, asOf, rows, total: ['TOTAL','',grams(debit),grams(credit),grams(debit - credit)] };
  }
  function rgaMetalReportView() {
    const report = rgaMetalReport();
    return '<div class="rco-toolbar">'
      + postingField('Metal', '<select onchange="rgaState.metalReportType=this.value;render()">' + opts(['Gold','Silver'], report.metal) + '</select>')
      + postingField('As of', '<input type="date" value="' + esc(report.asOf) + '" onchange="rgaState.metalReportAsOf=this.value;render()">')
      + '<button type="button" onclick="rgaPrintMetalReport()">Print PDF</button></div>'
      + (report.rows.length ? table(metalHeads, [...report.rows.map(row => row.map(esc)), report.total]) : '<p class="muted">No opening weight or journal entries for this metal and date.</p>');
  }
  window.rgaPrintMetalReport = () => {
    const report = rgaMetalReport();
    pdfPrintModel({
      kind: 'ledger', retail: true, title: report.metal + ' Metal Ledger', entityLabel: 'Shop',
      entityName: db.shopName || goldleafContext?.shop_name || 'Goldleaf Jewellery', reference: 'Metal Ledger', date: report.asOf,
      heads: metalHeads, rows: report.rows, totals: [['Debit', report.total[2] + ' g'],['Credit', report.total[3] + ' g'],['Balance', report.total[4] + ' g']]
    }, 'retail', 'classic');
  };

  const looseOpeningTypes = ['Loose gold','Loose silver','Old gold','Old silver'];
  function looseOpeningReport(asOf) {
    const totals = new Map();
    const rows = docs('retail-shop-opening').filter(row => looseOpeningTypes.includes(row.category) && row.when <= asOf).sort((a, b) => a.when.localeCompare(b.when));
    for (const row of rows) {
      const total = totals.get(row.category) || { weight: 0, pure: 0, unknown: 0, value: 0 };
      const weight = Math.round(n(row.weight) * 1000), purity = n(row.purity);
      total.weight += weight;
      if (purity > 0) total.pure += Math.round(weight * purity / 100);
      else total.unknown += weight;
      total.value += Math.round(n(row.amount) * 100);
      totals.set(row.category, total);
    }
    return { rows, totals };
  }
  const looseOpeningHeads = ['Effective date','Category','Item','Weight g','Purity %','Pure g','Opening value ₹'];
  function looseOpeningRows(rows) {
    return rows.map(row => [row.when, row.category, row.description, fmt(n(row.weight)), n(row.purity) > 0 ? String(n(row.purity)) : '—',
      n(row.purity) > 0 ? fmt(n(row.weight) * n(row.purity) / 100) : '—', rateMoney(n(row.amount))]);
  }
  function looseOpeningTotals(totals) {
    return [...totals].flatMap(([type, total]) => [
      [type + ' opening weight', fmt(total.weight / 1000) + ' g'],
      [type + ' known pure weight', fmt(total.pure / 1000) + ' g'],
      ...(total.unknown ? [[type + ' weight without purity', fmt(total.unknown / 1000) + ' g']] : []),
      [type + ' opening value', rateMoney(total.value / 100)]
    ]);
  }
  window.rgaLooseOpeningView = function() {
    if (workspaceMode !== 'retail' || !session || !goldleafContext?.has_access) return '';
    const asOf = rgaState.looseOpeningAsOf || rbNow().slice(0, 10);
    const report = looseOpeningReport(asOf);
    return '<section class="rco-section-card">'
      + '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px">'
      + '<h3 style="margin:0;font-size:15px">Loose metal &amp; old jewel opening stock</h3>'
      + '<div style="display:flex;align-items:center;gap:8px;flex-wrap:nowrap">'
      + '<label style="display:inline-flex;align-items:center;gap:6px;margin:0;font-size:12px;white-space:nowrap"><span>As of</span><input type="date" style="width:auto;min-width:130px;padding:4px 8px;height:32px;font-size:12px" value="' + esc(asOf) + '" onchange="rgaState.looseOpeningAsOf=this.value;render()"></label>'
      + '<button type="button" style="height:32px;padding:0 12px;font-size:12px;white-space:nowrap" onclick="rgaPrintLooseOpening()">Print PDF</button>'
      + '</div></div>'
      + '<p class="muted">Opening weights only. Tagged stock and later metal movements are tracked separately.</p>'
      + (report.rows.length ? table(looseOpeningHeads, looseOpeningRows(report.rows).map(row => row.map(esc)))
        + table(['Category total','Value'], looseOpeningTotals(report.totals).map(row => row.map(esc)))
        : '<p class="muted">No loose metal or old jewel opening stock on this date.</p>') + '</section>';
  };
  window.rgaPrintLooseOpening = function() {
    const asOf = rgaState.looseOpeningAsOf || rbNow().slice(0, 10);
    const report = looseOpeningReport(asOf);
    if (!report.rows.length) return say('No opening stock to print.');
    pdfPrintModel({
      kind: 'ledger', retail: true, title: 'Loose Metal & Old Jewel Opening Stock', entityLabel: 'Shop',
      entityName: db.shopName || goldleafContext?.shop_name || 'Goldleaf Jewellery', reference: 'Retail opening stock', date: asOf,
      heads: looseOpeningHeads, rows: looseOpeningRows(report.rows), totals: looseOpeningTotals(report.totals)
    }, 'retail', 'classic');
  };

  function rgaReportsView() {
    const lines = rgaComputeAccountLines();
    const groupRollup = {};
    lines.forEach(l => {
      if (!groupRollup[l.parentGroup]) groupRollup[l.parentGroup] = { name: l.parentGroup, type: l.groupType, debit: 0, credit: 0, grossWt: 0, pureWt: 0, items: [] };
      groupRollup[l.parentGroup].debit += l.debit;
      groupRollup[l.parentGroup].credit += l.credit;
      groupRollup[l.parentGroup].grossWt += l.grossWt;
      groupRollup[l.parentGroup].pureWt += l.pureWt;
      groupRollup[l.parentGroup].items.push(l);
    });
    const groups = Object.values(groupRollup).sort((a, b) => a.name.localeCompare(b.name));

    let body = '';
    if (rgaState.repTab === 'Trial Balance') {
      let totDr = 0, totCr = 0, rowsHtml = '';
      groups.forEach(g => {
        totDr += g.debit; totCr += g.credit;
        rowsHtml += '<tr style="background:var(--paper,#f6f4ef);font-weight:750"><td>' + esc(g.name) + ' <small class="muted">(' + esc(g.type) + ')</small></td><td style="text-align:right">' + rateMoney(g.debit) + '</td><td style="text-align:right">' + rateMoney(g.credit) + '</td></tr>';
        if (rgaState.repShowDetail) {
          g.items.forEach(it => {
            rowsHtml += '<tr><td style="padding-left:28px">↳ ' + esc(it.ledgerName) + '</td><td style="text-align:right">' + rateMoney(it.debit) + '</td><td style="text-align:right">' + rateMoney(it.credit) + '</td></tr>';
          });
        }
      });
      body = '<div class="rco-toolbar"><label style="display:flex;align-items:center;gap:6px;font-weight:700"><input type="checkbox" ' + (rgaState.repShowDetail ? 'checked' : '') + ' onchange="rgaState.repShowDetail=this.checked;render()"> Show Detail (Expand Ledgers)</label><button type="button" class="primary" onclick="rgaPrintReport(\'TRIAL BALANCE\')">🖨️ Print PDF</button></div>'
        + '<div class="table"><table><thead><tr><th>Particulars (Parent Group / Ledger)</th><th style="text-align:right">Debit ₹</th><th style="text-align:right">Credit ₹</th></tr></thead><tbody>' + rowsHtml
        + '<tr class="gl-history-total"><td>GRAND TOTAL (Diff: ' + rateMoney(Math.abs(totDr - totCr)) + ')</td><td style="text-align:right">' + rateMoney(totDr) + '</td><td style="text-align:right">' + rateMoney(totCr) + '</td></tr></tbody></table></div>';
    } else if (rgaState.repTab === 'Balance Sheet') {
      const liabGroups = groups.filter(g => g.type === 'LIABILITY' || g.type === 'EQUITY');
      const assetGroups = groups.filter(g => g.type === 'ASSET');
      const incTotal = groups.filter(g => g.type === 'INCOME').reduce((s, g) => s + (g.credit - g.debit), 0);
      const expTotal = groups.filter(g => g.type === 'EXPENSE').reduce((s, g) => s + (g.debit - g.credit), 0);
      const netProfit = incTotal - expTotal;
      const totLiab = liabGroups.reduce((s, g) => s + (g.credit - g.debit), 0) + (netProfit > 0 ? netProfit : 0);
      const totAsset = assetGroups.reduce((s, g) => s + (g.debit - g.credit), 0) + (netProfit < 0 ? Math.abs(netProfit) : 0);
      body = '<div class="rco-toolbar"><span>Balance Sheet by Group Type</span><button type="button" class="primary" onclick="rgaPrintReport(\'BALANCE SHEET\')">🖨️ Print PDF</button></div>'
        + '<div class="rco-grid-2">'
        + '<section class="rco-section-card"><h3>Liabilities &amp; Equity</h3>' + table(['Group','Amount ₹'], [...liabGroups.map(g => ['<b>' + esc(g.name) + '</b>', rateMoney(g.credit - g.debit)]), ...(netProfit > 0 ? [['<b>Net Profit</b>', rateMoney(netProfit)]] : []), ['<b>TOTAL LIABILITIES</b>', '<b>' + rateMoney(totLiab) + '</b>']]) + '</section>'
        + '<section class="rco-section-card"><h3>Assets</h3>' + table(['Group','Amount ₹'], [...assetGroups.map(g => ['<b>' + esc(g.name) + '</b>', rateMoney(g.debit - g.credit)]), ...(netProfit < 0 ? [['<b>Net Loss</b>', rateMoney(Math.abs(netProfit))]] : []), ['<b>TOTAL ASSETS</b>', '<b>' + rateMoney(totAsset) + '</b>']]) + '</section>'
        + '</div>';
    } else if (rgaState.repTab === 'Profit & Loss') {
      const expGroups = groups.filter(g => g.type === 'EXPENSE');
      const incGroups = groups.filter(g => g.type === 'INCOME');
      const totExp = expGroups.reduce((s, g) => s + (g.debit - g.credit), 0);
      const totInc = incGroups.reduce((s, g) => s + (g.credit - g.debit), 0);
      const net = totInc - totExp;
      body = '<div class="rco-toolbar"><span>Profit &amp; Loss (Expense vs Income Groups)</span><button type="button" class="primary" onclick="rgaPrintReport(\'PROFIT & LOSS\')">🖨️ Print PDF</button></div>'
        + '<div class="cards" style="margin-bottom:12px"><div class="card"><label>TOTAL INCOME</label><b>' + rateMoney(totInc) + '</b></div><div class="card"><label>TOTAL EXPENSE</label><b>' + rateMoney(totExp) + '</b></div><div class="card"><label>' + (net >= 0 ? 'NET PROFIT' : 'NET LOSS') + '</label><b>' + rateMoney(Math.abs(net)) + '</b></div></div>'
        + '<div class="rco-grid-2">'
        + '<section class="rco-section-card"><h3>Expenses (Dr)</h3>' + table(['Group','Amount ₹'], [...expGroups.map(g => [esc(g.name), rateMoney(g.debit - g.credit)]), ['<b>TOTAL EXPENSE</b>','<b>' + rateMoney(totExp) + '</b>']]) + '</section>'
        + '<section class="rco-section-card"><h3>Income (Cr)</h3>' + table(['Group','Amount ₹'], [...incGroups.map(g => [esc(g.name), rateMoney(g.credit - g.debit)]), ['<b>TOTAL INCOME</b>','<b>' + rateMoney(totInc) + '</b>']]) + '</section>'
        + '</div>';
    } else if (rgaState.repTab === 'Metal Ledger') {
      body = rgaMetalReportView();
    } else if (rgaState.repTab === 'By Ledger Group') {
      const filtered = groups.filter(g => (!rgaState.repPayGroup || g.name === rgaState.repPayGroup));
      let rowsHtml = '';
      filtered.forEach(g => {
        const exp = rgaState.repExpanded.has(g.name);
        rowsHtml += '<tr><td><button type="button" onclick="if(rgaState.repExpanded.has(\'' + esc(g.name) + '\'))rgaState.repExpanded.delete(\'' + esc(g.name) + '\');else rgaState.repExpanded.add(\'' + esc(g.name) + '\');render()">' + (exp ? '−' : '+') + '</button> <b>' + esc(g.name) + '</b> (' + g.items.length + ')</td><td>' + fmt(g.grossWt) + ' g</td><td>' + fmt(g.pureWt) + ' g</td><td><b>' + rateMoney(Math.abs(g.debit - g.credit)) + '</b></td></tr>';
        if (exp) {
          g.items.forEach(it => {
            rowsHtml += '<tr style="background:var(--paper,#faf8f4)"><td style="padding-left:34px">↳ ' + esc(it.ledgerName) + '</td><td>' + fmt(it.grossWt) + ' g</td><td>' + fmt(it.pureWt) + ' g</td><td>' + rateMoney(Math.abs(it.debit - it.credit)) + '</td></tr>';
          });
        }
      });
      body = '<div class="rco-toolbar"><select onchange="rgaState.repPayGroup=this.value;render()">' + window.rgaAccountingGroupOptions(rgaState.repPayGroup) + '</select></div>'
        + '<div class="table"><table><thead><tr><th>Group Name</th><th>Gross Wt</th><th>Pure Wt</th><th>Net Amount ₹</th></tr></thead><tbody>' + rowsHtml + '</tbody></table></div>';
    } else if (rgaState.repTab === 'By Product Group') {
      const pGroups = docs('retail-product-group');
      const prods = docs('retail-product');
      const sales = (db.sales || []).filter(s => s.accountType === 'customer');
      const prodStats = (pName) => {
        const p = prods.find(x => x.name.toLowerCase() === String(pName || '').toLowerCase());
        const sRows = sales.filter(s => String(s.product || '').toLowerCase() === String(pName || '').toLowerCase());
        return { stockWt: n(p?.openingNet), salesWt: sRows.reduce((a, s) => a + n(s.weight), 0), salesAmt: sRows.reduce((a, s) => a + n(s.amount), 0), qty: sRows.reduce((a, s) => a + (n(s.pieces) || 1), 0) };
      };
      if (rgaState.repStockGroupBy === 'Product') {
        body = '<div class="rco-toolbar"><div class="rco-toolbar-left"><button type="button" onclick="rgaState.repStockGroupBy=\'Product Group\';render()">Group by: Product Group</button><button type="button" class="primary">Group by: Product</button></div></div>'
          + (prods.length ? table(['Product','Product Group','Stock Net g','Sales Qty','Sales Wt g','Sales Amt ₹'], prods.map(p => { const st = prodStats(p.name); return ['<b>' + esc(p.name) + '</b>', esc(p.group || '—'), fmt(st.stockWt) + ' g', st.qty, fmt(st.salesWt) + ' g', rateMoney(st.salesAmt)]; })) : '<p class="empty">No products yet.</p>');
      } else {
        const parents = pGroups.filter(g => g.isParent !== false);
        let rowsHtml = '';
        parents.forEach(pg => {
          const kids = pGroups.filter(k => k.parentId === pg.id);
          const groupNames = [pg.name, ...kids.map(k => k.name)];
          const linked = prods.filter(p => groupNames.some(gn => gn.toLowerCase() === String(p.group || '').toLowerCase()));
          const agg = linked.reduce((acc, p) => { const st = prodStats(p.name); acc.stockWt += st.stockWt; acc.salesWt += st.salesWt; acc.salesAmt += st.salesAmt; acc.qty += st.qty; return acc; }, { stockWt: 0, salesWt: 0, salesAmt: 0, qty: 0 });
          const exp = rgaState.repStockExpanded.has(pg.id);
          rowsHtml += '<tr><td><button type="button" onclick="if(rgaState.repStockExpanded.has(\'' + esc(pg.id) + '\'))rgaState.repStockExpanded.delete(\'' + esc(pg.id) + '\');else rgaState.repStockExpanded.add(\'' + esc(pg.id) + '\');render()">' + (exp ? '−' : '+') + '</button> <b>' + esc(pg.name) + '</b></td><td>' + kids.length + ' sub-groups · ' + linked.length + ' products</td><td>' + fmt(agg.stockWt) + ' g</td><td>' + agg.qty + '</td><td>' + fmt(agg.salesWt) + ' g</td><td><b>' + rateMoney(agg.salesAmt) + '</b></td></tr>';
          if (exp) {
            linked.forEach(p => { const st = prodStats(p.name); rowsHtml += '<tr style="background:var(--paper,#faf8f4)"><td style="padding-left:34px">↳ ' + esc(p.name) + '</td><td>' + esc(p.group) + '</td><td>' + fmt(st.stockWt) + ' g</td><td>' + st.qty + '</td><td>' + fmt(st.salesWt) + ' g</td><td>' + rateMoney(st.salesAmt) + '</td></tr>'; });
          }
        });
        body = '<div class="rco-toolbar"><div class="rco-toolbar-left"><button type="button" class="primary">Group by: Product Group</button><button type="button" onclick="rgaState.repStockGroupBy=\'Product\';render()">Group by: Product</button></div></div>'
          + (parents.length ? '<div class="table"><table><thead><tr><th>Product Group</th><th>Hierarchy</th><th>Stock Net g</th><th>Sales Qty</th><th>Sales Wt g</th><th>Sales Amt ₹</th></tr></thead><tbody>' + rowsHtml + '</tbody></table></div>' : '<p class="empty">Create Product Groups to view group-wise stock &amp; sales rollups.</p>');
      }
      body += rgaLooseOpeningView();
    }

    return '<div class="rco-tabs">' + ['Trial Balance','Balance Sheet','Profit & Loss','By Ledger Group','By Product Group','Metal Ledger'].map(t => '<button type="button" class="' + (rgaState.repTab === t ? 'active' : '') + '" onclick="rgaState.repTab=\'' + t + '\';render()">' + esc(t) + '</button>').join('') + '</div>' + body;
  }

  window.rgaPrintReport = (title) => {
    const lines = rgaComputeAccountLines();
    pdfPrintModel({
      kind: 'ledger', retail: true, title, entityLabel: 'Shop', entityName: db.shopName || goldleafContext?.shop_name || 'Goldleaf Jewellery',
      reference: rgaState.repTab, date: new Date().toLocaleDateString('en-IN'),
      heads: ['Ledger','Parent Group','Type','Debit ₹','Credit ₹'],
      rows: lines.map(l => [l.ledgerName, l.parentGroup, l.groupType, rateMoney(l.debit), rateMoney(l.credit)]),
      totals: [['Total Debit', rateMoney(lines.reduce((s, l) => s + l.debit, 0))], ['Total Credit', rateMoney(lines.reduce((s, l) => s + l.credit, 0))]]
    }, 'retail', 'classic');
  };

  window.rgaDel = (t, id) => { delDoc(t, id); render(); };

  // ======================== 8. SHOP MASTERS & RETAIL SETTINGS HUB ========================
  const RGA_MASTER_TABS = [
    'Ornament Purity','Tax Groups','Other Charges','Expense Types','Branches & Counters','Employees & Teams','Lock Dates',
    'App & Rules','OTP & Security','Numbering & Thresholds','Print Footer Templates','Voucher Types','Repair Services','Lookups & Dropdowns',
    'Login Users','Jewel Loan Schemes','Jewel Loan Document Charges'
  ];
  const RGA_THRESHOLD_SERIES = [
    'Sale Bill','Estimation / Quotation','Order Tracking','Sales Return','Retail Purchase Bill','Retail Purchase Return','Purchase Bill','Purchase Return',
    'Payment','Receipt','Estimate Quotation Gold','Estimate Quotation Silver','Old Jewel Purchase Gold','Old Jewel Purchase Silver',
    'Lot Entry','Stock Transfer','Job Work','Issue Voucher','Receipt Voucher','Metal Voucher','Stock Journal',
    'Kacha Pure Conversion','Jewel Loan','Loan Interest Payment','Loan Part Payment','Loan Redemption','Loan Scheme',
    'Chit Entry','Order Tracking','Repair','Customer','Supplier','Journal Entry','Contra Entry','Metal Weight Advance','Gift Purchase','Suspense'
  ];
  const RGA_LOOKUP_GROUPS = [
    'Agent','Area Ranges','Business Type','Call Response','Call Type','Card Types','City','Color',
    'Customer Base','Customer Groups','Customer Segment','Customer Types','Design','Diamond Size',
    'E-Commerce Occasion','Event Area','Event Type','Festival Types','Influence By','Issue Voucher Reference',
    'Jewel Loan Products','Job Work Types','Metal Color','Occasion','Old Jewel Item Status','Old Jewel Products',
    'Old Jewel Purchase Type','Order Tracking Reference','Payment Entry Type','Product Description','Product Sizes',
    'Profession','Receipt Entry Type','Receipt Headers','Receipt Voucher Reference','Relation Type','Religion',
    'Retail Purchase Item Status','Sales Type','Salutation','Section','Staff Type','Stock Location',
    'Tray','UPI Payment Types','Vehicle Type','Visit Status','Visitor Type','WhatsApp Group Reference'
  ];
  const RGA_ROLE_MODULES = ['Sales','Estimation','Purchase','Products','Stock & Tagging','Branch Transfer','Chit','Suppliers','Accounts','Reports','Branch Dashboard','CRM','Orders & Repairs','Jewel Loan','Settings'];
  const RGA_ROLE_ACTIONS = ['Create','Edit','Delete','Export CSV','Print','Back-Dated Entry','Edit Access 5 Mins','OTP Approval','UnMask PII','Set Login Hours','Reset Password / PIN','Lock Release'];

  window.glBranches = function() {
    const saved = docs('retail-branch');
    if (saved.length) return saved;
    return [{ id: 'branch-main', kind: 'retail-branch', name: (typeof goldleafContext !== 'undefined' && goldleafContext?.shop_name) || 'Main Branch', code: 'HO-01', isHeadOffice: true, status: 'Active', city: '', state: 'Tamil Nadu', stateCode: '33', _virtual: true }];
  };
  window.glBranchLimit = function() {
    if (typeof window.glShopMultiBranchConfig === 'function') {
      return window.glShopMultiBranchConfig().branchLimit || 1;
    }
    const ctxLim = Number(typeof goldleafContext !== 'undefined' ? (goldleafContext?.branch_limit || goldleafContext?.shop_meta?.branch_limit) : 0);
    if (ctxLim > 0) return ctxLim;
    try {
      const sid = typeof goldleafContext !== 'undefined' ? goldleafContext?.shop_id : '';
      const map = JSON.parse(localStorage.getItem('goldleaf_admin_shop_modules') || '{}');
      const lim = Number(map?.[sid]?.branchLimit || map?.[sid]?.branch_limit || 0);
      if (lim > 0) return lim;
    } catch (_) {}
    return 2;
  };
  window.glActiveBranchId = sessionStorage.getItem('goldleaf-active-branch') || '__ALL__';
  window.glActiveBranchObj = function() {
    const effId = typeof window.glEffectiveActiveBranchId === 'function' ? window.glEffectiveActiveBranchId() : window.glActiveBranchId;
    if (!effId || effId === '__ALL__') return null;
    return window.glBranches().find(b => b.id === effId) || null;
  };
  window.glSetActiveBranch = function(branchId, openHoDash) {
    if (typeof window.glShopHasFeature === 'function' && !window.glShopHasFeature('multi_branch')) {
      window.glActiveBranchId = '__ALL__';
      sessionStorage.setItem('goldleaf-active-branch', '__ALL__');
      return;
    }
    const locked = typeof window.glGetLockedStaffBranch === 'function' ? window.glGetLockedStaffBranch() : null;
    if (locked && branchId !== locked.id) {
      if (typeof say === 'function') say('Your login is restricted to branch: ' + locked.name + '.');
      window.glActiveBranchId = locked.id;
      sessionStorage.setItem('goldleaf-active-branch', locked.id);
      render();
      return;
    }
    window.glIndexExistingRecordIds?.();
    window.glActiveBranchId = branchId || '__ALL__';
    sessionStorage.setItem('goldleaf-active-branch', window.glActiveBranchId);
    const b = window.glActiveBranchObj();
    const isHoAll = window.glActiveBranchId === '__ALL__' || !!(b && b.isHeadOffice);
    if (window.glActiveBranchId === '__ALL__') window.__glHoCounterOnly = false;
    if (typeof say === 'function') {
      say(b && window.glActiveBranchId !== '__ALL__'
        ? ('Switched branch to ' + b.name + ' (' + (b.code || 'BR') + ') · Separate branch data active')
        : '🏛️ Head Office · All Branches Consolidated Dashboard active');
    }
    const curPg = typeof page !== 'undefined' ? String(page || '') : '';
    const keepReportPage = ['Reports', 'All Reports', 'Summary', 'Ledger'].includes(curPg);
    const hasDirtyEntry = !!document.querySelector('form[data-entry-dirty="1"]');
    if (isHoAll && (openHoDash === true || (!keepReportPage && !hasDirtyEntry && curPg !== 'Dashboard')) && typeof go === 'function') {
      go('Dashboard');
      return;
    }
    render();
  };
  window.glOpenAnnouncements = function() {
    if (typeof window.glOpenNotificationsPanel === 'function') return window.glOpenNotificationsPanel('All');
  };

  const RGA_OTP_RULE_KEYS = ['otpTillDiscount','otpMinWastageMc','otpCreditOutstanding','otpSaleCancelDelete','otpSaleEdit','otpChitClose','otpTagEdit','otpChitSettlement','otpBranchIssue','otpChitEntryEdit'];
  window.rgaGetAppConfig = function() {
    const all = (db?.retailDocuments || []).filter(d => d && (d.kind === 'retail-app-config' || d.type === 'retail-app-config'));
    const sorted = all.slice().sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
    const main = all.find(d => d.id === 'retail-app-config-main');
    const merged = Object.assign({ id: 'retail-app-config-main', type: 'retail-app-config', kind: 'retail-app-config', accountType: 'customer' }, ...sorted.slice().reverse(), main || {});
    if (sorted[0] && main && String(sorted[0].updatedAt || '') > String(main.updatedAt || '')) {
      Object.assign(merged, sorted[0], { id: 'retail-app-config-main', kind: 'retail-app-config', type: 'retail-app-config' });
    }
    try {
      const sk = 'gl_pin_cfg_' + ((typeof goldleafContext !== 'undefined' && goldleafContext?.shop_id) || 'default');
      const localPin = JSON.parse(localStorage.getItem(sk) || 'null');
      if (localPin && typeof localPin === 'object') {
        if (localPin.updatedAt && (!merged.updatedAt || String(localPin.updatedAt) >= String(merged.updatedAt))) {
          if (localPin.appLockPin !== undefined) merged.appLockPin = localPin.appLockPin;
          if (localPin.autoLockIdleMins !== undefined) merged.autoLockIdleMins = Number(localPin.autoLockIdleMins) || 0;
          if (typeof localPin.otpMasterEnabled === 'boolean') merged.otpMasterEnabled = localPin.otpMasterEnabled;
          if (localPin.otpRules && typeof localPin.otpRules === 'object') {
            RGA_OTP_RULE_KEYS.forEach(k => { if (typeof localPin.otpRules[k] === 'boolean') merged[k] = localPin.otpRules[k]; });
          }
        } else {
          if (!merged.appLockPin && localPin.appLockPin) merged.appLockPin = localPin.appLockPin;
          if (!Number(merged.autoLockIdleMins) && Number(localPin.autoLockIdleMins) > 0) merged.autoLockIdleMins = Number(localPin.autoLockIdleMins);
          if (merged.otpMasterEnabled === undefined && typeof localPin.otpMasterEnabled === 'boolean') merged.otpMasterEnabled = localPin.otpMasterEnabled;
        }
      }
    } catch (_) {}
    return merged;
  };
  function rgaMirrorPinConfigLocally(cfg) {
    try {
      const sk = 'gl_pin_cfg_' + ((typeof goldleafContext !== 'undefined' && goldleafContext?.shop_id) || 'default');
      const otpRules = {};
      RGA_OTP_RULE_KEYS.forEach(k => { if (typeof cfg[k] === 'boolean') otpRules[k] = cfg[k]; });
      localStorage.setItem(sk, JSON.stringify({
        appLockPin: String(cfg.appLockPin || '').trim(),
        autoLockIdleMins: Math.max(0, Number(cfg.autoLockIdleMins) || 0),
        otpMasterEnabled: !!cfg.otpMasterEnabled,
        otpRules,
        updatedAt: cfg.updatedAt || new Date().toISOString()
      }));
    } catch (_) {}
  }
  function rgaWriteAuthoritativeAppConfig(next) {
    const cleanNext = Object.assign({ accountType: 'customer' }, next, {
      id: 'retail-app-config-main',
      kind: 'retail-app-config',
      type: 'retail-app-config',
      updatedAt: new Date().toISOString()
    });
    if (typeof db !== 'undefined' && Array.isArray(db?.retailDocuments)) {
      db.retailDocuments = db.retailDocuments.filter(d => !d || (d.kind !== 'retail-app-config' && d.type !== 'retail-app-config') || d.id === 'retail-app-config-main');
    }
    saveDoc('retail-app-config', cleanNext);
    rgaMirrorPinConfigLocally(cleanNext);
    return cleanNext;
  }
  window.rgaToggleOtpMaster = function(enabled) {
    const oldCfg = window.rgaGetAppConfig();
    const isOn = !!enabled;
    const next = Object.assign({}, oldCfg, { otpMasterEnabled: isOn });
    if (isOn && !RGA_OTP_RULE_KEYS.some(k => !!next[k])) {
      RGA_OTP_RULE_KEYS.forEach(k => { next[k] = true; });
    }
    rgaWriteAuthoritativeAppConfig(next);
    if (typeof window.rgaMarkPinActivity === 'function') window.rgaMarkPinActivity(true);
    say(isOn ? 'Built-in In-App OTP Master Toggle is now ON.' : 'Built-in In-App OTP Master Toggle turned OFF.');
    render();
  };
  window.rgaToggleOtpRule = function(ruleKey, enabled) {
    if (!RGA_OTP_RULE_KEYS.includes(ruleKey)) return;
    const oldCfg = window.rgaGetAppConfig();
    const next = Object.assign({}, oldCfg, { [ruleKey]: !!enabled });
    rgaWriteAuthoritativeAppConfig(next);
    say((enabled ? 'Enabled ' : 'Disabled ') + ruleKey.replace(/^otp/, '').replace(/([A-Z])/g, ' $1').trim() + ' OTP.');
    render();
  };

  window.rgaSaveRetailConfig = (e, sectionKey) => {
    e.preventDefault();
    const f = e.target;
    const oldCfg = window.rgaGetAppConfig();
    const next = Object.assign({}, oldCfg, { id: 'retail-app-config-main' });
    if (sectionKey === 'app') {
      if (f.elements.oldSilverDeduction) next.oldSilverDeduction = n(f.oldSilverDeduction.value);
      if (f.elements.ewayBillLimit) next.ewayBillLimit = n(f.ewayBillLimit.value || 50000);
      if (f.elements.maxCashReceived) next.maxCashReceived = n(f.maxCashReceived.value || 200000);
      if (f.elements.maxCashPerDay) next.maxCashPerDay = n(f.maxCashPerDay.value || 200000);
      if (f.elements.maxCashPerFy) next.maxCashPerFy = n(f.maxCashPerFy.value || 200000);
      if (f.elements.maxCashPayment) next.maxCashPayment = n(f.maxCashPayment.value || 10000);
      if (f.elements.thermalPrinterSize) next.thermalPrinterSize = f.thermalPrinterSize.value || '3 Inch';
      if (f.elements.thermalPrinterFeed) next.thermalPrinterFeed = n(f.thermalPrinterFeed.value);
      if (f.elements.printConnectionTool) next.printConnectionTool = f.printConnectionTool.value || 'Browser Direct';
      if (f.elements.minDateValidation) next.minDateValidation = f.minDateValidation.value || '';
      if (f.elements.lockDate) next.lockDate = f.lockDate.value || '';
      if (f.elements.autoLockTime) next.autoLockTime = f.autoLockTime.value || '';
      if (f.elements.autoLockIdleMins) next.autoLockIdleMins = Math.max(0, Number(f.elements.autoLockIdleMins.value) || 0);
      if (f.elements.estimateBottomText) next.estimateBottomText = f.estimateBottomText.value.trim();
      if (f.elements.considerReceiptInClosing) next.considerReceiptInClosing = !!f.considerReceiptInClosing.checked;
      if (f.elements.considerReceiptInOpening) next.considerReceiptInOpening = !!f.considerReceiptInOpening.checked;
      if (f.elements.show24kHeader) { next.show24kHeader = !!f.show24kHeader.checked; next.headerRatesCustomized = true; }
      if (f.elements.show22kHeader) { next.show22kHeader = !!f.show22kHeader.checked; next.headerRatesCustomized = true; }
      if (f.elements.showSilverHeader) { next.showSilverHeader = !!f.showSilverHeader.checked; next.headerRatesCustomized = true; }
      if (f.elements.showDiamondRateHeader) { next.showDiamondRateHeader = !!f.showDiamondRateHeader.checked; next.headerRatesCustomized = true; }
      if (f.elements.allowFeedbackBillDownload) next.allowFeedbackBillDownload = !!f.allowFeedbackBillDownload.checked;
      if (f.elements.enableChitAutoPay) next.enableChitAutoPay = !!f.enableChitAutoPay.checked;
      if (f.elements.refMandatoryReceipt) next.refMandatoryReceipt = !!f.refMandatoryReceipt.checked;
      if (f.elements.refMandatoryIssue) next.refMandatoryIssue = !!f.refMandatoryIssue.checked;
    } else if (sectionKey === 'otp') {
      next.otpMasterEnabled = !!f.elements.otpMasterEnabled?.checked;
      RGA_OTP_RULE_KEYS.forEach(k => { next[k] = !!f.elements[k]?.checked; });
    }
    const hist = Array.isArray(oldCfg.history) ? oldCfg.history.slice(0, 29) : [];
    hist.unshift({ at: new Date().toISOString(), by: session?.user?.email || 'owner', section: sectionKey });
    next.history = hist;
    rgaWriteAuthoritativeAppConfig(next);
    if (typeof window.rgaMarkPinActivity === 'function') window.rgaMarkPinActivity(true);
    say((sectionKey === 'otp' ? 'OTP & Security' : 'App & Rules') + ' settings saved.');
    render();
  };
  window.rgaSaveBranch = function(e) {
    e.preventDefault();
    const f = e.target, v = Object.fromEntries(new FormData(f));
    const name = String(v.name || '').trim(), code = String(v.code || '').trim().toUpperCase();
    if (!name || !code) return say('Branch Name and Branch Code are required.');
    const existing = docs('retail-branch');
    const limit = window.glBranchLimit();
    const editId = String(v.id || '').trim();
    if (!editId && existing.length >= limit) return say('Branch limit reached (' + existing.length + ' of ' + limit + ' branches used). Contact Super Admin to increase Allowed Branches.');
    if (existing.some(b => b.id !== editId && String(b.code || '').toUpperCase() === code)) return say('Branch Code ' + code + ' is already in use.');
    const old = editId ? existing.find(b => b.id === editId) : null;
    const hist = Array.isArray(old?.history) ? old.history.slice(0, 20) : [];
    hist.unshift({ at: new Date().toISOString(), by: session?.user?.email || 'owner', action: old ? 'Updated Branch' : 'Created Branch' });
    const mbCfg = typeof window.glShopMultiBranchConfig === 'function' ? window.glShopMultiBranchConfig() : { usersPerBranch: 2 };
    const maxUsersCap = Math.max(1, Number(mbCfg.usersPerBranch) || 2);
    const branchMaxUsers = Math.min(maxUsersCap, Math.max(1, Number(v.maxUsers) || maxUsersCap));
    saveDoc('retail-branch', Object.assign({}, old || {}, {
      id: editId || undefined, name, code,
      gstin: String(v.gstin || '').trim().toUpperCase(),
      phone: String(v.phone || '').trim(),
      address1: String(v.address1 || '').trim(),
      address2: String(v.address2 || '').trim(),
      city: String(v.city || '').trim(),
      state: String(v.state || 'Tamil Nadu').trim(),
      stateCode: String(v.stateCode || '33').trim(),
      pincode: String(v.pincode || '').trim(),
      invoicePrefix: String(v.invoicePrefix || code).trim().toUpperCase(),
      maxUsers: branchMaxUsers,
      description: String(v.description || '').trim(),
      isHeadOffice: !!f.elements.isHeadOffice?.checked,
      status: v.status || 'Active',
      history: hist
    }));
    rgaState.branchEditId = '';
    say('Branch ' + name + ' (' + code + ') saved.');
    render();
  };
  function rgaShopScopeId() {
    return (typeof goldleafContext !== 'undefined' && goldleafContext?.shop_id) || 'default';
  }
  function rgaRolesStorageKey() {
    return 'goldleaf_shop_roles:' + rgaShopScopeId();
  }
  function rgaLoadShopRoles() {
    if (Array.isArray(db?.shopRoles) && db.shopRoles.length) return db.shopRoles.slice();
    try {
      const local = JSON.parse(localStorage.getItem(rgaRolesStorageKey()) || 'null');
      if (Array.isArray(local) && local.length) return local;
    } catch (_) {}
    return [];
  }
  function rgaPersistShopRoles(roles) {
    try { localStorage.setItem(rgaRolesStorageKey(), JSON.stringify(roles)); } catch (_) {}
    if (typeof db === 'object' && db) {
      db.shopRoles = roles;
      if (typeof save === 'function') save();
    }
  }
  window.rgaSaveRole = function(e) {
    e.preventDefault();
    const f = e.target;
    const name = String(f.elements.roleName?.value || '').trim();
    if (!name) return say('Role Name is required.');
    const roles = rgaLoadShopRoles();
    const isAdmin = !!f.elements.isAdmin?.checked;
    const modules = [...f.querySelectorAll('input[name="roleMod"]:checked')].map(el => el.value);
    const actions = [...f.querySelectorAll('input[name="roleAct"]:checked')].map(el => el.value);
    const editIdx = Number(f.elements.editIdx?.value ?? -1);
    const rec = { name, isAdmin, modules: isAdmin ? ['All Modules'] : modules, actions: isAdmin ? ['All Controls'] : actions, updatedAt: new Date().toISOString() };
    if (editIdx >= 0 && editIdx < roles.length) roles[editIdx] = rec;
    else roles.push(rec);
    rgaPersistShopRoles(roles);
    rgaState.roleEditIdx = -1;
    say('Role "' + name + '" saved for this shop.');
    render();
  };
  window.rgaDeleteRole = function(idx) {
    const roles = rgaLoadShopRoles();
    const roleName = roles[idx]?.name || 'this role';
    window.glModalConfirm({
      title: 'Delete Role · ' + roleName + '?',
      message: 'This role and its permission template will be removed.',
      confirmText: 'Delete Role',
      danger: true,
      icon: '🗑️',
      onConfirm: () => {
        roles.splice(idx, 1);
        rgaPersistShopRoles(roles);
        say('Role deleted.');
        render();
      }
    });
  };
  window.glOpenModal = function({ id = 'glCustomModal', icon = '✨', title = 'Confirm', subtitle = '', bodyHtml = '', confirmText = 'Confirm', cancelText = 'Cancel', danger = false, onSubmit }) {
    document.getElementById(id)?.remove();
    const ov = document.createElement('div');
    ov.id = id;
    ov.style.cssText = 'position:fixed;inset:0;z-index:99998;background:rgba(15,24,20,0.62);backdrop-filter:blur(4px);display:grid;place-items:center;padding:16px';
    ov.innerHTML = '<form id="' + id + 'Form" style="background:var(--white,#fff);color:var(--ink,#1e2421);border:1px solid var(--line,#dfd6c3);border-radius:16px;width:min(390px,100%);padding:20px 20px 18px;box-shadow:0 24px 64px rgba(0,0,0,.35);display:grid;gap:12px">'
      + '<div style="display:flex;align-items:flex-start;gap:10px">'
      + '<span style="width:36px;height:36px;border-radius:10px;display:grid;place-items:center;font-size:18px;flex-shrink:0;background:' + (danger ? 'rgba(220,38,38,0.12);color:#dc2626' : 'rgba(212,175,55,0.16);color:#9a6f1f') + '">' + icon + '</span>'
      + '<div style="min-width:0;flex:1"><h3 style="margin:0;font-size:15.5px;font-weight:750;line-height:1.3">' + esc(title) + '</h3>'
      + (subtitle ? '<p class="muted" style="margin:3px 0 0;font-size:12.5px;line-height:1.4">' + esc(subtitle) + '</p>' : '')
      + '</div><button type="button" data-gl-close style="min-height:28px;height:28px;width:28px;padding:0;border-radius:8px;flex-shrink:0">×</button></div>'
      + bodyHtml
      + '<div id="' + id + 'Err" style="color:#dc2626;font-size:12px;font-weight:600;display:none"></div>'
      + '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:4px">'
      + '<button type="button" data-gl-close style="min-height:38px;padding:0 14px">' + esc(cancelText) + '</button>'
      + '<button type="submit" class="' + (danger ? '' : 'primary') + '" style="min-height:38px;padding:0 16px;' + (danger ? 'background:#dc2626;border-color:#dc2626;color:#fff;font-weight:700' : '') + '">' + esc(confirmText) + '</button>'
      + '</div></form>';
    const close = () => { document.removeEventListener('keydown', onKey); ov.remove(); };
    const onKey = ev => { if (ev.key === 'Escape') { ev.preventDefault(); close(); } };
    ov.addEventListener('click', ev => { if (ev.target === ov || ev.target.closest('[data-gl-close]')) close(); });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(ov);
    const form = ov.querySelector('#' + id + 'Form');
    const errEl = ov.querySelector('#' + id + 'Err');
    const firstInput = form.querySelector('input,select,textarea');
    if (firstInput) firstInput.focus();
    form.onsubmit = function(ev) {
      ev.preventDefault();
      const setErr = (msg) => { errEl.textContent = msg; errEl.style.display = msg ? 'block' : 'none'; };
      if (typeof onSubmit === 'function') {
        const res = onSubmit(form, setErr, close);
        if (res !== false) close();
      } else close();
    };
  };
  // Use the universal Promise-based window.glModalConfirm from gl-modal-system.js (never overwrite it!)
  if (typeof window.glModalConfirm !== 'function') {
    window.glModalConfirm = function({ title = 'Confirm Delete', message = 'Are you sure you want to continue?', confirmText = 'Delete', danger = true, icon = '🗑️', onConfirm }) {
      window.glOpenModal({
        id: 'glConfirmModal', icon, title, subtitle: message, confirmText, danger,
        onSubmit: () => { if (typeof onConfirm === 'function') onConfirm(); return true; }
      });
    };
  }
  window.rgaConfirmDel = function(t, id, label = 'record') {
    window.glModalConfirm({
      title: 'Delete ' + label + '?',
      message: 'This ' + label.toLowerCase() + ' will be permanently removed from your showroom settings.',
      confirmText: 'Delete',
      danger: true,
      icon: '🗑️',
      onConfirm: () => rgaDel(t, id)
    });
  };
  window.rgaUserAction = function(id, action) {
    const items = docs('retail-master-item').filter(x => x.masterCat === 'Login Users');
    const u = items.find(x => x.id === id);
    if (!u) return;
    if (action === 'edit') {
      rgaState.masterCat = 'Login Users';
      rgaState.masterEditId = id;
      render();
      return;
    }
    if (action === 'pin') {
      window.glOpenModal({
        id: 'glUserPinModal', icon: '<span style="width:100%;height:100%;border-radius:10px;background:radial-gradient(circle at 30% 25%,#1d382c,#0b1611);border:1px solid #d4af37;display:grid;place-items:center">' + rgaPinBrandCrestSvg(24) + '</span>', title: 'GOLDLEAF · Set / Reset PIN · ' + u.name,
        subtitle: 'Enter a 4 to 6 digit quick unlock PIN (leave blank to remove PIN).',
        bodyHtml: '<label style="display:grid;gap:5px;font-size:12.5px;font-weight:650">Unlock PIN<input name="pin" class="gl-pin-masked" type="' + rgaPinInputType() + '" inputmode="numeric" maxlength="6" autocomplete="off" data-lpignore="true" data-1p-ignore="true" placeholder="••••" value="' + esc(u.userPin || '') + '" style="text-align:center;font-size:20px;letter-spacing:7px;padding:10px;border:1.5px solid #d4af37;border-radius:10px"></label>',
        confirmText: 'Save PIN',
        onSubmit: (form, setErr) => {
          const clean = String(form.elements.pin.value || '').trim();
          if (clean && !/^\d{4,6}$/.test(clean)) { setErr('PIN must be 4 to 6 digits.'); return false; }
          saveDoc('retail-master-item', Object.assign({}, u, { userPin: clean }));
          say(clean ? 'PIN updated for ' + u.name + '.' : 'PIN cleared for ' + u.name + '.');
          render();
          return true;
        }
      });
      return;
    }
    if (action === 'password') {
      window.glModalConfirm({
        icon: '🔐', danger: false, title: 'Reset Password · ' + u.name,
        message: 'Mark password reset for ' + (u.code || u.name) + '?',
        confirmText: 'Reset Password',
        onConfirm: () => {
          saveDoc('retail-master-item', Object.assign({}, u, { lastPasswordResetAt: new Date().toISOString() }));
          say('Password reset recorded for ' + u.name + '.');
          render();
        }
      });
      return;
    }
    if (action === 'hours') {
      window.glOpenModal({
        id: 'glUserHoursModal', icon: '🕒', title: 'Login Hours · ' + u.name,
        subtitle: 'Set allowed daily counter shift window.',
        bodyHtml: '<label style="display:grid;gap:5px;font-size:12.5px;font-weight:650">Allowed Shift Hours<input name="hours" type="text" required placeholder="09:00 - 21:00" value="' + esc(u.loginHours || '09:00 - 21:00') + '" style="padding:9px 11px;border:1px solid var(--line,#ccc);border-radius:9px"></label>',
        confirmText: 'Save Hours',
        onSubmit: (form) => {
          saveDoc('retail-master-item', Object.assign({}, u, { loginHours: String(form.elements.hours.value || '').trim() || '09:00 - 21:00' }));
          say('Login hours updated for ' + u.name + '.');
          render();
          return true;
        }
      });
      return;
    }
    if (action === 'toggleLock') {
      const nextLocked = u.status !== 'Locked';
      saveDoc('retail-master-item', Object.assign({}, u, { status: nextLocked ? 'Locked' : 'Active', extraFlag1: !nextLocked }));
      say(u.name + (nextLocked ? ' locked.' : ' unlocked (Lock Released).'));
      render();
      return;
    }
    if (action === 'logout') {
      window.glModalConfirm({
        icon: '⏏', danger: true, title: 'Force Logout · ' + u.name,
        message: 'Disconnect active sessions for ' + (u.code || u.name) + '?',
        confirmText: 'Force Logout',
        onConfirm: () => {
          saveDoc('retail-master-item', Object.assign({}, u, { forcedLogoutAt: new Date().toISOString() }));
          say('Logout signal recorded for ' + u.name + '.');
          render();
        }
      });
      return;
    }
    if (action === 'delete') {
      window.rgaConfirmDel('retail-master-item', id, 'Login User (' + u.name + ')');
    }
  };
  function rgaPinScopeId() {
    return String((typeof goldleafContext !== 'undefined' && goldleafContext?.shop_id) || (typeof session !== 'undefined' && session?.user?.id) || 'default');
  }
  function rgaPinLastKey() { return 'gl_pin_last_activity_' + rgaPinScopeId(); }
  function rgaPinLockedKey() { return 'gl_pin_locked_' + rgaPinScopeId(); }
  function rgaBioCredKey() {
    const uid = String((typeof session !== 'undefined' && session?.user?.id) || 'local');
    return 'gl_bio_cred_' + rgaPinScopeId() + '_' + uid;
  }
  function rgaB64ToBuf(b64) {
    const pad = '='.repeat((4 - (b64.length % 4)) % 4);
    const bin = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function rgaBufToB64(buf) {
    const arr = new Uint8Array(buf);
    let bin = '';
    for (let i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function rgaBioMetaKey() {
    const uid = String((typeof session !== 'undefined' && session?.user?.id) || 'local');
    return 'gl_bio_meta_' + rgaPinScopeId() + '_' + uid;
  }
  function rgaBioDisabledKey() {
    const uid = String((typeof session !== 'undefined' && session?.user?.id) || 'local');
    return 'gl_bio_off_' + rgaPinScopeId() + '_' + uid;
  }
  window._glNativeBioPending = window._glNativeBioPending || {};
  window.__glNativeBioCallback = function(cbId, ok, msg) {
    const fn = window._glNativeBioPending && window._glNativeBioPending[cbId];
    if (fn) {
      delete window._glNativeBioPending[cbId];
      fn({ ok: !!ok, message: String(msg || '') });
    }
  };
  function rgaNativeBioPrompt(title, subtitle) {
    return new Promise((resolve) => {
      if (!window.GoldleafBiometric || typeof window.GoldleafBiometric.authenticate !== 'function') {
        resolve({ ok: false, message: 'NO_NATIVE_BRIDGE' });
        return;
      }
      const cbId = 'bio_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
      let settled = false;
      const done = (payload) => {
        if (settled) return;
        settled = true;
        clearTimeout(guardTimer);
        if (window._glNativeBioPending) delete window._glNativeBioPending[cbId];
        resolve(payload);
      };
      // Safety guard so Android BiometricPrompt can NEVER hang _glBioPromptBusy permanently
      const guardTimer = setTimeout(() => done({ ok: false, message: 'TIMEOUT' }), 22000);
      window._glNativeBioPending[cbId] = done;
      try {
        window.GoldleafBiometric.authenticate(String(title || 'Goldleaf Fingerprint'), String(subtitle || 'Touch your fingerprint sensor'), cbId);
      } catch (e) {
        done({ ok: false, message: String(e?.message || e || 'ERROR') });
      }
    });
  }
  window._glWinBioCache = window._glWinBioCache || { checked: false, available: false, status: '' };
  window.rgaProbeWindowsNativeBio = async function(force = false) {
    const isMob = /Android|iPhone|iPad|Mobile|GoldleafAPK/i.test(navigator.userAgent || '');
    if (isMob) return { checked: true, available: false, status: 'Mobile' };
    const ttl = window._glWinBioCache?.available ? 30000 : 1500;
    if (!force && window._glWinBioCache?.checked && (Date.now() - (window._glWinBioCache.at || 0) < ttl)) {
      return window._glWinBioCache;
    }
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 1600);
      const res = await fetch('http://127.0.0.1:17655/biometric/status', { signal: ctrl.signal, cache: 'no-store' });
      clearTimeout(t);
      if (res.ok) {
        const j = await res.json();
        window._glWinBioCache = { checked: true, available: !!j?.available, status: String(j?.status || ''), at: Date.now() };
        return window._glWinBioCache;
      }
    } catch (_) {}
    window._glWinBioCache = { checked: true, available: false, status: 'HelperOffline', at: Date.now() };
    return window._glWinBioCache;
  };
  setTimeout(() => { window.rgaProbeWindowsNativeBio?.(false); }, 600);
  function rgaCancelWinNativeBio() {
    if (window._glWinBioCache?.available) {
      fetch('http://127.0.0.1:17655/biometric/cancel', { method: 'POST', keepalive: true }).catch(() => {});
    }
  }
  async function rgaWinNativeBioPrompt(message) {
    const prevBusy = !!window._glBioPromptBusy;
    window._glBioPromptBusy = true;
    try {
      const res = await fetch('http://127.0.0.1:17655/biometric/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: String(message || 'Touch your Fingerprint sensor to unlock Goldleaf ERP') })
      });
      if (!res.ok) return { ok: false, verified: false, result: 'HttpError' };
      return await res.json();
    } catch (e) {
      return { ok: false, verified: false, result: 'Offline', error: String(e?.message || e || '') };
    } finally {
      if (!prevBusy) setTimeout(() => { window._glBioPromptBusy = false; }, 350);
    }
  }
  window.rgaBioStatus = function() {
    const ua = navigator.userAgent || '';
    const isApk = /GoldleafAPK\/|; wv\)/i.test(ua);
    const hasNative = !!(window.GoldleafBiometric && typeof window.GoldleafBiometric.authenticate === 'function');
    let nativeStatus = '';
    if (hasNative) {
      try { nativeStatus = String(window.GoldleafBiometric.getStatus?.() || (window.GoldleafBiometric.isAvailable?.() ? 'AVAILABLE' : 'UNAVAILABLE')); } catch (_) { nativeStatus = 'AVAILABLE'; }
    }
    const nativeWindows = !hasNative && !isApk && !!window._glWinBioCache?.available;
    const webSupported = !!(window.PublicKeyCredential && navigator.credentials && typeof navigator.credentials.create === 'function');
    const supported = hasNative ? (nativeStatus === 'AVAILABLE' || nativeStatus === 'NONE_ENROLLED') : (nativeWindows || webSupported);
    const needsApkUpdate = !hasNative && isApk && !webSupported;
    let credId = '', meta = null, bioDisabled = false;
    try { credId = String(localStorage.getItem(rgaBioCredKey()) || '').trim(); } catch (_) {}
    try { meta = JSON.parse(localStorage.getItem(rgaBioMetaKey()) || 'null'); } catch (_) {}
    try { bioDisabled = localStorage.getItem(rgaBioDisabledKey()) === '1'; } catch (_) {}
    const nativeBioAuto = hasNative && nativeStatus === 'AVAILABLE' && !bioDisabled;
    const enabled = hasNative
      ? nativeBioAuto
      : (nativeWindows ? !!credId : (webSupported && !!credId && credId !== 'NATIVE_ANDROID_BIO' && credId !== 'NATIVE_WIN_BIO'));
    return { supported, enabled, credId: credId || (nativeBioAuto ? 'NATIVE_ANDROID_BIO' : ''), nativeAndroid: hasNative, nativeWindows, nativeStatus, needsApkUpdate, registeredAt: meta?.registeredAt || '', deviceLabel: meta?.deviceLabel || '' };
  };
  window.rgaRegisterBiometricUnlock = async function(isChange = false) {
    const shopTitle = (typeof goldleafContext !== 'undefined' && goldleafContext?.shop_name) || db?.shopName || 'Goldleaf ERP';
    let st = window.rgaBioStatus();
    if (!st.nativeAndroid && !st.nativeWindows) {
      await window.rgaProbeWindowsNativeBio(true);
      st = window.rgaBioStatus();
    }
    if (st.nativeAndroid) {
      if (st.nativeStatus === 'NONE_ENROLLED') {
        say('Please add a Fingerprint in your Android Phone Settings -> Security first, then tap Register Fingerprint here.', { forceModal: true, tone: 'danger' });
        return false;
      }
      const res = await rgaNativeBioPrompt(
        isChange ? 'Change Goldleaf Fingerprint' : 'Register Goldleaf Fingerprint',
        'Touch your phone fingerprint sensor to confirm'
      );
      if (!res.ok) {
        if (!/cancel|negative|pin/i.test(res.message)) say('Fingerprint registration failed: ' + res.message);
        else say('Fingerprint setup cancelled.');
        return false;
      }
      localStorage.setItem(rgaBioCredKey(), 'NATIVE_ANDROID_BIO');
      try { localStorage.removeItem(rgaBioDisabledKey()); } catch (_) {}
      try {
        localStorage.setItem(rgaBioMetaKey(), JSON.stringify({
          registeredAt: new Date().toISOString(),
          deviceLabel: 'Android System Fingerprint'
        }));
      } catch (_) {}
      say(isChange ? '🔄 Android Fingerprint updated for this phone!' : '👆 Android Fingerprint registered! Touch sensor to unlock automatically.');
      render();
      return true;
    }
    if (st.nativeWindows) {
      say('👆 Touch your laptop Fingerprint sensor now…');
      const res = await rgaWinNativeBioPrompt(String(shopTitle).toUpperCase() + ' — Touch your Fingerprint sensor');
      if (!res?.verified) {
        say(res?.result === 'Canceled' ? 'Fingerprint setup cancelled.' : ('Fingerprint not matched (' + (res?.result || 'try again') + ').'));
        return false;
      }
      localStorage.setItem(rgaBioCredKey(), 'NATIVE_WIN_BIO');
      try {
        localStorage.setItem(rgaBioMetaKey(), JSON.stringify({
          registeredAt: new Date().toISOString(),
          deviceLabel: 'Direct Windows Sensor (Zero Popups)'
        }));
      } catch (_) {}
      say(isChange ? '🔄 Direct Fingerprint updated!' : '👆 Direct Fingerprint registered — zero popups!');
      render();
      return true;
    }
    if (!window.PublicKeyCredential || !navigator.credentials) {
      if (st.needsApkUpdate && typeof window.glDownloadApkUpdate === 'function') {
        say('Update Goldleaf Android App (v3) to enable direct Phone Fingerprint Unlock.', { forceModal: true });
        return false;
      }
      say('Fingerprint / Biometric unlock requires Chrome/Edge/Safari over HTTPS or Goldleaf Android App v3+.', { forceModal: true, tone: 'danger' });
      return false;
    }
    try {
      const avail = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable().catch(() => true);
      if (!avail) {
        say('No built-in Fingerprint / Windows Hello sensor detected on this device.', { forceModal: true, tone: 'danger' });
        return false;
      }
      const challenge = new Uint8Array(32);
      crypto.getRandomValues(challenge);
      const uidBytes = new TextEncoder().encode(rgaPinScopeId() + ':' + String((typeof session !== 'undefined' && session?.user?.id) || 'user'));
      const rpId = location.hostname || 'localhost';
      const cred = await navigator.credentials.create({
        publicKey: {
          challenge,
          rp: { name: 'Goldleaf ERP', id: rpId },
          user: {
            id: uidBytes.slice(0, 64),
            name: String((typeof goldleafContext !== 'undefined' && goldleafContext?.shop_name) || 'Goldleaf User'),
            displayName: String((typeof goldleafContext !== 'undefined' && goldleafContext?.shop_name) || 'Goldleaf User')
          },
          pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
          authenticatorSelection: {
            authenticatorAttachment: 'platform',
            userVerification: 'required',
            residentKey: 'discouraged',
            requireResidentKey: false
          },
          hints: ['client-device'],
          timeout: 60000,
          attestation: 'none'
        }
      });
      if (!cred || !cred.rawId) throw new Error('Biometric registration cancelled.');
      const isMob = /Android|iPhone|iPad|Mobile|GoldleafAPK/i.test(navigator.userAgent || '');
      localStorage.setItem(rgaBioCredKey(), rgaBufToB64(cred.rawId));
      try {
        localStorage.setItem(rgaBioMetaKey(), JSON.stringify({
          registeredAt: new Date().toISOString(),
          deviceLabel: isMob ? 'Mobile Biometric Sensor' : 'Laptop Fingerprint / Windows Hello'
        }));
      } catch (_) {}
      say(isChange ? '🔄 Fingerprint / Biometric changed & updated for this device!' : '👆 Fingerprint / Biometric registered for this device!');
      render();
      return true;
    } catch (err) {
      const msg = String(err?.message || err || '');
      if (/cancel|abort|notallowed/i.test(msg)) say('Fingerprint setup cancelled.');
      else say('Could not enable Fingerprint unlock: ' + msg, { forceModal: true, tone: 'danger' });
      return false;
    }
  };
  window.rgaTestBiometricUnlock = async function() {
    let st = window.rgaBioStatus();
    if (!st.nativeAndroid && !st.nativeWindows) {
      await window.rgaProbeWindowsNativeBio(true);
      st = window.rgaBioStatus();
    }
    if (!st.enabled) { say('Register your Fingerprint first.'); return false; }
    if (st.nativeAndroid) {
      const res = await rgaNativeBioPrompt('Test Fingerprint Unlock', 'Touch your phone fingerprint sensor');
      if (res.ok) { say('✅ Android Fingerprint verified! Screen unlock works automatically.'); return true; }
      say('Fingerprint test cancelled.');
      return false;
    }
    if (st.nativeWindows) {
      say('👆 Touch your laptop Fingerprint sensor now…');
      const shopTitle = (typeof goldleafContext !== 'undefined' && goldleafContext?.shop_name) || db?.shopName || 'Goldleaf ERP';
      const res = await rgaWinNativeBioPrompt(String(shopTitle).toUpperCase() + ' — Touch your Fingerprint sensor to verify');
      if (res?.verified) { say('✅ Direct Fingerprint verified — zero popups!'); return true; }
      say('Fingerprint not matched or cancelled.');
      return false;
    }
    try {
      const challenge = new Uint8Array(32);
      crypto.getRandomValues(challenge);
      const assertion = await navigator.credentials.get({
        publicKey: {
          challenge,
          rpId: location.hostname || 'localhost',
          allowCredentials: [{ id: rgaB64ToBuf(st.credId), type: 'public-key', transports: ['internal'] }],
          userVerification: 'required',
          hints: ['client-device'],
          timeout: 60000
        }
      });
      if (!assertion) return false;
      say('✅ Fingerprint verified! Screen unlock is working on this device.');
      return true;
    } catch (_) {
      say('Fingerprint verification cancelled or failed.');
      return false;
    }
  };
  window.rgaDisableBiometricUnlock = function() {
    try { localStorage.removeItem(rgaBioCredKey()); localStorage.removeItem(rgaBioMetaKey()); localStorage.setItem(rgaBioDisabledKey(), '1'); } catch (_) {}
    say('Fingerprint / Biometric unlock turned OFF on this device.');
    render();
  };
  window.rgaUnlockWithBiometric = async function(silentAuto = false) {
    let st = window.rgaBioStatus();
    const isDesktopWin = !st.nativeAndroid && !/Android|iPhone|iPad|Mobile|GoldleafAPK/i.test(navigator.userAgent || '');
    if (isDesktopWin && !st.nativeWindows) {
      await window.rgaProbeWindowsNativeBio(true);
      st = window.rgaBioStatus();
    }
    if (!st.enabled) {
      if (st.nativeAndroid && st.nativeStatus === 'NONE_ENROLLED') {
        const errEl = document.getElementById('glPinLockErr');
        if (errEl) { errEl.style.color = '#b45309'; errEl.textContent = 'Add Fingerprint in Android Settings -> Security, or enter PIN.'; }
      }
      return false;
    }
    if (window._glBioPromptBusy) return false;
    window._glBioPromptBusy = true;
    const errEl = document.getElementById('glPinLockErr');
    try {
      if (errEl) { errEl.style.color = '#0f4c32'; errEl.textContent = '👆 Touch your Fingerprint sensor…'; }
      if (st.nativeAndroid) {
        const res = await rgaNativeBioPrompt('Unlock Goldleaf ERP', 'Touch your phone fingerprint sensor');
        if (!res.ok) {
          if (errEl) {
            errEl.style.color = '#b45309';
            errEl.textContent = '👆 Tap "Unlock with Fingerprint" below or enter PIN.';
          }
          return false;
        }
        document.getElementById('glPinLockOverlay')?.remove();
        try { localStorage.removeItem(rgaPinLockedKey()); } catch (_) {}
        rgaMarkPinActivity(true);
        return true;
      }
      if (st.nativeWindows) {
        const shopTitle = (typeof goldleafContext !== 'undefined' && goldleafContext?.shop_name) || db?.shopName || 'Goldleaf ERP';
        const res = await rgaWinNativeBioPrompt(String(shopTitle).toUpperCase() + ' — Touch your Fingerprint sensor to unlock');
        if (!res?.verified) {
          if (errEl) {
            errEl.style.color = '#dc2626';
            errEl.textContent = res?.result === 'NoMatch'
              ? '👆 Finger not matched — tap 🔒 or place finger firmly again.'
              : (silentAuto ? '👆 Tap 🔒 to scan Fingerprint again, or enter PIN.' : 'Fingerprint cancelled — enter PIN or tap 🔒.');
          }
          return false;
        }
        document.getElementById('glPinLockOverlay')?.remove();
        try {
          localStorage.removeItem(rgaPinLockedKey());
          if (st.credId !== 'NATIVE_WIN_BIO') localStorage.setItem(rgaBioCredKey(), 'NATIVE_WIN_BIO');
        } catch (_) {}
        rgaMarkPinActivity(true);
        return true;
      }
      // Never fall back to Windows Hello / Passkey dialog when registered for direct sensor!
      if (!st.credId || st.credId === 'NATIVE_WIN_BIO' || st.credId === 'NATIVE_ANDROID_BIO') {
        if (errEl) { errEl.style.color = '#b45309'; errEl.textContent = 'Print Helper offline — enter PIN or tap 🔒 to retry.'; }
        return false;
      }
      const challenge = new Uint8Array(32);
      crypto.getRandomValues(challenge);
      const assertion = await navigator.credentials.get({
        publicKey: {
          challenge,
          rpId: location.hostname || 'localhost',
          allowCredentials: [{ id: rgaB64ToBuf(st.credId), type: 'public-key', transports: ['internal'] }],
          userVerification: 'required',
          hints: ['client-device'],
          timeout: 60000
        }
      });
      if (!assertion) return false;
      document.getElementById('glPinLockOverlay')?.remove();
      try { localStorage.removeItem(rgaPinLockedKey()); } catch (_) {}
      rgaMarkPinActivity(true);
      return true;
    } catch (err) {
      if (errEl) {
        errEl.style.color = '#dc2626';
        errEl.textContent = silentAuto ? '' : 'Fingerprint cancelled — enter PIN or tap lock icon.';
      }
      return false;
    } finally {
      window._glBioPromptBusy = false;
    }
  };

  function rgaPinInputType() {
    try {
      return (typeof document !== 'undefined' && document.documentElement && ('webkitTextSecurity' in document.documentElement.style || 'textSecurity' in document.documentElement.style)) ? 'tel' : 'password';
    } catch (_) {
      return 'password';
    }
  }
  window.glPinInputType = rgaPinInputType;
  function rgaPinBrandCrestSvg(size = 46) {
    const fallback = '<svg class="gl-pin-crest-svg" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="glPinRoyalGold" x1="15" y1="10" x2="105" y2="110" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#FCE79C"/><stop offset="45%" stop-color="#D4AF37"/><stop offset="100%" stop-color="#9A711C"/></linearGradient></defs><circle cx="60" cy="60" r="54" stroke="url(#glPinRoyalGold)" stroke-width="2.2" stroke-dasharray="4 2" opacity="0.55"/><polygon points="60,8 96,23 111,60 96,97 60,112 24,97 9,60 24,23" stroke="url(#glPinRoyalGold)" stroke-width="2.5" fill="none"/><path d="M60 20L78 35L60 66L42 35L60 20Z" fill="url(#glPinRoyalGold)"/><path d="M42 35H78M60 20L51 35L60 66L69 35L60 20Z" stroke="#10231B" stroke-width="1.6"/><path d="M58 72C42 72 26 60 24 42C39 43 52 54 58 72Z" fill="url(#glPinRoyalGold)"/><path d="M62 72C78 72 94 60 96 42C81 43 68 54 62 72Z" fill="url(#glPinRoyalGold)"/><path d="M58 88C43 87 31 79 27 65C40 67 51 75 58 88Z" fill="url(#glPinRoyalGold)" opacity="0.88"/><path d="M62 88C77 87 89 79 93 65C80 67 69 75 62 88Z" fill="url(#glPinRoyalGold)" opacity="0.88"/><path d="M60 66V98" stroke="url(#glPinRoyalGold)" stroke-width="3" stroke-linecap="round"/><circle cx="60" cy="101" r="3" fill="#FCE79C"/></svg>';
    const raw = (typeof window !== 'undefined' && window.glBrandLogoSvg)
      ? String(window.glBrandLogoSvg).replace(/glRoyalGold/g, 'glPinRoyalGold').replace(/class="[^"]*"/, 'class="gl-pin-crest-svg"')
      : fallback;
    return raw.replace('<svg ', '<svg width="' + size + '" height="' + size + '" style="width:' + size + 'px!important;height:' + size + 'px!important;max-width:' + size + 'px!important;max-height:' + size + 'px!important;display:block;flex-shrink:0" ');
  }

  function rgaShowPinLockOverlay(pin, securityReason = '') {
    const expectedPin = String(pin || '').trim();
    if (!expectedPin) return;
    try { localStorage.setItem(rgaPinLockedKey(), '1'); } catch (_) {}
    try { document.body?.classList.remove('gl-privacy-masked'); } catch (_) {}
    if (document.getElementById('glPinLockOverlay')) return;
    const isDark = document.documentElement.dataset.theme === 'dark';
    const bioSt = window.rgaBioStatus();
    const dotsPlaceholder = '•'.repeat(Math.max(4, expectedPin.length));
    const ov = document.createElement('div');
    ov.id = 'glPinLockOverlay';
    ov.style.cssText = 'position:fixed;inset:0;z-index:2147483645;background:rgba(11,26,19,0.96);backdrop-filter:blur(12px);display:grid;place-items:center;padding:16px';
    ov.innerHTML = '<form id="glPinUnlockForm" style="background:' + (isDark ? '#18221d' : 'var(--white,#ffffff)') + ';color:' + (isDark ? '#f3efe6' : 'var(--ink,#1e2421)') + ';padding:26px 22px 20px;border-radius:20px;border:2px solid #d4af37;width:min(350px,100%);text-align:center;box-shadow:0 26px 70px rgba(0,0,0,.58)">'
      + '<div id="glLockEmblem" role="button" tabindex="0" title="' + ((bioSt.enabled || bioSt.nativeAndroid) ? 'Tap Logo for Fingerprint Unlock' : 'Goldleaf Security PIN') + '" style="width:68px;height:68px;margin:0 auto 10px;border-radius:18px;background:radial-gradient(circle at 30% 25%,#1d382c 0%,#0b1611 100%);display:inline-flex;align-items:center;justify-content:center;padding:2px;border:1.5px solid #d4af37;box-shadow:0 10px 24px rgba(15,32,24,.34),inset 0 1px 10px rgba(212,175,55,.18);cursor:' + ((bioSt.enabled || bioSt.nativeAndroid || bioSt.supported) ? 'pointer' : 'default') + '">' + rgaPinBrandCrestSvg(62) + '</div>'
      + '<div style="margin:0 0 ' + (securityReason ? '10px' : '16px') + ';padding:10px 14px;border-radius:13px;background:linear-gradient(135deg,#0f3524 0%,#184d35 65%,#1f6144 100%);border:1.5px solid #d4af37;box-shadow:0 8px 20px rgba(15,53,36,.24)">'
      + '<div style="font-family:Georgia,\'Cinzel\',serif;font-size:21px;font-weight:900;letter-spacing:2.4px;color:#fdf2d0;text-transform:uppercase;line-height:1.2">GOLDLEAF</div>'
      + '<div style="font-size:10px;font-weight:750;letter-spacing:2.2px;color:#f3cf75;text-transform:uppercase;margin-top:3px">JEWELLERY ERP</div>'
      + '</div>'
      + (securityReason ? '<div style="margin:0 0 12px;padding:5px 10px;border-radius:999px;background:rgba(212,175,55,0.14);border:1px solid #d4af37;font-size:11px;font-weight:750;color:' + (isDark ? '#fde68a' : '#78350f') + '">🛡 Screen Protected · Enter PIN or Fingerprint</div>' : '')
      + ((bioSt.enabled && bioSt.nativeAndroid) ? '<div style="font-size:11px;font-weight:700;color:' + (isDark ? '#fde68a' : '#0f4c32') + ';margin-bottom:6px">👆 Tap Logo or Button below for Fingerprint</div>' : '')
      + '<div style="font-size:12px;font-weight:750;color:' + (isDark ? '#f3cf75' : '#0f4c32') + ';margin-bottom:8px;letter-spacing:.3px">Enter ' + expectedPin.length + '-Digit PIN</div>'
      + '<input name="pin" class="gl-pin-masked" type="' + rgaPinInputType() + '" inputmode="numeric" pattern="[0-9]*" maxlength="' + Math.max(6, expectedPin.length) + '" autocomplete="off" data-lpignore="true" data-1p-ignore="true" required placeholder="' + dotsPlaceholder + '" style="width:100%;box-sizing:border-box;text-align:center;font-size:26px;font-weight:800;letter-spacing:12px;padding:12px 10px;border:2px solid #d4af37;border-radius:12px;background:' + (isDark ? '#111915' : '#fffdf7') + ';color:' + (isDark ? '#f9f5eb' : '#14251d') + ';box-shadow:0 0 0 4px rgba(212,175,55,.16);margin-bottom:8px;outline:none">'
      + '<div id="glPinLockErr" style="color:#dc2626;font-size:12px;font-weight:650;min-height:18px;margin-bottom:6px"></div>'
      + (bioSt.nativeAndroid && bioSt.enabled ? '<button type="button" id="glAndroidBioBtn" style="margin-bottom:8px;width:100%;min-height:42px;border-radius:11px;font-size:13.5px;font-weight:800;background:linear-gradient(135deg,#0f3d28,#196846);border:1.5px solid #d4af37;color:#fdf2d0;cursor:pointer">👆 Unlock with Fingerprint</button>' : '')
      + '<button type="button" onclick="try{localStorage.removeItem(\'' + rgaPinLockedKey().replace(/'/g, "\\'") + '\');}catch(_){}document.getElementById(\'glPinLockOverlay\')?.remove();window.platformSignOut&&platformSignOut();" style="margin-top:4px;width:100%;min-height:36px;border-radius:9px;font-size:12px;font-weight:650;background:transparent;border:1px solid var(--line,#dfd5c3);color:var(--muted,#64748b);cursor:pointer">↪ Sign Out</button>'
      + '</form>';
    document.body.appendChild(ov);
    const form = ov.querySelector('#glPinUnlockForm');
    const pinInput = form.elements.pin;
    const errEl = ov.querySelector('#glPinLockErr');
    const cfgForUnlock = window.rgaGetAppConfig();
    const staffForUnlock = typeof window.rgaCurrentLoginUser === 'function' ? window.rgaCurrentLoginUser() : null;
    const validPins = [...new Set([expectedPin, String(cfgForUnlock?.appLockPin || '').trim(), String(staffForUnlock?.pin || '').trim()].filter(p => /^\d{4,6}$/.test(p)))];
    const minValidLen = validPins.length ? Math.min(...validPins.map(p => p.length)) : expectedPin.length;
    const maxValidLen = validPins.length ? Math.max(...validPins.map(p => p.length)) : expectedPin.length;
    let unlockedDone = false;
    const tryUnlock = (fromInput) => {
      if (unlockedDone) return true;
      const entered = String(pinInput.value || '').replace(/\D+/g, '').trim();
      if (entered && (entered === expectedPin || validPins.includes(entered))) {
        unlockedDone = true;
        rgaCancelWinNativeBio();
        ov.remove();
        try { localStorage.removeItem(rgaPinLockedKey()); } catch (_) {}
        rgaMarkPinActivity(true);
        return true;
      }
      if (!fromInput || entered.length >= maxValidLen) {
        errEl.style.color = '#dc2626';
        errEl.textContent = 'Incorrect PIN. Please try again.';
        pinInput.value = '';
        pinInput.focus();
      }
      return false;
    };
    const armBio = () => {
      const curBio = window.rgaBioStatus();
      ov.querySelector('#glLockEmblem')?.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        window._glBioPromptBusy = false;
        window.rgaUnlockWithBiometric(false);
      });
      ov.querySelector('#glAndroidBioBtn')?.addEventListener('click', () => {
        window._glBioPromptBusy = false;
        window.rgaUnlockWithBiometric(false);
      });
      if (curBio.enabled) {
        let bioGestureArmed = true;
        // Trigger Fingerprint FIRST immediately; Android native bridge waits for Activity window focus if splash/transition is finishing
        const trigger = () => {
          window.rgaUnlockWithBiometric(true).then((ok) => {
            if (ok) bioGestureArmed = false;
          });
        };
        if (curBio.nativeAndroid) setTimeout(trigger, 180);
        else requestAnimationFrame(trigger);
        ov.addEventListener('pointerdown', (ev) => {
          if (!bioGestureArmed) return;
          if (ev.target === pinInput || ev.target.closest?.('button') || ev.target.closest?.('#glLockEmblem')) return;
          bioGestureArmed = false;
          window.rgaUnlockWithBiometric(true);
        });
      } else {
        setTimeout(() => pinInput?.focus(), 60);
      }
    };
    const isDesktopWin = !bioSt.nativeAndroid && !/Android|iPhone|iPad|Mobile|GoldleafAPK/i.test(navigator.userAgent || '');
    if (isDesktopWin && !window._glWinBioCache?.available && typeof window.rgaProbeWindowsNativeBio === 'function') {
      const prevSavedCred = (() => { try { return localStorage.getItem(rgaBioCredKey()) || ''; } catch (_) { return ''; } })();
      if (prevSavedCred === 'NATIVE_WIN_BIO') {
        window._glWinBioCache = { checked: true, available: true, status: 'Available', at: Date.now() };
        armBio();
      } else {
        window.rgaProbeWindowsNativeBio(true).then(armBio);
      }
    } else {
      armBio();
    }
    const handlePinLiveEntry = () => {
      errEl.textContent = '';
      const clean = String(pinInput.value || '').replace(/\D+/g, '');
      if (pinInput.value !== clean) pinInput.value = clean;
      if (clean.length >= minValidLen) tryUnlock(true);
    };
    pinInput.addEventListener('input', handlePinLiveEntry);
    pinInput.addEventListener('keyup', handlePinLiveEntry);
    pinInput.addEventListener('change', handlePinLiveEntry);
    form.onsubmit = function(ev) {
      ev.preventDefault();
      tryUnlock(false);
    };
  }
  window.rgaForceSecurityPinLock = function(reasonLabel = 'Screen Protection') {
    if (!document.body) return;
    try { document.body.classList.remove('gl-privacy-masked'); } catch (_) {}
    if (document.getElementById('glPinLockOverlay')) return;
    const cfg = window.rgaGetAppConfig();
    const staffUser = typeof window.rgaCurrentLoginUser === 'function' ? window.rgaCurrentLoginUser() : null;
    const existingPin = String(staffUser?.pin || cfg.appLockPin || '').trim();
    if (existingPin) {
      rgaShowPinLockOverlay(existingPin, reasonLabel);
      return;
    }
    try { localStorage.setItem(rgaPinLockedKey(), '1'); } catch (_) {}
    const isDark = document.documentElement.dataset.theme === 'dark';
    const ov = document.createElement('div');
    ov.id = 'glPinLockOverlay';
    ov.dataset.lockMode = 'setup';
    ov.style.cssText = 'position:fixed;inset:0;z-index:2147483645;background:rgba(11,26,19,0.96);backdrop-filter:blur(12px);display:grid;place-items:center;padding:16px';
    ov.innerHTML = '<form id="glPinUnlockForm" style="background:' + (isDark ? '#18221d' : 'var(--white,#ffffff)') + ';color:' + (isDark ? '#f3efe6' : 'var(--ink,#1e2421)') + ';padding:26px 22px 20px;border-radius:20px;border:2px solid #d4af37;width:min(360px,100%);text-align:center;box-shadow:0 26px 70px rgba(0,0,0,.58)">'
      + '<div id="glLockEmblem" style="width:68px;height:68px;margin:0 auto 10px;border-radius:18px;background:radial-gradient(circle at 30% 25%,#1d382c 0%,#0b1611 100%);display:inline-flex;align-items:center;justify-content:center;padding:2px;border:1.5px solid #d4af37;box-shadow:0 10px 24px rgba(15,32,24,.34)">' + rgaPinBrandCrestSvg(62) + '</div>'
      + '<div style="margin:0 0 10px;padding:10px 14px;border-radius:13px;background:linear-gradient(135deg,#0f3524 0%,#184d35 65%,#1f6144 100%);border:1.5px solid #d4af37">'
      + '<div style="font-family:Georgia,\'Cinzel\',serif;font-size:21px;font-weight:900;letter-spacing:2.4px;color:#fdf2d0;text-transform:uppercase;line-height:1.2">GOLDLEAF</div>'
      + '<div style="font-size:10px;font-weight:750;letter-spacing:2.2px;color:#f3cf75;text-transform:uppercase;margin-top:3px">JEWELLERY ERP</div>'
      + '</div>'
      + '<div style="margin:0 0 10px;padding:5px 10px;border-radius:999px;background:rgba(212,175,55,0.14);border:1px solid #d4af37;font-size:11px;font-weight:750;color:' + (isDark ? '#fde68a' : '#78350f') + '">🛡 Screen Protected · Set 4–6 Digit PIN to Unlock</div>'
      + '<input name="pin" class="gl-pin-masked" type="' + rgaPinInputType() + '" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="off" data-lpignore="true" data-1p-ignore="true" required placeholder="••••" style="width:100%;box-sizing:border-box;text-align:center;font-size:26px;font-weight:800;letter-spacing:12px;padding:12px 10px;border:2px solid #d4af37;border-radius:12px;background:' + (isDark ? '#111915' : '#fffdf7') + ';color:' + (isDark ? '#f9f5eb' : '#14251d') + ';margin-bottom:8px;outline:none">'
      + '<div id="glPinLockErr" style="color:#dc2626;font-size:12px;font-weight:650;min-height:18px;margin-bottom:8px"></div>'
      + '<button type="submit" class="primary" style="width:100%;min-height:42px;border-radius:11px;font-size:13.5px;font-weight:800;background:#0f3d28;border:1.5px solid #d4af37;color:#fdf2d0;cursor:pointer">🔒 Save PIN &amp; Unlock</button>'
      + '<button type="button" onclick="try{localStorage.removeItem(\'' + rgaPinLockedKey().replace(/'/g, "\\'") + '\');}catch(_){}document.getElementById(\'glPinLockOverlay\')?.remove();window.platformSignOut&&platformSignOut();" style="margin-top:8px;width:100%;min-height:36px;border-radius:9px;font-size:12px;font-weight:650;background:transparent;border:1px solid var(--line,#dfd5c3);color:var(--muted,#64748b);cursor:pointer">↪ Sign Out</button>'
      + '</form>';
    document.body.appendChild(ov);
    const form = ov.querySelector('#glPinUnlockForm');
    const pinInput = form.elements.pin;
    const errEl = ov.querySelector('#glPinLockErr');
    setTimeout(() => pinInput?.focus(), 40);
    form.onsubmit = function(ev) {
      ev.preventDefault();
      const clean = String(pinInput.value || '').replace(/\D+/g, '').trim();
      if (!/^\d{4,6}$/.test(clean)) {
        errEl.textContent = 'Enter a valid 4 to 6 digit numeric PIN to unlock.';
        pinInput.focus();
        return;
      }
      rgaWriteAuthoritativeAppConfig(Object.assign({}, cfg, { appLockPin: clean }));
      ov.remove();
      try { localStorage.removeItem(rgaPinLockedKey()); } catch (_) {}
      rgaMarkPinActivity(true);
    };
  };
  window.rgaLockAppWithPin = function() {
    const cfg = window.rgaGetAppConfig();
    const existingPin = String(cfg.appLockPin || '').trim();
    if (existingPin) {
      rgaShowPinLockOverlay(existingPin);
      return;
    }
    window.glOpenModal({
      id: 'glSetPinModal', icon: '<span style="width:100%;height:100%;border-radius:10px;background:radial-gradient(circle at 30% 25%,#1d382c,#0b1611);border:1px solid #d4af37;display:grid;place-items:center">' + rgaPinBrandCrestSvg(24) + '</span>', title: 'GOLDLEAF · Set Screen Lock PIN',
      subtitle: 'Create a 4 to 6 digit PIN to lock and unlock your Goldleaf screen.',
      bodyHtml: '<label style="display:grid;gap:5px;font-size:12.5px;font-weight:650">Enter New PIN<input name="pin" class="gl-pin-masked" type="' + rgaPinInputType() + '" inputmode="numeric" maxlength="6" autocomplete="off" data-lpignore="true" required placeholder="••••" style="text-align:center;font-size:22px;letter-spacing:8px;padding:10px;border:1.5px solid #d4af37;border-radius:10px"></label>',
      confirmText: 'Save PIN & Lock Screen',
      onSubmit: (form, setErr) => {
        const clean = String(form.elements.pin.value || '').trim();
        if (!/^\d{4,6}$/.test(clean)) { setErr('Please enter a valid 4 to 6 digit numeric PIN.'); return false; }
        const nextCfg = Object.assign({}, cfg, { id: 'retail-app-config-main', appLockPin: clean });
        saveDoc('retail-app-config', nextCfg);
        rgaMirrorPinConfigLocally(nextCfg);
        setTimeout(() => rgaShowPinLockOverlay(clean), 30);
        return true;
      }
    });
  };
  window.rgaChangeAppPin = function() {
    const cfg = window.rgaGetAppConfig();
    window.glOpenModal({
      id: 'glChangePinModal', icon: '<span style="width:100%;height:100%;border-radius:10px;background:radial-gradient(circle at 30% 25%,#1d382c,#0b1611);border:1px solid #d4af37;display:grid;place-items:center">' + rgaPinBrandCrestSvg(24) + '</span>', title: cfg.appLockPin ? 'GOLDLEAF · Change Screen Lock PIN' : 'GOLDLEAF · Set Screen Lock PIN',
      subtitle: 'Enter a new 4 to 6 digit numeric PIN for screen locking (or leave blank to clear PIN).',
      bodyHtml: '<label style="display:grid;gap:5px;font-size:12.5px;font-weight:650">New 4–6 Digit PIN<input name="pin" class="gl-pin-masked" type="' + rgaPinInputType() + '" inputmode="numeric" maxlength="6" autocomplete="off" data-lpignore="true" placeholder="••••" style="text-align:center;font-size:22px;letter-spacing:8px;padding:10px;border:1.5px solid #d4af37;border-radius:10px"></label>',
      confirmText: 'Save PIN',
      onSubmit: (form, setErr) => {
        const clean = String(form.elements.pin.value || '').trim();
        if (clean && !/^\d{4,6}$/.test(clean)) { setErr('Enter a 4 to 6 digit numeric PIN (or leave blank to disable).'); return false; }
        const nextCfg = Object.assign({}, cfg, { id: 'retail-app-config-main', appLockPin: clean });
        saveDoc('retail-app-config', nextCfg);
        rgaMirrorPinConfigLocally(nextCfg);
        rgaMarkPinActivity(true);
        say(clean ? 'Screen Lock PIN updated.' : 'Screen Lock PIN removed.');
        render();
        return true;
      }
    });
  };

  let rgaLastActivityAt = Date.now();
  let rgaLastMoveX = 0, rgaLastMoveY = 0;
  function rgaReadLastActivityAt() {
    try {
      const saved = Number(localStorage.getItem(rgaPinLastKey()) || 0);
      if (saved > 0) return Math.min(Date.now(), Math.max(saved, rgaLastActivityAt));
    } catch (_) {}
    return rgaLastActivityAt;
  }
  function rgaCheckIdlePinLock() {
    try {
      if (typeof session === 'undefined' || !session || document.getElementById('glPinLockOverlay')) return false;
      const cfg = window.rgaGetAppConfig();
      const pin = String(cfg.appLockPin || '').trim();
      if (!pin) return false;
      // If screen was already locked before reload/resume, immediately re-lock!
      try {
        if (localStorage.getItem(rgaPinLockedKey()) === '1') {
          rgaShowPinLockOverlay(pin);
          return true;
        }
      } catch (_) {}
      const mins = Number(cfg.autoLockIdleMins || 0);
      if (mins <= 0) return false;
      const last = (() => {
        try { const v = Number(localStorage.getItem(rgaPinLastKey()) || 0); return v > 0 ? v : rgaLastActivityAt; } catch (_) { return rgaLastActivityAt; }
      })();
      if ((Date.now() - last) >= mins * 60000) {
        rgaShowPinLockOverlay(pin);
        return true;
      }
    } catch (_) {}
    return false;
  }
  window.rgaMarkPinActivity = function(forceReset = false) {
    if (!forceReset && rgaCheckIdlePinLock()) return;
    rgaLastActivityAt = Date.now();
    try { localStorage.setItem(rgaPinLastKey(), String(rgaLastActivityAt)); } catch (_) {}
  };
  ['keydown', 'touchstart', 'pointerdown', 'mousedown'].forEach(ev => {
    window.addEventListener(ev, () => window.rgaMarkPinActivity(false), { passive: true, capture: true });
  });
  window.addEventListener('mousemove', (e) => {
    if (Math.abs((e.clientX || 0) - rgaLastMoveX) + Math.abs((e.clientY || 0) - rgaLastMoveY) > 28) {
      rgaLastMoveX = e.clientX || 0;
      rgaLastMoveY = e.clientY || 0;
      window.rgaMarkPinActivity(false);
    }
  }, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') rgaCheckIdlePinLock();
  });
  window.addEventListener('focus', () => rgaCheckIdlePinLock());
  window.addEventListener('pageshow', () => rgaCheckIdlePinLock());
  setInterval(rgaCheckIdlePinLock, 2000);
  setTimeout(rgaCheckIdlePinLock, 1200);
  window.rgaSaveMasterItem = (e) => {
    e.preventDefault(); const f = e.target;
    const cat = rgaState.masterCat || 'Ornament Purity';
    const name = f.name.value.trim(); if (!name) return say('Name is required.');
    const oldRec = rgaState.masterEditId ? docs('retail-master-item').find(x => x.id === rgaState.masterEditId) : null;
    saveDoc('retail-master-item', Object.assign({}, oldRec || {}, {
      id: rgaState.masterEditId || undefined,
      masterCat: cat, name,
      code: f.code?.value?.trim() || '',
      metalType: f.metalType?.value || 'Gold',
      valueNum: f.valueNum ? n(f.valueNum.value) : 0,
      extraText: f.extraText?.value?.trim() || '',
      mobile: f.mobile ? f.mobile.value.trim() : (oldRec?.mobile || ''),
      loginHours: f.loginHours ? f.loginHours.value.trim() : (oldRec?.loginHours || ''),
      userPin: f.userPin ? f.userPin.value.trim() : (oldRec?.userPin || ''),
      extraFlag1: !!f.extraFlag1?.checked,
      extraFlag2: !!f.extraFlag2?.checked,
      status: f.status?.value || 'Active'
    }));
    rgaState.masterEditId = '';
    e.target.reset();
    say(cat + ' saved.'); render();
  };
  window.rgaRefreshScannerCameras = async function(requestPerm) {
    const sel = document.getElementById('glSettingsScannerCamSel');
    const stEl = document.getElementById('glSettingsScannerCamStatus');
    if (!sel) return;
    const api = window.glQrScannerSettings;
    if (!api) return;
    if (stEl) stEl.textContent = 'Checking cameras…';
    const cams = await api.listFriendlyCameras(!!requestPerm);
    const pref = api.getPref();
    sel.innerHTML = '<option value="">Auto (Best Main Zoom Lens — Recommended)</option>'
      + cams.map(c => '<option value="' + esc(c.deviceId) + '" ' + (pref.deviceId === c.deviceId ? 'selected' : '') + '>' + esc(c.label) + '</option>').join('');
    if (stEl) {
      stEl.textContent = cams.length
        ? ('✓ ' + cams.length + ' rear camera lens' + (cams.length > 1 ? 'es' : '') + ' detected. Auto selects the primary autofocus zoom lens.')
        : 'Click "Detect Phone Cameras" on mobile to list rear lenses.';
    }
  };
  window.rgaSaveScannerCameraPref = function(patch) {
    const api = window.glQrScannerSettings;
    if (!api) return;
    api.setPref(patch);
    if (typeof say === 'function') say('✓ QR Scanner camera preference saved.');
  };
  window.rgaSaveHwScannerPref = function(patch) {
    const hw = window.glHardwareScanner;
    if (!hw) return;
    hw.setPref(patch);
    if (typeof say === 'function') say('✓ Hardware Barcode / QR Scanner setting saved.');
  };
  window.rgaBuildBarcodeScannerSetupHtml = function(standalone) {
    const hw = window.glHardwareScanner?.getPref?.() || { enabled: true, beep: true, suffix: 'both', connectionMode: 'auto', deviceName: '', lastCode: '' };
    const camZ = Number(window.glQrScannerSettings?.getPref?.()?.zoom || 2.0);
    const serialOn = !!window.glHardwareScanner?.isSerialConnected?.();
    const statusTxt = serialOn
      ? ('🟢 Connected: ' + esc(hw.deviceName || 'USB Serial Scanner'))
      : (hw.enabled
          ? ('🟢 Ready: ' + esc(hw.deviceName ? (hw.deviceName + ' (USB / BT HID)') : 'USB & Bluetooth Plug-and-Scan Active'))
          : '⚪ Hardware Auto-Scan Paused');
    const card = ''
      + '<div class="' + (standalone ? 'panel' : 'rco-field wide') + '" id="glScannerCameraSettingsCard" style="padding:12px 14px;border:1.5px solid rgba(15,76,50,.3);border-radius:12px;background:var(--paper,#faf8f3)">'
      + '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px">'
      + '<div><b style="font-size:13.5px;color:#0f4c32">🔫 Hardware Barcode &amp; QR Scanner (USB + Bluetooth)</b><div style="font-size:11px;color:var(--muted,#5c6962);margin-top:2px">Works with Honeywell, Zebra, TVS, Rugtek, Pegasus &amp; all 1D/2D USB or Bluetooth QR guns.</div></div>'
      + '<span id="glHwScannerBadge" style="font-size:11px;font-weight:800;padding:4px 9px;border-radius:999px;background:#ecfdf5;border:1px solid #0f4c32;color:#0f4c32">' + statusTxt + '</span>'
      + '</div>'
      + '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">'
      + '<button type="button" class="primary" onclick="window.glHardwareScanner&&glHardwareScanner.pairBluetooth().then(()=>render())" style="min-height:34px;padding:4px 12px;font-size:12px;font-weight:750;border-radius:8px">📶 Pair Bluetooth Scanner</button>'
      + '<button type="button" onclick="window.glHardwareScanner&&glHardwareScanner.connectUsbSerial().then(()=>render())" style="min-height:34px;padding:4px 12px;font-size:12px;font-weight:750;border-radius:8px">🔌 Connect USB / Serial Scanner</button>'
      + '<button type="button" onclick="document.getElementById(\'glHwScannerTestInput\')?.focus()" style="min-height:34px;padding:4px 11px;font-size:12px;font-weight:750;border-radius:8px">🧪 Test Hardware Scan</button>'
      + '</div>'
      + '<div class="rco-grid" style="margin-bottom:8px">'
      + '<label class="rco-field"><span>Connection Mode</span><select onchange="rgaSaveHwScannerPref({connectionMode:this.value})">'
      + [['auto', 'Auto (USB + Bluetooth HID Plug & Scan)'], ['usb-hid', 'USB Barcode / QR Scanner (HID)'], ['bt-hid', 'Bluetooth Barcode / QR Scanner (HID)'], ['usb-serial', 'USB Serial / Virtual COM (Web Serial)']].map(([v, l]) => '<option value="' + v + '" ' + (hw.connectionMode === v ? 'selected' : '') + '>' + l + '</option>').join('')
      + '</select></label>'
      + '<label class="rco-field"><span>Scanner Auto-Submit Key</span><select onchange="rgaSaveHwScannerPref({suffix:this.value})">'
      + [['both', 'Enter or Tab (Universal — Recommended)'], ['enter', 'Enter Key Only (CR/LF)'], ['tab', 'Tab Key Only']].map(([v, l]) => '<option value="' + v + '" ' + (hw.suffix === v ? 'selected' : '') + '>' + l + '</option>').join('')
      + '</select></label>'
      + '</div>'
      + '<div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:9px;font-size:12px;font-weight:650">'
      + '<label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer"><input type="checkbox" ' + (hw.enabled ? 'checked' : '') + ' onchange="rgaSaveHwScannerPref({enabled:this.checked});render()"><span>Enable Hands-Free Auto-Entry on Sales, Estimation &amp; Stock Audit</span></label>'
      + '<label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer"><input type="checkbox" ' + (hw.beep ? 'checked' : '') + ' onchange="rgaSaveHwScannerPref({beep:this.checked})"><span>Confirmation Beep on Scan</span></label>'
      + '</div>'
      + '<div style="padding:8px 10px;border-radius:9px;background:var(--white,#fff);border:1px dashed #b88728;margin-bottom:11px">'
      + '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">'
      + '<input id="glHwScannerTestInput" data-gl-no-ac="1" type="text" placeholder="Click here &amp; pull trigger on USB / Bluetooth scanner to test…" onkeydown="if(event.key===\'Enter\'){event.preventDefault();window.glHardwareScanner&&glHardwareScanner.simulateTest(this.value);}" style="flex:1 1 200px;min-height:34px;height:34px;padding:4px 9px;border-radius:8px;font-size:12px">'
      + '<button type="button" onclick="const v=document.getElementById(\'glHwScannerTestInput\')?.value;window.glHardwareScanner&&glHardwareScanner.simulateTest(v||\'GL-1024\')" style="min-height:34px;height:34px;padding:0 11px;font-size:11.5px;font-weight:750;border-radius:8px">Verify</button>'
      + '</div>'
      + '<div id="glHwScannerTestResult" style="font-size:11.2px;font-weight:750;margin-top:5px;color:var(--muted,#5c6962)">'
      + (hw.lastCode ? ('Last scanned tag: ' + esc(hw.lastCode)) : 'Plug in any USB scanner or pair a Bluetooth scanner (HID mode) — it works immediately with zero drivers!')
      + '</div></div>'
      + '<div style="padding-top:9px;border-top:1px solid var(--line,#ddd4c3)">'
      + '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px">'
      + '<b style="font-size:12.5px;color:#0f4c32">📷 Phone / Laptop Camera QR Scanner (Auto Main Zoom Lens)</b>'
      + '<div style="display:flex;gap:6px;flex-wrap:wrap">'
      + '<button type="button" onclick="rgaRefreshScannerCameras(true)" style="min-height:30px;padding:3px 9px;font-size:11.5px;font-weight:750">🔍 Detect Cameras</button>'
      + '<button type="button" onclick="window.openQrScanner&&openQrScanner({title:\'Test Camera QR Scanner\',onScan:c=>say(\'✓ Instant Catch: \'+c)})" style="min-height:30px;padding:3px 9px;font-size:11.5px;font-weight:750">🧪 Test Camera</button>'
      + '</div></div>'
      + '<div class="rco-grid" style="margin-bottom:4px">'
      + '<label class="rco-field"><span>Scanner Rear Lens</span><select id="glSettingsScannerCamSel" onchange="rgaSaveScannerCameraPref({deviceId:this.value})"><option value="">Auto (Best Main Zoom Lens — Recommended)</option></select></label>'
      + '<label class="rco-field"><span>Default Tag Scan Zoom</span><select onchange="rgaSaveScannerCameraPref({zoom:Number(this.value)||2.0})">'
      + [[1.5, '1.5x (Medium Tags)'], [2, '2.0x (Recommended · 15×15 / 20×20mm Tags)'], [2.5, '2.5x (Small Tags)'], [3.5, '3.5x (Ultra-Small Tags)']].map(([zv, lbl]) => '<option value="' + zv + '" ' + (Math.abs(camZ - zv) < 0.2 ? 'selected' : '') + '>' + lbl + '</option>').join('')
      + '</select></label>'
      + '</div>'
      + '<small id="glSettingsScannerCamStatus" class="muted">Auto-selects your phone\'s primary zooming rear lens for 15×15mm and 20×20mm jewellery tags.</small>'
      + '</div></div>';
    if (window.glIsMobileAppOrPhone && window.glIsMobileAppOrPhone()) {
      // Phone: Camera QR first; USB / Serial (Windows desktop only) hidden
      let mob = card
        .replace(/<button[^>]*connectUsbSerial[\s\S]*?<\/button>/, '')
        .replace(/<option value="usb-serial"[^>]*>[^<]*<\/option>/, '');
      const camIdx = mob.indexOf('<div style="padding-top:9px;border-top:1px solid var(--line,#ddd4c3)">');
      const hwIdx = mob.indexOf('<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">');
      if (camIdx > 0 && hwIdx > 0 && camIdx > hwIdx) {
        const head = mob.slice(0, hwIdx);
        const hwBlock = mob.slice(hwIdx, camIdx);
        const camBlock = mob.slice(camIdx).replace('padding-top:9px;border-top:1px solid var(--line,#ddd4c3)', 'padding-bottom:9px;margin-bottom:9px;border-bottom:1px solid var(--line,#ddd4c3)');
        const tail = '</div>';
        const camNoTail = camBlock.endsWith(tail + '</div>') ? camBlock.slice(0, -tail.length) : camBlock;
        mob = head + camNoTail + hwBlock + tail;
      }
      return mob;
    }
    return card;
  };
  function rgaMastersView() {
    const cat = rgaState.masterCat || 'Ornament Purity';
    const inSettingsRail = (typeof page !== 'undefined' && page === 'Settings' && !!rgaState.settingsActive);
    const tabsHtml = inSettingsRail ? '' : ('<div class="rco-tabs" style="margin-bottom:12px;flex-wrap:wrap">' + RGA_MASTER_TABS.map(t => '<button type="button" class="' + (cat === t ? 'active' : '') + '" onclick="if(typeof page!==\'undefined\'&&page===\'Settings\'&&window.rgaOpenSetting){rgaOpenSetting(\'' + t + '\',\'' + t + '\');}else{rgaState.masterCat=\'' + t + '\';rgaState.masterEditId=\'\';render();}">' + esc(t) + '</button>').join('') + '</div>');

    if (cat === 'App & Rules') {
      const cfg = window.rgaGetAppConfig();
      return tabsHtml + '<form onsubmit="rgaSaveRetailConfig(event,\'app\')" class="rco-section-card"><h3>App Settings, Cash Limits, Printing &amp; Mandatory References</h3><div class="rco-grid">'
        + '<label class="rco-field"><span>Old Jewel Silver Deduction (₹/g)</span><input name="oldSilverDeduction" type="number" step=".01" value="' + esc(cfg.oldSilverDeduction ?? 0) + '"></label>'
        + '<label class="rco-field"><span>E-Way Bill Limit (₹)</span><input name="ewayBillLimit" type="number" step="1" value="' + esc(cfg.ewayBillLimit ?? 50000) + '"></label>'
        + '<label class="rco-field"><span>Max Received Cash / Bill (₹)</span><input name="maxCashReceived" type="number" step="1" value="' + esc(cfg.maxCashReceived ?? 200000) + '"></label>'
        + '<label class="rco-field"><span>Max Cash / Ledger / Day (₹)</span><input name="maxCashPerDay" type="number" step="1" value="' + esc(cfg.maxCashPerDay ?? 200000) + '"></label>'
        + '<label class="rco-field"><span>Max Cash / Ledger / FY (₹)</span><input name="maxCashPerFy" type="number" step="1" value="' + esc(cfg.maxCashPerFy ?? 200000) + '"></label>'
        + '<label class="rco-field"><span>Max Payment Cash (₹)</span><input name="maxCashPayment" type="number" step="1" value="' + esc(cfg.maxCashPayment ?? 10000) + '"></label>'
        + '<label class="rco-field"><span>Default Thermal Printer Size</span><select name="thermalPrinterSize">' + opts(['2 Inch','3 Inch','4 Inch','Custom'], cfg.thermalPrinterSize || '3 Inch') + '</select></label>'
        + '<label class="rco-field"><span>Print Connection Tool</span><select name="printConnectionTool">' + opts(['Browser Direct','QZ Tray','JSPM (JSPrintManager)'], cfg.printConnectionTool || 'Browser Direct') + '</select></label>'
        + '<label class="rco-field"><span>Thermal Feed Size (lines)</span><input name="thermalPrinterFeed" type="number" min="0" max="20" step="1" value="' + esc(cfg.thermalPrinterFeed ?? 3) + '"></label>'
        + '<label class="rco-field"><span>Min Date Validation</span><input name="minDateValidation" type="date" value="' + esc(cfg.minDateValidation || '') + '"></label>'
        + '<label class="rco-field"><span>Global Lock Date</span><input name="lockDate" type="date" value="' + esc(cfg.lockDate || '') + '"></label>'
        + '<label class="rco-field"><span>Auto Lock Schedule Time</span><input name="autoLockTime" type="time" value="' + esc(cfg.autoLockTime || '') + '"></label>'
        + '<label class="rco-field"><span>Screen Lock PIN Timeout (Idle)</span><select name="autoLockIdleMins">' + [[0,'Off (Manual Lock Only)'],[1,'1 Minute'],[2,'2 Minutes'],[5,'5 Minutes'],[10,'10 Minutes'],[15,'15 Minutes'],[30,'30 Minutes'],[60,'60 Minutes']].map(([v,lbl]) => '<option value="' + v + '" ' + (Number(cfg.autoLockIdleMins || 0) === v ? 'selected' : '') + '>' + lbl + '</option>').join('') + '</select></label>'
        + '<div class="rco-field" style="justify-content:flex-end;gap:6px"><button type="button" onclick="rgaChangeAppPin()" style="min-height:38px">🔐 ' + (cfg.appLockPin ? 'Change / Clear Lock PIN' : 'Set Screen Lock PIN') + '</button>'
        + (window.rgaBioStatus?.().supported
          ? (window.rgaBioStatus().enabled
            ? '<button type="button" onclick="rgaRegisterBiometricUnlock(true)" style="min-height:38px;border-color:#0f4c32;color:#0f4c32;font-weight:700">🔄 Change Fingerprint</button><button type="button" onclick="rgaDisableBiometricUnlock()" style="min-height:38px;color:#b91c1c;border-color:rgba(220,38,38,.35);font-weight:700">🔴 Turn Off Fingerprint</button>'
            : '<button type="button" onclick="rgaRegisterBiometricUnlock(false)" style="min-height:38px;font-weight:700">👆 Register Fingerprint</button>')
          : (window.rgaBioStatus?.().needsApkUpdate
            ? '<a href="https://github.com/gengadharan28-collab/goldleaf-jewellery-ledger/raw/main/Goldleaf-ERP-v12.apk" style="display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:38px;padding:6px 12px;border-radius:9px;background:linear-gradient(135deg,#0f3d28,#196846);color:#ffffff;border:1.5px solid #d4af37;font-size:12.5px;font-weight:750;text-decoration:none">📲 Download Android App (v12)</a>'
            : ''))
        + '</div>'
        + '<label class="rco-field wide"><span>Default Estimation Bottom Margin Text</span><input name="estimateBottomText" value="' + esc(cfg.estimateBottomText || '') + '" placeholder="e.g. Valid for today only · Subject to metal rate change"></label>'
        + '<div class="rco-field wide" style="padding:10px 12px;border:1px solid var(--line,#e2dccf);border-radius:10px;background:var(--paper,#faf8f3)"><span style="font-weight:750;margin-bottom:6px;display:block">📊 Top Header Rate Display (Desktop &amp; Mobile)</span><div class="rco-check-row">'
        + '<label><input name="show24kHeader" type="checkbox" ' + ((cfg.headerRatesCustomized ? cfg.show24kHeader : true) ? 'checked' : '') + '> Show 24K Gold Rate</label>'
        + '<label><input name="show22kHeader" type="checkbox" ' + ((cfg.headerRatesCustomized ? cfg.show22kHeader : true) ? 'checked' : '') + '> Show 22K Gold Rate</label>'
        + '<label><input name="showSilverHeader" type="checkbox" ' + ((cfg.headerRatesCustomized ? cfg.showSilverHeader : true) ? 'checked' : '') + '> Show Silver Rate</label>'
        + '<label><input name="showDiamondRateHeader" type="checkbox" ' + (cfg.showDiamondRateHeader ? 'checked' : '') + '> Show Diamond Rate</label>'
        + '</div><small class="muted">Exactly the rates checked here are displayed in the top bar on both desktop &amp; mobile.</small></div>'
        + (typeof window.rgaBuildBarcodeScannerSetupHtml === 'function' ? window.rgaBuildBarcodeScannerSetupHtml(false) : '')
        + '<div class="rco-field wide"><div class="rco-check-row">'
        + '<label><input name="considerReceiptInClosing" type="checkbox" ' + (cfg.considerReceiptInClosing ? 'checked' : '') + '> Consider Receipt Voucher in closing stock avg rate</label>'
        + '<label><input name="considerReceiptInOpening" type="checkbox" ' + (cfg.considerReceiptInOpening ? 'checked' : '') + '> Consider Receipt Voucher in opening stock avg rate</label>'
        + '<label><input name="allowFeedbackBillDownload" type="checkbox" ' + (cfg.allowFeedbackBillDownload ? 'checked' : '') + '> Allow customer bill download from feedback link</label>'
        + '<label><input name="enableChitAutoPay" type="checkbox" ' + (cfg.enableChitAutoPay ? 'checked' : '') + '> Enable Chit Auto Pay</label>'
        + '<label><input name="refMandatoryReceipt" type="checkbox" ' + (cfg.refMandatoryReceipt ? 'checked' : '') + '> Receipt Voucher: Reference mandatory</label>'
        + '<label><input name="refMandatoryIssue" type="checkbox" ' + (cfg.refMandatoryIssue ? 'checked' : '') + '> Issue Voucher: Reference mandatory</label>'
        + '</div></div></div><div class="right" style="margin-top:12px"><button type="submit" class="primary">Save App &amp; Rules</button></div></form>';
    }

    if (cat === 'OTP & Security') {
      const cfg = window.rgaGetAppConfig();
      const pendingOtpCount = typeof window.glOtpRequests === 'function' ? window.glOtpRequests().filter(r => r.status === 'Pending').length : 0;
      const sw = (k, lbl) => '<label style="display:flex;align-items:center;gap:8px;padding:8px 10px;border:1px solid var(--line,#ddd);border-radius:8px;cursor:pointer"><input name="' + k + '" type="checkbox" ' + (cfg[k] ? 'checked' : '') + ' onchange="rgaToggleOtpRule(\'' + k + '\',this.checked)"><span>' + lbl + '</span></label>';
      return tabsHtml + '<form onsubmit="rgaSaveRetailConfig(event,\'otp\')" class="rco-section-card">'
        + '<div class="rco-toolbar" style="padding:0;margin-bottom:10px"><div><h3>🔐 Built-in In-App OTP &amp; Admin Approval Controls</h3><p class="muted">When enabled, protected staff edits/deletions generate an in-app 6-digit OTP and send an instant Allow / Deny approval modal to Shop Admin devices.</p></div>'
        + '<button type="button" class="primary" onclick="rgaOpenSetting(\'OTP Approvals\',\'OTP Approvals & History\')">📋 OTP Approvals &amp; History' + (pendingOtpCount ? ' (' + pendingOtpCount + ' Pending)' : '') + '</button></div>'
        + '<label style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 14px;border:1.5px solid ' + (cfg.otpMasterEnabled ? '#059669' : '#d4af37') + ';border-radius:11px;background:' + (cfg.otpMasterEnabled ? 'rgba(16,185,129,0.08)' : 'rgba(212,175,55,0.08)') + ';margin-bottom:12px;cursor:pointer">'
        + '<span><b style="font-size:13.5px">Master Toggle: Enable Built-in In-App OTP &amp; Admin Approval</b><br><small class="muted">Status: <b style="color:' + (cfg.otpMasterEnabled ? '#059669' : '#b45309') + '">' + (cfg.otpMasterEnabled ? 'ENABLED (Active on Edit / Delete / Approvals)' : 'OFF') + '</b> · Switching ON saves immediately &amp; enables Built-in App OTP.</small></span>'
        + '<input name="otpMasterEnabled" type="checkbox" ' + (cfg.otpMasterEnabled ? 'checked' : '') + ' onchange="rgaToggleOtpMaster(this.checked)"></label>'
        + '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:8px;margin-top:6px">'
        + sw('otpTillDiscount', 'Sale Bill · Till Discount OTP')
        + sw('otpMinWastageMc', 'Sale Bill · Min Wastage / MC OTP')
        + sw('otpCreditOutstanding', 'Sale Bill · Credit Sale With Outstanding')
        + sw('otpSaleCancelDelete', 'Sale Bill · Cancel & Delete OTP')
        + sw('otpSaleEdit', 'Sale Bill · Edit OTP')
        + sw('otpChitClose', 'Sale Bill · Chit Close OTP')
        + sw('otpTagEdit', 'Tagging · Tag Edit & Delete OTP')
        + sw('otpChitSettlement', 'Chit Mapping · Settlement OTP')
        + sw('otpBranchIssue', 'Issue Voucher · Branch Issued OTP')
        + sw('otpChitEntryEdit', 'Chit Entry · Edit / Delete / Cancel OTP')
        + '</div><div class="right" style="margin-top:12px"><button type="submit" class="primary">Save OTP Rules</button></div></form>';
    }

    const items = docs('retail-master-item').filter(x => x.masterCat === cat);
    const ed = rgaState.masterEditId ? items.find(x => x.id === rgaState.masterEditId) : null;
    let fieldsHtml = '';
    if (cat === 'Ornament Purity') {
      fieldsHtml = '<label class="rco-field"><span>Purity Name *</span><input name="name" required placeholder="e.g. 22K 916 Hallmark" value="' + esc(ed?.name || '') + '"></label>'
        + '<label class="rco-field"><span>Metal</span><select name="metalType">' + opts(['Gold','Silver','Platinum','Diamond'], ed?.metalType || 'Gold') + '</select></label>'
        + '<label class="rco-field"><span>Touch / Fineness %</span><input name="valueNum" type="number" step=".01" placeholder="91.60" value="' + esc(ed?.valueNum || 91.6) + '"></label>'
        + '<label class="rco-field"><span>Display Code</span><input name="code" placeholder="916 / 750 / 925" value="' + esc(ed?.code || '') + '"></label>';
    } else if (cat === 'Tax Groups') {
      fieldsHtml = '<label class="rco-field"><span>Tax Group Name *</span><input name="name" required placeholder="e.g. GST 3% Jewellery" value="' + esc(ed?.name || '') + '"></label>'
        + '<label class="rco-field"><span>Total Tax %</span><input name="valueNum" type="number" step=".01" value="' + esc(ed?.valueNum ?? 3) + '"></label>'
        + '<label class="rco-field"><span>Default HSN / SAC</span><input name="code" placeholder="7113 / 7114 / 9988" value="' + esc(ed?.code || '7113') + '"></label>'
        + '<label class="rco-field"><span>Split Note (CGST+SGST)</span><input name="extraText" placeholder="1.5% CGST + 1.5% SGST" value="' + esc(ed?.extraText || '1.5% + 1.5%') + '"></label>';
    } else if (cat === 'Other Charges' || cat === 'Expense Types') {
      fieldsHtml = '<label class="rco-field"><span>' + esc(cat.slice(0, -1)) + ' Name *</span><input name="name" required placeholder="e.g. Hallmark / Cert / EB Bill" value="' + esc(ed?.name || '') + '"></label>'
        + '<label class="rco-field"><span>Default Amount ₹</span><input name="valueNum" type="number" step=".01" value="' + esc(ed?.valueNum || 0) + '"></label>'
        + '<label class="rco-field"><span>Ledger Group</span><input name="extraText" placeholder="Direct / Indirect Expenses" value="' + esc(ed?.extraText || 'Indirect Expenses') + '"></label>'
        + '<label class="rco-field"><span>Code / HSN</span><input name="code" placeholder="Optional code" value="' + esc(ed?.code || '') + '"></label>';
    } else if (cat === 'Branches & Counters') {
      fieldsHtml = '<label class="rco-field"><span>Branch / Counter Name *</span><input name="name" required placeholder="e.g. Ground Floor Gold Counter" value="' + esc(ed?.name || '') + '"></label>'
        + '<label class="rco-field"><span>Counter Code</span><input name="code" placeholder="CTR-01" value="' + esc(ed?.code || '') + '"></label>'
        + '<label class="rco-field"><span>City / Location</span><input name="extraText" placeholder="Main Showroom" value="' + esc(ed?.extraText || '') + '"></label>'
        + '<label class="rco-field"><span>Metal Focus</span><select name="metalType">' + opts(['All','Gold','Silver','Diamond','Cash Desk'], ed?.metalType || 'All') + '</select></label>';
    } else if (cat === 'Employees & Teams') {
      fieldsHtml = '<label class="rco-field"><span>Employee / Staff Name *</span><input name="name" required placeholder="e.g. Ravi Kumar" value="' + esc(ed?.name || '') + '"></label>'
        + '<label class="rco-field"><span>Staff Code</span><input name="code" placeholder="EMP-01" value="' + esc(ed?.code || '') + '"></label>'
        + '<label class="rco-field"><span>Role / Counter</span><input name="extraText" placeholder="Sales Executive · Counter 1" value="' + esc(ed?.extraText || '') + '"></label>'
        + '<label class="rco-field"><span>Monthly Target (g)</span><input name="valueNum" type="number" step=".1" value="' + esc(ed?.valueNum || 0) + '"></label>';
    } else if (cat === 'Numbering & Thresholds') {
      const sampleNo = (ed?.code || 'INV-') + String(ed?.valueNum || 1000).padStart(4, '0');
      fieldsHtml = '<label class="rco-field"><span>Document Type (35 Series) *</span><select name="name" required>' + opts(RGA_THRESHOLD_SERIES, ed?.name || 'Sale Bill') + '</select></label>'
        + '<label class="rco-field"><span>Prefix</span><input name="code" placeholder="e.g. INV- / Q- / ORD-" value="' + esc(ed?.code || '') + '"></label>'
        + '<label class="rco-field"><span>Starting / Next Number (Default: 1000)</span><input name="valueNum" type="number" min="1" step="1" value="' + esc(ed?.valueNum || 1000) + '"></label>'
        + '<label class="rco-field"><span>Date Format / Suffix / Padding</span><input name="extraText" placeholder="e.g. 4 digits (Preview: ' + esc(sampleNo) + ')" value="' + esc(ed?.extraText || '4 digits') + '"></label>';
    } else if (cat === 'Print Footer Templates') {
      fieldsHtml = '<label class="rco-field"><span>Module Name *</span><select name="name" required>' + opts(['SALE BILL','SALE BILL RETURN','ESTIMATION','REPAIR','ORDER TRACKING','JEWEL LOAN','CHIT RECEIPT','PURCHASE BILL','RECEIPT VOUCHER','ISSUE VOUCHER'], ed?.name || 'SALE BILL') + '</select></label>'
        + '<label class="rco-field wide"><span>Footer Template Text</span><textarea name="extraText" rows="2" placeholder="Terms & conditions printed at the bottom of bills...">' + esc(ed?.extraText || '') + '</textarea></label>';
    } else if (cat === 'Voucher Types') {
      fieldsHtml = '<label class="rco-field"><span>Voucher Type Name *</span><input name="name" required placeholder="e.g. B2B Tax Invoice" value="' + esc(ed?.name || '') + '"></label>'
        + '<label class="rco-field"><span>Prefix / Format</span><input name="code" placeholder="e.g. B2B-26-" value="' + esc(ed?.code || '') + '"></label>'
        + '<label class="rco-field"><span>Next No</span><input name="valueNum" type="number" min="1" step="1" value="' + esc(ed?.valueNum || 1) + '"></label>'
        + '<label class="rco-field"><span>Entry Type / Ledger</span><input name="extraText" placeholder="Sale Bill · Sales Accounts" value="' + esc(ed?.extraText || '') + '"></label>'
        + '<label class="rco-check"><input name="extraFlag1" type="checkbox" ' + (ed?.extraFlag1 ? 'checked' : '') + '> Is B2B Bill</label>';
    } else if (cat === 'Repair Services') {
      fieldsHtml = '<label class="rco-field"><span>Service Name *</span><input name="name" required placeholder="e.g. Polishing / Soldering / Stone Fixing" value="' + esc(ed?.name || '') + '"></label>'
        + '<label class="rco-field"><span>Ornaments Type</span><select name="metalType">' + opts(['Gold','Silver','Diamond','Platinum','All'], ed?.metalType || 'Gold') + '</select></label>'
        + '<label class="rco-field"><span>GST %</span><input name="valueNum" type="number" step=".01" value="' + esc(ed?.valueNum ?? 18) + '"></label>'
        + '<label class="rco-field"><span>Default Fare / Notes</span><input name="extraText" placeholder="e.g. ₹ 150 per piece" value="' + esc(ed?.extraText || '') + '"></label>'
        + '<label class="rco-check"><input name="extraFlag1" type="checkbox" ' + (ed?.extraFlag1 ? 'checked' : '') + '> Count required</label>'
        + '<label class="rco-check"><input name="extraFlag2" type="checkbox" ' + (ed?.extraFlag2 ? 'checked' : '') + '> Weight required</label>';
    } else if (cat === 'Lookups & Dropdowns') {
      fieldsHtml = '<label class="rco-field"><span>Lookup Group (49 Groups) *</span><select name="extraText" required>' + opts(RGA_LOOKUP_GROUPS, ed?.extraText || 'Tray') + '</select></label>'
        + '<label class="rco-field"><span>Lookup Value *</span><input name="name" required placeholder="e.g. Tray A1 / Bridal / VIP" value="' + esc(ed?.name || '') + '"></label>'
        + '<label class="rco-field"><span>Short Code</span><input name="code" placeholder="Optional code" value="' + esc(ed?.code || '') + '"></label>';
    } else if (cat === 'Login Users') {
      const mbOn = typeof window.glShopHasFeature === 'function' && window.glShopHasFeature('multi_branch');
      const brNames = window.glBranches().map(b => b.name);
      let roleNames = ['Shop Admin','Branch Manager','Sales Executive','Accountant','Chit Collector','Stock / Tagging Operator','Auditor (Read-Only)'];
      try {
        const savedRoles = rgaLoadShopRoles();
        if (Array.isArray(savedRoles) && savedRoles.length) roleNames = [...new Set([...savedRoles.map(r => r.name).filter(Boolean), ...roleNames])];
      } catch (_) {}
      fieldsHtml = '<label class="rco-field"><span>Full Name *</span><input name="name" required placeholder="e.g. Arjun Kumar" value="' + esc(ed?.name || '') + '"></label>'
        + '<label class="rco-field"><span>Username / Email *</span><input name="code" required placeholder="staff@showroom.com" value="' + esc(ed?.code || '') + '"></label>'
        + '<label class="rco-field"><span>Mobile</span><input name="mobile" type="tel" placeholder="98XXXXXXXX" value="' + esc(ed?.mobile || '') + '"></label>'
        + '<label class="rco-field"><span>Assigned Role</span><select name="extraText">' + opts(roleNames, ed?.extraText || 'Sales Executive') + '</select></label>'
        + '<label class="rco-field"><span>' + (mbOn ? 'Allowed Branch' : 'Counter / Branch') + '</span><select name="metalType">' + opts(mbOn ? ['All Branches', ...brNames] : ['Main Showroom'], ed?.metalType || (mbOn ? (brNames[0] || 'All Branches') : 'Main Showroom')) + '</select></label>'
        + '<label class="rco-field"><span>Login Hours</span><input name="loginHours" placeholder="09:00 - 21:00" value="' + esc(ed?.loginHours || '09:00 - 21:00') + '"></label>'
        + '<label class="rco-field"><span>Quick Unlock PIN (4-6 digits)</span><input name="userPin" class="gl-pin-masked" type="' + rgaPinInputType() + '" inputmode="numeric" maxlength="6" autocomplete="off" data-lpignore="true" placeholder="e.g. 1234" value="' + esc(ed?.userPin || '') + '"></label>'
        + '<label class="rco-check"><input name="extraFlag1" type="checkbox" ' + (ed ? (ed.extraFlag1 ? 'checked' : '') : 'checked') + '> Active Login (Lock Released)</label>';
    } else if (cat === 'Jewel Loan Schemes') {
      fieldsHtml = '<label class="rco-field"><span>Scheme Name *</span><input name="name" required placeholder="e.g. Gold Loan 12% Regular" value="' + esc(ed?.name || '') + '"></label>'
        + '<label class="rco-field"><span>Ornaments Type</span><select name="metalType">' + opts(['Gold','Silver','Diamond','Platinum'], ed?.metalType || 'Gold') + '</select></label>'
        + '<label class="rco-field"><span>Interest % (Monthly)</span><input name="valueNum" type="number" step=".01" value="' + esc(ed?.valueNum ?? 1.5) + '"></label>'
        + '<label class="rco-field"><span>Duration / Type</span><input name="code" placeholder="e.g. 1–12 Months · Simple" value="' + esc(ed?.code || '1–12 Months · Simple') + '"></label>'
        + '<label class="rco-field wide"><span>Min / Max Amount &amp; Doc Charge Note</span><input name="extraText" placeholder="e.g. Min ₹5,000 · Max ₹10,00,000 · Doc ₹200" value="' + esc(ed?.extraText || '') + '"></label>';
    } else if (cat === 'Jewel Loan Document Charges') {
      fieldsHtml = '<label class="rco-field"><span>Slab Name *</span><input name="name" required placeholder="e.g. ₹0 – ₹50,000" value="' + esc(ed?.name || '') + '"></label>'
        + '<label class="rco-field"><span>From – To Amount (₹)</span><input name="code" placeholder="0 - 50000" value="' + esc(ed?.code || '') + '"></label>'
        + '<label class="rco-field"><span>Document Charge (₹) *</span><input name="valueNum" type="number" step=".01" required value="' + esc(ed?.valueNum ?? 100) + '"></label>'
        + '<label class="rco-field"><span>Remarks</span><input name="extraText" placeholder="Optional note" value="' + esc(ed?.extraText || '') + '"></label>';
    } else {
      fieldsHtml = '<label class="rco-field"><span>Module / Voucher Scope *</span><input name="name" required placeholder="e.g. All Accounting & Sales" value="' + esc(ed?.name || 'All Vouchers') + '"></label>'
        + '<label class="rco-field"><span>Lock Up To Date *</span><input name="code" type="date" required value="' + esc(ed?.code || '') + '"></label>'
        + '<label class="rco-field wide"><span>Reason / Audit Note</span><input name="extraText" placeholder="GST Filed / Monthly Audit Closed" value="' + esc(ed?.extraText || '') + '"></label>';
    }
    if (cat === 'Login Users') {
      const maxSc = Math.max(1, Number(goldleafContext?.user_seats) > 0 ? Number(goldleafContext.user_seats) : Number(goldleafContext?.owner_seats || 1));
      const curSc = window.glScreenState?.activeCount || 1;
      const userRows = items.map(it => {
        const isLocked = it.status === 'Locked';
        const pinBadge = it.userPin ? '<span class="pill">🔑 PIN Set</span>' : '<small class="muted">No PIN</small>';
        return [
          '<b>' + esc(it.name) + '</b>' + (it.mobile ? ' <small class="muted">· ' + esc(it.mobile) + '</small>' : ''),
          esc(it.code || '—'),
          '<b>' + esc(it.extraText || 'Sales Executive') + '</b>',
          esc(it.metalType || 'Main Showroom'),
          esc(it.loginHours || '09:00 - 21:00') + ' · ' + pinBadge,
          '<span class="rco-badge ' + (isLocked ? 'rco-badge-cancel' : 'rco-badge-open') + '">' + esc(it.status || 'Active') + '</span>',
          '<div style="display:inline-flex;flex-wrap:nowrap;gap:4px">'
            + '<button type="button" title="Edit user" onclick="rgaUserAction(\'' + esc(it.id) + '\',\'edit\')">✎ Edit</button>'
            + '<button type="button" title="Set / Reset 4-digit PIN" onclick="rgaUserAction(\'' + esc(it.id) + '\',\'pin\')">🔑 PIN</button>'
            + '<button type="button" title="Reset Password" onclick="rgaUserAction(\'' + esc(it.id) + '\',\'password\')">🔐 Reset Pwd</button>'
            + '<button type="button" title="Set Login Hours" onclick="rgaUserAction(\'' + esc(it.id) + '\',\'hours\')">🕒 Hours</button>'
            + '<button type="button" title="' + (isLocked ? 'Release Lock' : 'Lock User') + '" onclick="rgaUserAction(\'' + esc(it.id) + '\',\'toggleLock\')">' + (isLocked ? '🔓 Unlock' : '🔒 Lock') + '</button>'
            + '<button type="button" title="Force Logout Sessions" onclick="rgaUserAction(\'' + esc(it.id) + '\',\'logout\')">⏏ Logout</button>'
            + '<button type="button" class="rb-delete-btn" title="Delete User" onclick="rgaUserAction(\'' + esc(it.id) + '\',\'delete\')">×</button>'
            + '</div>'
        ];
      });
      return tabsHtml
        + '<div class="rco-toolbar" style="margin-bottom:10px;padding:8px 12px;border:1px solid var(--line,#e2dccf);border-radius:10px;background:var(--paper,#faf8f3)">'
        + '<div><b>🖥️ Live Concurrent Screens Quota: ' + curSc + ' / ' + maxSc + ' active</b> <small class="muted">(Simultaneous open Desktop/Mobile devices allowed for this shop)</small></div>'
        + '<div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" onclick="rgaLockAppWithPin()">🔒 Lock Screen (PIN)</button><button type="button" onclick="rgaOpenSetting(\'Roles\',\'Roles\')">🛡 Manage Roles</button></div></div>'
        + '<form onsubmit="rgaSaveMasterItem(event)" class="rco-section-card" style="margin-bottom:14px"><h3>' + (ed ? 'Edit Login User · ' + esc(ed.name) : 'Add Login User') + '</h3><div class="rco-grid">' + fieldsHtml
        + '<label class="rco-field"><span>Status</span><select name="status">' + opts(['Active','Locked','Inactive'], ed?.status || 'Active') + '</select></label></div>'
        + '<div class="right" style="margin-top:10px">' + (ed ? '<button type="button" onclick="rgaState.masterEditId=\'\';render()">Cancel</button> ' : '') + '<button type="submit" class="primary">' + (ed ? 'Update User' : '＋ Save User') + '</button></div></form>'
        + (userRows.length ? table(['User & Mobile','Username / Email','Role','Branch','Login Hours & PIN','Status','User Actions'], userRows) : '<p class="empty">No login users added yet. Add your first staff login above to manage PIN, Password Reset, Login Hours, Lock Release &amp; Logout actions.</p>');
    }
    const rows = items.map(it => [
      '<b>' + esc(it.name) + '</b>', esc(it.code || '—'), esc(it.metalType || '—'),
      it.valueNum ? esc(it.valueNum) : '—', esc(it.extraText || '—'),
      '<span class="rco-badge rco-badge-open">' + esc(it.status || 'Active') + '</span>',
      '<button type="button" onclick="rgaState.masterEditId=\'' + esc(it.id) + '\';render()">Edit</button> <button type="button" class="rb-delete-btn" onclick="rgaConfirmDel(\'retail-master-item\',\'' + esc(it.id) + '\',\'' + esc(cat) + '\')">Delete</button>'
    ]);
    return tabsHtml
      + '<form onsubmit="rgaSaveMasterItem(event)" class="rco-section-card" style="margin-bottom:14px"><h3>' + (ed ? 'Edit ' : 'Add ') + esc(cat) + '</h3><div class="rco-grid">' + fieldsHtml
      + '<label class="rco-field"><span>Status</span><select name="status">' + opts(['Active','Inactive'], ed?.status || 'Active') + '</select></label></div>'
      + '<div class="right" style="margin-top:10px">' + (ed ? '<button type="button" onclick="rgaState.masterEditId=\'\';render()">Cancel</button> ' : '') + '<button type="submit" class="primary">' + (ed ? 'Update' : '＋ Save') + '</button></div></form>'
      + (rows.length ? table(['Name','Code / Date','Metal','Rate / Value','Details / Group','Status','Actions'], rows) : '<p class="empty">No custom ' + esc(cat) + ' entries yet. Add your first record above.</p>');
  }

  // ======================== 9. UNIFIED ACCOUNTS WORKSPACE & SIDEBAR ========================
  window.rgaParentGroupPage = () => {
    const cur = normalizeTab(rgaState.mainTab);
    rgaState.mainTab = cur;
    let inner = '';
    if (cur === 'Ledger') inner = rgaLedgersView();
    else if (cur === 'Opening Balance') inner = openingBalancesView();
    else if (cur === 'Accounting Groups') inner = rgaAccountingGroupsView();
    else if (postingTabs.includes(cur)) inner = postingView(cur);
    else if (cur === 'Books & DayBook') inner = rgaBooksView();
    else if (cur === 'Product Groups') inner = rgaProductGroupsView();
    else if (cur === 'Shop Masters') inner = rgaMastersView();
    else inner = rgaReportsView();

    const activeSec = RGA_NAV_SECTIONS.find(s => s.items.some(([k]) => k === cur)) || RGA_NAV_SECTIONS[0];
    const roofHtml = '<div class="rga-compact-roof" role="navigation" aria-label="Accounts module navigation">'
      + '<div class="rga-roof-top"><div class="rga-roof-cats">'
      + RGA_NAV_SECTIONS.map(sec => '<button type="button" class="rga-roof-cat-btn ' + (sec.heading === activeSec.heading ? 'active' : '') + '" onclick="rgaOpen(\'' + esc(sec.items[0][0]) + '\')">' + esc(sec.heading) + '</button>').join('')
      + '</div><div class="rga-roof-inline-kpis"><span class="rga-inline-kpi">Ledgers <b>' + retailLedgers().length + '</b></span><span class="rga-inline-kpi">Vouchers <b>' + docs(postingKind).length + '</b></span></div></div>'
      + '<div class="rga-roof-pills">'
      + activeSec.items.map(([key, label]) => '<button type="button" class="' + (cur === key ? 'active' : '') + '" onclick="rgaOpen(\'' + esc(key) + '\')">' + esc(label) + '</button>').join('')
      + '</div></div>';

    return header((cur === 'Accounting Groups' ? 'Ledger Groups' : cur === 'Accounts & Reports' ? 'Financial Statements' : cur) + ' · Ledgers, Opening Balances, Vouchers & Statements', '')
      + roofHtml
      + '<section class="panel">' + inner + '</section>';
  };
  window.rgaAccountsPage = window.rgaParentGroupPage;

  function rgaNavigation() {
    const nav = document.getElementById('nav'); if (!nav) return;
    nav.querySelectorAll('[data-rga-sidebar],[data-rga-sub]').forEach(b => b.remove());
    const more = document.getElementById('moreMenu');
    if (more) more.querySelectorAll('[data-rga-nav]').forEach(b => b.remove());
    if (!session || !goldleafContext?.has_access || workspaceMode !== 'retail') return;

    const accountsEnabled = typeof window.glShopHasFeature !== 'function' || window.glShopHasFeature('accounts');
    if (accountsEnabled) {
      const anchor = nav.querySelector('[data-rco-sidebar="Suppliers"]') || nav.querySelector('[data-rc-sidebar="Products"]') || nav.firstElementChild;
      const activeAccounts = isAccountsPage();
      const cur = normalizeTab(rgaState.mainTab);
      const buildAccountsFlyoutHtml = () => RGA_NAV_SECTIONS.map(sec => '<div class="gl-flyout-sec"><div class="rga-sidebar-sub-head">' + esc(sec.heading) + '</div>'
        + sec.items.map(([key, label]) => '<button type="button" class="' + (activeAccounts && cur === key ? 'active' : '') + '" onclick="rgaOpen(\'' + esc(key) + '\')"><span>' + esc(label) + '</span></button>').join('')
        + '</div>').join('');
      const openAccountsFlyout = (targetBtn) => {
        if (typeof window.glOpenNavFlyout === 'function') {
          window.glOpenNavFlyout({
            id: 'accounts',
            anchorEl: targetBtn,
            title: 'Accounts',
            html: buildAccountsFlyoutHtml(),
            wide: false,
            onClose: () => { rgaState.sidebarOpen = false; }
          });
        }
      };

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.rgaSidebar = 'Parent Group';
      btn.setAttribute('aria-label', 'Accounts');
      const isOpen = typeof window.glIsNavFlyoutOpen === 'function' && window.glIsNavFlyoutOpen('accounts');
      btn.setAttribute('aria-expanded', String(isOpen));
      btn.title = 'Accounts';
      btn.classList.toggle('active', activeAccounts);
      if (activeAccounts) btn.setAttribute('aria-current', 'page');
      btn.onclick = () => {
        if (activeAccounts) {
          if (typeof window.glIsNavFlyoutOpen === 'function' && window.glIsNavFlyoutOpen('accounts')) {
            window.glCloseNavFlyout?.();
          } else {
            openAccountsFlyout(btn);
          }
        } else {
          window.__glPendingFlyout = 'accounts';
          window.rgaOpen(rgaState.mainTab || 'Ledger');
        }
      };
      btn.innerHTML = '<span class="nav-icon">' + erpIcon('ledger') + '</span><span class="erp-nav-label" style="display:flex;align-items:center;justify-content:space-between;width:100%"><span>Accounts</span><small style="opacity:.75;font-size:10px">' + (isOpen ? '▾' : '▸') + '</small></span>';

      if (anchor) anchor.after(btn); else nav.append(btn);
      if (window.__glPendingFlyout === 'accounts') {
        window.__glPendingFlyout = '';
        requestAnimationFrame(() => openAccountsFlyout(btn));
      }

      if (more) {
        const mb = document.createElement('button'); mb.type = 'button'; mb.dataset.rgaNav = 'Parent Group';
        mb.textContent = 'Accounts';
        mb.onclick = () => { more.classList.remove('open'); window.rgaOpen('Ledger'); };
        more.append(mb);
      }
    }
    const barRight = document.querySelector('#erpWorkbar .erp-bar-right');
    if (barRight) {
      const mbEnabled = typeof window.glShopHasFeature === 'function' ? window.glShopHasFeature('multi_branch') : false;
      const mbCfg = typeof window.glShopMultiBranchConfig === 'function' ? window.glShopMultiBranchConfig() : { hoSwitch: true };
      const lockedBr = mbEnabled && typeof window.glGetLockedStaffBranch === 'function' ? window.glGetLockedStaffBranch() : null;
      const effBrId = mbEnabled ? (lockedBr ? lockedBr.id : (window.glActiveBranchId || '__ALL__')) : '__ALL__';
      if (!mbEnabled) {
        window.glActiveBranchId = '__ALL__';
        document.getElementById('glBranchSwitcher')?.remove();
        document.getElementById('glSideBranchWrap')?.remove();
      } else {
        let brSel = document.getElementById('glBranchSwitcher');
        const brs = window.glBranches().filter(b => (b.status || 'Active') !== 'Inactive');
        const brHtml = lockedBr
          ? '<option value="' + esc(lockedBr.id) + '" selected>🔒 ' + esc(lockedBr.name) + (lockedBr.code ? ' (' + esc(lockedBr.code) + ')' : '') + '</option>'
          : '<option value="__ALL__">🏛️ Head Office · All Branches</option>' + (mbCfg.hoSwitch !== false ? brs.map(b => '<option value="' + esc(b.id) + '" ' + (effBrId === b.id ? 'selected' : '') + '>' + (b.isHeadOffice ? '🏛️ ' : '🏢 ') + esc(b.name) + (b.code ? ' (' + esc(b.code) + ')' : '') + '</option>').join('') : '');
        if (!brSel) {
          brSel = document.createElement('select');
          brSel.id = 'glBranchSwitcher';
          brSel.title = 'Active Branch Switcher';
          brSel.style.cssText = 'width:auto;height:30px;min-height:30px;max-width:155px;padding:2px 7px;border-radius:8px;border:1px solid var(--line,#ddd);background:var(--white,#fff);color:var(--ink,#222);font-size:11px;font-weight:650;flex:0 0 auto';
          brSel.onchange = function() { window.glSetActiveBranch(this.value); };
          barRight.prepend(brSel);
        }
        brSel.disabled = !!lockedBr;
        if (brSel.innerHTML !== brHtml) brSel.innerHTML = brHtml;
        brSel.value = effBrId;
        // Mirror branch switcher inside mobile slide-out drawer for phones / Android APK
        const sideEl = document.querySelector('aside.side');
        if (sideEl) {
          let sideBrWrap = document.getElementById('glSideBranchWrap');
          if (!sideBrWrap) {
            sideBrWrap = document.createElement('div');
            sideBrWrap.id = 'glSideBranchWrap';
            sideBrWrap.style.cssText = 'margin:0 2px 10px;display:none';
            const sideAnchor = document.getElementById('erpSideMode') || document.getElementById('erpSideCaption') || sideEl.querySelector('.brand');
            if (sideAnchor) sideAnchor.after(sideBrWrap);
            else sideEl.prepend(sideBrWrap);
          }
          let sideBrSel = document.getElementById('glSideBranchSwitcher');
          if (!sideBrSel) {
            sideBrWrap.innerHTML = '<label style="display:grid;gap:3px;font-size:10px;font-weight:750;letter-spacing:.6px;color:var(--muted,#7a705e)">ACTIVE BRANCH<select id="glSideBranchSwitcher" style="width:100%;height:36px;min-height:36px;padding:4px 8px;border-radius:9px;border:1px solid var(--line,#dfd5c3);background:var(--white,#fff);color:var(--ink,#222);font-size:12.5px;font-weight:650"></select></label>';
            sideBrSel = document.getElementById('glSideBranchSwitcher');
            if (sideBrSel) sideBrSel.onchange = function() { window.glSetActiveBranch(this.value); };
          }
          if (sideBrSel) {
            sideBrSel.disabled = !!lockedBr;
            if (sideBrSel.innerHTML !== brHtml) sideBrSel.innerHTML = brHtml;
            sideBrSel.value = effBrId;
          }
        }
      }
      const annEnabled = typeof window.glShopHasFeature !== 'function' || window.glShopHasFeature('announcements');
      if (!annEnabled) {
        document.getElementById('glAnnBellBtn')?.remove();
      } else {
        let bell = document.getElementById('glAnnBellBtn');
        if (!bell) {
          bell = document.createElement('button');
          bell.id = 'glAnnBellBtn';
          bell.type = 'button';
          bell.className = 'erp-icon-button';
          bell.title = 'Announcements';
          bell.setAttribute('aria-label', 'Announcements');
          bell.innerHTML = typeof erpIcon === 'function' ? erpIcon('bell') : '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>';
          bell.onclick = () => window.glOpenAnnouncements?.();
          const brEl = document.getElementById('glBranchSwitcher');
          if (brEl) brEl.after(bell); else barRight.prepend(bell);
        }
        window.glSyncBellBadge?.();
      }
    }
    if (typeof window.erpApplyModuleEntitlements === 'function') window.erpApplyModuleEntitlements();
    if (typeof window.glSyncWhatsappVisibility === 'function') window.glSyncWhatsappVisibility();
    if (typeof erpFilterNavigation === 'function') erpFilterNavigation(window.erpNavQuery || '');
  }

  // ======================== 10. UNIFIED RETAIL SETTINGS HUB (8 CATEGORIES · 29 MODULES) ========================
  const RGA_SETTINGS_HUB = [
    ['Shop & App', [
      ['Defaults (GST, Billing & Entry)', 'Defaults', 'Default GST ON/OFF (Estimation & Sales), GST %, metal, purity, entry mode, wastage/MC, round-off, payment & print defaults'],
      ['Fonts, Sizes & Colours (This Device / App)', 'Appearance', 'Independent Desktop vs Mobile/APK fonts, sticky live preview, Step 3 (Old/Return/Chit/Paid/Disc) sizes & 12 colours'],
      ['App', 'App & Rules', 'Top Rate Board (24K/22K/Silver/Diamond), limits, printing & auto-lock'],
      ['Printer', 'Printer', 'Live online printers (USB / Wi-Fi / Bluetooth), toggle & roll size'],
      ['Barcode & QR Scanner (USB / BT)', 'Barcode Scanner', 'Connect Bluetooth & USB Barcode / QR Scanners, Phone Camera Lens & Live Test'],
      ['Live Support Call (2-Way)', 'Live Support Call', '2-way consented live voice call with Super Admin / Support (Ring -> Accept -> Talk)'],
      ['Print & Label Format Designer', 'Format Designer', 'Design Single & Side-by-Side Tag Labels (Fonts, Bold, QR/Barcode, Lines, Zoom) + A4 / A5 / 80mm / 58mm Bills'],
      ['Print & PDF Templates', 'PDF Templates', 'Bill & 80mm thermal formats, Citizen Helper, Mobile Bridge & online printers'],
      ['Lock Dates', 'Lock Dates', 'Lock accounting & voucher dates'],
      ['My Profile', 'My Profile', 'Personal info, edit profile, change password, PIN & fingerprint lock'],
      ['Account / Shop Profile', 'Account', 'Company profile, GST, UPI, purities, sync & backup'],
      ['Backup & Restore (Drive / Local)', 'Backup', 'Download local JSON backup, restore file, or backup to Google Drive'],
      ['Reference Numbers', 'App & Rules', 'Mandatory reference controls on Receipt & Issue vouchers'],
      ['OTP & Security', 'OTP & Security', 'Master In-App OTP toggle & 10 approval controls'],
      ['OTP Approvals & History', 'OTP Approvals', 'Pending Admin Allow/Deny queue, live 6-digit OTPs & approval log']
    ]],
    ['Business & Users', [
      ['Branch', 'Branch', 'Multi-branch setup, GSTIN, address, invoice prefix & branch limit'],
      ['Employees', 'Employees & Teams', 'Staff profiles, codes, roles & monthly targets'],
      ['Login Users', 'Login Users', 'Staff login accounts, allowed branches & assigned roles'],
      ['Roles', 'Roles', 'Create, edit & clone granular module & action permission roles'],
      ['Team', 'Employees & Teams', 'Sales teams & counter assignments'],
      ['Counter', 'Branches & Counters', 'Sales counters & metal focus']
    ]],
    ['Rules & Audit', [
      ['Activities', 'Activities', 'Live activity history & change trail'],
      ['User Logins', 'User Logins', 'Active device sessions & login history'],
      ['Wrong Login History', 'Wrong Login History', 'Failed login attempts & security alerts'],
      ['Upload History', 'Upload History', 'Bulk CSV import & upload processing logs'],
      ['Threshold', 'Numbering & Thresholds', 'Document prefixes, next numbers & suffixes'],
      ['Lookup', 'Lookups & Dropdowns', '47 customizable dropdown lists (Tray, City, Section, etc.)']
    ]],
    ['Print & Messages', [
      ['WhatsApp Integration', 'WhatsApp', 'Official Cloud API / Sender Webhook, WhatsApp Web & 4-digit customer check'],
      ['Print & Label Format Designer', 'Format Designer', 'Visual studio for Tag Labels (1-Up / 2-Up Side-by-Side, Fonts, QR/Barcode, Lines) & A4 / A5 / Thermal Bills'],
      ['Print Footer Template', 'Print Footer Templates', 'Module-wise footer text & terms for bills and receipts']
    ]],
    ['Sales Setup', [
      ['Service', 'Repair Services', 'Repair & polishing services, GST % & weight/count rules']
    ]],
    ['Jewel Loan Setup', [
      ['Schemes', 'Jewel Loan Schemes', 'Loan interest rates, slabs, duration & limits'],
      ['Jewel Loan Document Charges', 'Jewel Loan Document Charges', 'Amount-slab document charges']
    ]],
    ['Product Setup', [
      ['Ornament Purity', 'Ornament Purity', '22K 916, 18K 750, 925 Silver & custom purities'],
      ['Cost Structure', 'Cost Structure', '22-column weight-slab wastage, MC & VA rules']
    ]],
    ['Accounts Setup', [
      ['Groups', 'Accounting Groups', 'Expandable chart-of-accounts group hierarchy'],
      ['Tax Group', 'Tax Groups', 'GST, TCS, TDS & HSN tax groups'],
      ['Other Charges', 'Other Charges', 'Hallmark, certificate & custom billing charges'],
      ['Expense Type', 'Expense Types', 'Shop expense categories & ledger mapping'],
      ['Voucher Type', 'Voucher Types', 'Custom B2B/B2C voucher series & prefixes']
    ]]
  ];
  window.rgaOpenSetting = function(key, label) {
    if (typeof window.glShopHasFeature === 'function' && !window.glShopHasFeature('settings_access') && window.glShopHasFeature('backup_nav') && key !== 'Backup') {
      key = 'Backup';
      label = 'Backup & Restore (Drive / Local)';
    }
    if (key === 'Cost Structure') { if (typeof go === 'function') go('Cost Structure'); return; }
    if (key === 'My Profile') { if (typeof window.glOpenMyProfile === 'function') window.glOpenMyProfile('My Details'); return; }
    if (typeof workspaceMode !== 'undefined' && workspaceMode !== 'retail') {
      const canRetail = !window.goldleafContext || window.goldleafContext.retail_enabled || window.goldleafContext.is_super_admin;
      if (canRetail) {
        workspaceMode = 'retail';
        try { localStorage.setItem('goldleaf-workspace-mode', 'retail'); } catch (_) {}
      }
    }
    rgaState.settingsActive = key;
    rgaState.settingsLabel = label || key;
    if (RGA_MASTER_TABS.includes(key)) { rgaState.masterCat = key; rgaState.masterEditId = ''; }
    if (typeof window.go === 'function') {
      window.go('Settings');
    } else {
      if (typeof page !== 'undefined' && page !== 'Settings') page = 'Settings';
      render();
    }
    if (key === 'App & Rules' || key === 'Barcode Scanner') setTimeout(() => window.rgaRefreshScannerCameras?.(false), 60);
    window.scrollTo?.(0, 0);
  };
  // ======================== 10B. BACKUP & RESTORE (LOCAL + GOOGLE DRIVE) ========================
  function rgaBackupLogKey() { return 'goldleaf-backup-history:' + rgaShopScopeId(); }
  function rgaGDriveClientKey() { return 'goldleaf-gdrive-client-id:' + rgaShopScopeId(); }

  function rgaBackupPayload() {
    const shopSlug = String((typeof goldleafContext !== 'undefined' && goldleafContext?.shop_name) || db?.shopName || 'goldleaf-shop')
      .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'goldleaf-shop';
    const now = new Date();
    const istDate = new Date(now.getTime() + 5.5 * 3600000).toISOString().slice(0, 16).replace('T', '-').replace(':', '');
    const filename = 'goldleaf-backup-' + shopSlug + '-' + istDate + '.json';
    const envelope = {
      format: 'goldleaf-erp-backup-v1',
      exportedAt: now.toISOString(),
      version: window.GOLDLEAF_VERSION || '2.20.2',
      shopName: (typeof goldleafContext !== 'undefined' && goldleafContext?.shop_name) || db?.shopName || 'Goldleaf Shop',
      data: db
    };
    const json = JSON.stringify(envelope, null, 2);
    return { filename, json, bytes: new Blob([json]).size };
  }
  function rgaLogBackup(destination, filename, bytes) {
    try {
      const list = JSON.parse(localStorage.getItem(rgaBackupLogKey()) || '[]');
      list.unshift({
        at: new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST',
        destination,
        filename,
        size: (bytes / 1024).toFixed(1) + ' KB'
      });
      localStorage.setItem(rgaBackupLogKey(), JSON.stringify(list.slice(0, 20)));
    } catch (_) {}
  }
  window.rgaDownloadLocalBackup = function(silentToast = false) {
    const { filename, json, bytes } = rgaBackupPayload();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    rgaLogBackup('Local Device', filename, bytes);
    if (!silentToast) { render(); say('✓ Local backup downloaded: ' + filename + ' (' + (bytes / 1024).toFixed(1) + ' KB)'); }
    return { filename, json, bytes };
  };
  window.rgaRestoreLocalBackup = function(input) {
    const file = input?.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async function() {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        const restored = parsed?.format === 'goldleaf-erp-backup-v1' && parsed?.data ? parsed.data : parsed;
        if (!restored || typeof restored !== 'object' || (!Array.isArray(restored.sales) && !Array.isArray(restored.retailDocuments) && !Array.isArray(restored.customers))) {
          return say('Invalid Goldleaf backup file. Please choose a valid .json backup.');
        }
        if (!(await glModalConfirm('Restore backup "' + file.name + '"? This will replace current shop records on this device and sync to cloud.'))) {
          input.value = '';
          return;
        }
        Object.keys(db).forEach(k => delete db[k]);
        Object.assign(db, restored);
        if (typeof ensureExtendedData === 'function') ensureExtendedData();
        if (typeof save === 'function') await save();
        if (typeof window.pushCloud === 'function') await window.pushCloud();
        render();
        say('✓ Backup restored successfully from ' + file.name + '!');
      } catch (e) {
        say('Could not restore backup: ' + (e.message || e));
      } finally {
        input.value = '';
      }
    };
    reader.readAsText(file);
  };
  window.rgaBackupSaveAndOpenDrive = function() {
    const { filename, bytes } = window.rgaDownloadLocalBackup(true);
    rgaLogBackup('Google Drive (Save & Open)', filename, bytes);
    window.open('https://drive.google.com/drive/my-drive', '_blank', 'noopener');
    render();
    say('✓ Backup saved (' + filename + ') & Google Drive opened — drag or upload the file into your Drive folder.');
  };
  window.rgaSaveGDriveClientId = function(e) {
    e.preventDefault();
    const id = String(e.target.elements.gdriveClientId?.value || '').trim();
    if (id) localStorage.setItem(rgaGDriveClientKey(), id);
    else localStorage.removeItem(rgaGDriveClientKey());
    render();
    say(id ? '✓ Google Drive OAuth Client ID saved for this shop.' : 'Google Drive OAuth Client ID cleared.');
  };
  window.rgaDirectUploadGoogleDrive = async function() {
    const clientId = (localStorage.getItem(rgaGDriveClientKey()) || '').trim();
    if (!clientId) {
      return say('Enter your Google OAuth Client ID below first, or use "Save Backup & Open Google Drive" for instant zero-setup backup.');
    }
    try {
      if (!window.google?.accounts?.oauth2) {
        await new Promise((resolve, reject) => {
          const s = document.createElement('script');
          s.src = 'https://accounts.google.com/gsi/client';
          s.onload = resolve;
          s.onerror = () => reject(new Error('Could not load Google Identity Services.'));
          document.head.appendChild(s);
        });
      }
      const token = await new Promise((resolve, reject) => {
        const tc = window.google.accounts.oauth2.initTokenClient({
          client_id: clientId,
          scope: 'https://www.googleapis.com/auth/drive.file',
          callback: resp => resp.error ? reject(new Error(resp.error)) : resolve(resp.access_token)
        });
        tc.requestAccessToken({ prompt: 'consent' });
      });
      const { filename, json, bytes } = rgaBackupPayload();
      const boundary = 'goldleaf_drive_boundary_' + Date.now();
      const metadata = JSON.stringify({ name: filename, mimeType: 'application/json' });
      const multipart = '--' + boundary + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'
        + metadata + '\r\n--' + boundary + '\r\nContent-Type: application/json\r\n\r\n'
        + json + '\r\n--' + boundary + '--';
      const res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + token,
          'Content-Type': 'multipart/related; boundary=' + boundary
        },
        body: multipart
      });
      if (!res.ok) throw new Error('Google Drive upload failed (HTTP ' + res.status + ').');
      rgaLogBackup('Google Drive (Direct API)', filename, bytes);
      render();
      say('✓ Uploaded directly to Google Drive: ' + filename + ' (' + (bytes / 1024).toFixed(1) + ' KB)');
    } catch (e) {
      say('Google Drive direct upload error: ' + (e.message || e));
    }
  };
  function rgaBackupView() {
    let logs = [];
    try { logs = JSON.parse(localStorage.getItem(rgaBackupLogKey()) || '[]'); } catch (_) {}
    const savedCid = localStorage.getItem(rgaGDriveClientKey()) || '';
    const snapSize = (new Blob([JSON.stringify(db || {})]).size / 1024).toFixed(1);
    const salesCnt = (db?.sales || []).length;
    const custCnt = (db?.customers || []).length;
    const suppCnt = (db?.retailSuppliers || []).length;
    const docsCnt = (db?.retailDocuments || []).length;
    return '<section class="panel"><div class="rco-toolbar" style="padding:0;margin-bottom:10px"><div><h2>💾 Backup &amp; Restore · Local Device &amp; Google Drive</h2><p class="muted">Export a full encrypted-ready snapshot of your showroom ledger, customers, suppliers, stock tags, chit passbooks &amp; settings.</p></div></div>'
      + '<div class="rc-totals" style="margin-bottom:14px"><span>Sales Bills <b>' + salesCnt + '</b></span><span>Customers <b>' + custCnt + '</b></span><span>Suppliers <b>' + suppCnt + '</b></span><span>Tags / Chit / Docs <b>' + docsCnt + '</b></span><span>Snapshot Size <b>' + snapSize + ' KB</b></span></div>'
      + '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:12px">'
      + '<div class="rco-section-card" style="border-left:4px solid #14532d"><h3>💻 Local Device Backup &amp; Restore</h3><p class="muted" style="margin:4px 0 10px">Download a complete <code>.json</code> backup file directly to your computer, pen drive, or phone storage, or restore any previous backup.</p>'
      + '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">'
      + '<button type="button" class="primary" onclick="rgaDownloadLocalBackup()">⬇ Download Local Backup (.json)</button>'
      + '<label style="display:inline-flex;align-items:center;gap:6px;padding:7px 12px;border:1px solid var(--line,#ccc);border-radius:8px;cursor:pointer;font-size:12.5px;font-weight:600">⬆ Restore Backup (.json)<input type="file" accept=".json,application/json" style="display:none" onchange="rgaRestoreLocalBackup(this)"></label>'
      + '</div></div>'
      + '<div class="rco-section-card" style="border-left:4px solid #2563eb"><h3>☁️ Google Drive Backup</h3><p class="muted" style="margin:4px 0 10px">Save your complete shop backup to Google Drive in 1 click (instant Save &amp; Open Drive, or direct API upload via your OAuth Client ID).</p>'
      + '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px">'
      + '<button type="button" class="primary" onclick="rgaBackupSaveAndOpenDrive()">☁️ Save Backup &amp; Open Google Drive</button>'
      + '<button type="button" onclick="rgaDirectUploadGoogleDrive()">🚀 Direct Upload to Google Drive</button>'
      + '</div>'
      + '<details><summary style="font-size:12px;cursor:pointer">Optional: Configure Direct Google Drive OAuth Client ID</summary>'
      + '<form onsubmit="rgaSaveGDriveClientId(event)" style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">'
      + '<input name="gdriveClientId" value="' + esc(savedCid) + '" placeholder="xxxx.apps.googleusercontent.com" style="flex:1;min-width:200px">'
      + '<button type="submit">Save ID</button></form></details></div>'
      + '</div></section>'
      + '<section class="panel"><h3>Recent Backup History (' + logs.length + ')</h3>'
      + (logs.length ? table(['Date & Time (IST)','Destination','Backup File','Size'], logs.map(l => [esc(l.at), '<b>' + esc(l.destination) + '</b>', '<code>' + esc(l.filename) + '</code>', esc(l.size)])) : '<p class="empty">No local or Google Drive backups recorded yet. Click Download Local Backup or Save Backup &amp; Open Google Drive above.</p>')
      + '</section>';
  }

  window.rgaFilterSettingsRail = function(val) {
    rgaState.settingsRailSearch = String(val || '');
    const q = rgaState.settingsRailSearch.trim().toLowerCase();
    document.querySelectorAll('#glSetRailList .gl-set-rail-cat').forEach(catEl => {
      let visible = 0;
      catEl.querySelectorAll('button.gl-set-rail-btn').forEach(btn => {
        const hay = (btn.dataset.hay || btn.textContent || '').toLowerCase();
        const show = !q || hay.includes(q);
        btn.style.display = show ? '' : 'none';
        if (show) visible++;
      });
      catEl.style.display = visible > 0 ? '' : 'none';
    });
  };
  window.rgaToggleMobileSetRail = function() {
    const rail = document.getElementById('glSetRail');
    if (rail) rail.classList.toggle('is-open');
  };

  window.rgaToggleRailCollapse = function() {
    rgaState.railCollapsed = !rgaState.railCollapsed;
    const shell = document.querySelector('.gl-set-shell');
    const rail = document.getElementById('glSetRail');
    const btn = document.getElementById('glSetRailCollapseBtn');
    if (shell) shell.classList.toggle('is-rail-collapsed', !!rgaState.railCollapsed);
    if (rail) rail.classList.toggle('is-collapsed', !!rgaState.railCollapsed);
    if (btn) {
      btn.textContent = rgaState.railCollapsed ? '»' : '«';
      btn.title = rgaState.railCollapsed ? 'Expand Settings Menu' : 'Collapse Settings Menu for Extra Space';
    }
    if (typeof window.glTagDesignerRenderPreview === 'function' && document.getElementById('glTagDesignerCanvas')) {
      setTimeout(() => window.glTagDesignerRenderPreview(), 60);
    }
    if (typeof window.glBillDesignerRenderPreview === 'function' && document.getElementById('glBillDesignerPreview')) {
      setTimeout(() => window.glBillDesignerRenderPreview(), 60);
    }
  };

  window.rgaInstantDefaultGstToggle = function(which, checked) {
    if (typeof window.glSaveSystemDefaults === 'function') {
      const patch = which === 'sales' ? { salesGstEnabled: !!checked } : { estimateGstEnabled: !!checked };
      window.glSaveSystemDefaults(patch, false);
      const badge = document.getElementById(which === 'sales' ? 'rgaDefSalesGstBadge' : 'rgaDefEstGstBadge');
      if (badge) {
        badge.textContent = checked ? 'ON' : 'OFF';
        badge.style.background = checked ? '#dcfce7' : '#f1f5f9';
        badge.style.color = checked ? '#166534' : '#475569';
      }
    }
  };

  window.rgaSaveSystemDefaults = function(ev) {
    ev.preventDefault();
    const f = ev.target;
    const patch = {
      estimateGstEnabled: !!f.elements.estimateGstEnabled?.checked,
      salesGstEnabled: !!f.elements.salesGstEnabled?.checked,
      gstRate: Number(f.elements.gstRate?.value) >= 0 ? Number(f.elements.gstRate.value) : 3,
      gstMode: f.elements.gstMode?.value === 'igst' ? 'igst' : 'cgst_sgst',
      hsn: String(f.elements.hsn?.value || '').trim(),
      defaultEstMode: ['tag', 'manual', 'multi'].includes(f.elements.defaultEstMode?.value) ? f.elements.defaultEstMode.value : 'tag',
      defaultMetal: ['Gold', 'Silver', 'Platinum'].includes(f.elements.defaultMetal?.value) ? f.elements.defaultMetal.value : 'Gold',
      defaultPurity: Number(f.elements.defaultPurity?.value) > 0 ? Number(f.elements.defaultPurity.value) : 92,
      defaultWastageMode: f.elements.defaultWastageMode?.value === 'grams' ? 'grams' : 'percent',
      defaultMakingMode: ['piece', 'gram', 'fixed', 'percent'].includes(f.elements.defaultMakingMode?.value) ? f.elements.defaultMakingMode.value : 'piece',
      defaultRoundMode: ['none', 'up', 'down'].includes(f.elements.defaultRoundMode?.value) ? f.elements.defaultRoundMode.value : 'none',
      defaultPaymentMethod: String(f.elements.defaultPaymentMethod?.value || 'Cash'),
      oldGoldRateSource: ['both', 'rateBook', 'cashRate'].includes(f.elements.oldGoldRateSource?.value) ? f.elements.oldGoldRateSource.value : 'both',
      template: String(f.elements.template?.value || 'classic'),
      estimateTemplate: f.elements.estimateTemplate?.value === 'thermal-estimate-58' ? 'thermal-estimate-58' : 'thermal-estimate-80',
      thermalSize: ['3inch', '2inch', '4inch'].includes(f.elements.thermalSize?.value) ? f.elements.thermalSize.value : '3inch'
    };
    window._glEstModeUserPicked = false;
    if (typeof window.glSaveSystemDefaults === 'function') {
      window.glSaveSystemDefaults(patch, true);
    }
    render();
    say('✓ Showroom Defaults saved permanently to Cloud — applied automatically to all new Estimations & Sales Bills until changed!');
  };

  function rgaResolveActiveWaSender(cfgObj) {
    const c = cfgObj || (typeof window.rgaGetAppConfig === 'function' ? window.rgaGetAppConfig() : {}) || {};
    const fallbackDigits = String((typeof db !== 'undefined' && db?.shopPhone) || (typeof goldleafContext !== 'undefined' && goldleafContext?.phone) || '').replace(/\D+/g, '').slice(-10);
    const p1 = String(c.waSenderPhone || fallbackDigits || '').replace(/\D+/g, '').slice(-10);
    const p2 = String(c.waSenderPhone2 || '').replace(/\D+/g, '').slice(-10);
    const l1 = String(c.waSenderLabel || 'Main Showroom').trim() || 'Main Showroom';
    const l2 = String(c.waSenderLabel2 || 'Billing Counter 2').trim() || 'Billing Counter 2';
    const slot = (c.waActiveSenderSlot === 'secondary' && p2.length === 10) ? 'secondary' : 'primary';
    const activeDigits = slot === 'secondary' ? p2 : p1;
    const activeLabel = slot === 'secondary' ? l2 : l1;
    return {
      p1, p2, l1, l2, slot,
      activeDigits,
      activeFormatted: activeDigits.length === 10 ? ('+91 ' + activeDigits) : '',
      activeLabel
    };
  }

  function rgaWaSampleVars(shopName) {
    const firstCust = (typeof db !== 'undefined' && Array.isArray(db?.customers) && db.customers[0]) ? db.customers[0] : null;
    const f = document.getElementById('rgaWhatsappForm');
    const liveSlot = f?.elements?.waActiveSenderSlot?.value || undefined;
    const liveP1 = f?.elements?.waSenderPhone?.value ?? undefined;
    const liveP2 = f?.elements?.waSenderPhone2?.value ?? undefined;
    const baseCfg = typeof window.rgaGetAppConfig === 'function' ? window.rgaGetAppConfig() : {};
    const snd = rgaResolveActiveWaSender(Object.assign({}, baseCfg, liveSlot ? { waActiveSenderSlot: liveSlot } : {}, liveP1 !== undefined ? { waSenderPhone: liveP1 } : {}, liveP2 !== undefined ? { waSenderPhone2: liveP2 } : {}));
    return {
      shop: shopName || 'Goldleaf Jewellery',
      senderPhone: snd.activeFormatted || '+91 98765 00001',
      customer: firstCust?.name || 'Smt. Meenakshi',
      phone: firstCust?.phone ? ('+91 ' + firstCust.phone) : '+91 98765 43210',
      code: '4829',
      docNo: 'Q-1042',
      date: new Date().toLocaleDateString('en-IN'),
      validUntil: new Date(Date.now() + 2 * 86400000).toLocaleDateString('en-IN'),
      items: '*Item 1*\nProduct: Gold Haram 22K | Net: 16.450g | Total: ₹ 1,34,854.00',
      itemsShort: 'Gold Haram 22K',
      netWeight: '16.450g',
      total: '₹ 1,38,900.00',
      paid: '₹ 50,000.00',
      balance: '₹ 88,900.00',
      goldRate: '₹ 7,450.00',
      silverRate: '₹ 96.00',
      scheme: 'Swarna Nidhi 11+1',
      pdfLink: 'https://goldleaf.app/pdf/Q-1042.pdf'
    };
  }
  function rgaWaFormatBubbleHtml(rawText) {
    const safe = esc(String(rawText || ''));
    return safe
      .replace(/\*([^*\n]+)\*/g, '<b>$1</b>')
      .replace(/\n/g, '<br>');
  }
  window.rgaWaRefreshPreview = function() {
    const kind = rgaState.waTplTab || 'verify';
    const ta = document.getElementById('rgaWaTplInput_' + kind);
    const bubble = document.getElementById('rgaWaLivePreviewBubble');
    const kindLbl = document.getElementById('rgaWaPreviewKindLbl');
    if (!bubble) return;
    const shopName = String((typeof goldleafContext !== 'undefined' && goldleafContext?.shop_name) || db?.shopName || 'Goldleaf Jewellery').trim();
    const vars = rgaWaSampleVars(shopName);
    if (kind === 'sale') vars.docNo = 'SB-2048';
    if (kind === 'chit') { vars.docNo = 'SN-108'; vars.paid = '₹ 5,000.00'; vars.total = '₹ 45,000.00'; vars.netWeight = '6.040g'; }
    const rawVal = String(ta?.value ?? '').trim();
    let rendered = '';
    if (rawVal) {
      rendered = typeof window.glFormatWaTemplate === 'function'
        ? window.glFormatWaTemplate(kind, vars, rawVal)
        : rawVal;
    } else if (kind === 'estimate') {
      rendered = '*' + shopName.toUpperCase() + '*\n*ESTIMATE* · Not a tax invoice\nGold ' + vars.goldRate + '/g | Silver ' + vars.silverRate + '/g\nNo: ' + vars.docNo + ' | ' + vars.date + '\nCustomer: ' + vars.customer + '\n────────────────\n' + vars.items + '\n────────────────\n*NET ESTIMATE PAYABLE: ' + vars.total + '*';
    } else {
      const fallbackPreset = window.GL_WA_PRESETS?.[kind]?.[0]?.tpl || '';
      rendered = typeof window.glFormatWaTemplate === 'function'
        ? window.glFormatWaTemplate(kind, vars, fallbackPreset)
        : fallbackPreset;
    }
    if (kindLbl) {
      const names = { verify: '4-Digit Verification', estimate: 'Estimation / Quotation', sale: 'Sales Bill / Invoice', chit: 'Chit / Savings' };
      kindLbl.textContent = names[kind] || kind;
    }
    const fromBadge = document.getElementById('rgaWaPreviewSenderBadge');
    if (fromBadge) {
      fromBadge.textContent = vars.senderPhone ? ('From: ' + vars.senderPhone + ' · ' + shopName) : shopName;
    }
    bubble.innerHTML = rgaWaFormatBubbleHtml(rendered);
  };
  window.rgaWaSwitchTplTab = function(kind) {
    rgaState.waTplTab = ['verify', 'estimate', 'sale', 'chit'].includes(kind) ? kind : 'verify';
    document.querySelectorAll('.rga-wa-tab-btn').forEach(btn => {
      btn.classList.toggle('is-active', btn.dataset.waTab === rgaState.waTplTab);
    });
    document.querySelectorAll('.rga-wa-tpl-pane').forEach(p => {
      p.hidden = p.dataset.waPane !== rgaState.waTplTab;
    });
    window.rgaWaRefreshPreview();
  };
  window.rgaWaApplyPreset = function(kind, presetId) {
    const list = window.GL_WA_PRESETS?.[kind] || [];
    const hit = list.find(p => p.id === presetId);
    const ta = document.getElementById('rgaWaTplInput_' + kind);
    if (!hit || !ta) return;
    ta.value = hit.tpl;
    document.querySelectorAll('.rga-wa-preset-chip[data-wa-kind="' + kind + '"]').forEach(ch => {
      ch.classList.toggle('is-selected', ch.dataset.presetId === presetId);
    });
    ta.focus();
    window.rgaWaRefreshPreview();
  };
  window.rgaWaResetTpl = function(kind) {
    const ta = document.getElementById('rgaWaTplInput_' + kind);
    if (!ta) return;
    ta.value = kind === 'estimate' ? '' : (window.GL_WA_DEFAULT_TEMPLATES?.[kind] || window.GL_WA_PRESETS?.[kind]?.[0]?.tpl || '');
    document.querySelectorAll('.rga-wa-preset-chip[data-wa-kind="' + kind + '"]').forEach(ch => ch.classList.remove('is-selected'));
    window.rgaWaRefreshPreview();
  };
  window.rgaWaInsertVar = function(token) {
    const kind = rgaState.waTplTab || 'verify';
    const ta = document.getElementById('rgaWaTplInput_' + kind);
    if (!ta) return;
    if (!ta.value && kind === 'estimate') {
      ta.value = window.GL_WA_PRESETS?.estimate?.[0]?.tpl || '';
    }
    const start = ta.selectionStart ?? ta.value.length;
    const end = ta.selectionEnd ?? ta.value.length;
    ta.value = ta.value.slice(0, start) + token + ta.value.slice(end);
    ta.focus();
    ta.selectionStart = ta.selectionEnd = start + token.length;
    window.rgaWaRefreshPreview();
  };

  window.rgaSaveWhatsappSettings = function(ev) {
    ev.preventDefault();
    const f = ev.target;
    const cfg = window.rgaGetAppConfig();
    const waSenderUrl = String(f.elements.waSenderUrl?.value || '').trim();
    const waCloudPhoneId = String(f.elements.waCloudPhoneId?.value || '').trim();
    const waCloudToken = String(f.elements.waCloudToken?.value || '').trim();
    const waLaunchMode = f.elements.waLaunchMode?.value === 'app' ? 'app' : 'web';
    const waQuickAction = ['ask', 'sms', 'pdf'].includes(f.elements.waQuickAction?.value) ? f.elements.waQuickAction.value : 'ask';
    if (waSenderUrl && !/^https?:\/\//i.test(waSenderUrl)) {
      return say('Custom Sender Webhook URL must start with https:// or http://');
    }
    const waTplVerify = String(f.elements.waTplVerify?.value ?? '').trim();
    const waTplEstimate = String(f.elements.waTplEstimate?.value ?? '').trim();
    const waTplSale = String(f.elements.waTplSale?.value ?? '').trim();
    const waTplChit = String(f.elements.waTplChit?.value ?? '').trim();
    const waPdfFormatEstimate = String(f.elements.waPdfFormatEstimate?.value || 'use-default').trim() || 'use-default';
    const waPdfFormatSale = String(f.elements.waPdfFormatSale?.value || 'use-default').trim() || 'use-default';
    const waEstSizePreset = String(f.elements.waEstSizePreset?.value || '').trim();
    if (waEstSizePreset && window.GL_EST80_SIZE_PRESETS?.[waEstSizePreset] && typeof pdfConfig === 'function') {
      const curPdf = pdfConfig('retail');
      if ((curPdf.estSizePreset || curPdf.billDesign?.estSizePreset || 'plus2') !== waEstSizePreset && typeof window.glBillDesignerSelectEstPreset === 'function') {
        window.glBillDesignerSelectEstPreset(waEstSizePreset);
      }
    }
    const waSenderPhone = String(f.elements.waSenderPhone?.value || '').replace(/\D+/g, '').slice(-10);
    const waSenderLabel = String(f.elements.waSenderLabel?.value || 'Main Showroom').trim() || 'Main Showroom';
    const waSenderPhone2 = String(f.elements.waSenderPhone2?.value || '').replace(/\D+/g, '').slice(-10);
    const waSenderLabel2 = String(f.elements.waSenderLabel2?.value || 'Billing Counter 2').trim() || 'Billing Counter 2';
    const waActiveSenderSlot = (f.elements.waActiveSenderSlot?.value === 'secondary' && waSenderPhone2.length === 10) ? 'secondary' : 'primary';
    if (waSenderPhone && waSenderPhone.length !== 10) {
      return say('Primary Shop WhatsApp Sender Number must be a 10-digit mobile number.');
    }
    if (waSenderPhone2 && waSenderPhone2.length !== 10) {
      return say('Secondary Counter WhatsApp Sender Number must be 10 digits (or leave blank).');
    }
    window.glSetWaLaunchMode?.(waLaunchMode);
    const nextCfg = Object.assign({}, cfg, {
      id: cfg.id || 'retail-app-config-main',
      waSenderPhone,
      waSenderLabel,
      waSenderPhone2,
      waSenderLabel2,
      waActiveSenderSlot,
      waSenderUrl,
      waCloudPhoneId,
      waCloudToken,
      waLaunchMode,
      waQuickAction,
      waAutoSendPdfLink: !!f.elements.waAutoSendPdfLink?.checked,
      waPdfFormatEstimate,
      waPdfFormatSale,
      waTplVerify,
      waTplEstimate,
      waTplSale,
      waTplChit
    });
    rgaWriteAuthoritativeAppConfig(nextCfg);
    if (typeof save === 'function') save();
    render();
    say('✓ Shop WhatsApp sender number, PDF formats & custom message formats saved!');
  };

  window.rgaLinkShopWhatsappSender = function(targetMode) {
    const f = document.getElementById('rgaWhatsappForm');
    if (f) {
      if (f.elements.waLaunchMode) f.elements.waLaunchMode.value = targetMode === 'app' ? 'app' : 'web';
      window.rgaSaveWhatsappSettings({ preventDefault: () => {}, target: f });
    }
    const snd = rgaResolveActiveWaSender();
    const numTxt = snd.activeFormatted || 'your Shop WhatsApp number';
    if (targetMode === 'app') {
      try {
        const a = document.createElement('a');
        a.href = 'whatsapp://';
        document.body.appendChild(a);
        a.click();
        setTimeout(() => a.remove(), 300);
      } catch (_) {
        window.location.href = 'whatsapp://';
      }
      say('⚡ Opening WhatsApp Desktop App — make sure ' + numTxt + ' (' + snd.activeLabel + ') is logged in so all customer messages dispatch from ' + numTxt + '!');
      return;
    }
    if (typeof window.glOpenSingleWhatsappTab === 'function') {
      window.glOpenSingleWhatsappTab('https://web.whatsapp.com/', '', '');
    } else {
      window.open('https://web.whatsapp.com/', 'gl_whatsapp_web');
    }
    say('🔗 Opened single persistent WhatsApp Web tab — scan the QR code from ' + numTxt + ' (' + snd.activeLabel + '). All customer Quotations, Bills & 4-Digit Codes reuse this single tab!');
  };

  window.rgaVerifyActiveShopSender = function() {
    const f = document.getElementById('rgaWhatsappForm');
    if (f) window.rgaSaveWhatsappSettings({ preventDefault: () => {}, target: f });
    const snd = rgaResolveActiveWaSender();
    if (snd.activeDigits.length !== 10) {
      f?.elements?.waSenderPhone?.focus();
      return say('Enter your 10-digit Shop WhatsApp Sender Number in Section 1 first, then click Verify Active Sender.');
    }
    const shopName = String((typeof goldleafContext !== 'undefined' && goldleafContext?.shop_name) || (typeof db !== 'undefined' && db?.shopName) || 'Goldleaf Jewellery').trim();
    const checkMsg = '✅ *' + shopName + ' · WhatsApp Sender Connected*\nActive Shop Sender: *' + snd.activeFormatted + '* (' + snd.activeLabel + ')\nAll customer Quotations, Sales Bills & 4-Digit Verifications on this counter will be sent from this WhatsApp account.';
    window.glSendWhatsAppMessage?.({
      phone: snd.activeDigits,
      shopName,
      text: checkMsg,
      successToast: '✓ Sender verification sent to ' + snd.activeFormatted + '!'
    });
  };

  window.rgaPreviewWhatsappPdfFormat = function(docKind) {
    const f = document.getElementById('rgaWhatsappForm');
    const pdfCfg = typeof pdfConfig === 'function' ? pdfConfig('retail') : {};
    const isEst = docKind === 'estimate';
    const rawVal = String((isEst ? f?.elements?.waPdfFormatEstimate?.value : f?.elements?.waPdfFormatSale?.value) || 'use-default').trim();
    const presetVal = String(f?.elements?.waEstSizePreset?.value || '').trim();
    if (isEst && presetVal && window.GL_EST80_SIZE_PRESETS?.[presetVal] && typeof window.glBillDesignerSelectEstPreset === 'function') {
      const curPreset = pdfCfg.estSizePreset || pdfCfg.billDesign?.estSizePreset || 'plus2';
      if (curPreset !== presetVal) window.glBillDesignerSelectEstPreset(presetVal);
    }
    const chosen = (!rawVal || rawVal === 'use-default')
      ? (isEst ? (pdfCfg.estimateTemplate || 'thermal-estimate-80') : (pdfCfg.template || 'classic'))
      : rawVal;
    if (typeof window.previewPdfTemplate === 'function') {
      window.previewPdfTemplate(chosen, isEst ? 'estimate' : 'bill');
    }
  };

  window.rgaTestWhatsappConfig = function() {
    const f = document.getElementById('rgaWhatsappForm');
    if (!f) return;
    const senderUrl = String(f.elements.waSenderUrl?.value || '').trim();
    const phoneId = String(f.elements.waCloudPhoneId?.value || '').trim();
    const token = String(f.elements.waCloudToken?.value || '').trim();
    if (senderUrl && !/^https?:\/\//i.test(senderUrl)) {
      return say('Enter a valid http:// or https:// Webhook URL first.');
    }
    window.rgaSaveWhatsappSettings({ preventDefault: () => {}, target: f });
    const testInp = f.querySelector('#rgaWaTestPhone');
    const cleanPhone = String(testInp?.value || '').replace(/\D+/g, '').slice(0, 10);
    if (cleanPhone.length === 10) {
      window.glTriggerCustomerWaVerify?.('watest', { value: cleanPhone });
      return;
    }
    const modeMsg = senderUrl
      ? 'Saved & Ready: Custom Sender Webhook (' + senderUrl + '). Enter a 10-digit test number to test live.'
      : (phoneId && token)
        ? 'Saved & Ready: Meta WhatsApp Cloud API (Phone ID ' + phoneId + '). Enter a 10-digit test number to send.'
        : 'Saved & Ready: Instant WhatsApp launch & custom message formats active. Enter a 10-digit test number to preview.';
    say(modeMsg);
  };

  function rgaWhatsappView() {
    const html = rgaWhatsappViewInner();
    if (!(window.glIsMobileAppOrPhone && window.glIsMobileAppOrPhone())) return html;
    const lm = html.match(/<select name="waLaunchMode">[\s\S]*?<option value="(\w+)" selected/);
    return html
      .replace(/<button[^>]*rgaLinkShopWhatsappSender\('app'\)[\s\S]*?<\/button>/, '')
      .replace(/<button[^>]*rgaLinkShopWhatsappSender\('web'\)[\s\S]*?<\/button>/, '')
      .replace(/<a href="[^"]*Chrome-Extension\.zip[\s\S]*?<\/a>/, '')
      .replace(/<span class="pill"[^>]*>✓ (?:Built-in Single-Tab[^<]*|Chrome Single-Tab Bridge Active)<\/span>/, '')
      .replace(/<small class="muted" style="font-size:11.2px;flex:1 1 100%">Single-Tab Mode[\s\S]*?<\/small>/, '<small class="muted" style="font-size:11.2px;flex:1 1 100%">📱 Native mobile WhatsApp app direct send — messages open straight in WhatsApp on this phone.</small>')
      .replace(/<label class="rco-field"><span>Desktop WhatsApp Launch Target<\/span>[\s\S]*?<\/label>/, '<input type="hidden" name="waLaunchMode" value="' + (lm ? lm[1] : 'web') + '">');
  }
  function rgaWhatsappViewInner() {
    if (typeof window.glCanAccessWhatsApp === 'function' && !window.glCanAccessWhatsApp()) {
      return '<section class="panel" style="border-left:4px solid #d4af37">'
        + '<h2 style="margin-top:0">🔒 WhatsApp Integration — Module Not Enabled</h2>'
        + '<p>WhatsApp Integration is controlled per shop by <b>Super Admin</b>. Enable <b>WhatsApp Module</b> under <b>Super Admin → Shops &amp; access</b> for this shop to unlock Estimation, Sales, Chit &amp; Customer 4-digit WhatsApp features.</p>'
        + '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">'
        + '<button type="button" class="primary" onclick="rgaState.settingsActive=\'\';render()">← Back to All Settings</button>'
        + (typeof goldleafContext !== 'undefined' && goldleafContext?.is_super_admin ? '<button type="button" onclick="platformOpen(\'Shops & access\')">◈ Open Super Admin → Shops &amp; access</button>' : '')
        + '</div></section>';
    }
    const cfg = window.rgaGetAppConfig();
    const modeInfo = typeof window.glGetWaDispatchMode === 'function' ? window.glGetWaDispatchMode() : { apiConfigured: false, launchMode: 'web', quickAction: 'ask', modeLabel: 'WhatsApp Web (Warm Tab Reuse)' };
    const shopName = String((typeof goldleafContext !== 'undefined' && goldleafContext?.shop_name) || (typeof db !== 'undefined' && db?.shopName) || 'Goldleaf Jewellery').trim();
    const activeTab = ['verify', 'estimate', 'sale', 'chit'].includes(rgaState.waTplTab) ? rgaState.waTplTab : 'verify';
    rgaState.waTplTab = activeTab;
    const presets = window.GL_WA_PRESETS || { verify: [], estimate: [], sale: [], chit: [] };
    const defaults = window.GL_WA_DEFAULT_TEMPLATES || {};
    const curVerify = cfg.waTplVerify !== undefined && cfg.waTplVerify !== '' ? cfg.waTplVerify : (defaults.verify || presets.verify?.[0]?.tpl || '');
    const curEstimate = cfg.waTplEstimate || '';
    const curSale = cfg.waTplSale !== undefined && cfg.waTplSale !== '' ? cfg.waTplSale : (defaults.sale || presets.sale?.[0]?.tpl || '');
    const curChit = cfg.waTplChit !== undefined && cfg.waTplChit !== '' ? cfg.waTplChit : (defaults.chit || presets.chit?.[0]?.tpl || '');
    const pdfCfgNow = typeof pdfConfig === 'function' ? pdfConfig('retail') : {};
    const pdfLayouts = window.GL_PDF_LAYOUTS || {};
    const estLayouts = window.GL_PDF_ESTIMATE_LAYOUTS || {
      'thermal-estimate-80': { name: '80mm Thermal Quotation (3" POS)' },
      'thermal-estimate-58': { name: '58mm Thermal Quotation (2" Mini POS)' }
    };
    const estPresetsMap = window.GL_EST80_SIZE_PRESETS || {};
    const curEstPresetId = pdfCfgNow.estSizePreset || pdfCfgNow.billDesign?.estSizePreset || 'plus2';
    const curEstPresetObj = estPresetsMap[curEstPresetId] || { short: 'Option C · +2' };
    const defEstLayoutName = (estLayouts[pdfCfgNow.estimateTemplate || 'thermal-estimate-80']?.name || '80mm Thermal Quotation') + ' · ' + (curEstPresetObj.short || curEstPresetId);
    const defBillLayoutName = pdfLayouts[pdfCfgNow.template || 'classic']?.name || 'A4 Classic Invoice';
    const curWaEstFmt = cfg.waPdfFormatEstimate || 'use-default';
    const curWaSaleFmt = cfg.waPdfFormatSale || 'use-default';
    const estFmtOptsHtml = '<option value="use-default" ' + (curWaEstFmt === 'use-default' ? 'selected' : '') + '>✓ Follow Format Designer &amp; Modal View (' + esc(defEstLayoutName) + ')</option>'
      + Object.entries(estLayouts).map(([id, item]) => '<option value="' + esc(id) + '" ' + (curWaEstFmt === id ? 'selected' : '') + '>🧾 ' + esc(item.name) + '</option>').join('')
      + Object.entries(pdfLayouts).filter(([id]) => !id.startsWith('thermal-')).map(([id, item]) => '<option value="' + esc(id) + '" ' + (curWaEstFmt === id ? 'selected' : '') + '>📄 ' + esc(item.name) + '</option>').join('');
    const saleFmtOptsHtml = '<option value="use-default" ' + (curWaSaleFmt === 'use-default' ? 'selected' : '') + '>✓ Follow Format Designer (' + esc(defBillLayoutName) + ')</option>'
      + Object.entries(pdfLayouts).map(([id, item]) => '<option value="' + esc(id) + '" ' + (curWaSaleFmt === id ? 'selected' : '') + '>📄 ' + esc(item.name) + '</option>').join('');
    const estSizeOptsHtml = Object.values(estPresetsMap).map(sp => '<option value="' + esc(sp.id) + '" ' + (curEstPresetId === sp.id ? 'selected' : '') + '>' + esc(sp.name) + '</option>').join('');
    const canOpenDesigner = typeof window.glOpenPrintFormatDesigner === 'function' && (typeof window.glShopHasFeature !== 'function' || window.glShopHasFeature('format_designer') || (typeof goldleafContext !== 'undefined' && goldleafContext?.is_super_admin));

    const tabSpecs = [
      ['verify', '🔒 4-Digit Verification', curVerify, 'waTplVerify', ['{shop}','{senderPhone}','{code}','{customer}','{phone}'], 'Sent when clicking the green WhatsApp Verify icon next to Customer Mobile. Use *asterisks* for bold.'],
      ['estimate', '🧾 Estimation / Quotation', curEstimate, 'waTplEstimate', ['{shop}','{senderPhone}','{customer}','{docNo}','{date}','{validUntil}','{items}','{itemsShort}','{netWeight}','{goldRate}','{silverRate}','{total}','{pdfLink}'], 'Pick any preset or type your own format (leave blank to use full automatic showroom item table).'],
      ['sale', '📄 Sales Bill / Invoice', curSale, 'waTplSale', ['{shop}','{senderPhone}','{customer}','{docNo}','{date}','{itemsShort}','{netWeight}','{total}','{paid}','{balance}'], 'Sent when clicking WhatsApp on Sales History bills.'],
      ['chit', '💎 Chit / Savings', curChit, 'waTplChit', ['{shop}','{senderPhone}','{customer}','{docNo}','{scheme}','{paid}','{total}','{netWeight}'], 'Sent when sharing Chit Passbook updates or instalment receipts.']
    ];
    const sndInfo = rgaResolveActiveWaSender(cfg);
    setTimeout(() => window.rgaWaRefreshPreview?.(), 0);

    return '<section class="panel" style="max-width:980px">'
      + '<style>'
      + '.rga-wa-tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}'
      + '.rga-wa-tab-btn{padding:6px 12px;min-height:33px;border-radius:9px;border:1.5px solid var(--line,#d6cfc0);background:var(--white,#fff);color:var(--ink,#13251c);font-size:12px;font-weight:750;cursor:pointer}'
      + '.rga-wa-tab-btn.is-active{background:#0f4c32;color:#fff;border-color:#0f4c32;box-shadow:0 2px 8px rgba(15,76,50,.22)}'
      + '.rga-wa-preset-row{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:8px}'
      + '.rga-wa-preset-chip{padding:4px 10px;min-height:28px;border-radius:999px;border:1px solid #86efac;background:#f0fdf4;color:#166534;font-size:11.3px;font-weight:750;cursor:pointer}'
      + '.rga-wa-preset-chip:hover,.rga-wa-preset-chip.is-selected{background:#15803d;color:#fff;border-color:#15803d}'
      + '.rga-wa-var-row{display:flex;gap:5px;flex-wrap:wrap;align-items:center;margin-bottom:8px}'
      + '.rga-wa-var-chip{padding:2px 8px;min-height:24px;border-radius:6px;border:1px dashed var(--line,#cbd5e1);background:var(--paper,#f8fafc);color:var(--ink,#1e293b);font-family:Consolas,monospace;font-size:11px;font-weight:700;cursor:pointer}'
      + '.rga-wa-var-chip:hover{border-color:#0f4c32;background:#ecfdf5;color:#0f4c32}'
      + '.rga-wa-studio-grid{display:grid;grid-template-columns:1.18fr 0.95fr;gap:12px;align-items:stretch}'
      + '@media(max-width:780px){.rga-wa-studio-grid{grid-template-columns:1fr}}'
      + '.rga-wa-editor-ta{width:100%;box-sizing:border-box;min-height:152px;padding:10px 12px;border-radius:10px;border:1.5px solid #16a34a;background:var(--white,#fff);color:var(--ink,#13251c);font:600 12.8px/1.45 Inter,"Segoe UI",sans-serif;resize:vertical}'
      + '.rga-wa-phone-frame{border-radius:14px;padding:12px;background:#efeae2;border:1.5px solid #d1c7b7;display:flex;flex-direction:column;justify-content:space-between;min-height:175px}'
      + 'html[data-theme="dark"] .rga-wa-phone-frame{background:#0b141a;border-color:#233138}'
      + '.rga-wa-bubble{background:#d9fdd3;color:#111b21;padding:10px 12px;border-radius:12px 12px 2px 12px;font:500 12.5px/1.45 "Segoe UI",Inter,sans-serif;box-shadow:0 1px 3px rgba(0,0,0,.13);word-break:break-word}'
      + 'html[data-theme="dark"] .rga-wa-bubble{background:#005c4b;color:#e9edef}'
      + '</style>'
      + '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px">'
      + '<div><h2 style="margin:0;font-size:17px">⚡ WhatsApp Lightning Speed, Shop Sender Number &amp; Message Studio</h2>'
      + '<p class="muted" style="margin:2px 0 0;font-size:12px">Choose &amp; connect your Shop Outgoing WhatsApp Number, customize message &amp; PDF formats, and dispatch at lightning speed.</p></div>'
      + '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">'
      + '<span class="pill" style="background:#ecfdf5;color:#0f4c32;border:1px solid #6ee7b7;font-weight:800">📱 Sender: ' + esc(sndInfo.activeFormatted ? (sndInfo.activeFormatted + ' (' + sndInfo.activeLabel + ')') : 'Not Linked Yet — Set Below') + '</span>'
      + '<span class="pill" style="background:#dcfce7;color:#15803d;border:1px solid #86efac;font-weight:800">⚡ ' + esc(modeInfo.modeLabel) + '</span>'
      + '</div>'
      + '</div>'
      + '<form id="rgaWhatsappForm" onsubmit="rgaSaveWhatsappSettings(event)">'
      + '<div class="rco-section-card" style="margin-bottom:12px;border-left:4px solid #16a34a">'
      + '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px">'
      + '<div><h3 style="margin:0">1 · Shop Outgoing WhatsApp Sender Number &amp; Device Link (நம் கடை வாட்ஸ்அப் எண்)</h3>'
      + '<small class="muted" style="display:block;margin-top:2px">Customer Quotations, Bills &amp; 4-Digit Codes go <b>FROM</b> the Shop WhatsApp Number linked on this PC\'s WhatsApp Web / WhatsApp Desktop App (or from your Meta Cloud API Phone ID if configured below).</small></div>'
      + '</div>'
      + '<div class="rco-grid">'
      + '<label class="rco-field"><span>Primary Shop WhatsApp Number (10 Digits)</span><input name="waSenderPhone" type="tel" inputmode="numeric" maxlength="10" placeholder="e.g. 9876543210" value="' + esc(sndInfo.p1) + '" oninput="this.value=this.value.replace(/\\D+/g,\'\').slice(0,10);rgaWaRefreshPreview()"></label>'
      + '<label class="rco-field"><span>Primary Number Label</span><input name="waSenderLabel" placeholder="Main Showroom / Billing" value="' + esc(sndInfo.l1) + '"></label>'
      + '<label class="rco-field"><span>Secondary / Counter 2 WhatsApp (Optional)</span><input name="waSenderPhone2" type="tel" inputmode="numeric" maxlength="10" placeholder="Optional 2nd number" value="' + esc(sndInfo.p2) + '" oninput="this.value=this.value.replace(/\\D+/g,\'\').slice(0,10);rgaWaRefreshPreview()"></label>'
      + '<label class="rco-field"><span>Secondary Number Label</span><input name="waSenderLabel2" placeholder="Billing Counter 2 / Chit Desk" value="' + esc(sndInfo.l2) + '"></label>'
      + '<label class="rco-field wide"><span>Active Outgoing Shop Sender Number for This Shop / Counter</span><select name="waActiveSenderSlot" onchange="rgaWaRefreshPreview()">'
      + '<option value="primary" ' + (sndInfo.slot !== 'secondary' ? 'selected' : '') + '>📱 Primary Shop Number' + (sndInfo.p1 ? (' (+91 ' + esc(sndInfo.p1) + ' · ' + esc(sndInfo.l1) + ')') : ' (Enter 10-digit number above)') + '</option>'
      + '<option value="secondary" ' + (sndInfo.slot === 'secondary' ? 'selected' : '') + '>📱 Secondary / Counter 2 Number' + (sndInfo.p2 ? (' (+91 ' + esc(sndInfo.p2) + ' · ' + esc(sndInfo.l2) + ')') : ' (Enter 2nd number above to use)') + '</option>'
      + '</select></label>'
      + '</div>'
      + '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:10px;padding-top:10px;border-top:1px dashed var(--line,#dfd6c5)">'
      + '<button type="button" class="primary" onclick="rgaLinkShopWhatsappSender(\'web\')" style="min-height:35px;padding:4px 12px;font-size:12px;font-weight:800">🔗 Open / Link Single WhatsApp Web Tab</button>'
      + '<button type="button" onclick="rgaLinkShopWhatsappSender(\'app\')" style="min-height:35px;padding:4px 12px;font-size:12px;font-weight:750">⚡ Link WhatsApp Desktop App (0 Tabs)</button>'
      + '<button type="button" onclick="rgaVerifyActiveShopSender()" style="min-height:35px;padding:4px 12px;font-size:12px;font-weight:750">🧪 Verify Active Sender (Self-Test)</button>'
      + (window.__glNativeSingleTabWhatsApp
        ? '<span class="pill" style="background:#dcfce7;color:#15803d;border:1px solid #86efac;font-size:11px;font-weight:800">✓ Built-in Single-Tab Zero-Reload Active</span>'
        : (document.documentElement?.dataset?.glWaSingleTabExt === '1'
          ? '<span class="pill" style="background:#dcfce7;color:#15803d;border:1px solid #86efac;font-size:11px;font-weight:800">✓ Chrome Single-Tab Bridge Active</span>'
          : '<a href="https://github.com/gengadharan28-collab/goldleaf-jewellery-ledger/raw/main/Goldleaf-WhatsApp-Single-Tab-Chrome-Extension.zip?v=2.39.20" style="display:inline-flex;align-items:center;gap:5px;min-height:33px;padding:4px 11px;border-radius:8px;background:#eff6ff;color:#1d4ed8;border:1px solid #93c5fd;font-size:11.5px;font-weight:750;text-decoration:none" title="Install in Chrome (chrome://extensions) so Goldleaf reuses your already-open WhatsApp Web Chrome tab with zero reload!">🧩 Chrome Single-Tab Bridge (.zip · Zero Reload)</a>'))
      + '<small class="muted" style="font-size:11.2px;flex:1 1 100%">Single-Tab Mode: Inside <b>Goldleaf Secure Windows App</b> (and <b>WhatsApp Desktop App</b>), all messages automatically reuse <b>1 single tab with zero reload</b>. In Google Chrome, install <b>Chrome Single-Tab Bridge (.zip)</b> once so Chrome reuses your already-open WhatsApp Web tab without reloading!</small>'
      + '</div>'
      + '</div>'
      + '<div class="rco-section-card" style="margin-bottom:12px">'
      + '<h3>2 · Message Format Designer &amp; Ready-Made Presets (Typeable + Live Preview)</h3>'
      + '<div class="rga-wa-tabs" role="tablist">'
      + tabSpecs.map(([k, lbl]) => '<button type="button" class="rga-wa-tab-btn' + (activeTab === k ? ' is-active' : '') + '" data-wa-tab="' + k + '" onclick="rgaWaSwitchTplTab(\'' + k + '\')">' + lbl + '</button>').join('')
      + '</div>'
      + '<div class="rga-wa-studio-grid">'
      + '<div>'
      + tabSpecs.map(([k, lbl, val, fieldName, varsList, hint]) => {
          const pList = presets[k] || [];
          return '<div class="rga-wa-tpl-pane" data-wa-pane="' + k + '"' + (activeTab === k ? '' : ' hidden') + '>'
            + '<div class="rga-wa-preset-row"><small style="font-weight:800;color:#0f4c32">Presets:</small>'
            + pList.map(p => '<button type="button" class="rga-wa-preset-chip' + (val === p.tpl ? ' is-selected' : '') + '" data-wa-kind="' + k + '" data-preset-id="' + esc(p.id) + '" onclick="rgaWaApplyPreset(\'' + k + '\',\'' + esc(p.id) + '\')">✨ ' + esc(p.label) + '</button>').join('')
            + '<button type="button" onclick="rgaWaResetTpl(\'' + k + '\')" style="min-height:26px;padding:2px 8px;font-size:11px;border-radius:999px" title="Reset to default format">↺ Default</button>'
            + '</div>'
            + '<div class="rga-wa-var-row"><small class="muted" style="font-weight:700;font-size:11px">Insert tag:</small>'
            + varsList.map(v => '<button type="button" class="rga-wa-var-chip" onclick="rgaWaInsertVar(\'' + v + '\')">＋ ' + v + '</button>').join('')
            + '</div>'
            + '<textarea id="rgaWaTplInput_' + k + '" name="' + fieldName + '" class="rga-wa-editor-ta" placeholder="' + (k === 'estimate' ? 'Choose a preset above or type your custom quotation format here (leave blank for full automatic item breakdown)…' : 'Type your custom WhatsApp message format…') + '" oninput="rgaWaRefreshPreview()">' + esc(val) + '</textarea>'
            + '<div class="muted" style="font-size:11px;margin-top:4px">' + esc(hint) + '</div>'
            + '</div>';
        }).join('')
      + '</div>'
      + '<div class="rga-wa-phone-frame">'
      + '<div>'
      + '<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:8px;padding-bottom:6px;border-bottom:1px solid rgba(0,0,0,.08)">'
      + '<span style="font-size:11.5px;font-weight:800;color:#075e54">💬 Live Preview · <span id="rgaWaPreviewKindLbl">4-Digit Verification</span></span>'
      + '<span id="rgaWaPreviewSenderBadge" style="font-size:10.5px;font-weight:700;color:#15803d">' + esc(sndInfo.activeFormatted ? ('From: ' + sndInfo.activeFormatted + ' · ' + shopName) : shopName) + '</span>'
      + '</div>'
      + '<div id="rgaWaLivePreviewBubble" class="rga-wa-bubble"></div>'
      + '</div>'
      + '<div style="text-align:right;font-size:10px;color:#667781;margin-top:8px">Instant Preview · *text* renders bold ✓✓</div>'
      + '</div>'
      + '</div>'
      + '</div>'
      + '<div class="rco-section-card" style="margin-bottom:12px">'
      + '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px">'
      + '<h3 style="margin:0">3 · WhatsApp PDF &amp; Bill Format Chooser (1:1 Synced with Modal View &amp; Format Designer)</h3>'
      + (canOpenDesigner ? '<button type="button" onclick="window.glOpenPrintFormatDesigner(\'bill\')" style="min-height:29px;padding:3px 10px;font-size:11.5px;font-weight:750;border-radius:8px">🎨 Open Format Designer</button>' : '')
      + '</div>'
      + '<div class="rco-grid">'
      + '<div class="rco-field wide"><span>🧾 Estimation / Quotation WhatsApp PDF Format</span><div style="display:flex;gap:6px;align-items:center"><select name="waPdfFormatEstimate" style="flex:1;min-width:0">' + estFmtOptsHtml + '</select><button type="button" onclick="rgaPreviewWhatsappPdfFormat(\'estimate\')" title="Preview Estimation PDF Format" style="flex:0 0 auto;min-height:36px;padding:4px 10px;font-size:11.8px;font-weight:750;white-space:nowrap">👁 Preview PDF</button></div></div>'
      + '<div class="rco-field wide"><span>📄 Sales Bill / Invoice WhatsApp PDF Format</span><div style="display:flex;gap:6px;align-items:center"><select name="waPdfFormatSale" style="flex:1;min-width:0">' + saleFmtOptsHtml + '</select><button type="button" onclick="rgaPreviewWhatsappPdfFormat(\'bill\')" title="Preview Sales Bill PDF Format" style="flex:0 0 auto;min-height:36px;padding:4px 10px;font-size:11.8px;font-weight:750;white-space:nowrap">👁 Preview Bill</button></div></div>'
      + (estSizeOptsHtml ? '<label class="rco-field wide"><span>📐 80mm Quotation Typography &amp; Column Style (Synced across Modal View, Print &amp; WhatsApp PDF)</span><select name="waEstSizePreset">' + estSizeOptsHtml + '</select></label>' : '')
      + '</div>'
      + '</div>'
      + '<div class="rco-section-card">'
      + '<h3>4 · Lightning Dispatch Speed &amp; Optional Official Meta Cloud API</h3>'
      + '<div class="rco-grid">'
      + '<label class="rco-field"><span>Desktop WhatsApp Launch Target</span><select name="waLaunchMode">'
      + '<option value="web" ' + (modeInfo.launchMode !== 'app' ? 'selected' : '') + '>🌐 WhatsApp Web (Reuse Warm Single Tab — Fast)</option>'
      + '<option value="app" ' + (modeInfo.launchMode === 'app' ? 'selected' : '') + '>⚡ WhatsApp Desktop App (Instant &lt;0.1s · whatsapp://)</option>'
      + '</select></label>'
      + '<label class="rco-field"><span>Quotation WhatsApp Click Behaviour</span><select name="waQuickAction">'
      + '<option value="ask" ' + ((cfg.waQuickAction || 'ask') === 'ask' ? 'selected' : '') + '>Ask: SMS / PDF (Pre-builds PDF in 0ms)</option>'
      + '<option value="sms" ' + (cfg.waQuickAction === 'sms' ? 'selected' : '') + '>⚡ 1-Click Instant Message (0ms)</option>'
      + '<option value="pdf" ' + (cfg.waQuickAction === 'pdf' ? 'selected' : '') + '>📄 1-Click Instant PDF</option>'
      + '</select></label>'
      + '<label class="rco-field wide"><span>Custom Sender Webhook URL (Optional · POST JSON for Background 0-Tap Send)</span><input name="waSenderUrl" type="url" placeholder="https://your-server.com/api/send-whatsapp" value="' + esc(cfg.waSenderUrl || '') + '"></label>'
      + '<div class="rco-field wide" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:8px 10px;border-radius:10px;border:1px dashed var(--line,#d8d1c2);background:var(--paper,#faf8f3)">'
      + '<span style="font-size:11.5px;color:var(--muted,#57534e);flex:1 1 220px">Want 0-click send on <b>Mobile + Desktop</b> with zero API fees? Run the free Shop PC Bridge &amp; paste its URL above.</span>'
      + '<a href="./Goldleaf-WhatsApp-Zero-Click-Bridge.zip" download style="display:inline-flex;align-items:center;gap:5px;min-height:32px;padding:4px 10px;border-radius:8px;border:1px solid #18392a;background:#18392a;color:#fff;font-size:11.5px;font-weight:700;text-decoration:none">📥 Download 0-Click Bridge (.zip)</a>'
      + '<a href="./Goldleaf-WhatsApp-Single-Tab-Chrome-Extension.zip" download style="display:inline-flex;align-items:center;gap:5px;min-height:32px;padding:4px 10px;border-radius:8px;border:1px solid #15803d;color:#15803d;font-size:11.5px;font-weight:700;text-decoration:none">🧩 Chrome 1-Click Extension (.zip)</a>'
      + '</div>'
      + '<label class="rco-field"><span>Meta Cloud Phone Number ID (Optional)</span><input name="waCloudPhoneId" placeholder="e.g. 384920194827110" value="' + esc(cfg.waCloudPhoneId || '') + '"></label>'
      + '<label class="rco-field"><span>Meta Cloud Bearer Token (Optional)</span><input name="waCloudToken" type="password" autocomplete="off" placeholder="EAAG..." value="' + esc(cfg.waCloudToken || '') + '"></label>'
      + '<label class="rco-check wide"><input type="checkbox" name="waAutoSendPdfLink" ' + (cfg.waAutoSendPdfLink !== false ? 'checked' : '') + '> Auto-attach cloud Quotation / Bill PDF link when logged in (falls back instantly to local PDF download)</label>'
      + '</div>'
      + '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-top:12px">'
      + '<div style="display:flex;gap:6px;align-items:center"><input id="rgaWaTestPhone" type="tel" inputmode="numeric" maxlength="10" pattern="[0-9]{10}" placeholder="10-digit test mobile" oninput="this.value=this.value.replace(/\\D+/g,\'\').slice(0,10)" style="width:170px;min-height:34px;height:34px;padding:4px 8px;border-radius:8px"><button type="button" onclick="rgaTestWhatsappConfig()">🧪 Save &amp; Test 4-Digit Code</button></div>'
      + '<button type="submit" class="primary">💾 Save WhatsApp Settings &amp; Formats</button>'
      + '</div>'
      + '</div>'
      + '</form>'
      + '</section>';
  }

  function rgaDefaultsView() {
    const d = typeof window.glGetSystemDefaults === 'function' ? window.glGetSystemDefaults() : {};
    const estGst = !!d.estimateGstEnabled;
    const salGst = !!d.salesGstEnabled;
    const sel = (opts, cur) => opts.map(([v, l]) => '<option value="' + esc(v) + '" ' + (String(v) === String(cur) ? 'selected' : '') + '>' + esc(l) + '</option>').join('');
    return '<section class="panel" style="max-width:940px">'
      + '<style>'
      + '.rga-def-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:8px;margin-top:8px}'
      + '.rga-def-card{padding:11px 13px;border-radius:11px;border:1px solid var(--line,#dcd5c5);background:var(--paper,#faf8f3);margin-bottom:10px}'
      + '.rga-def-card h3{margin:0 0 4px;font-size:13.5px;color:#0f4c32;display:flex;align-items:center;justify-content:space-between;gap:8px}'
      + '.rga-def-sw-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:8px;margin:8px 0}'
      + '.rga-def-sw{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 11px;border-radius:10px;border:1.5px solid var(--line,#d6cfc0);background:var(--white,#fff);cursor:pointer}'
      + '.rga-def-sw b{display:block;font-size:12.5px;color:var(--ink,#13251c)}'
      + '.rga-def-sw small{display:block;font-size:11px;color:var(--muted,#627068);margin-top:1px}'
      + '.rga-def-f{display:flex;flex-direction:column;gap:3px;font-size:11.2px;font-weight:700;color:var(--muted,#5c6962)}'
      + '.rga-def-f input,.rga-def-f select{min-height:33px;height:33px;padding:4px 8px;border-radius:8px;border:1px solid var(--line,#d6cfc0);background:var(--white,#fff);color:var(--ink,#13251c);font-size:12.5px}'
      + '</style>'
      + '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px">'
      + '<div><h2 style="margin:0;font-size:17px">⚡ Showroom Defaults — GST, Estimation, Sales &amp; Print</h2>'
      + '<p class="muted" style="margin:2px 0 0;font-size:12px">Configure once and save — every setting stays locked permanently across refreshes, devices &amp; sessions until you change it here.</p></div>'
      + '<span class="pill" style="background:#ecfdf5;color:#0f4c32;border:1px solid #86efac;font-weight:800">☁️ Permanent Cloud Sync</span>'
      + '</div>'
      + '<form id="rgaDefaultsForm" onsubmit="rgaSaveSystemDefaults(event)">'
      + '<div class="rga-def-card">'
      + '<h3><span>1 · Default GST &amp; Tax Settings</span><small class="muted" style="font-weight:600;font-size:11px">Manual ON/OFF inside individual bills &amp; quotations still works anytime</small></h3>'
      + '<div class="rga-def-sw-grid">'
      + '<label class="rga-def-sw" style="border-color:' + (estGst ? '#16a34a' : 'var(--line,#d6cfc0)') + '">'
      + '<span><b>🧾 Default GST on New Estimations / Quotations</b><small>Start every new Quotation with GST (' + esc(d.gstRate ?? 3) + '%) switched ON</small></span>'
      + '<span style="display:inline-flex;align-items:center;gap:6px"><span id="rgaDefEstGstBadge" style="padding:2px 7px;border-radius:999px;font-size:10.5px;font-weight:800;background:' + (estGst ? '#dcfce7' : '#f1f5f9') + ';color:' + (estGst ? '#166534' : '#475569') + '">' + (estGst ? 'ON' : 'OFF') + '</span><input type="checkbox" name="estimateGstEnabled" ' + (estGst ? 'checked' : '') + ' onchange="rgaInstantDefaultGstToggle(\'estimate\',this.checked)"></span>'
      + '</label>'
      + '<label class="rga-def-sw" style="border-color:' + (salGst ? '#16a34a' : 'var(--line,#d6cfc0)') + '">'
      + '<span><b>📄 Default GST on New Retail Sales Bills</b><small>Start every new Customer Tax Invoice with GST (' + esc(d.gstRate ?? 3) + '%) switched ON</small></span>'
      + '<span style="display:inline-flex;align-items:center;gap:6px"><span id="rgaDefSalesGstBadge" style="padding:2px 7px;border-radius:999px;font-size:10.5px;font-weight:800;background:' + (salGst ? '#dcfce7' : '#f1f5f9') + ';color:' + (salGst ? '#166534' : '#475569') + '">' + (salGst ? 'ON' : 'OFF') + '</span><input type="checkbox" name="salesGstEnabled" ' + (salGst ? 'checked' : '') + ' onchange="rgaInstantDefaultGstToggle(\'sales\',this.checked)"></span>'
      + '</label>'
      + '</div>'
      + '<div class="rga-def-grid">'
      + '<label class="rga-def-f"><span>Default GST Percentage (%)</span><input type="number" name="gstRate" min="0" max="28" step="0.01" value="' + esc(d.gstRate ?? 3) + '"></label>'
      + '<label class="rga-def-f"><span>GST Tax Split Mode</span><select name="gstMode">' + sel([['cgst_sgst', 'CGST + SGST (Intra-State)'], ['igst', 'IGST (Inter-State)']], d.gstMode || 'cgst_sgst') + '</select></label>'
      + '<label class="rga-def-f"><span>Default Jewellery HSN Code</span><input type="text" name="hsn" maxlength="12" placeholder="7113" value="' + esc(d.hsn || '7113') + '"></label>'
      + '</div>'
      + '</div>'
      + '<div class="rga-def-card">'
      + '<h3><span>2 · Estimation &amp; Sales Entry Defaults</span><small class="muted" style="font-weight:600;font-size:11px">Pre-selected on every fresh Quotation &amp; Sales Bill</small></h3>'
      + '<div class="rga-def-grid">'
      + '<label class="rga-def-f"><span>Default Estimation Entry Mode</span><select name="defaultEstMode">' + sel([['tag', 'Tag / Barcode Scan'], ['manual', 'Manual Item Entry'], ['multi', 'Multi-Tag Picker']], d.defaultEstMode || 'tag') + '</select></label>'
      + '<label class="rga-def-f"><span>Default Metal Type</span><select name="defaultMetal">' + sel([['Gold', 'Gold'], ['Silver', 'Silver'], ['Platinum', 'Platinum']], d.defaultMetal || 'Gold') + '</select></label>'
      + '<label class="rga-def-f"><span>Default Gold Purity (%)</span><select name="defaultPurity">' + sel([[92, '22K · 92% (Showroom Std)'], [91.6, '22K · 91.6% (BIS 916)'], [75, '18K · 75% (750)'], [99.9, '24K · 99.9% (Fine Gold)'], [92.5, '92.5% (Sterling Silver)']], d.defaultPurity ?? 92) + '</select></label>'
      + '<label class="rga-def-f"><span>Default Wastage (VA) Mode</span><select name="defaultWastageMode">' + sel([['percent', 'Percentage (%)'], ['grams', 'Weight in Grams (g)']], d.defaultWastageMode || 'percent') + '</select></label>'
      + '<label class="rga-def-f"><span>Default Making Charge Mode</span><select name="defaultMakingMode">' + sel([['piece', 'Per Piece (/pc)'], ['gram', 'Per Gram (/g)'], ['fixed', 'Fixed Amount (₹)'], ['percent', 'Percentage (%)']], d.defaultMakingMode || 'piece') + '</select></label>'
      + '<label class="rga-def-f"><span>Default Payable Round-Off</span><select name="defaultRoundMode">' + sel([['none', 'No Round-Off (Exact)'], ['up', 'Round Up (₹)'], ['down', 'Round Down (₹)']], d.defaultRoundMode || 'none') + '</select></label>'
      + '<label class="rga-def-f"><span>Default Payment / Collection Mode</span><select name="defaultPaymentMethod">' + sel([['Cash', 'Cash'], ['GPay', 'GPay / UPI'], ['PhonePe', 'PhonePe'], ['Card', 'Card / POS'], ['Bank transfer', 'Bank Transfer / NEFT'], ['Cheque', 'Cheque']], d.defaultPaymentMethod || 'Cash') + '</select></label>'
      + '<label class="rga-def-f"><span>Old Gold 24K Rate Source</span><select name="oldGoldRateSource">' + sel([['both', 'Both (Book + Cash Dropdown)'], ['rateBook', 'Pure Rate Book Only'], ['cashRate', 'Gold Pure Cash Rate Only']], d.oldGoldRateSource || 'both') + '</select></label>'
      + '</div>'
      + '</div>'
      + '<div class="rga-def-card">'
      + '<h3><span>3 · Default Paper &amp; Slip Formats</span><small class="muted" style="font-weight:600;font-size:11px">Synced with Print &amp; PDF Templates</small></h3>'
      + '<div class="rga-def-grid">'
      + '<label class="rga-def-f"><span>Default Sales Bill Paper Format</span><select name="template">' + sel([['classic', 'A4 Classic Invoice'], ['detailed', 'A4 Detailed Landscape'], ['modern', 'A4 Modern Branded'], ['compact-a5-p', 'A5 Portrait Slip'], ['compact-a5-l', 'A5 Landscape Slip'], ['thermal-80', '80mm Thermal POS (3")'], ['thermal-58', '58mm Pocket Roll (2")']], d.template || 'classic') + '</select></label>'
      + '<label class="rga-def-f"><span>Default Estimation Slip Size</span><select name="estimateTemplate">' + sel([['thermal-estimate-80', '80mm Option A Slip (3")'], ['thermal-estimate-58', '58mm Option A Slip (2")']], d.estimateTemplate || 'thermal-estimate-80') + '</select></label>'
      + '<label class="rga-def-f"><span>Default Thermal Roll Width</span><select name="thermalSize">' + sel([['3inch', '3 Inch (80mm Roll)'], ['2inch', '2 Inch (58mm Roll)'], ['4inch', '4 Inch (104mm Wide)']], d.thermalSize || '3inch') + '</select></label>'
      + '</div>'
      + '</div>'
      + '<div style="display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap">'
      + '<button type="submit" class="primary" style="min-height:36px;padding:0 18px;font-weight:800">💾 Save All Defaults Permanently</button>'
      + '</div>'
      + '</form></section>';
  }

  function rgaEnabledSettingsHub() {
    const mbEnabled = typeof window.glShopHasFeature === 'function' ? window.glShopHasFeature('multi_branch') : false;
    const themeEnabled = typeof window.glCanAccessDeviceAppearance === 'function'
      ? window.glCanAccessDeviceAppearance()
      : (typeof window.glCanAccessAppearanceStudio === 'function' ? window.glCanAccessAppearanceStudio() : true);
    const fdEnabled = typeof window.glCanAccessFormatDesigner === 'function' ? window.glCanAccessFormatDesigner() : false;
    const waEnabled = typeof window.glCanAccessWhatsApp === 'function' ? window.glCanAccessWhatsApp() : false;
    const backupEnabled = typeof window.glShopHasFeature !== 'function' || (window.glShopHasFeature('backup_drive') || window.glShopHasFeature('backup_nav'));
    const loanEnabled = typeof goldleafContext === 'undefined' || !goldleafContext || goldleafContext.jewel_loan_enabled !== false;
    return RGA_SETTINGS_HUB.map(([catName, items]) => {
      if (catName === 'Jewel Loan Setup' && !loanEnabled) return null;
      const allowed = items.filter(([, key]) => {
        if (key === 'Branch' && !mbEnabled) return false;
        if (key === 'Appearance' && !themeEnabled) return false;
        if (key === 'Format Designer' && !fdEnabled) return false;
        if (key === 'WhatsApp' && !waEnabled) return false;
        if (key === 'Backup' && !backupEnabled) return false;
        return true;
      });
      return allowed.length ? [catName, allowed] : null;
    }).filter(Boolean);
  }

  function rgaSettingsSideRailHtml(enabledHub, active, activeLabel) {
    const totalCount = enabledHub.reduce((s, [, it]) => s + it.length, 0);
    const rq = rgaState.settingsRailSearch || '';
    const rqLow = rq.trim().toLowerCase();
    const isCol = !!rgaState.railCollapsed;
    return '<style id="glSetRailStyle">'
      + '.gl-set-shell{display:flex;align-items:flex-start;gap:8px;min-width:0;width:100%}'
      + '.gl-set-rail{width:162px;flex:0 0 162px;position:sticky;top:52px;max-height:calc(100dvh - 64px);display:flex;flex-direction:column;background:var(--white,#fff);border:1px solid var(--line,#dcd5c5);border-radius:10px;overflow:hidden;box-shadow:0 2px 10px rgba(15,46,32,.05);transition:width .16s ease,flex-basis .16s ease}'
      + '.gl-set-rail.is-collapsed{width:32px!important;flex:0 0 32px!important}'
      + '.gl-set-rail.is-collapsed .gl-set-rail-back,.gl-set-rail.is-collapsed .gl-set-rail-search,.gl-set-rail.is-collapsed .gl-set-rail-list{display:none!important}'
      + '.gl-set-rail.is-collapsed .gl-set-rail-head{padding:4px;align-items:center;border-bottom:0}'
      + 'html[data-theme="dark"] .gl-set-rail{background:#14231c;border-color:rgba(255,255,255,.12)}'
      + '.gl-set-rail-head{padding:5px 6px;border-bottom:1px solid var(--line,#e6dfd0);display:flex;flex-direction:column;gap:4px;flex-shrink:0}'
      + 'html[data-theme="dark"] .gl-set-rail-head{border-color:rgba(255,255,255,.09)}'
      + '.gl-set-rail-toprow{display:flex;align-items:center;gap:3px;min-width:0}'
      + '.gl-set-rail-back{flex:1 1 auto;min-width:0;text-align:left;padding:3px 6px!important;min-height:24px!important;height:24px!important;border-radius:6px;font-size:10.6px!important;font-weight:750;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
      + '.gl-set-rail-colbtn{flex:0 0 22px;width:22px!important;min-width:22px!important;min-height:24px!important;height:24px!important;padding:0!important;border-radius:6px;font-size:12px!important;font-weight:800;line-height:1;display:inline-flex;align-items:center;justify-content:center;cursor:pointer}'
      + '.gl-set-rail-search{width:100%;box-sizing:border-box;min-height:24px!important;height:24px!important;padding:2px 6px!important;border-radius:6px;font-size:10.8px!important}'
      + '.gl-set-rail-list{overflow-y:auto;padding:4px 5px;flex:1 1 auto;overscroll-behavior:contain}'
      + '.gl-set-rail-cat{margin-bottom:5px}'
      + '.gl-set-rail-cat:last-child{margin-bottom:0}'
      + '.gl-set-rail-cat-lbl{font-size:8.8px!important;font-weight:800;letter-spacing:.05em;text-transform:uppercase;color:var(--muted,#627068);padding:2px 4px}'
      + '.gl-set-rail-btn{display:flex;align-items:center;justify-content:space-between;width:100%;text-align:left;padding:3px 6px!important;min-height:23px!important;margin:0.5px 0;border:0;border-radius:5px;background:transparent;color:var(--ink,#13251c);font-size:11px!important;font-weight:600;cursor:pointer;line-height:1.18}'
      + '.gl-set-rail-btn > span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%}'
      + '.gl-set-rail-btn:hover{background:var(--erp-soft,#f2ede3)}'
      + '.gl-set-rail-btn.active{background:#0f4c32;color:#ffffff!important;font-weight:750;box-shadow:0 1px 4px rgba(15,76,50,.2)}'
      + 'html[data-theme="dark"] .gl-set-rail-btn{color:#dde8e1}'
      + 'html[data-theme="dark"] .gl-set-rail-btn:hover{background:rgba(255,255,255,.08)}'
      + 'html[data-theme="dark"] .gl-set-rail-btn.active{background:#10b981;color:#052e16!important}'
      + '.gl-set-content{flex:1 1 auto;min-width:0;width:100%}'
      + '.gl-set-mob-bar{display:none;margin-bottom:8px;gap:6px;align-items:center;justify-content:space-between;flex-wrap:wrap}'
      + '@media(max-width:860px){.gl-set-shell{flex-direction:column}.gl-set-mob-bar{display:flex}.gl-set-rail{display:none;position:static;width:100%;flex:none;max-height:320px}.gl-set-rail.is-open{display:flex}}'
      + '</style>'
      + '<div class="gl-set-mob-bar">'
      + '<button type="button" class="primary" onclick="rgaToggleMobileSetRail()">☰ Settings (' + totalCount + ')</button>'
      + '<button type="button" onclick="rgaState.settingsActive=\'\';render()">← All Settings</button>'
      + '</div>'
      + '<aside id="glSetRail" class="gl-set-rail' + (isCol ? ' is-collapsed' : '') + '" aria-label="Settings Navigation">'
      + '<div class="gl-set-rail-head">'
      + '<div class="gl-set-rail-toprow">'
      + '<button type="button" class="primary gl-set-rail-back" title="All Settings (' + enabledHub.length + ' · ' + totalCount + ')" onclick="rgaState.settingsActive=\'\';render()">← All (' + enabledHub.length + '·' + totalCount + ')</button>'
      + '<button type="button" id="glSetRailCollapseBtn" class="gl-set-rail-colbtn" onclick="rgaToggleRailCollapse()" title="' + (isCol ? 'Expand Settings Menu' : 'Collapse Settings Menu for Extra Space') + '">' + (isCol ? '»' : '«') + '</button>'
      + '</div>'
      + '<input type="search" class="gl-set-rail-search" placeholder="Filter…" value="' + esc(rq) + '" oninput="rgaFilterSettingsRail(this.value)">'
      + '</div>'
      + '<div id="glSetRailList" class="gl-set-rail-list">'
      + enabledHub.map(([catName, items]) => {
          let visInCat = 0;
          const btns = items.map(([lbl, key, desc]) => {
            const isAct = (active === key) && (!activeLabel || activeLabel === lbl || activeLabel === key || items.filter(x => x[1] === key).length === 1);
            const hay = (catName + ' ' + lbl + ' ' + key + ' ' + desc).toLowerCase();
            const show = !rqLow || hay.includes(rqLow);
            if (show) visInCat++;
            return '<button type="button" class="gl-set-rail-btn' + (isAct ? ' active' : '') + '" title="' + esc(lbl) + '" data-hay="' + esc(hay) + '" style="' + (show ? '' : 'display:none') + '" onclick="rgaOpenSetting(\'' + esc(key) + '\',\'' + esc(lbl) + '\')"><span>' + esc(lbl) + '</span></button>';
          }).join('');
          return '<div class="gl-set-rail-cat" style="' + (visInCat ? '' : 'display:none') + '"><div class="gl-set-rail-cat-lbl">' + esc(catName) + '</div>' + btns + '</div>';
        }).join('')
      + '</div></aside>';
  }

  const rgaPrevSettingsView = window.settingsView;
  window.settingsView = function() {
    if (typeof workspaceMode === 'undefined' || workspaceMode !== 'retail') {
      return typeof rgaPrevSettingsView === 'function' ? rgaPrevSettingsView() : '';
    }
    const backupOnlyMode = typeof window.glShopHasFeature === 'function' && !window.glShopHasFeature('settings_access') && window.glShopHasFeature('backup_nav');
    if (backupOnlyMode && rgaState.settingsActive !== 'Backup') {
      rgaState.settingsActive = 'Backup';
      rgaState.settingsLabel = 'Backup & Restore (Drive / Local)';
    }
    const enabledHub = rgaEnabledSettingsHub();
    const totalCount = enabledHub.reduce((s, [, it]) => s + it.length, 0);
    const active = rgaState.settingsActive || '';
    if (active) {
      let body = '';
      if (active === 'Defaults') {
        body = rgaDefaultsView();
      } else if (active === 'Appearance') {
        body = typeof window.glBuildAppearanceStudioHtml === 'function'
          ? window.glBuildAppearanceStudioHtml()
          : '<section class="panel"><p class="muted">Loading Fonts, Sizes &amp; Colours Studio…</p></section>';
      } else if (active === 'Format Designer') {
        if (typeof window.glCanAccessFormatDesigner === 'function' && !window.glCanAccessFormatDesigner()) {
          const modOn = typeof window.glShopHasFeature === 'function' && window.glShopHasFeature('format_designer') === true;
          body = '<section class="panel" style="border-left:4px solid #d4af37">'
            + '<h2 style="margin-top:0">🔒 Print &amp; Label Format Designer — Access Restricted</h2>'
            + '<p>' + (modOn
              ? 'Only the <b>Shop Admin</b> account can open the Print &amp; Label Format Designer. All counters continue printing with your last saved Tag &amp; Bill formats automatically.'
              : 'This studio must be enabled by <b>Super Admin</b> under <b>Super Admin → Shops &amp; access → Print &amp; Label Format Designer</b>. Your last saved Tag &amp; Bill formats remain permanently active for all prints.') + '</p>'
            + '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">'
            + '<button type="button" class="primary" onclick="rgaState.settingsActive=\'\';render()">← Back to All Settings</button>'
            + (typeof goldleafContext !== 'undefined' && goldleafContext?.is_super_admin ? '<button type="button" onclick="platformOpen(\'Shops & access\')">◈ Open Super Admin → Shops &amp; access</button>' : '')
            + '</div></section>';
        } else {
          body = typeof window.glBuildPrintFormatDesignerPageHtml === 'function'
            ? window.glBuildPrintFormatDesignerPageHtml()
            : '<section class="panel"><p class="muted">Loading Print &amp; Label Format Designer…</p></section>';
          requestAnimationFrame(() => { if (typeof window.glInitPrintFormatDesignerPage === 'function') window.glInitPrintFormatDesignerPage(); });
        }
      } else if (active === 'Barcode Scanner') {
        body = typeof window.rgaBuildBarcodeScannerSetupHtml === 'function'
          ? window.rgaBuildBarcodeScannerSetupHtml(true)
          : '<section class="panel"><p class="muted">Loading Barcode &amp; QR Scanner Setup…</p></section>';
        requestAnimationFrame(() => { if (typeof window.rgaRefreshScannerCameras === 'function') window.rgaRefreshScannerCameras(false); });
      } else if (active === 'Live Support Call') {
        const vPref = window.glVoiceCall?.getPref?.() || { allowIncoming: true, defaultDurationSec: 300 };
        const micInfo = window.glVoiceCall?.getDeviceMicInfo?.() || { isAndroidApk: false, apkCode: 0, hasBridge: false, mic: null };
        const durSelOpts = [[60,'1 Minute'],[300,'5 Minutes'],[900,'15 Minutes'],[1800,'30 Minutes'],[3600,'1 Hour'],[0,'Manual End (No Auto-Timer)']].map(([s, l]) => '<option value="' + s + '" ' + (Number(vPref.defaultDurationSec) === s ? 'selected' : '') + '>' + l + '</option>').join('');
        const diagHtml = micInfo.isAndroidApk
          ? ('<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:8px 11px;border-radius:9px;margin-bottom:10px;font-size:12px;font-weight:700;background:' + (micInfo.mic === true ? 'rgba(15,76,50,.08);color:#0f4c32;border:1px solid rgba(15,76,50,.22)' : 'rgba(217,119,6,.1);color:#92400e;border:1px solid rgba(217,119,6,.3)') + '">'
              + '<span>📱 Android APK v' + micInfo.apkCode + ' · Mic: ' + (micInfo.mic === true ? '✅ Allowed' : (micInfo.hasBridge ? '⚠ Tap Allow Microphone' : '⚠ Update to APK v8')) + '</span>'
              + '<span style="display:flex;gap:6px;flex-wrap:wrap">'
              + (micInfo.hasBridge ? '<button type="button" onclick="window.GoldleafPermissions&&GoldleafPermissions.openAppSettings()" style="min-height:30px;padding:2px 9px;font-size:11.5px;font-weight:750">⚙ Phone Mic Settings</button>' : '')
              + (micInfo.apkCode < 8 ? '<button type="button" class="primary" onclick="window.glDownloadApkUpdate&&glDownloadApkUpdate()" style="min-height:30px;padding:2px 10px;font-size:11.5px;font-weight:750">⬇ Install APK v8</button>' : '')
              + '</span></div>')
          : '';
        body = '<section class="panel" style="max-width:620px">'
          + '<h3 style="margin:0 0 6px;color:#0f4c32">📞 2-Way Consented Live Support Voice Call</h3>'
          + '<p class="muted" style="margin:0 0 12px;font-size:12.5px">When Super Admin or Support calls your shop, an unmistakable <b>Incoming Call (Accept / Decline)</b> ring appears on your screen. Your microphone activates <b>only after you tap Accept</b>, and either side can Mute or End the call anytime.</p>'
          + diagHtml
          + '<label style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border:1.5px solid #0f4c32;border-radius:10px;background:rgba(15,76,50,.06);margin-bottom:10px;cursor:pointer">'
          + '<span><b style="font-size:13px">Allow Incoming Support Voice Calls on This Device</b><br><small class="muted">Turn OFF anytime to automatically decline all incoming calls.</small></span>'
          + '<input type="checkbox" ' + (vPref.allowIncoming ? 'checked' : '') + ' onchange="window.glVoiceCall&&glVoiceCall.setPref({allowIncoming:this.checked});say(this.checked?\'Incoming 2-way support calls enabled.\':\'Incoming support calls disabled.\')">'
          + '</label>'
          + '<label class="rco-field" style="margin-bottom:12px"><span>⏱ Auto-End Call Duration Limit</span><select onchange="window.glVoiceCall&&glVoiceCall.setPref({defaultDurationSec:Number(this.value)});say(\'Call duration limit updated.\')">' + durSelOpts + '</select></label>'
          + '<div style="display:flex;gap:8px;flex-wrap:wrap">'
          + '<button type="button" class="primary" onclick="window.glVoiceCall&&glVoiceCall.startCall()" style="min-height:38px;padding:6px 14px;font-size:12.5px;font-weight:750">📞 Call Support / Counter</button>'
          + '<button type="button" onclick="window.glVoiceCall&&glVoiceCall.testMicrophone()" style="min-height:38px;padding:6px 14px;font-size:12.5px;font-weight:750">🎙 Allow / Test Mic</button>'
          + '<button type="button" onclick="window.glVoiceCall&&glVoiceCall.previewConsentFlow()" style="min-height:38px;padding:6px 14px;font-size:12.5px;font-weight:750">🧪 Preview Call Flow</button>'
          + '</div>'
          + '</section>';
      } else if (active === 'WhatsApp') {
        body = rgaWhatsappView();
      } else if (active === 'PDF Templates') {
        body = typeof window.pdfSettingsPanel === 'function'
          ? window.pdfSettingsPanel()
          : (typeof rgaPrevSettingsView === 'function' ? rgaPrevSettingsView().replace(/^[\s\S]*?<\/header>/, '') : '');
      } else if (active === 'Account') {
        body = typeof rgaPrevSettingsView === 'function' ? rgaPrevSettingsView().replace(/^[\s\S]*?<\/header>/, '') : '';
      } else if (active === 'Backup') {
        body = rgaBackupView();
      } else if (active === 'OTP Approvals') {
        const otpCfg = window.rgaGetAppConfig();
        const allReqs = typeof window.glOtpRequests === 'function' ? window.glOtpRequests() : [];
        const pendingReqs = allReqs.filter(r => r.status === 'Pending');
        const historyReqs = allReqs.filter(r => r.status !== 'Pending');
        body = '<section class="panel"><div class="rco-toolbar"><div><h3>🔐 Built-in In-App OTP Approvals (' + pendingReqs.length + ')</h3><p class="muted">Turn ON Built-in App OTP here or configure per-action rules. Live staff edit/delete requests appear below with 1-click Allow / Deny and 6-digit In-App OTP.</p></div>'
          + '<button type="button" onclick="rgaOpenSetting(\'OTP & Security\',\'OTP & Security\')">⚙ Configure Action Rules</button></div>'
          + '<label style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 14px;border:1.5px solid ' + (otpCfg.otpMasterEnabled ? '#059669' : '#d4af37') + ';border-radius:11px;background:' + (otpCfg.otpMasterEnabled ? 'rgba(16,185,129,0.09)' : 'rgba(212,175,55,0.08)') + ';margin:8px 0 12px;cursor:pointer">'
          + '<span><b style="font-size:13.5px">Master Toggle · Enable Built-in In-App OTP &amp; Admin Approval</b><br><small class="muted">Active Mode: <b style="color:' + (otpCfg.otpMasterEnabled ? '#059669' : '#b45309') + '">' + (otpCfg.otpMasterEnabled ? 'ON · Built-in App OTP Required on Protected Edits & Actions' : 'OFF · Toggle ON to enable Built-in App OTP immediately') + '</b></small></span>'
          + '<input id="glHistoryOtpMasterToggle" type="checkbox" ' + (otpCfg.otpMasterEnabled ? 'checked' : '') + ' onchange="rgaToggleOtpMaster(this.checked)" style="width:20px;height:20px;accent-color:#0f4c32"></label>'
          + (pendingReqs.length
            ? table(['Time','Request #','Action','Record Details','Requested By','In-App OTP','Decision'], pendingReqs.map(r => [
                esc(String(r.requestedAt || '').slice(0, 16).replace('T', ' ')),
                '<b>' + esc(r.requestNo || '') + '</b>',
                '<b>' + esc(r.actionLabel || '') + '</b>',
                esc(r.recordSummary || '—'),
                esc(r.requestedBy || 'Staff'),
                '<code style="font-size:14px;font-weight:800;letter-spacing:2px">' + esc(r.otpCode || '') + '</code>',
                '<button type="button" class="primary" onclick="glDecideOtpRequest(\'' + esc(r.id) + '\',true,false);say(\'Approved ' + esc(r.requestNo) + '.\')">✓ Allow</button> <button type="button" class="rb-delete-btn" onclick="glDecideOtpRequest(\'' + esc(r.id) + '\',false,false);say(\'Denied ' + esc(r.requestNo) + '.\')">✕ Deny</button>'
              ]))
            : '<p class="empty">No pending OTP approval requests right now.</p>')
          + '</section>'
          + '<section class="panel"><h3>📜 OTP Approval History (' + historyReqs.length + ')</h3>'
          + (historyReqs.length
            ? table(['Time','Request #','Action','Record Details','Requested By','OTP','Status','Decided By'], historyReqs.map(r => [
                esc(String(r.requestedAt || '').slice(0, 16).replace('T', ' ')),
                '<b>' + esc(r.requestNo || '') + '</b>',
                esc(r.actionLabel || ''),
                esc(r.recordSummary || '—'),
                esc(r.requestedBy || 'Staff'),
                '<code>' + esc(r.otpCode || '') + '</code>',
                '<span class="rco-badge ' + (r.status === 'Approved' ? 'rco-badge-open' : 'rco-badge-cancel') + '">' + esc(r.status) + '</span>',
                esc(r.decidedBy || '—') + (r.decidedAt ? ' <small class="muted">· ' + esc(String(r.decidedAt).slice(0, 16).replace('T', ' ')) + '</small>' : '')
              ]))
            : '<p class="empty">No past OTP approval history recorded yet.</p>')
          + '</section>';
      } else if (active === 'Accounting Groups') {
        body = '<section class="panel">' + rgaAccountingGroupsView() + '</section>';
      } else if (active === 'Printer') {
        const cfg = docs('retail-app-config')[0] || {};
        body = (typeof window.glOnlinePrintersCardHtml === 'function' ? window.glOnlinePrintersCardHtml() : '')
          + '<section class="panel"><form onsubmit="rgaSaveRetailConfig(event,\'app\')" class="rco-section-card"><h3>General :: Printer Settings</h3><div class="rco-grid">'
          + '<label class="rco-field"><span>Default Thermal Printer Size</span><select name="thermalPrinterSize">' + opts(['2 Inch','3 Inch','4 Inch','Custom'], cfg.thermalPrinterSize || '3 Inch') + '</select></label>'
          + '<label class="rco-field wide"><span>Default Estimation Bottom Margin Text</span><input name="estimateBottomText" value="' + esc(cfg.estimateBottomText || '') + '" placeholder="Printed at the bottom of thermal estimates"></label>'
          + '</div><div class="right" style="margin-top:12px"><button type="button" onclick="rgaOpenSetting(\'PDF Templates\',\'Print & PDF Templates\')">Open Print &amp; PDF Templates</button> <button type="submit" class="primary">Save Printer Settings</button></div></form></section>';
      } else if (active === 'Branch') {
        const mbOn = typeof window.glShopHasFeature === 'function' ? window.glShopHasFeature('multi_branch') : false;
        const mbCfg = typeof window.glShopMultiBranchConfig === 'function' ? window.glShopMultiBranchConfig() : { branchLimit: 1, usersPerBranch: 2, isolationMode: 'strict', hoDashboard: true, branchTransfer: true };
        const brs = docs('retail-branch');
        const lim = window.glBranchLimit();
        const atLimit = !rgaState.branchEditId && brs.length >= lim;
        const ed = rgaState.branchEditId ? brs.find(b => b.id === rgaState.branchEditId) : null;
        const allUsers = docs('retail-master-item').filter(x => x.masterCat === 'Login Users');
        body = !mbOn
          ? '<section class="panel"><h3>🏢 Multi-Branch Access is Disabled</h3><p class="muted">Multi-Branch Access is currently turned OFF by Super Admin. Ask Super Admin to enable <b>Multi-Branch Access</b> under <i>Allowed workspaces &amp; modules</i> to configure branches, user caps, and Head Office overview.</p></section>'
          : '<section class="panel"><div class="rco-toolbar"><div><h3>🏢 Multi-Branch Management (' + brs.length + ' of ' + lim + ' branches used)</h3><p class="muted">Separate data per branch · Max ' + (mbCfg.usersPerBranch || 2) + ' users/branch · Isolation: <b>' + (mbCfg.isolationMode === 'shared_masters' ? 'Shared Masters' : 'Strict Separate Data') + '</b> · HO Overview: <b>' + (mbCfg.hoDashboard !== false ? 'ON' : 'OFF') + '</b></p></div>'
          + '<span class="pill">' + brs.length + ' / ' + lim + ' Branches</span></div>'
          + (atLimit ? '<p class="hint" style="color:#b45309;font-weight:600">Branch limit reached (' + brs.length + ' of ' + lim + ' used). Contact Super Admin to add more branches.</p>' : '')
          + '<form onsubmit="rgaSaveBranch(event)" class="rco-section-card" style="margin:10px 0 14px"><input type="hidden" name="id" value="' + esc(ed?.id || '') + '"><h3>' + (ed ? 'Edit Branch · ' + esc(ed.name) : 'Create New Branch') + '</h3><div class="rco-grid">'
          + '<label class="rco-field"><span>Branch Name *</span><input name="name" required placeholder="e.g. Madurai Anna Nagar Branch" value="' + esc(ed?.name || '') + '"></label>'
          + '<label class="rco-field"><span>Branch Code *</span><input name="code" required placeholder="e.g. BR-02" value="' + esc(ed?.code || '') + '"></label>'
          + '<label class="rco-field"><span>Branch GSTIN</span><input name="gstin" maxlength="15" placeholder="33XXXXX0000X1Z5" value="' + esc(ed?.gstin || '') + '"></label>'
          + '<label class="rco-field"><span>Phone</span><input name="phone" value="' + esc(ed?.phone || '') + '"></label>'
          + '<label class="rco-field"><span>Invoice Prefix</span><input name="invoicePrefix" placeholder="e.g. MDU-" value="' + esc(ed?.invoicePrefix || '') + '"></label>'
          + '<label class="rco-field"><span>Max Users Allowed (Cap: ' + (mbCfg.usersPerBranch || 2) + ')</span><input name="maxUsers" type="number" min="1" max="' + (mbCfg.usersPerBranch || 2) + '" value="' + esc(ed?.maxUsers || mbCfg.usersPerBranch || 2) + '"></label>'
          + '<label class="rco-field"><span>Address Line 1</span><input name="address1" value="' + esc(ed?.address1 || '') + '"></label>'
          + '<label class="rco-field"><span>Address Line 2</span><input name="address2" value="' + esc(ed?.address2 || '') + '"></label>'
          + '<label class="rco-field"><span>City</span><input name="city" value="' + esc(ed?.city || '') + '"></label>'
          + '<label class="rco-field"><span>State</span><input name="state" value="' + esc(ed?.state || 'Tamil Nadu') + '"></label>'
          + '<label class="rco-field"><span>State Code</span><input name="stateCode" value="' + esc(ed?.stateCode || '33') + '"></label>'
          + '<label class="rco-field"><span>Pincode</span><input name="pincode" value="' + esc(ed?.pincode || '') + '"></label>'
          + '<label class="rco-field"><span>Status</span><select name="status">' + opts(['Active','Inactive'], ed?.status || 'Active') + '</select></label>'
          + '<label class="rco-check"><input name="isHeadOffice" type="checkbox" ' + (ed?.isHeadOffice ? 'checked' : '') + '> Head Office (HO · Sees Consolidated Overview)</label>'
          + '<label class="rco-field wide"><span>Description / Notes</span><input name="description" value="' + esc(ed?.description || '') + '"></label>'
          + '</div><div class="right" style="margin-top:10px">' + (ed ? '<button type="button" onclick="rgaState.branchEditId=\'\';render()">Cancel</button> ' : '') + '<button type="submit" class="primary" ' + (atLimit ? 'disabled' : '') + '>' + (ed ? 'Update Branch' : '＋ Create Branch') + '</button></div></form>'
          + (brs.length ? table(['Branch Code','Branch Name','City / State','Prefix','Users','Type','Status','Actions'], brs.map(b => {
            const uCnt = allUsers.filter(u => u.metalType === b.name).length;
            return [
              '<b>' + esc(b.code) + '</b>', '<b>' + esc(b.name) + '</b>', esc([b.city, b.state].filter(Boolean).join(', ') || '—'),
              esc(b.invoicePrefix || b.code), uCnt + ' / ' + (b.maxUsers || mbCfg.usersPerBranch || 2), b.isHeadOffice ? '<span class="pill">🏛️ HO</span>' : '🏢 Branch',
              '<span class="rco-badge rco-badge-open">' + esc(b.status || 'Active') + '</span>',
              '<button type="button" onclick="glSetActiveBranch(\'' + esc(b.id) + '\')">Switch</button> <button type="button" onclick="rgaState.branchEditId=\'' + esc(b.id) + '\';render()">Edit</button> <button type="button" class="rb-delete-btn" onclick="rgaConfirmDel(\'retail-branch\',\'' + esc(b.id) + '\',\'Branch (' + esc(b.name) + ')\')">×</button>'
            ];
          })) : '<p class="empty">No branches configured yet. Create your Head Office or first branch above.</p>')
          + '</section>';
      } else if (active === 'Roles') {
        let roles = rgaLoadShopRoles();
        if (!roles.length) {
          roles = [
            { name:'Shop Admin', isAdmin:true, modules:['All Modules'], actions:['All Controls'] },
            { name:'Branch Manager', isAdmin:false, modules:['Sales','Estimation','Purchase','Products','Stock & Tagging','Branch Transfer','Chit','Accounts','Reports','Branch Dashboard'], actions:['Create','Edit','Export CSV','Print','OTP Approval'] },
            { name:'Sales Executive', isAdmin:false, modules:['Sales','Estimation','Products','Chit','CRM','Orders & Repairs'], actions:['Create','Print'] },
            { name:'Accountant', isAdmin:false, modules:['Purchase','Suppliers','Accounts','Reports'], actions:['Create','Edit','Export CSV','Print'] },
            { name:'Auditor (Read-Only)', isAdmin:false, modules:['Accounts','Reports','Stock & Tagging'], actions:['Export CSV','Print'] }
          ];
          try { localStorage.setItem(rgaRolesStorageKey(), JSON.stringify(roles)); } catch (_) {}
        }
        const editIdx = Number.isInteger(rgaState.roleEditIdx) ? rgaState.roleEditIdx : -1;
        const ed = editIdx >= 0 ? roles[editIdx] : null;
        body = '<section class="panel"><div class="rco-toolbar"><h3>Showroom Roles &amp; Permissions (' + roles.length + ')</h3><button type="button" onclick="rgaOpenSetting(\'Login Users\',\'Login Users\')">Manage Login Users</button></div>'
          + '<form onsubmit="rgaSaveRole(event)" class="rco-section-card" style="margin:10px 0 14px"><input type="hidden" name="editIdx" value="' + editIdx + '"><h3>' + (ed ? 'Edit Role · ' + esc(ed.name) : 'Create Role') + '</h3>'
          + '<div class="rco-grid"><label class="rco-field"><span>Role Name *</span><input name="roleName" required value="' + esc(ed?.name || '') + '" placeholder="e.g. Branch Cashier"></label>'
          + '<label class="rco-check"><input name="isAdmin" type="checkbox" ' + (ed?.isAdmin ? 'checked' : '') + '> Administrator Access (All Permissions)</label></div>'
          + '<div style="margin-top:8px"><small class="muted"><b>Modules:</b></small><div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:4px">'
          + RGA_ROLE_MODULES.map(m => '<label style="font-size:12px;display:inline-flex;align-items:center;gap:4px"><input type="checkbox" name="roleMod" value="' + esc(m) + '" ' + (ed?.isAdmin || (ed?.modules || []).includes(m) ? 'checked' : '') + '> ' + esc(m) + '</label>').join('')
          + '</div></div><div style="margin-top:8px"><small class="muted"><b>Actions &amp; Security Controls:</b></small><div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:4px">'
          + RGA_ROLE_ACTIONS.map(a => '<label style="font-size:12px;display:inline-flex;align-items:center;gap:4px"><input type="checkbox" name="roleAct" value="' + esc(a) + '" ' + (ed?.isAdmin || (ed?.actions || []).includes(a) ? 'checked' : '') + '> ' + esc(a) + '</label>').join('')
          + '</div></div><div class="right" style="margin-top:10px">' + (ed ? '<button type="button" onclick="rgaState.roleEditIdx=-1;render()">Cancel</button> ' : '') + '<button type="submit" class="primary">' + (ed ? 'Update Role' : '＋ Save Role') + '</button></div></form>'
          + table(['Role Name','Scope','Modules','Actions','Manage'], roles.map((r, idx) => [
            '<b>' + esc(r.name) + '</b>', r.isAdmin ? '<span class="pill">Admin</span>' : 'Scoped',
            esc((r.modules || []).join(', ')), esc((r.actions || []).join(', ')),
            '<button type="button" onclick="rgaState.roleEditIdx=' + idx + ';render()">Edit</button> <button type="button" class="rb-delete-btn" onclick="rgaDeleteRole(' + idx + ')">×</button>'
          ]))
          + '</section>';
      } else if (['Activities','User Logins','Wrong Login History','Upload History'].includes(active)) {
        let auditLogs = [];
        if (typeof goldleafContext !== 'undefined' && goldleafContext?.is_super_admin) {
          try { auditLogs = JSON.parse(localStorage.getItem('goldleaf_admin_audit_logs') || '[]'); } catch {}
        }
        const actItems = typeof window.glCollectRecentActivities === 'function'
          ? window.glCollectRecentActivities({ limit: 80, search: rgaState.actSearch || '', category: rgaState.actCat || 'all' })
          : [];
        body = '<section class="panel"><div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px"><h3 style="margin:0">' + esc(active) + (active === 'Activities' ? (' (' + actItems.length + ' latest)') : '') + '</h3>'
          + (active === 'Activities' ? '<button type="button" onclick="render()" style="min-height:30px;padding:4px 10px;font-size:12px">↻ Refresh Live</button>' : '')
          + '</div>'
          + (active === 'Activities'
            ? ('<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">'
              + '<input type="search" placeholder="Search bill, tag, customer, rate, printer…" value="' + esc(rgaState.actSearch || '') + '" oninput="rgaState.actSearch=this.value;render()" style="flex:1 1 200px;min-height:34px;height:34px;padding:4px 10px">'
              + '<select onchange="rgaState.actCat=this.value;render()" style="min-height:34px;height:34px;padding:4px 8px">'
              + [['all','All Modules'],['sales','Sales & Bills'],['estimates','Estimations'],['tags','Tagging & Stock'],['purchases','Purchases & Lots'],['chit','Chit & Loans'],['parties','Customers & Parties'],['settings','Settings & Printers'],['security','Security']].map(([v, lbl]) => '<option value="' + v + '" ' + ((rgaState.actCat || 'all') === v ? 'selected' : '') + '>' + lbl + '</option>').join('')
              + '</select></div>'
              + (typeof window.glRenderActivitiesTable === 'function' ? window.glRenderActivitiesTable(actItems, true) : '<p class="empty">No recent activity recorded yet.</p>'))
            : active === 'User Logins'
              ? table(['User','Session','Browser','Status'], [[esc(session?.user?.email || 'owner'), 'Current session', esc(navigator.userAgent.slice(0,48)), '<span class="rco-badge rco-badge-open">Active</span>']])
              : auditLogs.length
                ? table(['Timestamp','Actor','Action','Target'], auditLogs.map(l => [esc(l.at), esc(l.actor), esc(l.action), esc(l.target)]))
                : '<p class="empty">No ' + esc(active.toLowerCase()) + ' records yet.</p>')
          + '</section>';
      } else if (RGA_MASTER_TABS.includes(active)) {
        rgaState.masterCat = active;
        body = '<section class="panel">' + rgaMastersView() + '</section>';
      }
      if (active === 'Printer' && typeof window.glRefreshOnlinePrintersPanel === 'function') {
        if (!window._glLastPrinterScanAt || (Date.now() - window._glLastPrinterScanAt) >= 60000) {
          setTimeout(() => window.glRefreshOnlinePrintersPanel(false), 60);
        }
      }
      return header(backupOnlyMode ? 'Backup & Restore (Drive / Local)' : ('Settings · ' + (rgaState.settingsLabel || active)), '')
        + '<div class="gl-set-shell">'
        + (backupOnlyMode ? '' : rgaSettingsSideRailHtml(enabledHub, active, rgaState.settingsLabel || active))
        + '<div class="gl-set-content">' + body + '</div>'
        + '</div>';
    }

    const q = (rgaState.settingsSearch || '').trim().toLowerCase();
    const backupEnabled = typeof window.glShopHasFeature !== 'function' || (window.glShopHasFeature('backup_drive') || window.glShopHasFeature('backup_nav'));
    const filteredCats = enabledHub.map(([catName, items]) => [
      catName,
      !q ? items : items.filter(([lbl, key, desc]) => (catName + ' ' + lbl + ' ' + key + ' ' + desc).toLowerCase().includes(q))
    ]).filter(([, items]) => items.length > 0);

    return header('Retail Settings Hub · ' + enabledHub.length + ' Categories · ' + totalCount + ' Modules', '')
      + '<section class="panel gl-set-hub-bar"><div class="rco-toolbar" style="padding:0;margin:0"><div class="rco-toolbar-left" style="flex:1 1 220px">'
      + '<input type="search" class="rco-search" placeholder="Search all ' + totalCount + ' settings…" value="' + esc(rgaState.settingsSearch || '') + '" oninput="rgaState.settingsSearch=this.value;render()" style="width:100%;max-width:420px;min-width:0">'
      + (q ? '<button type="button" onclick="rgaState.settingsSearch=\'\';render()">Reset</button>' : '')
      + '</div><div class="rco-toolbar-right gl-set-quick-pills"><button type="button" onclick="rgaOpenSetting(\'Defaults\',\'Defaults (GST, Billing & Entry)\')" style="border-color:#0f4c32;font-weight:800">⚡ Defaults</button><button type="button" onclick="rgaLockAppWithPin()">🔒 Lock PIN</button>' + ((typeof window.glCanAccessAppearanceStudio === 'function' && window.glCanAccessAppearanceStudio()) ? '<button type="button" onclick="rgaOpenSetting(\'Appearance\',\'Fonts, Sizes & Colours\')" style="border-color:#7b5f24;font-weight:700">🎨 Fonts &amp; Colours</button>' : '') + ((typeof window.glCanAccessFormatDesigner === 'function' && window.glCanAccessFormatDesigner()) ? '<button type="button" onclick="window.glOpenPrintFormatDesigner&&glOpenPrintFormatDesigner(\'tag\')" style="border-color:#b88728;font-weight:750">🏷 Format Designer</button>' : '') + ((typeof window.glCanAccessWhatsApp === 'function' && window.glCanAccessWhatsApp()) ? '<button type="button" onclick="rgaOpenSetting(\'WhatsApp\',\'WhatsApp Integration\')" style="border-color:#15803d;color:#15803d;font-weight:750">💬 WhatsApp</button>' : '') + '<button type="button" onclick="rgaOpenSetting(\'PDF Templates\',\'Print & PDF Templates\')">🖨 Print &amp; PDF</button><button type="button" onclick="rgaOpenSetting(\'Login Users\',\'Login Users\')">👥 Users</button>' + (backupEnabled ? '<button type="button" class="primary" onclick="rgaOpenSetting(\'Backup\',\'Backup & Restore (Drive / Local)\')">💾 Backup</button>' : '') + '<button type="button" onclick="rgaOpenSetting(\'Account\',\'Account / Shop Profile\')">🏪 Shop</button><button type="button" onclick="rgaOpenSetting(\'OTP & Security\',\'OTP & Security\')">🔐 OTP</button></div></div></section>'
      + filteredCats.map(([catName, items]) =>
        '<section class="rco-section-card gl-set-hub-cat"><h3>' + esc(catName) + ' <small class="muted">(' + items.length + ')</small></h3>'
        + '<div class="gl-set-hub-grid">'
        + items.map(([lbl, key, desc]) => '<button type="button" class="gl-set-hub-tile" onclick="rgaOpenSetting(\'' + esc(key) + '\',\'' + esc(lbl) + '\')"><b>' + esc(lbl) + '</b><small class="muted">' + esc(desc) + '</small></button>').join('')
        + '</div></section>'
      ).join('')
      + (!filteredCats.length ? '<section class="panel"><p class="empty">No settings match "' + esc(q) + '".</p></section>' : '');
  };

  const rgaPrevRender = window.render;
  window.render = function() {
    const res = rgaPrevRender.apply(this, arguments);
    if (session && typeof goldleafContext !== 'undefined' && goldleafContext?.has_access && workspaceMode === 'retail') {
      if (isAccountsPage()) {
        const appEl = document.getElementById('app');
        if (appEl) appEl.innerHTML = window.rgaParentGroupPage();
      }
      const prodGroupInput = document.querySelector('#app form[onsubmit*="rcSaveProduct"] input[name="group"]');
      if (prodGroupInput && !prodGroupInput.getAttribute('list')) {
        let dl = document.getElementById('rgaProductGroupDatalist');
        if (!dl) { dl = document.createElement('datalist'); dl.id = 'rgaProductGroupDatalist'; document.body.append(dl); }
        dl.innerHTML = docs('retail-product-group').map(g => '<option value="' + esc(g.name) + '">' + (g.parentName ? 'Under ' + esc(g.parentName) : 'Parent Group') + '</option>').join('');
        prodGroupInput.setAttribute('list', 'rgaProductGroupDatalist');
      }
    }
    rgaNavigation();
    if (typeof window.glSyncWhatsappVisibility === 'function') window.glSyncWhatsappVisibility();
    if (typeof window.glApplySavedAppearance === 'function') window.glApplySavedAppearance();
    if (typeof window.glIconifyTableActions === 'function') {
      requestAnimationFrame(() => window.glIconifyTableActions());
    }
    return res;
  };
  render();
})();


// ======================== UNIFIED 4-DIGIT DOCUMENT SEQUENCE GENERATOR (DEFAULT START: 1000) ========================
(function () {
  window.glNextDocNo = function (seriesKey, fallbackPrefix) {
    const keyLow = String(seriesKey || '').trim().toLowerCase();
    const isOrder = keyLow === 'order' || keyLow.includes('order');
    const isEst = keyLow === 'estimate' || keyLow.includes('est') || keyLow.includes('quot');
    const isSale = keyLow === 'sale' || keyLow.includes('sale') || keyLow.includes('bill') || keyLow.includes('inv');

    const rules = (typeof db !== 'undefined' && Array.isArray(db.retailDocuments))
      ? db.retailDocuments.filter(d => d && (d.kind === 'retail-master-item' || d.type === 'retail-master-item') && d.masterCat === 'Numbering & Thresholds')
      : [];

    const matchRule = (aliases) => rules.find(r => {
      const nm = String(r.name || '').trim().toLowerCase();
      return aliases.some(a => nm === a || nm.includes(a));
    });

    const rule = isOrder
      ? matchRule(['order tracking', 'order'])
      : isEst
        ? matchRule(['estimation / quotation', 'estimate quotation gold', 'estimation', 'quotation', 'estimate'])
        : isSale
          ? matchRule(['sale bill', 'sales bill', 'invoice'])
          : matchRule([keyLow]);

    const startNo = Math.max(1, parseInt(rule?.valueNum, 10) || 1000);
    const defaultPrefix = fallbackPrefix || (isOrder ? 'ORD-' : isEst ? 'Q-' : isSale ? 'INV-' : 'DOC-');
    const prefix = (rule && rule.code !== undefined && String(rule.code).trim() !== '')
      ? String(rule.code).trim()
      : defaultPrefix;
    const padMatch = String(rule?.extraText || '4 digits').match(/(\d+)\s*digit/i);
    const padDigits = Math.max(1, Math.min(8, parseInt(padMatch?.[1] || '4', 10) || 4));

    let existingNos = [];
    if (isSale && typeof db !== 'undefined' && Array.isArray(db.sales)) {
      existingNos = db.sales.filter(s => s && s.accountType === 'customer').map(s => s.documentNo);
    } else if (isEst && typeof db !== 'undefined' && Array.isArray(db.retailDocuments)) {
      existingNos = db.retailDocuments.filter(d => d && (d.kind === 'retail-estimate' || d.type === 'retail-estimate')).map(d => d.documentNo || d.estimateNo);
    } else if (isOrder && typeof db !== 'undefined' && Array.isArray(db.retailDocuments)) {
      existingNos = db.retailDocuments.filter(d => d && (d.kind === 'retail-order' || d.type === 'retail-order')).map(d => d.orderNo || d.documentNo);
    }

    // Ignore old random 6-digit timestamp IDs (e.g. ORD-499542) so clean 4-digit sequence starts at startNo (1000, 1001, ...)
    const maxCap = startNo + 90000;
    let maxExisting = startNo - 1;
    for (const raw of existingNos) {
      const s = String(raw || '').trim();
      if (!s) continue;
      const m = s.match(/(\d+)$/);
      if (!m) continue;
      const num = parseInt(m[1], 10);
      if (Number.isFinite(num) && num >= startNo && num < maxCap && num > maxExisting) {
        maxExisting = num;
      }
    }

    const nextNum = maxExisting + 1;
    return prefix + String(nextNum).padStart(padDigits, '0');
  };
})();
