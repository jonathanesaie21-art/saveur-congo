import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "../src/server/password";
import { PrismaClient } from "./generated/client";
import { readRolePasswords } from "./seed-passwords";

const url = process.env.DATABASE_URL ?? "";

// Sécurité : uniquement sur une base locale, jamais en production.
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(url))
  throw new Error("Base non locale : opération refusée.");
const passwords = readRolePasswords(process.env);

async function main() {
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: url }),
  });
  try {
    let total = 0;
    for (const [role, password] of Object.entries(passwords)) {
      const { count } = await prisma.user.updateMany({
        where: {
          email: { endsWith: "@saveurcongo.demo" },
          role: role as keyof typeof passwords,
        },
        data: { passwordHash: await hashPassword(password) },
      });
      total += count;
    }
    console.log(`Mot de passe mis à jour pour ${total} compte(s) de démo.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});