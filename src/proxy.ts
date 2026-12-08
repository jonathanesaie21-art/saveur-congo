import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/auth.config";
import { decideAdminRoute } from "@/lib/permissions";

// Instance SANS base de données : le proxy lit seulement le jeton signé.
// Ce n'est qu'un premier filtre (confort, redirections, page 403). L'autorisation
// réelle reste dans les Route Handlers (requireAction) : ne jamais s'y fier seul.
const { auth } = NextAuth(authConfig);

export default auth((request) => {
  const { nextUrl } = request;
  const section = nextUrl.pathname.split("/")[2]; // /admin/<section>
  const decision = decideAdminRoute(request.auth?.user?.role, section);

  switch (decision.type) {
    case "login": {
      const login = new URL("/admin/login", nextUrl);
      login.searchParams.set("callbackUrl", nextUrl.pathname + nextUrl.search);
      return NextResponse.redirect(login);
    }
    case "redirect":
      return NextResponse.redirect(new URL(decision.to, nextUrl));
    case "forbidden":
      // L'URL reste /admin/<section> mais la réponse est un vrai 403 : aucun contenu de la rubrique n'est servi.
      return NextResponse.rewrite(new URL("/acces-refuse", nextUrl), {
        status: 403,
      });
    default:
      return NextResponse.next();
  }
});

export const config = { matcher: ["/admin/:path*"] };
