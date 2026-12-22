# SPEC 13 — Skins de SNAKE

> **Estado:** Implementado
> **Depende de:** SPEC 09, SPEC 10
> **Fecha:** 2026-12-22
> **Objetivo:** Dar a SNAKE sus skins `clasico`, `retro` y `neon` sobre el sistema de skins de SPEC 10, sin cambiar reglas ni ranking.

## Por qué existe este spec

Todo juego real debe tener las skins `clasico` (por defecto, el aspecto actual sin cambios), `retro` y `neon`, legibles en el tema oscuro y elegibles en `/juegos/snake/jugar`.
SPEC 10 creó el sistema (tipos en `app/games/skins.ts`, `av_skins` con `useGameSkin`, `SkinPicker` en `GamePlayer`) y lo aplicó solo a ASTEROIDS. SNAKE ya recibe la prop `skin`, pero la ignora y no declara `skins` en el registro, así que no muestra selector.
Este spec reutiliza ese sistema tal cual y solo cubre SNAKE. ARKANOID y CAÍDA van en sus propios specs.

### Auditoría (a partir del código)

| Juego | `clasico` | `retro` | `neon` | Selector | Modo oscuro | Veredicto |
| --- | --- | --- | --- | --- | --- | --- |
| `snake` | no | no | no | no (sin `skins` en el registro) | fondo `#0a0a0f`, L = 0,0032; fallan borde y texto final sobre la cabeza (ver contrastes) | no cumple |

Colores, grosores y fuentes fijos en `app/games/snake/engine.ts`, todos fuera de cualquier skin:

| Línea | Qué | Valor |
| --- | --- | --- |
| 34 | `BG`: fondo (313) y ojos de la cabeza (256) | `#0a0a0f` |
| 35 | `LINE`: rejilla y borde del tablero (181) | `rgba(0, 245, 255, 0.18)` |
| 36 | `INK`: valores del HUD (275), `CARGANDO…` (317) y textos finales (297) | `#e6e9ff` |
| 37 | `INK_DIM`: etiquetas del HUD (273) | `#8a8fb5` |
| 38 | `GREEN`: cuerpo (232, 234), cabeza (247) y brillo de `¡COMPLETADO!` (332) | `#00ff88` |
| 39 | `MAGENTA`: fruta sin imagen (214), cabeza tras chocar (247) y brillo de `GAME OVER` (333) | `#ff006e` |
| 47 | `BODY_W`: grosor del cuerpo (233) | 20 |
| 48 | `HEAD_SIZE`: lado de la cabeza (251) | 26 |
| 50 | `GLOW`: `shadowBlur` de cuerpo (235) y cabeza (249) | 14 |
| 53 | `HUD_SIZE`: fuente del HUD (280), de `CARGANDO…` (318) y del precargado de fuente (337) | 14 |
| 176–177 | Fuente: `` `${size}px ${pixelFamily}` `` con `--pixel` o `monospace` | — |
| 182–183 | Rejilla: `lineWidth` y `globalAlpha` | 1, 0.45 |
| 197–198 | Borde del tablero: `lineWidth`, alfa 1 | 2 |
| 210–211 | Fruta: `drawImage` de `fruits.png`, `imageSmoothingQuality` | `"high"` |
| 216 | Fruta sin imagen: círculo de radio `FRUIT_SIZE / 2 - 3` | 11 |
| 224–225 | Cuerpo: `lineJoin`, `lineCap` | `"round"`, `"round"` |
| 238–239 | Núcleo del cuerpo: `strokeStyle`, `lineWidth` (`BODY_W - 12`) | `rgba(10, 10, 15, 0.4)`, 8 |
| 251 | Cabeza: radio de `roundRect` | 8 |
| 289 | Velo de fin de partida | `rgba(10, 10, 15, 0.7)` |
| 298–299 | Título final: `shadowColor` (verde o magenta) y `shadowBlur` | 18 |
| 300, 303 | Título y `PUNTAJE`: fuente | 32 px y 14 px, familia pixel |

`SnakeCanvas.tsx`, `rules.ts` y `sprites.ts` no tienen colores. `public/games/snake/fruits.png` contiene las 22 frutas de pixel art que recorta `FRUIT_SPRITES`.
Los ojos (cuadrados de 5 px, `EYE_FORWARD`, `EYE_SIDE`), `CELL`, `BOARD_*`, `FRUIT_SIZE` y `HUD_Y` son geometría: no cambian en ninguna skin y siguen en el motor.

## Alcance

**Dentro:**

- Paletas `clasico`, `retro` y `neon` de SNAKE en `app/games/snake/skins.ts`.
- Motor de SNAKE dibujando solo desde la skin, con `initialSkin` y `setSkin`.
- `SnakeCanvas` pasando la skin al motor, como `AsteroidsCanvas`.
- Entrada `snake` del registro con sus `skins`, para que aparezca el selector.
- En `CLAUDE.md`, la línea de skins pasa a incluir SNAKE entre los juegos que ya las tienen.

**Fuera de alcance (para futuros specs):**

- Skins de ARKANOID y CAÍDA.
- Cambios en `app/games/skins.ts`, `app/lib/skin-store.ts`, `SkinPicker.tsx` y `GamePlayer.tsx`.
- Corregir los fallos de contraste de `clasico`.
- Tests automatizados.

## Modelo de datos

### Sin cambios

`SkinId`, `SKIN_IDS`, `SKIN_LABELS`, `DEFAULT_SKIN` y `SkinSwatch` (`app/games/skins.ts`), la prop `skin` de `GameCanvasProps` y la clave `av_skins` (`{ [gameId]: SkinId }`, p. ej. `{"snake":"retro"}`) son los de SPEC 10.

### `app/games/snake/skins.ts` (nuevo)

`SnakeSkin` describe todo lo que dibuja el motor. `SNAKE_SKINS: Record<SkinId, SnakeSkin>`: si falta una skin, no compila. Tipos propios del archivo, sin importar los de ASTEROIDS:

- `Paint { color; glow }`: `glow` = `shadowBlur`, con `shadowColor` igual a `color`; 0 = sin brillo.
- `FontSpec { px; family }`, con `PIXEL_FAMILY` = la familia de `--pixel` que resuelve el motor y `FALLBACK_FAMILY = "monospace"`.
- `SnakeSkin`: `background`, `grid` (`{ color, alpha, lineWidth } | null`), `border` (`Paint & { lineWidth }`), `body` (`Paint & { width, cap, join, core: { color, width } | null }`), `head` (`Paint & { crashed, size, radius, eye }`), `fruit` (`Paint & { sprites, shape: "circle" | "diamond" | "ring", radius, lineWidth }`), `hud` (`{ label, value: Paint }`), `veil`, `result` (`{ title, glowOver, glowCompleted, blur, sub, outline: { color, width } | null }`) y `font` (`hud`, `title`, `sub`).

Convenciones de la tabla:

- `trazo w` = `strokeStyle` con `lineWidth` w; `relleno` = `fill`. `brillo r` = `shadowBlur` r con `shadowColor` del mismo color; `—` = 0.
- `PIXEL` = familia resuelta de `--pixel` (`getComputedStyle(canvas)`), o `monospace` si sale vacía, como hoy.
- Contraste WCAG 2 sobre el fondo de la skin, calculado con `node -e`. «Borde» = color oscurecido por la viñeta de `.crt-screen::before` (elipse 120 % × 90 %, desde el 60 %): alfa 0,026 de negro en los extremos del HUD (x = 40/760, y = 36) y 0,041 en la esquina inferior del tablero (760, 570), el peor punto jugable.

| Token | Usa (engine.ts) | `clasico` | `retro` | `neon` |
| --- | --- | --- | --- | --- |
| `background` | 313 | `#0a0a0f` | `#0c0802` | `#05030c` |
| Luminancia del fondo | | 0,0032 | 0,0026 | 0,0012 |
| `grid` (rejilla interior) | 181–183 | `rgba(0, 245, 255, 0.18)`, trazo 1, `globalAlpha` 0.45 | `#2a1d08`, trazo 1, alfa 1 | no hay (`null`) |
| `border` (muro del tablero) | 197–198 | `rgba(0, 245, 255, 0.18)`, trazo 2, — | `#b07a1e`, trazo 2, — | `#9a6bff`, trazo 2, brillo 12 |
| `body` | 224–236 | `#00ff88`, trazo 20, `round`/`round`, brillo 14 | `#ffb000`, trazo 20, `lineCap` `square`, `lineJoin` `miter`, — | `#00f0ff`, trazo 20, `round`/`round`, brillo 20 |
| `body.core` (segundo trazo, sin brillo) | 238–239 | `rgba(10, 10, 15, 0.4)`, trazo 8 | no hay (`null`) | `#05030c`, trazo 12 (tubo hueco: dos raíles de 4 px) |
| `head` | 247–251 | `#00ff88`, relleno 26 × 26, radio 8, brillo 14 | `#ffd36b`, relleno 26 × 26, radio 0, — | `#ff2bd6`, relleno 26 × 26, radio 4, brillo 18 |
| `head.crashed` | 247 | `#ff006e`, brillo 14 | `#ff6a1a`, — | `#ff5c33`, brillo 18 |
| `head.eye` (2 cuadrados de 5 px) | 256 | `#0a0a0f` | `#0c0802` | `#05030c` |
| `fruit.sprites` | 205–212 | sí (`fruits.png`) | no | no |
| `fruit` (forma por código; en `clasico`, solo si la imagen falla) | 214–217 | círculo `#ff006e`, radio 11, relleno, — | rombo `#ffe9b0`, semidiagonal 12, relleno, — | anillo `#fff04a`, radio 9, trazo 3, brillo 16 |
| `hud.label` | 273 | `#8a8fb5` | `#c08a2e` | `#b8a8ff` |
| `hud.value` (y `CARGANDO…`) | 275, 317 | `#e6e9ff`, — | `#ffcc66`, — | `#00f0ff`, brillo 6 (solo HUD; `CARGANDO…` sin brillo) |
| `veil` | 289 | `rgba(10, 10, 15, 0.7)` | `rgba(12, 8, 2, 0.8)` | `rgba(5, 3, 12, 0.8)` |
| `result.title` | 297 | `#e6e9ff` | `#ffcc66` | `#ffe6fb` |
| `result.glowOver` / `glowCompleted` | 298, 332–333 | `#ff006e` / `#00ff88` | `#ffcc66` / `#ffcc66` | `#ff2bd6` / `#00f0ff` |
| `result.blur` (solo el título) | 299 | 18 | 0 | 24 |
| `result.sub` (`PUNTAJE`) | 297, 302–304 | `#e6e9ff`, — | `#ffcc66`, — | `#b8a8ff`, — |
| `result.outline` (`strokeText` antes del relleno, `lineJoin` `round`) | nuevo | no hay (`null`) | `#0c0802`, trazo 6 | `#05030c`, trazo 6 |
| `font.hud` | 53, 280, 318, 337 | `14px PIXEL` | `14px PIXEL` | `14px PIXEL` |
| `font.title` | 300 | `32px PIXEL` | `32px PIXEL` | `32px PIXEL` |
| `font.sub` | 303 | `14px PIXEL` | `14px PIXEL` | `14px PIXEL` |

- En `clasico`, cada valor es el actual carácter a carácter, y el resultado es idéntico al de hoy.
- Orden de dibujo igual en las tres: fondo, tablero, fruta, cuerpo, HUD, velo (si la partida acabó), cabeza sobre el velo y texto final.
- Posiciones, `textAlign`, `textBaseline`, ojos y el aviso `CARGANDO…` no cambian. La espera a la imagen sigue igual en las tres skins, aunque `retro` y `neon` no la dibujen: es lógica del motor, no dibujo.
- Si `fruit.sprites` es `false`, el índice `fruitSprite` se ignora al dibujar; las reglas lo siguen sorteando igual.

### Contrastes calculados

| Elemento | `clasico` centro / borde | `retro` centro / borde | `neon` centro / borde | Mínimo |
| --- | --- | --- | --- | --- |
| `hud.value` | 16,43 / 15,53 | 13,39 / 12,69 | 14,55 / 13,78 | 4,5 |
| `hud.label` | 6,28 / 5,96 | 6,58 / 6,24 | 9,84 / 9,35 | 4,5 |
| `result.title` sobre fondo | 16,43 | 13,39 | 17,53 | 4,5 |
| `result.sub` sobre fondo | 16,43 | 13,39 | 9,84 | 4,5 |
| `body` | 14,73 / 13,54 | 10,90 / 10,04 | 14,55 / 13,31 | 3 |
| `head` | 14,73 / 13,54 | 14,06 / 12,87 | 6,41 / 5,93 | 3 |
| `head.crashed` | 5,15 / 4,79 | 6,97 / 6,47 | 6,67 / 6,17 | 3 |
| `head.eye` sobre la cabeza | 14,73 | 14,06 | 6,41 | 3 |
| `fruit` (forma por código) | 5,15 / 4,79 | 16,68 / 15,23 | 17,38 / 15,90 | 3 |
| `border` (compuesto en `clasico`: `#08343a`) | **1,47 / 1,43** | 5,37 / 4,99 | 5,78 / 5,38 | 3 |

Texto final sobre el velo, en el peor caso (velo sobre blanco, más claro que cualquier elemento o fruta):

| Texto | `clasico` (velo → `#545457`) | `retro` (→ `#3d3935`) | `neon` (→ `#37353d`) | Mínimo |
| --- | --- | --- | --- | --- |
| `result.title` | 6,28 | 7,67 | 10,33 | 4,5 |
| `result.sub` | 6,28 | 7,67 | 5,80 | 4,5 |

Texto final sobre la cabeza, que se dibuja encima del velo y puede quedar bajo el título (filas 7–8):

| Texto | `clasico` | `retro` | `neon` | Mínimo |
| --- | --- | --- | --- | --- |
| `result.title` sobre `head` | **1,12** | 1,05 sin contorno; 13,39 con `outline` | 2,73 sin contorno; 17,53 con `outline` | 4,5 |
| `result.title` sobre `head.crashed` | **3,19** | 1,92 sin contorno; 13,39 con `outline` | 2,63 sin contorno; 17,53 con `outline` | 4,5 |

- Con `outline`, cada glifo queda rodeado por 3 px del color del fondo, así que el contraste efectivo es texto contra fondo. Por eso `retro` y `neon` lo llevan.
- El brillo no se ha contado. Rejilla y núcleo del cuerpo (`clasico`) son decorativos o interiores de una forma cuyo contorno cumple; las líneas de barrido de `.crt-screen::after` no se cuentan, como en SPEC 10.
- Las frutas de `fruits.png` (solo `clasico`) son pixel art multicolor: no tienen un color único que medir. No cambian respecto a hoy.
- **Fallos de `clasico`, no se corrigen:** el borde del tablero (el muro) queda a 1,47:1, y el título final sobre la cabeza a 1,12:1 (verde) o 3,19:1 (magenta). Lo decide el usuario.
- Para jugar no se depende solo del color: en las tres skins la cabeza es un cuadrado con ojos que marcan la dirección, el cuerpo es un trazo continuo y la fruta tiene otra forma (sprite o círculo, rombo, anillo). En `retro`, cabeza, cuerpo y fruta comparten tono ámbar y se separan por forma y luminosidad.

### `app/games/registry.ts` (modifica, solo la entrada `snake`)

`snake.skins = swatches(SNAKE_SKINS, (s) => ({ bg: s.background, colors: [s.body.color, s.head.color, s.fruit.color] }))`, con el helper `swatches` que ya existe. No se repiten hex. El resto de entradas no se toca.

## Comportamiento

### Skins de SNAKE

- **`clasico`:** el tubo de neón verde actual con frutas de pixel art, sin ningún cambio.
- **`retro`:** monitor de fósforo ámbar de los 80. Una sola familia de color sobre negro cálido, sin brillo. Cuerpo macizo con extremos y esquinas en ángulo recto, cabeza cuadrada más clara, fruta en rombo casi blanco y rejilla ámbar oscura. El título final lleva contorno del color del fondo.
- **`neon`:** tubo de luz hueco. El cuerpo es cian, con dos raíles luminosos y el interior negro, y brillo 20. La cabeza magenta y la fruta en anillo amarillo también brillan. No hay rejilla: solo un muro violeta luminoso sobre casi negro. Se distingue de `clasico` por el tubo hueco en vez de relleno, la falta de rejilla, el muro con brillo y los colores.
- Las tres conservan casillas, tamaño del tablero, velocidad (`stepMs`), puntos, niveles y el sorteo de frutas. Las reglas no leen la skin: el ranking es común.
- Sin assets nuevos: `retro` y `neon` dibujan la fruta por código. `fruits.png` solo se dibuja en `clasico`.

### Motor (`app/games/snake/engine.ts`)

- `createSnakeEngine(canvas, callbacks, initialSkin: SkinId)`. La interfaz `SnakeEngine` añade `setSkin(skin: SkinId): void`.
- `let skin = SNAKE_SKINS[initialSkin]` vive en el closure de la instancia, nunca en una variable de módulo.
- Se eliminan `BG`, `LINE`, `INK`, `INK_DIM`, `GREEN`, `MAGENTA`, `BODY_W`, `HEAD_SIZE`, `GLOW` y `HUD_SIZE`. `font(size)` pasa a `fontOf(spec)`, que sustituye `PIXEL_FAMILY` por la familia resuelta una vez al crear el motor. `document.fonts.load` usa `skin.font.hud` de la skin inicial.
- `drawBoard`: si `grid` existe, un solo trazado con su `globalAlpha`; después el borde con su brillo. `drawBody`: un trazado con `cap`, `join` y brillo, y, si hay `core`, el mismo trazado otra vez sin brillo. `drawHead`: relleno con `crashed` o `color`, radio de la skin y ojos en `eye`. `drawFruit`: sprite si `fruit.sprites` y la imagen está lista; si no, la forma de la skin. `drawResult`: si hay `outline`, `strokeText` sin brillo y luego `fillText` con `result.blur` y el brillo del desenlace.
- Cada grupo fija `shadowBlur` de forma explícita y lo deja a 0 al terminar, para que no se filtre. El cuerpo sigue siendo un solo trazado, mida lo que mida la serpiente (patrón de `drawBlocks` en `app/games/caida/engine.ts`).
- `setSkin(next)`: `skin = SNAKE_SKINS[next]` y, si `rafId === null` (antes de empezar, en pausa o tras terminar), `draw()` en el acto. No toca la partida, la cola de giros, los listeners ni el bucle. Con el bucle activo, el siguiente frame ya usa la skin nueva.

### Canvas (`app/games/snake/SnakeCanvas.tsx`)

- Recibe `skin`. El `useLayoutEffect([])` que crea el motor lee la skin con `useEffectEvent` y la pasa como `initialSkin`; `skin` no entra en sus dependencias.
- Un `useEffect([skin])` llama a `engineRef.current?.setSkin(skin)`. Cambiar de skin nunca recrea el motor.

### Selector y teclado

Heredados de SPEC 10, sin cambios: `SkinPicker` aparece al declarar `snake.skins`, con radios nativos, activo en todas las fases y fuera del CRT.

- En `ready`, `isForeignKey` hace que ni `GamePlayer` ni el motor reaccionen a las teclas sobre un radio: Espacio no empieza y las flechas solo cambian de opción.
- Jugando con el foco en el selector, una flecha cambia la skin (el motor la ignora por `isForeignKey`) y `GamePlayer` quita el foco: la siguiente flecha ya gira la serpiente. WASD sobre un radio tampoco llega al motor.
- P pausa y reanuda también con el foco en un radio. Al reanudar, `SnakeCanvas` enfoca el canvas, como ya hace.

## Estructura de archivos

```
app/
  games/
    registry.ts                   (modifica: skins de snake)
    snake/
      skins.ts                    (nuevo: SnakeSkin y SNAKE_SKINS)
      engine.ts                   (modifica: dibujo desde la skin, initialSkin y setSkin)
      SnakeCanvas.tsx             (modifica: prop skin y setSkin)
CLAUDE.md                         (modifica: SNAKE entre los juegos con skins)
```

No cambian `rules.ts`, `sprites.ts`, `fruits.png` ni los archivos comunes de SPEC 10. `contrato-plataforma.md` y `esqueleto-spec.md` ya describen las 3 skins obligatorias y no se tocan. Las capturas van a `.playwright-screenshots/`, que no se versiona.

## Plan de implementación

1. **Capturas previas.** Antes de tocar código, en `/juegos/snake/jugar` a 1280 px: partida en curso con fruta a la vista, pausa, GAME OVER tras chocar y una partida con `/games/snake/fruits.png` bloqueada (fruta en círculo). Guardarlas como `.playwright-screenshots/13-antes-*.png`. Son la referencia de `clasico`.
2. **Extraer `clasico`.** Crear `app/games/snake/skins.ts` con los tipos, `PIXEL_FAMILY`, `FALLBACK_FAMILY` y `CLASICO` con la columna `clasico` de la tabla, carácter a carácter. El motor dibuja solo desde una skin fija `CLASICO`, con `fontOf` y `shadowBlur` explícito por grupo. Comprobar que en `engine.ts` no queda ningún hex, `rgba`, `lineWidth` numérico ni `font` literal, y que las capturas nuevas coinciden con las del paso 1. `npx tsc --noEmit` pasa.
3. **`retro`, `neon` y `setSkin`.** Añadir `RETRO`, `NEON` y `SNAKE_SKINS: Record<SkinId, SnakeSkin>`. En el motor: `initialSkin`, `setSkin`, rejilla opcional, núcleo opcional, formas de fruta y contorno del texto final. En `SnakeCanvas`: `useEffectEvent` para la skin inicial y `useEffect([skin])`. En `registry.ts`: `snake.skins` con `swatches`. Comprobar con `localStorage.setItem("av_skins", '{"snake":"retro"}')` y recarga, lo mismo con `neon`, y con el selector en `ready`, `playing` y `paused`. `npx tsc --noEmit` pasa.
4. **Documentación.** En `CLAUDE.md`, en la línea de skins: SNAKE pasa a la lista de juegos que ya las tienen y sale de la de los que reciben `skin` y la ignoran. Si otro spec de skins ya cambió esa línea, solo se añade o quita SNAKE.
5. **Cierre.** `npm run lint` y `npm run build`. Recorrer los criterios de aceptación y guardar `.playwright-screenshots/13-snake-{clasico,retro,neon}-{juego,pausa,gameover}.png`.

## Criterios de aceptación

**Skins**

- [ ] SNAKE se ve y se juega con `clasico`, `retro` y `neon`, con capturas de las tres en `.playwright-screenshots/`.
- [ ] `clasico` es idéntico al aspecto anterior: las capturas coinciden con las de `13-antes-*.png`, también la del círculo con la imagen bloqueada.
- [ ] En `app/games/snake/engine.ts` no queda ningún hex, `rgb`, `rgba`, nombre de color, `lineWidth` numérico ni `font` literal.
- [ ] Quitar una skin de `SNAKE_SKINS` hace fallar `npx tsc --noEmit`.
- [ ] Las tres se distinguen de un vistazo: `clasico` con tubo verde relleno y frutas de imagen, `retro` ámbar macizo en ángulo recto y sin brillo, `neon` con tubo hueco cian, sin rejilla y con muro luminoso.
- [ ] `retro` y `neon` no dibujan `fruits.png`; `clasico` sí.
- [ ] La skin solo llega a funciones de dibujo: `rules.ts` no cambia, y `stepMs`, `COLS`, `ROWS`, puntos y sorteo de frutas son los de antes.
- [ ] Cada contraste de las tablas cumple su mínimo, salvo los fallos señalados de `clasico` (borde y título sobre la cabeza).
- [ ] En `retro` y `neon`, `GAME OVER` y `PUNTAJE` se leen aunque la cabeza quede debajo.

**Persistencia y selector**

- [ ] Sin `av_skins`, SNAKE usa `clasico` y el selector lo marca.
- [ ] Tras elegir `retro` y recargar, SNAKE sigue en `retro` y `av_skins` incluye `"snake":"retro"`, sin cambiar la skin de ASTEROIDS ni de otros juegos.
- [ ] Con `av_skins` a `{"snake":"xyz"}`, SNAKE usa `clasico` sin errores.
- [ ] Cambiar de skin en pausa redibuja al momento y conserva puntuación, nivel, frutas comidas, posición y dirección de la serpiente y la fruta.
- [ ] Cambiar de skin jugando aplica la skin en el frame siguiente, no pausa y no cambia la dirección.
- [ ] Usar el selector con ratón o teclado (Tab, flechas, Espacio) no empieza ni reanuda la partida, y la página no se desplaza.
- [ ] Antes de cargar la imagen, en cualquier skin se ve `CARGANDO…` con el color de `hud.value`.

**Integración**

- [ ] Con Strict Mode, cambiar de skin no crea un segundo bucle ni reinicia la partida.
- [ ] La consola no muestra errores ni warnings de hidratación.
- [ ] `npm run lint` y `npm run build` terminan sin errores.

## Decisiones

- **Sí:** reutilizar el sistema de SPEC 10 sin tocarlo. **No:** cambios en archivos comunes; otros specs de skins trabajan en paralelo y SNAKE no los necesita.
- **Sí:** selector activo en todas las fases, como quedó SPEC 10 tras su enmienda. **No:** deshabilitarlo en `playing` y `over`; contradiría el sistema ya implementado y `setSkin` ya funciona en caliente.
- **Sí:** tipos `Paint` y `FontSpec` propios en `snake/skins.ts`. **No:** importarlos de `asteroids/skins.ts` ni moverlos a `app/games/skins.ts`; acoplaría juegos o tocaría un archivo común.
- **Sí:** `retro` en fósforo ámbar. **No:** fósforo verde, que se confundiría con el verde de `clasico`; tampoco paleta de 8 bits multicolor, que ya usa ASTEROIDS.
- **Sí:** cuerpo de `retro` como trazo continuo con `square`/`miter`. **No:** un cuadrado por casilla; con casillas contiguas no se leería por dónde pasa la serpiente cuando se pliega.
- **Sí:** `neon` como tubo hueco (núcleo opaco del color del fondo) y sin rejilla. **No:** solo subir el brillo de `clasico`; no se distinguiría de un vistazo.
- **Sí:** fruta por código en `retro` y `neon` (rombo y anillo). **No:** conservar `fruits.png`; sus colores de pixel art moderno rompen el ámbar monocromo y el neón de trazo.
- **Sí:** contorno del color del fondo en el texto final de `retro` y `neon`. **No:** dibujar la cabeza bajo el velo; se perdería la marca de dónde acabó la partida.
- **Sí:** mismas fuentes y tamaños en las tres skins. **No:** cambiar la fuente; la pixel del Vault ya encaja con las tres y el HUD está medido para 14 px.
- **Sí:** muestras `[cuerpo, cabeza, fruta]`. En `clasico` salen dos verdes iguales, que es fiel al juego.
- **Sí:** el muro cuenta como elemento jugable (3:1). Por eso `retro` y `neon` lo refuerzan; en `clasico` se señala.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| `shadowBlur` 20 de `neon` con una serpiente muy larga | El cuerpo es un solo trazado y el núcleo va sin brillo. Comprobar fps con más de 100 tramos. |
| El núcleo opaco de `neon` tapa el brillo propio en las curvas cerradas | Es el efecto buscado (tubo hueco); los raíles de 4 px cumplen el contraste. |
| `lineCap` `square` de `retro` sobresale 10 px tras la cola | Cabe en la casilla (15 px desde el centro); no invade otra. |
| Jugando con el foco en el selector, la primera flecha cambia la skin en vez de girar | Comportamiento heredado de SPEC 10: el foco sale del selector y la siguiente flecha gira. Se acepta. |
| El overlay de pausa de la plataforma es común a todos los juegos | Fuera de este spec, como en SPEC 10. |
| Muro y título sobre la cabeza de `clasico` bajo los mínimos | Señalados; no se cambian sin decisión del usuario. |

## Lo que **no** entra en este spec

- Skins de ARKANOID y CAÍDA.
- Cambios en el sistema común de skins, el selector o `GamePlayer`.
- Corregir el muro o el texto final de `clasico`.
- Skins adicionales o frutas nuevas.
- Tests automatizados.

Cada uno, si llega, va en su propio spec.
