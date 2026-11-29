import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Save, Send, FileText, FileDown, Loader2 } from 'lucide-react';
import ExecutionReportEditor from './ExecutionReportEditor';
import AgreementEditor from './AgreementEditor';
import ConfirmDialog from './ConfirmDialog';
import { getExecutionCases, saveExecutionReport, saveAgreement } from '../api/caseApi';
import { normalizeReport, prefillReport } from '../utils/executionReportSchema';
import { exportExecutionReportDocx, exportExecutionReportPdf } from '../utils/exportExecutionReport';
import { formatDateTime } from '../utils/formatDate';

const ExecutionReportPanel = () => {
  const [cases, setCases] = useState([]);
  const [selected, setSelected] = useState(null);
  const [report, setReport] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(''); // 'save' | 'submit' | 'word' | ''
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [confirmSend, setConfirmSend] = useState(false);
  const [showAgreement, setShowAgreement] = useState(false);

  const fetchCases = async () => {
    try {
      setCases(await getExecutionCases());
    } catch {
      setCases([]);
    }
  };

  useEffect(() => {
    fetchCases();
  }, []);

  const openCase = (c) => {
    setSelected(c);
    setShowAgreement(false);
    setReport(c.executionReport?.savedAt ? normalizeReport(c.executionReport.data) : prefillReport(c));
    setDirty(false);
    setMessage('');
    setError('');
  };

  const closeCase = () => {
    if (dirty && !window.confirm('Unsaved changes will be lost. Go back?')) return;
    setSelected(null);
    setShowAgreement(false);
    fetchCases();
  };

  const handleChange = (next) => {
    setReport(next);
    setDirty(true);
  };

  const handleSave = async (submit) => {
    setBusy(submit ? 'submit' : 'save');
    setError('');
    setMessage('');
    try {
      const updated = await saveExecutionReport(selected._id, report, submit);
      const patch = { status: updated.status, executionReport: updated.executionReport };
      setSelected((s) => ({ ...s, ...patch }));
      setCases((prev) => prev.map((c) => (c._id === updated._id ? { ...c, ...patch } : c)));
      setDirty(false);
      setMessage(submit ? 'Report sent to Procurement and Site Supervisor' : 'Saved');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save the report');
    } finally {
      setBusy('');
      setConfirmSend(false);
    }
  };

  const fileName = () => `Execution-Report-${report?.info?.leadId || selected?.caseNumber || ''}`;

  const handleWord = async () => {
    setBusy('word');
    try {
      await exportExecutionReportDocx(report, fileName());
    } finally {
      setBusy('');
    }
  };

  const isSent = selected?.status === 'material_submitted';
  const isAgreementReady = Boolean(
    selected?.accountsInvoice?.uploadedAt && selected?.executionReport?.submittedAt
  );

  const handleSaveAgreement = async (caseId, agreementValues, submit) => {
    const result = await saveAgreement(caseId, { data: agreementValues, submit });
    const updatedCase = result?.case || result;
    if (updatedCase?._id) {
      setSelected((current) => ({ ...current, ...updatedCase }));
      setCases((current) => current.map((item) => item._id === updatedCase._id ? { ...item, ...updatedCase } : item));
    }
    await fetchCases();
    return result;
  };

  return (
    <>
      <AnimatePresence mode="wait">
        {!selected ? (
          <motion.div key="list" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-3">
            {cases.length === 0 && (
              <p className="text-[var(--text-muted)] text-sm">No invoiced leads waiting for an execution report.</p>
            )}
            {cases.map((c, i) => {
              const lead = c.leadId || {};
              const sent = c.status === 'material_submitted';
              return (
                <motion.button
                  key={c._id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: i * 0.04 }}
                  whileHover={{ y: -2 }}
                  onClick={() => openCase(c)}
                  className="w-full text-left rounded-xl p-4 flex items-center justify-between gap-3"
                  style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
                >
                  <div className="min-w-0">
                    <p className="font-medium text-[var(--text-h)] truncate">{lead.customerName || c.siteName}</p>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5 truncate">
                      <span className="font-mono">{lead.leadId || c.leadCode || c.caseNumber}</span> · {lead.location || c.siteAddress}
                    </p>
                  </div>
                  <span
                    className="text-xs font-medium px-2.5 py-1 rounded-full shrink-0"
                    style={sent ? { background: '#dcfce7', color: '#15803d' } : { background: '#fef3c7', color: '#b45309' }}
                  >
                    {sent ? 'Sent · progress updates allowed' : 'Report pending'}
                  </span>
                </motion.button>
              );
            })}
          </motion.div>
        ) : (
          <motion.div key="detail" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 24 }} transition={{ duration: 0.25 }}>
            {/* Action bar */}
            <div
              className="sticky top-0 z-10 rounded-xl p-3 mb-4 flex flex-wrap items-center gap-2"
              style={{ background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-md)' }}
            >
              <button onClick={closeCase} className="flex items-center gap-1 text-sm text-[var(--text-muted)] hover:text-[var(--text-h)] mr-auto">
                <ArrowLeft size={15} /> Back
              </button>

              {dirty && <span className="text-xs text-amber-600">Unsaved changes</span>}

              <button
                onClick={handleWord}
                disabled={busy !== ''}
                className="flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-lg disabled:opacity-50"
                style={{ background: 'var(--code-bg)', border: '1px solid var(--border)', color: 'var(--text)' }}
              >
                {busy === 'word' ? <Loader2 size={13} className="animate-spin" /> : <FileText size={13} />} Word
              </button>
              <button
                onClick={() => exportExecutionReportPdf(report, fileName())}
                className="flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-lg"
                style={{ background: 'var(--code-bg)', border: '1px solid var(--border)', color: 'var(--text)' }}
              >
                <FileDown size={13} /> PDF
              </button>

              <button
                onClick={() => handleSave(false)}
                disabled={busy !== ''}
                className="flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-lg text-white disabled:opacity-50"
                style={{ background: isSent ? 'var(--accent)' : '#52525b' }}
              >
                {busy === 'save' ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
                {isSent ? 'Save Update' : 'Save Draft'}
              </button>

              {!isSent && (
                <button
                  onClick={() => setConfirmSend(true)}
                  disabled={busy !== ''}
                  className="flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-lg text-white disabled:opacity-50"
                  style={{ background: 'var(--accent)' }}
                >
                  <Send size={13} /> Send to Procurement &amp; Site Supervisor
                </button>
              )}
            </div>

            {message && (
              <div className="p-3 rounded-xl text-sm mb-3" style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', color: '#15803d' }}>
                {message}
              </div>
            )}
            {error && (
              <div className="p-3 rounded-xl text-sm mb-3" style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626' }}>
                {error}
              </div>
            )}
            {selected.executionReport?.savedAt && (
              <p className="text-xs text-[var(--text-muted)] mb-3">
                Last saved: {formatDateTime(selected.executionReport.savedAt)}
                {selected.executionReport.submittedAt && ` · Sent: ${formatDateTime(selected.executionReport.submittedAt)}`}
              </p>
            )}

            <ExecutionReportEditor value={report} onChange={handleChange} />

            {isAgreementReady && (
              <section className="mt-6 pt-5 space-y-4" style={{ borderTop: '1px solid var(--border)' }}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-[var(--text-h)]">BRICKNBATH Agreement</h3>
                    <p className="text-xs text-[var(--text-muted)] mt-1">
                      Available because Accounts uploaded the invoice and the Execution Report was submitted.
                    </p>
                    {selected.agreement?.submittedAt && (
                      <p className="text-xs mt-1" style={{ color: selected.agreement?.approval?.approved === true ? '#15803d' : selected.agreement?.approval?.approved === false ? '#dc2626' : '#b45309' }}>
                        {selected.agreement?.approval?.approved === true ? 'Approved by Admin' : selected.agreement?.approval?.approved === false ? 'Rejected by Admin — edit and resubmit' : 'Submitted to Admin / awaiting approval'}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAgreement((value) => !value)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-white"
                    style={{ background: 'var(--accent)' }}
                  >
                    <FileText size={16} /> {showAgreement ? 'Close Agreement' : selected.agreement?.file?.fileUrl ? 'Create / Edit Agreement' : 'Create Agreement'}
                  </button>
                </div>

                {selected.agreement?.file?.fileUrl && !showAgreement && (
                  <a href={selected.agreement.file.fileUrl} target="_blank" rel="noreferrer" className="text-sm underline" style={{ color: 'var(--accent)' }}>
                    View saved agreement PDF
                  </a>
                )}

                {showAgreement && (
                  <AgreementEditor
                    key={selected._id}
                    caseData={selected}
                    onSaveAgreement={handleSaveAgreement}
                    onClose={() => setShowAgreement(false)}
                  />
                )}
              </section>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <ConfirmDialog
        open={confirmSend}
        title="Send execution report?"
        message="Procurement and Site Supervisor will be notified and can view this report. You can keep updating it as the work progresses."
        confirmLabel="Send"
        loading={busy === 'submit'}
        onConfirm={() => handleSave(true)}
        onCancel={() => setConfirmSend(false)}
      />
    </>
  );
};

export default ExecutionReportPanel;