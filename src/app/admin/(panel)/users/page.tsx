import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { auth } from "@/auth";
import { listUsers } from "@/features/users/users-queries";
import { can } from "@/lib/permissions";
import { UsersManager } from "./users-manager";

export const metadata = { title: "Utilisateurs et rôles | SaveurCongo" };

export default function UsersPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Chargement…</p>}>
      <UsersContent />
    </Suspense>
  );
}

async function UsersContent() {
  await connection();
  if (!can((await auth())?.user?.role, "users.manage")) redirect("/admin");
  const users = await listUsers();
  return (
    <>
      <p className="text-xs font-semibold uppercase tracking-[.22em] text-clay-text">
        Patrimoine culinaire · Gestion éditoriale
      </p>
      <h1 className="mt-3 font-serif text-4xl lg:text-5xl">
        Utilisateurs et rôles
      </h1>
      <UsersManager users={users} />
    </>
  );
}
