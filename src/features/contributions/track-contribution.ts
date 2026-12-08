import { prisma } from "@/server/db";
import { hashSecret, verifySecret } from "@/server/tracking";
import { verifyTracking, type TrackedRow } from "./tracking";

export const TRACK_SELECT = {
  id: true,
  publicId: true,
  type: true,
  status: true,
  payload: true,
  moderatorComment: true,
  updatedAt: true,
} as const;

let dummyHash: Promise<string> | undefined;
const getDummyHash = () => (dummyHash ??= hashSecret("AAAAAAAAAAAAAAAA"));

/**
 * Renvoie la contribution si l'identifiant et le secret correspondent, sinon null.
 * Dans les deux cas d'échec (identifiant inconnu, secret faux), le résultat et la durée sont les mêmes (CV06).
 */
export async function findTrackedContribution(
  publicId: string,
  secret: string,
): Promise<TrackedRow | null> {
  const row = await prisma.contribution.findUnique({
    where: { publicId },
    select: { ...TRACK_SELECT, secretHash: true },
  });
  const ok = await verifyTracking(
    row?.secretHash ?? null,
    secret,
    verifySecret,
    await getDummyHash(),
  );
  if (!ok || !row) return null;
  // L'empreinte du secret ne quitte jamais cette fonction : on ne renvoie que les champs utiles.
  return {
    id: row.id,
    publicId: row.publicId,
    type: row.type,
    status: row.status,
    payload: row.payload,
    moderatorComment: row.moderatorComment,
    updatedAt: row.updatedAt,
  };
}
