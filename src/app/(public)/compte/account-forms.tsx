"use client";

import { useActionState, useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";
import { Button, Checkbox, Field, Notice, TextInput } from "@/components/ui";
import {
  changePasswordAction,
  clearSearchesAction,
  linkContributionAction,
  savePreferencesAction,
  setPasswordAction,
  updateProfileAction,
  type AccountState,
} from "./actions";

const EMPTY: AccountState = {};

function Submit({ label, pendingLabel }: { label: string; pendingLabel: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending ? pendingLabel : label}
    </Button>
  );
}

function Feedback({ state }: { state: AccountState }) {
  if (state.errors?.form) return <Notice tone="error">{state.errors.form}</Notice>;
  if (state.ok) return <Notice>{state.ok}</Notice>;
  return null;
}

export function ProfileForm({ firstName, lastName }: { firstName: string; lastName: string }) {
  const [state, action] = useActionState(updateProfileAction, EMPTY);
  const errors = state.errors ?? {};
  return (
    <form action={action} noValidate className="space-y-5">
      <Feedback state={state} />
      <div className="grid gap-5 md:grid-cols-2">
        <Field label="Prénom" required error={errors.firstName}>
          <TextInput
            name="firstName"
            autoComplete="given-name"
            maxLength={60}
            defaultValue={state.values?.firstName ?? firstName}
            aria-invalid={!!errors.firstName}
          />
        </Field>
        <Field label="Nom" required error={errors.lastName}>
          <TextInput
            name="lastName"
            autoComplete="family-name"
            maxLength={60}
            defaultValue={state.values?.lastName ?? lastName}
            aria-invalid={!!errors.lastName}
          />
        </Field>
      </div>
      <Submit label="Enregistrer" pendingLabel="Enregistrement…" />
    </form>
  );
}

export function PasswordForm() {
  const [state, action] = useActionState(changePasswordAction, EMPTY);
  const formRef = useRef<HTMLFormElement>(null);
  const errors = state.errors ?? {};

  useEffect(() => {
    if (state.ok) formRef.current?.reset(); // les mots de passe ne restent jamais affichés
  }, [state]);

  return (
    <form ref={formRef} action={action} noValidate className="space-y-5">
      <Feedback state={state} />
      <Field label="Mot de passe actuel" required error={errors.current}>
        <TextInput name="current" type="password" autoComplete="current-password" maxLength={200} aria-invalid={!!errors.current} />
      </Field>
      <Field label="Nouveau mot de passe" required hint="10 caractères minimum, avec une lettre et un chiffre." error={errors.next}>
        <TextInput name="next" type="password" autoComplete="new-password" maxLength={200} aria-invalid={!!errors.next} />
      </Field>
      <Field label="Confirmer le nouveau mot de passe" required error={errors.confirm}>
        <TextInput name="confirm" type="password" autoComplete="new-password" maxLength={200} aria-invalid={!!errors.confirm} />
      </Field>
      <Submit label="Changer le mot de passe" pendingLabel="Modification…" />
    </form>
  );
}

export function SetPasswordForm() {
  const [state, action] = useActionState(setPasswordAction, EMPTY);
  const formRef = useRef<HTMLFormElement>(null);
  const errors = state.errors ?? {};

  useEffect(() => {
    if (state.ok) formRef.current?.reset(); // les mots de passe ne restent jamais affichés
  }, [state]);

  return (
    <form ref={formRef} action={action} noValidate className="space-y-5">
      <Feedback state={state} />
      <Field label="Nouveau mot de passe" required hint="10 caractères minimum, avec une lettre et un chiffre." error={errors.next}>
        <TextInput name="next" type="password" autoComplete="new-password" maxLength={200} aria-invalid={!!errors.next} />
      </Field>
      <Field label="Confirmer le mot de passe" required error={errors.confirm}>
        <TextInput name="confirm" type="password" autoComplete="new-password" maxLength={200} aria-invalid={!!errors.confirm} />
      </Field>
      <Submit label="Définir mon mot de passe" pendingLabel="Enregistrement…" />
    </form>
  );
}

export function PreferencesForm({ notifyNewRecipes, recordSearches }: { notifyNewRecipes: boolean; recordSearches: boolean }) {
  const [state, action] = useActionState(savePreferencesAction, EMPTY);
  return (
    <form action={action} className="space-y-4">
      <Feedback state={state} />
      <Checkbox name="notifyNewRecipes" defaultChecked={notifyNewRecipes}>
        Être prévenu(e) des nouvelles recettes (les courriers seront envoyés plus tard).
      </Checkbox>
      <Checkbox name="recordSearches" defaultChecked={recordSearches}>
        Garder l’historique de mes recherches sur le site (visible par moi seul, 90 jours, 50 recherches).
      </Checkbox>
      <Submit label="Enregistrer mes préférences" pendingLabel="Enregistrement…" />
    </form>
  );
}

export function ClearSearchesForm() {
  return (
    <form action={clearSearchesAction}>
      <Button type="submit" variant="outline">
        Effacer mon historique
      </Button>
    </form>
  );
}

export function LinkContributionForm() {
  const [state, action] = useActionState(linkContributionAction, EMPTY);
  const formRef = useRef<HTMLFormElement>(null);
  const errors = state.errors ?? {};

  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={action} noValidate className="space-y-5">
      <Feedback state={state} />
      <div className="grid gap-5 md:grid-cols-2">
        <Field label="Identifiant de suivi" required error={errors.publicId}>
          <TextInput name="publicId" placeholder="SC-…" maxLength={20} defaultValue={state.values?.publicId} aria-invalid={!!errors.publicId} />
        </Field>
        <Field label="Code secret de suivi" required error={errors.secret}>
          <TextInput name="secret" type="password" autoComplete="off" maxLength={40} aria-invalid={!!errors.secret} />
        </Field>
      </div>
      <Submit label="Rattacher à mon compte" pendingLabel="Vérification…" />
    </form>
  );
}