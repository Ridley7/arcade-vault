# SPEC 02 — Home (landing page) de Arcade Vault

> **Estado:** Aprobado
> **Depende de:** SPEC 01
> **Fecha:** 2026-12-09
> **Objetivo:** Implementar en `/` la landing page de `references/templates/home-about/home.jsx` y mover la Biblioteca actual a `/juegos`.

## Por qué existe este spec

La plantilla `references/templates/home-about/` añade una portada (Home) y una página Acerca de sobre el prototipo de SPEC 01.
En SPEC 01 la Biblioteca ocupa `/`; la plantilla nueva reserva `/` para la Home y usa la Biblioteca como pantalla secundaria.
Este spec traslada solo la Home a Next 16 (App Router, TypeScript strict, Tailwind v4) y reubica la Biblioteca.
About y contacto quedan para un spec posterior.

## Alcance

**Dentro:**

- Nueva Home en `/` con las secciones de la plantilla, en este orden:
  - Hero: silhouettes pixel flotantes (8 SVG), eyebrow "▸ INSERTA UNA MONEDA_", título en 3 líneas "EL ARCADE / CLÁSICO ESTÁ / DE VUELTA", subtítulo, CTAs "▶ EXPLORAR JUEGOS" y "✦ CREAR CUENTA", indicador "DESLIZA ▼".
  - `// 01` ¿POR QUÉ ARCADE VAULT?: 4 feature cards con iconos pixel (GAMEPAD, FREE, TROPHY, ROCKET).
  - `// 02` JUEGOS DISPONIBLES AHORA: rail de 6 mini-cards (`GAMES.slice(0, 6)`) y botón "VER TODOS LOS JUEGOS →".
  - Banda de stats: 3 bloques (12+ JUEGOS, MILES DE PARTIDAS, GLOBAL RANKING).
  - `// 03` ACTIVIDAD EN VIVO: ticker "ÚLTIMAS PUNTUACIONES" (7 filas) y "TOP JUGADORES · HOY" (5 filas con barra) con link "VER SALÓN →".
  - `// 04` PRECIOS: price card "JUGADOR VAULT $0 / SIEMPRE" con sello "FREE PLAY" y 3 FAQ.
  - CTA final "¿LISTO PARA JUGAR?" con botón "INSERTAR MONEDA →".
- Animación de aparición al hacer scroll (`.reveal` → `.reveal.in`) con `IntersectionObserver`, igual a la plantilla.
- Mover la Biblioteca (hero "ARCADE VAULT" + `Library`) de `/` a `/juegos`, sin cambios visuales.
- Nav: añadir link "Inicio" (`/`) antes de "Biblioteca" en escritorio y panel móvil; "Biblioteca" pasa a apuntar a `/juegos`.
- Portar a `app/globals.css` solo las clases de la plantilla que usa la Home.
- Actualizar el link "VOLVER A LA BIBLIOTECA" del Salón para que apunte a `/juegos`.

**Fuera de alcance (para futuros specs):**

- Página Acerca de y formulario de contacto (`about.jsx`), y su link "Acerca de" en el Nav.
- Clases CSS de About/contacto (`about-*`, `contact-*`, `highlight*`, `div-*`, `terminal-*`) y del gamepad (`gp-*`, `dp-*`).
- Abrir `/login` directamente en la tab "Crear cuenta" (`?tab=registro`).
- Datos reales o en vivo para actividad, top jugadores o stats (leer `av_scores`, base de datos, API).
- Cambios en el resto de estilos de la plantilla nueva que difieran de `globals.css` actual (nav, cards, etc.).
- Tests automatizados.

## Modelo de datos

### `app/data/home.ts` (nuevo)

```ts
import type { GameColor } from "./games";

export interface Feature {
  icon: "GAMEPAD" | "FREE" | "TROPHY" | "ROCKET";
  title: string;   // "JUEGOS CLÁSICOS"
  desc: string;
  color: GameColor;
}

export interface HomeStat {
  n: string;   // "12+"
  u: string;   // "JUEGOS"
  s: string;   // "Y CONTANDO"
}

export interface RecentScore {
  player: string;  // "NEONFOX"
  game: string;    // "Caída" (texto, no id)
  score: number;   // 184220
  ago: string;     // "hace 2 min"
  color: GameColor;
}

export interface TopPlayer {
  rank: number;
  player: string;
  score: number;
}

export const FEATURES: Feature[];          // 4 entradas de home.jsx
export const HOME_STATS: HomeStat[];       // 3 entradas
export const RECENT_SCORES: RecentScore[]; // 7 entradas
export const TOP_PLAYERS: TopPlayer[];     // 5 entradas
export const FAQ: { q: string; a: string }[]; // 3 entradas
```

Los textos y valores se copian literalmente de `home.jsx`.
Las mini-cards reutilizan `GAMES` de `app/data/games.ts` (SPEC 01).

Convenciones:

- Números con `toLocaleString("es-ES")`, como en SPEC 01.
- Ancho de barra de top jugadores: `100 - i * 16` %.
- Retardos escalonados: features `i * 80` ms, stats `i * 90` ms, ticker `i * 60` ms.

## Estructura de archivos

```
app/
  page.tsx                (reemplaza: Home, server component)
  juegos/page.tsx         (nuevo: hero + Library movidos desde app/page.tsx)
  globals.css             (modifica: añade clases de Home)
  data/
    home.ts               (nuevo)
  components/
    Nav.tsx               (modifica: link Inicio, Biblioteca → /juegos, isActive)
    HallOfFame.tsx        (modifica: "VOLVER A LA BIBLIOTECA" → /juegos)
    home/
      FloatingSilhouettes.tsx  (server, SVG decorativos aria-hidden)
      FeatureIcon.tsx          (server, iconos pixel)
      MiniCard.tsx             (server, Link a /juegos/[id])
      Reveal.tsx               ("use client": registra IntersectionObserver sobre .reveal)
```

Estilos:

- Clases a portar desde `references/templates/home-about/styles.css`: `home`, `home-*`, `hero-eyebrow`, `hero-scroll`, `section-head`, `section-title`, `section-rule`, `kicker`, `feature-grid`, `feature-card`, `ft-*`, `mini-*`, `stats-inner`, `stat-block`, `stat-n/u/s`, `activity-grid`, `activity-card`, `ac-*`, `ticker`, `tick-row`, `tk-*`, `top-list`, `top-row`, `tp-*`, `lb-link`, `pricing-grid`, `price-card`, `pc-*`, `pricing-faq`, `faq-*`, `final-*`, `reveal`, `neon-green` y sus `@keyframes` y `@media`.
- Antes de portar cada clase se comprueba con grep que no exista ya en `globals.css`.
- Inline styles de la plantilla (`textAlign`, `marginTop`, `width: 100%`) → utilidades Tailwind.
- Los `style` dinámicos (`transitionDelay`, `animationDelay`, `width` de barra) se mantienen como `style` inline.

## Plan de implementación

1. Crear `app/juegos/page.tsx` con el contenido actual de `app/page.tsx` (hero + `Library`). Dejar `app/page.tsx` temporalmente igual. `/juegos` y `/` muestran la Biblioteca; `/juegos/[id]` sigue funcionando.
2. Actualizar `Nav.tsx`: links Inicio (`/`), Biblioteca (`/juegos`), Salón (`/salon`) en escritorio y panel móvil. `isActive`: `/` solo exacto; `/juegos` activo para `/juegos` y `/juegos/*`. Actualizar `HallOfFame.tsx` ("VOLVER A LA BIBLIOTECA" → `/juegos`).
3. Crear `app/data/home.ts` con tipos y datos copiados de `home.jsx`. `npx tsc --noEmit` pasa.
4. Portar a `app/globals.css` las clases de Home listadas en "Estilos". La app compila y las rutas existentes no cambian visualmente.
5. Crear `FloatingSilhouettes`, `FeatureIcon` y `MiniCard`. Reemplazar `app/page.tsx` por la Home con hero, sección `// 01` y sección `// 02`. CTAs: EXPLORAR JUEGOS y VER TODOS → `/juegos`; CREAR CUENTA → `/login`; mini-card → `/juegos/[id]`.
6. Añadir a la Home la banda de stats, `// 03` ACTIVIDAD EN VIVO (VER SALÓN → `/salon`), `// 04` PRECIOS (EMPEZAR GRATIS → `/login`) y CTA final (INSERTAR MONEDA → `/juegos`).
7. Crear `Reveal` (client) que observa `.reveal` y añade `.in` con `threshold: 0.12`, y montarlo en la Home. Con `prefers-reduced-motion: reduce` las secciones se muestran sin transición. `npm run lint` y `npm run build` pasan.

## Criterios de aceptación

- [ ] `npm run build` termina sin errores de tipos ni de build.
- [ ] `npm run lint` termina sin errores.
- [ ] La consola del navegador no muestra errores ni warnings de hydration en `/` ni en `/juegos`.
- [ ] `/` muestra el título "EL ARCADE / CLÁSICO ESTÁ / DE VUELTA" y las secciones `// 01`, `// 02`, `// 03`, `// 04` y "¿LISTO PARA JUGAR?".
- [ ] `/` muestra 8 silhouettes decorativas en el hero con `aria-hidden="true"`.
- [ ] La sección `// 01` muestra 4 feature cards con icono.
- [ ] La sección `// 02` muestra exactamente 6 mini-cards; click en una navega a `/juegos/<id>` del juego correcto.
- [ ] "▶ EXPLORAR JUEGOS", "VER TODOS LOS JUEGOS →" e "INSERTAR MONEDA →" navegan a `/juegos`.
- [ ] "✦ CREAR CUENTA" y "EMPEZAR GRATIS →" navegan a `/login`.
- [ ] "VER SALÓN →" navega a `/salon`.
- [ ] El ticker muestra 7 filas y la primera es "NEONFOX ▸ Caída +184.220 hace 2 min".
- [ ] Top jugadores muestra 5 filas; la primera es "#01 NEONFOX 312.840".
- [ ] Las secciones con `.reveal` empiezan ocultas y aparecen al entrar en el viewport al hacer scroll.
- [ ] `/juegos` muestra el hero "ARCADE VAULT", el buscador y 8 tarjetas, igual que la antigua `/`.
- [ ] El Nav muestra "Inicio", "Biblioteca" y "Salón de la Fama" en escritorio y en el panel móvil, sin "Acerca de".
- [ ] En `/` solo "Inicio" está activo; en `/juegos` y `/juegos/caida` solo "Biblioteca" está activo.
- [ ] "VOLVER A LA BIBLIOTECA" en `/salon` navega a `/juegos`.
- [ ] A 375px de ancho la Home no tiene scroll horizontal y las grillas pasan a 1–2 columnas.

## Decisiones

- **Sí:** solo Home en este spec. About + contacto va en su propio spec para mantener este pequeño.
- **Sí:** Biblioteca en `/juegos`. Coherente con `/juegos/[id]`; el link Biblioteca se activa en todo `/juegos*` con una sola regla.
- **No:** `/biblioteca`. Añade una ruta paralela a `/juegos/[id]` sin aportar.
- **Sí:** hero "ARCADE VAULT" se mueve con la Biblioteca. `/juegos` queda idéntica a la antigua `/`.
- **Sí:** Nav con link "Inicio". **No:** "Acerca de" hasta que exista la página; evita links rotos.
- **Sí:** datos de Home estáticos en `app/data/home.ts`. Mismo patrón que SPEC 01; punto único a sustituir con datos reales.
- **No:** derivar actividad/top de `seededScores` o `av_scores`. Se aleja del diseño y añade lógica.
- **Sí:** CTAs de cuenta → `/login` tal cual. **No:** `?tab=registro`; requiere `searchParams` + `Suspense` por `cacheComponents` y tocar `AuthForm`.
- **Sí:** portar a `globals.css` solo las clases de Home. Mismo patrón que SPEC 01; fidelidad visual. **No:** Tailwind puro ni CSS aparte.
- **Sí:** animación `.reveal` con `IntersectionObserver` en un componente client mínimo; el resto de la Home es server component.
- **Sí:** respetar `prefers-reduced-motion` mostrando las secciones sin transición.
- **Sí:** los "VOLVER AL VAULT" (404, Detalle, Reproductor) siguen apuntando a `/`, que ahora es la Home. Solo "VOLVER A LA BIBLIOTECA" cambia a `/juegos`.
- **Sí:** tras login, `AuthForm` sigue navegando a `/` (Home).
- **Sí:** textos copiados literalmente de la plantilla, incluido "12+ JUEGOS" aunque hoy haya 8.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Secciones `.reveal` invisibles si el JS no corre o el observer falla | `prefers-reduced-motion` las muestra sin transición; `Reveal` se monta en la propia página y se verifica en el navegador. |
| Clases de la plantilla nueva colisionan con las existentes en `globals.css` (ej. `kicker`, `section-title`) | Grep de cada selector antes de portarlo; si existe, se compara y se conserva la versión actual salvo que la Home la necesite distinta. |
| `IntersectionObserver` registrado antes de que el DOM de la página exista | `Reveal` hace `querySelectorAll(".reveal")` dentro de `useEffect`, tras montar. |
| Hydration mismatch por `toLocaleString("es-ES")` | Mismo tratamiento que SPEC 01; los datos son estáticos y se formatean igual en server y cliente. |
| Links internos a `/` que significaban "Biblioteca" | Revisados: solo `HallOfFame` ("VOLVER A LA BIBLIOTECA"); se actualiza en el paso 2. |

## Lo que **no** entra en este spec

- Página Acerca de y formulario de contacto.
- Link "Acerca de" en el Nav.
- `/login?tab=registro`.
- Datos reales para actividad, top jugadores o stats.
- Restyling del resto de pantallas según la plantilla nueva.
- Tests automatizados.

Cada uno, si llega, va en su propio spec.
