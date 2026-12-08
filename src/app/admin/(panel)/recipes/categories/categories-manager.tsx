"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Notice, TextInput } from "@/components/ui";
import type { ApiError } from "@/lib/contracts";

type Category = {
  id: string;
  name: string;
  description: string;
  usage: number;
};

export function CategoriesManager({ categories }: { categories: Category[] }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(
    null,
  );
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function send(method: string, url: string, body?: unknown) {
    setBusy(true);
    setError(undefined);
    try {
      const response = await fetch(url, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      if (response.ok) {
        router.refresh();
        return true;
      }
      const json = (await response.json().catch(() => null)) as ApiError | null;
      setError(
        json?.error.fields
          ? Object.values(json.error.fields).join(" ")
          : (json?.error.message ?? "Une erreur est survenue."),
      );
      return false;
    } catch {
      setError("Connexion impossible. Réessayez.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-8 rounded-sm border border-forest/10 bg-white p-6">
      <div aria-live="polite" className="mb-4">
        {error && (
          <Notice tone="error" onDismiss={() => setError(undefined)}>
            {error}
          </Notice>
        )}
      </div>
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await send("POST", "/api/v1/admin/categories", { name }))
            setName("");
        }}
      >
        <label className="min-w-64 flex-1 text-sm font-medium">
          Nouvelle catégorie
          <TextInput
            value={name}
            maxLength={80}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <Button type="submit" disabled={busy || !name.trim()}>
          Ajouter
        </Button>
      </form>

      <ul className="mt-6 divide-y divide-forest/10">
        {categories.map((c) => (
          <li
            key={c.id}
            className="flex flex-wrap items-center justify-between gap-3 py-4"
          >
            {editing?.id === c.id ? (
              <form
                className="flex flex-1 flex-wrap items-center gap-3"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (
                    await send("PATCH", `/api/v1/admin/categories/${c.id}`, {
                      name: editing.name,
                      description: c.description,
                    })
                  )
                    setEditing(null);
                }}
              >
                <label className="min-w-56 flex-1 text-sm">
                  <span className="sr-only">Nom de la catégorie</span>
                  <TextInput
                    value={editing.name}
                    maxLength={80}
                    onChange={(e) =>
                      setEditing({ id: c.id, name: e.target.value })
                    }
                  />
                </label>
                <Button type="submit" disabled={busy || !editing.name.trim()}>
                  Enregistrer
                </Button>
                <Button variant="outline" onClick={() => setEditing(null)}>
                  Annuler
                </Button>
              </form>
            ) : (
              <>
                <div>
                  <p className="font-semibold">{c.name}</p>
                  <p className="text-xs text-muted">{c.usage} utilisation(s)</p>
                </div>
                <div className="flex gap-3">
                  <Button
                    variant="outline"
                    onClick={() => setEditing({ id: c.id, name: c.name })}
                  >
                    Renommer
                  </Button>
                  <Button
                    variant="outline"
                    disabled={busy}
                    onClick={() => {
                      if (
                        window.confirm(`Supprimer la catégorie « ${c.name} » ?`)
                      )
                        void send("DELETE", `/api/v1/admin/categories/${c.id}`);
                    }}
                  >
                    Supprimer
                  </Button>
                </div>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
