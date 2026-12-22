# SPEC 12 — Skins de CAÍDA

> **Estado:** Implementado
> **Depende de:** SPEC 07, SPEC 10
> **Fecha:** 2026-12-22
> **Objetivo:** Dar a CAÍDA sus skins `clasico`, `retro` y `neon` sobre el sistema de skins de SPEC 10, sin cambiar sus reglas.

## Por qué existe este spec

Todo juego real debe tener las skins `clasico` (por defecto, aspecto actual sin cambios), `retro` y `neon`, legibles en el tema oscuro del portal y elegibles en `/juegos/caida/jugar`.
SPEC 10 ya creó el sistema: tipos en `app/games/skins.ts`, prop `skin` en `GameCanvasProps`, `av_skins` en `app/lib/skin-store.ts` y el selector `SkinPicker` en `GamePlayer`. CAÍDA recibe `skin` y la ignora, y no declara `skins` en el registro, así que no muestra selector.
Este spec solo cubre CAÍDA. ARKANOID y SNAKE van en sus propios specs.

### Auditoría (a partir del código)

| Juego | `clasico` | `retro` | `neon` | Selector | Modo oscuro | Veredicto |
| --- | --- | --- | --- | --- | --- | --- |
| `caida` | no | no | no | no (sin `skins` en el registro) | fondo `#0a0a0f` (luminancia 0,0032); fallan borde, recuadro y fantasma (ver contrastes) | no cumple |

Colores, grosores y fuentes fijos en `app/games/caida/engine.ts`, todos fuera de cualquier skin:

| Línea | Qué | Valor |
| --- | --- | --- |
| 245 | `BG`, fondo (usado en 478) | `#0a0a0f` |
| 246 | `LINE`, rejilla, borde del pozo y recuadro SIGUIENTE (usado en 379, 437) | `rgba(0, 245, 255, 0.18)` |
| 247 | `INK`, valores del panel, `GAME OVER` y `PUNTAJE` (usado en 416, 466) | `#e6e9ff` |
| 248 | `INK_DIM`, etiquetas del panel (usado en 413, 432) | `#8a8fb5` |
| 249–257 | `PIECE_COLORS` 1–7 (I O T S Z J L) | `#00f5ff`, `#f5ff00`, `#ff006e`, `#00ff88`, `#d97a3a`, `#c7d0e0`, `#ffcf3a` |
| 270 | `GLOW`, brillo de los bloques (usado en 363) | 12 |
| 271–272 | `LABEL_SIZE`, `VALUE_SIZE` | 10, 18 |
| 334 | Familia de reserva de `--pixel` | `monospace` |
| 362–366 | Bloque: `shadowColor` y `fillStyle` = color de la pieza, `shadowBlur` `GLOW`, `rect(x + 2, y + 2, BLOCK − 4, BLOCK − 4)` | color de pieza, 12 |
| 370–372 | Núcleo oscuro de cada bloque, `rect(x + 8, y + 8, BLOCK − 16, BLOCK − 16)` | `rgba(10, 10, 15, 0.4)` |
| 379–381 | Rejilla: `strokeStyle`, `lineWidth`, `globalAlpha` | `LINE`, 1, 0.45 |
| 395–396 | Borde del pozo: `lineWidth`, `strokeRect(BOARD_X − 1, BOARD_Y − 1, BOARD_W + 2, BOARD_H + 2)` | 2 |
| 405–408 | Fantasma: `strokeStyle` = color de la pieza, `globalAlpha`, `lineWidth`, `strokeRect(x + 2.75, y + 2.75, BLOCK − 5.5, BLOCK − 5.5)` | color de pieza, 0.6, 1.5 |
| 437–438 | Recuadro SIGUIENTE: `strokeStyle`, `lineWidth` | `LINE`, 2 |
| 461 | Velo del GAME OVER | `rgba(10, 10, 15, 0.78)` |
| 466–469 | `GAME OVER`: `fillStyle`, `shadowColor`, `shadowBlur`, `font` | `INK`, `PIECE_COLORS[3]` (`#ff006e`), 18, 32 px |
| 471–473 | `PUNTAJE`: `shadowBlur`, `font`, `fillStyle` heredado | 0, 14 px, `INK` |
| 503 | Carga de la fuente pixel con `font(LABEL_SIZE)` | 10 px |

- `CaidaCanvas.tsx` no tiene colores propios.
- Sin `drawImage`: CAÍDA se dibuja entero por código y no tiene imágenes en `public/games/caida/`.
- Ningún elemento de CAÍDA cae en la zona de la viñeta de `.crt-screen::before`: el punto más alejado (inicio de `99.999.999` en el panel izquierdo, `(55, 60)`) y las esquinas del pozo y del recuadro SIGUIENTE quedan dentro del 60 % de la elipse (alfa 0). La viñeta solo oscurece las esquinas del canvas (alfa 0,153), donde no se dibuja nada.

## Alcance

**Dentro:**

- Paletas `clasico`, `retro` y `neon` de CAÍDA en `app/games/caida/skins.ts`.
- Motor de CAÍDA dibujando solo desde la skin, con `initialSkin` y `setSkin`.
- `CaidaCanvas` conectado a `skin`, con el patrón de `AsteroidsCanvas.tsx`.
- Campo `skins` de la entrada `caida` en `GAME_REGISTRY`, con lo que aparece el selector.
- Actualizar en `CLAUDE.md` la línea que dice qué juegos tienen skins.

**Fuera de alcance (para futuros specs):**

- Skins de ARKANOID y SNAKE.
- Cambios en `app/games/skins.ts`, `app/games/types.ts`, `app/lib/skin-store.ts`, `SkinPicker.tsx` o `GamePlayer.tsx`.
- Corregir los contrastes de `clasico` que fallan.
- Tests automatizados.

## Modelo de datos

### `app/games/caida/skins.ts` (nuevo)

`CaidaSkin` describe todo lo que dibuja el motor. `CAIDA_SKINS: Record<SkinId, CaidaSkin>`: si falta una skin, no compila. Modelo: `app/games/asteroids/skins.ts`.

```ts
export type PieceType = 1 | 2 | 3 | 4 | 5 | 6 | 7; // I O T S Z J L, como Cell del motor
export const FALLBACK_FAMILY = "monospace";       // si --pixel no da una familia
export interface Stroke { color: string; lineWidth: number; glow: number } // glow = shadowBlur con shadowColor = color
export interface CaidaSkin {
  background: string;
  wellFill: string | null;                       // relleno del pozo, encima del fondo
  grid: { color: string; alpha: number; lineWidth: number };
  border: Stroke;                                 // borde del pozo
  nextBox: Stroke;                                // recuadro SIGUIENTE
  pieces: Record<PieceType, string>;
  block: { mode: "fill" | "stroke"; inset: number; lineWidth: number; glow: number }; // brillo en el color de la pieza
  mark: { color: string; x: number; y: number; size: number } | null; // cuadrado dentro de cada bloque
  ghost: { alpha: number; lineWidth: number; inset: number };          // color = el de la pieza
  text: { color: string; glow: number };          // valores del panel
  textDim: string;                                // etiquetas del panel
  veil: string;                                   // a pantalla completa, antes del GAME OVER
  title: { color: string; glowColor: string; glow: number };           // GAME OVER
  sub: string;                                    // PUNTAJE: <n>
  font: Record<"label" | "value" | "title" | "sub", number>;          // px, siempre en la familia de --pixel
}
```

Convenciones de la tabla:

- Bloque de `inset` i = `rect(x + i, y + i, BLOCK − 2i, BLOCK − 2i)`. `fill` = relleno; `stroke` = trazo de `lineWidth`. Mismo criterio para el fantasma (siempre trazo).
- `mark` = `rect(x + mark.x, y + mark.y, size, size)` en cada bloque, todos en un trazado.
- `brillo r` = `shadowBlur` r con `shadowColor` igual al color del elemento, salvo `title`, que usa `glowColor`. `—` = 0.
- `LINE` = `rgba(0, 245, 255, 0.18)`, constante de `skins.ts`.

| Token | Usa (engine.ts) | `clasico` | `retro` | `neon` |
| --- | --- | --- | --- | --- |
| `background` | 478 | `#0a0a0f` | `#000000` | `#05030c` |
| Luminancia del fondo | | 0,0032 | 0,0000 | 0,0012 |
| `wellFill` | nuevo | no hay | no hay | `#0a0618` (luminancia 0,0026) |
| `grid` | 379–381 | `LINE`, α 0.45, línea 1 | `#1c1c1c`, α 1, línea 1 | `#b44dff`, α 0.14, línea 1 |
| `border` | 379, 395–396 | `LINE`, línea 2, — | `#bcbcbc`, línea 4, — | `#00f0ff`, línea 2, brillo 12 |
| `nextBox` | 437–438 | `LINE`, línea 2, — | `#bcbcbc`, línea 2, — | `#b44dff`, línea 2, brillo 10 |
| `pieces[1]` I | 250 | `#00f5ff` | `#3cbcfc` | `#00f0ff` |
| `pieces[2]` O | 251 | `#f5ff00` | `#f8d878` | `#ffe600` |
| `pieces[3]` T | 252 | `#ff006e` | `#f83800` | `#b44dff` |
| `pieces[4]` S | 253 | `#00ff88` | `#00b800` | `#39ff14` |
| `pieces[5]` Z | 254 | `#d97a3a` | `#d800cc` | `#ff2d55` |
| `pieces[6]` J | 255 | `#c7d0e0` | `#0058f8` | `#3d7bff` |
| `pieces[7]` L | 256 | `#ffcf3a` | `#f8b800` | `#ff8a00` |
| `block` | 362–366 | `fill`, inset 2, brillo 12 | `fill`, inset 1, — | `stroke`, inset 3, línea 2, brillo 14 |
| `mark` | 370–372 | `rgba(10, 10, 15, 0.4)`, x 8, y 8, lado 11 | `#fcfcfc`, x 4, y 4, lado 4 | no hay |
| `ghost` | 405–408 | α 0.6, línea 1.5, inset 2.75 | α 1, línea 2, inset 3 | α 0.8, línea 1.5, inset 7 |
| `text` | 416 | `#e6e9ff`, — | `#fcfcfc`, — | `#00f0ff`, brillo 8 |
| `textDim` | 413, 432 | `#8a8fb5` | `#bcbcbc` | `#b8a8ff` |
| `veil` | 461 | `rgba(10, 10, 15, 0.78)` | `rgba(0, 0, 0, 0.8)` | `rgba(5, 3, 12, 0.9)` |
| `title` | 466–468 | `#e6e9ff`, `glowColor` `#ff006e`, brillo 18 | `#f8b800`, — | `#ff2d55`, `glowColor` `#ff2d55`, brillo 20 |
| `sub` | 473 | `#e6e9ff` | `#bcbcbc` | `#00f0ff` |
| `font` (label, value, title, sub) | 271–272, 469, 472 | 10, 18, 32, 14 | 10, 18, 32, 14 | 10, 18, 32, 14 |

- En `clasico` la columna reproduce el código actual carácter a carácter. En `retro` no hay ningún brillo.
- `retro` no usa alfa salvo en el velo. `retro` y `neon` tienen `grid.alpha` propio aunque `retro` valga 1.
- Posiciones, `BLOCK`, `BOARD_X/Y`, paneles, `textAlign`, `textBaseline`, textos y orden de dibujo no cambian en ninguna skin.

#### Contrastes calculados

WCAG 2 sobre el fondo de la skin, o sobre `wellFill` en lo que va dentro del pozo de `neon`. Los colores con alfa se componen antes sobre lo que tienen debajo. Ningún elemento queda bajo la viñeta, así que centro y borde coinciden. El brillo no cuenta.

| Elemento | `clasico` | `retro` | `neon` | Mínimo |
| --- | --- | --- | --- | --- |
| `text` | 16,43 | 20,47 | 14,55 | 4,5 |
| `textDim` | 6,28 | 11,06 | 9,84 | 4,5 |
| `border` (compuesto en `clasico`: `#08343a`) | **1,48** | 11,06 | 14,55 | 3 |
| `nextBox` (compuesto en `clasico`: `#08343a`) | **1,48** | 11,06 | 5,31 | 3 |
| I (pozo / SIGUIENTE) | 14,58 | 9,79 | 14,17 / 14,55 | 3 |
| O | 18,05 | 15,08 | 15,75 / 16,17 | 3 |
| T | 5,15 | 5,56 | 5,18 / 5,31 | 3 |
| S | 14,73 | 7,86 | 14,72 / 15,11 | 3 |
| Z | 6,39 | 4,79 | 5,47 / 5,62 | 3 |
| J | 12,72 | 3,75 | 5,20 / 5,34 | 3 |
| L | 13,39 | 11,85 | 8,45 / 8,67 | 3 |
| Fantasma I (compuesto) | 5,58 (`#04979f`) | 9,79 | 9,09 (`#02c1d1`) | 3 |
| Fantasma O | 6,72 (`#979d06`) | 15,08 | 10,06 (`#ceb905`) | 3 |
| Fantasma T | **2,39** (`#9d0448`) | 5,56 | 3,66 (`#923fd1`) | 3 |
| Fantasma S | 5,61 (`#049d58`) | 7,86 | 9,40 (`#30cd15`) | 3 |
| Fantasma Z | **2,93** (`#864d29`) | 4,79 | 3,79 (`#ce2549`) | 3 |
| Fantasma J | 5,04 (`#7b818c`) | 3,75 | 3,67 (`#3364d1`) | 3 |
| Fantasma L | 5,23 (`#9d8029`) | 11,85 | 5,63 (`#ce7005`) | 3 |

Textos del GAME OVER sobre el velo. `GAME OVER` (32 px) y `PUNTAJE` (14 px) quedan dentro del ancho del pozo, así que el peor caso es el velo encima del bloque más claro:

| Texto | `clasico` peor caso | `retro` peor caso | `neon` peor caso | Mínimo |
| --- | --- | --- | --- | --- |
| Fondo compuesto | `#3e400c` (velo sobre `#f5ff00`) | `#323232` (velo sobre `mark` `#fcfcfc`) | `#1e1a0b` (velo sobre `#ffe600`) | |
| `title` | 9,01 | 7,19 | 4,78 | 4,5 |
| `sub` | 9,01 | 6,71 | 12,37 | 4,5 |

- Sobre el pozo vacío con velo: `clasico` 16,43 / 16,43, `retro` 11,85 / 11,06, `neon` 5,61 / 14,51.
- Exentos por decorativos: rejilla, `mark` (interior de un bloque cuyo contorno cumple) y brillos.
- **Fallos de `clasico`, no se corrigen:** borde del pozo y recuadro SIGUIENTE a 1,48:1, y fantasma de T (2,39:1) y de Z (2,93:1). Lo decide el usuario.
- Para jugar, nada depende solo del color: el tipo de pieza se reconoce por su forma de tetrominó; el fantasma es un contorno frente al bloque macizo en `clasico` y `retro`, y en `neon`, donde los bloques también son contornos, es un cuadrado más pequeño (inset 7 frente a 3), más fino y sin brillo; la pieza siguiente va dentro de su recuadro.

## Comportamiento

### Skins de CAÍDA

- **`clasico`:** los bloques neón actuales con núcleo oscuro, sin ningún cambio.
- **`retro`:** recreativa de 8 bits con paleta NES. Fondo negro puro, bloques macizos casi sin hueco (inset 1) en colores planos y un brillo de píxel blanco de 4×4 en la esquina superior izquierda de cada bloque. Pozo con borde gris grueso de 4 y rejilla gris oscura opaca. `GAME OVER` en ámbar. Sin brillo.
- **`neon`:** tubos de luz. Fondo casi negro con el pozo en un violeta muy oscuro (`wellFill`), rejilla violeta tenue, borde cian con brillo y bloques huecos: solo el contorno en trazo de 2 con brillo 14, paleta saturada propia (violeta, rojo neón, azul, naranja). Se distingue de `clasico` por el bloque hueco, el fondo del pozo y la paleta, no solo por el tono.
- Las tres conservan tablero, tamaños, piezas, rotaciones, velocidades, puntos y azar. `createCaidaRules` no recibe la skin: el ranking es común.
- Sin assets externos.

### Motor (`app/games/caida/engine.ts`)

- `createCaidaEngine(canvas, callbacks, initialSkin: SkinId)`. `CaidaEngine` añade `setSkin(skin: SkinId): void`.
- La skin activa vive en la instancia (`let skin = CAIDA_SKINS[initialSkin]` dentro de `createCaidaEngine`), nunca en una variable de módulo.
- Se eliminan `BG`, `LINE`, `INK`, `INK_DIM`, `PIECE_COLORS`, `GLOW`, `LABEL_SIZE` y `VALUE_SIZE`. `BLOCK` y el resto de medidas de maquetación se quedan.
- `font(size)` sigue componiendo `${size}px ${pixelFamily}`; `pixelFamily` cae en `FALLBACK_FAMILY` de `skins.ts` si `--pixel` va vacío. La carga de `document.fonts.load` usa `skin.font.label`.
- `draw()`: fondo; `wellFill` con `fillRect(BOARD_X, BOARD_Y, BOARD_W, BOARD_H)` si existe; pozo; fantasma; bloques; paneles; velo y GAME OVER si `s.over`.
- `drawBlocks` agrupa por color, como ahora: por grupo fija `shadowColor` = color, `shadowBlur` = `block.glow`, un `beginPath`, un `rect` por celda con `block.inset`, y un único `fill` o `stroke` (`lineWidth` = `block.lineWidth`). Luego, si hay `mark`, `shadowBlur` 0 y un solo trazado para todos los `mark`. Termina con `shadowBlur` 0.
- `drawWell`: rejilla con `grid` (`globalAlpha` = `grid.alpha`), después borde con `border` y su brillo, y `shadowBlur` 0 al terminar.
- `drawPanels`: etiquetas en `textDim` sin brillo; valores en `text` con `shadowBlur` = `text.glow`; recuadro con `nextBox`. Cada uno fija `shadowBlur` explícitamente y lo deja a 0.
- `drawGhost`: color de la pieza de la skin, `ghost.alpha`, `ghost.lineWidth` e `inset`, sin brillo.
- `drawGameOver`: velo `skin.veil`; `title` con su `glowColor` y brillo; `sub` con `shadowBlur` 0 y su propio `fillStyle` (hoy lo hereda; en `clasico` vale lo mismo).
- `setSkin` cambia la skin y, si el bucle está parado (`rafId === null`: antes de empezar, en pausa o tras el GAME OVER), llama a `draw()` en el acto. No toca reglas, cola de teclas, `dropAccum` ni bucle. Con el bucle activo, el siguiente frame ya usa la skin nueva.

### Canvas (`CaidaCanvas.tsx`)

- Recibe `skin`. Igual que `AsteroidsCanvas.tsx`: un `useEffectEvent` devuelve la skin actual y el `useLayoutEffect([])` la pasa como `initialSkin`; `skin` no entra en sus dependencias.
- Un `useEffect([skin])` llama a `engineRef.current?.setSkin(skin)`. Cambiar de skin nunca recrea el motor.

### Registro y selector

- `caida.skins = swatches(CAIDA_SKINS, (s) => ({ bg: s.background, colors: [s.pieces[3], s.pieces[6], s.pieces[7]] }))`, con el helper `swatches` que ya existe en `registry.ts`. No se copian hex.
- Muestras resultantes: `clasico` magenta, plata y oro; `retro` rojo, azul y ámbar sobre negro; `neon` violeta, azul y naranja.
- El selector, su teclado, la tecla P, el foco al reanudar y `av_skins` se heredan de SPEC 10 sin cambios: aparece por declarar `skins` y está activo en todas las fases.
- Con el foco en un radio, `isForeignKey` hace que el motor de CAÍDA ignore flechas y Espacio, así que usar el selector no mueve, rota ni suelta piezas. Jugando, `GamePlayer` quita el foco tras el cambio y las teclas vuelven al juego.

## Estructura de archivos

```
app/
  games/
    caida/
      skins.ts                    (nuevo: CaidaSkin y CAIDA_SKINS)
      engine.ts                   (modifica: dibujo desde la skin, initialSkin y setSkin)
      CaidaCanvas.tsx             (modifica: prop skin y setSkin)
    registry.ts                   (modifica: solo la entrada caida, campo skins)
CLAUDE.md                         (modifica: solo la línea de juegos con skins)
```

Las capturas van a `.playwright-screenshots/`, que no se versiona.

## Plan de implementación

1. **Capturas previas.** Antes de tocar código, en `/juegos/caida/jugar` a 1280 px: partida con piezas en el pozo, fantasma y SIGUIENTE a la vista; pausa; y GAME OVER. Guardarlas como `.playwright-screenshots/12-antes-*.png`. Son la referencia de `clasico`.
2. **Extraer `clasico`.** Crear `app/games/caida/skins.ts` con `CaidaSkin`, `LINE`, `FALLBACK_FAMILY` y solo la columna `clasico`, carácter a carácter. El motor recibe `initialSkin` y dibuja solo desde la skin; `CaidaCanvas` pasa `skin` con `useEffectEvent`. Comprobar que en `engine.ts` no queda ningún literal de color, `lineWidth`, `globalAlpha`, `shadowBlur` distinto de 0 ni tamaño de fuente, y que las capturas nuevas coinciden con las del paso 1. `npx tsc --noEmit` pasa.
3. **`retro`, `neon` y `setSkin`.** Añadir las dos skins a `CAIDA_SKINS` (`Record<SkinId, CaidaSkin>`), `wellFill`, el modo `stroke` y `mark` nulo. Añadir `setSkin` al motor y el `useEffect([skin])` al canvas. Comprobar con `localStorage.setItem("av_skins", '{"caida":"neon"}')` y recarga, y lo mismo con `retro`. `npx tsc --noEmit` pasa.
4. **Registro.** Declarar `caida.skins` en `registry.ts` a partir de `CAIDA_SKINS`. El selector aparece en `/juegos/caida/jugar`. Comprobar con ratón y teclado en `ready`, `playing`, `paused` y `over`, y a 375 px.
5. **Documentación.** En `CLAUDE.md`, la línea de skins pasa a decir que ASTEROIDS y CAÍDA las tienen, sin tocar lo que diga de ARKANOID y SNAKE más allá de quitar a CAÍDA de la lista de pendientes. `contrato-plataforma.md` y `esqueleto-spec.md` no cambian: ya son genéricos.
6. **Cierre.** `npm run lint` y `npm run build`. Recorrer los criterios en el navegador y guardar `.playwright-screenshots/12-caida-{clasico,retro,neon}-{juego,pausa,gameover}.png`.

## Criterios de aceptación

**Skins**

- [ ] CAÍDA se ve y se juega con `clasico`, `retro` y `neon`, con capturas de las tres en `.playwright-screenshots/`.
- [ ] `clasico` es idéntico al aspecto anterior: las capturas coinciden con las de `12-antes-*.png`.
- [ ] En `app/games/caida/engine.ts` no queda ningún hex, `rgb`, `rgba`, nombre de color, `lineWidth` numérico, `globalAlpha` numérico distinto de 1 ni tamaño de fuente literal.
- [ ] Quitar una skin de `CAIDA_SKINS` hace fallar `npx tsc --noEmit`.
- [ ] Las tres se distinguen de un vistazo: `clasico` con bloques rellenos con brillo y núcleo oscuro, `retro` con bloques macizos planos, brillo de píxel blanco y sin brillo, `neon` con bloques huecos luminosos y pozo violeta.
- [ ] En `neon`, el fantasma se distingue de la pieza por tamaño y grosor, sin brillo.
- [ ] `createCaidaRules`, `dropIntervalFor`, `LINE_SCORES`, `KICKS` y `PIECES` no cambian ni reciben la skin.
- [ ] Cada contraste de las tablas cumple su mínimo, salvo los fallos señalados de `clasico` (borde, recuadro y fantasma de T y Z).

**Persistencia y selector**

- [ ] Sin `av_skins`, CAÍDA usa `clasico` y el selector lo marca.
- [ ] Tras elegir `retro` y recargar, CAÍDA sigue en `retro`; `av_skins` incluye `"caida":"retro"` y la skin de ASTEROIDS no cambia.
- [ ] Cambiar de skin en pausa redibuja al momento y conserva puntuación, líneas, nivel, pieza actual, posición, pieza siguiente y tablero.
- [ ] Cambiar de skin tras el GAME OVER redibuja el último frame con el velo y el texto de la skin nueva.
- [ ] Cambiar de skin jugando la aplica en el frame siguiente, no pausa y no mueve, rota ni suelta ninguna pieza.
- [ ] Usar el selector con ratón o con teclado (Tab, flechas, Espacio) no empieza ni reanuda la partida, y la página no se desplaza.
- [ ] Con el foco en el selector, P pausa y reanuda; al reanudar, el foco queda en el canvas y las flechas mueven la pieza.

**Integración**

- [ ] En desarrollo, con Strict Mode, cambiar de skin no crea un segundo bucle ni reinicia la partida.
- [ ] ASTEROIDS, ARKANOID y SNAKE se siguen jugando igual que antes.
- [ ] La consola no muestra errores ni warnings de hidratación.
- [ ] `npm run lint` y `npm run build` terminan sin errores.

## Decisiones

- **Sí:** reutilizar el sistema de SPEC 10 sin tocarlo. **No:** cambios en `skins.ts`, `types.ts`, `skin-store.ts`, `SkinPicker` o `GamePlayer`; no hacen falta y otros specs de skins los leen en paralelo.
- **Sí:** la fuente pixel en las tres skins, con solo los tamaños como token. **No:** `FontSpec` con familia como en ASTEROIDS; CAÍDA siempre usó la fuente del Vault y la familia no diferencia skins aquí.
- **Sí:** `FALLBACK_FAMILY` propio en `app/games/caida/skins.ts`. **No:** importarlo de `asteroids/skins.ts` ni moverlo a `app/games/skins.ts`; acoplaría juegos o tocaría un archivo común.
- **Sí:** `retro` con paleta NES multicolor y brillo de píxel. **No:** fósforo monocromo; con 7 tipos de pieza harían falta 7 tramas o luminancias distinguibles, y el color plano ya es 8 bits.
- **Sí:** `neon` con bloques huecos y paleta propia. **No:** solo subir el brillo de `clasico`; `clasico` ya es de neón y no se distinguiría de un vistazo.
- **Sí:** fantasma de `neon` como cuadrado interior pequeño (inset 7). **No:** el mismo contorno que `clasico`; en `neon` los bloques también son contornos y se confundirían.
- **Sí:** fantasma de `retro` opaco con trazo 2. **No:** alfa; `retro` usa colores planos.
- **Sí:** velo de `neon` a 0,9. Con 0,85 el `GAME OVER` rojo neón quedaba en 4,20:1 sobre una pieza O.
- **Sí:** contar el borde del pozo, el recuadro SIGUIENTE y el fantasma como elementos de juego (3:1). **No:** tratarlos como decorativos; el borde marca el límite del tablero y el fantasma dónde cae la pieza.
- **Sí:** `setSkin` dibuja también antes de empezar, como dice el contrato. El canvas está oculto en `ready` y las reglas ya tienen estado desde `createCaidaRules`.
- **Sí:** muestras del registro con T, J y L. **No:** I, T y O; en `clasico` y `neon` saldrían casi iguales.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| `shadowBlur` de `neon` en trazos con un pozo lleno baja los fps | Un trazado por color, como `drawBlocks` hoy: 7 `stroke` como máximo. El fantasma y `mark` no brillan. |
| El borde de `retro` (línea 4) pisa 1 px de las celdas del borde | Se dibuja antes que los bloques, que lo tapan; las celdas usan inset 1. Comprobar en las capturas. |
| La sombra interior de `.crt-screen` (`inset 0 0 60px`) oscurece algo el borde superior del pozo | No se calcula en este spec, como en SPEC 10. Revisar en las capturas a 375 px. |
| Conflicto en `registry.ts` y `CLAUDE.md` con los specs de skins de ARKANOID y SNAKE | Cada uno toca solo su entrada y su parte de la línea. Al integrar, resolver a mano. |
| `clasico` mantiene contrastes bajos (borde 1,48, fantasma T 2,39, Z 2,93) | Señalado; no se cambia sin decisión del usuario. |
| La fuente pixel no ha cargado al primer dibujo | Igual que hoy: `document.fonts.load` redibuja al cargar. |

## Lo que **no** entra en este spec

- Skins de ARKANOID y SNAKE.
- Skins adicionales, editor de paletas o skins desbloqueables.
- Cambios en el selector, la persistencia o el overlay de pausa de la plataforma.
- Corregir los contrastes de `clasico`.
- Tests automatizados.

Cada uno, si llega, va en su propio spec.
