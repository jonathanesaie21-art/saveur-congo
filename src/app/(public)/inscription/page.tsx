import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { auth, googleEnabled } from "@/auth";
import { AuthShell } from "../connexion/auth-shell";
import { RegisterForm } from "../connexion/auth-forms";

export const metadata = {
  title: "S'inscrire | SaveurCongo",
  robots: { index: false },
};

async function RegisterContent() {
  await connection();
  const session = await auth();
  if (session?.user?.id) redirect(session.user.role ? "/admin" : "/");
  return (
    <AuthShell active="inscription">
      <RegisterForm googleEnabled={googleEnabled()} />
    </AuthShell>
  );
}

export default function RegisterPage() {
  return (
    <Suspense>
      <RegisterContent />
    </Suspense>
  );
}
