import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { auth } from "@/auth";
import { Eyebrow } from "@/components/ui/Feedback";
import { SEARCH_KEEP, SEARCH_RETENTION_DAYS } from "@/features/account/account";
import { getAccount, getPasswordHash } from "@/features/account/account-queries";
import {
  ClearSearchesForm,
  LinkContributionForm,
  PasswordForm,
  PreferencesForm,
  ProfileForm,
  SetPasswordForm,
} from "./account-forms";

export const metadata = { title: "Mon compte | SaveurCongo" };

const when = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Brazzaville" });

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-5 border border-forest/20 bg-paper p-6 text-ink md:p-8">
      <h2 className="font-serif text-2xl">{title}</h2>
      {children}
    </section>
  );
}

async function Account() {
  await connection(); // lecture en base : rendu à chaque requête
  const user = (await auth())?.user;
  if (user?.kind !== "member" || !user.id) redirect("/connexion?callbackUrl=%2Fcompte");
  const account = await getAccount(user.id);
  if (!account) redirect("/connexion");
  const hasPassword = !!(await getPasswordHash(user.id));

  return (
    <div className="mt-10 space-y-8">
      <Panel title="Mon profil">
        <ProfileForm firstName={account.firstName} lastName={account.lastName} />
        <p className="text-sm text-muted">
          Adresse e-mail : <strong className="text-ink">{account.email}</strong>. Le changement d’adresse sera bientôt
          disponible.
        </p>
      </Panel>

      <Panel title="Mot de passe">
        {!hasPassword ? (
          <>
          <p className="text-sm leading-6">Votre compte utilise la connexion Google : il n’a pas de mot de passe sur ce site.</p>
          <SetPasswordForm />
          </>
        ) : (
          <PasswordForm />
        )}
      </Panel>

      <Panel title="Mes contributions">
        <p className="text-sm leading-6">
          Contributions rattachées à votre compte : <strong>{account.contributions}</strong>. Les nouvelles contributions
          envoyées une fois connecté(e) s’y ajoutent automatiquement.{" "}
          <Link href="/suivi" className="underline underline-offset-4">
            Suivre une contribution
          </Link>
        </p>
        <h3 className="text-sm font-semibold">Rattacher une ancienne contribution</h3>
        <LinkContributionForm />
      </Panel>

      <Panel title="Préférences">
        <PreferencesForm notifyNewRecipes={account.notifyNewRecipes} recordSearches={account.recordSearches} />
      </Panel>

      <Panel title="Historique de mes recherches">
        {account.searches.length === 0 ? (
          <p className="text-sm text-muted">
            {account.recordSearches ? "Aucune recherche pour le moment." : "L’historique est désactivé dans vos préférences."}
          </p>
        ) : (
          <>
            <ul className="divide-y divide-forest/10 text-sm">
              {account.searches.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <Link href={`/plats?query=${encodeURIComponent(s.query)}`} className="font-medium underline underline-offset-4">
                    {s.query}
                  </Link>
                  <time dateTime={s.createdAt.toISOString()} className="text-xs text-muted">
                    {when.format(s.createdAt)}
                  </time>
                </li>
              ))}
            </ul>
            <p className="text-xs text-muted">
              Conservées {SEARCH_RETENTION_DAYS} jours, {SEARCH_KEEP} recherches au maximum, visibles par vous seul.
            </p>
            <ClearSearchesForm />
          </>
        )}
      </Panel>
    </div>
  );
}

export default function ComptePage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-14">
      <Eyebrow>Votre espace</Eyebrow>
      <h1 className="font-serif text-5xl">Mon compte</h1>
      <Suspense fallback={<p className="mt-10 text-sm text-muted">Chargement…</p>}>
        <Account />
      </Suspense>
    </main>
  );
}