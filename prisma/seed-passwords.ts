export const ROLE_PASSWORD_VARS = {
  ADMINISTRATEUR: "SEED_PASSWORD_ADMIN",
  MODERATEUR: "SEED_PASSWORD_MODERATEUR",
  REDACTEUR: "SEED_PASSWORD_REDACTEUR",
} as const;

export type SeedRole = keyof typeof ROLE_PASSWORD_VARS;

/**
 * Lit un mot de passe par rôle dans l'environnement : 12 caractères minimum, tous différents
 * (le mot de passe d'un rôle ne doit jamais ouvrir le compte d'un autre rôle).
 */
export function readRolePasswords(
  env: Record<string, string | undefined>,
): Record<SeedRole, string> {
  const result = {} as Record<SeedRole, string>;
  const problems: string[] = [];
  for (const role of Object.keys(ROLE_PASSWORD_VARS) as SeedRole[]) {
    const name = ROLE_PASSWORD_VARS[role];
    const value = env[name] ?? "";
    if (value.length < 12) problems.push(`${name} : 12 caractères minimum`);
    result[role] = value;
  }
  const values = Object.values(result);
  if (new Set(values).size !== values.length)
    problems.push("les trois mots de passe doivent être différents");
  if (problems.length)
    throw new Error(`Fichier .env incomplet : ${problems.join(" ; ")}.`);
  return result;
}