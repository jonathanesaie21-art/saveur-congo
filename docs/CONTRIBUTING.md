# Guide de contribution

## Branches
- `main` : version stable et protégée.
- `dev` : intégration.
- `feature/<nom>` : fonctionnalité.
- `fix/<nom>` : correction.
- `docs/<nom>` : documentation.

## Flux
1. Partir de `dev` à jour.
2. Créer une branche dédiée.
3. Réaliser une tâche identifiée.
4. Vérifier les changements et les tests disponibles.
5. Ouvrir une Pull Request vers `dev`.
6. Décrire le changement et les vérifications.
7. Traiter les retours avant fusion.

`main` reçoit uniquement des versions validées depuis `dev`.

## Commits
Préfixes : `feat:`, `fix:`, `docs:`, `chore:`, `test:`, `refactor:`.

## Pull Requests
Expliquer le besoin, décrire les changements, indiquer les tests, signaler les limites et joindre des captures si l'interface est concernée.

## Qualité
Respecter TypeScript, ne pas committer de secrets, contrôler les permissions côté serveur, tester les parcours critiques, sourcer les informations patrimoniales et respecter les droits des photographies.
