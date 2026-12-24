import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Database,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
  Users,
} from 'lucide-react';
import { BrandMark } from '../../components/BrandMark';
import { BrandLogoSpinner } from '../../components/BrandLogoSpinner';
import { OPTIMIZED_IMAGES } from '../../utils/optimizedImages';
import { useAuth } from '../../hooks/useAuth';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';

interface PortalLoginPageProps {
  onNavigate: (path: string) => void;
}

export const PortalLoginPage: React.FC<PortalLoginPageProps> = ({ onNavigate }) => {
  const {
    signIn,
    systemStatus,
    systemStatusLoading,
    systemStatusError,
    refreshSystemStatus,
    refreshAuth,
    profile,
  } = useAuth();
  const [mode, setMode] = useState<'login' | 'reset' | 'bootstrap'>('login');
  const hasAutoSelectedInitialMode = useRef(false);
  const hasRequestedInitialStatus = useRef(false);
  const [checkingStatus, setCheckingStatus] = useState(false);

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

  // Automatically show First Setup when no admin account exists; hide forever once created
  useEffect(() => {
    if (!systemStatus) return;

    if (systemStatus.hasInitialAdmin) {
      hasAutoSelectedInitialMode.current = true;
      setMode((prev) => (prev === 'bootstrap' ? 'login' : prev));
      return;
    }

    if (!hasAutoSelectedInitialMode.current) {
      hasAutoSelectedInitialMode.current = true;
      setMode('bootstrap');
    }
  }, [systemStatus]);

  useEffect(() => {
    if (
      !systemStatus &&
      !systemStatusLoading &&
      !systemStatusError &&
      !hasRequestedInitialStatus.current
    ) {
      hasRequestedInitialStatus.current = true;
      void refreshSystemStatus();
    }
  }, [systemStatus, systemStatusLoading, systemStatusError, refreshSystemStatus]);

  const handleRecheckStatus = async () => {
    setCheckingStatus(true);
    setError(null);
    await refreshSystemStatus();
    setCheckingStatus(false);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setSubmitting(true);
    const res = await signIn(email, password);
    if (res.error) {
      setSubmitting(false);
      setError(res.error);
      return;
    }

    if (supabase && systemStatus && !systemStatus.hasInitialAdmin) {
      const { data: userRes } = await supabase.auth.getUser();
      const user = userRes?.user;
      if (user) {
        const { data: existingProfile } = await supabase
          .from('profiles')
          .select('id')
          .eq('id', user.id)
          .maybeSingle();

        if (!existingProfile && user.user_metadata?.pending_initial_admin === true) {
          const fullName =
            typeof user.user_metadata?.full_name === 'string' &&
            user.user_metadata.full_name.trim().length > 0
              ? user.user_metadata.full_name.trim()
              : (user.email ?? 'Super Administrator');
          const phone =
            typeof user.user_metadata?.phone === 'string' &&
            user.user_metadata.phone.trim().length > 0
              ? user.user_metadata.phone.trim()
              : null;

          const { error: claimErr } = await supabase.rpc('claim_initial_super_admin', {
            p_full_name: fullName,
            p_phone: phone,
          });
          if (claimErr) {
            setSubmitting(false);
            setError(claimErr.message);
            return;
          }
          await refreshSystemStatus();
          await refreshAuth();
        }
      }
    }

    setSubmitting(false);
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
      if (systemStatus?.supabaseAdminConfigured) {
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
          setError(data.error || 'First-time administrator setup failed.');
        } else {
          await refreshSystemStatus();
          const signInRes = await signIn(setupForm.email, setupForm.password);
          if (signInRes.error) {
            setMessage('Super Administrator account created. You may now sign in below.');
            setEmail(setupForm.email);
            setMode('login');
          }
        }
      } else if (supabase) {
        const normalizedEmail = setupForm.email.trim().toLowerCase();
        const { data: signUpData, error: signUpErr } = await supabase.auth.signUp({
          email: normalizedEmail,
          password: setupForm.password,
          options: {
            emailRedirectTo: `${window.location.origin}/portal/login`,
            data: {
              full_name: setupForm.fullName.trim(),
              phone: setupForm.phone.trim() || null,
              pending_initial_admin: true,
            },
          },
        });

        if (signUpErr) {
          setError(signUpErr.message);
        } else if (signUpData.session) {
          const { error: claimErr } = await supabase.rpc('claim_initial_super_admin', {
            p_full_name: setupForm.fullName.trim(),
            p_phone: setupForm.phone.trim() || null,
          });
          if (claimErr) {
            setError(claimErr.message);
          } else {
            await refreshSystemStatus();
            await refreshAuth();
          }
        } else {
          setMessage(
            'Admin credentials created. Please verify your confirmation email (or disable Confirm Email in Supabase Auth), then sign in below to complete First Setup.'
          );
          setEmail(normalizedEmail);
          setMode('login');
        }
      } else {
        setError('Supabase is not configured yet.');
      }
    } catch {
      setError('Network error during initial administrator provisioning.');
    } finally {
      setSubmitting(false);
    }
  };

  const supabaseReadyForClientAuth = systemStatus
    ? systemStatus.supabasePublicConfigured
    : isSupabaseConfigured;
  const showMissingSupabaseNotice = systemStatus
    ? !systemStatus.supabasePublicConfigured
    : !isSupabaseConfigured && !systemStatusLoading;
  const noAdminExists = Boolean(systemStatus && !systemStatus.hasInitialAdmin);
  const canSubmitBootstrap = Boolean(
    systemStatus?.dbSchemaReady &&
      !systemStatus?.hasInitialAdmin &&
      (systemStatus?.supabaseAdminConfigured || systemStatus?.supabasePublicConfigured)
  );
  const activeMode = systemStatus?.hasInitialAdmin && mode === 'bootstrap' ? 'login' : mode;
  const showInitialStatusSpinner = !systemStatus && systemStatusLoading && !systemStatusError;

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#092E69] flex flex-col justify-between py-8 sm:py-10 px-4 sm:px-6 lg:px-8">
      {submitting && (
        <BrandLogoSpinner
          variant="overlay"
          label={
            activeMode === 'bootstrap'
              ? 'Creating Admin Account...'
              : activeMode === 'reset'
                ? 'Sending Password Reset Link...'
                : 'Signing You In...'
          }
          sublabel="Please wait while we verify your credentials"
        />
      )}
      {/* Full-bleed atmospheric consultation suite background */}
      <div className="pointer-events-none absolute inset-0 z-0 bg-gradient-to-br from-[#092E69] via-[#0B3A82] to-[#079D8B]">
        <picture>
          <source
            type="image/webp"
            srcSet={OPTIMIZED_IMAGES.portalLoginBackdrop.webpSrcSet}
            sizes="100vw"
          />
          <img
            src={OPTIMIZED_IMAGES.portalLoginBackdrop.fallbackSrc}
            alt=""
            aria-hidden="true"
            width={OPTIMIZED_IMAGES.portalLoginBackdrop.width}
            height={OPTIMIZED_IMAGES.portalLoginBackdrop.height}
            decoding="async"
            fetchPriority="high"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover object-center"
          />
        </picture>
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
      <main className="relative z-10 mx-auto w-full max-w-6xl my-8 sm:my-10 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12 items-center">
        {/* Left editorial portal context */}
        <div className="min-w-0 lg:col-span-6 order-2 lg:order-1 text-white space-y-6">
          <div className="space-y-3">
            <p className="flex flex-wrap items-center gap-2.5 text-xs font-semibold tracking-wide">
              <span className="inline-block rounded-md bg-white px-2.5 py-1 font-extrabold text-[#092E69] shadow-sm">
                ELIS-McCORNIEL CONSULT LTD
              </span>
              <span className="text-[#F3DB16]">
                {activeMode === 'bootstrap' ? 'First-Time System Setup' : 'Authorised Portal Access'}
              </span>
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-[2.65rem] font-bold leading-tight text-white [text-wrap:balance]">
              Unified Care &amp; Clinical Operations Workspace
            </h1>
            <p className="max-w-xl text-sm sm:text-base leading-relaxed text-slate-100">
              {activeMode === 'bootstrap'
                ? 'No administrator account exists yet. Complete this one-time Super Administrator setup to activate platform management. Once created, first setup locks permanently.'
                : 'Sign in with your verified credentials to access patient coordination, shift schedules, clinical care reports, or family billing records.'}
            </p>
          </div>

          <div className="rounded-xl border border-white/20 bg-white/10 p-5 backdrop-blur-md space-y-3.5 max-w-xl">
            <p className="text-xs font-semibold text-[#F3DB16]">Role-Directed Workspaces</p>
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

        {/* Right elevated authentication / setup card */}
        <div className="min-w-0 lg:col-span-6 order-1 lg:order-2 w-full max-w-md lg:ml-auto mx-auto space-y-4">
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

          {/* Non-blocking notice if the server status endpoint could not be reached */}
          {!systemStatus && systemStatusError && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-2 text-xs text-amber-950 shadow-lg">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-sm">
                  <AlertCircle className="h-4 w-4 text-amber-800 shrink-0" />
                  <span>Setup Status Check Unavailable</span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleRecheckStatus()}
                  disabled={checkingStatus}
                  className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded border border-amber-400 bg-white px-2.5 py-1 text-[11px] font-semibold text-amber-950 hover:bg-amber-100 cursor-pointer"
                >
                  <RefreshCw className={`h-3 w-3 ${checkingStatus ? 'animate-spin' : ''}`} />
                  <span>{checkingStatus ? 'Checking...' : 'Re-check'}</span>
                </button>
              </div>
              <p>
                Could not reach the server status check. Existing administrators and staff can still
                sign in below.
              </p>
            </div>
          )}

          {/* System Integration Readiness Notice when public Supabase credentials are missing */}
          {showMissingSupabaseNotice && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-5 space-y-2.5 text-xs text-amber-950 shadow-lg">
              <div className="flex items-center justify-between gap-2">
                <p className="font-bold text-sm">Supabase Configuration Required</p>
                <button
                  type="button"
                  onClick={() => void handleRecheckStatus()}
                  disabled={checkingStatus}
                  className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded border border-amber-400 bg-white px-2.5 py-1 text-[11px] font-semibold text-amber-950 hover:bg-amber-100 cursor-pointer"
                >
                  <RefreshCw className={`h-3 w-3 ${checkingStatus ? 'animate-spin' : ''}`} />
                  <span>{checkingStatus ? 'Checking...' : 'Re-check'}</span>
                </button>
              </div>
              <p>
                Configure your Supabase project environment variables first, then run the SQL
                migrations in <code className="font-mono">supabase/migrations/</code> to enable
                first-time admin account setup:
              </p>
              <ul className="list-disc pl-4 space-y-1 font-mono text-[11px]">
                <li>VITE_SUPABASE_URL</li>
                <li>VITE_SUPABASE_ANON_KEY</li>
                <li>SUPABASE_URL &amp; SUPABASE_SERVICE_ROLE_KEY (optional server admin key)</li>
              </ul>
            </div>
          )}

          {/* Database Migration SQL Notice when Supabase keys are set but tables are not created yet */}
          {systemStatus &&
            systemStatus.supabasePublicConfigured &&
            !systemStatus.dbSchemaReady && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-5 space-y-2.5 text-xs text-amber-950 shadow-lg">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-bold text-sm">
                    <Database className="h-4 w-4 text-amber-800" />
                    <span>Run Migration SQL to Enable First Setup</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleRecheckStatus()}
                    disabled={checkingStatus}
                    className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded border border-amber-400 bg-white px-2.5 py-1 text-[11px] font-semibold text-amber-950 hover:bg-amber-100 cursor-pointer"
                  >
                    <RefreshCw className={`h-3 w-3 ${checkingStatus ? 'animate-spin' : ''}`} />
                    <span>{checkingStatus ? 'Checking...' : 'Re-check'}</span>
                  </button>
                </div>
                <p>
                  Run these migration files in order in your Supabase SQL Editor, then click Re-check:
                </p>
                <ol className="list-decimal pl-4 space-y-0.5 font-mono text-[11px]">
                  <li>supabase/migrations/001_initial_schema.sql</li>
                  <li>supabase/migrations/002_rls_policies.sql</li>
                  <li>supabase/migrations/003_storage_buckets.sql</li>
                </ol>
              </div>
            )}

          <div className="rounded-2xl border border-white/25 border-t-4 border-t-[#079D8B] bg-white p-6 sm:p-8 shadow-2xl">
            {showInitialStatusSpinner ? (
              <BrandLogoSpinner
                variant="inline"
                label="Checking portal setup status..."
              />
            ) : (
              <>
                <div className="mb-6">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#092E69]/10 text-[#092E69] mb-3">
                    {activeMode === 'bootstrap' ? (
                      <KeyRound className="h-5 w-5" />
                    ) : (
                      <Lock className="h-5 w-5" />
                    )}
                  </div>
                  <h2 className="text-xl font-bold text-[#092E69]">
                    {activeMode === 'bootstrap' && 'First Setup: Create Admin Account'}
                    {activeMode === 'login' && 'Authorised Account Sign In'}
                    {activeMode === 'reset' && 'Reset Account Password'}
                  </h2>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                    {activeMode === 'bootstrap' &&
                      'No administrator account exists yet. Create your initial Super Administrator account. First setup disappears permanently once an admin account is created.'}
                    {activeMode === 'login' &&
                      'Enter your email and password. You will be routed to your authorised workspace automatically.'}
                    {activeMode === 'reset' &&
                      'Enter your account email to receive a secure password reset link.'}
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

                {activeMode === 'bootstrap' && noAdminExists && (
                  <form onSubmit={handleBootstrap} className="space-y-3.5">
                    <div>
                      <label htmlFor="boot-name" className="block text-xs font-semibold text-[#092E69] mb-1">
                        Administrator Full Name *
                      </label>
                      <input
                        id="boot-name"
                        type="text"
                        required
                        value={setupForm.fullName}
                        onChange={(e) => setSetupForm({ ...setupForm, fullName: e.target.value })}
                        placeholder="e.g. Francis Elikem Kosi Mawusi"
                        className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#079D8B] focus:outline-none focus:ring-2 focus:ring-[#079D8B]/20"
                      />
                    </div>
                    <div>
                      <label htmlFor="boot-email" className="block text-xs font-semibold text-[#092E69] mb-1">
                        Admin Email Address *
                      </label>
                      <input
                        id="boot-email"
                        type="email"
                        required
                        value={setupForm.email}
                        onChange={(e) => setSetupForm({ ...setupForm, email: e.target.value })}
                        placeholder="admin@company.com"
                        className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#079D8B] focus:outline-none focus:ring-2 focus:ring-[#079D8B]/20"
                      />
                    </div>
                    <div>
                      <label htmlFor="boot-phone" className="block text-xs font-semibold text-[#092E69] mb-1">
                        Admin Phone (Optional, for SMS Alerts)
                      </label>
                      <input
                        id="boot-phone"
                        type="tel"
                        value={setupForm.phone}
                        onChange={(e) => setSetupForm({ ...setupForm, phone: e.target.value })}
                        placeholder="+233 ..."
                        className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#079D8B] focus:outline-none focus:ring-2 focus:ring-[#079D8B]/20"
                      />
                    </div>
                    <div>
                      <label htmlFor="boot-pw" className="block text-xs font-semibold text-[#092E69] mb-1">
                        Password (min 8 characters) *
                      </label>
                      <input
                        id="boot-pw"
                        type="password"
                        required
                        minLength={8}
                        value={setupForm.password}
                        onChange={(e) => setSetupForm({ ...setupForm, password: e.target.value })}
                        placeholder="Create a strong password"
                        className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#079D8B] focus:outline-none focus:ring-2 focus:ring-[#079D8B]/20"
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
                        onChange={(e) =>
                          setSetupForm({ ...setupForm, confirmPassword: e.target.value })
                        }
                        placeholder="Repeat password"
                        className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#079D8B] focus:outline-none focus:ring-2 focus:ring-[#079D8B]/20"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={submitting || !canSubmitBootstrap}
                      className="w-full min-h-[44px] rounded-lg bg-[#092E69] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#06214D] disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      {submitting
                        ? 'Creating Admin Account...'
                        : 'Create Super Administrator Account'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setMessage(null);
                        setMode('login');
                      }}
                      className="w-full min-h-[36px] text-center text-xs font-semibold text-slate-600 hover:text-[#092E69] cursor-pointer"
                    >
                      Already have an account? Sign In
                    </button>
                  </form>
                )}

                {activeMode === 'login' && (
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
                      disabled={submitting || !supabaseReadyForClientAuth}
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
                      {noAdminExists && (
                        <button
                          type="button"
                          onClick={() => {
                            setError(null);
                            setMessage(null);
                            setMode('bootstrap');
                          }}
                          className="min-h-[36px] font-semibold text-[#092E69] hover:underline cursor-pointer"
                        >
                          First-Time Admin Setup
                        </button>
                      )}
                    </div>
                  </form>
                )}

                {activeMode === 'reset' && (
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
              </>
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
