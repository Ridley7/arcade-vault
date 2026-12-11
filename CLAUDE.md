# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Estado

Proyecto recién creado con `create-next-app` (plantilla por defecto aún en `app/page.tsx`). No hay tests ni test runner configurados. No es repo git todavía.

## Skills
Usa siempre /frontend-design para diseñar la interfaz de usuario.

## Stack

- Next.js **16.5** (App Router, Turbopack), React **19.3**, TypeScript strict, Tailwind CSS **v4**.
- Estas versiones son más nuevas que gran parte del conocimiento de entrenamiento: ante dudas sobre APIs de Next, consultar la documentación incluida en `node_modules/next/dist/docs/` (`index.md`, `llms.txt`, `app/`, `architecture/`) antes de asumir.

## Arquitectura / configuración relevante

- `next.config.ts` activa flags no triviales:
  - `cacheComponents: true` — modelo de Cache Components (data fetching dinámico requiere `<Suspense>` o `"use cache"`; afecta cómo se escriben Server Components).
  - `partialPrefetching: true`
  - `experimental.agentFeedback: true`
  - Tailwind se procesa vía regla de Turbopack (`*.css` → loader `@tailwindcss/turbopack`), no vía PostCSS (no existe `postcss.config`).
- Tailwind v4: config CSS-first en `app/globals.css` (`@import "tailwindcss"` + `@theme inline`); no hay `tailwind.config.*`. Tokens `background`/`foreground` y fuentes Geist (`--font-geist-sans/mono`, cargadas con `next/font` en `app/layout.tsx`).
- Layout usa el tipo global `LayoutProps<"/">` (typed routes generados por Next en `.next/types`).
- Alias de import: `@/*` → raíz del proyecto.

## Supabase

- Proyecto cloud. Variables en `.env.local`: `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_...`, nunca la secret key). Leerlas siempre con `getSupabaseEnv()` de `app/lib/supabase/env.ts`. Tras cambiarlas, reiniciar `npm run dev` o repetir `npm run build`.
- La app no usa `SUPABASE_PASS` (contraseña de Postgres).
- Qué cliente usar:
  - Client Components: `createClient()` de `@/app/lib/supabase/client`.
  - Server Components, Server Actions y Route Handlers: `await createClient()` de `@/app/lib/supabase/server`. Crear uno por petición, nunca en una variable de módulo. Lee cookies: con `cacheComponents`, en Server Components va dentro de `<Suspense>` y no se puede usar en `"use cache"`.
- Verificar la conexión: `GET /api/health/supabase` → 200 `{"ok":true}` o 503 `{"ok":false}` (motivo en la consola del servidor). Comprueba URL, key y red, no Postgres.
- MCP de Supabase configurado en `.mcp.json` (servidor HTTP oficial, OAuth con `/mcp`). Usarlo para inspeccionar (`list_tables`, `execute_sql`, `get_advisors`) y para cambios de esquema solo `apply_migration`.
- Migraciones: se aplican con `apply_migration` y su SQL se guarda también en `supabase/migrations/<version>_<nombre>.sql`, con la versión que devuelva `list_migrations`. Tras cada migración, regenerar `app/lib/supabase/database.types.ts` con `generate_typescript_types` (no editarlo a mano).
- Clientes tipados: `client.ts` y `server.ts` devuelven `SupabaseClient<Database>`.
- Esquema actual (`public`):
  - `games` (`id` slug, `title`, `created_at`): una fila por juego real; hoy solo `asteroids`. Solo lectura para `anon`/`authenticated`.
  - `scores` (`id`, `game_id` → `games`, `name` `^[A-Z0-9_-]{1,10}$`, `score` 0–99.999.999, `created_at`): lectura e inserción anónimas; `INSERT` solo sobre `game_id`, `name`, `score`. Sin `UPDATE`/`DELETE`.
  - Vista `leaderboard` (`security_invoker`): mejor marca por `(game_id, name)`; empate → la más antigua.
- Catálogo visible = juegos con fila en `games`. `loadCatalog()` de `app/lib/catalog.ts` (Server Components, dentro de `<Suspense>`) devuelve los `Game` de `app/data/games.ts` con esos ids, o `null` si Supabase falla. Lo usan home, `/juegos`, `/salon`, `/juegos/[id]` y `/juegos/[id]/jugar` (id fuera del catálogo → `notFound()`, que responde 200 con `noindex` por ir dentro de `<Suspense>`). Para publicar un juego: añadir sus metadatos en `games.ts` y su fila en `games` con una migración.
- Juegos reales = los de `GAME_REGISTRY` (`app/games/registry.ts`). Usan `app/lib/leaderboard.ts` (`getLeaderboard`, `getPlayerBest`, `insertScore`, `sanitizeName`) y no escriben en `av_scores`. Los simulados siguen con `seededScores` y `av_scores`. Un juego real nuevo necesita su fila en `games` vía migración (si no, falla la FK al guardar).
