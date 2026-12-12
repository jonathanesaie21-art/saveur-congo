"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ContributionTypePicker } from "@/components/domain/ContributionTypePicker";
import { SubmissionReceipt } from "@/components/domain/SubmissionReceipt";
import { Button } from "@/components/ui/Button";
import {
  Checkbox,
  Field,
  FileInput,
  Select,
  TextArea,
  TextInput,
} from "@/components/ui/Field";
import { Notice, Stepper } from "@/components/ui/Feedback";
import {
  CONTRIBUTION_TYPE_LABELS,
  type ApiError,
  type Category,
  type ContributionCreated,
  type ContributionType,
} from "@/lib/contracts";
import {
  LIMITS,
  REVIEW_STEP,
  SOURCE_LABELS,
  STEPS,
  TYPE_COPY,
  emptySource,
  initialState,
  remapFields,
  requiresRecipeParts,
  showsRecipeParts,
  stepOfField,
  toRequest,
  validateStep,
  type FormState,
  type SourceType,
} from "@/features/contributions/form-model";

const HTTP_MESSAGES: Record<number, string> = {
  413: "Contribution trop volumineuse. Raccourcissez les textes.",
  415: "Envoi impossible. Rechargez la page et réessayez.",
  429: "Trop de demandes. Réessayez dans quelques minutes.",
};
const UPLOAD_ERRORS: Record<number, string> = {
  413: "La photographie dépasse 2 Mo.",
  415: "Format non autorisé : envoyez une image JPEG, PNG ou WebP.",
  429: "Trop d'envois. Réessayez dans quelques minutes.",
};
const GENERIC_ERROR =
  "Une erreur est survenue. Vos réponses sont conservées : réessayez dans un instant.";
const NETWORK_ERROR =
  "Connexion impossible. Vérifiez votre réseau : vos réponses sont conservées.";

const removeAt = <T,>(list: T[], index: number) =>
  list.filter((_, i) => i !== index);
const replaceAt = <T,>(list: T[], index: number, value: T) =>
  list.map((item, i) => (i === index ? value : item));
const SOURCE_OPTIONS = (Object.keys(SOURCE_LABELS) as SourceType[]).map(
  (value) => ({ value, label: SOURCE_LABELS[value] }),
);

function ListError({ message }: { message?: string }) {
  return message ? (
    <p role="alert" className="mt-2 text-sm text-danger">
      {message}
    </p>
  ) : null;
}

export function ContributionForm() {
  const router = useRouter();
  const [state, setState] = useState<FormState>(initialState);
  const [started, setStarted] = useState(false); // le formulaire reste caché tant qu'on n'a pas cliqué sur « Continuer »
  const [step, setStep] = useState(0); // étapes 0 à 2
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState("");
  const [categories, setCategories] = useState<Category[]>([]);
  const [pending, setPending] = useState(false);
  // Le secret reste uniquement en mémoire, le temps de la page : rien n'est stocké dans le navigateur.
  const [receipt, setReceipt] = useState<ContributionCreated | null>(null);
  // Envoi des photographies (type « photographie ») : chaque fichier part tout de suite vers /api/v1/media.
  const [photoRights, setPhotoRights] = useState(false);
  const [photoAuthor, setPhotoAuthor] = useState("");
  const [photoCaption, setPhotoCaption] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [fileKey, setFileKey] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const honeypotRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/v1/categories")
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (json: { data?: Category[] } | null) =>
          active && json?.data && setCategories(json.data),
      )
      .catch(() => {}); // la catégorie est facultative : le formulaire fonctionne sans
    return () => {
      active = false;
    };
  }, []);

  const set = (patch: Partial<FormState>, ...cleared: string[]) => {
    setState((s) => ({ ...s, ...patch }));
    if (cleared.some((key) => key in errors)) {
      setErrors((e) =>
        Object.fromEntries(
          Object.entries(e).filter(([key]) => !cleared.includes(key)),
        ),
      );
    }
  };

  const clearPrefix = (prefix: string) =>
    setErrors((e) =>
      Object.fromEntries(
        Object.entries(e).filter(
          ([key]) => key !== prefix && !key.startsWith(`${prefix}.`),
        ),
      ),
    );

  /** Première erreur d'une liste (« ingredients » ou « ingredients.2.nom »). */
  const errorOf = (prefix: string) =>
    errors[prefix] ??
    Object.entries(errors).find(([key]) => key.startsWith(`${prefix}.`))?.[1];

  const uploadPhoto = async (file: File) => {
    setUploading(true);
    setUploadError("");
    try {
      const data = new FormData();
      data.set("file", file);
      data.set("declarationDroits", "true");
      if (photoAuthor.trim()) data.set("author", photoAuthor.trim());
      if (photoCaption.trim()) data.set("caption", photoCaption.trim());
      const res = await fetch("/api/v1/media", { method: "POST", body: data });
      const json = (await res.json().catch(() => null)) as {
        mediaId?: unknown;
        error?: { message?: string };
      } | null;
      if (res.status === 201 && typeof json?.mediaId === "string") {
        const item = { id: json.mediaId, name: file.name };
        setState((s) => ({ ...s, media: [...s.media, item] }));
        clearPrefix("mediaIds");
        setFileKey((k) => k + 1);
        return;
      }
      setUploadError(
        UPLOAD_ERRORS[res.status] ??
          json?.error?.message ??
          "L'envoi de la photographie a échoué.",
      );
      setFileKey((k) => k + 1);
    } catch {
      setUploadError(NETWORK_ERROR);
    } finally {
      setUploading(false);
    }
  };

  const startAgain = () => {
    setReceipt(null);
    setState(initialState());
    setErrors({});
    setBanner("");
    setStep(0);
    setStarted(false);
    setPhotoRights(false);
    setPhotoAuthor("");
    setPhotoCaption("");
    setUploadError("");
    window.scrollTo({ top: 0 });
  };

  const focusFirstError = () =>
    requestAnimationFrame(() =>
      formRef.current
        ?.querySelector<HTMLElement>('[aria-invalid="true"]')
        ?.focus(),
    );

  const go = (target: number) => {
    setStep(target);
    setBanner("");
    requestAnimationFrame(() => headingRef.current?.focus());
  };

  const showErrors = (
    found: Record<string, string>,
    message = "Corrigez les champs signalés pour continuer.",
  ) => {
    setErrors(found);
    setBanner(message);
    focusFirstError();
  };

  const next = () => {
    const found = validateStep(step, state);
    if (Object.keys(found).length) return showErrors(found);
    setErrors({});
    go(step + 1);
  };

  const submit = async () => {
    for (const s of [0, 1, REVIEW_STEP]) {
      const found = validateStep(s, state);
      if (Object.keys(found).length) {
        setStep(s);
        return showErrors(found);
      }
    }

    const { body, rows } = toRequest(state);
    setPending(true);
    setBanner("");
    try {
      const res = await fetch("/api/v1/contributions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, website: honeypotRef.current?.value ?? "" }),
      });
      if (res.status === 201) {
        setReceipt((await res.json()) as ContributionCreated);
        return;
      }
      const payload = (await res.json().catch(() => null)) as ApiError | null;
      const fields = payload?.error?.fields;
      if (
        (res.status === 400 || res.status === 422) &&
        fields &&
        Object.keys(fields).length
      ) {
        const mapped = remapFields(fields, rows);
        setStep(
          Math.min(
            ...Object.keys(mapped)
              .map(stepOfField)
              .map((n) => Math.max(n, 0)),
          ),
        );
        return showErrors(
          mapped,
          "Le serveur a refusé certains champs : corrigez-les puis renvoyez.",
        );
      }
      setBanner(HTTP_MESSAGES[res.status] ?? GENERIC_ERROR);
    } catch {
      setBanner(NETWORK_ERROR);
    } finally {
      setPending(false);
    }
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!started) {
      setStarted(true);
      setBanner("");
      requestAnimationFrame(() => headingRef.current?.focus());
    } else if (step < REVIEW_STEP) next();
    else if (!pending) void submit();
  };

  if (receipt) {
    return (
      <SubmissionReceipt
        submissionId={receipt.submissionId}
        trackingSecret={receipt.trackingSecret}
        onNew={startAgain}
        onTrack={() =>
          router.push(`/suivi?id=${encodeURIComponent(receipt.submissionId)}`)
        }
      />
    );
  }

  const copy = TYPE_COPY[state.type];
  const category = categories.find((c) => c.id === state.categorieId);
  const parts = toRequest(state).body;
  const isVariantGroup = state.type === "VARIANTE" || state.type === "APPELLATION";
  const ingredientsText = state.ingredients
    .map((i) => [i.quantite, i.unite, i.nom].filter(Boolean).join(" "))
    .join("\n");

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate>
      <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
       <label>
         Ne pas remplir
         <input ref={honeypotRef} type="text" name="website" tabIndex={-1} autoComplete="off" />
       </label>
      </div>
      <ContributionTypePicker
        value={state.type}
        onChange={(type) => set({ type })}
        disabled={(started && step > 0) || pending}
      />

      {!started && (
        <Button type="submit" icon="arrow">
          Continuer
        </Button>
      )}

      {started && (
        <>
          <Stepper steps={[...STEPS]} current={step} />

          <div className="border border-forest/15 bg-paper p-6 sm:p-10 lg:p-14">
            <h2
              ref={headingRef}
              tabIndex={-1}
              className="mb-10 font-serif text-4xl outline-none sm:text-5xl"
            >
              {step === 0 ? CONTRIBUTION_TYPE_LABELS[state.type] : STEPS[step]}
            </h2>
            {banner && (
              <div className="mb-6">
                <Notice tone="error">{banner}</Notice>
              </div>
            )}

            {step === 0 && (
              <div className="space-y-6">
                {isVariantGroup && (
                  <Field label="Vous souhaitez proposer">
                    <Select
                      value={state.type}
                      onChange={(e) =>
                        set({ type: e.target.value as ContributionType })
                      }
                      options={[
                        { value: "VARIANTE", label: "Une variante" },
                        { value: "APPELLATION", label: "Une appellation" },
                      ]}
                    />
                  </Field>
                )}
                <Field label={copy.nom} required error={errors["plat.nom"]}>
                  <TextInput
                    value={state.nom}
                    onChange={(e) => set({ nom: e.target.value }, "plat.nom")}
                    maxLength={LIMITS.nom}
                    aria-invalid={!!errors["plat.nom"]}
                    autoComplete="off"
                  />
                </Field>
                <Field
                  label={copy.description}
                  required
                  error={errors["plat.description"]}
                >
                  <TextArea
                    rows={7}
                    value={state.description}
                    onChange={(e) =>
                      set({ description: e.target.value }, "plat.description")
                    }
                    maxLength={LIMITS.description}
                    aria-invalid={!!errors["plat.description"]}
                  />
                </Field>
                {state.type === "PHOTO" && (
                  <fieldset className="space-y-4 border border-forest/15 bg-white p-5">
                    <legend className="px-2 text-sm font-medium">
                      Photographie *
                    </legend>
                    <p className="text-xs leading-5 text-muted">
                      Image JPEG, PNG ou WebP, 2 Mo maximum (jusqu&apos;à{" "}
                      {LIMITS.media}). Les vidéos ne sont pas acceptées pour
                      l&apos;instant. La photographie reste privée tant que ses
                      droits ne sont pas vérifiés par l&apos;équipe.
                    </p>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field label="Auteur de la photographie (facultatif)">
                        <TextInput
                          value={photoAuthor}
                          onChange={(e) => setPhotoAuthor(e.target.value)}
                          maxLength={120}
                        />
                      </Field>
                      <Field label="Légende (facultatif)">
                        <TextInput
                          value={photoCaption}
                          onChange={(e) => setPhotoCaption(e.target.value)}
                          maxLength={300}
                        />
                      </Field>
                    </div>
                    <Checkbox
                      checked={photoRights}
                      onChange={(e) => setPhotoRights(e.target.checked)}
                    >
                      Je déclare avoir le droit de partager cette photographie.
                      *
                    </Checkbox>
                    <label className="block text-sm font-medium">
                      Choisir un fichier
                      <FileInput
                        key={fileKey}
                        disabled={
                          !photoRights ||
                          uploading ||
                          state.media.length >= LIMITS.media
                        }
                        onFile={(file) => file && void uploadPhoto(file)}
                        onError={setUploadError}
                      />
                    </label>
                    {!photoRights && (
                      <p className="text-xs text-muted">
                        Cochez la déclaration ci-dessus pour choisir un fichier.
                      </p>
                    )}
                    {uploading && (
                      <p role="status" className="text-sm">
                        Envoi en cours…
                      </p>
                    )}
                    {uploadError && <Notice tone="error">{uploadError}</Notice>}
                    <ListError message={errors.mediaIds} />
                    {state.media.length > 0 && (
                      <ul className="space-y-2 text-sm">
                        {state.media.map((m, i) => (
                          <li
                            key={m.id}
                            className="flex flex-wrap items-center justify-between gap-3 border border-forest/15 px-3 py-2"
                          >
                            <span className="break-all">{m.name}</span>
                            <Button
                              variant="outline"
                              aria-label={`Retirer la photographie ${m.name}`}
                              onClick={() =>
                                set({ media: removeAt(state.media, i) })
                              }
                            >
                              Retirer
                            </Button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </fieldset>
                )}
                {categories.length > 0 && (
                  <Field label="Catégorie (facultatif)">
                    <Select
                      value={state.categorieId}
                      onChange={(e) => set({ categorieId: e.target.value })}
                      options={[
                        { value: "", label: "Choisir une catégorie" },
                        ...categories.map((c) => ({
                          value: c.id,
                          label: c.name,
                        })),
                      ]}
                    />
                  </Field>
                )}

                {showsRecipeParts(state.type) && (
                  <div className="grid gap-6 lg:grid-cols-2">
                    <Field
                      label={`Ingrédients${requiresRecipeParts(state.type) ? " *" : " (facultatif)"}`}
                      hint="Un ingrédient par ligne, avec sa quantité si vous la connaissez."
                      error={errorOf("ingredients")}
                    >
                      <TextArea
                        rows={8}
                        value={ingredientsText}
                        onChange={(e) => {
                          set({
                            ingredients: e.target.value
                              .split("\n")
                              .map((nom) => ({ nom, quantite: "", unite: "" })),
                          });
                          clearPrefix("ingredients");
                        }}
                        aria-invalid={!!errorOf("ingredients")}
                      />
                    </Field>
                    <Field
                      label={`Préparation${requiresRecipeParts(state.type) ? " *" : " (facultatif)"}`}
                      hint="Une étape par ligne."
                      error={errorOf("etapes")}
                    >
                      <TextArea
                        rows={8}
                        value={state.etapes.join("\n")}
                        onChange={(e) => {
                          set({ etapes: e.target.value.split("\n") });
                          clearPrefix("etapes");
                        }}
                        aria-invalid={!!errorOf("etapes")}
                      />
                    </Field>
                  </div>
                )}
              </div>
            )}

          {step === 1 && (
            <div className="space-y-6">
              <fieldset>
                <legend className="text-sm font-medium">
                  Sources (facultatif)
                </legend>
                <p className="mt-1 text-xs leading-5 text-muted">
                  D&apos;où vient ce savoir ? Un témoignage, un livre, une
                  observation : cela aide la modération.
                </p>
                <ListError message={errors.sources} />
                {state.sources.map((src, i) => (
                  <div
                    key={i}
                    className="mt-3 grid gap-3 border border-forest/15 p-3 sm:grid-cols-[1fr_2fr_auto] sm:items-end"
                  >
                    <Field label="Type de source">
                      <Select
                        value={src.type}
                        options={SOURCE_OPTIONS}
                        onChange={(e) =>
                          set({
                            sources: replaceAt(state.sources, i, {
                              ...src,
                              type: e.target.value as SourceType,
                            }),
                          })
                        }
                      />
                    </Field>
                    <Field
                      label="Référence"
                      error={errors[`sources.${i}.reference`]}
                    >
                      <TextInput
                        value={src.reference}
                        onChange={(e) =>
                          set(
                            {
                              sources: replaceAt(state.sources, i, {
                                ...src,
                                reference: e.target.value,
                              }),
                            },
                            `sources.${i}.reference`,
                          )
                        }
                        maxLength={LIMITS.source}
                        aria-invalid={!!errors[`sources.${i}.reference`]}
                        placeholder="Ex. : entretien avec une cuisinière de Pointe-Noire"
                      />
                    </Field>
                    <Button
                      variant="outline"
                      aria-label={`Retirer la source ${i + 1}`}
                      onClick={() => set({ sources: removeAt(state.sources, i) })}
                    >
                      Retirer
                    </Button>
                  </div>
                ))}
                <div className="mt-3">
                  <Button
                    variant="outline"
                    icon="plus"
                    disabled={state.sources.length >= LIMITS.sources}
                    onClick={() =>
                      set({ sources: [...state.sources, emptySource()] })
                    }
                  >
                    Ajouter une source
                  </Button>
                </div>
              </fieldset>
              <Field
                label="Adresse e-mail (facultatif)"
                error={errors["contact.email"]}
                hint="Utilisée seulement si la modération a besoin de vous joindre. Le suivi se fait avec l'identifiant et le code secret."
              >
                <TextInput
                  type="email"
                  autoComplete="email"
                  value={state.email}
                  onChange={(e) => set({ email: e.target.value }, "contact.email")}
                  maxLength={LIMITS.email}
                  aria-invalid={!!errors["contact.email"]}
                />
              </Field>
            </div>
          )}

          {step === REVIEW_STEP && (
            <div className="space-y-6">
              <dl className="space-y-3 border border-forest/20 bg-paper p-5 text-sm leading-6">
                <div>
                  <dt className="font-semibold">Type</dt>
                  <dd>{CONTRIBUTION_TYPE_LABELS[state.type]}</dd>
                </div>
                <div>
                  <dt className="font-semibold">{copy.nom}</dt>
                  <dd>{state.nom.trim()}</dd>
                </div>
                <div>
                  <dt className="font-semibold">{copy.description}</dt>
                  <dd className="whitespace-pre-line break-words">
                    {state.description.trim()}
                  </dd>
                </div>
                {category && (
                  <div>
                    <dt className="font-semibold">Catégorie</dt>
                    <dd>{category.name}</dd>
                  </div>
                )}
                {showsRecipeParts(state.type) && (
                  <div>
                    <dt className="font-semibold">Contenu</dt>
                    <dd>
                      {parts.ingredients?.length ?? 0} ingrédient(s),{" "}
                      {parts.etapes?.length ?? 0} étape(s)
                    </dd>
                  </div>
                )}
                <div>
                  <dt className="font-semibold">Sources</dt>
                  <dd>{parts.sources?.length ?? 0}</dd>
                </div>
                <div>
                  <dt className="font-semibold">E-mail</dt>
                  <dd>{state.email.trim() || "Non renseigné"}</dd>
                </div>
              </dl>
              <div>
                <Checkbox
                  checked={state.rights}
                  onChange={(e) =>
                    set({ rights: e.target.checked }, "declarationDroits")
                  }
                  aria-invalid={!!errors.declarationDroits}
                >
                  Je déclare avoir le droit de partager ce contenu et j&apos;accepte
                  qu&apos;il soit examiné, puis éventuellement publié par
                  SaveurCongo. *
                </Checkbox>
                <ListError message={errors.declarationDroits} />
              </div>
            </div>
          )}

            <div className="mt-10 flex flex-wrap items-center justify-between gap-4">
              <p className="text-sm text-muted">* Champs obligatoires</p>
              <div className="flex flex-wrap gap-3">
                {step > 0 && (
                  <Button
                    variant="outline"
                    disabled={pending}
                    onClick={() => go(step - 1)}
                  >
                    Retour
                  </Button>
                )}
                <Button
                  type="submit"
                  icon={step === REVIEW_STEP ? "check" : "arrow"}
                  disabled={pending}
                >
                  {step === REVIEW_STEP
                    ? pending
                      ? "Envoi…"
                      : "Envoyer ma contribution"
                    : "Continuer"}
                </Button>
              </div>
            </div>
          </div>
        </>
      )}
    </form>
  );
}