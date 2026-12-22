/** État partagé (côté navigateur) : l'introduction est-elle terminée ? Mémorisée pour l'onglet (sessionStorage) : elle ne se rejoue pas au rechargement. */
let over = false;
const listeners = new Set<() => void>();

export function isIntroOver(): boolean {
  return over;
}

export function markIntroOver(): void {
  if (over) return;
  over = true;
  try {
    sessionStorage.setItem("sc-intro-seen", "1");
  } catch {
    /* stockage indisponible (navigation privée) : l'introduction pourra se rejouer */
  }
  listeners.forEach((l) => l());
}

export function subscribeIntro(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
