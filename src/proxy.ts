import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/auth.config";
import { canAccessSection, workspaceFor } from "@/lib/permissions";

// Instance SANS base de données : le proxy lit seulement le jeton signé.
// Ce n'est qu'un premier filtre (confort et redirections). L'autorisation réelle
// reste dans les Route Handlers (requireAction) : ne jamais s'y fier seul.
const { auth } = NextAuth(authConfig);

export default auth((request) => {
  const { nextUrl } = request;
  const role = request.auth?.user?.role;

  if (!role) {
    const login = new URL("/connexion", nextUrl);
    login.searchParams.set("callbackUrl", nextUrl.pathname + nextUrl.search);
    return NextResponse.redirect(login);
  }

  const section = nextUrl.pathname.split("/")[2]; // /admin/<section>
  if (!section || !canAccessSection(role, section)) {
    return NextResponse.redirect(new URL(`/admin/${workspaceFor(role)}`, nextUrl));
  }
  return NextResponse.next();
});

export const config = { matcher: ["/admin/:path*"] };
