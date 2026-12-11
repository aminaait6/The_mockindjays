# Circuvert

**L'agriculture circulaire, de la palme au champ.** Les agriculteurs algeriens vendent leurs dechets
agricoles (palmes de dattier, grignons d'olive, fumier) au lieu de les bruler ; des entreprises locales
les transforment en fertilisant organique ; d'autres agriculteurs achetent ce fertilisant avec une
recommandation IA adaptee a leur culture, leur sol et leur wilaya.

Un seul circuit, trois roles, zero dechet perdu.

---

## Stack

| Couche | Technologie |
| --- | --- |
| Frontend | Next.js (App Router) + TypeScript + Tailwind CSS + shadcn/ui |
| Backend | FastAPI + SQLAlchemy 2.0 + psycopg + pydantic-settings + bcrypt + PyJWT |
| Base de donnees & fichiers | Supabase (Postgres + Storage) |
| IA | Gemini API (package `google-genai`) |

Pas de Docker, pas d'Alembic (`Base.metadata.create_all`), pas de librairie de state supplementaire.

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
python -m seed.seed_ref          # wilayas + categories de dechets (optionnel)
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

## Regles de branches

Une branche par membre, PR vers `main` (jamais de push direct sur `main`).

| Branche | Perimetre |
| --- | --- |
| `m1-backend` | API FastAPI, modeles, migrations de schema |
| `m2-frontend` | Pages Next.js, composants, UI |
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
feat(api): ajoute POST /api/v1/listings
feat(web): formulaire d'inscription avec choix du role
feat(ai): recommandation de fertilisant par culture
fix: corrige le calcul du ratio C/N
chore: met a jour les dependances
```

Prefixes : `feat(api)` backend · `feat(web)` frontend · `feat(ai)` IA · `fix` correction · `chore` outillage.

---

## Etat du projet

Scaffold uniquement : authentification (register / login / me, roles) et donnees de reference
(wilayas, categories de dechets). Les tables metier restent a ecrire — voir le `TODO` dans
`backend/app/models/core.py`.
