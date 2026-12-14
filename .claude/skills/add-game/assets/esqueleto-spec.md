# Esqueleto de spec de juego real

Forma que debe tener `specs/NN-juego-<id>.md`. No es texto para copiar a ciegas: `<…>` son huecos, y los bloques marcados **heredado** se adaptan (nombres, teclas, textos) y se recortan si algo no aplica. Una frase por idea, nombres concretos, sin TODOs.

---

````markdown
# SPEC NN — Juego real <TÍTULO>

> **Estado:** Borrador
> **Depende de:** SPEC 05, SPEC 06
> **Fecha:** <fecha del contexto>
> **Objetivo:** <Portar el … de `references/started-games/<carpeta>/` | Crear …> como juego real de Arcade Vault, con partida en el Reproductor y ranking en Supabase.

## Por qué existe este spec

<2–4 frases: de dónde sale el juego, qué entrada del catálogo sustituye (si aplica) y qué tiene de distinto respecto a ASTEROIDS.>
Sigue el contrato juego ↔ plataforma de SPEC 05 y el leaderboard de SPEC 06; aquí solo se detalla lo propio de <TÍTULO>.

## Alcance

**Dentro:**

- <Renombrar <SIMULADO> a <TÍTULO>: título, id `<id>` y URL `/juegos/<id>`. | Nueva entrada `<id>` en `app/data/games.ts`.>
- Motor en TypeScript, sin React, con las reglas de <la referencia | este spec>.
- Componente canvas que monta el motor dentro del CRT.
- Registro en `GAME_REGISTRY` con los controles de la pantalla previa.
- Fila `<id>` en la tabla `games` mediante migración: el juego aparece en el catálogo con ranking real en la ficha y en el Salón.
- Ficha: descripción <corregida> y etiqueta `<controls>`.
- <Assets en `public/games/<id>/`, si aplica.>
- <Ampliación del contrato, si se decidió: qué archivo y para qué.>

**Fuera de alcance (para futuros specs):**

- Controles táctiles y gamepad.
- <Mecánicas, sonido, estética… que se hablaron y no entran.>
- Tests automatizados.

## Modelo de datos

### `app/data/games.ts` (modifica)

| Campo | Valor |
| --- | --- |
| `id` | `"<id>"` |
| `title` | `"<TÍTULO>"` |
| `long` | `"<descripción sin prometer lo que no hay>"` |
| `controls` | `"<TECLADO | TECLADO / RATÓN>"` |

<El resto de campos no cambia, incluida la clase `cover-…`.>

### Migración `add_game_<id>` (nueva)

```sql
insert into public.games (id, title) values ('<id>', '<TÍTULO>');
```

Sin cambios de esquema. <Si se renombra un id simulado: no hay puntuaciones que migrar ni redirect.>

### `app/games/<id>/engine.ts` (nuevo)

<Interfaz `XEngine` con `start`, `pause`, `resume`, `end`, `destroy` y `createXEngine(canvas, callbacks)`, igual que SPEC 05. Solo detalla lo que cambie.>

<Estado propio relevante: tablero, piezas, niveles… como tipos cortos.>

### `app/games/registry.ts` (modifica)

| Teclas | Acción |
| --- | --- |
| <…> | <…> |
| P | PAUSAR |

<Si se amplía el contrato: nuevos campos de `GameDefinition` / `GameStats` y su valor para ASTEROIDS, para que no cambie.>

## Comportamiento

### Reglas del juego

<Las constantes y reglas se copian de `game.js` sin cambios:>

- Canvas lógico de <800×600> <…>.
- <Vidas, niveles, qué sube el nivel, qué cambia por nivel.>
- Puntos: <tabla o lista exacta>.
- <Fin de partida y victoria.>

Hay <N> diferencias con la referencia:

- <Por frame → según el tiempo (`dt`).>
- <Sin pausa, reinicio, menú o tema propios: los da el Reproductor.>
- El overlay final muestra `GAME OVER` y `PUNTAJE: <n>`, sin instrucciones de reinicio.
- <…>

### Encaje en el Reproductor

<Heredado de SPEC 05 (fases `ready`/`playing`/`paused`/`over`, pausa automática, salir de la ruta, JUGAR DE NUEVO). Solo detalla lo propio:>

- HUD de la plataforma: puntuación = <…>, vidas = <…>, nivel = <…>.
- HUD del canvas: <qué muestra y dónde, con margen para las esquinas del CRT>.
- <Ratón: coordenadas escaladas; el clic que empieza la partida no cuenta como acción.>

### Teclado

| Tecla | Acción |
| --- | --- |
| <…> | <…> |
| P | Pausar y reanudar |

- Las teclas de `SCROLL_KEYS` llaman a `preventDefault()` durante `ready` y `playing`. <Teclas añadidas a `SCROLL_KEYS`, si alguna.>
- Se ignoran con foco en un campo de texto o con Ctrl, Alt o Meta.
- El Espacio que empieza la partida no <dispara | actúa>.
- <Acciones de una vez por pulsación: …>

### Leaderboard

Heredado de SPEC 06 sin cambios: GUARDAR PUNTUACIÓN inserta en `scores` con `game_id: "<id>"`; la ficha y el Salón leen `leaderboard`. La puntuación es entera y no supera 99.999.999.

## Estructura de archivos

```
app/
  games/
    <id>/
      engine.ts                   (nuevo)
      <Nombre>Canvas.tsx          (nuevo, "use client")
    registry.ts                   (modifica)
  data/games.ts                   (modifica)
public/games/<id>/                (nuevo, solo si hay assets)
supabase/migrations/<version>_add_game_<id>.sql   (nuevo)
app/lib/supabase/database.types.ts                 (regenerado)
```

`references/started-games/<carpeta>/` no se modifica ni se importa.

## Plan de implementación

1. Actualizar la entrada en `app/data/games.ts`. `npx tsc --noEmit` pasa. <Si renombra: la app no cambia de forma visible, porque el id aún no está en `games`.>
2. Portar las reglas a `app/games/<id>/engine.ts` con tipos estrictos y estado en la instancia. `npx tsc --noEmit` pasa.
3. <Paso por bloque grande de reglas si el motor supera ~50 líneas de lógica nueva: tablero, colisiones, niveles, HUD…>
4. Crear `<Nombre>Canvas.tsx` con el patrón de `AsteroidsCanvas.tsx` y registrarlo en `GAME_REGISTRY`. `npx tsc --noEmit` pasa.
5. <Assets: copiarlos a `public/games/<id>/` y precargarlos.>
6. <Ampliación del contrato, si la hay, comprobando que ASTEROIDS no cambia.>
7. Aplicar la migración `add_game_<id>` con `apply_migration`, guardar el SQL en `supabase/migrations/` con la versión de `list_migrations` y regenerar `database.types.ts`. `/juegos/<id>/jugar` carga la partida real.
8. Ejecutar `npm run lint` y `npm run build`, y recorrer los criterios de aceptación en el navegador.

## Criterios de aceptación

**Catálogo**

- [ ] `npm run build` y `npm run lint` terminan sin errores.
- [ ] `execute_sql` con `select * from games` incluye `<id>`, `<TÍTULO>`; existe `supabase/migrations/<version>_add_game_<id>.sql` y su versión coincide con `list_migrations`.
- [ ] `/juegos`, la home y el Salón muestran <TÍTULO>.
- [ ] `/juegos/<id>` muestra la etiqueta `<controls>` y la descripción nueva.
- [ ] <Si renombra: `/juegos/<id-antiguo>` muestra la página 404 del vault.>

**Partida** (<una por regla propia>)

- [ ] `/juegos/<id>/jugar` muestra los controles y "PULSA ESPACIO PARA EMPEZAR"; la puntuación se queda en 0 hasta empezar.
- [ ] Espacio empieza la partida sin <actuar>. Un clic en el CRT también la empieza.
- [ ] <Cada control hace su acción, sin que la página se desplace.>
- [ ] <Cada regla de puntos suma exactamente lo indicado.>
- [ ] <Condición de subida de nivel y qué cambia.>
- [ ] Puntuación, vidas y nivel coinciden siempre en el HUD de la plataforma y en el del canvas.
- [ ] <Criterio 60 Hz vs 144 Hz si se pasó lógica por frame a `dt`.>

**Pausa** (heredado)

- [ ] PAUSA y P detienen el juego y muestran "EN PAUSA"; REANUDAR y P lo continúan desde el mismo punto.
- [ ] Cambiar de pestaña o de ventana durante la partida la pausa, y al volver sigue en pausa.
- [ ] Pausar con una tecla de movimiento pulsada, soltarla y reanudar no deja la acción activa.
- [ ] Tras pulsar REANUDAR con el ratón, Espacio <actúa> y no vuelve a pausar.

**Fin de partida y ranking** (heredado)

- [ ] <Condición de fin> muestra GAME OVER en el canvas y abre el modal con la misma puntuación.
- [ ] FIN hace lo mismo con la puntuación del momento, también desde la pausa.
- [ ] Con el modal abierto, Espacio no reinicia la partida.
- [ ] GUARDAR PUNTUACIÓN crea una fila en `scores` con `game_id = '<id>'`, y no añade nada a `av_scores`.
- [ ] La marca aparece en el ranking de `/juegos/<id>` y en la pestaña <TÍTULO> del Salón.
- [ ] JUGAR DE NUEVO empieza al momento una partida con los valores iniciales.

**Integración** (heredado)

- [ ] Pulsar SALIR a mitad de partida y volver muestra la pantalla previa con el HUD a cero.
- [ ] Tras salir de la ruta, flechas y Espacio vuelven a desplazar la página.
- [ ] En desarrollo, con Strict Mode, hay un solo bucle activo y cada pulsación produce una sola acción.
- [ ] ASTEROIDS se sigue jugando, pausando y guardando igual que antes.
- [ ] El canvas llena el CRT sin deformarse a 1280 px y a 375 px de ancho, y el HUD del canvas no queda recortado.
- [ ] La consola no muestra errores ni warnings de hydration.

## Decisiones

- **Sí:** <sustituir <SIMULADO> | entrada nueva>. **No:** <la alternativa>, <motivo>.
- **Sí:** seguir el contrato de SPEC 05 (motor sin React, canvas fino, registro). **No:** reproductor propio ni iframe.
- **Sí:** la fila en `games` se inserta después de registrar el juego. **No:** antes; se vería simulado y guardaría en `av_scores`.
- **Sí:** quitar <pausa/reinicio/menú/tema> de la referencia; los da el Reproductor.
- <Una por cada choque resuelto en la fase 2, con la opción descartada.>

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| <…> | <…> |

## Lo que **no** entra en este spec

- <Repetir "Fuera de alcance".>

Cada uno, si llega, va en su propio spec.
````
