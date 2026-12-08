import type {
  ContributionStatus,
  ContributionTrackView,
  ContributionType,
} from "../../lib/contracts";
import { normalizeSecret } from "../../server/tracking";

export const PUBLIC_ID_PATTERN = /^SC-[A-HJ-NP-Z2-9]{8}$/;
const SECRET_PATTERN = /^[A-HJ-NP-Z2-9]{16}$/;

/** Message unique, quel que soit l'échec (identifiant inconnu ou secret faux) : on ne révèle rien (CV06). */
export const TRACKING_NOT_FOUND_MESSAGE =
  "Identifiant ou code secret incorrect. Aucune information affichée.";

export function parseTrackingCredentials(
  id: string,
  secret: string,
): { publicId: string; secret: string } | null {
  const publicId = id.trim().toUpperCase();
  const normalized = normalizeSecret(secret);
  if (!PUBLIC_ID_PATTERN.test(publicId) || !SECRET_PATTERN.test(normalized))
    return null;
  return { publicId, secret: normalized };
}

export type TrackingCredentials =
  | { kind: "missing" }
  | { kind: "invalid" }
  | { kind: "ok"; publicId: string; secret: string };

/**
 * L'identifiant passe dans l'URL (?id=SC-...), le secret dans l'en-tête X-Tracking-Secret :
 * un secret placé dans l'URL finirait dans les journaux et l'historique du navigateur.
 */
export function readTrackingCredentials(request: Request): TrackingCredentials {
  const id = new URL(request.url).searchParams.get("id");
  const secret = request.headers.get("x-tracking-secret");
  if (!id?.trim() || !secret?.trim()) return { kind: "missing" };
  const parsed = parseTrackingCredentials(id, secret);
  return parsed ? { kind: "ok", ...parsed } : { kind: "invalid" };
}

/**
 * Vérifie le secret. Si l'identifiant n'existe pas, on compare quand même à une empreinte factice :
 * la durée de réponse ne permet pas de deviner quels identifiants existent.
 */
export async function verifyTracking(
  storedHash: string | null,
  secret: string,
  verify: (secret: string, hash: string) => Promise<boolean>,
  dummyHash: string,
): Promise<boolean> {
  const matches = await verify(secret, storedHash ?? dummyHash);
  return storedHash !== null && matches;
}

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export function payloadName(payload: unknown): string {
  const nom =
    isRecord(payload) && isRecord(payload.plat) ? payload.plat.nom : undefined;
  return typeof nom === "string" && nom ? nom : "Contribution";
}

export interface TrackedRow {
  id: string;
  publicId: string;
  type: ContributionType;
  status: ContributionStatus;
  payload: unknown;
  moderatorComment: string | null;
  updatedAt: Date;
}

/** Seuls ces champs sont visibles par le contributeur : jamais l'e-mail, l'empreinte, les droits ni le contenu complet. */
export function toTrackView(row: TrackedRow): ContributionTrackView {
  return {
    submissionId: row.publicId,
    type: row.type,
    name: payloadName(row.payload),
    status: row.status,
    moderatorComment: row.moderatorComment,
    updatedAt: row.updatedAt.toISOString(),
  };
}
