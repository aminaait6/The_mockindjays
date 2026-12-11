# GHALLA — frontend

L'interface de GHALLA : TanStack Start (Vite + TanStack Router), Tailwind v4,
shadcn/ui. Toutes les donnees viennent de l'API FastAPI du dossier `backend/`.

Le design a ete fait avec [Lovable](https://lovable.dev) et doit rester tel
quel : couleurs, polices, rayons, ombres et composants sont la charte
graphique du projet. Les tokens vivent dans `src/styles.css`, pas dans un
`tailwind.config.js`.

## Demarrer

```sh
npm install
cp .env.example .env.local      # PowerShell : Copy-Item .env.example .env.local
npm run dev                     # http://localhost:3000
```

`VITE_API_URL` est la seule variable, et c'est l'hote de l'API
(`http://localhost:8000` en local) : le prefixe `/api/v1` est ajoute par
`src/lib/api.ts`. **Aucun secret ne doit se trouver dans ce dossier** : tout ce
qui est prefixe `VITE_` est envoye au navigateur.

Le port 3000 n'est pas un detail : c'est celui que `CORS_ORIGINS` autorise
cote backend.

## Ou se trouve quoi

| Dossier / fichier      | Role                                                                                                     |
| ---------------------- | -------------------------------------------------------------------------------------------------------- |
| `src/lib/api.ts`       | la seule porte vers l'API : token, erreurs `{detail, code}`, pagination                                  |
| `src/lib/api-types.ts` | les types qui refletent `backend/app/schemas`                                                            |
| `src/lib/texts.ts`     | **tous** les textes de l'interface, en francais, en un seul endroit (pour ajouter l'arabe RTL plus tard) |
| `src/lib/auth.tsx`     | session, `GET /auth/me`, gardes de route par role                                                        |
| `src/lib/format.ts`    | DZD, kg, km, pourcentages, dates (`fr-DZ`)                                                               |
| `src/components/site`  | le site public                                                                                           |
| `src/components/dash`  | la coquille des tableaux de bord et ses briques                                                          |
| `src/routes`           | les pages (routage par fichiers ; `routeTree.gen.ts` est genere)                                         |

Les pages publiques sont volontairement minces : accueil, a propos, comment ca
marche, connexion, inscription, et le passeport public d'un lot
(`/passport/$slug`). Tout ce qui est fonctionnel est derriere la connexion,
dans le tableau de bord du role.

## Verifier

```sh
npm run lint        # eslint + prettier
npm run build       # doit passer avant toute PR
npm run test
```

`npm run test` contient des tests d'integration (`src/test/journey.test.tsx`,
`src/test/pages.test.tsx`) qui montent les vraies pages contre une vraie API,
avec les comptes de demonstration. Ils se desactivent tout seuls si aucune API
ne repond, donc pour les jouer vraiment :

```sh
cd ../backend
python -m seed.seed_demo              # mot de passe de tous les comptes : Demo2026!
python -m uvicorn app.main:app        # http://localhost:8000
```

## Lovable

Le projet reste editable dans
[l'editeur Lovable](https://lovable.dev/projects/d9ff1112-966e-45a9-8528-ca5ab0157009).
Le bloc `<!-- LOVABLE:BEGIN -->` de `AGENTS.md` est gere par l'editeur : il est
exclu de prettier (`.prettierignore`) pour ne pas etre reformate.
