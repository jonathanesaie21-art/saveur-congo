"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Button, Field, Notice, TextInput } from "@/components/ui";
import {
  changePasswordAction,
  requestEmailChangeAction,
  updateProfileAction,
  type SettingsState,
} from "./actions";

const EMPTY: SettingsState = {};

function Submit({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending ? "Enregistrement…" : label}
    </Button>
  );
}

function Feedback({ state }: { state: SettingsState }) {
  return (
    <>
      {state.errors?.form && <Notice tone="error">{state.errors.form}</Notice>}
      {state.success && <Notice>{state.success}</Notice>}
    </>
  );
}

function PasswordInput({ name, autoComplete, invalid }: { name: string; autoComplete: string; invalid: boolean }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <TextInput
        name={name}
        type={visible ? "text" : "password"}
        autoComplete={autoComplete}
        maxLength={200}
        aria-invalid={invalid}
        style={{ paddingRight: "5.5rem" }}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-pressed={visible}
        className="absolute bottom-0 right-0 flex h-12 items-center px-4 text-xs font-semibold text-forest/70 hover:text-forest focus-visible:ring-2 focus-visible:ring-clay"
      >
        {visible ? "Masquer" : "Afficher"}
      </button>
    </div>
  );
}

export function ProfileForm({ firstName, lastName }: { firstName: string; lastName: string }) {
  const [state, action] = useActionState(updateProfileAction, EMPTY);
  const errors = state.errors ?? {};
  const values = state.values ?? { firstName, lastName };
  return (
    <form action={action} noValidate className="space-y-5">
      <Feedback state={state} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Prénom" required error={errors.firstName}>
          <TextInput name="firstName" autoComplete="given-name" maxLength={60} defaultValue={values.firstName} aria-invalid={!!errors.firstName} />
        </Field>
        <Field label="Nom" required error={errors.lastName}>
          <TextInput name="lastName" autoComplete="family-name" maxLength={60} defaultValue={values.lastName} aria-invalid={!!errors.lastName} />
        </Field>
      </div>
      <Submit label="Enregistrer le nom" />
    </form>
  );
}

export function EmailForm({ currentEmail }: { currentEmail: string }) {
  const [state, action] = useActionState(requestEmailChangeAction, EMPTY);
  const errors = state.errors ?? {};
  return (
    <form action={action} noValidate className="space-y-5">
      <p className="text-sm text-muted">
        Adresse actuelle : <strong className="text-ink">{currentEmail}</strong>
      </p>
      <Feedback state={state} />
      <Field label="Nouvelle adresse e-mail" required hint="Un lien de confirmation y sera envoyé. Tant qu'il n'est pas ouvert, l'ancienne adresse reste active." error={errors.newEmail}>
        <TextInput name="newEmail" type="email" autoComplete="off" maxLength={200} defaultValue={state.values?.newEmail} aria-invalid={!!errors.newEmail} />
      </Field>
      <Field label="Mot de passe actuel" required error={errors.currentPassword}>
        <PasswordInput name="currentPassword" autoComplete="current-password" invalid={!!errors.currentPassword} />
      </Field>
      <Submit label="Envoyer le lien de confirmation" />
    </form>
  );
}

export function PasswordForm() {
  const [state, action] = useActionState(changePasswordAction, EMPTY);
  const errors = state.errors ?? {};
  return (
    <form action={action} noValidate className="space-y-5">
      <Feedback state={state} />
      <Field label="Mot de passe actuel" required error={errors.currentPassword}>
        <PasswordInput name="currentPassword" autoComplete="current-password" invalid={!!errors.currentPassword} />
      </Field>
      <Field label="Nouveau mot de passe" required hint="12 caractères minimum, avec au moins une lettre et un chiffre." error={errors.newPassword}>
        <PasswordInput name="newPassword" autoComplete="new-password" invalid={!!errors.newPassword} />
      </Field>
      <Field label="Confirmer le nouveau mot de passe" required error={errors.confirmPassword}>
        <PasswordInput name="confirmPassword" autoComplete="new-password" invalid={!!errors.confirmPassword} />
      </Field>
      <p className="text-xs leading-5 text-muted">
        Après le changement, toutes vos sessions sont fermées (celle-ci comprise) : vous vous reconnectez avec le nouveau mot de passe.
      </p>
      <Submit label="Changer le mot de passe" />
    </form>
  );
}
