/**
 * Lightweight client-side cache + in-flight request deduplicator strictly for
 * PUBLIC, non-sensitive catalog data (company_settings, services,
 * service_price_rules, public staff directory, published media assets).
 *
 * SECURITY: Never store authentication sessions, user profiles, patient records,
 * or private portal responses in this cache.
 */

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const STORAGE_PREFIX = 'emc_pub_cache_v1:';
const memoryCache = new Map<string, CacheEntry<unknown>>();
const inFlightRequests = new Map<string, Promise<unknown>>();

function canUseSessionStorage(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.sessionStorage !== 'undefined';
  } catch {
    return false;
  }
}

export function readPublicCache<T>(key: string): T | null {
  const now = Date.now();
  const mem = memoryCache.get(key);
  if (mem) {
    if (mem.expiresAt > now) {
      return mem.value as T;
    }
    memoryCache.delete(key);
  }

  if (canUseSessionStorage()) {
    try {
      const raw = window.sessionStorage.getItem(`${STORAGE_PREFIX}${key}`);
      if (raw) {
        const parsed = JSON.parse(raw) as CacheEntry<T>;
        if (parsed && typeof parsed.expiresAt === 'number' && parsed.expiresAt > now) {
          memoryCache.set(key, parsed);
          return parsed.value;
        }
        window.sessionStorage.removeItem(`${STORAGE_PREFIX}${key}`);
      }
    } catch {
      // Ignore storage quota or JSON parse failures
    }
  }

  return null;
}

export function writePublicCache<T>(key: string, value: T, ttlMs: number): void {
  const entry: CacheEntry<T> = {
    value,
    expiresAt: Date.now() + ttlMs,
  };
  memoryCache.set(key, entry);

  if (canUseSessionStorage()) {
    try {
      window.sessionStorage.setItem(`${STORAGE_PREFIX}${key}`, JSON.stringify(entry));
    } catch {
      // Ignore storage quota errors
    }
  }
}

export function invalidatePublicCache(key?: string): void {
  if (!key) {
    memoryCache.clear();
    inFlightRequests.clear();
    if (canUseSessionStorage()) {
      try {
        const toRemove: string[] = [];
        for (let i = 0; i < window.sessionStorage.length; i += 1) {
          const storageKey = window.sessionStorage.key(i);
          if (storageKey && storageKey.startsWith(STORAGE_PREFIX)) {
            toRemove.push(storageKey);
          }
        }
        toRemove.forEach((k) => window.sessionStorage.removeItem(k));
      } catch {
        // Ignore storage errors
      }
    }
    return;
  }

  memoryCache.delete(key);
  inFlightRequests.delete(key);
  if (canUseSessionStorage()) {
    try {
      window.sessionStorage.removeItem(`${STORAGE_PREFIX}${key}`);
    } catch {
      // Ignore storage errors
    }
  }
}

/**
 * Returns cached public data if fresh; otherwise executes `fetcher` once,
 * sharing the in-flight promise across any concurrent callers.
 */
export async function fetchPublicCached<T>(
  key: string,
  ttlMs: number,
  fetcher: () => Promise<T>
): Promise<T> {
  const cached = readPublicCache<T>(key);
  if (cached !== null) {
    return cached;
  }

  const existing = inFlightRequests.get(key);
  if (existing) {
    return existing as Promise<T>;
  }

  const promise = fetcher()
    .then((result) => {
      // Cache non-null successful payloads; keep empty arrays cacheable only briefly
      if (result !== null && result !== undefined) {
        writePublicCache(key, result, ttlMs);
      }
      return result;
    })
    .finally(() => {
      inFlightRequests.delete(key);
    });

  inFlightRequests.set(key, promise);
  return promise;
}

export const PUBLIC_CACHE_KEYS = {
  companySettings: 'company_settings',
  publishedServices: 'published_services',
  publicStaff: 'public_staff_profiles',
  publishedMedia: 'published_media_assets',
  publicPrices: 'public_service_price_rules',
} as const;

export const PUBLIC_CACHE_TTL_MS = {
  companySettings: 60_000, // 60 seconds (plus immediate invalidation on realtime/admin save)
  catalog: 120_000, // 2 minutes for services, prices, public directory, and media gallery
} as const;
