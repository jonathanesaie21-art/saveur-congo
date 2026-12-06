import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { authConfig } from "@/auth.config";
import { authenticate } from "@/server/auth/authenticate";
import { LoginFailed } from "@/server/auth/login-failed";
import { prisma } from "@/server/db";

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(credentials) {
        const result = await authenticate(credentials, (email) =>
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
        );
        if (!result.ok) throw new LoginFailed(result.reason);
        return result.user;
      },
    }),
  ],
});
