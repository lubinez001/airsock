/* ============================================================
   AIRSOCK CRM — DATA LAYER
   Everything persists to localStorage under one key. No backend.
   Exposes window.Store with generic CRUD + a few computed helpers.
   ============================================================ */
(function (window) {
  'use strict';

  var STORAGE_KEY = 'airsock_crm_v1';

  /* ---------- date helpers ---------- */
  function pad2(n) { return String(n).padStart(2, '0'); }
  function toISODate(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function addDays(isoDate, n) {
    var d = new Date(isoDate + 'T00:00:00');
    d.setDate(d.getDate() + n);
    return toISODate(d);
  }
  function mondayOf(isoDate) {
    var d = new Date(isoDate + 'T00:00:00');
    var day = d.getDay(); // 0 = Sunday
    var diff = day === 0 ? -6 : 1 - day;
    d.setDate(d.getDate() + diff);
    return toISODate(d);
  }
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function formatDate(iso) {
    if (!iso) return '—';
    var d = new Date(iso + 'T00:00:00');
    return d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear();
  }
  function relativeTime(iso) {
    if (!iso) return '—';
    var today = toISODate(new Date());
    var d1 = new Date(today + 'T00:00:00');
    var d2 = new Date(iso + 'T00:00:00');
    var diffDays = Math.round((d1 - d2) / 86400000);
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays > 1 && diffDays < 14) return diffDays + ' days ago';
    if (diffDays >= 14 && diffDays < 60) return Math.round(diffDays / 7) + ' weeks ago';
    if (diffDays < 0) return 'in ' + Math.abs(diffDays) + ' days';
    return formatDate(iso);
  }
  function formatCurrency(n) {
    var num = Number(n) || 0;
    return '$' + num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  /* ---------- seed data (builds relative to real "today") ---------- */
  function buildSeed() {
    var today = toISODate(new Date());
    var monday = mondayOf(today);

    var customers = [
      { id: 'cust-1', name: 'City Sports Center Trust', contactName: 'Mary Nduta', contactEmail: 'mary@citysports.co.ke', createdAt: addDays(today, -120) },
      { id: 'cust-2', name: 'GreenSchool Trust', contactName: 'James Kariuki', contactEmail: 'ops@greenschool.ac.ke', createdAt: addDays(today, -95) },
      { id: 'cust-3', name: 'Bahari Cold Chain Ltd', contactName: 'Fatuma Ali', contactEmail: 'fatuma@baharicc.co.ke', createdAt: addDays(today, -60) },
      { id: 'cust-4', name: 'Rift Valley Poultry Ltd', contactName: 'Joseph Langat', contactEmail: 'j.langat@rvpoultry.co.ke', createdAt: addDays(today, -30) }
    ];

    var leads = [
      { id: 'lead-1', client: 'Vertex Fitness Gym', contactName: 'Daniel Otieno', contactPhone: '0722 445 908', source: 'Referral', stage: 'Qualifying', lastContactAt: addDays(today, -2), notes: 'Retrofit gym ducting — high airflow requirement 2,500 CFM.' },
      { id: 'lead-2', client: 'Nakuru Grain Silos Ltd', contactName: 'Susan Chebet', contactPhone: '0733 210 774', source: 'Trade Show', stage: 'Site Visit', lastContactAt: addDays(today, -4), notes: 'Industrial dust extraction ducting, target 12,000 CFM.' },
      { id: 'lead-3', client: 'Two Rivers Food Court', contactName: 'Peter Kamau', contactPhone: '0700 998 213', source: 'Website', stage: 'Quoted', lastContactAt: addDays(today, -6), notes: 'Food court makeup air, 6,000 CFM.' },
      { id: 'lead-4', client: 'Mombasa Fish Processing Co.', contactName: 'Amina Yusuf', contactPhone: '0711 335 402', source: 'Cold Outreach', stage: 'New', lastContactAt: addDays(today, -7), notes: 'Anti-microbial ducting for cold processing environment.' }
    ];

    var projects = [
      { id: 'proj-1', name: 'City Sports Center', customerId: 'cust-1', status: 'installation', airflowCfm: 18000, ductLength: 120, diameter: 'ø 300–800 mm', fabric: 'Polyester FR', dueDate: addDays(today, 14) },
      { id: 'proj-2', name: 'GreenSchool Auditorium Retrofit', customerId: 'cust-2', status: 'fabrication', airflowCfm: 2500, ductLength: 200, diameter: 'ø 400 mm', fabric: 'Polyester FR', dueDate: addDays(today, 29) },
      { id: 'proj-3', name: 'Coastal Cold-Storage Ducting', customerId: 'cust-3', status: 'design', airflowCfm: 9200, ductLength: 85, diameter: 'ø 250–600 mm', fabric: 'Anti-microbial PVC', dueDate: addDays(today, 57) },
      { id: 'proj-4', name: 'Rift Valley Poultry Barn Ventilation', customerId: 'cust-4', status: 'scheduled', airflowCfm: 14500, ductLength: 310, diameter: 'ø 350–900 mm', fabric: 'Standard Polyester', dueDate: addDays(today, 73) }
    ];

    var quotes = [
      {
        id: 'Q-1024', customerId: 'cust-2', projectId: 'proj-2', issuedDate: addDays(today, -3), dueDate: addDays(today, 8), status: 'sent', taxRate: 0.05,
        lineItems: [
          { id: 'li-1', desc: 'Textile duct — Polyester FR, ø 400mm', qty: '200 m', amount: 8600 },
          { id: 'li-2', desc: 'Oval damper, manual', qty: '4', amount: 620 },
          { id: 'li-3', desc: 'End collars & suspension hardware', qty: '18', amount: 740 },
          { id: 'li-4', desc: 'Installation labor', qty: '3 days', amount: 1890 }
        ]
      },
      {
        id: 'Q-1023', customerId: 'cust-1', projectId: 'proj-1', issuedDate: addDays(today, -30), dueDate: addDays(today, -1), status: 'won', taxRate: 0.05,
        lineItems: [{ id: 'li-1', desc: 'Full duct fabrication & installation package', qty: '1', amount: 39238.10 }]
      },
      {
        id: 'Q-1022', customerId: 'cust-3', projectId: 'proj-3', issuedDate: addDays(today, -5), dueDate: addDays(today, 4), status: 'pending', taxRate: 0.05,
        lineItems: [{ id: 'li-1', desc: 'Duct fabrication & installation package', qty: '1', amount: 26476.19 }]
      },
      {
        id: 'Q-1021', customerId: 'cust-4', projectId: 'proj-4', issuedDate: addDays(today, -20), dueDate: addDays(today, -6), status: 'overdue', taxRate: 0.05,
        lineItems: [{ id: 'li-1', desc: 'Site survey & barn ventilation package', qty: '1', amount: 8476.19 }]
      },
      {
        id: 'Q-1020', customerId: null, projectId: null, issuedDate: addDays(today, -8), dueDate: addDays(today, 11), status: 'sent', taxRate: 0.05,
        lineItems: [{ id: 'li-1', desc: 'Food court makeup-air duct package', qty: '1', amount: 15523.81 }],
        clientNameFallback: 'Two Rivers Food Court'
      }
    ];

    var inventory = [
      { id: 'inv-1', name: 'Polyester FR Fabric', sub: 'Fire-rated', material: 'Polyester FR', diameterRange: 'ø 200–1000 mm', colors: ['#ffffff', '#9aa5ab', '#2f6fa8'], stock: 500, unit: 'm', reorderAt: 150, leadTime: '2 weeks' },
      { id: 'inv-2', name: 'Standard Polyester', sub: 'General purpose', material: 'Standard Polyester', diameterRange: 'ø 200–630 mm', colors: ['#ffffff', '#26292c'], stock: 1240, unit: 'm', reorderAt: 300, leadTime: '5 days' },
      { id: 'inv-3', name: 'Anti-microbial PVC', sub: 'Cold-chain rated', material: 'Anti-microbial PVC', diameterRange: 'ø 250–600 mm', colors: ['#ffffff'], stock: 60, unit: 'm', reorderAt: 80, leadTime: '4 weeks' },
      { id: 'inv-4', name: 'Oval Dampers', sub: 'Manual control', material: 'Hardware', diameterRange: 'ø 200–500 mm', colors: [], stock: 84, unit: 'units', reorderAt: 20, leadTime: '10 days' }
    ];

    var team = [
      { id: 'team-1', name: 'Rita Mwangi', role: 'Project Manager', email: 'rita@airsockcrm.co.ke', availability: 'available', busyNote: '' },
      { id: 'team-2', name: 'John Omondi', role: 'Lead Installer', email: 'john@airsockcrm.co.ke', availability: 'busy', busyNote: 'On site until Fri' },
      { id: 'team-3', name: 'Faith Wanjiru', role: 'Fabrication Lead', email: 'faith@airsockcrm.co.ke', availability: 'available', busyNote: '' },
      { id: 'team-4', name: 'Samuel Kiptoo', role: 'Installer', email: 'samuel@airsockcrm.co.ke', availability: 'busy', busyNote: 'On site until Fri' }
    ];

    var schedule = [
      { id: 'sched-1', date: monday, time: '09:00', type: 'visit', title: 'Site Visit', detail: 'Bahari Cold Chain — measurement', customerId: 'cust-3' },
      { id: 'sched-2', date: addDays(monday, 2), time: '07:30', type: 'install', title: 'Install Day 1', detail: 'City Sports Center', customerId: 'cust-1' },
      { id: 'sched-3', date: addDays(monday, 3), time: '07:30', type: 'install', title: 'Install Day 2', detail: 'City Sports Center', customerId: 'cust-1' },
      { id: 'sched-4', date: addDays(monday, 3), time: '14:00', type: 'call', title: 'Client Call', detail: 'GreenSchool — quote review', customerId: 'cust-2' },
      { id: 'sched-5', date: addDays(monday, 4), time: '10:00', type: 'visit', title: 'Site Visit', detail: 'Nakuru Grain Silos — survey', customerId: null }
    ];

    var settings = {
      companyName: 'Lubinez Innovations Kenya',
      companyAddress: 'Pridelands Market Road, Nairobi, Kenya',
      companyPhone: '+254 700 000 000',
      companyEmail: 'info@airsockcrm.co.ke',
      brandColor: '#0b7d8f'
    };

    [leads, projects, inventory, team, schedule].forEach(function (arr) {
      arr.forEach(function (r) { if (!r.createdAt) r.createdAt = today; });
    });

    return {
      version: 1,
      nextIds: { lead: 5, cust: 5, proj: 5, inv: 5, team: 5, sched: 6, quoteSeq: 1025 },
      customers: customers, leads: leads, projects: projects, quotes: quotes,
      inventory: inventory, team: team, schedule: schedule, settings: settings
    };
  }

  /* ---------- persistence ---------- */
  var state = null;

  function load() {
    var raw = null;
    try { raw = window.localStorage.getItem(STORAGE_KEY); } catch (e) { raw = null; }
    if (raw) {
      try { state = JSON.parse(raw); return; } catch (e) { /* fall through to seed */ }
    }
    state = buildSeed();
    persist();
  }

  function persist() {
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* storage unavailable */ }
  }

  /* ---------- generic CRUD ---------- */
  var ENTITY_COLLECTION = {
    lead: 'leads', customer: 'customers', project: 'projects',
    inventory: 'inventory', team: 'team', schedule: 'schedule'
  };
  var ENTITY_PREFIX = { lead: 'lead', customer: 'cust', project: 'proj', inventory: 'inv', team: 'team', schedule: 'sched' };

  function nextId(entity) {
    var key = ENTITY_PREFIX[entity];
    var n = state.nextIds[key] || 1;
    state.nextIds[key] = n + 1;
    return key + '-' + n;
  }

  function list(entity) {
    return state[ENTITY_COLLECTION[entity]].slice();
  }
  function get(entity, id) {
    return state[ENTITY_COLLECTION[entity]].find(function (r) { return r.id === id; }) || null;
  }
  function create(entity, data) {
    var record = Object.assign({ createdAt: toISODate(new Date()) }, data, { id: nextId(entity) });
    state[ENTITY_COLLECTION[entity]].push(record);
    persist();
    return record;
  }
  function update(entity, id, patch) {
    var coll = state[ENTITY_COLLECTION[entity]];
    var idx = coll.findIndex(function (r) { return r.id === id; });
    if (idx === -1) return null;
    coll[idx] = Object.assign({}, coll[idx], patch, { id: id });
    persist();
    return coll[idx];
  }
  function remove(entity, id) {
    var coll = state[ENTITY_COLLECTION[entity]];
    var idx = coll.findIndex(function (r) { return r.id === id; });
    if (idx === -1) return false;
    coll.splice(idx, 1);
    persist();
    return true;
  }

  /* ---------- quotes (separate: string id is the quote number) ---------- */
  function listQuotes() { return state.quotes.slice(); }
  function getQuote(id) { return state.quotes.find(function (q) { return q.id === id; }) || null; }
  function createQuote(data) {
    var id = 'Q-' + state.nextIds.quoteSeq;
    state.nextIds.quoteSeq += 1;
    var record = Object.assign({ taxRate: 0.05, lineItems: [] }, data, { id: id });
    state.quotes.push(record);
    persist();
    return record;
  }
  function updateQuote(id, patch) {
    var idx = state.quotes.findIndex(function (q) { return q.id === id; });
    if (idx === -1) return null;
    state.quotes[idx] = Object.assign({}, state.quotes[idx], patch, { id: id });
    persist();
    return state.quotes[idx];
  }
  function removeQuote(id) {
    var idx = state.quotes.findIndex(function (q) { return q.id === id; });
    if (idx === -1) return false;
    state.quotes.splice(idx, 1);
    persist();
    return true;
  }
  function computeQuoteTotals(quote) {
    var subtotal = (quote.lineItems || []).reduce(function (sum, li) { return sum + (Number(li.amount) || 0); }, 0);
    var tax = subtotal * (quote.taxRate != null ? quote.taxRate : 0.05);
    return { subtotal: subtotal, tax: tax, total: subtotal + tax };
  }

  /* ---------- computed cross-entity helpers ---------- */
  function customerName(customerId, fallback) {
    if (!customerId) return fallback || 'Unknown client';
    var c = get('customer', customerId);
    return c ? c.name : (fallback || 'Unknown client');
  }
  function customerStats(customerId) {
    var activeProjects = state.projects.filter(function (p) {
      return p.customerId === customerId && p.status !== 'complete';
    }).length;
    var lifetimeValue = state.quotes
      .filter(function (q) { return q.customerId === customerId && q.status === 'won'; })
      .reduce(function (sum, q) { return sum + computeQuoteTotals(q).total; }, 0);
    var lastActivityDates = []
      .concat(state.projects.filter(function (p) { return p.customerId === customerId; }).map(function (p) { return p.dueDate; }))
      .concat(state.quotes.filter(function (q) { return q.customerId === customerId; }).map(function (q) { return q.issuedDate; }));
    return { activeProjects: activeProjects, lifetimeValue: lifetimeValue };
  }
  function settings_get() { return Object.assign({}, state.settings); }
  function settings_update(patch) {
    state.settings = Object.assign({}, state.settings, patch);
    persist();
    return state.settings;
  }

  function resetToSeed() {
    state = buildSeed();
    persist();
  }

  load();

  window.Store = {
    list: list, get: get, create: create, update: update, remove: remove,
    listQuotes: listQuotes, getQuote: getQuote, createQuote: createQuote, updateQuote: updateQuote, removeQuote: removeQuote,
    computeQuoteTotals: computeQuoteTotals,
    customerName: customerName, customerStats: customerStats,
    getSettings: settings_get, updateSettings: settings_update,
    resetToSeed: resetToSeed,
    utils: {
      toISODate: toISODate, addDays: addDays, mondayOf: mondayOf,
      formatDate: formatDate, relativeTime: relativeTime, formatCurrency: formatCurrency,
      todayISO: function () { return toISODate(new Date()); }
    }
  };
})(window);
