# SPEC 07 — Juego real CAÍDA

> **Estado:** Aprobado
> **Depende de:** SPEC 05, SPEC 06
> **Fecha:** 2026-12-14
> **Objetivo:** Portar el juego de piezas de `references/started-games/03-tetris/` como CAÍDA, juego real de Arcade Vault con partida en el Reproductor y ranking en Supabase.

## Por qué existe este spec

CAÍDA es una entrada simulada del catálogo, oculta desde SPEC 06 porque no tiene fila en `games`.
La referencia es un juego de piezas completo en canvas y JavaScript sin dependencias.
Su descripción en `app/data/games.ts` ya describe ese juego, así que se sustituye la simulación sin cambiar id ni título.
Sigue el contrato juego ↔ plataforma de SPEC 05 y el leaderboard de SPEC 06; aquí solo se detalla lo propio de CAÍDA.
A diferencia de ASTEROIDS, empieza con 1 vida, lo que obliga a ampliar el contrato con stats iniciales por juego.

## Alcance

**Dentro:**

- Etiqueta `TECLADO` en la ficha de CAÍDA. El id `caida`, el título y la descripción no cambian.
- Ampliación del contrato: campo opcional `initialStats` en `GameDefinition`, usado por `GamePlayer`.
- Motor en TypeScript, sin React, con las reglas de la referencia salvo las diferencias listadas.
- Dibujo en el canvas lógico de 800×600: tablero centrado y paneles laterales.
- Estética neón del Vault en el canvas.
- Componente canvas que monta el motor dentro del CRT.
- Registro de `caida` en `GAME_REGISTRY` con controles y stats iniciales.
- Fila `caida` en la tabla `games` mediante migración: el juego aparece en el catálogo con ranking real en la ficha y en el Salón.

**Fuera de alcance (para futuros specs):**

- Guardar pieza (hold).
- Retardo de bloqueo (lock delay) y aleatoriedad por bolsa de 7.
- Sonido.
- Controles táctiles y gamepad.
- Tema claro y selector de tema.
- Repetición de teclas propia (DAS).
- Tests automatizados.

## Modelo de datos

### `app/data/games.ts` (modifica)

| Campo | Valor |
| --- | --- |
| `controls` | `"TECLADO"` |

El resto de la entrada `caida` no cambia: id `caida`, título `CAÍDA`, `long` actual y clase `cover-tetro`.
`app/data/home.ts` no cambia.

### `app/games/registry.ts` (modifica)

```ts
export interface GameDefinition {
  Canvas: ComponentType<GameCanvasProps>;
  controls: { keys: string; action: string }[];
  initialStats?: GameStats; // si falta, { score: 0, lives: 3, level: 1 }
}
```

Entrada `caida`:

| Teclas | Acción |
| --- | --- |
| `← →` | MOVER |
| `↑ X` | ROTAR |
| `↓` | BAJAR |
| `ESPACIO` | SOLTAR |
| `P` | PAUSAR |

`initialStats: { score: 0, lives: 1, level: 1 }`.
ASTEROIDS no declara `initialStats` y sigue con `{ score: 0, lives: 3, level: 1 }`.

### `app/components/GamePlayer.tsx` (modifica)

`INITIAL_STATS` pasa a ser el valor por defecto.
Los stats iniciales efectivos son `realGame?.initialStats ?? INITIAL_STATS`.
Se usan en el estado inicial, en JUGAR DE NUEVO y en el reinicio al salir de la ruta.

### Migración `add_game_caida` (nueva)

```sql
insert into public.games (id, title) values ('caida', 'CAÍDA');
```

Sin cambios de esquema. CAÍDA era simulada: no hay puntuaciones que migrar.

### `app/games/caida/engine.ts` (nuevo)

Interfaz `CaidaEngine` con `start`, `pause`, `resume`, `end` y `destroy`, y `createCaidaEngine(canvas, callbacks)`, igual que SPEC 05.
Exporta `CANVAS_WIDTH = 800` y `CANVAS_HEIGHT = 600`.

Estado propio de la instancia:

```ts
type Cell = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7; // 0 = vacía; 1–7 = I O T S Z J L
type Board = Cell[][];                       // ROWS × COLS
type Piece = { type: Cell; shape: Cell[][]; x: number; y: number };
// board, current, next, score, lines, level, lives, dropAccum (ms)
```

## Comportamiento

### Reglas del juego

Las constantes y reglas se copian de `game.js` sin cambios:

- Tablero de 10 columnas × 20 filas.
- Piezas I, O, T, S, Z, J y L con las formas de `PIECES`. Cada pieza nueva sale al azar con la misma probabilidad.
- Aparece centrada (`x = floor(COLS/2) − floor(ancho/2)`, `y = 0`).
- Rotación horaria con desplazamientos laterales de prueba `0, −1, +1, −2, +2`. Si ninguno cabe, no rota.
- Bloqueo inmediato: si la pieza no puede bajar en la caída automática o con ↓, se fija.
- Líneas: 100, 300, 500 y 800 puntos por 1, 2, 3 y 4 líneas, multiplicados por el nivel anterior a sumarlas.
- ↓ suma 1 punto por fila bajada. Espacio suma 2 puntos por fila de caída.
- Nivel `floor(líneas / 10) + 1`. Intervalo de caída `max(100, 1000 − (nivel − 1) × 90)` ms.
- Fin: la pieza nueva aparece sobre casillas ocupadas.
- 1 vida. Al perderla, `lives` pasa a 0 y se lanzan las acciones de fin de partida.

Hay cinco diferencias con la referencia:

- Se quita la pieza `N` ("tuerca"). Quedan las 7 piezas clásicas.
- La caída automática conserva el sobrante: `dropAccum −= dropInterval` en lugar de `dropAccum = 0`. Así no depende de los Hz.
- ↑, X y Espacio actúan una vez por pulsación. ← → ↓ siguen la repetición del sistema, como en la referencia.
- Sin pausa, botón Reiniciar, tema claro u oscuro ni `localStorage` propios: los da el Reproductor o se descartan.
- El overlay final muestra `GAME OVER` y `PUNTAJE: <n>`, sin instrucciones de reinicio.

### Dibujo

- Canvas lógico de 800×600, escalado por CSS como ASTEROIDS.
- Casillas de 27 px. El tablero mide 270×540 y va centrado: `x = 265`, `y = 30`.
- Panel izquierdo: `PUNTOS`, `LÍNEAS` y `NIVEL`.
- Panel derecho: `SIGUIENTE`, con la pieza siguiente centrada en un recuadro de 4×4 casillas.
- Los paneles dejan al menos 40 px de margen con los bordes del canvas, por las esquinas redondeadas del CRT.
- Pieza fantasma en la fila de caída.
- Cuadrícula del tablero con líneas tenues.

### Estética neón

| Pieza | Color (token de `globals.css`) |
| --- | --- |
| I | `--cyan` `#00f5ff` |
| O | `--yellow` `#f5ff00` |
| T | `--magenta` `#ff006e` |
| S | `--green` `#00ff88` |
| Z | `--bronze` `#d97a3a` |
| J | `--silver` `#c7d0e0` |
| L | `--gold` `#ffcf3a` |

- Fondo `--bg` `#0a0a0f`. Cuadrícula y borde del tablero con `--line`.
- Brillo de las piezas con `shadowBlur` en su propio color.
- Pieza fantasma: solo contorno, en el color de la pieza.
- Textos del canvas en la fuente pixel del Vault (`--pixel`), con etiquetas en `--ink-dim` y valores en `--ink`.
- Los ajustes finos de brillo, grosor y tamaños de texto se hacen con `/frontend-design`, sin cambiar la paleta.

### Encaje en el Reproductor

Heredado de SPEC 05: fases `ready`/`playing`/`paused`/`over`, pausa automática, salir de la ruta y JUGAR DE NUEVO.
Lo propio de CAÍDA:

- HUD de la plataforma: puntuación = puntos, vidas = 1 (`♥`) durante la partida y `—` tras el fin, nivel = nivel.
- La pantalla previa y el reinicio muestran 1 vida, por `initialStats`.
- `LÍNEAS` solo aparece en el panel del canvas.
- La pausa conserva `dropAccum`: al reanudar, la pieza cae cuando le tocaba.

### Teclado

| Tecla | Acción |
| --- | --- |
| ← → | Mover una columna; se repite al mantener |
| ↓ | Bajar una fila; se repite al mantener |
| ↑ o X | Rotar (una vez por pulsación) |
| Espacio | Soltar la pieza hasta el fondo (una vez por pulsación); empezar en `ready` |
| P | Pausar y reanudar |

- El motor atiende `SCROLL_KEYS` más `KeyX`. Solo llama a `preventDefault()` en las de `SCROLL_KEYS`.
- Las pulsaciones se encolan y se aplican al principio del siguiente frame.
- Se ignoran con foco en un campo de texto o con Ctrl, Alt o Meta.
- El Espacio que empieza la partida no suelta la pieza.

### Leaderboard

Heredado de SPEC 06 sin cambios.
GUARDAR PUNTUACIÓN inserta en `scores` con `game_id: "caida"`, y la ficha y el Salón leen `leaderboard`.
La puntuación es entera y no supera 99.999.999.

## Estructura de archivos

```
app/
  games/
    caida/
      engine.ts                   (nuevo: port de game.js)
      CaidaCanvas.tsx             (nuevo, "use client")
    registry.ts                   (modifica: initialStats y entrada caida)
  components/GamePlayer.tsx       (modifica: stats iniciales por juego)
  data/games.ts                   (modifica: controls de caida)
supabase/migrations/<version>_add_game_caida.sql   (nuevo)
app/lib/supabase/database.types.ts                 (regenerado) 
```

`references/started-games/03-tetris/` no se modifica ni se importa.

## Plan de implementación

1. Añadir `controls: "TECLADO"` a `caida` en `app/data/games.ts`. `npx tsc --noEmit` pasa. La app no cambia de forma visible: `caida` aún no está en `games`.
2. Añadir `initialStats` opcional a `GameDefinition` y usarlo en `GamePlayer` para el estado inicial, JUGAR DE NUEVO y el reinicio al salir. `npx tsc --noEmit` pasa y ASTEROIDS sigue mostrando 3 vidas en la pantalla previa.
3. Crear `app/games/caida/engine.ts` con el tablero, las 7 piezas, colisiones, rotación con desplazamientos, caída automática con sobrante, líneas, puntos, niveles y fin de partida. Estado en la instancia. `npx tsc --noEmit` pasa.
4. Añadir al motor el ciclo de vida (`start`, `pause`, `resume`, `end`, `destroy`), el bucle con `dt` y la entrada de teclado con la cola y las reglas de repetición. `npx tsc --noEmit` pasa.
5. Añadir al motor el dibujo: tablero, fantasma, paneles y overlay final, con la paleta neón y ajustes con `/frontend-design`. `npx tsc --noEmit` pasa.
6. Crear `CaidaCanvas.tsx` con el patrón de `AsteroidsCanvas.tsx` y registrar `caida` en `GAME_REGISTRY` con sus controles e `initialStats`. `npx tsc --noEmit` pasa.
7. Aplicar la migración `add_game_caida` con `apply_migration`, guardar el SQL en `supabase/migrations/` con la versión de `list_migrations` y regenerar `database.types.ts`. `/juegos/caida/jugar` carga la partida real.
8. Ejecutar `npm run lint` y `npm run build`, y recorrer los criterios de aceptación en el navegador.

## Criterios de aceptación

**Catálogo**

- [ ] `npm run build` y `npm run lint` terminan sin errores.
- [ ] `execute_sql` con `select * from games` devuelve `asteroids` y `caida`, `CAÍDA`.
- [ ] Existe `supabase/migrations/<version>_add_game_caida.sql` y su versión coincide con `list_migrations`.
- [ ] `/juegos`, la home y el Salón muestran CAÍDA además de ASTEROIDS.
- [ ] `/juegos/caida` muestra la etiqueta `TECLADO` y el ranking real (`SIN PUNTUACIONES — SÉ EL PRIMERO` si está vacío).

**Partida**

- [ ] `/juegos/caida/jugar` muestra los controles y "PULSA ESPACIO PARA EMPEZAR", con 0 puntos, 1 vida y nivel 01.
- [ ] Espacio empieza la partida sin soltar la pieza. Un clic en el CRT también la empieza.
- [ ] ← y → mueven la pieza, ↓ la baja, ↑ y X la rotan y Espacio la suelta, sin que la página se desplace.
- [ ] Mantener ← pulsado mueve la pieza varias columnas.
- [ ] Mantener ↑ o Espacio pulsado rota o suelta una sola vez.
- [ ] Nunca aparece la pieza "tuerca"; solo salen I, O, T, S, Z, J y L.
- [ ] Una pieza junto a la pared rota si alguno de los desplazamientos `0, −1, +1, −2, +2` cabe.
- [ ] Bajar una fila con ↓ suma 1 punto; soltar con Espacio suma 2 puntos por fila caída.
- [ ] Completar 1, 2, 3 o 4 líneas a la vez en nivel 1 suma 100, 300, 500 o 800 puntos.
- [ ] Al llegar a 10 líneas el nivel pasa a 02 en ambos HUD y la caída automática pasa a 910 ms.
- [ ] Las líneas completadas desaparecen y las filas superiores bajan.
- [ ] Puntuación y nivel coinciden siempre en el HUD de la plataforma y en los paneles del canvas.
- [ ] El panel SIGUIENTE muestra la pieza que aparece a continuación.
- [ ] La pieza fantasma marca la posición en la que caería con Espacio.
- [ ] Simulando 10 s de caída automática a 60 Hz y a 144 Hz, en nivel 1 y en nivel 11, la pieza baja las mismas filas, con una fila de diferencia como máximo.

**Pausa**

- [ ] PAUSA y P detienen el juego y muestran "EN PAUSA"; REANUDAR y P lo continúan desde el mismo punto.
- [ ] Cambiar de pestaña o de ventana durante la partida la pausa, y al volver sigue en pausa.
- [ ] Pausar con ← pulsada, soltarla y reanudar no deja la pieza moviéndose.
- [ ] Tras pulsar REANUDAR con el ratón, Espacio suelta la pieza y no vuelve a pausar.

**Fin de partida y ranking**

- [ ] Llenar el tablero hasta que la pieza nueva no quepa muestra GAME OVER y `PUNTAJE: <n>` en el canvas y abre el modal con la misma puntuación.
- [ ] Tras el fin, el HUD de la plataforma muestra `—` en vidas.
- [ ] FIN hace lo mismo con la puntuación del momento, también desde la pausa.
- [ ] Con el modal abierto, Espacio no reinicia la partida.
- [ ] GUARDAR PUNTUACIÓN crea una fila en `scores` con `game_id = 'caida'`, y no añade nada a `av_scores`.
- [ ] La marca aparece en el ranking de `/juegos/caida` y en la pestaña CAÍDA del Salón.
- [ ] JUGAR DE NUEVO empieza al momento una partida con 0 puntos, 1 vida, nivel 01 y el tablero vacío.

**Estética**

- [ ] Cada pieza usa su color de la tabla de estética neón, con brillo.
- [ ] La pieza fantasma se dibuja solo con contorno.
- [ ] No hay selector de tema ni nada guardado en `localStorage` por el juego.

**Integración**

- [ ] Pulsar SALIR a mitad de partida y volver muestra la pantalla previa con 0 puntos, 1 vida y nivel 01.
- [ ] Tras salir de la ruta, flechas y Espacio vuelven a desplazar la página.
- [ ] En desarrollo, con Strict Mode, hay un solo bucle activo y cada pulsación produce una sola acción.
- [ ] ASTEROIDS sigue mostrando 3 vidas en la pantalla previa, tras JUGAR DE NUEVO y al volver tras SALIR.
- [ ] ASTEROIDS se sigue jugando, pausando y guardando igual que antes.
- [ ] El canvas llena el CRT sin deformarse a 1280 px y a 375 px de ancho, y los paneles no quedan recortados.
- [ ] La consola no muestra errores ni warnings de hydration.

## Decisiones

- **Sí:** sustituir la entrada simulada CAÍDA manteniendo id, título y descripción. **No:** renombrar ni crear una novena entrada; la descripción ya describe este juego.
- **Sí:** 1 vida que, al perderse, desencadena el fin de partida. **No:** ocultar VIDAS ni sustituirla por LÍNEAS; por decisión del usuario, el juego tiene una vida.
- **Sí:** `initialStats` opcional en `GameDefinition`. **No:** aceptar 3 `♥` en la pantalla previa; mostraría vidas que el juego no tiene.
- **Sí:** LÍNEAS solo en el panel del canvas. **No:** ampliar el HUD de la plataforma con métricas por juego.
- **Sí:** dibujar en 800×600 con paneles. **No:** canvas vertical con otro encaje; tocaría el CSS compartido del CRT.
- **Sí:** quitar la pieza "tuerca", por decisión del usuario.
- **Sí:** copiar el resto de reglas sin cambios, incluidos el bloqueo inmediato y el azar uniforme. **No:** retardo de bloqueo ni bolsa de 7 en este spec.
- **Sí:** caída automática con sobrante. **No:** `dropAccum = 0`; con el reinicio a cero el intervalo real se redondea a frames enteros y a nivel 11 cae más rápido a 144 Hz que a 60 Hz.
- **Sí:** repetición del sistema en ← → ↓; una vez por pulsación en ↑, X y Espacio. **No:** repetición propia (DAS); es una mecánica nueva.
- **Sí:** estética neón del Vault con paleta fija, por decisión del usuario. **No:** la estética original de la referencia, que sí conservó ASTEROIDS.
- **Sí:** overlay `GAME OVER` + `PUNTAJE: <n>`, igual que ASTEROIDS. **No:** el texto `Puntuación:` de la referencia.
- **Sí:** quitar pausa, Reiniciar, tema y `localStorage` de la referencia; los da el Reproductor o sobran.
- **Sí:** la fila en `games` se inserta después de registrar el juego. **No:** antes; CAÍDA se vería simulada y guardaría en `av_scores`.
- **Sí:** seguir el contrato de SPEC 05 (motor sin React, canvas fino, registro). **No:** reproductor propio ni iframe.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| La fuente pixel no está cargada en el primer frame y el canvas dibuja con la de reserva | Esperar a `document.fonts.ready` antes del primer dibujo, o redibujar al cargar. Comprobarlo al recargar `/juegos/caida/jugar`. |
| `shadowBlur` en cada casilla baja el rendimiento | Agrupar el dibujo por color y limitar el brillo a las piezas. Comprobar fluidez a 1280 px. |
| La repetición del sistema varía entre equipos y afecta a la velocidad de juego | Aceptado: es el comportamiento de la referencia. La repetición propia (DAS) iría en otro spec. |
| La ampliación de `initialStats` cambia ASTEROIDS por error | Criterios específicos sobre las 3 vidas de ASTEROIDS. |
| El modal tapa el GAME OVER del canvas | Aceptado como en SPEC 05: el modal muestra la misma puntuación. |
| En móvil la partida empieza con un toque pero no se puede controlar | Aceptado: la ficha dice `TECLADO`. |

## Lo que **no** entra en este spec

- Guardar pieza (hold).
- Retardo de bloqueo y bolsa de 7.
- Sonido.
- Controles táctiles y gamepad.
- Tema claro y repetición de teclas propia.
- Tests automatizados.

Cada uno, si llega, va en su propio spec.
