/* Stakeholder Engagement Hub – data model, register schemas and demo seed data.
   PROTOTYPE: all data lives in this browser's localStorage. All people, businesses
   and records are fictional demo data generated below. */

const STORE_KEY = 'seh_prototype_v3';

/* Who may submit each form. 'admin' (the SEM) can always submit everything. */
const SUBMIT_ROLES = [['clo', 'CLO'], ['contractor', 'Site contractor'], ['public', 'Public / stakeholders']];
const DEFAULT_ACCESS = {
  engagement: ['clo'],
  grievance: ['clo', 'public'],
  request: ['clo', 'public'],
  employment: ['clo', 'contractor'],
  procurement: ['contractor'],
  headcount: ['contractor'],
  smme: ['clo', 'public']
};
const DEFAULT_SLA = { ackDays: 7, resolveDays: 30, reqResolveDays: 45, empResolveDays: 14, returnDueDay: 7, warnDays: 3,
  escalation: [{ days: 5, to: 'CLO' }, { days: 7, to: 'Lizelle (SEM)' }, { days: 30, to: 'Client manager' }] };

const STATUSES = ['Pending review', 'Open', 'In progress', 'Escalated', 'Closed'];
const CLOSED_STATUSES = ['Closed'];

const SEP_DEFAULT = [ // Lizelle's category list, Dec 2026 (REQ merged into CSR)
  ['CCF', 'Contractors Consultative Forum', 'Monthly', 1],
  ['CON', 'Confidential & Sensitive Matters', 'As required', 0],
  ['CPI', 'Community Progress & Information Meetings (townhall)', 'Monthly per host community', 1],
  ['CSE', 'Complaints, suggestions & enquiries (general community)', 'As received', 0],
  ['CSR', 'Community Support Requests', 'As received', 0],
  ['END', 'Construction-to-operations transition meetings', '3–6 months before COD', 0],
  ['GRV', 'Grievance resolution meetings', 'As required', 0],
  ['HSE', 'Health, Safety & Environmental Awareness Sessions', 'Monthly', 1],
  ['INC', 'Incident-Specific Community Engagement', 'Within 7 days of incident', 0],
  ['JOB', 'Employment, Recruitment & Transport engagements', 'Monthly', 1],
  ['MON', 'Joint Monitoring Site Visits', 'Bi-annually', 0.17],
  ['MUN', 'Tokologo Community Leadership', 'As required', 0],
  ['PLC', 'Project Liaison Committee', 'Quarterly', 0.34],
  ['SMM', 'SMME / Local Business Engagements and Forums', 'Quarterly', 0.34],
  ['SRM', 'Social Responsibility Management', 'As needed', 0],
  ['VUL', 'Vulnerable Groups (victims / GBV / disabled) – FGD', 'Quarterly', 0.34],
  ['WEF', 'Women’s Engagement Forums – FGD', 'Quarterly', 0.34],
  ['WKA', 'Community Walkabouts', 'Min. 3 per week', 12],
  ['YEF', 'Youth Engagement Forums – FGD', 'Quarterly', 0.34]
].map(([code, name, freq, perMonth]) => ({ code, name, freq, perMonth }));

/* Client report template (e.g. Anthem's weekly report). Areas = the client's headings, in print order. */
const RISK_LEVELS = ['Critical', 'High', 'Medium', 'Low'];
const CLIENT_REPORT_OPTS = ['Auto', 'Include', 'Exclude'];
const ANTHEM_AREAS = ['LOCAL EMPLOYMENT & TRANSPORT', 'LOCAL PROCUREMENT', 'CONSTRUCTION IMPACTS', 'STAKEHOLDER ENGAGEMENT, REQUESTS & ENQUIRIES', 'GRIEVANCE MANAGEMENT', 'SOCIAL RESPONSIBILITY'];
const DEFAULT_REPORT = {
  name: 'Weekly client report', title: 'Stakeholder Engagement: weekly feedback', note: '',
  areas: ANTHEM_AREAS,
  registerArea: { grievance: 'GRIEVANCE MANAGEMENT', request: 'SOCIAL RESPONSIBILITY', employment: 'LOCAL EMPLOYMENT & TRANSPORT', procurement: 'LOCAL PROCUREMENT' },
  sepArea: { JOB: 'LOCAL EMPLOYMENT & TRANSPORT', CCF: 'LOCAL EMPLOYMENT & TRANSPORT', SMM: 'LOCAL PROCUREMENT', HSE: 'CONSTRUCTION IMPACTS', INC: 'CONSTRUCTION IMPACTS', MON: 'CONSTRUCTION IMPACTS',
    GRV: 'GRIEVANCE MANAGEMENT', CSR: 'SOCIAL RESPONSIBILITY', SRM: 'SOCIAL RESPONSIBILITY' } // anything else: STAKEHOLDER ENGAGEMENT, REQUESTS & ENQUIRIES
};
const REPORT_FIELDS = [
  { key: 'progress', label: 'Progress this week (client wording)', type: 'textarea', section: 'Client report', table: false },
  { key: 'risks', label: 'Risks', type: 'textarea', section: 'Client report' },
  { key: 'outstanding', label: 'Outstanding issues', type: 'textarea', section: 'Client report' },
  { key: 'actions', label: 'Actions', type: 'textarea', section: 'Client report' },
  { key: 'riskLevel', label: 'Risk level', type: 'select', options: RISK_LEVELS, section: 'Client report', table: true },
  { key: 'reportArea', label: 'Client report heading (blank = default)', type: 'select', options: p => (p.report || DEFAULT_REPORT).areas, section: 'Client report' },
  { key: 'clientReport', label: 'Client report', type: 'select', options: CLIENT_REPORT_OPTS, section: 'Client report', hint: 'Auto = open items + anything updated in the report week' },
  { key: 'lastUpdated', label: 'Last updated', type: 'date', section: 'Client report' }
];

const REQUEST_CATEGORIES = ['Funding', 'Donation', 'Sponsorship', 'Proposal', 'Meeting request', 'Other'];
const GRIEVANCE_CATEGORIES = ['Employment / labour', 'Procurement', 'Safety', 'Environment / dust / noise', 'Conduct of staff', 'Land / access', 'Other'];
const LODGED_CHANNELS = ['Stakeholder form (phone)', 'CLO in person', 'Grievance box', 'Phone call / WhatsApp', 'Meeting', 'Letter / email'];
const SECTORS = ['Construction', 'Transport', 'Catering', 'Cleaning', 'Security', 'Accommodation', 'Retail / supply', 'Plant hire', 'Other'];

/* ---------- Register schemas ----------
   type: text | textarea | date | month | select | number | yesno | photo
   options: array or function(project, db)
   table: show as column; sensitive: hidden from client viewers; public: shown on stakeholder form */
const REGISTERS = {
  engagement: {
    label: 'Stakeholder Engagement', short: 'Engagements', code: 'E', icon: '🤝',
    blurb: 'Meetings, forums, walkabouts and other SEP activities',
    fields: [
      { key: 'date', label: 'Engagement date', type: 'date', required: true, table: true, auto: 'today' },
      { key: 'town', label: 'Town', type: 'select', options: p => p.towns.map(t => t.name), required: true, table: true },
      { key: 'sep', label: 'SEP category', type: 'select', options: p => p.sep.map(s => s.code + ' – ' + s.name), required: true, table: true },
      { key: 'stakeholders', label: 'Stakeholders involved', type: 'text', required: true, table: true },
      { key: 'attendees', label: 'Number of attendees', type: 'number' },
      { key: 'outcomes', label: 'Comments / outcomes', type: 'textarea', table: true },
      { key: 'nextSteps', label: 'Next steps', type: 'textarea' },
      { key: 'owner', label: 'Person responsible', type: 'text' },
      { key: 'evidence', label: 'Evidence (photo of register / minutes)', type: 'photo' }
    ]
  },
  grievance: {
    label: 'Grievance Management', short: 'Grievances', code: 'G', icon: '⚠️', public: true,
    blurb: 'Complaints from community members, workers and businesses',
    publicTitle: 'Report a problem or complaint',
    fields: [
      { key: 'town', label: 'Town', type: 'select', options: p => p.towns.map(t => t.name), required: true, table: true, public: true },
      { key: 'complainant', label: 'Complainant name / group', publicLabel: 'Your name / group', type: 'text', table: true, sensitive: true, public: true, hint: 'Leave blank to stay anonymous' },
      { key: 'phone', label: 'Complainant phone', publicLabel: 'Phone number (for feedback)', type: 'text', sensitive: true, public: true },
      { key: 'category', label: 'What is it about?', type: 'select', options: GRIEVANCE_CATEGORIES, required: true, table: true, public: true },
      { key: 'nature', label: 'Describe the problem', type: 'textarea', required: true, table: true, public: true },
      { key: 'dateOccurred', label: 'When did it happen?', type: 'date', public: true },
      { key: 'dateReported', label: 'Date reported', type: 'date', required: true, table: true, auto: 'today' },
      { key: 'lodged', label: 'Where lodged', type: 'select', options: LODGED_CHANNELS },
      { key: 'dateAck', label: 'Date acknowledged', type: 'date' },
      { key: 'resolution', label: 'Resolution meetings / details', type: 'textarea', sensitive: true },
      { key: 'dateResolved', label: 'Date resolved', type: 'date' },
      { key: 'evidence', label: 'Close-out evidence (photo)', type: 'photo', public: true, publicLabel: 'Photo (optional)' }
    ]
  },
  request: {
    label: 'Community Requests (CSI)', short: 'Requests', code: 'R', icon: '🎁', public: true,
    blurb: 'Requests for funding, donations and sponsorships',
    publicTitle: 'Request support (funding, donation, sponsorship)',
    fields: [
      { key: 'dateReceived', label: 'Date received', type: 'date', required: true, table: true, auto: 'today' },
      { key: 'town', label: 'Town', type: 'select', options: p => p.towns.map(t => t.name), required: true, table: true, public: true },
      { key: 'requester', label: 'Organisation / your name', type: 'text', required: true, table: true, public: true },
      { key: 'phone', label: 'Phone number', type: 'text', sensitive: true, public: true },
      { key: 'category', label: 'Type of request', type: 'select', options: REQUEST_CATEGORIES, required: true, table: true, public: true },
      { key: 'description', label: 'What do you need?', type: 'textarea', required: true, table: true, public: true },
      { key: 'amount', label: 'Amount requested (R)', type: 'number', table: true, public: true },
      { key: 'actions', label: 'Actions taken', type: 'textarea' },
      { key: 'dateClosed', label: 'Date closed', type: 'date' },
      { key: 'evidence', label: 'Application / evidence (photo)', type: 'photo', public: true, publicLabel: 'Photo of letter (optional)' }
    ]
  },
  employment: {
    label: 'Local Employment', short: 'Employment', code: 'L', icon: '👷',
    blurb: 'Labour enquiries and issues raised (not grievances)',
    fields: [
      { key: 'date', label: 'Date', type: 'date', required: true, table: true, auto: 'today' },
      { key: 'town', label: 'Town', type: 'select', options: p => p.towns.map(t => t.name), required: true, table: true },
      { key: 'contractor', label: 'Employer / contractor', type: 'select', options: p => p.contractors, table: true },
      { key: 'issue', label: 'Labour comment / issue', type: 'textarea', required: true, table: true },
      { key: 'owner', label: 'Person responsible', type: 'text', table: true },
      { key: 'nextSteps', label: 'Next steps', type: 'textarea' },
      { key: 'evidence', label: 'Evidence (photo)', type: 'photo' }
    ]
  },
  headcount: {
    label: 'Contractor Monthly Returns', short: 'Headcount', code: 'H', icon: '📋',
    blurb: 'Local employment headcount submitted by each contractor',
    fields: [
      { key: 'month', label: 'Month', type: 'month', required: true, table: true },
      { key: 'contractor', label: 'Contractor', type: 'select', options: p => p.contractors, required: true, table: true },
      { key: 'town', label: 'Town', type: 'select', options: p => p.towns.map(t => t.name), required: true, table: true },
      { key: 'local', label: 'Local workers', type: 'number', required: true, table: true },
      { key: 'nonLocal', label: 'Non-local workers', type: 'number', table: true },
      { key: 'women', label: 'Of local: women', type: 'number', table: true },
      { key: 'youth', label: 'Of local: youth (18–35)', type: 'number', table: true },
      { key: 'localSpend', label: 'Local procurement spend this month (R)', type: 'number', table: true }
    ]
  },
  procurement: {
    label: 'Local Procurement', short: 'Procurement', code: 'P', icon: '🧾',
    blurb: 'Goods and services bought from local SMMEs',
    fields: [
      { key: 'month', label: 'Month', type: 'month', required: true, table: true },
      { key: 'town', label: 'Town', type: 'select', options: p => p.towns.map(t => t.name), required: true, table: true },
      { key: 'contractor', label: 'Contractor', type: 'select', options: p => p.contractors, required: true, table: true },
      { key: 'smme', label: 'SMME / business', type: 'select', options: (p, db) => db.records.smme.filter(s => s.status !== 'Pending review').map(s => s.businessName), required: true, table: true },
      { key: 'goods', label: 'Goods / services procured', type: 'text', required: true, table: true },
      { key: 'value', label: 'Value (R)', type: 'number', required: true, table: true },
      { key: 'comments', label: 'Comments', type: 'textarea' },
      { key: 'evidence', label: 'Evidence (invoice / PO photo)', type: 'photo' }
    ]
  },
  smme: {
    label: 'SMME Register', short: 'SMMEs', code: 'S', icon: '🏪', public: true, practiceWide: true,
    blurb: 'Local micro-entrepreneurs and suppliers (shared across projects)',
    publicTitle: 'Register my business',
    fields: [
      { key: 'businessName', label: 'Business name', type: 'text', required: true, table: true, public: true },
      { key: 'owner', label: 'Owner name', type: 'text', required: true, table: true, sensitive: true, public: true },
      { key: 'phone', label: 'Phone / WhatsApp number', type: 'text', required: true, sensitive: true, public: true },
      { key: 'town', label: 'Town', type: 'select', options: p => p.towns.map(t => t.name), required: true, table: true, public: true },
      { key: 'sector', label: 'Type of business', type: 'select', options: SECTORS, required: true, table: true, public: true },
      { key: 'services', label: 'What do you sell or do?', type: 'textarea', table: true, public: true },
      { key: 'employees', label: 'How many people work for you?', type: 'number', table: true, public: true },
      { key: 'womenOwned', label: 'Women-owned?', type: 'yesno', table: true, public: true },
      { key: 'youthOwned', label: 'Youth-owned (under 35)?', type: 'yesno', table: true, public: true },
      { key: 'cipc', label: 'CIPC / CSD number (if you have one)', type: 'text', public: true },
      { key: 'evidence', label: 'Photo of business / documents', type: 'photo', public: true, publicLabel: 'Photo (optional)' }
    ]
  }
};
['engagement', 'grievance', 'request', 'employment'].forEach(k => {
  const ev = REGISTERS[k].fields.findIndex(f => f.type === 'photo');
  REGISTERS[k].fields.splice(ev < 0 ? REGISTERS[k].fields.length : ev, 0, ...REPORT_FIELDS.map(f => ({ ...f })));
});
const REGISTER_ORDER = ['engagement', 'grievance', 'request', 'employment', 'procurement', 'headcount', 'smme'];

/* ---------- Seeded random for repeatable demo data ---------- */
function clone(o) { return JSON.parse(JSON.stringify(o)); }
function rng(seed) { return () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }; }

function isoDate(d) { return d.toISOString().slice(0, 10); }
function addDays(iso, n) { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return isoDate(d); }

function buildSeed() {
  const R = rng(42);
  const pick = a => a[Math.floor(R() * a.length)];
  const int = (a, b) => a + Math.floor(R() * (b - a + 1));
  const today = isoDate(new Date());

  const clients = [
    { id: 'c1', name: 'Demo Solar Developer (Pty) Ltd', short: 'Demo Solar', colour: '#0f766e' },
    { id: 'c2', name: 'Demo Wind Energy Co.', short: 'Demo Wind', colour: '#7c3aed' }
  ];
  const projects = [
    { id: 'p1', clientId: 'c1', name: 'Notsi PV', code: 'NOT', start: '2026-05-01',
      towns: [{ name: 'Dealesville', code: 'DV' }, { name: 'Boshof', code: 'BO' }, { name: 'Hertzogville', code: 'HZ' }],
      contractors: ['Contractor A (EPC)', 'Contractor B (Civils)', 'Contractor C (Electrical)', 'Contractor D (Security)', 'Contractor E (Transport)'],
      sep: SEP_DEFAULT, ...clone(DEFAULT_SLA), access: clone(DEFAULT_ACCESS) },
    { id: 'p2', clientId: 'c1', name: 'Boshof BESS', code: 'BBS', start: '2026-08-01',
      towns: [{ name: 'Boshof', code: 'BO' }, { name: 'Dealesville', code: 'DV' }],
      contractors: ['Contractor A (EPC)', 'Contractor F (Battery systems)'],
      sep: SEP_DEFAULT, ...clone(DEFAULT_SLA), access: clone(DEFAULT_ACCESS) },
    { id: 'p3', clientId: 'c2', name: 'Karee Wind Farm', code: 'KWF', start: '2026-06-01',
      towns: [{ name: 'Loeriesfontein', code: 'LF' }, { name: 'Brandvlei', code: 'BV' }],
      contractors: ['Contractor G (Turbines)', 'Contractor H (Roads)', 'Contractor I (Catering)'],
      sep: SEP_DEFAULT, ...clone(DEFAULT_SLA), ackDays: 5, resolveDays: 21, access: clone(DEFAULT_ACCESS),
      escalation: [{ days: 3, to: 'CLO' }, { days: 5, to: 'Lizelle (SEM)' }, { days: 21, to: 'Client manager' }] }
  ];
  projects[0].report = { ...clone(DEFAULT_REPORT), name: 'Anthem weekly feedback report', title: 'Notsi PV – Stakeholder Engagement: Anthem bi-weekly feedback meeting',
    note: 'NOTE: SEM online dashboard planned for 2027; improved data capture and real-time client reporting.' };
  projects[1].report = { ...clone(DEFAULT_REPORT), name: 'Demo Solar monthly report', title: 'Boshof BESS – Stakeholder Engagement monthly summary' };
  projects[2].report = { ...clone(DEFAULT_REPORT), name: 'Demo Wind fortnightly report', title: 'Karee Wind Farm – Community & stakeholder update',
    areas: ['EMPLOYMENT', 'PROCUREMENT', 'COMMUNITY & STAKEHOLDERS', 'GRIEVANCES', 'CSI'],
    registerArea: { grievance: 'GRIEVANCES', request: 'CSI', employment: 'EMPLOYMENT', procurement: 'PROCUREMENT' },
    sepArea: { JOB: 'EMPLOYMENT', CCF: 'EMPLOYMENT', SMM: 'PROCUREMENT', GRV: 'GRIEVANCES', CSR: 'CSI', SRM: 'CSI' } };
  projects[2].access.procurement = ['clo', 'contractor']; // example: this client lets CLOs log procurement too

  const users = [
    { id: 'u1', name: 'Lizelle', title: 'SEM (admin)', role: 'admin' },
    { id: 'u2', name: 'Thabo', title: 'CLO – Dealesville & Boshof', role: 'clo', projectIds: ['p1'], towns: ['Dealesville', 'Boshof'] },
    { id: 'u3', name: 'Lerato', title: 'CLO – Hertzogville & Boshof BESS', role: 'clo', projectIds: ['p1', 'p2'], towns: ['Hertzogville', 'Boshof'] },
    { id: 'u4', name: 'Site rep', title: 'Contractor A (EPC)', role: 'contractor', projectIds: ['p1', 'p2'], contractor: 'Contractor A (EPC)' },
    { id: 'u5', name: 'Site rep', title: 'Contractor D (Security)', role: 'contractor', projectIds: ['p1'], contractor: 'Contractor D (Security)' },
    { id: 'u6', name: 'Client', title: 'Demo Solar (read-only)', role: 'client', clientId: 'c1' },
    { id: 'u7', name: 'Client', title: 'Demo Wind (read-only)', role: 'client', clientId: 'c2' },
    { id: 'u8', name: 'Stakeholder', title: 'public form', role: 'public' }
  ];

  const records = { engagement: [], grievance: [], request: [], employment: [], procurement: [], headcount: [], smme: [] };
  const counters = {};
  const nextRef = (proj, reg, townCode) => {
    const k = proj.id + reg; counters[k] = (counters[k] || 0) + 1;
    return `${proj.code}-${REGISTERS[reg].code}-${townCode}-${String(counters[k]).padStart(3, '0')}`;
  };
  let uid = 1;
  const add = (reg, proj, town, rec, source = 'CLO') => {
    records[reg].push({ id: 'r' + (uid++), projectId: proj ? proj.id : null, ref: nextRef(proj || projects[0], reg, town.code),
      source, createdAt: rec._created || today, ...rec, _created: undefined });
  };

  const firstNames = ['Thabo', 'Lerato', 'Kgomotso', 'Pule', 'Dineo', 'Tumelo', 'Boitumelo', 'Neo', 'Mpho', 'Karabo', 'Refilwe', 'Sipho', 'Anele', 'Johan', 'Elna', 'Pieter'];
  const lastNames = ['Molefe', 'Mokoena', 'Seleka', 'Motaung', 'Khumalo', 'Tau', 'Nkosi', 'Mahlangu', 'van Wyk', 'Botha', 'Sello', 'Moloi'];
  const person = () => pick(firstNames) + ' ' + pick(lastNames);
  const bizPre = ['Kgotso', 'Tshepo', 'Re a Gola', 'Bokamoso', 'Masego', 'Pula', 'Thuso', 'Karoo', 'Lesedi', 'Itumeleng', 'Ditlou', 'Vaal'];
  const bizSuf = { Construction: 'Builders', Transport: 'Taxi Services', Catering: 'Catering', Cleaning: 'Cleaning Services', Security: 'Security', Accommodation: 'Guest House', 'Retail / supply': 'Trading', 'Plant hire': 'Plant Hire', Other: 'Enterprises' };

  // SMMEs (practice-wide)
  const smmeNames = new Set();
  for (let i = 0; i < 38; i++) {
    const proj = i < 30 ? (i % 4 === 3 ? projects[1] : projects[0]) : projects[2];
    const town = pick(proj.towns); const sector = pick(SECTORS);
    let name; do { name = pick(bizPre) + ' ' + bizSuf[sector]; } while (smmeNames.has(name) && smmeNames.size < 90);
    if (smmeNames.has(name)) name += ' ' + (i + 1); smmeNames.add(name);
    const created = addDays(proj.start, int(0, 190));
    add('smme', proj, town, { _created: created, businessName: name, owner: person(), phone: '07' + int(10000000, 99999999),
      town: town.name, sector, services: sector + ' services for local projects', employees: int(1, 12),
      womenOwned: R() < 0.45 ? 'Yes' : 'No', youthOwned: R() < 0.4 ? 'Yes' : 'No', cipc: R() < 0.6 ? '2019/' + int(100000, 999999) + '/07' : '',
      status: i > 34 ? 'Pending review' : 'Closed', statusLabelOverride: true }, i > 34 ? 'Stakeholder' : 'CLO');
  }
  records.smme.forEach(s => { if (s.status === 'Closed') s.status = 'Verified'; delete s.statusLabelOverride; });
  const verifiedSmme = records.smme.filter(s => s.status === 'Verified');

  const stakeholderSets = ['Local Municipality – councillors', 'Ward committee', 'Community members (open meeting)', 'Local SMMEs', 'Youth forum members',
    'Women’s forum', 'Traditional / community leaders', 'Contractor site managers', 'Directly affected landowner', 'Local police & emergency services', 'School principals'];
  const outcomeText = {
    CPI: 'Project progress shared; community asked about job opportunities and timelines.',
    CCF: 'Contractors reported local hiring figures; agreed on transport for local workers.',
    HSE: 'Dust and speed-limit awareness session held; road crossing points explained.',
    JOB: 'Recruitment process explained; CVs collected and database registration assisted.',
    WKA: 'Walkabout in town; informal concerns noted about truck traffic.',
    PLC: 'PLC meeting held; minutes and attendance register signed.',
    SMM: 'SMME workshop on supplier registration and compliance documents.',
    MUN: 'Municipal engagement on procurement process and local SMME protection.',
    VUL: 'Focus group with the victim empowerment centre and disability centre.',
    CSE: 'Community enquiry answered by the CLO.',
    SRM: 'Community outreach: donations delivered to the eldercare centre.',
    WEF: 'Women’s forum discussed employment of women on site.',
    YEF: 'Youth forum on learnerships and skills programmes.',
    GRV: 'Grievance resolution meeting held with complainant and contractor.',

    MON: 'Joint site monitoring visit with community representatives.'
  };
  const sepWeights = ['WKA', 'WKA', 'WKA', 'WKA', 'CPI', 'CPI', 'CCF', 'HSE', 'JOB', 'JOB', 'PLC', 'SMM', 'MUN', 'VUL', 'WEF', 'YEF', 'GRV', 'CSE', 'MON', 'SRM'];

  projects.forEach((proj, pi) => {
    const months = Math.max(1, Math.round((new Date(today) - new Date(proj.start)) / (30 * 864e5)));
    const nEng = [95, 30, 45][pi], nGrv = [14, 4, 7][pi], nReq = [16, 4, 6][pi], nEmp = [24, 6, 10][pi], nProc = [26, 6, 12][pi];
    const span = Math.round((new Date(today) - new Date(proj.start)) / 864e5);
    for (let i = 0; i < nEng; i++) {
      const code = pick(sepWeights); const sep = proj.sep.find(s => s.code === code); const town = pick(proj.towns);
      const date = addDays(proj.start, int(0, span));
      const closed = date < addDays(today, -21) || R() < 0.5;
      add('engagement', proj, town, { _created: date, date, town: town.name, sep: sep.code + ' – ' + sep.name,
        stakeholders: code === 'WKA' ? 'Community members (walkabout)' : pick(stakeholderSets), attendees: code === 'WKA' ? int(3, 15) : int(6, 60),
        outcomes: outcomeText[code] || 'Engagement held and recorded.', nextSteps: R() < 0.5 ? 'Feedback at next community meeting.' : '',
        owner: 'CLO ' + town.name, status: closed ? 'Closed' : pick(['Open', 'In progress']) });
    }
    for (let i = 0; i < nGrv; i++) {
      const town = pick(proj.towns); const rep = addDays(proj.start, int(10, span));
      const ack = R() < 0.85 ? addDays(rep, int(0, proj.ackDays + 3)) : '';
      const old = rep < addDays(today, -40);
      const status = old && R() < 0.85 ? 'Closed' : pick(['Open', 'In progress', 'Escalated', 'Closed']);
      const anon = R() < 0.25;
      const cat = pick(GRIEVANCE_CATEGORIES);
      const natures = {
        'Employment / labour': 'Workers report unhappiness with wage rates and payment dates.',
        'Procurement': 'Local business says it was not given a chance to quote.',
        'Safety': 'Trucks speeding through town near the school.',
        'Environment / dust / noise': 'Dust from site road affecting nearby houses.',
        'Conduct of staff': 'Complaint about the behaviour of a security guard.',
        'Land / access': 'Farm gate left open by contractor vehicles.',
        'Other': 'General concern about project communication.'
      };
      add('grievance', proj, town, { _created: rep, town: town.name, complainant: anon ? '' : (R() < 0.5 ? 'Community group' : person()),
        phone: anon ? '' : '07' + int(10000000, 99999999), category: cat, nature: natures[cat], dateOccurred: addDays(rep, -int(0, 4)), dateReported: rep,
        lodged: pick(LODGED_CHANNELS), dateAck: ack, resolution: status === 'Closed' ? 'Resolved in meeting with complainant and contractor; outcome accepted.' : 'Investigation under way with contractor.',
        dateResolved: status === 'Closed' ? addDays(rep, int(3, proj.resolveDays + 15)) : '', status }, anon ? 'Stakeholder' : pick(['CLO', 'CLO', 'Stakeholder']));
    }
    const reqDesc = ['NPO request to support a youth sports day', 'School request for help with stationery', 'Crèche request for a donation of building materials',
      'Church request for sponsorship of a community event', 'Clinic garden project funding proposal', 'Old-age home request for blankets'];
    for (let i = 0; i < nReq; i++) {
      const town = pick(proj.towns); const d = addDays(proj.start, int(10, span)); const closed = d < addDays(today, -45) && R() < 0.8;
      add('request', proj, town, { _created: d, dateReceived: d, town: town.name, requester: pick(['Bokamoso NPO', 'Ikageng Primary School', 'Thusong Crèche', 'Lesedi Youth Club', 'Masego Old Age Home', 'Tshwaraganang Church']),
        phone: '07' + int(10000000, 99999999), category: pick(REQUEST_CATEGORIES), description: pick(reqDesc), amount: int(2, 60) * 1000,
        actions: closed ? 'Reviewed by SEM; response sent via CLO.' : 'Submitted to SEM for review.', dateClosed: closed ? addDays(d, int(10, 40)) : '',
        status: closed ? 'Closed' : pick(['Open', 'In progress', 'Escalated']) }, R() < 0.4 ? 'Stakeholder' : 'CLO');
    }
    const issues = ['Community asked when the next recruitment round opens.', 'Concern that non-local workers are being hired for general labour.',
      'Transport for local workers not arriving on time.', 'Request for more women to be employed on site.', 'Questions about contract end dates for general workers.'];
    for (let i = 0; i < nEmp; i++) {
      const town = pick(proj.towns); const d = addDays(proj.start, int(5, span));
      add('employment', proj, town, { _created: d, date: d, town: town.name, contractor: pick(proj.contractors), issue: pick(issues), owner: 'CLO ' + town.name,
        nextSteps: 'Raise at next Contractors Consultative Forum.', status: d < addDays(today, -30) ? 'Closed' : pick(['Open', 'In progress', 'Closed']) });
    }
    const goods = ['Road sign installation', 'Taxi transport for workers', 'Catering for site staff', 'Fencing materials', 'Cleaning of site offices', 'Security guards', 'Plant hire – TLB', 'Accommodation for staff'];
    for (let i = 0; i < nProc; i++) {
      const town = pick(proj.towns); const d = addDays(proj.start, int(20, span)); const sm = pick(verifiedSmme);
      add('procurement', proj, town, { _created: d, month: d.slice(0, 7), town: town.name, contractor: pick(proj.contractors), smme: sm.businessName,
        goods: pick(goods), value: int(8, 400) * 1000, comments: '', status: R() < 0.8 ? 'Closed' : 'In progress' });
    }
    // monthly contractor returns
    const curMonth = today.slice(0, 7);
    for (let m = 0; m < months + 1; m++) {
      const dm = new Date(proj.start + 'T00:00:00Z'); dm.setUTCMonth(dm.getUTCMonth() + m);
      const mon = isoDate(dm).slice(0, 7);
      if (mon >= curMonth) break; // current month's return not yet due
      const lastMonth = (() => { const d = new Date(curMonth + '-01T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() - 1); return isoDate(d).slice(0, 7); })();
      proj.contractors.forEach((c, ci) => {
        if (mon === lastMonth && ((pi === 0 && ci === 3) || (pi === 2 && ci === 2))) return; // late returns, to show the flag
        if (mon === lastMonth && pi === 0 && ci === 1) { /* submitted, waiting for review */ }
        const town = proj.towns[ci % proj.towns.length];
        const local = Math.max(0, Math.round((ci === 0 ? 40 : 12) * Math.min(1, (m + 1) / 4) + int(-3, 6)));
        add('headcount', proj, town, { _created: mon + '-28', month: mon, contractor: c, town: town.name, local, nonLocal: int(2, ci === 0 ? 25 : 8),
          women: Math.round(local * (0.2 + R() * 0.2)), youth: Math.round(local * (0.4 + R() * 0.25)), localSpend: int(20, 300) * 1000,
          status: mon === lastMonth && pi === 0 && ci === 1 ? 'Pending review' : 'Closed' }, 'Contractor');
      });
    }
  });

  // a few pending stakeholder submissions for the review queue
  const p1 = projects[0];
  add('grievance', p1, p1.towns[2], { town: 'Hertzogville', complainant: '', phone: '', category: 'Environment / dust / noise', nature: 'Dust from the trucks is covering our washing and the spaza shop every day.',
    dateOccurred: addDays(today, -2), dateReported: today, lodged: 'Stakeholder form (phone)', status: 'Pending review' }, 'Stakeholder');
  add('request', p1, p1.towns[0], { dateReceived: addDays(today, -1), town: 'Dealesville', requester: 'Re a Gola Soccer Club', phone: '0721234567', category: 'Sponsorship',
    description: 'Kit and transport for the under-15 team to play in the district league.', amount: 15000, status: 'Pending review' }, 'Stakeholder');

  add('grievance', p1, p1.towns[0], { town: 'Dealesville', complainant: 'Kgomotso Seleka', phone: '0731112233', category: 'Employment / labour',
    nature: 'Says he was promised a general worker position and then replaced by someone from outside town.', dateOccurred: addDays(today, -29), dateReported: addDays(today, -28),
    lodged: 'CLO in person', dateAck: addDays(today, -27), resolution: 'Meeting with Contractor B arranged.', status: 'In progress' }, 'CLO');
  add('grievance', p1, p1.towns[1], { town: 'Boshof', complainant: 'Boshof taxi association', phone: '0824445566', category: 'Safety',
    nature: 'Abnormal load trucks blocking the taxi rank in the mornings.', dateOccurred: addDays(today, -6), dateReported: addDays(today, -5),
    lodged: 'Phone call / WhatsApp', status: 'Open' }, 'CLO');
  add('employment', p1, p1.towns[0], { date: addDays(today, -12), town: 'Dealesville', contractor: 'Contractor A (EPC)', issue: 'Workers ask for payslips to be issued on time.',
    owner: 'Contractor A HR', nextSteps: 'Contractor to confirm payslip dates.', status: 'Open' }, 'Contractor');
  add('procurement', p1, p1.towns[0], { month: today.slice(0, 7), town: 'Dealesville', contractor: 'Contractor A (EPC)', smme: verifiedSmme[0].businessName,
    goods: 'Catering for site induction', value: 18500, comments: '', status: 'Pending review' }, 'Contractor');

  // Items written up for this week's client report (fictional, modelled on a real weekly report)
  const wk = n => addDays(today, -n);
  const sepOf = c => { const x = p1.sep.find(s => s.code === c); return x.code + ' – ' + x.name; };
  add('employment', p1, p1.towns[0], { date: wk(9), town: 'Dealesville', contractor: 'Contractor B (Civils)', issue: 'Subcontractors recruiting labour through SMMEs, bypassing the agreed local recruitment desk.',
    owner: 'SEM', status: 'Open', progress: 'Recruitment desk reports recruitment bypass and alleged poaching of workers after onboarding.', risks: 'Labour unrest; inconsistent wages and benefits; duplicated onboarding costs.',
    outstanding: 'Evidence of specific cases; compliance across 26 SMMEs.', actions: 'Recruitment desk to document cases and audit SMMEs; EPC to enforce site instruction.', riskLevel: 'High', lastUpdated: wk(1) }, 'CLO');
  add('employment', p1, p1.towns[1], { date: wk(20), town: 'Boshof', contractor: 'Contractor E (Transport)', issue: 'Worker transport from Boshof: taxi compliance checks disputed.',
    owner: 'CLO Boshof', status: 'In progress', progress: 'Boshof recruitment under way (20+ employed); daily taxi transport in place.', risks: 'Transport not reaching site on time.',
    outstanding: 'Passenger numbers and taxi compliance not verified.', actions: 'CLO and HSE to verify and resolve outstanding transport issues.', riskLevel: 'Medium', lastUpdated: wk(3) }, 'CLO');
  add('grievance', p1, p1.towns[2], { town: 'Hertzogville', complainant: 'Farm owner (S322 road)', phone: '0825550101', category: 'Environment / dust / noise',
    nature: 'Dust from construction traffic on the gravel road affecting crops and the farmhouse.', dateOccurred: wk(12), dateReported: wk(11), lodged: 'Letter / email', dateAck: wk(10),
    status: 'Escalated', reportArea: 'CONSTRUCTION IMPACTS', riskLevel: 'Critical', lastUpdated: wk(3),
    progress: 'Dust complaint escalated; daily watering on non-rainy days instructed. Further complaint received.', risks: 'Critical regulatory, health, environmental and reputational risks.',
    outstanding: 'No verified dust suppression evidence or formal written reply.', actions: 'EPC/HSE to verify watering, issue formal response and corrective plan.' }, 'CLO');
  add('grievance', p1, p1.towns[0], { town: 'Dealesville', complainant: 'Group of farmers', phone: '0825550102', category: 'Land / access',
    nature: 'Road deteriorating under construction traffic; farmers threaten a damages claim.', dateOccurred: wk(25), dateReported: wk(24), lodged: 'Meeting', dateAck: wk(23),
    status: 'Escalated', reportArea: 'CONSTRUCTION IMPACTS', riskLevel: 'High', lastUpdated: wk(1),
    progress: 'Road grievance re-escalated; a farmer threatened a R5m claim if the road condition does not improve.', risks: 'Potential litigation, agricultural losses, road safety and construction disruption.',
    outstanding: 'Road rehabilitation plan and written feedback.', actions: 'EPC to inspect road urgently and refer threatened claim to legal.' }, 'CLO');
  add('engagement', p1, p1.towns[0], { date: wk(2), town: 'Dealesville', sep: sepOf('PLC'), stakeholders: 'PLC members', attendees: 14, outcomes: 'PLC structure and compliance reviewed.',
    owner: 'SEM', status: 'Open', progress: 'PLC structure and compliance rectification planned for Q1 2027.', risks: 'Representation and governance gaps.', outstanding: 'PLC rectification before next meeting.',
    actions: 'Complete corrective actions before the next PLC meeting.', lastUpdated: wk(2) });
  add('engagement', p1, p1.towns[1], { date: wk(9), town: 'Boshof', sep: sepOf('SMM'), stakeholders: 'Local SMMEs', attendees: 177, outcomes: 'SMME Open Day: 177 participants, including 151 SMMEs.',
    owner: 'SEM', status: 'Closed', clientReport: 'Include', progress: 'SMME Open Day: 177 participants, including 151 SMMEs (carry-forward highlight).', actions: 'Feedback survey results to be shared in January.' });
  add('engagement', p1, p1.towns[1], { date: wk(4), town: 'Boshof', sep: sepOf('SRM'), stakeholders: 'Eldercare centre', attendees: 40, outcomes: 'Donations delivered to the eldercare centre.',
    owner: 'SEM', status: 'Closed', progress: 'Community outreach – donations and support to the eldercare centre in Boshof.', outstanding: 'Will continue to support where possible.' });
  add('engagement', p1, p1.towns[0], { date: wk(3), town: 'Dealesville', sep: sepOf('CON'), stakeholders: 'Local organisation', outcomes: 'Sensitive enquiry referred to the client.',
    owner: 'Client', status: 'Escalated', clientReport: 'Include', progress: 'Sensitive enquiry remains with the client for review.', outstanding: 'Client response outstanding.', actions: 'Client to review and respond; handle confidentially.' });

  return { version: 3, clients, projects, users, records, counters, createdAt: today };
}
