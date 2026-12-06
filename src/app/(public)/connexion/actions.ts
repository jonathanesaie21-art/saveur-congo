"use server";

import { redirect } from "next/navigation";
import { signIn, signOut } from "@/auth";
import { AUTH_FAILURES, type AuthFailure } from "@/server/auth/authenticate";

/** N'accepte qu'un chemin interne : évite la redirection vers un site externe. */
const safeRedirect = (value: FormDataEntryValue | null) =>
  typeof value === "string" && value.startsWith("/") && !value.startsWith("//")
    ? value
    : "/admin";

const isFailure = (value: unknown): value is AuthFailure =>
  AUTH_FAILURES.includes(value as AuthFailure);

/** Retrouve la cause précise, qu'Auth.js ait relancé l'erreur telle quelle ou l'ait enveloppée. */
function failureOf(error: unknown): AuthFailure | undefined {
  const direct = (error as { code?: unknown })?.code;
  if (isFailure(direct)) return direct;
  const wrapped = (error as { cause?: { err?: { code?: unknown } } })?.cause
    ?.err?.code;
  return isFailure(wrapped) ? wrapped : undefined;
}

export async function login(formData: FormData) {
  const target = safeRedirect(formData.get("callbackUrl"));
  const rawEmail = formData.get("email");
  const email =
    typeof rawEmail === "string" ? rawEmail.trim().slice(0, 200) : "";
  let reason: AuthFailure | "unavailable" | null = null;

  try {
    const url = await signIn("credentials", {
      email,
      password: formData.get("password"),
      redirect: false,
      redirectTo: target,
    });
    if (new URL(url, "http://localhost").searchParams.has("error"))
      reason = "wrong_password";
  } catch (error) {
    reason = failureOf(error) ?? "unavailable";
    if (reason === "unavailable")
      console.error("[connexion] erreur inattendue :", error); // visible dans le terminal
  }

  // La cause passe par l'URL : le serveur affiche le message, sans dépendre de l'état du formulaire.
  if (reason) {
    redirect(
      `/connexion?${new URLSearchParams({ error: reason, email, callbackUrl: target })}`,
    );
  }

  redirect(target); // hors du try : redirect() fonctionne en levant une exception
}

export async function logout() {
  await signOut({ redirectTo: "/connexion" });
}
