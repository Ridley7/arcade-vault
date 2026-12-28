# Contrato juego ↔ plataforma (estado tras SPEC 05, SPEC 06, SPEC 10 y SPEC 14)

Resumen de lo que un juego real hereda sin decidir nada. Si el código actual difiere, manda el código y hay que avisar al usuario.

## Índice

1. Piezas y archivos
2. Tipos compartidos
3. Motor
4. Componente canvas
5. Registro
6. Teclado
7. Fases en `GamePlayer`
8. Catálogo, ficha y leaderboard
9. Base de datos
10. Trampas conocidas
11. Skins
12. Controles táctiles

## 1. Piezas y archivos

| Pieza | Archivo | Qué hace un juego nuevo |
| --- | --- | --- |
| Metadatos de UI | `app/data/games.ts` (`GAMES`) | Añade o renombra su entrada. Campo opcional `controls` (si falta: `"TECLADO / TÁCTIL"`). |
| Tipos | `app/games/types.ts` | Los usa. Solo cambian si el spec amplía el contrato. |
| Skins comunes | `app/games/skins.ts` | Usa `SkinId` (`clasico` \| `retro` \| `neon`) y `SkinSwatch`. No cambia. |
| Paletas del juego | `app/games/<id>/skins.ts` | Nuevo. `<X>Skin` y `<X>_SKINS: Record<SkinId, <X>Skin>`. |
| Motor | `app/games/<id>/engine.ts` | Nuevo. TypeScript sin React. |
| Canvas | `app/games/<id>/<Nombre>Canvas.tsx` | Nuevo, `"use client"`. Copia el patrón de `AsteroidsCanvas.tsx`. |
| Registro | `app/games/registry.ts` | Añade `<id>: { Canvas, controls, skins, touch }`, con `skins` derivado de `<X>_SKINS`. `touch` es obligatorio en juegos nuevos. |
| Teclado | `app/games/keyboard.ts` | Usa `SCROLL_KEYS` e `isForeignKey`. |
| Mando táctil | `app/games/touch.ts`, `app/components/TouchPad.tsx`, `app/lib/use-coarse-pointer.ts` | Usa `TouchControls` en el registro. No cambian. |
| Reproductor | `app/components/GamePlayer.tsx`, `SkinPicker.tsx` | No cambian salvo ampliación del contrato. El selector aparece solo con `skins` en el registro; el mando, solo con `touch` y `(pointer: coarse)`. |
| Skin elegida | `app/lib/skin-store.ts` (`av_skins`) | No cambia. `useGameSkin(gameId)` lo usa `GamePlayer`. |
| Visibilidad | tabla `games` | Fila nueva vía migración. |
| Puntuaciones | tabla `scores`, vista `leaderboard`, `app/lib/leaderboard.ts` | No cambian. Funcionan solos al estar en `GAME_REGISTRY` y en `games`. |
| Assets | `public/games/<id>/` (no existe aún) | Solo si el juego tiene sprites o sonido. |

## 2. Tipos compartidos (`app/games/types.ts`)

```ts
export type GamePhase = "ready" | "playing" | "paused" | "over";
export interface GameStats { score: number; lives: number; level: number }
export interface GameCanvasProps {
  phase: GamePhase;
  onStats: (stats: GameStats) => void; // solo cuando cambia algún valor
  onGameOver: () => void;              // una vez por partida, al perder
  skin: SkinId;                        // skin activa (SPEC 10); obligatoria
}
```

`GamePlayer` empieza y reinicia con `INITIAL_STATS = { score: 0, lives: 3, level: 1 }` (constante interna). El HUD pinta vidas como `♥` repetido (`—` si 0) y nivel con dos dígitos. Un juego con otras vidas iniciales o sin vidas choca aquí: es una decisión del spec.

## 3. Motor (`app/games/asteroids/engine.ts` como modelo)

```ts
export interface XEngine {
  start(): void;   // partida nueva: reinicia estado, escucha teclas, arranca el bucle
  pause(): void;   // detiene el bucle y suelta todas las teclas
  resume(): void;  // reanuda sin contar el tiempo en pausa
  end(): void;     // fuerza GAME OVER en el canvas (botón FIN); NO llama a onGameOver
  setSkin(skin: SkinId): void; // cambia la skin; si el bucle está parado, redibuja ya
  destroy(): void; // cancela requestAnimationFrame y quita listeners
}
export const CANVAS_WIDTH = 800; export const CANVAS_HEIGHT = 600;
export function createXEngine(canvas, callbacks: Pick<GameCanvasProps, "onStats" | "onGameOver">, initialSkin: SkinId): XEngine;
```

Reglas de implementación que ASTEROIDS ya resolvió:

- Todo el estado dentro de la instancia (closure). Sin variables de módulo mutables: Strict Mode crea dos motores.
- Bucle con `requestAnimationFrame`, `dt` en segundos con tope (`Math.min(dt, 0.05)`), `lastTime = null` al arrancar o reanudar (así la pausa no cuenta).
- Física dependiente del tiempo: lo que en la referencia era "por frame" pasa a `dt` (p. ej. `DRAG ** (dt * 60)`).
- Teclas: listeners en `window` en **fase de captura** (`addEventListener(..., true)`), añadidos en `start`/`resume` y quitados en `pause`/`end`/`destroy`/game over (`unlisten` también vacía el set de teclas pulsadas). Así la pulsación que provocó `start()` o `resume()` no llega al juego, y no queda una tecla "pegada" tras pausar.
- Acciones de una vez por pulsación (disparar, rotar pieza): cola que se activa con `!e.repeat` y la tecla no presente ya en el set.
- `preventDefault()` solo para las teclas del juego que estén en `SCROLL_KEYS` y no sean `isForeignKey(e)`.
- `emitStats()` solo si cambia algún valor; se llama al final del frame (los callbacks pueden llamar al motor).
- Game over natural: dibuja el overlay `GAME OVER` + `PUNTAJE: <n>` (sin "pulsa X para reiniciar"), deja de escuchar, termina las animaciones pendientes y llama a `onGameOver` una vez.
- `end()`: si no hay partida o ya terminó, no hace nada; si no, pone GAME OVER y redibuja.
- El juego no reinicia por su cuenta: solo el modal (JUGAR DE NUEVO → `start()`).

## 4. Componente canvas (`AsteroidsCanvas.tsx` como modelo)

- `useLayoutEffect([])` crea el motor y lo destruye en la limpieza. De layout porque: el motor existe antes del efecto de `phase`, y al ocultar la ruta se destruye a la vez que `GamePlayer` reinicia su estado.
- Callbacks envueltos con `useEffectEvent` para que el motor siempre llame a los actuales.
- Skin: el `useLayoutEffect([])` lee la skin actual con un `useEffectEvent` y la pasa como `initialSkin` (`skin` no entra en sus dependencias). Un `useEffect([skin])` llama a `engineRef.current?.setSkin(skin)`. Cambiar de skin nunca recrea el motor.
- `useEffect([phase])` traduce la fase con `prevPhaseRef`: `playing` desde `paused` → `resume()`, si no → `start()`; `paused` → `pause()`; `over` → `end()`. Tras `start`/`resume`, `canvas.focus({ preventScroll: true })` para que Espacio no active el último botón pulsado.
- `<canvas width={CANVAS_WIDTH} height={CANVAS_HEIGHT} tabIndex={-1} aria-label=... className="absolute inset-0 block size-full outline-none">`, con `invisible` en `ready` (puede contener el último frame de una partida abandonada).

## 5. Registro (`app/games/registry.ts`)

```ts
export interface GameDefinition {
  Canvas: ComponentType<GameCanvasProps>;
  controls: { keys: string; action: string }[]; // pantalla previa; keys separadas por espacio → un <kbd> cada una
  initialStats?: GameStats;                     // si falta, { score: 0, lives: 3, level: 1 }
  skins?: Record<SkinId, SkinSwatch>;           // muestras del selector; sin ellas no hay selector
  touch?: TouchControls;                        // mando táctil; sin él no hay mando (obligatorio en juegos nuevos, § 12)
}
export const GAME_REGISTRY: Partial<Record<string, GameDefinition>>;
```

Estar en el registro decide: partida real (vs. simulación con `setInterval`), pantalla previa, tecla P, pausa automática, guardado en Supabase (vs. `av_scores`) y ranking real en la ficha.

## 6. Teclado (`app/games/keyboard.ts`)

- `SCROLL_KEYS`: `ArrowLeft`, `ArrowRight`, `ArrowUp`, `ArrowDown`, `Space`. Si el juego usa otra tecla que desplace la página, se amplía aquí (afecta también a `GamePlayer` en `ready`).
- `isForeignKey(e)`: Ctrl/Alt/Meta o foco en input/textarea/select/contentEditable → la tecla no es del juego.
- Reservadas por `GamePlayer`: `Space` en `ready` (empieza; no debe disparar), `P` en `playing`/`paused` (pausa/reanuda). Un juego no puede usar P para otra cosa sin ampliar el contrato.
- El mando táctil despacha `KeyboardEvent` sintéticos en `window` (`isTrusted` = `false`). Un motor no debe filtrar por `e.isTrusted` ni leer teclas por otra vía que `keydown`/`keyup` en `window`.

## 7. Fases en `GamePlayer`

| Fase | Pantalla | Salida |
| --- | --- | --- |
| `ready` | Controles del registro + "PULSA ESPACIO PARA EMPEZAR" (en táctil: `touch.controls` + "TOCA PARA EMPEZAR"). PAUSA y FIN deshabilitados. | Espacio o clic en el CRT → `playing` |
| `playing` | Juego | PAUSA, P, `blur` o `visibilitychange` oculto → `paused`; FIN o `onGameOver` → `over` |
| `paused` | Último frame + overlay "EN PAUSA" | REANUDAR o P → `playing`; FIN → `over` |
| `over` | GAME OVER en canvas + modal FIN DEL JUEGO | JUGAR DE NUEVO → `playing` (sin pantalla previa) |

- La pausa automática nunca reanuda sola.
- Salir de la ruta abandona la partida: `cacheComponents` oculta la ruta con `<Activity>` sin desmontarla; `GamePlayer` reinicia stats, fase y guardado en la limpieza de un `useLayoutEffect`.
- Modal: input filtrado con `filterName`, guardado con `insertScore(createClient(), { gameId, name: sanitizeName(name), score })`, estados `idle → saving → saved | error` (`GUARDANDO…`, `▸ PUNTUACIÓN GUARDADA_`, `▸ NO SE PUDO GUARDAR`).

## 8. Catálogo, ficha y leaderboard

- Catálogo visible = ids con fila en `games` ∩ `GAMES` (`loadCatalog()` en `app/lib/catalog.ts`). Sin fila: el juego no aparece en home, `/juegos` ni Salón, y `/juegos/<id>` da 404.
- Ficha `/juegos/<id>`: si está en `GAME_REGISTRY`, ranking top 10 y MEJOR desde `leaderboard` en `<Suspense>`, con estados `CARGANDO…`, `SIN PUNTUACIONES — SÉ EL PRIMERO`, `▸ RANKING NO DISPONIBLE`.
- Salón: una pestaña por juego del catálogo, todas con Supabase (podio, top 12, TU MEJOR MARCA).
- `PARTIDAS` y el MEJOR de las tarjetas siguen estáticos en `games.ts`.

Nada de esto requiere código nuevo por juego.

## 9. Base de datos

- `games (id text pk check '^[a-z0-9-]+$', title text, created_at)`: solo lectura para `anon`/`authenticated`.
- `scores (game_id → games, name '^[A-Z0-9_-]{1,10}$', score integer 0–99.999.999)`: lectura e inserción anónimas, `INSERT` solo de `game_id`, `name`, `score`.
- Un juego nuevo solo necesita una migración de datos:

```sql
insert into public.games (id, title) values ('<id>', '<TÍTULO>');
```

  Se aplica con `apply_migration` del MCP, se guarda en `supabase/migrations/<version>_<nombre>.sql` con la versión de `list_migrations`, y se regeneran los tipos con `generate_typescript_types` (CLAUDE.md lo pide tras cada migración, aunque no cambie el esquema).
- Si se renombra un id simulado, no hay nada que migrar: los simulados no tienen fila ni puntuaciones en Supabase. Tampoco redirect (decisión de SPEC 05).

## 10. Trampas conocidas

| Trampa | Consecuencia | Cómo lo evita el contrato |
| --- | --- | --- |
| Fila en `games` antes de registrar el juego | Aparece en el catálogo como simulado y guarda en `av_scores` | Migración después del registro en el plan |
| Juego registrado sin fila en `games` | Ruta 404; si se fuerza, el insert falla por FK | Migración dentro del mismo spec |
| Listener en burbuja | El Espacio que empieza la partida dispara | Captura + `listen()` en `start` |
| No vaciar teclas al pausar | La nave sigue girando al reanudar | `unlisten()` limpia el set |
| Estado de módulo | Dos bucles en Strict Mode | Estado en la instancia + `destroy()` |
| Física por frame | Puntuaciones no comparables entre 60 y 144 Hz | `dt` |
| Reinicio desde el juego | Se pierde la marca al seguir pulsando | Solo el modal reinicia |
| Score no entero o enorme | `insertScore` falla por `CHECK` | Puntos enteros; tope en el spec |
| HUD dibujado pegado al borde | Las esquinas redondeadas del CRT lo recortan | Comprobar a 1280 y 375 px |
| Colores sueltos en el motor | Una skin no cambia todo, o un juego nace sin skins | Todo color, grosor y fuente sale de `<X>_SKINS` |
| `shadowBlur` sin resetear | El brillo de un elemento se filtra a los siguientes | Cada grupo fija su `shadowBlur` y lo deja a 0 |

## 11. Skins (SPEC 10)

Todo juego real nace con tres skins: `clasico` (por defecto), `retro` y `neon`, legibles en el tema oscuro y elegibles en `/juegos/<id>/jugar`.

- Tipos comunes en `app/games/skins.ts`: `SkinId`, `SKIN_IDS` (orden del selector), `SKIN_LABELS`, `DEFAULT_SKIN = "clasico"`, `isSkinId`, `SkinSwatch { bg, colors: [c1, c2, c3] }`.
- Paletas en `app/games/<id>/skins.ts`: un tipo `<X>Skin` con todo lo que dibuja el motor (fondo, textos, cada elemento, grosores, brillos, fuentes, velo opcional) y `<X>_SKINS: Record<SkinId, <X>Skin>`. Si falta una skin, no compila. Modelo: `app/games/asteroids/skins.ts`.
- `clasico` es el aspecto original del juego, sin cambios.
- Registro: `skins` se deriva de `<X>_SKINS` (`bg` = fondo, `colors` = tres colores representativos). No se copian hex.
- Persistencia: `localStorage["av_skins"] = { [gameId]: SkinId }`, con `useGameSkin(gameId)` de `app/lib/skin-store.ts`. Servidor e hidratación valen `clasico`; JSON inválido o valor desconocido también. Si `setItem` falla, la elección sigue en memoria.
- Selector (`SkinPicker`, en `GamePlayer`): fila propia entre el HUD y el CRT, radios nativos en un `<fieldset>` con leyenda `SKIN`. Activo en todas las fases; si cambia en `playing`, `GamePlayer` quita el foco del selector para que las teclas vuelvan al juego (sin pausar). P pausa y reanuda también con el foco en un radio.

Reglas de dibujo:

- El motor no contiene literales de color (hex, `rgb`, `rgba`, nombres), `lineWidth` numérico ni `font`: todo sale de la skin activa. Una familia especial (`PIXEL_FAMILY`) se resuelve una vez con `getComputedStyle(canvas)` sobre `--pixel`.
- La skin vive en la instancia y solo la leen las funciones de dibujo: reglas, colisiones, puntos, radios y velocidades no la reciben. El ranking es común a todas.
- `setSkin` no toca la partida, las teclas ni el bucle, y debe funcionar con el bucle en marcha: el siguiente frame usa la skin nueva. Con el bucle parado (pausa, antes de empezar o tras terminar) llama a `draw()` en el acto.
- Brillo agrupado: cada grupo de dibujo fija `shadowColor`/`shadowBlur` de forma explícita y deja `shadowBlur` a 0 al terminar. Los elementos numerosos del mismo color van en un solo trazado (un `beginPath`, un subtrazado por elemento, un `fill` o `stroke`). Las partículas no brillan.
- Si el texto final puede caer sobre trazos claros, la skin define un velo a pantalla completa que se pinta justo antes del overlay de GAME OVER.
- Contraste WCAG 2 sobre el fondo de la skin: texto ≥ 4,5:1 y elementos de juego ≥ 3:1, en el centro y en la esquina oscurecida por la viñeta del CRT. El brillo no cuenta como contraste.

## 12. Controles táctiles (SPEC 14)

Todo juego real nace con mando táctil: declara `touch` en el registro. El motor no cambia: el mando despacha las mismas teclas que el teclado.

```ts
// app/games/touch.ts
type PadDir = "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight";
type PadSlot = "top" | "right" | "bottom" | "left";
interface TouchControls {
  dpad: PadDir[];                                   // flechas visibles de la cruceta
  buttons: { slot: PadSlot; label: string; code: string }[]; // 0–4 en el rombo, slots sin repetir
  controls: { keys: string; action: string }[];     // pantalla previa en táctil
}
```

- `code` es el `e.code` que despacha (`"Space"`, `"KeyM"`, `"ArrowUp"`…). Si es una tecla nueva, se añade su `key` al mapa `KEY_OF_CODE` de `touch.ts` (sin entrada, `key` = `code`).
- `label`: mayúsculas, pixel, ≤ 6 caracteres (cabe en el pulsador de 44 px). `controls` usa las mismas etiquetas que el mando (`◀ ▶`, `▲`, `FUEGO`…) y termina en `PAUSA` → `PAUSAR` (botón de la barra).
- Elegir el mapeo pensando en qué hace el motor con `e.repeat`: el mando autorrepite como el teclado (`keydown` sin `repeat`, a los 200 ms con `repeat: true` y luego cada 50 ms; un solo `keyup` al soltar). Una acción que deba ocurrir una vez por toque tiene que ignorar `repeat` en el motor.
- Ejemplos: ASTEROIDS `dpad ← → ↑` + FUEGO (`Space`, right); CAÍDA `← → ↓` + ROTAR (`ArrowUp`, right) y SOLTAR (`Space`, bottom); ARKANOID `← →` + LANZAR (`Space`, right) y SONIDO (`KeyM`, top); SNAKE `← → ↑ ↓` sin botones.
- Reproductor táctil (`useCoarsePointer()` = `(pointer: coarse)` y `touch` declarado): sin navbar ni HUD; CRT, cruceta y rombo fuera del canvas (debajo en vertical, a los lados en horizontal) y barra con PAUSA/REANUDAR, FIN, SKIN (menú) y SALIR. El mando solo responde en `playing`; fuera se ve atenuado. Al dejar `playing` suelta todas las teclas.
- Consecuencias para el motor: ningún botón tapa el canvas, pero el HUD del canvas es el único que ve el jugador en táctil (puntuación, vidas, nivel deben dibujarse dentro). Dos dedos a la vez son normales (mantener ← y disparar).
- Limitación conocida: PAUSA y FIN no responden a un segundo dedo mientras otro mantiene un botón del mando (el navegador solo genera `click` para el puntero primario).
