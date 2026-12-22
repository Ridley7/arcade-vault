# SPEC NN — Juego real RANARIA

> **Estado:** Borrador
> **Depende de:** SPEC 05, SPEC 06
> **Fecha:** 2026-12-17
> **Tema de la jam:** RANARIA, juego elegido por el usuario (cruce tipo Frogger)
> **Orden en la jam:** 1 de 3
> **Objetivo:** Crear RANARIA como juego real de Arcade Vault, con gráficos dibujados por código, partida en el Reproductor y ranking en Supabase, en lugar de la simulación del mismo id.

## Por qué existe este spec

RANARIA es una entrada simulada del catálogo, oculta desde SPEC 06 porque no tiene fila en `games`.
No hay código de referencia: las reglas se definen aquí, a partir de la descripción aceptada por el usuario.
Sería el primer juego del Vault de cruzar esquivando obstáculos: la habilidad está en leer el tráfico y elegir el momento de saltar.
Sigue el contrato juego ↔ plataforma de SPEC 05 y el leaderboard de SPEC 06; aquí solo se detalla lo propio de RANARIA.

## Alcance

**Dentro:**

- Sustituir la simulación de `ranaria` por el juego real, con el mismo id, título y URL `/juegos/ranaria`.
- Reglas y motor en TypeScript, sin React.
- Campo de 13 filas: salida, 5 carriles, mediana, 5 filas de río y 5 nenúfares.
- Control con flechas y con WASD, un salto por pulsación.
- Límite de 30 s por rana, con barra de tiempo en el canvas.
- Niveles sin final, con dificultad creciente y tope.
- Gráficos dibujados por código con la estética neón del Vault.
- Componente canvas que monta el motor dentro del CRT.
- Registro de `ranaria` en `GAME_REGISTRY` con sus controles.
- Fila `ranaria` en la tabla `games` mediante migración: el juego aparece en el catálogo con ranking real en la ficha y en el Salón.
- Ficha: etiqueta `TECLADO`.

**Fuera de alcance (para futuros specs):**

- Tortugas que se hunden, moscas y cocodrilos: van en la ampliación «río vivo».
- Sonido: va en la ampliación «sonido».
- Vidas extra.
- Controles táctiles y gamepad.
- Salto interpolado entre casillas.
- Tests automatizados.

## Modelo de datos

### `app/data/games.ts` (modifica)

Cambio en la entrada `ranaria`:

| Campo | Valor |
| --- | --- |
| `controls` | `"TECLADO"` |

El resto de campos no cambia: `id`, `title`, `short`, `long`, `cat`, `color`, `best`, `plays` y la clase `cover-rana`.
El `long` actual ya describe este juego.
`app/data/home.ts` no cambia: ya muestra "Ranaria".

### Migración `add_game_ranaria` (nueva)

```sql
insert into public.games (id, title) values ('ranaria', 'RANARIA');
```

Sin cambios de esquema. RANARIA era simulada: no hay puntuaciones que migrar ni redirect.

### `app/games/ranaria/rules.ts` (nuevo)

Reglas puras, sin canvas, teclado ni reloj. Permite comprobarlas con una simulación.

```ts
export const STEP = 1 / 240; // s por paso de física

export type Dir = "up" | "down" | "left" | "right";
export type LaneKind = "car" | "truck" | "turtle" | "log";
export type DeathCause = "car" | "water" | "screen" | "pad" | "time";

export interface Lane {
  row: number;
  kind: LaneKind;
  dir: -1 | 1;   // -1 = izquierda
  speed: number; // px/s, con el factor del nivel aplicado
  width: number; // px de cada objeto
  gap: number;   // px libres entre dos objetos, con el nivel aplicado
  phase: number; // px
}

export interface RanariaState {
  score: number;
  lives: number;
  level: number;
  ticks: number;     // pasos desde que empezó el nivel; mueve los carriles
  timeTicks: number; // pasos que le quedan a la rana; 7200 = 30 s
  frog: { x: number; row: number; facing: Dir; bestRow: number } | null; // x = centro; null durante una espera
  pads: boolean[];   // 5 nenúfares, de izquierda a derecha; true = ocupado
  wait: { kind: "death" | "pad" | "level"; ticks: number } | null;
  lastDeath: { x: number; row: number; cause: DeathCause } | null; // para dibujar el golpe
  over: boolean;
}

export function speedFactor(level: number): number;         // min(2, 1 + (level − 1) × 0,1)
export function laneFor(row: number, level: number): Lane;  // filas 1–5 y 7–11
export function objectsIn(lane: Lane, ticks: number): number[]; // borde izquierdo de cada objeto
export function createRanariaRules(startLevel?: number): {  // startLevel: 1 por defecto; solo para simulaciones
  readonly state: RanariaState;
  hop(dir: Dir): void; // guarda un salto
  clearHop(): void;    // descarta el salto guardado
  step(): void;        // avanza 1/240 s
  finish(): void;      // fin forzado (botón FIN)
};
```

### `app/games/ranaria/engine.ts` (nuevo)

Interfaz `RanariaEngine` con `start`, `pause`, `resume`, `end` y `destroy`, y `createRanariaEngine(canvas, callbacks)`, igual que SPEC 05.
Exporta `CANVAS_WIDTH = 800` y `CANVAS_HEIGHT = 600`.
Estado propio de la instancia: las reglas de la partida y `accumulator` (s).

### `app/games/registry.ts` (modifica)

| Teclas | Acción |
| --- | --- |
| `← → ↑ ↓` | SALTAR |
| `W A S D` | SALTAR |
| `P` | PAUSAR |

No declara `initialStats`: usa el valor por defecto `{ score: 0, lives: 3, level: 1 }`.
`app/games/types.ts`, `app/games/keyboard.ts` y `app/components/GamePlayer.tsx` no cambian.

## Comportamiento

### Campo

El campo ocupa `x = 0–800`, `y = 50–570`. Son 13 filas de 40 px. La fila `r` empieza en `y = 50 + 40 × r`.

| Fila | Zona | y |
| --- | --- | --- |
| 0 | Orilla con 5 nenúfares | 50–90 |
| 1–5 | Río | 90–290 |
| 6 | Mediana segura | 290–330 |
| 7–11 | Carretera | 330–530 |
| 12 | Salida segura | 530–570 |

Los centros de los nenúfares están en `x = 80, 240, 400, 560, 720`.

### Rana

- Aparece en la fila 12 con el centro en `x = 400`, mirando hacia arriba y con 30 s.
- Cada salto la mueve 40 px en vertical u horizontal. El cambio de posición es inmediato.
- Entre dos saltos pasan al menos 0,1 s (24 pasos).
- Se guarda un solo salto pendiente. Una pulsación nueva sustituye al guardado, que se aplica en cuanto se pueda.
- Un salto lateral que deje el centro fuera de `x = 20–780` se ignora. ↓ en la fila 12 también.
- Un salto ignorado no gira a la rana ni consume los 0,1 s.
- Puede retroceder a cualquier fila.
- En el río, la fila la arrastra con su velocidad. Su `x` deja de estar alineada y no se realinea al volver a tierra.

### Carriles

Valores del nivel 1. `→` es `dir = 1` y `←` es `dir = -1`.

| Fila | Objeto | Dirección | Velocidad (px/s) | Ancho (px) | Hueco (px) | `phase` (px) |
| --- | --- | --- | --- | --- | --- | --- |
| 11 | Coche | ← | 60 | 48 | 180 | 0 |
| 10 | Coche | → | 80 | 48 | 200 | 60 |
| 9 | Coche | ← | 100 | 48 | 220 | 120 |
| 8 | Deportivo (`car`) | → | 150 | 48 | 300 | 30 |
| 7 | Camión | ← | 70 | 80 | 220 | 90 |
| 5 | 3 tortugas | ← | 45 | 120 | 100 | 0 |
| 4 | Tronco | → | 40 | 160 | 120 | 80 |
| 3 | Tronco largo | ← | 60 | 240 | 160 | 40 |
| 2 | 2 tortugas | → | 50 | 80 | 100 | 120 |
| 1 | Tronco | ← | 55 | 160 | 140 | 60 |

- Separación entre objetos: `S = ancho + hueco`.
- Objetos por fila: `n = ceil((800 + ancho) / S)`. Longitud del circuito: `T = n × S`.
- Borde izquierdo del objeto `i` (de 0 a `n − 1`): `mod(phase + i × S + dir × velocidad × ticks / 240, T) − ancho`. `mod` siempre da un resultado de 0 a `T`.
- Así los objetos entran y salen enteros por los bordes, sin aparecer de golpe.
- No hay azar: todas las partidas tienen el mismo tráfico. Es igual de justo para todos los jugadores.
- Las tortugas no se hunden.

### Dificultad por nivel

`k = min(nivel − 1, 10)`.

| Valor | Fórmula | Nivel 1 | Nivel 6 | Nivel 11 y siguientes |
| --- | --- | --- | --- | --- |
| Velocidad de todas las filas | base × `min(2, 1 + (nivel − 1) × 0,1)` | ×1,0 | ×1,5 | ×2,0 |
| Hueco entre vehículos | base − 8 × `k` | base | base − 40 | base − 80 |
| Hueco de agua entre plataformas | base + 8 × `k` | base | base + 40 | base + 80 |

El tiempo por rana es de 30 s en todos los niveles. El nivel no tiene máximo; la dificultad deja de crecer en el 11.

En el tope, cada fila de carretera deja este tiempo libre en un punto fijo, `(hueco − 24) / velocidad`:

| Fila | 11 | 10 | 9 | 8 | 7 |
| --- | --- | --- | --- | --- | --- |
| Hueco (px) | 100 | 120 | 140 | 220 | 140 |
| Velocidad (px/s) | 120 | 160 | 200 | 300 | 140 |
| Tiempo libre (s) | 0,63 | 0,60 | 0,58 | 0,65 | 0,83 |

En el río, también en el tope y saltando desde la fila anterior:

| Fila de destino | 5 | 4 | 3 | 2 | 1 |
| --- | --- | --- | --- | --- | --- |
| Hueco de agua (px) | 180 | 200 | 240 | 180 | 220 |
| Velocidad (px/s) | 90 | 80 | 120 | 100 | 110 |
| Ventana para saltar (s) | 1,51 | 1,04 | 1,28 | 0,44 | 0,84 |
| Espera máxima (s) | 1,82 | 1,08 | 1,12 | 0,75 | 0,97 |

Las direcciones del río se alternan y ninguna espera arrastra a la rana más de 100 px.

### Choques y apoyos

- **Vehículo**: la rana ocupa `x ± 12` px. Muere si ese tramo se solapa con un vehículo de su fila.
- **Plataforma**: la rana se apoya si su centro está entre 8 px antes y 8 px después de un tronco o grupo de tortugas. Si no, cae al agua.
- **Nenúfar**: un salto a la fila 0 acierta si el centro está a 24 px o menos del centro de un nenúfar libre.
- Caer entre nenúfares o sobre uno ocupado es fallar.
- **Salir de la pantalla**: ocurre cuando el arrastre lleva el centro a `x < 0` o `x > 800`.

### Puntos

| Evento | Puntos |
| --- | --- |
| Fila nueva de esa rana, de la 11 a la 1 | 10 |
| Nenúfar ocupado | 50 |
| Segundo entero restante al ocupar un nenúfar | 10 |
| Completar los 5 nenúfares | 1000 |

- `bestRow` guarda la fila más avanzada de la rana actual. Solo suma una fila menor que `bestRow`.
- Una rana nueva, también tras perder una vida, vuelve a sumar desde la fila 11.
- La fila 0 no da los 10 puntos de fila: da los 50 del nenúfar.
- Segundos restantes: `floor(timeTicks / 240)`.
- Un salto en el que la rana muere al caer no suma nada.
- Una rana suma como máximo 110 + 50 + 280 = 440 puntos: cruzar exige al menos 1,1 s.
- Un nivel da como máximo 3.200 puntos. Superar 99.999.999 exigiría más de 31.000 niveles y más de 70 horas perfectas.

### Vidas, esperas y niveles

- 3 vidas, sin vidas extra.
- Se pierde una por atropello, agua, salir de la pantalla, fallar el nenúfar o agotar los 30 s.
- Se conservan el nivel, los puntos, los nenúfares ocupados y la posición del tráfico.
- Al perder la última, la partida termina en ese paso, sin espera.

| Espera | Duración | Qué se ve |
| --- | --- | --- |
| `death` | 1 s (240 pasos) | El golpe en su posición |
| `pad` | 0,5 s (120 pasos) | La rana en el nenúfar |
| `level` | 1 s (240 pasos) | `NIVEL <n>` en la mediana |

- Durante una espera no hay rana en juego, el tiempo no baja, el tráfico sigue y las pulsaciones se descartan.
- La primera rana de la partida aparece sin espera.
- Al ocupar el quinto nenúfar se suman sus puntos y los 1000. En el mismo paso sube el nivel, se vacían los nenúfares y `ticks` vuelve a 0.
- Tras el quinto nenúfar solo hay espera `level`, no `pad`.

### Orden dentro de un paso

1. Avanza `ticks`: se mueve el tráfico.
2. Si hay espera, se descuenta y el paso acaba. Al llegar a 0 aparece la rana nueva.
3. Se descuentan `timeTicks` y los 0,1 s entre saltos.
4. El río arrastra a la rana, con la velocidad de la fila en la que está.
5. Se aplica el salto guardado, si se puede.
6. Se comprueba la muerte, en este orden: nenúfar fallado, vehículo, agua, salir de la pantalla. Como máximo se pierde una vida.
7. Si sigue viva, se suman la fila nueva o el nenúfar.
8. Si la rana sigue en juego y `timeTicks` es 0, pierde una vida por tiempo.

Así, llegar al nenúfar en el último paso cuenta, con 0 segundos de bonus.

### Tiempo

- El bucle acumula `dt`, con el tope de 0,05 s de SPEC 05, y avanza las reglas en pasos fijos de 1/240 s.
- El sobrante queda en `accumulator` para el frame siguiente.
- A 300 px/s, la velocidad máxima, un vehículo avanza 1,25 px por paso.

### Dibujo

| Elemento | Forma y medida | Color |
| --- | --- | --- |
| Fondo y carretera | Filas completas; líneas discontinuas entre carriles | `--bg` `#0a0a0f`, `--line-2` |
| Salida y mediana | Franja con borde superior e inferior | `--bg-3` `#15151f`, borde `--green` tenue |
| Río y orilla | Franja continua de `y = 50` a `290` | `--cyan` al 12 % sobre `--bg` |
| Rana | 28×28 px, con ojos hacia su dirección | `--green` `#00ff88` |
| Coches, filas 11, 10 y 9 | 48×28 px | `--yellow`, `--magenta`, `--ink` |
| Deportivo, fila 8 | 48×28 px, perfil en cuña | `--cyan` |
| Camión, fila 7 | 80×28 px, con cabina delantera | `--gold` |
| Troncos | Ancho de la tabla × 30 px, extremos redondeados | `--bronze` |
| Tortugas | Círculos de 30 px, uno cada 40 px | `--silver` |
| Nenúfar | Círculo de 36 px con una muesca; ocupado, con una rana | `--green` |

- Los vehículos llevan faros en el lado hacia el que avanzan.
- Durante 0,1 s tras un salto, la rana se dibuja estirada en su dirección. No afecta a los choques.
- El golpe se dibuja en `lastDeath`: ondas `--cyan` si cayó al agua y un destello `--magenta` en los demás casos.
- HUD del canvas en la franja `y = 20–50`: `PUNTOS <n>` desde `x = 40`, `NIVEL <n>` en el centro y una rana de 20 px por vida hasta `x = 760`.
- Barra de tiempo en `y = 579–589`: `TIEMPO` desde `x = 40`, barra en `x = 116–712` y los segundos enteros hasta `x = 760`.
- La barra se vacía hacia la izquierda. Es `--green`, pasa a `--yellow` con 10 s o menos y a `--magenta` con 5 s o menos.
- Textos en la fuente pixel del Vault (`--pixel`), resuelta como en `app/games/snake/engine.ts`: 14 px en el HUD y 10 px en la barra.
- Los ajustes finos de brillo, formas y tamaños de texto se hacen con `/frontend-design`, sin cambiar la paleta ni las medidas de choque.

### Encaje en el Reproductor

Heredado de SPEC 05: fases `ready`/`playing`/`paused`/`over`, pausa automática, salir de la ruta y JUGAR DE NUEVO.
Lo propio de RANARIA:

- HUD de la plataforma: puntuación = puntos, vidas = vidas y nivel = nivel.
- El tiempo restante solo aparece en el canvas.
- La pausa conserva la rana, el tráfico, el tiempo, la espera en curso y `accumulator`. Vacía el salto guardado.
- Última vida y FIN: overlay `GAME OVER` y `PUNTAJE: <n>`.
- FIN conserva las vidas que quedaban, como en ARKANOID.

### Teclado

| Tecla | Acción |
| --- | --- |
| ↑ o W | Saltar una fila hacia arriba |
| ↓ o S | Saltar una fila hacia abajo |
| ← o A | Saltar 40 px a la izquierda |
| → o D | Saltar 40 px a la derecha |
| Espacio | Empezar en `ready`; durante la partida no hace nada |
| P | Pausar y reanudar |

- El motor atiende `SCROLL_KEYS` más `KeyW`, `KeyA`, `KeyS` y `KeyD`. Solo llama a `preventDefault()` en las de `SCROLL_KEYS`.
- Se usa `e.code`: WASD funciona por posición física.
- Cada salto es una vez por pulsación: se ignora `e.repeat`.
- Las teclas se ignoran con foco en un campo de texto o con Ctrl, Alt o Meta.

### Leaderboard

Heredado de SPEC 06 sin cambios.
GUARDAR PUNTUACIÓN inserta en `scores` con `game_id: "ranaria"`, y la ficha y el Salón leen `leaderboard`.
La puntuación siempre es entera.

## Estructura de archivos

```
app/
  games/
    ranaria/
      rules.ts                    (nuevo: reglas puras)
      engine.ts                   (nuevo: bucle, teclado y dibujo)
      RanariaCanvas.tsx           (nuevo, "use client")
    registry.ts                   (modifica: entrada ranaria)
  data/games.ts                   (modifica: controls de ranaria)
supabase/migrations/<version>_add_game_ranaria.sql   (nuevo)
app/lib/supabase/database.types.ts                   (regenerado)
```

No hay assets ni carpeta en `public/games/`.

## Plan de implementación

1. Añadir `controls: "TECLADO"` a `ranaria` en `app/data/games.ts`. `npx tsc --noEmit` pasa. La app no cambia de forma visible: `ranaria` aún no está en `games`.
2. Crear `app/games/ranaria/rules.ts` con las constantes, los tipos, `speedFactor`, `laneFor` y `objectsIn`. `npx tsc --noEmit` pasa.
3. Añadir a `rules.ts` la rana: saltos, salto guardado, arrastre, choques y apoyos. `npx tsc --noEmit` pasa.
4. Añadir a `rules.ts` los puntos, el tiempo, las vidas, las esperas, los niveles y el fin. `npx tsc --noEmit` pasa y se cumplen los criterios de simulación.
5. Crear `engine.ts` con el ciclo de vida (`start`, `pause`, `resume`, `end`, `destroy`), el bucle de paso fijo y el teclado. `npx tsc --noEmit` pasa.
6. Añadir al motor el dibujo del campo, el tráfico, el río, la rana y los nenúfares, con ajustes de `/frontend-design`. `npx tsc --noEmit` pasa.
7. Añadir al motor el HUD, la barra de tiempo, los golpes, el texto de nivel y el overlay final. `npx tsc --noEmit` pasa.
8. Crear `RanariaCanvas.tsx` con el patrón de `SnakeCanvas.tsx` y registrar `ranaria` en `GAME_REGISTRY` con sus controles. `npx tsc --noEmit` pasa.
9. Aplicar la migración `add_game_ranaria` con `apply_migration`, guardar el SQL en `supabase/migrations/` con la versión de `list_migrations` y regenerar `app/lib/supabase/database.types.ts`. `/juegos/ranaria/jugar` carga la partida real.
10. Ejecutar `npm run lint` y `npm run build`, y corregir lo que falle al recorrer los criterios de aceptación en el navegador.

## Criterios de aceptación

**Catálogo**

- [ ] `npm run build` y `npm run lint` terminan sin errores.
- [ ] `execute_sql` con `select * from games` incluye `ranaria`, `RANARIA`.
- [ ] Existe `supabase/migrations/<version>_add_game_ranaria.sql` y su versión coincide con `list_migrations`.
- [ ] `/juegos`, la home y el Salón muestran RANARIA además de los juegos reales anteriores.
- [ ] `GAMES` tiene una sola entrada con id `ranaria`.
- [ ] `/juegos/ranaria` muestra la etiqueta `TECLADO` y el ranking real, sin crédito.

**Partida**

- [ ] `/juegos/ranaria/jugar` muestra los controles y "PULSA ESPACIO PARA EMPEZAR", con 0 puntos, 3 vidas y nivel 01.
- [ ] Espacio empieza la partida y un clic en el CRT también. La rana no salta.
- [ ] Las cuatro flechas y W, A, S y D mueven la rana una casilla, sin que la página se desplace.
- [ ] Mantener una tecla pulsada produce un solo salto.
- [ ] Pulsar ↑ y W a la vez no salta dos filas en menos de 0,1 s.
- [ ] ↓ en la fila de salida y un salto lateral contra el borde no hacen nada.
- [ ] Quedarse en la salida o en la mediana no tiene peligro mientras quede tiempo.
- [ ] Los troncos y las tortugas arrastran a la rana, y ninguna tortuga se hunde.
- [ ] Vehículos, troncos y tortugas entran y salen enteros por los bordes.

**Puntos y niveles**

- [ ] Cada fila nueva, de la 11 a la 1, suma exactamente 10 puntos.
- [ ] Retroceder y volver a una fila ya alcanzada por esa rana no suma.
- [ ] Una rana nueva vuelve a sumar desde la primera fila.
- [ ] Ocupar un nenúfar suma 50 más 10 por cada segundo entero que marca la barra.
- [ ] El quinto nenúfar suma además 1000, sube el nivel en ambos HUD y vacía los nenúfares.
- [ ] La rana siguiente aparece en la salida con 30 s.
- [ ] `speedFactor(1)` devuelve 1, `speedFactor(11)` devuelve 2 y `speedFactor(30)` devuelve 2.
- [ ] `laneFor(11, 1)` tiene hueco 180 y velocidad 60; `laneFor(11, 11)` y `laneFor(11, 30)`, hueco 100 y velocidad 120.
- [ ] `laneFor(5, 1)` tiene hueco 100 y `laneFor(5, 11)`, hueco 180.
- [ ] En el nivel 1, el objeto 1 de la fila 11 está en `x = 180` al empezar y en `x = 120` tras 240 pasos.
- [ ] Puntuación, vidas y nivel coinciden siempre en el HUD de la plataforma y en el del canvas.

**Vidas**

- [ ] Se pierde exactamente una vida en cada caso: atropello, agua, salir de la pantalla arrastrada, saltar entre nenúfares, saltar a un nenúfar ocupado y agotar los 30 s.
- [ ] Perder una vida conserva el nivel, los puntos y los nenúfares ocupados.
- [ ] Un salto que acaba en muerte no suma los 10 puntos de la fila.
- [ ] Tras una muerte, la rana nueva aparece al cabo de 1 s y las teclas pulsadas en ese tiempo no la mueven.

**Simulación de `rules.ts`**

- [ ] Ocupar un nenúfar en el paso en que se agota el tiempo suma 50 puntos y no quita vida.
- [ ] Un jugador automático, con un salto cada 0,1 s como máximo, completa los 5 nenúfares del nivel 11 sin agotar los 30 s de ninguna rana.
- [ ] Con las mismas pulsaciones en los mismos pasos, dos partidas dan el mismo resultado.
- [ ] Sin pulsaciones, 10 s simulados a 60 Hz y a 144 Hz dan el mismo número de pasos, con uno de diferencia como máximo.

**Pausa**

- [ ] PAUSA y P detienen el juego y muestran "EN PAUSA"; REANUDAR y P lo continúan desde el mismo punto y con el mismo tiempo.
- [ ] Cambiar de pestaña o de ventana durante la partida la pausa, y al volver sigue en pausa.
- [ ] Pulsar flechas en pausa no mueve la rana al reanudar.
- [ ] Tras pulsar REANUDAR con el ratón, Espacio no vuelve a pausar.

**Fin de partida y ranking**

- [ ] Perder la tercera vida muestra GAME OVER y `PUNTAJE: <n>` en el canvas, y abre el modal con la misma puntuación.
- [ ] FIN hace lo mismo con la puntuación del momento, también desde la pausa y durante una espera.
- [ ] Con el modal abierto, Espacio no reinicia la partida.
- [ ] Se pueden escribir las letras W, A, S, D y P en el campo del nombre.
- [ ] GUARDAR PUNTUACIÓN crea una fila en `scores` con `game_id = 'ranaria'`, y no añade nada a `av_scores`.
- [ ] La marca aparece en el ranking de `/juegos/ranaria` y en la pestaña RANARIA del Salón.
- [ ] JUGAR DE NUEVO empieza al momento una partida con 0 puntos, 3 vidas, nivel 01, 30 s y los nenúfares vacíos.

**Estética**

- [ ] La barra de tiempo pasa a amarillo con 10 s y a magenta con 5 s.
- [ ] El canvas no pide ningún archivo de imagen ni de audio.

**Integración**

- [ ] Pulsar SALIR a mitad de partida y volver muestra la pantalla previa con 0 puntos, 3 vidas y nivel 01.
- [ ] Tras salir de la ruta, flechas y Espacio vuelven a desplazar la página.
- [ ] En desarrollo, con Strict Mode, hay un solo bucle activo y cada pulsación produce un solo salto.
- [ ] Los juegos reales anteriores se siguen jugando, pausando y guardando igual que antes.
- [ ] El canvas llena el CRT sin deformarse a 1280 px y a 375 px de ancho, y ni el HUD, ni la barra de tiempo ni los controles de la pantalla previa quedan recortados.
- [ ] La consola no muestra errores ni warnings de hydration.

## Decisiones

Vienen de la descripción del usuario: el juego, el id, la sustitución de la simulación, los controles, las causas de muerte, los puntos, los 30 s, las 3 vidas y la exclusión de sonido, moscas, cocodrilos y vidas extra.
El resto son decisiones de este spec:

- **Sí:** conservar id, título, `long` y cover. **No:** entrada nueva ni textos nuevos; los actuales ya describen el juego.
- **Sí:** la fila de los nenúfares da 50 puntos y no 10 más. **No:** sumar ambos; contaría dos veces el mismo salto.
- **Sí:** un salto mortal no suma. **No:** sumar al caer; premiaría lanzarse contra un coche.
- **Sí:** ignorar el salto lateral contra el borde; solo mata el arrastre. **No:** matar también por saltar; castigaría una pulsación sin ninguna ventaja para el juego.
- **Sí:** «menos huecos» reduce los huecos del tráfico y, en el río, las plataformas. **No:** reducir el agua; haría el río más fácil en cada nivel.
- **Sí:** tope en el nivel 11, con ×2. Deja al menos 0,58 s libres por carril. **No:** sin tope; acabaría siendo imposible.
- **Sí:** tráfico sin azar. **No:** huecos aleatorios; el ranking dependería de la suerte y no se podría garantizar el paso.
- **Sí:** tortugas que no se hunden. La descripción solo dice que arrastran. Hundirse va en la ampliación.
- **Sí:** filas de río en direcciones alternas. **No:** dos seguidas en la misma; con velocidades parecidas, la espera podría ser muy larga.
- **Sí:** tolerancia de 24 px en el nenúfar. Es más de medio salto, así que siempre hay un salto lateral que alinea a la rana.
- **Sí:** salto inmediato. **No:** interpolado; obliga a decidir en qué fila está la rana a mitad de salto.
- **Sí:** 0,1 s entre saltos y un salto guardado. **No:** sin mínimo; dos teclas a la vez cruzarían dos carriles en un frame.
- **Sí:** el tráfico sigue en su sitio tras una muerte. **No:** reiniciarlo; permitiría memorizar una sola entrada.
- **Sí:** conservar los nenúfares ocupados al morir. **No:** vaciarlos; un fallo en el quinto costaría todo el nivel.
- **Sí:** paso fijo de 1/240 s y contadores enteros, como ARKANOID. **No:** un paso por frame; el resultado cambiaría con los Hz.
- **Sí:** tiempo solo en el canvas. **No:** ampliar `GameStats`; cambiaría el HUD de todos los juegos.
- **Sí:** `rules.ts` separado del motor, como SNAKE. El tope de dificultad no se puede comprobar bien a mano.
- **Sí:** `startLevel` opcional, solo para simulaciones. **No:** selector de nivel; alteraría las puntuaciones.
- **Sí:** la fila en `games` se inserta después de registrar el juego. **No:** antes; se vería simulado y guardaría en `av_scores`.
- **Sí:** seguir el contrato de SPEC 05 (motor sin React, canvas fino, registro). **No:** reproductor propio ni iframe.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| La combinación de carriles del nivel 11 deja ratos sin paso, aunque cada fila tenga hueco | El criterio del jugador automático lo comprueba. Si falla, se sube el hueco mínimo de la fila que bloquee y se actualizan las tablas de este spec. |
| Un jugador experto alarga la partida sin límite al llegar al tope | Aceptado: cada cruce sigue teniendo riesgo y la puntuación máxima queda a más de 70 horas. |
| El tráfico fijo se puede memorizar | Aceptado: el momento de cada llegada cambia el siguiente cruce. |
| El brillo (`shadowBlur`) de muchos objetos baja los fps | Aplicarlo solo a la rana y los vehículos, y agrupar el dibujo por fila. |
| La fuente pixel no está lista en el primer frame | Redibujar al cargar, como en `app/games/snake/engine.ts`. |
| Con menos de 20 fps, el tope de `dt` ralentiza el juego | Aceptado: es el mismo comportamiento que el resto de juegos. |
| El modal tapa el overlay del canvas | Aceptado como en SPEC 05: el modal muestra la misma puntuación. |
| En móvil la partida empieza con un toque, pero no se puede controlar | Aceptado: la ficha dice `TECLADO`. |

## Lo que **no** entra en este spec

- Tortugas que se hunden, moscas y cocodrilos.
- Sonido.
- Vidas extra.
- Controles táctiles y gamepad.
- Salto interpolado.
- Selector de dificultad o de nivel.
- Tests automatizados.

Cada uno, si llega, va en su propio spec.
