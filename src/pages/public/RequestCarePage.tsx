import React from 'react';
import { ArrowLeft, Clock, ShieldCheck, Stethoscope } from 'lucide-react';
import { OPTIMIZED_IMAGES } from '../../utils/optimizedImages';
import { ServiceRequestForm } from './ServiceRequestForm';

interface RequestCarePageProps {
  onNavigate: (path: string) => void;
  selectedService?: string | null;
}

export const RequestCarePage: React.FC<RequestCarePageProps> = ({
  onNavigate,
  selectedService,
}) => {
  return (
    <section className="relative min-h-[calc(100vh-4.25rem)] overflow-hidden bg-[#092E69] py-10 sm:py-14 px-4 sm:px-6 lg:px-8">
      {/* Full-bleed atmospheric background image */}
      <div className="pointer-events-none absolute inset-0 z-0">
        <picture>
          <source
            type="image/webp"
            srcSet={OPTIMIZED_IMAGES.heroDoctorConsultation.webpSrcSet}
            sizes="100vw"
          />
          <img
            src={OPTIMIZED_IMAGES.heroDoctorConsultation.fallbackSrc}
            alt=""
            aria-hidden="true"
            width={OPTIMIZED_IMAGES.heroDoctorConsultation.width}
            height={OPTIMIZED_IMAGES.heroDoctorConsultation.height}
            decoding="async"
            fetchPriority="high"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover object-center"
          />
        </picture>
        <div className="absolute inset-0 bg-gradient-to-br from-[#092E69]/90 via-[#092E69]/80 to-[#079D8B]/70" />
      </div>

      <div className="relative z-10 mx-auto max-w-6xl">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/');
          }}
          className="mb-6 inline-flex items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-sm hover:bg-white/20 transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Website</span>
        </a>

        <div className="grid gap-8 lg:grid-cols-12 items-start">
          {/* Editorial context column */}
          <div className="lg:col-span-5 text-white space-y-6 lg:sticky lg:top-24">
            <div className="space-y-3">
              <p className="flex flex-wrap items-center gap-2 text-xs font-semibold tracking-wide">
                <span className="inline-block rounded-md bg-white px-2.5 py-1 font-extrabold text-[#092E69] shadow-sm">
                  ELIS-McCORNIEL CONSULT LTD
                </span>
                <span className="text-[#F3DB16]">Care Coordination</span>
              </p>
              <h1 className="text-3xl sm:text-4xl font-bold leading-tight text-white [text-wrap:balance]">
                Request Healthcare Services
              </h1>
              <p className="text-sm sm:text-base leading-relaxed text-slate-100">
                Complete this initial coordination form without creating an account. Management
                reviews your care needs, confirms scheduling and fees, and guides your family portal
                onboarding.
              </p>
            </div>

            <div className="overflow-hidden rounded-xl border border-white/20 bg-white/10 backdrop-blur-md">
              <div className="aspect-[16/9] w-full overflow-hidden">
                <picture>
                  <source
                    type="image/webp"
                    srcSet={OPTIMIZED_IMAGES.heroElderlyFamilyCare.webpSrcSet}
                    sizes="(max-width: 1024px) 100vw, 42vw"
                  />
                  <img
                    src={OPTIMIZED_IMAGES.heroElderlyFamilyCare.fallbackSrc}
                    alt="Care nurse assisting an elderly patient walking along a home veranda"
                    width={OPTIMIZED_IMAGES.heroElderlyFamilyCare.width}
                    height={OPTIMIZED_IMAGES.heroElderlyFamilyCare.height}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover object-center"
                  />
                </picture>
              </div>
              <div className="p-4 space-y-3">
                <p className="text-[11px] font-semibold text-[#F3DB16]">
                  Coordinated Healthcare Delivery
                </p>
                <div className="space-y-2.5 text-xs text-slate-100">
                  <div className="flex items-start gap-2.5">
                    <Stethoscope className="h-4 w-4 text-[#F3DB16] shrink-0 mt-0.5" />
                    <span>
                      Coordinated Nurses, Medical Doctors, Physiotherapists, and Dieticians
                    </span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Clock className="h-4 w-4 text-[#F3DB16] shrink-0 mt-0.5" />
                    <span>
                      Home visits, hospital bedside care, day/night rotations, and 24-hour live-in
                      arrangements
                    </span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <ShieldCheck className="h-4 w-4 text-[#F3DB16] shrink-0 mt-0.5" />
                    <span>
                      Sensitive medical records are protected and collected only after arrangement
                      confirmation
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Form surface */}
          <div className="lg:col-span-7 rounded-2xl border border-white/25 border-t-4 border-t-[#079D8B] bg-white p-6 sm:p-9 shadow-2xl">
            <div className="border-b border-slate-200 pb-5 mb-6">
              <p className="text-xs font-semibold text-[#079D8B]">Initial Booking Details</p>
              <h2 className="mt-1 text-xl sm:text-2xl font-bold text-[#092E69]">
                Care Arrangement Request
              </h2>
              <p className="mt-1.5 text-xs sm:text-sm text-slate-600">
                Complete your booking details below. Home Nursing Care requests also include
                preferred shift, working days, gender, and feeding terms.
              </p>
            </div>
            <ServiceRequestForm
              selectedService={selectedService}
              onShowAllServices={() => onNavigate('/request-care')}
            />
          </div>
        </div>
      </div>
    </section>
  );
};
