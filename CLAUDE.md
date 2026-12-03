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
