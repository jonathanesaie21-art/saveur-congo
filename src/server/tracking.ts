import { randomInt } from "node:crypto";
import { hashPassword, verifyPassword } from "./password";

// 32 caractères sans I, O, 0, 1 : faciles à recopier sans erreur.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const pick = (length: number) => Array.from({ length }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");

/** Identifiant public de suivi, affiché au contributeur : SC-XXXXXXXX. */
export const generatePublicId = () => `SC-${pick(8)}`;

/** Secret de suivi : 16 caractères aléatoires (80 bits), groupés par 4 : XXXX-XXXX-XXXX-XXXX. */
export const generateSecret = () => pick(16).replace(/(.{4})(?=.)/g, "$1-");

/** Tolère minuscules, espaces et tirets à la saisie. */
export const normalizeSecret = (input: string) => input.toUpperCase().replace(/[\s-]/g, "");

/** Empreinte scrypt avec sel (RG06). Le secret en clair n'est jamais stocké. */
export const hashSecret = (secret: string) => hashPassword(normalizeSecret(secret));
export const verifySecret = (secret: string, stored: string) => verifyPassword(normalizeSecret(secret), stored);