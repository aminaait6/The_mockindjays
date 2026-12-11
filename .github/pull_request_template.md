## What

<!-- Ce que fait cette PR, en 1-3 lignes. -->

## How to test

<!-- Etapes exactes (PowerShell) pour verifier. Exemple :
1. `cd backend; .\.venv\Scripts\Activate.ps1; uvicorn app.main:app --reload`
2. Ouvrir http://localhost:8000/docs et appeler POST /api/v1/auth/register
3. `cd frontend; npm run dev` puis aller sur /register
-->

## Checklist

- [ ] Aucun secret commite (`.env`, cles API, mots de passe) — seulement `.env.example`
- [ ] `frontend/src/lib/types.ts` mis a jour si l'API a change
- [ ] `pytest` passe (si le backend a change)
- [ ] `npm run build` passe (si le frontend a change)
- [ ] Branche a jour avec `main`, commits au format `feat(api)` / `feat(web)` / `feat(ai)` / `fix` / `chore`
