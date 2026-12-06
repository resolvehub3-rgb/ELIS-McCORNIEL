import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Globe,
  Loader2,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AdminSurfaceCard } from './AdminCardPrimitives';
import { authorizedFetch } from '../lib/supabase';
import { sanitizeExternalHttpUrl, type GroundedSource } from '../utils/complianceAndWhatsapp';
import { formatGhanaDateTime } from '../utils/healthcare';

type FocusAreaKey =
  | 'general'
  | 'ghana_hefra'
  | 'nursing_council'
  | 'infection_control'
  | 'patient_privacy';

interface ComplianceBriefResult {
  query: string;
  focusArea: FocusAreaKey;
  summary: string;
  sources: GroundedSource[];
  searchQueries: string[];
  retrievedAt: string;
}

const FOCUS_OPTIONS: Array<{ value: FocusAreaKey; label: string }> = [
  { value: 'general', label: 'All Healthcare Compliance' },
  { value: 'ghana_hefra', label: 'HeFRA & Facility Licensing' },
  { value: 'nursing_council', label: 'NMC & Practitioner Licensing' },
  { value: 'infection_control', label: 'Infection Prevention (IPC)' },
  { value: 'patient_privacy', label: 'Data Protection & Patient Privacy' },
];

const QUICK_TOPICS: Array<{ label: string; query: string; focusArea: FocusAreaKey }> = [
  {
    label: 'HeFRA Home Care Standards',
    query: 'Latest HeFRA Ghana licensing and inspection requirements for home healthcare agencies 2026',
    focusArea: 'ghana_hefra',
  },
  {
    label: 'NMC Ghana Nurse Renewal',
    query: 'Latest Nursing and Midwifery Council Ghana PIN renewal and CPD compliance updates 2026',
    focusArea: 'nursing_council',
  },
  {
    label: 'WHO Home IPC Protocols',
    query: 'Latest WHO infection prevention and control guidance for home nursing and wound care',
    focusArea: 'infection_control',
  },
  {
    label: 'Patient Health Data Privacy',
    query: 'Ghana Data Protection Commission health records confidentiality compliance requirements',
    focusArea: 'patient_privacy',
  },
];

function renderBriefBlocks(summary: string) {
  const lines = summary
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  return lines.map((line, index) => {
    const cleanLine = line.replace(/\*\*/g, '');
    if (cleanLine.startsWith('- ') || cleanLine.startsWith('* ')) {
      return (
        <div key={`${index}-${cleanLine.slice(0, 16)}`} className="flex items-start gap-2.5 text-xs leading-relaxed text-slate-700">
          <span
            aria-hidden="true"
            className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#068475]"
          />
          <span>{cleanLine.slice(2).trim()}</span>
        </div>
      );
    }

    const isHeading =
      cleanLine.endsWith(':') ||
      cleanLine.startsWith('#') ||
      (cleanLine.length < 64 && !cleanLine.endsWith('.'));

    if (isHeading) {
      return (
        <h4
          key={`${index}-${cleanLine.slice(0, 16)}`}
          className="pt-2 first:pt-0 text-xs font-bold uppercase tracking-wide text-[#092E69]"
        >
          {cleanLine.replace(/^#+\s*/, '')}
        </h4>
      );
    }

    return (
      <p key={`${index}-${cleanLine.slice(0, 16)}`} className="text-xs leading-relaxed text-slate-700">
        {cleanLine}
      </p>
    );
  });
}

export const AdminComplianceGroundingCard: React.FC = () => {
  const prefersReducedMotion = useReducedMotion();
  const [query, setQuery] = useState('');
  const [focusArea, setFocusArea] = useState<FocusAreaKey>('general');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ComplianceBriefResult | null>(null);

  const runComplianceSearch = async (searchText: string, area: FocusAreaKey) => {
    const trimmed = searchText.trim();
    if (!trimmed) {
      setError('Enter a compliance question or select one of the quick regulatory topics.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await authorizedFetch('/api/admin/compliance-lookup', {
        method: 'POST',
        body: JSON.stringify({
          query: trimmed,
          focusArea: area,
        }),
      });

      const payload = (await response.json()) as Partial<ComplianceBriefResult> & { error?: string };
      if (!response.ok) {
        setError(payload.error || 'Unable to retrieve grounded compliance updates.');
        return;
      }

      if (payload.summary) {
        setResult({
          query: payload.query || trimmed,
          focusArea: payload.focusArea || area,
          summary: payload.summary,
          sources: Array.isArray(payload.sources) ? payload.sources : [],
          searchQueries: Array.isArray(payload.searchQueries) ? payload.searchQueries : [],
          retrievedAt: payload.retrievedAt || new Date().toISOString(),
        });
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Network error while checking healthcare compliance updates.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runComplianceSearch(query, focusArea);
  };

  return (
    <AdminSurfaceCard
      title="Healthcare Regulatory & Compliance Intelligence"
      subtitle="Live Google Search grounded regulatory, licensing, and patient-safety updates"
      icon={Globe}
      tone="navy"
      scrollDelay={0.08}
      action={
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#05695D] whitespace-nowrap">
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>Google Search Grounded</span>
        </span>
      }
    >
      <div className="space-y-4">
        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <label htmlFor="compliance-query-input" className="sr-only">
              Healthcare compliance lookup query
            </label>
            <div className="relative">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#092E69]/60"
              />
              <input
                id="compliance-query-input"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                maxLength={400}
                placeholder="Search latest HeFRA, NMC, WHO IPC, or patient privacy updates..."
                className="w-full rounded-xl border border-[#092E69]/25 bg-white/90 py-2.5 pl-10 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#092E69] focus:outline-none"
              />
            </div>
          </div>

          <div className="lg:col-span-4">
            <label htmlFor="compliance-focus-select" className="sr-only">
              Compliance domain focus
            </label>
            <select
              id="compliance-focus-select"
              value={focusArea}
              onChange={(e) => setFocusArea(e.target.value as FocusAreaKey)}
              className="w-full rounded-xl border border-[#092E69]/25 bg-white/90 px-3 py-2.5 text-xs font-medium text-[#092E69] focus:border-[#092E69] focus:outline-none"
            >
              {FOCUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <motion.button
              type="submit"
              disabled={loading}
              whileHover={prefersReducedMotion || loading ? undefined : { y: -1.5 }}
              whileTap={prefersReducedMotion || loading ? undefined : { scale: 0.98 }}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#092E69] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#06214D] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
            >
              {loading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Searching...</span>
                </>
              ) : (
                <>
                  <Search className="h-3.5 w-3.5 text-[#F3DB16]" />
                  <span>Look Up</span>
                </>
              )}
            </motion.button>
          </div>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold text-slate-500">Quick topics:</span>
          {QUICK_TOPICS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              disabled={loading}
              onClick={() => {
                setQuery(preset.query);
                setFocusArea(preset.focusArea);
                void runComplianceSearch(preset.query, preset.focusArea);
              }}
              className="rounded-lg border border-[#092E69]/20 bg-white/80 px-2.5 py-1.5 text-[11px] font-semibold text-[#092E69] hover:border-[#092E69] hover:bg-[#EAF1FA] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait">
          {error && (
            <motion.div
              key="compliance-error"
              role="alert"
              initial={prefersReducedMotion ? false : { opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0 }}
              className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50/90 p-3.5 text-xs text-red-800"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </motion.div>
          )}

          {loading && (
            <motion.div
              key="compliance-loading"
              initial={prefersReducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0 }}
              className="rounded-xl border border-[#092E69]/15 bg-white/75 p-5 space-y-2.5"
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-[#092E69]">
                <Loader2 className="h-4 w-4 animate-spin text-[#068475]" />
                <span>Querying live Google Search regulatory sources...</span>
              </div>
              <div className="h-3 w-3/4 rounded bg-[#092E69]/10" />
              <div className="h-3 w-full rounded bg-[#092E69]/10" />
              <div className="h-3 w-5/6 rounded bg-[#092E69]/10" />
            </motion.div>
          )}

          {!loading && result && (
            <motion.div
              key={result.retrievedAt}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="rounded-xl border border-[#092E69]/20 bg-white/85 p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#092E69]/10 pb-3">
                <div className="flex items-center gap-2 text-xs font-bold text-[#092E69]">
                  <CheckCircle2 className="h-4 w-4 text-[#068475]" />
                  <span>Grounded Compliance Brief</span>
                </div>
                <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                  Retrieved {formatGhanaDateTime(result.retrievedAt)}
                </span>
              </div>

              <div className="space-y-2">{renderBriefBlocks(result.summary)}</div>

              {result.sources.length > 0 && (
                <div className="border-t border-[#092E69]/10 pt-3.5 space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#092E69]">
                    Verified Web Sources ({result.sources.length})
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {result.sources.map((src) => {
                      const safeUri = sanitizeExternalHttpUrl(src.uri);
                      if (!safeUri) return null;
                      return (
                        <a
                          key={safeUri}
                          href={safeUri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group/src flex items-center justify-between gap-2 rounded-lg border border-[#092E69]/20 bg-[#F4F8FD] px-3 py-2 text-xs hover:border-[#092E69] hover:bg-[#EAF1FA] transition-colors"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-[#092E69] truncate">{src.title}</p>
                            <p className="text-[11px] text-slate-500 truncate">{src.domain}</p>
                          </div>
                          <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#068475] transition-transform duration-150 group-hover/src:translate-x-0.5 group-hover/src:-translate-y-0.5" />
                        </a>
                      );
                    })}
                  </div>
                </div>
              )}

              {result.searchQueries.length > 0 && (
                <p className="text-[11px] text-slate-500">
                  Search queries verified: {result.searchQueries.join(' · ')}
                </p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </AdminSurfaceCard>
  );
};
