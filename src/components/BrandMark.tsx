import React from 'react';

interface BrandMarkProps {
  logoUrl?: string | null;
  companyName?: string;
  compact?: boolean;
  lightText?: boolean;
}

export const BrandMark: React.FC<BrandMarkProps> = ({
  logoUrl,
  companyName = 'ELIS-McCORNIEL CONSULT LTD',
  compact = false,
  lightText = false,
}) => {
  return (
    <span
      className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${
        lightText ? 'rounded-xl bg-white px-3 py-1.5 shadow-sm' : ''
      }`}
    >
      <img
        src={logoUrl || '/assets/aistudio/Elikem_10cb03e0.png'}
        alt={companyName}
        referrerPolicy="no-referrer"
        className="h-9 w-9 shrink-0 rounded-lg object-contain bg-white"
      />
      <span
        className={`font-extrabold tracking-tight text-[#092E69] ${
          compact ? 'text-sm' : 'text-base'
        }`}
      >
        {compact ? 'ELIS-McCORNIEL' : companyName}
      </span>
    </span>
  );
};
