export interface ResponsiveImageAsset {
  /** Fallback JPEG path kept intact for maximum compatibility */
  fallbackSrc: string;
  /** Responsive WebP srcset covering mobile, tablet, and desktop viewports */
  webpSrcSet: string;
  /** Intrinsic image dimensions matching the original asset */
  width: number;
  height: number;
}

const OPTIMIZED_BASE = '/assets/optimized';
const SOURCE_IMAGES_BASE = '/src/assets/images';

function createHeroAsset(slug: string): ResponsiveImageAsset {
  return {
    fallbackSrc: `${SOURCE_IMAGES_BASE}/${slug}.jpg`,
    webpSrcSet: [
      `${OPTIMIZED_BASE}/${slug}-640.webp 640w`,
      `${OPTIMIZED_BASE}/${slug}-1024.webp 1024w`,
      `${OPTIMIZED_BASE}/${slug}-1376.webp 1376w`,
    ].join(', '),
    width: 1376,
    height: 768,
  };
}

export const OPTIMIZED_IMAGES = {
  heroHomeNursing: createHeroAsset('hero_home_nursing_1796395292639'),
  heroDoctorConsultation: createHeroAsset('hero_doctor_consultation_1796395293180'),
  heroPhysiotherapy: createHeroAsset('hero_physiotherapy_1796395293450'),
  heroDieticianNutrition: createHeroAsset('hero_dietician_nutrition_1796395292948'),
  heroElderlyFamilyCare: createHeroAsset('hero_elderly_family_care_1796395293766'),
  careersTeamBackdrop: createHeroAsset('careers_team_backdrop_1796399642629'),
  portalLoginBackdrop: createHeroAsset('portal_login_backdrop_1796398771289'),
} as const;

export const DEFAULT_LOGO_FALLBACK_SRC = `${OPTIMIZED_BASE}/logo-96.png`;
export const DEFAULT_LOGO_WEBP_SRCSET = [
  `${OPTIMIZED_BASE}/logo-72.webp 72w`,
  `${OPTIMIZED_BASE}/logo-96.webp 96w`,
  `${OPTIMIZED_BASE}/logo-144.webp 144w`,
  `${OPTIMIZED_BASE}/logo-192.webp 192w`,
].join(', ');

export const DEFAULT_SPINNER_LOGO_SRC = `${OPTIMIZED_BASE}/logo-144.webp`;
export const DEFAULT_SPINNER_LOGO_WEBP_SRCSET = [
  `${OPTIMIZED_BASE}/logo-96.webp 96w`,
  `${OPTIMIZED_BASE}/logo-144.webp 144w`,
  `${OPTIMIZED_BASE}/logo-192.webp 192w`,
].join(', ');

/**
 * Ensures logo image sources are never empty strings.
 * Custom admin-uploaded logos bypass the bundled default WebP srcset.
 */
export function resolveLogoImage(
  customLogoUrl?: string | null,
  variant: 'mark' | 'spinner' = 'mark'
): { src: string; webpSrcSet?: string } {
  const trimmed = customLogoUrl?.trim();
  if (trimmed) {
    return { src: trimmed };
  }
  if (variant === 'spinner') {
    return {
      src: DEFAULT_SPINNER_LOGO_SRC,
      webpSrcSet: DEFAULT_SPINNER_LOGO_WEBP_SRCSET,
    };
  }
  return {
    src: DEFAULT_LOGO_FALLBACK_SRC,
    webpSrcSet: DEFAULT_LOGO_WEBP_SRCSET,
  };
}
