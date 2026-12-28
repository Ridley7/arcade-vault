# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Estado

Arcade Vault: portal de juegos retro con ranking online. SPEC 01–09 implementados; SPEC 10 (skins) en curso. Repo git; rama principal `master`, una rama `spec-NN-slug` por spec, que se integra por PR. No hay tests ni test runner configurados.

## Comandos

- `npm run dev`: servidor en http://localhost:3000.
- `npm run build`: build de producción, también valida tipos.
- `npm run lint`: ESLint 10 (flat config).
- `npx tsc --noEmit`: solo tipos.

## Skills y flujo de trabajo

- Usa siempre `/frontend-design` para diseñar la interfaz de usuario.
- Spec Driven Design: las funcionalidades grandes empiezan por un spec en `specs/NN-slug.md`. Las tres skills siguientes solo las lanza el usuario:
  - `/spec`: diseña un spec general.
  - `/add-game <carpeta de references/started-games/ o descripción>`: diseña el spec de un juego real. No escribe código.
  - `/spec-impl <NN>`: implementa un spec en estado `Aprobado`, con una pausa por paso para revisar el diff.
- El estado `Aprobado` lo pone el usuario, nunca el agente. Config en `specs/.spec-config.yml`: crea la rama automáticamente y no hace commits.
- Skills del proyecto en `.claude/skills/`. `frontend-design`, `spec` y `spec-impl` son externas (`skills-lock.json`, copia en `.agents/skills/`); `add-game` es propia.
- Agente `game-planner` (`.claude/agents/game-planner.md`): decide qué juego encaja como siguiente y deja el texto listo para `/add-game`. Usarlo para pedir ideas, valorar un juego concreto o aceptar, rechazar o aplazar una sugerencia. No escribe specs ni código.
  - Memoria en `.claude/agent-memory/game-planner/` y To Do en `references/game-suggestions-todo.md`. Los mantiene el agente; el usuario puede editar el To Do a mano.
- Agente `game-jam` (`.claude/agents/game-jam.md`): a partir de un tema, diseña un juego y escribe al menos 2 specs en `Borrador` (base y ampliaciones) en `specs/game-jam/<game-id>/`, sin número. No implementa. Para usar uno, el usuario lo mueve a `specs/NN-slug.md`, lo numera y lo aprueba.
- Agente `skin-designer` (`.claude/agents/skin-designer.md`): audita que cada juego real tenga las skins `clasico` (por defecto), `retro` y `neon`, legibles en oscuro y con selector, y escribe en `specs/NN-slug.md` el spec en `Borrador` para lo que falte. No implementa.
- Agente `mobile-porter` (`.claude/agents/mobile-porter.md`): audita, solo leyendo código, que el sitio sea responsive y que cada juego real cumpla el reproductor táctil de SPEC 14 (`touch` completo, HUD en canvas), y escribe el spec en `Borrador` para lo que falte. No implementa.
- `references/`: plantillas de UI y juegos originales. Es material de consulta; la app no importa nada de ahí.
- Capturas de Playwright en `.playwright-screenshots/` (ignorada por git).

## Stack

- Next.js **16.5** (App Router, Turbopack), React **19.3**, TypeScript strict, Tailwind CSS **v4**.
- Estas versiones son más nuevas que gran parte del conocimiento de entrenamiento: ante dudas sobre APIs de Next, consultar la documentación incluida en `node_modules/next/dist/docs/` (`index.md`, `llms.txt`, `app/`, `architecture/`) antes de asumir.

## Arquitectura / configuración relevante

- `next.config.ts` activa flags no triviales:
  - `cacheComponents: true` — modelo de Cache Components (data fetching dinámico requiere `<Suspense>` o `"use cache"`; afecta cómo se escriben Server Components).
  - `partialPrefetching: true`
  - `experimental.agentFeedback: true`
  - Tailwind se procesa vía regla de Turbopack (`*.css` → loader `@tailwindcss/turbopack`), no vía PostCSS (no existe `postcss.config`).
- Tailwind v4: config CSS-first en `app/globals.css` (`@import "tailwindcss"` + `@theme inline`); no hay `tailwind.config.*`. Tokens del tema como utilidades: `bg`, `ink`, `line`, `cyan`, `magenta`, `yellow`, `green`… (`bg-bg-2`, `text-ink-dim`). Fuentes Press Start 2P (`font-pixel`) y JetBrains Mono (`font-mono`), con Courier Prime de reserva, cargadas con `next/font` en `app/layout.tsx`.
- Layout usa el tipo global `LayoutProps<"/">` (typed routes generados por Next en `.next/types`).
- Alias de import: `@/*` → raíz del proyecto.

## Rutas y funcionalidades

- `/` landing, `/juegos` biblioteca, `/juegos/[id]` ficha con ranking, `/juegos/[id]/jugar` reproductor, `/salon` Salón de la Fama, `/acerca` con formulario de contacto, `/login`.
- Login simulado: `AuthProvider` guarda el usuario en `localStorage` (`av_user`). No usa Supabase Auth.
- Contacto: la Server Action `sendContact` (`app/acerca/actions.ts`) envía con Resend; validación en `app/lib/contact.ts`. Necesita `RESEND_API_KEY`, `CONTACT_TO_EMAIL` y `CONTACT_FROM_EMAIL` en `.env.local` (plantilla: `.env.template`).

## Juegos

- Reales, los de `GAME_REGISTRY` (`app/games/registry.ts`): `asteroids`, `caida`, `arkanoid`, `snake` y muchos mas ubicados en C:\Users\gonza\Documents\Udemy\Curso Claude Code\05-arcade-vault\references\implemented-games.md. El resto de `GAMES` (`app/data/games.ts`) no tiene motor ni fila en `games`, así que no se ve en la app.
- Cada juego vive en `app/games/<id>/`: `engine.ts` (motor canvas 800×600, TypeScript sin React) y `<Nombre>Canvas.tsx` (Client Component que traduce `phase` a llamadas al motor). Assets en `public/games/<id>/`.
- Contrato en `app/games/types.ts`: el juego recibe `phase` (`ready` | `playing` | `paused` | `over`) y avisa con `onStats` y `onGameOver`. `GamePlayer` gestiona HUD, pantalla previa, pausa (tecla P reservada, `blur`, pestaña oculta) y guardado.
- Vidas o nivel iniciales distintos de 3 y 1: `initialStats` en el registro.
- Skins (SPEC 10): todo juego real nace con `clasico` (por defecto, aspecto original), `retro` y `neon`, declaradas en `app/games/<id>/skins.ts` como `Record<SkinId, …>`. El motor no tiene colores, grosores ni fuentes propios: dibuja desde la skin y expone `setSkin`. El registro declara `skins` (muestras derivadas de la paleta) y `GamePlayer` muestra el selector; la elección se guarda por juego en `localStorage` (`av_skins`). Tipos comunes en `app/games/skins.ts`. Hoy las tienen ASTEROIDS, ARKANOID y CAÍDA; SNAKE recibe `skin` y la ignora hasta su spec.
- Controles táctiles (SPEC 14): los juegos reales declaran `touch` (`TouchControls` de `app/games/touch.ts`: cruceta, botones y textos) en el registro, obligatorio en juegos nuevos. Con `(pointer: coarse)` (`useCoarsePointer`), `GamePlayer` muestra el reproductor táctil: sin navbar ni HUD, `TouchPad` fuera del canvas y barra PAUSA/FIN/SKIN/SALIR. El mando despacha `KeyboardEvent` sintéticos en `window`, así que los motores no cambian (no filtrar por `isTrusted`).
- Reglas del motor: estado dentro de la instancia (Strict Mode crea dos), movimiento según `dt`, listeners en fase de captura y `destroy()` que lo limpie todo. Teclado compartido en `app/games/keyboard.ts`.
- Antes de crear o tocar un juego, leer `.claude/skills/add-game/references/contrato-plataforma.md`. Es una foto tras SPEC 14: si difiere del código, manda el código.
- Publicar un juego, en este orden: metadatos en `games.ts`, motor y canvas, entrada en `GAME_REGISTRY` y, al final, su fila en `games` con una migración. Con la fila y sin registro saldría como simulado; con registro y sin fila, la ruta muestra "no encontrado".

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
  - `games` (`id` slug, `title`, `created_at`): una fila por juego real: `asteroids`, `caida`, `arkanoid`, `snake`. Solo lectura para `anon`/`authenticated`.
  - `scores` (`id`, `game_id` → `games`, `name` `^[A-Z0-9_-]{1,10}$`, `score` 0–99.999.999, `created_at`): lectura e inserción anónimas; `INSERT` solo sobre `game_id`, `name`, `score`. Sin `UPDATE`/`DELETE`.
  - Vista `leaderboard` (`security_invoker`): mejor marca por `(game_id, name)`; empate → la más antigua.
- Catálogo visible = juegos con fila en `games`. `loadCatalog()` de `app/lib/catalog.ts` (Server Components, dentro de `<Suspense>`) devuelve los `Game` de `app/data/games.ts` con esos ids, o `null` si Supabase falla. Lo usan home, `/juegos`, `/salon`, `/juegos/[id]` y `/juegos/[id]/jugar` (id fuera del catálogo → `notFound()`, que responde 200 con `noindex` por ir dentro de `<Suspense>`).
- Puntuaciones de los juegos reales: `app/lib/leaderboard.ts` (`getLeaderboard`, `getPlayerBest`, `insertScore`, `sanitizeName`). No escriben en `av_scores` (`localStorage`), que junto con `seededScores` queda solo para los simulados.
