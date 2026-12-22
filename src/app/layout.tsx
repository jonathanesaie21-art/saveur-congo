import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "SaveurCongo", template: "%s" },
  description: "La mémoire du patrimoine culinaire de la République du Congo.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className="h-full antialiased" suppressHydrationWarning>
      <body className="min-h-full flex flex-col">
        {/* Introduction déjà vue dans cet onglet : on le note avant le premier affichage (aucun clignotement). */}
        <Script id="sc-intro-seen" strategy="beforeInteractive">
          {`try{if(sessionStorage.getItem("sc-intro-seen"))document.documentElement.setAttribute("data-intro-seen","")}catch(e){}`}
        </Script>
        {children}
      </body>
    </html>
  );
}