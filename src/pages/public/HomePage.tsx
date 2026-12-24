import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  HeartPulse,
  Pause,
  Play,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  Utensils,
  Video,
  X,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import {
  PUBLIC_CACHE_KEYS,
  PUBLIC_CACHE_TTL_MS,
  fetchPublicCached,
  readPublicCache,
} from '../../lib/publicDataCache';
import type { CompanySettings, MediaAsset, ServiceDefinition, ServicePriceRule, StaffProfile } from '../../types/database';
import {
  HOME_HEALTHCARE_FAQS,
  OFFICIAL_INSTAGRAM_HANDLE,
  OFFICIAL_INSTAGRAM_URL,
  OFFICIAL_TIKTOK_HANDLE,
  OFFICIAL_TIKTOK_URL,
} from '../../utils/seo';
import { InstagramMark, TikTokMark } from '../../components/SocialIcons';
import { ServiceRequestForm } from './ServiceRequestForm';
import { resolveGeneralServiceFromSelection } from '../../utils/serviceRequestTerms';
import { OPTIMIZED_IMAGES, type ResponsiveImageAsset } from '../../utils/optimizedImages';

interface HomePageProps {
  companySettings: CompanySettings | null;
  publishedServices?: ServiceDefinition[];
  onNavigate: (path: string) => void;
}

interface HeroSlide {
  id: string;
  kicker: string;
  title: string;
  subtitle: string;
  asset: ResponsiveImageAsset;
  alt: string;
}

const HERO_SLIDES: HeroSlide[] = [
  {
    id: 'nursing',
    kicker: 'Home Nursing Care',
    title: 'Skilled Clinical Nursing in the Comfort of Home',
    subtitle:
      'Licensed nurses supporting post-operative recovery, vital monitoring, wound care, and daily clinical routines under coordinated oversight.',
    asset: OPTIMIZED_IMAGES.heroHomeNursing,
    alt: 'Registered nurse checking blood pressure of an elderly patient at home',
  },
  {
    id: 'doctor',
    kicker: 'Medical Doctor Consultations',
    title: 'Structured Home Physician Visits & Family Consultations',
    subtitle:
      'Attentive medical doctors conducting home evaluations, care plan reviews, and clear communication with patients and family representatives.',
    asset: OPTIMIZED_IMAGES.heroDoctorConsultation,
    alt: 'Medical doctor consulting with family members at a home table',
  },
  {
    id: 'physio',
    kicker: 'Physiotherapy & Rehabilitation',
    title: 'Guided Mobility & Recovery Programmes at Home',
    subtitle:
      'Qualified physiotherapists delivering progressive strength, stroke rehabilitation, and joint mobility sessions tailored to each patient.',
    asset: OPTIMIZED_IMAGES.heroPhysiotherapy,
    alt: 'Physiotherapist assisting an adult patient with arm rehabilitation',
  },
  {
    id: 'dietician',
    kicker: 'Dietician & Clinical Nutrition',
    title: 'Practical Nutrition Guidance Built Around Real Meals',
    subtitle:
      'Clinical dieticians designing sustainable nutrition plans for chronic condition management, recovery, and healthy ageing.',
    asset: OPTIMIZED_IMAGES.heroDieticianNutrition,
    alt: 'Clinical dietician reviewing a nutrition plan with a patient',
  },
  {
    id: 'elderly',
    kicker: 'Family & 24-Hour Elderly Care',
    title: 'Rotational Day, Night & Live-In Care Coordination',
    subtitle:
      'Continuous care arrangements backed by shift scheduling, verified attendance, and authorised updates for families.',
    asset: OPTIMIZED_IMAGES.heroElderlyFamilyCare,
    alt: 'Care nurse walking with an elderly gentleman on a residential veranda',
  },
];

const DEFAULT_SERVICES = [
  {
    slug: 'home-nursing',
    title: '01. Home Nursing Care',
    description:
      'Registered nursing support including clinical observations, medication administration tracking, post-hospitalisation care, and daily nursing reports.',
    modes: 'Visits · Day Shifts · Night Shifts',
    icon: HeartPulse,
  },
  {
    slug: 'doctor-consultations',
    title: '02. Medical Doctor Consultations',
    description:
      'Scheduled home physician assessments, clinical reviews, treatment recommendations, and coordinated follow-up with assigned nursing teams.',
    modes: 'One-Time · Recurring Reviews',
    icon: Stethoscope,
  },
  {
    slug: 'physiotherapy',
    title: '03. Physiotherapy Services',
    description:
      'Targeted mobility, orthopaedic, neurological, and post-surgical rehabilitation sessions documented with structured progress reports.',
    modes: 'Individual Sessions · Rehab Programmes',
    icon: Activity,
  },
  {
    slug: 'dietician-services',
    title: '04. Dietician Services',
    description:
      'Clinical nutritional assessments, practical meal planning, and dietary follow-up tailored to patient health goals.',
    modes: 'Assessment · Ongoing Follow-Up',
    icon: Utensils,
  },
  {
    slug: 'hospital-care',
    title: '05. Hospital Care Support',
    description:
      'Dedicated bedside care support within hospital settings for day-only, night-only, or combined continuous attendance.',
    modes: 'Day-Only · Night-Only · Combined',
    icon: ShieldCheck,
  },
  {
    slug: 'day-night-24h',
    title: '06. Day, Night & 24-Hour Live-In Care',
    description:
      'Rotating multi-professional shift coverage (such as day and night shifts) ensuring uninterrupted care and proper staff rest periods.',
    modes: '12-Hour Shifts · 24-Hour Rotating · Monthly',
    icon: Clock,
  },
];

const WORKFLOW_STEPS = [
  { step: '01', title: 'Request Healthcare Services', detail: 'Families submit an initial request online without needing an account.' },
  { step: '02', title: 'Management Reviews Request', detail: 'Administration evaluates care scope, location, and scheduling requirements.' },
  { step: '03', title: 'Service Arrangement Confirmed', detail: 'Care schedule, terms, and family portal onboarding are confirmed.' },
  { step: '04', title: 'Qualified Professionals Assigned', detail: 'Verified nurses, doctors, physiotherapists, or dieticians are assigned.' },
  { step: '05', title: 'Care Begins at Home or Hospital', detail: 'Assigned professionals confirm attendance and deliver structured care.' },
  { step: '06', title: 'Management Monitors Delivery', detail: 'Supervisors review visit reports, shift handovers, and completion requests.' },
  { step: '07', title: 'Families Receive Authorised Updates', detail: 'Approved care summaries, schedules, and receipts appear in the family portal.' },
];

const MEDIA_CATEGORIES = [
  'All',
  'Staff Introduction',
  'Patient Care',
  'Nursing Services',
  'Doctor Consultation',
  'Physiotherapy',
  'Dietician Services',
  'Company Activities',
  'Other Healthcare Services',
];

export const HomePage: React.FC<HomePageProps> = ({
  companySettings,
  publishedServices = [],
  onNavigate,
}) => {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [activeSlide, setActiveSlide] = useState(0);
  const [loadedSlides, setLoadedSlides] = useState<number[]>([0]);
  const [autoplay, setAutoplay] = useState(true);
  const [publicStaff, setPublicStaff] = useState<StaffProfile[]>(
    () => readPublicCache<StaffProfile[]>(PUBLIC_CACHE_KEYS.publicStaff) || []
  );
  const [mediaAssets, setMediaAssets] = useState<MediaAsset[]>(
    () => readPublicCache<MediaAsset[]>(PUBLIC_CACHE_KEYS.publishedMedia) || []
  );
  const [approvedPrices, setApprovedPrices] = useState<ServicePriceRule[]>(
    () => readPublicCache<ServicePriceRule[]>(PUBLIC_CACHE_KEYS.publicPrices) || []
  );
  const [failedStaffImages, setFailedStaffImages] = useState<Record<string, boolean>>({});
  const [failedMediaThumbs, setFailedMediaThumbs] = useState<Record<string, boolean>>({});
  const [selectedMediaCategory, setSelectedMediaCategory] = useState('All');
  const [activeVideo, setActiveVideo] = useState<MediaAsset | null>(null);
  const secondaryLoadedRef = useRef(false);

  const [contactForm, setContactForm] = useState({
    name: '',
    phone: '',
    email: '',
    subject: '',
    message: '',
  });
  const [contactStatus, setContactStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [sendingContact, setSendingContact] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    setPrefersReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  const ensureSlideLoaded = (idx: number) => {
    setLoadedSlides((prev) => (prev.includes(idx) ? prev : [...prev, idx]));
  };

  // Preload only the next carousel slide after initial paint/idle so non-active slides never compete with LCP
  useEffect(() => {
    const nextIdx = (activeSlide + 1) % HERO_SLIDES.length;
    const timer = window.setTimeout(() => {
      ensureSlideLoaded(nextIdx);
    }, activeSlide === 0 ? 3500 : 1200);
    return () => window.clearTimeout(timer);
  }, [activeSlide]);

  useEffect(() => {
    if (!autoplay || prefersReducedMotion) return;
    const timer = setInterval(() => {
      setActiveSlide((prev) => {
        const next = (prev + 1) % HERO_SLIDES.length;
        ensureSlideLoaded(next);
        return next;
      });
    }, 6500);
    return () => clearInterval(timer);
  }, [autoplay, prefersReducedMotion]);

  // Defer below-the-fold Supabase queries (staff, media, price rules) until near viewport or idle
  useEffect(() => {
    const client = supabase;
    if (!client || secondaryLoadedRef.current) return;

    let cancelled = false;
    let observer: IntersectionObserver | null = null;
    let idleId: number | undefined;
    let timerId: number | undefined;

    const loadSecondaryData = async () => {
      if (secondaryLoadedRef.current || cancelled) return;
      secondaryLoadedRef.current = true;
      observer?.disconnect();

      const [staffData, mediaData, priceData] = await Promise.all([
        fetchPublicCached<StaffProfile[]>(
          PUBLIC_CACHE_KEYS.publicStaff,
          PUBLIC_CACHE_TTL_MS.catalog,
          async () => {
            const { data, error } = await client
              .from('staff_profiles')
              .select('*')
              .eq('is_public', true)
              .eq('activation_status', 'activated')
              .order('full_name');
            if (error) return [];
            return (data as StaffProfile[]) || [];
          }
        ),
        fetchPublicCached<MediaAsset[]>(
          PUBLIC_CACHE_KEYS.publishedMedia,
          PUBLIC_CACHE_TTL_MS.catalog,
          async () => {
            const { data, error } = await client
              .from('media_assets')
              .select('*')
              .eq('is_published', true)
              .order('display_order', { ascending: true });
            if (error) return [];
            return (data as MediaAsset[]) || [];
          }
        ),
        fetchPublicCached<ServicePriceRule[]>(
          PUBLIC_CACHE_KEYS.publicPrices,
          PUBLIC_CACHE_TTL_MS.catalog,
          async () => {
            const { data, error } = await client
              .from('service_price_rules')
              .select('*')
              .eq('is_approved', true)
              .eq('show_publicly', true);
            if (error) return [];
            return (data as ServicePriceRule[]) || [];
          }
        ),
      ]);

      if (cancelled) return;
      setPublicStaff(staffData);
      setMediaAssets(mediaData);
      setApprovedPrices(priceData);
    };

    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            void loadSecondaryData();
          }
        },
        { rootMargin: '400px 0px' }
      );
      ['services', 'professionals', 'media'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) observer?.observe(el);
      });
    }

    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === 'function') {
      idleId = win.requestIdleCallback(() => void loadSecondaryData(), { timeout: 3000 });
    } else {
      timerId = window.setTimeout(() => void loadSecondaryData(), 2200);
    }

    return () => {
      cancelled = true;
      observer?.disconnect();
      if (idleId !== undefined) win.cancelIdleCallback?.(idleId);
      if (timerId !== undefined) window.clearTimeout(timerId);
    };
  }, []);

  const filteredMedia =
    selectedMediaCategory === 'All'
      ? mediaAssets
      : mediaAssets.filter((m) => m.category === selectedMediaCategory);

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactStatus(null);
    setSendingContact(true);
    try {
      const res = await fetch('/api/public/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(contactForm),
      });
      const data = await res.json();
      if (!res.ok) {
        setContactStatus({ type: 'err', text: data.error || 'Could not submit enquiry.' });
      } else {
        setContactStatus({ type: 'ok', text: 'Enquiry sent. Our team will respond shortly.' });
        setContactForm({ name: '', phone: '', email: '', subject: '', message: '' });
      }
    } catch {
      setContactStatus({ type: 'err', text: 'Network error sending enquiry.' });
    } finally {
      setSendingContact(false);
    }
  };

  const slide = HERO_SLIDES[activeSlide];

  return (
    <div id="home">
      {/* HERO CAROUSEL */}
      <section className="relative overflow-hidden bg-[#092E69]">
        <div className="relative min-h-[540px] py-12 sm:py-0 sm:h-[600px] lg:h-[640px] w-full">
          {HERO_SLIDES.map((s, idx) => {
            const shouldMountImage = idx === activeSlide || loadedSlides.includes(idx);
            return (
              <div
                key={s.id}
                className={`absolute inset-0 transition-opacity duration-700 ${
                  idx === activeSlide ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
                }`}
              >
                {shouldMountImage && (
                  <picture>
                    <source type="image/webp" srcSet={s.asset.webpSrcSet} sizes="100vw" />
                    <img
                      src={s.asset.fallbackSrc}
                      alt={s.alt}
                      width={s.asset.width}
                      height={s.asset.height}
                      loading={idx === 0 ? 'eager' : 'lazy'}
                      decoding="async"
                      fetchPriority={idx === 0 ? 'high' : 'low'}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover object-center"
                    />
                  </picture>
                )}
                <div className="absolute inset-0 bg-gradient-to-r from-[#092E69]/95 via-[#092E69]/86 to-[#092E69]/68 sm:via-[#092E69]/75 sm:to-[#092E69]/32" />
              </div>
            );
          })}

          <div className="relative z-20 mx-auto flex h-full max-w-7xl flex-col justify-center px-4 sm:px-6 lg:px-8">
            <div key={slide.id} className="max-w-2xl space-y-5">
              <p className="text-xs font-semibold tracking-wide text-[#F3DB16]">
                {slide.kicker}
              </p>
              <h1 className="text-3xl sm:text-5xl font-bold leading-tight text-white [text-wrap:balance]">
                {slide.title}
              </h1>
              <p className="text-base sm:text-lg leading-relaxed text-slate-100">
                {slide.subtitle}
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <a
                  href="/request-care"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/request-care');
                  }}
                  className="group relative inline-flex items-center gap-2 overflow-hidden rounded-lg bg-[#057D6E] px-6 py-3.5 text-sm font-semibold text-white shadow-[0_6px_18px_-4px_rgba(5,125,110,0.45)] transition-[transform,background-color,box-shadow] duration-200 ease-out hover:bg-[#04685B] hover:-translate-y-0.5 hover:scale-[1.02] hover:shadow-[0_14px_30px_-6px_rgba(5,125,110,0.6)] active:scale-[0.98] motion-reduce:transition-none motion-reduce:transform-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3DB16] cursor-pointer"
                >
                  {!prefersReducedMotion && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-full"
                    />
                  )}
                  <span className="relative z-10">Request Healthcare Services</span>
                  <ArrowRight className="relative z-10 h-4 w-4 transition-transform duration-300 ease-out group-hover:translate-x-1" />
                </a>
                <a
                  href="/careers"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/careers');
                  }}
                  className="group inline-flex items-center gap-2 rounded-lg border border-white/35 bg-white/10 px-5 py-3.5 text-sm font-semibold text-white backdrop-blur-sm transition-[transform,background-color,border-color,box-shadow] duration-200 ease-out hover:border-white/70 hover:bg-white/22 hover:-translate-y-0.5 hover:scale-[1.02] hover:shadow-[0_12px_26px_-8px_rgba(9,46,105,0.55)] active:scale-[0.98] motion-reduce:transition-none motion-reduce:transform-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3DB16] cursor-pointer"
                >
                  <span>Nurse &amp; Clinician Recruitment</span>
                  <ArrowRight className="h-4 w-4 opacity-80 transition-all duration-300 ease-out group-hover:translate-x-1 group-hover:opacity-100" />
                </a>
              </div>
            </div>

            {/* Carousel Controls */}
            <div className="mt-10 flex items-center justify-between gap-4">
              <div className="flex items-center gap-1">
                {HERO_SLIDES.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      ensureSlideLoaded(idx);
                      setActiveSlide(idx);
                    }}
                    aria-label={`View slide ${idx + 1}: ${s.kicker}`}
                    aria-current={idx === activeSlide ? 'true' : undefined}
                    className="inline-flex min-h-[32px] min-w-[32px] items-center justify-center rounded-full transition-transform duration-150 hover:scale-110 active:scale-95 motion-reduce:transition-none motion-reduce:transform-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3DB16] cursor-pointer"
                  >
                    <span
                      aria-hidden="true"
                      className={`h-2.5 rounded-full transition-[width,background-color] duration-300 ease-out ${
                        idx === activeSlide ? 'w-8 bg-[#F3DB16]' : 'w-2.5 bg-white/55 hover:bg-white/90'
                      }`}
                    />
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAutoplay((a) => !a)}
                  aria-label={autoplay ? 'Pause hero slideshow' : 'Play hero slideshow'}
                  className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-white/30 bg-white/10 p-2 text-white backdrop-blur-sm transition-[transform,background-color,border-color,box-shadow] duration-200 ease-out hover:border-white/70 hover:bg-white/22 hover:-translate-y-0.5 hover:scale-105 hover:shadow-md active:scale-95 motion-reduce:transition-none motion-reduce:transform-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3DB16] cursor-pointer"
                >
                  {autoplay ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const prevIdx = (activeSlide - 1 + HERO_SLIDES.length) % HERO_SLIDES.length;
                    ensureSlideLoaded(prevIdx);
                    setActiveSlide(prevIdx);
                  }}
                  aria-label="Previous slide"
                  className="group inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-white/30 bg-white/10 p-2 text-white backdrop-blur-sm transition-[transform,background-color,border-color,box-shadow] duration-200 ease-out hover:border-white/70 hover:bg-white/22 hover:-translate-y-0.5 hover:scale-105 hover:shadow-md active:scale-95 motion-reduce:transition-none motion-reduce:transform-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3DB16] cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4 transition-transform duration-200 ease-out group-hover:-translate-x-0.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const nextIdx = (activeSlide + 1) % HERO_SLIDES.length;
                    ensureSlideLoaded(nextIdx);
                    setActiveSlide(nextIdx);
                  }}
                  aria-label="Next slide"
                  className="group inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-white/30 bg-white/10 p-2 text-white backdrop-blur-sm transition-[transform,background-color,border-color,box-shadow] duration-200 ease-out hover:border-white/70 hover:bg-white/22 hover:-translate-y-0.5 hover:scale-105 hover:shadow-md active:scale-95 motion-reduce:transition-none motion-reduce:transform-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3DB16] cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4 transition-transform duration-200 ease-out group-hover:translate-x-0.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CORE DISCIPLINES STRIP */}
      <section className="border-b border-slate-200 bg-[#F3F7FA]">
        <div className="mx-auto grid max-w-7xl grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 px-4 sm:px-6 lg:px-8">
          {[
            { title: 'Nurses', desc: 'Home visits, day & night shifts, hospital bedside support' },
            { title: 'Medical Doctors', desc: 'Home consultations, assessments & care supervision' },
            { title: 'Physiotherapists', desc: 'Mobility recovery & guided rehabilitation' },
            { title: 'Dieticians', desc: 'Clinical nutrition planning & progress reviews' },
          ].map((item) => (
            <div key={item.title} className="p-5 sm:p-6">
              <h2 className="text-sm font-bold text-[#092E69]">{item.title}</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ABOUT US */}
      <section id="about" className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl grid gap-12 lg:grid-cols-12 items-start">
          <div className="lg:col-span-5 space-y-4">
            <p className="text-xs font-semibold text-[#057D6E]">About Us</p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#092E69]">
              Structured Home Healthcare & Clinical Consultancy
            </h2>
            <p className="text-sm sm:text-base leading-relaxed text-slate-600">
              {companySettings?.about_overview ? (
                companySettings.about_overview
              ) : (
                <>
                  <strong className="font-extrabold text-[#092E69]">ELIS-McCORNIEL CONSULT LTD</strong>{' '}
                  delivers coordinated home healthcare services across nursing, medical doctor
                  consultations, physiotherapy, and clinical dietetics, alongside medical
                  consultancy, healthcare recruitment, pharmacy operations, and medical supplies.
                </>
              )}
            </p>
            <div className="pt-2 text-xs text-slate-600 space-y-1">
              <p>
                Company Manager:{' '}
                <strong className="text-[#092E69]">
                  {companySettings?.manager_name || 'Francis Elikem Kosi Mawusi'}
                </strong>
              </p>
              {companySettings?.registration_number && (
                <p>Registration Ref: {companySettings.registration_number}</p>
              )}
              {companySettings?.license_number && <p>Licence Ref: {companySettings.license_number}</p>}
            </div>
          </div>

          <div className="lg:col-span-7 grid gap-6 sm:grid-cols-2">
            {[
              {
                title: 'Our Vision',
                body:
                  companySettings?.vision ||
                  'To provide dependable, dignified home and hospital-support healthcare coordinated with clinical accountability and transparent family communication.',
              },
              {
                title: 'Our Mission',
                body:
                  companySettings?.mission ||
                  'To connect patients and families with verified nurses, medical doctors, physiotherapists, and dieticians under supervised scheduling and reporting.',
              },
              {
                title: 'Healthcare Approach',
                body:
                  companySettings?.healthcare_approach ||
                  'Every care arrangement follows clear assessment, multi-disciplinary staff assignment, shift handover continuity, and supervisor review before completion.',
              },
              {
                title: 'Professional Standards',
                body:
                  companySettings?.professional_standards ||
                  'Practitioner qualifications and licences are verified prior to activation. Patient clinical records remain strictly protected under role-based access controls.',
              },
            ].map((block) => (
              <div
                key={block.title}
                className="rounded-xl border border-slate-200 bg-white p-6"
              >
                <h3 className="text-base font-bold text-[#092E69]">{block.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{block.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* OUR SERVICES */}
      <section id="services" className="bg-[#F3F7FA] py-16 sm:py-20 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold text-[#057D6E]">Our Services</p>
              <h2 className="mt-2 text-2xl sm:text-3xl font-bold text-[#092E69]">
                Coordinated Care Programmes & Clinical Disciplines
              </h2>
            </div>
            <a
              href="/request-care"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/request-care');
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-[#092E69] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#06214D] transition-colors self-start sm:self-auto cursor-pointer"
            >
              Request Care Arrangement
            </a>
          </div>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {(publishedServices.length > 0
              ? publishedServices.map((srv, idx) => ({
                  slug: srv.slug,
                  title: `${String(idx + 1).padStart(2, '0')}. ${srv.title}`,
                  description: srv.short_description || srv.full_description || '',
                  modes: (srv.care_delivery_modes || []).join(' · ') || 'Tailored Care Arrangement',
                  icon: Stethoscope,
                  id: srv.id,
                }))
              : DEFAULT_SERVICES.map((s) => ({ ...s, id: undefined }))
            ).map((srv) => {
              const Icon = srv.icon;
              const priceRule = srv.id
                ? approvedPrices.find((p) => p.service_id === srv.id && p.amount != null)
                : undefined;

              return (
                <article
                  key={srv.slug}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 hover:border-[#079D8B]/50 transition-colors"
                >
                  <div>
                    <div className="flex items-center justify-between gap-3 mb-4">
                      <Icon className="h-5 w-5 text-[#057D6E]" />
                      <span className="text-xs text-slate-600">{srv.modes}</span>
                    </div>
                    <h3 className="text-base font-bold text-[#092E69]">{srv.title}</h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{srv.description}</p>
                  </div>

                  <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                    {priceRule ? (
                      <span className="text-xs font-semibold text-[#092E69] tabular-nums">
                        {priceRule.currency} {Number(priceRule.amount).toFixed(2)} /{' '}
                        {priceRule.billing_unit.replace('_', ' ')}
                      </span>
                    ) : (
                      <span className="text-xs text-slate-600">Confirmed upon assessment</span>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        const targetService =
                          resolveGeneralServiceFromSelection(srv.title) ||
                          resolveGeneralServiceFromSelection(srv.slug) ||
                          srv.title;
                        onNavigate(`/request-care?service=${encodeURIComponent(targetService)}`);
                      }}
                      className="inline-flex min-h-[36px] items-center rounded-md px-2.5 py-1.5 -mr-2.5 text-xs font-semibold text-[#057D6E] hover:bg-[#EAF7F4] hover:text-[#04685B] cursor-pointer transition-colors"
                    >
                      Request →
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how-it-works" className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-semibold text-[#057D6E]">How It Works</p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold text-[#092E69]">
              Seven-Stage Managed Healthcare Delivery
            </h2>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_STEPS.map((item) => (
              <div
                key={item.step}
                className="rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-[#057D6E]/40"
              >
                <p className="text-xs font-bold text-[#057D6E] tabular-nums">Step {item.step}</p>
                <h3 className="mt-2 text-sm font-bold text-[#092E69]">{item.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">{item.detail}</p>
              </div>
            ))}

            <div className="rounded-xl bg-[#092E69] p-5 text-white flex flex-col justify-between">
              <div>
                <p className="text-xs font-semibold text-[#F3DB16]">Ready to Begin?</p>
                <h3 className="mt-2 text-base font-bold">Arrange Care for a Loved One</h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-200">
                  Submit an initial care request and receive a tracking reference immediately.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('/request-care')}
                className="mt-4 w-full min-h-[42px] rounded-lg bg-[#057D6E] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#04685B] transition-colors cursor-pointer"
              >
                Request Services
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* OUR PROFESSIONALS (PUBLISHED ONLY) */}
      <section id="professionals" className="bg-[#F3F7FA] py-16 sm:py-20 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold text-[#057D6E]">Our Professionals</p>
              <h2 className="mt-2 text-2xl sm:text-3xl font-bold text-[#092E69]">
                Authorised Healthcare Practitioners
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Only practitioners who have verified qualifications and authorised public profile
                visibility are displayed here.
              </p>
            </div>
            <a
              href="/careers"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/careers');
              }}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#092E69] hover:bg-slate-50 self-start sm:self-auto cursor-pointer"
            >
              Join Our Clinical Team
            </a>
          </div>

          {publicStaff.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
              <UserCheck className="mx-auto h-8 w-8 text-[#057D6E]" />
              <h3 className="mt-3 text-base font-bold text-[#092E69]">
                Published Practitioner Directory Pending
              </h3>
              <p className="mx-auto mt-2 max-w-lg text-sm text-slate-600">
                Practitioner profiles appear here once administration verifies credentials and enables
                public visibility for individual professionals.
              </p>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {publicStaff.map((staff) => (
                <article
                  key={staff.id}
                  className="rounded-xl border border-slate-200 bg-white overflow-hidden"
                >
                  <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                    {staff.photo_url?.trim() && !failedStaffImages[staff.id] ? (
                      <img
                        src={staff.photo_url.trim()}
                        alt={staff.profession ? `${staff.full_name} — ${staff.profession}` : staff.full_name}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedStaffImages((prev) =>
                            prev[staff.id] ? prev : { ...prev, [staff.id]: true }
                          )
                        }
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-[#092E69]/5 text-[#092E69]">
                        <UserCheck className="h-10 w-10 text-[#057D6E]" />
                      </div>
                    )}
                  </div>
                  <div className="p-5 space-y-2">
                    <p className="text-xs font-semibold text-[#057D6E] capitalize">
                      {staff.profession} · {staff.verification_status === 'verified' ? 'Verified' : 'Active'}
                    </p>
                    <h3 className="text-base font-bold text-[#092E69]">{staff.full_name}</h3>
                    <p className="text-xs font-medium text-slate-600">{staff.qualifications}</p>
                    {staff.bio_public && (
                      <p className="text-sm text-slate-600 leading-relaxed pt-1">{staff.bio_public}</p>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* PUBLIC MEDIA GALLERY */}
      <section id="media" className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-2xl mb-6">
            <p className="text-xs font-semibold text-[#057D6E]">Media Gallery</p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold text-[#092E69]">
              Staff Introductions & Care Demonstrations
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Published videos managed through our clinical administration portal. Identifiable patient
              media requires documented consent prior to publication.
            </p>
          </div>

          {/* Interactive Category Filter */}
          <div className="mb-8 flex flex-wrap gap-1.5 rounded-xl bg-[#F3F7FA] p-1.5">
            {MEDIA_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedMediaCategory(cat)}
                className={`inline-flex min-h-[36px] items-center rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedMediaCategory === cat
                    ? 'bg-[#092E69] text-white'
                    : 'text-slate-600 hover:text-[#092E69] hover:bg-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {filteredMedia.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-[#F3F7FA] p-8 text-center">
              <Video className="mx-auto h-8 w-8 text-[#057D6E]" />
              <h3 className="mt-3 text-base font-bold text-[#092E69]">
                No Published Videos in This Category Yet
              </h3>
              <p className="mx-auto mt-2 max-w-lg text-sm text-slate-600">
                Administrators can upload and publish staff introductions and service videos from
                Media Management.
              </p>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filteredMedia.map((item) => (
                <article
                  key={item.id}
                  className="rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col"
                >
                  <button
                    type="button"
                    onClick={() => setActiveVideo(item)}
                    className="relative aspect-video bg-slate-900 overflow-hidden group cursor-pointer text-left"
                  >
                    {item.thumbnail_url?.trim() && !failedMediaThumbs[item.id] ? (
                      <img
                        src={item.thumbnail_url.trim()}
                        alt={item.title}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedMediaThumbs((prev) =>
                            prev[item.id] ? prev : { ...prev, [item.id]: true }
                          )
                        }
                        className="h-full w-full object-cover opacity-90 group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-[#092E69]">
                        <Video className="h-10 w-10 text-white/70" />
                      </div>
                    )}
                    <div className="absolute inset-0 flex items-center justify-center bg-black/25 group-hover:bg-black/40 transition-colors">
                      <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#079D8B] text-white shadow-lg">
                        <Play className="h-5 w-5 ml-0.5" />
                      </span>
                    </div>
                  </button>
                  <div className="p-5 space-y-2 flex-1">
                    <p className="text-xs text-slate-600">{item.category}</p>
                    <h3 className="text-base font-bold text-[#092E69]">{item.title}</h3>
                    {item.staff_name_display && (
                      <p className="text-xs font-semibold text-[#057D6E]">
                        {item.staff_name_display}
                        {item.staff_title_display ? ` — ${item.staff_title_display}` : ''}
                      </p>
                    )}
                    {item.description && (
                      <p className="text-sm text-slate-600 leading-relaxed">{item.description}</p>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* FREQUENTLY ASKED QUESTIONS (SYNCED WITH FAQPAGE JSON-LD) */}
      <section
        id="faq"
        className="border-t border-slate-200 bg-gradient-to-b from-white via-[#F8FBFD] to-white py-16 sm:py-20 px-4 sm:px-6 lg:px-8"
      >
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between mb-10">
            <div className="max-w-2xl">
              <p className="inline-flex items-center gap-2 text-xs font-semibold tracking-wide text-[#057D6E]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#079D8B]" aria-hidden="true" />
                Care &amp; Recruitment Guide
              </p>
              <h2 className="mt-2 text-2xl sm:text-3xl font-bold text-[#092E69]">
                Frequently Asked Questions
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Clear answers for families arranging home care and healthcare professionals applying to join our team.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <a
                href="/request-care"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/request-care');
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#092E69] shadow-xs hover:border-[#079D8B]/60 hover:bg-[#F2FBF9] transition-colors cursor-pointer"
              >
                <span>Request Care</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#057D6E]" />
              </a>
              <a
                href="/careers"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/careers');
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#092E69] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#06214D] transition-colors cursor-pointer"
              >
                <span>Careers Portal</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#F3DB16]" />
              </a>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
            {HOME_HEALTHCARE_FAQS.map((faq, index) => {
              const num = String(index + 1).padStart(2, '0');
              return (
                <details
                  key={faq.question}
                  className="group rounded-2xl border border-slate-200/90 border-t-[3px] border-t-slate-200/90 bg-white shadow-[0_2px_10px_-4px_rgba(9,46,105,0.06)] transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-[#079D8B]/45 hover:border-t-[#079D8B]/70 hover:shadow-[0_14px_30px_-14px_rgba(9,46,105,0.16)] open:border-[#079D8B]/50 open:border-t-[#079D8B] open:shadow-[0_18px_36px_-16px_rgba(9,46,105,0.18)]"
                >
                  <summary className="flex cursor-pointer list-none items-start justify-between gap-4 p-5 sm:p-6 text-left [&::-webkit-details-marker]:hidden">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EAF1FA] text-xs font-extrabold tabular-nums text-[#092E69] transition-colors duration-200 group-hover:bg-[#079D8B]/15 group-hover:text-[#057D6E] group-open:bg-[#079D8B] group-open:text-white">
                        {num}
                      </span>
                      <span className="pt-1 text-sm sm:text-[15px] font-bold leading-snug text-[#092E69] group-open:text-[#06214D]">
                        {faq.question}
                      </span>
                    </div>
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-[#F3F7FA] text-[#057D6E] transition-all duration-300 group-hover:border-[#079D8B]/45 group-hover:bg-[#F2FBF9] group-open:rotate-180 group-open:border-[#079D8B] group-open:bg-[#079D8B] group-open:text-white">
                      <ChevronDown className="h-4 w-4" />
                    </span>
                  </summary>
                  <div className="border-t border-slate-100 px-5 pb-5 pt-4 sm:px-6 sm:pb-6">
                    <p className="border-l-2 border-[#079D8B]/50 pl-4 text-sm leading-relaxed text-slate-600">
                      {faq.answer}
                    </p>
                  </div>
                </details>
              );
            })}
          </div>
        </div>
      </section>

      {/* REQUEST HEALTHCARE SERVICES + CONTACT */}
      <section id="contact" className="bg-[#F3F7FA] py-16 sm:py-20 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
            <p className="text-xs font-semibold text-[#057D6E]">Initial Care Booking</p>
            <h2 className="mt-1.5 text-2xl font-bold text-[#092E69]">Request Healthcare Services</h2>
            <p className="mt-1.5 mb-6 text-sm text-slate-600">
              Submit your initial healthcare arrangement request without creating an account.
            </p>
            <ServiceRequestForm />
          </div>

          <div className="lg:col-span-5 space-y-6">
            <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
              <p className="text-xs font-semibold text-[#057D6E]">Contact Us</p>
              <h2 className="mt-1.5 text-xl font-bold text-[#092E69]">Send a General Enquiry</h2>

              <form onSubmit={handleContactSubmit} className="mt-5 space-y-4">
                {contactStatus && (
                  <div
                    role="alert"
                    className={`rounded-lg p-3 text-xs font-medium flex items-center gap-2 ${
                      contactStatus.type === 'ok'
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'bg-red-50 text-red-800 border border-red-200'
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>{contactStatus.text}</span>
                  </div>
                )}

                <div>
                  <label htmlFor="c-name" className="block text-xs font-semibold text-[#092E69] mb-1">
                    Name *
                  </label>
                  <input
                    id="c-name"
                    type="text"
                    required
                    value={contactForm.name}
                    onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#079D8B] focus:outline-none"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="c-phone" className="block text-xs font-semibold text-[#092E69] mb-1">
                      Phone *
                    </label>
                    <input
                      id="c-phone"
                      type="tel"
                      required
                      value={contactForm.phone}
                      onChange={(e) => setContactForm({ ...contactForm, phone: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#079D8B] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="c-email" className="block text-xs font-semibold text-[#092E69] mb-1">
                      Email
                    </label>
                    <input
                      id="c-email"
                      type="email"
                      value={contactForm.email}
                      onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#079D8B] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="c-subject" className="block text-xs font-semibold text-[#092E69] mb-1">
                    Subject *
                  </label>
                  <input
                    id="c-subject"
                    type="text"
                    required
                    value={contactForm.subject}
                    onChange={(e) => setContactForm({ ...contactForm, subject: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#079D8B] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="c-message" className="block text-xs font-semibold text-[#092E69] mb-1">
                    Message *
                  </label>
                  <textarea
                    id="c-message"
                    rows={3}
                    required
                    value={contactForm.message}
                    onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#079D8B] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={sendingContact}
                  className="w-full rounded-lg bg-[#092E69] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#06214D] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {sendingContact ? 'Sending...' : 'Send Enquiry'}
                </button>
              </form>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-7">
              <p className="text-xs font-semibold text-[#057D6E]">Official Social Profiles</p>
              <h3 className="mt-1 text-lg font-bold text-[#092E69]">Connect on Social Media</h3>
              <p className="mt-1.5 text-sm text-slate-600">
                Follow Elis McCorniel Consult Ltd for official updates and announcements.
              </p>
              <div className="mt-4 space-y-2.5">
                <a
                  href={OFFICIAL_INSTAGRAM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Follow Elis McCorniel Consult Ltd on Instagram (${OFFICIAL_INSTAGRAM_HANDLE})`}
                  className="inline-flex w-full items-center justify-between gap-3 rounded-lg border border-slate-200 bg-[#F3F7FA] px-4 py-3 text-sm font-semibold text-[#092E69] hover:border-[#057D6E] hover:bg-[#EAF7F4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#057D6E] transition-colors"
                >
                  <span className="inline-flex items-center gap-2.5 min-w-0">
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#092E69] text-[#F3DB16]">
                      <InstagramMark className="h-4 w-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[11px] font-medium text-slate-600 leading-tight">
                        Instagram
                      </span>
                      <span className="block truncate leading-tight">
                        {OFFICIAL_INSTAGRAM_HANDLE}
                      </span>
                    </span>
                  </span>
                  <ExternalLink className="h-4 w-4 shrink-0 text-[#057D6E]" aria-hidden="true" />
                </a>
                <a
                  href={OFFICIAL_TIKTOK_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Follow Elis McCorniel Consult Ltd on TikTok (${OFFICIAL_TIKTOK_HANDLE})`}
                  className="inline-flex w-full items-center justify-between gap-3 rounded-lg border border-slate-200 bg-[#F3F7FA] px-4 py-3 text-sm font-semibold text-[#092E69] hover:border-[#057D6E] hover:bg-[#EAF7F4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#057D6E] transition-colors"
                >
                  <span className="inline-flex items-center gap-2.5 min-w-0">
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#092E69] text-[#F3DB16]">
                      <TikTokMark className="h-4 w-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[11px] font-medium text-slate-600 leading-tight">
                        TikTok
                      </span>
                      <span className="block truncate leading-tight">
                        {OFFICIAL_TIKTOK_HANDLE}
                      </span>
                    </span>
                  </span>
                  <ExternalLink className="h-4 w-4 shrink-0 text-[#057D6E]" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Video Player Modal */}
      {activeVideo && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="video-modal-title"
        >
          <div className="w-full max-w-3xl rounded-xl bg-white overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-3.5">
              <div>
                <h3 id="video-modal-title" className="text-sm font-bold text-[#092E69]">
                  {activeVideo.title}
                </h3>
                <p className="text-xs text-slate-600">{activeVideo.category}</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveVideo(null)}
                aria-label="Close video player"
                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="bg-black aspect-video">
              {activeVideo.video_url ? (
                <video
                  src={activeVideo.video_url}
                  poster={activeVideo.thumbnail_url || undefined}
                  controls
                  preload="metadata"
                  className="h-full w-full"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-slate-300">
                  Video playback URL unavailable.
                </div>
              )}
            </div>
            {activeVideo.description && (
              <div className="p-5 text-sm text-slate-600">{activeVideo.description}</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
