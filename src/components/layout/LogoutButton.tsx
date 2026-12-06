import { Button } from "@/components/ui";
import { logout } from "@/app/(public)/connexion/actions";

/** Bouton de déconnexion (Server Action) : à placer dans l'en-tête de l'administration. */
export function LogoutButton() {
  return (
    <form action={logout}>
      <Button type="submit" variant="outline">
        Se déconnecter
      </Button>
    </form>
  );
}
