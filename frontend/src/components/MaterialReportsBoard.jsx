import { useEffect, useState } from 'react';
import { Link2, FileText, FileDown } from 'lucide-react';
import MyCasesList from './MyCasesList';
import CustomerSummary from './CustomerSummary';
import CaseDataDisplay from './CaseDataDisplay';
import CaseFilterBar from './CaseFilterBar';
import ExecutionReportEditor from './ExecutionReportEditor';
import { filterCases } from '../utils/filterCases';
import { exportCasesToPDF } from '../utils/exportPdf';
import { exportExecutionReportDocx, exportExecutionReportPdf } from '../utils/exportExecutionReport';
import { normalizeReport } from '../utils/executionReportSchema';
import { formatDateTime } from '../utils/formatDate';
import { getTemplate } from '../api/formTemplateApi';
import { getMaterialReports } from '../api/caseApi';

// Procurement ke "All Reports" aur Site Supervisor ka dashboard (read-only)
const MaterialReportsBoard = ({ emptyText }) => {
  const [cases, setCases] = useState([]);
  const [template, setTemplate] = useState(null);
  const [expandedCase, setExpandedCase] = useState(null);
  const [filters, setFilters] = useState({ status: '', from: '', to: '', search: '' });

  useEffect(() => {
    getMaterialReports().then(setCases);
    getTemplate('material').then(setTemplate).catch(() => setTemplate({ fields: [] }));
  }, []);

  const filtered = filterCases(cases, filters);
  const nameFor = (c) => `Execution-Report-${c.leadCode || c.caseNumber}`;

  return (
    <div>
      <CaseFilterBar
        filters={filters}
        onChange={setFilters}
        onExport={() => exportCasesToPDF(filtered, 'Execution & Material Reports')}
        resultCount={filtered.length}
      />
      <MyCasesList
        cases={filtered}
        expandedCase={expandedCase}
        onToggle={(id) => setExpandedCase(expandedCase === id ? null : id)}
        emptyText={emptyText}
        onDownload={(c) =>
          c.executionReport?.savedAt
            ? exportExecutionReportPdf(normalizeReport(c.executionReport.data), nameFor(c))
            : exportCaseReportPDF(
                c,
                [{ key: 'materialReport', title: 'MATERIAL REPORT', fields: template?.fields, includeFiles: true }],
                'Material Report'
              )
        }
        renderContent={(c) => (
          <div className="space-y-4">
            <CustomerSummary caseData={c} />

            {c.executionReport?.savedAt && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-xs font-semibold uppercase tracking-wide mr-1" style={{ color: 'var(--accent)' }}>
                    Execution Report
                  </p>
                  <button
                    onClick={() => exportExecutionReportDocx(normalizeReport(c.executionReport.data), nameFor(c))}
                    className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg"
                    style={{ background: 'var(--accent-bg)', color: 'var(--accent)' }}
                  >
                    <FileText size={13} /> Word
                  </button>
                  <button
                    onClick={() => exportExecutionReportPdf(normalizeReport(c.executionReport.data), nameFor(c))}
                    className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg"
                    style={{ background: 'var(--accent-bg)', color: 'var(--accent)' }}
                  >
                    <FileDown size={13} /> PDF
                  </button>
                  <span className="text-xs text-[var(--text-muted)]">
                    Prepared by {c.executionReport?.preparedBy?.name || 'Operation'} · updated {formatDateTime(c.executionReport.savedAt)}
                  </span>
                </div>
                <ExecutionReportEditor value={normalizeReport(c.executionReport.data)} onChange={() => {}} readOnly />
              </div>
            )}

            {c.materialReport?.submittedAt && (
              <div className="rounded-xl p-4" style={{ background: 'var(--code-bg)', border: '1px solid var(--border)' }}>
                <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: 'var(--accent)' }}>
                  Material Report (Procurement)
                </p>
                <CaseDataDisplay fields={template?.fields} data={c.materialReport.data} />
                {c.materialReport.files?.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-3">
                    {c.materialReport.files.map((f, i) => (
                      <a key={i} href={f.fileUrl} target="_blank" rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full"
                        style={{ color: 'var(--accent)', background: 'var(--accent-bg)' }}>
                        <Link2 size={11} /> {f.fileName}
                      </a>
                    ))}
                  </div>
                )}
                <p className="text-xs text-[var(--text-muted)] mt-3">
                  Submitted by {c.materialReport?.preparedBy?.name || 'Procurement'} on {formatDateTime(c.materialReport.submittedAt)}
                </p>
              </div>
            )}
          </div>
        )}
      />
    </div>
  );
};

export default MaterialReportsBoard;