# SPEC 04 — Conexión de la app con Supabase

> **Estado:** Implementado
> **Depende de:** SPEC 01
> **Fecha:** 2026-12-10
> **Objetivo:** Conectar la app Next.js al proyecto Supabase cloud existente mediante clientes de navegador y servidor, con un endpoint que verifica la conexión.

## Por qué existe este spec

SPEC 01 dejó sesión y puntuaciones en `localStorage` y los datos ficticios en `app/data/`, a la espera de una base de datos.
Migrar catálogo, puntuaciones y autenticación a la vez es demasiado para un solo spec.
Este spec construye solo la base común: dependencias, configuración, clientes y verificación.
No cambia nada visible para el usuario.

## Alcance

**Dentro:**

- Dependencias `@supabase/supabase-js` y `@supabase/ssr`.
- Variables `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` en `.env.local`, y sus claves vacías en `.env.template`.
- Lectura y validación de esas variables en un único módulo.
- Cliente de navegador (`createBrowserClient`) para Client Components.
- Cliente de servidor (`createServerClient`) con cookies para Server Components, Server Actions y Route Handlers.
- Route Handler `GET /api/health/supabase` que comprueba la conexión.
- Documentar en `CLAUDE.md` el uso de los clientes y la convención de migraciones.

**Fuera de alcance (para futuros specs):**

- Tablas, políticas RLS, datos semilla y tipos TypeScript generados del esquema.
- Configurar el MCP de Supabase (`.mcp.json`); va en el primer spec que cree tablas.
- Autenticación real, OAuth y sustitución de `av_user`.
- `proxy.ts` para refrescar la sesión; va en el spec de auth.
- Guardar o leer puntuaciones en Supabase y sustituir `av_scores`.
- Mover `app/data/games.ts` a base de datos.
- Secret key (`sb_secret_...`) y cualquier cliente que se salte RLS.
- Supabase local con Docker, Supabase CLI, Realtime y Storage.
- Tests automatizados.

## Modelo de datos

Este spec no crea tablas ni datos persistentes. Solo introduce configuración y contratos de módulos.

### Variables de entorno

```bash
# .env.local (no se commitea)
NEXT_PUBLIC_SUPABASE_URL=https://<project_ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

- `.env.template` añade ambas claves sin valor, bajo el comentario existente `#https://supabase.com/`.
- `SUPABASE_PASS` (contraseña de Postgres) se conserva en ambos archivos, pero la app no la lee.

### `app/lib/supabase/env.ts` (nuevo)

```ts
export function getSupabaseEnv(): { url: string; publishableKey: string };
```

- Lanza un `Error` con el nombre de la variable que falte o esté vacía. Nunca incluye valores.
- Valida al llamarla, no al importar el módulo.
- Accede a cada variable de forma literal (`process.env.NEXT_PUBLIC_SUPABASE_URL`), porque Next no sustituye accesos dinámicos en el bundle del navegador.

### `app/lib/supabase/client.ts` (nuevo)

```ts
export function createClient(): SupabaseClient; // createBrowserClient
```

### `app/lib/supabase/server.ts` (nuevo)

```ts
export async function createClient(): Promise<SupabaseClient>; // createServerClient
```

- Crea un cliente nuevo por petición; nunca se guarda en una variable de módulo.
- Usa `await cookies()` de `next/headers` con los métodos `getAll` y `setAll`.
- La escritura en `setAll` va en `try/catch`: en Server Components no se pueden escribir cookies.

### `GET /api/health/supabase`

```ts
type SupabaseHealth = { ok: boolean };
```

| Caso | Status | Body |
| --- | --- | --- |
| Supabase responde 2xx | 200 | `{ "ok": true }` |
| Supabase responde otro status | 503 | `{ "ok": false }` |
| Error de red o timeout de 5 s | 503 | `{ "ok": false }` |
| Falta una variable de entorno | 503 | `{ "ok": false }` |

- Llama a `${url}/auth/v1/health` con la publishable key en la cabecera `apikey`, no en `Authorization`.
- Respuesta con `Cache-Control: no-store`.
- El motivo del fallo va a `console.error` en servidor, sin claves; nunca al body.

## Estructura de archivos

```
app/
  api/health/supabase/route.ts  (nuevo: GET)
  lib/supabase/
    env.ts                      (nuevo)
    client.ts                   (nuevo)
    server.ts                   (nuevo)
.env.local                      (modifica: URL y publishable key)
.env.template                   (modifica: claves nuevas sin valor)
CLAUDE.md                       (modifica: sección Supabase)
package.json                    (modifica: dependencias)
package-lock.json               (modifica: dependencias)
```

## Plan de implementación

1. El usuario copia la URL y la publishable key del dashboard de Supabase a `.env.local`. Añadir las dos claves vacías a `.env.template`, conservando `SUPABASE_PASS`. La app arranca igual que antes.
2. Ejecutar `npm i @supabase/supabase-js @supabase/ssr`. `npm run build` pasa.
3. Crear `app/lib/supabase/env.ts` con `getSupabaseEnv`. `npx tsc --noEmit` pasa.
4. Crear `app/api/health/supabase/route.ts`. Llamar a `await connection()` (de `next/server`) al inicio y fuera del `try/catch`, para que no se prerenderice en build. `GET /api/health/supabase` devuelve 200.
5. Crear `app/lib/supabase/client.ts` y `app/lib/supabase/server.ts`, ambos con `getSupabaseEnv`. `npx tsc --noEmit` pasa.
6. Añadir a `CLAUDE.md` una sección "Supabase": qué cliente usar en cada contexto, el endpoint de verificación y la convención de migraciones (se aplican con el MCP de Supabase y su SQL se guarda también en `supabase/migrations/`).
7. Ejecutar `npm run lint` y `npm run build`, y recorrer los criterios de aceptación.

## Criterios de aceptación

- [ ] `npm run build` termina sin errores de tipos ni de build.
- [ ] `npm run lint` termina sin errores.
- [ ] `@supabase/supabase-js` y `@supabase/ssr` aparecen en `dependencies` de `package.json`.
- [ ] `.env.template` contiene `NEXT_PUBLIC_SUPABASE_URL=`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=` y `SUPABASE_PASS=`, las tres sin valor.
- [ ] `git status` no muestra `.env.local` como archivo a commitear.
- [ ] Con las variables correctas, `GET /api/health/supabase` devuelve 200 y `{"ok":true}`.
- [ ] La respuesta de `/api/health/supabase` incluye `Cache-Control: no-store`.
- [ ] Con `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` vacía y el servidor reiniciado, el endpoint devuelve 503 y `{"ok":false}`, y la consola del servidor nombra la variable que falta.
- [ ] Con una URL de host inexistente y el servidor reiniciado, el endpoint devuelve 503 y `{"ok":false}` en menos de 10 segundos.
- [ ] Con las variables de Supabase vacías, `/`, `/juegos`, `/salon`, `/login` y `/acerca` siguen cargando.
- [ ] La salida de `npm run build` no marca `/api/health/supabase` como ruta estática.
- [ ] `SUPABASE_PASS` no aparece en ningún archivo de `app/`.
- [ ] `app/lib/supabase/client.ts` y `app/lib/supabase/server.ts` exportan `createClient`.
- [ ] No existen `proxy.ts`, `middleware.ts` ni `.mcp.json` en la raíz.
- [ ] El login mock sigue guardando `av_user`, y GUARDAR PUNTUACIÓN sigue guardando en `av_scores`.
- [ ] `CLAUDE.md` documenta los clientes, el endpoint y la convención de `supabase/migrations/`.

## Decisiones

- **Sí:** solo la conexión. **No:** incluir catálogo, puntuaciones o auth; cada uno va en su propio spec.
- **Sí:** proyecto Supabase cloud ya creado. **No:** Supabase local con Docker.
- **Sí:** `@supabase/supabase-js` + `@supabase/ssr`. Respeta RLS y prepara la sesión por cookies. **No:** solo `supabase-js`; habría que rehacerlo al añadir auth en servidor.
- **No:** Postgres directo con `SUPABASE_PASS`. El rol `postgres` se salta RLS y no cubre auth.
- **Sí:** publishable key (`sb_publishable_...`). **No:** key legacy `anon`; Supabase la está retirando.
- **Sí:** Route Handler permanente para verificar. Prueba el runtime real de Next. **No:** script de Node ni página temporal.
- **Sí:** respuesta mínima `{ ok }`. El endpoint es público y no debe revelar detalles internos.
- **Sí:** `/auth/v1/health` como comprobación. Admite la publishable key y no necesita tablas.
- **No:** `proxy.ts` ahora. Se ejecutaría en cada petición sin sesiones que refrescar.
- **Sí:** cambios de esquema futuros mediante el MCP de Supabase. **No:** configurarlo en este spec, que no crea tablas.
- **Sí:** copia del SQL de cada migración en `supabase/migrations/`. Permite revisarlo en PR y reproducir el esquema.
- **Sí:** módulos en `app/lib/supabase/`, siguiendo `app/lib/contact.ts`. **No:** `lib/` en la raíz, como en los ejemplos de Supabase.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Se pega la secret key en una variable `NEXT_PUBLIC_` y acaba en el navegador | Comprobar en el paso 1 que el valor empieza por `sb_publishable_`. Si se expone una secret key, rotarla en el dashboard. |
| El endpoint no ejercita `client.ts` ni `server.ts` | Aquí solo se verifican por tipos. El primer spec que los use debe probarlos en ejecución. |
| `/auth/v1/health` responde bien aunque falle la base de datos | Aceptado: verifica URL, key y red, no Postgres. Se puede ampliar cuando exista una tabla. |
| Proyecto Supabase pausado por inactividad | El endpoint devuelve 503. Reactivarlo desde el dashboard. |
| Next evalúa el handler durante el build y congela la respuesta | `await connection()` al inicio, y criterio de aceptación sobre la salida del build. |
| Las variables `NEXT_PUBLIC_` se fijan en el build | Reiniciar `npm run dev` o repetir `npm run build` tras cambiarlas. |

## Lo que **no** entra en este spec

- Tablas, RLS y tipos generados.
- Configuración del MCP de Supabase.
- Autenticación real y `proxy.ts`.
- Puntuaciones y catálogo en base de datos.
- Tests automatizados.

Cada uno, si llega, va en su propio spec.
