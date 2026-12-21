import { LOGO_PATHS as P } from "./logo-paths";
import { TRACE_CON_T, TRACE_EMB_T } from "./logo-trace";

/**
 * Tracés d'origine du logo, déclarés UNE seule fois dans la page (rendu serveur).
 * L'introduction et le logo de l'en-tête les réutilisent avec <use href="#sc-…">.
 * Aucune déformation : seuls les remplissages, traits et calques changent.
 */
export function LogoSprite() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width="0"
      height="0"
      style={{ position: "absolute", overflow: "hidden" }}
    >
      <defs>
        <path id="sc-emb-g" d={P.emblemGreen} pathLength={1} fillRule="evenodd" clipRule="evenodd" />
        <path id="sc-emb-t" d={P.emblemTerra} pathLength={1} fillRule="evenodd" clipRule="evenodd" />
        <path id="sc-sav-g" d={P.saveurGreen} pathLength={1} fillRule="evenodd" clipRule="evenodd" />
        <path id="sc-sav-t" d={P.saveurTerra} pathLength={1} fillRule="evenodd" clipRule="evenodd" />
        <path id="sc-con-t" d={P.congoTerra} pathLength={1} fillRule="evenodd" clipRule="evenodd" />
        <path id="sc-slogan" d={P.slogan} pathLength={1} fillRule="evenodd" clipRule="evenodd" />

        <path id="sc-trace-emb-t" d={TRACE_EMB_T} pathLength={1} />
        <path id="sc-trace-con-t" d={TRACE_CON_T} pathLength={1} />

        {/* Éclairage : haut-gauche clair, bas-droite ombré (relief discret) */}
        <linearGradient id="sc-light-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.3" />
          <stop offset="0.45" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="1" stopColor="#000000" stopOpacity="0.35" />
        </linearGradient>
        <linearGradient id="sc-light-t" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffe3cc" stopOpacity="0.4" />
          <stop offset="0.5" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="1" stopColor="#3a1a08" stopOpacity="0.3" />
        </linearGradient>
        {/* Bande de lumière du balayage */}
        <linearGradient id="sc-sweep-grad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff4e0" stopOpacity="0.8" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>

        {/* Zones où la lumière est visible : uniquement sur les formes du logo */}
        <clipPath id="sc-clip-logo">
          <use href="#sc-emb-g" />
          <use href="#sc-emb-t" />
          <use href="#sc-sav-g" />
          <use href="#sc-con-t" />
        </clipPath>
        <clipPath id="sc-clip-intro">
          <use href="#sc-emb-g" />
          <use href="#sc-emb-t" />
          <use href="#sc-sav-g" />
          <use href="#sc-con-t" />
          <use href="#sc-slogan" />
        </clipPath>
      </defs>
    </svg>
  );
}
