import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { currentStaff } from "@/features/settings/current-staff";
import { buildEmailChangedNotice } from "@/features/settings/settings";
import { confirmEmailChange } from "@/features/settings/settings-queries";
import { Notice } from "@/components/ui";
import { buttonClasses } from "@/components/ui/Button";
import { sendMail } from "@/server/mail";

export const metadata = {
  title: "Confirmation de l'e-mail | SaveurCongo",
  robots: { index: false, follow: false },
};

const MESSAGES = {
  invalid: "Ce lien n'est pas valide, ou il appartient à un autre compte. Refaites la demande depuis Paramètres.",
  expired: "Ce lien a expiré. Refaites la demande depuis Paramètres.",
  taken: "Cette adresse est déjà utilisée par un autre compte. Choisissez-en une autre.",
} as const;

async function Confirmation({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  await connection();
  const { token = "" } = await searchParams;
  const account = await currentStaff();
  if (!account) redirect(`/connexion?callbackUrl=${encodeURIComponent(`/admin/settings/confirmer?token=${token}`)}`);

  const outcome = await confirmEmailChange(account, token);
  if (outcome.kind === "ok") {
    // Prévient l'ancienne adresse (au cas où la demande ne viendrait pas du titulaire).
    try {
      await sendMail({
        to: outcome.oldEmail,
        ...buildEmailChangedNotice({ firstName: account.firstName, newEmail: outcome.newEmail }),
      });
    } catch (error) {
      console.error("[paramètres] avis à l'ancienne adresse impossible :", error);
    }
  }

  return (
    <>
      <h1 className="font-serif text-4xl">Confirmation de l&apos;e-mail</h1>
      <div className="mt-6 max-w-xl">
        {outcome.kind === "ok" ? (
          <Notice>Votre adresse est maintenant {outcome.newEmail}. Utilisez-la à votre prochaine connexion.</Notice>
        ) : (
          <Notice tone="error">{MESSAGES[outcome.kind]}</Notice>
        )}
      </div>
      <Link href="/admin/settings" className={buttonClasses("outline", false, "mt-6")}>
        Retour aux paramètres
      </Link>
    </>
  );
}

export default function ConfirmEmailPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Vérification…</p>}>
      <Confirmation searchParams={searchParams} />
    </Suspense>
  );
}
