import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  HardHat,
  ArrowRight,
  Building2,
  ClipboardCheck,
  Truck,
  ShieldCheck,
  Calculator,
  Wrench,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/useAuth';

const roleRoutes = {
  sto: '/sto-dashboard',
  technical: '/technical-dashboard',
  operation: '/operation-dashboard',
  admin: '/admin-dashboard',
  crm: '/crm-dashboard',
  procurement: '/procurement-dashboard',
  accountant: '/accountant-dashboard',
  'Site Supervisor': '/site-supervisor-dashboard',
};

const departmentHighlights = [
  { key: 'sto', label: 'STO', icon: ShieldCheck, desc: 'Site Technical & Operations' },
  { key: 'technical', label: 'Technical', icon: Wrench, desc: 'Drawings & Engineering' },
  { key: 'operation', label: 'Operations', icon: ClipboardCheck, desc: 'Daily Field Execution' },
  { key: 'procurement', label: 'Procurement', icon: Truck, desc: 'Vendors & Material POs' },
  { key: 'accountant', label: 'Accounts', icon: Calculator, desc: 'Billing, Ledgers & Payouts' },
  { key: 'Site Supervisor', label: 'Supervisor', icon: HardHat, desc: 'On-Site Progress & Logs' },
];

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeDept, setActiveDept] = useState('operation');
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const userData = await login(email, password);
      navigate(roleRoutes[userData.role] || '/');
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid email or password');
    } finally {
      setLoading(false);
    }
  };

  const currentDeptInfo =
    departmentHighlights.find((d) => d.key === activeDept) || departmentHighlights[2];

  return (
    <div className="relative h-screen w-full overflow-hidden bg-[var(--bg)] flex items-center justify-center px-4 sm:px-8">
      {/* UNIFIED FULL-FRAME BACKGROUND AMBIENCE */}
      <div
        className="absolute inset-0 pointer-events-none opacity-[0.06]"
        style={{
          backgroundImage:
            'linear-gradient(to right, var(--text-h) 1px, transparent 1px), linear-gradient(to bottom, var(--text-h) 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }}
      />
      <motion.div
        animate={{ scale: [1, 1.12, 1], opacity: [0.16, 0.26, 0.16] }}
        transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -top-28 left-1/4 w-96 h-96 rounded-full blur-3xl pointer-events-none"
        style={{ background: 'var(--accent)' }}
      />
      <motion.div
        animate={{ scale: [1, 1.15, 1], opacity: [0.12, 0.22, 0.12] }}
        transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut', delay: 1.5 }}
        className="absolute -bottom-28 right-1/4 w-[26rem] h-[26rem] rounded-full blur-3xl pointer-events-none"
        style={{ background: 'var(--accent-border)' }}
      />

      {/* SINGLE UNIFIED FRAME CONTAINER */}
      <motion.div
        initial={{ opacity: 0, y: 14, scale: 0.99 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.45, ease: 'easeOut' }}
        className="relative z-10 w-full max-w-5xl rounded-3xl grid grid-cols-1 lg:grid-cols-12 overflow-hidden"
        style={{
          background: 'var(--surface)',
          border: '1px solid var(--border)',
          boxShadow: 'var(--shadow-md)',
        }}
      >
        {/* LEFT COLUMN: LOGIN FORM */}
        <div className="lg:col-span-6 p-6 sm:p-9 flex flex-col justify-between">
          {/* Brand Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <motion.div
                whileHover={{ rotate: [0, -8, 8, 0] }}
                transition={{ duration: 0.4 }}
                className="w-10 h-10 rounded-xl flex items-center justify-center"
                style={{
                  background: 'var(--accent)',
                  boxShadow: '0 8px 18px -6px var(--accent-border)',
                }}
              >
                <HardHat className="w-5 h-5 text-white" />
              </motion.div>
              <div>
                <span className="font-heading text-lg font-bold text-[var(--text-h)] block leading-tight">
                  SiteFlow
                </span>
                <span className="text-[11px] text-[var(--text-muted)] font-medium">
                  Project & Field Command
                </span>
              </div>
            </div>
            <span
              className="text-[11px] font-medium px-2.5 py-1 rounded-full"
              style={{
                background: 'var(--code-bg)',
                color: 'var(--text-muted)',
                border: '1px solid var(--border)',
              }}
            >
              Internal Portal
            </span>
          </div>

          {/* Form Body */}
          <div className="my-5">
            <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[var(--text-h)] tracking-tight">
              Sign in
            </h1>
            <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1">
              Access your department dashboard with your work account.
            </p>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <AnimatePresence>
                {error && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, height: 0 }}
                    animate={{ opacity: 1, y: 0, height: 'auto' }}
                    exit={{ opacity: 0, y: -6, height: 0 }}
                    className="text-xs sm:text-sm rounded-xl px-3.5 py-2.5 flex items-center gap-2"
                    style={{
                      background: '#fef2f2',
                      color: '#dc2626',
                      border: '1px solid #fecaca',
                    }}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-red-600 shrink-0" />
                    {error}
                  </motion.div>
                )}
              </AnimatePresence>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-h)] mb-1.5">
                  Email address
                </label>
                <div className="relative group">
                  <Mail
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] transition-colors group-focus-within:text-[var(--accent)]"
                    size={17}
                  />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@siteflow.com"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl text-sm outline-none transition"
                    style={{
                      background: 'var(--code-bg)',
                      border: '1px solid var(--border)',
                      color: 'var(--text-h)',
                    }}
                    onFocus={(e) => (e.target.style.borderColor = 'var(--accent)')}
                    onBlur={(e) => (e.target.style.borderColor = 'var(--border)')}
                    required
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-[var(--text-h)]">
                    Password
                  </label>
                  <Link
                    to="/forgot-password"
                    className="text-xs font-medium hover:underline"
                    style={{ color: 'var(--accent)' }}
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative group">
                  <Lock
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] transition-colors group-focus-within:text-[var(--accent)]"
                    size={17}
                  />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl text-sm outline-none transition"
                    style={{
                      background: 'var(--code-bg)',
                      border: '1px solid var(--border)',
                      color: 'var(--text-h)',
                    }}
                    onFocus={(e) => (e.target.style.borderColor = 'var(--accent)')}
                    onBlur={(e) => (e.target.style.borderColor = 'var(--border)')}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-h)] transition"
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>

              <motion.button
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                type="submit"
                disabled={loading}
                className="w-full font-semibold py-2.5 px-4 rounded-xl transition flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer mt-1"
                style={{
                  background: 'var(--accent)',
                  color: '#fff',
                  boxShadow: '0 8px 20px -6px var(--accent-border)',
                }}
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  <>
                    <span>Sign in</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </motion.button>
            </form>
          </div>

          {/* Compact Footer */}
          <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] pt-2 border-t border-[var(--border)]">
            <span>© {new Date().getFullYear()} SiteFlow</span>
            <span>8 Role Portals Connected</span>
          </div>
        </div>

        {/* RIGHT COLUMN: INTEGRATED ANIMATED SITE SCENE & ROLE PREVIEW */}
        <div
          className="hidden lg:flex lg:col-span-6 p-7 flex-col justify-between relative"
          style={{
            background: 'var(--code-bg)',
            borderLeft: '1px solid var(--border)',
          }}
        >
          {/* Top Status Row */}
          <div className="flex items-center justify-between">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-h)]">
              <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
              <span>Live Site & Workflow Preview</span>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
              <motion.span
                animate={{ scale: [1, 1.35, 1], opacity: [0.7, 1, 0.7] }}
                transition={{ duration: 2, repeat: Infinity }}
                className="w-2 h-2 rounded-full bg-emerald-500"
              />
              <span>Systems Active</span>
            </div>
          </div>

          {/* Animated Construction & Structure SVG */}
          <div
            className="rounded-2xl p-4 my-3 relative overflow-hidden"
            style={{
              background: 'var(--surface)',
              border: '1px solid var(--border)',
            }}
          >
            <svg
              viewBox="0 0 400 175"
              className="w-full h-36 overflow-visible"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              {/* Ground Baseline */}
              <line
                x1="15"
                y1="158"
                x2="385"
                y2="158"
                stroke="var(--border)"
                strokeWidth="2"
              />

              {/* Left Structure */}
              <motion.rect
                x="42"
                y="84"
                width="58"
                height="74"
                rx="4"
                fill="var(--code-bg)"
                stroke="var(--text-muted)"
                strokeOpacity="0.45"
                strokeWidth="1.5"
                initial={{ scaleY: 0 }}
                animate={{ scaleY: 1 }}
                style={{ transformOrigin: 'bottom' }}
                transition={{ duration: 0.65, delay: 0.15 }}
              />
              {[98, 116, 134].map((y, idx) => (
                <g key={idx}>
                  <rect
                    x="53"
                    y={y}
                    width="13"
                    height="8"
                    rx="1.5"
                    fill="var(--accent)"
                    fillOpacity="0.55"
                  />
                  <rect
                    x="75"
                    y={y}
                    width="13"
                    height="8"
                    rx="1.5"
                    fill="var(--text-muted)"
                    fillOpacity="0.25"
                  />
                </g>
              ))}

              {/* Main Tower */}
              <motion.rect
                x="122"
                y="42"
                width="74"
                height="116"
                rx="4"
                fill="var(--code-bg)"
                stroke="var(--accent)"
                strokeWidth="2"
                initial={{ scaleY: 0 }}
                animate={{ scaleY: 1 }}
                style={{ transformOrigin: 'bottom' }}
                transition={{ duration: 0.75, delay: 0.25 }}
              />
              {[62, 82, 102, 122, 140].map((y, idx) => (
                <line
                  key={idx}
                  x1="134"
                  y1={y}
                  x2="184"
                  y2={y}
                  stroke="var(--text-muted)"
                  strokeOpacity="0.3"
                  strokeWidth="1.5"
                  strokeDasharray="5 4"
                />
              ))}

              {/* Crane */}
              <motion.g
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.5, delay: 0.45 }}
              >
                <line x1="255" y1="158" x2="255" y2="20" stroke="var(--accent)" strokeWidth="2.5" />
                <line x1="264" y1="158" x2="264" y2="20" stroke="var(--accent)" strokeWidth="2.5" />
                <line x1="185" y1="26" x2="345" y2="26" stroke="var(--accent)" strokeWidth="2.5" />
                <line x1="259.5" y1="8" x2="185" y2="26" stroke="var(--text-muted)" strokeOpacity="0.4" strokeWidth="1.2" />
                <line x1="259.5" y1="8" x2="345" y2="26" stroke="var(--text-muted)" strokeOpacity="0.4" strokeWidth="1.2" />
                <rect x="322" y="28" width="16" height="10" rx="2" fill="var(--accent)" fillOpacity="0.8" />

                {/* Moving Hoist & Load */}
                <motion.g
                  animate={{ y: [0, 18, 0] }}
                  transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
                >
                  <line x1="210" y1="26" x2="210" y2="66" stroke="var(--text-h)" strokeOpacity="0.55" strokeWidth="1.2" strokeDasharray="3 2" />
                  <motion.rect
                    x="198"
                    y="66"
                    width="24"
                    height="14"
                    rx="3"
                    fill="var(--accent)"
                    animate={{ rotate: [-1.5, 1.5, -1.5] }}
                    transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                    style={{ transformOrigin: '210px 66px' }}
                  />
                </motion.g>
              </motion.g>

              {/* Right Module */}
              <motion.rect
                x="292"
                y="106"
                width="62"
                height="52"
                rx="4"
                fill="var(--code-bg)"
                stroke="var(--text-muted)"
                strokeOpacity="0.4"
                strokeWidth="1.5"
                initial={{ scaleY: 0 }}
                animate={{ scaleY: 1 }}
                style={{ transformOrigin: 'bottom' }}
                transition={{ duration: 0.65, delay: 0.35 }}
              />
            </svg>

            {/* Active Department Banner */}
            <div className="mt-2 pt-2.5 border-t border-[var(--border)] flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                <span className="font-semibold text-[var(--text-h)]">{currentDeptInfo.label}</span>
                <span className="text-[var(--text-muted)]">• {currentDeptInfo.desc}</span>
              </div>
            </div>
          </div>

          {/* Interactive Department Pills */}
          <div>
            <p className="text-[11px] font-medium text-[var(--text-muted)] mb-2">
              Departments supported on login:
            </p>
            <div className="grid grid-cols-3 gap-2">
              {departmentHighlights.map((dept) => {
                const Icon = dept.icon;
                const isSelected = dept.key === activeDept;
                return (
                  <motion.button
                    key={dept.key}
                    type="button"
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => setActiveDept(dept.key)}
                    className="flex items-center gap-2 px-2.5 py-2 rounded-xl text-left text-xs transition cursor-pointer"
                    style={{
                      background: isSelected ? 'var(--surface)' : 'transparent',
                      border: isSelected
                        ? '1px solid var(--accent)'
                        : '1px solid var(--border)',
                      color: isSelected ? 'var(--text-h)' : 'var(--text-muted)',
                    }}
                  >
                    <Icon
                      className="w-3.5 h-3.5 shrink-0"
                      style={{ color: isSelected ? 'var(--accent)' : 'currentColor' }}
                    />
                    <span className="font-medium truncate">{dept.label}</span>
                  </motion.button>
                );
              })}
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export default Login;