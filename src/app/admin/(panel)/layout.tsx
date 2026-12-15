import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { auth } from "@/auth";
import { AdminShell, adminNavFor } from "@/components/admin";
import { staffFromSession } from "@/features/settings/current-staff";
import { ROLE_LABELS } from "@/lib/contracts";
import { can, type Section } from "@/lib/permissions";
import { prisma } from "@/server/db";
import { logout } from "../login/actions";

export const metadata = {
  title: "Administration | SaveurCongo",
  robots: { index: false, follow: false },
};

/** Une base arrêtée ne doit pas empêcher d'afficher l'administration. */
async function pendingCounts(canReview: boolean) {
  if (!canReview) return {};
  try {
    const [contributions, reports] = await Promise.all([
      prisma.contribution.count({
        where: { status: { in: ["SOUMISE", "EN_REVISION"] } },
      }),
      prisma.feedback.count({ where: { status: "SIGNALEMENT_EN_ATTENTE" } }),
    ]);
    return { contributions, reports };
  } catch (error) {
    console.error("[admin] compteurs indisponibles :", error);
    return {};
  }
}

async function AdminFrame({ children }: { children: ReactNode }) {
  await connection();
  // Le proxy filtre déjà : seconde barrière.
  const session = await auth();
  if (!session?.user?.role) redirect("/connexion");

  // Relecture en base : compte suspendu, rôle changé ou mot de passe changé depuis la connexion.
  const account = await staffFromSession(session.user);
  if (!account) redirect("/api/session-expiree");
  const role = account.role;
  const { name, email } = account;

  const counts = await pendingCounts(can(role, "contribution.review"));
  const badges: Partial<Record<Section, number>> = {
    contributions: counts.contributions,
    reports: counts.reports,
  };
  const total = (counts.contributions ?? 0) + (counts.reports ?? 0);
  const items = adminNavFor(role, badges);
  const notificationTarget = items.find(
    (item) => item.slug === "contributions" || item.slug === "reports",
  );

  return (
    <AdminShell
      items={items}
      userName={name || email || "Utilisateur"}
      roleLabel={ROLE_LABELS[role]}
      notificationCount={notificationTarget ? total : undefined}
      notificationHref={
        notificationTarget ? `/admin/${notificationTarget.slug}` : undefined
      }
      logoutAction={logout}
    >
      {children}
    </AdminShell>
  );
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<p className="p-10 text-sm text-muted">Chargement…</p>}>
      <AdminFrame>{children}</AdminFrame>
    </Suspense>
  );
}
