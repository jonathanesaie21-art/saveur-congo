import { prisma } from "@/server/db";
import type { DashboardCounts } from "./dashboard";

/** Compte les files d'attente du tableau de bord (requêtes légères, en parallèle). */
export async function getDashboardCounts(): Promise<DashboardCounts> {
  const [
    contributionsTotal,
    contributionsPending,
    contributionsToCorrect,
    recipesPublished,
    recipesDraft,
    recipesToValidate,
    reportsPending,
  ] = await Promise.all([
    prisma.contribution.count({ where: { status: { not: "BROUILLON" } } }),
    prisma.contribution.count({ where: { status: { in: ["SOUMISE", "EN_REVISION"] } } }),
    prisma.contribution.count({ where: { status: "A_CORRIGER" } }),
    prisma.recipe.count({ where: { status: "PUBLIEE" } }),
    prisma.recipe.count({ where: { status: "BROUILLON" } }),
    prisma.recipe.count({ where: { status: "A_VALIDER" } }),
    prisma.feedback.count({ where: { status: "SIGNALEMENT_EN_ATTENTE" } }),
  ]);
  return {
    contributionsTotal,
    contributionsPending,
    contributionsToCorrect,
    recipesPublished,
    recipesDraft,
    recipesToValidate,
    reportsPending,
  };
}