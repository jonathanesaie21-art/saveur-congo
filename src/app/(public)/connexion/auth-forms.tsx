"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Button, Checkbox, Field, TextInput } from "@/components/ui";
import {
  googleAction,
  loginAction,
  registerAction,
  type FormState,
} from "./actions";

const EMPTY: FormState = {};

function Submit({
  label,
  pendingLabel,
}: {
  label: string;
  pendingLabel: string;
}) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" fullWidth disabled={pending}>
      {pending ? pendingLabel : label}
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

function PasswordInput({
  name,
  autoComplete,
  invalid,
}: {
  name: string;
  autoComplete: string;
  invalid: boolean;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <TextInput
        name={name}
        type={visible ? "text" : "password"}
        autoComplete={autoComplete}
        maxLength={200}
        aria-invalid={invalid}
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
  );
}

function GoogleButton({
  mode,
  enabled,
  callbackUrl,
}: {
  mode: "connexion" | "inscription";
  enabled: boolean;
  callbackUrl?: string;
}) {
  return (
    <form action={googleAction}>
      <input type="hidden" name="mode" value={mode} />
      {callbackUrl && (
        <input type="hidden" name="callbackUrl" value={callbackUrl} />
      )}
      <Button
        type="submit"
        variant="outline"
        fullWidth
        disabled={!enabled}
        title={enabled ? undefined : "Connexion Google bientôt disponible"}
      >
        {mode === "inscription"
          ? "S'inscrire avec Google"
          : "Continuer avec Google"}
      </Button>
      {!enabled && (
        <p className="mt-2 text-xs text-muted">
          Connexion Google bientôt disponible.
        </p>
      )}
    </form>
  );
}

function Separator() {
  return (
    <p
      className="my-6 flex items-center gap-4 text-xs uppercase tracking-[.2em] text-muted"
      aria-hidden="true"
    >
      <span className="h-px flex-1 bg-forest/15" />
      ou
      <span className="h-px flex-1 bg-forest/15" />
    </p>
  );
}

export function LoginForm({
  googleEnabled,
  callbackUrl,
  defaultEmail,
}: {
  googleEnabled: boolean;
  callbackUrl: string;
  defaultEmail?: string;
}) {
  const [state, action] = useActionState(loginAction, EMPTY);
  const errors = state.errors ?? {};
  return (
    <div>
      <GoogleButton
        mode="connexion"
        enabled={googleEnabled}
        callbackUrl={callbackUrl}
      />
      <Separator />
      <form action={action} noValidate className="space-y-5">
        <input type="hidden" name="callbackUrl" value={callbackUrl} />
        {errors.form && (
          <p role="alert" className="text-sm text-danger">
            {errors.form}
          </p>
        )}
        <Field label="Adresse e-mail" required error={errors.email}>
          <TextInput
            name="email"
            type="email"
            autoComplete="username"
            maxLength={200}
            defaultValue={state.values?.email ?? defaultEmail}
            autoFocus={!!errors.email}
            aria-invalid={!!errors.email}
          />
        </Field>
        <Field label="Mot de passe" required error={errors.password}>
          <PasswordInput
            name="password"
            autoComplete="current-password"
            invalid={!!errors.password}
          />
        </Field>
        <Submit label="Se connecter" pendingLabel="Connexion…" />
      </form>
    </div>
  );
}

export function RegisterForm({ googleEnabled }: { googleEnabled: boolean }) {
  const [state, action] = useActionState(registerAction, EMPTY);
  const errors = state.errors ?? {};
  const values = state.values ?? {};
  return (
    <div>
      <GoogleButton mode="inscription" enabled={googleEnabled} />
      <Separator />
      <form action={action} noValidate className="space-y-5">
        {/* Champ piège : invisible pour une personne, rempli par la plupart des robots. */}
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            left: "-10000px",
            width: 1,
            height: 1,
            overflow: "hidden",
          }}
        >
          <label>
            Ne pas remplir
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
            />
          </label>
        </div>
        {errors.form && (
          <p role="alert" className="text-sm text-danger">
            {errors.form}
          </p>
        )}
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Prénom" required error={errors.firstName}>
            <TextInput
              name="firstName"
              autoComplete="given-name"
              maxLength={60}
              defaultValue={values.firstName}
              aria-invalid={!!errors.firstName}
            />
          </Field>
          <Field label="Nom" required error={errors.lastName}>
            <TextInput
              name="lastName"
              autoComplete="family-name"
              maxLength={60}
              defaultValue={values.lastName}
              aria-invalid={!!errors.lastName}
            />
          </Field>
        </div>
        <Field label="Adresse e-mail" required error={errors.email}>
          <TextInput
            name="email"
            type="email"
            autoComplete="email"
            maxLength={200}
            defaultValue={values.email}
            aria-invalid={!!errors.email}
          />
        </Field>
        <Field
          label="Mot de passe"
          required
          hint="10 caractères minimum, avec au moins une lettre et un chiffre."
          error={errors.password}
        >
          <PasswordInput
            name="password"
            autoComplete="new-password"
            invalid={!!errors.password}
          />
        </Field>
        <Field
          label="Confirmer le mot de passe"
          required
          error={errors.confirmPassword}
        >
          <PasswordInput
            name="confirmPassword"
            autoComplete="new-password"
            invalid={!!errors.confirmPassword}
          />
        </Field>
        <Checkbox
          name="notifyNewRecipes"
          defaultChecked={values.notifyNewRecipes === "on"}
        >
          Je souhaite être prévenu(e) des nouvelles recettes ajoutées
          (facultatif).
        </Checkbox>
        <Submit label="Créer mon compte" pendingLabel="Création…" />
      </form>
    </div>
  );
}
