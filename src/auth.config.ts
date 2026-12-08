import type { NextAuthConfig } from "next-auth";
import { ROLES, type Role } from "@/lib/contracts";

const isRole = (value: unknown): value is Role => ROLES.includes(value as Role);

/** Partie de la configuration sans accès base de données (réutilisée par proxy.ts). */
export const authConfig = {
  pages: { signIn: "/admin/login" },
  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 8, // la session expire après 8 h
  },
  providers: [], // le provider Credentials est ajouté dans src/auth.ts
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.id = user.id as string;
        token.role = user.role;
      }
      return token;
    },
    session({ session, token }) {
      if (typeof token.id === "string" && isRole(token.role)) {
        session.user.id = token.id;
        session.user.role = token.role;
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
