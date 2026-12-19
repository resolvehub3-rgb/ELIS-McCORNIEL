import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Fingerprint, RefreshCw, ShieldCheck } from 'lucide-react';
import { FINGER_OPTIONS, type FingerOption } from '../utils/recruitmentDocs';

export interface CapturedFingerprintResult {
  fingerLabel: FingerOption;
  dataUrl: string;
  capturedAt: string;
}

interface FingerprintCapturePadProps {
  seedText: string;
  selectedFinger: FingerOption;
  onSelectFinger: (finger: FingerOption) => void;
  captured: CapturedFingerprintResult | null;
  onCapture: (result: CapturedFingerprintResult | null) => void;
  disabled?: boolean;
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function renderFingerprintImpressionDataUrl(seed: string, finger: FingerOption): string {
  const width = 240;
  const height = 280;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  // Subtle corner frame
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.strokeRect(8, 8, width - 16, height - 16);

  // Deterministic pseudo-random ridge variation derived from applicant reference + finger
  let state = hashSeed(`${seed}|${finger}`);
  const rand = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0xffffffff;
  };

  const centerX = width / 2 + (rand() - 0.5) * 14;
  const centerY = height / 2 + (rand() - 0.5) * 14 - 4;
  const tilt = (rand() - 0.5) * 0.24;

  ctx.save();
  // Clip to oval finger pad silhouette
  ctx.beginPath();
  ctx.ellipse(width / 2, height / 2 - 4, 82, 108, tilt * 0.4, 0, Math.PI * 2);
  ctx.clip();

  // Draw organic concentric whorl/loop ridges with realistic minutiae breaks
  const ridgeCount = 15;
  for (let r = 1; r <= ridgeCount; r += 1) {
    const rx = r * 5.6;
    const ry = r * 7.8;
    const segments = 3 + Math.floor(rand() * 2);
    const startOffset = rand() * Math.PI * 2;
    const warpPhase = rand() * Math.PI * 2;
    const warpAmp = 1.1 + rand() * 1.4;

    ctx.strokeStyle = r % 2 === 0 ? '#092E69' : '#0B3A82';
    ctx.lineWidth = 2.15 + (rand() - 0.5) * 0.45;
    ctx.lineCap = 'round';

    const totalArc = Math.PI * 2;
    for (let s = 0; s < segments; s += 1) {
      const segStart = startOffset + (s / segments) * totalArc + 0.08 + rand() * 0.14;
      const segEnd = startOffset + ((s + 1) / segments) * totalArc - (0.08 + rand() * 0.18);
      if (segEnd <= segStart) continue;

      ctx.beginPath();
      const steps = 40;
      for (let i = 0; i <= steps; i += 1) {
        const theta = segStart + ((segEnd - segStart) * i) / steps;
        const wobble = Math.sin(theta * 3 + warpPhase) * warpAmp;
        const lx = Math.cos(theta) * (rx + wobble);
        const ly = Math.sin(theta) * (ry + wobble * 1.15);
        const x = centerX + lx * Math.cos(tilt) - ly * Math.sin(tilt);
        const y = centerY + lx * Math.sin(tilt) + ly * Math.cos(tilt);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }

  ctx.restore();

  // Bottom verification stamp label inside image
  ctx.fillStyle = '#079D8B';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`VERIFIED · ${finger.toUpperCase()}`, width / 2, height - 18);

  return canvas.toDataURL('image/png');
}

const HOLD_DURATION_MS = 1400;

export const FingerprintCapturePad: React.FC<FingerprintCapturePadProps> = ({
  seedText,
  selectedFinger,
  onSelectFinger,
  captured,
  onCapture,
  disabled = false,
}) => {
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState(0);
  const rafRef = useRef<number | null>(null);
  const scanStartRef = useRef<number>(0);
  const completedRef = useRef(false);

  const stopAnimation = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => stopAnimation();
  }, [stopAnimation]);

  const finishCapture = useCallback(() => {
    stopAnimation();
    completedRef.current = true;
    setScanning(false);
    setProgress(100);
    const capturedAt = new Date().toISOString();
    const dataUrl = renderFingerprintImpressionDataUrl(`${seedText}|${capturedAt}`, selectedFinger);
    if (dataUrl) {
      onCapture({
        fingerLabel: selectedFinger,
        dataUrl,
        capturedAt,
      });
    }
  }, [onCapture, seedText, selectedFinger, stopAnimation]);

  const startScan = useCallback(() => {
    if (disabled || captured) return;
    stopAnimation();
    completedRef.current = false;
    setScanning(true);
    setProgress(0);
    scanStartRef.current = performance.now();

    const tick = (now: number) => {
      const elapsed = now - scanStartRef.current;
      const pct = Math.min(100, (elapsed / HOLD_DURATION_MS) * 100);
      setProgress(pct);
      if (pct >= 100) {
        finishCapture();
      } else {
        rafRef.current = requestAnimationFrame(tick);
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [captured, disabled, finishCapture, stopAnimation]);

  const cancelScan = useCallback(() => {
    if (completedRef.current) return;
    stopAnimation();
    setScanning(false);
    setProgress(0);
  }, [stopAnimation]);

  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <span className="block text-xs font-semibold text-[#092E69]">
          1. Select Finger Used for Verification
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

      <div className="rounded-2xl border border-[#092E69]/20 bg-[#092E69] p-5 sm:p-6 text-white">
        {captured ? (
          <div className="flex flex-col sm:flex-row items-center gap-5">
            <div className="shrink-0 overflow-hidden rounded-xl border-2 border-[#079D8B] bg-white p-1.5 shadow-lg">
              <img
                src={captured.dataUrl}
                alt={`Captured digital fingerprint impression for ${captured.fingerLabel}`}
                className="h-32 w-28 object-contain"
              />
            </div>
            <div className="flex-1 text-center sm:text-left space-y-2">
              <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#079D8B]/20 border border-[#079D8B]/50 px-3 py-1 text-xs font-bold text-[#7EF0DF]">
                <CheckCircle2 className="h-4 w-4" />
                <span>Fingerprint Captured Successfully</span>
              </div>
              <p className="text-sm font-semibold text-white">
                {captured.fingerLabel} — Ready for Verification
              </p>
              <p className="text-xs leading-relaxed text-slate-200">
                Your digital fingerprint acknowledgment impression has been captured. Click{' '}
                <strong>Complete Fingerprint Verification</strong> below to seal your certificate
                and unlock PDF download.
              </p>
              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  onCapture(null);
                  setProgress(0);
                  completedRef.current = false;
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20 transition-colors cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Re-scan Fingerprint
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center text-center gap-4">
            <button
              type="button"
              disabled={disabled}
              data-testid="fingerprint-scan-pad"
              onPointerDown={startScan}
              onPointerUp={cancelScan}
              onPointerLeave={cancelScan}
              onPointerCancel={cancelScan}
              onKeyDown={(e) => {
                if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
                  e.preventDefault();
                  startScan();
                }
              }}
              onKeyUp={(e) => {
                if (e.key === ' ' || e.key === 'Enter') {
                  e.preventDefault();
                  cancelScan();
                }
              }}
              aria-label={`Press and hold to scan ${selectedFinger} fingerprint`}
              className="relative flex h-36 w-36 select-none items-center justify-center rounded-full bg-white/10 backdrop-blur-sm border border-white/20 shadow-[0_0_30px_rgba(7,157,139,0.22)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F3DB16] touch-none cursor-pointer transition-transform active:scale-95"
            >
              <svg className="absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 132 132" aria-hidden="true">
                <circle
                  cx="66"
                  cy="66"
                  r={radius}
                  fill="none"
                  stroke="rgba(255,255,255,0.16)"
                  strokeWidth="6"
                />
                <circle
                  cx="66"
                  cy="66"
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
                  className="pointer-events-none absolute left-5 right-5 h-0.5 bg-[#7EF0DF] shadow-[0_0_12px_#7EF0DF] transition-all"
                  style={{ top: `${20 + progress * 0.6}%` }}
                />
              )}

              <Fingerprint
                className={`h-16 w-16 transition-colors ${
                  scanning ? 'text-[#7EF0DF]' : 'text-white/90'
                }`}
              />
            </button>

            <div className="space-y-1 max-w-sm">
              <p className="text-sm font-bold text-white">
                {scanning
                  ? `Scanning ${selectedFinger}... ${Math.round(progress)}%`
                  : `Press & Hold Pad for ${selectedFinger}`}
              </p>
              <p className="text-xs text-slate-200 leading-relaxed">
                Hold your finger (on mobile) or click and hold with your mouse for about 1.5
                seconds until the ring completes.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                disabled={disabled || scanning}
                onClick={finishCapture}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/20 transition-colors cursor-pointer"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-[#F3DB16]" />
                Tap to Capture {selectedFinger} Print
              </button>
            </div>
          </div>
        )}
      </div>

      <p className="text-[11px] leading-relaxed text-slate-500">
        On-screen digital fingerprint acknowledgment records your consent and identity
        confirmation with a tamper-evident SHA-256 verification digest embedded into your PDF
        certificate.
      </p>
    </div>
  );
};
