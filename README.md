# SaveurCongo — Kit composants & contrat d'API

Ce dossier donne à l'équipe une base **commune** pour coder le frontend et le backend du même côté de la barrière :

- `src/lib/contracts.ts` : types, enums, statuts, DTO et codes d'erreur **partagés** (frontend + backend).
- `src/lib/permissions.ts` : matrice des rôles et des actions (cadrage §13).
- `src/components/` : composants React/Tailwind extraits du prototype Figma Make, sans logique de données.
- `src/styles/tokens.css` : design tokens Tailwind v4 (couleurs, polices).

Référence produit : *Dossier de cadrage SaveurCongo V2*. En cas de désaccord entre ce kit et le cadrage, **le cadrage fait foi** ; signaler l'écart au responsable du projet.

## 1. Installation dans le projet Next.js

```
src/
  lib/            ← copier tel quel (contracts.ts, permissions.ts, cn.ts)
  components/     ← copier tel quel
  styles/tokens.css
```

1. Dans `app/globals.css` : remplacer le contenu de départ par `@import '../styles/tokens.css';`
2. Les composants qui utilisent des hooks portent `'use client'` (Modal, Photo, SiteHeader, TrackingForm, FeedbackDialog, ModerationDecisionDialog, SubmissionReceipt). Les autres restent des Server Components utilisables côté serveur.
3. Import unique : `import { Button, DishCard, StatusBadge } from '@/components';`

## 2. Règles d'usage des composants

| Règle | Détail |
|---|---|
| Aucun accès aux données dans les composants | Ils reçoivent des props typées par `contracts.ts`. Le fetch se fait dans les pages / Server Components. |
| Pas de `localStorage` pour des données métier | Le prototype stockait contributions et sessions dans le navigateur : **à supprimer**. Tout passe par l'API. |
| Navigation | Chaque composant qui navigue accepte `linkComponent`. Avec Next.js : `linkComponent={Link}` (`next/link`). |
| Statuts | Toujours manipuler le **code** (`A_CORRIGER`), jamais le libellé français. `StatusBadge` et `STATUS_LABELS` traduisent à l'affichage. |
| Couleurs | Utiliser les tokens (`bg-forest`, `text-clay-text`, `border-forest/20`), pas de hex en dur. |
| Accessibilité | Cibles tactiles ≥ 48 px, `focus-visible`, `aria-*` déjà gérés. Ne pas les retirer. |
| Photos illustratives | Le texte alternatif doit indiquer « Photographie illustrative » tant que l'image ne documente pas le plat. |

### Catalogue des composants

**UI (`components/ui`)** : `Icon`, `Button` / `buttonClasses`, `Field` + `TextInput` `TextArea` `Select` `Checkbox` `FileInput`, `Badge` / `StatusBadge`, `Modal`, `Photo`, `Notice`, `EmptyState`, `Eyebrow`, `SectionHeading`, `Stepper`, `DataTable`.

**Public (`components/domain`)** : `DishCard`, `SearchBar`, `CategoryFilter`, `ContributionTypePicker`, `SubmissionReceipt`, `TrackingForm`, `TrackingStatusCard`, `FeedbackDialog` (correction et signalement).

**Administration (`components/admin`)** : `AdminSidebar` + `adminNavFor(role)`, `StatCard`, `ModerationTable`, `ModerationDecisionDialog`.

**Layout (`components/layout`)** : `SiteHeader`, `SiteFooter`, `BrandLogo`.

### Correspondance composant → endpoint

| Composant | Appelle (via la page parente) |
|---|---|
| `SearchBar`, `CategoryFilter`, `DishCard` | `GET /recipes`, `GET /categories` |
| Formulaire de contribution + `SubmissionReceipt` | `POST /contributions` |
| `TrackingForm` + `TrackingStatusCard` | `GET /contributions/track` |
| `FeedbackDialog` (correction) | `POST /recipes/{id}/corrections` |
| `FeedbackDialog` (signalement) | `POST /recipes/{id}/reports` |
| `ModerationTable` | `GET /admin/moderation` |
| `ModerationDecisionDialog` | `PATCH /admin/moderation/{id}` |
| Journal d'audit (`DataTable`) | `GET /admin/audit-log` |

## 3. Workflow et permissions

### Statuts d'une contribution

`BROUILLON → SOUMISE → EN_REVISION → ACCEPTEE | A_CORRIGER | REFUSEE`, puis `ACCEPTEE → PUBLIEE` (par un rôle habilité).
Corrections et signalements : `SIGNALEMENT_EN_ATTENTE → TRAITE`, la fiche publique n'est jamais modifiée automatiquement (RG07, RG11).

Transitions autorisées (`MODERATION_TRANSITIONS` dans `contracts.ts`, à appliquer **côté serveur**, sinon `409 STATUS_CONFLICT`) :

| De | Vers |
|---|---|
| `SOUMISE` | `EN_REVISION`, `ACCEPTEE`, `A_CORRIGER`, `REFUSEE` |
| `EN_REVISION` | `ACCEPTEE`, `A_CORRIGER`, `REFUSEE` |
| `A_CORRIGER` | `SOUMISE` (le contributeur renvoie une version corrigée) |
| `ACCEPTEE` | `PUBLIEE` (administrateur) |

### Rôles

| Action | Visiteur | Rédacteur | Modérateur | Admin unique |
|---|---|---|---|---|
| Consulter fiches publiées | oui | oui | oui | oui |
| Proposer correction / signalement | oui | oui | oui | oui |
| Créer / modifier un brouillon | non | oui | selon délégation | oui |
| Examiner contributions | non | selon délégation | oui | oui |
| Accepter / refuser / demander correction | non | non | oui | oui |
| Publier / dépublier | non | non | non par défaut | oui |
| Gérer utilisateurs et rôles | non | non | non | oui |
| Journal d'audit | non | ses actions | ses traitements | complet |

Un seul compte peut avoir le rôle `ADMINISTRATEUR` (RG12). Les « délégations » sont à `false` dans `permissions.ts` tant que le responsable du projet ne les a pas décidées.

> **Règle de sécurité** : `permissions.ts` sert à *afficher* l'interface. L'autorisation réelle est **toujours revérifiée côté serveur** (session Auth.js + rôle) dans chaque Route Handler `/admin/*`. Le prototype ne protégeait que l'interface.

## 4. Contrat d'API — `/api/v1`

### 4.1 Conventions

- Préfixe `/api/v1`, JSON UTF-8, dates ISO 8601 (UTC).
- Pagination : `?page=1&limit=12` (défaut 1 / 12, maximum 50).
- Liste : `{ "data": [...], "meta": { "page": 1, "limit": 12, "total": 42, "totalPages": 4 } }`.
- Erreur : `{ "error": { "code": "VALIDATION_ERROR", "message": "…", "fields": { "plat.nom": "Obligatoire" } } }`.
- Authentification des routes `/admin/*` : session Auth.js (cookie `HttpOnly`, `Secure`, `SameSite=Lax`).
- Routes publiques d'écriture : validation stricte, limitation de débit, protection anti-abus.
- Les types de ce contrat sont dans `src/lib/contracts.ts` (même noms que ci-dessous).

### 4.2 Codes de réponse

| HTTP | `error.code` | Quand |
|---|---|---|
| 200 / 201 | — | Succès / création |
| 400 | `VALIDATION_ERROR` | Paramètres ou corps invalides |
| 401 | `UNAUTHENTICATED` | Session absente ou expirée |
| 403 | `FORBIDDEN` | Rôle insuffisant |
| 404 | `NOT_FOUND` | Ressource absente **ou non publique** |
| 409 | `STATUS_CONFLICT` | Transition de statut interdite |
| 413 | `PAYLOAD_TOO_LARGE` | Fichier trop volumineux |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | Format d'image non accepté |
| 422 | `BUSINESS_RULE` | Règle métier violée (ex. droits non déclarés) |
| 429 | `RATE_LIMITED` | Limite dépassée ; en-tête `Retry-After` |
| 500 | `INTERNAL_ERROR` | Erreur serveur, message générique (aucun détail technique) |

### 4.3 Endpoints publics

| Méthode | Route | Usage | Accès |
|---|---|---|---|
| GET | `/recipes` | Catalogue | Public |
| GET | `/recipes/{slug}` | Fiche détaillée | Public |
| GET | `/categories` | Catégories | Public |
| GET | `/territories` | Référentiel territorial | Public |
| POST | `/contributions` | Soumettre une contribution | Public + anti-spam |
| GET | `/contributions/track` | Suivre une contribution | Secret requis |
| POST | `/contributions/{id}/revisions` | Répondre à une demande de correction *(ajout proposé)* | Secret requis |
| POST | `/recipes/{id}/corrections` | Proposer une correction | Public + anti-spam |
| POST | `/recipes/{id}/reports` | Signaler une information | Public + anti-spam |

#### `GET /recipes`

Query : `query`, `ingredient` *(Must, ex-S01)*, `category` (slug), `department` et `locality` *(Must, ex-S02)*, `page`, `limit`.
Ne renvoie **que** les fiches `PUBLIEE` (CV01). Réponse `200` : `Paginated<RecipeSummary>`.

```json
{
  "data": [
    {
      "id": "rec_01", "slug": "saka-saka", "name": "Saka-saka",
      "description": "Les feuilles de manioc, au cœur d’un savoir-faire à transmettre.",
      "category": { "id": "cat_01", "slug": "legumes-feuilles", "name": "Légumes & feuilles" },
      "imageUrl": null
    }
  ],
  "meta": { "page": 1, "limit": 12, "total": 1, "totalPages": 1 }
}
```

Requête vide : renvoie le catalogue complet paginé. Aucun résultat : `data: []` (c'est l'interface qui affiche l'état vide).

#### `GET /recipes/{slug}`

`200` : `RecipeDetail` (ingrédients, variantes distinctes, appellations, territoires justifiés, témoignages, sources, médias, `verification`). `404` si la fiche n'existe pas **ou n'est pas publiée**.

#### `GET /categories` · `GET /territories`

`200` : `{ "data": Category[] }` · `{ "data": Territory[] }`. Les territoires proposés viennent uniquement du référentiel validé (CV04).

#### `POST /contributions`

Corps : `ContributionCreate`.

```json
{
  "type": "RECETTE",
  "plat": { "nom": "Nom du plat", "description": "Description", "categorieId": "cat_123" },
  "ingredients": [{ "nom": "Ingrédient", "quantite": "2", "unite": "pièces" }],
  "etapes": ["Étape 1", "Étape 2"],
  "territoires": ["territory_01"],
  "sources": [{ "type": "TEMOIGNAGE", "reference": "Entretien codé T-004" }],
  "mediaIds": [],
  "contact": { "email": "facultatif@exemple.fr" },
  "declarationDroits": true
}
```

Réponse `201` : `ContributionCreated`.

```json
{
  "submissionId": "SC-7F3K9A2B",
  "trackingSecret": "affiché-une-seule-fois",
  "status": "SOUMISE",
  "message": "Contribution reçue pour examen."
}
```

Règles : statut initial `SOUMISE`, **aucune publication** (CV05) ; `declarationDroits` obligatoire à `true` si un média est joint, sinon `422` ; `recipeId` requis pour `VARIANTE`, `APPELLATION`, `PHOTO`, `TEMOIGNAGE`. E-mail facultatif, utilisé uniquement pour les notifications (RG10). Anti-spam obligatoire (limitation de débit + champ piège ou CAPTCHA, au choix de l'équipe).

#### `GET /contributions/track`

Query : `id` (identifiant public). Secret dans l'en-tête `X-Tracking-Secret` *(écart proposé vs cadrage, voir §6)*.
`200` : `ContributionTrackView`. **Tout échec (id inconnu ou secret faux) renvoie le même `404`** avec le même message, sans aucune donnée (CV06). Limitation de débit stricte par IP et par identifiant.

#### `POST /contributions/{id}/revisions` *(ajout proposé)*

Couvre l'étape 6 du parcours contributeur. Secret dans `X-Tracking-Secret`. Corps : `ContributionRevision`. Autorisé uniquement si le statut est `A_CORRIGER` (sinon `409`). Résultat : statut `SOUMISE`, renvoyé en modération. `200` : `ContributionTrackView`.

#### `POST /recipes/{id}/corrections` · `POST /recipes/{id}/reports`

Corps : `CorrectionCreate` / `ReportCreate` (`reason` obligatoire pour un signalement). `201` : `{ "id": "COR-…", "status": "SIGNALEMENT_EN_ATTENTE" }`. La fiche reste inchangée (RG07, RG11).

### 4.4 Endpoints d'administration (session + rôle vérifiés côté serveur)

| Méthode | Route | Usage | Accès |
|---|---|---|---|
| GET | `/admin/moderation` | Lister contributions, corrections, signalements | Modérateur / Admin |
| GET | `/admin/moderation/{id}` | Détail d'un élément | Modérateur / Admin |
| PATCH | `/admin/moderation/{id}` | Décider | Modérateur / Admin |
| GET | `/admin/recipes` | Lister les fiches (brouillons, à valider, publiées) | Rédacteur (hors publiées) / Admin |
| POST | `/admin/recipes` | Créer un brouillon | Rédacteur / Admin |
| PATCH | `/admin/recipes/{id}` | Modifier une fiche | Rédacteur (brouillon uniquement) / Admin |
| POST | `/admin/recipes/{id}/submit` | Transmettre pour validation *(ajout proposé)* | Rédacteur / Admin |
| POST | `/admin/recipes/{id}/publish` | Publier | Admin |
| POST | `/admin/recipes/{id}/unpublish` | Dépublier | Admin |
| GET | `/admin/audit-log` | Journal des décisions | Admin (complet) ; Modérateur / Rédacteur (le leur) |
| GET | `/admin/users` · PATCH `/admin/users/{id}` | Utilisateurs, rôle, suspension *(ajout proposé)* | Admin |

#### `GET /admin/moderation`

Query : `kind` (`CONTRIBUTION` \| `CORRECTION` \| `SIGNALEMENT`), `status`, `query` (nom ou identifiant), `page`, `limit`. `200` : `Paginated<ModerationItem>`.

#### `PATCH /admin/moderation/{id}`

```json
{ "decision": "A_CORRIGER", "comment": "Merci de préciser la langue et la source de cette appellation." }
```

- `decision` : `EN_REVISION` \| `ACCEPTEE` \| `A_CORRIGER` \| `REFUSEE` (contributions), `TRAITE` (corrections et signalements).
- `comment` **obligatoire** (RG09), sinon `422`.
- Transition invalide : `409`.
- Effet : met à jour le statut et écrit une ligne d'audit (acteur, rôle, date, ancien et nouveau statut, motif) **dans la même transaction**.
- `ACCEPTEE` ne publie rien (RG07). `200` : `ModerationDetail`.

#### `POST /admin/recipes/{id}/publish`

Administrateur uniquement. Contrôles : nom, description et catégorie présents (RG01) ; au moins une source ; si un média est présent, droits validés (CV11) ; sinon `422` avec `fields`. Action historisée. `200` : `RecipeDetail`.

#### `GET /admin/audit-log`

Query : `action`, `actorId`, `from`, `to`, `page`, `limit`. `200` : `Paginated<AuditLogEntry>`. Le filtrage par rôle (« le sien » / « ses traitements ») est appliqué **par le serveur**, pas par l'interface.

### 4.5 Médias *(à finaliser — cadrage §18)*

Le fournisseur de stockage et les limites restent à décider. Proposition pour ne pas bloquer le travail :

- `POST /contributions/media` (multipart, public + anti-spam) → `201 { "mediaId": "med_…" }`, puis `mediaIds` dans `POST /contributions`.
- Formats `image/jpeg`, `image/png`, `image/webp`, 2 Mo maximum (`ALLOWED_IMAGE_TYPES`, `MAX_IMAGE_BYTES`).
- Le serveur **revérifie** le type réel (signature du fichier, pas seulement l'en-tête `Content-Type`), renomme le fichier et ne publie jamais un média sans droits validés.

## 5. Sécurité — à respecter dès le premier commit

1. **Secret de suivi** : généré avec un générateur cryptographique (`crypto.randomBytes(16)` minimum, 128 bits), affiché une seule fois, stocké uniquement sous forme d'empreinte. Le prototype utilisait `crypto.randomUUID().slice(0, 12)` : entropie trop faible, à ne pas reprendre.
2. Comparaison de l'empreinte en temps constant, message d'erreur identique pour id inconnu et secret faux.
3. Le secret ne passe jamais dans une URL, un journal, un outil d'analyse ni le `localStorage`.
4. Toutes les entrées publiques sont validées côté serveur (le contrôle navigateur n'est qu'un confort).
5. Chaque route `/admin/*` vérifie la session **et** la permission avant toute lecture ou écriture.
6. Pas de secrets dans Git : variables d'environnement uniquement.
7. Le mot de passe de démonstration (`Demo2026!`) et les comptes `@saveurcongo.demo` du prototype ne doivent exister dans aucun environnement réel.

## 6. Points à faire valider par le responsable du projet

| # | Point | Proposition de ce kit |
|---|---|---|
| 1 | Secret de suivi dans l'URL (`GET /contributions/track?id=…&secret=…`) : l'URL finit dans les journaux de serveur et l'historique du navigateur | En-tête `X-Tracking-Secret` (ou `POST`) |
| 2 | Étape 6 du parcours contributeur sans endpoint dans le cadrage | `POST /contributions/{id}/revisions` |
| 3 | Statut après réponse à une demande de correction : le cadrage dit « remet en modération », le prototype passait à « En cours d'examen » | `SOUMISE` |
| 4 | Statut `A_VALIDER` d'une fiche (rédacteur → administrateur) absent du workflow du cadrage | `RecipeStatus` = `BROUILLON`, `A_VALIDER`, `PUBLIEE` |
| 5 | Le prototype fusionne « variante » et « appellation » en un seul type | Deux types distincts (`VARIANTE`, `APPELLATION`) |
| 6 | Endpoints de gestion des utilisateurs et de transmission pour validation absents de §11 | `/admin/users`, `/admin/recipes/{id}/submit` |
| 7 | Délégations (« selon délégation ») : rédacteur qui examine, modérateur qui publie | Désactivées par défaut |
| 8 | Stockage média, e-mail transactionnel, tailles et formats finaux (§18) | Valeurs provisoires du §4.5 |

## 7. Divergences connues entre le prototype et le contrat

- Le prototype stocke tout dans le navigateur ; le contrat suppose un serveur (Prisma + PostgreSQL).
- Le prototype utilise des libellés français comme valeurs de statut ; le contrat utilise des codes.
- Le rôle « Administrateur unique » du prototype est `ADMINISTRATEUR` dans le contrat ; l'unicité est une contrainte base de données.
- Les images Unsplash du prototype sont des illustrations de démonstration, pas une documentation des plats : ne pas les importer comme données de production.
