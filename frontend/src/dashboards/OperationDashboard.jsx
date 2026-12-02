import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  CheckCircle2,
  Boxes,
  Loader2,
  ExternalLink,
  FileUp,
  FileText,
  Clock,
  ClipboardCheck,
  FolderKanban,
  Menu,
  X,
  ChevronRight,
  Sparkles,
  User,
  Phone,
  Mail,
  MapPin,
  Hash,
} from 'lucide-react';

import DashboardLayout from '../components/DashboardLayout';
import CaseCard from '../components/CaseCard';
import DynamicFormRenderer from '../components/DynamicFormRenderer';
import CaseDataDisplay from '../components/CaseDataDisplay';
import EditableCaseData from '../components/EditableCaseData';
import MyCasesList from '../components/MyCasesList';
import CaseFilterBar from '../components/CaseFilterBar';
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
  c.leadId && typeof c.leadId === 'object' && c.leadId.customerName;

// Compact Lead Info Card (smaller, cleaner layout)
const CompactLeadInfo = ({ lead }) => {
  if (!lead) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-xl px-3.5 py-2.5 text-xs"
      style={{
        background: 'var(--code-bg)',
        border: '1px solid var(--border)',
      }}
    >
      <div className="flex items-center justify-between gap-2 pb-1.5 mb-1.5 border-b border-[var(--border)]">
        <span
          className="font-bold uppercase tracking-wider text-[10px] flex items-center gap-1"
          style={{ color: 'var(--accent)' }}
        >
          <User size={12} />
          Lead Details
        </span>
        {lead.leadCode && (
          <span className="font-mono text-[11px] text-[var(--text-muted)]">
            #{lead.leadCode}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-[var(--text)]">
        {lead.customerName && (
          <div className="flex items-center gap-1.5 truncate">
            <User size={12} className="shrink-0 text-[var(--text-muted)]" />
            <span className="font-semibold text-[var(--text-h)] truncate">
              {lead.customerName}
            </span>
          </div>
        )}

        {lead.phone && (
          <div className="flex items-center gap-1.5 truncate">
            <Phone size={12} className="shrink-0 text-[var(--text-muted)]" />
            <span className="truncate">{lead.phone}</span>
          </div>
        )}

        {lead.email && (
          <div className="flex items-center gap-1.5 truncate">
            <Mail size={12} className="shrink-0 text-[var(--text-muted)]" />
            <span className="truncate">{lead.email}</span>
          </div>
        )}

        {(lead.city || lead.address) && (
          <div className="flex items-center gap-1.5 truncate">
            <MapPin size={12} className="shrink-0 text-[var(--text-muted)]" />
            <span className="truncate">
              {lead.city || lead.address}
            </span>
          </div>
        )}
      </div>
    </motion.div>
  );
};

// Display uploaded files
const FileLinks = ({ files }) =>
  files?.length > 0 ? (
    <div className="flex flex-wrap gap-2 pt-2.5">
      {files.map((f, i) => (
        <motion.a
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
          key={i}
          href={f.fileUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full transition"
          style={{
            color: 'var(--accent)',
            background: 'var(--accent-bg)',
            border: '1px solid var(--accent-border)',
          }}
        >
          <FileText size={12} />
          {f.fileName}
        </motion.a>
      ))}
    </div>
  ) : null;

const OperationDashboard = () => {
  // Default selected tab: 'pending'
  const [tab, setTab] = useState('pending');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Pending cases
  const [cases, setCases] = useState([]);
  const [selectedCase, setSelectedCase] = useState(null);
  const [selectedCaseIndex, setSelectedCaseIndex] = useState(null);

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
  const openCase = (c, index) => {
    markCaseViewed(c._id);
    setSelectedCase(c);
    setSelectedCaseIndex(index);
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
      setSelectedCaseIndex(null);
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

  // Filter cases + add serial number
  const myFiltered = filterCases(myCases, myFilters).map((item, idx) => ({
    ...item,
    serialNumber: idx + 1,
  }));

  // Sidebar Navigation Items
  const navItems = [
    {
      key: 'pending',
      label: 'Pending Cases',
      subtitle: 'Awaiting final review',
      icon: Clock,
      count: cases.length,
    },
    {
      key: 'execution',
      label: 'Execution Report',
      subtitle: 'Site progress & logs',
      icon: ClipboardCheck,
      count: null,
    },
    {
      key: 'mycases',
      label: 'My Submitted Cases',
      subtitle: 'Reports & agreements',
      icon: FolderKanban,
      count: myCases.length,
    },
  ];

  const handleTabSwitch = (key) => {
    setTab(key);
    setSelectedCase(null);
    setSelectedCaseIndex(null);
    setMessage('');
    setError('');
    setMobileSidebarOpen(false);
  };

  // Reusable Compact Sidebar Content
  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Compact Sidebar Header */}
      <div
        className="p-3 mb-2 rounded-xl flex items-center gap-2.5"
        style={{
          background: 'var(--accent-bg)',
          border: '1px solid var(--accent-border)',
        }}
      >
        <div
          className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
          style={{ background: 'var(--accent)', color: '#fff' }}
        >
          <Boxes size={17} />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-bold text-[var(--text-h)] truncate">
            Operations Hub
          </p>
          <p className="text-[11px] text-[var(--text-muted)] truncate">
            Total: {cases.length + myCases.length} Cases
          </p>
        </div>
      </div>

      {/* Navigation Links */}
      <p className="px-2.5 pt-2 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
        Pages
      </p>

      <nav className="space-y-1 flex-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = tab === item.key;

          return (
            <button
              key={item.key}
              onClick={() => handleTabSwitch(item.key)}
              className="relative w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left transition-colors group"
              style={{
                color: isActive ? '#fff' : 'var(--text)',
              }}
            >
              {isActive && (
                <motion.div
                  layoutId="activeSidebarTab"
                  transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                  className="absolute inset-0 rounded-xl shadow-xs"
                  style={{ background: 'var(--accent)' }}
                />
              )}

              <div className="relative z-10 flex items-center gap-2.5 min-w-0">
                <div
                  className="p-1.5 rounded-lg transition-colors"
                  style={{
                    background: isActive
                      ? 'rgba(255, 255, 255, 0.2)'
                      : 'var(--code-bg)',
                    color: isActive ? '#fff' : 'var(--accent)',
                  }}
                >
                  <Icon size={15} />
                </div>

                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-semibold truncate">
                    {item.label}
                  </p>
                  <p
                    className="text-[10px] truncate"
                    style={{
                      color: isActive
                        ? 'rgba(255,255,255,0.85)'
                        : 'var(--text-muted)',
                    }}
                  >
                    {item.subtitle}
                  </p>
                </div>
              </div>

              <div className="relative z-10 flex items-center gap-1 shrink-0 ml-1.5">
                {item.count !== null && (
                  <span
                    className="text-[11px] font-bold px-2 py-0.5 rounded-full"
                    style={{
                      background: isActive
                        ? 'rgba(255,255,255,0.25)'
                        : 'var(--accent-bg)',
                      color: isActive ? '#fff' : 'var(--accent)',
                    }}
                  >
                    {item.count}
                  </span>
                )}
                <ChevronRight
                  size={14}
                  className={`transition-transform duration-200 ${
                    isActive
                      ? 'translate-x-0.5 opacity-100'
                      : 'opacity-40 group-hover:translate-x-0.5'
                  }`}
                />
              </div>
            </button>
          );
        })}
      </nav>

      {/* Compact Count Summary */}
      <div
        className="mt-4 p-3 rounded-xl text-xs space-y-1.5"
        style={boxStyle}
      >
        <div className="flex items-center gap-1.5 font-semibold text-[var(--text-h)]">
          <Sparkles size={13} style={{ color: 'var(--accent)' }} />
          <span>Case Count</span>
        </div>
        <div className="flex justify-between text-[11px] text-[var(--text-muted)]">
          <span>1. Pending</span>
          <span className="font-bold text-[var(--text-h)]">{cases.length}</span>
        </div>
        <div className="flex justify-between text-[11px] text-[var(--text-muted)]">
          <span>2. Submitted</span>
          <span className="font-bold text-[var(--text-h)]">{myCases.length}</span>
        </div>
      </div>
    </div>
  );

  return (
    <DashboardLayout
      title="Operation Review"
      subtitle="Final report, quotation, agreement and execution report"
      icon={Boxes}
    >
      {/* Mobile Header Bar for Sidebar Drawer */}
      <div className="lg:hidden flex items-center justify-between mb-3 px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)]">
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-[var(--text-muted)]">
            Section:
          </span>
          <span
            className="text-xs font-bold"
            style={{ color: 'var(--accent)' }}
          >
            {navItems.find((n) => n.key === tab)?.label}
          </span>
        </div>
        <button
          onClick={() => setMobileSidebarOpen(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-white"
          style={{ background: 'var(--accent)' }}
        >
          <Menu size={15} />
          Menu
        </button>
      </div>

      {/* Mobile Drawer Overlay */}
      <AnimatePresence>
        {mobileSidebarOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileSidebarOpen(false)}
              className="fixed inset-0 bg-black/50 backdrop-blur-xs z-40 lg:hidden"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 300 }}
              className="fixed top-0 left-0 bottom-0 w-64 p-3.5 z-50 lg:hidden shadow-2xl overflow-y-auto"
              style={{
                background: 'var(--surface)',
                borderRight: '1px solid var(--border)',
              }}
            >
              <div className="flex justify-end mb-1">
                <button
                  onClick={() => setMobileSidebarOpen(false)}
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-h)]"
                >
                  <X size={18} />
                </button>
              </div>
              <SidebarContent />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Split Layout: Compact Left Sidebar + Right Content */}
      <div className="flex flex-col lg:flex-row gap-5 items-start">
        {/* Desktop Sticky Left Sidebar */}
        <aside
          className="hidden lg:block w-60 shrink-0 sticky top-5 rounded-2xl p-3"
          style={{
            background: 'var(--surface)',
            border: '1px solid var(--border)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <SidebarContent />
        </aside>

        {/* Right Main Content Area */}
        <main className="flex-1 w-full min-w-0">
          <AnimatePresence mode="wait">
            {/* TAB 1: EXECUTION REPORT */}
            {tab === 'execution' && (
              <motion.div
                key="execution"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.18 }}
              >
                <ExecutionReportPanel />
              </motion.div>
            )}

            {/* TAB 2: MY CASES */}
            {tab === 'mycases' && (
              <motion.div
                key="mycases"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.18 }}
                className="space-y-3"
              >
                {/* Numbering Summary Strip */}
                <div
                  className="flex items-center justify-between px-3.5 py-2 rounded-xl text-xs"
                  style={boxStyle}
                >
                  <span className="font-semibold text-[var(--text-h)] flex items-center gap-1.5">
                    <Hash size={13} style={{ color: 'var(--accent)' }} />
                    Total Submitted Cases: {myFiltered.length}
                  </span>
                  <span className="text-[var(--text-muted)]">
                    Numbered 1 to {myFiltered.length}
                  </span>
                </div>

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
                    setExpandedCase(expandedCase === id ? null : id)
                  }
                  emptyText="You haven't submitted any final reports yet."
                  onDownload={(c) =>
                    exportCasesToPDF([c], 'My Operation Reports')
                  }
                  renderContent={(c) => (
                    <div className="space-y-3">
                      {/* Number Badge inside expanded item */}
                      <div className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[var(--accent-bg)] text-[var(--accent)]">
                        Case #{c.serialNumber}
                      </div>

                      {hasLead(c) && <CompactLeadInfo lead={c.leadId} />}

                      {c.operationForm?.quotationFile?.fileUrl && (
                        <a
                          href={c.operationForm.quotationFile.fileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-medium hover:underline"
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
                          className="rounded-xl p-3 space-y-1.5 text-xs"
                          style={boxStyle}
                        >
                          <p className="font-semibold flex items-center gap-1.5">
                            <FileText
                              size={14}
                              style={{ color: 'var(--accent)' }}
                            />
                            Agreement Document
                          </p>

                          <a
                            href={c.agreement.file.fileUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-block underline"
                            style={{ color: 'var(--accent)' }}
                          >
                            View Agreement
                          </a>

                          <p className="text-[11px] text-[var(--text-muted)]">
                            {c.agreement.submittedAt
                              ? 'Submitted to Admin'
                              : 'Draft saved'}
                          </p>

                          {c.agreement.approval?.approved === true && (
                            <p className="font-medium text-green-600">
                              ✓ Admin approved this agreement.
                            </p>
                          )}

                          {c.agreement.approval?.approved === false && (
                            <p className="font-medium text-red-600">
                              ✕ Agreement rejected by Admin.
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                />
              </motion.div>
            )}

            {/* TAB 3: PENDING CASES (DEFAULT) */}
            {tab === 'pending' && (
              <motion.div
                key="pending"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.18 }}
              >
                <AnimatePresence mode="wait">
                  {!selectedCase ? (
                    <motion.div
                      key="list"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="space-y-2.5"
                    >
                      {/* Numbering Header for Pending List */}
                      {cases.length > 0 && (
                        <div
                          className="flex items-center justify-between px-3.5 py-2 rounded-xl text-xs"
                          style={boxStyle}
                        >
                          <span className="font-semibold text-[var(--text-h)] flex items-center gap-1.5">
                            <Hash size={13} style={{ color: 'var(--accent)' }} />
                            Pending Cases ({cases.length})
                          </span>
                          <span className="text-[var(--text-muted)]">
                            Click any numbered case to review
                          </span>
                        </div>
                      )}

                      {message && (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.96 }}
                          animate={{ opacity: 1, scale: 1 }}
                          className="p-3.5 rounded-xl text-xs sm:text-sm flex items-center gap-2 font-medium"
                          style={{
                            background: '#f0fdf4',
                            border: '1px solid #bbf7d0',
                            color: '#15803d',
                          }}
                        >
                          <CheckCircle2 size={17} />
                          {message}
                        </motion.div>
                      )}

                      {cases.length === 0 && (
                        <div
                          className="rounded-2xl p-8 text-center space-y-1.5"
                          style={{
                            background: 'var(--surface)',
                            border: '1px solid var(--border)',
                          }}
                        >
                          <CheckCircle2
                            size={28}
                            className="mx-auto opacity-40"
                            style={{ color: 'var(--accent)' }}
                          />
                          <p className="text-sm font-medium text-[var(--text-h)]">
                            All caught up!
                          </p>
                          <p className="text-xs text-[var(--text-muted)]">
                            No pending cases right now.
                          </p>
                        </div>
                      )}

                      {/* Numbered Pending Case Rows */}
                      {cases.map((c, i) => (
                        <div key={c._id} className="flex items-start gap-2.5">
                          <span
                            className="mt-3 w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0"
                            style={{
                              background: 'var(--accent-bg)',
                              color: 'var(--accent)',
                              border: '1px solid var(--accent-border)',
                            }}
                          >
                            {i + 1}
                          </span>
                          <div className="flex-1 min-w-0">
                            <CaseCard
                              c={c}
                              index={i}
                              onClick={() => openCase(c, i + 1)}
                            />
                          </div>
                        </div>
                      ))}
                    </motion.div>
                  ) : (
                    <motion.div
                      key="detail"
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                      transition={{ duration: 0.22 }}
                      className="rounded-2xl p-4 sm:p-6"
                      style={{
                        background: 'var(--surface)',
                        border: '1px solid var(--border)',
                        boxShadow: 'var(--shadow-md)',
                      }}
                    >
                      {/* Top Bar: Back + Case Number Pill */}
                      <div className="flex items-center justify-between gap-2 mb-4">
                        <button
                          onClick={() => {
                            setSelectedCase(null);
                            setSelectedCaseIndex(null);
                          }}
                          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[var(--text-muted)] hover:text-[var(--text-h)] transition"
                        >
                          <ArrowLeft size={15} />
                          Back to list
                        </button>

                        {selectedCaseIndex !== null && (
                          <span
                            className="text-xs font-bold px-2.5 py-1 rounded-full"
                            style={{
                              background: 'var(--accent-bg)',
                              color: 'var(--accent)',
                              border: '1px solid var(--accent-border)',
                            }}
                          >
                            Case #{selectedCaseIndex} of {cases.length}
                          </span>
                        )}
                      </div>

                      {/* Compact Case Heading */}
                      <div className="mb-4">
                        <h2 className="font-heading text-lg sm:text-xl font-bold text-[var(--text-h)]">
                          {selectedCase.siteName}
                        </h2>
                        <p className="font-mono text-xs text-[var(--text-muted)] mt-0.5">
                          {selectedCase.caseNumber}
                        </p>
                      </div>

                      {/* Compact Lead Information */}
                      {hasLead(selectedCase) && (
                        <div className="mb-3">
                          <CompactLeadInfo lead={selectedCase.leadId} />
                        </div>
                      )}

                      {/* STO Report */}
                      <div className="rounded-xl p-3.5 mb-2.5" style={boxStyle}>
                        <p
                          className="text-[11px] font-bold uppercase tracking-wide mb-1.5"
                          style={{ color: 'var(--accent)' }}
                        >
                          1. STO Report
                        </p>

                        <CaseDataDisplay
                          fields={stoTemplate?.fields}
                          data={selectedCase.stoForm?.data}
                        />

                        <FileLinks files={selectedCase.stoForm?.files} />
                      </div>

                      {/* Technical Report */}
                      <div className="rounded-xl p-3.5 mb-5" style={boxStyle}>
                        <p
                          className="text-[11px] font-bold uppercase tracking-wide mb-1.5"
                          style={{ color: 'var(--accent)' }}
                        >
                          2. Technical Report
                        </p>

                        <CaseDataDisplay
                          fields={technicalTemplate?.fields}
                          data={selectedCase.technicalForm?.data}
                        />

                        <FileLinks files={selectedCase.technicalForm?.files} />
                      </div>

                      {/* Operation Final Report Form */}
                      <form onSubmit={handleSubmit} className="space-y-4">
                        {error && (
                          <motion.div
                            initial={{ opacity: 0, y: -4 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="text-xs sm:text-sm rounded-lg px-3 py-2 font-medium"
                            style={{
                              background: '#fef2f2',
                              color: '#dc2626',
                              border: '1px solid #fecaca',
                            }}
                          >
                            {error}
                          </motion.div>
                        )}

                        {/* Compact Quotation Box */}
                        <div
                          className="rounded-xl p-3.5 space-y-2.5"
                          style={{
                            background: 'var(--accent-bg)',
                            border: '1px solid var(--accent-border)',
                          }}
                        >
                          <p
                            className="text-[11px] font-bold uppercase tracking-wide"
                            style={{ color: 'var(--accent)' }}
                          >
                            3. Quotation
                          </p>

                          <motion.a
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.98 }}
                            href="https://bricknbath-quotation-maker.vercel.app/"
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium px-3.5 py-2 rounded-lg transition shadow-xs"
                            style={{
                              background: 'var(--accent)',
                              color: '#fff',
                            }}
                          >
                            <ExternalLink size={14} />
                            Open Quotation Maker
                          </motion.a>

                          <div>
                            <label className="block text-xs sm:text-sm font-medium text-[var(--text-h)] mb-1">
                              Upload Quotation File{' '}
                              <span style={{ color: 'var(--accent)' }}>*</span>
                            </label>

                            <label
                              className="flex items-center gap-2 rounded-xl py-2.5 px-3.5 cursor-pointer text-xs sm:text-sm transition hover:opacity-90"
                              style={{
                                background: 'var(--surface)',
                                border: '2px dashed var(--accent-border)',
                                color: 'var(--text)',
                              }}
                            >
                              <FileUp
                                size={15}
                                style={{ color: 'var(--accent)' }}
                              />

                              <span className="truncate">
                                {quotationFile
                                  ? quotationFile.name
                                  : 'Click to upload the downloaded quotation'}
                              </span>

                              <input
                                type="file"
                                accept=".pdf,.doc,.docx"
                                onChange={(e) =>
                                  setQuotationFile(e.target.files?.[0] || null)
                                }
                                className="hidden"
                              />
                            </label>
                          </div>
                        </div>

                        <hr style={{ borderColor: 'var(--border)' }} />

                        <p
                          className="text-[11px] font-bold uppercase tracking-wide"
                          style={{ color: 'var(--accent)' }}
                        >
                          4. Final Report
                        </p>

                        {myTemplate === null ? (
                          <div className="flex items-center gap-2 text-xs sm:text-sm text-[var(--text-muted)]">
                            <Loader2 size={15} className="animate-spin" />
                            Loading form...
                          </div>
                        ) : (
                          <DynamicFormRenderer
                            fields={myTemplate?.fields || []}
                            values={values}
                            onChange={handleFieldChange}
                            onFileChange={handleFieldFileChange}
                          />
                        )}

                        <motion.button
                          whileHover={{ scale: 1.01 }}
                          whileTap={{ scale: 0.98 }}
                          type="submit"
                          disabled={loading}
                          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold text-white transition disabled:opacity-50 shadow-sm"
                          style={{ background: 'var(--accent)' }}
                        >
                          {loading ? (
                            <Loader2 size={17} className="animate-spin" />
                          ) : (
                            <CheckCircle2 size={17} />
                          )}

                          {loading
                            ? 'Submitting...'
                            : 'Send Final Report to Admin'}
                        </motion.button>
                      </form>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            )}
          </AnimatePresence>
        </main>
      </div>
    </DashboardLayout>
  );
};

export default OperationDashboard;