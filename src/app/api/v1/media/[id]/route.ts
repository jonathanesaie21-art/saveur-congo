import type { NextRequest } from "next/server";
import { auth } from "@/auth";
import { EXTENSIONS, MEDIA_ID_PATTERN, type ImageMime } from "@/features/media/media";
import { getMediaForServing } from "@/features/media/media-queries";
import { can } from "@/lib/permissions";
import { fail } from "@/server/http";
import { readStoredFile } from "@/server/storage";

type Context = { params: Promise<{ id: string }> };
const notFound = () => fail(404, { code: "NOT_FOUND", message: "Photographie introuvable." });

/**
 * GET /api/v1/media/{id} : une photographie n'est publique QUE si ses droits sont validés (RG08, CV11).
 * Sinon seule l'équipe de modération la voit ; tout autre visiteur reçoit 404 (on ne révèle pas son existence).
 */
export async function GET(_request: NextRequest, { params }: Context) {
  const id = (await params).id;
  if (!MEDIA_ID_PATTERN.test(id)) return notFound();

  try {
    const media = await getMediaForServing(id);
    if (!media) return notFound();

    if (!media.rightsVerified) {
      const role = (await auth())?.user?.role;
      if (!can(role, "contribution.review")) return notFound();
    }

    const mime = media.mimeType as ImageMime;
    if (!(mime in EXTENSIONS)) return notFound();
    const bytes = await readStoredFile(`${media.id}.${EXTENSIONS[mime]}`);
    if (!bytes) return notFound();

    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": mime,
        "Content-Length": String(bytes.length),
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": "inline",
        "Cache-Control": media.rightsVerified ? "public, max-age=3600" : "private, no-store",
      },
    });
  } catch (error) {
    console.error(error);
    return fail(500, { code: "INTERNAL_ERROR", message: "Une erreur est survenue." });
  }
}