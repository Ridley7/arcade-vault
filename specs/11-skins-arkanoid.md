# SPEC 11 — Skins de ARKANOID

> **Estado:** Implementado
> **Depende de:** SPEC 08, SPEC 10
> **Fecha:** 2026-12-22
> **Objetivo:** Dar a ARKANOID sus skins `clasico`, `retro` y `neon` sobre el sistema de skins y el selector de SPEC 10, sin cambiar sus reglas.

## Por qué existe este spec

Todo juego real debe tener `clasico` (por defecto, el aspecto actual sin cambios), `retro` y `neon`, legibles en el tema oscuro y elegibles en `/juegos/arkanoid/jugar`.
SPEC 10 creó el sistema (`app/games/skins.ts`, `app/lib/skin-store.ts`, `SkinPicker`, prop `skin`) y lo aplicó solo a ASTEROIDS. ARKANOID recibe `skin` en `GameCanvasProps` pero no la lee (`ArkanoidCanvas.tsx:7` no la desestructura) y su entrada del registro no declara `skins`, así que no muestra selector.
No hay otro spec de skins de ARKANOID. Este spec reutiliza la infraestructura de SPEC 10 y solo añade lo propio de ARKANOID.

### Auditoría (a partir del código)

| Juego | `clasico` | `retro` | `neon` | Selector | Modo oscuro | Veredicto |
| --- | --- | --- | --- | --- | --- | --- |
| `arkanoid` | no | no | no | no (sin `skins` en el registro) | fondo `#000`, pasa (ver contrastes; `magenta`, `gray` y `red` al límite) | no cumple |

Colores y fuentes fijos, todos fuera de cualquier skin:

| Archivo:línea | Qué | Valor |
| --- | --- | --- |
| `engine.ts:349` | Bloques, pala, bola e iconos de vida (`drawImage` de la hoja) | `spritesheet-breakout.png` |
| `engine.ts:351–352` | Rectángulo de reserva si falla la hoja (`fillStyle`, `fillRect(x+1, y+1, w−2, h−2)`) | color recibido |
| `engine.ts:357` | Bola de reserva | `#c8c8d0` |
| `engine.ts:362–363` | HUD `SCORE` y `NIVEL` (`fillStyle`, `font`) | `#fff`, `bold 18px monospace` |
| `engine.ts:371` | HUD `SIN SONIDO` (`font`; color heredado de 362) | `14px monospace` |
| `engine.ts:374` | Iconos de vida (bolas con `drawBall`) | sprite o `#c8c8d0` |
| `engine.ts:378` | Velo del GAME OVER | `rgba(0,0,0,0.6)` |
| `engine.ts:382–383` | `GAME OVER` (`fillStyle`, `font`) | `#fff`, `bold 46px monospace` |
| `engine.ts:385–386` | `PUNTAJE: <n>` (`font`, `fillStyle`) | `18px monospace`, `rgba(255,255,255,0.65)` |
| `engine.ts:394` | Fondo | `#000` |
| `engine.ts:398–399` | `CARGANDO…` (`fillStyle`, `font`) | `#fff`, `bold 18px monospace` |
| `engine.ts:413` | Explosiones (`drawImage`, 4 fotogramas por color; solo con la hoja cargada) | `spritesheet-breakout.png` |
| `engine.ts:416` | Pala de reserva | `#e0e0e8` |
| `sprites.ts:30–38` | `BLOCK_FALLBACK_COLORS` (bloques de reserva) | `gray #6a6a80`, `red #c0283c`, `yellow #d8b848`, `cyan #48c898`, `magenta #6030f0`, `hotpink #f87820`, `green #48a0f0` |

No hay `strokeStyle`, `shadowColor`, `shadowBlur`, `hsl` ni rejilla. `ArkanoidCanvas.tsx` y `levels.ts` no tienen colores (los nombres de `BlockColor` son ids, no colores). `public/games/arkanoid/` solo tiene la hoja de sprites y dos sonidos.

Color visible de cada sprite, medido en la hoja: media de los píxeles opacos sin contar el contorno negro (luminancia < 0,01).

| Sprite | Color medio | Sprite | Color medio |
| --- | --- | --- | --- |
| Pala | `#d6bec4` | `cyan` (verde agua) | `#50bb9a` |
| Bola | `#b7b6c1` | `green` (azul) | `#509be8` |
| `gray` | `#5c5b6c` | `magenta` (violeta) | `#6533d8` |
| `red` | `#b32f45` | `yellow` | `#c7a94b` |
| `hotpink` (naranja) | `#e36e29` | | |

## Alcance

**Dentro:**

- `app/games/arkanoid/skins.ts` con `ArkanoidSkin` y `ARKANOID_SKINS: Record<SkinId, ArkanoidSkin>`.
- Motor de ARKANOID dibujando solo desde la skin, con `initialSkin` y `setSkin`.
- `ArkanoidCanvas` conectado a la prop `skin` con el patrón de `AsteroidsCanvas`.
- `skins` de `arkanoid` en `GAME_REGISTRY`, derivado de `ARKANOID_SKINS`: el selector aparece solo.
- En `CLAUDE.md`, quitar ARKANOID de la lista de juegos que ignoran `skin`.

**Fuera de alcance (para futuros specs):**

- Skins de CAÍDA y SNAKE (specs propios, en paralelo).
- Cambios en `app/games/skins.ts`, `skin-store.ts`, `SkinPicker.tsx`, `GamePlayer.tsx`, `types.ts` y `keyboard.ts`.
- Assets nuevos o una segunda hoja de sprites.
- Tests automatizados.

## Modelo de datos

### Heredado de SPEC 10, sin cambios

`SkinId`, `SKIN_IDS`, `SKIN_LABELS`, `DEFAULT_SKIN`, `SkinSwatch` (`app/games/skins.ts`), `GameCanvasProps.skin`, `GameDefinition.skins` y la persistencia `localStorage["av_skins"] = { [gameId]: SkinId }` con `useGameSkin` (`app/lib/skin-store.ts`). Ejemplo tras elegir: `{"arkanoid":"retro"}`, que convive con `asteroids` en el mismo mapa.

### `app/games/arkanoid/skins.ts` (nuevo)

Tipos locales al juego, con la misma forma que en `app/games/asteroids/skins.ts`: `Paint { color; glow }`, `FontSpec { px; bold; family }`, `PIXEL_FAMILY = "pixel"` y `FALLBACK_FAMILY = "monospace"`. No se importan de `asteroids/skins.ts`.

```ts
export interface ArkanoidSkin {
  background: string;
  veil: string;                // a pantalla completa, justo antes de GAME OVER
  text: Paint;                 // HUD (SCORE, NIVEL, SIN SONIDO) y CARGANDO…
  title: Paint;                // GAME OVER
  textDim: Paint;              // PUNTAJE: <n>
  font: Record<"hud" | "hint" | "loading" | "title" | "sub", FontSpec>;
  blocks: { style: "sprite" | "flat" | "tube"; colors: Record<BlockColor, string>;
            lineWidth: number; glow: number; innerAlpha: number; highlight: string | null; highlightH: number };
  paddle: { style: "sprite" | "flat" | "tube"; color: string; caps: string | null; capW: number;
            lineWidth: number; glow: number; radius: number };
  ball:   { style: "sprite" | "pixel" | "disc"; color: string; radius: number; glow: number }; // también iconos de vida
  explosion: { style: "sprite" | "flash" | "ring"; flash: string | null; lineWidth: number; grow: number };
}
export const ARKANOID_SKINS: Record<SkinId, ArkanoidSkin>; // si falta una skin, no compila
```

`BLOCK_FALLBACK_COLORS` sale de `sprites.ts` y pasa a ser `CLASICO.blocks.colors`, con los mismos valores. `sprites.ts` se queda con los recortes y `loadSpritesheet`.

### Estilos de dibujo

Geometría relativa a la caja lógica de cada elemento, que no cambia: bloque 64×24 en `(x, y)`, pala 81×14 en `(paddleX, 560)`, bola 16×16 en `(x, y)`.

| Estilo | Dibujo |
| --- | --- |
| `sprite` | Como hoy: `drawImage` del recorte con la hoja `ready`; si no, `fillRect(x+1, y+1, w−2, h−2)` con el color de reserva. |
| `blocks.flat` | `fillRect(x+1, y+1, 62, 22)` del color; después, banda `fillRect(x+1, y+1, 62, highlightH)` con `highlight`. |
| `blocks.tube` | Trazado `rect(x+3, y+3, 58, 18)`: `stroke` de `lineWidth` con brillo; después, sin brillo, `fill` del mismo trazado con `globalAlpha = innerAlpha`. |
| `paddle.flat` | `fillRect(x, y, 81, 14)` de `color`; encima, `fillRect` de `capW` px en cada extremo con `caps`. |
| `paddle.tube` | `roundRect(x+1.5, y+1.5, 78, 11, radius)` con `stroke` de `lineWidth` y brillo. |
| `ball.pixel` | Círculo de píxeles en un solo trazado: `rect(x+4, y, 8, 16)`, `rect(x, y+4, 16, 8)`, `rect(x+2, y+2, 12, 12)`, un `fill`. |
| `ball.disc` | `arc(x+8, y+8, radius)` con `fill` y brillo. |
| `explosion.sprite` | Como hoy: 4 fotogramas de la hoja, solo con la hoja `ready`. |
| `explosion.flash` | `t = elapsed / 150`. Si `t < 0,5`: `fillRect(x+1, y+1, 62, 22)` con `flash`. Si no: `strokeRect(x+2, y+2, 60, 20)` de `lineWidth` con el color del bloque. |
| `explosion.ring` | `g = grow × t`. `strokeRect(x+3−g, y+3−g, 58+2g, 18+2g)` de `lineWidth`, color del bloque, `globalAlpha = 1 − t`, sin brillo. |

### Tokens

Convenciones: `brillo r` = `shadowColor` igual al color del elemento y `shadowBlur` r; `—` = `shadowBlur` 0. `PIXEL` = familia resuelta de `--pixel` con `getComputedStyle(canvas)`, como en ASTEROIDS; si sale vacía, `monospace`.

| Token | Usa (engine.ts) | `clasico` | `retro` | `neon` |
| --- | --- | --- | --- | --- |
| `background` | 394 | `#000` | `#08081a` | `#05030c` |
| Luminancia del fondo | | 0,0000 | 0,0030 | 0,0012 |
| `grid` | — | no hay | no hay | no hay |
| `veil` | 378 | `rgba(0,0,0,0.6)` | `rgba(8,8,26,0.8)` | `rgba(5,3,12,0.85)` |
| `text` (HUD, `SIN SONIDO`, `CARGANDO…`) | 362, 398 | `#fff`, — | `#fcfcfc`, — | `#00f0ff`, brillo 8 |
| `title` (`GAME OVER`) | 382 | `#fff`, — | `#f8b800`, — | `#ff2bd6`, brillo 20 |
| `textDim` (`PUNTAJE`) | 386 | `rgba(255,255,255,0.65)`, — | `#a4a4c8`, — | `#b8a8ff`, — |
| `font.hud` | 363 | `bold 18px monospace` | `14px PIXEL` | `bold 18px monospace` |
| `font.hint` (`SIN SONIDO`) | 371 | `14px monospace` | `10px PIXEL` | `14px monospace` |
| `font.loading` | 399 | `bold 18px monospace` | `14px PIXEL` | `bold 18px monospace` |
| `font.title` | 383 | `bold 46px monospace` | `32px PIXEL` | `bold 46px monospace` |
| `font.sub` | 385 | `18px monospace` | `12px PIXEL` | `18px monospace` |
| `blocks.style` | 407 | `sprite` | `flat` | `tube` |
| `blocks.colors.gray` | 407 | `#6a6a80` (reserva) | `#bcbcbc` | `#d0d0ff` |
| `blocks.colors.red` | 407 | `#c0283c` | `#e40058` | `#ff2d55` |
| `blocks.colors.yellow` | 407 | `#d8b848` | `#f8b800` | `#ffe600` |
| `blocks.colors.cyan` (verde agua) | 407 | `#48c898` | `#58d854` | `#00ffc3` |
| `blocks.colors.magenta` (violeta) | 407 | `#6030f0` | `#9878f8` | `#b44dff` |
| `blocks.colors.hotpink` (naranja) | 407 | `#f87820` | `#f87858` | `#ff8a00` |
| `blocks.colors.green` (azul) | 407 | `#48a0f0` | `#3cbcfc` | `#2fa8ff` |
| `blocks.lineWidth` / `glow` | — | 0 / 0 | 0 / 0 | 2 / brillo 10 |
| `blocks.innerAlpha` | — | 0 | 0 | 0.18 |
| `blocks.highlight` / `highlightH` | — | `null` / 0 | `rgba(255,255,255,0.25)` / 4 | `null` / 0 |
| `paddle.style` | 416 | `sprite` | `flat` | `tube` |
| `paddle.color` | 416 | `#e0e0e8` (reserva) | `#bcbcbc` | `#00f0ff` |
| `paddle.caps` / `capW` | — | `null` / 0 | `#e40058` / 12 | `null` / 0 |
| `paddle.lineWidth` / `glow` / `radius` | — | 0 / 0 / 0 | 0 / 0 / 0 | 3 / brillo 14 / 5.5 |
| `ball.style` (bola e iconos de vida) | 357, 374 | `sprite` | `pixel` | `disc` |
| `ball.color` | 357 | `#c8c8d0` (reserva) | `#fcfcfc` | `#ffffff` |
| `ball.radius` / `glow` | — | 0 / 0 | 0 / 0 | 7 / brillo 12 |
| `explosion.style` | 410–414 | `sprite` | `flash` | `ring` |
| `explosion.flash` | — | `null` | `#fcfcfc` | `null` |
| `explosion.lineWidth` / `grow` | — | 0 / 0 | 2 / 0 | 2 / 8 |

En `clasico` no hay brillo, el velo y los textos son los actuales y bloques, pala, bola, vidas y explosiones siguen saliendo de la hoja: el resultado es idéntico al de hoy, también con la hoja fallida.
Posiciones, `textAlign`, `textBaseline`, orden de dibujo, duración de la explosión (150 ms) y la bola oculta tras el GAME OVER no cambian en ninguna skin.

#### Muestras del selector (registro)

`arkanoid.skins = swatches(ARKANOID_SKINS, (s) => ({ bg: s.background, colors: [s.blocks.colors.red, s.blocks.colors.yellow, s.paddle.color] }))`.
Resultado: `clasico` `#c0283c`, `#d8b848`, `#e0e0e8`; `retro` `#e40058`, `#f8b800`, `#bcbcbc`; `neon` `#ff2d55`, `#ffe600`, `#00f0ff`. No se escriben hex en el registro.

#### Contrastes calculados

WCAG 2 sobre el fondo de la skin. «Esquina» = color oscurecido por la viñeta de `.crt-screen::before` en la esquina del canvas (alfa 0,153 de negro), el peor caso para pala, bola y HUD.
Los bloques y sus explosiones (`x 80–720`, `y 80–224`) quedan fuera de la viñeta: su distancia elíptica máxima es 0,53 y la viñeta empieza en 0,60. Para ellos solo cuenta el centro.
En `clasico` se usa el color medio medido del sprite y, aparte, el de reserva.

| Elemento | `clasico` sprite | `clasico` reserva | `retro` | `neon` | Mínimo |
| --- | --- | --- | --- | --- | --- |
| `text` (centro / esquina) | 21,00 / 14,73 | — | 19,31 / 13,56 | 14,55 / 10,30 | 4,5 |
| `title` | 21,00 | — | 11,18 | 6,41 | 4,5 |
| `textDim` (compuesto en `clasico`: `#a6a6a6`) | 8,60 | — | 8,23 | 9,84 | 4,5 |
| Pala (centro / esquina) | 12,02 / 8,61 | 16,00 / 11,33 | 10,43 / 7,51 | 14,55 / 10,30 | 3 |
| Extremos de la pala `retro` | — | — | 4,19 / 3,18 | — | 3 |
| Bola e iconos de vida | 10,47 / 7,56 | 12,63 / 9,03 | 19,31 / 13,56 | 20,49 / 14,38 | 3 |
| Bloque `gray` | 3,17 | 3,99 | 10,43 | 13,81 | 3 |
| Bloque `red` | 3,41 | 3,61 | 4,19 | 5,62 | 3 |
| Bloque `yellow` | 9,21 | 10,87 | 11,18 | 16,17 | 3 |
| Bloque `cyan` | 8,92 | 9,99 | 10,72 | 15,70 | 3 |
| Bloque `magenta` | 3,02 | 3,18 | 6,02 | 5,31 | 3 |
| Bloque `hotpink` | 6,53 | 7,70 | 7,38 | 8,67 | 3 |
| Bloque `green` | 7,19 | 7,56 | 9,24 | 7,97 | 3 |

Textos del overlay final sobre el velo: `GAME OVER` (baseline `y = 282`) y `PUNTAJE` (`y = 322`) nunca caen sobre un elemento, porque los bloques acaban en `y = 224`, la pala está en `y = 560` y la bola no se dibuja tras el GAME OVER. El peor caso es el velo sobre el fondo, que da los mismos valores de la tabla (`clasico` 21,00 y 8,60; `retro` 11,18 y 8,23; `neon` 6,41 y 9,84).

- El brillo no se ha contado como contraste.
- Exentos por decorativos: el relleno interior de `neon` (`innerAlpha` 0,18, entre 1,17 y 1,46:1; el trazo ya cumple), la banda clara de `retro` (siempre más clara que su bloque) y las explosiones.
- **`clasico` cumple, pero al límite:** los sprites `magenta` (3,02), `gray` (3,17) y `red` (3,41) apenas pasan 3:1, y la trama oscura del sprite `gray` (`#323142`, 1,65) se funde con el fondo. No se cambia: lo decide el usuario.
- Para jugar, los elementos se distinguen por forma y tamaño en las tres skins: bloques de 64×24, pala de 81×14 abajo, bola de 16 (redonda en `clasico` y `neon`, círculo de píxeles en `retro`). El color de un bloque no afecta a las reglas: todos valen 10 puntos y caen de un golpe.

## Comportamiento

### Skins de ARKANOID

- **`clasico`:** la hoja de Petraheim de hoy, sin ningún cambio, incluido el comportamiento si la hoja falla.
- **`retro`:** la recreativa de 1986 vista en una consola de 8 bits. Paleta corta de tonos NES, bloques macizos planos con una banda clara de 4 px arriba como único relieve, pala gris maciza con extremos rojos (el Vaus), bola en círculo de píxeles y textos en la fuente pixel del Vault. Explosión en dos tiempos: destello blanco y marco del color del bloque. Sin brillo ni sprites.
- **`neon`:** tubos de luz sobre casi negro. Cada bloque es un marco de trazo 2 con brillo y un relleno tenue del mismo color, separado 6 px del vecino; pala en tubo cian redondeado, bola blanca con halo y `GAME OVER` magenta. La explosión es un marco que se expande 8 px y se apaga. Se distingue de `retro` por el trazo, el relleno hueco y el brillo, y de `clasico` por no usar la hoja.
- Las tres conservan cajas de colisión, tamaños lógicos, velocidades, rebotes, puntos, patrones de nivel y sonidos. Las reglas (`createGame`) no leen la skin: el ranking es común.
- Sin assets nuevos: `retro` y `neon` se dibujan por código. Solo `clasico` usa la hoja.

### Motor (`app/games/arkanoid/engine.ts`)

- `createArkanoidEngine(canvas, callbacks, initialSkin: SkinId)`. `ArkanoidEngine` añade `setSkin(skin: SkinId): void`.
- `let skin = ARKANOID_SKINS[initialSkin]` vive en la instancia (closure), nunca en una variable de módulo. `pixelFamily` se resuelve una vez al crear el motor.
- `draw`, `drawSprite`, `drawBall`, `drawHUD` y `drawGameOver` leen la skin activa. El motor ya no contiene literales de color, `lineWidth` ni `font`.
- La carga de la hoja y la espera `CARGANDO…` siguen igual en las tres skins: la bola no se lanza ni la pala se mueve hasta que la hoja carga o falla. `CARGANDO…` usa `text` y `font.loading`.
- `setSkin` cambia la skin y, si el bucle está parado (`rafId === null`: pausa, antes de empezar o tras terminar), llama a `draw()` en el acto. Con el bucle activo, el siguiente frame usa la skin nueva. No toca la partida, las teclas, el sonido ni el bucle.
- Rendimiento, como `drawBlocks` de `app/games/caida/engine.ts`: los bloques vivos se agrupan por color y cada grupo es un solo trazado (un `beginPath`, un subtrazado por bloque, un `stroke` o `fill`). En `neon` son como mucho 7 trazados con brillo por frame. Los iconos de vida van en un trazado. Las explosiones nunca brillan.
- Cada grupo fija `shadowColor` y `shadowBlur` de forma explícita y deja `shadowBlur` a 0 al terminar. `globalAlpha` vuelve a 1 tras el relleno interior de `neon` y cada explosión `ring`.
- El velo se pinta con `fillRect(0, 0, W, H)` justo antes de los textos del GAME OVER, como hoy.

### Canvas (`ArkanoidCanvas.tsx`)

- Desestructura `skin`. El `useLayoutEffect([])` lee la skin actual con un `useEffectEvent` y la pasa como `initialSkin`; `skin` no entra en sus dependencias.
- Un `useEffect([skin])` llama a `engineRef.current?.setSkin(skin)`. Cambiar de skin nunca recrea el motor.

### Selector

Heredado de SPEC 10 sin cambios: aparece en cuanto `arkanoid` declara `skins`, fuera del CRT, con radios nativos en un `<fieldset>` `SKIN`, activo en todas las fases.
Lo propio de ARKANOID, ya cubierto por el código actual:

- Con el foco en un radio, el `onKeyDown` del motor descarta la pulsación por `isForeignKey`: Espacio no lanza la bola y M no silencia.
- El clic en el selector no llega al canvas: no lanza la bola ni mueve la pala.
- Jugando, tras cambiar de skin `GamePlayer` quita el foco y las flechas vuelven a mover la pala. P pausa y reanuda también con el foco en el selector; al reanudar, `ArkanoidCanvas` enfoca el canvas.

## Estructura de archivos

```
app/
  games/
    arkanoid/
      skins.ts                    (nuevo: ArkanoidSkin y ARKANOID_SKINS)
      sprites.ts                  (modifica: sale BLOCK_FALLBACK_COLORS)
      engine.ts                   (modifica: dibujo desde la skin, initialSkin y setSkin)
      ArkanoidCanvas.tsx          (modifica: prop skin y setSkin)
    registry.ts                   (modifica: solo la entrada arkanoid, campo skins)
CLAUDE.md                         (modifica: solo la frase de juegos que ignoran skin)
```

Las capturas van a `.playwright-screenshots/`, que no se versiona.

## Plan de implementación

1. **Capturas previas.** Antes de tocar código, en `/juegos/arkanoid/jugar` a 1280 px: partida en el nivel 1 con una explosión en curso, nivel 2 (pirámide, con bloques `gray`), pausa, GAME OVER y, con la hoja bloqueada en las DevTools, una partida con los rectángulos de reserva. Guardarlas como `.playwright-screenshots/11-antes-*.png`.
2. **Extraer `clasico`.** Crear `app/games/arkanoid/skins.ts` con los tipos y solo `CLASICO`, carácter a carácter según la tabla. Mover `BLOCK_FALLBACK_COLORS` a `CLASICO.blocks.colors` y quitarlo de `sprites.ts`. El motor dibuja desde `CLASICO` con los estilos `sprite`, agrupando por color. Comprobar que en `engine.ts` y `sprites.ts` no queda ningún hex, `rgba`, `lineWidth` ni `font` literal y que las capturas coinciden con las del paso 1. `npx tsc --noEmit` pasa.
3. **`retro`, `neon` y `setSkin`.** Añadir `RETRO` y `NEON` y exportar `ARKANOID_SKINS: Record<SkinId, ArkanoidSkin>`. Implementar los estilos `flat`, `tube`, `pixel`, `disc`, `flash` y `ring`, la familia `PIXEL`, `initialSkin` y `setSkin`. Conectar `ArkanoidCanvas` con `useEffectEvent` y `useEffect([skin])`. Comprobar con `localStorage.setItem("av_skins", '{"arkanoid":"retro"}')` y recarga, y lo mismo con `neon`. `npx tsc --noEmit` pasa.
4. **Registro y selector.** Añadir `skins` a la entrada `arkanoid` de `GAME_REGISTRY` con `swatches(ARKANOID_SKINS, …)`. El selector aparece en `/juegos/arkanoid/jugar`. Comprobar con ratón y teclado en `ready`, `playing` y `paused`, y a 375 px. Los ajustes finos de brillo, banda y radios se revisan con `/frontend-design` sin salir de los valores de la tabla.
5. **Documentación.** En `CLAUDE.md`, la frase «Hoy solo ASTEROIDS las tiene; CAÍDA, ARKANOID y SNAKE reciben `skin` y la ignoran hasta su spec» deja de nombrar a ARKANOID entre los que la ignoran y lo añade a los que la tienen. `contrato-plataforma.md` y `esqueleto-spec.md` no cambian: no nombran a ARKANOID.
6. **Cierre.** `npm run lint` y `npm run build`. Recorrer los criterios en el navegador y guardar `.playwright-screenshots/11-arkanoid-{clasico,retro,neon}-{juego,pausa,gameover}.png`.

## Criterios de aceptación

**Skins**

- [ ] ARKANOID se ve y se juega con `clasico`, `retro` y `neon`, con capturas de las tres en `.playwright-screenshots/`.
- [ ] `clasico` es idéntico al aspecto anterior, con la hoja y sin ella: las capturas coinciden con las de `11-antes-*.png`.
- [ ] En `app/games/arkanoid/engine.ts` y `sprites.ts` no queda ningún hex, `rgb`, `rgba`, nombre de color, `lineWidth` numérico ni `font` literal fuera de la skin.
- [ ] Quitar una skin de `ARKANOID_SKINS` hace fallar `npx tsc --noEmit`.
- [ ] Las tres se distinguen de un vistazo: `clasico` con los sprites, `retro` con bloques macizos y sin brillo, `neon` con marcos huecos y brillo.
- [ ] `retro` y `neon` no llaman a `drawImage`.
- [ ] La skin solo llega a funciones de dibujo: `createGame`, rebotes, colisiones, `speedFor`, `patternFor` y `BLOCK_POINTS` no la reciben ni cambian.
- [ ] Cada contraste de las tablas cumple su mínimo.

**Persistencia**

- [ ] Sin `av_skins`, ARKANOID usa `clasico` y el selector lo marca.
- [ ] Tras elegir `neon` y recargar, ARKANOID sigue en `neon`, y `av_skins` contiene `"arkanoid":"neon"` sin perder la entrada de `asteroids` si la había.
- [ ] Elegir skin en ARKANOID no cambia la de ASTEROIDS, y al revés.
- [ ] Con `av_skins` a `"basura"` o a `{"arkanoid":"xyz"}`, ARKANOID usa `clasico` sin errores en consola.

**Partida**

- [ ] Cambiar de skin en pausa redibuja el canvas al momento y conserva puntuación, vidas, nivel, bloques, posición de la pala y de la bola.
- [ ] Cambiar de skin jugando aplica la skin en el frame siguiente, no pausa, y las flechas vuelven a mover la pala.
- [ ] Usar el selector con ratón o teclado (Tab, flechas, Espacio) no empieza ni reanuda la partida, no lanza la bola, no silencia y no desplaza la página.
- [ ] Con la red limitada, las tres skins muestran `CARGANDO…` legible hasta que carga la hoja.
- [ ] En `retro` y `neon` las explosiones duran 150 ms y siguen animándose tras el GAME OVER hasta acabar, como en `clasico`.

**Integración**

- [ ] En desarrollo, con Strict Mode, cambiar de skin no crea un segundo bucle ni reinicia la partida.
- [ ] Con `neon`, el nivel 1 completo (60 bloques) se juega sin caída apreciable de fps.
- [ ] ASTEROIDS, CAÍDA y SNAKE se siguen jugando igual que antes.
- [ ] `CLAUDE.md` ya no dice que ARKANOID ignora `skin`.
- [ ] La consola no muestra errores ni warnings de hidratación.
- [ ] `npm run lint` y `npm run build` terminan sin errores.

## Decisiones

- **Sí:** reutilizar sin cambios el sistema de SPEC 10 (tipos, `av_skins`, `SkinPicker`, `GamePlayer`). **No:** tocar ficheros compartidos salvo la entrada `arkanoid` del registro y una frase de `CLAUDE.md`; hay specs de CAÍDA y SNAKE en paralelo.
- **Sí:** selector activo en todas las fases, como quedó SPEC 10 tras su enmienda. **No:** limitarlo a `ready` y `paused` solo para ARKANOID; el selector es común y `setSkin` ya admite cambios en caliente.
- **Sí:** tipos `Paint`, `FontSpec` y `PIXEL_FAMILY` locales en `arkanoid/skins.ts`. **No:** importarlos de `asteroids/skins.ts`, que acopla dos juegos. **No:** moverlos a `app/games/skins.ts`; chocaría con los specs en paralelo. Unificarlos puede ir en un spec posterior.
- **Sí:** `clasico` conserva la hoja y su reserva actual. **No:** redibujarla por código; dejaría de ser idéntico.
- **Sí:** `retro` y `neon` dibujados por código. **No:** conservar los sprites; su biselado y su contorno negro no son planos de 8 bits ni tubos de luz, y la hoja no tiene explosión gris.
- **Sí:** mantener la espera `CARGANDO…` en las tres skins. **No:** saltarla en `retro` y `neon`; cambiar de skin durante la carga cambiaría cuándo empieza la partida, y es más código para unos milisegundos.
- **Sí:** `retro` con tonos de la paleta NES. **No:** fósforo monocromo; los 7 colores de bloque se reducirían a luminancias parecidas y la pala con extremos rojos perdería su identidad.
- **Sí:** banda clara arriba en `retro`. **No:** banda oscura abajo; sobre el bloque rojo caía a 2,41:1 en el borde.
- **Sí:** bola `retro` en círculo de píxeles de 16. **No:** cuadrado de 16; se confunde con un trozo de bloque. **No:** bola más pequeña; dejaría de coincidir con la caja de colisión.
- **Sí:** marcos `neon` con trazo de 2 metido 3 px. **No:** marco a sangre; los bloques contiguos se fundirían en una sola franja luminosa.
- **Sí:** explosiones sin brillo y con `globalAlpha`. **No:** brillo en explosiones; son decorativas, como las partículas de ASTEROIDS.
- **Sí:** velo en las tres skins, con el de `clasico` sin cambios. Aunque ningún elemento cae bajo los textos finales, oscurece el campo como hoy.
- **Sí:** muestras `[red, yellow, paddle]` derivadas de la paleta. **No:** copiar hex en el registro.
- **Sí:** medir el color de los sprites en la hoja sin el contorno negro. **No:** usar `BLOCK_FALLBACK_COLORS` como aproximación; los del sprite son más oscuros.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| `shadowBlur` de `neon` baja los fps con 60 bloques | Un trazado por color (≤ 7 con brillo), explosiones sin brillo. Comprobar en el nivel 1 completo. |
| La fuente pixel no ha cargado en el primer dibujo de `retro` | Ese frame cae en `monospace`; el siguiente o `setSkin` ya la usa. Aceptado, como en ASTEROIDS. |
| Los sprites `magenta`, `gray` y `red` de `clasico` están al límite de 3:1 | Señalado; no se cambia `clasico` sin decisión del usuario. |
| Conflicto en `registry.ts` y `CLAUDE.md` con los specs de CAÍDA y SNAKE | Cada spec toca solo su entrada del registro y su nombre en la frase de `CLAUDE.md`. Integrarlos en ramas separadas y resolver esa frase al fusionar. |
| El overlay de pausa de la plataforma (`bg-black/60`) sobre bloques claros | Fuera de este spec, como en SPEC 10: es de `GamePlayer` y común a todos los juegos. |

## Lo que **no** entra en este spec

- Skins de CAÍDA y SNAKE.
- Skins adicionales, editor de paletas o skins desbloqueables.
- Cambios en el sistema común de skins, en el selector o en el overlay de pausa.
- Retocar los sprites de `clasico` que están al límite de contraste.
- Sonidos distintos por skin.
- Tests automatizados.

Cada uno, si llega, va en su propio spec.
