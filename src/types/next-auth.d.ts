import type { DefaultSession } from "next-auth";
import type { Role } from "@/lib/contracts";

declare module "next-auth" {
  interface User {
    /** Présent seulement pour l'équipe. */
    role?: Role;
    kind?: "staff" | "member";
  }
  interface Session {
    user: {
      id: string;
      role?: Role;
      kind: "staff" | "member";
      /** Seconde de connexion : sert à refuser une session ouverte avant un changement de mot de passe. */
      signedAt?: number;
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    role?: Role;
    kind: "staff" | "member";
    signedAt?: number;
  }
}
