import { Fragment } from 'react';
import { Plus, Trash2 } from 'lucide-react';

import {
  TABLES,
  APPROVALS,
  emptyIssue,
  emptyScope,
  emptyDate,
  emptyStage,
  emptyCustomField,
} from '../utils/executionReportSchema';

const NAVY = '#1F374B';

const STATUS_OPTIONS = [
  'Not Started',
  'In Progress',
  'On Hold',
  'Complete',
];

const inputCls =
  'w-full bg-transparent px-2 py-1.5 text-[13px] text-[var(--text-h)] outline-none focus:bg-[var(--accent-bg)] disabled:cursor-default disabled:text-[var(--text-h)]';

const Th = ({ children }) => (
  <th
    className="px-2 py-1.5 text-left text-[11px] font-semibold text-white"
    style={{ background: NAVY }}
  >
    {children}
  </th>
);

const Td = ({ children, label = false, colSpan }) => (
  <td
    colSpan={colSpan}
    className="align-middle"
    style={{
      border: '1px solid var(--border)',
      background: label ? 'var(--code-bg)' : 'transparent',
    }}
  >
    {children}
  </td>
);

const Label = ({ children }) => (
  <span className="block px-2 py-1.5 text-[13px] font-medium text-[var(--text-h)]">
    {children}
  </span>
);

const TextCell = ({
  value,
  onChange,
  disabled,
  type = 'text',
}) => (
  <input
    type={type}
    value={value ?? ''}
    onChange={(e) => onChange(e.target.value)}
    disabled={disabled}
    className={inputCls}
  />
);

const StatusSelect = ({ value, onChange, disabled }) => (
  <select
    value={value || ''}
    onChange={(e) => onChange(e.target.value)}
    disabled={disabled}
    className={inputCls}
  >
    <option value="">Select Status</option>

    {STATUS_OPTIONS.map((status) => (
      <option key={status} value={status}>
        {status}
      </option>
    ))}
  </select>
);

const CheckGroup = ({
  options,
  value,
  onChange,
  disabled,
  single = false,
}) => {
  const selected = Array.isArray(value)
    ? value
    : value
      ? [value]
      : [];

  const toggle = (option) => {
    if (single) {
      onChange(selected.includes(option) ? '' : option);
    } else {
      onChange(
        selected.includes(option)
          ? selected.filter((x) => x !== option)
          : [...selected, option]
      );
    }
  };

  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1 px-2 py-1.5">
      {options.map((option) => (
        <label
          key={option}
          className="flex items-center gap-1 text-[13px] text-[var(--text-h)] cursor-pointer"
        >
          <input
            type="checkbox"
            checked={selected.includes(option)}
            disabled={disabled}
            onChange={() => toggle(option)}
            style={{ accentColor: 'var(--accent)' }}
          />
          {option}
        </label>
      ))}
    </div>
  );
};

const Section = ({ title, children }) => (
  <section className="mb-7">
    <h3
      className="font-heading text-[15px] mb-2"
      style={{ color: NAVY }}
    >
      {title}
    </h3>

    <div className="overflow-x-auto">
      {children}
    </div>
  </section>
);

const Grid = ({
  cfg,
  minWidth = 680,
  extraCol = false,
  children,
}) => {
  const total = cfg.widths.reduce((a, b) => a + b, 0);

  return (
    <table
      className="w-full border-collapse"
      style={{ minWidth, tableLayout: 'fixed' }}
    >
      <colgroup>
        {cfg.widths.map((width, i) => (
          <col
            key={i}
            style={{ width: `${(width / total) * 100}%` }}
          />
        ))}

        {extraCol && <col style={{ width: 42 }} />}
      </colgroup>

      <thead>
        <tr>
          {cfg.head.map((heading, i) => (
            <Th key={i}>{heading}</Th>
          ))}

          {extraCol && <Th>Action</Th>}
        </tr>
      </thead>

      <tbody>{children}</tbody>
    </table>
  );
};

// ---------- Add / Delete Button ----------
const AddRowButton = ({ onClick, disabled }) => {
  if (disabled) return null;

  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-2 inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-semibold"
      style={{
        color: 'var(--accent)',
        background: 'var(--accent-bg)',
      }}
    >
      <Plus size={14} />
      Add Row
    </button>
  );
};

const DeleteButton = ({ onClick, disabled }) => {
  if (disabled) return null;

  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full flex justify-center text-[var(--text-muted)] hover:text-red-500"
      title="Delete row"
    >
      <Trash2 size={15} />
    </button>
  );
};

// ---------- Project Information / Specifications ----------
const PairsSection = ({
  cfg,
  data,
  onField,
  disabled,
  extraRows = [],
  onAddExtra,
  onExtraChange,
  onDeleteExtra,
}) => {
  const rows = [];

  for (let i = 0; i < cfg.fields.length; i += 2) {
    rows.push(cfg.fields.slice(i, i + 2));
  }

  return (
    <Section title={cfg.title}>
      <Grid cfg={cfg} extraCol={!disabled}>
        {rows.map((pair, ri) => (
          <tr key={ri}>
            {pair.map(([key, label, type, options]) => (
              <Fragment key={key}>
                <Td label>
                  <Label>{label}</Label>
                </Td>

                <Td>
                  {type === 'check' ? (
                    <CheckGroup
                      options={options}
                      value={data[key]}
                      onChange={(v) => onField(key, v)}
                      disabled={disabled}
                    />
                  ) : (
                    <TextCell
                      type={type === 'date' ? 'date' : 'text'}
                      value={data[key]}
                      onChange={(v) => onField(key, v)}
                      disabled={disabled}
                    />
                  )}
                </Td>
              </Fragment>
            ))}

            {pair.length === 1 && (
              <>
                <Td />
                <Td />
              </>
            )}

            {!disabled && <Td />}
          </tr>
        ))}

        {extraRows.map((row, i) => (
          <tr key={`extra-${i}`}>
            <Td>
              <TextCell
                value={row.label}
                onChange={(v) => onExtraChange(i, { label: v })}
                disabled={disabled}
              />
            </Td>

            <Td colSpan={2}>
              <TextCell
                value={row.value}
                onChange={(v) => onExtraChange(i, { value: v })}
                disabled={disabled}
              />
            </Td>

            {!disabled && (
              <Td>
                <DeleteButton
                  onClick={() => onDeleteExtra(i)}
                  disabled={disabled}
                />
              </Td>
            )}
          </tr>
        ))}
      </Grid>

      <AddRowButton
        onClick={onAddExtra}
        disabled={disabled}
      />
    </Section>
  );
};

// ---------- Main Editor ----------
const ExecutionReportEditor = ({
  value: r,
  onChange,
  readOnly = false,
}) => {
  // Safely read older saved reports
  const info = r.info || {};
  const specs = r.specs || {};
  const infoExtra = r.infoExtra || [];
  const specsExtra = r.specsExtra || [];
  const scope = r.scope || [];
  const dates = r.dates || [];
  const stages = r.stages || [];
  const issues = r.issues || [];

  const set = (patch) => {
    onChange({
      ...r,
      ...patch,
    });
  };

  const setIn = (section, key, value) => {
    set({
      [section]: {
        ...(r[section] || {}),
        [key]: value,
      },
    });
  };

  const setRow = (section, index, patch) => {
    set({
      [section]: (r[section] || []).map((row, i) =>
        i === index
          ? { ...row, ...patch }
          : row
      ),
    });
  };

  const addRow = (section, factory) => {
    set({
      [section]: [
        ...(r[section] || []),
        factory(),
      ],
    });
  };

  const deleteRow = (section, index) => {
    set({
      [section]: (r[section] || []).filter(
        (_, i) => i !== index
      ),
    });
  };

  const addExtraRow = (section) => {
    addRow(section, emptyCustomField);
  };

  const updateExtraRow = (section, index, patch) => {
    setRow(section, index, patch);
  };

  const deleteExtraRow = (section, index) => {
    deleteRow(section, index);
  };

  return (
    <div
      className="rounded-xl p-4 sm:p-6"
      style={{
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        boxShadow: 'var(--shadow-md)',
      }}
    >
      {/* Report Header */}
      <div className="text-center mb-6">
        <p
          className="font-heading text-2xl"
          style={{ color: NAVY }}
        >
          BRICKNBATH
        </p>

        <p className="text-xs font-semibold text-[var(--text-muted)] tracking-wide">
          BATHROOM RENOVATION
        </p>

        <p
          className="font-heading text-lg mt-1"
          style={{ color: NAVY }}
        >
          FINAL EXECUTION &amp; PROGRESS REPORT
        </p>

        <p className="text-[11px] text-[var(--text-muted)] mt-1">
          PROJECT EXECUTION &nbsp;|&nbsp;
          QUALITY INSPECTION &nbsp;|&nbsp;
          COMPLETION &amp; HANDOVER
        </p>
      </div>

      {/* 01 Project Information */}
      <PairsSection
        cfg={TABLES.info}
        data={info}
        onField={(key, value) =>
          setIn('info', key, value)
        }
        disabled={readOnly}
        extraRows={infoExtra}
        onAddExtra={() => addExtraRow('infoExtra')}
        onExtraChange={(i, patch) =>
          updateExtraRow('infoExtra', i, patch)
        }
        onDeleteExtra={(i) =>
          deleteExtraRow('infoExtra', i)
        }
      />

      {/* 02 Specifications */}
      <PairsSection
        cfg={TABLES.specs}
        data={specs}
        onField={(key, value) =>
          setIn('specs', key, value)
        }
        disabled={readOnly}
        extraRows={specsExtra}
        onAddExtra={() => addExtraRow('specsExtra')}
        onExtraChange={(i, patch) =>
          updateExtraRow('specsExtra', i, patch)
        }
        onDeleteExtra={(i) =>
          deleteExtraRow('specsExtra', i)
        }
      />

      {/* 03 Approved Scope of Work */}
      <Section title={TABLES.scope.title}>
        <Grid
          cfg={TABLES.scope}
          extraCol={!readOnly}
        >
          {scope.map((item, i) => (
            <tr key={i}>
              <Td label>
                <Label>{i + 1}</Label>
              </Td>

              <Td>
                <TextCell
                  value={item.item}
                  onChange={(v) =>
                    setRow('scope', i, { item: v })
                  }
                  disabled={readOnly}
                />
              </Td>

              <Td>
                <CheckGroup
                  single
                  options={['Yes', 'No']}
                  value={item.included}
                  onChange={(v) =>
                    setRow('scope', i, { included: v })
                  }
                  disabled={readOnly}
                />
              </Td>

              <Td>
                <StatusSelect
                  value={item.status}
                  onChange={(v) =>
                    setRow('scope', i, { status: v })
                  }
                  disabled={readOnly}
                />
              </Td>

              {!readOnly && (
                <Td>
                  <DeleteButton
                    onClick={() => deleteRow('scope', i)}
                  />
                </Td>
              )}
            </tr>
          ))}
        </Grid>

        <AddRowButton
          disabled={readOnly}
          onClick={() => addRow('scope', emptyScope)}
        />
      </Section>

      {/* 04 Project Planning & Important Dates */}
      <Section title={TABLES.dates.title}>
        <Grid
          cfg={TABLES.dates}
          extraCol={!readOnly}
        >
          {dates.map((item, i) => (
            <tr key={i}>
              <Td label>
                <TextCell
                  value={item.milestone}
                  onChange={(v) =>
                    setRow('dates', i, { milestone: v })
                  }
                  disabled={readOnly}
                />
              </Td>

              <Td>
                <TextCell
                  type="date"
                  value={item.planned}
                  onChange={(v) =>
                    setRow('dates', i, { planned: v })
                  }
                  disabled={readOnly}
                />
              </Td>

              <Td>
                <TextCell
                  type="date"
                  value={item.actual}
                  onChange={(v) =>
                    setRow('dates', i, { actual: v })
                  }
                  disabled={readOnly}
                />
              </Td>

              <Td>
                <StatusSelect
                  value={item.status}
                  onChange={(v) =>
                    setRow('dates', i, { status: v })
                  }
                  disabled={readOnly}
                />
              </Td>

              {!readOnly && (
                <Td>
                  <DeleteButton
                    onClick={() => deleteRow('dates', i)}
                  />
                </Td>
              )}
            </tr>
          ))}
        </Grid>

        <AddRowButton
          disabled={readOnly}
          onClick={() => addRow('dates', emptyDate)}
        />
      </Section>

      {/* 05 Stage-Wise Execution */}
      <Section title={TABLES.stages.title}>
        <p className="text-xs italic text-[var(--text-muted)] mb-2">
          Enter planned and actual dates for each stage.
          Update status and progress as work advances.
        </p>

        <Grid
          cfg={TABLES.stages}
          minWidth={860}
          extraCol={!readOnly}
        >
          {stages.map((item, i) => (
            <tr key={i}>
              <Td label>
                <Label>
                  {String(i + 1).padStart(2, '0')}
                </Label>
              </Td>

              <Td>
                <TextCell
                  value={item.stage}
                  onChange={(v) =>
                    setRow('stages', i, { stage: v })
                  }
                  disabled={readOnly}
                />
              </Td>

              {[
                'plannedStart',
                'plannedEnd',
                'actualStart',
                'actualEnd',
              ].map((field) => (
                <Td key={field}>
                  <TextCell
                    type="date"
                    value={item[field]}
                    onChange={(v) =>
                      setRow('stages', i, {
                        [field]: v,
                      })
                    }
                    disabled={readOnly}
                  />
                </Td>
              ))}

              <Td>
                <StatusSelect
                  value={item.status}
                  onChange={(v) =>
                    setRow('stages', i, { status: v })
                  }
                  disabled={readOnly}
                />
              </Td>

              {!readOnly && (
                <Td>
                  <DeleteButton
                    onClick={() => deleteRow('stages', i)}
                  />
                </Td>
              )}
            </tr>
          ))}
        </Grid>

        <AddRowButton
          disabled={readOnly}
          onClick={() => addRow('stages', emptyStage)}
        />
      </Section>

      {/* 08 Site Issues & Additional Work */}
      <Section title={TABLES.issues.title}>
        <Grid
          cfg={TABLES.issues}
          minWidth={860}
          extraCol={!readOnly}
        >
          {issues.map((item, i) => (
            <tr key={i}>
              <Td>
                <TextCell
                  type="date"
                  value={item.date}
                  onChange={(v) =>
                    setRow('issues', i, { date: v })
                  }
                  disabled={readOnly}
                />
              </Td>

              <Td>
                <TextCell
                  value={item.issue}
                  onChange={(v) =>
                    setRow('issues', i, { issue: v })
                  }
                  disabled={readOnly}
                />
              </Td>

              <Td>
                <TextCell
                  value={item.action}
                  onChange={(v) =>
                    setRow('issues', i, { action: v })
                  }
                  disabled={readOnly}
                />
              </Td>

              <Td>
                <TextCell
                  value={item.cost}
                  onChange={(v) =>
                    setRow('issues', i, { cost: v })
                  }
                  disabled={readOnly}
                />
              </Td>

              <Td>
                <CheckGroup
                  single
                  options={APPROVALS}
                  value={item.approval}
                  onChange={(v) =>
                    setRow('issues', i, { approval: v })
                  }
                  disabled={readOnly}
                />
              </Td>

              <Td>
                <TextCell
                  type="date"
                  value={item.closure}
                  onChange={(v) =>
                    setRow('issues', i, { closure: v })
                  }
                  disabled={readOnly}
                />
              </Td>

              {!readOnly && (
                <Td>
                  <DeleteButton
                    onClick={() => deleteRow('issues', i)}
                  />
                </Td>
              )}
            </tr>
          ))}
        </Grid>

        <AddRowButton
          disabled={readOnly}
          onClick={() => addRow('issues', emptyIssue)}
        />
      </Section>

      {/* Footer */}
      <p className="text-center text-[10px] text-[var(--text-muted)] tracking-wide">
        BRICKNBATH &nbsp;|&nbsp;
        BATHROOM MEETS LIFESTYLE &nbsp;|&nbsp;
        FINAL EXECUTION REPORT
      </p>
    </div>
  );
};

export default ExecutionReportEditor;