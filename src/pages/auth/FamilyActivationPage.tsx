import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, ShieldCheck } from 'lucide-react';
import { BrandMark } from '../../components/BrandMark';
import { useAuth } from '../../hooks/useAuth';

interface FamilyActivationPageProps {
  onNavigate: (path: string) => void;
}

export const FamilyActivationPage: React.FC<FamilyActivationPageProps> = ({ onNavigate }) => {
  const { signIn } = useAuth();
  const params = new URLSearchParams(window.location.search);
  const token = params.get('token') || '';

  const [checking, setChecking] = useState(true);
  const [inviteInfo, setInviteInfo] = useState<{
    requester_name: string;
    requester_email: string | null;
    request_reference: string;
    patient_name: string;
    service_required: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [activatedEmail, setActivatedEmail] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setError('No activation token was found in this link. Please open the exact link from your confirmation SMS.');
      setChecking(false);
      return;
    }

    const verifyToken = async () => {
      try {
        const res = await fetch(`/api/family/activation-info?token=${encodeURIComponent(token)}`);
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || 'This activation link is invalid or has expired.');
        } else {
          setInviteInfo(data.invitation);
          if (data.invitation?.requester_email) {
            setEmail(data.invitation.requester_email);
          }
        }
      } catch {
        setError('Unable to verify activation link. Please check your internet connection.');
      } finally {
        setChecking(false);
      }
    };
    void verifyToken();
  }, [token]);

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim()) {
      setError('Please enter your email address for signing into the Family Portal.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/family/activate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, email: email.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to activate Family Portal account.');
        return;
      }

      // Immediately sign the client in and open /family so Registration & Agreement opens right away
      const signInRes = await signIn(email.trim(), password);
      if (!signInRes.error) {
        onNavigate('/family');
        return;
      }

      setActivatedEmail(data.email || email.trim());
    } catch {
      setError('Network error activating account. Please try again.');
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

        <div className="rounded-2xl border border-slate-200 border-t-4 border-t-[#079D8B] bg-white p-6 sm:p-8 shadow-sm">
          {checking ? (
            <p className="text-sm text-slate-600 text-center py-6">
              Verifying your Family Portal activation link...
            </p>
          ) : activatedEmail ? (
            <div className="space-y-4 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-[#079D8B]" />
              <h1 className="text-xl font-bold text-[#092E69]">Family Portal Ready</h1>
              <p className="text-sm text-slate-600">
                Your Family Portal password has been created for{' '}
                <strong>{activatedEmail}</strong>. Sign in to complete your Client Registration
                &amp; Agreement with thumbprint verification.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('/portal/login')}
                className="w-full rounded-lg bg-[#092E69] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#06214D] cursor-pointer"
              >
                Sign In to Family Portal
              </button>
            </div>
          ) : error && !inviteInfo ? (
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
                <span className="text-xs font-bold uppercase tracking-wide">
                  Family Portal Setup
                </span>
              </div>
              <h1 className="text-xl font-bold text-[#092E69]">
                Welcome, {inviteInfo?.requester_name}
              </h1>
              <div className="rounded-lg border border-slate-200 bg-[#F3F7FA] p-3 text-xs text-slate-700 space-y-1">
                <p>
                  <strong className="text-[#092E69]">Confirmed Request:</strong>{' '}
                  <span className="font-mono">{inviteInfo?.request_reference}</span>
                </p>
                <p>
                  <strong className="text-[#092E69]">Patient:</strong> {inviteInfo?.patient_name}
                </p>
                <p>
                  <strong className="text-[#092E69]">Service:</strong> {inviteInfo?.service_required}
                </p>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Create your password below to open your Family Portal. Your{' '}
                <strong>Client Registration &amp; Agreement (MOU)</strong> with thumbprint
                verification will open automatically right after you sign in.
              </p>

              {error && (
                <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                  {error}
                </div>
              )}

              <div>
                <label htmlFor="fam-act-email" className="block text-xs font-semibold text-[#092E69] mb-1">
                  Sign-In Email Address *
                </label>
                <input
                  id="fam-act-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="yourname@example.com"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#079D8B] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="fam-act-pw" className="block text-xs font-semibold text-[#092E69] mb-1">
                  Create Password (min 8 characters) *
                </label>
                <input
                  id="fam-act-pw"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#079D8B] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="fam-act-pw2" className="block text-xs font-semibold text-[#092E69] mb-1">
                  Confirm Password *
                </label>
                <input
                  id="fam-act-pw2"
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
                className="w-full rounded-lg bg-[#079D8B] px-4 py-3 text-sm font-bold text-white hover:bg-[#057D6E] disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Creating Account & Opening Portal...' : 'Create Password & Open Family Portal'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
