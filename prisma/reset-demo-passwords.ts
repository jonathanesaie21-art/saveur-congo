import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "../src/server/password";
import { PrismaClient } from "./generated/client";

const url = process.env.DATABASE_URL ?? "";
const password = process.env.SEED_PASSWORD ?? "";

// Sécurité : uniquement sur une base locale, jamais en production.
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(url))
  throw new Error("Base non locale : opération refusée.");
if (password.length < 12)
  throw new Error("SEED_PASSWORD doit faire 12 caractères minimum.");

async function main() {
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: url }),
  });
  try {
    const { count } = await prisma.user.updateMany({
      where: { email: { endsWith: "@saveurcongo.demo" } },
      data: { passwordHash: await hashPassword(password) },
    });
    console.log(`Mot de passe mis à jour pour ${count} compte(s) de démo.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
