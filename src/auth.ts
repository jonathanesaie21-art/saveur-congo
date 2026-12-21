import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { authConfig } from "@/auth.config";
import { checkGoogleProfile } from "@/features/members/members";
import {
  findMemberByEmail,
  isStaffEmail,
  upsertGoogleMember,
} from "@/features/members/members-queries";
import { authenticateAny } from "@/server/auth/authenticate-any";
import { LoginFailed } from "@/server/auth/login-failed";
import { prisma } from "@/server/db";

/** Google n'est proposé que si les deux clés sont présentes dans .env. */
export const googleEnabled = () =>
  !!process.env.AUTH_GOOGLE_ID && !!process.env.AUTH_GOOGLE_SECRET;

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(credentials) {
        const result = await authenticateAny(credentials, {
          findStaff: (email) =>
            prisma.user.findUnique({
              where: { email },
              select: {
                id: true,
                name: true,
                email: true,
                role: true,
                passwordHash: true,
                enabled: true,
              },
            }),
          findMember: findMemberByEmail,
        });
        if (!result.ok) throw new LoginFailed(result.reason);
        return result.user;
      },
    }),
    ...(googleEnabled()
      ? [
          Google({
            clientId: process.env.AUTH_GOOGLE_ID,
            clientSecret: process.env.AUTH_GOOGLE_SECRET,
          }),
        ]
      : []),
  ],
  callbacks: {
    ...authConfig.callbacks,
    async signIn({ account, profile }) {
      if (account?.provider !== "google") return true;

      const google = checkGoogleProfile(profile as Record<string, unknown> | undefined);
      if (!google.ok) return "/connexion?erreur=google-email";

      // Une adresse de l'équipe ne passe jamais par Google seul : le mot de passe reste exigé.
      if (await isStaffEmail(google.email)) {
        return `/connexion?${new URLSearchParams({ erreur: "google-equipe", email: google.email })}`;
      }

      const member = await upsertGoogleMember(google);
      return member.enabled ? true : "/connexion?erreur=suspendu";
    },
    async jwt({ token, user, account, profile }) {
      if (account?.provider === "google") {
        const google = checkGoogleProfile(profile as Record<string, unknown> | undefined);
        const member = google.ok ? await findMemberByEmail(google.email) : null;
        if (member?.enabled) {
          token.id = member.id;
          token.kind = "member";
          token.role = undefined;
          token.name = `${member.firstName} ${member.lastName}`.trim();
        }
        return token;
      }
      if (user) {
        token.id = user.id as string;
        token.role = user.role;
        token.kind = user.kind ?? "staff";
        token.signedAt = Math.floor(Date.now() / 1000);
      }
      return token;
    },
  },
});