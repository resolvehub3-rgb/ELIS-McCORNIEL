import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
  Users,
} from 'lucide-react';
import { BrandMark } from '../../components/BrandMark';
import { useAuth } from '../../hooks/useAuth';
import { supabase } from '../../lib/supabase';

interface PortalLoginPageProps {
  onNavigate: (path: string) => void;
}

export const PortalLoginPage: React.FC<PortalLoginPageProps> = ({ onNavigate }) => {
  const { signIn, systemStatus, refreshSystemStatus, profile } = useAuth();
  const [mode, setMode] = useState<'login' | 'reset' | 'bootstrap'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [setupForm, setSetupForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setSubmitting(true);
    const res = await signIn(email, password);
    setSubmitting(false);
    if (res.error) {
      setError(res.error);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    if (!supabase) {
      setError('Supabase is not configured.');
      return;
    }
    setSubmitting(true);
    const { error: resetErr } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/portal/login`,
    });
    setSubmitting(false);
    if (resetErr) {
      setError(resetErr.message);
    } else {
      setMessage('If an account exists for that email, a password reset link has been sent.');
    }
  };

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);

    if (setupForm.password !== setupForm.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/bootstrap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: setupForm.fullName,
          email: setupForm.email,
          phone: setupForm.phone,
          password: setupForm.password,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Initial administrator setup failed.');
      } else {
        setMessage('Super Administrator account provisioned. You may now sign in.');
        setEmail(setupForm.email);
        setMode('login');
        await refreshSystemStatus();
      }
    } catch {
      setError('Network error during initial administrator provisioning.');
    } finally {
      setSubmitting(false);
    }
  };

  const canShowBootstrap =
    systemStatus?.supabaseAdminConfigured &&
    systemStatus?.dbSchemaReady &&
    !systemStatus?.hasInitialAdmin;

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#092E69] flex flex-col justify-between py-8 sm:py-10 px-4 sm:px-6 lg:px-8">
      {/* Full-bleed atmospheric consultation suite background */}
      <div className="pointer-events-none absolute inset-0 z-0 bg-gradient-to-br from-[#092E69] via-[#0B3A82] to-[#079D8B]">
        <img
          src="/src/assets/images/portal_login_backdrop_1796398771289.jpg"
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[#092E69]/92 via-[#092E69]/72 to-[#079D8B]/52" />
      </div>

      {/* Top navigation bar */}
      <div className="relative z-10 mx-auto w-full max-w-6xl flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-4 py-2 text-xs font-semibold text-white backdrop-blur-sm hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3DB16] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Public Website</span>
        </button>

        <BrandMark compact lightText />
      </div>

      {/* Main split content */}
      <main className="relative z-10 mx-auto w-full max-w-6xl my-8 sm:my-10 grid gap-8 lg:grid-cols-12 lg:gap-12 items-center">
        {/* Left editorial portal context */}
        <div className="lg:col-span-6 order-2 lg:order-1 text-white space-y-6">
          <div className="space-y-3">
            <p className="flex flex-wrap items-center gap-2.5 text-xs font-semibold tracking-wide">
              <span className="inline-block rounded-md bg-white px-2.5 py-1 font-extrabold text-[#092E69] shadow-sm">
                ELIS-McCORNIEL CONSULT LTD
              </span>
              <span className="text-[#F3DB16]">Authorised Portal Access</span>
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-[2.65rem] font-bold leading-tight text-white [text-wrap:balance]">
              Unified Care &amp; Clinical Operations Workspace
            </h1>
            <p className="max-w-xl text-sm sm:text-base leading-relaxed text-slate-100">
              Sign in with your verified credentials to access patient coordination, shift
              schedules, clinical care reports, or family billing records.
            </p>
          </div>

          <div className="rounded-xl border border-white/20 bg-white/10 p-5 backdrop-blur-md space-y-3.5 max-w-xl">
            <p className="text-xs font-semibold text-[#F3DB16]">
              Role-Directed Workspaces
            </p>
            <div className="space-y-3 text-xs sm:text-sm text-slate-100">
              <div className="flex items-start gap-3">
                <ShieldCheck className="h-4 w-4 text-[#F3DB16] shrink-0 mt-0.5" />
                <span>
                  <strong className="font-semibold text-white">Management &amp; Admin:</strong>{' '}
                  Care request review, staff rostering, invoicing, and compliance oversight.
                </span>
              </div>
              <div className="flex items-start gap-3">
                <Stethoscope className="h-4 w-4 text-[#F3DB16] shrink-0 mt-0.5" />
                <span>
                  <strong className="font-semibold text-white">Healthcare Professionals:</strong>{' '}
                  Assigned patient visits, shift logs, and structured clinical reporting.
                </span>
              </div>
              <div className="flex items-start gap-3">
                <Users className="h-4 w-4 text-[#F3DB16] shrink-0 mt-0.5" />
                <span>
                  <strong className="font-semibold text-white">Family Representatives:</strong>{' '}
                  Care schedules, approved progress updates, and payment receipts.
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-x-4 gap-y-2 text-xs text-slate-200">
            <button
              type="button"
              onClick={() => onNavigate('/request-care')}
              className="text-left font-semibold text-white underline underline-offset-4 hover:text-[#F3DB16] transition-colors cursor-pointer"
            >
              Submit Request Care form
            </button>
            <span aria-hidden="true" className="hidden sm:inline text-white/40">
              ·
            </span>
            <button
              type="button"
              onClick={() => onNavigate('/activate')}
              className="text-left font-semibold text-white underline underline-offset-4 hover:text-[#F3DB16] transition-colors cursor-pointer"
            >
              Activate invited staff account
            </button>
          </div>
        </div>

        {/* Right elevated authentication card */}
        <div className="lg:col-span-6 order-1 lg:order-2 w-full max-w-md lg:ml-auto mx-auto space-y-4">
          {/* Account Suspended Banner if signed in while suspended */}
          {profile && profile.account_status === 'suspended' && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900 shadow-lg">
              <div className="flex items-center gap-2 font-bold">
                <ShieldAlert className="h-5 w-5 text-red-700" />
                <span>Account Suspended</span>
              </div>
              <p className="mt-1 text-xs">
                Your portal access is currently suspended. Contact{' '}
                <strong className="font-extrabold text-[#092E69]">ELIS-McCORNIEL CONSULT LTD</strong>{' '}
                management for assistance.
              </p>
            </div>
          )}

          {/* System Integration Readiness Notice when credentials are missing */}
          {systemStatus && !systemStatus.supabasePublicConfigured && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-5 space-y-2.5 text-xs text-amber-950 shadow-lg">
              <p className="font-bold text-sm">Supabase Configuration Required</p>
              <p>
                To enable live authentication, database persistence, storage, and role portals, configure
                the following environment secrets and apply the migrations in{' '}
                <code className="font-mono">supabase/migrations/</code>:
              </p>
              <ul className="list-disc pl-4 space-y-1 font-mono text-[11px]">
                <li>VITE_SUPABASE_URL</li>
                <li>VITE_SUPABASE_ANON_KEY</li>
                <li>SUPABASE_URL &amp; SUPABASE_SERVICE_ROLE_KEY (server)</li>
                <li>SASUSYNC_API_KEY, SASUSYNC_WEBHOOK_SECRET, SASUSYNC_SENDER_ID</li>
              </ul>
            </div>
          )}

          <div className="rounded-2xl border border-white/25 border-t-4 border-t-[#079D8B] bg-white p-6 sm:p-8 shadow-2xl">
            <div className="mb-6">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#092E69]/10 text-[#092E69] mb-3">
                {mode === 'bootstrap' ? <KeyRound className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
              </div>
              <h2 className="text-xl font-bold text-[#092E69]">
                {mode === 'login' && 'Authorised Account Sign In'}
                {mode === 'reset' && 'Reset Account Password'}
                {mode === 'bootstrap' && 'Initial Super Administrator Setup'}
              </h2>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                {mode === 'login' &&
                  'Enter your email and password. You will be routed to your authorised workspace automatically.'}
                {mode === 'reset' && 'Enter your account email to receive a secure password reset link.'}
                {mode === 'bootstrap' &&
                  'Create the initial Super Administrator account. This setup locks permanently once created.'}
              </p>
            </div>

            {error && (
              <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {message && (
              <div role="status" className="mb-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{message}</span>
              </div>
            )}

            {mode === 'login' && (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label htmlFor="login-email" className="block text-xs font-semibold text-[#092E69] mb-1.5">
                    Email Address
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#079D8B] focus:outline-none focus:ring-2 focus:ring-[#079D8B]/20"
                  />
                </div>
                <div>
                  <label htmlFor="login-password" className="block text-xs font-semibold text-[#092E69] mb-1.5">
                    Password
                  </label>
                  <input
                    id="login-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#079D8B] focus:outline-none focus:ring-2 focus:ring-[#079D8B]/20"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting || !systemStatus?.supabasePublicConfigured}
                  className="w-full min-h-[44px] rounded-lg bg-[#092E69] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#06214D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#092E69] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {submitting ? 'Signing In...' : 'Sign In'}
                </button>

                <div className="flex items-center justify-between pt-2 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setMessage(null);
                      setMode('reset');
                    }}
                    className="min-h-[36px] font-medium text-[#079D8B] hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                  {canShowBootstrap && (
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setMessage(null);
                        setMode('bootstrap');
                      }}
                      className="min-h-[36px] font-semibold text-[#092E69] hover:underline cursor-pointer"
                    >
                      Initial Admin Setup
                    </button>
                  )}
                </div>
              </form>
            )}

            {mode === 'reset' && (
              <form onSubmit={handleReset} className="space-y-4">
                <div>
                  <label htmlFor="reset-email" className="block text-xs font-semibold text-[#092E69] mb-1.5">
                    Account Email
                  </label>
                  <input
                    id="reset-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#079D8B] focus:outline-none focus:ring-2 focus:ring-[#079D8B]/20"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[44px] rounded-lg bg-[#079D8B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#057D6E] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {submitting ? 'Sending Link...' : 'Send Password Reset Link'}
                </button>
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className="w-full min-h-[36px] text-center text-xs font-semibold text-slate-600 hover:text-[#092E69] cursor-pointer"
                >
                  Return to Sign In
                </button>
              </form>
            )}

            {mode === 'bootstrap' && canShowBootstrap && (
              <form onSubmit={handleBootstrap} className="space-y-3.5">
                <div>
                  <label htmlFor="boot-name" className="block text-xs font-semibold text-[#092E69] mb-1">
                    Full Name *
                  </label>
                  <input
                    id="boot-name"
                    type="text"
                    required
                    value={setupForm.fullName}
                    onChange={(e) => setSetupForm({ ...setupForm, fullName: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#079D8B] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="boot-email" className="block text-xs font-semibold text-[#092E69] mb-1">
                    Admin Email *
                  </label>
                  <input
                    id="boot-email"
                    type="email"
                    required
                    value={setupForm.email}
                    onChange={(e) => setSetupForm({ ...setupForm, email: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#079D8B] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="boot-phone" className="block text-xs font-semibold text-[#092E69] mb-1">
                    Admin Phone (for SMS Alerts)
                  </label>
                  <input
                    id="boot-phone"
                    type="tel"
                    value={setupForm.phone}
                    onChange={(e) => setSetupForm({ ...setupForm, phone: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#079D8B] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="boot-pw" className="block text-xs font-semibold text-[#092E69] mb-1">
                    Password (min 8 chars) *
                  </label>
                  <input
                    id="boot-pw"
                    type="password"
                    required
                    minLength={8}
                    value={setupForm.password}
                    onChange={(e) => setSetupForm({ ...setupForm, password: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#079D8B] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="boot-pw2" className="block text-xs font-semibold text-[#092E69] mb-1">
                    Confirm Password *
                  </label>
                  <input
                    id="boot-pw2"
                    type="password"
                    required
                    minLength={8}
                    value={setupForm.confirmPassword}
                    onChange={(e) => setSetupForm({ ...setupForm, confirmPassword: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#079D8B] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[44px] rounded-lg bg-[#079D8B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#057D6E] disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Provisioning...' : 'Provision Super Administrator'}
                </button>
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className="w-full text-center text-xs font-semibold text-slate-600 hover:text-[#092E69] cursor-pointer"
                >
                  Back to Sign In
                </button>
              </form>
            )}
          </div>
        </div>
      </main>

      {/* Quiet bottom bar */}
      <footer className="relative z-10 mx-auto w-full max-w-6xl text-center sm:text-left text-[11px] text-slate-200/90">
        &copy; {new Date().getFullYear()}{' '}
        <span className="inline-block rounded bg-white px-2 py-0.5 font-extrabold text-[#092E69] shadow-xs">
          ELIS-McCORNIEL CONSULT LTD
        </span>
        <span className="mx-2 text-white/40" aria-hidden="true">·</span>
        <span>Protected Healthcare Management Portal</span>
      </footer>
    </div>
  );
};
