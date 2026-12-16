# SPEC 09 — Juego real SNAKE

> **Estado:** Implementado
> **Depende de:** SPEC 05, SPEC 06, SPEC 07
> **Fecha:** 2026-12-15
> **Objetivo:** Crear SNAKE como juego real de Arcade Vault, con los sprites de frutas de `references/snake-assets/`, partida en el Reproductor y ranking en Supabase, en lugar de la simulación de SERPENTINA.

## Por qué existe este spec

SERPENTINA es una entrada simulada del catálogo, oculta desde SPEC 06 porque no tiene fila en `games`.
No hay código de referencia: las reglas se definen aquí. Solo se parte de una hoja de sprites de frutas.
Sigue el contrato juego ↔ plataforma de SPEC 05, el leaderboard de SPEC 06 y el campo `initialStats` de SPEC 07; aquí solo se detalla lo propio de SNAKE.

Los recortes de `references/snake-assets/sprites.js` son válidos, pero casi todos sus nombres no corresponden al dibujo.
Por ejemplo, `banana` recorta la manzana y `apple` recorta la naranja. Este spec fija los nombres correctos.

## Alcance

**Dentro:**

- Renombrar SERPENTINA a SNAKE: título, id `snake` y URL `/juegos/snake`.
- Reglas y motor en TypeScript, sin React.
- Tablero, serpiente y HUD dibujados en el canvas con la estética neón del Vault.
- Las 22 frutas de la hoja en `public/games/snake/`, con los nombres corregidos.
- Control con flechas y con WASD.
- Componente canvas que monta el motor dentro del CRT.
- Registro de `snake` en `GAME_REGISTRY` con sus controles y 1 vida inicial.
- Fila `snake` en la tabla `games` mediante migración: el juego aparece en el catálogo con ranking real en la ficha y en el Salón.
- Ficha: descripción nueva y etiqueta `TECLADO`.

**Fuera de alcance (para futuros specs):**

- Controles táctiles y gamepad.
- Sonido.
- Obstáculos, bordes que se conectan, varias frutas a la vez y power-ups.
- Frutas con puntos distintos.
- Movimiento interpolado entre casillas.
- Tests automatizados.

## Modelo de datos

### `app/data/games.ts` (modifica)

Cambios en la entrada `serpentina`:

| Campo | Valor |
| --- | --- |
| `id` | `"snake"` |
| `title` | `"SNAKE"` |
| `long` | `"Una serpiente de luz recorre la grilla buscando frutas. Cada bocado la alarga y cada cinco acelera. Un choque contra el muro o contra tu propia cola y se acabó."` |
| `controls` | `"TECLADO"` |

El resto de campos no cambia, incluidos `short` y la clase `cover-snake`.
En `app/data/home.ts`, `"Serpentina"` pasa a `"Snake"`.

### Migración `add_game_snake` (nueva)

```sql
insert into public.games (id, title) values ('snake', 'SNAKE');
```

Sin cambios de esquema. SERPENTINA era simulada: no hay puntuaciones que migrar ni redirect.

### `app/games/snake/rules.ts` (nuevo)

Reglas puras, sin canvas, teclado ni reloj. Permite comprobarlas con una simulación.

```ts
export const COLS = 24;
export const ROWS = 17;

export type Dir = "up" | "down" | "left" | "right";
export interface Cell { col: number; row: number }
export type Outcome = "playing" | "crashed" | "completed";

export interface SnakeState {
  snake: Cell[];       // [0] = cabeza
  dir: Dir;            // dirección del último paso
  turns: Dir[];        // giros pendientes, 2 como máximo
  fruit: Cell | null;  // null solo con el tablero lleno
  fruitSprite: number; // índice en FRUIT_SPRITES
  eaten: number;       // frutas comidas
  score: number;
  level: number;
  outcome: Outcome;
}

export function stepMs(level: number): number; // max(60, 150 − (level − 1) × 10)
export function createSnakeRules(random?: () => number): {
  readonly state: SnakeState;
  turn(dir: Dir): void; // encola un giro
  step(): void;         // avanza una casilla
};
```

### `app/games/snake/sprites.ts` (nuevo)

Carga de `/games/snake/fruits.png` y recortes. Todos usan `y = 136` y `h = 160`, dentro de la fila de pixel art.
No guarda la imagen en una variable de módulo; la recibe y conserva el motor, como en ARKANOID.

`FRUIT_SPRITES` contiene, en este orden:

| # | Nombre correcto | x | w | Nombre en `sprites.js` |
| --- | --- | --- | --- | --- |
| 0 | `apple` | 34 | 110 | `banana` |
| 1 | `banana` | 186 | 150 | `orange` |
| 2 | `pineapple` | 378 | 110 | `grape` |
| 3 | `grape` | 540 | 130 | `garlic` |
| 4 | `pumpkin` | 712 | 130 | `eggplant` |
| 5 | `turnip` | 894 | 110 | `strawberry` |
| 6 | `eggplant` | 1066 | 110 | `cherry` |
| 7 | `strawberry` | 1228 | 130 | `carrot` |
| 8 | `cherry` | 1400 | 130 | `mushroom` |
| 9 | `carrot` | 1582 | 110 | `broccoli` |
| 10 | `mushroom` | 1734 | 150 | `watermelon` |
| 11 | `broccoli` | 1906 | 150 | `pepper` |
| 12 | `watermelon` | 2068 | 170 | `kiwi` |
| 13 | `pepper` | 2250 | 140 | `lemon` |
| 14 | `kiwi` | 2432 | 130 | `peach` |
| 15 | `lemon` | 2604 | 130 | `peanut` |
| 16 | `orange` | 2786 | 110 | `apple` |
| 17 | `peach` | 2948 | 130 | `tomato` |
| 18 | `peanut` | 3110 | 150 | `berries` |
| 19 | `raspberry` | 3302 | 110 | `grapes2` |
| 20 | `tomato` | 3454 | 150 | `pineapple` |
| 21 | `bowl` | 3637 | 130 | `melon` |

### `app/games/snake/engine.ts` (nuevo)

Interfaz `SnakeEngine` con `start`, `pause`, `resume`, `end` y `destroy`, y `createSnakeEngine(canvas, callbacks)`, igual que SPEC 05.
Exporta `CANVAS_WIDTH = 800` y `CANVAS_HEIGHT = 600`.
Estado propio de la instancia: las reglas de la partida, `stepAccum` (ms), la imagen y su estado de carga.

### `app/games/registry.ts` (modifica)

| Teclas | Acción |
| --- | --- |
| `← → ↑ ↓` | MOVER |
| `W A S D` | MOVER |
| `P` | PAUSAR |

`initialStats: { score: 0, lives: 1, level: 1 }`.
`app/games/types.ts`, `app/games/keyboard.ts` y `app/components/GamePlayer.tsx` no cambian.

## Comportamiento

### Reglas del juego

- Tablero de 24 columnas × 17 filas: 408 casillas.
- La serpiente empieza con 3 casillas: cabeza en `(7, 8)` y cuerpo en `(6, 8)` y `(5, 8)`. Avanza hacia la derecha desde el primer momento.
- En cada paso avanza una casilla en su dirección.
- Siempre hay una sola fruta, en una casilla libre elegida al azar con la misma probabilidad.
- El dibujo de la fruta es uno de los 22 al azar y nunca repite el anterior. No afecta a los puntos.
- Al comer, la serpiente crece una casilla en ese mismo paso: la cola no avanza.
- Cada fruta suma `10 × nivel`, con el nivel anterior a contarla.
- El nivel es `floor(frutas / 5) + 1`. No tiene máximo.
- El intervalo entre pasos es `max(60, 150 − (nivel − 1) × 10)` ms. Cambia en el paso siguiente a subir de nivel.
- 1 vida. La partida termina al salir del tablero o al entrar en una casilla ocupada por el cuerpo.
- Entrar en la casilla que la cola deja libre en ese mismo paso no es un choque.
- En el paso del choque la serpiente no se mueve: se queda en su última posición válida.
- Si no queda ninguna casilla libre para la fruta, la partida termina como completada.

| Nivel | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 y siguientes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Intervalo (ms) | 150 | 140 | 130 | 120 | 110 | 100 | 90 | 80 | 70 | 60 |

La puntuación máxima es 166.050: las 405 frutas que caben en el tablero.

### Giros

- Los giros se guardan en una cola de 2 como máximo. Si está llena, la pulsación se descarta.
- Cada paso consume un giro de la cola.
- Un giro se compara con el último de la cola o, si está vacía, con `dir`. Si es la misma dirección o la contraria, se descarta.
- Así, ↑ y ← pulsadas muy seguidas hacen un giro en U en dos pasos, y la serpiente nunca se invierte sobre sí misma.

### Tiempo

- El bucle acumula `dt`, con el tope de 0,05 s de SPEC 05.
- Cuando `stepAccum` alcanza el intervalo, se da un paso y se resta el intervalo. El sobrante se conserva.
- La velocidad no depende de los Hz de la pantalla.

### Dibujo

- Casillas de 30 px. El tablero mide 720×510 y ocupa `x = 40–760`, `y = 60–570`.
- Fondo `--bg` `#0a0a0f`. Cuadrícula tenue y borde del tablero con `--line`.
- Serpiente en `--green` `#00ff88` con brillo. La cabeza se distingue por dos ojos orientados hacia la dirección.
- Tras un choque, la cabeza se pinta en `--magenta` `#ff006e`.
- Fruta centrada en su casilla, sin deformar, con su lado mayor a 28 px.
- La serpiente salta de casilla en casilla, sin interpolación.
- HUD del canvas en la franja `y = 20–50`: `PUNTOS <n>` a la izquierda, `NIVEL <n>` en el centro y `FRUTAS <n>` a la derecha, alineado con los bordes del tablero.
- Textos en la fuente pixel del Vault (`--pixel`), resuelta como en `app/games/caida/engine.ts`.
- Los ajustes finos de brillo, ojos y tamaños de texto se hacen con `/frontend-design`, sin cambiar la paleta.

### Carga de la imagen

- El motor carga la imagen al crearse.
- Si la partida empieza antes de que termine la carga, el canvas muestra `CARGANDO…` y la serpiente no avanza.
- Si la imagen falla, el motor escribe el error en la consola y dibuja la fruta como un círculo magenta. La partida se puede jugar.

### Encaje en el Reproductor

Heredado de SPEC 05: fases `ready`/`playing`/`paused`/`over`, pausa automática, salir de la ruta y JUGAR DE NUEVO.
Lo propio de SNAKE:

- HUD de la plataforma: puntuación = puntos, nivel = nivel y vidas = 1 (`♥`) durante la partida.
- Las vidas pasan a 0 (`—`) al chocar o con FIN. Con el tablero completado se quedan en 1.
- `FRUTAS` solo aparece en el canvas.
- Choque y FIN: overlay `GAME OVER` y `PUNTAJE: <n>`.
- Tablero lleno: overlay `¡COMPLETADO!` y `PUNTAJE: <n>`, y `onGameOver`. El modal sigue diciendo FIN DEL JUEGO.
- La pausa conserva la dirección y `stepAccum`, y vacía la cola de giros.

### Teclado

| Tecla | Acción |
| --- | --- |
| ↑ o W | Girar hacia arriba |
| ↓ o S | Girar hacia abajo |
| ← o A | Girar a la izquierda |
| → o D | Girar a la derecha |
| Espacio | Empezar en `ready`; durante la partida no hace nada |
| P | Pausar y reanudar |

- El motor atiende `SCROLL_KEYS` más `KeyW`, `KeyA`, `KeyS` y `KeyD`. Solo llama a `preventDefault()` en las de `SCROLL_KEYS`.
- Se usa `e.code`: WASD funciona por posición física, también en otros teclados.
- Cada giro es una vez por pulsación: se ignora `e.repeat`.
- Las teclas se ignoran con foco en un campo de texto o con Ctrl, Alt o Meta.

### Leaderboard

Heredado de SPEC 06 sin cambios.
GUARDAR PUNTUACIÓN inserta en `scores` con `game_id: "snake"`, y la ficha y el Salón leen `leaderboard`.
La puntuación es entera y su máximo, 166.050, queda muy lejos de 99.999.999.

## Estructura de archivos

```
app/
  games/
    snake/
      rules.ts                    (nuevo: reglas puras)
      sprites.ts                  (nuevo: recortes y carga de la imagen)
      engine.ts                   (nuevo: bucle, teclado y dibujo)
      SnakeCanvas.tsx             (nuevo, "use client")
    registry.ts                   (modifica: entrada snake)
  data/games.ts                   (modifica: entrada SNAKE)
  data/home.ts                    (modifica: "Serpentina" → "Snake")
public/games/snake/
  fruits.png                      (nuevo: copia de la referencia)
supabase/migrations/<version>_add_game_snake.sql   (nuevo)
app/lib/supabase/database.types.ts                 (regenerado)
```

`references/snake-assets/` no se modifica ni se importa.

## Plan de implementación

1. Renombrar la entrada en `app/data/games.ts` y `app/data/home.ts`. `npx tsc --noEmit` pasa. La home muestra "Snake" en las puntuaciones recientes y el catálogo no cambia, porque `snake` aún no está en `games`.
2. Copiar `fruits.png` a `public/games/snake/`. `/games/snake/fruits.png` responde 200.
3. Crear `rules.ts` con el estado, los giros, los pasos, las frutas, los puntos, los niveles y los dos finales. `npx tsc --noEmit` pasa.
4. Crear `sprites.ts` con los 22 recortes y la carga. `npx tsc --noEmit` pasa.
5. Crear `engine.ts` con el ciclo de vida (`start`, `pause`, `resume`, `end`, `destroy`), el bucle con `stepAccum` y el teclado. `npx tsc --noEmit` pasa.
6. Añadir al motor el dibujo: tablero, serpiente, fruta, HUD, `CARGANDO…` y overlays, con ajustes de `/frontend-design`. `npx tsc --noEmit` pasa.
7. Crear `SnakeCanvas.tsx` con el patrón de `AsteroidsCanvas.tsx` y registrar `snake` en `GAME_REGISTRY` con sus controles e `initialStats`. `npx tsc --noEmit` pasa.
8. Aplicar la migración `add_game_snake` con `apply_migration`, guardar el SQL en `supabase/migrations/` con la versión de `list_migrations` y regenerar `database.types.ts`. `/juegos/snake/jugar` carga la partida real.
9. Ejecutar `npm run lint` y `npm run build`, y corregir lo que falle al recorrer los criterios de aceptación en el navegador.

## Criterios de aceptación

**Catálogo**

- [ ] `npm run build` y `npm run lint` terminan sin errores.
- [ ] `execute_sql` con `select * from games` incluye `snake`, `SNAKE`.
- [ ] Existe `supabase/migrations/<version>_add_game_snake.sql` y su versión coincide con `list_migrations`.
- [ ] `/juegos`, la home y el Salón muestran SNAKE además de ASTEROIDS, CAÍDA y ARKANOID.
- [ ] `/juegos/snake` muestra la etiqueta `TECLADO` y la descripción nueva, sin crédito.
- [ ] `/juegos/serpentina` muestra la página 404 del vault.
- [ ] La home muestra "Snake" en las puntuaciones recientes y no "Serpentina".

**Partida**

- [ ] `/juegos/snake/jugar` muestra los controles y "PULSA ESPACIO PARA EMPEZAR", con 0 puntos, 1 vida y nivel 01.
- [ ] Espacio empieza la partida, y un clic en el CRT también. La serpiente tiene 3 casillas y avanza hacia la derecha.
- [ ] Las cuatro flechas y W, A, S y D giran la serpiente, sin que la página se desplace.
- [ ] Con la serpiente hacia la derecha, ← no hace nada.
- [ ] Con la serpiente hacia la derecha, ↑ y ← pulsadas dentro del mismo paso hacen un giro en U en dos pasos.
- [ ] Comer una fruta alarga la serpiente una casilla y hace aparecer otra fruta en una casilla libre, con un dibujo distinto.
- [ ] Cada una de las 5 primeras frutas suma exactamente 10 puntos; la sexta suma 20.
- [ ] La quinta fruta sube a nivel 02 en ambos HUD, y la serpiente acelera.
- [ ] `stepMs(1)` devuelve 150, `stepMs(10)` devuelve 60 y `stepMs(30)` devuelve 60.
- [ ] Chocar con cualquiera de los cuatro bordes termina la partida.
- [ ] Chocar con el cuerpo termina la partida.
- [ ] En una simulación de `rules.ts`, entrar en la casilla que deja la cola no termina la partida.
- [ ] En una simulación de `rules.ts` que llena el tablero, `outcome` es `"completed"`, `eaten` es 405 y `score` es 166.050.
- [ ] Puntuación y nivel coinciden siempre en el HUD de la plataforma y en el del canvas.
- [ ] Sin comer, 2 s simulados a 60 Hz y a 144 Hz dan el mismo número de pasos, con uno de diferencia como máximo.

**Sprites**

- [ ] Los 22 recortes se ven completos, sin deformar y sin trozos de la fruta vecina.
- [ ] Cada nombre de `FRUIT_SPRITES` corresponde a su dibujo.
- [ ] Con la imagen bloqueada en las DevTools, la partida se juega con círculos magenta.
- [ ] Con la red limitada, el canvas muestra `CARGANDO…` y la serpiente no avanza hasta que carga la imagen.

**Pausa**

- [ ] PAUSA y P detienen el juego y muestran "EN PAUSA"; REANUDAR y P lo continúan desde el mismo punto y en la misma dirección.
- [ ] Cambiar de pestaña o de ventana durante la partida la pausa, y al volver sigue en pausa.
- [ ] Pulsar flechas en pausa no gira la serpiente al reanudar.
- [ ] Tras pulsar REANUDAR con el ratón, Espacio no vuelve a pausar.

**Fin de partida y ranking**

- [ ] Chocar muestra la cabeza en magenta, GAME OVER y `PUNTAJE: <n>` en el canvas, y abre el modal con la misma puntuación.
- [ ] FIN muestra GAME OVER y el modal con la puntuación del momento, también desde la pausa.
- [ ] Con el modal abierto, Espacio no reinicia la partida.
- [ ] Se pueden escribir las letras W, A, S, D y P en el campo del nombre.
- [ ] GUARDAR PUNTUACIÓN crea una fila en `scores` con `game_id = 'snake'`, y no añade nada a `av_scores`.
- [ ] La marca aparece en el ranking de `/juegos/snake` y en la pestaña SNAKE del Salón.
- [ ] JUGAR DE NUEVO empieza al momento una partida con 0 puntos, 1 vida, nivel 01 y 3 casillas.

**Integración**

- [ ] Pulsar SALIR a mitad de partida y volver muestra la pantalla previa con 0 puntos, 1 vida y nivel 01.
- [ ] Tras salir de la ruta, flechas y Espacio vuelven a desplazar la página.
- [ ] En desarrollo, con Strict Mode, hay un solo bucle activo y cada pulsación produce un solo giro.
- [ ] ASTEROIDS, CAÍDA y ARKANOID se siguen jugando, pausando y guardando igual que antes.
- [ ] El canvas llena el CRT sin deformarse a 1280 px y a 375 px de ancho, y ni el HUD del canvas ni los controles de la pantalla previa quedan recortados.
- [ ] La consola no muestra errores ni warnings de hydration.

## Decisiones

- **Sí:** sustituir SERPENTINA y renombrarla a SNAKE. **No:** mantener el nombre SERPENTINA; el usuario pidió SNAKE. **No:** entrada nueva; serían dos juegos casi iguales.
- **Sí:** cambiar también el id. **No:** redirect; la ruta antigua ya daba 404 y no tenía puntuaciones.
- **Sí:** chocar con los bordes. **No:** bordes que se conectan; alargan la partida y quitan tensión.
- **Sí:** 1 vida con `initialStats`, como CAÍDA. **No:** 3 vidas; obliga a decidir cómo reaparece la serpiente y no es la regla clásica.
- **Sí:** 10 × nivel por fruta. **No:** 10 fijos; producen muchos empates. **No:** puntos según la fruta; el ranking dependería del azar.
- **Sí:** subir de nivel cada 5 frutas. **No:** cada 10; la progresión es más lenta. **No:** obstáculos; exigen diseñar niveles.
- **Sí:** mínimo de 60 ms por paso. Por debajo, el margen de reacción es demasiado corto.
- **Sí:** tablero de 24×17 a 30 px. **No:** 17×13 a 40 px; se llena antes. **No:** 36×25 a 20 px; las frutas no se distinguen.
- **Sí:** terminar con `¡COMPLETADO!` al llenar el tablero. **No:** reiniciar la serpiente y seguir; es un caso rarísimo y añade reglas.
- **Sí:** cola de 2 giros. **No:** aplicar solo la última pulsación; se pierden los giros en U rápidos. **No:** cola sin límite; la serpiente seguiría girando después de soltar.
- **Sí:** movimiento por casillas, sin interpolación. Es el aspecto clásico y lo que se ve coincide con las colisiones.
- **Sí:** las 22 frutas al azar, aunque la hoja incluya verduras, una seta, un cacahuete y un bol. **No:** solo frutas; se pierde variedad.
- **Sí:** corregir los nombres de los sprites. **No:** copiar `sprites.js` tal cual; los nombres engañarían a quien lo mantenga.
- **Sí:** copiar `fruits.png` sin recortar. **No:** generar una hoja solo con la fila usada; ahorra parte de los 572 KB, pero añade un paso de edición y cambia las coordenadas.
- **Sí:** estética neón para la serpiente y el tablero. **No:** imitar Google Snake; rompe con el Vault y copia más el original.
- **Sí:** flechas y WASD. **No:** solo flechas.
- **Sí:** no mostrar crédito de los sprites, por decisión del usuario. La recomendación era `SPRITES: GOOGLE SNAKE`.
- **Sí:** sin sonido. No hay archivos de audio. **No:** sintetizarlo con Web Audio; va en otro spec si llega.
- **Sí:** `rules.ts` separado del motor. El final por tablero lleno no se puede comprobar jugando.
- **Sí:** la fila en `games` se inserta después de registrar el juego. **No:** antes; se vería simulado y guardaría en `av_scores`.
- **Sí:** seguir el contrato de SPEC 05 (motor sin React, canvas fino, registro). **No:** reproductor propio ni iframe.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Los sprites son de Google Snake, sin licencia conocida y sin crédito en la ficha | Aceptado para desarrollo. Antes de publicar el sitio, comprobar los derechos o sustituir la imagen; el origen consta en `references/snake-assets/sprites.js`. |
| Las frutas pierden nitidez al reducirlas de 160 px a 28 px | Dibujarlas con `imageSmoothingQuality = "high"` y comprobarlas a 1280 px y 375 px. |
| El brillo (`shadowBlur`) de una serpiente larga baja los fps | Dibujar el cuerpo en un solo trazado, como las piezas de CAÍDA. |
| Con menos de 20 fps, el tope de `dt` ralentiza el juego | Aceptado: es el mismo comportamiento que el resto de juegos. |
| El modal tapa el overlay del canvas | Aceptado como en SPEC 05: el modal muestra la misma puntuación. |
| En móvil la partida empieza con un toque, pero no se puede controlar | Aceptado: la ficha dice `TECLADO`. Los controles táctiles van en otro spec. |

## Lo que **no** entra en este spec

- Controles táctiles y gamepad.
- Sonido.
- Obstáculos, bordes que se conectan, varias frutas a la vez, power-ups y frutas con puntos distintos.
- Movimiento interpolado.
- Selector de dificultad o de tamaño del tablero.
- Crédito de los sprites en la ficha.
- Redirect desde `/juegos/serpentina`.
- Tests automatizados.

Cada uno, si llega, va en su propio spec.
