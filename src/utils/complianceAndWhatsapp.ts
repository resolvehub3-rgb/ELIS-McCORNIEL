import type { CompanySettings } from '../types/database';

export interface GroundedSource {
  title: string;
  uri: string;
  domain: string;
}

export interface RawGroundingChunk {
  web?: {
    uri?: string | null;
    title?: string | null;
  } | null;
}

/**
 * Validates that an external link uses http: or https: and strips unsafe schemes.
 */
export function sanitizeExternalHttpUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Extracts deduplicated, URL-verified sources from Gemini Google Search groundingChunks.
 */
export function extractGroundedSources(
  chunks: RawGroundingChunk[] | null | undefined
): GroundedSource[] {
  if (!Array.isArray(chunks)) return [];
  const seen = new Set<string>();
  const results: GroundedSource[] = [];

  for (const chunk of chunks) {
    const uri = sanitizeExternalHttpUrl(chunk?.web?.uri);
    if (!uri || seen.has(uri)) continue;
    seen.add(uri);

    let domain = 'Source';
    try {
      domain = new URL(uri).hostname.replace(/^www\./, '');
    } catch {
      domain = 'Source';
    }

    const title = (chunk?.web?.title || domain).trim() || domain;
    results.push({ title, uri, domain });
  }

  return results;
}

/**
 * Normalizes a configured phone number into WhatsApp digits (E.164 without '+').
 * Converts 10-digit Ghana local format (0XXXXXXXXX) to 233XXXXXXXXX.
 * Returns null if the number is empty or invalid.
 */
export function sanitizeWhatsAppNumber(rawPhone: string | null | undefined): string | null {
  if (!rawPhone || typeof rawPhone !== 'string') return null;
  let digits = rawPhone.replace(/\D/g, '');
  if (!digits) return null;

  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }

  if (digits.length === 10 && digits.startsWith('0')) {
    digits = `233${digits.slice(1)}`;
  }

  if (digits.length < 8 || digits.length > 15) {
    return null;
  }

  return digits;
}

/**
 * Resolves the active official WhatsApp contact line from live Supabase company_settings.
 * Prefers dedicated secondary/WhatsApp care line when configured, falling back to primary phone.
 */
export function resolveCompanyWhatsAppNumber(
  companySettings: Pick<CompanySettings, 'phone_primary' | 'phone_secondary'> | null | undefined
): string | null {
  if (!companySettings) return null;
  return (
    sanitizeWhatsAppNumber(companySettings.phone_secondary) ||
    sanitizeWhatsAppNumber(companySettings.phone_primary)
  );
}

/**
 * Formats normalized digits for readable display (e.g. +233 24 000 0000 or original trimmed string).
 */
export function formatDisplayPhone(
  rawPrimaryOrSecondary: string | null | undefined
): string | null {
  if (!rawPrimaryOrSecondary) return null;
  const trimmed = rawPrimaryOrSecondary.trim();
  return trimmed || null;
}

/**
 * Constructs a safe https://wa.me/<digits>?text=... URL for launching WhatsApp chat.
 */
export function buildWhatsAppDeepLink(
  rawPhone: string | null | undefined,
  message?: string | null
): string | null {
  const digits = sanitizeWhatsAppNumber(rawPhone);
  if (!digits) return null;

  const trimmedMessage = (message || '').trim().slice(0, 1000);
  if (!trimmedMessage) {
    return `https://wa.me/${digits}`;
  }

  return `https://wa.me/${digits}?text=${encodeURIComponent(trimmedMessage)}`;
}
