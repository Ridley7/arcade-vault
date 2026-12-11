# SPEC 06 — Leaderboard real y tabla de juegos en Supabase

> **Estado:** Implementado
> **Depende de:** SPEC 04, SPEC 05
> **Fecha:** 2026-12-11
> **Objetivo:** Crear en Supabase las tablas `games` y `scores` para que ASTEROIDS guarde sus puntuaciones y muestre un ranking real en su ficha y en el Salón de la fama.

## Por qué existe este spec

SPEC 04 dejó la conexión lista, pero sin tablas.
SPEC 05 convirtió ASTEROIDS en el primer juego real, y su puntuación sigue yendo a `av_scores` en `localStorage`.
Los rankings de la ficha y del Salón son ficticios (`seededScores`).
Este spec crea las primeras tablas y sustituye esos datos ficticios solo para los juegos reales.
SPEC 04 decidió que catálogo y puntuaciones irían en specs separados. Aquí van juntos porque `scores` necesita la FK a `games`, y `games` es solo una referencia mínima, no el catálogo.

## Alcance

**Dentro:**

- Configurar el MCP de Supabase en `.mcp.json`.
- Migración con las tablas `games` y `scores`, la vista `leaderboard`, RLS y el registro de ASTEROIDS.
- Copia del SQL en `supabase/migrations/`.
- Tipos generados en `app/lib/supabase/database.types.ts` y clientes tipados.
- Módulo `app/lib/leaderboard.ts` con lectura e inserción.
- GUARDAR PUNTUACIÓN de ASTEROIDS inserta en Supabase, con estados de guardando y error.
- Ficha `/juegos/asteroids`: ranking top 10 real y MEJOR real.
- Salón de la fama, pestaña ASTEROIDS: podio, tabla top 12 y fila TU MEJOR MARCA reales.
- Estados vacío, de carga y de error en ficha y Salón.
- Actualizar `CLAUDE.md`.
- **Ampliación (durante la implementación):** el catálogo visible es el de la tabla `games`. Biblioteca, home, Salón y rutas `/juegos/[id]` y `/juegos/[id]/jugar` solo muestran los juegos con fila en `games` (hoy solo ASTEROIDS).
- **Ampliación:** ASTEROIDS — las balas siguen moviéndose y colisionando mientras la nave está destruida.

**Fuera de alcance (para futuros specs):**

- Mover los metadatos del catálogo (`app/data/games.ts`: descripciones, portada, categoría…) a base de datos. `games` decide qué juegos se ven; los datos de la UI siguen en `games.ts`.
- Registrar en `games` los 7 juegos simulados.
- Autenticación real, `proxy.ts` y sustitución de `av_user`.
- Antitrampas: validar puntuaciones en servidor, rate limit o firma de partidas.
- PARTIDAS (`plays`) real y MEJOR real en las tarjetas de `/juegos`.
- Puntuaciones reales en la home.
- Mostrar la posición obtenida en el modal de fin de partida.
- Moderación de nombres, borrado o edición de puntuaciones.
- Realtime.
- Tests automatizados.

## Modelo de datos

### Migración `games_and_scores`

Se aplica con `apply_migration` del MCP. El SQL se guarda en `supabase/migrations/<version>_games_and_scores.sql`, con la versión que devuelva `list_migrations`.

```sql
create table public.games (
  id text primary key check (id ~ '^[a-z0-9-]+$'), -- mismo slug que app/data/games.ts
  title text not null,
  created_at timestamptz not null default now()
);

create table public.scores (
  id bigint generated always as identity primary key,
  game_id text not null references public.games (id),
  name text not null check (name ~ '^[A-Z0-9_-]{1,10}$'),
  score integer not null check (score between 0 and 99999999),
  created_at timestamptz not null default now()
);

create index scores_ranking_idx on public.scores (game_id, score desc, created_at);

insert into public.games (id, title) values ('asteroids', 'ASTEROIDS');

-- Mejor marca por nombre. Empate de puntuación: gana la más antigua.
create view public.leaderboard with (security_invoker = true) as
  select distinct on (game_id, name) game_id, name, score, created_at
  from public.scores
  order by game_id, name, score desc, created_at;
```

Permisos:

| Objeto | `anon` y `authenticated` |
| --- | --- |
| `games` | RLS activo. Política `SELECT` para todos. Sin escritura. |
| `scores` | RLS activo. Políticas `SELECT` e `INSERT` para todos. Sin `UPDATE` ni `DELETE`. |
| `scores` columnas | `INSERT` solo sobre `game_id`, `name` y `score` (`grant insert (...)`). `id` y `created_at` los pone Postgres. |
| `leaderboard` | `SELECT`. Hereda la RLS de `scores` por `security_invoker`. |

### `app/lib/supabase/database.types.ts` (nuevo, generado)

Salida de `generate_typescript_types` del MCP. Exporta `Database`. No se edita a mano; se regenera tras cada migración.
`client.ts` y `server.ts` pasan a `createBrowserClient<Database>` y `createServerClient<Database>`.

### `app/lib/leaderboard.ts` (nuevo)

```ts
type Client = SupabaseClient<Database>;

export interface LeaderboardEntry {
  rank: number;      // 1-based, según el orden de la consulta
  name: string;
  score: number;
  createdAt: string; // ISO de Postgres
}

export function sanitizeName(raw: string): string; // mayúsculas, quita lo que no sea A-Z 0-9 _ -, corta a 10; vacío → "INVITADO"
export async function getLeaderboard(db: Client, gameId: string, limit: number): Promise<LeaderboardEntry[]>;
export async function getPlayerBest(db: Client, gameId: string, name: string): Promise<LeaderboardEntry | null>;
export async function insertScore(db: Client, entry: { gameId: string; name: string; score: number }): Promise<void>;
```

- `getLeaderboard` lee `leaderboard` filtrando por `game_id`, ordena por `score desc, created_at asc` y aplica `limit`.
- `getPlayerBest` lee la fila del nombre en `leaderboard`. Su `rank` es 1 + el número de filas del mismo juego con más puntos, o con los mismos puntos y `created_at` anterior (consulta `count` con `head: true`).
- Las tres funciones lanzan `Error` si Supabase devuelve error. Quien llama decide qué mostrar.
- Recibe el cliente como parámetro: sirve igual para el de navegador y el de servidor.

### Qué juego es real

Un juego es real si tiene entrada en `GAME_REGISTRY` (`app/games/registry.ts`). Solo esos usan Supabase. Los demás siguen con `seededScores`, `best` estático y `av_scores`.

### Fechas

`createdAt` se muestra como `DD/MM/AAAA` con `toLocaleDateString("es-ES")`, igual que el formato actual de `ScoreRow.date`.

## Comportamiento

### Guardar puntuación (modal FIN DEL JUEGO)

| Estado | Botón | Texto |
| --- | --- | --- |
| Inicial | GUARDAR PUNTUACIÓN, activo | — |
| Guardando | GUARDANDO…, deshabilitado; input deshabilitado | — |
| Guardado | Se oculta la fila del input | `▸ PUNTUACIÓN GUARDADA_` (actual) |
| Error | GUARDAR PUNTUACIÓN, activo de nuevo | `▸ NO SE PUDO GUARDAR` |

- El input filtra en cada pulsación con `sanitizeName`, salvo la sustitución de vacío por `INVITADO`, que se aplica al guardar.
- Un juego real no escribe en `av_scores`. Un juego simulado sigue escribiendo en `av_scores` como hoy.
- El error va a `console.error`; el jugador solo ve el texto anterior.
- JUGAR DE NUEVO vuelve al estado inicial.

### Ficha `/juegos/asteroids`

- El ranking (top 10) y el valor MEJOR se leen en servidor con `await createClient()` de `server.ts`, dentro de `<Suspense>`.
- Fallback de carga: el bloque MEJORES PUNTUACIONES con `CARGANDO…`, y MEJOR con `---`.
- Sin puntuaciones: `SIN PUNTUACIONES — SÉ EL PRIMERO`, y MEJOR muestra `0`.
- Error de Supabase: `▸ RANKING NO DISPONIBLE`, y MEJOR muestra `---`. La página carga igual.
- PARTIDAS sigue mostrando el valor estático de `games.ts`.

### Salón de la fama, pestaña ASTEROIDS

- Al seleccionar la pestaña se consultan top 12 y, si hay usuario, su mejor marca, con `createClient()` de `client.ts`. Cada selección vuelve a consultar.
- Carga: podio con `---` y tabla con `CARGANDO…`.
- Huecos del podio sin jugador: nombre, puntuación y fecha `---`.
- Sin puntuaciones: tabla con `SIN PUNTUACIONES — SÉ EL PRIMERO`.
- Error: tabla con `▸ RANKING NO DISPONIBLE` y podio con `---`.
- TU MEJOR MARCA: busca `sanitizeName(user.name)`. Si no tiene marca o no hay usuario, la fila no se muestra.
- Las otras 7 pestañas no cambian, incluido su TU MEJOR MARCA ficticio.

### Catálogo desde `games` (ampliación)

- `app/lib/catalog.ts` (nuevo): `getCatalog(db: Client): Promise<Game[]>` lee los `id` de `games` y devuelve los `Game` de `app/data/games.ts` con esos ids, en el orden de `GAMES`. Un id sin metadatos en `games.ts` se ignora. Lanza `Error` si Supabase falla.
- Se lee en servidor con `await createClient()` de `server.ts`, dentro de `<Suspense>`, sin `"use cache"`.
- Biblioteca `/juegos`: `Library` recibe los juegos por prop. Carga: `CARGANDO…`. Error: `▸ CATÁLOGO NO DISPONIBLE`. Vacío: `NO HAY JUEGOS DISPONIBLES`. Búsqueda y categorías filtran sobre ese catálogo.
- Home, sección JUEGOS DISPONIBLES AHORA: mismas reglas y textos. Las estadísticas, PUNTUACIONES RECIENTES y TOP JUGADORES de la home siguen siendo ficticias (puntuaciones reales en la home siguen fuera de alcance).
- Salón: las pestañas son los juegos del catálogo; la primera queda seleccionada. Todas las pestañas usan Supabase (ranking, podio y TU MEJOR MARCA reales). Desaparecen los datos ficticios del Salón. Carga/error/vacío del catálogo: mismos textos en lugar de pestañas, podio y tabla.
- `/juegos/[id]` y `/juegos/[id]/jugar`: si el id no está en el catálogo → `notFound()`. Si el catálogo falla → `▸ JUEGO NO DISPONIBLE` con botón VOLVER AL VAULT.
- `GAME_REGISTRY` sigue decidiendo si un juego tiene partida real y ranking en la ficha.

### ASTEROIDS: balas con la nave destruida (ampliación)

- Durante los 2 s entre perder una vida y reaparecer, las balas ya disparadas (simples o triples) siguen moviéndose, caducan y pueden destruir asteroides (puntos, división y power-up incluidos).
- El paso de nivel solo ocurre con la nave viva: si la última roca cae mientras está destruida, el nivel cambia al reaparecer.

## Estructura de archivos

```
.mcp.json                                   (nuevo: servidor MCP de Supabase)
supabase/migrations/<version>_games_and_scores.sql  (nuevo)
app/
  lib/
    leaderboard.ts                          (nuevo)
    supabase/
      database.types.ts                     (nuevo, generado)
      client.ts                             (modifica: tipo Database)
      server.ts                             (modifica: tipo Database)
  components/
    GamePlayer.tsx                          (modifica: guardado en Supabase para juegos reales)
    Leaderboard.tsx                         (modifica: estados vacío, carga y error)
    HallOfFame.tsx                          (modifica: pestañas reales)
  juegos/[id]/page.tsx                      (modifica: ranking y MEJOR reales en <Suspense>)
  globals.css                               (modifica: solo si Tailwind no basta para los estados)
CLAUDE.md                                   (modifica: MCP, tablas y tipos)
```

Ampliación:

```
app/
  lib/catalog.ts                            (nuevo)
  page.tsx                                  (modifica: juegos de la home desde el catálogo)
  juegos/page.tsx                           (modifica: pasa el catálogo a Library en <Suspense>)
  juegos/[id]/page.tsx                      (modifica: notFound si no está en el catálogo)
  juegos/[id]/jugar/page.tsx                (modifica: ídem)
  salon/page.tsx                            (modifica: pasa el catálogo a HallOfFame en <Suspense>)
  components/Library.tsx                    (modifica: juegos por prop)
  components/HallOfFame.tsx                 (modifica: pestañas del catálogo, todas reales)
  games/asteroids/engine.ts                 (modifica: balas con la nave destruida)
```

`app/data/games.ts` y `app/data/scores.ts` no cambian.

## Plan de implementación

1. Crear `.mcp.json` con el servidor HTTP oficial `https://mcp.supabase.com/mcp?project_ref=<project_ref>`, tomando el `project_ref` de `NEXT_PUBLIC_SUPABASE_URL`. El usuario reinicia Claude Code y se autentica con `/mcp`. `list_tables` responde sin tablas. La app no cambia.
2. Aplicar la migración `games_and_scores` con `apply_migration` y guardar el mismo SQL en `supabase/migrations/`. `execute_sql` con `select * from games` devuelve `asteroids`. `get_advisors` de seguridad no marca `games`, `scores` ni `leaderboard`.
3. Generar `database.types.ts` con `generate_typescript_types` y tipar `client.ts` y `server.ts`. `npx tsc --noEmit` pasa.
4. Crear `app/lib/leaderboard.ts`. `npx tsc --noEmit` pasa y la app no cambia.
5. En `GamePlayer`, guardar los juegos reales con `insertScore` y añadir los estados guardando y error. Los simulados siguen en `av_scores`. Una partida de ASTEROIDS guardada aparece en `scores` vía `execute_sql`.
6. Añadir a `Leaderboard.tsx` los estados vacío, carga y error, usando `/frontend-design`. Conectar la ficha de los juegos reales con `getLeaderboard` y MEJOR real dentro de `<Suspense>`. `/juegos/asteroids` muestra la marca guardada en el paso 5.
7. Conectar la pestaña ASTEROIDS de `HallOfFame` con `getLeaderboard`, `getPlayerBest` y los estados del podio y la tabla, usando `/frontend-design`.
8. Actualizar `CLAUDE.md`: MCP configurado, tablas existentes, regenerar tipos tras cada migración y que los juegos reales usan `app/lib/leaderboard.ts`. Ejecutar `npm run lint` y `npm run build`, y recorrer los criterios de aceptación en el navegador.

Ampliación:

9. Crear `app/lib/catalog.ts`. Conectar biblioteca y home al catálogo con sus estados, usando `/frontend-design`.
10. Conectar `/juegos/[id]` y `/juegos/[id]/jugar` al catálogo (`notFound` y error). Conectar el Salón: pestañas del catálogo, todas con Supabase.
11. ASTEROIDS: actualizar balas y colisiones bala-asteroide también con la nave destruida.
12. Actualizar `CLAUDE.md` (catálogo desde `games`), `npm run lint`, `npm run build` y criterios de la ampliación.

## Criterios de aceptación

**Base de datos**

- [ ] `list_tables` muestra `games` y `scores` con RLS activo.
- [ ] `games` contiene una sola fila: `asteroids`, `ASTEROIDS`.
- [ ] Existe `supabase/migrations/<version>_games_and_scores.sql` y su versión coincide con `list_migrations`.
- [ ] Con la publishable key, insertar `{ game_id: "asteroids", name: "TEST", score: 100 }` funciona.
- [ ] Con la publishable key, fallan: `UPDATE` y `DELETE` en `scores`, cualquier escritura en `games`, e insertar con `created_at`.
- [ ] Fallan los inserts con `name` `"abc"`, `""`, `"ABCDEFGHIJK"` o `"A B"`, con `score` `-1` o `100000000`, y con `game_id` `"caida"`.
- [ ] Con dos filas de `TEST` (100 y 300), `leaderboard` devuelve una sola fila de `TEST` con 300.
- [ ] `get_advisors` de seguridad no devuelve avisos sobre `games`, `scores` ni `leaderboard`.

**Guardado**

- [ ] `npm run build` y `npm run lint` terminan sin errores.
- [ ] Guardar en ASTEROIDS crea una fila en `scores` con el nombre y la puntuación del modal, y no añade nada a `av_scores`.
- [ ] El input del nombre no admite minúsculas, espacios ni más de 10 caracteres.
- [ ] Guardar con el nombre vacío crea la fila con `INVITADO`.
- [ ] Durante el guardado el botón dice GUARDANDO… y no admite un segundo clic; hay una sola fila nueva.
- [ ] Con la red desconectada en DevTools, guardar muestra `▸ NO SE PUDO GUARDAR`. Al reconectar y pulsar de nuevo, se guarda.
- [ ] Guardar en CAÍDA sigue añadiendo una entrada a `av_scores` y no toca Supabase.

**Ficha**

- [ ] `/juegos/asteroids` muestra en MEJORES PUNTUACIONES las filas de `leaderboard`, ordenadas por puntuación, como máximo 10 y sin nombres repetidos.
- [ ] MEJOR en `/juegos/asteroids` coincide con la primera fila del ranking.
- [ ] Una marca recién guardada aparece en `/juegos/asteroids` al navegar desde SALIR o desde la biblioteca, sin recargar.
- [ ] Con `scores` vacía, la ficha muestra `SIN PUNTUACIONES — SÉ EL PRIMERO` y MEJOR `0`.
- [ ] Con una URL de Supabase inexistente y el servidor reiniciado, la ficha carga y muestra `▸ RANKING NO DISPONIBLE`.
- [ ] `/juegos/caida` muestra el mismo ranking ficticio y el mismo MEJOR que antes del spec.
- [ ] La tarjeta de ASTEROIDS en `/juegos` sigue mostrando `41.200`.

**Salón**

- [ ] La pestaña ASTEROIDS muestra el podio y hasta 12 filas reales, coincidiendo con la ficha en las 10 primeras.
- [ ] Con 1 o 2 puntuaciones, los huecos del podio muestran `---`.
- [ ] Con un usuario cuyo nombre tiene marca, TU MEJOR MARCA muestra su puntuación, su fecha y su posición real.
- [ ] Sin usuario, o con un nombre sin marca, TU MEJOR MARCA no aparece en ASTEROIDS.
- [ ] Las pestañas de los otros 7 juegos muestran lo mismo que antes del spec.
- [ ] La consola no muestra errores ni warnings de hydration en `/`, `/juegos/asteroids` y `/salon`.

**Ampliación: catálogo**

- [ ] `/juegos` muestra solo ASTEROIDS; búsqueda y categorías funcionan sobre él.
- [ ] La home, en JUEGOS DISPONIBLES AHORA, muestra solo ASTEROIDS.
- [ ] El Salón muestra solo la pestaña ASTEROIDS, con datos reales.
- [ ] `/juegos/caida` y `/juegos/caida/jugar` muestran la página 404 del vault. *(404 visual: la comprobación va dentro de `<Suspense>`, así que el HTTP responde 200 con `noindex`. Aceptado.)*
- [ ] Con una URL de Supabase inexistente: biblioteca y home muestran `▸ CATÁLOGO NO DISPONIBLE`; la ficha, `▸ JUEGO NO DISPONIBLE`.
- [ ] Insertar en `games` una fila de un juego de `games.ts` (p. ej. `caida`) la hace aparecer en biblioteca, home y Salón sin tocar código (se revierte tras probar).

**Ampliación: ASTEROIDS**

- [ ] Al perder una vida con balas en vuelo (con o sin triple disparo), las balas siguen su trayectoria durante la explosión y desaparecen al caducar; no quedan congeladas al reaparecer.
- [ ] Una bala en vuelo puede destruir un asteroide mientras la nave está destruida, y suma puntos.

## Decisiones

- **Ampliación (sustituye a las decisiones contrarias de abajo):** `games` decide qué juegos se ven en toda la app (biblioteca, home, Salón y rutas de juego). Se consulta en cada página, en servidor y dentro de `<Suspense>`. Los juegos sin fila en `games` se ocultan del todo, también del Salón, y sus rutas dan 404. Los metadatos de la UI siguen en `app/data/games.ts`.
- **Ampliación:** las balas de ASTEROIDS son independientes del estado de la nave. **No:** borrar las balas al morir.

- **Sí:** un spec para las dos tablas. `scores` necesita la FK a `games`. **No:** dos specs, como sugería SPEC 04.
- **Sí:** `games` mínima (`id`, `title`, `created_at`) y solo con ASTEROIDS. Es la referencia para la FK. **No:** migrar el catálogo completo; la UI sigue en `app/data/games.ts`.
- **Sí:** `GAME_REGISTRY` decide qué juego es real. **No:** consultar `games` para decidirlo; añadiría una petición a cada página. *(Sigue valiendo para "tiene partida real"; para "se ve en la app" lo sustituye la ampliación.)*
- **Sí:** inserción anónima con RLS solo de `INSERT` y `SELECT`. **No:** esperar a la auth real. **No:** Server Action con validación; los `CHECK` de Postgres cubren lo mismo.
- **Sí:** `grant insert` por columnas, para que nadie fije `created_at` y altere desempates.
- **Sí:** la política `INSERT` de `scores` usa `with check (exists (select 1 from public.games g where g.id = game_id))`. **No:** `with check (true)`; el advisor de seguridad de Supabase marca las políticas de escritura siempre verdaderas. El efecto equivale a la FK. (Ajuste hecho durante la implementación, paso 2.)
- **Sí:** nombre `^[A-Z0-9_-]{1,10}$` y puntuación 0–99.999.999 como `CHECK`. El input ya limitaba a 10 caracteres en mayúsculas.
- **Sí:** mejor marca por nombre en una vista `security_invoker`. **No:** deduplicar en TypeScript; podía devolver menos de 10 filas. **No:** función RPC; una vista basta y se consulta igual que una tabla.
- **Sí:** empate resuelto a favor de la marca más antigua.
- **Sí:** los juegos reales dejan de escribir en `av_scores`. **No:** doble escritura.
- **Sí:** mensaje de error con reintento. **No:** fallback a `localStorage`; daría por guardada una marca que no está en el ranking.
- **Sí:** MEJOR real en la ficha de ASTEROIDS. **No:** en las tarjetas de `/juegos` ni PARTIDAS real; cambian `Library` y el modelo del catálogo.
- ~~**Sí:** los juegos simulados conservan los datos ficticios. **No:** estado vacío ni ocultarlos del Salón.~~ *Sustituida por la ampliación: se ocultan en toda la app.*
- **Sí:** ficha leída en servidor dentro de `<Suspense>`, sin `"use cache"`. Las marcas deben verse al momento, y `server.ts` lee cookies.
- **Sí:** Salón leído en navegador. Las pestañas son de cliente y TU MEJOR MARCA depende de `av_user`, que solo existe en el navegador.
- **Sí:** MCP de Supabase en `.mcp.json`, como preveía SPEC 04. **No:** pegar el SQL en el dashboard.
- **Sí:** tipos generados en `database.types.ts`. **No:** interfaces a mano que se desincronizan del esquema.
- **Sí:** ranking solo en ficha y Salón. **No:** home ni posición en el modal en este spec.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Cualquiera con la publishable key puede insertar puntuaciones falsas | Aceptado hasta el spec de auth o antitrampas. Los `CHECK` limitan formato y rango. |
| Dos jugadores distintos con el mismo nombre comparten marca en el ranking | Aceptado: sin auth no hay identidad. Lo resolverá el spec de auth. |
| El router cache del cliente muestra una ficha vieja tras guardar | Criterio de aceptación sobre navegar sin recargar. Si falla, `router.refresh()` tras guardar. |
| Un id en `GAME_REGISTRY` sin fila en `games` hace fallar la FK | El guardado muestra el error. Cada juego real nuevo añade su fila en una migración. |
| `.mcp.json` expone el `project_ref` en el repo | Aceptado: ya es público en `NEXT_PUBLIC_SUPABASE_URL`. El MCP exige OAuth. |
| La fecha difiere un día entre ficha (zona del servidor) y Salón (zona del navegador) cerca de medianoche | Aceptado. Fijar zona horaria iría en otro cambio. |
| El MCP con permisos de escritura modifica la base por error | Solo se usa `apply_migration` para el esquema, y cada migración se revisa en `supabase/migrations/`. |
| Proyecto Supabase pausado | Ficha y Salón muestran `▸ RANKING NO DISPONIBLE`; guardar muestra el error. |

## Lo que **no** entra en este spec

- Metadatos del catálogo en base de datos y los 7 juegos simulados en `games`.
- Autenticación real y antitrampas.
- PARTIDAS real, MEJOR en tarjetas y puntuaciones en la home.
- Posición en el modal de fin de partida.
- Moderación, edición o borrado de puntuaciones.
- Tests automatizados.

Cada uno, si llega, va en su propio spec.
