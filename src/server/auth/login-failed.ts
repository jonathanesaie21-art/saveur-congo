import { CredentialsSignin } from "next-auth";
import type { AuthFailure } from "./authenticate";

/** Erreur de connexion portant la cause précise dans `code` (lue par la Server Action). */
export class LoginFailed extends CredentialsSignin {
  constructor(reason: AuthFailure) {
    super();
    this.code = reason;
  }
}
