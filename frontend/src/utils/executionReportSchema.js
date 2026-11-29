
export const SCOPE_ITEMS = [
  'Demolition & civil work',
  'Plumbing (standard)',
  'Wall & floor tiles (Kajaria / Johnson)',
  'CP fittings (standard)',
  'Waterproofing (excluding roof)',
  'Accessories',
  'Electrical (standard)',
  'Installation',
  'Final cleaning & project handover',
  'Other approved work / exclusions',
];

export const MILESTONES = [
  'Quotation Approval',
  'Advance Received',
  'Material Procurement',
  'Project Start',
  'Expected Completion',
  'Actual Completion',
  'Final Handover',
];

export const STAGES = [
  'Demolition & Civil Work',
  'Plumbing – Pipeline Work',
  'Electrical Work',
  'Waterproofing',
  'Tile Work',
  'Ceiling Work',
  'Sanitaryware Installation',
  'CP Fittings Installation',
  'Add on installation',
  'Final Finishing',
  'Testing & Quality Inspection',
  'Final Cleaning & Project Handover',
];

export const APPROVALS = ['Pending', 'Approved', 'Rejected'];

export const TABLES = {
  info: {
    title: '01 / PROJECT & CUSTOMER INFORMATION',
    head: ['Field', 'Details', 'Field', 'Details'],
    widths: [1944, 3240, 2088, 3240],
    fields: [
      ['leadId', 'Project / Lead ID'],
      ['reportDate', 'Report Date', 'date'],
      ['customerName', 'Customer Name'],
      ['contact', 'Contact Number'],
      ['email', 'Email Address'],
      ['siteAddress', 'Site Address'],
      ['bathroomType', 'Bathroom Type', 'check', ['Attached', 'Common', 'Master']],
      ['projectType', 'Project Type', 'check', ['New', 'Renovation']],
      ['surveyDate', 'Survey Date', 'date'],
      ['surveyedBy', 'Surveyed By'],
      ['projectManager', 'Project Manager'],
      ['siteEngineer', 'Site Engineer / Supervisor'],
    ],
  },
  specs: {
    title: '02 / PROJECT SPECIFICATIONS & MEASUREMENTS',
    head: ['Measurement / Specification', 'Value', 'Measurement / Specification', 'Value'],
    widths: [2448, 2592, 2736, 2664],
    fields: [
      ['length', 'Length'],
      ['width', 'Width'],
      ['height', 'Floor-to-Ceiling Height'],
      ['floorArea', 'Floor Area (Sq. Ft.)'],
      ['wallTileArea', 'Wall Tile Area (Sq. Ft.)'],
      ['doorSize', 'Door Size'],
      ['windowSize', 'Window / Ventilator Size'],
      ['showerArea', 'Shower Area'],
      ['package', 'Selected Package'],
      ['theme', 'Selected Theme'],
      ['tileBrand', 'Preferred Tile Brand & Size'],
      ['sanitaryBrand', 'Sanitaryware Brand'],
      ['cpBrand', 'CP Fittings Brand'],
      ['additional', 'Additional Requirements'],
    ],
  },
  scope: {
    title: '03 / APPROVED SCOPE OF WORK',
    head: ['No.', 'Scope Item', 'Included', 'Remarks / Specification'],
    widths: [648, 3888, 1728, 4176],
  },
  dates: {
    title: '04 / PROJECT PLANNING & IMPORTANT DATES',
    head: ['Milestone', 'Planned Date', 'Actual Date', 'Remarks'],
    widths: [3168, 2088, 2088, 3096],
  },
  stages: {
    title: '05 / STAGE-WISE EXECUTION & DATE TRACKER',
    head: [
      'No.',
      'Execution Stage',
      'Planned Start',
      'Planned End',
      'Actual Start',
      'Actual End',
      'Status / Progress',
    ],
    widths: [606, 2720, 956, 984, 1247, 1247, 1819],
  },
  issues: {
    title: '08 / SITE ISSUES, RISKS & ADDITIONAL WORK',
    head: [
      'Date',
      'Issue / Observation',
      'Action Required / Resolution',
      'Additional Cost',
      'Approval Status',
      'Closure Date',
    ],
    widths: [1080, 2232, 2592, 1296, 1800, 1296],
  },
};

export const ORDER = ['info', 'specs', 'scope', 'dates', 'stages', 'issues'];

export const emptyIssue = () => ({
  date: '',
  issue: '',
  action: '',
  cost: '',
  approval: '',
  closure: '',
});

export const emptyScope = () => ({
  item: '',
  included: '',
  remarks: '',
});

export const emptyDate = () => ({
  milestone: '',
  planned: '',
  actual: '',
  remarks: '',
});

export const emptyStage = () => ({
  stage: '',
  plannedStart: '',
  plannedEnd: '',
  actualStart: '',
  actualEnd: '',
  status: '',
});

export const emptyCustomField = () => ({
  label: '',
  value: '',
});

export const emptyReport = () => ({
  info: {},
  specs: {},

  // Additional custom rows for sections 01 and 02
  infoExtra: [],
  specsExtra: [],

  scope: SCOPE_ITEMS.map((item) => ({
    ...emptyScope(),
    item,
  })),

  dates: MILESTONES.map((milestone) => ({
    ...emptyDate(),
    milestone,
  })),

  stages: STAGES.map((stage) => ({
    ...emptyStage(),
    stage,
  })),

  issues: Array.from({ length: 5 }, emptyIssue),
});

export const normalizeReport = (saved) => {
  const base = emptyReport();

  if (!saved || typeof saved !== 'object') return base;

  const normalizeRows = (defaults, savedRows, factory, labelKey, labels) => {
    const rows = Array.isArray(savedRows) ? savedRows : [];

    return [
      ...defaults.map((defaultRow, index) => ({
        ...defaultRow,
        ...(rows[index] || {}),
        [labelKey]: rows[index]?.[labelKey] || labels[index],
      })),
      ...rows.slice(defaults.length).map((row) => ({
        ...factory(),
        ...row,
      })),
    ];
  };

  return {
    info: { ...(saved.info || {}) },
    specs: { ...(saved.specs || {}) },

    infoExtra: Array.isArray(saved.infoExtra)
      ? saved.infoExtra.map((x) => ({ ...emptyCustomField(), ...x }))
      : [],

    specsExtra: Array.isArray(saved.specsExtra)
      ? saved.specsExtra.map((x) => ({ ...emptyCustomField(), ...x }))
      : [],

    scope: normalizeRows(
      base.scope,
      saved.scope,
      emptyScope,
      'item',
      SCOPE_ITEMS
    ),

    dates: normalizeRows(
      base.dates,
      saved.dates,
      emptyDate,
      'milestone',
      MILESTONES
    ),

    stages: normalizeRows(
      base.stages,
      saved.stages,
      emptyStage,
      'stage',
      STAGES
    ),

    issues:
      Array.isArray(saved.issues) && saved.issues.length
        ? saved.issues.map((x) => ({ ...emptyIssue(), ...x }))
        : base.issues,
  };
};

// ---------- Dates ----------
const pad2 = (n) => String(n).padStart(2, '0');

export const toISODate = (d) => {
  if (!d) return '';

  const x = new Date(d);

  if (Number.isNaN(x.getTime())) return '';

  return `${x.getFullYear()}-${pad2(x.getMonth() + 1)}-${pad2(x.getDate())}`;
};

export const todayISO = () => toISODate(new Date());

export const fmtDate = (iso) => {
  if (!iso) return '';

  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);

  return m ? `${m[3]}/${m[2]}/${m[1]}` : String(iso);
};

// ---------- Prefill ----------
export const prefillReport = (c) => {
  const r = emptyReport();
  const lead = c?.leadId || {};

  r.info = {
    leadId: lead.leadId || c?.leadCode || c?.caseNumber || '',
    reportDate: todayISO(),
    customerName: lead.customerName || c?.siteName || '',
    contact: lead.phone || '',
    email: lead.email || '',
    siteAddress: lead.location || c?.siteAddress || '',
    surveyDate: toISODate(c?.stoForm?.submittedAt),
    surveyedBy: c?.stoForm?.submittedBy?.name || '',
  };

  return r;
};

// ---------- PDF / Export helpers ----------
export const checkText = (options, selected, ascii = false) => {
  const sel = Array.isArray(selected)
    ? selected
    : selected
      ? [selected]
      : [];

  return options
    .map((o) => {
      const on = sel.includes(o);
      return `${ascii ? (on ? '[x]' : '[ ]') : on ? '☒' : '☐'} ${o}`;
    })
    .join('  ');
};

const fieldText = (field, value, ascii) => {
  const [, , type, options] = field;

  if (type === 'date') return fmtDate(value);
  if (type === 'check') return checkText(options, value, ascii);

  return value == null ? '' : String(value);
};

const pairRows = (cfg, data, ascii, extraRows = []) => {
  const rows = [];

  for (let i = 0; i < cfg.fields.length; i += 2) {
    const row = [];

    cfg.fields.slice(i, i + 2).forEach((f) => {
      row.push(f[1], fieldText(f, data && data[f[0]], ascii));
    });

    while (row.length < 4) row.push('');

    rows.push(row);
  }

  extraRows.forEach((x) => {
    rows.push([x.label || '', x.value || '', '', '']);
  });

  return rows;
};

export const tableRows = (r, ascii = false) => ({
  info: pairRows(TABLES.info, r.info, ascii, r.infoExtra),
  specs: pairRows(TABLES.specs, r.specs, ascii, r.specsExtra),

  scope: r.scope.map((x, i) => [
    String(i + 1),
    x.item || '',
    checkText(['Yes', 'No'], x.included, ascii),
    x.remarks || '',
  ]),

  dates: r.dates.map((x) => [
    x.milestone || '',
    fmtDate(x.planned),
    fmtDate(x.actual),
    x.remarks || '',
  ]),

  stages: r.stages.map((x, i) => [
    pad2(i + 1),
    x.stage || '',
    fmtDate(x.plannedStart),
    fmtDate(x.plannedEnd),
    fmtDate(x.actualStart),
    fmtDate(x.actualEnd),
    x.status || '',
  ]),

  issues: r.issues.map((x) => [
    fmtDate(x.date),
    x.issue || '',
    x.action || '',
    x.cost || '',
    checkText(APPROVALS, x.approval, ascii),
    fmtDate(x.closure),
  ]),
});
