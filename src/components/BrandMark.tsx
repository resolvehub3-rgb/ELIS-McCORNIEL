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
      {logoUrl ? (
        <img
          src={logoUrl}
          alt={companyName}
          referrerPolicy="no-referrer"
          className="h-8 w-8 rounded-lg object-contain bg-white"
        />
      ) : (
        <svg
          className="h-8 w-8 shrink-0"
          viewBox="0 0 64 64"
          fill="none"
          aria-hidden="true"
        >
          <rect width="64" height="64" rx="14" fill="#092E69" />
          <circle cx="32" cy="32" r="22" fill="#079D8B" fillOpacity="0.22" />
          <path d="M27 16h10v11h11v10H37v11H27V37H16V27h11V16z" fill="#079D8B" />
          <circle cx="46" cy="18" r="3.5" fill="#F3DB16" />
          <path
            d="M21 44c3.5 3 7 4.5 11 4.5s7.5-1.5 11-4.5"
            stroke="#FFFFFF"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </svg>
      )}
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
