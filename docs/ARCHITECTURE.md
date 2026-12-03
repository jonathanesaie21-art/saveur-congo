# Architecture technique — SaveurCongo

## Principes
- Next.js App Router avec TypeScript et répertoire `src/`.
- Séparation entre site public, administration et logique serveur.
- Organisation par domaines métier.
- PostgreSQL, Prisma et Auth.js.
- Contrôle des permissions côté serveur.
- Tests automatisés des parcours critiques.

## Organisation
- `src/app/(public)/` : pages publiques. Le groupe entre parenthèses n'apparaît pas dans l'URL.
- `src/app/admin/` : connexion et pages privées.
- `src/app/api/` : points d'entrée API si nécessaires.
- `src/components/ui/` : composants d'interface génériques.
- `src/components/layout/` : navigation et structures de pages.
- `src/components/shared/` : composants transversaux.
- `src/features/recipes/` : catalogue et fiches culinaires.
- `src/features/ingredients/` : ingrédients et relations avec les plats.
- `src/features/contributions/` : propositions et suivi.
- `src/features/moderation/` : examen et décisions.
- `src/features/reports/` : corrections et signalements.
- `src/features/users/` : utilisateurs, rôles et permissions.
- `src/lib/` : utilitaires et configuration partagés.
- `src/server/` : logique serveur et opérations sensibles.
- `prisma/` : futur schéma et migrations.
- `tests/` : tests unitaires, intégration et end-to-end.

## Domaines de données à modéliser
Utilisateurs, rôles, plats, catégories, ingrédients, relations plats-ingrédients, appellations locales, variantes, territoires, sources, témoignages, photographies et droits, contributions, secrets de suivi, corrections, signalements, décisions et historique.

Les relations et contraintes seront définies avant la création du schéma Prisma.

## Parcours de contribution
1. Le visiteur soumet une contribution sans compte.
2. Le serveur valide les données.
3. Un identifiant et un secret de suivi sont générés.
4. Le secret est stocké sous forme hachée, jamais en clair.
5. La contribution rejoint la file de modération.
6. Le modérateur examine contenu, sources et droits des médias.
7. Il accepte, refuse ou demande une correction.
8. La décision est historisée.
9. Une contribution acceptée suit le circuit éditorial avant publication.
10. Le contributeur est informé si un canal de notification est fourni et configuré.

## Sécurité
Contrôles côté serveur, validation des entrées et fichiers, vérification des rôles, protection des secrets, contrôle des médias et journalisation des décisions. Ne jamais exposer les secrets au navigateur.

## Déploiement cible
Vercel envisagé pour Next.js. Fournisseurs PostgreSQL, stockage média et e-mail à sélectionner. Prévoir des secrets distincts pour local, préproduction et production.
