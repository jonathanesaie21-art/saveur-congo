"use client";

import { useLayoutEffect, useRef } from "react";
import { LOGO_VIEWBOX } from "./logo-paths";
import { isIntroOver } from "./intro-state";

const GREEN = "#244231";
const TERRA = "#B66B42";

/**
 * Logo permanent de l'en-tête (SANS accroche) : il se dessine à partir des tracés d'origine,
 * une lumière le traverse, le trait se rembobine, puis le logo reste affiché.
 * Les animations sont en CSS (src/styles/logo-anime.css) ; sur mobile et tablette elles
 * démarrent après l'introduction.
 */
export function NavLogo({ className }: { className?: string }) {
  const ref = useRef<SVGSVGElement>(null);

  // Lu après le montage, jamais pendant le rendu : le serveur et le navigateur produisent ainsi le même HTML.
  // Après une première introduction dans ce document, une navigation interne ne rejoue pas l'attente.
  useLayoutEffect(() => {
    if (isIntroOver()) ref.current?.setAttribute("data-soft", "");
  }, []);

  return (
    <svg
      ref={ref}
      className={`sc-nav-logo ${className ?? ""}`}
      viewBox={LOGO_VIEWBOX}
      aria-hidden="true"
      focusable="false"
    >
      <g className="sc-nav-fill">
        <use href="#sc-emb-g" fill={GREEN} />
        <use href="#sc-sav-g" fill={GREEN} />
        <use href="#sc-emb-t" fill={TERRA} />
        <use href="#sc-sav-t" fill={TERRA} />
        <use href="#sc-con-t" fill={TERRA} />
      </g>
      <g className="sc-nav-trace" fill="none" strokeWidth="6" strokeLinejoin="round">
        <use href="#sc-emb-g" stroke={GREEN} />
        <use href="#sc-trace-emb-t" stroke={TERRA} />
        <use href="#sc-sav-g" stroke={GREEN} />
        <use href="#sc-trace-con-t" stroke={TERRA} />
      </g>
      <g clipPath="url(#sc-clip-logo)">
        <rect className="sc-nav-sweep" x="0" y="0" width="320" height="1200" fill="url(#sc-sweep-grad)" opacity="0" />
      </g>
    </svg>
  );
}
