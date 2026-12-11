/* Stakeholder Engagement Hub – prototype app (vanilla JS, no build step). */
(function () {
  'use strict';

  // ---------- Storage ----------
  let db;
  function load() {
    try { const raw = localStorage.getItem(STORE_KEY); if (raw) { db = JSON.parse(raw); return; } } catch (e) { /* ignore */ }
    db = buildSeed(); save();
  }
  function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(db)); } catch (e) { toast('Storage full – photo may be too large. Record not saved on this device.', 'warn'); } }
  function resetDemo() { db = buildSeed(); save(); }

  const ROLE_LABEL = { admin: 'SEM admin', clo: 'CLO', contractor: 'Site contractor', client: 'Client viewer', public: 'Stakeholder' };
  const state = {
    userId: localStorage.getItem('seh_user') || 'u1',
    projectId: localStorage.getItem('seh_project') || 'all',
    town: 'all', period: 'all', search: '', statusFilter: 'all', charts: []
  };
  function me() { return (db.users || []).find(u => u.id === state.userId) || db.users[0]; }
  state.signedIn = localStorage.getItem('seh_signed') === '1';
  state.previewReturn = localStorage.getItem('seh_preview') || '';
  const DEMO_EMAIL = { u1: 'lizelle@coombs.demo', u2: 'thabo.clo@coombs.demo', u3: 'lerato.clo@coombs.demo', u4: 'site@contractor-a.demo', u5: 'site@contractor-d.demo',
    u6: 'client@demosolar.demo', u7: 'client@demowind.demo' };
  const emailOf = u => u.email || DEMO_EMAIL[u.id] || (u.id + '@demo');
  const clientUser = cid => (db.users || []).find(u => u.role === 'client' && u.clientId === cid);
  Object.defineProperty(state, 'role', { get: () => me().role });
  const userLabel = u => u.name + ' – ' + u.title;

  // ---------- Helpers ----------
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const today = () => new Date().toISOString().slice(0, 10);
  const daysBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);
  const rand = n => Math.floor(Math.random() * n);
  const money = v => 'R ' + Math.round(Number(v) || 0).toLocaleString('en-ZA').replace(/,/g, ' ');
  const fmtDate = iso => { if (!iso) return ''; const d = new Date(iso.length === 7 ? iso + '-01' : iso); if (isNaN(d)) return iso;
    return iso.length === 7 ? d.toLocaleDateString('en-ZA', { month: 'short', year: 'numeric' }) : d.toLocaleDateString('en-ZA', { day: '2-digit', month: 'short', year: 'numeric' }); };
  const project = id => db.projects.find(p => p.id === id);
  const client = id => db.clients.find(c => c.id === id);

  function toast(msg, kind = 'ok') {
    const t = document.createElement('div'); t.className = 'toast ' + kind; t.textContent = msg; document.body.appendChild(t);
    setTimeout(() => t.classList.add('show'), 10); setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, 3800);
  }

  function statusesFor(reg) {
    if (reg === 'smme') return ['Pending review', 'Verified', 'Inactive'];
    if (reg === 'headcount') return ['Pending review', 'Closed'];
    return STATUSES;
  }
  const isClosed = r => ['Closed', 'Verified', 'Inactive'].includes(r.status);
  const statusClass = s => 'st-' + String(s).toLowerCase().replace(/\s+/g, '-');

  // ---------- Scope ----------
  function visibleProjects() {
    const u = me();
    if (u.role === 'client') return db.projects.filter(p => p.clientId === u.clientId);
    if (u.projectIds) return db.projects.filter(p => u.projectIds.includes(p.id));
    return db.projects;
  }
  // Who may submit which form (set per project on the Setup page)
  function canSubmit(reg, p) { return state.role === 'admin' || ((p.access || {})[reg] || []).includes(state.role); }
  function submitRegs() { return REGISTER_ORDER.filter(reg => visibleProjects().some(p => canSubmit(reg, p))); }
  function visibleRegs() {
    if (state.role === 'contractor') return REGISTER_ORDER.filter(reg => REGISTERS[reg].fields.some(f => f.key === 'contractor') && visibleProjects().some(p => canSubmit(reg, p)));
    return REGISTER_ORDER;
  }
  function scopeProjects() {
    const vis = visibleProjects();
    if (state.projectId !== 'all' && vis.some(p => p.id === state.projectId)) return vis.filter(p => p.id === state.projectId);
    return vis;
  }
  function periodStart() {
    const d = new Date();
    if (state.period === 'month') return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().slice(0, 10);
    if (state.period === '3m') { d.setMonth(d.getMonth() - 3); return d.toISOString().slice(0, 10); }
    if (state.period === '6m') { d.setMonth(d.getMonth() - 6); return d.toISOString().slice(0, 10); }
    return '0000';
  }
  function recDate(reg, r) {
    const f = { engagement: 'date', grievance: 'dateReported', request: 'dateReceived', employment: 'date', procurement: 'month', headcount: 'month', smme: 'createdAt' }[reg];
    return r[f] || r.createdAt || '';
  }
  function scoped(reg, opts = {}) {
    const ids = scopeProjects().map(p => p.id);
    let rows = db.records[reg].filter(r => ids.includes(r.projectId));
    const u = me();
    if (u.role === 'client') rows = rows.filter(r => r.status !== 'Pending review'); // clients only see reviewed records
    if (u.role === 'clo' && u.towns && !REGISTERS[reg].practiceWide) rows = rows.filter(r => !r.town || u.towns.includes(r.town));
    if (u.role === 'contractor') rows = REGISTERS[reg].fields.some(f => f.key === 'contractor') ? rows.filter(r => r.contractor === u.contractor) : [];
    if (opts.town !== false && state.town !== 'all') rows = rows.filter(r => r.town === state.town);
    if (opts.period) { const ps = periodStart(); rows = rows.filter(r => recDate(reg, r) >= ps.slice(0, recDate(reg, r).length)); }
    return rows;
  }
  function townsInScope() { const u = me(); return [...new Set(scopeProjects().flatMap(p => p.towns.map(t => t.name)))].filter(t => !(u.role === 'clo' && u.towns) || u.towns.includes(t)); }

  // ---------- Deadlines (per project) ----------
  const addD = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  function sla(reg, r) {
    const p = project(r.projectId); if (!p || isClosed(r)) return null;
    const t = today(), warn = p.warnDays == null ? 3 : p.warnDays;
    let start, resolveDays, ackDays = null;
    if (reg === 'grievance') { start = r.dateReported; resolveDays = p.resolveDays; ackDays = p.ackDays; }
    else if (reg === 'request') { start = r.dateReceived; resolveDays = p.reqResolveDays; }
    else if (reg === 'employment') { start = r.date; resolveDays = p.empResolveDays; }
    else return null;
    if (!start || !resolveDays) return null;
    const resolveDue = addD(start, resolveDays), left = daysBetween(t, resolveDue);
    const ackDue = ackDays != null && !r.dateAck ? addD(start, ackDays) : null, ackLeft = ackDue ? daysBetween(t, ackDue) : null;
    let st = 'ok', label = '';
    if (left < 0) { st = 'overdue'; label = 'Overdue ' + (-left) + 'd'; }
    else if (ackDue && ackLeft < 0) { st = 'overdue'; label = 'Not acknowledged'; }
    else if (ackDue && ackLeft <= warn) { st = 'due-soon'; label = ackLeft === 0 ? 'Acknowledge today' : 'Acknowledge in ' + ackLeft + 'd'; }
    else if (left <= warn) { st = 'due-soon'; label = left === 0 ? 'Due today' : 'Due in ' + left + 'd'; }
    return { state: st, label, start, resolveDue, ackDue, left, ackLeft, daysOpen: daysBetween(start, t) };
  }
  function slaPill(reg, r) { const x = sla(reg, r); if (!x || x.state === 'ok') return ''; return ` <span class="pill ${x.state === 'overdue' ? 'st-escalated' : 'st-due-soon'}">${esc(x.label)}</span>`; }
  function grvMetrics(r) {
    const p = project(r.projectId) || DEFAULT_SLA; const x = sla('grievance', r);
    const ackDays = r.dateAck ? daysBetween(r.dateReported, r.dateAck) : null;
    const openDays = r.dateReported ? daysBetween(r.dateReported, r.dateResolved || today()) : null;
    return { ackDays, openDays, ackLate: r.dateAck ? ackDays > p.ackDays : !!(x && x.ackDue && x.ackLeft < 0), overdue: !!(x && x.left < 0) };
  }
  // Contractor monthly returns: last 3 completed months
  function returnStatus() {
    const u = me(), t = today(), out = [];
    scopeProjects().forEach(p => {
      const expected = p.returnContractors || p.contractors;
      const cons = u.role === 'contractor' ? expected.filter(c => c === u.contractor) : expected;
      for (let k = 1; k <= 3; k++) {
        const d = new Date(t.slice(0, 7) + '-01T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() - k); const mon = d.toISOString().slice(0, 7);
        if (mon < p.start.slice(0, 7) || (p.returnsStart && mon < p.returnsStart)) continue;
        const nd = new Date(d); nd.setUTCMonth(nd.getUTCMonth() + 1); const due = nd.toISOString().slice(0, 8) + String(p.returnDueDay || 7).padStart(2, '0');
        cons.forEach(c => {
          const rec = db.records.headcount.find(r => r.projectId === p.id && r.contractor === c && r.month === mon);
          const late = !rec && t > due, soon = !rec && !late && daysBetween(t, due) <= (p.warnDays == null ? 3 : p.warnDays);
          out.push({ p, c, mon, due, rec, late, soon, st: rec ? (rec.status === 'Pending review' ? 'Submitted – awaiting review' : 'Accepted') : late ? 'Late' : 'Due ' + fmtDate(due) });
        });
      }
    });
    return out;
  }
  // Alerts that the live system would send (computed from the data)
  function buildAlerts() {
    const u = me(), t = today(), out = [];
    const push = (date, to, channel, msg, item, kind) => { if (date && date <= t) out.push({ date, to, channel, msg, kind, ...item }); };
    const cloFor = r => { const c = (db.users || []).find(x => x.role === 'clo' && x.projectIds.includes(r.projectId) && x.towns.includes(r.town)); return c ? c.name + ' (CLO ' + r.town + ')' : 'CLO ' + r.town; };
    ['grievance', 'request', 'employment'].forEach(reg => scoped(reg, { town: false }).forEach(r => {
      const x = sla(reg, r); if (!x) return; const p = project(r.projectId); const item = { reg, id: r.id, ref: r.ref, project: p.name };
      if (reg === 'grievance') {
        if (x.ackDue) { push(addD(x.ackDue, -p.warnDays), cloFor(r), 'WhatsApp', `Reminder: acknowledge ${r.ref} by ${fmtDate(x.ackDue)}`, item, 'reminder');
          push(x.ackDue, 'Lizelle (SEM)', 'Email', `${r.ref} not acknowledged within ${p.ackDays} days (${r.town})`, item, 'overdue'); }
        (p.escalation || []).forEach(e => push(addD(x.start, e.days), e.to === 'CLO' ? cloFor(r) : e.to, e.to === 'CLO' ? 'WhatsApp' : 'Email',
          `Escalation: ${r.ref} still open after ${e.days} days – ${r.category}, ${r.town}`, item, 'escalation'));
        push(addD(x.resolveDue, -p.warnDays), cloFor(r), 'WhatsApp', `Reminder: ${r.ref} must be resolved by ${fmtDate(x.resolveDue)}`, item, 'reminder');
      } else {
        const owner = reg === 'employment' && r.source !== 'CLO' && r.contractor ? r.contractor : cloFor(r);
        push(addD(x.resolveDue, -p.warnDays), owner, 'WhatsApp', `Reminder: ${r.ref} (${REGISTERS[reg].short.toLowerCase()}) due for close-out by ${fmtDate(x.resolveDue)}`, item, 'reminder');
        push(x.resolveDue, 'Lizelle (SEM)', 'Email', `${r.ref} (${REGISTERS[reg].short.toLowerCase()}) is past its ${reg === 'request' ? p.reqResolveDays : p.empResolveDays}-day deadline`, item, 'overdue');
      }
    }));
    returnStatus().forEach(x => {
      if (x.rec) return; const item = { reg: 'headcount', ref: 'Return ' + fmtDate(x.mon), project: x.p.name };
      push(addD(x.due, -x.p.warnDays), x.c, 'WhatsApp', `Reminder: your ${fmtDate(x.mon)} monthly return for ${x.p.name} is due ${fmtDate(x.due)}`, item, 'reminder');
      push(x.due, x.c, 'WhatsApp', `Your ${fmtDate(x.mon)} monthly return for ${x.p.name} is late – please submit today`, item, 'overdue');
      push(x.due, 'Lizelle (SEM)', 'Email', `${x.c} has not submitted the ${fmtDate(x.mon)} return for ${x.p.name}`, item, 'overdue');
    });
    let rows = out;
    if (u.role === 'clo') rows = out.filter(a => a.to.startsWith(u.name + ' (CLO'));
    if (u.role === 'contractor') rows = out.filter(a => a.to === u.contractor);
    return rows.sort((a, b) => b.date.localeCompare(a.date));
  }

  // ---------- Layout ----------
  function navItems() {
    if (state.role === 'public') return [];
    const D = ['dashboard', '📊', 'Dashboard'], R = ['registers', '🗂️', 'Registers'], C = ['capture', '➕', 'Capture'], V = ['review', '📥', 'Review'], A = ['alerts', '🔔', 'Alerts'], S = ['setup', '⚙️', 'Setup'], P = ['reports', '📄', 'Client reports'], CV = ['clientview', '👁️', 'Client view'], H = ['client', '🏠', 'Home'];
    return { admin: [D, R, C, V, P, CV, A, S], clo: [D, R, C, A], contractor: [C, R, A], client: [H, D, R] }[state.role] || [D];
  }

  function shell(view, inner) {
    const vis = visibleProjects();
    const pending = REGISTER_ORDER.reduce((n, reg) => n + db.records[reg].filter(r => r.status === 'Pending review').length, 0);
    const roleOpts = db.users.map(u => `<option value="${u.id}" ${u.id === state.userId ? 'selected' : ''}>${esc(userLabel(u))}</option>`).join('');
    const recentAlerts = navItems().some(n => n[0] === 'alerts') ? buildAlerts().filter(a => daysBetween(a.date, today()) <= 7).length : 0;
    const projOpts = `<option value="all">All my projects (${vis.length})</option>` + vis.map(p => `<option value="${p.id}" ${p.id === state.projectId ? 'selected' : ''}>${esc(p.name)} · ${esc(client(p.clientId).short)}</option>`).join('');
    const nav = navItems().map(([k, ic, lb]) => `<a href="#/${k}" class="nav-item ${view === k ? 'active' : ''}"><span class="ic">${ic}</span><span>${lb}</span>${k === 'review' && pending ? `<b class="badge">${pending}</b>` : ''}${k === 'alerts' && recentAlerts ? `<b class="badge amber">${recentAlerts}</b>` : ''}</a>`).join('');
    return `
      ${state.previewReturn && state.role === 'client' ? `<div class="preview-bar">👁️ Previewing <b>${esc(client(me().clientId).name)}</b>'s client view – exactly what they see after signing in · <a href="#" data-act="endpreview">Exit preview</a></div>` :
      `<div class="proto-banner">Prototype · demo data only, stored in this browser · <a href="#" data-act="reset">Reset demo data</a></div>`}
      <header class="topbar">
        <div class="brand"><div class="logo">SE</div><div><div class="brand-name">Stakeholder Engagement Hub</div><div class="brand-sub">Coombs Consulting prototype</div></div></div>
        <div class="top-controls">
          <label class="ctl"><span>Project</span><select id="projSel">${projOpts}</select></label>
          ${state.role === 'client' ? '' : `<label class="ctl"><span>Switch user (demo)</span><select id="roleSel">${roleOpts}</select></label>`}
          <div class="who"><div class="who-name">${esc(me().name === 'Client' ? client(me().clientId).short : me().name)}</div><div class="who-sub">${esc(emailOf(me()))} · <a href="#" data-act="signout">Sign out</a></div></div>
          <span class="net ${navigator.onLine ? 'on' : 'off'}" id="netState">${navigator.onLine ? 'Online' : 'Offline – saving on device'}</span>
        </div>
      </header>
      <div class="layout">
        <nav class="sidenav">${nav}</nav>
        <main class="main" id="main">${inner}</main>
      </div>`;
  }

  // ---------- Router ----------
  function route() {
    state.charts.forEach(c => c.destroy()); state.charts = []; $$('.modal-bg').forEach(m => m.remove());
    const parts = (location.hash || '#/dashboard').slice(2).split('?')[0].split('/');
    const view = parts[0] || 'dashboard';
    const app = $('#app');
    if (view === 's') { app.innerHTML = portal(parts[1], parts[2]); bindPortal(parts[1], parts[2]); window.scrollTo(0, 0); return; }
    if (view === 'login' || !state.signedIn) { if (view !== 'login') { location.hash = '#/login'; return; } app.innerHTML = loginPage(); bindLogin(); return; }
    if (state.role === 'public') { const p = visibleProjects()[0]; location.hash = '#/s/' + p.code; return; }
    if (view === 'capture' && parts[1] && !submitRegs().includes(parts[1])) { location.hash = '#/capture'; return; }
    const allowed = navItems().map(n => n[0]);
    if (!allowed.includes(view)) { location.hash = '#/' + allowed[0]; return; }
    let inner = '';
    if (view === 'dashboard') inner = dashboard();
    if (view === 'registers') inner = registers(parts[1] || 'engagement');
    if (view === 'capture') inner = capture(parts[1]);
    if (view === 'review') inner = review();
    if (view === 'setup') inner = setup();
    if (view === 'alerts') inner = alertsPage();
    if (view === 'reports') inner = reportsPage();
    if (view === 'clientview') inner = clientViewPage();
    if (view === 'client') inner = clientHome();
    app.innerHTML = shell(view, inner);
    bindShell();
    if (view === 'dashboard') drawCharts();
    if (view === 'registers') bindRegisters();
    if (view === 'capture') bindCapture(parts[1]);
    if (view === 'review') bindReview();
    if (view === 'setup') bindSetup();
    if (view === 'reports') bindReports();
    if (view === 'clientview') bindClientView();
    if (view === 'client') bindClientHome();
    if (view === 'alerts') $$('[data-open]').forEach(tr => tr.onclick = () => { const [rg, id] = tr.dataset.open.split(':'); if (id) openRecord(rg, id); });
  }

  function bindShell() {
    const so = $('[data-act=signout]'); if (so) so.onclick = e => { e.preventDefault(); signOut(); };
    const ep = $('[data-act=endpreview]'); if (ep) ep.onclick = e => { e.preventDefault(); endPreview(); };
    if ($('#roleSel')) $('#roleSel').onchange = e => {
      state.userId = e.target.value; localStorage.setItem('seh_user', state.userId);
      if (!visibleProjects().some(p => p.id === state.projectId)) state.projectId = 'all';
      state.town = 'all'; state.statusFilter = 'all'; state.search = '';
      if (state.role === 'public') location.hash = '#/s/' + visibleProjects()[0].code; else { location.hash = '#/' + navItems()[0][0]; route(); }
    };
    $('#projSel').onchange = e => { state.projectId = e.target.value; state.town = 'all'; localStorage.setItem('seh_project', state.projectId); route(); };
    const r = $('[data-act=reset]'); if (r) r.onclick = e => { e.preventDefault(); if (confirm('Reset all demo data on this device?')) { resetDemo(); toast('Demo data reset'); route(); } };
  }

  // ---------- Dashboard ----------
  function filterBar(extra = '') {
    const towns = townsInScope();
    return `<div class="filters">
      <label class="ctl"><span>Town</span><select id="fTown"><option value="all">All towns</option>${towns.map(t => `<option ${t === state.town ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
      <label class="ctl"><span>Period</span><select id="fPeriod">${[['all', 'All time'], ['month', 'This month'], ['3m', 'Last 3 months'], ['6m', 'Last 6 months']].map(([v, l]) => `<option value="${v}" ${v === state.period ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      ${extra}</div>`;
  }

  function latestHeadcount() {
    const rows = scoped('headcount').filter(r => r.status !== 'Pending review');
    if (!rows.length) return { month: '', local: 0, women: 0, youth: 0, nonLocal: 0 };
    const byProjMonth = {};
    rows.forEach(r => { const k = r.projectId; if (!byProjMonth[k] || r.month > byProjMonth[k]) byProjMonth[k] = r.month; });
    const latest = rows.filter(r => r.month === byProjMonth[r.projectId]);
    const sum = f => latest.reduce((a, r) => a + (Number(r[f]) || 0), 0);
    return { month: Object.values(byProjMonth).sort().pop(), local: sum('local'), women: sum('women'), youth: sum('youth'), nonLocal: sum('nonLocal') };
  }

  function openItems() {
    const out = [];
    ['grievance', 'request', 'engagement', 'employment', 'procurement'].forEach(reg => {
      scoped(reg).filter(r => !isClosed(r)).forEach(r => {
        const m = reg === 'grievance' ? grvMetrics(r) : {};
        const x = sla(reg, r);
        out.push({ reg, r, date: recDate(reg, r), overdue: !!(x && x.state === 'overdue'), soon: !!(x && x.state === 'due-soon') });
      });
    });
    return out.sort((a, b) => (b.overdue - a.overdue) || (b.soon - a.soon) || ((b.reg === 'grievance') - (a.reg === 'grievance')) || a.date.localeCompare(b.date));
  }

  function dashboard() {
    const scope = scopeProjects();
    const eng = scoped('engagement', { period: true });
    const grvAll = scoped('grievance');
    const grvOpen = grvAll.filter(r => !isClosed(r) && r.status !== 'Pending review');
    const grvOver = grvOpen.filter(r => grvMetrics(r).overdue);
    const resolved = grvAll.filter(r => r.dateResolved && r.dateReported);
    const avgRes = resolved.length ? Math.round(resolved.reduce((a, r) => a + daysBetween(r.dateReported, r.dateResolved), 0) / resolved.length) : 0;
    const proc = scoped('procurement', { period: true }).reduce((a, r) => a + (Number(r.value) || 0), 0);
    const hc = latestHeadcount();
    const smme = scoped('smme');
    const reqOpen = scoped('request').filter(r => !isClosed(r) && r.status !== 'Pending review').length;
    const pend = REGISTER_ORDER.reduce((n, reg) => n + scoped(reg, { town: false }).filter(r => r.status === 'Pending review').length, 0);
    const items = openItems();
    const nOver = items.filter(i => i.overdue).length, nSoon = items.filter(i => i.soon).length;
    const rets = state.role === 'client' ? [] : returnStatus(); const lateRets = rets.filter(x => x.late), soonRets = rets.filter(x => x.soon);
    const title = state.projectId === 'all' ? (state.role === 'client' ? client('c1').name + ' – all projects' : 'All clients and projects') : scope[0].name + ' · ' + client(scope[0].clientId).name;

    const kpi = (label, value, sub = '', cls = '', link = '') => `<a class="kpi ${cls}" ${link ? `href="${link}"` : ''}><div class="kpi-label">${label}</div><div class="kpi-value">${value}</div><div class="kpi-sub">${sub}</div></a>`;

    let compare = '';
    if (scope.length > 1) {
      compare = `<section class="card"><h3>Projects at a glance</h3><div class="table-wrap"><table class="tbl"><thead><tr><th>Project</th><th>Client</th><th class="num">Engagements</th><th class="num">Open grievances</th><th class="num">Overdue</th><th class="num">Local procurement</th><th class="num">SMMEs</th></tr></thead><tbody>${
        scope.map(p => { const g = db.records.grievance.filter(r => r.projectId === p.id && !isClosed(r) && r.status !== 'Pending review');
          return `<tr class="clickable" data-proj="${p.id}"><td><b>${esc(p.name)}</b></td><td>${esc(client(p.clientId).short)}</td><td class="num">${db.records.engagement.filter(r => r.projectId === p.id).length}</td><td class="num">${g.length}</td><td class="num ${g.filter(r => grvMetrics(r).overdue).length ? 'bad' : ''}">${g.filter(r => grvMetrics(r).overdue).length}</td><td class="num">${money(db.records.procurement.filter(r => r.projectId === p.id).reduce((a, r) => a + (+r.value || 0), 0))}</td><td class="num">${db.records.smme.filter(r => r.projectId === p.id).length}</td></tr>`; }).join('')
      }</tbody></table></div></section>`;
    }

    return `
      <div class="page-head"><div><h1>Dashboard</h1><div class="muted">${esc(title)}</div></div>${filterBar()}</div>
      ${pend && state.role === 'admin' ? `<a class="alert" href="#/review">📥 ${pend} new submission${pend > 1 ? 's' : ''} from stakeholders waiting for your review</a>` : ''}
      <div class="kpis">
        ${kpi('Engagements', eng.length, state.period === 'all' ? 'all time' : 'in period', '', '#/registers/engagement')}
        ${kpi('Open grievances', grvOpen.length, grvOver.length ? `<span class="bad">${grvOver.length} overdue</span>` : 'none overdue', grvOver.length ? 'warn' : '', '#/registers/grievance')}
        ${kpi('Avg days to resolve', avgRes || '–', resolved.length + ' grievances resolved', '', '#/registers/grievance')}
        ${kpi('Local procurement', money(proc), state.period === 'all' ? 'all time' : 'in period', '', '#/registers/procurement')}
        ${kpi('Local workers', hc.local, hc.month ? `${fmtDate(hc.month)} · ${hc.women ? Math.round(hc.women / hc.local * 100) + '% women · ' + Math.round(hc.youth / hc.local * 100) + '% youth' : 'women / youth not reported'}` : 'no returns yet', '', '#/registers/headcount')}
        ${kpi('Registered SMMEs', smme.filter(s => s.status === 'Verified').length, smme.filter(s => s.status === 'Pending review').length + ' awaiting verification', '', '#/registers/smme')}
        ${kpi('Open CSI requests', reqOpen, 'funding, donations, sponsorship', '', '#/registers/request')}
        ${kpi('Open items', items.length, `<span class="bad">${nOver} overdue</span> · <span class="amber-t">${nSoon} due soon</span>`, nOver ? 'warn' : nSoon ? 'amber' : '', '#open')}
        ${state.role !== 'client' ? kpi('Contractor returns', lateRets.length ? lateRets.length + ' late' : 'All in', lateRets.length ? 'last 3 months · ' + soonRets.length + ' due soon' : soonRets.length + ' due soon', lateRets.length ? 'warn' : '', '#returns') : ''}
      </div>
      ${compare}
      <div class="grid2">
        <section class="card"><h3>SEP compliance: % of planned engagements held</h3><div class="muted small">Planned = frequency in the SEP × months in period (community meetings × towns). Green ≥ 90%, amber ≥ 50%, red below.</div><div class="chart tall"><canvas id="chSep"></canvas></div><div class="small muted mt" id="sepAdhoc"></div></section>
        <section class="card"><h3>Activity by month</h3><div class="chart"><canvas id="chMonthly"></canvas></div>
          <h3 class="mt">Grievances by category</h3><div class="chart small"><canvas id="chGrv"></canvas></div></section>
        <section class="card"><h3>Local employment (contractor returns)</h3><div class="chart"><canvas id="chHead"></canvas></div></section>
        <section class="card"><h3>Local procurement by month</h3><div class="chart"><canvas id="chProc"></canvas></div></section>
      </div>
      <section class="card" id="open"><h3>Open items <span class="muted">(${items.length})</span></h3>
        ${items.length ? `<div class="table-wrap"><table class="tbl"><thead><tr><th>Register</th><th>Reference</th>${scope.length > 1 ? '<th>Project</th>' : ''}<th>Date</th><th>Town</th><th>What it is</th><th>Status</th></tr></thead><tbody>${
          items.slice(0, 25).map(({ reg, r }) => `<tr class="clickable" data-open="${reg}:${r.id}"><td>${REGISTERS[reg].icon} ${REGISTERS[reg].short}</td><td class="mono">${esc(r.ref)}</td>${scope.length > 1 ? `<td>${esc(project(r.projectId).name)}</td>` : ''}<td>${fmtDate(recDate(reg, r))}</td><td>${esc(r.town || '')}</td><td class="clip"><div class="cl">${esc(summaryText(reg, r))}</div></td><td><span class="pill ${statusClass(r.status)}">${esc(r.status)}</span>${slaPill(reg, r)}</td></tr>`).join('')
        }</tbody></table></div>${items.length > 25 ? `<div class="muted small mt">Showing 25 of ${items.length}. Open a register to see all.</div>` : ''}` : '<div class="empty">No open items 🎉</div>'}
      </section>
      ${state.role !== 'client' && (lateRets.length || soonRets.length) ? `<section class="card" id="returns"><h3>Contractor monthly returns – late or due soon</h3><div class="table-wrap"><table class="tbl"><thead><tr><th>Project</th><th>Contractor</th><th>Month</th><th>Due</th><th>Status</th></tr></thead><tbody>${
        [...lateRets, ...soonRets].map(x => `<tr><td>${esc(x.p.name)}</td><td>${esc(x.c)}</td><td>${fmtDate(x.mon)}</td><td>${fmtDate(x.due)}</td><td><span class="pill ${x.late ? 'st-escalated' : 'st-due-soon'}">${esc(x.st)}</span></td></tr>`).join('')}</tbody></table></div></section>` : ''}`;
  }

  function summaryText(reg, r) {
    return { engagement: r.sep + ' – ' + (r.outcomes || ''), grievance: r.category + ': ' + r.nature, request: r.requester + ': ' + r.description,
      employment: r.issue, procurement: r.smme + ' – ' + r.goods + (r.value === '' || r.value == null ? ' (value not reported)' : ' (' + money(r.value) + ')'), headcount: r.contractor + ': ' + r.local + ' local', smme: r.businessName + ' – ' + r.sector }[reg] || '';
  }

  function monthsList() {
    const all = scopeProjects().map(p => p.start).sort();
    const start = all[0] ? all[0].slice(0, 7) : today().slice(0, 7);
    const out = []; let d = new Date(start + '-01');
    const end = today().slice(0, 7);
    let ps = periodStart().slice(0, 7);
    while (d.toISOString().slice(0, 7) <= end) { const m = d.toISOString().slice(0, 7); if (m >= ps) out.push(m); d.setMonth(d.getMonth() + 1); }
    return out;
  }

  function drawCharts() {
    bindFilters();
    $$('[data-proj]').forEach(tr => tr.onclick = () => { state.projectId = tr.dataset.proj; localStorage.setItem('seh_project', state.projectId); route(); });
    $$('[data-open]').forEach(tr => tr.onclick = () => { const [reg, id] = tr.dataset.open.split(':'); openRecord(reg, id); });
    if (typeof Chart === 'undefined') { $$('.chart').forEach(c => c.innerHTML = '<div class="empty small">Charts need an internet connection the first time.</div>'); return; }
    Chart.defaults.font.family = getComputedStyle(document.body).fontFamily; Chart.defaults.color = '#475569';
    const C = ['#0f766e', '#f59e0b', '#6366f1', '#e11d48', '#0ea5e9', '#84cc16', '#a855f7'];
    const months = monthsList();
    const nMonths = Math.max(1, months.length);
    // SEP actual vs planned
    const scope = scopeProjects();
    const sepList = scope[0].sep;
    const eng = scoped('engagement', { period: true });
    const actual = sepList.map(s => eng.filter(r => (r.sep || '').startsWith(s.code + ' ')).length);
    const planned = sepList.map(s => {
      if (!s.perMonth) return null;
      return Math.round(scope.reduce((a, p) => {
        const pm = months.filter(m => m >= p.start.slice(0, 7)).length;
        const towns = state.town === 'all' ? p.towns.length : 1;
        return a + s.perMonth * pm * (s.code === 'CPI' ? towns : 1);
      }, 0));
    });
    const label = s => { const t = s.code + ' · ' + s.name.split(/[\/(]/)[0].trim(); return t.length > 34 ? t.slice(0, 33) + '…' : t; };
    const planIdx = sepList.map((s, i) => i).filter(i => planned[i]);
    const pct = planIdx.map(i => Math.round(actual[i] / planned[i] * 100));
    state.charts.push(new Chart($('#chSep'), { type: 'bar', data: { labels: planIdx.map(i => label(sepList[i])),
      datasets: [{ label: '% of planned', data: pct.map(v => Math.min(v, 150)), backgroundColor: pct.map(v => v >= 90 ? '#15803d' : v >= 50 ? '#f59e0b' : '#e11d48'), borderRadius: 4 }] },
      options: { indexAxis: 'y', maintainAspectRatio: false, plugins: { legend: { display: false },
        tooltip: { callbacks: { label: c => { const i = planIdx[c.dataIndex]; return `${actual[i]} held of ${planned[i]} planned (${pct[c.dataIndex]}%) · ${sepList[i].freq}`; } } } },
        scales: { x: { min: 0, max: 150, ticks: { callback: v => v + '%' }, grid: { color: c => c.tick.value === 100 ? '#0f172a' : '#eef2f7' } }, y: { grid: { display: false }, ticks: { autoSkip: false, font: { size: 11 } } } } } }));
    const adhoc = sepList.map((s, i) => [s, actual[i]]).filter(([s, n]) => !s.perMonth && n);
    const ah = $('#sepAdhoc'); if (ah) ah.innerHTML = adhoc.length ? '<b>Held as required:</b> ' + adhoc.map(([s, n]) => `${s.code} ${n}`).join(' · ') : '';
    // Monthly activity
    const ml = months.map(m => fmtDate(m));
    const cnt = (reg) => months.map(m => scoped(reg).filter(r => recDate(reg, r).slice(0, 7) === m).length);
    state.charts.push(new Chart($('#chMonthly'), { type: 'bar', data: { labels: ml, datasets: [
      { label: 'Engagements', data: cnt('engagement'), backgroundColor: C[0] }, { label: 'Grievances', data: cnt('grievance'), backgroundColor: C[3] },
      { label: 'Requests', data: cnt('request'), backgroundColor: C[1] }, { label: 'Employment issues', data: cnt('employment'), backgroundColor: C[2] }] },
      options: { maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } }, scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, beginAtZero: true, grid: { color: '#eef2f7' } } } } }));
    // Grievances by category
    const g = scoped('grievance', { period: true }); const cats = GRIEVANCE_CATEGORIES.filter(c => g.some(r => r.category === c));
    state.charts.push(new Chart($('#chGrv'), { type: 'doughnut', data: { labels: cats, datasets: [{ data: cats.map(c => g.filter(r => r.category === c).length), backgroundColor: C }] },
      options: { maintainAspectRatio: false, plugins: { legend: { position: 'right', labels: { boxWidth: 12, font: { size: 11 } } } } } }));
    // Headcount
    const hc = scoped('headcount').filter(r => r.status !== 'Pending review');
    const sumM = f => months.map(m => { const rs = hc.filter(r => r.month === m); return rs.length ? rs.reduce((a, r) => a + (+r[f] || 0), 0) : null; });
    state.charts.push(new Chart($('#chHead'), { type: 'line', data: { labels: ml, datasets: [
      { label: 'Local workers', data: sumM('local'), borderColor: C[0], backgroundColor: 'rgba(15,118,110,.12)', fill: true, tension: .3 },
      { label: 'Women', data: sumM('women'), borderColor: C[6], tension: .3 }, { label: 'Youth', data: sumM('youth'), borderColor: C[1], tension: .3 },
      { label: 'Non-local', data: sumM('nonLocal'), borderColor: '#94a3b8', borderDash: [4, 4], tension: .3 }] },
      options: { maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } }, scales: { y: { beginAtZero: true, grid: { color: '#eef2f7' } }, x: { grid: { display: false } } } } }));
    // Procurement
    const pr = scoped('procurement');
    state.charts.push(new Chart($('#chProc'), { type: 'bar', data: { labels: ml, datasets: [{ label: 'Local procurement (R)', data: months.map(m => pr.filter(r => r.month === m).reduce((a, r) => a + (+r.value || 0), 0)), backgroundColor: C[4], borderRadius: 4 }] },
      options: { maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => money(c.raw) } } }, scales: { y: { beginAtZero: true, ticks: { callback: v => 'R' + (v >= 1e6 ? (v / 1e6) + 'm' : (v / 1e3) + 'k') }, grid: { color: '#eef2f7' } }, x: { grid: { display: false } } } } }));
  }

  function bindFilters() {
    const t = $('#fTown'); if (t) t.onchange = e => { state.town = e.target.value; route(); };
    const p = $('#fPeriod'); if (p) p.onchange = e => { state.period = e.target.value; route(); };
  }

  // ---------- Registers ----------
  function regColumns(reg) {
    const scope = scopeProjects();
    const cols = [{ key: 'ref', label: 'Reference', mono: true }];
    if (scope.length > 1) cols.push({ key: '_project', label: 'Project' });
    REGISTERS[reg].fields.filter(f => f.table).forEach(f => cols.push(f));
    if (reg === 'grievance') { cols.push({ key: '_ack', label: 'Days to acknowledge', num: true }); cols.push({ key: '_open', label: 'Days open', num: true }); }
    cols.push({ key: 'status', label: 'Status' }); cols.push({ key: 'source', label: 'Captured by' });
    return cols;
  }
  function cellValue(reg, r, c, forExport) {
    const redact = state.role === 'client' && c.sensitive;
    if (redact) return forExport ? '[restricted]' : '<span class="muted">restricted</span>';
    if (c.key === '_project') return project(r.projectId).name;
    if (c.key === '_ack') { const m = grvMetrics(r); return m.ackDays == null ? '' : m.ackDays; }
    if (c.key === '_open') { const m = grvMetrics(r); return m.openDays == null ? '' : m.openDays; }
    let v = r[c.key];
    if (v == null) return '';
    if (forExport) return c.type === 'number' ? Number(v) : v;
    if (c.type === 'date' || c.type === 'month') return fmtDate(v);
    if (c.key === 'value' || c.key === 'amount' || c.key === 'localSpend') return v === '' ? '<span class="muted">not reported</span>' : money(v);
    return esc(v);
  }

  function filteredRegister(reg) {
    let rows = scoped(reg);
    if (state.statusFilter === 'open') rows = rows.filter(r => !isClosed(r));
    else if (state.statusFilter !== 'all') rows = rows.filter(r => r.status === state.statusFilter);
    if (state.search) { const q = state.search.toLowerCase(); rows = rows.filter(r => JSON.stringify(r).toLowerCase().includes(q)); }
    return rows.sort((a, b) => recDate(reg, b).localeCompare(recDate(reg, a)));
  }

  function registers(reg) {
    const vr = visibleRegs();
    if (!REGISTERS[reg] || !vr.includes(reg)) reg = vr[0];
    const def = REGISTERS[reg];
    const tabs = vr.map(k => `<a href="#/registers/${k}" class="tab ${k === reg ? 'active' : ''}">${REGISTERS[k].icon} ${REGISTERS[k].short} <span class="count">${scoped(k).length}</span></a>`).join('');
    const rows = filteredRegister(reg);
    const cols = regColumns(reg);
    const stOpts = ['all', 'open', ...statusesFor(reg)].map(s => `<option value="${s}" ${s === state.statusFilter ? 'selected' : ''}>${s === 'all' ? 'All statuses' : s === 'open' ? 'Open items only' : s}</option>`).join('');
    const canAdd = submitRegs().includes(reg);
    return `
      <div class="page-head"><div><h1>Registers</h1><div class="muted">${esc(def.blurb)}</div></div>
        <div class="actions">
          ${canAdd ? `<a class="btn primary" href="#/capture/${reg}">+ New ${esc(def.short.replace(/s$/, '').toLowerCase())}</a>` : ''}
          <div class="dropdown"><button class="btn" id="dlBtn">⬇ Download</button>
            <div class="menu" id="dlMenu">
              <button data-dl="xlsx">This register – Excel</button>
              <button data-dl="csv">This register – CSV</button>
              <button data-dl="pdf">This register – PDF / print</button>
              <button data-dl="all">All registers – Excel workbook</button>
            </div></div>
        </div></div>
      <div class="tabs">${tabs}</div>
      <div class="filters">
        <input type="search" id="fSearch" placeholder="Search ${esc(def.short.toLowerCase())}…" value="${esc(state.search)}">
        <label class="ctl"><span>Status</span><select id="fStatus">${stOpts}</select></label>
        <label class="ctl"><span>Town</span><select id="fTown"><option value="all">All towns</option>${townsInScope().map(t => `<option ${t === state.town ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
        <span class="muted small">${rows.length} record${rows.length === 1 ? '' : 's'}${state.role === 'client' ? ' · personal details restricted' : ''}</span>
      </div>
      <section class="card flush"><div class="table-wrap"><table class="tbl reg"><thead><tr>${cols.map(c => `<th class="${c.num || c.type === 'number' ? 'num' : ''}">${esc(c.label)}</th>`).join('')}</tr></thead><tbody>
        ${rows.map(r => { const m = reg === 'grievance' ? grvMetrics(r) : {};
          return `<tr class="clickable" data-open="${reg}:${r.id}">${cols.map(c => {
            if (c.key === 'status') return `<td><span class="pill ${statusClass(r.status)}">${esc(r.status)}</span>${slaPill(reg, r)}</td>`;
            const cls = [c.mono ? 'mono' : '', c.num || c.type === 'number' ? 'num' : '', c.type === 'textarea' ? 'clip' : '', (c.key === '_ack' && m.ackLate) || (c.key === '_open' && m.overdue) ? 'bad' : ''].join(' ');
            return `<td class="${cls}">${c.type === 'textarea' ? `<div class="cl">${cellValue(reg, r, c)}</div>` : cellValue(reg, r, c)}</td>`; }).join('')}</tr>`; }).join('') || `<tr><td colspan="${cols.length}" class="empty">No records match.</td></tr>`}
      </tbody></table></div></section>`;
  }

  function bindRegisters() {
    const want = (location.hash.split('/')[2]) || ''; const reg = visibleRegs().includes(want) ? want : visibleRegs()[0];
    bindFilters();
    const s = $('#fSearch'); let tm;
    s.oninput = e => { clearTimeout(tm); tm = setTimeout(() => { state.search = e.target.value; route(); const n = $('#fSearch'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 300); };
    $('#fStatus').onchange = e => { state.statusFilter = e.target.value; route(); };
    $$('[data-open]').forEach(tr => tr.onclick = () => { const [rg, id] = tr.dataset.open.split(':'); openRecord(rg, id); });
    $('#dlBtn').onclick = e => { e.stopPropagation(); $('#dlMenu').classList.toggle('open'); };
    $$('[data-dl]').forEach(b => b.onclick = () => { $('#dlMenu').classList.remove('open'); download(reg, b.dataset.dl); });
  }

  // ---------- Downloads ----------
  function exportRows(reg) {
    const cols = regColumns(reg);
    const rows = reg === state._exportAllReg ? scoped(reg) : filteredRegister(reg);
    return rows.map(r => { const o = {}; cols.forEach(c => { o[c.label] = cellValue(reg, r, c, true); }); return o; });
  }
  function fileStem() {
    const sc = scopeProjects(); const base = state.projectId === 'all' ? 'All-projects' : sc[0].name.replace(/\s+/g, '-');
    return base + '_' + today();
  }
  function download(reg, kind) {
    const def = REGISTERS[reg];
    if (kind === 'pdf') return printRegister(reg);
    if (typeof XLSX === 'undefined' && kind !== 'csv') { toast('Excel export needs an internet connection the first time. Try CSV.', 'warn'); return; }
    if (kind === 'csv') {
      const rows = exportRows(reg); if (!rows.length) return toast('Nothing to download', 'warn');
      const head = Object.keys(rows[0]);
      const csv = [head, ...rows.map(r => head.map(h => r[h]))].map(line => line.map(v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"').join(',')).join('\r\n');
      return saveBlob(new Blob(['﻿' + csv], { type: 'text/csv' }), `${def.short}_${fileStem()}.csv`);
    }
    const wb = XLSX.utils.book_new();
    const addSheet = (rg, rows) => { const ws = XLSX.utils.json_to_sheet(rows.length ? rows : [{ Note: 'No records' }]);
      ws['!cols'] = Object.keys(rows[0] || { Note: 1 }).map(k => ({ wch: Math.min(60, Math.max(10, k.length + 2, ...rows.slice(0, 50).map(r => String(r[k] || '').length * 0.8))) }));
      XLSX.utils.book_append_sheet(wb, ws, REGISTERS[rg].short.slice(0, 31)); };
    if (kind === 'all') {
      const sc = scopeProjects();
      const summary = [{ Item: 'Hub', Value: 'Stakeholder Engagement Hub (prototype)' }, { Item: 'Scope', Value: sc.map(p => p.name + ' (' + client(p.clientId).short + ')').join('; ') },
        { Item: 'Town filter', Value: state.town === 'all' ? 'All towns' : state.town }, { Item: 'Exported', Value: new Date().toLocaleString('en-ZA') }, { Item: 'Exported by', Value: userLabel(me()) }, { Item: '', Value: '' }];
      visibleRegs().forEach(rg => { const rows = scoped(rg); summary.push({ Item: REGISTERS[rg].label, Value: `${rows.length} records, ${rows.filter(r => !isClosed(r)).length} open` }); });
      const ws = XLSX.utils.json_to_sheet(summary); ws['!cols'] = [{ wch: 30 }, { wch: 70 }]; XLSX.utils.book_append_sheet(wb, ws, 'Summary');
      visibleRegs().forEach(rg => { state._exportAllReg = rg; addSheet(rg, exportRows(rg)); }); state._exportAllReg = null;
      XLSX.writeFile(wb, `Stakeholder-Registers_${fileStem()}.xlsx`);
    } else { addSheet(reg, exportRows(reg)); XLSX.writeFile(wb, `${def.short}_${fileStem()}.xlsx`); }
    toast('Download started');
  }
  function saveBlob(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
  function printRegister(reg) {
    const rows = exportRows(reg); const def = REGISTERS[reg]; const sc = scopeProjects();
    const head = rows.length ? Object.keys(rows[0]) : [];
    const brand = state.projectId === 'all' ? 'All projects' : `${sc[0].name} · ${client(sc[0].clientId).name}`;
    const html = `<div class="print-head"><h2>${esc(def.label)} register</h2><div>${esc(brand)} · ${state.town === 'all' ? 'All towns' : esc(state.town)} · printed ${new Date().toLocaleDateString('en-ZA')}</div></div>
      <table><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${head.map(h => `<td>${esc(r[h])}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    let p = $('#printArea'); if (!p) { p = document.createElement('div'); p.id = 'printArea'; document.body.appendChild(p); }
    p.innerHTML = html; window.print();
  }

  // ---------- Record modal ----------
  function openRecord(reg, id) {
    const r = db.records[reg].find(x => x.id === id); if (!r) return;
    const def = REGISTERS[reg]; const p = project(r.projectId);
    const ro = state.role === 'client' || (state.role === 'contractor' && r.status !== 'Pending review');
    const m = reg === 'grievance' ? grvMetrics(r) : null;
    const fields = !ro ? renderFields(def, p, f => f.type === 'photo' ? r[f.key] : r[f.key], 'm_', !!(r.progress || r.risks || r.riskLevel)) +
      def.fields.filter(f => f.type === 'photo' && r[f.key]).map(f => `<div class="kv"><div class="k">${esc(f.label)} (saved)</div><div class="v"><img class="evidence" src="${r[f.key]}" alt="evidence"></div></div>`).join('') :
      def.fields.filter(f => !(f.section && state.role === 'contractor')).map(f => {
      if (ro && f.sensitive) return `<div class="kv"><div class="k">${esc(f.label)}</div><div class="v muted">restricted</div></div>`;
      if (f.type === 'photo') return r[f.key] ? `<div class="kv"><div class="k">${esc(f.label)}</div><div class="v"><img class="evidence" src="${r[f.key]}" alt="evidence"></div></div>` : '';
      if (ro) return `<div class="kv"><div class="k">${esc(f.label)}</div><div class="v">${cellValue(reg, r, f) || '<span class="muted">–</span>'}</div></div>`;
      return fieldInput(f, p, r[f.key], 'm_');
    }).join('');
    const modal = document.createElement('div'); modal.className = 'modal-bg';
    modal.innerHTML = `<div class="modal" role="dialog" aria-modal="true">
      <div class="modal-head"><div><div class="muted small">${def.icon} ${esc(def.label)} · ${esc(p.name)}</div><h2 class="mono">${esc(r.ref)}</h2></div><button class="x" aria-label="Close">✕</button></div>
      <div class="modal-body">
        <div class="meta">Captured by <b>${esc(r.source)}</b> on ${fmtDate(r.createdAt)}${r.gps ? ` · 📍 <a target="_blank" rel="noopener" href="https://maps.google.com/?q=${r.gps}">location</a>` : ''}</div>
        ${m ? `<div class="sla ${m.overdue ? 'bad' : ''}">Acknowledged: ${m.ackDays == null ? '<b>not yet</b>' : m.ackDays + ' days'} (target ${p.ackDays}) · Open for ${m.openDays} days (target ${p.resolveDays})${m.overdue ? ' · <b>OVERDUE</b>' : ''}</div>` : ''}
        ${!m && sla(reg, r) ? (x => `<div class="sla ${x.state === 'overdue' ? 'bad' : ''}">Open for ${x.daysOpen} days · close-out due ${fmtDate(x.resolveDue)}${x.state !== 'ok' ? ' · <b>' + esc(x.label) + '</b>' : ''}</div>`)(sla(reg, r)) : ''}
        <form id="mForm" class="form">
          ${ro ? `<div class="kv"><div class="k">Status</div><div class="v"><span class="pill ${statusClass(r.status)}">${esc(r.status)}</span></div></div>` :
          state.role === 'contractor' ? `<div class="kv"><div class="k">Status</div><div class="v"><span class="pill ${statusClass(r.status)}">${esc(r.status)}</span></div></div><input type="hidden" name="status" value="${esc(r.status)}">` :
          `<label class="field"><span>Status</span><select name="status">${statusesFor(reg).map(s => `<option ${s === r.status ? 'selected' : ''}>${s}</option>`).join('')}</select></label>`}
          ${fields}
        </form>
      </div>
      <div class="modal-foot">${ro ? '<button class="btn x">Close</button>' : '<button class="btn x">Cancel</button><button class="btn primary" id="mSave">Save changes</button>'}</div></div>`;
    document.body.appendChild(modal);
    const close = () => modal.remove();
    $$('.x', modal).forEach(b => b.onclick = close); modal.onclick = e => { if (e.target === modal) close(); };
    bindPhotoInputs(modal);
    const sv = $('#mSave', modal);
    if (sv) sv.onclick = () => {
      const data = readForm($('#mForm', modal), def, 'm_');
      if (data._invalid) return toast('Please complete: ' + data._invalid, 'warn');
      const before = r.lastUpdated;
      Object.assign(r, data.values); r.status = $('[name=status]', modal).value;
      if (!data.values.lastUpdated || data.values.lastUpdated === before) r.lastUpdated = today(); // saving = updated today
      if (reg === 'grievance' && r.status === 'Closed' && !r.dateResolved) r.dateResolved = today();
      if (reg === 'grievance' && r.status !== 'Pending review' && !r.dateAck) r.dateAck = today();
      if (reg === 'request' && r.status === 'Closed' && !r.dateClosed) r.dateClosed = today();
      save(); close(); toast('Saved ' + r.ref); route();
    };
  }

  // ---------- Forms ----------
  // Normal fields, then the optional "Client report" fields folded into a section (hidden from contractors)
  function renderFields(def, p, valueOf, prefix = '', open = false) {
    const main = def.fields.filter(f => !f.section), extra = def.fields.filter(f => f.section);
    let html = main.map(f => fieldInput(f, p, valueOf ? valueOf(f) : null, prefix)).join('');
    if (extra.length && ['admin', 'clo'].includes(state.role))
      html += `<details class="wide form-sec" ${open ? 'open' : ''}><summary>📄 Client report wording (optional) – used in the weekly client report</summary><div class="form">${extra.map(f => fieldInput(f, p, valueOf ? valueOf(f) : null, prefix)).join('')}</div></details>`;
    return html;
  }
  function fieldInput(f, p, value, prefix = '', publicMode = false) {
    const name = prefix + f.key; const req = f.required ? 'required' : '';
    const label = (publicMode && f.publicLabel) || f.label;
    const lab = `<span>${esc(label)}${f.required ? ' <b class="req">*</b>' : ''}</span>${f.hint ? `<small>${esc(f.hint)}</small>` : ''}`;
    const v = value == null ? (f.auto === 'today' ? today() : '') : value;
    if (f.type === 'select') {
      const opts = typeof f.options === 'function' ? f.options(p, db) : f.options;
      return `<label class="field">${lab}<select name="${name}" ${req}><option value="">Choose…</option>${opts.map(o => `<option ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></label>`;
    }
    if (f.type === 'textarea') return `<label class="field wide">${lab}<textarea name="${name}" rows="3" ${req}>${esc(v)}</textarea></label>`;
    if (f.type === 'yesno') return `<div class="field"><span>${esc(label)}</span><div class="seg">${['Yes', 'No'].map(o => `<label><input type="radio" name="${name}" value="${o}" ${o === v ? 'checked' : ''}><span>${o}</span></label>`).join('')}</div></div>`;
    if (f.type === 'photo') return `<div class="field wide photo-field"><span>${esc(label)}</span><label class="photo-btn">📷 Take or choose photo<input type="file" accept="image/*" capture="environment" data-photo="${name}" hidden></label><input type="hidden" name="${name}" value="${esc(v)}"><img class="evidence ${v ? '' : 'hidden'}" data-preview="${name}" src="${esc(v)}" alt=""></div>`;
    const type = { date: 'date', month: 'month', number: 'number' }[f.type] || (f.key === 'phone' ? 'tel' : 'text');
    return `<label class="field">${lab}<input type="${type}" name="${name}" value="${esc(v)}" ${type === 'number' ? 'min="0" inputmode="numeric"' : ''} ${req}></label>`;
  }
  function readForm(form, def, prefix = '', publicMode = false) {
    const values = {}; const missing = [];
    def.fields.forEach(f => {
      if (publicMode && !f.public) return;
      const els = $$(`[name="${prefix + f.key}"]`, form); if (!els.length) return;
      let v = f.type === 'yesno' ? (els.find(e => e.checked) || {}).value || '' : els[0].value.trim();
      if (f.type === 'number' && v !== '') v = Number(v);
      if (f.required && (v === '' || v == null)) missing.push(f.label);
      values[f.key] = v;
    });
    return { values, _invalid: missing.join(', ') };
  }
  function bindPhotoInputs(root) {
    $$('[data-photo]', root).forEach(inp => inp.onchange = () => {
      const file = inp.files[0]; if (!file) return;
      const img = new Image(); const url = URL.createObjectURL(file);
      img.onload = () => { const max = 640; const s = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas'); c.width = img.width * s; c.height = img.height * s; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        const data = c.toDataURL('image/jpeg', 0.6); const name = inp.dataset.photo;
        $(`[name="${name}"]`, root).value = data; const pv = $(`[data-preview="${name}"]`, root); pv.src = data; pv.classList.remove('hidden'); URL.revokeObjectURL(url); };
      img.src = url;
    });
  }
  function newRef(p, reg, townName) {
    const t = p.towns.find(x => x.name === townName) || p.towns[0];
    db.counters = db.counters || {};
    const k = p.id + reg;
    const existing = db.records[reg].filter(r => r.projectId === p.id).length;
    db.counters[k] = Math.max(db.counters[k] || 0, existing) + 1;
    return `${p.code}-${REGISTERS[reg].code}-${t.code}-${String(db.counters[k]).padStart(3, '0')}`;
  }

  // ---------- Capture ----------
  function capture(reg) {
    if (!reg || !REGISTERS[reg]) {
      const regs = submitRegs();
      const u = me();
      const myReturns = u.role === 'contractor' ? returnStatus() : [];
      const tiles = regs
        .map(k => `<a class="tile" href="#/capture/${k}"><div class="tile-ic">${REGISTERS[k].icon}</div><div><b>${k === 'smme' ? 'Register an SMME' : k === 'headcount' ? 'Contractor monthly return' : 'Log ' + REGISTERS[k].short.replace(/s$/, '').toLowerCase()}</b><div class="muted small">${esc(REGISTERS[k].blurb)}</div></div></a>`).join('');
      return `<div class="page-head"><div><h1>${u.role === 'contractor' ? esc(u.contractor) : 'Capture'}</h1><div class="muted">${u.role === 'contractor' ? 'Your forms for ' + visibleProjects().map(p => esc(p.name)).join(' and ') + '. Submissions go to the SEM for review.' : 'Quick forms for the field. They work offline and save on this phone.'}</div></div></div>
        ${myReturns.length ? `<section class="card"><h3>My monthly returns</h3><div class="table-wrap"><table class="tbl"><thead><tr><th>Project</th><th>Month</th><th>Due</th><th>Status</th><th></th></tr></thead><tbody>${myReturns.map(x => `<tr><td>${esc(x.p.name)}</td><td>${fmtDate(x.mon)}</td><td>${fmtDate(x.due)}</td><td><span class="pill ${x.rec ? statusClass(x.rec.status) : x.late ? 'st-escalated' : x.soon ? 'st-due-soon' : 'st-open'}">${esc(x.st)}</span></td><td>${x.rec ? '' : `<a class="btn sm primary" href="#/capture/headcount?p=${x.p.id}&m=${x.mon}">Submit now</a>`}</td></tr>`).join('')}</tbody></table></div></section>` : ''}
        <div class="tiles">${tiles || '<div class="empty">No forms are assigned to you yet.</div>'}</div>
        ${u.role === 'contractor' ? '' : `<section class="card"><h3>Stakeholder self-service links</h3><div class="muted small">Share these links or QR codes so micro-entrepreneurs and community members can submit from their own phones.</div>
        <div class="links">${visibleProjects().map(p => `<div class="linkrow"><b>${esc(p.name)}</b><a href="#/s/${p.code}">Open stakeholder form →</a></div>`).join('')}</div></section>`}`;
    }
    const def = REGISTERS[reg]; const vis = visibleProjects().filter(x => canSubmit(reg, x));
    const qp = new URLSearchParams((location.hash.split('?')[1]) || '');
    const sel = qp.get('p') && vis.some(x => x.id === qp.get('p')) ? qp.get('p') : vis.some(x => x.id === state.projectId) ? state.projectId : vis[0].id; const p = project(sel);
    return `<div class="page-head"><div><a href="#/capture" class="back">← Capture</a><h1>${def.icon} ${esc(def.label)}</h1><div class="muted">${esc(def.blurb)}</div></div></div>
      <section class="card form-card">
        <form id="capForm" class="form" novalidate>
          <label class="field"><span>Project <b class="req">*</b></span><select id="capProj">${vis.map(x => `<option value="${x.id}" ${x.id === sel ? 'selected' : ''}>${esc(x.name)} · ${esc(client(x.clientId).short)}</option>`).join('')}</select></label>
          <div id="capFields" class="form">${renderFields(def, p)}</div>
          <div class="field wide"><span>Location</span><button type="button" class="btn" id="gpsBtn">📍 Add my GPS location</button><input type="hidden" name="gps"><small id="gpsTxt"></small></div>
          <div class="form-actions wide"><a class="btn" href="#/capture">Cancel</a><button class="btn primary big" type="submit">Save record</button></div>
        </form>
      </section>`;
  }
  function bindCapture(reg) {
    if (!reg || !REGISTERS[reg]) return;
    const def = REGISTERS[reg]; const form = $('#capForm');
    const lock = () => { const u = me(); const qp = new URLSearchParams((location.hash.split('?')[1]) || '');
      if (u.role === 'contractor') { const c = $('[name=contractor]', form); if (c) { c.value = u.contractor; c.disabled = true; } }
      if (qp.get('m')) { const m = $('[name=month]', form); if (m) m.value = qp.get('m'); } };
    bindPhotoInputs(form); lock();
    $('#capProj').onchange = e => { const p = project(e.target.value); $('#capFields').innerHTML = renderFields(def, p); bindPhotoInputs(form); lock(); };
    $('#gpsBtn').onclick = () => {
      if (!navigator.geolocation) return toast('GPS not available on this device', 'warn');
      $('#gpsTxt').textContent = 'Getting location…';
      navigator.geolocation.getCurrentPosition(pos => { const v = pos.coords.latitude.toFixed(5) + ',' + pos.coords.longitude.toFixed(5); $('[name=gps]', form).value = v; $('#gpsTxt').textContent = '📍 ' + v; },
        () => { $('#gpsTxt').textContent = 'Could not get location (permission denied or no signal).'; }, { timeout: 10000 });
    };
    form.onsubmit = e => {
      e.preventDefault();
      const data = readForm(form, def); if (data._invalid) return toast('Please complete: ' + data._invalid, 'warn');
      const p = project($('#capProj').value);
      const u = me();
      const rec = { id: 'r' + Date.now() + rand(1000), projectId: p.id, ref: newRef(p, reg, data.values.town), source: u.role === 'admin' ? 'SEM' : u.role === 'contractor' ? u.contractor : 'CLO ' + u.name,
        createdAt: today(), ...data.values, gps: $('[name=gps]', form).value,
        status: u.role === 'contractor' ? 'Pending review' : reg === 'smme' ? 'Verified' : reg === 'headcount' ? 'Closed' : (reg === 'engagement' ? 'Closed' : 'Open') };
      if (reg === 'grievance') { rec.dateAck = rec.dateAck || today(); rec.lodged = rec.lodged || 'CLO in person'; }
      db.records[reg].push(rec); save();
      showDone(rec.ref, def, () => { location.hash = '#/registers/' + reg; }, () => { route(); });
    };
  }
  function showDone(ref, def, onView, onAnother) {
    const m = document.createElement('div'); m.className = 'modal-bg';
    m.innerHTML = `<div class="modal small"><div class="modal-body center"><div class="done-ic">✅</div><h2>Saved</h2><div class="muted">${navigator.onLine ? (state.role === 'contractor' ? 'Sent to the SEM for review.' : 'Record saved.') : 'Saved on this phone. It will sync when you are back online.'}</div><div class="ref-big mono">${esc(ref)}</div></div>
      <div class="modal-foot"><button class="btn" id="dAnother">Capture another</button><button class="btn primary" id="dView">View register</button></div></div>`;
    document.body.appendChild(m);
    $('#dAnother', m).onclick = () => { m.remove(); onAnother(); }; $('#dView', m).onclick = () => { m.remove(); onView(); };
  }

  // ---------- Stakeholder portal (public, low-data) ----------
  function portal(code, reg) {
    const p = db.projects.find(x => x.code === (code || '').toUpperCase());
    const back = state.role === 'public' ? `<div class="portal-switch">Prototype: <a href="#" id="leavePortal">switch back to Lizelle's view</a></div>` : `<div class="portal-switch">Prototype preview of the public form · <a href="#/capture">back to the hub</a></div>`;
    if (!p) return `${back}<div class="portal"><h1>Link not recognised</h1><p>Please check the link or QR code.</p></div>`;
    const cl = client(p.clientId);
    const head = `<div class="portal-head"><div class="logo">SE</div><div><b>${esc(p.name)}</b><div class="small">Community & business desk · ${esc(cl.short)}</div></div></div>`;
    if (reg === 'check') return `${back}<div class="portal">${head}<a href="#/s/${p.code}" class="back">← Back</a><h1>Check my reference</h1><form id="chkForm" class="form"><label class="field wide"><span>Reference number</span><input name="ref" placeholder="e.g. ${p.code}-G-DV-012" required></label><button class="btn primary big wide">Check</button></form><div id="chkOut"></div></div>`;
    if (!reg || !REGISTERS[reg] || !REGISTERS[reg].public || !(p.access[reg] || []).includes('public')) {
      return `${back}<div class="portal">${head}
        <h1>Dumela! How can we help?</h1><p class="muted">This form is free to use and works on any phone.</p>
        <div class="big-choices">
          ${(p.access.smme || []).includes('public') ? `<a href="#/s/${p.code}/smme" class="choice">🏪<span><b>Register my business</b><small>Get on the local supplier list</small></span></a>` : ''}
          ${(p.access.grievance || []).includes('public') ? `<a href="#/s/${p.code}/grievance" class="choice">⚠️<span><b>Report a problem</b><small>Complaints and concerns – you can stay anonymous</small></span></a>` : ''}
          ${(p.access.request || []).includes('public') ? `<a href="#/s/${p.code}/request" class="choice">🎁<span><b>Request support</b><small>Funding, donations or sponsorship</small></span></a>` : ''}
          <a href="#/s/${p.code}/check" class="choice light">🔎<span><b>Check my reference</b><small>See the status of something you sent</small></span></a>
        </div>
        <p class="small muted">Your details are only used by the project's stakeholder team to respond to you (POPIA).</p></div>`;
    }
    const def = REGISTERS[reg];
    return `${back}<div class="portal">${head}<a href="#/s/${p.code}" class="back">← Back</a><h1>${esc(def.publicTitle)}</h1>
      <form id="pubForm" class="form" novalidate>${def.fields.filter(f => f.public).map(f => fieldInput(f, p, null, '', true)).join('')}
      <label class="check wide"><input type="checkbox" id="consent" required> I agree that the project team may use these details to respond to me.</label>
      <button class="btn primary big wide" type="submit">Send</button></form></div>`;
  }
  function bindPortal(code, reg) {
    { const pp = db.projects.find(x => x.code === (code || '').toUpperCase()); if (pp && reg && REGISTERS[reg] && !(pp.access[reg] || []).includes('public')) reg = null; }
    const lp = $('#leavePortal'); if (lp) lp.onclick = e => { e.preventDefault(); state.userId = 'u1'; localStorage.setItem('seh_user', 'u1'); location.hash = '#/dashboard'; };
    const p = db.projects.find(x => x.code === (code || '').toUpperCase()); if (!p) return;
    const chk = $('#chkForm');
    if (chk) chk.onsubmit = e => { e.preventDefault(); const ref = chk.ref.value.trim().toUpperCase();
      let hit = null; REGISTER_ORDER.forEach(rg => { const r = db.records[rg].find(x => (x.ref || '').toUpperCase() === ref); if (r) hit = { rg, r }; });
      $('#chkOut').innerHTML = hit ? `<div class="card"><b class="mono">${esc(hit.r.ref)}</b><div>${esc(REGISTERS[hit.rg].label)}</div><div class="mt">Status: <span class="pill ${statusClass(hit.r.status)}">${esc(hit.r.status === 'Pending review' ? 'Received – being reviewed' : hit.r.status)}</span></div></div>` : '<div class="card">We could not find that reference. Please check the number.</div>'; };
    const form = $('#pubForm'); if (!form) return;
    const def = REGISTERS[reg]; bindPhotoInputs(form);
    form.onsubmit = e => {
      e.preventDefault();
      if (!$('#consent').checked) return toast('Please tick the consent box', 'warn');
      const data = readForm(form, def, '', true); if (data._invalid) return toast('Please complete: ' + data._invalid, 'warn');
      const rec = { id: 'r' + Date.now() + rand(1000), projectId: p.id, ref: newRef(p, reg, data.values.town), source: 'Stakeholder', createdAt: today(), ...data.values, status: 'Pending review' };
      if (reg === 'grievance') { rec.dateReported = today(); rec.lodged = 'Stakeholder form (phone)'; }
      if (reg === 'request') rec.dateReceived = today();
      db.records[reg].push(rec); save();
      $('.portal').innerHTML = `<div class="portal-head"><div class="logo">SE</div><div><b>${esc(p.name)}</b></div></div><div class="center"><div class="done-ic">✅</div><h1>Thank you – we received it</h1>
        <p>Please keep your reference number. Our community liaison officer will contact you.</p><div class="ref-big mono">${esc(rec.ref)}</div>
        <a class="btn big" href="#/s/${p.code}">Back to start</a></div>`;
    };
  }

  // ---------- Review queue ----------
  function review() {
    const ids = scopeProjects().map(p => p.id);
    const items = REGISTER_ORDER.flatMap(reg => db.records[reg].filter(r => r.status === 'Pending review' && ids.includes(r.projectId)).map(r => ({ reg, r })));
    return `<div class="page-head"><div><h1>Review queue</h1><div class="muted">Submissions from stakeholders and contractors. Approve to add them to the register.</div></div></div>
      ${items.length ? items.map(({ reg, r }) => `<section class="card review-item">
        <div class="ri-head"><span>${REGISTERS[reg].icon} <b>${esc(REGISTERS[reg].label)}</b> · ${esc(project(r.projectId).name)}</span><span class="mono">${esc(r.ref)}</span></div>
        <div class="ri-body">${REGISTERS[reg].fields.filter(f => r[f.key] && f.type !== 'photo').map(f => `<div class="kv"><div class="k">${esc(f.label)}</div><div class="v">${esc(f.type === 'date' ? fmtDate(r[f.key]) : r[f.key])}</div></div>`).join('')}
          ${REGISTERS[reg].fields.filter(f => f.type === 'photo' && r[f.key]).map(f => `<img class="evidence" src="${r[f.key]}" alt="">`).join('')}</div>
        <div class="ri-foot"><span class="muted small">Received ${fmtDate(r.createdAt)} via ${esc(r.source)}</span><div><button class="btn" data-rej="${reg}:${r.id}">Reject</button><button class="btn" data-edit="${reg}:${r.id}">Open</button><button class="btn primary" data-ok="${reg}:${r.id}">${reg === 'smme' ? 'Verify' : 'Approve'}</button></div></div>
      </section>`).join('') : '<section class="card"><div class="empty">Nothing waiting for review. Try submitting from a stakeholder link (Capture → Open stakeholder form).</div></section>'}`;
  }
  function bindReview() {
    const get = s => { const [reg, id] = s.split(':'); return { reg, r: db.records[reg].find(x => x.id === id) }; };
    $$('[data-ok]').forEach(b => b.onclick = () => { const { reg, r } = get(b.dataset.ok); r.status = reg === 'smme' ? 'Verified' : reg === 'headcount' ? 'Closed' : 'Open';
      if (reg === 'grievance') r.dateAck = today(); save(); toast(r.ref + ' approved'); route(); });
    $$('[data-rej]').forEach(b => b.onclick = () => { const { reg, r } = get(b.dataset.rej); const why = prompt('Reason for rejecting (kept on the record):', 'Duplicate / not related to the project'); if (why == null) return;
      r.status = reg === 'smme' ? 'Inactive' : 'Closed'; r.rejectReason = why; save(); toast(r.ref + ' rejected'); route(); });
    $$('[data-edit]').forEach(b => b.onclick = () => { const [reg, id] = b.dataset.edit.split(':'); openRecord(reg, id); });
  }

  // ---------- Client reports (e.g. Anthem weekly) ----------
  const REPORT_REGS = ['engagement', 'grievance', 'request', 'employment'];
  function tplOf(p) { return p.report || DEFAULT_REPORT; }
  function areaFor(reg, r, p) {
    const t = tplOf(p);
    if (r.reportArea && t.areas.includes(r.reportArea)) return r.reportArea;
    const fallback = t.defaultArea && t.areas.includes(t.defaultArea) ? t.defaultArea : t.areas.find(a => /STAKEHOLDER|COMMUNITY/i.test(a)) || t.areas[t.areas.length - 1];
    if (reg === 'engagement') { const code = String(r.sep || '').split(' ')[0]; return (t.sepArea || {})[code] || fallback; }
    return (t.registerArea || {})[reg] || fallback;
  }
  function reportText(reg, r) {
    const base = { engagement: (r.sep || '').split(' – ')[0] + ': ' + (r.outcomes || r.stakeholders || ''), grievance: r.category + ': ' + (r.nature || ''),
      request: r.requester + ': ' + (r.description || ''), employment: r.issue || '' }[reg];
    return r.progress || base;
  }
  function reportItems(p, from, to) {
    const t = tplOf(p), out = [];
    const inWin = d => d && d.slice(0, 10) >= from && d.slice(0, 10) <= to;
    REPORT_REGS.forEach(reg => db.records[reg].filter(r => r.projectId === p.id).forEach(r => {
      const dates = [recDate(reg, r), r.lastUpdated, r.dateResolved, r.dateClosed, r.dateAck].filter(Boolean);
      const updated = dates.some(inWin), open = !isClosed(r) && r.status !== 'Pending review', flag = r.clientReport || 'Auto';
      let why = flag === 'Include' ? 'Included manually' : open ? (updated ? 'Open · updated this week' : 'Open (carried forward)') : updated ? 'Closed this week' : '';
      const key = state.reportKeyOnly === false || updated || r.status === 'Escalated' || ['Critical', 'High'].includes(r.riskLevel) || !!r.progress;
      const take = flag !== 'Exclude' && (flag === 'Include' || (open && key) || (updated && r.status !== 'Pending review'));
      if (open && !key && flag !== 'Include') why = 'quiet';
      const area = areaFor(reg, r, p);
      const prio = r.status === 'Escalated' || r.riskLevel === 'Critical' ? 0 : r.riskLevel === 'High' ? 1 : open ? 2 : 3;
      const last = dates.sort().pop() || '';
      out.push({ reg, r, area, areaIdx: t.areas.indexOf(area), prio, last, why, take, excluded: flag === 'Exclude', noWording: !r.progress,
        progress: reportText(reg, r), risks: r.risks || 'none', outstanding: r.outstanding || r.nextSteps || 'none', actions: r.actions || r.nextSteps || 'none' });
    }));
    // automatic summary lines from procurement and contractor returns
    const pr = db.records.procurement.filter(r => r.projectId === p.id && r.status !== 'Pending review' && r.month >= from.slice(0, 7) && r.month <= to.slice(0, 7));
    const autos = [];
    if (pr.length) autos.push({ auto: true, area: (t.registerArea || {}).procurement || t.areas[1], progress: `Local procurement logged for ${fmtDate(to.slice(0, 7))}: ${money(pr.reduce((a, r) => a + (+r.value || 0), 0))} with ${new Set(pr.map(r => r.smme)).size} local SMMEs.`, risks: 'none', outstanding: 'none', actions: 'none' });
    const hc = db.records.headcount.filter(r => r.projectId === p.id && r.status !== 'Pending review');
    if (hc.length) { const m = hc.map(r => r.month).sort().pop(); const rows = hc.filter(r => r.month === m); const L = rows.reduce((a, r) => a + (+r.local || 0), 0);
      autos.push({ auto: true, area: (t.registerArea || {}).employment || t.areas[0], progress: `Local workers per latest contractor returns (${fmtDate(m)}): ${L} ${rows.some(r => +r.women) ? `(${Math.round(rows.reduce((a, r) => a + (+r.women || 0), 0) / L * 100)}% women, ${Math.round(rows.reduce((a, r) => a + (+r.youth || 0), 0) / L * 100)}% youth)` : '(town and contractor breakdown per dashboard)'}.`, risks: 'none', outstanding: 'none', actions: 'none' }); }
    autos.forEach(a => { a.areaIdx = t.areas.indexOf(a.area); a.prio = -1; a.take = a.areaIdx >= 0 && state.reportAutoLines !== false; a.why = 'Automatic summary'; a.last = ''; });
    const all = out.concat(autos);
    const sorted = all.filter(x => x.take && x.areaIdx >= 0).sort((a, b) => a.areaIdx - b.areaIdx || a.prio - b.prio || b.last.localeCompare(a.last));
    return { items: sorted, excluded: all.filter(x => x.excluded), quiet: all.filter(x => x.why === 'quiet' && !x.excluded), template: t };
  }
  function reportProject() { const vis = visibleProjects(); return vis.find(p => p.id === (state.reportProject || state.projectId)) || vis[0]; }
  function reportRange() {
    if (!state.reportTo) { state.reportTo = today(); state.reportFrom = addD(today(), -7); }
    return [state.reportFrom, state.reportTo];
  }
  function reportTable(p, from, to, controls) {
    const { items, excluded, quiet, template: t } = reportItems(p, from, to);
    let html = '';
    const groups = t.areas.map(a => ({ a, rows: items.filter(i => i.area === a) }));
    groups.forEach(g => g.rows.forEach((it, i) => {
      const rr = it.r;
      html += `<tr class="${it.prio <= 0 && !it.auto ? 'hot' : ''}">${i === 0 ? `<td class="area" rowspan="${g.rows.length}">${esc(g.a)}</td>` : ''}
        <td>${i + 1}. ${esc(it.progress)}${controls ? `<div class="why">${esc(it.why)}${rr && rr.riskLevel ? ' · ' + esc(rr.riskLevel) + ' risk' : ''}${it.noWording && !it.auto ? ' · <span class="amber-t">no client wording yet</span>' : ''}</div>` : ''}</td>
        <td class="${/critical|high/i.test(it.risks) || (rr && ['Critical', 'High'].includes(rr.riskLevel)) ? 'risk' : ''}">${esc(it.risks)}</td><td>${esc(it.outstanding)}</td><td>${esc(it.actions)}</td>
        ${controls ? `<td class="noprint ctl-col">${rr ? `<button class="btn sm" data-edit="${it.reg}:${rr.id}" title="Edit wording">✎</button><button class="btn sm" data-excl="${it.reg}:${rr.id}" title="Leave out of client report">✕</button>` : ''}</td>` : ''}</tr>`;
    }));
    const empty = groups.filter(g => !g.rows.length).map(g => g.a);
    const table = `<div id="reportDoc"><table class="client-report">
          <thead><tr class="t1"><th colspan="5">${esc(t.title || p.name)}</th></tr>
            <tr class="t2"><th colspan="5">Week: ${fmtDate(from)} – ${fmtDate(to)} (key items only)</th></tr>
            ${t.note ? `<tr class="t2"><th colspan="5" class="note">${esc(t.note)}</th></tr>` : ''}
            <tr class="hd"><th>Area</th><th>Progress this week</th><th>Risks</th><th>Outstanding issues</th><th>Actions</th>${controls ? '<th class="noprint"></th>' : ''}</tr></thead>
          <tbody>${html || `<tr><td colspan="${controls ? 6 : 5}" class="empty">Nothing to report for this week.</td></tr>`}</tbody></table></div>`;
    return { table, items, excluded, quiet, empty, template: t };
  }
  function reportsPage() {
    const p = reportProject(); const [from, to] = reportRange(); const { table, items, excluded, quiet, empty, template: t } = reportTable(p, from, to, true);
    return `<div class="page-head"><div><h1>Client reports</h1><div class="muted">Pulls the key items for one project and week from all registers, in the client's own format. Open items carry forward; anything logged, updated or closed in the week is added; Critical / High risks go to the top.</div></div>
        <div class="actions"><button class="btn" id="repCopy">📋 Copy for email / Word</button><button class="btn" id="repPrint">🖨 PDF / print</button><button class="btn primary" id="repXlsx">⬇ Excel</button></div></div>
      <div class="filters">
        <label class="ctl"><span>Project</span><select id="repProj">${visibleProjects().map(x => `<option value="${x.id}" ${x.id === p.id ? 'selected' : ''}>${esc(x.name)} · ${esc(tplOf(x).name)}</option>`).join('')}</select></label>
        <label class="ctl"><span>From</span><input type="date" id="repFrom" value="${from}"></label>
        <label class="ctl"><span>To</span><input type="date" id="repTo" value="${to}"></label>
        <label class="check small"><input type="checkbox" id="repKey" ${state.reportKeyOnly !== false ? 'checked' : ''}> Key items only</label>
        <label class="check small"><input type="checkbox" id="repAuto" ${state.reportAutoLines !== false ? 'checked' : ''}> Add automatic procurement & headcount lines</label>
        <span class="muted small">${items.length} items</span>
      </div>
      <section class="card report-card">${table}
        ${empty.length ? `<div class="muted small mt">No items this week under: ${empty.map(esc).join(', ')}.</div>` : ''}
      </section>
      ${quiet.length ? `<section class="card"><h3>Open but quiet this week (${quiet.length})</h3><div class="muted small">Open items with no update this week, no High/Critical risk and no client wording, left out by "Key items only". Add one with ＋ (or untick "Key items only" to show all).</div>${quiet.map(x => `<div class="linkrow"><span><span class="mono">${esc(x.r.ref)}</span> · ${esc(x.progress.slice(0, 110))}</span><button class="btn sm" data-force="${x.reg}:${x.r.id}">＋ Include</button></div>`).join('')}</section>` : ''}
      ${excluded.length ? `<section class="card"><h3>Left out of the client report (${excluded.length})</h3>${excluded.map(x => `<div class="linkrow"><span><span class="mono">${esc(x.r.ref)}</span> · ${esc(x.progress.slice(0, 110))}</span><button class="btn sm" data-incl="${x.reg}:${x.r.id}">Put back</button></div>`).join('')}</section>` : ''}
      <section class="card"><h3>How to make it read well</h3><div class="small muted">Open any item (✎) and fill the <b>Client report wording</b> section: Progress this week, Risks, Outstanding issues, Actions, Risk level, and the heading it belongs under (e.g. move a dust grievance to <i>Construction impacts</i>). The wording carries forward, so each week you only change what moved. Headings and the default heading per category are set per client on the Setup page.</div></section>`;
  }
  function reportAoa(p = reportProject(), from = reportRange()[0], to = reportRange()[1]) {
    const { items, template: t } = reportItems(p, from, to);
    const aoa = [[t.title || p.name, '', '', '', ''], [`Week: ${fmtDate(from)} – ${fmtDate(to)} (key items only)`, '', '', '', '']];
    const merges = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 4 } }, { s: { r: 1, c: 0 }, e: { r: 1, c: 4 } }];
    if (t.note) { aoa.push([t.note, '', '', '', '']); merges.push({ s: { r: 2, c: 0 }, e: { r: 2, c: 4 } }); }
    aoa.push([]); aoa.push(['Area', 'Progress this week', 'Risks', 'Outstanding issues', 'Actions']);
    t.areas.forEach(a => { const rows = items.filter(i => i.area === a); if (!rows.length) return; const start = aoa.length;
      rows.forEach((it, i) => aoa.push([i === 0 ? a : '', `${i + 1}. ${it.progress}`, it.risks, it.outstanding, it.actions]));
      if (rows.length > 1) merges.push({ s: { r: start, c: 0 }, e: { r: start + rows.length - 1, c: 0 } }); });
    return { aoa, merges, p, t, from, to };
  }
  function reportXlsx(p, from, to) {
    if (typeof XLSX === 'undefined') return toast('Excel export needs an internet connection the first time.', 'warn');
    const { aoa, merges } = reportAoa(p, from, to); const ws = XLSX.utils.aoa_to_sheet(aoa); ws['!merges'] = merges;
    ws['!cols'] = [{ wch: 30 }, { wch: 64 }, { wch: 40 }, { wch: 44 }, { wch: 50 }];
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Weekly report');
    XLSX.writeFile(wb, `${p.name.replace(/\s+/g, '-')}_${tplOf(p).name.replace(/\s+/g, '-')}_${to}.xlsx`); toast('Download started');
  }
  function reportDocHtml() {
    const c = $('#reportDoc').cloneNode(true); $$('.noprint, .why', c).forEach(e => e.remove());
    $$('table', c).forEach(t => t.setAttribute('style', 'border-collapse:collapse;font-family:Calibri,Arial,sans-serif;font-size:10pt'));
    $$('th,td', c).forEach(td => td.setAttribute('style', 'border:1px solid #9fb3c8;padding:4px 6px;vertical-align:top;text-align:left;' + (td.closest('thead') ? 'background:#17365D;color:#fff;' : '') + (td.classList.contains('area') ? 'background:#DCE6F1;color:#17365D;font-weight:bold;' : '') + (td.classList.contains('risk') ? 'color:#C00000;font-weight:bold;' : '')));
    return c.innerHTML;
  }
  function printReport() { let pa = $('#printArea'); if (!pa) { pa = document.createElement('div'); pa.id = 'printArea'; document.body.appendChild(pa); } pa.innerHTML = reportDocHtml(); window.print(); }
  function bindReports() {
    $('#repProj').onchange = e => { state.reportProject = e.target.value; route(); };
    $('#repFrom').onchange = e => { state.reportFrom = e.target.value; route(); };
    $('#repTo').onchange = e => { state.reportTo = e.target.value; route(); };
    $('#repAuto').onchange = e => { state.reportAutoLines = e.target.checked; route(); };
    $('#repKey').onchange = e => { state.reportKeyOnly = e.target.checked; route(); };
    const setFlag = (s, v) => { const [reg, id] = s.split(':'); const r = db.records[reg].find(x => x.id === id); r.clientReport = v; save(); route(); toast(v === 'Exclude' ? r.ref + ' left out of the client report' : r.ref + ' put back'); };
    $$('[data-excl]').forEach(b => b.onclick = () => setFlag(b.dataset.excl, 'Exclude'));
    $$('[data-incl]').forEach(b => b.onclick = () => setFlag(b.dataset.incl, 'Auto'));
    $$('[data-force]').forEach(b => b.onclick = () => setFlag(b.dataset.force, 'Include'));
    $$('[data-edit]').forEach(b => b.onclick = () => { const [reg, id] = b.dataset.edit.split(':'); openRecord(reg, id); });
    $('#repXlsx').onclick = () => { const [f, t] = reportRange(); reportXlsx(reportProject(), f, t); };
    const docHtml = reportDocHtml;
    $('#repCopy').onclick = () => {
      const html = docHtml();
      if (navigator.clipboard && window.ClipboardItem) navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([$('#reportDoc').innerText], { type: 'text/plain' }) })]).then(() => toast('Copied – paste into your email or Word'), () => fallbackCopy(html));
      else fallbackCopy(html);
    };
    const fallbackCopy = html => { const d = document.createElement('div'); d.innerHTML = html; d.style.position = 'fixed'; d.style.left = '-9999px'; document.body.appendChild(d);
      const rg = document.createRange(); rg.selectNodeContents(d); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(rg); document.execCommand('copy'); sel.removeAllRanges(); d.remove(); toast('Copied – paste into your email or Word'); };
    $('#repPrint').onclick = printReport;
  }

  // ---------- Demo sign-in (stands in for Supabase auth) ----------
  function signIn(uid) {
    state.userId = uid; state.signedIn = true; state.previewReturn = '';
    localStorage.setItem('seh_user', uid); localStorage.setItem('seh_signed', '1'); localStorage.removeItem('seh_preview');
    state.projectId = 'all'; state.town = 'all'; state.statusFilter = 'all'; state.search = '';
    if (state.role === 'public') location.hash = '#/s/' + visibleProjects()[0].code; else location.hash = '#/' + navItems()[0][0];
  }
  function signOut() { state.signedIn = false; state.previewReturn = ''; localStorage.removeItem('seh_signed'); localStorage.removeItem('seh_preview'); location.hash = '#/login'; }
  function loginPage() {
    const groups = [['Coombs Consulting team', ['admin', 'clo']], ['Site contractors', ['contractor']], ['Clients (read-only)', ['client']]];
    return `<div class="login-wrap"><div class="login-card">
      <div class="login-brand"><div class="logo">SE</div><div><b>Stakeholder Engagement Hub</b><div class="small muted">Coombs Consulting</div></div></div>
      <h1>Sign in</h1>
      <form id="loginForm" class="form one">
        <label class="field wide"><span>Email</span><input type="email" name="email" autocomplete="username" placeholder="you@company.co.za" required></label>
        <label class="field wide"><span>Password</span><input type="password" name="password" autocomplete="current-password" required></label>
        <button class="btn primary big wide" type="submit">Sign in</button>
        <div class="small muted wide center"><a href="#" id="forgot">Forgot password?</a></div>
      </form>
      <div class="demo-accounts"><div class="small"><b>Demo accounts</b> – password <span class="mono">demo</span>, or click to sign in</div>
        ${groups.map(([lbl, roles]) => `<div class="da-group"><div class="da-h">${lbl}</div>${db.users.filter(u => roles.includes(u.role)).map(u => `<button class="da" data-login="${u.id}"><span>${esc(u.role === 'client' ? client(u.clientId).name : u.name + ' – ' + u.title)}</span><span class="mono small">${esc(emailOf(u))}</span></button>`).join('')}</div>`).join('')}
      </div>
      <div class="small muted center mt">Prototype sign-in. The live system will use Supabase accounts with real passwords and password reset.<br>Community members don't sign in – they use the <a href="#/s/${db.projects[0].code}">public stakeholder form</a>.</div>
    </div></div>`;
  }
  function bindLogin() {
    $$('[data-login]').forEach(b => b.onclick = () => signIn(b.dataset.login));
    $('#forgot').onclick = e => { e.preventDefault(); toast('Demo: in the live system this emails a password-reset link.'); };
    $('#loginForm').onsubmit = e => {
      e.preventDefault(); const f = e.target; const em = f.email.value.trim().toLowerCase();
      const u = db.users.find(x => emailOf(x).toLowerCase() === em);
      if (!u || f.password.value !== 'demo') return toast('Email or password not recognised (demo password is "demo").', 'warn');
      signIn(u.id);
    };
  }
  function startPreview(cid) {
    const u = clientUser(cid); if (!u) return toast('This client has no client login yet.', 'warn');
    state.previewReturn = state.userId; localStorage.setItem('seh_preview', state.userId);
    state.userId = u.id; localStorage.setItem('seh_user', u.id); state.projectId = 'all'; state.town = 'all'; location.hash = '#/client';
  }
  function endPreview() {
    const back = state.previewReturn || 'u1'; state.previewReturn = ''; localStorage.removeItem('seh_preview');
    state.userId = back; localStorage.setItem('seh_user', back); state.projectId = 'all'; location.hash = '#/clientview';
  }

  // ---------- Client view (Lizelle previews what each client sees) ----------
  function clientViewPage() {
    return `<div class="page-head"><div><h1>Client view</h1><div class="muted">What each client sees when they sign in: a read-only home page for their projects, the weekly report, high-risk items and downloads. Personal details of community members are hidden and items waiting for your review are not shown.</div></div></div>
      <div class="cv-grid">${db.clients.map(c => { const u = clientUser(c.id); const ps = db.projects.filter(p => p.clientId === c.id);
        const open = ps.reduce((n, p) => n + db.records.grievance.filter(r => r.projectId === p.id && !isClosed(r) && r.status !== 'Pending review').length, 0);
        return `<section class="card cv-card"><div class="cv-top" style="background:${esc(c.colour)}"><div class="cv-logo">${esc(c.short.split(' ').map(w => w[0]).join('').slice(0, 2))}</div><div><b>${esc(c.name)}</b><div class="small">${ps.map(p => esc(p.name)).join(' · ')}</div></div></div>
          <div class="cv-body"><div class="small"><b>Client login:</b> ${u ? `<span class="mono">${esc(emailOf(u))}</span>` : '<span class="muted">none yet</span>'}</div>
            <div class="small"><b>Weekly report:</b> ${ps.map(p => esc(tplOf(p).name)).join(', ')}</div>
            <div class="small"><b>Open grievances they can see:</b> ${open}</div>
            <div class="actions mt"><button class="btn primary" data-preview="${c.id}">👁️ Open client view</button></div></div></section>`; }).join('')}</div>
      <section class="card"><h3>What clients can and can't do</h3><div class="grid-2col small">
        <div><b>Can</b><ul class="tick"><li>See their own projects only</li><li>Dashboard, registers and the weekly report</li><li>Download registers (Excel/CSV/PDF) and the weekly report</li><li>Request a meeting with the SEM</li></ul></div>
        <div><b>Can't</b><ul class="cross"><li>See other clients' projects</li><li>See names and phone numbers of community members</li><li>See items still waiting for SEM review</li><li>Edit or capture anything</li></ul></div></div></section>`;
  }
  function bindClientView() { $$('[data-preview]').forEach(b => b.onclick = () => startPreview(b.dataset.preview)); }

  // ---------- Client home (what a client sees after signing in) ----------
  function clientHome() {
    const c = client(me().clientId); const ps = scopeProjects(); const all = visibleProjects();
    const rp = ps.length === 1 ? ps[0] : (all.find(p => p.id === state.clientReportProject) || all[0]);
    const weeks = Array.from({ length: 6 }, (_, i) => addD(today(), -7 * i));
    const to = state.clientWeekTo && weeks.includes(state.clientWeekTo) ? state.clientWeekTo : weeks[0]; const from = addD(to, -7);
    const { table, empty } = reportTable(rp, from, to, false);
    // KPIs over the selected project(s)
    const last30 = addD(today(), -30);
    const eng30 = scoped('engagement').filter(r => recDate('engagement', r) >= last30).length;
    const grv = scoped('grievance'); const gOpen = grv.filter(r => !isClosed(r)); const gOver = gOpen.filter(r => grvMetrics(r).overdue);
    const resolved = grv.filter(r => r.dateResolved && r.dateReported);
    const avgRes = resolved.length ? Math.round(resolved.reduce((a, r) => a + daysBetween(r.dateReported, r.dateResolved), 0) / resolved.length) : '–';
    const ackd = grv.filter(r => r.dateAck); const ackOk = ackd.filter(r => daysBetween(r.dateReported, r.dateAck) <= (project(r.projectId).ackDays || 7)).length;
    const hc = latestHeadcount(); const proc = scoped('procurement'); const procTotal = proc.reduce((a, r) => a + (+r.value || 0), 0);
    const ym = today().slice(0, 4); const procYear = proc.filter(r => (r.month || '').startsWith(ym)).reduce((a, r) => a + (+r.value || 0), 0);
    const smmeN = scoped('smme').filter(s => s.status === 'Verified').length;
    const reqOpen = scoped('request').filter(r => !isClosed(r)).length;
    // needs attention: escalated / critical / high / overdue
    const att = [];
    REPORT_REGS.forEach(reg => scoped(reg).filter(r => !isClosed(r)).forEach(r => {
      const x = sla(reg, r); const hot = r.status === 'Escalated' || ['Critical', 'High'].includes(r.riskLevel) || (x && x.state === 'overdue');
      if (hot) att.push({ reg, r, x, p: project(r.projectId), rank: (r.riskLevel === 'Critical' || r.status === 'Escalated' ? 0 : r.riskLevel === 'High' ? 1 : 2) });
    }));
    att.sort((a, b) => a.rank - b.rank || recDate(b.reg, b.r).localeCompare(recDate(a.reg, a.r)));
    const statusCounts = ['Open', 'In progress', 'Escalated', 'Closed'].map(st => [st, grv.filter(r => r.status === st).length]);
    const maxSt = Math.max(1, ...statusCounts.map(x => x[1]));
    const kpi = (label, value, sub, cls = '') => `<div class="kpi ${cls}"><div class="kpi-label">${label}</div><div class="kpi-value">${value}</div><div class="kpi-sub">${sub}</div></div>`;
    return `
      <section class="client-hero" style="--cc:${esc(c.colour)}">
        <div><div class="small hero-k">Client portal</div><h1>Welcome, ${esc(c.name)}</h1>
          <div class="hero-sub">Stakeholder engagement on your projects, managed by Coombs Consulting. Updated ${fmtDate(today())}.</div></div>
        <div class="chips"><button class="chip ${state.projectId === 'all' ? 'on' : ''}" data-cp="all">All projects</button>${all.map(p => `<button class="chip ${state.projectId === p.id ? 'on' : ''}" data-cp="${p.id}">${esc(p.name)}</button>`).join('')}</div>
      </section>
      <div class="kpis client-kpis">
        ${kpi('Engagements', eng30, 'last 30 days')}
        ${kpi('Open grievances', gOpen.length, gOver.length ? `<span class="bad">${gOver.length} overdue</span>` : 'none overdue', gOver.length ? 'warn' : '')}
        ${kpi('Avg days to resolve', avgRes, `${ackd.length ? Math.round(ackOk / ackd.length * 100) : 0}% acknowledged on time`)}
        ${kpi('Local workers', hc.local, hc.month ? `${fmtDate(hc.month)}${hc.women ? ' · ' + Math.round(hc.women / hc.local * 100) + '% women · ' + Math.round(hc.youth / hc.local * 100) + '% youth' : ''}` : 'no returns yet')}
        ${kpi('Local procurement', money(procYear), `${ym} to date · ${money(procTotal)} all time`)}
        ${kpi('Local SMMEs on supplier list', smmeN, reqOpen + ' community requests open')}
      </div>
      <section class="card attention"><h3>⚠️ Needs your attention <span class="muted">(${att.length})</span></h3>
        ${att.length ? att.slice(0, 8).map(({ reg, r, x, p }) => `<div class="att-item ${r.riskLevel === 'Critical' || r.status === 'Escalated' ? 'crit' : ''}">
          <div class="att-head"><span class="pill ${statusClass(r.status)}">${esc(r.status)}</span>${r.riskLevel ? ` <span class="pill ${['Critical', 'High'].includes(r.riskLevel) ? 'st-escalated' : 'st-due-soon'}">${esc(r.riskLevel)} risk</span>` : ''}${x && x.state === 'overdue' ? ` <span class="pill st-escalated">${esc(x.label)}</span>` : ''}
            <span class="muted small">${esc(areaFor(reg, r, p))}${all.length > 1 ? ' · ' + esc(p.name) : ''} · ${esc(r.town || '')}</span></div>
          <div class="att-text">${esc(reportText(reg, r))}</div>
          ${r.risks || r.actions ? `<div class="att-meta small">${r.risks ? `<span><b>Risk:</b> ${esc(r.risks)}</span>` : ''}${r.actions ? `<span><b>Next:</b> ${esc(r.actions)}</span>` : ''}</div>` : ''}
        </div>`).join('') + (att.length > 8 ? `<div class="small muted mt">${att.length - 8} more in the registers.</div>` : '') : '<div class="empty">Nothing high-risk or overdue right now.</div>'}
      </section>
      <section class="card report-card"><div class="rep-head"><h3>📄 Weekly report – ${esc(rp.name)}</h3>
          <div class="actions">${all.length > 1 && ps.length !== 1 ? `<select id="crProj">${all.map(p => `<option value="${p.id}" ${p.id === rp.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>` : ''}
            <select id="crWeek">${weeks.map(w => `<option value="${w}" ${w === to ? 'selected' : ''}>Week to ${fmtDate(w)}</option>`).join('')}</select>
            <button class="btn" id="crPdf">🖨 PDF</button><button class="btn primary" id="crXlsx">⬇ Excel</button></div></div>
        ${table}${empty.length ? `<div class="muted small mt">No items this week under: ${empty.map(esc).join(', ')}.</div>` : ''}
      </section>
      <div class="grid2">
        <section class="card"><h3>Grievances</h3>
          ${statusCounts.map(([st, n]) => `<div class="bar-row"><span>${st}</span><div class="bar"><i class="${statusClass(st)}" style="width:${n / maxSt * 100}%"></i></div><b>${n}</b></div>`).join('')}
          <div class="small muted mt">Targets: acknowledge within ${ps[0].ackDays} days, resolve within ${ps[0].resolveDays} days.</div></section>
        <section class="card"><h3>Downloads</h3>
          <div class="dl-list"><button class="btn" data-cdl="all">⬇ All registers (Excel)</button><button class="btn" id="crXlsx2">⬇ This week's report (Excel)</button>
            <a class="btn" href="#/registers">🗂️ Browse registers</a><a class="btn" href="#/dashboard">📊 Full dashboard</a></div>
          <div class="small muted mt">Downloads hide personal details of community members.</div></section>
      </div>
      <section class="card contact"><div><h3>Your stakeholder engagement manager</h3><div><b>Lizelle</b> · Coombs Consulting · <span class="mono">${esc(emailOf(db.users[0]))}</span></div></div>
        <button class="btn primary" id="crMeet">📅 Request a meeting</button></section>
      <div class="small muted center">Personal details of community members are hidden to protect their privacy (POPIA). Items waiting for SEM review are not shown.</div>`;
  }
  function bindClientHome() {
    $$('[data-cp]').forEach(b => b.onclick = () => { state.projectId = b.dataset.cp; route(); });
    const cp = $('#crProj'); if (cp) cp.onchange = e => { state.clientReportProject = e.target.value; route(); };
    $('#crWeek').onchange = e => { state.clientWeekTo = e.target.value; route(); };
    const cur = () => { const ps = scopeProjects(); const all = visibleProjects(); const p = ps.length === 1 ? ps[0] : (all.find(x => x.id === state.clientReportProject) || all[0]);
      const to = $('#crWeek').value; return [p, addD(to, -7), to]; };
    $('#crXlsx').onclick = () => reportXlsx(...cur()); $('#crXlsx2').onclick = () => reportXlsx(...cur());
    $('#crPdf').onclick = printReport;
    $$('[data-cdl]').forEach(b => b.onclick = () => download('engagement', 'all'));
    $('#crMeet').onclick = () => toast('Demo: in the live system this sends Lizelle a meeting request.');
  }

  // ---------- Alerts ----------
  function alertsPage() {
    const all = buildAlerts(); const u = me();
    const recent = all.filter(a => daysBetween(a.date, today()) <= 30);
    const cnt = k => recent.filter(a => a.kind === k).length;
    const items = openItems();
    const weekly = u.role === 'admin' ? `<section class="card"><h3>📧 Weekly summary – every Monday to Lizelle</h3><div class="muted small">Preview of this week's email</div>
      <ul class="summary-list"><li><b>${items.filter(i => i.overdue).length}</b> overdue items and <b>${items.filter(i => i.soon).length}</b> due in the next ${db.projects[0].warnDays} days</li>
      <li><b>${scoped('grievance').filter(r => !isClosed(r)).length}</b> open grievances across ${scopeProjects().length} project(s)</li>
      <li><b>${returnStatus().filter(x => x.late).length}</b> contractor monthly returns late</li>
      <li><b>${REGISTER_ORDER.reduce((n, reg) => n + scoped(reg, { town: false }).filter(r => r.status === 'Pending review').length, 0)}</b> submissions waiting in the review queue</li></ul></section>` : '';
    return `<div class="page-head"><div><h1>Alerts & escalations</h1><div class="muted">${u.role === 'admin' ? 'Everything the system has flagged.' : 'Reminders and alerts sent to you.'} In the live system these go out automatically by WhatsApp and email. The prototype lists what would have been sent.</div></div></div>
      <div class="kpis">
        <div class="kpi warn"><div class="kpi-label">Overdue alerts</div><div class="kpi-value">${cnt('overdue')}</div><div class="kpi-sub">last 30 days</div></div>
        <div class="kpi amber"><div class="kpi-label">Reminders (due soon)</div><div class="kpi-value">${cnt('reminder')}</div><div class="kpi-sub">last 30 days</div></div>
        ${u.role === 'admin' ? `<div class="kpi"><div class="kpi-label">Escalations</div><div class="kpi-value">${cnt('escalation')}</div><div class="kpi-sub">${recent.filter(a => a.to === 'Client manager').length} to client managers</div></div>` : ''}
      </div>
      ${weekly}
      <section class="card flush"><div class="table-wrap"><table class="tbl"><thead><tr><th>Sent</th><th>To</th><th>Channel</th><th>Type</th><th>Message</th><th>Project</th></tr></thead><tbody>${
        recent.map(a => `<tr class="${a.id ? 'clickable' : ''}" data-open="${a.reg}:${a.id || ''}"><td>${fmtDate(a.date)}</td><td>${esc(a.to)}</td><td>${a.channel === 'WhatsApp' ? '💬 WhatsApp' : '📧 Email'}</td><td><span class="pill ${a.kind === 'overdue' ? 'st-escalated' : a.kind === 'escalation' ? 'st-pending-review' : 'st-due-soon'}">${a.kind === 'overdue' ? 'Overdue' : a.kind === 'escalation' ? 'Escalation' : 'Reminder'}</span></td><td>${esc(a.msg)}</td><td>${esc(a.project)}</td></tr>`).join('') ||
        '<tr><td colspan="6" class="empty">No alerts in the last 30 days.</td></tr>'}</tbody></table></div></section>`;
  }

  // ---------- Setup ----------
  function setup() {
    return `<div class="page-head"><div><h1>Setup</h1><div class="muted">Clients, projects and the lists behind every form. Each project has its own settings.</div></div>
      <div class="actions"><button class="btn" id="addClient">+ Client</button><button class="btn primary" id="addProject">+ Project</button></div></div>
      ${db.clients.map(c => `<section class="card"><div class="client-head"><span class="dot" style="background:${esc(c.colour)}"></span><h3>${esc(c.name)}</h3><span class="muted small">${db.projects.filter(p => p.clientId === c.id).length} project(s)</span></div>
        <div class="proj-grid">${db.projects.filter(p => p.clientId === c.id).map(p => projectCard(p)).join('') || '<div class="empty small">No projects yet</div>'}</div></section>`).join('')}
      <section class="card"><h3>Data</h3><div class="muted small">In the real system data is stored in a secure online database. In this prototype you can back up or restore this browser's data.</div>
        <div class="actions mt"><button class="btn" id="bkp">⬇ Backup (JSON)</button><label class="btn">⬆ Restore<input type="file" id="rst" accept=".json" hidden></label><button class="btn danger" id="rstDemo">Reset demo data</button></div></section>`;
  }
  function projectCard(p) {
    const link = location.href.split('#')[0] + '#/s/' + p.code;
    return `<div class="proj-card"><div class="pc-head"><div><b>${esc(p.name)}</b> <span class="mono muted">${esc(p.code)}</span></div><button class="btn sm" data-editp="${p.id}">Edit lists</button></div>
      <div class="small"><b>Towns:</b> ${p.towns.map(t => esc(t.name) + ' (' + esc(t.code) + ')').join(', ')}</div>
      <div class="small"><b>Contractors:</b> ${p.contractors.length} · <b>SEP categories:</b> ${p.sep.length}</div>
      <div class="small"><b>Deadlines:</b> grievances acknowledge ${p.ackDays}d / resolve ${p.resolveDays}d · requests ${p.reqResolveDays}d · employment ${p.empResolveDays}d · contractor returns by day ${p.returnDueDay} · warn ${p.warnDays}d before</div>
      <div class="small"><b>Escalation:</b> ${(p.escalation || []).map(e => 'day ' + e.days + ' → ' + esc(e.to)).join(', ')}</div>
      <div class="small"><b>Client report:</b> ${esc(tplOf(p).name)} · ${tplOf(p).areas.length} headings</div>
      <details class="access"><summary>Who can submit each form</summary><table><thead><tr><th>Form</th><th>SEM</th>${SUBMIT_ROLES.map(([k, l]) => `<th>${l}</th>`).join('')}</tr></thead><tbody>${
        REGISTER_ORDER.map(reg => `<tr><td>${REGISTERS[reg].icon} ${esc(REGISTERS[reg].short)}</td><td><input type="checkbox" checked disabled></td>${SUBMIT_ROLES.map(([k]) => {
          const can = k !== 'public' || REGISTERS[reg].public;
          return `<td>${can ? `<input type="checkbox" data-acc="${p.id}|${reg}|${k}" ${(p.access[reg] || []).includes(k) ? 'checked' : ''}>` : '<span class="muted">–</span>'}</td>`; }).join('')}</tr>`).join('')
      }</tbody></table><div class="muted small">Contractors only see their own company's records. Public forms are the stakeholder link / QR code.</div></details>
      <div class="qr-row"><div class="qr" data-qr="${esc(link)}"></div><div class="small"><b>Stakeholder form link</b><div class="mono link-txt">${esc(link)}</div><button class="btn sm" data-copy="${esc(link)}">Copy link</button> <a class="btn sm" href="#/s/${p.code}">Preview</a></div></div></div>`;
  }
  function bindSetup() {
    $$('[data-qr]').forEach(el => { if (typeof QRCode !== 'undefined') new QRCode(el, { text: el.dataset.qr, width: 96, height: 96, correctLevel: QRCode.CorrectLevel.M }); else el.innerHTML = '<div class="small muted">QR needs internet</div>'; });
    $$('[data-copy]').forEach(b => b.onclick = () => { (navigator.clipboard ? navigator.clipboard.writeText(b.dataset.copy) : Promise.reject()).then(() => toast('Link copied'), () => prompt('Copy this link:', b.dataset.copy)); });
    $$('[data-editp]').forEach(b => b.onclick = () => editProject(project(b.dataset.editp)));
    $$('[data-acc]').forEach(cb => cb.onchange = () => { const [pid, reg, role] = cb.dataset.acc.split('|'); const p = project(pid);
      const list = new Set(p.access[reg] || []); cb.checked ? list.add(role) : list.delete(role); p.access[reg] = [...list]; save();
      toast(`${REGISTERS[reg].short}: ${SUBMIT_ROLES.find(r => r[0] === role)[1]} ${cb.checked ? 'can now submit' : 'can no longer submit'} (${p.name})`); });
    $('#addClient').onclick = () => { const name = prompt('Client company name:'); if (!name) return; db.clients.push({ id: 'c' + Date.now(), name, short: name.split(' ').slice(0, 2).join(' '), colour: ['#0f766e', '#7c3aed', '#ea580c', '#0284c7'][db.clients.length % 4] }); save(); route(); };
    $('#addProject').onclick = () => editProject(null);
    $('#bkp').onclick = () => saveBlob(new Blob([JSON.stringify(db, null, 1)], { type: 'application/json' }), 'stakeholder-hub-backup_' + today() + '.json');
    $('#rst').onchange = e => { const f = e.target.files[0]; if (!f) return; f.text().then(t => { try { const d = JSON.parse(t); if (!d.projects || !d.records) throw 0; db = d; save(); toast('Data restored'); route(); } catch (x) { toast('Not a valid backup file', 'warn'); } }); };
    $('#rstDemo').onclick = () => { if (confirm('Reset all demo data on this device?')) { resetDemo(); toast('Demo data reset'); route(); } };
  }
  function editProject(p) {
    const isNew = !p; const tpl = p || db.projects[0];
    const m = document.createElement('div'); m.className = 'modal-bg';
    m.innerHTML = `<div class="modal"><div class="modal-head"><h2>${isNew ? 'New project' : 'Edit ' + esc(p.name)}</h2><button class="x">✕</button></div>
      <div class="modal-body"><form id="pForm" class="form">
        ${isNew ? `<div class="note wide">Lists are copied from an existing project so you only change what is different.</div>
          <label class="field"><span>Copy lists from</span><select name="tpl">${db.projects.map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select></label>` : ''}
        <label class="field"><span>Client</span><select name="clientId">${db.clients.map(c => `<option value="${c.id}" ${tpl && c.id === (p || {}).clientId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
        <label class="field"><span>Project name</span><input name="name" value="${isNew ? '' : esc(p.name)}" required></label>
        <label class="field"><span>Reference code (3 letters)</span><input name="code" maxlength="4" value="${isNew ? '' : esc(p.code)}" required></label>
        <label class="field"><span>Start date</span><input type="date" name="start" value="${isNew ? today() : esc(p.start)}"></label>
        <label class="field"><span>Acknowledge grievances within (days)</span><input type="number" name="ackDays" value="${tpl.ackDays}"></label>
        <label class="field"><span>Resolve grievances within (days)</span><input type="number" name="resolveDays" value="${tpl.resolveDays}"></label>
        <label class="field"><span>Close community requests within (days)</span><input type="number" name="reqResolveDays" value="${tpl.reqResolveDays}"></label>
        <label class="field"><span>Close employment issues within (days)</span><input type="number" name="empResolveDays" value="${tpl.empResolveDays}"></label>
        <label class="field"><span>Contractor returns due by day of next month</span><input type="number" name="returnDueDay" min="1" max="28" value="${tpl.returnDueDay}"></label>
        <label class="field"><span>Warn "due soon" this many days before</span><input type="number" name="warnDays" value="${tpl.warnDays}"></label>
        <label class="field wide"><span>Grievance escalation – one step per line as <i>days open | who is alerted</i> (CLO, Lizelle (SEM), Client manager…)</span><textarea name="escalation" rows="3">${esc((tpl.escalation || []).map(e => e.days + ' | ' + e.to).join('\n'))}</textarea></label>
        <label class="field wide"><span>Towns – one per line as <i>Name : CODE</i></span><textarea name="towns" rows="3">${esc(tpl.towns.map(t => t.name + ' : ' + t.code).join('\n'))}</textarea></label>
        <label class="field wide"><span>Contractors – one per line</span><textarea name="contractors" rows="4">${esc(tpl.contractors.join('\n'))}</textarea></label>
        <div class="wide form-sec-h">📄 Client report format</div>
        <label class="field"><span>Report name</span><input name="repName" value="${esc(tplOf(tpl).name)}"></label>
        <label class="field"><span>Report title (top line)</span><input name="repTitle" value="${esc(isNew ? '' : tplOf(tpl).title)}"></label>
        <label class="field wide"><span>Note line under the title (optional)</span><input name="repNote" value="${esc(isNew ? '' : tplOf(tpl).note || '')}"></label>
        <label class="field wide"><span>Client's report headings – one per line, in print order</span><textarea name="repAreas" rows="6">${esc(tplOf(tpl).areas.join('\n'))}</textarea></label>
        <label class="field wide"><span>Which heading each register and SEP code goes under – one per line as <i>register or CODE | HEADING</i> (anything not listed goes under the stakeholder / community heading)</span><textarea name="repMap" rows="8" class="mono small">${esc(Object.entries(tplOf(tpl).registerArea || {}).concat(Object.entries(tplOf(tpl).sepArea || {})).map(([k, v]) => k + ' | ' + v).join('\n'))}</textarea></label>
        <label class="field wide"><span>SEP categories – one per line as <i>CODE | Name | Frequency | planned per month</i></span><textarea name="sep" rows="8" class="mono small">${esc(tpl.sep.map(s => [s.code, s.name, s.freq, s.perMonth].join(' | ')).join('\n'))}</textarea></label>
      </form></div><div class="modal-foot"><button class="btn x">Cancel</button><button class="btn primary" id="pSave">${isNew ? 'Create project' : 'Save'}</button></div></div>`;
    document.body.appendChild(m);
    $$('.x', m).forEach(b => b.onclick = () => m.remove());
    const f = $('#pForm', m);
    if (isNew) f.tpl.onchange = () => { const t = project(f.tpl.value); f.towns.value = t.towns.map(x => x.name + ' : ' + x.code).join('\n'); f.contractors.value = t.contractors.join('\n');
      f.sep.value = t.sep.map(s => [s.code, s.name, s.freq, s.perMonth].join(' | ')).join('\n'); f.ackDays.value = t.ackDays; f.resolveDays.value = t.resolveDays;
      f.reqResolveDays.value = t.reqResolveDays; f.empResolveDays.value = t.empResolveDays; f.returnDueDay.value = t.returnDueDay; f.warnDays.value = t.warnDays; f.escalation.value = (t.escalation || []).map(e => e.days + ' | ' + e.to).join('\n'); };
    $('#pSave', m).onclick = () => {
      if (!f.name.value.trim() || !f.code.value.trim()) return toast('Name and code are required', 'warn');
      const code = f.code.value.trim().toUpperCase();
      if (db.projects.some(x => x.code === code && x !== p)) return toast('That code is already used', 'warn');
      const towns = f.towns.value.split('\n').map(l => l.split(':')).filter(a => a[0].trim()).map(a => ({ name: a[0].trim(), code: (a[1] || a[0].slice(0, 2)).trim().toUpperCase() }));
      const sep = f.sep.value.split('\n').map(l => l.split('|').map(x => x.trim())).filter(a => a[0]).map(a => ({ code: a[0].toUpperCase(), name: a[1] || a[0], freq: a[2] || '', perMonth: Number(a[3]) || 0 }));
      const escalation = f.escalation.value.split('\n').map(l => l.split('|').map(x => x.trim())).filter(a => a[0] && a[1]).map(a => ({ days: Number(a[0]) || 0, to: a[1] })).sort((a, b) => a.days - b.days);
      const areas = f.repAreas.value.split('\n').map(x => x.trim()).filter(Boolean);
      const registerArea = {}, sepArea = {};
      f.repMap.value.split('\n').map(l => l.split('|').map(x => x.trim())).filter(a => a[0] && a[1]).forEach(([k, v]) => { if (REGISTERS[k]) registerArea[k] = v; else sepArea[k.toUpperCase()] = v; });
      const report = { name: f.repName.value.trim() || 'Weekly client report', title: f.repTitle.value.trim() || f.name.value.trim(), note: f.repNote.value.trim(), areas: areas.length ? areas : DEFAULT_REPORT.areas, registerArea, sepArea,
        defaultArea: (tplOf(tpl).defaultArea && areas.includes(tplOf(tpl).defaultArea)) ? tplOf(tpl).defaultArea : undefined };
      const data = { report, clientId: f.clientId.value, name: f.name.value.trim(), code, start: f.start.value, ackDays: +f.ackDays.value || 7, resolveDays: +f.resolveDays.value || 30,
        reqResolveDays: +f.reqResolveDays.value || 45, empResolveDays: +f.empResolveDays.value || 14, returnDueDay: Math.min(28, +f.returnDueDay.value || 7), warnDays: f.warnDays.value === '' ? 3 : +f.warnDays.value, escalation,
        towns, contractors: f.contractors.value.split('\n').map(x => x.trim()).filter(Boolean), sep };
      if (!towns.length) return toast('Add at least one town', 'warn');
      if (isNew) db.projects.push({ id: 'p' + Date.now(), access: JSON.parse(JSON.stringify(project(f.tpl.value).access)), ...data }); else Object.assign(p, data);
      save(); m.remove(); toast(isNew ? 'Project created' : 'Project saved'); route();
    };
  }

  // ---------- Boot ----------
  window.addEventListener('hashchange', route);
  document.addEventListener('click', e => { if (!e.target.closest('.dropdown')) $$('.menu.open').forEach(m => m.classList.remove('open')); });
  window.addEventListener('online', () => { const n = $('#netState'); if (n) { n.className = 'net on'; n.textContent = 'Online'; } toast('Back online – records synced'); });
  window.addEventListener('offline', () => { const n = $('#netState'); if (n) { n.className = 'net off'; n.textContent = 'Offline – saving on device'; } });
  load();
  if (!db.users || !db.users.some(u => u.id === state.userId)) state.userId = 'u1';
  if (!db.projects.some(p => p.id === state.projectId)) state.projectId = 'all';
  route();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
