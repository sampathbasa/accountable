// Sample data shared by all three mockups. "Today" is Wednesday 9 December 2026.
// Figures are consistent with each other: stage totals, funnel, charts and cards add up.

const TODAY = '2026-12-09';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const REVENUE_WON = [38600, 52200, 45000, 61300, 74500, 58900, 83100, 92400, 79000, 108000, 121000, 46200];
const DEALS_WON = [2, 3, 3, 3, 4, 3, 4, 4, 3, 5, 5, 2];
const DEALS_LOST = [1, 1, 1, 1, 2, 1, 1, 2, 1, 2, 1, 1];

const STAGES = [
  { key: 'new', name: 'New', prob: 10, color: '#06D6A0', ink: '#037E5E', tint: 'rgba(6,214,160,0.20)' },
  { key: 'qualified', name: 'Qualified', prob: 25, color: '#FFC145', ink: '#8C6A25', tint: 'rgba(255,193,69,0.25)' },
  { key: 'proposal', name: 'Proposal', prob: 50, color: '#F78C6B', ink: '#A35C46', tint: 'rgba(247,140,107,0.20)' },
  { key: 'negotiation', name: 'Negotiation', prob: 75, color: '#118AB2', ink: '#0E789A', tint: 'rgba(17,138,178,0.15)' },
  { key: 'won', name: 'Won', prob: 100, color: '#073B4C', ink: '#073B4C', tint: '#073B4C' },
  { key: 'lost', name: 'Lost', prob: 0, color: '#9DB0B6', ink: '#073B4C', tint: 'rgba(157,176,182,0.25)' },
];

const DEALS = {
  new: [
    ['Reporting add-on', 'Ostrander Capital', 12000, '2027-02-20'],
    ['Route planner pilot', 'Kestrel Logistics', 18500, '2027-03-05'],
    ['Patient intake forms', 'Brightwater Health', 24000, '2027-02-12'],
    ['Timetable module', 'Thornbury College', 9800, '2027-03-18'],
    ['Practice management suite', 'Alder & Finch', 31000, '2027-04-01'],
    ['Supplier portal', 'Northgate Foods', 22700, '2027-03-12'],
    ['Loyalty analytics', 'Veloria Retail', 30000, '2027-04-15'],
  ],
  qualified: [
    ['Broker dashboard', 'Pellham Insurance', 45000, '2027-01-30'],
    ['Learning platform', 'Larkspur Academy', 28000, '2027-01-22'],
    ['Shop-floor tracking', 'Meridale Manufacturing', 52000, '2027-02-10'],
    ['Data warehouse setup', 'Ridgeway Labs', 19500, '2026-11-28'],
    ['Fraud alerts', 'Copperline Bank', 38500, '2027-02-26'],
    ['Document workflow', 'Fenwick & Doyle', 29000, '2027-01-15'],
  ],
  proposal: [
    ['Driver app rollout', 'Halvorsen Freight', 64000, '2027-01-08'],
    ['Scheduling upgrade', 'Brightwater Health', 41000, '2026-12-19'],
    ['POS analytics', 'Corvane Retail Group', 22500, '2026-12-05'],
    ['Core banking connector', 'Copperline Bank', 88000, '2027-01-28'],
    ['Asset inspections', 'Saltmarsh Energy', 35500, '2026-12-22'],
    ['Admissions portal', 'Thornbury College', 27000, '2027-01-12'],
    ['Warehouse scanning', 'Kestrel Logistics', 40000, '2026-12-30'],
  ],
  negotiation: [
    ['Platform licence', 'Ostrander Capital', 96000, '2026-12-18'],
    ['Fleet analytics', 'Halvorsen Freight', 54000, '2026-11-30'],
    ['Claims portal', 'Pellham Insurance', 38000, '2026-12-06'],
    ['ERP connector', 'Northgate Foods', 47000, '2026-12-16'],
    ['Client portal', 'Alder & Finch', 30000, '2026-12-23'],
  ],
  won: [
    ['Quality module', 'Meridale Manufacturing', 28400, '2026-12-08'],
    ['Store reporting', 'Veloria Retail', 17800, '2026-12-03'],
    ['Audit trail add-on', 'Copperline Bank', 32000, '2026-11-26'],
    ['Parent app', 'Larkspur Academy', 18500, '2026-11-19'],
    ['Field service app', 'Saltmarsh Energy', 26000, '2026-11-12'],
    ['E-signature', 'Fenwick & Doyle', 21500, '2026-11-06'],
    ['Tracking API', 'Kestrel Logistics', 23000, '2026-11-03'],
    ['Lab inventory', 'Ridgeway Labs', 24000, '2026-10-28'],
    ['Forecasting', 'Northgate Foods', 19000, '2026-10-21'],
    ['Staff rostering', 'Brightwater Health', 31000, '2026-10-15'],
    ['Library system', 'Thornbury College', 16000, '2026-10-08'],
    ['Policy renewals', 'Pellham Insurance', 18000, '2026-10-02'],
  ],
  lost: [
    ['Inventory sync', 'Corvane Retail Group', 58000, '2026-12-01'],
    ['Emissions reporting', 'Saltmarsh Energy', 34000, '2026-11-17'],
    ['Click and collect', 'Veloria Retail', 72000, '2026-10-30'],
    ['Time tracking', 'Alder & Finch', 23000, '2026-10-12'],
  ],
};

// Deals reaching each stage in the last 12 months (concern 5 in spec.md).
const FUNNEL = [
  { key: 'new', deals: 81, value: 2703200 },
  { key: 'qualified', deals: 72, value: 2475200 },
  { key: 'proposal', deals: 62, value: 2053200 },
  { key: 'negotiation', deals: 50, value: 1405200 },
  { key: 'won', deals: 41, value: 860200 },
];

const FOLLOW_UPS = [
  { date: '2026-12-02', text: 'Send revised pricing', who: 'Fleet analytics', org: 'Halvorsen Freight', kind: 'deal' },
  { date: '2026-12-04', text: 'Call back about the security review', who: 'Marcus Webb', org: 'Brightwater Health', kind: 'contact' },
  { date: '2026-12-07', text: 'Ask for pilot feedback', who: 'Learning platform', org: 'Larkspur Academy', kind: 'deal' },
  { date: '2026-12-08', text: 'Chase the signed order form', who: 'Claims portal', org: 'Pellham Insurance', kind: 'deal' },
  { date: '2026-12-10', text: 'Demo for the finance team', who: 'Platform licence', org: 'Ostrander Capital', kind: 'deal' },
  { date: '2026-12-11', text: 'Check in after the trial', who: 'Hannah Lindqvist', org: 'Fenwick & Doyle', kind: 'contact' },
  { date: '2026-12-14', text: 'Send the logistics case study', who: 'Warehouse scanning', org: 'Kestrel Logistics', kind: 'deal' },
  { date: '2026-12-15', text: 'Renewal call', who: 'Tomás Reyes', org: 'Meridale Manufacturing', kind: 'contact' },
  { date: '2026-12-15', text: 'Confirm who signs for legal', who: 'ERP connector', org: 'Northgate Foods', kind: 'deal' },
  { date: '2026-12-16', text: 'Book the onsite visit', who: 'Asset inspections', org: 'Saltmarsh Energy', kind: 'deal' },
];

const RECENT = [
  { when: 'Today 11:20', type: 'stage', text: 'Moved from Proposal to Negotiation', who: 'Platform licence', org: 'Ostrander Capital' },
  { when: 'Today 09:45', type: 'call', text: 'Agreed the licence count. Legal review next week.', who: 'Dana Okafor', org: 'Ostrander Capital' },
  { when: 'Yesterday 16:10', type: 'won', text: 'Moved from Negotiation to Won', who: 'Quality module', org: 'Meridale Manufacturing' },
  { when: 'Yesterday 14:30', type: 'email', text: 'Sent the proposal and the rollout plan.', who: 'Grace Mbeki', org: 'Saltmarsh Energy' },
  { when: 'Yesterday 10:05', type: 'note', text: 'Budget moves to Q1 unless we match the current supplier on price.', who: 'Priya Natarajan', org: 'Halvorsen Freight' },
  { when: '7 Dec 15:40', type: 'stage', text: 'Moved from Qualified to Proposal', who: 'Warehouse scanning', org: 'Kestrel Logistics' },
  { when: '7 Dec 11:00', type: 'call', text: 'Walked through the ERP connector scope.', who: 'Owen Pryce', org: 'Northgate Foods' },
];

// ---------- helpers ----------

const sum = (a) => a.reduce((x, y) => x + y, 0);
const stage = (key) => STAGES.find((s) => s.key === key);
const isLate = (key, close) => ['new', 'qualified', 'proposal', 'negotiation'].includes(key) && close < TODAY;
const isOverdue = (date) => date < TODAY;

function money(n) {
  return 'US$' + Math.round(n).toLocaleString('en-US');
}
function moneyShort(n) {
  if (n >= 1e6) return 'US$' + (n / 1e6).toFixed(n >= 1e7 ? 0 : 2).replace(/\.?0+$/, '') + 'M';
  if (n >= 1e3) return 'US$' + (n / 1e3).toFixed(n >= 1e5 ? 0 : 1).replace(/\.0$/, '') + 'k';
  return 'US$' + n;
}
function shortDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return d + ' ' + MONTHS[m - 1] + (y !== 2026 ? ' ' + y : '');
}
function stageTotals(key) {
  const rows = DEALS[key];
  const value = sum(rows.map((r) => r[2]));
  return { count: rows.length, value, expected: (value * stage(key).prob) / 100 };
}
const OPEN = ['new', 'qualified', 'proposal', 'negotiation'];
const openValue = sum(OPEN.map((k) => stageTotals(k).value));
const openExpected = sum(OPEN.map((k) => stageTotals(k).expected));
const openCount = sum(OPEN.map((k) => stageTotals(k).count));

// Line chart with an area fill. Returns an SVG string.
function lineChart({ w = 760, h = 240, values = REVENUE_WON, labels = MONTHS, max = 130000, ticks = [0, 40000, 80000, 120000],
  stroke = '#06D6A0', fill = '#06D6A0', grid = 'rgba(7,59,76,0.08)', text = 'rgba(7,59,76,0.6)', dot = '#073B4C', id = 'g' }) {
  const L = 64, R = 16, T = 16, B = 32;
  const x = (i) => L + (i * (w - L - R)) / (values.length - 1);
  const y = (v) => T + (1 - v / max) * (h - T - B);
  const pts = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`);
  let s = `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="Revenue won by month">`;
  s += `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${fill}" stop-opacity="0.35"/><stop offset="1" stop-color="${fill}" stop-opacity="0"/></linearGradient></defs>`;
  ticks.forEach((t) => {
    s += `<line x1="${L}" x2="${w - R}" y1="${y(t)}" y2="${y(t)}" stroke="${grid}"/>`;
    s += `<text x="${L - 10}" y="${y(t) + 4}" text-anchor="end" class="axis" fill="${text}">${t ? moneyShort(t) : 'US$0'}</text>`;
  });
  labels.forEach((m, i) => { s += `<text x="${x(i)}" y="${h - 8}" text-anchor="middle" class="axis" fill="${text}">${m}</text>`; });
  s += `<path d="M${pts[0]} L${pts.join(' L')} L${x(values.length - 1)},${y(0)} L${x(0)},${y(0)} Z" fill="url(#${id})"/>`;
  // The current month is still running, so its segment is dashed.
  s += `<polyline points="${pts.slice(0, -1).join(' ')}" fill="none" stroke="${stroke}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`;
  s += `<polyline points="${pts.slice(-2).join(' ')}" fill="none" stroke="${stroke}" stroke-width="3" stroke-dasharray="2 7" stroke-linecap="round"/>`;
  s += `<text x="${x(values.length - 1)}" y="${y(values[values.length - 1]) + 22}" text-anchor="end" class="axis" fill="${text}">So far</text>`;
  values.forEach((v, i) => { s += `<circle cx="${x(i)}" cy="${y(v)}" r="${i === values.length - 1 ? 5 : 3}" fill="${i === values.length - 1 ? dot : stroke}"/>`; });
  const pk = values.indexOf(Math.max(...values));
  s += `<text x="${x(pk)}" y="${y(values[pk]) - 12}" text-anchor="middle" class="axis strong" fill="${dot}">${moneyShort(values[pk])}</text>`;
  return s + '</svg>';
}

// Grouped bars of deals won and lost per month.
function wonLostBars({ w = 520, h = 220, won = '#06D6A0', lost = '#9DB0B6', grid = 'rgba(7,59,76,0.08)', text = 'rgba(7,59,76,0.6)' } = {}) {
  const L = 32, R = 8, T = 12, B = 30, max = 6;
  const band = (w - L - R) / 12, bw = Math.min(14, band / 2.6);
  const y = (v) => T + (1 - v / max) * (h - T - B);
  let s = `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="Deals won and lost by month">`;
  [0, 2, 4, 6].forEach((t) => {
    s += `<line x1="${L}" x2="${w - R}" y1="${y(t)}" y2="${y(t)}" stroke="${grid}"/>`;
    s += `<text x="${L - 8}" y="${y(t) + 4}" text-anchor="end" class="axis" fill="${text}">${t}</text>`;
  });
  MONTHS.forEach((m, i) => {
    const cx = L + band * i + band / 2;
    s += `<rect x="${cx - bw - 1}" y="${y(DEALS_WON[i])}" width="${bw}" height="${y(0) - y(DEALS_WON[i])}" rx="3" fill="${won}"/>`;
    s += `<rect x="${cx + 1}" y="${y(DEALS_LOST[i])}" width="${bw}" height="${y(0) - y(DEALS_LOST[i])}" rx="3" fill="${lost}"/>`;
    s += `<text x="${cx}" y="${h - 8}" text-anchor="middle" class="axis" fill="${text}">${m}</text>`;
  });
  return s + '</svg>';
}

const ICONS = {
  dashboard: '<path d="M3 13h8V3H3zM13 21h8V11h-8zM3 21h8v-6H3zM13 3v6h8V3z"/>',
  pipeline: '<path d="M4 4h4v16H4zM10 4h4v11h-4zM16 4h4v7h-4z"/>',
  deals: '<path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
  contacts: '<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0M17 11a3 3 0 1 0 0-6M22 21a6 6 0 0 0-4-5.6"/>',
  orgs: '<path d="M3 21h18M5 21V5l7-3v19M19 21V9l-7-3M9 9h.01M9 13h.01M9 17h.01"/>',
  call: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
  email: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
  note: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h5"/>',
  stage: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  won: '<path d="M20 6 9 17l-5-5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  more: '<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>',
};
const icon = (name, size = 18) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;
