import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Loader2, Send, Link2, Upload, FileText, FileDown, ChevronDown } from 'lucide-react';
import CustomerSummary from './CustomerSummary';
import DynamicFormRenderer from './DynamicFormRenderer';
import ExecutionReportEditor from './ExecutionReportEditor';
import { getTemplate } from '../api/formTemplateApi';
import { getMaterialPendingCases, submitMaterialReport } from '../api/caseApi';
import { normalizeReport } from '../utils/executionReportSchema';
import { exportExecutionReportDocx, exportExecutionReportPdf } from '../utils/exportExecutionReport';
import { formatDateTime } from '../utils/formatDate';
// Procurement: Operation ki execution report dekho, phir material report bharo
const MaterialReportPanel = () => {
  const [cases, setCases] = useState([]);
  const [selected, setSelected] = useState(null);
  const [template, setTemplate] = useState(null);
  const [values, setValues] = useState({});
  const [fileValues, setFileValues] = useState({});
  const [extraFiles, setExtraFiles] = useState([]);
  const [showExec, setShowExec] = useState(true);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const fetchCases = async () => {
    try {
      setCases(await getMaterialPendingCases());
    } catch {
      setCases([]);
    }
  };

  useEffect(() => {
    fetchCases();
    getTemplate('material')
      .then(setTemplate)
      .catch(() => setTemplate({ fields: [] }));
  }, []);

  const openCase = (c) => {
    setSelected(c);
    setValues({});
    setFileValues({});
    setExtraFiles([]);
    setShowExec(true);
    setError('');
    setMessage('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('data', JSON.stringify(values));
      Object.values(fileValues).forEach((f) => f && formData.append('files', f));
      extraFiles.forEach((f) => formData.append('files', f));

      await submitMaterialReport(selected._id, formData);
      setSelected(null);
      setMessage('Material report submitted');
      fetchCases();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to submit the material report');
    } finally {
      setLoading(false);
    }
  };

  const execReport = selected?.executionReport?.savedAt ? normalizeReport(selected.executionReport.data) : null;
  const execName = `Execution-Report-${selected?.leadCode || selected?.caseNumber || ''}`;

  return (
    <AnimatePresence mode="wait">
      {!selected ? (
        <motion.div key="list" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-3">
          {message && (
            <div className="p-4 rounded-xl text-sm" style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', color: '#15803d' }}>
              {message}
            </div>
          )}
          {cases.length === 0 && (
            <p className="text-[var(--text-muted)] text-sm">No execution reports waiting for a material report.</p>
          )}
          {cases.map((c, i) => (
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
                <p className="font-medium text-[var(--text-h)] truncate">{c.leadId?.customerName || c.siteName}</p>
                <p className="text-xs text-[var(--text-muted)] mt-0.5 truncate">
                  <span className="font-mono">{c.leadId?.leadId || c.leadCode || c.caseNumber}</span> · {c.leadId?.location || c.siteAddress}
                </p>
              </div>
              <span className="text-xs font-medium px-2.5 py-1 rounded-full shrink-0" style={{ background: '#fef3c7', color: '#b45309' }}>
                Material report pending
              </span>
            </motion.button>
          ))}
        </motion.div>
      ) : (
        <motion.div
          key="detail"
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 24 }}
          transition={{ duration: 0.25 }}
          className="space-y-5"
        >
          <button onClick={() => setSelected(null)}
            className="flex items-center gap-1 text-sm text-[var(--text-muted)] hover:text-[var(--text-h)]">
            <ArrowLeft size={15} /> Back to list
          </button>

          <h2 className="font-heading text-lg sm:text-xl text-[var(--text-h)]">
            {selected.leadId?.customerName || selected.siteName}
          </h2>

          <CustomerSummary caseData={selected} />

          {/* Operation ki execution report */}
          {execReport && (
            <div>
              <div className="flex items-center gap-2 flex-wrap mb-3">
                <button
                  type="button"
                  onClick={() => setShowExec(!showExec)}
                  className="flex items-center gap-1.5 text-sm font-medium text-[var(--text-h)]"
                >
                  <ChevronDown size={16} style={{ transform: showExec ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
                  Execution Report from Operation
                </button>
                <button
                  type="button"
                  onClick={() => exportExecutionReportDocx(execReport, execName)}
                  className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg"
                  style={{ background: 'var(--accent-bg)', color: 'var(--accent)' }}
                >
                  <FileText size={13} /> Word
                </button>
                <button
                  type="button"
                  onClick={() => exportExecutionReportPdf(execReport, execName)}
                  className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg"
                  style={{ background: 'var(--accent-bg)', color: 'var(--accent)' }}
                >
                  <FileDown size={13} /> PDF
                </button>
                <span className="text-xs text-[var(--text-muted)]">
                  Shared {formatDateTime(selected.executionReport?.submittedAt)}
                </span>
              </div>
              {showExec && <ExecutionReportEditor value={execReport} onChange={() => {}} readOnly />}
            </div>
          )}

          {selected.operationForm?.quotationFile?.fileUrl && (
            <a href={selected.operationForm.quotationFile.fileUrl} target="_blank" rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-sm hover:underline" style={{ color: 'var(--accent)' }}>
              <Link2 size={14} /> View Quotation
            </a>
          )}

          {/* Procurement ki material report */}
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl p-5 sm:p-8 space-y-5"
            style={{ background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-md)' }}
          >
            <p className="text-xs font-bold uppercase tracking-wide" style={{ color: 'var(--accent)' }}>Material Report</p>

            {error && <p className="text-sm text-red-600">{error}</p>}

            {template === null ? (
              <p className="text-sm text-[var(--text-muted)]">Loading form...</p>
            ) : (
              <DynamicFormRenderer
                fields={template.fields}
                values={values}
                onChange={(id, v) => setValues((p) => ({ ...p, [id]: v }))}
                onFileChange={(id, f) => setFileValues((p) => ({ ...p, [id]: f }))}
              />
            )}

            <label className="flex items-center gap-2 rounded-xl py-3 px-4 cursor-pointer text-sm"
              style={{ background: 'var(--code-bg)', border: '2px dashed var(--border)', color: 'var(--text-muted)' }}>
              <Upload size={16} />
              {extraFiles.length > 0 ? `${extraFiles.length} file(s) attached` : 'Attach files (optional)'}
              <input type="file" multiple className="hidden"
                onChange={(e) => setExtraFiles(Array.from(e.target.files))} />
            </label>

            <motion.button
              whileTap={{ scale: 0.98 }} type="submit" disabled={loading}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl font-medium text-white disabled:opacity-50"
              style={{ background: 'var(--accent)' }}
            >
              {loading ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
              {loading ? 'Submitting...' : 'Submit Material Report'}
            </motion.button>
          </form>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default MaterialReportPanel;