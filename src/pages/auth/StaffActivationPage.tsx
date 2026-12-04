import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, ShieldCheck } from 'lucide-react';
import { BrandMark } from '../../components/BrandMark';

interface StaffActivationPageProps {
  onNavigate: (path: string) => void;
}

export const StaffActivationPage: React.FC<StaffActivationPageProps> = ({ onNavigate }) => {
  const params = new URLSearchParams(window.location.search);
  const token = params.get('token') || '';

  const [checking, setChecking] = useState(true);
  const [staffInfo, setStaffInfo] = useState<{
    full_name: string;
    profession: string;
    email: string | null;
    staff_code: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [activatedEmail, setActivatedEmail] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setError('No activation token found in URL.');
      setChecking(false);
      return;
    }

    const verifyToken = async () => {
      try {
        const res = await fetch(`/api/staff/activation-info?token=${encodeURIComponent(token)}`);
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || 'Activation link is invalid or expired.');
        } else {
          setStaffInfo(data.staff);
          if (data.staff?.email) setEmail(data.staff.email);
        }
      } catch {
        setError('Unable to verify activation link.');
      } finally {
        setChecking(false);
      }
    };
    void verifyToken();
  }, [token]);

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/staff/activate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password, email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Activation failed.');
      } else {
        setActivatedEmail(data.email);
      }
    } catch {
      setError('Network error activating account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F3F7FA] flex flex-col justify-center py-12 px-4">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="flex justify-center">
          <BrandMark />
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
          {checking ? (
            <p className="text-sm text-slate-600 text-center py-6">Verifying activation link...</p>
          ) : activatedEmail ? (
            <div className="space-y-4 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-[#079D8B]" />
              <h1 className="text-xl font-bold text-[#092E69]">Account Activated</h1>
              <p className="text-sm text-slate-600">
                Your healthcare professional portal account is now active for{' '}
                <strong>{activatedEmail}</strong>.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('/portal/login')}
                className="w-full rounded-lg bg-[#092E69] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#06214D] cursor-pointer"
              >
                Proceed to Sign In
              </button>
            </div>
          ) : error && !staffInfo ? (
            <div className="space-y-4 text-center">
              <AlertCircle className="mx-auto h-10 w-10 text-red-600" />
              <h1 className="text-lg font-bold text-[#092E69]">Invalid Activation Link</h1>
              <p className="text-sm text-slate-600">{error}</p>
              <button
                type="button"
                onClick={() => onNavigate('/')}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-[#092E69] cursor-pointer"
              >
                Return to Website
              </button>
            </div>
          ) : (
            <form onSubmit={handleActivate} className="space-y-4">
              <div className="flex items-center gap-2 text-[#079D8B]">
                <ShieldCheck className="h-5 w-5" />
                <span className="text-xs font-semibold uppercase tracking-wide">Staff Portal Activation</span>
              </div>
              <h1 className="text-xl font-bold text-[#092E69]">
                Welcome, {staffInfo?.full_name}
              </h1>
              <p className="text-xs text-slate-600">
                Staff Code: <strong className="font-mono">{staffInfo?.staff_code}</strong> · Profession:{' '}
                <strong className="capitalize">{staffInfo?.profession}</strong>
              </p>

              {error && (
                <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                  {error}
                </div>
              )}

              <div>
                <label htmlFor="act-email" className="block text-xs font-semibold text-[#092E69] mb-1">
                  Sign-In Email *
                </label>
                <input
                  id="act-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#079D8B] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="act-pw" className="block text-xs font-semibold text-[#092E69] mb-1">
                  Create Password (min 8 chars) *
                </label>
                <input
                  id="act-pw"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#079D8B] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="act-pw2" className="block text-xs font-semibold text-[#092E69] mb-1">
                  Confirm Password *
                </label>
                <input
                  id="act-pw2"
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#079D8B] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-[#079D8B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#057D6E] disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Activating Account...' : 'Activate Professional Account'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
