export interface RateLimitOptions {
  /** Nombre de requêtes autorisées par fenêtre. */
  limit: number;
  windowMs: number;
}
export interface RateLimitResult {
  ok: boolean;
  retryAfterSeconds: number;
}

const MAX_KEYS = 10_000;

/**
 * Limiteur à fenêtre fixe, en mémoire. L'horloge est injectable pour les tests.
 * Limite connue : l'état est propre à chaque instance du serveur. Sur un hébergement
 * serverless (Vercel), plusieurs instances ont chacune leur compteur : à remplacer par
 * un stockage partagé avant la mise en production (issues #20 et #24).
 */
export function createRateLimiter(now: () => number = Date.now) {
  const hits = new Map<string, { count: number; resetAt: number }>();
  let lastSweep = now();

  return function check(
    key: string,
    { limit, windowMs }: RateLimitOptions,
  ): RateLimitResult {
    const t = now();

    if (t - lastSweep > 60_000 || hits.size > MAX_KEYS) {
      for (const [k, v] of hits) if (v.resetAt <= t) hits.delete(k);
      // Protection mémoire : si tout est encore actif, on retire les plus anciennes entrées.
      for (const k of hits.keys()) {
        if (hits.size <= MAX_KEYS) break;
        hits.delete(k);
      }
      lastSweep = t;
    }

    const entry = hits.get(key);
    if (!entry || entry.resetAt <= t) {
      hits.set(key, { count: 1, resetAt: t + windowMs });
      return { ok: true, retryAfterSeconds: 0 };
    }
    entry.count += 1;
    if (entry.count > limit)
      return {
        ok: false,
        retryAfterSeconds: Math.ceil((entry.resetAt - t) / 1000),
      };
    return { ok: true, retryAfterSeconds: 0 };
  };
}

export const rateLimit = createRateLimiter();

/** Adresse du client. Derrière un hébergeur, X-Forwarded-For est posé par la plateforme. */
export function clientIp(headers: Headers): string {
  return (
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    headers.get("x-real-ip") ||
    "local"
  );
}
