import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  Loader2,
  Phone,
  Radio,
  Send,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { supabase } from '../lib/supabase';
import type { CompanySettings } from '../types/database';
import {
  buildWhatsAppDeepLink,
  formatDisplayPhone,
  resolveCompanyWhatsAppNumber,
} from '../utils/complianceAndWhatsapp';

interface WhatsAppFloatingWidgetProps {
  companySettings: CompanySettings | null;
  onCompanySettingsChange?: (settings: CompanySettings) => void;
  onNavigate?: (path: string) => void;
}

const CARE_TOPICS = [
  'Home Nursing Care',
  'Medical Doctor Consultation',
  'Physiotherapy & Rehabilitation',
  'Dietician & Nutrition',
  'Hospital Care Support',
  'General Enquiry',
] as const;

const WhatsAppGlyph: React.FC<{ className?: string }> = ({ className = 'h-6 w-6' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
    className={className}
  >
    <path d="M12.03 2C6.51 2 2.04 6.46 2.04 11.98c0 1.98.58 3.91 1.67 5.56L2 22l4.61-1.64a9.95 9.95 0 0 0 5.42 1.59h.01c5.52 0 9.99-4.46 9.99-9.98S17.55 2 12.03 2Zm5.82 14.12c-.24.68-1.42 1.3-1.97 1.38-.5.08-1.14.11-1.84-.11-.43-.14-.98-.32-1.69-.63-2.97-1.28-4.91-4.27-5.06-4.47-.15-.2-1.21-1.61-1.21-3.07 0-1.46.77-2.18 1.04-2.48.27-.3.59-.37.79-.37.2 0 .4 0 .57.01.18.01.43-.07.67.51.24.59.84 2.05.91 2.2.07.15.12.33.02.53-.1.2-.15.33-.3.5-.15.18-.31.4-.45.54-.15.15-.3.31-.13.61.17.3.77 1.27 1.66 2.06 1.14 1.02 2.11 1.34 2.41 1.49.3.15.47.12.65-.08.18-.2.74-.86.94-1.16.2-.3.4-.25.67-.15.27.1 1.74.82 2.04.97.3.15.5.22.57.35.07.13.07.74-.17 1.42Z" />
  </svg>
);

export const WhatsAppFloatingWidget: React.FC<WhatsAppFloatingWidgetProps> = ({
  companySettings,
  onCompanySettingsChange,
  onNavigate,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [isOpen, setIsOpen] = useState(false);
  const [liveSettings, setLiveSettings] = useState<CompanySettings | null>(companySettings);
  const [realtimeStatus, setRealtimeStatus] = useState<'connecting' | 'live' | 'standby'>(
    supabase ? 'connecting' : 'standby'
  );
  const [selectedTopic, setSelectedTopic] = useState<string>(CARE_TOPICS[0]);
  const [senderName, setSenderName] = useState('');
  const [senderPhone, setSenderPhone] = useState('');
  const [messageText, setMessageText] = useState(
    'Hello ELIS-McCORNIEL CONSULT LTD, I would like information about Home Nursing Care.'
  );
  const [submitting, setSubmitting] = useState(false);
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    setLiveSettings(companySettings);
  }, [companySettings]);

  // Real-time Supabase listener for company_settings updates (e.g. phone/WhatsApp updates without page refresh)
  useEffect(() => {
    const client = supabase;
    if (!client) {
      setRealtimeStatus('standby');
      return;
    }

    const channel = client
      .channel('public-whatsapp-company-settings')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'company_settings' },
        (payload) => {
          const nextRow = payload.new as CompanySettings | undefined;
          if (nextRow && nextRow.id) {
            setLiveSettings(nextRow);
            onCompanySettingsChange?.(nextRow);
          }
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setRealtimeStatus('live');
        } else if (status === 'CLOSED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setRealtimeStatus('standby');
        }
      });

    return () => {
      void client.removeChannel(channel);
    };
  }, [onCompanySettingsChange]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  const companyName = liveSettings?.company_name || 'ELIS-McCORNIEL CONSULT LTD';
  const rawDisplayPhone = formatDisplayPhone(
    liveSettings?.phone_secondary || liveSettings?.phone_primary
  );
  const resolvedDigits = useMemo(
    () => resolveCompanyWhatsAppNumber(liveSettings),
    [liveSettings]
  );

  const composedWhatsAppText = useMemo(() => {
    const parts = [
      senderName.trim() ? `Name: ${senderName.trim()}` : '',
      senderPhone.trim() ? `Phone: ${senderPhone.trim()}` : '',
      `Topic: ${selectedTopic}`,
      messageText.trim(),
    ].filter(Boolean);
    return parts.join('\n');
  }, [senderName, senderPhone, selectedTopic, messageText]);

  const whatsappUrl = useMemo(
    () => buildWhatsAppDeepLink(resolvedDigits, composedWhatsAppText),
    [resolvedDigits, composedWhatsAppText]
  );

  const handleTopicSelect = (topic: string) => {
    setSelectedTopic(topic);
    setMessageText(`Hello ${companyName}, I would like information about ${topic}.`);
    setSubmittedNotice(null);
    setSubmitError(null);
  };

  const logEnquiryToSupabase = async () => {
    if (!senderName.trim() || !senderPhone.trim() || !messageText.trim()) {
      return { logged: false, skipped: true };
    }

    const res = await fetch('/api/public/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: senderName.trim(),
        phone: senderPhone.trim(),
        subject: `WhatsApp Care Desk: ${selectedTopic}`,
        message: messageText.trim(),
      }),
    });

    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      throw new Error(data.error || 'Unable to log enquiry to the care coordination desk.');
    }
    return { logged: true, skipped: false };
  };

  const handleDirectWhatsAppLaunch = () => {
    setSubmitError(null);
    if (senderName.trim() && senderPhone.trim() && messageText.trim()) {
      void logEnquiryToSupabase()
        .then((r) => {
          if (r.logged) {
            setSubmittedNotice('Your enquiry has also been logged live to our Administration desk.');
          }
        })
        .catch(() => {
          // Do not interrupt direct WhatsApp launch if public logging fails
        });
    }
  };

  const handleFallbackDeskSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmittedNotice(null);

    if (!senderName.trim() || !senderPhone.trim() || !messageText.trim()) {
      setSubmitError('Please enter your name, phone number, and message.');
      return;
    }

    setSubmitting(true);
    try {
      await logEnquiryToSupabase();
      setSubmittedNotice(
        'Message sent to our Administration Care Desk in real time. A coordinator will contact you shortly.'
      );
      setMessageText(`Hello ${companyName}, I would like information about ${selectedTopic}.`);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to send message right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3 pointer-events-none">
      <AnimatePresence>
        {isOpen && (
          <motion.section
            key="whatsapp-chat-drawer"
            role="dialog"
            aria-label="WhatsApp Care Coordination Desk"
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 16, scale: 0.94 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.95 }}
            transition={{ duration: prefersReducedMotion ? 0.01 : 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-auto w-[min(calc(100vw-2.5rem),23rem)] overflow-hidden rounded-2xl border border-[#092E69]/35 bg-white/[0.98] backdrop-blur-xl shadow-[0_24px_54px_-14px_rgba(9,46,105,0.38)]"
          >
            {/* Branded Healthcare + WhatsApp Header */}
            <div className="bg-gradient-to-r from-[#092E69] via-[#0B3C7A] to-[#076E5B] px-4 py-3.5 text-white">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-extrabold tracking-wide text-[#F3DB16] truncate">
                    {companyName}
                  </p>
                  <h3 className="text-sm font-bold leading-snug">WhatsApp Care Desk</h3>
                  <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-100">
                    <Radio
                      aria-hidden="true"
                      className={`h-3 w-3 ${
                        realtimeStatus === 'live' ? 'text-[#25D366]' : 'text-slate-300'
                      }`}
                    />
                    <span>
                      {realtimeStatus === 'live'
                        ? 'Realtime Desk Sync Active'
                        : realtimeStatus === 'connecting'
                        ? 'Connecting Live Desk'
                        : 'Care Desk Ready'}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  aria-label="Close WhatsApp Care Desk"
                  className="rounded-lg p-1.5 text-white/80 hover:bg-white/15 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="p-4 space-y-3.5 max-h-[min(70dvh,30rem)] overflow-y-auto">
              {/* Official WhatsApp Line Status */}
              <div className="rounded-xl border border-[#092E69]/15 bg-[#F2F7FD] px-3.5 py-2.5 text-xs">
                {whatsappUrl && rawDisplayPhone ? (
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Phone className="h-3.5 w-3.5 shrink-0 text-[#075E54]" />
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold text-slate-500">Official Care Line</p>
                        <p className="font-bold text-[#092E69] truncate">{rawDisplayPhone}</p>
                      </div>
                    </div>
                    <span className="text-[11px] font-bold text-[#05695D] shrink-0">Active</span>
                  </div>
                ) : (
                  <p className="text-[11px] leading-relaxed text-slate-600">
                    Official WhatsApp phone number is awaiting configuration in Administration Settings.
                    You can still send a real-time message directly to our care team below.
                  </p>
                )}
              </div>

              {/* Quick Topic Selectors */}
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold text-[#092E69]">Select Care Topic</p>
                <div className="flex flex-wrap gap-1.5">
                  {CARE_TOPICS.map((topic) => {
                    const active = selectedTopic === topic;
                    return (
                      <button
                        key={topic}
                        type="button"
                        onClick={() => handleTopicSelect(topic)}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'border-[#092E69] bg-[#092E69] text-white'
                            : 'border-[#092E69]/20 bg-white text-[#092E69] hover:border-[#092E69]/60 hover:bg-[#F2F7FD]'
                        }`}
                      >
                        {topic}
                      </button>
                    );
                  })}
                </div>
              </div>

              <form onSubmit={handleFallbackDeskSubmit} className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="wa-sender-name" className="sr-only">
                      Your Name
                    </label>
                    <input
                      id="wa-sender-name"
                      type="text"
                      value={senderName}
                      onChange={(e) => setSenderName(e.target.value)}
                      placeholder={whatsappUrl ? 'Your Name (optional)' : 'Your Name *'}
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs text-slate-800 focus:border-[#092E69] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="wa-sender-phone" className="sr-only">
                      Your Phone
                    </label>
                    <input
                      id="wa-sender-phone"
                      type="tel"
                      value={senderPhone}
                      onChange={(e) => setSenderPhone(e.target.value)}
                      placeholder={whatsappUrl ? 'Phone (optional)' : 'Phone Number *'}
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs text-slate-800 focus:border-[#092E69] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="wa-message-input" className="sr-only">
                    WhatsApp Message
                  </label>
                  <textarea
                    id="wa-message-input"
                    rows={3}
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    placeholder="How can our clinical coordination team assist you?"
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs text-slate-800 focus:border-[#092E69] focus:outline-none"
                  />
                </div>

                {submitError && (
                  <p role="alert" className="rounded-lg bg-red-50 px-2.5 py-2 text-[11px] font-medium text-red-700">
                    {submitError}
                  </p>
                )}

                {submittedNotice && (
                  <p className="flex items-start gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-2 text-[11px] font-medium text-emerald-800">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                    <span>{submittedNotice}</span>
                  </p>
                )}

                <div className="space-y-2 pt-0.5">
                  {whatsappUrl ? (
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={handleDirectWhatsAppLaunch}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B7A4B] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#08613B] transition-colors shadow-sm"
                    >
                      <WhatsAppGlyph className="h-4 w-4" />
                      <span>Start WhatsApp Chat</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                  ) : (
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#092E69] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#06214D] disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>Sending...</span>
                        </>
                      ) : (
                        <>
                          <Send className="h-3.5 w-3.5" />
                          <span>Send Live Care Desk Message</span>
                        </>
                      )}
                    </button>
                  )}

                  {onNavigate && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsOpen(false);
                        onNavigate('/request-care');
                      }}
                      className="w-full rounded-lg border border-[#092E69]/20 px-3 py-2 text-[11px] font-semibold text-[#092E69] hover:bg-[#EAF1FA] transition-colors cursor-pointer"
                    >
                      Prefer formal booking? Open Request Care Form
                    </button>
                  )}
                </div>
              </form>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Floating WhatsApp Trigger Button */}
      <motion.button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        whileHover={prefersReducedMotion ? undefined : { scale: 1.07, y: -2 }}
        whileTap={prefersReducedMotion ? undefined : { scale: 0.94 }}
        transition={{ type: 'spring', stiffness: 420, damping: 24 }}
        aria-label={isOpen ? 'Close WhatsApp Care Desk' : 'Open WhatsApp Care Desk'}
        aria-expanded={isOpen}
        className={`pointer-events-auto relative inline-flex h-14 w-14 items-center justify-center rounded-full border-2 shadow-[0_14px_32px_-8px_rgba(9,46,105,0.45)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#092E69] ${
          isOpen
            ? 'border-white bg-[#092E69] text-white'
            : 'border-white bg-[#0B7A4B] text-white hover:bg-[#08613B]'
        }`}
      >
        <AnimatePresence mode="wait" initial={false}>
          {isOpen ? (
            <motion.span
              key="wa-close"
              initial={prefersReducedMotion ? false : { rotate: -45, opacity: 0, scale: 0.8 }}
              animate={{ rotate: 0, opacity: 1, scale: 1 }}
              exit={prefersReducedMotion ? undefined : { rotate: 45, opacity: 0, scale: 0.8 }}
              transition={{ duration: 0.16 }}
            >
              <X className="h-6 w-6" />
            </motion.span>
          ) : (
            <motion.span
              key="wa-open"
              initial={prefersReducedMotion ? false : { scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={prefersReducedMotion ? undefined : { scale: 0.8, opacity: 0 }}
              transition={{ duration: 0.16 }}
            >
              <WhatsAppGlyph className="h-7 w-7" />
            </motion.span>
          )}
        </AnimatePresence>

        {!isOpen && realtimeStatus === 'live' && (
          <span
            aria-hidden="true"
            className="absolute -top-0.5 -right-0.5 flex h-3.5 w-3.5"
          >
            {!prefersReducedMotion && (
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#25D366] opacity-75" />
            )}
            <span className="relative inline-flex h-3.5 w-3.5 rounded-full border-2 border-white bg-[#25D366]" />
          </span>
        )}
      </motion.button>
    </div>
  );
};
