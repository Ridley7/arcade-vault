# SPEC 05 — Juego real ASTEROIDS

> **Estado:** Implementado
> **Depende de:** SPEC 01, SPEC 02
> **Fecha:** 2026-12-10
> **Objetivo:** Portar el asteroids de `references/started-games/02-asteroids/` al Reproductor de Arcade Vault como primer juego real, en lugar de la simulación de ROCAS.

## Por qué existe este spec

Los 8 juegos del catálogo son una simulación: la puntuación sube sola con `setInterval`.
La referencia es un juego completo en canvas y JavaScript sin dependencias, con HUD, reinicio y bucle propios.
Este spec lo integra y fija el contrato entre un juego y `GamePlayer`, que reutilizarán los siguientes.

## Alcance

**Dentro:**

- Renombrar ROCAS a ASTEROIDS: título, id `asteroids` y URL `/juegos/asteroids`.
- Motor del juego en TypeScript, sin React, con las reglas de la referencia.
- Componente canvas que monta el motor dentro del CRT.
- Registro que indica qué juegos son reales. Los demás conservan la simulación.
- HUD de la plataforma con puntuación, vidas y nivel reales, además del HUD propio del canvas.
- Pantalla previa con los controles.
- Pausa con botón, con tecla P y automática al perder el foco.
- Fin de partida: GAME OVER en el canvas y modal de la plataforma.
- Frenado de la nave según el tiempo, no según los frames.
- Ficha de ASTEROIDS: descripción corregida y etiqueta `TECLADO`.

**Fuera de alcance (para futuros specs):**

- Puntuaciones en Supabase y clasificaciones reales; van en el spec "Leaderboard".
- Controles táctiles y gamepad.
- OVNIs, sonido y cualquier mecánica que no esté en la referencia.
- Estética neón para el juego.
- Convertir en reales los otros 7 juegos.
- Redirect desde `/juegos/rocas`.
- Tests automatizados.

## Modelo de datos

Este spec no añade persistencia. GUARDAR PUNTUACIÓN sigue escribiendo en `av_scores` como hasta ahora, con `game: "asteroids"`.

### `app/data/games.ts` (modifica)

```ts
export interface Game {
  // ...campos actuales
  controls?: string; // etiqueta de la ficha; si falta, "TECLADO / TÁCTIL"
}
```

Cambios en la entrada `rocas`:

| Campo | Valor |
| --- | --- |
| `id` | `"asteroids"` |
| `title` | `"ASTEROIDS"` |
| `long` | `"Tu nave triangular flota en vacío absoluto. Dispara y rota para dividir rocas en fragmentos cada vez más pequeños. Atrapa el power-up 3x para activar el disparo triple."` |
| `controls` | `"TECLADO"` |

El resto de campos no cambia, incluida la clase `cover-rocas`. En `app/data/home.ts`, `"Rocas"` pasa a `"Asteroids"`.

### `app/games/types.ts` (nuevo)

```ts
export type GamePhase = "ready" | "playing" | "paused" | "over";

export interface GameStats {
  score: number;
  lives: number;
  level: number;
}

export interface GameCanvasProps {
  phase: GamePhase;
  onStats: (stats: GameStats) => void; // solo cuando cambia algún valor
  onGameOver: () => void;              // una vez por partida, al perder la última vida
}
```

### `app/games/asteroids/engine.ts` (nuevo)

```ts
export interface AsteroidsEngine {
  start(): void;   // arranca el bucle de una partida nueva
  pause(): void;   // detiene el bucle y suelta todas las teclas
  resume(): void;  // reanuda sin contar el tiempo en pausa
  end(): void;     // fuerza el fin de partida (botón FIN)
  destroy(): void; // cancela requestAnimationFrame y quita los listeners
}

export function createAsteroidsEngine(
  canvas: HTMLCanvasElement,
  callbacks: Pick<GameCanvasProps, "onStats" | "onGameOver">,
): AsteroidsEngine;
```

- Todo el estado vive dentro de la instancia. No hay variables de módulo mutables.
- `end()` muestra GAME OVER en el canvas y no llama a `onGameOver`.

### `app/games/registry.ts` (nuevo)

```ts
export interface GameDefinition {
  Canvas: ComponentType<GameCanvasProps>;
  controls: { keys: string; action: string }[]; // textos de la pantalla previa
}

export const GAME_REGISTRY: Partial<Record<string, GameDefinition>>; // { asteroids: ... }
```

## Comportamiento

### Reglas del juego

Las constantes y reglas se copian de `game.js` sin cambios:

- Canvas lógico de 800×600 con bordes que se conectan.
- 3 vidas. El nivel 1 empieza con 4 asteroides grandes y cada nivel `n` siguiente con `3 + n`.
- Puntos: 20 el grande, 50 el mediano y 100 el pequeño. Grandes y medianos se dividen en dos.
- 3 s de invencibilidad al aparecer y 2 s de espera tras morir.
- Un power-up `3x` por nivel como máximo: 15 % por asteroide destruido, garantizado al quinto. Da 5 s de disparo triple.

Hay tres diferencias con la referencia:

- El frenado es `DRAG ** (dt * 60)` en lugar de `DRAG` por frame. A 60 Hz equivale al original.
- Espacio no reinicia la partida.
- El overlay final muestra `GAME OVER` y `PUNTAJE: <n>`, sin "ESPACIO PARA REINICIAR".

### Fases en el Reproductor

| Fase | Pantalla | Cómo se sale |
| --- | --- | --- |
| `ready` | Controles y "PULSA ESPACIO PARA EMPEZAR". PAUSA y FIN deshabilitados. | Espacio o clic en el CRT → `playing` |
| `playing` | Juego en marcha | PAUSA, P o pérdida de foco → `paused`; FIN o última vida → `over` |
| `paused` | Último frame con el overlay "EN PAUSA" actual | REANUDAR o P → `playing`; FIN → `over` |
| `over` | GAME OVER en el canvas y modal FIN DEL JUEGO encima | JUGAR DE NUEVO → `playing` con partida nueva |

- La pausa automática salta con `blur` de `window` o con `visibilitychange` a oculto. Nunca reanuda sola.
- JUGAR DE NUEVO no repite la pantalla previa.
- Salir de la ruta abandona la partida. Al volver se muestra `ready` con 0 puntos, 3 vidas y nivel 01.
- Los juegos sin entrada en `GAME_REGISTRY` empiezan en `playing` y no reciben la tecla P, la pausa automática ni la pantalla previa.

### Teclado

| Tecla | Acción |
| --- | --- |
| ← → | Girar |
| ↑ | Acelerar |
| Espacio | Disparar (un disparo por pulsación); empezar en `ready` |
| P | Pausar y reanudar |

- Flechas y Espacio llaman a `preventDefault()` durante `ready` y `playing`, para no desplazar la página.
- Se ignoran las teclas si el foco está en un campo de texto o si se pulsan con Ctrl, Alt o Meta.
- El foco pasa al canvas al empezar, reanudar y jugar de nuevo. Así Espacio no activa el último botón pulsado.
- El Espacio que empieza la partida no dispara.

## Estructura de archivos

```
app/
  games/
    types.ts                      (nuevo)
    registry.ts                   (nuevo)
    keyboard.ts                   (nuevo: filtro de teclas que comparten motor y GamePlayer)
    asteroids/
      engine.ts                   (nuevo: port de game.js)
      AsteroidsCanvas.tsx         (nuevo, "use client")
  components/GamePlayer.tsx       (modifica: fases, juego real o simulación)
  data/games.ts                   (modifica: entrada ASTEROIDS y campo controls)
  data/home.ts                    (modifica: "Rocas" → "Asteroids")
  juegos/[id]/page.tsx            (modifica: etiqueta de controles e `instant = false`)
  juegos/[id]/jugar/page.tsx      (modifica: lee params dentro de <Suspense>)
  globals.css                     (modifica: canvas y pantalla previa, si Tailwind no basta)
```

`references/started-games/02-asteroids/` no se modifica ni se importa.

## Plan de implementación

1. Renombrar ROCAS en `app/data/games.ts` y `app/data/home.ts`, añadir `controls` y usarlo en `app/juegos/[id]/page.tsx`. `/juegos/asteroids` carga y su Reproductor sigue simulado.
2. Crear `app/games/types.ts` y portar `game.js` a `app/games/asteroids/engine.ts` con tipos estrictos. `npx tsc --noEmit` pasa y la app no cambia.
3. Crear `AsteroidsCanvas.tsx`: crea el motor en un efecto, lo destruye en la limpieza y traduce `phase` a llamadas del motor. Crear `registry.ts`. `npx tsc --noEmit` pasa.
4. Cambiar `paused` y `over` por `phase` en `GamePlayer`, conservando la simulación. Los 8 juegos se comportan igual que antes.
5. Montar en `GamePlayer` el juego del registro y conectar `onStats`, `onGameOver`, FIN y JUGAR DE NUEVO. ASTEROIDS se puede jugar de principio a fin. Leer `params` dentro de `<Suspense>` en `app/juegos/[id]/jugar/page.tsx`, para quitar el error de consola que ya daba esa ruta en desarrollo.
6. Añadir la pantalla previa, usando `/frontend-design` y las clases existentes del CRT.
7. Añadir la tecla P, la pausa automática y la gestión del foco.
8. Reiniciar la partida al salir de la ruta, con la limpieza de `useLayoutEffect` que describe `node_modules/next/dist/docs/app/guides/preserving-ui-state.md`.
9. Añadir `instant = false` a `app/juegos/[id]/page.tsx`, para quitar el mismo error de consola en la ficha. Ejecutar `npm run lint` y `npm run build`, y recorrer los criterios de aceptación en el navegador.

## Criterios de aceptación

**Catálogo**

- [ ] `npm run build` y `npm run lint` terminan sin errores.
- [ ] `/juegos` muestra 8 tarjetas, una de ellas ASTEROIDS y ninguna ROCAS.
- [ ] `/juegos/rocas` y `/juegos/rocas/jugar` muestran la página 404.
- [ ] `/juegos/asteroids` muestra la etiqueta `TECLADO` y su descripción no menciona OVNIs.
- [ ] `/juegos/caida` sigue mostrando `TECLADO / TÁCTIL`.
- [ ] La home muestra "Asteroids" en las puntuaciones recientes y no "Rocas".

**Partida**

- [ ] `/juegos/asteroids/jugar` muestra los controles y "PULSA ESPACIO PARA EMPEZAR"; la puntuación se queda en 0 hasta empezar.
- [ ] Espacio empieza la partida sin disparar. Un clic en el CRT también la empieza.
- [ ] ← y → giran la nave, ↑ la acelera y Espacio dispara, sin que la página se desplace.
- [ ] Mantener Espacio pulsado dispara una sola vez.
- [ ] Destruir un asteroide grande suma 20 puntos y crea dos medianos.
- [ ] Puntuación, vidas y nivel coinciden siempre en el HUD de la plataforma y en el del canvas.
- [ ] Destruir todos los asteroides sube el nivel en ambos HUD; el nivel 2 empieza con 5 asteroides grandes.
- [ ] Como muy tarde al quinto asteroide destruido del nivel aparece el power-up `3x`; recogerlo activa el disparo triple y su cuenta atrás en el canvas.
- [ ] Con la misma velocidad inicial y sin acelerar, la velocidad tras 1 s simulado a 60 Hz y a 144 Hz difiere menos de un 1 %.

**Pausa**

- [ ] PAUSA y P detienen el juego y muestran "EN PAUSA"; REANUDAR y P lo continúan desde el mismo punto.
- [ ] Cambiar de pestaña o de ventana durante la partida la pausa, y al volver sigue en pausa.
- [ ] Pausar con una flecha pulsada, soltarla y reanudar no deja la nave girando.
- [ ] Tras pulsar REANUDAR con el ratón, Espacio dispara y no vuelve a pausar.

**Fin de partida**

- [ ] Perder la tercera vida muestra GAME OVER en el canvas y abre el modal con la misma puntuación.
- [ ] FIN hace lo mismo con la puntuación del momento, también desde la pausa.
- [ ] Con el modal abierto, Espacio no reinicia la partida.
- [ ] Se pueden escribir la letra P y espacios en el campo del nombre.
- [ ] GUARDAR PUNTUACIÓN añade a `av_scores` una entrada con `game: "asteroids"` y la puntuación final.
- [ ] JUGAR DE NUEVO empieza al momento una partida con 0 puntos, 3 vidas y nivel 01.

**Integración**

- [ ] Pulsar SALIR a mitad de partida y volver muestra la pantalla previa con el HUD a cero.
- [ ] Tras salir de la ruta, flechas y Espacio vuelven a desplazar la página.
- [ ] En desarrollo, con los efectos duplicados de Strict Mode, hay un solo bucle activo y cada pulsación hace un solo disparo.
- [ ] Los otros 7 juegos conservan la simulación, PAUSA, FIN y JUGAR DE NUEVO.
- [ ] El canvas llena el CRT sin deformarse a 1280 px y a 375 px de ancho.
- [ ] La consola no muestra errores ni warnings de hydration.

## Decisiones

- **Sí:** reemplazar ROCAS por ASTEROIDS. **No:** una novena entrada; serían dos juegos casi iguales.
- **Sí:** cambiar también el id. **No:** redirect ni migración de `av_scores`; esas marcas eran simuladas y nada las lee.
- **Sí:** conservar el HUD del canvas además del de la plataforma, por decisión del usuario, aunque dupliquen datos.
- **Sí:** reiniciar solo desde el modal. Evita perder la marca por seguir disparando al morir.
- **Sí:** motor en TypeScript sin React, con un componente canvas fino. **No:** un reproductor propio por juego, que duplica HUD y modal. **No:** iframe en `public/`, sin tipos y con el foco más delicado.
- **Sí:** registro por id en `app/games/`. **No:** guardar el componente en `app/data/games.ts`, que debe seguir siendo serializable para pasar a base de datos.
- **Sí:** estética original en blanco. El CRT ya aporta las scanlines.
- **Sí:** solo teclado, y que la ficha lo diga.
- **Sí:** frenado según el tiempo. El original frena más del doble a 144 Hz que a 60 Hz y las puntuaciones no serían comparables.
- **Sí:** pantalla previa solo al entrar. Tras JUGAR DE NUEVO el jugador ya conoce los controles.
- **Sí:** salir de la ruta abandona la partida. **No:** conservarla en pausa; obligaría a guardar el estado del motor fuera del componente.
- **Sí:** mantener `av_scores` sin cambios. **No:** Supabase aquí; lo hará el spec "Leaderboard".
- **Sí:** mantener el nombre de la clase `cover-rocas`. Es interno y describe el dibujo.
- **Sí:** canvas de 800×600 escalado por CSS. **No:** adaptar la resolución a `devicePixelRatio` en este spec.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| `cacheComponents` oculta la ruta con `<Activity>` en vez de desmontarla: los efectos se limpian, pero el estado de React sobrevive | El paso 8 reinicia el estado al ocultarse, y hay un criterio de aceptación. |
| Strict Mode monta los efectos dos veces y deja dos bucles o listeners duplicados | `destroy()` cancela el bucle y quita todos los listeners; hay un criterio de aceptación. |
| El modal tapa el GAME OVER del canvas, porque ambos van centrados | Aceptado: el modal muestra la misma puntuación. Retrasar su apertura sería un cambio aparte. |
| Las esquinas redondeadas del CRT recortan el HUD del canvas | Comprobarlo a 1280 px y 375 px. Si ocurre, ajustar los márgenes del HUD dibujado. |
| En móvil la partida empieza con un toque, pero no se puede controlar | Aceptado: la ficha dice `TECLADO`. Los controles táctiles van en otro spec. |
| La clasificación ficticia depende de la longitud del id, así que cambia y coincide con la de INVASORES | Aceptado: la sustituirá el spec "Leaderboard". |

## Lo que **no** entra en este spec

- Puntuaciones en Supabase y clasificaciones reales.
- Controles táctiles y gamepad.
- OVNIs, sonido y mecánicas nuevas.
- Los otros 7 juegos.
- Tests automatizados.

Cada uno, si llega, va en su propio spec.
