# SPEC 08 — Juego real ARKANOID

> **Estado:** Aprobado
> **Depende de:** SPEC 05, SPEC 06
> **Fecha:** 2026-12-15
> **Objetivo:** Portar el juego de bloques de `references/started-games/04-arkanoid/` como ARKANOID, juego real de Arcade Vault con partida en el Reproductor y ranking en Supabase, en lugar de la simulación de BLOQUE BUSTER.

## Por qué existe este spec

BLOQUE BUSTER es una entrada simulada del catálogo, oculta desde SPEC 06 porque no tiene fila en `games`.
La referencia es un juego completo de pala, bola y bloques en canvas y JavaScript sin dependencias.
Sigue el contrato juego ↔ plataforma de SPEC 05 y el leaderboard de SPEC 06; aquí solo se detalla lo propio de ARKANOID.
Es el primer juego del Vault con ratón, sprites y sonido.

La referencia tiene tres problemas para un ranking, y este spec los corrige:

- Termina en el nivel 5 con un máximo de 2.080 puntos, así que todos los que la completan empatan.
- La bola lleva siempre el mismo ángulo: la pala evita perderla, pero no permite apuntar.
- El resultado depende de los Hz. En una simulación con la bola siempre devuelta, el nivel 1 se completa en 36 s a 60 Hz y en 102 s a 144 Hz.

## Alcance

**Dentro:**

- Renombrar BLOQUE BUSTER a ARKANOID: título, id `arkanoid` y URL `/juegos/arkanoid`.
- Motor en TypeScript, sin React, con las reglas de la referencia salvo las diferencias listadas.
- Niveles en bucle con velocidad creciente.
- Control con teclado y con ratón.
- Sprites y sonidos de la referencia en `public/games/arkanoid/`.
- Tecla M para silenciar y activar el sonido.
- Componente canvas que monta el motor dentro del CRT.
- Registro de `arkanoid` en `GAME_REGISTRY` con sus controles.
- Fila `arkanoid` en la tabla `games` mediante migración: el juego aparece en el catálogo con ranking real en la ficha y en el Salón.
- Ficha: descripción nueva, etiqueta `TECLADO / RATÓN` y crédito al autor de los sprites.

**Fuera de alcance (para futuros specs):**

- Controles táctiles y gamepad.
- Power-ups, bloques de varios golpes y enemigos.
- Patrones de nivel nuevos y vidas extra.
- Estética neón para el juego.
- Control de volumen, preferencia de sonido guardada y sonido en otros juegos.
- Escape como tecla de pausa.
- Redirect desde `/juegos/bloque-buster`.
- Tests automatizados.

## Modelo de datos

### `app/data/games.ts` (modifica)

Campo nuevo, opcional, en `Game`:

```ts
credits?: string; // crédito de assets de terceros; si falta, la ficha no muestra nada
```

Cambios en la entrada `bloque-buster`:

| Campo | Valor |
| --- | --- |
| `id` | `"arkanoid"` |
| `title` | `"ARKANOID"` |
| `long` | `"Mueve la pala y rebota la bola para romper muros de bloques de colores. Cinco patrones que se repiten cada vez más rápido. Apunta con el borde de la pala y no dejes caer la bola."` |
| `controls` | `"TECLADO / RATÓN"` |
| `credits` | `"SPRITES: PETRAHEIM"` |

El resto de campos no cambia, incluida la clase `cover-bricks`.
Los comentarios de `Game` que usan `"bloque-buster"` como ejemplo pasan a `"arkanoid"`.
En `app/data/home.ts`, `"Bloque Buster"` pasa a `"Arkanoid"`.

### Migración `add_game_arkanoid` (nueva)

```sql
insert into public.games (id, title) values ('arkanoid', 'ARKANOID');
```

Sin cambios de esquema. BLOQUE BUSTER era simulado: no hay puntuaciones que migrar ni redirect.

### `app/games/arkanoid/levels.ts` (nuevo)

Port de `levels.js`. Contiene los 5 patrones, sin cambios, y la función de velocidad.

```ts
type BlockColor = "gray" | "red" | "yellow" | "cyan" | "magenta" | "hotpink" | "green";
interface BlockDef { col: number; row: number; color: BlockColor }

export const PATTERNS: readonly (readonly BlockDef[])[]; // 5 patrones: 60, 40, 30, 39 y 39 bloques
export function patternFor(level: number): readonly BlockDef[]; // PATTERNS[(level - 1) % 5]
export function speedFor(level: number): number;                // factor de velocidad
```

### `app/games/arkanoid/sprites.ts` (nuevo)

Port de `assets/spritesheet.js`: coordenadas de pala, bola, bloques y explosiones, y carga de la imagen.
No guarda la imagen en una variable de módulo; la recibe y conserva el motor.

### `app/games/arkanoid/engine.ts` (nuevo)

Interfaz `ArkanoidEngine` con `start`, `pause`, `resume`, `end` y `destroy`, y `createArkanoidEngine(canvas, callbacks)`, igual que SPEC 05.
Exporta `CANVAS_WIDTH = 800` y `CANVAS_HEIGHT = 600`.

Estado propio de la instancia:

```ts
type Block = { x: number; y: number; color: BlockColor; alive: boolean };
type Ball = { x: number; y: number; vx: number; vy: number; stuck: boolean }; // stuck = pegada a la pala
type Explosion = { x: number; y: number; color: BlockColor; elapsed: number }; // ms
// paddleX, ball, blocks, explosions, score, lives, level, accumulator (s), muted
```

### `app/games/registry.ts` (modifica)

| Teclas | Acción |
| --- | --- |
| `← → RATÓN` | MOVER |
| `ESPACIO CLIC` | LANZAR |
| `M` | SONIDO |
| `P` | PAUSAR |

No declara `initialStats`: usa el valor por defecto `{ score: 0, lives: 3, level: 1 }`.
`app/games/types.ts`, `app/games/keyboard.ts` y `app/components/GamePlayer.tsx` no cambian.

## Comportamiento

### Reglas del juego

Estas constantes y reglas se copian de la referencia sin cambios:

- Canvas lógico de 800×600.
- Pala de 81×14 en `y = 560`, a 400 px/s con teclado. Empieza centrada y no sale del canvas.
- Bola de 16×16. La velocidad base del saque es `vx = 200`, `vy = −300` (rapidez de unos 360,6 px/s).
- Bloques de 64×24 en una rejilla de 10×6 con origen en `(80, 80)`.
- La bola rebota en las paredes izquierda, derecha y superior.
- La pala devuelve la bola si baja, se solapa en horizontal y su borde inferior está entre `y = 560` y `y = 582`.
- Cada bloque se rompe con un golpe y suma 10 puntos, en cualquier nivel.
- 3 vidas. Se pierde una cuando la bola pasa de `y = 600`.
- Romper todos los bloques sube un nivel. Las vidas y la puntuación se conservan.
- Explosión de 4 frames y 150 ms en el lugar del bloque. La del bloque gris usa los frames rojos.

Hay nueve diferencias con la referencia:

1. **Niveles en bucle.** No hay victoria: tras el nivel 5 viene el 6 con el patrón 1, y así sucesivamente. La partida solo acaba al perder las 3 vidas o con FIN.
2. **Velocidad a partir del nivel 6.** Crece un 10 % por nivel, con tope de ×2.
3. **Ángulo según el impacto en la pala.** La referencia solo invierte `vy`.
4. **Rebote según el lado del bloque.** La referencia siempre invierte `vy`.
5. **Saque manual.** La bola espera pegada a la pala. En la referencia sale sola.
6. **Paso de física fijo**, en lugar de un paso por frame.
7. **Sin pausa propia, Escape ni selector de nivel.** La pausa la da el Reproductor.
8. **Sonido silenciable** con M.
9. **Overlay final** con `GAME OVER` y `PUNTAJE: <n>`, sin overlay de victoria.

### Velocidad por nivel

| Nivel | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 y siguientes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Factor | 1,00 | 1,10 | 1,21 | 1,33 | 1,46 | 1,61 | 1,77 | 1,95 | 2,00 |

Los niveles 1–5 usan los valores de la referencia. Desde el 6, `min(2, 1.1 ** (nivel − 1))`.
El factor multiplica la velocidad de la bola; la de la pala no cambia.

### Saque

- La bola se pega al centro de la pala al empezar la partida, al perder una vida y al cambiar de nivel.
- Mientras está pegada, sigue a la pala.
- Espacio o clic izquierdo en el canvas la lanza con `vx = 200` y `vy = −300` por el factor del nivel.
- Con la bola en juego, Espacio y clic no hacen nada.

### Rebote en la pala

- Desvío = distancia entre los centros de bola y pala, dividida entre `(81 + 16) / 2` y limitada a `[−1, 1]`.
- Ángulo respecto a la vertical = desvío × 60°. En el centro sale vertical; en los extremos, a 60°.
- La rapidez no cambia con el rebote: siempre es 360,6 px/s por el factor del nivel.

### Rebote en los bloques

- Como máximo se rompe un bloque por paso de física. Si la bola toca varios, cuenta el de mayor área de solape.
- El lado golpeado es el del eje con menor penetración. En caso de empate, el vertical.
- Golpe lateral: cambia `vx`. Golpe superior o inferior: cambia `vy`.
- La bola se recoloca fuera del bloque y su velocidad apunta hacia fuera de ese lado. Así no atraviesa el bloque vecino en el paso siguiente.

### Tiempo

- El bucle acumula `dt`, con el tope de 0,05 s de SPEC 05, y avanza la física en pasos fijos de 1/240 s.
- El sobrante queda en `accumulator` para el frame siguiente.
- A la velocidad máxima, unos 721 px/s, la bola avanza unos 3 px por paso.

### Dibujo y sprites

- Fondo negro y sprites de `spritesheet-breakout.png` con las coordenadas de la referencia.
- El motor carga la imagen al crearse.
- Si la partida empieza antes de que termine la carga, el canvas muestra `CARGANDO…` y la física no avanza.
- Si la imagen falla, el motor escribe el error en la consola y dibuja pala, bola y bloques como rectángulos de color. La partida se puede jugar.

### Sonido

| Evento | Archivo |
| --- | --- |
| Rebote en pared o pala | `ball-bounce.mp3` |
| Bloque roto | `break-sound.mp3` |

- Los sonidos se pueden solapar, como en la referencia.
- Empieza activado. M lo silencia o lo activa, también el sonido que esté en curso.
- Con el sonido silenciado, el HUD del canvas muestra `SIN SONIDO`.
- `pause`, `end`, `destroy` y el fin de partida cortan los sonidos en curso.
- El silencio se conserva tras JUGAR DE NUEVO y se pierde al salir de la ruta. No se guarda en `localStorage`.
- Si el navegador rechaza `play()`, el error se ignora y la partida sigue.

### Encaje en el Reproductor

Heredado de SPEC 05: fases `ready`/`playing`/`paused`/`over`, pausa automática, salir de la ruta y JUGAR DE NUEVO.
Lo propio de ARKANOID:

- HUD de la plataforma: puntuación = puntos, vidas = vidas y nivel = nivel sin reiniciar en cada vuelta (6, 7…).
- HUD del canvas: `SCORE  <n>` a la izquierda, `NIVEL <n>` en el centro y una bola por vida a la derecha.
- El HUD del canvas ocupa la franja `y = 20–60` y deja 24 px de margen lateral, por las esquinas del CRT.
- `SIN SONIDO` va debajo de `SCORE`.
- La pausa conserva la posición, la velocidad y el estado de saque de la bola.

### Controles

| Entrada | Acción |
| --- | --- |
| ← → | Mover la pala mientras se mantiene |
| Ratón sobre el canvas | Centrar la pala en el cursor |
| Espacio | Lanzar la bola (una vez por pulsación); empezar en `ready` |
| Clic izquierdo en el canvas | Lanzar la bola; empezar en `ready` |
| M | Silenciar y activar el sonido (una vez por pulsación) |
| P | Pausar y reanudar |

- El motor atiende `SCROLL_KEYS` más `KeyM`. Solo llama a `preventDefault()` en las de `SCROLL_KEYS`.
- Las teclas se ignoran con foco en un campo de texto o con Ctrl, Alt o Meta.
- La posición del ratón se escala con `(clientX − rect.left) × 800 / rect.width`.
- El ratón usa `mousemove` y `mousedown` en el canvas. Se añaden y se quitan junto con los listeners de teclado.
- Se usa `mousedown` y no `click`: el clic que empieza la partida ya ha pasado esa fase y no lanza la bola.
- El Espacio que empieza la partida tampoco la lanza.
- Si el cursor sale del canvas, la pala se queda donde estaba.
- Con teclado y ratón a la vez, manda el último que actúa.

### Ficha

Si el juego tiene `credits`, `app/juegos/[id]/page.tsx` lo muestra debajo de la descripción, en texto pequeño y tenue.
Los juegos sin `credits` no cambian.

### Leaderboard

Heredado de SPEC 06 sin cambios.
GUARDAR PUNTUACIÓN inserta en `scores` con `game_id: "arkanoid"`, y la ficha y el Salón leen `leaderboard`.
La puntuación es entera y cada vuelta de 5 niveles suma 2.080 puntos, muy lejos del máximo de 99.999.999.

## Estructura de archivos

```
app/
  games/
    arkanoid/
      levels.ts                   (nuevo: port de levels.js)
      sprites.ts                  (nuevo: port de spritesheet.js)
      engine.ts                   (nuevo: port de game.js)
      ArkanoidCanvas.tsx          (nuevo, "use client")
    registry.ts                   (modifica: entrada arkanoid)
  data/games.ts                   (modifica: entrada ARKANOID y campo credits)
  data/home.ts                    (modifica: "Bloque Buster" → "Arkanoid")
  juegos/[id]/page.tsx            (modifica: muestra credits)
public/games/arkanoid/
  spritesheet-breakout.png        (nuevo: copia de la referencia)
  ball-bounce.mp3                 (nuevo: copia de la referencia)
  break-sound.mp3                 (nuevo: copia de la referencia)
supabase/migrations/<version>_add_game_arkanoid.sql   (nuevo)
app/lib/supabase/database.types.ts                    (regenerado)
```

`references/started-games/04-arkanoid/` no se modifica ni se importa.

## Plan de implementación

1. Renombrar la entrada en `app/data/games.ts` y `app/data/home.ts`, y añadir `credits`. `npx tsc --noEmit` pasa. La home muestra "Arkanoid" en las puntuaciones recientes y el catálogo no cambia, porque `arkanoid` aún no está en `games`.
2. Mostrar `credits` en `app/juegos/[id]/page.tsx`, con `/frontend-design`. Las fichas de ASTEROIDS y CAÍDA se ven igual.
3. Copiar los tres assets a `public/games/arkanoid/`. `/games/arkanoid/spritesheet-breakout.png` responde 200.
4. Crear `levels.ts` y `sprites.ts`. `npx tsc --noEmit` pasa y los patrones tienen 60, 40, 30, 39 y 39 bloques.
5. Crear `engine.ts` con el estado, el paso fijo, la pala, el saque, los rebotes, los puntos, las vidas y los niveles. `npx tsc --noEmit` pasa.
6. Añadir al motor el ciclo de vida (`start`, `pause`, `resume`, `end`, `destroy`), el bucle y la entrada de teclado y ratón. `npx tsc --noEmit` pasa.
7. Añadir al motor el dibujo: carga de sprites, bloques, explosiones, HUD, `CARGANDO…` y overlay final. `npx tsc --noEmit` pasa.
8. Añadir al motor los sonidos y la tecla M. `npx tsc --noEmit` pasa.
9. Crear `ArkanoidCanvas.tsx` con el patrón de `AsteroidsCanvas.tsx` y registrar `arkanoid` en `GAME_REGISTRY`. `npx tsc --noEmit` pasa.
10. Aplicar la migración `add_game_arkanoid` con `apply_migration`, guardar el SQL en `supabase/migrations/` con la versión de `list_migrations` y regenerar `database.types.ts`. `/juegos/arkanoid/jugar` carga la partida real.
11. Ejecutar `npm run lint` y `npm run build`, y corregir lo que falle al recorrer los criterios de aceptación en el navegador.

## Criterios de aceptación

**Catálogo**

- [ ] `npm run build` y `npm run lint` terminan sin errores.
- [ ] `execute_sql` con `select * from games` incluye `arkanoid`, `ARKANOID`.
- [ ] Existe `supabase/migrations/<version>_add_game_arkanoid.sql` y su versión coincide con `list_migrations`.
- [ ] `/juegos`, la home y el Salón muestran ARKANOID además de ASTEROIDS y CAÍDA.
- [ ] `/juegos/arkanoid` muestra la etiqueta `TECLADO / RATÓN`, la descripción nueva y `SPRITES: PETRAHEIM`.
- [ ] `/juegos/asteroids` y `/juegos/caida` no muestran ningún crédito.
- [ ] `/juegos/bloque-buster` muestra la página 404 del vault.
- [ ] La home muestra "Arkanoid" en las puntuaciones recientes y no "Bloque Buster".

**Partida**

- [ ] `/juegos/arkanoid/jugar` muestra los controles y "PULSA ESPACIO PARA EMPEZAR", con 0 puntos, 3 vidas y nivel 01.
- [ ] Espacio empieza la partida sin lanzar la bola. Un clic en el CRT también la empieza, sin lanzarla.
- [ ] La bola pegada sigue a la pala; Espacio la lanza, y un clic izquierdo en el canvas también.
- [ ] ← y → mueven la pala mientras se mantienen, sin que la página se desplace y sin que la pala salga del canvas.
- [ ] Al mover el ratón sobre el canvas, el centro de la pala queda bajo el cursor a 1280 px y a 768 px de ancho de ventana.
- [ ] Romper un bloque suma exactamente 10 puntos en el nivel 1 y en el nivel 6.
- [ ] Al romper un bloque se ve la explosión en su lugar.
- [ ] Un golpe en el centro de la pala devuelve la bola en vertical; en un extremo, a 60° hacia ese lado.
- [ ] La rapidez de la bola es la misma antes y después de rebotar en la pala.
- [ ] Un golpe en el lateral de un bloque invierte la dirección horizontal y conserva la vertical.
- [ ] Un golpe por debajo entre dos bloques contiguos rompe uno solo y la bola baja.
- [ ] Perder la bola resta una vida en ambos HUD y deja la bola pegada a la pala.
- [ ] Romper los 60 bloques del nivel 1 pasa a nivel 02 en ambos HUD, con el patrón de pirámide, la bola pegada y la velocidad en ×1,10.
- [ ] Completar el nivel 5 pasa al nivel 06 con el patrón del nivel 1 y velocidad ×1,61, sin terminar la partida.
- [ ] `speedFor(9)` y `speedFor(20)` devuelven 2.
- [ ] Puntuación, vidas y nivel coinciden siempre en el HUD de la plataforma y en el del canvas.
- [ ] Con el mismo saque y la pala quieta, 10 s simulados a 60 Hz y a 144 Hz rompen los mismos bloques en el mismo orden, con un paso de física de diferencia como máximo.
- [ ] Escape no hace nada y no hay forma de saltar de nivel.

**Sprites y sonido**

- [ ] Pala, bola y bloques usan los sprites de `public/games/arkanoid/`.
- [ ] Con la imagen bloqueada en las DevTools, la partida se juega con rectángulos de color.
- [ ] Con la red limitada, el canvas muestra `CARGANDO…` y la pala no se mueve hasta que carga la imagen.
- [ ] Rebotar en pared o pala reproduce `ball-bounce.mp3`; romper un bloque reproduce `break-sound.mp3`.
- [ ] M silencia el juego y muestra `SIN SONIDO`; M otra vez lo activa y quita el texto.
- [ ] El silencio sigue tras JUGAR DE NUEVO y se pierde al salir de la ruta y volver.
- [ ] En pausa y tras el fin de partida no suena nada.

**Pausa**

- [ ] PAUSA y P detienen el juego y muestran "EN PAUSA"; REANUDAR y P lo continúan desde el mismo punto.
- [ ] Cambiar de pestaña o de ventana durante la partida la pausa, y al volver sigue en pausa.
- [ ] Pausar con ← pulsada, soltarla y reanudar no deja la pala moviéndose.
- [ ] Mover el ratón en pausa no mueve la pala.
- [ ] Tras pulsar REANUDAR con el ratón y la bola pegada, Espacio la lanza y no vuelve a pausar.

**Fin de partida y ranking**

- [ ] Perder la tercera vida muestra GAME OVER y `PUNTAJE: <n>` en el canvas y abre el modal con la misma puntuación.
- [ ] FIN hace lo mismo con la puntuación del momento, también desde la pausa.
- [ ] Con el modal abierto, Espacio no reinicia la partida.
- [ ] Se pueden escribir las letras M y P en el campo del nombre.
- [ ] GUARDAR PUNTUACIÓN crea una fila en `scores` con `game_id = 'arkanoid'`, y no añade nada a `av_scores`.
- [ ] La marca aparece en el ranking de `/juegos/arkanoid` y en la pestaña ARKANOID del Salón.
- [ ] JUGAR DE NUEVO empieza al momento una partida con 0 puntos, 3 vidas, nivel 01, 60 bloques y la bola pegada a la pala centrada.

**Integración**

- [ ] Pulsar SALIR a mitad de partida y volver muestra la pantalla previa con 0 puntos, 3 vidas y nivel 01.
- [ ] Tras salir de la ruta, flechas y Espacio vuelven a desplazar la página.
- [ ] En desarrollo, con Strict Mode, hay un solo bucle activo y cada pulsación produce una sola acción.
- [ ] ASTEROIDS y CAÍDA se siguen jugando, pausando y guardando igual que antes.
- [ ] El canvas llena el CRT sin deformarse a 1280 px y a 375 px de ancho, y ni el HUD del canvas ni los controles de la pantalla previa quedan recortados.
- [ ] La consola no muestra errores ni warnings de hydration.

## Decisiones

- **Sí:** sustituir BLOQUE BUSTER y renombrarlo a ARKANOID, por decisión del usuario. **No:** mantener el nombre BLOQUE BUSTER, que era la recomendación. **No:** una novena entrada; serían dos juegos casi iguales.
- **Sí:** cambiar también el id. **No:** redirect; la ruta antigua ya daba 404 y no tenía puntuaciones.
- **Sí:** niveles en bucle. **No:** terminar en el nivel 5; todos los que lo completan empatarían a 2.080 puntos. **No:** bonus por vidas; reduce los empates, pero no los elimina.
- **Sí:** +10 % por nivel con tope ×2. **No:** sin tope; acaba siendo injugable con la pala a 400 px/s. **No:** fija en ×1,46; las partidas podrían no acabar.
- **Sí:** 10 puntos por bloque en todos los niveles, como la referencia. **No:** multiplicar por nivel; nadie lo pidió.
- **Sí:** ángulo según el impacto en la pala. **No:** invertir solo `vy`; el jugador apenas influye en el resultado.
- **Sí:** máximo de 60° respecto a la vertical. Evita trayectorias casi horizontales que alargan la partida.
- **Sí:** rebote según el lado del bloque. **No:** invertir siempre `vy`; con ángulos abiertos los golpes laterales se verían erróneos.
- **Sí:** saque manual con Espacio o clic. **No:** saque automático, ni inmediato ni tras 1 s; el jugador no elige el momento.
- **Sí:** paso fijo de 1/240 s. **No:** un paso por frame con `dt`; las colisiones dependen del tamaño del paso y cambian con los Hz.
- **Sí:** teclado y ratón, como la referencia. **No:** solo teclado; pierde su control principal.
- **Sí:** aceptar que el ratón mueva la pala más rápido que el teclado. Ocurre igual en la referencia.
- **Sí:** sprites de la referencia con crédito visible en la ficha, porque su autor lo pide. **No:** estética neón; obligaría a rediseñar bloques, pala y explosión.
- **Sí:** `credits` como campo de `Game`. **No:** escribirlo en `long`; mezcla descripción y autoría.
- **Sí:** rectángulos de color si falla la imagen. **No:** bloquear la partida; los sprites no afectan a las reglas.
- **Sí:** sonido con tecla M. **No:** sonido sin control, ni dejarlo para otro spec. **No:** guardar la preferencia; ningún juego persiste nada fuera de `scores`.
- **Sí:** M dentro del motor. **No:** ampliar `GamePlayer`; es el único juego con sonido.
- **Sí:** conservar el HUD del canvas, como ASTEROIDS, aunque duplique datos.
- **Sí:** quitar la pausa, Escape y el selector de nivel de la referencia. Saltar de nivel altera las puntuaciones, y Escape cambiaría la pausa de todos los juegos.
- **Sí:** la fila en `games` se inserta después de registrar el juego. **No:** antes; se vería simulado y guardaría en `av_scores`.
- **Sí:** seguir el contrato de SPEC 05 (motor sin React, canvas fino, registro). **No:** reproductor propio ni iframe.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| ARKANOID es una marca registrada | Aceptado por decisión del usuario. Antes de publicar el sitio, revisar el nombre; cambiar el título es barato, y cambiar el id exige migrar `scores`. |
| La referencia no indica la licencia de los sprites ni de los sonidos | El crédito a Petraheim cubre lo que pide el PNG. Antes de publicar el sitio, comprobar las licencias. |
| La bola queda en un recorrido que no toca bloques | El jugador puede cambiar el ángulo en cada golpe de pala. FIN siempre está disponible. |
| El navegador bloquea el audio | El primer sonido llega tras Espacio o clic. Si aun así se rechaza, se ignora. |
| Muchos sonidos solapados con `cloneNode()` acumulan elementos de audio | Soltar cada copia al terminar (`ended`) y al cortar. |
| Con el paso fijo y sin interpolación, el movimiento puede verse irregular a 144 Hz | El error es de un paso, unos 3 px a velocidad máxima. Comprobarlo si hay pantalla disponible. |
| El modal tapa el GAME OVER del canvas | Aceptado como en SPEC 05: el modal muestra la misma puntuación. |
| En móvil un toque mueve la pala y lanza la bola, pero no permite jugar bien | Aceptado: la ficha dice `TECLADO / RATÓN`. Los controles táctiles van en otro spec. |

## Lo que **no** entra en este spec

- Controles táctiles y gamepad.
- Power-ups, bloques de varios golpes, enemigos, patrones nuevos y vidas extra.
- Estética neón.
- Control de volumen, preferencia de sonido guardada y sonido en otros juegos.
- Escape como tecla de pausa.
- Redirect desde `/juegos/bloque-buster`.
- Tests automatizados.

Cada uno, si llega, va en su propio spec.
