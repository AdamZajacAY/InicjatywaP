/**
 * In-memory rate limiter dla endpointów auth.
 * Dla produkcji z wieloma instancjami — zastąpić Upstash Redis.
 * Struktura: Map<key, { count, resetAt, lockedUntil? }>
 */

const store = new Map<string, { count: number; resetAt: number; lockedUntil?: number }>();

interface RateLimitConfig {
  /** Maksymalna liczba prób w oknie */
  limit: number;
  /** Okno czasowe w ms */
  windowMs: number;
  /** Czas lockouta po przekroczeniu lockoutThreshold (ms) */
  lockoutMs?: number;
  /** Po ilu próbach blokujemy konto */
  lockoutThreshold?: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
  locked: boolean;
  retryAfter?: number; // seconds
}

export function checkRateLimit(key: string, config: RateLimitConfig): RateLimitResult {
  const now = Date.now();
  const entry = store.get(key);

  // Konto zablokowane
  if (entry?.lockedUntil && now < entry.lockedUntil) {
    return {
      allowed: false,
      remaining: 0,
      resetAt: entry.resetAt,
      locked: true,
      retryAfter: Math.ceil((entry.lockedUntil - now) / 1000),
    };
  }

  // Reset okna czasowego
  if (!entry || now > entry.resetAt) {
    store.set(key, { count: 1, resetAt: now + config.windowMs });
    return { allowed: true, remaining: config.limit - 1, resetAt: now + config.windowMs, locked: false };
  }

  entry.count += 1;

  // Lockout po przekroczeniu progu
  if (config.lockoutThreshold && config.lockoutMs && entry.count >= config.lockoutThreshold) {
    entry.lockedUntil = now + config.lockoutMs;
    store.set(key, entry);
    return {
      allowed: false,
      remaining: 0,
      resetAt: entry.resetAt,
      locked: true,
      retryAfter: Math.ceil(config.lockoutMs / 1000),
    };
  }

  const remaining = Math.max(0, config.limit - entry.count);
  if (entry.count > config.limit) {
    return { allowed: false, remaining: 0, resetAt: entry.resetAt, locked: false, retryAfter: Math.ceil((entry.resetAt - now) / 1000) };
  }

  store.set(key, entry);
  return { allowed: true, remaining, resetAt: entry.resetAt, locked: false };
}

/** Czyszczenie wygasłych wpisów (uruchamiaj co 5 min w tle lub przez cron) */
export function cleanupRateLimitStore(): number {
  const now = Date.now();
  let removed = 0;
  for (const [key, entry] of store.entries()) {
    if (now > entry.resetAt && (!entry.lockedUntil || now > entry.lockedUntil)) {
      store.delete(key);
      removed++;
    }
  }
  return removed;
}

// Auth-specific presets
export const AUTH_RATE_LIMITS = {
  perEmail: { limit: 5, windowMs: 15 * 60 * 1000, lockoutMs: 30 * 60 * 1000, lockoutThreshold: 10 },
  perIp:    { limit: 20, windowMs: 15 * 60 * 1000 },
} as const;
