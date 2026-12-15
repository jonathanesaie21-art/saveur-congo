import type { NextAuthConfig } from "next-auth";
import { ROLES, type Role } from "@/lib/contracts";

const isRole = (value: unknown): value is Role => ROLES.includes(value as Role);

/** Partie de la configuration sans accès base de données (réutilisée par proxy.ts). */
export const authConfig = {
  pages: { signIn: "/connexion", error: "/connexion" },
  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 8, // la session expire après 8 h
  },
  providers: [], // Credentials et Google sont ajoutés dans src/auth.ts
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.id = user.id as string;
        token.role = user.role;
        token.kind = user.kind ?? "staff";
        token.signedAt = Math.floor(Date.now() / 1000);
      }
      return token;
    },
    session({ session, token }) {
      if (typeof token.id === "string") {
        session.user.id = token.id;
        session.user.kind = token.kind === "member" ? "member" : "staff";
        // Un membre du public n'a jamais de rôle : l'administration lui reste fermée.
        if (isRole(token.role)) session.user.role = token.role;
        if (typeof token.signedAt === "number") session.user.signedAt = token.signedAt;
      }
      return session;
    },
  },
} satisfies NextAuthConfig;