import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { currentStaff } from "@/features/settings/current-staff";
import { ROLE_LABELS } from "@/lib/contracts";
import { EmailForm, PasswordForm, ProfileForm } from "./settings-forms";

export const metadata = { title: "Paramètres | SaveurCongo" };

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border border-forest/15 bg-white p-6 lg:p-8">
      <h2 className="font-serif text-2xl">{title}</h2>
      <div className="mt-5 max-w-xl">{children}</div>
    </section>
  );
}

async function SettingsContent() {
  await connection(); // la session se lit à chaque requête
  const account = await currentStaff();
  if (!account) redirect("/connexion");

  return (
    <>
      <p className="text-xs font-semibold uppercase tracking-[.22em] text-clay-text">
        Patrimoine culinaire · Gestion éditoriale
      </p>
      <h1 className="mt-3 font-serif text-4xl lg:text-5xl">Paramètres</h1>
      <p className="mt-4 text-muted">
        {account.name} · {ROLE_LABELS[account.role]}. Vous seul pouvez modifier ces informations ; chaque changement est inscrit dans{" "}
        <Link href="/admin/history" className="underline underline-offset-4 hover:text-forest">
          l&apos;historique
        </Link>
        .
      </p>
      <div className="mt-8 grid gap-6">
        <Card title="Prénom et nom">
          <ProfileForm firstName={account.firstName} lastName={account.lastName} />
        </Card>
        <Card title="Adresse e-mail">
          <EmailForm currentEmail={account.email} />
        </Card>
        <Card title="Mot de passe">
          <PasswordForm />
        </Card>
      </div>
    </>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Chargement…</p>}>
      <SettingsContent />
    </Suspense>
  );
}
