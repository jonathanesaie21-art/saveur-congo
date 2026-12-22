"use client";

import { useEffect, useState, useSyncExternalStore, type AnimationEvent, type CSSProperties } from "react";
import { INTRO_VIEWBOX } from "./logo-paths";
import { isIntroOver, markIntroOver, subscribeIntro } from "./intro-state";

const GREEN = "#244231";
const TERRA = "#B66B42";
const INK = "#312D25";

/** Après « Passer », l'animation de l'en-tête démarre après ce délai (ms). */
const NAV_DELAY_AFTER_SKIP_MS = 600;

/** Fines particules (positions fixes : le rendu serveur et le rendu navigateur doivent être identiques). */
const DOTS = [
  [8, 18, 4, 0.2], [22, 72, 3, 1.1], [35, 30, 5, 0.6], [48, 85, 3, 1.8], [62, 22, 4, 0.9],
  [74, 64, 5, 0.4], [88, 38, 3, 1.5], [14, 48, 4, 2.2], [56, 52, 3, 2.6], [82, 82, 4, 1.3],
  [28, 90, 3, 2.9], [92, 14, 4, 0.8],
] as const;

/** Redémarre les animations du logo de l'en-tête : elles commencent juste après la sortie rapide de l'introduction. */
function retimeNavAnimations() {
  try {
    const nav = document.querySelector(".sc-nav-logo");
    if (!nav) return;
    const raw = getComputedStyle(nav).getPropertyValue("--sc-nav-delay").trim();
    const base = raw.endsWith("ms") ? parseFloat(raw) : parseFloat(raw) * 1000;
    if (Number.isNaN(base)) return;
    for (const a of document.getAnimations()) {
      if (!(a as CSSAnimation).animationName?.startsWith("sc-nav")) continue;
      const timing = a.effect?.getTiming();
      if (!a.effect || !timing) continue;
      a.effect.updateTiming({ delay: Number(timing.delay ?? 0) - base + NAV_DELAY_AFTER_SKIP_MS });
      a.currentTime = 0;
    }
  } catch {
    /* sans effet : l'animation de l'en-tête suivra simplement son calendrier normal */
  }
}

/**
 * Scène d'introduction, MOBILE et TABLETTE uniquement (moins de 1024 px) ; masquée sur ordinateur et si
 * l'utilisateur demande moins d'animations. Elle est rendue côté serveur et animée en CSS : elle couvre le site
 * dès le premier affichage (aucun contenu visible avant la fin). Elle ne se joue qu'une fois par visite (par onglet) :
 * pas au rechargement, pas à chaque navigation interne. L'accroche n'existe QUE dans cette scène.
 */
export function LogoIntro() {
  const over = useSyncExternalStore(subscribeIntro, isIntroOver, () => false);
  const [skip, setSkip] = useState(false);

  useEffect(() => {
    // Ordinateur, ou « moins d'animations » : rien à jouer, on retire le calque (et on évite qu'un
    // redimensionnement de la fenêtre le déclenche plus tard).
    const small = window.matchMedia("(max-width: 1023.98px)").matches;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let seen = false;
    try {
      seen = sessionStorage.getItem("sc-intro-seen") === "1";
    } catch {
      /* ignoré */
    }
    if (!small || calm || seen) markIntroOver();
  }, []);

  if (over) return null;

  function onEnd(e: AnimationEvent<HTMLDivElement>) {
    if (e.target === e.currentTarget && (e.animationName === "sc-intro-out" || e.animationName === "sc-intro-skip")) {
      markIntroOver();
    }
  }

  function onSkip() {
    setSkip(true);
    retimeNavAnimations();
  }

  return (
    <div
      className="sc-intro"
      role="region"
      aria-label="Introduction SaveurCongo"
      data-skip={skip ? "" : undefined}
      onAnimationEnd={onEnd}
    >
      <div className="sc-intro-glow" aria-hidden="true" />
      <div className="sc-intro-dots" aria-hidden="true">
        {DOTS.map(([x, y, s, d]) => (
          <i key={`${x}-${y}`} style={{ "--x": `${x}%`, "--y": `${y}%`, "--s": `${s}px`, "--d": `${d}s` } as CSSProperties} />
        ))}
      </div>

      <svg className="sc-intro-logo" viewBox={INTRO_VIEWBOX} aria-hidden="true" focusable="false">
        {/* Phase 2 — emblème : relief (couches), traits, faces avant, éclairage */}
        <g className="ex ex-3 r-emb"><use href="#sc-emb-g" fill="#0f1f16" /></g>
        <g className="ex ex-2 r-emb"><use href="#sc-emb-g" fill="#15271c" /></g>
        <g className="ex ex-1 r-emb"><use href="#sc-emb-g" fill="#1b3326" /></g>
        <g className="ex ex-2 r-emb"><use href="#sc-emb-t" fill="#6d3d24" /></g>
        <g className="ex ex-1 r-emb"><use href="#sc-emb-t" fill="#8a4e2f" /></g>
        <g className="fi f-emb">
          <use href="#sc-emb-g" fill={GREEN} />
          <use href="#sc-emb-t" fill={TERRA} />
        </g>
        <g className="fi r-emb">
          <use href="#sc-emb-g" fill="url(#sc-light-g)" />
          <use href="#sc-emb-t" fill="url(#sc-light-t)" />
        </g>
        <g className="tr" strokeWidth="5">
          <use className="t-emb-g" href="#sc-emb-g" stroke={GREEN} />
          <use className="t-emb-t" href="#sc-trace-emb-t" stroke={TERRA} />
        </g>

        {/* Phase 3 — nom « SaveurCongo » */}
        <g className="ex ex-n1 r-name"><use href="#sc-sav-g" fill="#15271c" /></g>
        <g className="ex ex-n1 r-name"><use href="#sc-con-t" fill="#6d3d24" /></g>
        <g className="fi f-name">
          <use href="#sc-sav-g" fill={GREEN} />
          <use href="#sc-sav-t" fill={TERRA} />
          <use href="#sc-con-t" fill={TERRA} />
        </g>
        <g className="fi r-name">
          <use href="#sc-sav-g" fill="url(#sc-light-g)" />
          <use href="#sc-con-t" fill="url(#sc-light-t)" />
        </g>
        <g className="tr" strokeWidth="4">
          <use className="t-sav" href="#sc-sav-g" stroke={GREEN} />
          <use className="t-con" href="#sc-trace-con-t" stroke={TERRA} />
        </g>

        {/* Phase 4 — accroche (réservée à cette scène) et deux traits décoratifs */}
        <g className="fi f-slo">
          <use href="#sc-slogan" fill={INK} />
        </g>
        <g className="tr" strokeWidth="2.5">
          <use className="t-slo" href="#sc-slogan" stroke={INK} />
          <line className="t-line" x1="19" y1="1246.5" x2="81" y2="1246.5" stroke={INK} pathLength={1} />
          <line className="t-line" x1="1447" y1="1246.5" x2="1512" y2="1246.5" stroke={INK} pathLength={1} />
        </g>

        {/* Phase 5 — balayage de lumière */}
        <g clipPath="url(#sc-clip-intro)">
          <rect className="sc-intro-sweep" x="0" y="0" width="360" height="1302" fill="url(#sc-sweep-grad)" />
        </g>
      </svg>

      <button type="button" className="sc-intro-skip" onClick={onSkip} aria-label="Passer l'introduction">
        Passer
      </button>
    </div>
  );
}
