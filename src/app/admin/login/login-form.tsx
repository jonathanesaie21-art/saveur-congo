"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { Button, Field, TextInput } from "@/components/ui";
import { login } from "./actions";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" fullWidth disabled={pending}>
      {pending ? "Connexion…" : "Se connecter"}
    </Button>
  );
}

function EyeIcon({ crossed }: { crossed: boolean }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
      {crossed && <path d="M3 3l18 18" />}
    </svg>
  );
}

type LoginFormProps = {
  callbackUrl: string;
  defaultEmail?: string;
  emailError?: string;
  passwordError?: string;
  formError?: string;
};

export function LoginForm({
  callbackUrl,
  defaultEmail,
  emailError,
  passwordError,
  formError,
}: LoginFormProps) {
  const [visible, setVisible] = useState(false);

  return (
    <form action={login} noValidate className="mt-8 space-y-5">
      <input type="hidden" name="callbackUrl" value={callbackUrl} />
      {formError && (
        <p role="alert" className="text-sm text-danger">
          {formError}
        </p>
      )}
      <Field label="Adresse e-mail" required error={emailError}>
        <TextInput
          name="email"
          type="email"
          autoComplete="username"
          maxLength={200}
          defaultValue={defaultEmail}
          autoFocus={!!emailError}
          aria-invalid={!!emailError}
        />
      </Field>
      <Field label="Mot de passe" required error={passwordError}>
        <div className="relative">
          <TextInput
            name="password"
            type={visible ? "text" : "password"}
            autoComplete="current-password"
            maxLength={200}
            autoFocus={!!passwordError}
            aria-invalid={!!passwordError}
            style={{ paddingRight: "3rem" }}
          />
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={
              visible ? "Masquer le mot de passe" : "Afficher le mot de passe"
            }
            aria-pressed={visible}
            className="absolute bottom-0 right-0 flex h-12 w-12 items-center justify-center text-forest/70 hover:text-forest focus-visible:ring-2 focus-visible:ring-clay"
          >
            <EyeIcon crossed={visible} />
          </button>
        </div>
      </Field>
      <SubmitButton />
    </form>
  );
}
