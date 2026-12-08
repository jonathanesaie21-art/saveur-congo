import { listUsers } from "@/features/users/users-queries";
import { requireAction } from "@/server/require-action";

const NO_STORE = { "Cache-Control": "no-store" };

/** GET : liste des membres de l'équipe (Administrateur seulement). Jamais de hash de mot de passe. */
export async function GET() {
  const result = await requireAction("users.manage");
  if (!result.ok) return result.response;
  try {
    return Response.json({ items: await listUsers() }, { headers: NO_STORE });
  } catch (error) {
    console.error(error);
    return Response.json(
      {
        error: { code: "INTERNAL_ERROR", message: "Une erreur est survenue." },
      },
      { status: 500, headers: NO_STORE },
    );
  }
}
