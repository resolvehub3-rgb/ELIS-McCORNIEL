import React from 'react';
import { Check, CheckCircle2, ClipboardCheck, UtensilsCrossed } from 'lucide-react';
import {
  HOSPITAL_CARE_SHIFT_OPTIONS,
  LIVE_IN_FEEDING_OPTIONS,
  LIVE_OUT_FEEDING_OPTIONS,
  PREFERRED_GENDER_OPTIONS,
  SHIFT_REQUIRED_OPTIONS,
  WORKING_DAYS_OPTIONS,
  formatTermsInlineSummary,
  getFeedingOptionMeta,
  getMissingTermsSections,
  type FeedingArrangementOption,
  type HospitalCareShiftOption,
  type PreferredGenderOption,
  type ServiceRequestTermsSelection,
  type ShiftRequiredOption,
  type WorkingDaysOption,
} from '../utils/serviceRequestTerms';

interface ServiceRequestTermsSectionProps {
  value: ServiceRequestTermsSelection;
  onChange: (next: ServiceRequestTermsSelection) => void;
}

const TickBox: React.FC<{ checked: boolean; rounded?: boolean }> = ({
  checked,
  rounded = false,
}) => (
  <span
    aria-hidden="true"
    className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center border transition-all duration-150 ${
      rounded ? 'rounded-full' : 'rounded-[4px]'
    } ${
      checked
        ? 'border-[#057D6E] bg-[#057D6E] text-white shadow-sm'
        : 'border-slate-300 bg-white text-transparent'
    }`}
  >
    <Check className="h-3 w-3 stroke-[3]" />
  </span>
);

export const ServiceRequestTermsSection: React.FC<ServiceRequestTermsSectionProps> = ({
  value,
  onChange,
}) => {
  const missingSections = getMissingTermsSections(value);
  const completedCount = 4 - missingSections.length;
  const inlineSummary = formatTermsInlineSummary(value);

  const handleShiftSelect = (shift: ShiftRequiredOption) => {
    const currentFeedingMeta = getFeedingOptionMeta(value.feeding_arrangement);
    const shouldClearFeeding = currentFeedingMeta && currentFeedingMeta.group !== shift;
    onChange({
      ...value,
      shift_required: shift,
      feeding_arrangement: shouldClearFeeding ? '' : value.feeding_arrangement,
    });
  };

  const handleWorkingDaysSelect = (workingDays: WorkingDaysOption) => {
    onChange({
      ...value,
      working_days: workingDays,
      hospital_care_shift: workingDays === 'hospital_care' ? value.hospital_care_shift : '',
    });
  };

  const handleHospitalShiftSelect = (hospitalShift: HospitalCareShiftOption) => {
    onChange({
      ...value,
      working_days: 'hospital_care',
      hospital_care_shift: hospitalShift,
    });
  };

  const handleGenderSelect = (gender: PreferredGenderOption) => {
    onChange({
      ...value,
      preferred_gender: gender,
    });
  };

  const handleFeedingSelect = (
    group: ShiftRequiredOption,
    feeding: FeedingArrangementOption
  ) => {
    onChange({
      ...value,
      shift_required: group,
      feeding_arrangement: feeding,
    });
  };

  const isLiveInActive = value.shift_required === 'live_in_24h';
  const isLiveOutActive = value.shift_required === 'live_out_12h';

  return (
    <section
      aria-labelledby="terms-and-conditions-heading"
      className="overflow-hidden rounded-xl border border-[#092E69]/15 bg-white shadow-sm"
    >
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-[#092E69] px-4 py-3.5 sm:px-5">
        <div className="flex items-center gap-2.5 text-white">
          <ClipboardCheck className="h-4.5 w-4.5 text-[#F3DB16] shrink-0" />
          <div>
            <h3
              id="terms-and-conditions-heading"
              className="text-sm font-bold tracking-wide uppercase"
            >
              Terms &amp; Conditions
            </h3>
            <p className="text-[11px] text-slate-200">Please tick the preferred option.</p>
          </div>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-semibold tabular-nums transition-colors ${
            completedCount === 4
              ? 'bg-[#057D6E] text-white'
              : 'bg-white/15 text-slate-100'
          }`}
        >
          {completedCount === 4 && <CheckCircle2 className="h-3.5 w-3.5" />}
          {completedCount} / 4 completed
        </span>
      </div>

      <div className="space-y-5 p-4 sm:p-5">
        {/* A. SHIFT REQUIRED */}
        <fieldset className="space-y-2.5">
          <legend className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-[#092E69]">
            <span>A. Shift Required *</span>
          </legend>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {SHIFT_REQUIRED_OPTIONS.map((opt) => {
              const checked = value.shift_required === opt.value;
              return (
                <label
                  key={opt.value}
                  className={`group flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-lg border p-3 text-xs transition-all duration-150 focus-within:ring-2 focus-within:ring-[#057D6E]/40 focus-within:border-[#057D6E] ${
                    checked
                      ? 'border-[#057D6E] bg-[#057D6E]/5 text-[#092E69] ring-1 ring-[#057D6E]/30'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-[#057D6E]/50 hover:bg-[#F3F7FA]'
                  }`}
                >
                  <input
                    type="radio"
                    name="terms_shift_required"
                    value={opt.value}
                    checked={checked}
                    onChange={() => handleShiftSelect(opt.value)}
                    className="sr-only"
                  />
                  <TickBox checked={checked} />
                  <span className="leading-snug">
                    <span className="font-bold text-[#092E69] mr-1">{opt.prefix}</span>{' '}
                    <span className={checked ? 'font-semibold text-[#092E69]' : ''}>
                      {opt.label}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        {/* B. WORKING DAYS */}
        <fieldset className="space-y-2.5 border-t border-slate-100 pt-4">
          <legend className="text-xs font-extrabold uppercase tracking-wide text-[#092E69]">
            B. Working Days *
          </legend>
          <div className="space-y-2">
            {WORKING_DAYS_OPTIONS.map((opt) => {
              const checked = value.working_days === opt.value;
              const isHospital = opt.value === 'hospital_care';
              return (
                <div
                  key={opt.value}
                  className={`rounded-lg border transition-all duration-150 ${
                    checked
                      ? 'border-[#079D8B] bg-[#079D8B]/5 ring-1 ring-[#079D8B]/30'
                      : 'border-slate-200 bg-white hover:border-[#079D8B]/50 hover:bg-[#F3F7FA]'
                  }`}
                >
                  <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 p-3 text-xs rounded-lg focus-within:ring-2 focus-within:ring-[#057D6E]/40">
                    <input
                      type="radio"
                      name="terms_working_days"
                      value={opt.value}
                      checked={checked}
                      onChange={() => handleWorkingDaysSelect(opt.value)}
                      className="sr-only"
                    />
                    <TickBox checked={checked} />
                    <span className="leading-snug text-slate-700">
                      <span className="font-bold text-[#092E69] mr-1">{opt.prefix}</span>{' '}
                      <span className={checked ? 'font-semibold text-[#092E69]' : ''}>
                        {opt.label}
                      </span>
                    </span>
                  </label>

                  {isHospital && (
                    <div
                      className={`border-t px-3 pb-3 pt-2.5 pl-10 transition-colors ${
                        checked ? 'border-[#079D8B]/20 bg-white/60' : 'border-slate-100 bg-slate-50/70'
                      }`}
                    >
                      <p className="mb-2 text-[11px] font-medium text-slate-600">
                        Select Hospital care schedule {checked ? '*' : '(tick Hospital care above)'}
                      </p>
                      <div className="flex flex-wrap gap-2.5">
                        {HOSPITAL_CARE_SHIFT_OPTIONS.map((sub) => {
                          const subChecked =
                            value.working_days === 'hospital_care' &&
                            value.hospital_care_shift === sub.value;
                          return (
                            <label
                              key={sub.value}
                              className={`inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-xs transition-all duration-150 focus-within:ring-2 focus-within:ring-[#057D6E]/40 ${
                                subChecked
                                  ? 'border-[#057D6E] bg-[#057D6E] text-white font-semibold shadow-sm'
                                  : 'border-slate-300 bg-white text-slate-700 hover:border-[#057D6E]'
                              }`}
                            >
                              <input
                                type="radio"
                                name="terms_hospital_care_shift"
                                value={sub.value}
                                checked={subChecked}
                                onChange={() => handleHospitalShiftSelect(sub.value)}
                                className="sr-only"
                              />
                              <span className="text-[11px]">-</span>
                              <span>{sub.label}</span>
                              {subChecked && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </fieldset>

        {/* C. PREFERRED GENDER OF CARE PROVIDERS */}
        <fieldset className="space-y-2.5 border-t border-slate-100 pt-4">
          <legend className="text-xs font-extrabold uppercase tracking-wide text-[#092E69]">
            C. Preferred Gender of Care Providers: *
          </legend>
          <div className="grid grid-cols-3 gap-2.5">
            {PREFERRED_GENDER_OPTIONS.map((opt) => {
              const checked = value.preferred_gender === opt.value;
              return (
                <label
                  key={opt.value}
                  className={`flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-xs transition-all duration-150 focus-within:ring-2 focus-within:ring-[#057D6E]/40 ${
                    checked
                      ? 'border-[#057D6E] bg-[#057D6E]/5 font-bold text-[#092E69] ring-1 ring-[#057D6E]/30'
                      : 'border-slate-200 bg-white font-medium text-slate-700 hover:border-[#057D6E]/50 hover:bg-[#F3F7FA]'
                  }`}
                >
                  <input
                    type="radio"
                    name="terms_preferred_gender"
                    value={opt.value}
                    checked={checked}
                    onChange={() => handleGenderSelect(opt.value)}
                    className="sr-only"
                  />
                  <TickBox checked={checked} rounded />
                  <span>{opt.label}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        {/* D. NURSE/CAREGIVER FEEDING ARRANGEMENT */}
        <fieldset className="space-y-3 border-t border-slate-100 pt-4">
          <legend className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-[#092E69]">
            <UtensilsCrossed className="h-3.5 w-3.5 text-[#057D6E]" />
            <span>D. Nurse/Caregiver Feeding Arrangement *</span>
          </legend>
          <p className="-mt-1.5 text-[11px] text-slate-600">
            Syncs automatically with Section A shift
          </p>

          <div className="space-y-3">
            {/* Live-in 24hours shift */}
            <div
              className={`rounded-lg border p-3.5 transition-all duration-150 ${
                isLiveInActive
                  ? 'border-[#057D6E] bg-[#057D6E]/[0.03] ring-1 ring-[#057D6E]/20'
                  : isLiveOutActive
                    ? 'border-slate-200 bg-slate-50/70 opacity-85 hover:opacity-100'
                    : 'border-slate-200 bg-[#F3F7FA]/60'
              }`}
            >
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#092E69]">Live-in 24hours shift</p>
                <span
                  className={`text-[10px] font-semibold uppercase tracking-wide ${
                    isLiveInActive ? 'text-[#057D6E]' : 'text-slate-600'
                  }`}
                >
                  {isLiveInActive ? 'Active for selected shift' : 'Selects 24-hours live-in'}
                </span>
              </div>
              <div className="space-y-2">
                {LIVE_IN_FEEDING_OPTIONS.map((opt) => {
                  const checked = value.feeding_arrangement === opt.value;
                  return (
                    <label
                      key={opt.value}
                      className={`flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2.5 text-xs transition-all duration-150 focus-within:ring-2 focus-within:ring-[#057D6E]/40 ${
                        checked
                          ? 'border-[#057D6E] bg-white font-semibold text-[#092E69] shadow-sm'
                          : 'border-slate-200/80 bg-white/90 text-slate-700 hover:border-[#057D6E]/60'
                      }`}
                    >
                      <input
                        type="radio"
                        name="terms_feeding_arrangement"
                        value={opt.value}
                        checked={checked}
                        onChange={() => handleFeedingSelect('live_in_24h', opt.value)}
                        className="sr-only"
                      />
                      <TickBox checked={checked} />
                      <span className="leading-snug">
                        <span className="font-bold text-[#092E69] mr-1">{opt.prefix}</span>{' '}
                        <span>{opt.label}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Live-out 12hours shift */}
            <div
              className={`rounded-lg border p-3.5 transition-all duration-150 ${
                isLiveOutActive
                  ? 'border-[#057D6E] bg-[#057D6E]/[0.03] ring-1 ring-[#057D6E]/20'
                  : isLiveInActive
                    ? 'border-slate-200 bg-slate-50/70 opacity-85 hover:opacity-100'
                    : 'border-slate-200 bg-[#F3F7FA]/60'
              }`}
            >
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#092E69]">Live-out 12hours shift</p>
                <span
                  className={`text-[10px] font-semibold uppercase tracking-wide ${
                    isLiveOutActive ? 'text-[#057D6E]' : 'text-slate-600'
                  }`}
                >
                  {isLiveOutActive ? 'Active for selected shift' : 'Selects 12-hours live-out'}
                </span>
              </div>
              <div className="space-y-2">
                {LIVE_OUT_FEEDING_OPTIONS.map((opt) => {
                  const checked = value.feeding_arrangement === opt.value;
                  return (
                    <label
                      key={opt.value}
                      className={`flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2.5 text-xs transition-all duration-150 focus-within:ring-2 focus-within:ring-[#057D6E]/40 ${
                        checked
                          ? 'border-[#057D6E] bg-white font-semibold text-[#092E69] shadow-sm'
                          : 'border-slate-200/80 bg-white/90 text-slate-700 hover:border-[#057D6E]/60'
                      }`}
                    >
                      <input
                        type="radio"
                        name="terms_feeding_arrangement"
                        value={opt.value}
                        checked={checked}
                        onChange={() => handleFeedingSelect('live_out_12h', opt.value)}
                        className="sr-only"
                      />
                      <TickBox checked={checked} />
                      <span className="leading-snug">
                        <span className="font-bold text-[#092E69] mr-1">{opt.prefix}</span>{' '}
                        <span>{opt.label}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>
        </fieldset>

        {/* Live Selection Summary */}
        <div
          aria-live="polite"
          className={`rounded-lg border px-3.5 py-2.5 text-xs transition-colors ${
            completedCount === 4
              ? 'border-[#079D8B]/30 bg-[#079D8B]/5 text-[#092E69]'
              : 'border-slate-200 bg-[#F3F7FA] text-slate-600'
          }`}
        >
          {completedCount === 4 ? (
            <p className="leading-relaxed">
              <strong className="font-bold text-[#057D6E]">Selected Terms:</strong>{' '}
              <span className="font-medium text-[#092E69]">{inlineSummary}</span>
            </p>
          ) : (
            <p className="leading-relaxed">
              <strong className="font-semibold text-[#092E69]">Remaining to tick:</strong>{' '}
              {missingSections.join(' · ')}
            </p>
          )}
        </div>
      </div>
    </section>
  );
};
