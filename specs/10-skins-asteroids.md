# SPEC 10 — Skins de juego y selector, con ASTEROIDS

> **Estado:** Implementado
> **Depende de:** SPEC 05, SPEC 06
> **Fecha:** 2026-12-22
> **Objetivo:** Crear el sistema de skins de los juegos reales y el selector del Reproductor, y dar a ASTEROIDS sus skins `clasico`, `retro` y `neon`.

## Por qué existe este spec

Todo juego real debe tener al menos tres skins: `clasico` (por defecto, el aspecto actual sin cambios), `retro` y `neon`, legibles en el tema oscuro del portal y elegibles en `/juegos/[id]/jugar`.
Hoy no existe ningún sistema de skins: ni tipos, ni selector, ni persistencia. Ningún spec previo trata skins.
Este spec crea el sistema y lo aplica a ASTEROIDS, que es el juego que se ha pedido. CAÍDA, ARKANOID y SNAKE quedan para specs siguientes que dependerán de este.

### Auditoría (a partir del código)

| Juego | `clasico` | `retro` | `neon` | Selector | Modo oscuro | Veredicto |
| --- | --- | --- | --- | --- | --- | --- |
| `asteroids` | no | no | no | no | fondo `#000`, pasa (ver tabla de tokens) | no cumple |

Colores fijos en `app/games/asteroids/engine.ts`, todos fuera de cualquier skin:

| Línea | Qué | Valor |
| --- | --- | --- |
| 60 | Bala (`fillStyle`, círculo r = 2) | `#fff` |
| 124–125 | Asteroide (`strokeStyle`, `lineWidth`) | `#fff`, 1.5 |
| 167–168 | Power-up, rombo (`strokeStyle`, `lineWidth`) | `#0ff`, 2 |
| 172–173 | Power-up, texto `3x` (`fillStyle`, `font`) | `#0ff`, `bold 12px monospace` |
| 258–259 | Nave (`strokeStyle`, `lineWidth`) | `#fff`, 1.5 |
| 277 | Llama del propulsor (`strokeStyle`; `lineWidth` heredado de la nave) | `rgba(255, 130, 0, 0.85)` |
| 315–316 | Partículas (`strokeStyle` con alfa variable, `lineWidth`) | `` `rgba(255,255,255,${alpha.toFixed(2)})` ``, 1 |
| 534–535 | Icono de vida (`strokeStyle`, `lineWidth`) | `#fff`, 1.2 |
| 548–549 | HUD `SCORE` y `NIVEL` (`fillStyle`, `font`) | `#fff`, `15px monospace` |
| 561 | HUD `3x <s>s` (`fillStyle`) | `#0ff` |
| 568–569 | Overlay, título `GAME OVER` (`fillStyle`, `font`) | `#fff`, `bold 46px monospace` |
| 571–572 | Overlay, `PUNTAJE` (`font`, `fillStyle`) | `18px monospace`, `rgba(255,255,255,0.65)` |
| 577 | Fondo (`fillStyle`) | `#000` |

No hay `shadowColor`, `shadowBlur`, `drawImage`, rejilla ni velo. ASTEROIDS no tiene imágenes en `public/games/asteroids/`.
`AsteroidsCanvas.tsx` no tiene colores propios.

## Alcance

**Dentro:**

- Tipos comunes de skins en `app/games/skins.ts`.
- Prop `skin` obligatoria en `GameCanvasProps` y campo opcional `skins` en `GameDefinition` con los colores de muestra.
- Persistencia por juego en `localStorage` (`av_skins`) con `useSyncExternalStore`.
- Selector de skin en `GamePlayer`, fuera del CRT, accesible y usable con teclado.
- Paletas `clasico`, `retro` y `neon` de ASTEROIDS en `app/games/asteroids/skins.ts`, y su motor dibujando solo a partir de la skin, con `setSkin`.
- Actualizar `contrato-plataforma.md`, `esqueleto-spec.md` y `CLAUDE.md` para que todo juego nuevo nazca con 3 skins.

**Fuera de alcance (para futuros specs):**

- Skins de CAÍDA, ARKANOID y SNAKE.
- Skins adicionales a las tres obligatorias.
- Cambiar el overlay de pausa de la plataforma.
- Tests automatizados.

## Modelo de datos

### `app/games/skins.ts` (nuevo)

```ts
export type SkinId = "clasico" | "retro" | "neon";
export const SKIN_IDS: readonly SkinId[] = ["clasico", "retro", "neon"]; // orden del selector
export const SKIN_LABELS: Record<SkinId, string> = { clasico: "CLÁSICO", retro: "RETRO", neon: "NEON" };
export const DEFAULT_SKIN: SkinId = "clasico";
export const isSkinId: (v: unknown) => v is SkinId;
export interface SkinSwatch { bg: string; colors: readonly [string, string, string] } // muestra del selector
```

### `app/games/types.ts` (modifica)

`GameCanvasProps` añade `skin: SkinId`, obligatoria. CAÍDA, ARKANOID y SNAKE la reciben y la ignoran hasta su spec.

### `app/games/registry.ts` (modifica)

`GameDefinition` añade `skins?: Record<SkinId, SkinSwatch>`. Solo los juegos que lo declaran muestran el selector.
`asteroids.skins` se deriva de `ASTEROIDS_SKINS`: `bg` = `background`, `colors` = `[ship.color, asteroid[3], accent]`. No se repiten hex en el registro.

### Persistencia: `app/lib/skin-store.ts` (nuevo)

- Clave `av_skins`, valor JSON `{ [gameId]: SkinId }`. Ejemplo: `{"asteroids":"neon"}`.
- Hook `useGameSkin(gameId: string): [SkinId, (skin: SkinId) => void]` con `useSyncExternalStore`, como `AuthProvider.tsx`.
- El snapshot es el `SkinId` del juego (un string), así React compara por valor y no hace falta cachear objetos.
- `getServerSnapshot` devuelve `"clasico"`: en servidor e hidratación siempre vale `clasico`.
- Lectura: primero el mapa en memoria de la sesión; si no tiene el juego, `localStorage`; si nada sirve, `clasico`.
- JSON inválido, valor que no es objeto, valor desconocido o `localStorage` bloqueado equivalen a `clasico`.
- Escritura: actualiza el mapa en memoria, intenta guardar el mapa completo en `localStorage` (si el JSON previo era inválido, lo sustituye) y avisa a los suscriptores. Si `setItem` falla, la elección sigue valiendo en memoria hasta recargar.
- Se suscribe al evento `storage` con `key === "av_skins"` para sincronizar pestañas.

### `app/games/asteroids/skins.ts` (nuevo)

`AsteroidsSkin` describe todo lo que dibuja el motor. `ASTEROIDS_SKINS: Record<SkinId, AsteroidsSkin>`: si falta una skin, no compila.

Convenciones de la tabla:

- `trazo w` = `strokeStyle` con `lineWidth` w. `relleno` = `fill` del mismo trazado, sin trazo.
- `brillo r` = `shadowColor` igual al color del elemento y `shadowBlur` r. `—` = `shadowBlur` 0.
- `PIXEL` = familia resuelta de `--pixel` con `getComputedStyle(canvas)`, como `pixelFamily` en `app/games/caida/engine.ts`; si sale vacía, `monospace`.
- Contrastes WCAG 2 sobre el fondo de la skin. «Esquina» = color oscurecido por la viñeta de `.crt-screen::before` en la esquina del canvas (alfa 0,153 de negro, calculado con la elipse 120 % × 90 %, que empieza en el 60 %).

| Token | Usa (engine.ts) | `clasico` | `retro` | `neon` |
| --- | --- | --- | --- | --- |
| `background` | 577 | `#000` | `#0a0a1e` | `#06040f` |
| Luminancia del fondo | | 0,0000 | 0,0038 | 0,0016 |
| `grid` | — | no hay | no hay | no hay |
| `veil` (antes del overlay final, a pantalla completa) | nuevo | no hay | `rgba(10,10,30,0.8)` | `rgba(6,4,15,0.85)` |
| `text` (HUD `SCORE`, `NIVEL`) | 548 | `#fff` | `#ececec` | `#00f0ff`, brillo 8 |
| `title` (`GAME OVER`) | 568 | `#fff` | `#ececec` | `#ff2bd6`, brillo 20 |
| `textDim` (`PUNTAJE: <n>`) | 572 | `rgba(255,255,255,0.65)` | `#a0a0b8` | `#b8a8ff`, — |
| `accent` (HUD `3x <s>s`, rombo y texto del power-up) | 167, 172, 561 | `#0ff` | `#5ce0c0` | `#7dff3a`, brillo 16 (rombo y texto del power-up), brillo 8 (HUD) |
| `ship` | 258–259 | `#fff`, trazo 1.5 | `#ececec`, relleno | `#00f0ff`, trazo 2, brillo 14 |
| `flame` | 277 | `rgba(255, 130, 0, 0.85)`, trazo 1.5 | `#e8742c`, relleno | `#ff8a1f`, trazo 2, brillo 12 |
| `life` (iconos de vida) | 534–535 | `#fff`, trazo 1.2 | `#ececec`, relleno | `#00f0ff`, trazo 1.5, brillo 6 |
| `bullet` | 60 | `#fff`, círculo r 2 | `#ececec`, cuadrado 4×4 centrado | `#fff04a`, círculo r 2, brillo 10 |
| `asteroid[3]` (grande) | 124–125 | `#fff`, trazo 1.5 | `#c89c3c`, relleno | `#ff2bd6`, trazo 2, brillo 12 |
| `asteroid[2]` (mediano) | 124–125 | `#fff`, trazo 1.5 | `#c860a0`, relleno | `#ff2bd6`, trazo 2, brillo 12 |
| `asteroid[1]` (pequeño) | 124–125 | `#fff`, trazo 1.5 | `#5c9ce8`, relleno | `#ff2bd6`, trazo 2, brillo 12 |
| `powerUp` (rombo) | 168 | trazo 2 | trazo 3 | trazo 2 |
| `particle` | 315–316 | `rgba(255,255,255,α)`, línea 1, α = `ttl/life` con 2 decimales | `#ececec`, cuadrado 2×2 en `(x, y)`, sin fundido | `rgba(255,43,214,α)`, línea 1.5, α igual que `clasico`, — |
| `font.hud` | 549 | `15px monospace` | `12px PIXEL` | `15px monospace` |
| `font.powerUp` | 173 | `bold 12px monospace` | `8px PIXEL` | `bold 12px monospace` |
| `font.title` | 569 | `bold 46px monospace` | `32px PIXEL` | `bold 46px monospace` |
| `font.sub` | 571 | `18px monospace` | `12px PIXEL` | `18px monospace` |

En `clasico` todos los brillos son 0 y no se dibuja velo: el resultado es idéntico al actual.
Posiciones, `textAlign`, `textBaseline`, `lineJoin`, parpadeos, pulso del power-up y la llama aleatoria no cambian en ninguna skin.

#### Contrastes calculados

| Elemento | `clasico` centro / esquina | `retro` centro / esquina | `neon` centro / esquina | Mínimo |
| --- | --- | --- | --- | --- |
| `text` | 21,00 / 14,73 | 16,53 / 11,68 | 14,45 / 10,21 | 4,5 |
| `title` sobre fondo | 21,00 | 16,53 | 6,36 | 4,5 |
| `textDim` sobre fondo (compuesto en `clasico`: `#a6a6a6`) | 8,63 | 7,64 | 9,77 | 4,5 |
| `accent` (texto HUD y power-up) | 16,75 / 11,81 | 11,98 / 8,57 | 15,73 / 11,12 | 4,5 |
| `ship` | 21,00 / 14,73 | 16,53 / 11,68 | 14,45 / 10,21 | 3 |
| `life` | 21,00 / 14,73 | 16,53 / 11,68 | 14,45 / 10,21 | 3 |
| `bullet` | 21,00 / 14,73 | 16,53 / 11,68 | 17,26 / 12,15 | 3 |
| `asteroid[3]` | 21,00 / 14,73 | 7,70 / 5,61 | 6,36 / 4,69 | 3 |
| `asteroid[2]` | 21,00 / 14,73 | 5,24 / 3,92 | 6,36 / 4,69 | 3 |
| `asteroid[1]` | 21,00 / 14,73 | 6,86 / 5,05 | 6,36 / 4,69 | 3 |
| `flame` (compuesto en `clasico`: `#d96f00`) | 6,22 | 6,48 / 4,79 | 8,63 / 6,28 | 3 |

Textos del overlay final sobre el velo, en el peor caso (velo encima del elemento más claro de la skin):

| Texto | `clasico` (sin velo) | `retro` peor caso | `neon` peor caso | Mínimo |
| --- | --- | --- | --- | --- |
| `title` | 1,00 sobre un trazo blanco | 9,88 (velo sobre `#ececec` → `#373747`) | 4,67 (velo sobre `#fff04a` → `#2b2718`) | 4,5 |
| `textDim` | 1,00 sobre un trazo blanco | 4,56 (sobre `#373747`) | 7,17 (sobre `#2b2718`) | 4,5 |

- El brillo no se ha contado como contraste.
- Partículas y relleno no aplican: las partículas son decorativas y no hay rejilla.
- **Fallo de `clasico`, no se corrige:** sin velo, `GAME OVER` y `PUNTAJE` blancos pueden caer sobre trazos blancos de asteroides o partículas (1:1 en el cruce). Lo decide el usuario.
- Para jugar, los elementos se distinguen por forma en las tres skins: nave en flecha con muesca, asteroides poligonales irregulares de 3 tamaños, balas de 2 px y power-up en rombo con `3x`.

## Comportamiento

### Skins de ASTEROIDS

- **`clasico`:** el vectorial blanco actual, sin ningún cambio.
- **`retro`:** el cartucho de consola de 8 bits. Asteroides macizos de un color plano por tamaño (ocre, rosa, azul), nave maciza blanca, balas cuadradas, partículas de 2×2 que se apagan de golpe, power-up con trazo grueso de 3 y textos en la fuente pixel del Vault. Sin brillo.
- **`neon`:** tubos de luz sobre casi negro. Asteroides en trazo magenta de 2 con brillo, nave cian, balas amarillas, power-up lima con el brillo más fuerte, `GAME OVER` magenta. Se distingue de `clasico` por el color, el grosor del trazo y el brillo.
- Las tres conservan geometría, tamaños, radios de colisión, velocidades, puntos y azar. Las reglas no leen la skin: el ranking es común.
- Sin assets externos: ASTEROIDS se dibuja entero por código.

### Motor (`app/games/asteroids/engine.ts`)

- `createAsteroidsEngine(canvas, callbacks, initialSkin: SkinId)`. La interfaz `AsteroidsEngine` añade `setSkin(skin: SkinId): void`.
- La skin activa vive en la instancia (closure), nunca en una variable de módulo.
- Los `draw` de `Bullet`, `Asteroid`, `PowerUp`, `Ship` y `Particle` reciben la skin además de `ctx`. Ninguna clase ni función contiene ya literales de color, grosor o fuente.
- `setSkin` cambia la skin y, si el bucle está parado (`rafId === null`: pausa, antes de empezar o tras terminar), llama a `draw()` en el acto. Con el bucle activo, el siguiente frame ya usa la skin nueva.
- `setSkin` no toca el estado de la partida, las teclas ni el bucle.
- Cada grupo de dibujo fija `shadowBlur` de forma explícita y lo deja a 0 al terminar, para que un brillo no se filtre a otro elemento.
- Rendimiento, como `drawBlocks` de CAÍDA: los asteroides se dibujan en un solo trazado por color (un `beginPath`, un subtrazado por asteroide con su `translate`/`rotate` dentro de `save`/`restore`, y un único `stroke` o `fill`). En `neon` son 1 trazado; en `retro`, 3. Las balas también van en un trazado. Las partículas nunca llevan brillo.
- El velo de `retro` y `neon` se pinta con `fillRect(0, 0, W, H)` justo antes de `drawOverlay`.
- La familia `PIXEL` se resuelve una vez al crear el motor.

### Canvas (`AsteroidsCanvas.tsx`)

- Recibe `skin`. El `useLayoutEffect([])` que crea el motor lee la skin actual con un `useEffectEvent` y se la pasa como `initialSkin`. `skin` no entra en sus dependencias.
- Un `useEffect([skin])` llama a `engineRef.current?.setSkin(skin)`. Cambiar de skin nunca recrea el motor.

### Selector (`app/components/SkinPicker.tsx`, usado por `GamePlayer`)

- Se muestra solo si `realGame?.skins` existe. Va en su propia fila entre `.player-hud` y `.crt`, fuera del CRT: en `ready`, un clic dentro del CRT empieza la partida.
- `GamePlayer` obtiene `[skin, setSkin]` de `useGameSkin(game.id)` y pasa `skin` al `Canvas`.
- Estructura: `<fieldset>` con `<legend>` visible `SKIN`; una `<label>` por skin en el orden de `SKIN_IDS`, con un `<input type="radio" name="skin-<gameId>">` visualmente oculto (no `display:none`), la muestra de colores y la etiqueta de `SKIN_LABELS`.
- Activo en todas las fases (`ready`, `playing`, `paused` y `over`). Si el cambio llega en `playing`, `GamePlayer` quita el foco del selector (`blur()` del elemento activo) para que las teclas vuelvan al juego; el cambio de foco no dispara el `blur` de `window`, así que no pausa.
- Elegir una opción aplica la skin al momento y la guarda. No cambia `phase`.
- Muestra: cuadro de fondo `bg` con tres cuadrados de 10 px de `colors`, porque en `ready` el canvas está oculto.
- Seleccionada: borde `--cyan`, texto `--cyan` y marcador `▸` delante de la etiqueta. No seleccionada: borde `--line` y texto `--ink-dim`. La diferencia no depende solo del color.
- Foco visible: contorno de 2 px `--yellow` con separación de 2 px en la `<label>` cuyo radio tiene `:focus-visible`.
- Contrastes sobre `--bg` (`#0a0a0f`): `--ink-dim` 6,28, `--cyan` 14,58, `--yellow` 18,05.
- A 375 px: rejilla de 3 columnas con la muestra encima de la etiqueta. Desde 640 px, muestra y etiqueta en línea.
- El estilo final se afina con `/frontend-design` dentro de estas reglas.

### Teclado con el selector

- Son radios nativos: Tab entra en el grupo por la opción marcada, las flechas cambian de opción (y de skin) y Espacio marca la enfocada.
- `isForeignKey` ya trata cualquier `input` como campo de formulario. En `ready`, el listener de `GamePlayer` ignora esas pulsaciones: ni Espacio empieza la partida ni las flechas llaman a `preventDefault`, así que el navegador mueve la selección sin desplazar la página.
- Con el foco en el selector, Espacio no empieza la partida. Para empezar: clic en el CRT, o Tab fuera del selector y Espacio.
- El listener de la tecla P de `GamePlayer` acepta la pulsación cuando el objetivo es un `input[type="radio"]`; para el resto sigue usando `isForeignKey`. Así P pausa y reanuda también con el foco en el selector.
- Al reanudar, `AsteroidsCanvas` enfoca el canvas, como ya hace al pasar a `playing`.
- Jugando, con el foco en el selector (Tab), una flecha cambia la skin una vez y el foco sale del selector: la siguiente flecha ya mueve la nave. Espacio sobre un radio no dispara (`isForeignKey`).
- `app/games/keyboard.ts` no cambia.

## Estructura de archivos

```
app/
  games/
    skins.ts                      (nuevo: SkinId, orden, etiquetas, defecto, SkinSwatch)
    types.ts                      (modifica: GameCanvasProps.skin)
    registry.ts                   (modifica: GameDefinition.skins y muestra de asteroids)
    asteroids/
      skins.ts                    (nuevo: AsteroidsSkin y ASTEROIDS_SKINS)
      engine.ts                   (modifica: dibujo desde la skin y setSkin)
      AsteroidsCanvas.tsx         (modifica: prop skin y setSkin)
  lib/
    skin-store.ts                 (nuevo: av_skins y useGameSkin)
  components/
    SkinPicker.tsx                (nuevo, "use client": selector)
    GamePlayer.tsx                (modifica: useGameSkin, selector, prop skin, tecla P)
.claude/skills/add-game/
  references/contrato-plataforma.md   (modifica)
  assets/esqueleto-spec.md            (modifica)
CLAUDE.md                             (modifica)
```

Las capturas van a `.playwright-screenshots/`, que no se versiona.

## Plan de implementación

1. **Capturas previas.** Antes de tocar código, en `/juegos/asteroids/jugar` a 1280 px: partida en curso con el power-up a la vista y la llama encendida, pausa y GAME OVER. Guardarlas como `.playwright-screenshots/10-antes-*.png`. Son la referencia de `clasico`.
2. **Tipos y paso de `skin`.** Crear `app/games/skins.ts`, añadir `skin` a `GameCanvasProps` y `skins?` a `GameDefinition`. Crear `app/lib/skin-store.ts` con `useGameSkin`. `GamePlayer` lee la skin y la pasa al `Canvas`; los cuatro canvas la ignoran por ahora. `npx tsc --noEmit` pasa y la app no cambia.
3. **ASTEROIDS, extraer `clasico`.** Crear `app/games/asteroids/skins.ts` con `AsteroidsSkin` y la columna `clasico` de la tabla, carácter a carácter. El motor dibuja solo desde la skin, con grupos por color y `shadowBlur` explícito. Comprobar que ya no queda ningún literal de color, grosor o fuente en `engine.ts` y que las capturas nuevas coinciden con las del paso 1. `npx tsc --noEmit` pasa.
4. **ASTEROIDS, `retro`, `neon` y `setSkin`.** Añadir las dos skins a `ASTEROIDS_SKINS` (`Record<SkinId, AsteroidsSkin>`), la familia `PIXEL`, el velo, `initialSkin` y `setSkin`. Conectar `AsteroidsCanvas` con `useEffectEvent` y `useEffect([skin])`. Declarar `asteroids.skins` en el registro a partir de `ASTEROIDS_SKINS`. Comprobar con `localStorage.setItem("av_skins", '{"asteroids":"neon"}')` y recarga, y lo mismo con `retro`. `npx tsc --noEmit` pasa.
5. **Selector.** Crear `SkinPicker.tsx` y montarlo en `GamePlayer` entre el HUD y el CRT, activo en todas las fases y quitando el foco tras un cambio en `playing`. Ajustar el listener de P para radios. Afinar el estilo con `/frontend-design`. Comprobar con teclado y ratón en `ready`, `playing` y `paused`, y a 375 px.
6. **Juegos futuros.** En `contrato-plataforma.md`: prop `skin`, campo `skins`, `setSkin`, `av_skins` y reglas de dibujo (sin colores fuera de la skin, `shadowBlur` agrupado). En `esqueleto-spec.md`: sección de skins con tabla de tokens de las 3 skins y criterios de contraste. En `CLAUDE.md`: todo juego real nace con `clasico`, `retro` y `neon` declaradas en `app/games/<id>/skins.ts`.
7. **Cierre.** `npm run lint` y `npm run build`. Recorrer los criterios de aceptación en el navegador y guardar las capturas `.playwright-screenshots/10-asteroids-{clasico,retro,neon}-{juego,pausa,gameover}.png`.

## Criterios de aceptación

**Skins**

- [ ] ASTEROIDS se ve y se juega con `clasico`, `retro` y `neon`, con capturas de las tres en `.playwright-screenshots/`.
- [ ] `clasico` es idéntico al aspecto anterior: las capturas coinciden con las de `10-antes-*.png`.
- [ ] En `app/games/asteroids/engine.ts` no queda ningún hex, `rgb`, `rgba`, nombre de color, `lineWidth` numérico ni `font` literal fuera de la skin.
- [ ] Quitar una skin de `ASTEROIDS_SKINS` hace fallar `npx tsc --noEmit`.
- [ ] Las tres skins se distinguen de un vistazo: `retro` con formas rellenas y sin brillo, `neon` con trazo de 2 y brillo, `clasico` con trazo blanco de 1,5.
- [ ] La skin solo llega a funciones de dibujo: ningún `update`, `split`, `tryShoot`, colisión ni regla de puntos la recibe, y radios, velocidades y `POINTS` no cambian.
- [ ] Cada contraste de las tablas cumple su mínimo, salvo el fallo señalado de `clasico` (texto final sin velo).

**Persistencia**

- [ ] Sin `av_skins`, ASTEROIDS usa `clasico` y el selector lo marca.
- [ ] Tras elegir `neon` y recargar, ASTEROIDS sigue en `neon` y `av_skins` vale `{"asteroids":"neon"}`.
- [ ] Elegir skin en ASTEROIDS no cambia nada en CAÍDA, ARKANOID ni SNAKE, que no muestran selector.
- [ ] Con `av_skins` a `"basura"`, a `{"asteroids":"xyz"}` o a `[]`, ASTEROIDS usa `clasico` y no hay errores en consola.
- [ ] Con `localStorage.setItem` forzado a lanzar, elegir skin la aplica y se mantiene hasta recargar.

**Selector**

- [ ] El selector aparece fuera del CRT, con la leyenda `SKIN`, las opciones CLÁSICO, RETRO y NEON en ese orden y una muestra de colores en cada una.
- [ ] Está activo en todas las fases: `ready`, `playing`, `paused` y `over`.
- [ ] Cambiar de skin jugando aplica la skin en el frame siguiente, no pausa, y al instante flechas y Espacio vuelven a mover y disparar la nave.
- [ ] Cambiar de skin en pausa redibuja el canvas al momento y conserva puntuación, vidas, nivel, posición de la nave y asteroides.
- [ ] Usar el selector con ratón o con teclado (Tab, flechas, Espacio) no empieza ni reanuda la partida, y la página no se desplaza.
- [ ] Con el foco en el selector, P pausa y reanuda; al reanudar, el foco queda en el canvas y Espacio dispara.
- [ ] Un lector de pantalla anuncia el grupo `SKIN` y la opción marcada; el foco de teclado se ve en cada opción.
- [ ] A 375 px de ancho el selector cabe en una fila sin desbordar ni cortar etiquetas.

**Integración**

- [ ] En desarrollo, con Strict Mode, cambiar de skin no crea un segundo bucle ni reinicia la partida.
- [ ] CAÍDA, ARKANOID y SNAKE se siguen jugando igual que antes.
- [ ] `contrato-plataforma.md`, `esqueleto-spec.md` y `CLAUDE.md` describen las 3 skins obligatorias.
- [ ] La consola no muestra errores ni warnings de hidratación.
- [ ] `npm run lint` y `npm run build` terminan sin errores.

## Decisiones

- **Sí:** solo ASTEROIDS en este spec, junto con el sistema. **No:** incluir los otros tres juegos; el encargo nombra solo ASTEROIDS. Irán en specs siguientes que dependen de este.
- **Sí:** `skins` opcional en `GameDefinition`, y el selector solo aparece si está. **No:** obligatorio; obligaría a diseñar ya las paletas de los otros tres juegos.
- **Sí:** `skin` obligatoria en `GameCanvasProps`. Los canvas que aún no tienen skins la reciben y la ignoran, lo que compila sin tocarlos.
- **Sí:** radios nativos en un `<fieldset>`. **No:** botones con `role="radio"`; `GamePlayer` capturaría Espacio y flechas en `ready` y habría que reescribir su manejo. Los radios ya quedan fuera por `isForeignKey`.
- **Sí:** con el foco en el selector, Espacio no empieza la partida. **No:** quitar el foco tras elegir con el ratón; complica distinguir ratón y teclado y rompe el foco visible.
- **Sí:** el listener de P acepta radios. **No:** cambiar `isForeignKey`; lo usan todos los motores.
- **Sí:** selector activo en todas las fases (enmienda tras la implementación). **No:** solo en `ready` y `paused`; el motor ya soporta el cambio en caliente con `setSkin`.
- **Sí:** `retro` como cartucho de consola de 8 bits con asteroides macizos por tamaño. **No:** fósforo monocromo; con un solo color plano relleno, nave y asteroides se confunden, y el vectorial blanco ya es `clasico`.
- **Sí:** en `retro`, partículas sin fundido. **No:** alfa escalonada; más código para algo decorativo.
- **Sí:** `neon` en magenta y cian con trazo 2. **No:** un color por tamaño de asteroide en `neon`; los tamaños ya se distinguen por el radio y bastan dos colores dominantes.
- **Sí:** velo en `retro` (0,8) y `neon` (0,85). Con 0,6 el `GAME OVER` de `neon` caía a 1,94:1 sobre una bala. **No:** añadir velo a `clasico`; cambiaría su aspecto.
- **Sí:** fuente pixel solo en `retro`, resuelta como en CAÍDA. `neon` y `clasico` mantienen `monospace`.
- **Sí:** las muestras del registro se derivan de `ASTEROIDS_SKINS`. **No:** copiar los hex; se desincronizarían.
- **Sí:** mapa en memoria como respaldo de `localStorage`. **No:** perder la elección si no se puede guardar.
- **Sí:** mantener en `clasico` la herencia de `textBaseline = "middle"` que deja el power-up en el HUD. **No:** corregirla; `clasico` debe quedar idéntico.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| `shadowBlur` de `neon` baja los fps con muchos asteroides | Un trazado por color para asteroides y balas; partículas sin brillo. Comprobar con 4 + nivel asteroides grandes partidos. |
| La fuente pixel no ha cargado al primer dibujo de `retro` | El canvas cae en `monospace` ese frame; el siguiente frame o `setSkin` la usa ya cargada. Aceptado, como en CAÍDA. |
| El overlay de pausa de la plataforma (`bg-black/60`, texto `--ink-dim`) baja a 1,83:1 sobre un trazo blanco, también en `clasico` | Fuera de este spec: es de `GamePlayer` y afecta a todos los juegos. Se señala para que decida el usuario. |
| `GAME OVER` de `clasico` sin velo sobre trazos blancos | Señalado como fallo de `clasico`; no se cambia sin decisión del usuario. |
| El hook devuelve `clasico` en la hidratación y luego la skin guardada | El canvas está oculto en `ready`; `setSkin` redibuja sin recrear el motor y no hay mismatch. |
| Dibujar de más en pausa consume `Math.random` (llama del propulsor) | No afecta: el juego no usa semilla y el ranking no depende de la secuencia. |

## Lo que **no** entra en este spec

- Skins de CAÍDA, ARKANOID y SNAKE.
- Skins adicionales, editor de paletas o skins desbloqueables.
- Cambios en el overlay de pausa de la plataforma.
- Corregir el texto final de `clasico` sin velo.
- Tests automatizados.

Cada uno, si llega, va en su propio spec.
