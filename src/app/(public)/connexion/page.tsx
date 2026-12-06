import { Suspense } from "react";
import { LoginForm } from "./login-form";

export const metadata = { title: "Connexion | SaveurCongo" };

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

export default function ConnexionPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <main className="mx-auto w-full max-w-md px-4 py-16">
      <h1 className="text-2xl font-semibold">Connexion</h1>
      <p className="mt-2 text-sm text-muted">
        Espace réservé aux Rédacteurs, Modérateurs et Administrateurs.
      </p>
      <Suspense>
        <Form searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
