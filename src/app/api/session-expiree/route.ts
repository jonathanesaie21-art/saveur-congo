import { signOut } from "@/auth";

/** Ferme la session (compte suspendu, ou mot de passe changé ailleurs) puis renvoie vers la connexion. */
export async function GET() {
  await signOut({ redirectTo: "/connexion?erreur=session-expiree" });
}
