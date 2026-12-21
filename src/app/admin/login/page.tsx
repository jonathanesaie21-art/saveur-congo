import { redirect } from "next/navigation";

/** L'ancienne page de connexion de l'administration : tout passe désormais par /connexion. */
export default function AdminLoginPage() {
  redirect("/connexion");
}