# Circuvert — frontend

Next.js (App Router) + TypeScript + Tailwind + shadcn/ui. UI en francais.

```powershell
npm install
Copy-Item .env.example .env.local   # NEXT_PUBLIC_API_URL=http://localhost:8000
npm run dev                         # http://localhost:3000
npm run build                       # verification avant PR
npm run lint
```

Le backend doit tourner sur http://localhost:8000 (voir le README racine).

## Reperes

| Chemin | Role |
| --- | --- |
| `src/lib/api.ts` | client HTTP, token Bearer, `ApiError` avec le `detail` du backend |
| `src/lib/types.ts` | types miroir des schemas Pydantic — a mettre a jour si l'API change |
| `src/lib/routes.ts` | espace par defaut de chaque role + prefixes proteges |
| `src/middleware.ts` | redirections selon le cookie `role` (confort UX, pas de securite) |
| `src/components/dashboard-shell.tsx` | sidebar desktop / bottom nav mobile des 3 espaces |
| `src/components/ui/` | composants shadcn/ui (ne pas editer a la main sans raison) |

Theme et polices : `src/app/globals.css` (variables CSS) et `src/app/layout.tsx`
(Fraunces pour les titres, Inter pour le corps).
