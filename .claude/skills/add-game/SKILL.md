---
name: add-game
description: Diseña el spec para añadir un juego real a Arcade Vault (motor canvas + GamePlayer + leaderboard en Supabase), portándolo desde references/started-games/ o creándolo desde una descripción. Solo genera el spec en specs/; la implementación va con /spec-impl.
disable-model-invocation: true
argument-hint: '<carpeta de references/started-games/ o descripción del juego>'
allowed-tools: Read, Glob, Grep, Write, AskUserQuestion, Bash(ls:*), Bash(cat:*), Bash(date:*), Bash(wc:*)
---

# /add-game — Spec de un juego real con leaderboard

## Contexto de la sesión

Fecha de hoy (úsala en la cabecera del spec, nunca la inventes):
!`date +%F`

Specs existentes:
!`ls specs/`

Juegos de referencia disponibles:
!`ls references/started-games/ 2>/dev/null || echo "No hay carpeta de referencias"`

Juegos reales ya registrados (`app/games/registry.ts`):
!`cat app/games/registry.ts`

Migraciones aplicadas:
!`ls supabase/migrations/ 2>/dev/null`

---

## Qué hace esta skill

Produce **un único archivo**: `specs/NN-juego-<slug>.md`, en estado `Borrador`, que describe cómo convertir un juego en juego real de Arcade Vault: motor canvas en TypeScript, integración con `GamePlayer` (fases, pausa, foco, HUD, modal), fila en la tabla `games` y ranking en Supabase.

**No escribe código, no aplica migraciones y no toca otros archivos.** Termina cuando el spec está guardado. El usuario lo revisa, lo marca `Aprobado` y lo implementa con `/spec-impl`.

El motivo: SPEC 05 (ASTEROIDS) y SPEC 06 (leaderboard) fijaron un contrato con muchos detalles no obvios (Strict Mode, `<Activity>`, foco, teclas en fase de captura, FK de `scores`, catálogo desde `games`). Cada juego nuevo debe repetirlos sin redescubrirlos, y decidir explícitamente lo que el juego tenga de distinto. Un spec que se salte esas decisiones produce un juego que "funciona" pero rompe la pausa, el reinicio o el guardado.

Responde en el idioma del prompt inicial (normalmente español). El spec se escribe en español, con los mismos encabezados y estados que `specs/05-juego-asteroids.md` y `specs/06-leaderboard-y-tabla-juegos.md`.

## Archivos de apoyo

- `.claude/skills/spec/SKILL.md` y `.claude/skills/spec/template.md` — la skill `/spec` del proyecto: el método spec-driven, la plantilla general de un spec y las reglas para escribirlo y guardarlo. **Léelos siempre antes de crear el archivo de especificación** (en la fase 3, como muy tarde). Esta skill es una especialización de `/spec` para juegos: lo que `/spec` dice sobre cómo redactar, numerar, fechar, marcar el estado y guardar un spec también vale aquí.
- `references/contrato-plataforma.md` — el contrato juego ↔ plataforma tal como está implementado. **Léelo siempre** antes de las preguntas.
- `references/analisis-referencia.md` — qué inventariar en un juego de `references/started-games/` y los choques típicos con el contrato. Léelo cuando el juego venga de referencias (y también si viene de una descripción, para la lista de choques).
- `assets/esqueleto-spec.md` — la forma del spec, con el texto invariante (criterios y decisiones que todo juego hereda). Léelo antes de escribir el spec.

## Flujo

Sigue las cuatro fases en orden. La fase 2 no se salta: el valor de esta skill está en las decisiones que obliga a tomar.

### Fase 1 — Contexto y origen del juego

1. Lee `CLAUDE.md`, `specs/05-juego-asteroids.md` y `specs/06-leaderboard-y-tabla-juegos.md`. Son el precedente; el spec nuevo debe sonar igual.
2. Lee `references/contrato-plataforma.md` y luego, del código real, al menos `app/games/types.ts`, `app/games/registry.ts`, `app/games/keyboard.ts`, `app/games/asteroids/AsteroidsCanvas.tsx`, las secciones de ciclo de vida de `app/games/asteroids/engine.ts` (`createAsteroidsEngine` en adelante) y `app/components/GamePlayer.tsx`. Si el código ya no coincide con el contrato, manda el código: anótalo para avisar al usuario.
3. Lee `app/data/games.ts` y la última migración de `supabase/migrations/`.
4. Determina el origen con `$ARGUMENTS`:
   - **Carpeta de referencias** (`03-tetris`, `tetris`, `04`…): localízala en `references/started-games/`. Lee **todos** sus archivos de código (`game.js`, `levels.js`, `index.html`, CSS, README) y lista los assets. Haz el inventario de `references/analisis-referencia.md`.
   - **Descripción de un juego nuevo**: no hay código que portar. Tu trabajo es convertir la descripción en reglas concretas (constantes, puntos, vidas, niveles, controles, fin de partida). Todo lo que la descripción no diga es una pregunta de la fase 2.
   - **Vacío**: lista las carpetas de referencia y pregunta si porta una de ellas o describe un juego nuevo. Para y espera.
5. Busca en `app/data/games.ts` si ya hay una entrada simulada que corresponda al juego (p. ej. un juego de piezas que caen ↔ `caida`, uno de romper bloques ↔ `bloque-buster`). Así pasó con ROCAS → ASTEROIDS.
6. Antes de preguntar, muestra al usuario un resumen breve: origen, inventario (o reglas deducidas) y la lista de choques con el contrato que has detectado. Es la base de las preguntas.

### Fase 2 — Decisiones

Pregunta en bloques de 3–4 con `AskUserQuestion`, opción recomendada primero y marcada `(Recommended)`, con el motivo en la descripción. Espera la respuesta de cada bloque. No preguntes lo que el contrato ya fija (eso va al spec como heredado, no se reabre); pregunta solo lo que es propio de este juego.

Decisiones a cerrar siempre (salta las que el origen ya resuelva sin ambigüedad):

**Identidad y catálogo**
- ¿Sustituye a una entrada simulada de `games.ts` (renombrar id, título, `long`) o es una entrada nueva? Recomendación por defecto: sustituir si hay una equivalente; evita dos juegos casi iguales y es lo que hizo SPEC 05.
- Id (slug `^[a-z0-9-]+$`), título en mayúsculas, `long` (sin prometer mecánicas que el juego no tiene), etiqueta `controls` de la ficha, clase de portada (reutilizar la existente salvo que el usuario quiera otra).

**Reglas**
- Qué reglas y constantes se copian sin cambios y cuáles cambian. Lista las diferencias explícitas, como hace SPEC 05 ("Hay tres diferencias con la referencia").
- Puntuación: siempre entera y como máximo 99.999.999 (`CHECK` de `scores`).
- Fin de partida: qué lo provoca. Si la referencia tiene victoria ("completaste el juego"), ¿termina la partida con el modal, o el juego continúa (bucle de niveles)?

**Encaje con el contrato** (los choques detectados en la fase 1)
- HUD: `GameStats` es `{ score, lives, level }` y `GamePlayer` arranca con `{ 0, 3, 1 }`. Si el juego no tiene vidas, tiene otro número inicial o tiene otra métrica (líneas, tiempo), hay que decidir: mapear (p. ej. vidas fijas a 1), ampliar el contrato (cambia `types.ts` y `GamePlayer`, y obliga a comprobar que ASTEROIDS no cambia) o dejar la métrica solo en el HUD del canvas.
- Tamaño lógico del canvas: el CRT espera 800×600 escalado por CSS. Si la referencia usa otro tamaño (p. ej. un tablero vertical), ¿se redibuja dentro de 800×600 con paneles laterales, o se cambia el encaje del canvas?
- HUD del canvas: ¿se conserva el propio además del de la plataforma (como ASTEROIDS) o se quita? Si la referencia pinta HUD en el DOM, hay que llevarlo al canvas o descartarlo.
- Controles: solo teclado, o también ratón (coordenadas a escalar desde `getBoundingClientRect`). Teclas que choquen con las reservadas por la plataforma (P, Espacio para empezar) o que haya que añadir a `SCROLL_KEYS`.
- Pausa, reinicio, menús, selector de nivel, tema claro/oscuro o `localStorage` propios de la referencia: lo normal es quitarlos porque la plataforma ya los da. Confírmalo.
- Assets (sprites, sonidos): dónde van (`public/games/<id>/`, la carpeta `public/` aún no existe), cómo se precargan antes de `start()` y, si hay sonido, si entra en el spec y cómo se silencia en pausa.
- Tiempo: si la referencia avanza por frame, ¿se pasa a `dt` como el frenado de ASTEROIDS? Recomendado: sí, por comparabilidad de puntuaciones.

**Alcance**
- Qué queda fuera (táctil, gamepad, mecánicas nuevas, estética neón…). Todo lo que surja y no entre va a "Fuera de alcance".

Para cuando puedas responder sin suponer nada: qué archivos aparecen o cambian, cuál es el primer y el último paso del plan, y cómo se comprueba que está terminado.

Si el usuario pide saltarse las preguntas, recuérdale que son la razón de ser de la skill. Si insiste, respeta su decisión, elige las recomendaciones por defecto y anótalo en Decisiones ("Definición rápida sin aclaración detallada").

### Fase 3 — Escribir el spec

Antes de escribir nada, lee `.claude/skills/spec/SKILL.md` (fases 3 y 4, "Hard rules" y "Common mistakes to avoid") y `.claude/skills/spec/template.md` (secciones y "Global rules about the whole document"). Úsalos como referencia de cómo se redacta un spec en este proyecto. Precedencia si chocan:

1. `assets/esqueleto-spec.md` y las reglas de esta skill para lo específico de juegos (secciones extra como "Comportamiento" y "Estructura de archivos", criterios heredados, orden del plan, slug `juego-<id>`).
2. `/spec` para todo lo demás: forma de cada sección, criterios booleanos, decisiones con motivo, pasos commitables, sin TODOs, numeración, fecha, estado y guardado.
3. El idioma y los encabezados de SPEC 05/06 mandan sobre las etiquetas en inglés de la plantilla (`Estado`, `Borrador`, `Alcance`…).

No ejecutes `/spec` como skill ni repitas su flujo de preguntas: las preguntas ya se hicieron en la fase 2 de esta skill.

Después lee `assets/esqueleto-spec.md` y escribe el spec completo de una vez (sin pedir confirmación por secciones si la fase 2 quedó cerrada). Reglas:

- Nombres concretos: rutas, ids, constantes, textos de pantalla exactos.
- El plan sigue el orden del esqueleto. Cada paso deja la app funcionando y dice cómo se comprueba. En especial: la fila en `games` se inserta **después** de registrar el juego en `GAME_REGISTRY`, porque en cuanto existe la fila el juego aparece en el catálogo, y si aún no está registrado se vería simulado y su guardado iría a `av_scores`.
- Criterios de aceptación booleanos. Incluye los heredados del esqueleto (adaptando nombres) más los propios de las reglas de este juego: al menos uno por regla de puntuación, uno por cambio de nivel y uno por cada diferencia con la referencia.
- Decisiones con su motivo, incluidas las descartadas.
- Sin código largo: solo interfaces, tablas y fragmentos SQL cortos.
- No reproduzcas en el spec el contrato entero: refiérete a SPEC 05/06 para lo heredado y detalla solo lo nuevo o lo que cambia.

### Fase 4 — Guardar y parar

Sigue la fase 4 de `.claude/skills/spec/SKILL.md` (incluido crear `specs/.spec-config.yml` con su contenido por defecto solo si no existe), con estas concreciones:

1. Número: el mayor de `specs/` + 1, con dos dígitos. Slug: `juego-<id>` (p. ej. `07-juego-caida.md`), salvo que el spec también amplíe el contrato y el usuario prefiera otro nombre.
2. Cabecera: `**Estado:** Borrador`, `**Depende de:** SPEC 05, SPEC 06` (más los que apliquen; comprueba que existen), `**Fecha:**` con la fecha del contexto.
3. Escribe `specs/NN-juego-<id>.md`. Si ya existe, pregunta antes de sobrescribir.
4. Confirma con: ruta del archivo, resumen de 3–5 líneas de las decisiones clave, cualquier discrepancia contrato ↔ código que encontraras, y el siguiente paso: revisarlo, cambiar el estado a `Aprobado` y ejecutar `/spec-impl NN-juego-<id>`.
5. Para. No propongas implementar ni escribas código.

## Reglas

- Nunca escribas otro archivo que el spec (y `specs/.spec-config.yml` solo si no existe, como indica `/spec`). Nada de código, migraciones ni cambios en `references/`.
- `references/started-games/` no se modifica ni se importa desde la app: el spec lo dice explícitamente.
- No inventes reglas que la referencia no tiene ni descartes en silencio las que tiene: cada diferencia es una decisión anotada.
- Si el juego necesita cambiar el contrato (`types.ts`, `GamePlayer`, `keyboard.ts`), el spec lo dice en Alcance, añade criterios de que ASTEROIDS sigue igual y lo justifica en Decisiones.
- Si el juego es demasiado grande para un spec (varios modos, editor, multijugador), propón dividirlo antes de seguir.
