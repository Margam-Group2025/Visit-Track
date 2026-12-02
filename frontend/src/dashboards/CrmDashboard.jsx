import { useEffect, useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MapPin, Link2, Users, ArrowLeft, Plus, UserCheck, Phone, Mail,
  Loader2, Pencil, Save, X, RefreshCw, Search, CheckCircle2, Clock,
  History, Briefcase, FileText, Hash, IndianRupee, FileSpreadsheet,
  Upload, Download, AlertCircle, ChevronLeft, ChevronRight, LayoutGrid,
  UserPlus, FolderKanban
} from 'lucide-react';
import DashboardLayout from '../components/DashboardLayout';
import CaseTimeline from '../components/CaseTimeline';
import { formatDateTime } from '../utils/formatDate';
import { getCrmAssignedCases, markCaseViewed, crmSubmitCompletion } from '../api/caseApi';
import {
  createLead,
  getMyLeads,
  getStoUsers,
  assignLead,
  updateLead,
  previewLeadsExcel,
  importLeadsExcel,
} from '../api/leadApi';

const inputStyle = {
  background: 'var(--code-bg)',
  border: '1px solid var(--border)',
  color: 'var(--text-h)',
};

const leadStatusConfig = {
  unassigned: { bg: '#fef3c7', text: '#d97706', dot: '#f59e0b', label: 'Unassigned' },
  assigned: { bg: '#e0f2fe', text: '#0284c7', dot: '#0ea5e9', label: 'Assigned' },
  visited: { bg: '#dcfce7', text: '#15803d', dot: '#22c55e', label: 'Visited' },
};

const emptyLead = { customerName: '', phone: '', email: '', location: '', notes: '' };

const CrmDashboard = () => {
  // Sidebar active section: 'leads' | 'add-lead' | 'bulk-import' | 'cases'
  const [activeSection, setActiveSection] = useState('leads');

  // Leads state
  const [leads, setLeads] = useState([]);
  const [stoUsers, setStoUsers] = useState([]);
  const [newLead, setNewLead] = useState(emptyLead);
  const [leadLoading, setLeadLoading] = useState(false);
  const [leadMessage, setLeadMessage] = useState('');

  // Excel bulk import
  const [excelFile, setExcelFile] = useState(null);
  const [excelPreview, setExcelPreview] = useState(null);
  const [excelLoading, setExcelLoading] = useState(false);
  const [excelImporting, setExcelImporting] = useState(false);
  const [excelMessage, setExcelMessage] = useState('');
  const [excelImportResult, setExcelImportResult] = useState(null);

  // Filtering, Search & Pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  // Assign / reassign
  const [selection, setSelection] = useState({});
  const [reassigningId, setReassigningId] = useState(null);
  const [assigningId, setAssigningId] = useState(null);
  const [expandedHistoryId, setExpandedHistoryId] = useState(null);

  // Edit lead modal
  const [editingLead, setEditingLead] = useState(null);
  const [editValues, setEditValues] = useState(emptyLead);
  const [editSaving, setEditSaving] = useState(false);

  // Cases state
  const [cases, setCases] = useState([]);
  const [selectedCase, setSelectedCase] = useState(null);
  const [amount, setAmount] = useState('');
  const [completionRemarks, setCompletionRemarks] = useState('');
  const [completionLoading, setCompletionLoading] = useState(false);
  const [completionMessage, setCompletionMessage] = useState('');

  const fetchLeads = async () => {
    try {
      const data = await getMyLeads();
      setLeads(data || []);
    } catch (err) {
      console.error('Error fetching leads:', err);
    }
  };

  useEffect(() => {
    fetchLeads();
    getStoUsers().then((res) => setStoUsers(res || [])).catch(() => {});
    getCrmAssignedCases().then((res) => setCases(res || [])).catch(() => {});
  }, []);

  useEffect(() => {
    if (activeSection === 'cases') {
      getCrmAssignedCases().then((res) => setCases(res || [])).catch(() => {});
    }
  }, [activeSection]);

  // Reset to page 1 when search, filter, or page size changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, itemsPerPage]);

  // Derived KPI Stats
  const stats = useMemo(() => {
    const unassigned = leads.filter((l) => l.status === 'unassigned').length;
    const assigned = leads.filter((l) => l.status === 'assigned').length;
    const visited = leads.filter((l) => l.status === 'visited').length;
    return { total: leads.length, unassigned, assigned, visited };
  }, [leads]);

  // Filtered Leads list
  const filteredLeads = useMemo(() => {
    return leads.filter((lead) => {
      const displayId = lead.leadId || (lead._id ? `LD-${lead._id.slice(-6).toUpperCase()}` : '');
      const matchesSearch =
        lead.customerName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        lead.phone?.includes(searchQuery) ||
        lead.location?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        displayId.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesStatus = statusFilter === 'all' || lead.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [leads, searchQuery, statusFilter]);

  // Paginated Leads
  const totalPages = Math.max(1, Math.ceil(filteredLeads.length / itemsPerPage));
  const paginatedLeads = useMemo(() => {
    const startIdx = (currentPage - 1) * itemsPerPage;
    return filteredLeads.slice(startIdx, startIdx + itemsPerPage);
  }, [filteredLeads, currentPage, itemsPerPage]);

  const handleCreateLead = async (e) => {
    e.preventDefault();
    setLeadLoading(true);
    setLeadMessage('');
    try {
      await createLead(newLead);
      setLeadMessage('Lead added successfully');
      setNewLead(emptyLead);
      await fetchLeads();
      setActiveSection('leads');
    } catch (err) {
      setLeadMessage(err.response?.data?.message || 'Failed to add lead');
    } finally {
      setLeadLoading(false);
    }
  };

  const handleExcelPreview = async () => {
    if (!excelFile) {
      setExcelMessage('Please choose an Excel file first.');
      return;
    }
    const extension = excelFile.name.split('.').pop()?.toLowerCase();
    if (!['xlsx', 'csv'].includes(extension)) {
      setExcelMessage('Please upload an .xlsx or .csv file.');
      return;
    }

    setExcelLoading(true);
    setExcelMessage('');
    setExcelPreview(null);
    try {
      const result = await previewLeadsExcel(excelFile);
      setExcelPreview(result);
      setExcelMessage('Preview ready. Please review the rows before importing.');
    } catch (err) {
      setExcelMessage(err.response?.data?.message || 'Unable to read this Excel file.');
    } finally {
      setExcelLoading(false);
    }
  };

  const handleExcelImport = async () => {
    if (!excelFile || !excelPreview) return;
    const validRows = Number(excelPreview.summary?.valid || 0);
    if (!validRows) {
      setExcelMessage('There are no valid new rows to import.');
      return;
    }
    setExcelImporting(true);
    setExcelMessage('');
    try {
      const result = await importLeadsExcel(excelFile);
      const imported = Number(result.imported || 0);
      const duplicates = Number(result.duplicates || 0);
      const failed = Number(result.failed || 0);
      setExcelImportResult(result);
      setExcelMessage(
        `Import completed: ${imported} created, ${duplicates} duplicate(s) skipped, ${failed} row(s) failed.`
      );
      setExcelFile(null);
      setExcelPreview(null);
      await fetchLeads();
    } catch (err) {
      setExcelMessage(err.response?.data?.message || 'Excel import failed. Please try again.');
    } finally {
      setExcelImporting(false);
    }
  };

  const downloadExcelTemplate = () => {
    const csv = [
      ['Customer Name', 'Phone', 'Email', 'Location', 'Notes'],
      ['Rahul Sharma', '9876543210', 'rahul@example.com', 'Bhubaneswar, Odisha', 'Interested in bathroom renovation'],
    ]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'bricknbath-leads-template.csv';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  const handleSubmitCompletion = async (e) => {
    e.preventDefault();
    setCompletionLoading(true);
    setCompletionMessage('');
    try {
      await crmSubmitCompletion(selectedCase._id, {
        amountReceived: amount,
        remarks: completionRemarks,
      });
      setAmount('');
      setCompletionRemarks('');
      setSelectedCase(null);
      getCrmAssignedCases().then(setCases);
    } catch (err) {
      setCompletionMessage(err.response?.data?.message || 'Failed to submit');
    } finally {
      setCompletionLoading(false);
    }
  };

  const handleAssign = async (leadId) => {
    const stoId = selection[leadId];
    if (!stoId) {
      setLeadMessage('Please select an STO first');
      return;
    }
    setAssigningId(leadId);
    setLeadMessage('');
    try {
      await assignLead(leadId, stoId);
      setSelection((p) => ({ ...p, [leadId]: '' }));
      setReassigningId(null);
      setLeadMessage('Lead assigned successfully');
      fetchLeads();
    } catch (err) {
      setLeadMessage(err.response?.data?.message || 'Failed to assign lead');
    } finally {
      setAssigningId(null);
    }
  };

  const openEditModal = (lead) => {
    setEditingLead(lead);
    setEditValues({
      customerName: lead.customerName || '',
      phone: lead.phone || '',
      email: lead.email || '',
      location: lead.location || '',
      notes: lead.notes || '',
    });
  };

  const handleSaveEdit = async () => {
    if (!editingLead) return;
    setEditSaving(true);
    try {
      await updateLead(editingLead._id, editValues);
      setEditingLead(null);
      setLeadMessage('Lead updated successfully');
      fetchLeads();
    } catch (err) {
      setLeadMessage(err.response?.data?.message || 'Failed to update lead');
    } finally {
      setEditSaving(false);
    }
  };

  const renderAssigner = (lead, isReassign) => {
    const options = stoUsers.filter((u) => u._id !== lead.assignedTo?._id);

    return (
      <div className="flex items-center gap-2 flex-wrap bg-[var(--code-bg)] p-2 rounded-xl border border-[var(--border)]">
        <select
          value={selection[lead._id] || ''}
          onChange={(e) => setSelection((p) => ({ ...p, [lead._id]: e.target.value }))}
          className="text-xs px-2.5 py-1.5 rounded-lg outline-none flex-1 min-w-[160px]"
          style={inputStyle}
        >
          <option value="">{isReassign ? 'Select new STO...' : 'Select STO...'}</option>
          {options.map((u) => (
            <option key={u._id} value={u._id}>
              {u.name} ({u.email})
            </option>
          ))}
        </select>
        <button
          onClick={() => handleAssign(lead._id)}
          disabled={assigningId === lead._id}
          className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg text-white transition disabled:opacity-50 cursor-pointer"
          style={{ background: 'var(--accent)' }}
        >
          {assigningId === lead._id ? <Loader2 size={13} className="animate-spin" /> : <UserCheck size={13} />}
          {isReassign ? 'Reassign' : 'Assign'}
        </button>
        {isReassign && (
          <button
            onClick={() => setReassigningId(null)}
            className="text-xs font-medium px-2.5 py-1.5 rounded-lg cursor-pointer"
            style={{ background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text-muted)' }}
          >
            Cancel
          </button>
        )}
      </div>
    );
  };

  // CRM Sidebar Menu Config
  const sidebarItems = [
    {
      key: 'leads',
      label: 'Leads Directory',
      icon: Users,
      badge: stats.total,
    },
    {
      key: 'add-lead',
      label: 'Add New Lead',
      icon: UserPlus,
    },
    {
      key: 'bulk-import',
      label: 'Excel Bulk Import',
      icon: FileSpreadsheet,
    },
    {
      key: 'cases',
      label: 'Assigned Cases',
      icon: FolderKanban,
      badge: cases.length,
    },
  ];

  // Smart Page Number Generator
  const getPageNumbers = () => {
    const pages = [];
    if (totalPages <= 5) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else if (currentPage <= 3) {
      pages.push(1, 2, 3, 4, '...', totalPages);
    } else if (currentPage >= totalPages - 2) {
      pages.push(1, '...', totalPages - 3, totalPages - 2, totalPages - 1, totalPages);
    } else {
      pages.push(1, '...', currentPage - 1, currentPage, currentPage + 1, '...', totalPages);
    }
    return pages;
  };

  return (
    <DashboardLayout title="CRM Portal" subtitle="Manage leads, bulk imports, and assigned cases" icon={Users}>
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        {/* ==================== DEDICATED CRM SIDEBAR ==================== */}
        <aside
          className="w-full lg:w-64 shrink-0 rounded-2xl p-4 lg:sticky lg:top-6 space-y-5"
          style={{
            background: 'var(--surface)',
            border: '1px solid var(--border)',
            boxShadow: 'var(--shadow-md)',
          }}
        >
          {/* Sidebar Title */}
          <div className="px-2 pt-1 flex items-center gap-2">
            <LayoutGrid size={15} style={{ color: 'var(--accent)' }} />
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              CRM Navigation
            </span>
          </div>

          {/* Navigation Buttons */}
          <nav className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-1 gap-1.5">
            {sidebarItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => {
                    setActiveSection(item.key);
                    setSelectedCase(null);
                  }}
                  className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer"
                  style={
                    isActive
                      ? {
                          background: 'var(--accent)',
                          color: '#fff',
                          boxShadow: '0 6px 16px -4px var(--accent-border)',
                        }
                      : {
                          background: 'transparent',
                          color: 'var(--text-h)',
                        }
                  }
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon size={16} className="shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {typeof item.badge === 'number' && (
                    <span
                      className="text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0"
                      style={
                        isActive
                          ? { background: 'rgba(255,255,255,0.22)', color: '#fff' }
                          : { background: 'var(--code-bg)', color: 'var(--text-muted)', border: '1px solid var(--border)' }
                      }
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Sidebar Live Pipeline Summary */}
          <div
            className="hidden lg:block rounded-xl p-3.5 space-y-2.5"
            style={{ background: 'var(--code-bg)', border: '1px solid var(--border)' }}
          >
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Lead Pipeline
            </p>
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-[var(--text-muted)]">
                  <span className="w-2 h-2 rounded-full bg-amber-500" /> Unassigned
                </span>
                <span className="font-bold text-[var(--text-h)]">{stats.unassigned}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-[var(--text-muted)]">
                  <span className="w-2 h-2 rounded-full bg-sky-500" /> Assigned
                </span>
                <span className="font-bold text-[var(--text-h)]">{stats.assigned}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-[var(--text-muted)]">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" /> Visited
                </span>
                <span className="font-bold text-[var(--text-h)]">{stats.visited}</span>
              </div>
            </div>
          </div>
        </aside>

        {/* ==================== MAIN CONTENT AREA ==================== */}
        <main className="flex-1 min-w-0 w-full space-y-5">
          {/* Global Toast / Alert */}
          <AnimatePresence>
            {leadMessage && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="text-sm rounded-xl px-4 py-3 flex items-center justify-between"
                style={{ background: 'var(--accent-bg)', color: 'var(--accent)', border: '1px solid var(--accent-border)' }}
              >
                <span className="font-medium">{leadMessage}</span>
                <button onClick={() => setLeadMessage('')} className="hover:opacity-75 cursor-pointer">
                  <X size={15} />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* ==================== 1. LEADS DIRECTORY VIEW ==================== */}
          {activeSection === 'leads' && (
            <div className="space-y-4">
              {/* Top KPI Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'Total Leads', value: stats.total, color: 'var(--text-h)' },
                  { label: 'Unassigned', value: stats.unassigned, color: '#d97706' },
                  { label: 'Assigned', value: stats.assigned, color: '#0284c7' },
                  { label: 'Visited', value: stats.visited, color: '#15803d' },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="p-4 rounded-2xl border border-[var(--border)] flex items-center justify-between"
                    style={{ background: 'var(--surface)' }}
                  >
                    <div>
                      <p className="text-xs font-medium text-[var(--text-muted)]">{kpi.label}</p>
                      <p className="text-2xl font-heading font-bold mt-0.5" style={{ color: kpi.color }}>
                        {kpi.value}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Filter, Search & Quick Action Toolbar */}
              <div
                className="rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
                style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
              >
                {/* Search Input */}
                <div className="relative flex-1 max-w-md">
                  <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    type="text"
                    placeholder="Search Lead ID, customer name, phone, location..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-3.5 py-2 rounded-xl text-xs outline-none"
                    style={inputStyle}
                  />
                </div>

                {/* Status Filter Pills + Add Lead Shortcut */}
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="flex gap-1 p-1 rounded-xl" style={{ background: 'var(--code-bg)', border: '1px solid var(--border)' }}>
                    {['all', 'unassigned', 'assigned', 'visited'].map((status) => (
                      <button
                        key={status}
                        onClick={() => setStatusFilter(status)}
                        className="px-3 py-1 rounded-lg text-xs font-semibold capitalize transition cursor-pointer"
                        style={
                          statusFilter === status
                            ? { background: 'var(--surface)', color: 'var(--text-h)', boxShadow: '0 1px 4px rgba(0,0,0,0.08)' }
                            : { color: 'var(--text-muted)' }
                        }
                      >
                        {status}
                      </button>
                    ))}
                  </div>

                  <button
                    onClick={() => setActiveSection('add-lead')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
                    style={{ background: 'var(--accent)' }}
                  >
                    <Plus size={14} /> New Lead
                  </button>
                </div>
              </div>

              {/* Leads List Container */}
              <div
                className="rounded-2xl overflow-hidden"
                style={{ background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-md)' }}
              >
                {/* List Header Info */}
                <div
                  className="px-5 py-3 flex items-center justify-between text-xs border-b"
                  style={{ background: 'var(--code-bg)', borderColor: 'var(--border)', color: 'var(--text-muted)' }}
                >
                  <span>
                    Showing{' '}
                    <strong className="text-[var(--text-h)]">
                      {filteredLeads.length === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1}
                    </strong>
                    –
                    <strong className="text-[var(--text-h)]">
                      {Math.min(currentPage * itemsPerPage, filteredLeads.length)}
                    </strong>{' '}
                    of <strong className="text-[var(--text-h)]">{filteredLeads.length}</strong> leads
                  </span>

                  <div className="flex items-center gap-2">
                    <span>Rows:</span>
                    <select
                      value={itemsPerPage}
                      onChange={(e) => setItemsPerPage(Number(e.target.value))}
                      className="px-2 py-1 rounded-lg text-xs font-semibold outline-none"
                      style={inputStyle}
                    >
                      {[10, 20, 50].map((num) => (
                        <option key={num} value={num}>
                          {num}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Leads Rows */}
                {paginatedLeads.length === 0 ? (
                  <div className="text-center py-14 px-4">
                    <p className="text-sm font-medium text-[var(--text-h)]">No leads found</p>
                    <p className="text-xs text-[var(--text-muted)] mt-1">
                      Try clearing your search filter or add a new lead.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
                    {paginatedLeads.map((lead, i) => {
                      const statusCfg = leadStatusConfig[lead.status] || leadStatusConfig.unassigned;
                      const history = lead.assignmentHistory || [];
                      const showHistory = expandedHistoryId === lead._id;
                      const autoGeneratedLeadId =
                        lead.leadId || (lead._id ? `LD-${lead._id.slice(-6).toUpperCase()}` : 'LD-PENDING');

                      return (
                        <motion.div
                          key={lead._id}
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.18, delay: i * 0.02 }}
                          className="p-4 sm:p-5 transition-colors hover:bg-[var(--code-bg)]/40"
                        >
                          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                            {/* Left: Customer & Contact Details */}
                            <div className="space-y-1.5 flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-heading font-bold text-[var(--text-h)] text-sm sm:text-base">
                                  {lead.customerName}
                                </span>

                                <span
                                  className="inline-flex items-center gap-1 font-mono text-[11px] font-bold px-2 py-0.5 rounded-md"
                                  style={{
                                    background: 'var(--accent-bg)',
                                    color: 'var(--accent)',
                                    border: '1px solid var(--border)',
                                  }}
                                >
                                  <Hash size={10} />
                                  {autoGeneratedLeadId}
                                </span>

                                <span
                                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
                                  style={{ backgroundColor: statusCfg.bg, color: statusCfg.text }}
                                >
                                  <span
                                    className="w-1.5 h-1.5 rounded-full"
                                    style={{ backgroundColor: statusCfg.dot }}
                                  />
                                  {statusCfg.label}
                                </span>
                              </div>

                              <div className="flex items-center gap-x-4 gap-y-1 text-xs text-[var(--text-muted)] flex-wrap">
                                <span className="flex items-center gap-1 font-medium text-[var(--text)]">
                                  <Phone size={12} style={{ color: 'var(--accent)' }} /> {lead.phone}
                                </span>
                                {lead.email && (
                                  <span className="flex items-center gap-1">
                                    <Mail size={12} /> {lead.email}
                                  </span>
                                )}
                                <span className="flex items-center gap-1">
                                  <MapPin size={12} /> {lead.location}
                                </span>
                                <span className="flex items-center gap-1">
                                  <Clock size={12} /> {formatDateTime(lead.createdAt)}
                                </span>
                              </div>

                              {lead.notes && (
                                <p className="text-xs text-[var(--text)] bg-[var(--code-bg)] px-3 py-1.5 rounded-lg border border-[var(--border)] inline-block mt-1">
                                  {lead.notes}
                                </p>
                              )}
                            </div>

                            {/* Right: Assignment Controls & Edit Action */}
                            <div className="flex flex-col sm:flex-row xl:flex-col items-stretch sm:items-center xl:items-end justify-between gap-2.5 shrink-0">
                              <div className="flex items-center gap-2 justify-end">
                                {history.length > 0 && (
                                  <button
                                    onClick={() => setExpandedHistoryId(showHistory ? null : lead._id)}
                                    className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1.5 rounded-lg cursor-pointer"
                                    style={{
                                      background: 'var(--code-bg)',
                                      border: '1px solid var(--border)',
                                      color: 'var(--text-muted)',
                                    }}
                                  >
                                    <History size={12} /> Logs ({history.length})
                                  </button>
                                )}

                                <button
                                  onClick={() => openEditModal(lead)}
                                  className="inline-flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-lg transition cursor-pointer hover:border-[var(--accent)]"
                                  style={{
                                    background: 'var(--code-bg)',
                                    border: '1px solid var(--border)',
                                    color: 'var(--text-h)',
                                  }}
                                >
                                  <Pencil size={12} /> Edit
                                </button>
                              </div>

                              {/* Assignment Box */}
                              <div className="w-full sm:w-auto min-w-[260px]">
                                {lead.status === 'unassigned' && renderAssigner(lead, false)}

                                {lead.status === 'assigned' &&
                                  (reassigningId === lead._id ? (
                                    renderAssigner(lead, true)
                                  ) : (
                                    <div
                                      className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl text-xs"
                                      style={{ background: 'var(--code-bg)', border: '1px solid var(--border)' }}
                                    >
                                      <div>
                                        <span className="text-[var(--text-muted)]">STO: </span>
                                        <span className="font-semibold text-[var(--text-h)]">
                                          {lead.assignedTo?.name}
                                        </span>
                                        {lead.assignedAt && (
                                          <span className="ml-1.5 text-[11px]">
                                            {lead.viewedAt ? (
                                              <span className="text-emerald-600 font-medium">• Seen</span>
                                            ) : (
                                              <span className="text-amber-600 font-medium">• Unseen</span>
                                            )}
                                          </span>
                                        )}
                                      </div>
                                      <button
                                        onClick={() => setReassigningId(lead._id)}
                                        className="flex items-center gap-1 font-semibold hover:underline cursor-pointer shrink-0"
                                        style={{ color: 'var(--accent)' }}
                                      >
                                        <RefreshCw size={11} /> Change
                                      </button>
                                    </div>
                                  ))}

                                {lead.status === 'visited' && (
                                  <div
                                    className="px-3 py-2 rounded-xl text-xs text-right"
                                    style={{ background: 'var(--code-bg)', border: '1px solid var(--border)' }}
                                  >
                                    <span className="text-[var(--text-muted)]">Visited by </span>
                                    <span className="font-semibold text-[var(--text-h)]">
                                      {lead.assignedTo?.name}
                                    </span>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Expandable Assignment History */}
                          {showHistory && history.length > 0 && (
                            <div className="mt-3 p-3 rounded-xl bg-[var(--code-bg)] text-xs space-y-1.5 border border-[var(--border)]">
                              <p className="text-[11px] font-semibold text-[var(--text-h)] mb-1">
                                Assignment Audit Log
                              </p>
                              {history.map((h, idx) => (
                                <div key={idx} className="flex justify-between text-[11px] text-[var(--text-muted)]">
                                  <span>{h.sto?.name || 'Unassigned / Direct'}</span>
                                  <span>{formatDateTime(h.at)}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </motion.div>
                      );
                    })}
                  </div>
                )}

                {/* ==================== PAGINATION BAR ==================== */}
                {filteredLeads.length > 0 && (
                  <div
                    className="px-5 py-3.5 border-t flex flex-col sm:flex-row items-center justify-between gap-3"
                    style={{ background: 'var(--code-bg)', borderColor: 'var(--border)' }}
                  >
                    <p className="text-xs text-[var(--text-muted)]">
                      Page <strong className="text-[var(--text-h)]">{currentPage}</strong> of{' '}
                      <strong className="text-[var(--text-h)]">{totalPages}</strong>
                    </p>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                        disabled={currentPage === 1}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition disabled:opacity-40 cursor-pointer"
                        style={{
                          background: 'var(--surface)',
                          border: '1px solid var(--border)',
                          color: 'var(--text-h)',
                        }}
                      >
                        <ChevronLeft size={14} /> Prev
                      </button>

                      {getPageNumbers().map((page, idx) =>
                        page === '...' ? (
                          <span key={`ellipsis-${idx}`} className="px-2 text-xs text-[var(--text-muted)]">
                            ...
                          </span>
                        ) : (
                          <button
                            key={page}
                            onClick={() => setCurrentPage(page)}
                            className="w-8 h-8 rounded-lg text-xs font-bold transition cursor-pointer"
                            style={
                              currentPage === page
                                ? { background: 'var(--accent)', color: '#fff' }
                                : {
                                    background: 'var(--surface)',
                                    border: '1px solid var(--border)',
                                    color: 'var(--text-h)',
                                  }
                            }
                          >
                            {page}
                          </button>
                        )
                      )}

                      <button
                        onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                        disabled={currentPage === totalPages}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition disabled:opacity-40 cursor-pointer"
                        style={{
                          background: 'var(--surface)',
                          border: '1px solid var(--border)',
                          color: 'var(--text-h)',
                        }}
                      >
                        Next <ChevronRight size={14} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==================== 2. ADD NEW LEAD VIEW ==================== */}
          {activeSection === 'add-lead' && (
            <form
              onSubmit={handleCreateLead}
              className="rounded-2xl p-6 sm:p-8 space-y-5"
              style={{
                background: 'var(--surface)',
                border: '1px solid var(--border)',
                boxShadow: 'var(--shadow-md)',
              }}
            >
              <div className="flex items-center justify-between border-b border-[var(--border)] pb-4">
                <div>
                  <h3 className="font-heading text-lg font-bold text-[var(--text-h)] flex items-center gap-2">
                    <UserPlus size={19} style={{ color: 'var(--accent)' }} /> Create New Lead
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    Lead ID will be auto-generated upon saving.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveSection('leads')}
                  className="text-xs font-semibold px-3 py-1.5 rounded-lg cursor-pointer"
                  style={{ background: 'var(--code-bg)', border: '1px solid var(--border)', color: 'var(--text-h)' }}
                >
                  Back to Leads
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-h)] mb-1.5">
                    Customer Name *
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Rajesh Kumar"
                    required
                    value={newLead.customerName}
                    onChange={(e) => setNewLead({ ...newLead, customerName: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl outline-none text-sm"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-h)] mb-1.5">
                    Phone Number *
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 9876543210"
                    required
                    value={newLead.phone}
                    onChange={(e) => setNewLead({ ...newLead, phone: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl outline-none text-sm"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-h)] mb-1.5">
                    Email (Optional)
                  </label>
                  <input
                    type="email"
                    placeholder="customer@email.com"
                    value={newLead.email}
                    onChange={(e) => setNewLead({ ...newLead, email: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl outline-none text-sm"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-h)] mb-1.5">
                    Location / Address *
                  </label>
                  <input
                    type="text"
                    placeholder="City, Area or Site Address"
                    required
                    value={newLead.location}
                    onChange={(e) => setNewLead({ ...newLead, location: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl outline-none text-sm"
                    style={inputStyle}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-h)] mb-1.5">
                  Additional Notes (Optional)
                </label>
                <textarea
                  rows={3}
                  placeholder="Project scope, client requirements, preferred visit timing..."
                  value={newLead.notes}
                  onChange={(e) => setNewLead({ ...newLead, notes: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl outline-none text-sm resize-none"
                  style={inputStyle}
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setNewLead(emptyLead)}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
                  style={{ background: 'var(--code-bg)', border: '1px solid var(--border)', color: 'var(--text-muted)' }}
                >
                  Clear Form
                </button>
                <motion.button
                  whileTap={{ scale: 0.97 }}
                  type="submit"
                  disabled={leadLoading}
                  className="px-6 py-2.5 rounded-xl font-semibold text-white text-sm transition disabled:opacity-50 cursor-pointer"
                  style={{ background: 'var(--accent)' }}
                >
                  {leadLoading ? <Loader2 size={16} className="animate-spin mx-auto" /> : 'Save & Create Lead'}
                </motion.button>
              </div>
            </form>
          )}

          {/* ==================== 3. EXCEL BULK IMPORT VIEW ==================== */}
          {activeSection === 'bulk-import' && (
            <section
              className="rounded-2xl p-6 sm:p-8 space-y-5"
              style={{
                background: 'var(--surface)',
                border: '1px solid var(--border)',
                boxShadow: 'var(--shadow-md)',
              }}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
                <div>
                  <h3 className="font-heading text-lg font-bold text-[var(--text-h)] flex items-center gap-2">
                    <FileSpreadsheet size={19} style={{ color: 'var(--accent)' }} /> Import Leads from Excel
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    Upload an .xlsx or .csv file to batch create multiple leads at once.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={downloadExcelTemplate}
                  className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                  style={{ background: 'var(--code-bg)', border: '1px solid var(--border)', color: 'var(--text-h)' }}
                >
                  <Download size={14} /> Download CSV Template
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_auto] gap-2.5">
                <input
                  type="file"
                  accept=".xlsx,.csv"
                  onChange={(e) => {
                    setExcelFile(e.target.files?.[0] || null);
                    setExcelPreview(null);
                    setExcelImportResult(null);
                    setExcelMessage('');
                  }}
                  className="w-full min-w-0 px-3 py-2 rounded-xl text-xs"
                  style={inputStyle}
                />
                <button
                  type="button"
                  onClick={handleExcelPreview}
                  disabled={!excelFile || excelLoading || excelImporting}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold disabled:opacity-50 cursor-pointer"
                  style={{ background: 'var(--code-bg)', border: '1px solid var(--border)', color: 'var(--text-h)' }}
                >
                  {excelLoading ? <Loader2 size={14} className="animate-spin" /> : <FileText size={14} />}
                  Preview
                </button>
                <button
                  type="button"
                  onClick={handleExcelImport}
                  disabled={!excelPreview || !excelPreview.summary?.valid || excelImporting || excelLoading}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-white disabled:opacity-50 cursor-pointer"
                  style={{ background: 'var(--accent)' }}
                >
                  {excelImporting ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                  Import Leads
                </button>
              </div>

              <p className="text-[11px] text-[var(--text-muted)]">
                Required columns: Customer Name, Phone, Location. Optional: Email, Notes. Duplicate phone numbers are skipped.
              </p>

              {excelMessage && (
                <div
                  className="rounded-xl px-3.5 py-2.5 text-xs flex items-start gap-2"
                  style={{ background: 'var(--accent-bg)', color: 'var(--accent)' }}
                >
                  <AlertCircle size={14} className="shrink-0 mt-0.5" /> <span>{excelMessage}</span>
                </div>
              )}

              {excelImportResult && (
                <div
                  className="rounded-xl border p-4 space-y-2"
                  style={{ borderColor: 'var(--border)', background: 'var(--code-bg)' }}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <p className="text-xs font-semibold text-[var(--text-h)]">Import Summary</p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Created: {excelImportResult.imported || 0} · Duplicates: {excelImportResult.duplicates || 0} · Failed: {excelImportResult.failed || 0}
                    </p>
                  </div>
                  {(excelImportResult.failedRows || []).map((row) => (
                    <p key={`failed-${row.rowNumber}`} className="text-[11px] text-red-600">
                      Row {row.rowNumber}{row.customerName ? ` (${row.customerName})` : ''}: {row.reason}
                    </p>
                  ))}
                  {(excelImportResult.duplicateRows || []).map((row) => (
                    <p key={`duplicate-${row.rowNumber}`} className="text-[11px] text-amber-600">
                      Row {row.rowNumber} ({row.phone}): {row.reason}
                    </p>
                  ))}
                  {(excelImportResult.created || []).length > 0 && (
                    <p className="text-[11px] text-emerald-600">
                      Created Lead IDs: {excelImportResult.created.map((row) => row.leadId).join(', ')}
                    </p>
                  )}
                </div>
              )}

              {excelPreview && (
                <div className="space-y-3">
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="rounded-xl p-3" style={{ background: 'var(--code-bg)' }}>
                      <p className="text-[10px] text-[var(--text-muted)]">Valid to import</p>
                      <p className="text-lg font-bold text-emerald-600">{excelPreview.summary?.valid || 0}</p>
                    </div>
                    <div className="rounded-xl p-3" style={{ background: 'var(--code-bg)' }}>
                      <p className="text-[10px] text-[var(--text-muted)]">Duplicates</p>
                      <p className="text-lg font-bold text-amber-600">{excelPreview.summary?.duplicates || 0}</p>
                    </div>
                    <div className="rounded-xl p-3" style={{ background: 'var(--code-bg)' }}>
                      <p className="text-[10px] text-[var(--text-muted)]">Invalid rows</p>
                      <p className="text-lg font-bold text-red-600">{excelPreview.summary?.invalid || 0}</p>
                    </div>
                  </div>
                  <div className="overflow-x-auto rounded-xl border" style={{ borderColor: 'var(--border)' }}>
                    <table className="w-full text-xs min-w-[600px]">
                      <thead style={{ background: 'var(--code-bg)', color: 'var(--text-muted)' }}>
                        <tr>
                          {['Row', 'Customer', 'Phone', 'Location', 'Status / Issue'].map((heading) => (
                            <th key={heading} className="text-left p-2.5 font-semibold">
                              {heading}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {(excelPreview.rows || []).slice(0, 12).map((row) => (
                          <tr key={row.rowNumber} className="border-t" style={{ borderColor: 'var(--border)' }}>
                            <td className="p-2.5">{row.rowNumber}</td>
                            <td className="p-2.5">{row.customerName || '—'}</td>
                            <td className="p-2.5">{row.phone || '—'}</td>
                            <td className="p-2.5">{row.location || '—'}</td>
                            <td className="p-2.5">
                              <span
                                className={
                                  row.status === 'valid'
                                    ? 'text-emerald-600 font-medium'
                                    : row.status === 'duplicate'
                                    ? 'text-amber-600 font-medium'
                                    : 'text-red-600 font-medium'
                                }
                              >
                                {row.status === 'valid' ? 'Ready' : row.reason || row.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* ==================== 4. ASSIGNED CASES VIEW ==================== */}
          {activeSection === 'cases' && (
            <AnimatePresence mode="wait">
              {!selectedCase ? (
                <motion.div
                  key="list"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="space-y-3"
                >
                  {cases.length === 0 && (
                    <div
                      className="text-center py-12 rounded-2xl border border-dashed border-[var(--border)]"
                      style={{ background: 'var(--surface)' }}
                    >
                      <Briefcase className="w-8 h-8 mx-auto text-[var(--text-muted)] mb-2 opacity-60" />
                      <p className="text-[var(--text-muted)] text-sm">No cases currently assigned to you.</p>
                    </div>
                  )}

                  {cases.map((c, i) => (
                    <motion.button
                      key={c._id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2, delay: i * 0.04 }}
                      whileHover={{ y: -2 }}
                      onClick={() => {
                        markCaseViewed(c._id);
                        setSelectedCase(c);
                      }}
                      className="w-full text-left rounded-2xl p-5 flex items-center justify-between transition border border-[var(--border)] hover:border-[var(--accent)] cursor-pointer"
                      style={{ background: 'var(--surface)', boxShadow: '0 2px 8px rgba(0,0,0,0.02)' }}
                    >
                      <div className="space-y-1">
                        <p className="font-heading font-semibold text-[var(--text-h)]">{c.siteName}</p>
                        <p className="text-xs text-[var(--text-muted)] flex items-center gap-1">
                          <MapPin size={12} /> {c.siteAddress}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span
                          className="text-xs font-semibold px-3 py-1 rounded-full uppercase tracking-wider"
                          style={{ background: 'var(--accent-bg)', color: 'var(--accent)' }}
                        >
                          {c.status?.replace(/_/g, ' ')}
                        </span>
                        <span className="font-mono text-xs font-semibold px-2.5 py-1 rounded-lg bg-[var(--code-bg)] border border-[var(--border)] text-[var(--text-muted)]">
                          {c.caseNumber}
                        </span>
                      </div>
                    </motion.button>
                  ))}
                </motion.div>
              ) : (
                <motion.div
                  key="detail"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  transition={{ duration: 0.25 }}
                  className="rounded-2xl p-6 sm:p-8 space-y-6"
                  style={{
                    background: 'var(--surface)',
                    border: '1px solid var(--border)',
                    boxShadow: 'var(--shadow-md)',
                  }}
                >
                  <button
                    onClick={() => setSelectedCase(null)}
                    className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-h)] transition cursor-pointer"
                  >
                    <ArrowLeft size={14} /> Back to cases list
                  </button>

                  <div>
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <h2 className="font-heading text-2xl text-[var(--text-h)] font-bold">
                        {selectedCase.siteName}
                      </h2>
                      <span className="font-mono text-sm px-3 py-1 rounded-lg bg-[var(--code-bg)] border border-[var(--border)] text-[var(--text-muted)]">
                        {selectedCase.caseNumber}
                      </span>
                    </div>
                    <p className="text-sm text-[var(--text-muted)] flex items-center gap-1 mt-1">
                      <MapPin size={14} /> {selectedCase.siteAddress}
                    </p>
                  </div>

                  {selectedCase.operationForm?.quotationFile?.fileUrl && (
                    <a
                      href={selectedCase.operationForm.quotationFile.fileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 text-xs font-semibold px-4 py-2.5 rounded-xl border border-[var(--border)] transition hover:border-[var(--accent)]"
                      style={{ background: 'var(--code-bg)', color: 'var(--accent)' }}
                    >
                      <Link2 size={14} /> Download Official Quotation
                    </a>
                  )}

                  {selectedCase.crmAssignment?.notes && (
                    <div
                      className="rounded-xl p-4 text-xs space-y-1"
                      style={{ background: 'var(--code-bg)', border: '1px solid var(--border)' }}
                    >
                      <span className="font-semibold text-[var(--text-h)] flex items-center gap-1">
                        <FileText size={13} /> Admin Note:
                      </span>
                      <p className="text-[var(--text)]">{selectedCase.crmAssignment.notes}</p>
                    </div>
                  )}

                  {selectedCase.status === 'crm_assigned' ? (
                    <form
                      onSubmit={handleSubmitCompletion}
                      className="rounded-xl p-4 mb-6 space-y-3"
                      style={{ background: 'var(--accent-bg)', border: '1px solid var(--accent-border)' }}
                    >
                      <p className="text-xs font-bold uppercase tracking-wide" style={{ color: 'var(--accent)' }}>
                        Work complete? Submit customer payment
                      </p>
                      {completionMessage && <p className="text-sm text-red-600">{completionMessage}</p>}
                      <div className="relative">
                        <IndianRupee
                          size={15}
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                        />
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          required
                          placeholder="Amount received from customer"
                          value={amount}
                          onChange={(e) => setAmount(e.target.value)}
                          className="w-full pl-9 pr-4 py-2.5 rounded-xl outline-none text-sm"
                          style={inputStyle}
                        />
                      </div>
                      <textarea
                        rows={2}
                        placeholder="Remarks (optional)"
                        value={completionRemarks}
                        onChange={(e) => setCompletionRemarks(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl outline-none text-sm resize-none"
                        style={inputStyle}
                      />
                      <button
                        type="submit"
                        disabled={completionLoading}
                        className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl font-medium text-white disabled:opacity-50 cursor-pointer"
                        style={{ background: 'var(--accent)' }}
                      >
                        {completionLoading ? (
                          <Loader2 size={16} className="animate-spin" />
                        ) : (
                          <CheckCircle2 size={16} />
                        )}
                        Submit to Accounts
                      </button>
                    </form>
                  ) : selectedCase.crmCompletion?.submittedAt ? (
                    <div
                      className="rounded-xl p-4 mb-6 text-sm"
                      style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', color: '#15803d' }}
                    >
                      Amount ₹{Number(selectedCase.crmCompletion.amountReceived).toLocaleString('en-IN')} submitted to Accounts on{' '}
                      {formatDateTime(selectedCase.crmCompletion.submittedAt)}
                    </div>
                  ) : null}

                  <div className="pt-4 border-t border-[var(--border)]">
                    <p className="text-xs font-semibold uppercase tracking-wider mb-4" style={{ color: 'var(--accent)' }}>
                      Case Audit & Status Timeline
                    </p>
                    <CaseTimeline caseData={selectedCase} />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          )}
        </main>
      </div>

      {/* ==================== EDIT LEAD MODAL ==================== */}
      <AnimatePresence>
        {editingLead && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-lg rounded-2xl p-6 space-y-5 border border-[var(--border)]"
              style={{ background: 'var(--surface)', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)' }}
            >
              <div className="flex items-center justify-between border-b border-[var(--border)] pb-4">
                <h3 className="font-heading text-lg font-semibold text-[var(--text-h)] flex items-center gap-2">
                  <Pencil size={16} style={{ color: 'var(--accent)' }} /> Edit Lead Details
                </h3>
                <button
                  onClick={() => setEditingLead(null)}
                  className="p-1 rounded-lg hover:bg-[var(--code-bg)] text-[var(--text-muted)] cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="text-xs font-medium text-[var(--text-muted)] mb-1 block">Customer Name</label>
                  <input
                    type="text"
                    value={editValues.customerName}
                    onChange={(e) => setEditValues({ ...editValues, customerName: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl text-sm outline-none"
                    style={inputStyle}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-medium text-[var(--text-muted)] mb-1 block">Phone Number</label>
                    <input
                      type="text"
                      value={editValues.phone}
                      onChange={(e) => setEditValues({ ...editValues, phone: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl text-sm outline-none"
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-[var(--text-muted)] mb-1 block">Email</label>
                    <input
                      type="email"
                      value={editValues.email}
                      onChange={(e) => setEditValues({ ...editValues, email: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl text-sm outline-none"
                      style={inputStyle}
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-medium text-[var(--text-muted)] mb-1 block">Location</label>
                  <input
                    type="text"
                    value={editValues.location}
                    onChange={(e) => setEditValues({ ...editValues, location: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl text-sm outline-none"
                    style={inputStyle}
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-[var(--text-muted)] mb-1 block">Notes</label>
                  <textarea
                    rows={3}
                    value={editValues.notes}
                    onChange={(e) => setEditValues({ ...editValues, notes: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl text-sm outline-none resize-none"
                    style={inputStyle}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border)]">
                <button
                  onClick={() => setEditingLead(null)}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-[var(--text-muted)] cursor-pointer"
                  style={{ background: 'var(--code-bg)', border: '1px solid var(--border)' }}
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveEdit}
                  disabled={editSaving}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white transition disabled:opacity-50 cursor-pointer"
                  style={{ background: 'var(--accent)' }}
                >
                  {editSaving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
                  Save Changes
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </DashboardLayout>
  );
};

export default CrmDashboard;