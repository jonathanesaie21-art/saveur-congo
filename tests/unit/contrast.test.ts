import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

// Lit les couleurs de src/styles/tokens.css : si une couleur change, le contraste est revérifié (WCAG AA, CV12).
const css = readFileSync(new URL("../../src/styles/tokens.css", import.meta.url), "utf8");
const color = (name: string): string => {
  const hex = new RegExp(`--color-${name}:\\s*(#[0-9a-fA-F]{6})`).exec(css)?.[1];
  assert.ok(hex, `couleur --color-${name} introuvable`);
  return hex;
};

const channel = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => channel(parseInt(hex.slice(i, i + 2), 16) / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const WHITE = "#ffffff";
const TEXT_ON_BACKGROUND: [string, string][] = [
  ["ink", "cream"], ["ink", "sand"], ["ink", "sage"],
  ["muted", "cream"], ["muted", "paper"], ["muted", "sand"], ["muted", "sage"], ["muted", "neutral-bg"],
  ["clay-text", "cream"], ["clay-text", "paper"], ["clay-text", "sand"],
  ["forest", "cream"], ["forest", "sand"], ["forest", "sage"],
  ["cream", "forest"], ["cream", "forest-deep"],
  ["danger", "danger-bg"], ["danger", "cream"],
  ["warning-text", "warning-bg"],
];

test("texte : contraste d'au moins 4,5:1 sur chaque fond utilisé (WCAG AA)", () => {
  for (const [text, background] of TEXT_ON_BACKGROUND) {
    const value = ratio(color(text), color(background));
    assert.ok(value >= 4.5, `${text} sur ${background} : ${value.toFixed(2)}:1`);
  }
});

test("texte blanc sur les fonds foncés et textes sur fond blanc", () => {
  for (const background of ["forest", "forest-soft", "forest-deep"]) {
    assert.ok(ratio(WHITE, color(background)) >= 4.5, `blanc sur ${background}`);
  }
  for (const text of ["muted", "clay-text", "danger", "ink"]) {
    assert.ok(ratio(color(text), WHITE) >= 4.5, `${text} sur blanc`);
  }
});

test("couleurs décoratives (clay, gold) : jamais en texte courant, contraste non exigé mais connu", () => {
  // clay est réservé aux filets et fonds de boutons à gros texte ; gold aux filets.
  assert.ok(ratio(color("clay"), color("cream")) >= 3, "clay sur cream (éléments graphiques : 3:1)");
});