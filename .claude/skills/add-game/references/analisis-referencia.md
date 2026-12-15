# Análisis de un juego de referencia

Los juegos de `references/started-games/` son HTML + JS sin dependencias, pensados para abrirse sueltos en el navegador. Traen su propio bucle, input, HUD, pausa y reinicio. Portarlos es quedarse con las **reglas** y sustituir todo lo que la plataforma ya hace.

## Inventario

Rellénalo leyendo todos los archivos de la carpeta. Muéstralo resumido al usuario antes de preguntar.

| Aspecto | Qué buscar | Ejemplo de hallazgo |
| --- | --- | --- |
| Archivos | `game.js`, módulos extra (`levels.js`, `spritesheet.js`), `index.html`, CSS, README | `levels.js` con 5 patrones de bloques |
| Tamaño lógico | `canvas.width/height`, constantes `W`/`H`, `COLS × BLOCK` | 300×600 (tablero 10×20 de 30 px) |
| Constantes y reglas | velocidades, tamaños, probabilidades, tiempos | `POWERUP_DROP_CHANCE = 0.15` |
| Puntuación | cada `score +=` y su fórmula | `LINE_SCORES[n] * level`, `+2` por caída rápida |
| Vidas | valor inicial, cuándo se pierden | 3, al caer la pelota |
| Niveles | qué los sube, qué cambia por nivel, si hay último nivel | cada 10 líneas; intervalo de caída −90 ms |
| Fin | qué provoca game over; si hay victoria | "¡Completaste el juego!" tras el nivel 5 |
| Input | teclas (`e.key` o `e.code`), ratón, clic; acciones de una vez vs. mantenidas | ratón mueve la pala; P/Escape pausan |
| Tiempo | ¿usa `dt`? ¿suma por frame? ¿`setInterval`? | `dropAccum += dt`; rebote por frame |
| HUD | dibujado en canvas o en elementos del DOM | `scoreEl.textContent`, pieza siguiente en `<canvas>` aparte |
| Estados propios | pausa, menú, overlay de game over, reinicio, selector de nivel | botón Reiniciar, overlay de pausa con niveles 1–5 |
| Persistencia | `localStorage`, cookies | tema claro/oscuro en `tetris-theme` |
| Assets | imágenes, spritesheets, audio, fuentes | `assets/sounds/*.mp3`, `spritesheet-breakout.png` |
| Estado global | `let` de módulo, listeners sin quitar, rAF sin cancelar | todo es global: hay que encapsularlo |

## Choques típicos con el contrato y opciones

Cada fila que aplique es una pregunta de la fase 2 (o una decisión con la opción recomendada, si el usuario la acepta).

| Choque | Opciones (recomendada primero) |
| --- | --- |
| Tamaño distinto de 800×600 | 1) Dibujar el tablero dentro de 800×600 y usar el espacio libre para paneles (siguiente pieza, líneas, nivel). 2) Cambiar el encaje del canvas para ese juego (`object-contain` / letterbox); toca el CSS del CRT. |
| HUD en el DOM | 1) Llevarlo al canvas. 2) Descartarlo y dejar solo el HUD de la plataforma. |
| Sin vidas o vidas ≠ 3 | 1) Mapear al contrato (p. ej. `lives: 1` fijo, se pierde al final). 2) Ampliar `GameStats`/`INITIAL_STATS` para que el juego declare sus valores iniciales y qué muestra el HUD; cambia `types.ts`, `registry.ts` y `GamePlayer`, y exige criterios de que ASTEROIDS no cambia. |
| Métrica extra (líneas, tiempo, combo) | 1) Solo en el HUD del canvas. 2) Ampliar el contrato (como arriba). |
| Victoria | 1) Termina la partida: overlay propio (p. ej. `¡COMPLETADO!` + puntuación) y `onGameOver`; el modal sigue diciendo FIN DEL JUEGO. 2) Reiniciar el ciclo de niveles con más dificultad. |
| Pausa / reinicio / menú propios | Quitarlos: los da `GamePlayer`. Si la referencia usa Escape para pausar, decidir si Escape también pausa (amplía el contrato) o se ignora. |
| Selector de nivel o trucos de depuración | Quitarlos: alteran puntuaciones comparables. |
| Tema claro/oscuro, `localStorage` propio | Quitarlos: la estética la pone el CRT y no se persiste nada fuera de `scores`. |
| Ratón | Escalar coordenadas: `(e.clientX - rect.left) * CANVAS_WIDTH / rect.width`. Listeners en el canvas, añadidos y quitados con `listen`/`unlisten`. Ojo: en `ready` el clic en el CRT empieza la partida; no debe contar como acción del juego. |
| Teclas fuera de `SCROLL_KEYS` (`ArrowDown` ya está; otras como `PageDown`) | Añadirlas a `SCROLL_KEYS` si desplazan la página. |
| `e.key` en vez de `e.code` | Pasar a `e.code` (como ASTEROIDS) para que no dependa de mayúsculas ni del layout. |
| Lógica por frame o `setInterval` | Pasar a `dt`. Describir la equivalencia a 60 Hz y añadir un criterio 60 Hz vs 144 Hz. |
| Assets | Copiarlos a `public/games/<id>/` (la referencia no se importa). Precargar en el motor y no arrancar el bucle hasta tenerlos; decidir qué se ve si fallan. |
| Sonido | Decidir si entra. Si entra: `HTMLAudioElement` o Web Audio creados en el motor, silencio en `pause`/`end`/`destroy`, y el primer sonido tras un gesto (empezar con Espacio o clic ya lo es). |
| Estado global | Encapsular en `createXEngine` (siempre). |

## Correspondencias con el catálogo simulado

`app/data/games.ts` tiene 8 entradas que fueron simuladas. Si la referencia encaja con una, lo natural es sustituirla como ROCAS → ASTEROIDS: renombrar `id`/`title`, reescribir `long` para que describa el juego real y añadir `controls`. Mantener la clase `cover-*` salvo que el usuario quiera otra (es interna).

Pistas actuales (verifícalas en `games.ts`): piezas que caen ↔ `caida` (`cover-tetro`); pala y bloques ↔ `bloque-buster` (`cover-bricks`); serpiente ↔ `serpentina`; laberinto con fantasmas ↔ `gloton`; filas de alienígenas ↔ `invasores`.

Para el título usa nombres propios del catálogo, como los existentes (CAÍDA, BLOQUE BUSTER), salvo que el usuario elija otro.
