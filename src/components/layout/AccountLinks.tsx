import Link from "next/link";
import { auth } from "@/auth";
import { connection } from "next/server";
import { logoutAction } from "@/app/(public)/connexion/actions";
import { cn } from "@/lib/cn";
import { buttonClasses } from "../ui/Button";

/**
 * Zone « compte » de la barre de navigation : visiteur (Se connecter, S'inscrire) ou connecté
 * (Salut, Prénom). `bar` = barre du haut (grands écrans), `menu` = menu mobile.
 */
export async function AccountLinks({ variant }: { variant: "bar" | "menu" }) {
  await connection(); // la session se lit à chaque requête (sinon « Blocking Route »)
  const user = (await auth())?.user;
  const row =
    variant === "bar" ? "flex items-center gap-3" : "flex flex-col gap-2";
  const link = cn(
    "flex min-h-12 items-center text-sm font-semibold hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-forest",
    variant === "menu" && "w-full border-b border-forest/10",
  );

  if (!user?.id) {
    return (
      <div className={row}>
        <Link href="/connexion" className={link}>
          Se connecter
        </Link>
        <Link
          href="/inscription"
          className={cn(
            buttonClasses("outline"),
            variant === "menu" && "w-full",
          )}
        >
          S&apos;inscrire
        </Link>
      </div>
    );
  }

  const firstName = (user.name ?? "").split(" ")[0] || "vous";
  return (
    <div className={row}>
      {user.kind === "member" ? (
        <Link href="/compte" className={link}>
          Voir mon compte
        </Link>
      ) : (
        <span className="text-sm">
          Salut <strong>{firstName}</strong>
        </span>
      )}
      {user.role && (
        <Link href="/admin" className={link}>
          Administration
        </Link>
      )}
      <form action={logoutAction}>
        <button type="submit" className={cn(link, "w-full text-left")}>
          Se déconnecter
        </button>
      </form>
    </div>
  );
}
