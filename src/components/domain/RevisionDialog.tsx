"use client";

import { useState, type FormEvent } from "react";
import { Button } from "../ui/Button";
import { Field, TextArea, TextInput } from "../ui/Field";
import { Modal } from "../ui/Modal";

export interface RevisionValues {
  message: string;
  nom?: string;
  description?: string;
}

/**
 * Réponse à une demande de correction de la modération (statut A_CORRIGER).
 * Les champs laissés vides ne sont pas modifiés. La contribution repasse en modération, rien n'est publié.
 */
export function RevisionDialog({
  currentName,
  moderatorComment,
  pending,
  error,
  onSubmit,
  onClose,
}: {
  currentName: string;
  moderatorComment?: string | null;
  pending?: boolean;
  error?: string;
  onSubmit: (values: RevisionValues) => void | Promise<void>;
  onClose: () => void;
}) {
  const [message, setMessage] = useState("");
  const [nom, setNom] = useState("");
  const [description, setDescription] = useState("");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void onSubmit({
      message,
      nom: nom || undefined,
      description: description || undefined,
    });
  };

  return (
    <Modal title="Répondre à la demande" onClose={onClose}>
      <form className="space-y-5" onSubmit={submit}>
        <p className="text-sm leading-7">
          {currentName} · Votre réponse repasse en examen. Rien n’est publié
          automatiquement.
        </p>
        {moderatorComment && (
          <p className="border-l-4 border-clay bg-white/60 p-4 text-sm leading-6">
            <strong>Demande de l’équipe :</strong> {moderatorComment}
          </p>
        )}
        <Field
          label="Votre réponse"
          required
          hint="Expliquez ce que vous avez complété ou corrigé."
        >
          <TextArea
            required
            rows={4}
            maxLength={2000}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
        </Field>
        <Field
          label="Nouveau nom (facultatif)"
          hint="Laissez vide pour conserver le nom actuel."
        >
          <TextInput
            maxLength={120}
            value={nom}
            onChange={(e) => setNom(e.target.value)}
            placeholder={currentName}
          />
        </Field>
        <Field
          label="Description corrigée (facultatif)"
          hint="Laissez vide pour conserver la description actuelle."
        >
          <TextArea
            rows={5}
            maxLength={5000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </Field>
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <Button type="submit" icon="check" disabled={pending}>
          {pending ? "Envoi…" : "Envoyer ma réponse"}
        </Button>
      </form>
    </Modal>
  );
}
