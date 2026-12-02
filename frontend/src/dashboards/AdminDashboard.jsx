import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import CaseTimeline from '../components/CaseTimeline';
import CaseFilterBar from '../components/CaseFilterBar';
import { filterCases } from '../utils/filterCases';
import { formatDateTime } from '../utils/formatDate';
import { exportCasesToPDF } from '../utils/exportPdf';
import {
  UserPlus,
  Users as UsersIcon,
  ArrowLeft,
  CheckCircle2,
  Link2,
  UserCheck,
  ShieldCheck,
  Loader2,
  Briefcase,
  FileText,
  Clock,
  UserX,
  Pencil,
  Save,
  X,
  UserCheck as UserCheckIcon,
  Menu,
  ChevronRight,
  Hash,
  Phone,
  Sparkles,
} from 'lucide-react';
import DashboardLayout from '../components/DashboardLayout';
import CaseCard from '../components/CaseCard';
import FormBuilder from '../components/FormBuilder';
import CaseDataDisplay from '../components/CaseDataDisplay';
import { createUser, getAllUsers, toggleUserActive, updateUser } from '../api/userApi';
import { getTemplate } from '../api/formTemplateApi';
import {
  markCaseViewed,
  getAdminPendingCases,
  getAllCasesForAdmin,
  getCrmUsers,
  adminApproveAndAssign,
  markCaseCompleted,
  reviewAgreement,
} from '../api/caseApi';

const inputStyle = {
  background: 'var(--code-bg)',
  border: '1px solid var(--border)',
  color: 'var(--text-h)',
};

const cardStyle = {
  background: 'var(--surface)',
  border: '1px solid var(--border)',
};

const subBoxStyle = {
  background: 'var(--code-bg)',
  border: '1px solid var(--border)',
};

const AdminDashboard = () => {
  // Default selected main tab: 'cases'
  const [mainTab, setMainTab] = useState('cases');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // ---- Cases state ----
  const [tab, setTab] = useState('pending');
  const [pendingCases, setPendingCases] = useState([]);
  const [allCases, setAllCases] = useState([]);
  const [crmUsers, setCrmUsers] = useState([]);
  const [selectedCase, setSelectedCase] = useState(null);
  const [selectedCaseNumber, setSelectedCaseNumber] = useState(null);
  const [remarks, setRemarks] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [agreementRemarks, setAgreementRemarks] = useState('');
  const [agreementReviewLoading, setAgreementReviewLoading] = useState(false);

  // ---- Users state ----
  const [users, setUsers] = useState([]);
  const [newUser, setNewUser] = useState({ name: '', email: '', password: '', role: 'sto', phone: '' });
  const [userMessage, setUserMessage] = useState('');
  const [userLoading, setUserLoading] = useState(false);

  // ---- User Edit & Action State ----
  const [editingUserId, setEditingUserId] = useState(null);
  const [editUserValues, setEditUserValues] = useState({});
  const [userActionLoading, setUserActionLoading] = useState(null);

  // ---- Form templates ----
  const [stoTemplate, setStoTemplate] = useState(null);
  const [technicalTemplate, setTechnicalTemplate] = useState(null);
  const [operationTemplate, setOperationTemplate] = useState(null);
  const [filters, setFilters] = useState({ status: '', from: '', to: '', search: '' });

  const fetchCaseData = async () => {
    try {
      const [pending, all, crm] = await Promise.all([
        getAdminPendingCases(),
        getAllCasesForAdmin(),
        getCrmUsers(),
      ]);
      setPendingCases(pending || []);
      setAllCases(all || []);
      setCrmUsers(crm || []);
    } catch (err) {
      console.error('Failed to fetch admin data:', err);
    }
  };

  const fetchUsers = async () => {
    try {
      const data = await getAllUsers();
      setUsers(data || []);
    } catch (err) {
      console.error('Failed to fetch users:', err);
    }
  };

  useEffect(() => {
    fetchCaseData();
    getTemplate('sto').then(setStoTemplate).catch(console.error);
    getTemplate('technical').then(setTechnicalTemplate).catch(console.error);
    getTemplate('operation').then(setOperationTemplate).catch(console.error);
  }, []);

  useEffect(() => {
    if (mainTab === 'users') fetchUsers();
  }, [mainTab]);

  const handleMainTabSwitch = (key) => {
    setMainTab(key);
    setSelectedCase(null);
    setSelectedCaseNumber(null);
    setMessage('');
    setUserMessage('');
    setMobileNavOpen(false);
  };

  const openCase = (c, num) => {
    markCaseViewed(c._id);
    setSelectedCase(c);
    setSelectedCaseNumber(num);
    setRemarks('');
    setAssignedTo('');
    setNotes('');
    setMessage('');
  };

  const handleApprove = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await adminApproveAndAssign(selectedCase._id, { remarks, assignedTo, notes });
      setMessage('Case approved and assigned to CRM successfully.');
      setSelectedCase(null);
      setSelectedCaseNumber(null);
      fetchCaseData();
    } catch (err) {
      setMessage(err.response?.data?.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const handleAgreementReview = async (approved) => {
    if (!selectedCase?._id) return;
    if (!approved && !agreementRemarks.trim()) {
      setMessage('Please enter a rejection reason before rejecting the agreement.');
      return;
    }

    setAgreementReviewLoading(true);
    setMessage('');
    try {
      const result = await reviewAgreement(selectedCase._id, {
        approved,
        remarks: agreementRemarks.trim(),
      });
      const updatedCase = result?.case || result;
      setSelectedCase((current) => ({ ...current, ...updatedCase }));
      setMessage(result?.message || (approved ? 'Agreement approved.' : 'Agreement rejected.'));
      setAgreementRemarks('');
      await fetchCaseData();
    } catch (err) {
      setMessage(err.response?.data?.message || 'Unable to review agreement.');
    } finally {
      setAgreementReviewLoading(false);
    }
  };

  const handleMarkCompleted = async () => {
    setLoading(true);
    try {
      await markCaseCompleted(selectedCase._id);
      setMessage('Case marked as completed.');
      setSelectedCase(null);
      setSelectedCaseNumber(null);
      fetchCaseData();
    } catch (err) {
      setMessage(err.response?.data?.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const handleAddUser = async (e) => {
    e.preventDefault();
    setUserLoading(true);
    setUserMessage('');
    try {
      await createUser(newUser);
      setUserMessage(`${newUser.name} added as ${newUser.role.toUpperCase()}`);
      setNewUser({ name: '', email: '', password: '', role: 'sto', phone: '' });
      fetchUsers();
    } catch (err) {
      setUserMessage(err.response?.data?.message || 'Failed to add user');
    } finally {
      setUserLoading(false);
    }
  };

  // ---- User Edit Handlers ----
  const startEditUser = (u) => {
    setEditingUserId(u._id);
    setEditUserValues({ name: u.name, email: u.email, phone: u.phone || '', role: u.role });
  };

  const handleSaveUser = async () => {
    setUserActionLoading(editingUserId);
    try {
      await updateUser(editingUserId, editUserValues);
      setEditingUserId(null);
      fetchUsers();
    } catch (err) {
      setUserMessage(err.response?.data?.message || 'Failed to update user');
    } finally {
      setUserActionLoading(null);
    }
  };

  const handleToggleActive = async (id) => {
    setUserActionLoading(id);
    try {
      await toggleUserActive(id);
      fetchUsers();
    } catch (err) {
      setUserMessage(err.response?.data?.message || 'Failed to update user status');
    } finally {
      setUserActionLoading(null);
    }
  };

  const rawList = tab === 'pending' ? pendingCases : allCases;
  const list = filterCases(rawList, filters).map((item, idx) => ({
    ...item,
    serialNumber: idx + 1,
  }));

  const activeUsersCount = users.filter((u) => u.isActive).length;

  const sidebarItems = [
    {
      key: 'cases',
      label: 'Cases Management',
      subtitle: 'Approvals & tracking',
      icon: Briefcase,
      badge: pendingCases.length,
    },
    {
      key: 'users',
      label: 'User Directory',
      subtitle: 'Roles & access',
      icon: UsersIcon,
      badge: users.length > 0 ? users.length : null,
    },
    {
      key: 'forms',
      label: 'Form Builder',
      subtitle: 'Dynamic templates',
      icon: FileText,
      badge: null,
    },
  ];

  const SidebarBody = () => (
    <div className="flex flex-col h-full">
      {/* Compact Admin Badge */}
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
          <ShieldCheck size={17} />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-bold text-[var(--text-h)] truncate">
            Admin Console
          </p>
          <p className="text-[11px] text-[var(--text-muted)] truncate">
            {allCases.length} Total Cases
          </p>
        </div>
      </div>

      <p className="px-2.5 pt-2 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
        Navigation
      </p>

      {/* Left Sidebar Menu */}
      <nav className="space-y-1 flex-1">
        {sidebarItems.map((item) => {
          const Icon = item.icon;
          const isActive = mainTab === item.key;

          return (
            <button
              key={item.key}
              onClick={() => handleMainTabSwitch(item.key)}
              className="relative w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left transition-colors group"
              style={{ color: isActive ? '#fff' : 'var(--text)' }}
            >
              {isActive && (
                <motion.div
                  layoutId="adminActiveSidebarPill"
                  transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                  className="absolute inset-0 rounded-xl shadow-xs"
                  style={{ background: 'var(--accent)' }}
                />
              )}

              <div className="relative z-10 flex items-center gap-2.5 min-w-0">
                <div
                  className="p-1.5 rounded-lg transition-colors"
                  style={{
                    background: isActive ? 'rgba(255,255,255,0.2)' : 'var(--code-bg)',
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
                      color: isActive ? 'rgba(255,255,255,0.85)' : 'var(--text-muted)',
                    }}
                  >
                    {item.subtitle}
                  </p>
                </div>
              </div>

              <div className="relative z-10 flex items-center gap-1 shrink-0 ml-1.5">
                {item.badge !== null && (
                  <span
                    className="text-[11px] font-bold px-2 py-0.5 rounded-full"
                    style={{
                      background: isActive ? 'rgba(255,255,255,0.25)' : 'var(--accent-bg)',
                      color: isActive ? '#fff' : 'var(--accent)',
                    }}
                  >
                    {item.badge}
                  </span>
                )}
                <ChevronRight
                  size={14}
                  className={`transition-transform duration-200 ${
                    isActive ? 'translate-x-0.5 opacity-100' : 'opacity-40 group-hover:translate-x-0.5'
                  }`}
                />
              </div>
            </button>
          );
        })}
      </nav>

      {/* Compact Quick Overview Box */}
      <div className="mt-4 p-3 rounded-xl text-xs space-y-1.5" style={subBoxStyle}>
        <div className="flex items-center gap-1.5 font-semibold text-[var(--text-h)]">
          <Sparkles size={13} style={{ color: 'var(--accent)' }} />
          <span>Overview Counts</span>
        </div>
        <div className="flex justify-between text-[11px] text-[var(--text-muted)]">
          <span>1. Pending Approval</span>
          <span className="font-bold text-[var(--text-h)]">{pendingCases.length}</span>
        </div>
        <div className="flex justify-between text-[11px] text-[var(--text-muted)]">
          <span>2. All Cases</span>
          <span className="font-bold text-[var(--text-h)]">{allCases.length}</span>
        </div>
        <div className="flex justify-between text-[11px] text-[var(--text-muted)]">
          <span>3. CRM Agents</span>
          <span className="font-bold text-[var(--text-h)]">{crmUsers.length}</span>
        </div>
      </div>
    </div>
  );

  return (
    <DashboardLayout
      title="Admin Overview"
      subtitle="Manage cases, users and forms"
      icon={ShieldCheck}
    >
      {/* Mobile Sidebar Drawer Trigger */}
      <div className="lg:hidden flex items-center justify-between mb-3 px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)]">
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-[var(--text-muted)]">Section:</span>
          <span className="text-xs font-bold" style={{ color: 'var(--accent)' }}>
            {sidebarItems.find((s) => s.key === mainTab)?.label}
          </span>
        </div>
        <button
          onClick={() => setMobileNavOpen(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-white"
          style={{ background: 'var(--accent)' }}
        >
          <Menu size={15} />
          Menu
        </button>
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileNavOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileNavOpen(false)}
              className="fixed inset-0 bg-black/50 backdrop-blur-xs z-40 lg:hidden"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 300 }}
              className="fixed top-0 left-0 bottom-0 w-64 p-3.5 z-50 lg:hidden shadow-2xl overflow-y-auto"
              style={{ background: 'var(--surface)', borderRight: '1px solid var(--border)' }}
            >
              <div className="flex justify-end mb-1">
                <button
                  onClick={() => setMobileNavOpen(false)}
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-h)]"
                >
                  <X size={18} />
                </button>
              </div>
              <SidebarBody />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Layout: Compact Left Sidebar + Right Content */}
      <div className="flex flex-col lg:flex-row gap-5 items-start">
        <aside
          className="hidden lg:block w-60 shrink-0 sticky top-5 rounded-2xl p-3"
          style={{ ...cardStyle, boxShadow: 'var(--shadow-sm)' }}
        >
          <SidebarBody />
        </aside>

        <main className="flex-1 w-full min-w-0">
          <AnimatePresence mode="wait">
            {/* ============ FORM BUILDER TAB ============ */}
            {mainTab === 'forms' && (
              <motion.div
                key="forms"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.18 }}
              >
                <FormBuilder />
              </motion.div>
            )}

            {/* ============ USERS TAB ============ */}
            {mainTab === 'users' && (
              <motion.div
                key="users"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.18 }}
                className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
              >
                {/* Compact Add User Form */}
                <div className="lg:col-span-5">
                  <form
                    onSubmit={handleAddUser}
                    className="rounded-2xl p-4 sm:p-5 space-y-3"
                    style={{ ...cardStyle, boxShadow: 'var(--shadow-sm)' }}
                  >
                    <div className="border-b border-[var(--border)] pb-2.5">
                      <h3 className="font-heading text-sm sm:text-base font-bold text-[var(--text-h)] flex items-center gap-2">
                        <UserPlus size={16} style={{ color: 'var(--accent)' }} />
                        Add New User
                      </h3>
                      <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                        Create account & assign role
                      </p>
                    </div>

                    {userMessage && (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.97 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="text-xs rounded-xl p-2.5 flex items-center gap-2 font-medium"
                        style={{
                          background: 'var(--accent-bg)',
                          color: 'var(--accent)',
                          border: '1px solid var(--accent-border)',
                        }}
                      >
                        <CheckCircle2 size={14} className="shrink-0" />
                        <span>{userMessage}</span>
                      </motion.div>
                    )}

                    <div className="space-y-2.5 text-xs">
                      <div>
                        <label className="block font-medium text-[var(--text-muted)] mb-1">
                          Full Name
                        </label>
                        <input
                          type="text"
                          placeholder="Full name"
                          required
                          value={newUser.name}
                          onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl outline-none text-xs sm:text-sm"
                          style={inputStyle}
                        />
                      </div>

                      <div>
                        <label className="block font-medium text-[var(--text-muted)] mb-1">
                          Email Address
                        </label>
                        <input
                          type="email"
                          placeholder="name@company.com"
                          required
                          value={newUser.email}
                          onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl outline-none text-xs sm:text-sm"
                          style={inputStyle}
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block font-medium text-[var(--text-muted)] mb-1">
                            Password
                          </label>
                          <input
                            type="password"
                            placeholder="••••••••"
                            required
                            value={newUser.password}
                            onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl outline-none text-xs sm:text-sm"
                            style={inputStyle}
                          />
                        </div>

                        <div>
                          <label className="block font-medium text-[var(--text-muted)] mb-1">
                            Phone
                          </label>
                          <input
                            type="text"
                            placeholder="+91 98765 43210"
                            value={newUser.phone}
                            onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl outline-none text-xs sm:text-sm"
                            style={inputStyle}
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block font-medium text-[var(--text-muted)] mb-1">
                          Assign Role
                        </label>
                        <select
                          value={newUser.role}
                          onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl outline-none text-xs sm:text-sm capitalize"
                          style={inputStyle}
                        >
                          <option value="sto">STO</option>
                          <option value="technical">Technical</option>
                          <option value="operation">Operation</option>
                          <option value="crm">CRM</option>
                          <option value="admin">Admin</option>
                          <option value="procurement">Procurement</option>
                          <option value="accountant">Accountant</option>
                          <option value="Site Supervisor">Site Supervisor</option>
                        </select>
                      </div>
                    </div>

                    <motion.button
                      whileHover={{ scale: 1.01 }}
                      whileTap={{ scale: 0.98 }}
                      type="submit"
                      disabled={userLoading}
                      className="w-full py-2.5 rounded-xl font-semibold text-white text-xs sm:text-sm transition disabled:opacity-50 flex items-center justify-center gap-2 shadow-xs"
                      style={{ background: 'var(--accent)' }}
                    >
                      {userLoading ? <Loader2 size={15} className="animate-spin" /> : <UserPlus size={15} />}
                      {userLoading ? 'Creating...' : 'Create User'}
                    </motion.button>
                  </form>
                </div>

                {/* Numbered User Directory List */}
                <div className="lg:col-span-7 space-y-3">
                  <div
                    className="flex items-center justify-between px-3.5 py-2 rounded-xl text-xs"
                    style={subBoxStyle}
                  >
                    <span className="font-semibold text-[var(--text-h)] flex items-center gap-1.5">
                      <Hash size={13} style={{ color: 'var(--accent)' }} />
                      Users ({users.length}) · Active: {activeUsersCount}
                    </span>
                    <span className="text-[var(--text-muted)]">Numbered 1–{users.length}</span>
                  </div>

                  {users.length === 0 ? (
                    <div className="rounded-2xl p-8 text-center text-xs text-[var(--text-muted)]" style={cardStyle}>
                      No users found yet.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {users.map((u, idx) => {
                        const isEditing = editingUserId === u._id;
                        const isBusy = userActionLoading === u._id;
                        return (
                          <motion.div
                            key={u._id}
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: Math.min(idx * 0.02, 0.25) }}
                            className="rounded-xl p-3 flex items-start gap-2.5"
                            style={{
                              ...cardStyle,
                              opacity: u.isActive ? 1 : 0.65,
                            }}
                          >
                            <span
                              className="mt-1 w-6 h-6 rounded-md flex items-center justify-center text-[11px] font-bold shrink-0"
                              style={{
                                background: 'var(--accent-bg)',
                                color: 'var(--accent)',
                              }}
                            >
                              {idx + 1}
                            </span>

                            <div className="flex-1 min-w-0">
                              {isEditing ? (
                                <div className="space-y-2.5">
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    <input
                                      type="text"
                                      value={editUserValues.name}
                                      placeholder="Name"
                                      onChange={(e) => setEditUserValues({ ...editUserValues, name: e.target.value })}
                                      className="px-2.5 py-1.5 rounded-lg outline-none text-xs"
                                      style={inputStyle}
                                    />
                                    <input
                                      type="email"
                                      value={editUserValues.email}
                                      placeholder="Email"
                                      onChange={(e) => setEditUserValues({ ...editUserValues, email: e.target.value })}
                                      className="px-2.5 py-1.5 rounded-lg outline-none text-xs"
                                      style={inputStyle}
                                    />
                                    <input
                                      type="text"
                                      value={editUserValues.phone}
                                      placeholder="Phone"
                                      onChange={(e) => setEditUserValues({ ...editUserValues, phone: e.target.value })}
                                      className="px-2.5 py-1.5 rounded-lg outline-none text-xs"
                                      style={inputStyle}
                                    />
                                    <select
                                      value={editUserValues.role}
                                      onChange={(e) => setEditUserValues({ ...editUserValues, role: e.target.value })}
                                      className="px-2.5 py-1.5 rounded-lg outline-none text-xs capitalize"
                                      style={inputStyle}
                                    >
                                      <option value="sto">STO</option>
                                      <option value="technical">Technical</option>
                                      <option value="operation">Operation</option>
                                      <option value="admin">Admin</option>
                                      <option value="crm">CRM</option>
                                      <option value="procurement">Procurement</option>
                                      <option value="accountant">Accountant</option>
                                      <option value="Site Supervisor">Site Supervisor</option>
                                    </select>
                                  </div>
                                  <div className="flex gap-2">
                                    <button
                                      onClick={handleSaveUser}
                                      disabled={isBusy}
                                      className="inline-flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-lg text-white disabled:opacity-50"
                                      style={{ background: 'var(--accent)' }}
                                    >
                                      {isBusy ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />}
                                      Save
                                    </button>
                                    <button
                                      onClick={() => setEditingUserId(null)}
                                      className="inline-flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-lg"
                                      style={subBoxStyle}
                                    >
                                      <X size={12} /> Cancel
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <div className="flex items-center justify-between gap-2">
                                  <div className="min-w-0 flex items-center gap-2.5">
                                    <div
                                      className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-[11px] uppercase shrink-0"
                                      style={{ background: 'var(--accent-bg)', color: 'var(--accent)' }}
                                    >
                                      {u.name?.slice(0, 2) || 'US'}
                                    </div>
                                    <div className="min-w-0">
                                      <p className="text-xs sm:text-sm font-semibold text-[var(--text-h)] flex items-center gap-1.5 truncate">
                                        <span className="truncate">{u.name}</span>
                                        {!u.isActive && (
                                          <span
                                            className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full shrink-0"
                                            style={{ background: '#fee2e2', color: '#dc2626' }}
                                          >
                                            Inactive
                                          </span>
                                        )}
                                      </p>
                                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-[var(--text-muted)]">
                                        <span className="truncate">{u.email}</span>
                                        {u.phone && (
                                          <span className="inline-flex items-center gap-1">
                                            <Phone size={10} /> {u.phone}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <span
                                      className="text-[10px] font-bold px-2 py-0.5 rounded-full uppercase"
                                      style={{ background: 'var(--accent-bg)', color: 'var(--accent)' }}
                                    >
                                      {u.role}
                                    </span>
                                    <button
                                      onClick={() => startEditUser(u)}
                                      className="text-[var(--text-muted)] hover:text-[var(--accent)] p-1 rounded-md transition"
                                      title="Edit"
                                    >
                                      <Pencil size={14} />
                                    </button>
                                    <button
                                      onClick={() => handleToggleActive(u._id)}
                                      disabled={isBusy}
                                      className="disabled:opacity-50 p-1 rounded-md transition"
                                      style={{ color: u.isActive ? '#dc2626' : '#15803d' }}
                                      title={u.isActive ? 'Deactivate' : 'Activate'}
                                    >
                                      {isBusy ? (
                                        <Loader2 size={14} className="animate-spin" />
                                      ) : u.isActive ? (
                                        <UserX size={14} />
                                      ) : (
                                        <UserCheckIcon size={14} />
                                      )}
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          </motion.div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </motion.div>
            )}

            {/* ============ CASES TAB (DEFAULT SELECTED) ============ */}
            {mainTab === 'cases' && (
              <motion.div
                key="cases"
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
                      className="space-y-4"
                    >
                      {/* Compact Summary Metric Cards */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="p-3.5 rounded-xl flex items-center justify-between" style={cardStyle}>
                          <div>
                            <span className="text-[11px] font-medium text-[var(--text-muted)]">
                              1. Pending Approvals
                            </span>
                            <p className="text-xl font-bold mt-0.5 text-[var(--text-h)]">
                              {pendingCases.length}
                            </p>
                          </div>
                          <div className="w-9 h-9 rounded-lg flex items-center justify-center bg-amber-500/10 text-amber-500">
                            <Clock size={18} />
                          </div>
                        </div>

                        <div className="p-3.5 rounded-xl flex items-center justify-between" style={cardStyle}>
                          <div>
                            <span className="text-[11px] font-medium text-[var(--text-muted)]">
                              2. Total Registered Cases
                            </span>
                            <p className="text-xl font-bold mt-0.5 text-[var(--text-h)]">
                              {allCases.length}
                            </p>
                          </div>
                          <div
                            className="w-9 h-9 rounded-lg flex items-center justify-center"
                            style={{ background: 'var(--accent-bg)', color: 'var(--accent)' }}
                          >
                            <Briefcase size={18} />
                          </div>
                        </div>

                        <div className="p-3.5 rounded-xl flex items-center justify-between" style={cardStyle}>
                          <div>
                            <span className="text-[11px] font-medium text-[var(--text-muted)]">
                              3. CRM Agents
                            </span>
                            <p className="text-xl font-bold mt-0.5 text-[var(--text-h)]">
                              {crmUsers.length}
                            </p>
                          </div>
                          <div className="w-9 h-9 rounded-lg flex items-center justify-center bg-emerald-500/10 text-emerald-500">
                            <UserCheck size={18} />
                          </div>
                        </div>
                      </div>

                      {message && (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.97 }}
                          animate={{ opacity: 1, scale: 1 }}
                          className="p-3 rounded-xl text-xs sm:text-sm flex items-center gap-2 font-medium"
                          style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', color: '#15803d' }}
                        >
                          <CheckCircle2 size={16} className="shrink-0" />
                          <span>{message}</span>
                        </motion.div>
                      )}

                      {/* Sub-tabs + Numbering Strip + Filter Bar */}
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex gap-2">
                            {[
                              { key: 'pending', label: `Pending Approval (${pendingCases.length})` },
                              { key: 'all', label: `All Cases (${allCases.length})` },
                            ].map((t) => (
                              <button
                                key={t.key}
                                onClick={() => {
                                  setTab(t.key);
                                  setSelectedCase(null);
                                  setSelectedCaseNumber(null);
                                }}
                                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                                  tab === t.key
                                    ? 'text-white shadow-xs'
                                    : 'hover:opacity-90 text-[var(--text-muted)] border border-[var(--border)]'
                                }`}
                                style={tab === t.key ? { background: 'var(--accent)' } : { background: 'var(--surface)' }}
                              >
                                {t.label}
                              </button>
                            ))}
                          </div>

                          <div
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium"
                            style={subBoxStyle}
                          >
                            <Hash size={12} style={{ color: 'var(--accent)' }} />
                            <span>Showing {list.length} cases</span>
                          </div>
                        </div>

                        <CaseFilterBar
                          filters={filters}
                          onChange={setFilters}
                          onExport={() =>
                            exportCasesToPDF(list, tab === 'pending' ? 'Pending Approval Cases' : 'All Cases')
                          }
                          resultCount={list.length}
                        />
                      </div>

                      {/* Numbered Case Cards List */}
                      <div className="space-y-2.5">
                        {list.length === 0 ? (
                          <div
                            className="text-center py-10 rounded-2xl border border-dashed border-[var(--border)]"
                            style={{ background: 'var(--surface)' }}
                          >
                            <p className="text-[var(--text-muted)] text-xs sm:text-sm">
                              No cases found in this view.
                            </p>
                          </div>
                        ) : (
                          list.map((c, i) => (
                            <div key={c._id} className="flex items-start gap-2.5">
                              <span
                                className="mt-3 w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0"
                                style={{
                                  background: 'var(--accent-bg)',
                                  color: 'var(--accent)',
                                  border: '1px solid var(--accent-border)',
                                }}
                              >
                                {c.serialNumber}
                              </span>
                              <div className="flex-1 min-w-0">
                                <CaseCard c={c} index={i} onClick={() => openCase(c, c.serialNumber)} />
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="detail"
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                      transition={{ duration: 0.22 }}
                      className="rounded-2xl p-4 sm:p-6 space-y-5"
                      style={{ ...cardStyle, boxShadow: 'var(--shadow-md)' }}
                    >
                      {/* Back & Number Pill */}
                      <div className="flex items-center justify-between gap-2">
                        <button
                          onClick={() => {
                            setSelectedCase(null);
                            setSelectedCaseNumber(null);
                          }}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-h)] transition px-3 py-1.5 rounded-lg"
                          style={subBoxStyle}
                        >
                          <ArrowLeft size={14} /> Back to list
                        </button>

                        {selectedCaseNumber && (
                          <span
                            className="text-xs font-bold px-2.5 py-1 rounded-full"
                            style={{
                              background: 'var(--accent-bg)',
                              color: 'var(--accent)',
                              border: '1px solid var(--accent-border)',
                            }}
                          >
                            Case #{selectedCaseNumber} of {list.length}
                          </span>
                        )}
                      </div>

                      {/* Compact Detail Header */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--border)] pb-3.5">
                        <div>
                          <h2 className="font-heading text-lg sm:text-xl font-bold text-[var(--text-h)]">
                            {selectedCase.siteName}
                          </h2>
                          <p className="font-mono text-xs text-[var(--text-muted)] mt-0.5">
                            ID: {selectedCase.caseNumber}
                          </p>
                        </div>
                        <span
                          className="text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full self-start sm:self-auto"
                          style={{ background: 'var(--accent-bg)', color: 'var(--accent)' }}
                        >
                          {selectedCase.status?.replace('_', ' ')}
                        </span>
                      </div>

                      {/* Compact Reports Section */}
                      <div className="space-y-3">
                        <h4 className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                          Submitted Case Reports
                        </h4>

                        {selectedCase.stoForm?.data && (
                          <div className="rounded-xl p-3.5 space-y-1.5" style={subBoxStyle}>
                            <p
                              className="text-[11px] font-bold uppercase tracking-wide flex items-center gap-1.5"
                              style={{ color: 'var(--accent)' }}
                            >
                              <FileText size={13} /> 1. STO Report Data
                            </p>
                            <CaseDataDisplay fields={stoTemplate?.fields} data={selectedCase.stoForm.data} />
                          </div>
                        )}

                        {selectedCase.technicalForm?.data && (
                          <div className="rounded-xl p-3.5 space-y-1.5" style={subBoxStyle}>
                            <p
                              className="text-[11px] font-bold uppercase tracking-wide flex items-center gap-1.5"
                              style={{ color: 'var(--accent)' }}
                            >
                              <FileText size={13} /> 2. Technical Inspection Report
                            </p>
                            <CaseDataDisplay
                              fields={technicalTemplate?.fields}
                              data={selectedCase.technicalForm.data}
                            />
                          </div>
                        )}

                        {(selectedCase.operationForm?.data || selectedCase.operationForm?.quotationFile) && (
                          <div className="rounded-xl p-3.5 space-y-2" style={subBoxStyle}>
                            <p
                              className="text-[11px] font-bold uppercase tracking-wide flex items-center gap-1.5"
                              style={{ color: 'var(--accent)' }}
                            >
                              <FileText size={13} /> 3. Operations & Quotation Summary
                            </p>
                            <CaseDataDisplay
                              fields={operationTemplate?.fields}
                              data={selectedCase.operationForm?.data}
                            />
                            {selectedCase.operationForm?.quotationFile?.fileUrl && (
                              <a
                                href={selectedCase.operationForm.quotationFile.fileUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border transition hover:opacity-80"
                                style={{
                                  background: 'var(--surface)',
                                  borderColor: 'var(--border)',
                                  color: 'var(--accent)',
                                }}
                              >
                                <Link2 size={13} /> View Quotation Document
                              </a>
                            )}
                          </div>
                        )}
                      </div>

                      {(selectedCase.crmCompletion?.submittedAt || selectedCase.accountsInvoice?.uploadedAt) && (
                        <div className="rounded-xl p-3.5 space-y-1 text-xs sm:text-sm" style={subBoxStyle}>
                          <p
                            className="text-[11px] font-bold uppercase tracking-wide"
                            style={{ color: 'var(--accent)' }}
                          >
                            Payment & Invoice
                          </p>
                          {selectedCase.crmCompletion?.submittedAt && (
                            <p className="text-[var(--text)]">
                              Amount received:{' '}
                              <span className="font-semibold text-[var(--text-h)]">
                                ₹{Number(selectedCase.crmCompletion.amountReceived).toLocaleString('en-IN')}
                              </span>{' '}
                              (by {selectedCase.crmCompletion.submittedBy?.name || 'CRM'},{' '}
                              {formatDateTime(selectedCase.crmCompletion.submittedAt)})
                            </p>
                          )}
                          {selectedCase.accountsInvoice?.invoiceFile?.fileUrl && (
                            <a
                              href={selectedCase.accountsInvoice.invoiceFile.fileUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs font-medium hover:underline pt-0.5"
                              style={{ color: 'var(--accent)' }}
                            >
                              <Link2 size={13} /> View Invoice {selectedCase.accountsInvoice.invoiceNumber || ''}
                            </a>
                          )}
                        </div>
                      )}

                      {selectedCase.agreement?.file?.fileUrl && (
                        <section className="rounded-xl p-3.5 space-y-2.5" style={subBoxStyle}>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <h4 className="text-xs sm:text-sm font-semibold text-[var(--text-h)] flex items-center gap-1.5">
                                <FileText size={15} style={{ color: 'var(--accent)' }} /> BRICKNBATH Agreement
                              </h4>
                              <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                                {selectedCase.agreement.submittedAt
                                  ? `Submitted ${formatDateTime(selectedCase.agreement.submittedAt)}`
                                  : 'Draft only — not yet submitted for approval'}
                              </p>
                            </div>
                            <a
                              href={selectedCase.agreement.file.fileUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border"
                              style={{
                                background: 'var(--surface)',
                                borderColor: 'var(--border)',
                                color: 'var(--accent)',
                              }}
                            >
                              <Link2 size={13} /> View Agreement PDF
                            </a>
                          </div>

                          {selectedCase.agreement.approval?.approved === true && (
                            <div className="text-xs rounded-lg p-2.5 font-medium" style={{ background: '#dcfce7', color: '#166534' }}>
                              Approved by Admin
                              {selectedCase.agreement.approval?.approvedBy?.name
                                ? ` (${selectedCase.agreement.approval.approvedBy.name})`
                                : ''}
                              .
                              {selectedCase.agreement.approval?.remarks
                                ? ` Remarks: ${selectedCase.agreement.approval.remarks}`
                                : ''}
                            </div>
                          )}
                          {selectedCase.agreement.approval?.approved === false && (
                            <div className="text-xs rounded-lg p-2.5 font-medium" style={{ background: '#fee2e2', color: '#991b1b' }}>
                              Rejected. {selectedCase.agreement.approval?.remarks || ''}
                            </div>
                          )}

                          {selectedCase.agreement.submittedAt && selectedCase.agreement.approval?.approved == null && (
                            <div className="space-y-2.5 border-t pt-2.5" style={{ borderColor: 'var(--border)' }}>
                              <p className="text-[11px] font-bold uppercase tracking-wide" style={{ color: '#b45309' }}>
                                Pending Admin Approval
                              </p>
                              <textarea
                                rows={2}
                                value={agreementRemarks}
                                onChange={(e) => setAgreementRemarks(e.target.value)}
                                placeholder="Optional approval note / required rejection reason"
                                className="w-full px-3 py-2 rounded-lg text-xs sm:text-sm outline-none"
                                style={inputStyle}
                              />
                              <div className="flex flex-wrap gap-2">
                                <motion.button
                                  whileTap={{ scale: 0.98 }}
                                  type="button"
                                  onClick={() => handleAgreementReview(true)}
                                  disabled={agreementReviewLoading}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold text-white disabled:opacity-50"
                                  style={{ background: '#15803d' }}
                                >
                                  {agreementReviewLoading ? (
                                    <Loader2 size={14} className="animate-spin" />
                                  ) : (
                                    <CheckCircle2 size={14} />
                                  )}
                                  Approve Agreement
                                </motion.button>
                                <motion.button
                                  whileTap={{ scale: 0.98 }}
                                  type="button"
                                  onClick={() => handleAgreementReview(false)}
                                  disabled={agreementReviewLoading || !agreementRemarks.trim()}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold text-white disabled:opacity-50"
                                  style={{ background: '#b91c1c' }}
                                >
                                  <X size={14} /> Reject / Send Back
                                </motion.button>
                              </div>
                            </div>
                          )}
                        </section>
                      )}

                      <div className="pt-3" style={{ borderTop: '1px solid var(--border)' }}>
                        <p className="text-[11px] font-bold uppercase tracking-wide mb-3" style={{ color: 'var(--accent)' }}>
                          Case Timeline
                        </p>
                        <CaseTimeline caseData={selectedCase} />
                      </div>

                      {/* Action Panels based on Status */}
                      {selectedCase.status === 'admin_pending' && (
                        <form onSubmit={handleApprove} className="space-y-3.5 pt-3 border-t border-[var(--border)]">
                          <h4 className="text-xs sm:text-sm font-bold text-[var(--text-h)]">
                            Approval & CRM Assignment
                          </h4>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-xs font-medium text-[var(--text-h)] mb-1">
                                Select CRM Manager
                              </label>
                              <select
                                value={assignedTo}
                                onChange={(e) => setAssignedTo(e.target.value)}
                                required
                                className="w-full px-3 py-2 rounded-xl outline-none text-xs sm:text-sm"
                                style={inputStyle}
                              >
                                <option value="">Select CRM User</option>
                                {crmUsers.map((crm) => (
                                  <option key={crm._id} value={crm._id}>
                                    {crm.name} ({crm.email})
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <label className="block text-xs font-medium text-[var(--text-h)] mb-1">
                                Approval Remarks
                              </label>
                              <input
                                type="text"
                                placeholder="e.g. Approved for quotation"
                                value={remarks}
                                onChange={(e) => setRemarks(e.target.value)}
                                className="w-full px-3 py-2 rounded-xl outline-none text-xs sm:text-sm"
                                style={inputStyle}
                              />
                            </div>
                          </div>

                          <div>
                            <label className="block text-xs font-medium text-[var(--text-h)] mb-1">
                              Notes for CRM (Optional)
                            </label>
                            <textarea
                              rows={2}
                              placeholder="Additional details or instructions for the CRM agent..."
                              value={notes}
                              onChange={(e) => setNotes(e.target.value)}
                              className="w-full px-3 py-2 rounded-xl outline-none text-xs sm:text-sm"
                              style={inputStyle}
                            />
                          </div>

                          <motion.button
                            whileHover={{ scale: 1.01 }}
                            whileTap={{ scale: 0.98 }}
                            type="submit"
                            disabled={loading}
                            className="px-4 py-2.5 rounded-xl text-white font-semibold text-xs sm:text-sm transition disabled:opacity-50 inline-flex items-center gap-2 shadow-xs"
                            style={{ background: 'var(--accent)' }}
                          >
                            {loading ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
                            Approve & Assign to CRM
                          </motion.button>
                        </form>
                      )}

                      {['crm_assigned', 'accounts_pending', 'invoiced'].includes(selectedCase.status) && (
                        <div className="space-y-3" style={{ borderTop: '1px solid var(--border)', paddingTop: '1rem' }}>
                          {selectedCase.crmAssignment?.assignedTo && (
                            <div
                              className="rounded-xl p-3 flex items-center gap-2 text-xs sm:text-sm font-medium"
                              style={{ background: 'var(--accent-bg)', color: 'var(--accent)' }}
                            >
                              <UserCheck size={15} /> Assigned to {selectedCase.crmAssignment.assignedTo.name}
                            </div>
                          )}

                          {selectedCase.status === 'invoiced' ? (
                            <motion.button
                              whileTap={{ scale: 0.98 }}
                              onClick={handleMarkCompleted}
                              disabled={loading}
                              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white transition disabled:opacity-50"
                              style={{ background: '#15803d' }}
                            >
                              {loading ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                              {loading ? 'Processing...' : 'Mark as Completed'}
                            </motion.button>
                          ) : (
                            <p className="text-xs text-[var(--text-muted)]">
                              {selectedCase.status === 'crm_assigned'
                                ? 'Waiting for CRM to complete the work.'
                                : 'Waiting for Accounts to upload the invoice.'}
                            </p>
                          )}
                        </div>
                      )}

                      {selectedCase.status === 'completed' && (
                        <div
                          className="rounded-xl p-3 text-xs sm:text-sm flex items-center gap-2 font-medium"
                          style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', color: '#15803d' }}
                        >
                          <CheckCircle2 size={15} /> Case completed successfully.
                        </div>
                      )}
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

export default AdminDashboard;