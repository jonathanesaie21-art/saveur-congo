import { z } from "zod";

/**
 * Définir un mot de passe pour un compte créé avec Google (il n'en a pas encore).
 * Mêmes règles que l'inscription : 10 caractères minimum, une lettre et un chiffre.
 */
const schema = z
  .object({
    next: z
      .string({ error: "Obligatoire" })
      .min(10, "10 caractères minimum")
      .max(200, "200 caractères maximum")
      .refine((v) => /\p{L}/u.test(v) && /\d/.test(v), "Au moins une lettre et un chiffre"),
    confirm: z.string({ error: "Obligatoire" }).min(1, "Obligatoire"),
  })
  .refine((d) => d.next === d.confirm, {
    path: ["confirm"],
    message: "Les deux mots de passe sont différents",
  });

export type PasswordSetParse =
  | { ok: true; data: { next: string } }
  | { ok: false; errors: Record<string, string> };

const text = (value: FormDataEntryValue | null | undefined) =>
  typeof value === "string" ? value : "";

export function parsePasswordSet(input: {
  next: FormDataEntryValue | null;
  confirm: FormDataEntryValue | null;
}): PasswordSetParse {
  const parsed = schema.safeParse({ next: text(input.next), confirm: text(input.confirm) });
  if (parsed.success) return { ok: true, data: { next: parsed.data.next } };
  const errors: Record<string, string> = {};
  for (const issue of parsed.error.issues) errors[String(issue.path[0] ?? "form")] ??= issue.message;
  return { ok: false, errors };
}
