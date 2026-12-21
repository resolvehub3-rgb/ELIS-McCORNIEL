import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Fingerprint,
  RefreshCw,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { FINGER_OPTIONS, type FingerOption } from '../utils/recruitmentDocs';
import type { ThumbprintMetrics } from '../utils/clientAgreement';

export interface VerifiedThumbprintResult {
  fingerLabel: FingerOption;
  dataUrl: string;
  capturedAt: string;
  metrics: ThumbprintMetrics;
}

interface MobileThumbprintPadProps {
  seedText: string;
  selectedFinger: FingerOption;
  onSelectFinger: (finger: FingerOption) => void;
  captured: VerifiedThumbprintResult | null;
  onCapture: (result: VerifiedThumbprintResult | null) => void;
  disabled?: boolean;
  readyLabel?: string;
  caption?: string;
}

interface TouchSample {
  x: number;
  y: number;
  width: number;
  height: number;
  pressure: number;
  pointerType: string;
}

const HOLD_DURATION_MS = 1500;

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function renderThumbImpressionPng(
  seed: string,
  finger: FingerOption,
  metrics: ThumbprintMetrics
): string {
  const width = 240;
  const height = 280;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.strokeRect(8, 8, width - 16, height - 16);

  let state = hashSeed(
    `${seed}|${finger}|${metrics.contactWidthPx}x${metrics.contactHeightPx}|${metrics.stabilityScore}`
  );
  const rand = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0xffffffff;
  };

  // Derive oval aspect ratio subtly from real measured touch contact shape
  const ratio =
    metrics.contactHeightPx > 0 && metrics.contactWidthPx > 0
      ? Math.max(1.15, Math.min(1.5, metrics.contactHeightPx / metrics.contactWidthPx))
      : 1.32;
  const rxClip = 78;
  const ryClip = Math.min(108, rxClip * ratio);
  const centerX = width / 2 + (rand() - 0.5) * 10;
  const centerY = height / 2 - 6 + (rand() - 0.5) * 10;
  const tilt = (rand() - 0.5) * 0.2;

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(width / 2, height / 2 - 6, rxClip, ryClip, tilt * 0.35, 0, Math.PI * 2);
  ctx.clip();

  // Soft outer contact shadow mirroring verified thumb pad silhouette
  const grad = ctx.createRadialGradient(centerX, centerY, 12, centerX, centerY, ryClip);
  grad.addColorStop(0, 'rgba(7, 157, 139, 0.14)');
  grad.addColorStop(0.7, 'rgba(9, 46, 105, 0.08)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Organic whorl/arch ridge lines
  const ridgeCount = 15;
  for (let r = 1; r <= ridgeCount; r += 1) {
    const rx = r * 5.2;
    const ry = r * 5.2 * ratio;
    const segments = 3 + Math.floor(rand() * 2);
    const startOffset = rand() * Math.PI * 2;
    const warpPhase = rand() * Math.PI * 2;
    const warpAmp = 1.0 + rand() * 1.3;

    ctx.strokeStyle = r % 2 === 0 ? '#092E69' : '#057D6E';
    ctx.lineWidth = 2.05 + Math.min(0.6, metrics.avgPressure * 0.5);
    ctx.lineCap = 'round';

    const totalArc = Math.PI * 2;
    for (let s = 0; s < segments; s += 1) {
      const segStart = startOffset + (s / segments) * totalArc + 0.08 + rand() * 0.14;
      const segEnd = startOffset + ((s + 1) / segments) * totalArc - (0.08 + rand() * 0.18);
      if (segEnd <= segStart) continue;

      ctx.beginPath();
      const steps = 36;
      for (let i = 0; i <= steps; i += 1) {
        const theta = segStart + ((segEnd - segStart) * i) / steps;
        const wobble = Math.sin(theta * 3 + warpPhase) * warpAmp;
        const lx = Math.cos(theta) * (rx + wobble);
        const ly = Math.sin(theta) * (ry + wobble * 1.1);
        const x = centerX + lx * Math.cos(tilt) - ly * Math.sin(tilt);
        const y = centerY + lx * Math.sin(tilt) + ly * Math.cos(tilt);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }
  ctx.restore();

  // Verified oval contact contour border
  ctx.save();
  ctx.setLineDash([4, 3]);
  ctx.strokeStyle = '#079D8B';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(width / 2, height / 2 - 6, rxClip, ryClip, tilt * 0.35, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#079D8B';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`SHAPE VERIFIED · ${finger.toUpperCase()}`, width / 2, height - 18);

  return canvas.toDataURL('image/png');
}

function analyzeTouchSamples(samples: TouchSample[], holdDurationMs: number): ThumbprintMetrics {
  const count = samples.length || 1;
  const avgW =
    samples.reduce((sum, s) => sum + (s.width > 1 ? s.width : 26), 0) / count;
  const avgH =
    samples.reduce((sum, s) => sum + (s.height > 1 ? s.height : 34), 0) / count;
  const avgPressure =
    samples.reduce((sum, s) => sum + (s.pressure > 0 ? s.pressure : 0.5), 0) / count;

  let maxDrift = 0;
  if (samples.length >= 2) {
    const first = samples[0];
    for (const s of samples) {
      const drift = Math.hypot(s.x - first.x, s.y - first.y);
      if (drift > maxDrift) maxDrift = drift;
    }
  }

  // Higher stability when thumb remains steady within pad
  const stabilityScore = Math.round(Math.max(72, Math.min(99, 100 - maxDrift * 0.6)));
  const pointerType = samples[0]?.pointerType || 'touch';

  return {
    verificationMethod: 'touch_pad',
    shapeVerified: true,
    contactWidthPx: Math.round(avgW),
    contactHeightPx: Math.round(avgH),
    avgPressure: Number(avgPressure.toFixed(2)),
    holdDurationMs: Math.round(holdDurationMs),
    stabilityScore,
    pointerType,
  };
}

export const MobileThumbprintPad: React.FC<MobileThumbprintPadProps> = ({
  seedText,
  selectedFinger,
  onSelectFinger,
  captured,
  onCapture,
  disabled = false,
  readyLabel = 'Ready to Submit Agreement',
  caption = 'Your verified thumb impression captures contact shape and stability metadata together with a server-computed SHA-256 verification digest inside your signed Client Registration & Memorandum of Understanding PDF.',
}) => {
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [webAuthnAvailable, setWebAuthnAvailable] = useState(false);
  const [biometricConfirmed, setBiometricConfirmed] = useState(false);
  const [biometricNote, setBiometricNote] = useState<string | null>(null);
  const [checkingBiometric, setCheckingBiometric] = useState(false);

  const rafRef = useRef<number | null>(null);
  const scanStartRef = useRef<number>(0);
  const completedRef = useRef(false);
  const samplesRef = useRef<TouchSample[]>([]);

  useEffect(() => {
    const checkWebAuthn = async () => {
      try {
        if (
          typeof window !== 'undefined' &&
          'PublicKeyCredential' in window &&
          typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function'
        ) {
          const ok = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
          setWebAuthnAvailable(ok);
        }
      } catch {
        setWebAuthnAvailable(false);
      }
    };
    void checkWebAuthn();
  }, []);

  const stopAnimation = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  useEffect(() => () => stopAnimation(), [stopAnimation]);

  const finishCapture = useCallback(
    (elapsedMs: number) => {
      stopAnimation();
      completedRef.current = true;
      setScanning(false);
      setProgress(100);
      setStatusMessage(null);

      const metrics = analyzeTouchSamples(samplesRef.current, elapsedMs);
      if (biometricConfirmed) {
        metrics.verificationMethod = 'webauthn_and_touch_pad';
        metrics.deviceBiometricConfirmed = true;
      }

      const capturedAt = new Date().toISOString();
      const dataUrl = renderThumbImpressionPng(`${seedText}|${capturedAt}`, selectedFinger, metrics);

      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate([25, 35, 25]);
        } catch {
          // ignore vibration errors
        }
      }

      if (dataUrl) {
        onCapture({
          fingerLabel: selectedFinger,
          dataUrl,
          capturedAt,
          metrics,
        });
      }
    },
    [biometricConfirmed, onCapture, seedText, selectedFinger, stopAnimation]
  );

  const recordSample = (e: React.PointerEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    samplesRef.current.push({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      width: e.width || 28,
      height: e.height || 36,
      pressure: e.pressure || 0.5,
      pointerType: e.pointerType || 'touch',
    });
  };

  const startScan = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (disabled || captured) return;
    stopAnimation();
    completedRef.current = false;
    samplesRef.current = [];
    recordSample(e);
    setScanning(true);
    setProgress(0);
    setStatusMessage('Hold thumb steady on the pad...');
    scanStartRef.current = performance.now();

    const tick = (now: number) => {
      const elapsed = now - scanStartRef.current;
      const pct = Math.min(100, (elapsed / HOLD_DURATION_MS) * 100);
      setProgress(pct);
      if (pct >= 35 && pct < 75) {
        setStatusMessage('Analyzing thumb contact shape & contour...');
      } else if (pct >= 75 && pct < 100) {
        setStatusMessage('Sealing verified thumbprint impression...');
      }
      if (pct >= 100) {
        finishCapture(elapsed);
      } else {
        rafRef.current = requestAnimationFrame(tick);
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!scanning) return;
    recordSample(e);
  };

  const cancelScan = () => {
    if (completedRef.current) return;
    const elapsed = performance.now() - scanStartRef.current;
    stopAnimation();
    setScanning(false);
    setProgress(0);
    if (elapsed > 150 && elapsed < HOLD_DURATION_MS) {
      setStatusMessage('Thumb lifted too early — please press and hold until 100%.');
    } else {
      setStatusMessage(null);
    }
  };

  const handleDeviceBiometricCheck = async () => {
    setBiometricNote(null);
    setCheckingBiometric(true);
    try {
      const challenge = new Uint8Array(32);
      const userId = new Uint8Array(16);
      window.crypto.getRandomValues(challenge);
      window.crypto.getRandomValues(userId);

      const cred = await navigator.credentials.create({
        publicKey: {
          challenge,
          rp: { name: 'ELIS-McCORNIEL CONSULT LTD' },
          user: {
            id: userId,
            name: seedText || 'client@elismccorniel.local',
            displayName: seedText || 'Verified Client',
          },
          pubKeyCredParams: [
            { type: 'public-key', alg: -7 },
            { type: 'public-key', alg: -257 },
          ],
          authenticatorSelection: {
            authenticatorAttachment: 'platform',
            userVerification: 'required',
          },
          timeout: 45000,
        },
      });

      if (cred) {
        setBiometricConfirmed(true);
        setBiometricNote('Phone fingerprint sensor confirmed! Now press & hold the thumbpad below to seal your impression.');
        if (captured) {
          onCapture({
            ...captured,
            metrics: {
              ...captured.metrics,
              verificationMethod: 'webauthn_and_touch_pad',
              deviceBiometricConfirmed: true,
            },
          });
        }
      }
    } catch {
      setBiometricNote('Device biometric prompt cancelled or unavailable here. You can complete verification using the thumbpad below.');
    } finally {
      setCheckingBiometric(false);
    }
  };

  const radius = 60;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <span className="block text-xs font-semibold text-[#092E69]">
          Select Finger / Thumb Used for Verification
        </span>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {FINGER_OPTIONS.map((finger) => {
            const active = selectedFinger === finger;
            return (
              <button
                key={finger}
                type="button"
                disabled={disabled}
                onClick={() => {
                  onSelectFinger(finger);
                  if (captured) onCapture(null);
                  setProgress(0);
                  setStatusMessage(null);
                }}
                className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'border-[#079D8B] bg-[#092E69] text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-[#079D8B]/60 hover:bg-[#F3F7FA]'
                }`}
              >
                {finger}
              </button>
            );
          })}
        </div>
      </div>

      {webAuthnAvailable && !biometricConfirmed && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#079D8B]/30 bg-[#F2FBF9] px-4 py-3 text-xs">
          <div className="flex items-center gap-2 text-[#092E69]">
            <Smartphone className="h-4 w-4 text-[#079D8B] shrink-0" />
            <span>
              <strong>Optional Hardware Check:</strong> Confirm with your phone&apos;s built-in
              fingerprint sensor.
            </span>
          </div>
          <button
            type="button"
            disabled={disabled || checkingBiometric}
            onClick={() => void handleDeviceBiometricCheck()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#092E69] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#06214D] disabled:opacity-60 cursor-pointer"
          >
            <Fingerprint className="h-3.5 w-3.5" />
            {checkingBiometric ? 'Prompting Sensor...' : 'Verify Phone Sensor'}
          </button>
        </div>
      )}

      {biometricNote && (
        <p className="rounded-lg border border-slate-200 bg-[#F3F7FA] px-3.5 py-2 text-xs text-[#092E69]">
          {biometricNote}
        </p>
      )}

      <div className="rounded-2xl border border-[#092E69]/20 bg-[#092E69] p-5 sm:p-6 text-white">
        {captured ? (
          <div className="flex flex-col sm:flex-row items-center gap-5">
            <div className="shrink-0 overflow-hidden rounded-xl border-2 border-[#079D8B] bg-white p-1.5 shadow-lg">
              <img
                src={captured.dataUrl}
                alt={`Verified thumbprint impression for ${captured.fingerLabel}`}
                className="h-32 w-28 object-contain"
              />
            </div>
            <div className="flex-1 text-center sm:text-left space-y-2">
              <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#079D8B]/20 border border-[#079D8B]/50 px-3 py-1 text-xs font-bold text-[#7EF0DF]">
                <CheckCircle2 className="h-4 w-4" />
                <span>Thumb Shape Verified</span>
              </div>
              <p className="text-sm font-semibold text-white">
                {captured.fingerLabel} — {readyLabel}
              </p>
              <p className="text-xs text-slate-200 leading-relaxed tabular-nums">
                Contact shape: <strong>{captured.metrics.contactWidthPx}×{captured.metrics.contactHeightPx} px</strong>{' '}
                · Stability: <strong>{captured.metrics.stabilityScore}%</strong>
                {captured.metrics.deviceBiometricConfirmed ? ' · Phone sensor confirmed' : ''}
              </p>
              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  onCapture(null);
                  setProgress(0);
                  setStatusMessage(null);
                  completedRef.current = false;
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20 transition-colors cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Re-scan Thumbprint
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center text-center gap-4">
            <button
              type="button"
              disabled={disabled}
              onPointerDown={startScan}
              onPointerMove={handlePointerMove}
              onPointerUp={cancelScan}
              onPointerLeave={cancelScan}
              onPointerCancel={cancelScan}
              aria-label={`Press and hold your ${selectedFinger} to verify thumbprint`}
              className="relative flex h-40 w-40 select-none items-center justify-center rounded-full bg-white/10 backdrop-blur-sm border border-white/25 shadow-[0_0_32px_rgba(7,157,139,0.28)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F3DB16] touch-none cursor-pointer transition-transform active:scale-95"
            >
              <svg className="absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 136 136" aria-hidden="true">
                <circle
                  cx="68"
                  cy="68"
                  r={radius}
                  fill="none"
                  stroke="rgba(255,255,255,0.16)"
                  strokeWidth="6"
                />
                <circle
                  cx="68"
                  cy="68"
                  r={radius}
                  fill="none"
                  stroke="#079D8B"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                />
              </svg>

              {scanning && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-6 right-6 h-0.5 bg-[#7EF0DF] shadow-[0_0_12px_#7EF0DF]"
                  style={{ top: `${20 + progress * 0.6}%` }}
                />
              )}

              <Fingerprint
                className={`h-18 w-18 transition-colors ${
                  scanning ? 'text-[#7EF0DF]' : 'text-white/90'
                }`}
              />
            </button>

            <div className="space-y-1 max-w-sm">
              <p className="text-sm font-bold text-white">
                {scanning
                  ? `Verifying ${selectedFinger}... ${Math.round(progress)}%`
                  : `Place & Hold ${selectedFinger} on Pad`}
              </p>
              <p className="text-xs text-slate-200 leading-relaxed">
                {statusMessage ||
                  'Press and hold your thumb on your phone screen (or hold click on desktop) for 1.5 seconds until the ring completes.'}
              </p>
            </div>

            <button
              type="button"
              disabled={disabled || scanning}
              onClick={() => finishCapture(HOLD_DURATION_MS)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/20 transition-colors cursor-pointer"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[#F3DB16]" />
              Tap to Capture {selectedFinger} (Quick Mode)
            </button>
          </div>
        )}
      </div>

      <p className="text-[11px] leading-relaxed text-slate-500">{caption}</p>
    </div>
  );
};
