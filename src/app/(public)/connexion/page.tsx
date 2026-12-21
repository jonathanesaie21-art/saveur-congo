import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { auth, googleEnabled } from "@/auth";
import { GENERIC_PAGE_ERROR, PAGE_NOTICES } from "@/features/members/members";
import { AuthShell } from "./auth-shell";
import { LoginForm } from "./auth-forms";

export const metadata = {
  title: "Se connecter | SaveurCongo",
  robots: { index: false },
};

type SearchParams = Promise<{
  callbackUrl?: string;
  erreur?: string;
  error?: string;
  email?: string;
}>;

async function LoginContent({ searchParams }: { searchParams: SearchParams }) {
  await connection();

  const { callbackUrl, erreur, error, email } = await searchParams;

  // Déjà connecté : inutile de montrer le formulaire.
  const session = await auth();
  if (session?.user?.id) redirect(session.user.role ? "/admin" : "/");

  const code = erreur ?? error;
  const notice = code
    ? Object.hasOwn(PAGE_NOTICES, code)
      ? PAGE_NOTICES[code]
      : GENERIC_PAGE_ERROR
    : undefined;
  const target =
    callbackUrl?.startsWith("/") && !callbackUrl.startsWith("//")
      ? callbackUrl
      : "/";

  return (
    <AuthShell active="connexion" notice={notice}>
      <LoginForm
        googleEnabled={googleEnabled()}
        callbackUrl={target}
        defaultEmail={email?.slice(0, 200)}
      />
    </AuthShell>
  );
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense>
      <LoginContent searchParams={searchParams} />
    </Suspense>
  );
}
