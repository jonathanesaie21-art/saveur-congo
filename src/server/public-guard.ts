import { clientIp, rateLimit, type RateLimitResult } from "./rate-limit";
import { fail } from "./http";
import { generatePublicId, generateSecret } from "./tracking";

/** Limites des routes publiques (issue #20). Fenêtre fixe, par adresse et par route. */
export const RATE_LIMITS = {
  contribution: { limit: 5, windowMs: 15 * 60_000 },
  media: { limit: 10, windowMs: 15 * 60_000 },
  track: { limit: 20, windowMs: 15 * 60_000 },
  revision: { limit: 10, windowMs: 15 * 60_000 },
  correction: { limit: 5, windowMs: 15 * 60_000 },
  report: { limit: 5, windowMs: 15 * 60_000 },
} as const;

export type LimitedRoute = keyof typeof RATE_LIMITS;

type Check = (
  key: string,
  options: { limit: number; windowMs: number },
) => RateLimitResult;

/**
 * Renvoie la réponse 429 (RATE_LIMITED + Retry-After) quand la limite est dépassée,
 * sinon null. À appeler en tout premier dans la route, avant de lire le corps.
 */
export function enforceRateLimit(
  headers: Headers,
  route: LimitedRoute,
  extraHeaders: Record<string, string> = {},
  check: Check = rateLimit,
): Response | null {
  const result = check(`${route}:${clientIp(headers)}`, RATE_LIMITS[route]);
  if (result.ok) return null;
  return fail(
    429,
    {
      code: "RATE_LIMITED",
      message: "Trop de demandes. Réessayez dans quelques minutes.",
    },
    { ...extraHeaders, "Retry-After": String(result.retryAfterSeconds) },
  );
}

/** Champ piège : invisible pour une personne, rempli par la plupart des robots. */
export const HONEYPOT_FIELD = "website";

export function isHoneypotTripped(body: unknown): boolean {
  if (typeof body !== "object" || body === null) return false;
  const value = (body as Record<string, unknown>)[HONEYPOT_FIELD];
  return typeof value === "string" && value.trim() !== "";
}

/**
 * Faux accusé de réception renvoyé aux robots : même forme qu'un vrai, rien n'est enregistré.
 * Le robot croit avoir réussi et n'apprend pas qu'il a été détecté.
 */
export function fakeContributionReceipt() {
  return {
    submissionId: generatePublicId(),
    trackingSecret: generateSecret(),
    status: "SOUMISE" as const,
    message: "Contribution reçue pour examen.",
  };
}