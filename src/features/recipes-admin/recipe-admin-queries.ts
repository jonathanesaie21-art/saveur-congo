import type { Prisma } from "../../../prisma/generated/client";
import type { RecipeStatus, Role } from "@/lib/contracts";
import { normalize } from "@/lib/normalize";
import { can } from "@/lib/permissions";
import { prisma } from "@/server/db";
import {
  canEditRecipe,
  duplicateIngredients,
  publicationProblems,
  RECIPE_ACTIONS,
  slugify,
  toEditorView,
  type CategoryInput,
  type RecipeEditorRow,
  type RecipeEditorView,
  type RecipeInput,
} from "./recipe-admin";

export type Actor = { id: string; name: string; role: Role };
export type Result<T> =
  | { kind: "ok"; data: T }
  | { kind: "not_found" }
  | { kind: "forbidden" }
  | { kind: "conflict"; message: string }
  | { kind: "invalid"; fields: Record<string, string> };

const ok = <T>(data: T): Result<T> => ({ kind: "ok", data });
const invalid = (fields: Record<string, string>): Result<never> => ({
  kind: "invalid",
  fields,
});

const EDITOR_SELECT = {
  id: true,
  slug: true,
  name: true,
  description: true,
  categoryId: true,
  history: true,
  status: true,
  publishedAt: true,
  updatedAt: true,
  steps: true,
  ingredients: {
    select: {
      quantity: true,
      unit: true,
      ingredient: { select: { name: true } },
    },
  },
  sources: { select: { id: true, type: true, title: true, reference: true } },
  media: { select: { rightsDeclared: true } },
} as const;

type Tx = Prisma.TransactionClient;

const audit = (
  tx: Tx,
  actor: Actor,
  action: string,
  recipe: { id: string; name: string; slug: string },
  before: string | null,
  after: string | null,
) =>
  tx.auditLog.create({
    data: {
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action,
      targetType: "Recipe",
      targetId: recipe.id,
      targetLabel: `${recipe.name} · ${recipe.slug}`,
      before,
      after,
    },
  });

/* ------------------------------ Lecture ------------------------------ */

export async function listRecipes(query: {
  status?: RecipeStatus;
  q: string;
  page: number;
  limit: number;
}) {
  const where: Prisma.RecipeWhereInput = {
    ...(query.status ? { status: query.status } : {}),
    ...(query.q ? { searchName: { contains: normalize(query.q) } } : {}),
  };
  const [total, rows] = await Promise.all([
    prisma.recipe.count({ where }),
    prisma.recipe.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
      select: {
        id: true,
        slug: true,
        name: true,
        status: true,
        updatedAt: true,
        category: { select: { name: true } },
      },
    }),
  ]);
  return {
    data: rows.map((r) => ({
      id: r.id,
      slug: r.slug,
      name: r.name,
      status: r.status as RecipeStatus,
      category: r.category.name,
      updatedAt: r.updatedAt.toISOString(),
    })),
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getRecipeEditor(
  id: string,
): Promise<RecipeEditorView | null> {
  const row = await prisma.recipe.findUnique({
    where: { id },
    select: EDITOR_SELECT,
  });
  return row ? toEditorView(row as unknown as RecipeEditorRow) : null;
}

export const listCategories = () =>
  prisma.category
    .findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        slug: true,
        name: true,
        description: true,
        _count: { select: { recipes: true, contributions: true } },
      },
    })
    .then((rows) =>
      rows.map((c) => ({
        id: c.id,
        slug: c.slug,
        name: c.name,
        description: c.description ?? "",
        usage: c._count.recipes + c._count.contributions,
      })),
    );

/* ------------------------- Création / modification ------------------------- */

async function uniqueSlug(name: string): Promise<string> {
  const base = slugify(name);
  for (let n = 1; n < 100; n++) {
    const slug = n === 1 ? base : `${base}-${n}`;
    if (
      !(await prisma.recipe.findUnique({
        where: { slug },
        select: { id: true },
      }))
    )
      return slug;
  }
  return `${base}-${Date.now()}`;
}

async function writeContent(tx: Tx, recipeId: string, input: RecipeInput) {
  await tx.recipeIngredient.deleteMany({ where: { recipeId } });
  for (const i of input.ingredients) {
    const ingredient = await tx.ingredient.upsert({
      where: { normalizedName: normalize(i.name) },
      update: {},
      create: { name: i.name, normalizedName: normalize(i.name) },
    });
    await tx.recipeIngredient.create({
      data: {
        recipeId,
        ingredientId: ingredient.id,
        quantity: i.quantity,
        unit: i.unit,
      },
    });
  }

  const existing = await tx.source.findMany({
    where: { recipeId },
    select: { id: true },
  });
  const known = new Set(existing.map((s) => s.id));
  const kept = new Set<string>();
  for (const s of input.sources) {
    const data = {
      type: s.type,
      title: s.title,
      reference: s.reference ?? null,
    };
    if (s.id && known.has(s.id)) {
      kept.add(s.id);
      await tx.source.update({ where: { id: s.id }, data });
    } else {
      await tx.source.create({ data: { ...data, recipeId } });
    }
  }
  const removed = [...known].filter((id) => !kept.has(id));
  if (removed.length)
    await tx.source.deleteMany({ where: { id: { in: removed } } });
}

const isForeignKeyError = (error: unknown) =>
  (error as { code?: string })?.code === "P2003";
const SOURCE_IN_USE = {
  sources:
    "Une source supprimée est utilisée par un territoire, une appellation ou une variante.",
};

export async function createRecipe(
  input: RecipeInput,
  actor: Actor,
): Promise<Result<RecipeEditorView>> {
  const problems = duplicateIngredients(input);
  if (Object.keys(problems).length) return invalid(problems);
  if (
    !(await prisma.category.findUnique({
      where: { id: input.categoryId },
      select: { id: true },
    }))
  )
    return invalid({ categoryId: "Catégorie inconnue." });

  const slug = await uniqueSlug(input.name);
  try {
    const id = await prisma.$transaction(async (tx) => {
      const recipe = await tx.recipe.create({
        data: {
          slug,
          name: input.name,
          searchName: normalize(input.name),
          description: input.description,
          history: input.history ?? null,
          steps: input.steps,
          categoryId: input.categoryId,
        },
        select: { id: true },
      });
      await writeContent(tx, recipe.id, input);
      await audit(
        tx,
        actor,
        RECIPE_ACTIONS.create,
        { id: recipe.id, name: input.name, slug },
        null,
        "BROUILLON",
      );
      return recipe.id;
    });
    return ok((await getRecipeEditor(id))!);
  } catch (error) {
    if (isForeignKeyError(error)) return invalid(SOURCE_IN_USE);
    throw error;
  }
}

export async function updateRecipe(
  id: string,
  input: RecipeInput,
  actor: Actor,
): Promise<Result<RecipeEditorView>> {
  const current = await prisma.recipe.findUnique({
    where: { id },
    select: { id: true, slug: true, status: true },
  });
  if (!current) return { kind: "not_found" };
  if (current.status === "PUBLIEE")
    return {
      kind: "conflict",
      message: "Une fiche publiée ne se modifie pas : dépubliez-la d'abord.",
    };
  if (!canEditRecipe(actor.role, current.status as RecipeStatus))
    return { kind: "forbidden" };

  const problems = duplicateIngredients(input);
  if (Object.keys(problems).length) return invalid(problems);
  if (
    !(await prisma.category.findUnique({
      where: { id: input.categoryId },
      select: { id: true },
    }))
  )
    return invalid({ categoryId: "Catégorie inconnue." });

  try {
    const changed = await prisma.$transaction(async (tx) => {
      // Verrou : le statut ne doit pas avoir changé depuis la lecture.
      const { count } = await tx.recipe.updateMany({
        where: { id, status: current.status },
        data: {
          name: input.name,
          searchName: normalize(input.name),
          description: input.description,
          history: input.history ?? null,
          steps: input.steps,
          categoryId: input.categoryId,
        },
      });
      if (count === 0) return false;
      await writeContent(tx, id, input);
      await audit(
        tx,
        actor,
        RECIPE_ACTIONS.update,
        { id, name: input.name, slug: current.slug },
        current.status,
        current.status,
      );
      return true;
    });
    if (!changed)
      return {
        kind: "conflict",
        message: "Le statut de la fiche vient de changer. Actualisez la page.",
      };
    return ok((await getRecipeEditor(id))!);
  } catch (error) {
    if (isForeignKeyError(error)) return invalid(SOURCE_IN_USE);
    throw error;
  }
}

/* ------------------------------ Transitions ------------------------------ */

const TRANSITIONS = {
  submit: {
    from: "BROUILLON",
    to: "A_VALIDER",
    permission: "draft.write",
    check: true,
  },
  publish: {
    from: "A_VALIDER",
    to: "PUBLIEE",
    permission: "recipe.publish",
    check: true,
  },
  unpublish: {
    from: "PUBLIEE",
    to: "BROUILLON",
    permission: "recipe.publish",
    check: false,
  },
} as const;
export type RecipeTransition = keyof typeof TRANSITIONS;

/** Transmettre (Rédacteur ou Administrateur), publier et dépublier (Administrateur seulement). Chaque étape est historisée. */
export async function transitionRecipe(
  id: string,
  action: RecipeTransition,
  actor: Actor,
): Promise<Result<RecipeEditorView>> {
  const t = TRANSITIONS[action];
  if (!can(actor.role, t.permission)) return { kind: "forbidden" };

  const row = await prisma.recipe.findUnique({
    where: { id },
    select: EDITOR_SELECT,
  });
  if (!row) return { kind: "not_found" };
  if (row.status !== t.from)
    return {
      kind: "conflict",
      message: `Cette action n'est plus possible : la fiche est « ${row.status} ». Actualisez la page.`,
    };

  if (t.check) {
    const problems = publicationProblems({
      name: row.name,
      description: row.description,
      categoryId: row.categoryId,
      sourceCount: row.sources.length,
      media: row.media,
    });
    if (Object.keys(problems).length) return invalid(problems);
  }

  const done = await prisma.$transaction(async (tx) => {
    const { count } = await tx.recipe.updateMany({
      where: { id, status: t.from },
      data: {
        status: t.to,
        publishedAt:
          action === "publish"
            ? new Date()
            : action === "unpublish"
              ? null
              : undefined,
      },
    });
    if (count === 0) return false;
    await audit(
      tx,
      actor,
      RECIPE_ACTIONS[action],
      { id, name: row.name, slug: row.slug },
      t.from,
      t.to,
    );
    return true;
  });
  if (!done)
    return {
      kind: "conflict",
      message: "Le statut de la fiche vient de changer. Actualisez la page.",
    };
  return ok((await getRecipeEditor(id))!);
}

/* ------------------------------ Catégories ------------------------------ */

async function uniqueCategorySlug(
  name: string,
  ignoreId?: string,
): Promise<string | null> {
  const slug = slugify(name);
  const clash = await prisma.category.findFirst({
    where: {
      OR: [{ slug }, { name: { equals: name, mode: "insensitive" } }],
      ...(ignoreId ? { NOT: { id: ignoreId } } : {}),
    },
    select: { id: true },
  });
  return clash ? null : slug;
}

export async function createCategory(
  input: CategoryInput,
  actor: Actor,
): Promise<Result<{ id: string }>> {
  const slug = await uniqueCategorySlug(input.name);
  if (!slug) return invalid({ name: "Une catégorie de ce nom existe déjà." });
  const created = await prisma.$transaction(async (tx) => {
    const c = await tx.category.create({
      data: { name: input.name, slug, description: input.description ?? null },
      select: { id: true },
    });
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: "Création de catégorie",
        targetType: "Category",
        targetId: c.id,
        targetLabel: input.name,
        after: input.name,
      },
    });
    return c;
  });
  return ok(created);
}

export async function updateCategory(
  id: string,
  input: CategoryInput,
  actor: Actor,
): Promise<Result<{ id: string }>> {
  const current = await prisma.category.findUnique({
    where: { id },
    select: { id: true, name: true, slug: true },
  });
  if (!current) return { kind: "not_found" };
  const slug = await uniqueCategorySlug(input.name, id);
  if (!slug) return invalid({ name: "Une catégorie de ce nom existe déjà." });
  await prisma.$transaction(async (tx) => {
    // Le slug (adresse des pages publiques de catégorie) ne change que si le nom change.
    await tx.category.update({
      where: { id },
      data: {
        name: input.name,
        slug: input.name === current.name ? current.slug : slug,
        description: input.description ?? null,
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: "Modification de catégorie",
        targetType: "Category",
        targetId: id,
        targetLabel: input.name,
        before: current.name,
        after: input.name,
      },
    });
  });
  return ok({ id });
}

/** Une catégorie utilisée par une fiche ou une contribution ne peut pas être supprimée. */
export async function deleteCategory(
  id: string,
  actor: Actor,
): Promise<Result<{ id: string }>> {
  const current = await prisma.category.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      _count: { select: { recipes: true, contributions: true } },
    },
  });
  if (!current) return { kind: "not_found" };
  const usage = current._count.recipes + current._count.contributions;
  if (usage > 0)
    return {
      kind: "conflict",
      message: `Cette catégorie est utilisée (${current._count.recipes} fiche(s), ${current._count.contributions} contribution(s)) : elle ne peut pas être supprimée.`,
    };
  await prisma.$transaction(async (tx) => {
    await tx.category.delete({ where: { id } });
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: "Suppression de catégorie",
        targetType: "Category",
        targetId: id,
        targetLabel: current.name,
        before: current.name,
      },
    });
  });
  return ok({ id });
}
