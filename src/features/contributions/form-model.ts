import type { ContributionCreate, ContributionType } from "../../lib/contracts";

/** Modèle du formulaire de contribution (/contribuer) : état, validation par étape, corps de la requête. */

export const STEPS = ["Votre savoir", "Documentation", "Vérification"] as const;
export const REVIEW_STEP = 2;

export type SourceType = "ECRITE" | "TEMOIGNAGE" | "TERRAIN";
export const SOURCE_LABELS: Record<SourceType, string> = {
  TEMOIGNAGE: "Témoignage",
  ECRITE: "Source écrite",
  TERRAIN: "Observation de terrain",
};

export interface FormState {
  type: ContributionType;
  nom: string;
  description: string;
  categorieId: string;
  ingredients: { nom: string; quantite: string; unite: string }[];
  etapes: string[];
  sources: { type: SourceType; reference: string }[];
  email: string;
  rights: boolean;
  /** Photographies déjà envoyées (POST /api/v1/media) : seul leur identifiant part avec la contribution. */
  media: { id: string; name: string }[];
}

export const emptyIngredient = () => ({ nom: "", quantite: "", unite: "" });
export const emptySource = (): FormState["sources"][number] => ({ type: "TEMOIGNAGE", reference: "" });

export const initialState = (): FormState => ({
  type: "RECETTE",
  nom: "",
  description: "",
  categorieId: "",
  ingredients: [emptyIngredient()],
  etapes: [""],
  sources: [],
  email: "",
  rights: false,
  media: [],
});

/** Mêmes limites que contribution-schema.ts (le serveur reste la référence). */
export const LIMITS = { nom: 120, description: 5000, ingredient: 100, quantite: 50, unite: 30, etape: 1500, source: 500, email: 254, ingredients: 60, etapes: 40, sources: 20, media: 5 };

/** Libellés adaptés au type choisi. */
export const TYPE_COPY: Record<ContributionType, { nom: string; description: string }> = {
  RECETTE: { nom: "Nom du plat", description: "Description du plat" },
  VARIANTE: { nom: "Plat concerné", description: "Décrivez la variante" },
  APPELLATION: { nom: "Plat concerné", description: "Appellation et territoire où elle est utilisée" },
  PHOTO: { nom: "Plat photographié", description: "Contexte de la photographie" },
  TEMOIGNAGE: { nom: "Plat ou sujet concerné", description: "Votre témoignage" },
};

/** Ingrédients et étapes : proposés pour un plat ou une variante, obligatoires seulement pour un plat. */
export const showsRecipeParts = (type: ContributionType) => type === "RECETTE" || type === "VARIANTE";
export const requiresRecipeParts = (type: ContributionType) => type === "RECETTE";

const filled = (value: string) => value.trim().length > 0;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const tooLong = (errors: Record<string, string>, key: string, value: string, max: number) => {
  if (value.trim().length > max) errors[key] = `${max} caractères maximum`;
};

/** Erreurs d'une étape, clés identiques à celles du serveur (« plat.nom », « ingredients.0.nom »...). */
export function validateStep(step: number, s: FormState): Record<string, string> {
  const errors: Record<string, string> = {};

  if (step === 0) {
    if (!filled(s.nom)) errors["plat.nom"] = "Obligatoire";
    else tooLong(errors, "plat.nom", s.nom, LIMITS.nom);
    if (!filled(s.description)) errors["plat.description"] = "Obligatoire";
    else tooLong(errors, "plat.description", s.description, LIMITS.description);

    if (s.type === "PHOTO" && !s.media.length) errors.mediaIds = "Ajoutez au moins une photographie.";

    if (showsRecipeParts(s.type)) {
      const ingredients = s.ingredients.filter((i) => filled(i.nom) || filled(i.quantite) || filled(i.unite));
      const etapes = s.etapes.filter(filled);
      if (requiresRecipeParts(s.type) && !ingredients.length) errors.ingredients = "Ajoutez au moins un ingrédient.";
      if (requiresRecipeParts(s.type) && !etapes.length) errors.etapes = "Ajoutez au moins une étape de préparation.";
      if (ingredients.length > LIMITS.ingredients) errors.ingredients = `${LIMITS.ingredients} ingrédients maximum`;
      if (etapes.length > LIMITS.etapes) errors.etapes = `${LIMITS.etapes} étapes maximum`;
      s.ingredients.forEach((i, n) => {
        if (!(filled(i.nom) || filled(i.quantite) || filled(i.unite))) return;
        if (!filled(i.nom)) errors[`ingredients.${n}.nom`] = "Obligatoire";
        else tooLong(errors, `ingredients.${n}.nom`, i.nom, LIMITS.ingredient);
        tooLong(errors, `ingredients.${n}.quantite`, i.quantite, LIMITS.quantite);
        tooLong(errors, `ingredients.${n}.unite`, i.unite, LIMITS.unite);
      });
      s.etapes.forEach((e, n) => tooLong(errors, `etapes.${n}`, e, LIMITS.etape));
    }
  }

  if (step === 1) {
    if (s.sources.filter((x) => filled(x.reference)).length > LIMITS.sources) errors.sources = `${LIMITS.sources} sources maximum`;
    s.sources.forEach((x, n) => tooLong(errors, `sources.${n}.reference`, x.reference, LIMITS.source));
    const email = s.email.trim();
    if (email && (email.length > LIMITS.email || !EMAIL.test(email))) errors["contact.email"] = "Adresse e-mail invalide";
  }

  if (step === REVIEW_STEP && !s.rights) {
    errors.declarationDroits = "La déclaration de droits et d'autorisations est obligatoire.";
  }
  return errors;
}

/** Étape qui contient un champ en erreur (-1 = choix du type). */
export function stepOfField(key: string): number {
  if (key === "type") return -1;
  if (key.startsWith("sources") || key.startsWith("contact")) return 1;
  if (key === "declarationDroits") return REVIEW_STEP;
  return 0;
}

export type RowMap = { ingredients: number[]; etapes: number[]; sources: number[] };

/** Corps de POST /api/v1/contributions. Les lignes vides sont retirées ; `rows` garde leur position d'origine. */
export function toRequest(s: FormState): { body: ContributionCreate; rows: RowMap } {
  const rows: RowMap = { ingredients: [], etapes: [], sources: [] };
  const body: ContributionCreate = {
    type: s.type,
    plat: { nom: s.nom.trim(), description: s.description.trim(), ...(s.categorieId ? { categorieId: s.categorieId } : {}) },
    declarationDroits: s.rights,
  };

  if (showsRecipeParts(s.type)) {
    const ingredients: NonNullable<ContributionCreate["ingredients"]> = [];
    s.ingredients.forEach((i, n) => {
      if (!(filled(i.nom) || filled(i.quantite) || filled(i.unite))) return;
      rows.ingredients.push(n);
      ingredients.push({
        nom: i.nom.trim(),
        ...(filled(i.quantite) ? { quantite: i.quantite.trim() } : {}),
        ...(filled(i.unite) ? { unite: i.unite.trim() } : {}),
      });
    });
    const etapes: string[] = [];
    s.etapes.forEach((e, n) => {
      if (!filled(e)) return;
      rows.etapes.push(n);
      etapes.push(e.trim());
    });
    if (ingredients.length) body.ingredients = ingredients;
    if (etapes.length) body.etapes = etapes;
  }

  const sources: NonNullable<ContributionCreate["sources"]> = [];
  s.sources.forEach((x, n) => {
    if (!filled(x.reference)) return;
    rows.sources.push(n);
    sources.push({ type: x.type, reference: x.reference.trim() });
  });
  if (sources.length) body.sources = sources;
  if (s.type === "PHOTO" && s.media.length) body.mediaIds = s.media.map((m) => m.id);
  if (filled(s.email)) body.contact = { email: s.email.trim() };

  return { body, rows };
}

/** Replace les indices d'erreur du serveur (lignes filtrées) sur les lignes affichées. */
export function remapFields(fields: Record<string, string>, rows: RowMap): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, message] of Object.entries(fields)) {
    const match = /^(ingredients|etapes|sources)\.(\d+)(.*)$/.exec(key);
    out[match ? `${match[1]}.${rows[match[1] as keyof RowMap][Number(match[2])] ?? match[2]}${match[3]}` : key] ??= message;
  }
  return out;
}