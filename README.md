# GHALLA

**De la palme au champ : des dechets agricoles a la richesse agricole.** Les agriculteurs algeriens
vendent leurs residus (palmes de dattier, grignons d'olive, fumier) au lieu de les bruler ; des
entreprises locales les transforment en compost et amendements ; d'autres agriculteurs achetent ces
produits avec une recommandation expliquee, adaptee a leur culture, leur sol et leur wilaya.

Un seul circuit, trois roles, chaque lot tracable : dechet -> ressource -> valeur -> croissance.

> La specification `docs/GHALLA_SRS_v2.pdf` (v2.0) fait foi. En cas de desaccord entre le code et
> la spec, **c'est la spec qui gagne**. L'ancien nom de travail (Circuvert / AgriLoop DZ) est
> remplace par GHALLA partout.

---

## Stack

| Couche | Technologie |
| --- | --- |
| Frontend | TanStack Start (Vite + TanStack Router) + TypeScript + Tailwind CSS v4 + shadcn/ui + TanStack Query |
| Backend | FastAPI + SQLAlchemy 2.0 + psycopg + pydantic-settings + bcrypt + PyJWT |
| Base de donnees & fichiers | Supabase (Postgres + Storage) |
| IA | Gemini API (package `google-genai`) |

Pas de Docker, pas d'Alembic (`Base.metadata.create_all`), pas de librairie de state supplementaire.

> Le frontend a ete concu avec [Lovable](https://lovable.dev) : sa charte graphique (couleurs,
> polices, rayons, ombres, composants) est la reference et ne doit pas etre redessinee. Les tokens
> sont dans `frontend/src/styles.css`. Voir `frontend/README.md`.

> **Sans Supabase configure**, le backend bascule automatiquement sur un fichier SQLite local
> (`backend/dev.db`) : l'equipe peut tout lancer sans aucune credential.

---

## Lancer le projet (Windows PowerShell)

### Prerequis

- Python 3.11+ (`python --version`)
- Node 20+ (`node --version`)

### 1. Backend — http://localhost:8000

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env      # puis remplir les valeurs quand on les aura
python -m seed.seed_ref          # wilayas + categories de dechets + cultures
uvicorn app.main:app --reload
```

Verifier : http://localhost:8000/health et http://localhost:8000/docs

Tests :

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
pytest
```

> Si `Activate.ps1` est bloque :
> `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass`

### 2. Frontend — http://localhost:3000

```powershell
cd frontend
npm install
Copy-Item .env.example .env.local
npm run dev
```

---

## Conventions d'API (spec section 10.1)

Elles sont implementees une fois dans `backend/app/core/` : les deux devs backend les importent,
ils ne les reecrivent pas.

| Convention | Regle | Ou |
| --- | --- | --- |
| Base URL | `/api/v1` | `settings.API_V1_PREFIX` |
| Auth | `Authorization: Bearer <token>` | `app/core/deps.py` |
| Pagination | `?page=1&page_size=20` -> `{items, total, page, page_size}` | `app/core/pagination.py` |
| Erreurs | **toujours** `{"detail": "message lisible", "code": "MACHINE_CODE"}` | `app/core/errors.py` + handlers dans `app/main.py` |
| Enums | une seule source pour tous les statuts | `app/core/enums.py` |
| Quantites | **kg** (`quantity_kg`, `min_qty_kg`, `capacity_kg_month`) | partout |
| Prix | **DZD par kg** (`price_per_kg_dzd`) | partout |
| Distances | **km** (`distance_km`, `max_distance_km`) | partout |
| Dates | ISO 8601 | partout |
| Donnees de reference | chaque ligne porte `source` + `verified`; `verified: false` => afficher « indicatif » | `docs/data-sources.md` |
| Langue | `Accept-Language` : `fr` par defaut, `en` supporte; tout autre entete repond en francais | `app/core/i18n.py` |

Exemples :

```python
# une liste paginee
@router.get("/waste", response_model=Page[ListingOut])
def list_waste(params: PageParams = Depends(), db: Session = Depends(get_db)):
    return paginate(db, select(WasteListing).order_by(WasteListing.id.desc()), params)

# une erreur metier : le message est ecrit en francais, `en=` est sa traduction
raise ApiError(status.HTTP_409_CONFLICT, "Cette annonce n'est plus ouverte",
               code="LISTING_NOT_OPEN", en="This listing is no longer open")

# une chaine lue par un utilisateur, dans la langue de la requete
from app.core.deps import RequestLang
from app.core.i18n import t

@router.get("/exemple")
def exemple(lang: RequestLang = "fr"):
    return {"disclaimer": t(lang, "matches.disclaimer")}

# un statut
from app.core.enums import ListingStatus, OfferStatus, DisposalMethod
```

Codes HTTP utilises : 200/201/204, 400, 401, 403, 404, 409 (conflit d'etat), 413/415 (fichier),
422 (validation), 429, 500.

---

## Etat du backend

**Fait (socle commun, aligne sur la spec v2.0) :**

- `GET /health` -> `{"ok": true}` (aussi expose sous `/api/v1/health`)
- `POST /auth/register` -> `201 {id, email, role}` ; accepte `wilaya`, `lat`, `lng`, et l'objet
  `company{name, accepted_categories[], min_qty_kg, max_distance_km, capacity_kg_month}` quand
  `role=company`. **Un admin ne peut pas s'inscrire** (RF-T1).
- `POST /auth/login` -> `{access_token, token_type, expires_in, role}`
- `GET /auth/me` (avec le profil company s'il existe) et `PATCH /auth/me`
- `GET /categories`, `GET /crops`, `GET /wilayas` (connecte) — l'ancien prefixe `/ref/*` n'existe plus
- enums, pagination, format d'erreur, modeles `User` / `CompanyProfile` / `Wilaya` /
  `WasteCategory` / `Crop`, seed de reference (15 wilayas, 8 categories, 5 cultures)

**A ecrire** — un fichier de router par perimetre, deja monte dans `app/main.py` :

| Spec | Endpoints | Fichier |
| --- | --- | --- |
| 10.3 | `/ai/classify-waste`, `/waste*` | `app/routers/listings.py` |
| 10.5 | `/offers*` | `app/routers/offers.py` |
| 10.6 | `/batches*`, `/products*` | `app/routers/batches.py`, `app/routers/products.py` |
| 10.6 | `/passport/{slug}` (public) | `app/routers/passport.py` |
| 10.7 | `/soil`, `/ai/advise-fertilizer`, `/orders*` | `app/routers/orders.py` |
| 10.4 | `/matches`, `/radar`, `/resources/*` | fichier a creer |
| 10.8 | `/impact/*` | fichier a creer (`transactions.py` est libre) |
| 10.9 | `/admin/*` | fichier a creer |

Les tables metier restent a ecrire : voir le `TODO` en tete de `backend/app/models/core.py`,
puis `app/models/supply.py` (cote dechet) et `app/models/market.py` (cote produit) pour ne jamais
editer le meme module a deux.

> `app/routers/lab_tests.py` n'a plus d'equivalent dans la v2.0 : le PV de labo est televerse avec
> `POST /products` et valide par `PATCH /admin/products/{id}/verify-lab`.

---

## Regles de branches

Une branche par membre, PR vers `main` (jamais de push direct sur `main`).

| Branche | Perimetre |
| --- | --- |
| `m1-backend` | API FastAPI, modeles, migrations de schema |
| `m2-frontend` | Pages TanStack Router, composants, UI |
| `m3-ai` | Integration Gemini, recommandations, prompts |
| `m4-integration` | Supabase, deploiement, collage frontend/backend |

Workflow :

```powershell
git checkout main
git pull
git checkout -b m2-frontend
# ... travail ...
git add .
git commit -m "feat(web): page de publication d'annonce"
git push -u origin m2-frontend
# puis ouvrir la PR vers main sur GitHub
```

## Convention de commits

```
feat(api): ajoute POST /api/v1/waste
feat(web): formulaire d'inscription avec choix du role
feat(ai): recommandation de fertilisant par culture
fix: corrige le calcul du ratio C/N
chore: met a jour les dependances
```

Prefixes : `feat(api)` backend · `feat(web)` frontend · `feat(ai)` IA · `fix` correction · `chore` outillage.

---

## Discipline produit (spec sections 1.2, 6, 7, 13)

- **L'IA suggere, le code calcule, le laboratoire confirme.** Tout resultat IA porte un avertissement
  « suggestion a verifier ».
- **Aucune donnee de reference sans source.** Sinon elle est marquee `verified: false` et affichee
  comme indicative (`docs/data-sources.md`).
- **Pas de dose d'application, jamais de « valide » ou « sans risque »** sans analyse de laboratoire.
- **Pas de sur-promesse nationale** : GHALLA contribue a la diversification economique et a la
  gestion durable des ressources ; il ne resout pas la dependance aux hydrocarbures.
- **Textes courts.** Un titre, un libelle, un bouton, une ligne d'etat vide. Pas de paragraphe
  explicatif, pas de sous-titre decoratif.
- **Deux langues, une seule forme.** Le francais est la reference, l'anglais sa traduction :
  `frontend/src/lib/i18n/fr.ts` et `en.ts` ont exactement la meme forme, et TypeScript echoue si
  une cle manque dans `en.ts`. Les pages importent tout depuis `frontend/src/lib/texts.ts`.

## Documentation

- `docs/GHALLA_SRS_v2.pdf` — la specification (v2.0, edition anglaise). Elle prevaut sur le code.
- `docs/data-sources.md` — chaque valeur de reference, sa source et son etat de verification.
- `agent-prototype/` — **prototype de reference** de l'assistant conversationnel (Streamlit +
  LangChain + sa propre base SQLite), garde pour memoire. Il n'est pas lance par l'application
  et ne partage ni son code ni ses donnees : l'assistant livre vit dans
  `backend/app/ai/assistant.py` et `backend/app/routers/assistant.py`, avec les appels de
  fonction natifs de `google-genai`, sur la vraie base. Ce qui a ete repris du prototype : ses
  principes (le LLM ne calcule jamais, une suggestion photo est indicative, aucune ecriture sans
  clic explicite) et la logique de `plan_sourcing`.
