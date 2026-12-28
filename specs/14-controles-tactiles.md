# SPEC 14 — Controles táctiles

> **Estado:** Implementado
> **Depende de:** SPEC 05, SPEC 07, SPEC 08, SPEC 09
> **Fecha:** 2026-12-22
> **Objetivo:** Poder jugar ASTEROIDS, CAÍDA, ARKANOID y SNAKE en un móvil táctil con un mando virtual junto al canvas, sin cambiar los motores.
> **Revisión 2026-12-22 (durante el paso 6):** el mando sale del canvas, el reproductor táctil oculta navbar y HUD, y la skin pasa a un menú. Cambian Alcance, Comportamiento, Layout, Decisiones y Criterios.

## Por qué existe este spec

Los cuatro juegos reales solo se controlan con teclado (ARKANOID también con ratón). En un móvil se puede empezar la partida tocando el CRT, pero no jugarla.
Los motores ya escuchan `keydown`/`keyup` en `window` (fase de captura) por `e.code`. Un mando que despache esos mismos eventos los controla sin tocar ningún `engine.ts`.

## Alcance

**Dentro:**

- Mando virtual (`TouchPad`): cruceta a la izquierda y rombo de hasta 4 botones a la derecha, fuera del canvas (debajo en vertical, a los lados en horizontal).
- Reproductor táctil a pantalla: sin navbar ni HUD de la plataforma; barra bajo los pads con PAUSA, FIN, SKIN y SALIR.
- Declaración del mando por juego en `GAME_REGISTRY` (campo `touch`), con el mapeo de los 4 juegos.
- Despacho de `KeyboardEvent` sintéticos con pulsación mantenida y autorrepetición.
- Detección de táctil con `(pointer: coarse)`: hook `useCoarsePointer`.
- Pantalla previa en táctil: "TOCA PARA EMPEZAR" y lista de controles del mando.
- CRT que cabe en pantalla en vertical y horizontal, junto con pads y barra.
- Documentación: `CLAUDE.md` y `.claude/skills/add-game/references/contrato-plataforma.md` (campo `touch` obligatorio en juegos nuevos).

**Fuera de alcance (para futuros specs):**

- Gestos en el canvas (swipe, arrastrar la pala de ARKANOID).
- Vibración háptica (`navigator.vibrate`).
- Pantalla completa, bloqueo de orientación o aviso de girar el móvil.
- Mando configurable por el usuario (posición, tamaño, opacidad) o interruptor manual para mostrarlo.
- Cambios en motores, `keyboard.ts` o en el contrato `GameCanvasProps`.
- Controles táctiles para juegos simulados.
- Tests automatizados.

## Modelo de datos

### `app/games/touch.ts` (nuevo)

```ts
export type PadDir = "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight";
export type PadSlot = "top" | "right" | "bottom" | "left"; // posición en el rombo

export interface TouchButton {
  slot: PadSlot;
  label: string; // texto del botón, pixel, mayúsculas
  code: string;  // e.code que despacha, p. ej. "Space", "KeyM", "ArrowUp"
}

export interface TouchControls {
  dpad: PadDir[];                               // flechas visibles de la cruceta
  buttons: TouchButton[];                       // 0–4, slots sin repetir
  controls: { keys: string; action: string }[]; // textos de la pantalla previa en táctil
}

export const REPEAT_DELAY_MS = 200;   // primera repetición
export const REPEAT_INTERVAL_MS = 50; // siguientes
```

- Helpers `pressKey(code, repeat)` y `releaseKey(code)`: `window.dispatchEvent(new KeyboardEvent(type, { code, key, repeat, bubbles: true, cancelable: true }))`. `key` = `code` para flechas, `Space` → `" "` y `KeyM` → `"m"` (mapa pequeño en el archivo).
- El destino es `window`: `isForeignKey` devuelve `false` y los listeners de captura de los motores los reciben.

### `app/games/registry.ts` (modifica)

`GameDefinition` añade `touch?: TouchControls`. Sin `touch`, no hay mando aunque el dispositivo sea táctil.

| Juego | `dpad` | `buttons` (slot · label · code) | `controls` (pantalla previa) |
| --- | --- | --- | --- |
| `asteroids` | ← → ↑ | right · FUEGO · `Space` | ◀ ▶ GIRAR · ▲ ACELERAR · FUEGO DISPARAR · PAUSA PAUSAR |
| `caida` | ← → ↓ | right · ROTAR · `ArrowUp`; bottom · SOLTAR · `Space` | ◀ ▶ MOVER · ▼ BAJAR · ROTAR ROTAR · SOLTAR SOLTAR · PAUSA PAUSAR |
| `arkanoid` | ← → | right · LANZAR · `Space`; top · SONIDO · `KeyM` | ◀ ▶ MOVER · LANZAR LANZAR · SONIDO SONIDO · PAUSA PAUSAR |
| `snake` | ← → ↑ ↓ | ninguno | ◀ ▶ ▲ ▼ MOVER · PAUSA PAUSAR |

"PAUSA" se refiere al botón del HUD, que ya existe.

### `app/lib/use-coarse-pointer.ts` (nuevo)

`useCoarsePointer(): boolean` con `useSyncExternalStore` sobre `matchMedia("(pointer: coarse)")`. Snapshot de servidor `false`: el HTML del servidor es siempre el de escritorio y no hay error de hidratación.

Sin persistencia nueva: nada se guarda en `localStorage`.

## Comportamiento

### Mando (`app/components/TouchPad.tsx`, nuevo)

- Props: `controls: TouchControls` y `active: boolean`. Se monta fuera del CRT: cruceta y rombo son dos elementos que `GamePlayer` coloca en su rejilla (`.touch-stage`). Tocar el canvas no hace nada.
- Siempre montado en el reproductor táctil, para que el CRT no cambie de tamaño. Con `active` = `false` (fuera de `playing`) los botones se ven atenuados y no responden.
- Cruceta: 4 posiciones fijas; solo se pintan las de `dpad`. Rombo: 4 slots fijos; solo se pintan los de `buttons`, en su slot.
- Cada botón: `pointerdown` → `setPointerCapture`, `pressKey(code, false)` y temporizador de autorrepetición (`REPEAT_DELAY_MS`, luego `REPEAT_INTERVAL_MS`, con `repeat: true`). `pointerup`, `pointercancel` y `lostpointercapture` → `releaseKey(code)` y cancela el temporizador.
- Multitáctil: cada botón sigue su propio `pointerId`; se puede mantener ← y pulsar FUEGO a la vez. Deslizar el dedo de una flecha a otra no cambia de flecha (captura del puntero).
- Al pasar a `active` = `false` (la fase deja de ser `playing`) y al desmontar (cambio de ruta): `keyup` de todo lo pulsado y fuera temporizadores.
- `touch-action: none`, `user-select: none`, `-webkit-touch-callout: none` y `contextmenu` cancelado: sin zoom, scroll, selección ni menú al mantener.
- Aspecto: botones con borde y relleno translúcidos (opacidad ~0,6 en reposo, 1 pulsado, ~0,2 inactivo), etiquetas en `font-pixel`. Diseñado con `/frontend-design`: cruceta a la izquierda, rombo a la derecha. Tamaño mínimo de toque 44 × 44 px CSS.

### Por qué funciona sin tocar motores

- ASTEROIDS y ARKANOID mantienen un `Set` de teclas pulsadas: el mando mantiene `keydown` hasta `keyup`. Disparo y lanzamiento ignoran `repeat`.
- CAÍDA mueve y baja con `repeat: true` y rota o suelta solo sin `repeat`: la autorrepetición del mando reproduce la del teclado.
- SNAKE gira solo con `!e.repeat`: cada toque es un giro.
- ARKANOID alterna el sonido con `KeyM` solo sin `repeat`.

### `GamePlayer` (modifica)

- `const coarse = useCoarsePointer()`. Reproductor táctil = `coarse && realGame?.touch`.
- Reproductor táctil:
  - No renderiza el HUD (`.player-hud`) ni el `SkinPicker` en línea: puntuación, vidas y nivel ya los dibuja cada canvas.
  - Rejilla `.touch-stage` con CRT, cruceta, rombo y dos mitades de barra: izquierda PAUSA/REANUDAR y FIN; derecha SKIN (si el juego tiene skins) y SALIR.
  - `<TouchPad controls={realGame.touch} active={phase === "playing"} />`.
  - SKIN abre un menú pequeño con el `SkinPicker` de siempre. Abrirlo jugando pausa la partida; se cierra al elegir, al tocar fuera o con el mismo botón.
  - La navbar se oculta mientras el reproductor táctil está en pantalla: un efecto pone la clase `av-touch-player` en `<html>` y su cleanup la quita (`.av-touch-player .av-nav { display: none }`). No vale `:has()`: Next deja la ruta oculta en el DOM con `<Activity>` al salir. `Nav.tsx` no cambia.
- En `ready` con reproductor táctil: el botón dice "TOCA PARA EMPEZAR" y la lista usa `realGame.touch.controls`; sin `touch`, se mantienen los textos de teclado. Tocar el CRT empieza, como hoy.
- Escritorio (`coarse` = `false`): todo igual que hoy.

### Layout táctil (`app/globals.css`, modifica)

Reglas del reproductor táctil (`.av-player.is-touch`), que solo existe con `coarse`:

- Navbar oculta; `.crt` con menos padding y radio; `.crt-bottom` oculto.
- Vertical: CRT a todo el ancho arriba; debajo, cruceta a la izquierda y rombo a la derecha; debajo de cada uno, su mitad de barra. Sin scroll horizontal.
- Horizontal (`orientation: landscape`): cruceta | CRT | rombo, con cada mitad de barra bajo su pad. El CRT se limita por alto para caber en `100svh` (`max-width: calc(… * 4 / 3)`) y se centra.
- Los selectores nuevos (`.touch-stage`, `.touch-btn`, `.touch-bar`…) viven también en `globals.css`.

## Estructura de archivos

```
app/
  games/
    touch.ts                      (nuevo: tipos, constantes y pressKey/releaseKey)
    registry.ts                   (modifica: touch de los 4 juegos)
  lib/
    use-coarse-pointer.ts         (nuevo)
  components/
    TouchPad.tsx                  (nuevo)
    GamePlayer.tsx                (modifica: mando, textos táctiles)
  globals.css                     (modifica: HUD compacto, CRT en táctil, estilos del mando)
.claude/skills/add-game/references/contrato-plataforma.md  (modifica: campo touch)
CLAUDE.md                         (modifica: línea de controles táctiles)
```

No cambian `engine.ts`, `*Canvas.tsx`, `keyboard.ts`, `types.ts`, `SkinPicker.tsx` ni nada de Supabase.

## Plan de implementación

1. **Tipos y despacho.** Crear `app/games/touch.ts` con tipos, constantes, `pressKey` y `releaseKey`. Comprobar en `/juegos/snake/jugar` (escritorio, jugando) que `pressKey("ArrowUp", false)` desde la consola gira la serpiente. `npx tsc --noEmit` pasa.
2. **Registro.** Añadir `touch?` a `GameDefinition` y las 4 entradas de la tabla. `npx tsc --noEmit` pasa.
3. **Detección.** Crear `app/lib/use-coarse-pointer.ts`. Comprobar en Chrome DevTools (modo dispositivo) que pasa a `true` y en escritorio sigue `false`, sin warnings de hidratación.
4. **Mando.** Crear `TouchPad.tsx` (con `/frontend-design`) y montarlo en `GamePlayer` solo en `playing` y con `coarse`. Comprobar en modo dispositivo que los 4 juegos se juegan con el mando.
5. **Pantalla previa.** Textos "TOCA PARA EMPEZAR" y lista `touch.controls` en táctil.
6. **Layout táctil.** CSS de HUD compacto y CRT en vertical y horizontal. Capturas `.playwright-screenshots/14-tactil-{vertical,horizontal}-{juego}.png` en modo dispositivo.
7. **Documentación.** `CLAUDE.md` (sección Juegos: los reales declaran `touch` y `GamePlayer` muestra el mando con `(pointer: coarse)`) y `contrato-plataforma.md` (campo `touch` en el registro para juegos nuevos).
8. **Cierre.** `npm run lint` y `npm run build`. Prueba en un móvil real por la red local. Recorrer los criterios.

## Criterios de aceptación

**Mando**

- [ ] En un móvil real se juega una partida completa de ASTEROIDS, CAÍDA, ARKANOID y SNAKE solo con el mando y el HUD.
- [ ] Cada juego muestra exactamente las flechas y botones de su fila de la tabla, en su slot.
- [ ] Mantener ← en ASTEROIDS gira mientras dura el toque y para al soltar; pulsar FUEGO a la vez dispara.
- [ ] Mantener ◀ en CAÍDA mueve una casilla y, tras ~200 ms, repite; ROTAR mantenido rota una sola vez.
- [ ] Cada toque de flecha en SNAKE gira una vez.
- [ ] SONIDO en ARKANOID alterna el sonido una vez por toque.
- [ ] Al pausar con el dedo sobre una flecha, al reanudar la nave o la pala no siguen moviéndose solas.
- [ ] Mantener un botón no hace zoom, ni scroll, ni selecciona texto, ni abre menú contextual.
- [ ] Tocar el canvas no tiene efecto; ningún botón del mando queda encima del canvas.
- [ ] En `ready`, `paused` y `over` el mando se ve atenuado y no responde; el CRT no cambia de tamaño al empezar ni al pausar.
- [ ] En táctil no se ven navbar ni HUD; la barra bajo los pads tiene PAUSA/REANUDAR, FIN, SKIN (si hay skins) y SALIR, y funcionan.
- [ ] SKIN abre el menú; jugando, abrirlo pausa; elegir una skin la aplica y cierra el menú.

**Detección y textos**

- [ ] En escritorio con ratón no aparece el mando y la pantalla previa dice "PULSA ESPACIO PARA EMPEZAR" con las teclas de siempre.
- [ ] En táctil la pantalla previa dice "TOCA PARA EMPEZAR" y lista `touch.controls`; tocar el CRT empieza.
- [ ] La consola no muestra errores ni warnings de hidratación en escritorio ni en táctil.

**Layout**

- [ ] En vertical (412 × 915, modo dispositivo) CRT, mando y barra se ven en una pantalla, sin scroll.
- [ ] En horizontal (915 × 412) CRT, mando y barra caben en la altura visible.
- [ ] En escritorio el reproductor se ve igual que antes (capturas comparables).

**Integración**

- [ ] No cambia ningún `engine.ts` ni `*Canvas.tsx` (`git diff --stat`).
- [ ] Con Strict Mode, el mando no duplica pulsaciones (un toque en SNAKE = un giro).
- [ ] `npm run lint` y `npm run build` terminan sin errores.

## Decisiones

- **Sí:** mando virtual. **No:** gestos en el canvas; imprecisos para ASTEROIDS y CAÍDA.
- **Sí:** `KeyboardEvent` sintéticos en `window`. **No:** API táctil en el contrato; tocaría los 4 motores y `types.ts` sin ganar nada.
- **Sí:** autorrepetición propia en todos los botones, imitando al teclado. **No:** flag `repeat` por botón; los motores ya filtran `e.repeat` donde importa.
- **Sí:** `(pointer: coarse)`. **No:** por ancho de pantalla, que mostraría el mando en una ventana estrecha de escritorio. **No:** interruptor manual; se deja para otro spec.
- **Sí:** fuera del canvas (debajo en vertical, a los lados en horizontal). **No:** superpuesto; el pulgar y los botones tapan el juego. *(Revisado: el spec aprobado decía lo contrario.)*
- **Sí:** sin navbar ni HUD en táctil, con PAUSA, FIN, SKIN y SALIR en una barra bajo los pads. Libera alto para el CRT y el HUD ya lo pinta el canvas.
- **Sí:** skin en un menú (botón SKIN). **No:** selector en línea; ocupa alto que necesita el CRT.
- **Sí:** mando siempre montado, activo solo en `playing` y atenuado fuera. **No:** montarlo solo en `playing`; el CRT cambiaría de tamaño al empezar o pausar.
- **Sí:** ARKANOID solo con mando. **No:** arrastrar la pala; exigiría pointer events en el motor.
- **Sí:** rombo con slots fijos y solo los botones declarados. **No:** 4 botones siempre, con huecos deshabilitados.
- **Sí:** `controls` táctiles explícitos por juego. **No:** derivarlos de `dpad` y `buttons`; ASTEROIDS da acciones distintas a ← → y a ↑.
- **Sí:** snapshot de servidor `false`. Evita desajustes de hidratación; en táctil el mando aparece tras hidratar.
- **No:** vibración háptica; Safari iOS no la soporta.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Sin navbar en táctil no se ve la navegación del sitio | SALIR en la barra vuelve a la ficha del juego, que sí tiene navbar. |
| Un `pointerup` perdido deja una tecla pulsada | `pointercancel`, `lostpointercapture` y desmontaje liberan todo. |
| Tablets o portátiles táctiles con `pointer: coarse` y teclado | El teclado sigue funcionando; el mando solo se superpone. Se acepta. |
| `100svh` y barra del navegador en móvil | `svh` es la altura con barras visibles; el CRT nunca queda más alto que lo visible. |
| Motores futuros que comprueben `e.isTrusted` | Ninguno lo hace hoy; se documenta en `contrato-plataforma.md`. |
| PAUSA y FIN del HUD no responden a un segundo dedo mientras otro mantiene un botón del mando: el navegador solo genera `click` para el puntero primario | Se acepta como limitación: hay que levantar el dedo antes de tocar PAUSA. La pausa por `blur` o pestaña oculta sí suelta las teclas con el dedo puesto. Se revisará tras la prueba en un móvil real. |

## Lo que **no** entra en este spec

- Gestos, arrastre de la pala y vibración.
- Pantalla completa u orientación forzada.
- Mando configurable o interruptor manual.
- Cambios en motores o en el contrato de juego.
- Tests automatizados.

Cada uno, si llega, va en su propio spec.
