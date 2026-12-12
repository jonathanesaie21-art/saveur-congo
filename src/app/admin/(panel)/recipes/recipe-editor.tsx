"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Button,
  Field,
  Notice,
  Select,
  StatusBadge,
  TextArea,
  TextInput,
} from "@/components/ui";
import type { ApiError, RecipeStatus } from "@/lib/contracts";
import type { RecipeEditorView } from "@/features/recipes-admin/recipe-admin";

type Flags = {
  canEdit: boolean;
  canSubmit: boolean;
  canPublish: boolean;
  canUnpublish: boolean;
};
type Form = Omit<
  RecipeEditorView,
  "id" | "slug" | "status" | "publishedAt" | "updatedAt"
>;

const EMPTY: Form = {
  name: "",
  description: "",
  categoryId: "",
  history: "",
  ingredients: [],
  steps: [],
  sources: [],
};
const FIELD_LABELS: Record<string, string> = {
  name: "Nom",
  description: "Description",
  categoryId: "Catégorie",
  sources: "Sources",
  media: "Photographies",
  ingredients: "Ingrédients",
  steps: "Préparation",
};
const SOURCE_TYPES = [
  { value: "ECRITE", label: "Source écrite" },
  { value: "TEMOIGNAGE", label: "Témoignage" },
  { value: "TERRAIN", label: "Enquête de terrain" },
];

async function call(method: string, url: string, body?: unknown) {
  const response = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = (await response.json().catch(() => null)) as
    | (RecipeEditorView & ApiError)
    | null;
  return { ok: response.ok, status: response.status, json };
}

export function RecipeEditor({
  initial,
  categories,
  flags,
}: {
  initial: RecipeEditorView | null;
  categories: { id: string; name: string }[];
  flags: Flags;
}) {
  const router = useRouter();
  const [form, setForm] = useState<Form>(
    initial
      ? {
          name: initial.name,
          description: initial.description,
          categoryId: initial.categoryId,
          history: initial.history,
          ingredients: initial.ingredients,
          steps: initial.steps,
          sources: initial.sources,
        }
      : { ...EMPTY, categoryId: categories[0]?.id ?? "" },
  );
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [message, setMessage] = useState<string>();
  const status: RecipeStatus = initial?.status ?? "BROUILLON";
  const disabled = !flags.canEdit || busy;
  const set = <K extends keyof Form>(key: K, value: Form[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  function fail(response: Awaited<ReturnType<typeof call>>) {
    const error = response.json?.error;
    const fields = error?.fields
      ? Object.entries(error.fields).map(
          ([k, v]) => `${FIELD_LABELS[k] ?? k} : ${v}`,
        )
      : [];
    setErrors(
      fields.length
        ? fields
        : [
            error?.message ??
              "Une erreur est survenue. Vos saisies sont conservées.",
          ],
    );
    if (response.status === 409) router.refresh();
  }

  /** Enregistre (création ou modification) ; renvoie l'identifiant de la fiche ou null en cas d'échec. */
  async function save(): Promise<string | null> {
    const body = {
      ...form,
      sources: form.sources.map((s) => ({
        ...(s.id ? { id: s.id } : {}),
        type: s.type,
        title: s.title,
        reference: s.reference,
      })),
    };
    const response = initial
      ? await call("PATCH", `/api/v1/admin/recipes/${initial.id}`, body)
      : await call("POST", "/api/v1/admin/recipes", body);
    if (!response.ok) {
      fail(response);
      return null;
    }
    return response.json!.id;
  }

  async function run(kind: "save" | "submit" | "publish" | "unpublish") {
    setBusy(true);
    setErrors([]);
    setMessage(undefined);
    try {
      let id = initial?.id ?? null;
      if (flags.canEdit && kind !== "unpublish") {
        id = await save();
        if (!id) return;
      }
      if (kind === "save") {
        setMessage("Fiche enregistrée.");
        if (!initial) router.replace(`/admin/recipes/${id}`);
        else router.refresh();
        return;
      }
      const response = await call(
        "POST",
        `/api/v1/admin/recipes/${id}/${kind}`,
      );
      if (!response.ok) return fail(response);
      setMessage(
        {
          submit: "Fiche transmise pour validation.",
          publish: "Fiche publiée.",
          unpublish: "Fiche dépubliée (retour en brouillon).",
        }[kind],
      );
      router.replace(`/admin/recipes/${id}`);
      router.refresh();
    } catch {
      setErrors([
        "Connexion impossible. Vos saisies sont conservées : réessayez.",
      ]);
    } finally {
      setBusy(false);
    }
  }

  const categoryName = categories.find((c) => c.id === form.categoryId)?.name;

  return (
    <>
      <Link
        href="/admin/recipes"
        className="text-sm underline underline-offset-4"
      >
        ← Retour aux fiches
      </Link>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <h1 className="font-serif text-4xl lg:text-5xl">
          {initial ? initial.name : "Nouvelle fiche"}
        </h1>
        {initial && <StatusBadge status={status} />}
      </div>
      {!flags.canEdit && initial && (
        <p className="mt-3 text-sm text-muted">
          {status === "PUBLIEE"
            ? "Fiche publiée : dépubliez-la pour la modifier."
            : "Cette fiche est en attente de validation : seul l'Administrateur peut la modifier."}
        </p>
      )}

      <div className="mt-6 space-y-3" aria-live="polite">
        {message && (
          <Notice onDismiss={() => setMessage(undefined)}>{message}</Notice>
        )}
        {errors.length > 0 && (
          <Notice tone="error" onDismiss={() => setErrors([])}>
            <ul className="list-disc pl-5">
              {errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </Notice>
        )}
      </div>

      <div className="mt-8 grid gap-8 xl:grid-cols-[1fr_420px]">
        <form
          className="space-y-6 rounded-sm border border-forest/10 bg-white p-6"
          onSubmit={(e) => {
            e.preventDefault();
            void run("save");
          }}
        >
          <fieldset disabled={disabled} className="space-y-6">
            <Field label="Nom de la fiche" required>
              <TextInput
                value={form.name}
                maxLength={120}
                onChange={(e) => set("name", e.target.value)}
              />
            </Field>
            <Field label="Catégorie" required>
              <Select
                value={form.categoryId}
                onChange={(e) => set("categoryId", e.target.value)}
                options={categories.map((c) => ({
                  value: c.id,
                  label: c.name,
                }))}
              />
            </Field>
            <Field label="Description" required>
              <TextArea
                rows={4}
                value={form.description}
                maxLength={5000}
                onChange={(e) => set("description", e.target.value)}
              />
            </Field>
            <Field label="Histoire et contexte">
              <TextArea
                rows={4}
                value={form.history}
                maxLength={5000}
                onChange={(e) => set("history", e.target.value)}
              />
            </Field>

            <section aria-labelledby="ing">
              <h2 id="ing" className="font-serif text-2xl">
                Ingrédients
              </h2>
              {form.ingredients.map((i, n) => (
                <div
                  key={n}
                  className="mt-3 grid grid-cols-2 items-end gap-2 sm:grid-cols-[1fr_90px_90px_auto]">
                   <label className="col-span-2 text-sm sm:col-span-1">
                    Nom
                    <TextInput
                      value={i.name}
                      onChange={(e) =>
                        set(
                          "ingredients",
                          form.ingredients.map((x, k) =>
                            k === n ? { ...x, name: e.target.value } : x,
                          ),
                        )
                      }
                    />
                  </label>
                  <label className="text-sm">
                    Quantité
                    <TextInput
                      value={i.quantity}
                      onChange={(e) =>
                        set(
                          "ingredients",
                          form.ingredients.map((x, k) =>
                            k === n ? { ...x, quantity: e.target.value } : x,
                          ),
                        )
                      }
                    />
                  </label>
                  <label className="text-sm">
                    Unité
                    <TextInput
                      value={i.unit}
                      onChange={(e) =>
                        set(
                          "ingredients",
                          form.ingredients.map((x, k) =>
                            k === n ? { ...x, unit: e.target.value } : x,
                          ),
                        )
                      }
                    />
                  </label>
                  <Button
                    variant="outline"
                    aria-label={`Retirer l'ingrédient ${n + 1}`}
                    onClick={() =>
                      set(
                        "ingredients",
                        form.ingredients.filter((_, k) => k !== n),
                      )
                    }
                  >
                    ×
                  </Button>
                </div>
              ))}
              <Button
                variant="outline"
                className="mt-3"
                onClick={() =>
                  set("ingredients", [
                    ...form.ingredients,
                    { name: "", quantity: "", unit: "" },
                  ])
                }
              >
                + Ajouter un ingrédient
              </Button>
            </section>

            <section aria-labelledby="stp">
              <h2 id="stp" className="font-serif text-2xl">
                Préparation
              </h2>
              {form.steps.map((s, n) => (
                <div key={n} className="mt-3 flex items-start gap-2">
                  <label className="flex-1 text-sm">
                    Étape {n + 1}
                    <TextArea
                      rows={2}
                      value={s}
                      onChange={(e) =>
                        set(
                          "steps",
                          form.steps.map((x, k) =>
                            k === n ? e.target.value : x,
                          ),
                        )
                      }
                    />
                  </label>
                  <Button
                    variant="outline"
                    className="mt-7"
                    aria-label={`Retirer l'étape ${n + 1}`}
                    onClick={() =>
                      set(
                        "steps",
                        form.steps.filter((_, k) => k !== n),
                      )
                    }
                  >
                    ×
                  </Button>
                </div>
              ))}
              <Button
                variant="outline"
                className="mt-3"
                onClick={() => set("steps", [...form.steps, ""])}
              >
                + Ajouter une étape
              </Button>
            </section>

            <section aria-labelledby="src">
              <h2 id="src" className="font-serif text-2xl">
                Sources
              </h2>
              {form.sources.map((s, n) => (
                <div
                  key={n}
                  className="mt-3 grid gap-2 border-l-2 border-forest/20 pl-3 sm:grid-cols-[170px_1fr_1fr_auto] sm:items-end"
                >
                  <label className="text-sm">
                    Type
                    <Select
                      value={s.type}
                      options={SOURCE_TYPES}
                      onChange={(e) =>
                        set(
                          "sources",
                          form.sources.map((x, k) =>
                            k === n
                              ? { ...x, type: e.target.value as typeof s.type }
                              : x,
                          ),
                        )
                      }
                    />
                  </label>
                  <label className="text-sm">
                    Titre
                    <TextInput
                      value={s.title}
                      onChange={(e) =>
                        set(
                          "sources",
                          form.sources.map((x, k) =>
                            k === n ? { ...x, title: e.target.value } : x,
                          ),
                        )
                      }
                    />
                  </label>
                  <label className="text-sm">
                    Référence
                    <TextInput
                      value={s.reference}
                      onChange={(e) =>
                        set(
                          "sources",
                          form.sources.map((x, k) =>
                            k === n ? { ...x, reference: e.target.value } : x,
                          ),
                        )
                      }
                    />
                  </label>
                  <Button
                    variant="outline"
                    aria-label={`Retirer la source ${n + 1}`}
                    onClick={() =>
                      set(
                        "sources",
                        form.sources.filter((_, k) => k !== n),
                      )
                    }
                  >
                    ×
                  </Button>
                </div>
              ))}
              <Button
                variant="outline"
                className="mt-3"
                onClick={() =>
                  set("sources", [
                    ...form.sources,
                    { id: "", type: "ECRITE", title: "", reference: "" },
                  ])
                }
              >
                + Ajouter une source
              </Button>
            </section>
          </fieldset>

          <div className="flex flex-wrap gap-3 border-t border-forest/10 pt-6">
            {flags.canEdit && (
              <Button type="submit" variant="outline" disabled={busy}>
                {busy ? "Enregistrement…" : "Enregistrer"}
              </Button>
            )}
            {flags.canSubmit && (
              <Button disabled={busy} onClick={() => void run("submit")}>
                Transmettre pour validation
              </Button>
            )}
            {flags.canPublish && (
              <Button disabled={busy} onClick={() => void run("publish")}>
                Publier la fiche
              </Button>
            )}
            {flags.canUnpublish && (
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => void run("unpublish")}
              >
                Dépublier
              </Button>
            )}
          </div>
          <p className="text-xs leading-5 text-muted">
            Avant transmission ou publication : nom, description, catégorie, au
            moins une source et droits des photographies déclarés.
          </p>
        </form>

        <aside
          aria-label="Prévisualisation"
          className="h-fit rounded-sm border border-forest/10 bg-paper p-6"
        >
          <p className="text-xs font-semibold uppercase tracking-[.22em] text-clay-text">
            Prévisualisation
          </p>
          <p className="mt-3 text-xs uppercase tracking-widest text-muted">
            {categoryName}
          </p>
          <h2 className="mt-1 font-serif text-3xl">
            {form.name || "Nom de la fiche"}
          </h2>
          <p className="mt-3 whitespace-pre-line leading-7">
            {form.description || (
              <span className="text-muted">Description à rédiger.</span>
            )}
          </p>
          {form.ingredients.some((i) => i.name) && (
            <>
              <h3 className="mt-6 font-serif text-xl">Ingrédients</h3>
              <ul className="mt-2 list-disc pl-5 text-sm leading-6">
                {form.ingredients
                  .filter((i) => i.name)
                  .map((i, n) => (
                    <li key={n}>
                      {[i.quantity, i.unit, i.name].filter(Boolean).join(" ")}
                    </li>
                  ))}
              </ul>
            </>
          )}
          {form.steps.some(Boolean) && (
            <>
              <h3 className="mt-6 font-serif text-xl">Préparation</h3>
              <ol className="mt-2 list-decimal pl-5 text-sm leading-6">
                {form.steps.filter(Boolean).map((s, n) => (
                  <li key={n}>{s}</li>
                ))}
              </ol>
            </>
          )}
          {form.sources.some((s) => s.title) && (
            <>
              <h3 className="mt-6 font-serif text-xl">Sources</h3>
              <ul className="mt-2 list-disc pl-5 text-sm leading-6">
                {form.sources
                  .filter((s) => s.title)
                  .map((s, n) => (
                    <li key={n}>
                      {s.title}
                      {s.reference && ` — ${s.reference}`}
                    </li>
                  ))}
              </ul>
            </>
          )}
        </aside>
      </div>
    </>
  );
}
