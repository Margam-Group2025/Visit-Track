
import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Download } from 'lucide-react';
import {
  ArrowLeft,
  CheckCircle2,
  Boxes,
  Loader2,
  ExternalLink,
  FileUp,
  FileText,
} from 'lucide-react';

import DashboardLayout from '../components/DashboardLayout';
import CaseCard from '../components/CaseCard';
import DynamicFormRenderer from '../components/DynamicFormRenderer';
import CaseDataDisplay from '../components/CaseDataDisplay';
import EditableCaseData from '../components/EditableCaseData';
import MyCasesList from '../components/MyCasesList';
import CaseFilterBar from '../components/CaseFilterBar';
import LeadInfoCard from '../components/LeadInfoCard';
import ExecutionReportPanel from '../components/ExecutionReportPanel';

import { filterCases } from '../utils/filterCases';
import { exportCasesToPDF } from '../utils/exportPdf.js';
import { getTemplate } from '../api/formTemplateApi';

import {
  getOperationPendingCases,
  submitOperationReview,
  getMyCases,
  markCaseViewed,
} from '../api/caseApi';

const boxStyle = {
  background: 'var(--code-bg)',
  border: '1px solid var(--border)',
};

// Check whether Lead is populated
const hasLead = (c) =>
  c.leadId &&
  typeof c.leadId === 'object' &&
  c.leadId.customerName;

// Display uploaded files
const FileLinks = ({ files }) =>
  files?.length > 0 ? (
    <div className="flex flex-wrap gap-2 pt-2">
      {files.map((f, i) => (
        <a
          key={i}
          href={f.fileUrl}
          target="_blank"
          rel="noreferrer"
          className="text-xs px-2.5 py-1 rounded-full"
          style={{
            color: 'var(--accent)',
            background: 'var(--accent-bg)',
          }}
        >
          {f.fileName}
        </a>
      ))}
    </div>
  ) : null;

const OperationDashboard = () => {
  const [tab, setTab] = useState('pending');

  // Pending cases
  const [cases, setCases] = useState([]);
  const [selectedCase, setSelectedCase] = useState(null);

  // Templates
  const [stoTemplate, setStoTemplate] = useState(null);
  const [technicalTemplate, setTechnicalTemplate] = useState(null);
  const [myTemplate, setMyTemplate] = useState(null);

  // Operation form
  const [values, setValues] = useState({});
  const [fileValues, setFileValues] = useState({});
  const [quotationFile, setQuotationFile] = useState(null);

  // Loading and messages
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // My cases
  const [myCases, setMyCases] = useState([]);
  const [expandedCase, setExpandedCase] = useState(null);

  const [myFilters, setMyFilters] = useState({
    status: '',
    from: '',
    to: '',
    search: '',
  });


  // Fetch pending cases
  const fetchCases = async () => {
    try {
      const result = await getOperationPendingCases();
      setCases(result || []);
    } catch (err) {
      console.error('Failed to fetch operation cases:', err);
    }
  };

  // Fetch operation's submitted cases
  const fetchMyCases = async () => {
    try {
      const result = await getMyCases();
      setMyCases(result || []);
    } catch (err) {
      console.error('Failed to fetch my cases:', err);
    }
  };

  // Initial loading
  useEffect(() => {
    fetchCases();
    fetchMyCases();

    getTemplate('sto').then(setStoTemplate).catch(console.error);
    getTemplate('technical').then(setTechnicalTemplate).catch(console.error);
    getTemplate('operation').then(setMyTemplate).catch(console.error);
  }, []);

  useEffect(() => {
    if (tab === 'mycases') {
      fetchMyCases();
    }
  }, [tab]);

  // Open case details
  const openCase = (c) => {
    markCaseViewed(c._id);

    setSelectedCase(c);
    setValues({});
    setFileValues({});
    setQuotationFile(null);

    setMessage('');
    setError('');
  };

  // Operation form changes
  const handleFieldChange = (fieldId, value) => {
    setValues((previous) => ({
      ...previous,
      [fieldId]: value,
    }));
  };

  const handleFieldFileChange = (fieldId, file) => {
    setFileValues((previous) => ({
      ...previous,
      [fieldId]: file,
    }));
  };

  // Submit Operation final report
  const handleSubmit = async (e) => {
    e.preventDefault();

    setError('');

    if (!quotationFile) {
      setError('Please upload the quotation file');
      return;
    }

    setLoading(true);

    try {
      const formData = new FormData();

      formData.append('data', JSON.stringify(values));
      formData.append('quotationFile', quotationFile);

      Object.values(fileValues).forEach((file) => {
        if (file) {
          formData.append('files', file);
        }
      });

      await submitOperationReview(selectedCase._id, formData);

      setMessage('Final report sent to Admin for approval');

      setSelectedCase(null);
      setQuotationFile(null);
      setValues({});
      setFileValues({});

      await fetchCases();
      await fetchMyCases();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        'Something went wrong while submitting the report'
      );
    } finally {
      setLoading(false);
    }
  };

  // Filter cases
  const myFiltered = filterCases(myCases, myFilters);

  // Dashboard tabs
  const tabs = [
    {
      key: 'pending',
      label: `Pending (${cases.length})`,
    },
    {
      key: 'execution',
      label: 'Execution Report',
    },
    {
      key: 'mycases',
      label: `My Cases (${myCases.length})`,
    },
  ];

  return (
    <DashboardLayout
      title="Operation Review"
      subtitle="Final report, quotation, agreement and execution report"
      icon={Boxes}
    >
      {/* Dashboard tabs */}
      <div className="flex gap-2 mb-5 flex-wrap">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => {
              setTab(t.key);
              setSelectedCase(null);
                        setMessage('');
              setError('');
            }}
            className="px-4 py-2 rounded-lg text-sm font-medium transition"
            style={
              tab === t.key
                ? {
                    background: 'var(--accent)',
                    color: '#fff',
                  }
                : {
                    background: 'var(--surface)',
                    border: '1px solid var(--border)',
                    color: 'var(--text)',
                  }
            }
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Execution Report */}
      {tab === 'execution' ? (
        <ExecutionReportPanel />
      ) : tab === 'mycases' ? (

        /* My Cases */
        <div>
          <CaseFilterBar
            filters={myFilters}
            onChange={setMyFilters}
            onExport={() =>
              exportCasesToPDF(myFiltered, 'My Operation Reports')
            }
            resultCount={myFiltered.length}
          />

          <MyCasesList
            cases={myFiltered}
            expandedCase={expandedCase}
            onToggle={(id) =>
              setExpandedCase(
                expandedCase === id ? null : id
              )
            }
            emptyText="You haven't submitted any final reports yet."
            onDownload={(c) =>
              exportCasesToPDF([c], 'My Operation Reports')
            }
            renderContent={(c) => (
              <div className="space-y-4">
                {hasLead(c) && (
                  <LeadInfoCard lead={c.leadId} />
                )}

                {c.operationForm?.quotationFile?.fileUrl && (
                  <a
                    href={c.operationForm.quotationFile.fileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm hover:underline"
                    style={{ color: 'var(--accent)' }}
                  >
                    <FileUp size={14} />
                    View Uploaded Quotation
                  </a>
                )}

                <EditableCaseData
                  caseId={c._id}
                  fields={myTemplate?.fields}
                  data={c.operationForm?.data}
                  onUpdated={fetchMyCases}
                />

                {/* Existing Agreement document */}
                {c.agreement?.file?.fileUrl && (
                  <div
                    className="rounded-xl p-4 space-y-2"
                    style={boxStyle}
                  >
                    <p className="text-sm font-semibold">
                      <FileText
                        size={15}
                        className="inline mr-2"
                        style={{ color: 'var(--accent)' }}
                      />
                      Agreement Document
                    </p>

                    <a
                      href={c.agreement.file.fileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-sm underline"
                      style={{ color: 'var(--accent)' }}
                    >
                      View Agreement
                    </a>

                    <p className="text-xs text-[var(--text-muted)]">
                      {c.agreement.submittedAt
                        ? 'Submitted to Admin'
                        : 'Draft saved'}
                    </p>

                    {c.agreement.approval?.approved === true && (
                      <p className="text-sm text-green-600">
                        Admin approved this agreement.
                      </p>
                    )}

                    {c.agreement.approval?.approved === false && (
                      <p className="text-sm text-red-600">
                        Agreement rejected by Admin.
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          />
        </div>
      ) : (

        /* Pending Cases */
        <AnimatePresence mode="wait">
          {!selectedCase ? (
            <motion.div
              key="list"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-3"
            >
              {message && (
                <div
                  className="p-4 rounded-xl text-sm mb-2"
                  style={{
                    background: '#f0fdf4',
                    border: '1px solid #bbf7d0',
                    color: '#15803d',
                  }}
                >
                  {message}
                </div>
              )}

              {cases.length === 0 && (
                <p className="text-[var(--text-muted)] text-sm">
                  No pending cases right now.
                </p>
              )}

              {cases.map((c, i) => (
                <CaseCard
                  key={c._id}
                  c={c}
                  index={i}
                  onClick={() => openCase(c)}
                />
              ))}
            </motion.div>
          ) : (
            <motion.div
              key="detail"
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 24 }}
              transition={{ duration: 0.25 }}
              className="rounded-2xl p-5 sm:p-8"
              style={{
                background: 'var(--surface)',
                border: '1px solid var(--border)',
                boxShadow: 'var(--shadow-md)',
              }}
            >
              {/* Back button */}
              <button
                onClick={() => {
                  setSelectedCase(null);
                              }}
                className="flex items-center gap-1 text-sm text-[var(--text-muted)] hover:text-[var(--text-h)] mb-5"
              >
                <ArrowLeft size={15} />
                Back to list
              </button>

              {/* Case heading */}
              <h2 className="font-heading text-lg sm:text-xl text-[var(--text-h)]">
                {selectedCase.siteName}
              </h2>

              <p className="font-mono text-sm text-[var(--text-muted)] mb-5">
                {selectedCase.caseNumber}
              </p>

              {/* Lead Information */}
              {hasLead(selectedCase) && (
                <div className="mb-4">
                  <LeadInfoCard lead={selectedCase.leadId} />
                </div>
              )}

              {/* STO Report */}
              <div
                className="rounded-xl p-4 mb-3"
                style={boxStyle}
              >
                <p
                  className="text-xs font-semibold uppercase tracking-wide mb-2"
                  style={{ color: 'var(--accent)' }}
                >
                  STO Report
                </p>

                <CaseDataDisplay
                  fields={stoTemplate?.fields}
                  data={selectedCase.stoForm?.data}
                />

                <FileLinks files={selectedCase.stoForm?.files} />
              </div>

              {/* Technical Report */}
              <div
                className="rounded-xl p-4 mb-6"
                style={boxStyle}
              >
                <p
                  className="text-xs font-semibold uppercase tracking-wide mb-2"
                  style={{ color: 'var(--accent)' }}
                >
                  Technical Report
                </p>

                <CaseDataDisplay
                  fields={technicalTemplate?.fields}
                  data={selectedCase.technicalForm?.data}
                />

                <FileLinks files={selectedCase.technicalForm?.files} />
              </div>

              {/* Operation Final Report Form */}
              <form
                  onSubmit={handleSubmit}
                  className="space-y-5"
                >
                  {error && (
                    <div
                      className="text-sm rounded-lg px-3 py-2"
                      style={{
                        background: '#fef2f2',
                        color: '#dc2626',
                        border: '1px solid #fecaca',
                      }}
                    >
                      {error}
                    </div>
                  )}

                  {/* Quotation */}
                  <div
                    className="rounded-xl p-4 space-y-3"
                    style={{
                      background: 'var(--accent-bg)',
                      border: '1px solid var(--accent-border)',
                    }}
                  >
                    <p
                      className="text-xs font-bold uppercase tracking-wide"
                      style={{ color: 'var(--accent)' }}
                    >
                      Quotation
                    </p>

                    <a
                      href="https://bricknbath-quotation-maker.vercel.app/"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 text-sm font-medium px-4 py-2 rounded-lg transition"
                      style={{
                        background: 'var(--accent)',
                        color: '#fff',
                      }}
                    >
                      <ExternalLink size={15} />
                      Open Quotation Maker
                    </a>

                    <div>
                      <label className="block text-sm font-medium text-[var(--text-h)] mb-1.5">
                        Upload Quotation File{' '}
                        <span style={{ color: 'var(--accent)' }}>
                          *
                        </span>
                      </label>

                      <label
                        className="flex items-center gap-2 rounded-xl py-3 px-4 cursor-pointer text-sm transition"
                        style={{
                          background: 'var(--surface)',
                          border: '2px dashed var(--accent-border)',
                          color: 'var(--text)',
                        }}
                      >
                        <FileUp
                          size={16}
                          style={{ color: 'var(--accent)' }}
                        />

                        {quotationFile
                          ? quotationFile.name
                          : 'Click to upload the downloaded quotation'}

                        <input
                          type="file"
                          accept=".pdf,.doc,.docx"
                          onChange={(e) =>
                            setQuotationFile(
                              e.target.files?.[0] || null
                            )
                          }
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>

                  <hr style={{ borderColor: 'var(--border)' }} />

                  <p
                    className="text-xs font-bold uppercase tracking-wide"
                    style={{ color: 'var(--accent)' }}
                  >
                    Final Report
                  </p>

                  {myTemplate === null ? (
                    <p className="text-sm text-[var(--text-muted)]">
                      Loading form...
                    </p>
                  ) : (
                    <DynamicFormRenderer
                      fields={myTemplate?.fields || []}
                      values={values}
                      onChange={handleFieldChange}
                      onFileChange={handleFieldFileChange}
                    />
                  )}

                  <motion.button
                    whileTap={{ scale: 0.98 }}
                    type="submit"
                    disabled={loading}
                    className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl font-medium text-white transition disabled:opacity-50"
                    style={{ background: 'var(--accent)' }}
                  >
                    {loading ? (
                      <Loader2
                        size={18}
                        className="animate-spin"
                      />
                    ) : (
                      <CheckCircle2 size={18} />
                    )}

                    {loading
                      ? 'Submitting...'
                      : 'Send Final Report to Admin'}
                  </motion.button>
                </form>

           


            </motion.div>
          )}
        </AnimatePresence>
      )}
    </DashboardLayout>
  );
};

export default OperationDashboard;
