import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

export type AdminMetricTone = 'navy' | 'teal' | 'amber' | 'slate';
export type AdminSurfaceTone = 'neutral' | 'navy' | 'teal' | 'amber';

const METRIC_CARD_SURFACE_CLASSES: Record<AdminMetricTone, string> = {
  navy: 'border-[#092E69]/40 bg-gradient-to-br from-white/82 via-[#F2F7FF]/74 to-[#E1ECFA]/70 backdrop-blur-xl ring-1 ring-white/75 hover:border-[#092E69]',
  teal: 'border-[#092E69]/35 bg-gradient-to-br from-white/82 via-[#EEFBF8]/74 to-[#D8F1EC]/70 backdrop-blur-xl ring-1 ring-white/75 hover:border-[#092E69]',
  amber: 'border-[#092E69]/35 bg-gradient-to-br from-white/82 via-[#FFFBF0]/74 to-[#FBEFC9]/70 backdrop-blur-xl ring-1 ring-white/75 hover:border-[#092E69]',
  slate: 'border-[#092E69]/35 bg-gradient-to-br from-white/82 via-[#F5F8FC]/74 to-[#E6EDF6]/70 backdrop-blur-xl ring-1 ring-white/75 hover:border-[#092E69]',
};

const METRIC_FOOTER_BORDER_CLASSES: Record<AdminMetricTone, string> = {
  navy: 'border-[#092E69]/15',
  teal: 'border-[#079D8B]/22',
  amber: 'border-amber-500/22',
  slate: 'border-[#092E69]/12',
};

const TONE_ICON_CLASSES: Record<AdminMetricTone, string> = {
  navy: 'bg-[#092E69] text-white shadow-sm shadow-[#092E69]/25',
  teal: 'bg-[#068475] text-white shadow-sm shadow-[#068475]/25',
  amber: 'bg-amber-600 text-white shadow-sm shadow-amber-700/25',
  slate: 'bg-slate-700 text-white shadow-sm shadow-slate-700/20',
};

const TONE_VALUE_CLASSES: Record<AdminMetricTone, string> = {
  navy: 'text-[#092E69]',
  teal: 'text-[#05695D]',
  amber: 'text-amber-900',
  slate: 'text-[#092E69]',
};

const TONE_ACTION_CLASSES: Record<AdminMetricTone, string> = {
  navy: 'text-[#092E69] group-hover:text-[#068475]',
  teal: 'text-[#05695D] group-hover:text-[#092E69]',
  amber: 'text-amber-800 group-hover:text-[#092E69]',
  slate: 'text-[#092E69] group-hover:text-[#068475]',
};

const TONE_LIVE_RING_CLASSES: Record<AdminMetricTone, string> = {
  navy: 'ring-2 ring-[#092E69]/45 bg-[#092E69]/[0.04]',
  teal: 'ring-2 ring-[#079D8B]/55 bg-[#079D8B]/[0.05]',
  amber: 'ring-2 ring-amber-500/55 bg-amber-500/[0.05]',
  slate: 'ring-2 ring-[#092E69]/40 bg-[#092E69]/[0.04]',
};

const SURFACE_CARD_CLASSES: Record<AdminSurfaceTone, string> = {
  neutral: 'border-[#092E69]/35 bg-white/76 backdrop-blur-xl ring-1 ring-white/70 hover:border-[#092E69]/75',
  navy: 'border-[#092E69]/45 bg-white/76 backdrop-blur-xl ring-1 ring-white/70 hover:border-[#092E69]/85',
  teal: 'border-[#092E69]/38 bg-white/76 backdrop-blur-xl ring-1 ring-white/70 hover:border-[#092E69]/80',
  amber: 'border-[#092E69]/40 bg-white/76 backdrop-blur-xl ring-1 ring-white/70 hover:border-[#092E69]/80',
};

const SURFACE_HEADER_CLASSES: Record<AdminSurfaceTone, string> = {
  neutral: 'bg-[#F2F7FD]/75 backdrop-blur-sm border-[#092E69]/14',
  navy: 'bg-gradient-to-r from-[#E6EFFB]/80 via-[#F1F6FD]/75 to-white/70 backdrop-blur-sm border-[#092E69]/16',
  teal: 'bg-gradient-to-r from-[#E2F4F0]/80 via-[#EFFAF8]/75 to-white/70 backdrop-blur-sm border-[#092E69]/14',
  amber: 'bg-gradient-to-r from-[#FEF3D4]/80 via-[#FFF9EA]/75 to-white/70 backdrop-blur-sm border-[#092E69]/14',
};

const SURFACE_ICON_CLASSES: Record<AdminSurfaceTone, string> = {
  neutral: 'bg-[#E3ECF8] text-[#092E69]',
  navy: 'bg-[#092E69] text-white shadow-sm shadow-[#092E69]/20',
  teal: 'bg-[#068475] text-white shadow-sm shadow-[#068475]/20',
  amber: 'bg-amber-600 text-white shadow-sm shadow-amber-700/20',
};

interface AdminMetricCardProps {
  label: string;
  value: string | number;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: AdminMetricTone;
  actionLabel?: string;
  onClick?: () => void;
  index?: number;
  livePulse?: boolean;
}

export const AdminMetricCard: React.FC<AdminMetricCardProps> = ({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'navy',
  actionLabel,
  onClick,
  index = 0,
  livePulse = false,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const prevValueRef = useRef<string | number>(value);
  const [pulseActive, setPulseActive] = useState(false);

  useEffect(() => {
    if (prevValueRef.current !== value || livePulse) {
      prevValueRef.current = value;
      setPulseActive(true);
      const timer = window.setTimeout(() => setPulseActive(false), 1200);
      return () => window.clearTimeout(timer);
    }
  }, [value, livePulse]);

  const baseClass = `group relative flex flex-col justify-between overflow-hidden rounded-2xl border p-5 sm:p-6 text-left shadow-[0_10px_28px_-12px_rgba(9,46,105,0.18),inset_0_1px_0_rgba(255,255,255,0.92)] transition-[border-color,box-shadow] duration-200 ${METRIC_CARD_SURFACE_CLASSES[tone]}`;
  const interactiveClass = onClick
    ? ' hover:shadow-[0_22px_44px_-14px_rgba(9,46,105,0.32),0_0_0_1px_rgba(9,46,105,0.2),inset_0_1px_0_rgba(255,255,255,1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#068475] cursor-pointer'
    : '';

  const motionProps = {
    initial: prefersReducedMotion ? false : { opacity: 0.9, y: 14, scale: 0.985 },
    whileInView: { opacity: 1, y: 0, scale: 1 },
    viewport: { once: true, amount: 0.12 },
    transition: {
      duration: prefersReducedMotion ? 0.01 : 0.34,
      delay: prefersReducedMotion ? 0 : Math.min(index * 0.035, 0.24),
      ease: [0.16, 1, 0.3, 1] as const,
    },
    whileHover:
      prefersReducedMotion || !onClick
        ? undefined
        : {
            y: -6,
            scale: 1.015,
            transition: { type: 'spring' as const, stiffness: 360, damping: 24 },
          },
    whileTap:
      prefersReducedMotion || !onClick
        ? undefined
        : {
            scale: 0.985,
            transition: { duration: 0.1 },
          },
  };

  const content = (
    <>
      {!prefersReducedMotion && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 ease-out bg-gradient-to-r from-transparent via-white/70 to-transparent"
        />
      )}

      <AnimatePresence>
        {pulseActive && !prefersReducedMotion && (
          <motion.span
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 1, 0] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.1, ease: 'easeOut' }}
            className={`pointer-events-none absolute inset-0 rounded-2xl ${TONE_LIVE_RING_CLASSES[tone]}`}
          />
        )}
      </AnimatePresence>

      <div className="relative flex items-start justify-between gap-3">
        <p className="text-[13px] font-semibold text-slate-700 leading-snug">{label}</p>
        <span
          className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-110 group-hover:-rotate-3 ${TONE_ICON_CLASSES[tone]}`}
        >
          <Icon className="h-5 w-5" />
        </span>
      </div>

      <div className="relative mt-4 min-h-[1.75rem] flex items-center">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.p
            key={String(value)}
            initial={prefersReducedMotion ? false : { opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: -8, scale: 0.96 }}
            transition={{ duration: prefersReducedMotion ? 0.01 : 0.2, ease: [0.16, 1, 0.3, 1] }}
            className={`text-2xl sm:text-[1.75rem] font-bold tracking-tight tabular-nums leading-none ${TONE_VALUE_CLASSES[tone]}`}
          >
            {value}
          </motion.p>
        </AnimatePresence>
      </div>

      <div
        className={`relative mt-4 pt-3 border-t flex items-center justify-between gap-2 text-xs ${METRIC_FOOTER_BORDER_CLASSES[tone]}`}
      >
        <span className="text-slate-600 truncate">{hint}</span>
        {onClick && (
          <span
            className={`inline-flex items-center gap-1 font-semibold whitespace-nowrap shrink-0 transition-colors ${TONE_ACTION_CLASSES[tone]}`}
          >
            <span>{actionLabel || 'Open'}</span>
            <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </span>
        )}
      </div>
    </>
  );

  if (onClick) {
    return (
      <motion.button
        type="button"
        onClick={onClick}
        className={`${baseClass}${interactiveClass} w-full`}
        {...motionProps}
      >
        {content}
      </motion.button>
    );
  }

  return (
    <motion.div className={baseClass} {...motionProps}>
      {content}
    </motion.div>
  );
};

interface AdminSurfaceCardProps {
  title?: string;
  subtitle?: string;
  icon?: React.ComponentType<{ className?: string }>;
  tone?: AdminSurfaceTone;
  action?: React.ReactNode;
  children: React.ReactNode;
  noPadding?: boolean;
  className?: string;
  scrollDelay?: number;
  liveHighlight?: boolean;
}

export const AdminSurfaceCard: React.FC<AdminSurfaceCardProps> = ({
  title,
  subtitle,
  icon: Icon,
  tone = 'neutral',
  action,
  children,
  noPadding = false,
  className = '',
  scrollDelay = 0,
  liveHighlight = false,
}) => {
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.section
      initial={prefersReducedMotion ? false : { opacity: 0.92, y: 16, scale: 0.992 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.08 }}
      transition={{
        duration: prefersReducedMotion ? 0.01 : 0.36,
        delay: prefersReducedMotion ? 0 : scrollDelay,
        ease: [0.16, 1, 0.3, 1],
      }}
      whileHover={
        prefersReducedMotion
          ? undefined
          : {
              y: -3,
              transition: { type: 'spring' as const, stiffness: 360, damping: 28 },
            }
      }
      className={`group/surface relative rounded-2xl border shadow-[0_10px_30px_-12px_rgba(9,46,105,0.16),inset_0_1px_0_rgba(255,255,255,0.92)] hover:shadow-[0_22px_46px_-16px_rgba(9,46,105,0.28)] transition-[border-color,box-shadow] duration-200 overflow-hidden min-w-0 ${SURFACE_CARD_CLASSES[tone]} ${
        liveHighlight ? 'ring-2 ring-[#079D8B]/45' : ''
      } ${className}`}
    >
      {title && (
        <div
          className={`flex items-start justify-between gap-4 border-b px-5 py-4 sm:px-6 ${SURFACE_HEADER_CLASSES[tone]}`}
        >
          <div className="flex flex-1 min-w-0 items-start gap-3">
            {Icon && (
              <span
                className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/surface:scale-105 group-hover/surface:-rotate-2 ${SURFACE_ICON_CLASSES[tone]}`}
              >
                <Icon className="h-4 w-4" />
              </span>
            )}
            <div className="min-w-0">
              <h2 className="text-sm sm:text-[15px] font-bold text-[#092E69] leading-snug">{title}</h2>
              {subtitle && <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{subtitle}</p>}
            </div>
          </div>
          {action && <div className="shrink-0 mt-0.5">{action}</div>}
        </div>
      )}
      <div className={noPadding ? '' : 'p-5 sm:p-6'}>{children}</div>
    </motion.section>
  );
};

interface AdminEmptyStateProps {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const AdminEmptyState: React.FC<AdminEmptyStateProps> = ({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
}) => {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div className="py-10 px-4 text-center max-w-md mx-auto space-y-3">
      <motion.div
        whileHover={prefersReducedMotion ? undefined : { y: -2, scale: 1.05 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#EAF1FA] text-[#092E69]"
      >
        <Icon className="h-5 w-5" />
      </motion.div>
      <div className="space-y-1">
        <p className="text-sm font-bold text-[#092E69]">{title}</p>
        <p className="text-xs leading-relaxed text-slate-600">{description}</p>
      </div>
      {actionLabel && onAction && (
        <div className="pt-1">
          <motion.button
            type="button"
            onClick={onAction}
            whileHover={prefersReducedMotion ? undefined : { y: -1.5, scale: 1.01 }}
            whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
            transition={{ duration: 0.15 }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#068475] px-4 py-2 text-xs font-semibold text-white hover:bg-[#05695D] transition-colors cursor-pointer whitespace-nowrap shadow-xs"
          >
            {actionLabel}
          </motion.button>
        </div>
      )}
    </div>
  );
};
