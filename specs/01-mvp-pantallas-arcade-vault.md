# SPEC 01 — MVP visual de Arcade Vault (5 pantallas)

> **Estado:** Implementado
> **Depende de:** rama `origin/01-styles` mergeada en `master` (no es un spec)
> **Fecha:** 2026-12-03
> **Objetivo:** Implementar en Next.js las cinco pantallas de `references/templates/` (Biblioteca, Detalle, Reproductor, Acceso y Salón de la Fama) con datos ficticios y sin ningún juego real.

## Por qué existe este spec

Las plantillas de `references/templates/` son un prototipo React 18 + Babel en el navegador, con router por hash y estilos en un único `styles.css`.
Este spec las traslada a la arquitectura real del proyecto: App Router de Next 16, TypeScript strict y Tailwind v4.
Los estilos ya migrados viven en `app/globals.css` de la rama `01-styles` (tokens en `@theme`, clases `av-*`, covers CSS, animaciones).
Los datos son ficticios y se aíslan en `app/data/` porque en el futuro vendrán de una base de datos.

## Alcance

**Dentro:**

- Rutas App Router:
  - `/` → Biblioteca (hero, buscador, chips de categoría, grilla de tarjetas con efecto tilt).
  - `/juegos/[id]` → Detalle (cover, tags, descripción, stat strip, botones, leaderboard lateral de 10 filas).
  - `/juegos/[id]/jugar` → Reproductor (HUD, CRT con arena CSS animada, simulación de partida, modal de fin).
  - `/login` → Acceso (tabs Iniciar sesión / Crear cuenta, formulario mock, invitado, botones sociales decorativos).
  - `/salon` → Salón de la Fama (tabs por juego, podio, tabla de 12 filas, fila "tu mejor marca" si hay sesión).
- `not-found.tsx` con estética neón y botón "VOLVER AL VAULT" para ids de juego inexistentes.
- Nav superior con logo, links activos, contador de créditos fijo `CRÉDITOS · 03`, botón de sesión y menú móvil (hamburguesa + panel lateral).
- Footer `© 2026 ARCADE VAULT · HECHO CON PIXELES Y NEÓN · v2.6.0` en el layout raíz.
- Sesión mock persistida en `localStorage` (`av_user`) compartida por React Context.
- Guardar puntuación del modal de fin en `localStorage` (`av_scores`).
- Datos ficticios tipados en `app/data/`.
- Simulación del Reproductor idéntica a la plantilla: score que sube con `setInterval`, subida de nivel, pausa/reanudar, FIN, jugar de nuevo.
- Revisión de `app/globals.css`: eliminar clases que queden sin uso tras implementar las pantallas.

**Fuera de alcance (para futuros specs):**

- Cualquier juego real o lógica de juego (canvas, input de teclado, colisiones).
- Autenticación real, validación de formularios, OAuth con Google/GitHub.
- Base de datos o API; los datos de `app/data/` siguen siendo estáticos.
- Leer `av_scores` para mostrar las puntuaciones guardadas en leaderboards o en el Salón.
- Sistema de créditos funcional (el contador es texto fijo).
- Estado de filtros o tab del Salón reflejado en la URL.
- Tests automatizados.

## Modelo de datos

### `app/data/games.ts`

```ts
export type GameCategory = "ARCADE" | "PUZZLE" | "SHOOTER" | "VERSUS";
export type GameColor = "cyan" | "magenta" | "yellow" | "green";

export interface Game {
  id: string;          // slug, ej. "bloque-buster"
  title: string;       // "BLOQUE BUSTER"
  short: string;       // descripción de tarjeta
  long: string;        // descripción de detalle
  cat: GameCategory;
  cover: string;       // clase CSS de cover, ej. "cover-bricks"
  color: GameColor;    // color del botón JUGAR
  best: number;        // mejor puntuación global
  plays: string;       // "12.4K"
}

export const GAMES: Game[];                       // los 8 juegos de references/templates/data.jsx
export const CATS: ("TODOS" | GameCategory)[];    // ["TODOS", "ARCADE", "PUZZLE", "SHOOTER", "VERSUS"]
export function getGame(id: string): Game | undefined;
```

### `app/data/scores.ts`

```ts
export interface ScoreRow {
  rank: number;
  name: string;
  score: number;
  date: string; // "DD/MM/2026"
}

export const PLAYERS: string[];  // los 18 nombres de la plantilla
export function seededScores(seed: number, count?: number): ScoreRow[]; // mismo algoritmo determinista
```

Semillas (iguales a la plantilla):

- Detalle: `seededScores(id.length * 17 + 3, 10)`.
- Salón: `seededScores(id.length * 23 + 7, 12)`.

### Persistencia en `localStorage`

```ts
// clave "av_user"
type User = { name: string }; // nombre en mayúsculas, máx. 10 caracteres; "PLAYER1" si vacío

// clave "av_scores" — array acumulativo
type SavedScore = { game: string; score: number; name: string; at: number }; // at = Date.now()
```

### Contexto de sesión (`app/components/AuthProvider.tsx`)

```ts
type AuthContextValue = {
  user: User | null;
  login: (u: User | null) => void; // null = jugar como invitado
  signOut: () => void;
};
```

Convenciones:

- Números formateados con `toLocaleString("es-ES")`.
- `params` de rutas dinámicas es `Promise` (Next 16) y se `await`-ea.

## Estructura de archivos

```
app/
  layout.tsx                  (modifica: AuthProvider, Nav, <main className="av-main">, footer)
  page.tsx                    (reemplaza: Biblioteca)
  not-found.tsx               (nuevo)
  globals.css                 (revisa: elimina clases sin uso)
  data/
    games.ts
    scores.ts
  components/
    AuthProvider.tsx          ("use client")
    Nav.tsx                   ("use client")
    Library.tsx               ("use client": buscador + chips + grilla)
    GameCard.tsx              ("use client": tilt)
    Leaderboard.tsx           (server)
    GamePlayer.tsx            ("use client")
    AuthForm.tsx              ("use client")
    HallOfFame.tsx            ("use client")
  juegos/[id]/page.tsx        (Detalle, server, generateStaticParams)
  juegos/[id]/jugar/page.tsx  (server: valida id, renderiza GamePlayer)
  login/page.tsx
  salon/page.tsx
```

Estilos:

- Se reutilizan las clases existentes de `globals.css` (`card`, `btn`, `chip`, `crt`, `podium`, `cover-*`, etc.).
- Todo `style={{...}}` inline de las plantillas se traduce a utilidades Tailwind usando los tokens (`text-ink-faint`, `font-pixel`, `text-magenta`…).
- Layouts nuevos se escriben con Tailwind.

## Plan de implementación

1. Verificar que `origin/01-styles` está mergeada en `master` (`git log master` contiene `177fa0b` o su merge). Si no, detenerse y pedir al usuario que la mergee. Crear la rama del spec. `npm run dev` muestra el hero de 01-styles.
2. Crear `app/data/games.ts` y `app/data/scores.ts` con tipos, datos y `seededScores` portados de `data.jsx`. `npx tsc --noEmit` pasa.
3. Crear `AuthProvider` (lee `av_user` tras montar para evitar hydration mismatch, escribe/borra en `login`/`signOut`). Envolver `children` en `app/layout.tsx`. Añadir footer.
4. Crear `Nav` (links `/` y `/salon` con estado activo por `usePathname`; `/juegos/*` activa Biblioteca), contador de créditos, botón de sesión (`user.name ▾` cierra sesión; si no, link a `/login`) y menú móvil. Montarlo en el layout.
5. Crear `GameCard` y `Library`; reemplazar `app/page.tsx` por la Biblioteca. Filtro por categoría y búsqueda por título funcionan; sin resultados muestra "NO HAY RESULTADOS". Click en tarjeta o JUGAR navega a `/juegos/[id]`.
6. Crear `app/juegos/[id]/page.tsx` con `generateStaticParams` desde `GAMES`, `Leaderboard` y `notFound()` para ids inválidos. Crear `app/not-found.tsx`.
7. Crear `GamePlayer` y `app/juegos/[id]/jugar/page.tsx` (con `notFound()`). HUD, arena CSS, simulación, pausa, modal FIN, guardar en `av_scores`, jugar de nuevo, SALIR → `/juegos/[id]`, VOLVER AL VAULT → `/`.
8. Crear `AuthForm` y `app/login/page.tsx`. Submit llama `login` y navega a `/`. JUGAR COMO INVITADO llama `login(null)` y navega a `/`. Campo email solo en tab Crear cuenta.
9. Crear `HallOfFame` y `app/salon/page.tsx`. Tabs por juego, podio (02 · 01 CAMPEÓN · 03), tabla de 12 filas con animación escalonada, fila "▸ TU MEJOR MARCA EN …" solo con sesión.
10. Revisar `app/globals.css`: eliminar selectores sin uso en ningún componente. `npm run lint` y `npm run build` pasan.

## Criterios de aceptación

- [ ] `npm run build` termina sin errores de tipos ni de build.
- [ ] `npm run lint` termina sin errores.
- [ ] La consola del navegador no muestra errores ni warnings de hydration en ninguna de las 5 rutas.
- [ ] `/` muestra el hero "ARCADE VAULT" y 8 tarjetas de juego.
- [ ] Escribir "ser" en el buscador deja solo la tarjeta SERPENTINA.
- [ ] El chip SHOOTER deja exactamente INVASORES y ROCAS.
- [ ] Una búsqueda sin coincidencias muestra "NO HAY RESULTADOS".
- [ ] Click en una tarjeta navega a `/juegos/<id>` del juego correcto.
- [ ] `/juegos/caida` muestra título CAÍDA, mejor global `184.220` y un leaderboard de 10 filas.
- [ ] `/juegos/no-existe` y `/juegos/no-existe/jugar` muestran la página 404 neón con botón que vuelve a `/`.
- [ ] "▶ JUGAR AHORA" navega a `/juegos/<id>/jugar`.
- [ ] En el Reproductor la puntuación aumenta sola; PAUSA la detiene y muestra "EN PAUSA"; REANUDAR la continúa.
- [ ] FIN abre el modal "FIN DEL JUEGO" con la puntuación final.
- [ ] GUARDAR PUNTUACIÓN añade una entrada `{ game, score, name, at }` a `localStorage["av_scores"]` y muestra "▸ PUNTUACIÓN GUARDADA_".
- [ ] JUGAR DE NUEVO reinicia score a 0, vidas a 3 y nivel a 01.
- [ ] En `/login`, la tab CREAR CUENTA muestra el campo "Correo electrónico"; INICIAR SESIÓN lo oculta.
- [ ] Enviar el formulario con usuario "px_kai" guarda `{"name":"PX_KAI"}` en `localStorage["av_user"]`, navega a `/` y el nav muestra "PX_KAI ▾".
- [ ] Recargar la página mantiene la sesión.
- [ ] Click en "PX_KAI ▾" cierra sesión y el nav vuelve a mostrar "Iniciar Sesión".
- [ ] `/salon` muestra 8 tabs de juegos, podio de 3 puestos y tabla de 12 filas; cambiar de tab cambia los datos.
- [ ] Con sesión iniciada, `/salon` muestra la fila "TU MEJOR MARCA" en amarillo; sin sesión no aparece.
- [ ] El link activo del nav corresponde a la ruta actual (Biblioteca activo también en `/juegos/*`).
- [ ] A menos de 840px de ancho aparece la hamburguesa y abre el panel lateral; click en el backdrop lo cierra.
- [ ] No queda contenido de la plantilla por defecto de `create-next-app`.

## Decisiones

- **Sí:** rutas reales de App Router. URLs compartibles e idiomáticas en Next 16.
- **No:** SPA con router por hash como `app.jsx`. Desaprovecha Next.
- **Sí:** depender de `01-styles` mergeada antes. Evita duplicar la migración de estilos dentro de este spec.
- **Sí:** reutilizar clases `av-*` de `globals.css` + Tailwind para inline styles y layouts nuevos. Fidelidad visual con mínimo esfuerzo.
- **No:** reescribir todo en Tailwind puro. Covers, CRT y animaciones pierden fidelidad y cuestan mucho.
- **Sí:** limpiar de `globals.css` las clases que queden sin uso al final.
- **Sí:** simulación completa del Reproductor. Es parte del diseño visual, no un juego.
- **Sí:** sesión mock en `localStorage` (`av_user`) vía React Context. Mismo comportamiento que la plantilla y visible entre rutas.
- **Sí:** escribir `av_scores` al guardar. **No:** leerlo en esta iteración.
- **Sí:** datos ficticios en `app/data/` (carpeta, un archivo por entidad). Punto único a sustituir cuando haya base de datos.
- **Sí:** componentes en `app/components/`.
- **Sí:** `notFound()` + `app/not-found.tsx` para ids inválidos. **No:** redirect silencioso a `/`.
- **Sí:** `generateStaticParams` en `/juegos/[id]` (y `/jugar`). Compatible con `cacheComponents` sin necesitar `Suspense`.
- **Sí:** filtros de Biblioteca y tab del Salón en estado local. **No:** en la URL; requeriría `Suspense` por `searchParams` y no aporta al MVP.
- **Sí:** URL `/login` para la pantalla de acceso y `/juegos/...` para juegos (en español, como el resto de la UI).

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Hydration mismatch al leer `localStorage` durante el render | `AuthProvider` arranca con `user = null` y lee `av_user` en `useEffect` (o `useSyncExternalStore` con snapshot de servidor `null`). |
| `toLocaleString("es-ES")` distinto entre Node y navegador | Node incluye ICU completo; si aparece mismatch, usar un formateador propio con separador `.`. |
| `cacheComponents` exige `Suspense` para datos dinámicos | Rutas dinámicas prerenderizadas con `generateStaticParams`; las páginas no leen `cookies`/`searchParams`. |
| `01-styles` no mergeada al empezar | El paso 1 lo verifica y detiene la implementación. |
| Eliminar CSS que sí se usa | Buscar cada selector con grep en `app/` antes de borrarlo y verificar visualmente las 5 rutas. |

## Lo que **no** entra en este spec

- Juegos reales.
- Autenticación real y OAuth.
- Base de datos o API.
- Mostrar puntuaciones guardadas (`av_scores`) en leaderboards.
- Créditos funcionales.
- Filtros o tabs en la URL.
- Tests automatizados.

Cada uno, si llega, va en su propio spec.
