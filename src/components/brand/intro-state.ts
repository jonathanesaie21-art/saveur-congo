/** État partagé (côté navigateur) : l'introduction de ce document est-elle terminée ? Remis à zéro à chaque rechargement (F5). */
let over = false;
const listeners = new Set<() => void>();

export function isIntroOver(): boolean {
  return over;
}

export function markIntroOver(): void {
  if (over) return;
  over = true;
  listeners.forEach((l) => l());
}

export function subscribeIntro(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
