import { Suspense } from "react";
import { AdminBrand } from "@/components/admin";
import { LoginForm } from "./login-form";

export const metadata = {
  title: "Connexion à l'administration | SaveurCongo",
  robots: { index: false, follow: false },
};

type SearchParams = Promise<{
  callbackUrl?: string;
  error?: string;
  email?: string;
}>;

// Un seul message, sous le seul champ concerné.
const FAILURES: Record<
  string,
  { field: "email" | "password" | "form"; message: string }
> = {
  invalid_email: {
    field: "email",
    message:
      "Adresse e-mail invalide : vérifiez la saisie (exemple : nom@domaine.com).",
  },
  unknown_email: {
    field: "email",
    message: "Aucun compte ne correspond à cette adresse e-mail.",
  },
  disabled: {
    field: "email",
    message: "Ce compte est désactivé. Contactez l'administrateur.",
  },
  missing_password: {
    field: "password",
    message: "Saisissez votre mot de passe.",
  },
  wrong_password: { field: "password", message: "Mot de passe incorrect." },
  unavailable: {
    field: "form",
    message: "Connexion impossible pour le moment. Réessayez plus tard.",
  },
};

async function Form({ searchParams }: { searchParams: SearchParams }) {
  const { callbackUrl, error, email } = await searchParams;
  const failure =
    error && Object.hasOwn(FAILURES, error) ? FAILURES[error] : undefined;

  return (
    <LoginForm
      callbackUrl={callbackUrl ?? "/admin"}
      defaultEmail={email?.slice(0, 200)}
      emailError={failure?.field === "email" ? failure.message : undefined}
      passwordError={
        failure?.field === "password" ? failure.message : undefined
      }
      formError={failure?.field === "form" ? failure.message : undefined}
    />
  );
}

export default function AdminLoginPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <div className="grid min-h-screen bg-cream text-ink lg:grid-cols-2">
      <aside className="flex flex-col justify-between gap-12 bg-forest px-6 py-8 text-cream lg:px-16 lg:py-14">
        <AdminBrand />
        <div className="hidden lg:block">
          <p className="text-xs font-semibold uppercase tracking-[.22em] text-[#e0e6d9]">
            Préserver · Documenter · Transmettre
          </p>
          <p className="mt-6 font-serif text-6xl leading-[1.1] tracking-tight">
            La mémoire se cultive <em>ensemble.</em>
          </p>
          <p className="mt-8 max-w-md text-lg leading-8 text-[#e0e6d9]">
            Un espace dédié à celles et ceux qui prennent soin de notre
            patrimoine culinaire.
          </p>
        </div>
      </aside>
      <main className="flex items-center px-6 py-12 lg:px-16">
        <div className="mx-auto w-full max-w-lg">
          <p className="text-xs font-semibold uppercase tracking-[.22em] text-clay-text">
            SaveurCongo · Équipe éditoriale
          </p>
          <h1 className="mt-4 font-serif text-4xl lg:text-5xl">
            Espace d&apos;administration
          </h1>
          <p className="mt-4 text-sm text-muted">
            Accès réservé aux Rédacteurs, Modérateurs et Administrateurs.
          </p>
          <Suspense>
            <Form searchParams={searchParams} />
          </Suspense>
        </div>
      </main>
    </div>
  );
}
