/* Stakeholder Engagement Hub – data model, register schemas and demo seed data.
   PROTOTYPE: all data lives in this browser's localStorage. All people, businesses
   and records are fictional demo data generated below. */

const STORE_KEY = 'seh_prototype_v4_real';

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
      { key: 'actionsTaken', label: 'Actions taken', type: 'textarea' },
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
  /* Real Notsi PV data (js/realdata.js) – names removed, see README. */
  const today = isoDate(new Date());
  const M = REAL_DATA.meta;
  const clients = [{ id: 'c1', name: 'Anthem', short: 'Anthem', colour: '#17365d' }];
  const projects = [{
    id: 'p1', clientId: 'c1', name: 'Notsi PV', code: 'NOT', start: M.start,
    towns: [{ name: 'Dealesville', code: 'DV' }, { name: 'Boshof', code: 'BH' }, { name: 'Hertzogville', code: 'HV' }, { name: 'Bloemfontein', code: 'BL' }, { name: 'Other', code: 'OT' }],
    contractors: M.contractors, returnContractors: M.returnContractors, returnsStart: M.returnsStart,
    sep: SEP_DEFAULT, ...clone(DEFAULT_SLA), access: clone(DEFAULT_ACCESS),
    report: { ...clone(DEFAULT_REPORT), name: 'Anthem weekly feedback report', title: 'Notsi PV – Stakeholder Engagement: Anthem bi-weekly feedback meeting',
      note: 'NOTE: SEM online dashboard planned for 2027; improved data capture and real-time client reporting.' }
  }];
  const users = [
    { id: 'u1', name: 'Lizelle', title: 'SEM (admin)', role: 'admin' },
    { id: 'u2', name: 'CLO', title: 'Dealesville', role: 'clo', projectIds: ['p1'], towns: ['Dealesville', 'Other', 'Bloemfontein'] },
    { id: 'u3', name: 'CLO', title: 'Boshof', role: 'clo', projectIds: ['p1'], towns: ['Boshof'] },
    { id: 'u4', name: 'CLO', title: 'Hertzogville', role: 'clo', projectIds: ['p1'], towns: ['Hertzogville'] },
    { id: 'u5', name: 'Site rep', title: 'Venleo', role: 'contractor', projectIds: ['p1'], contractor: 'Venleo' },
    { id: 'u6', name: 'Site rep', title: 'Boldpal', role: 'contractor', projectIds: ['p1'], contractor: 'Boldpal' },
    { id: 'u7', name: 'Client', title: 'Anthem (read-only)', role: 'client', clientId: 'c1' },
    { id: 'u8', name: 'Stakeholder', title: 'public form', role: 'public' }
  ];
  const records = clone(REAL_DATA.records);
  const counters = {};
  Object.keys(records).forEach(k => { counters['p1' + k] = records[k].length; });
  return { version: 4, real: true, clients, projects, users, records, counters, createdAt: today };
}
