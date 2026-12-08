import type { ApiError } from "@/lib/contracts";

/** Réponse d'erreur au format du contrat (cadrage §11) : { error: { code, message } }. */
export const fail = (
  status: number,
  error: ApiError["error"],
  headers?: HeadersInit,
) => Response.json({ error }, { status, headers });
