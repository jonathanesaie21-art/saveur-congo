# Préparation de l'environnement

## Prérequis
- Node.js 22 LTS recommandé.
- npm et Git.
- PostgreSQL local ou distant.
- Visual Studio Code ou équivalent.

Vérifier les installations :

```bash
node --version
npm --version
git --version
```

## Initialisation Next.js
Dans un dépôt cloné et encore vide :

```bash
npx create-next-app@latest .
```

Choix recommandés : TypeScript, ESLint, Tailwind CSS, répertoire `src/`, App Router et alias `@/*`.

## Variables locales
Copier `.env.example` vers `.env`, puis remplacer les valeurs d'exemple. Ne jamais committer `.env`.

## Dépendances à ajouter ensuite
Installer Prisma CLI et Prisma Client, Auth.js et les outils de tests après vérification des versions compatibles.

## Environnements
Prévoir local, préproduction et production, avec des secrets distincts. Les fournisseurs PostgreSQL, e-mail et stockage média restent à choisir.
