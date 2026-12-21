"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { googleEnabled, signIn, signOut } from "@/auth";
import {
  LOGIN_MESSAGES,
  parseRegistration,
} from "@/features/members/members";
import {
  createMember,
  isStaffEmail,
  isUniqueViolation,
} from "@/features/members/members-queries";
import { AUTH_FAILURES, type AuthFailure } from "@/server/auth/authenticate";
import { hashPassword } from "@/server/password";
import { clientIp, rateLimit } from "@/server/rate-limit";

export type FormState = {
  /** Erreurs par champ (clé = nom du champ ; « form » = message général). */
  errors?: Record<string, string>;
  /** Valeurs à remettre dans les champs (jamais les mots de passe). */
  values?: Record<string, string>;
};

const WINDOW = 15 * 60_000;
const tooMany: FormState = {
  errors: { form: "Trop de tentatives. Réessayez dans quelques minutes." },
};

/** N'accepte qu'un chemin interne : évite la redirection vers un site externe. */
const safePath = (value: FormDataEntryValue | null, fallback = "/") =>
  typeof value === "string" && value.startsWith("/") && !value.startsWith("//")
    ? value
    : fallback;

const isFailure = (value: unknown): value is AuthFailure =>
  AUTH_FAILURES.includes(value as AuthFailure);

/** Retrouve la cause précise, qu'Auth.js ait relancé l'erreur telle quelle ou l'ait enveloppée. */
function failureOf(error: unknown): AuthFailure | undefined {
  const direct = (error as { code?: unknown })?.code;
  if (isFailure(direct)) return direct;
  const wrapped = (error as { cause?: { err?: { code?: unknown } } })?.cause?.err?.code;
  return isFailure(wrapped) ? wrapped : undefined;
}

const text = (value: FormDataEntryValue | null, max = 200) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

export async function loginAction(_previous: FormState, form: FormData): Promise<FormState> {
  const ip = clientIp(await headers());
  if (!rateLimit(`login:${ip}`, { limit: 20, windowMs: WINDOW }).ok) return tooMany;

  const email = text(form.get("email")).toLowerCase();
  const password = typeof form.get("password") === "string" ? (form.get("password") as string) : "";
  const callbackUrl = safePath(form.get("callbackUrl"));
  let reason: AuthFailure | "unavailable" | null = null;

  try {
    const url = await signIn("credentials", { email, password, redirect: false });
    if (new URL(String(url), "http://localhost").searchParams.has("error")) reason = "wrong_password";
  } catch (error) {
    reason = failureOf(error) ?? "unavailable";
    if (reason === "unavailable") console.error("[connexion] erreur inattendue :", error);
  }

  if (reason) {
    const { field, message } = LOGIN_MESSAGES[reason];
    return { errors: { [field]: message }, values: { email } };
  }

  // Le serveur décide : équipe → administration (puis espace du rôle) ; public → retour au site.
  if (await isStaffEmail(email)) {
    redirect(callbackUrl.startsWith("/admin") ? callbackUrl : "/admin");
  }
  redirect(callbackUrl.startsWith("/admin") ? "/" : callbackUrl);
}

export async function registerAction(_previous: FormState, form: FormData): Promise<FormState> {
  // Champ piège : un robot le remplit. Faux succès, rien n'est enregistré.
  if (text(form.get("website"))) redirect("/?inscription=ok");

  const ip = clientIp(await headers());
  if (!rateLimit(`register:${ip}`, { limit: 5, windowMs: WINDOW }).ok) return tooMany;

  const parsed = parseRegistration(form);
  if (!parsed.ok) return { errors: parsed.errors, values: parsed.values };
  const { data } = parsed;
  const values = {
    firstName: data.firstName,
    lastName: data.lastName,
    email: data.email,
    notifyNewRecipes: data.notifyNewRecipes ? "on" : "",
  };

  if (await isStaffEmail(data.email)) {
    return { errors: { email: "Cette adresse ne peut pas être utilisée pour une inscription." }, values };
  }

  try {
    await createMember({
      firstName: data.firstName,
      lastName: data.lastName,
      email: data.email,
      passwordHash: await hashPassword(data.password),
      notifyNewRecipes: data.notifyNewRecipes,
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return { errors: { email: "Un compte existe déjà avec cette adresse. Connectez-vous." }, values };
    }
    console.error("[inscription] erreur inattendue :", error);
    return { errors: { form: "Inscription impossible pour le moment. Réessayez plus tard." }, values };
  }

  // Connexion automatique, puis retour sur le site avec le message de confirmation.
  try {
    await signIn("credentials", { email: data.email, password: data.password, redirect: false });
  } catch (error) {
    console.error("[inscription] connexion automatique impossible :", error);
    redirect("/connexion?inscription=ok");
  }
  redirect("/?inscription=ok");
}

export async function googleAction(form: FormData) {
  if (!googleEnabled()) redirect("/connexion?erreur=google-indisponible");
  const registering = form.get("mode") === "inscription";
  await signIn("google", { redirectTo: registering ? "/?inscription=ok" : safePath(form.get("callbackUrl")) });
}

export async function logoutAction() {
  await signOut({ redirectTo: "/" });
}