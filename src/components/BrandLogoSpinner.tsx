import React, { useEffect, useState } from 'react';
import { resolveLogoImage } from '../utils/optimizedImages';

interface BrandLogoSpinnerProps {
  variant?: 'fullscreen' | 'overlay' | 'inline';
  label?: string;
  sublabel?: string;
  logoUrl?: string | null;
  companyName?: string;
  fadingOut?: boolean;
}

export const BrandLogoSpinner: React.FC<BrandLogoSpinnerProps> = ({
  variant = 'fullscreen',
  label,
  sublabel,
  logoUrl,
  companyName = 'ELIS-McCORNIEL CONSULT LTD',
  fadingOut = false,
}) => {
  const [customLogoFailed, setCustomLogoFailed] = useState(false);

  useEffect(() => {
    setCustomLogoFailed(false);
  }, [logoUrl]);

  const resolvedLogo = resolveLogoImage(customLogoFailed ? null : logoUrl, 'spinner');
  const sizePx = variant === 'inline' ? 44 : 80;
  const sizeClasses =
    variant === 'inline'
      ? { wrap: 'h-16 w-16', img: 'h-11 w-11', ring: 'border-[3px]' }
      : { wrap: 'h-28 w-28 sm:h-32 sm:w-32', img: 'h-[4.5rem] w-[4.5rem] sm:h-20 sm:w-20', ring: 'border-4' };

  const spinnerCore = (
    <div className="flex flex-col items-center justify-center text-center gap-4 px-6">
      <div className={`relative flex items-center justify-center ${sizeClasses.wrap}`}>
        <div
          aria-hidden="true"
          className={`absolute inset-0 rounded-full ${sizeClasses.ring} border-[#092E69]/15 border-t-[#079D8B] border-r-[#092E69] animate-spin`}
        />
        <div className="flex h-[calc(100%-12px)] w-[calc(100%-12px)] items-center justify-center rounded-full bg-white shadow-md ring-1 ring-slate-200/70">
          <picture className="flex items-center justify-center">
            {resolvedLogo.webpSrcSet && (
              <source
                type="image/webp"
                srcSet={resolvedLogo.webpSrcSet}
                sizes={`${sizePx}px`}
              />
            )}
            <img
              src={resolvedLogo.src}
              alt=""
              aria-hidden="true"
              width={sizePx}
              height={sizePx}
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => {
                if (logoUrl?.trim() && !customLogoFailed) {
                  setCustomLogoFailed(true);
                }
              }}
              className={`${sizeClasses.img} rounded-full object-contain animate-[spin_2.2s_linear_infinite]`}
            />
          </picture>
        </div>
      </div>

      <div className="space-y-1">
        {label ? (
          <p className="text-sm sm:text-base font-bold text-[#092E69] tracking-tight">
            {label}
          </p>
        ) : (
          <p className="text-sm sm:text-base font-extrabold text-[#092E69] tracking-tight">
            {companyName}
          </p>
        )}
        {sublabel && (
          <p className="text-xs font-medium text-slate-600">
            {sublabel}
          </p>
        )}
      </div>
    </div>
  );

  if (variant === 'inline') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col items-center justify-center py-10"
      >
        {spinnerCore}
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={`fixed inset-0 z-[9999] flex items-center justify-center transition-opacity duration-300 ${
        variant === 'overlay'
          ? 'bg-[#092E69]/45 backdrop-blur-sm'
          : 'bg-gradient-to-br from-[#F3F7FA] via-white to-[#EAF7F4]'
      } ${fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
    >
      {variant === 'overlay' ? (
        <div className="rounded-2xl border border-white/60 bg-white/95 px-8 py-7 shadow-2xl">
          {spinnerCore}
        </div>
      ) : (
        spinnerCore
      )}
    </div>
  );
};
