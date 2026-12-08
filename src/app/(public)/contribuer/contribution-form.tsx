"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ContributionTypePicker } from "@/components/domain/ContributionTypePicker";
import { SubmissionReceipt } from "@/components/domain/SubmissionReceipt";
import { Button } from "@/components/ui/Button";
import {
  Checkbox,
  Field,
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
} from "@/lib/contracts";
import {
  LIMITS,
  REVIEW_STEP,
  SOURCE_LABELS,
  STEPS,
  TYPE_COPY,
  emptyIngredient,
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
  const [step, setStep] = useState(-1); // -1 : choix du type, puis 0 à 2
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState("");
  const [categories, setCategories] = useState<Category[]>([]);
  const [pending, setPending] = useState(false);
  // Le secret reste uniquement en mémoire, le temps de la page : rien n'est stocké dans le navigateur.
  const [receipt, setReceipt] = useState<ContributionCreated | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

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
        body: JSON.stringify(body),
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
    if (step === -1) go(0);
    else if (step < REVIEW_STEP) next();
    else if (!pending) void submit();
  };

  if (receipt) {
    return (
      <SubmissionReceipt
        submissionId={receipt.submissionId}
        trackingSecret={receipt.trackingSecret}
        onTrack={() =>
          router.push(`/suivi?id=${encodeURIComponent(receipt.submissionId)}`)
        }
      />
    );
  }

  const copy = TYPE_COPY[state.type];
  const category = categories.find((c) => c.id === state.categorieId);
  const parts = toRequest(state).body;

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate>
      {step >= 0 && <Stepper steps={[...STEPS]} current={step} />}
      <h2
        ref={headingRef}
        tabIndex={-1}
        className="mb-6 font-serif text-3xl outline-none"
      >
        {step === -1 ? "Que souhaitez-vous partager ?" : STEPS[step]}
      </h2>
      {banner && (
        <div className="mb-6">
          <Notice tone="error">{banner}</Notice>
        </div>
      )}

      {step === -1 && (
        <>
          <ContributionTypePicker
            value={state.type}
            onChange={(type) => set({ type })}
          />
          <Button type="submit" icon="arrow">
            Continuer
          </Button>
        </>
      )}

      {step === 0 && (
        <div className="space-y-6">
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
              rows={6}
              value={state.description}
              onChange={(e) =>
                set({ description: e.target.value }, "plat.description")
              }
              maxLength={LIMITS.description}
              aria-invalid={!!errors["plat.description"]}
            />
          </Field>
          {state.type === "PHOTO" && (
            <Notice>
              L&apos;envoi du fichier image n&apos;est pas encore disponible :
              décrivez la photographie et indiquez où la retrouver.
            </Notice>
          )}
          {categories.length > 0 && (
            <Field label="Catégorie (facultatif)">
              <Select
                value={state.categorieId}
                onChange={(e) => set({ categorieId: e.target.value })}
                options={[
                  { value: "", label: "Choisir une catégorie" },
                  ...categories.map((c) => ({ value: c.id, label: c.name })),
                ]}
              />
            </Field>
          )}

          {showsRecipeParts(state.type) && (
            <>
              <fieldset>
                <legend className="text-sm font-medium">
                  Ingrédients
                  {requiresRecipeParts(state.type) ? " *" : " (facultatif)"}
                </legend>
                <ListError message={errors.ingredients} />
                {state.ingredients.map((ing, i) => (
                  <div
                    key={i}
                    className="mt-3 grid gap-3 border border-forest/15 p-3 sm:grid-cols-[2fr_1fr_1fr_auto] sm:items-end"
                  >
                    <Field
                      label={`Ingrédient ${i + 1}`}
                      error={errors[`ingredients.${i}.nom`]}
                    >
                      <TextInput
                        value={ing.nom}
                        onChange={(e) =>
                          set(
                            {
                              ingredients: replaceAt(state.ingredients, i, {
                                ...ing,
                                nom: e.target.value,
                              }),
                            },
                            `ingredients.${i}.nom`,
                            "ingredients",
                          )
                        }
                        maxLength={LIMITS.ingredient}
                        aria-invalid={
                          !!errors[`ingredients.${i}.nom`] ||
                          (i === 0 && !!errors.ingredients)
                        }
                      />
                    </Field>
                    <Field
                      label="Quantité"
                      error={errors[`ingredients.${i}.quantite`]}
                    >
                      <TextInput
                        value={ing.quantite}
                        onChange={(e) =>
                          set(
                            {
                              ingredients: replaceAt(state.ingredients, i, {
                                ...ing,
                                quantite: e.target.value,
                              }),
                            },
                            `ingredients.${i}.quantite`,
                          )
                        }
                        maxLength={LIMITS.quantite}
                        aria-invalid={!!errors[`ingredients.${i}.quantite`]}
                      />
                    </Field>
                    <Field
                      label="Unité"
                      error={errors[`ingredients.${i}.unite`]}
                    >
                      <TextInput
                        value={ing.unite}
                        onChange={(e) =>
                          set(
                            {
                              ingredients: replaceAt(state.ingredients, i, {
                                ...ing,
                                unite: e.target.value,
                              }),
                            },
                            `ingredients.${i}.unite`,
                          )
                        }
                        maxLength={LIMITS.unite}
                        aria-invalid={!!errors[`ingredients.${i}.unite`]}
                      />
                    </Field>
                    {state.ingredients.length > 1 && (
                      <Button
                        variant="outline"
                        aria-label={`Retirer l'ingrédient ${i + 1}`}
                        onClick={() =>
                          set({ ingredients: removeAt(state.ingredients, i) })
                        }
                      >
                        Retirer
                      </Button>
                    )}
                  </div>
                ))}
                <div className="mt-3">
                  <Button
                    variant="outline"
                    icon="plus"
                    disabled={state.ingredients.length >= LIMITS.ingredients}
                    onClick={() =>
                      set({
                        ingredients: [...state.ingredients, emptyIngredient()],
                      })
                    }
                  >
                    Ajouter un ingrédient
                  </Button>
                </div>
              </fieldset>

              <fieldset>
                <legend className="text-sm font-medium">
                  Préparation
                  {requiresRecipeParts(state.type) ? " *" : " (facultatif)"}
                </legend>
                <ListError message={errors.etapes} />
                {state.etapes.map((etape, i) => (
                  <div
                    key={i}
                    className="mt-3 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end"
                  >
                    <Field
                      label={`Étape ${i + 1}`}
                      error={errors[`etapes.${i}`]}
                    >
                      <TextArea
                        rows={2}
                        value={etape}
                        onChange={(e) =>
                          set(
                            {
                              etapes: replaceAt(
                                state.etapes,
                                i,
                                e.target.value,
                              ),
                            },
                            `etapes.${i}`,
                            "etapes",
                          )
                        }
                        maxLength={LIMITS.etape}
                        aria-invalid={
                          !!errors[`etapes.${i}`] ||
                          (i === 0 && !!errors.etapes)
                        }
                      />
                    </Field>
                    {state.etapes.length > 1 && (
                      <Button
                        variant="outline"
                        aria-label={`Retirer l'étape ${i + 1}`}
                        onClick={() =>
                          set({ etapes: removeAt(state.etapes, i) })
                        }
                      >
                        Retirer
                      </Button>
                    )}
                  </div>
                ))}
                <div className="mt-3">
                  <Button
                    variant="outline"
                    icon="plus"
                    disabled={state.etapes.length >= LIMITS.etapes}
                    onClick={() => set({ etapes: [...state.etapes, ""] })}
                  >
                    Ajouter une étape
                  </Button>
                </div>
              </fieldset>
            </>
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

      {step >= 0 && (
        <div className="mt-8 flex flex-wrap gap-3">
          <Button
            variant="outline"
            disabled={pending}
            onClick={() => go(step - 1)}
          >
            Retour
          </Button>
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
      )}
    </form>
  );
}
