"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge, Button, Notice, Select } from "@/components/ui";
import { ROLE_LABELS, type ApiError, type Role } from "@/lib/contracts";
import {
  ASSIGNABLE_ROLES,
  ROLE_DESCRIPTIONS,
  type UserPatch,
  type UserView,
} from "@/features/users/users";

const ROLE_OPTIONS = ASSIGNABLE_ROLES.map((value) => ({
  value,
  label: ROLE_LABELS[value],
}));
const ROLE_ORDER: Role[] = ["REDACTEUR", "MODERATEUR", "ADMINISTRATEUR"];

export function UsersManager({ users }: { users: UserView[] }) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [busyId, setBusyId] = useState<string>();
  const active = users.filter((u) => u.enabled).length;

  async function update(user: UserView, patch: UserPatch) {
    setBusyId(user.id);
    setError(undefined);
    try {
      const response = await fetch(`/api/v1/admin/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!response.ok) {
        const json = (await response
          .json()
          .catch(() => null)) as ApiError | null;
        setError(json?.error.message ?? "Une erreur est survenue.");
      }
      router.refresh(); // recharge la liste (aussi après un refus : le select revient à la valeur réelle)
    } catch {
      setError("Connexion impossible. Réessayez.");
    } finally {
      setBusyId(undefined);
    }
  }

  return (
    <div className="mt-8 rounded-sm border border-forest/10 bg-white p-6 md:p-8">
      <div aria-live="polite" className="mb-4">
        {error && (
          <Notice tone="error" onDismiss={() => setError(undefined)}>
            {error}
          </Notice>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-2xl">L&apos;équipe SaveurCongo</h2>
        <Badge>
          {active} accès actif{active > 1 ? "s" : ""}
        </Badge>
      </div>
      <p className="mt-3 text-sm text-muted">
        Un seul Administrateur. Son rôle et son accès ne peuvent pas être
        réattribués.
      </p>

      <ul className="mt-6 divide-y divide-forest/10 border-t border-forest/10">
        {users.map((user) => {
          const busy = busyId === user.id;
          return (
            <li
              key={user.id}
              className="flex flex-wrap items-center justify-between gap-4 py-5"
            >
              <div>
                <p className="font-semibold">{user.name}</p>
                <p className="text-sm text-muted">{user.email}</p>
                {!user.enabled && (
                  <p className="mt-2">
                    <Badge tone="warning">Accès suspendu</Badge>
                  </p>
                )}
              </div>

              {user.role === "ADMINISTRATEUR" ? (
                <Badge tone="success">
                  Administrateur unique · Accès protégé
                </Badge>
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  <div className="w-44">
                    <Select
                      aria-label={`Rôle de ${user.name}`}
                      value={user.role}
                      options={ROLE_OPTIONS}
                      disabled={busy}
                      className="mt-0"
                      onChange={(e) =>
                        void update(user, { role: e.target.value as Role })
                      }
                    />
                  </div>
                  <Button
                    variant="outline"
                    disabled={busy}
                    onClick={() => {
                      if (
                        user.enabled &&
                        !window.confirm(
                          `Suspendre l'accès de ${user.name} ? Il ne pourra plus se connecter.`,
                        )
                      )
                        return;
                      void update(user, { enabled: !user.enabled });
                    }}
                  >
                    {user.enabled ? "Suspendre l'accès" : "Réactiver l'accès"}
                  </Button>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <dl className="mt-6 grid gap-6 border-t border-forest/20 pt-6 md:grid-cols-3">
        {ROLE_ORDER.map((role) => (
          <div key={role}>
            <dt className="font-serif text-xl">{ROLE_LABELS[role]}</dt>
            <dd className="mt-2 text-sm leading-6 text-muted">
              {ROLE_DESCRIPTIONS[role]}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
