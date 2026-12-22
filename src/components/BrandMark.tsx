import React, { useEffect, useState } from 'react';
import { resolveLogoImage } from '../utils/optimizedImages';

interface BrandMarkProps {
  logoUrl?: string | null;
  companyName?: string;
  compact?: boolean;
  lightText?: boolean;
  size?: 'sm' | 'md';
}

export const BrandMark: React.FC<BrandMarkProps> = ({
  logoUrl,
  companyName = 'ELIS-McCORNIEL CONSULT LTD',
  compact = false,
  lightText = false,
  size = 'md',
}) => {
  const [customLogoFailed, setCustomLogoFailed] = useState(false);

  useEffect(() => {
    setCustomLogoFailed(false);
  }, [logoUrl]);

  const textSizeClass =
    size === 'sm' ? 'text-[12px] sm:text-[13px] xl:text-sm' : compact ? 'text-sm' : 'text-base';
  const resolvedLogo = resolveLogoImage(customLogoFailed ? null : logoUrl, 'mark');

  return (
    <span
      className={`inline-flex items-center gap-2 sm:gap-2.5 whitespace-nowrap shrink-0 ${
        lightText ? 'rounded-xl bg-white px-3 py-1.5 shadow-sm' : ''
      }`}
    >
      <picture className="shrink-0">
        {resolvedLogo.webpSrcSet && (
          <source type="image/webp" srcSet={resolvedLogo.webpSrcSet} sizes="36px" />
        )}
        <img
          src={resolvedLogo.src}
          alt=""
          aria-hidden="true"
          width={36}
          height={36}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => {
            if (logoUrl?.trim() && !customLogoFailed) {
              setCustomLogoFailed(true);
            }
          }}
          className="h-8 w-8 sm:h-9 sm:w-9 shrink-0 rounded-lg object-contain bg-white"
        />
      </picture>
      <span className={`font-extrabold tracking-tight text-[#092E69] ${textSizeClass}`}>
        {compact ? 'ELIS-McCORNIEL' : companyName}
      </span>
    </span>
  );
};
