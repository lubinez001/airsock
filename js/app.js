/* ============================================================
   AIRSOCK CRM — UI / RENDERING / INTERACTIONS
   Reads and writes through window.Store (localStorage). No network.
   ============================================================ */
(function () {
  'use strict';

  var U = Store.utils;

  /* ============================================================
     SMALL HELPERS
     ============================================================ */
  function $(id) { return document.getElementById(id); }
  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function el(html) {
    var t = document.createElement('template');
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  }
  function initials(name) {
    var parts = String(name || '').trim().split(/\s+/);
    return ((parts[0] || '')[0] || '') + ((parts[1] || '')[0] || '');
  }

  var toastTimer = null;
  function showToast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('visible'); }, 2200);
  }

  /* ============================================================
     BRAND COLOR
     ============================================================ */
  var BRAND_PALETTES = {
    '#0b7d8f': { primary: '#0b7d8f', dark: '#085e6c', light: '#e4f3f5' },
    '#f39c12': { primary: '#f39c12', dark: '#c67d0a', light: '#fef3e0' },
    '#1f9d55': { primary: '#1f9d55', dark: '#177a41', light: '#e6f6ec' },
    '#5450c7': { primary: '#5450c7', dark: '#413ea3', light: '#eef0fb' }
  };
  function applyBrandColor(hex) {
    var pal = BRAND_PALETTES[hex] || BRAND_PALETTES['#0b7d8f'];
    var root = document.documentElement.style;
    root.setProperty('--color-primary', pal.primary);
    root.setProperty('--color-primary-dark', pal.dark);
    root.setProperty('--color-primary-light', pal.light);
    root.setProperty('--color-info', pal.primary);
    root.setProperty('--color-info-bg', pal.light);
  }

  /* ============================================================
     STATUS CHIP HELPERS
     ============================================================ */
  var LEAD_STAGE_CLASS = { New: 'status-scheduled', Qualifying: 'status-design', 'Site Visit': 'status-fabrication', Quoted: 'status-installation' };
  var PROJECT_STATUS_CLASS = { design: 'status-design', fabrication: 'status-fabrication', scheduled: 'status-scheduled', installation: 'status-installation', complete: 'status-won' };
  var PROJECT_STATUS_LABEL = { design: 'Design', fabrication: 'Fabrication', scheduled: 'Site survey scheduled', installation: 'Installation scheduled', complete: 'Complete' };
  var QUOTE_STATUS_CLASS = { draft: 'status-pending', sent: 'status-sent', pending: 'status-pending', won: 'status-won', overdue: 'status-overdue' };
  var COLOR_NAME_MAP = { white: '#ffffff', black: '#26292c', grey: '#9aa5ab', gray: '#9aa5ab', blue: '#2f6fa8', red: '#d64545', green: '#1f9d55', orange: '#f39c12', yellow: '#f4d35e', teal: '#0b7d8f', indigo: '#5450c7' };

  function chip(cls, label) { return '<span class="status-chip ' + cls + '">' + escapeHtml(label) + '</span>'; }
  function leadStageChip(stage) { return chip(LEAD_STAGE_CLASS[stage] || 'status-pending', stage); }
  function projectStatusChip(status) { return chip(PROJECT_STATUS_CLASS[status] || 'status-pending', PROJECT_STATUS_LABEL[status] || status); }
  function quoteStatusChip(status) { return chip(QUOTE_STATUS_CLASS[status] || 'status-pending', status.charAt(0).toUpperCase() + status.slice(1)); }
  function colorToHex(name) {
    name = String(name).trim();
    if (!name) return '#9aa5ab';
    if (name[0] === '#') return name;
    return COLOR_NAME_MAP[name.toLowerCase()] || '#9aa5ab';
  }
  function quoteClientName(q) { return Store.customerName(q.customerId, q.clientNameFallback); }
  function daysSince(iso) {
    if (!iso) return Infinity;
    var d1 = new Date(U.todayISO() + 'T00:00:00');
    var d2 = new Date(iso + 'T00:00:00');
    return Math.round((d1 - d2) / 86400000);
  }

  /* ============================================================
     MODAL PLUMBING
     ============================================================ */
  function openModal(scrimId) {
    var scrim = $(scrimId);
    scrim.classList.add('open');
    var firstInput = scrim.querySelector('input, select, textarea');
    if (firstInput) firstInput.focus();
  }
  function closeModal(scrimId) { $(scrimId).classList.remove('open'); }

  document.querySelectorAll('.modal-scrim').forEach(function (scrim) {
    scrim.addEventListener('click', function (e) { if (e.target === scrim) scrim.classList.remove('open'); });
  });
  document.querySelectorAll('[data-close-modal]').forEach(function (btn) {
    btn.addEventListener('click', function () { closeModal(btn.getAttribute('data-close-modal')); });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal-scrim.open').forEach(function (s) { s.classList.remove('open'); });
    }
  });

  function fillSelect(selectEl, items, selectedValue, blankLabel) {
    selectEl.innerHTML = '';
    if (blankLabel !== undefined) {
      var blank = document.createElement('option');
      blank.value = '';
      blank.textContent = blankLabel;
      selectEl.appendChild(blank);
    }
    items.forEach(function (item) {
      var opt = document.createElement('option');
      opt.value = item.value;
      opt.textContent = item.label;
      selectEl.appendChild(opt);
    });
    selectEl.value = selectedValue || '';
  }

  /* ============================================================
     ROUTER (page switching) — same pattern as the original mockup
     ============================================================ */
  var navLinks = document.querySelectorAll('[data-page]');
  var pages = document.querySelectorAll('.page');
  function showPage(pageId) {
    pages.forEach(function (p) { p.classList.toggle('active', p.getAttribute('data-page-panel') === pageId); });
    navLinks.forEach(function (l) {
      var isActive = l.getAttribute('data-page') === pageId;
      l.classList.toggle('active', isActive);
      if (isActive) l.setAttribute('aria-current', 'page'); else l.removeAttribute('aria-current');
    });
    closeMobileSidebar();
    window.scrollTo(0, 0);
  }
  navLinks.forEach(function (link) {
    link.addEventListener('click', function (e) {
      e.preventDefault();
      var pageId = link.getAttribute('data-page');
      showPage(pageId);
      history.replaceState(null, '', '#' + pageId);
    });
  });
  /* ---------- mobile sidebar ---------- */
  var appShell = $('appShell'), sidebar = $('sidebar'), sidebarScrim = $('sidebarScrim');
  var hamburgerBtn = $('hamburgerBtn'), sidebarCollapseBtn = $('sidebarCollapseBtn');
  function openMobileSidebar() { sidebar.classList.add('mobile-open'); sidebarScrim.classList.add('visible'); hamburgerBtn.setAttribute('aria-expanded', 'true'); }
  function closeMobileSidebar() { sidebar.classList.remove('mobile-open'); sidebarScrim.classList.remove('visible'); hamburgerBtn.setAttribute('aria-expanded', 'false'); }
  hamburgerBtn.addEventListener('click', function () {
    if (sidebar.classList.contains('mobile-open')) closeMobileSidebar(); else openMobileSidebar();
  });
  sidebarScrim.addEventListener('click', closeMobileSidebar);
  sidebarCollapseBtn.addEventListener('click', function () {
    var collapsed = appShell.classList.toggle('sidebar-collapsed');
    sidebarCollapseBtn.setAttribute('aria-pressed', String(collapsed));
    sidebarCollapseBtn.setAttribute('aria-label', collapsed ? 'Expand sidebar' : 'Collapse sidebar');
  });

  /* ---------- avatar dropdown ---------- */
  var avatarBtn = $('avatarBtn'), avatarDropdown = $('avatarDropdown');
  avatarBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    notifDropdown.classList.remove('open');
    var open = avatarDropdown.classList.toggle('open');
    avatarBtn.setAttribute('aria-expanded', String(open));
  });
  avatarDropdown.addEventListener('click', function (e) { e.stopPropagation(); });

  /* ---------- notifications dropdown ---------- */
  var notifBtn = $('notifBtn'), notifDropdown = $('notifDropdown'), notifDot = $('notifDot');
  notifBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    avatarDropdown.classList.remove('open');
    var open = notifDropdown.classList.toggle('open');
    notifBtn.setAttribute('aria-expanded', String(open));
  });
  notifDropdown.addEventListener('click', function (e) { e.stopPropagation(); });
  document.addEventListener('click', function () {
    avatarDropdown.classList.remove('open');
    avatarBtn.setAttribute('aria-expanded', 'false');
    notifDropdown.classList.remove('open');
    notifBtn.setAttribute('aria-expanded', 'false');
    hideSearchResults();
  });

  function renderNotifications() {
    var items = [];
    Store.listQuotes().filter(function (q) { return q.status === 'overdue'; }).forEach(function (q) {
      items.push({ danger: true, text: 'Quote ' + q.id + ' is overdue', sub: quoteClientName(q) + ' · ' + U.formatCurrency(Store.computeQuoteTotals(q).total) });
    });
    Store.list('inventory').filter(function (i) { return i.stock <= i.reorderAt; }).forEach(function (i) {
      items.push({ danger: true, text: i.name + ' is low on stock', sub: i.stock + ' ' + i.unit + ' left · reorder at ' + i.reorderAt + ' ' + i.unit });
    });
    var todayISO = U.todayISO();
    Store.list('schedule').filter(function (s) { return s.date === todayISO; }).forEach(function (s) {
      items.push({ danger: false, text: 'Today ' + s.time + ' — ' + s.title, sub: s.detail || '' });
    });

    notifDot.hidden = items.length === 0;
    if (items.length === 0) {
      notifDropdown.innerHTML = '<div style="padding: var(--sp-4); font-size: var(--fs-sm); color: var(--color-text-muted); text-align:center;">You\'re all caught up.</div>';
      return;
    }
    notifDropdown.innerHTML = items.slice(0, 8).map(function (n) {
      return '<div class="notif-item">' +
        '<span class="notif-item-icon' + (n.danger ? ' danger' : '') + '">' +
        (n.danger
          ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 9v4M12 17h.01M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z"/></svg>'
          : '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg>') +
        '</span>' +
        '<span class="notif-item-text"><strong>' + escapeHtml(n.text) + '</strong><span>' + escapeHtml(n.sub) + '</span></span>' +
        '</div>';
    }).join('');
  }

  /* ---------- style guide drawer ---------- */
  var styleguideToggle = $('styleguideToggle'), styleguideDrawer = $('styleguideDrawer'), styleguideClose = $('styleguideClose'), styleguideScrim = $('styleguideScrim');
  function openStyleguide() { styleguideDrawer.classList.add('open'); styleguideScrim.classList.add('visible'); styleguideToggle.setAttribute('aria-expanded', 'true'); styleguideClose.focus(); }
  function closeStyleguide() { styleguideDrawer.classList.remove('open'); styleguideScrim.classList.remove('visible'); styleguideToggle.setAttribute('aria-expanded', 'false'); styleguideToggle.focus(); }
  styleguideToggle.addEventListener('click', openStyleguide);
  styleguideClose.addEventListener('click', closeStyleguide);
  styleguideScrim.addEventListener('click', closeStyleguide);

  /* ---------- global search ---------- */
  var globalSearch = $('globalSearch'), searchResults = $('searchResults');
  function hideSearchResults() { searchResults.classList.remove('open'); }
  function searchResultRow(title, meta, onClick) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'search-result-item';
    btn.setAttribute('role', 'option');
    btn.innerHTML = '<span class="search-result-title">' + escapeHtml(title) + '</span><span class="search-result-meta">' + escapeHtml(meta) + '</span>';
    btn.addEventListener('click', function () {
      onClick();
      hideSearchResults();
      globalSearch.value = '';
    });
    return btn;
  }
  function runGlobalSearch(query) {
    query = query.trim().toLowerCase();
    if (query.length < 2) { hideSearchResults(); return; }
    var results = [];
    Store.list('lead').forEach(function (l) {
      if ((l.client + ' ' + l.contactName).toLowerCase().indexOf(query) !== -1) {
        results.push(searchResultRow(l.client, 'Lead · ' + l.stage, function () { showPage('leads'); openLeadModal(l.id); }));
      }
    });
    Store.list('customer').forEach(function (c) {
      if (c.name.toLowerCase().indexOf(query) !== -1) {
        results.push(searchResultRow(c.name, 'Customer', function () { showPage('customers'); openCustomerModal(c.id); }));
      }
    });
    Store.list('project').forEach(function (p) {
      if (p.name.toLowerCase().indexOf(query) !== -1) {
        results.push(searchResultRow(p.name, 'Project · ' + Store.customerName(p.customerId), function () { showPage('projects'); openProjectModal(p.id); }));
      }
    });
    Store.listQuotes().forEach(function (q) {
      if ((q.id + ' ' + quoteClientName(q)).toLowerCase().indexOf(query) !== -1) {
        results.push(searchResultRow(q.id, 'Quote · ' + quoteClientName(q), function () { showPage('quotes'); openQuoteModal(q.id); }));
      }
    });
    searchResults.innerHTML = '';
    if (results.length === 0) {
      searchResults.innerHTML = '<div class="search-no-results">No matches for "' + escapeHtml(query) + '"</div>';
    } else {
      results.slice(0, 8).forEach(function (row) { searchResults.appendChild(row); });
    }
    searchResults.classList.add('open');
  }
  globalSearch.addEventListener('input', function () { runGlobalSearch(globalSearch.value); });
  globalSearch.addEventListener('click', function (e) { e.stopPropagation(); });
  searchResults.addEventListener('click', function (e) { e.stopPropagation(); });

  /* ============================================================
     DASHBOARD
     ============================================================ */
  function greetingWord() {
    var h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 18) return 'Good afternoon';
    return 'Good evening';
  }
  function renderDashboard() {
    $('dashboard-heading').textContent = greetingWord() + ', Rita';
    $('dashboardDateLabel').textContent = "Here's what's moving across your projects today · " +
      new Date().toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

    var leads = Store.list('lead');
    var projects = Store.list('project');
    var quotes = Store.listQuotes();
    var inventory = Store.list('inventory');

    var activeProjects = projects.filter(function (p) { return p.status !== 'complete'; });
    var pendingQuotes = quotes.filter(function (q) { return q.status === 'sent' || q.status === 'pending' || q.status === 'overdue'; });
    var pendingValue = pendingQuotes.reduce(function (sum, q) { return sum + Store.computeQuoteTotals(q).total; }, 0);
    var lowStock = inventory.filter(function (i) { return i.stock <= i.reorderAt; });
    var todayISO = U.todayISO();
    var newLeadsThisWeek = leads.filter(function (l) { var d = daysSince(l.createdAt); return d >= 0 && d <= 7; }).length;
    var dueSoonProjects = activeProjects.filter(function (p) { return p.dueDate && p.dueDate <= U.addDays(todayISO, 14); }).length;

    var kpis = [
      { label: 'Open Leads', value: leads.length, sub: newLeadsThisWeek + ' added this week', icon: 'users' },
      { label: 'Active Projects', value: activeProjects.length, sub: dueSoonProjects + ' due within 2 weeks', icon: 'projects' },
      { label: 'Quotes Pending', value: pendingQuotes.length, sub: U.formatCurrency(pendingValue) + ' outstanding', icon: 'quote' },
      { label: 'Inventory Items', value: inventory.length, sub: lowStock.length ? lowStock.length + ' SKUs low stock' : 'All stocked', icon: 'inventory' }
    ];
    $('kpiGrid').innerHTML = kpis.map(function (k) {
      return '<div class="card kpi-card">' +
        '<div class="kpi-top"><span class="kpi-label">' + escapeHtml(k.label) + '</span></div>' +
        '<div class="kpi-value">' + k.value + '</div>' +
        '<div class="kpi-trend" style="color:var(--color-text-muted); font-weight:600;">' + escapeHtml(k.sub) + '</div>' +
        '</div>';
    }).join('');

    var topProjects = activeProjects.slice().sort(function (a, b) { return (a.dueDate || '').localeCompare(b.dueDate || ''); }).slice(0, 3);
    $('dashProjectList').innerHTML = topProjects.length ? topProjects.map(projectCardHtml).join('') :
      '<div class="empty-state"><strong>No active projects yet</strong>Create one from the Projects page.</div>';

    var recentQuotes = quotes.slice().sort(function (a, b) { return (b.issuedDate || '').localeCompare(a.issuedDate || ''); }).slice(0, 5);
    $('dashQuotesBody').innerHTML = recentQuotes.length ? recentQuotes.map(quoteRowHtml).join('') :
      '<tr><td colspan="6" class="empty-state">No quotes yet.</td></tr>';

    var snapshotItems = inventory.slice(0, 2);
    $('dashInventorySnapshot').innerHTML = snapshotItems.length ? snapshotItems.map(inventorySnapshotHtml).join('') :
      '<div class="empty-state"><strong>No inventory tracked</strong>Add fabric or hardware stock.</div>';
  }

  function inventorySnapshotHtml(i) {
    var dots = i.colors.map(function (c) { return '<span class="color-dot" style="background:' + colorToHex(c) + '"></span>'; }).join('');
    return '<div class="card inv-card">' +
      '<div class="inv-title">' + escapeHtml(i.name) + '</div>' +
      '<div class="inv-sub">' + escapeHtml(i.diameterRange || '') + (i.sub ? ' · ' + escapeHtml(i.sub) : '') + '</div>' +
      (dots ? '<div class="color-dots">' + dots + '</div>' : '') +
      '<div class="inv-stat-row"><span>In stock</span><strong>' + i.stock + ' ' + escapeHtml(i.unit) + '</strong></div>' +
      '<div class="inv-stat-row"><span>Lead time</span><strong>' + escapeHtml(i.leadTime || '—') + '</strong></div>' +
      '</div>';
  }

  /* ============================================================
     LEADS
     ============================================================ */
  var leadFilters = { search: '', stage: '', source: '' };
  function renderLeads() {
    var all = Store.list('lead');
    $('leadsSubtitle').textContent = all.length + ' open lead' + (all.length === 1 ? '' : 's') + ' · sorted by last contact';

    var filtered = all.filter(function (l) {
      if (leadFilters.stage && l.stage !== leadFilters.stage) return false;
      if (leadFilters.source && l.source !== leadFilters.source) return false;
      if (leadFilters.search) {
        var hay = (l.client + ' ' + l.contactName + ' ' + (l.notes || '')).toLowerCase();
        if (hay.indexOf(leadFilters.search.toLowerCase()) === -1) return false;
      }
      return true;
    }).sort(function (a, b) { return (b.lastContactAt || '').localeCompare(a.lastContactAt || ''); });

    if (!filtered.length) {
      $('leadsTableBody').innerHTML = '<tr><td colspan="6" class="empty-state"><strong>No leads match your filters</strong>Try clearing search or filters.</td></tr>';
      $('leadsCards').innerHTML = '';
      return;
    }

    $('leadsTableBody').innerHTML = filtered.map(function (l) {
      return '<tr>' +
        '<td>' + escapeHtml(l.client) + '</td>' +
        '<td>' + escapeHtml(l.contactName) + (l.contactPhone ? ' · ' + escapeHtml(l.contactPhone) : '') + '</td>' +
        '<td>' + escapeHtml(l.source) + '</td>' +
        '<td>' + leadStageChip(l.stage) + '</td>' +
        '<td>' + escapeHtml(U.relativeTime(l.lastContactAt)) + '</td>' +
        '<td><div class="row-actions"><button class="btn btn-sm btn-ghost" data-action="open-lead" data-id="' + l.id + '">Open</button></div></td>' +
        '</tr>';
    }).join('');

    $('leadsCards').innerHTML = filtered.map(function (l) {
      return '<div class="card lead-card">' +
        '<div class="lead-card-top"><span class="lead-card-name">' + escapeHtml(l.client) + '</span>' + leadStageChip(l.stage) + '</div>' +
        '<div class="lead-card-meta"><span>' + escapeHtml(l.contactName) + (l.contactPhone ? ' · ' + escapeHtml(l.contactPhone) : '') + '</span>' +
        '<span>Source: ' + escapeHtml(l.source) + ' · Last contact ' + escapeHtml(U.relativeTime(l.lastContactAt)) + '</span></div>' +
        (l.notes ? '<p class="lead-card-note">' + escapeHtml(l.notes) + '</p>' : '') +
        '<div class="card-actions"><button class="btn btn-sm btn-ghost" data-action="open-lead" data-id="' + l.id + '">Open</button></div>' +
        '</div>';
    }).join('');
  }

  function openLeadModal(id) {
    var lead = id ? Store.get('lead', id) : null;
    $('leadId').value = id || '';
    $('leadModalTitle').textContent = lead ? 'Edit Lead' : 'Add Lead';
    $('leadClient').value = lead ? lead.client : '';
    $('leadContactName').value = lead ? lead.contactName : '';
    $('leadContactPhone').value = lead ? lead.contactPhone : '';
    $('leadSourceInput').value = lead ? lead.source : 'Referral';
    $('leadStageInput').value = lead ? lead.stage : 'New';
    $('leadNotes').value = lead ? (lead.notes || '') : '';
    $('leadDeleteBtn').hidden = !lead;
    openModal('leadModalScrim');
  }
  $('leadForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var id = $('leadId').value;
    var data = {
      client: $('leadClient').value.trim(),
      contactName: $('leadContactName').value.trim(),
      contactPhone: $('leadContactPhone').value.trim(),
      source: $('leadSourceInput').value,
      stage: $('leadStageInput').value,
      notes: $('leadNotes').value.trim(),
      lastContactAt: id ? Store.get('lead', id).lastContactAt : U.todayISO()
    };
    if (!data.client) return;
    if (id) Store.update('lead', id, data); else Store.create('lead', data);
    closeModal('leadModalScrim');
    renderAll();
    showToast('Lead saved');
  });
  $('leadDeleteBtn').addEventListener('click', function () {
    var id = $('leadId').value;
    if (id && confirm('Delete this lead? This cannot be undone.')) {
      Store.remove('lead', id);
      closeModal('leadModalScrim');
      renderAll();
      showToast('Lead deleted');
    }
  });

  /* ============================================================
     CUSTOMERS
     ============================================================ */
  var customerFilters = { search: '' };
  function renderCustomers() {
    var all = Store.list('customer');
    $('customersSubtitle').textContent = all.length + ' active account' + (all.length === 1 ? '' : 's');

    var filtered = all.filter(function (c) {
      if (!customerFilters.search) return true;
      return c.name.toLowerCase().indexOf(customerFilters.search.toLowerCase()) !== -1;
    }).sort(function (a, b) { return a.name.localeCompare(b.name); });

    if (!filtered.length) {
      $('customersTableBody').innerHTML = '<tr><td colspan="5" class="empty-state"><strong>No customers match your search</strong></td></tr>';
      return;
    }

    $('customersTableBody').innerHTML = filtered.map(function (c) {
      var stats = Store.customerStats(c.id);
      return '<tr>' +
        '<td>' + escapeHtml(c.name) + '</td>' +
        '<td>' + escapeHtml(c.contactName || '—') + (c.contactEmail ? ' · ' + escapeHtml(c.contactEmail) : '') + '</td>' +
        '<td class="num">' + stats.activeProjects + '</td>' +
        '<td class="num">' + U.formatCurrency(stats.lifetimeValue) + '</td>' +
        '<td><div class="row-actions"><button class="btn btn-sm btn-ghost" data-action="open-customer" data-id="' + c.id + '">Edit</button></div></td>' +
        '</tr>';
    }).join('');
  }

  function openCustomerModal(id) {
    var c = id ? Store.get('customer', id) : null;
    $('customerId').value = id || '';
    $('customerModalTitle').textContent = c ? 'Edit Customer' : 'Add Customer';
    $('customerNameInput').value = c ? c.name : '';
    $('customerContactName').value = c ? c.contactName : '';
    $('customerContactEmail').value = c ? c.contactEmail : '';
    $('customerDeleteBtn').hidden = !c;
    openModal('customerModalScrim');
  }
  $('customerForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var id = $('customerId').value;
    var data = {
      name: $('customerNameInput').value.trim(),
      contactName: $('customerContactName').value.trim(),
      contactEmail: $('customerContactEmail').value.trim()
    };
    if (!data.name) return;
    if (id) Store.update('customer', id, data); else Store.create('customer', data);
    closeModal('customerModalScrim');
    renderAll();
    showToast('Customer saved');
  });
  $('customerDeleteBtn').addEventListener('click', function () {
    var id = $('customerId').value;
    if (id && confirm('Delete this customer? Related projects and quotes will keep showing "Unknown client".')) {
      Store.remove('customer', id);
      closeModal('customerModalScrim');
      renderAll();
      showToast('Customer deleted');
    }
  });

  /* ============================================================
     PROJECTS
     ============================================================ */
  var projectFilters = { status: '' };
  function projectCardHtml(p) {
    return '<div class="card project-card">' +
      '<div class="project-main">' +
      '<div class="project-name-row"><span class="project-name">' + escapeHtml(p.name) + '</span>' + projectStatusChip(p.status) + '</div>' +
      '<p class="project-client">Client: ' + escapeHtml(Store.customerName(p.customerId)) + '</p>' +
      '<div class="project-meta">' +
      '<span>Airflow target <strong>' + (p.airflowCfm ? Number(p.airflowCfm).toLocaleString() + ' CFM' : '—') + '</strong></span>' +
      '<span>Duct length <strong>' + (p.ductLength ? p.ductLength + ' m' : '—') + '</strong></span>' +
      '<span>Diameter <strong>' + escapeHtml(p.diameter || '—') + '</strong></span>' +
      '<span>Fabric <strong>' + escapeHtml(p.fabric || '—') + '</strong></span>' +
      '</div></div>' +
      '<div class="project-side">' +
      '<span class="text-muted" style="font-size:var(--fs-xs)">Due ' + escapeHtml(U.formatDate(p.dueDate)) + '</span>' +
      '<button class="btn btn-sm btn-ghost" data-action="open-project" data-id="' + p.id + '">View</button>' +
      '</div></div>';
  }
  function renderProjects() {
    var all = Store.list('project');
    var counts = { design: 0, fabrication: 0, installation: 0, scheduled: 0, complete: 0 };
    all.forEach(function (p) { if (counts[p.status] !== undefined) counts[p.status]++; });
    var activeCount = all.length - counts.complete;
    $('projectsSubtitle').textContent = activeCount + ' active · ' + counts.design + ' in design · ' + counts.fabrication + ' fabrication · ' + counts.installation + ' installation';

    var filtered = all.filter(function (p) { return !projectFilters.status || p.status === projectFilters.status; })
      .sort(function (a, b) { return (a.dueDate || '').localeCompare(b.dueDate || ''); });

    $('projectsList').innerHTML = filtered.length ? filtered.map(projectCardHtml).join('') :
      '<div class="empty-state"><strong>No projects match this filter</strong></div>';
  }

  function openProjectModal(id) {
    var p = id ? Store.get('project', id) : null;
    $('projectId').value = id || '';
    $('projectModalTitle').textContent = p ? 'Edit Project' : 'New Project';
    fillSelect($('projectCustomer'), Store.list('customer').map(function (c) { return { value: c.id, label: c.name }; }), p ? p.customerId : '', p ? undefined : '— Select a customer —');
    $('projectName').value = p ? p.name : '';
    $('projectStatusInput').value = p ? p.status : 'design';
    $('projectDueDate').value = p ? p.dueDate : U.addDays(U.todayISO(), 30);
    $('projectAirflow').value = p ? p.airflowCfm : '';
    $('projectDuctLength').value = p ? p.ductLength : '';
    $('projectDiameter').value = p ? p.diameter : '';
    $('projectFabric').value = p ? p.fabric : '';
    $('projectDeleteBtn').hidden = !p;
    openModal('projectModalScrim');
  }
  $('projectForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var id = $('projectId').value;
    var data = {
      name: $('projectName').value.trim(),
      customerId: $('projectCustomer').value || null,
      status: $('projectStatusInput').value,
      dueDate: $('projectDueDate').value,
      airflowCfm: Number($('projectAirflow').value) || 0,
      ductLength: Number($('projectDuctLength').value) || 0,
      diameter: $('projectDiameter').value.trim(),
      fabric: $('projectFabric').value.trim()
    };
    if (!data.name || !data.customerId) return;
    if (id) Store.update('project', id, data); else Store.create('project', data);
    closeModal('projectModalScrim');
    renderAll();
    showToast('Project saved');
  });
  $('projectDeleteBtn').addEventListener('click', function () {
    var id = $('projectId').value;
    if (id && confirm('Delete this project?')) {
      Store.remove('project', id);
      closeModal('projectModalScrim');
      renderAll();
      showToast('Project deleted');
    }
  });

  /* ============================================================
     QUOTES
     ============================================================ */
  var quoteFilters = { search: '', status: '' };
  var quoteLineItemsDraft = [];
  var quoteLineSeq = 1;

  function quoteRowHtml(q) {
    var total = Store.computeQuoteTotals(q).total;
    return '<tr>' +
      '<td class="mono">' + q.id + '</td>' +
      '<td>' + escapeHtml(quoteClientName(q)) + '</td>' +
      '<td class="num">' + U.formatCurrency(total) + '</td>' +
      '<td>' + quoteStatusChip(q.status) + '</td>' +
      '<td>' + escapeHtml(U.formatDate(q.dueDate)) + '</td>' +
      '<td><div class="row-actions"><button class="btn btn-sm btn-ghost" data-action="open-quote" data-id="' + q.id + '">View</button></div></td>' +
      '</tr>';
  }
  function renderQuotes() {
    var all = Store.listQuotes();
    var outstanding = all.filter(function (q) { return q.status === 'sent' || q.status === 'pending' || q.status === 'overdue'; });
    var outstandingValue = outstanding.reduce(function (sum, q) { return sum + Store.computeQuoteTotals(q).total; }, 0);
    $('quotesSubtitle').textContent = outstanding.length + ' pending · ' + U.formatCurrency(outstandingValue) + ' in outstanding value';

    var filtered = all.filter(function (q) {
      if (quoteFilters.status && q.status !== quoteFilters.status) return false;
      if (quoteFilters.search) {
        var hay = (q.id + ' ' + quoteClientName(q)).toLowerCase();
        if (hay.indexOf(quoteFilters.search.toLowerCase()) === -1) return false;
      }
      return true;
    }).sort(function (a, b) { return (a.dueDate || '').localeCompare(b.dueDate || ''); });

    $('quotesTableBody').innerHTML = filtered.length ? filtered.map(quoteRowHtml).join('') :
      '<tr><td colspan="6" class="empty-state">No quotes match your filters.</td></tr>';
  }

  function renderQuoteLineItems() {
    var container = $('quoteLineItems');
    container.innerHTML = '';
    quoteLineItemsDraft.forEach(function (li, index) {
      var row = el(
        '<div class="quote-line-editor-row">' +
        '<input type="text" placeholder="Description" data-idx="' + index + '" data-field="desc" value="' + escapeHtml(li.desc) + '">' +
        '<input type="text" placeholder="Qty" data-idx="' + index + '" data-field="qty" value="' + escapeHtml(li.qty) + '">' +
        '<input type="number" step="0.01" placeholder="0.00" data-idx="' + index + '" data-field="amount" value="' + (li.amount || '') + '" style="text-align:right">' +
        '<button type="button" class="line-remove-btn" data-idx="' + index + '" aria-label="Remove line">' +
        '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6L6 18M6 6l12 12"/></svg>' +
        '</button></div>'
      );
      container.appendChild(row);
    });
    container.querySelectorAll('input').forEach(function (input) {
      input.addEventListener('input', function () {
        var idx = Number(input.getAttribute('data-idx'));
        var field = input.getAttribute('data-field');
        quoteLineItemsDraft[idx][field] = field === 'amount' ? Number(input.value) : input.value;
        if (field === 'amount') recomputeQuoteTotals();
      });
    });
    container.querySelectorAll('.line-remove-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var idx = Number(btn.getAttribute('data-idx'));
        quoteLineItemsDraft.splice(idx, 1);
        renderQuoteLineItems();
        recomputeQuoteTotals();
      });
    });
  }
  function recomputeQuoteTotals() {
    var subtotal = quoteLineItemsDraft.reduce(function (sum, li) { return sum + (Number(li.amount) || 0); }, 0);
    var tax = subtotal * 0.05;
    $('quoteSubtotal').textContent = U.formatCurrency(subtotal);
    $('quoteTaxAmount').textContent = U.formatCurrency(tax);
    $('quoteTotal').textContent = U.formatCurrency(subtotal + tax);
  }

  function openQuoteModal(id) {
    var q = id ? Store.getQuote(id) : null;
    fillSelect($('quoteCustomer'), Store.list('customer').map(function (c) { return { value: c.id, label: c.name }; }), q ? q.customerId : '', '— Prospect / not yet a customer —');
    fillSelect($('quoteProject'), Store.list('project').map(function (p) { return { value: p.id, label: p.name + ' — ' + Store.customerName(p.customerId) }; }), q ? q.projectId : '', '— None —');

    $('quoteId').value = id || '';
    $('quoteModalTitle').textContent = q ? 'Quote ' + q.id : 'New Quote';
    $('quoteClientFallback').value = q ? (q.clientNameFallback || '') : '';
    $('quoteStatusInput').value = q ? q.status : 'draft';
    $('quoteIssuedDate').value = q ? q.issuedDate : U.todayISO();
    $('quoteDueDate').value = q ? q.dueDate : U.addDays(U.todayISO(), 14);
    $('quoteDeleteBtn').hidden = !q;

    quoteLineItemsDraft = q ? q.lineItems.map(function (li) { return Object.assign({}, li); }) : [{ id: 'draft-' + (quoteLineSeq++), desc: '', qty: '', amount: 0 }];
    renderQuoteLineItems();
    recomputeQuoteTotals();
    openModal('quoteModalScrim');
  }
  $('quoteAddLineBtn').addEventListener('click', function () {
    quoteLineItemsDraft.push({ id: 'draft-' + (quoteLineSeq++), desc: '', qty: '', amount: 0 });
    renderQuoteLineItems();
    recomputeQuoteTotals();
  });
  $('quoteModalClose').addEventListener('click', function () { closeModal('quoteModalScrim'); });
  $('quotePrintBtn').addEventListener('click', function () { window.print(); });
  $('quoteSaveBtn').addEventListener('click', function () {
    var id = $('quoteId').value;
    var customerId = $('quoteCustomer').value || null;
    var clientNameFallback = $('quoteClientFallback').value.trim();
    var lineItems = quoteLineItemsDraft.filter(function (li) { return li.desc.trim() !== '' || Number(li.amount) > 0; });
    if (!customerId && !clientNameFallback) { showToast('Enter a client or select a customer'); return; }
    if (!lineItems.length) { showToast('Add at least one line item'); return; }
    var data = {
      customerId: customerId,
      clientNameFallback: clientNameFallback,
      projectId: $('quoteProject').value || null,
      status: $('quoteStatusInput').value,
      issuedDate: $('quoteIssuedDate').value,
      dueDate: $('quoteDueDate').value,
      taxRate: 0.05,
      lineItems: lineItems
    };
    if (id) Store.updateQuote(id, data); else Store.createQuote(data);
    closeModal('quoteModalScrim');
    renderAll();
    showToast('Quote saved');
  });
  $('quoteDeleteBtn').addEventListener('click', function () {
    var id = $('quoteId').value;
    if (id && confirm('Delete quote ' + id + '?')) {
      Store.removeQuote(id);
      closeModal('quoteModalScrim');
      renderAll();
      showToast('Quote deleted');
    }
  });

  /* ============================================================
     INVENTORY
     ============================================================ */
  var inventoryFilters = { material: '', lowStockOnly: false };
  function inventoryCardHtml(i) {
    var low = i.stock <= i.reorderAt;
    var dots = i.colors.map(function (c) { return '<span class="color-dot" style="background:' + colorToHex(c) + '"></span>'; }).join('');
    return '<div class="card inv-card' + (low ? ' low-stock' : '') + '">' +
      '<div class="inv-title">' + escapeHtml(i.name) + '</div>' +
      '<div class="inv-sub">' + escapeHtml(i.sub || '') + (i.diameterRange ? ' · ' + escapeHtml(i.diameterRange) : '') + '</div>' +
      (dots ? '<div class="color-dots">' + dots + '</div>' : '') +
      '<div class="inv-stat-row"><span>Stock</span><strong>' + i.stock + ' ' + escapeHtml(i.unit) + '</strong></div>' +
      '<div class="inv-stat-row"><span>Reorder at</span><strong>' + i.reorderAt + ' ' + escapeHtml(i.unit) + '</strong></div>' +
      '<div class="inv-stat-row"><span>Lead time</span><strong>' + escapeHtml(i.leadTime || '—') + '</strong></div>' +
      (low ? '<div class="inv-low-flag">Below reorder threshold</div>' : '') +
      '<div class="card-actions"><button class="btn btn-sm btn-ghost" data-action="open-inventory" data-id="' + i.id + '">Edit</button></div>' +
      '</div>';
  }
  function renderInventory() {
    var all = Store.list('inventory');
    var lowStock = all.filter(function (i) { return i.stock <= i.reorderAt; });
    $('inventorySubtitle').textContent = all.length + ' items tracked · ' + lowStock.length + ' SKUs below reorder threshold';

    var materials = Array.from(new Set(all.map(function (i) { return i.material; }).filter(Boolean))).sort();
    var materialSelect = $('invMaterial');
    var prevValue = materialSelect.value;
    fillSelect(materialSelect, materials.map(function (m) { return { value: m, label: m }; }), prevValue, 'All materials');

    var filtered = all.filter(function (i) {
      if (inventoryFilters.material && i.material !== inventoryFilters.material) return false;
      if (inventoryFilters.lowStockOnly && i.stock > i.reorderAt) return false;
      return true;
    });

    $('inventoryGrid').innerHTML = filtered.length ? filtered.map(inventoryCardHtml).join('') :
      '<div class="empty-state"><strong>No inventory matches this filter</strong></div>';
  }

  function openInventoryModal(id) {
    var i = id ? Store.get('inventory', id) : null;
    $('inventoryId').value = id || '';
    $('inventoryModalTitle').textContent = i ? 'Edit Inventory Item' : 'Add Inventory';
    $('inventoryName').value = i ? i.name : '';
    $('inventorySub').value = i ? i.sub : '';
    $('inventoryMaterial').value = i ? i.material : '';
    $('inventoryDiameter').value = i ? i.diameterRange : '';
    $('inventoryColors').value = i ? i.colors.join(', ') : '';
    $('inventoryStock').value = i ? i.stock : '';
    $('inventoryUnit').value = i ? i.unit : 'm';
    $('inventoryReorderAt').value = i ? i.reorderAt : '';
    $('inventoryLeadTime').value = i ? i.leadTime : '';
    $('inventoryDeleteBtn').hidden = !i;
    openModal('inventoryModalScrim');
  }
  $('inventoryForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var id = $('inventoryId').value;
    var data = {
      name: $('inventoryName').value.trim(),
      sub: $('inventorySub').value.trim(),
      material: $('inventoryMaterial').value.trim(),
      diameterRange: $('inventoryDiameter').value.trim(),
      colors: $('inventoryColors').value.split(',').map(function (c) { return c.trim(); }).filter(Boolean),
      stock: Number($('inventoryStock').value) || 0,
      unit: $('inventoryUnit').value,
      reorderAt: Number($('inventoryReorderAt').value) || 0,
      leadTime: $('inventoryLeadTime').value.trim()
    };
    if (!data.name) return;
    if (id) Store.update('inventory', id, data); else Store.create('inventory', data);
    closeModal('inventoryModalScrim');
    renderAll();
    showToast('Inventory saved');
  });
  $('inventoryDeleteBtn').addEventListener('click', function () {
    var id = $('inventoryId').value;
    if (id && confirm('Delete this inventory item?')) {
      Store.remove('inventory', id);
      closeModal('inventoryModalScrim');
      renderAll();
      showToast('Inventory item deleted');
    }
  });

  /* ============================================================
     SCHEDULE
     ============================================================ */
  var currentWeekMonday = U.mondayOf(U.todayISO());
  var DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  function renderSchedule() {
    var todayISO = U.todayISO();
    var weekEnd = U.addDays(currentWeekMonday, 6);
    $('scheduleSubtitle').textContent = 'Week of ' + U.formatDate(currentWeekMonday) + ' – ' + U.formatDate(weekEnd);

    var items = Store.list('schedule');
    var grid = $('scheduleGrid');
    grid.innerHTML = '';
    for (var i = 0; i < 7; i++) {
      var dayISO = U.addDays(currentWeekMonday, i);
      var isToday = dayISO === todayISO;
      var dayItems = items.filter(function (it) { return it.date === dayISO; }).sort(function (a, b) { return (a.time || '').localeCompare(b.time || ''); });
      var dayLabel = DAY_LABELS[i] + ' ' + Number(dayISO.slice(8, 10));

      var col = document.createElement('div');
      col.className = 'card schedule-day' + (isToday ? ' today' : '');
      var html = '<span class="schedule-day-label">' + dayLabel + '</span>';
      dayItems.forEach(function (it) {
        var typeClass = it.type === 'visit' ? ' visit' : (it.type === 'install' ? ' install' : '');
        html += '<div class="schedule-item' + typeClass + '">' +
          '<strong>' + escapeHtml(it.time || '') + ' ' + escapeHtml(it.title) + '</strong>' + escapeHtml(it.detail || '') +
          '<div class="schedule-item-actions"><button data-action="open-schedule" data-id="' + it.id + '">Edit</button></div>' +
          '</div>';
      });
      col.innerHTML = html;
      grid.appendChild(col);
    }
  }
  $('schedPrevWeek').addEventListener('click', function () { currentWeekMonday = U.addDays(currentWeekMonday, -7); renderSchedule(); });
  $('schedNextWeek').addEventListener('click', function () { currentWeekMonday = U.addDays(currentWeekMonday, 7); renderSchedule(); });
  $('schedThisWeek').addEventListener('click', function () { currentWeekMonday = U.mondayOf(U.todayISO()); renderSchedule(); });

  function openScheduleModal(id) {
    var s = id ? Store.get('schedule', id) : null;
    fillSelect($('scheduleCustomer'), Store.list('customer').map(function (c) { return { value: c.id, label: c.name }; }), s ? s.customerId : '', '— None —');
    $('scheduleId').value = id || '';
    $('scheduleModalTitle').textContent = s ? 'Edit Event' : 'Book Site Visit';
    $('scheduleDate').value = s ? s.date : U.todayISO();
    $('scheduleTime').value = s ? s.time : '09:00';
    $('scheduleType').value = s ? s.type : 'visit';
    $('scheduleTitle').value = s ? s.title : 'Site Visit';
    $('scheduleDetail').value = s ? s.detail : '';
    $('scheduleDeleteBtn').hidden = !s;
    openModal('scheduleModalScrim');
  }
  $('scheduleForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var id = $('scheduleId').value;
    var data = {
      date: $('scheduleDate').value,
      time: $('scheduleTime').value,
      type: $('scheduleType').value,
      title: $('scheduleTitle').value.trim() || 'Event',
      detail: $('scheduleDetail').value.trim(),
      customerId: $('scheduleCustomer').value || null
    };
    if (!data.date) return;
    if (id) Store.update('schedule', id, data); else Store.create('schedule', data);
    closeModal('scheduleModalScrim');
    currentWeekMonday = U.mondayOf(data.date);
    renderAll();
    showToast('Schedule updated');
  });
  $('scheduleDeleteBtn').addEventListener('click', function () {
    var id = $('scheduleId').value;
    if (id && confirm('Remove this schedule event?')) {
      Store.remove('schedule', id);
      closeModal('scheduleModalScrim');
      renderAll();
      showToast('Event removed');
    }
  });

  /* ============================================================
     TEAM
     ============================================================ */
  function renderTeam() {
    var all = Store.list('team');
    $('teamSubtitle').textContent = all.length + ' member' + (all.length === 1 ? '' : 's');
    $('teamGrid').innerHTML = all.map(function (m) {
      return '<div class="card team-card">' +
        '<span class="avatar-circle" aria-hidden="true">' + escapeHtml(initials(m.name)) + '</span>' +
        '<div>' +
        '<div style="font-weight:700; font-size:var(--fs-sm)">' + escapeHtml(m.name) + '</div>' +
        '<div class="text-muted" style="font-size:var(--fs-xs)">' + escapeHtml(m.role || '') + '</div>' +
        '<div class="text-muted" style="font-size:var(--fs-xs)">' + escapeHtml(m.email || '') + '</div>' +
        '<span class="team-avail' + (m.availability === 'busy' ? ' busy' : '') + '">' + (m.availability === 'busy' ? escapeHtml(m.busyNote || 'Busy') : 'Available') + '</span>' +
        '<div class="card-actions"><button class="btn btn-sm btn-ghost" data-action="open-team" data-id="' + m.id + '">Edit</button></div>' +
        '</div></div>';
    }).join('');
  }
  function openTeamModal(id) {
    var m = id ? Store.get('team', id) : null;
    $('teamId').value = id || '';
    $('teamModalTitle').textContent = m ? 'Edit Member' : 'Invite Member';
    $('teamName').value = m ? m.name : '';
    $('teamRole').value = m ? m.role : '';
    $('teamEmail').value = m ? m.email : '';
    $('teamAvailability').value = m ? m.availability : 'available';
    $('teamBusyNote').value = m ? m.busyNote : '';
    $('teamDeleteBtn').hidden = !m;
    openModal('teamModalScrim');
  }
  $('teamForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var id = $('teamId').value;
    var data = {
      name: $('teamName').value.trim(),
      role: $('teamRole').value.trim(),
      email: $('teamEmail').value.trim(),
      availability: $('teamAvailability').value,
      busyNote: $('teamBusyNote').value.trim()
    };
    if (!data.name) return;
    if (id) Store.update('team', id, data); else Store.create('team', data);
    closeModal('teamModalScrim');
    renderAll();
    showToast('Team member saved');
  });
  $('teamDeleteBtn').addEventListener('click', function () {
    var id = $('teamId').value;
    if (id && confirm('Remove this team member?')) {
      Store.remove('team', id);
      closeModal('teamModalScrim');
      renderAll();
      showToast('Team member removed');
    }
  });

  /* ============================================================
     SETTINGS
     ============================================================ */
  function renderSettingsForm() {
    var s = Store.getSettings();
    $('companyName').value = s.companyName;
    $('companyAddress').value = s.companyAddress;
    $('companyPhone').value = s.companyPhone;
    $('companyEmail').value = s.companyEmail;
    document.querySelectorAll('#brandSwatchPicker .sw').forEach(function (sw) {
      var isSelected = sw.getAttribute('data-color') === s.brandColor;
      sw.classList.toggle('selected', isSelected);
      sw.setAttribute('aria-checked', String(isSelected));
    });
    applyBrandColor(s.brandColor);
  }
  document.querySelectorAll('#brandSwatchPicker .sw').forEach(function (sw) {
    sw.addEventListener('click', function () {
      document.querySelectorAll('#brandSwatchPicker .sw').forEach(function (s) { s.classList.remove('selected'); s.setAttribute('aria-checked', 'false'); });
      sw.classList.add('selected');
      sw.setAttribute('aria-checked', 'true');
      applyBrandColor(sw.getAttribute('data-color'));
    });
  });
  $('settingsForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var selectedSwatch = document.querySelector('#brandSwatchPicker .sw.selected');
    Store.updateSettings({
      companyName: $('companyName').value.trim(),
      companyAddress: $('companyAddress').value.trim(),
      companyPhone: $('companyPhone').value.trim(),
      companyEmail: $('companyEmail').value.trim(),
      brandColor: selectedSwatch ? selectedSwatch.getAttribute('data-color') : Store.getSettings().brandColor
    });
    showToast('Settings saved');
  });

  /* ============================================================
     GLOBAL ACTION DELEGATION (dynamically rendered buttons)
     ============================================================ */
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-action]');
    if (!btn) return;
    var action = btn.getAttribute('data-action');
    var id = btn.getAttribute('data-id');
    switch (action) {
      case 'open-quote-modal': openQuoteModal(null); break;
      case 'add-lead': openLeadModal(null); break;
      case 'open-lead': openLeadModal(id); break;
      case 'add-customer': openCustomerModal(null); break;
      case 'open-customer': openCustomerModal(id); break;
      case 'add-project': openProjectModal(null); break;
      case 'open-project': openProjectModal(id); break;
      case 'open-quote': openQuoteModal(id); break;
      case 'add-inventory': openInventoryModal(null); break;
      case 'open-inventory': openInventoryModal(id); break;
      case 'add-team': openTeamModal(null); break;
      case 'open-team': openTeamModal(id); break;
      case 'add-schedule': openScheduleModal(null); break;
      case 'open-schedule': openScheduleModal(id); break;
      case 'quick-schedule-visit': showPage('schedule'); history.replaceState(null, '', '#schedule'); openScheduleModal(null); break;
      case 'quick-add-inventory': showPage('inventory'); history.replaceState(null, '', '#inventory'); openInventoryModal(null); break;
      default: break;
    }
  });

  /* ---------- filter bar wiring ---------- */
  $('leadSearch').addEventListener('input', function () { leadFilters.search = this.value; renderLeads(); });
  $('leadStage').addEventListener('change', function () { leadFilters.stage = this.value; renderLeads(); });
  $('leadSource').addEventListener('change', function () { leadFilters.source = this.value; renderLeads(); });
  $('customerSearch').addEventListener('input', function () { customerFilters.search = this.value; renderCustomers(); });
  $('projectStatus').addEventListener('change', function () { projectFilters.status = this.value; renderProjects(); });
  $('quoteSearch').addEventListener('input', function () { quoteFilters.search = this.value; renderQuotes(); });
  $('quoteStatus').addEventListener('change', function () { quoteFilters.status = this.value; renderQuotes(); });
  $('invMaterial').addEventListener('change', function () { inventoryFilters.material = this.value; renderInventory(); });
  $('invLowStockOnly').addEventListener('change', function () { inventoryFilters.lowStockOnly = this.checked; renderInventory(); });

  /* ============================================================
     RENDER ALL + INIT
     ============================================================ */
  function renderAll() {
    renderDashboard();
    renderLeads();
    renderCustomers();
    renderProjects();
    renderQuotes();
    renderInventory();
    renderSchedule();
    renderTeam();
    renderNotifications();
  }

  renderSettingsForm();
  renderAll();

  var initialHash = window.location.hash.replace('#', '');
  if (initialHash && document.querySelector('[data-page-panel="' + initialHash + '"]')) { showPage(initialHash); }
})();
