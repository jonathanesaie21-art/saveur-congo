import "dotenv/config";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { normalize } from "../src/lib/normalize";
import { hashPassword } from "../src/server/password";
import { PrismaClient } from "./generated/client";
import { readRolePasswords } from "./seed-passwords";

type Category = { slug: string; name: string };
type Recipe = { slug: string; name: string; category: string; description: string; ingredients: string[] };
type SeedData = { categories: Category[]; recipes: Recipe[] };

const isText = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;

/** Lit et contrôle le JSON AVANT toute écriture en base. */
function loadData(): SeedData {
  const path = join(__dirname, "seed-data.json");
  let data: Partial<SeedData>;
  try {
    data = JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    throw new Error(`Lecture impossible de ${path} : ${(error as Error).message}`);
  }

  const errors: string[] = [];
  if (!Array.isArray(data?.categories) || !Array.isArray(data?.recipes)) {
    throw new Error("seed-data.json doit contenir les listes « categories » et « recipes ».");
  }
  const slugs = new Set<string>();
  data.categories.forEach((c, i) => {
    if (!isText(c?.slug) || !isText(c?.name)) errors.push(`categories[${i}] : slug et name obligatoires`);
    else slugs.add(c.slug);
  });
  data.recipes.forEach((r, i) => {
    if (!isText(r?.slug) || !isText(r?.name) || !isText(r?.description)) {
      errors.push(`recipes[${i}] : slug, name et description obligatoires`);
    }
    if (!slugs.has(r?.category)) errors.push(`recipes[${i}] : catégorie inconnue « ${r?.category} »`);
    if (!Array.isArray(r?.ingredients) || !r.ingredients.every(isText)) {
      errors.push(`recipes[${i}] : ingredients doit être une liste de textes`);
    }
  });
  if (errors.length) throw new Error(`seed-data.json invalide :\n- ${errors.join("\n- ")}`);
  return data as SeedData;
}

/** Les plats de démonstration et les comptes de test restent sur la machine locale. */
function isLocalDevelopment(url: string): boolean {
  if (process.env.NODE_ENV === "production" || process.env.VERCEL_ENV === "production") return false;
  return ["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname);
}

const accounts = [
  { email: "admin@saveurcongo.demo", name: "Camille · Démo", firstName: "Camille", lastName: "Démo", role: "ADMINISTRATEUR" },
  { email: "moderateur@saveurcongo.demo", name: "Alex · Démo", firstName: "Alex", lastName: "Démo", role: "MODERATEUR" },
  { email: "redacteur@saveurcongo.demo", name: "Claude · Démo", firstName: "Claude", lastName: "Démo", role: "REDACTEUR" },
] as const;

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL est absente du fichier .env.");

  const data = loadData();
  const local = isLocalDevelopment(url);
  // Un mot de passe par rôle (12 caractères minimum, tous différents), lus dans .env.
  const passwords = local ? readRolePasswords(process.env) : null;

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  try {
    // upsert + update vide : relancer le seed ne duplique rien et n'écrase aucune modification
    for (const category of data.categories) {
      await prisma.category.upsert({ where: { slug: category.slug }, update: {}, create: category });
    }
    console.log(`Catégories : ${data.categories.length}`);

        if (!local || !passwords) {
      console.log("Hors développement local : ni plats de démonstration ni comptes de test.");
      return;
    }

    for (const { category, ingredients, ...recipe } of data.recipes) {
      await prisma.recipe.upsert({
        where: { slug: recipe.slug },
        update: {},
        create: {
          ...recipe,
          searchName: normalize(recipe.name),
          status: "PUBLIEE",
          verification: "A_VERIFIER",
          publishedAt: new Date(),
          category: { connect: { slug: category } },
          ingredients: {
            create: ingredients.map((name) => ({
              ingredient: {
                connectOrCreate: {
                  where: { normalizedName: normalize(name) },
                  create: { name, normalizedName: normalize(name) },
                },
              },
            })),
          },
        },
      });
    }
    console.log(`Plats de démonstration : ${data.recipes.length}`);

    for (const account of accounts) {
      if (account.role === "ADMINISTRATEUR") {
        const admin = await prisma.user.findFirst({ where: { role: "ADMINISTRATEUR" } });
        if (admin && admin.email !== account.email) {
          console.log("Un Administrateur existe déjà : compte de test admin ignoré.");
          continue;
        }
      }
      await prisma.user.upsert({
        where: { email: account.email },
        update: {},
                create: { ...account, passwordHash: await hashPassword(passwords[account.role]) },
      });
    }
    console.log("Comptes de test vérifiés.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
