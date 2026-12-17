# SPEC NN — RANARIA: sonido

> **Estado:** Borrador
> **Depende de:** `juego-ranaria.md`, `ranaria-rio-vivo.md`
> **Fecha:** 2026-12-17
> **Tema de la jam:** RANARIA, juego elegido por el usuario (cruce tipo Frogger)
> **Orden en la jam:** 3 de 3
> **Objetivo:** Añadir a RANARIA efectos de sonido sintetizados por código, con un aviso de los últimos segundos y la tecla M para silenciarlos.

## Por qué existe este spec

La mirada del jugador está en el tráfico y el río, no en la barra de tiempo.
Un pitido en los últimos 5 segundos avisa sin obligar a apartar la vista, y cada efecto confirma qué ha pasado.
ARKANOID ya tiene sonido con tecla M, pero usa archivos. Aquí se sintetiza con Web Audio, así que no hay assets ni licencias.

## Alcance

**Dentro:**

- 8 efectos sintetizados con osciladores de Web Audio.
- Tecla M para silenciar y activar el sonido.
- Texto `SIN SONIDO` en el HUD del canvas.
- Control `M` en la pantalla previa.

**Fuera de alcance (para futuros specs):**

- Música de fondo.
- Control de volumen y preferencia de sonido guardada.
- Compartir el sonido con otros juegos.
- Botón de sonido en el Reproductor.
- Controles táctiles y gamepad.
- Tests automatizados.

## Modelo de datos

Sin cambios en Supabase ni en `app/data/games.ts`.

### `app/games/ranaria/rules.ts` (modifica)

```ts
export type RanariaEvent = "hop" | "crash" | "splash" | "pad" | "fly" | "level" | "tick" | "over";

// Segundo parámetro nuevo y opcional
export function createRanariaRules(
  startLevel?: number,
  onEvent?: (event: RanariaEvent) => void, // una vez por paso como máximo
): /* sin cambios */;
```

Las reglas solo avisan de lo que ha pasado. No dependen de si hay sonido.

### `app/games/ranaria/sound.ts` (nuevo)

```ts
export interface RanariaSound {
  play(event: RanariaEvent): void;
  stop(): void;          // corta lo que esté sonando
  toggleMuted(): void;
  readonly muted: boolean;
  unlock(): void;        // crea o reanuda el AudioContext; se llama en start y resume
  destroy(): void;       // corta y cierra el AudioContext
}
export function createRanariaSound(): RanariaSound;
```

Todo el estado está dentro de la instancia: contexto, volumen general y osciladores en curso.

### `app/games/registry.ts` (modifica)

Controles de `ranaria`:

| Teclas | Acción |
| --- | --- |
| `← → ↑ ↓` | SALTAR |
| `W A S D` | SALTAR |
| `M` | SONIDO |
| `P` | PAUSAR |

## Comportamiento

### Reglas del base y de «río vivo» que cambian

1. `KeyM` pasa a ser una tecla del juego.
2. La pantalla previa muestra un control más.
3. El HUD del canvas puede mostrar `SIN SONIDO`.

Las reglas, los puntos, la dificultad y los tiempos no cambian. Las marcas guardadas siguen siendo comparables.

### Efectos

| Evento | Cuándo | Onda | Frecuencias (Hz) | Duración |
| --- | --- | --- | --- | --- |
| `hop` | Un salto aplicado | `square` | De 300 a 600 | 80 ms |
| `crash` | Muerte por `car`, `croc`, `pad`, `screen` o `time` | `sawtooth` | De 400 a 80 | 300 ms |
| `splash` | Muerte por `water` | `sine` | De 600 a 100 | 400 ms |
| `pad` | Nenúfar ocupado sin mosca | `square` | 523, 659, 784 | 3 × 80 ms |
| `fly` | Nenúfar ocupado con mosca | `square` | 988, 1319 | 60 + 120 ms |
| `level` | Quinto nenúfar ocupado | `square` | 523, 659, 784, 1047 | 4 × 110 ms |
| `tick` | Aviso de tiempo | `square` | 880 | 60 ms |
| `over` | Última vida perdida | `triangle` | 392, 330, 262 | 3 × 180 ms |

- «De a a b» es un barrido exponencial en toda la duración. Las listas son notas seguidas, sin silencio entre ellas.
- Volumen de cada oscilador: 0,12. Baja a 0,001 de forma exponencial en los últimos 30 ms de cada nota o barrido, para evitar chasquidos.
- Los efectos se pueden solapar.

### Qué evento gana

Cada paso emite como máximo un evento. Si coinciden varios, gana el primero de esta lista:

1. `over`
2. `crash` o `splash`
3. `level`
4. `fly`
5. `pad`
6. `hop`
7. `tick`

- Un salto que acaba en muerte, nenúfar o nivel no suena como `hop`.
- La última muerte suena solo como `over`, sea cual sea la causa.
- Un salto ignorado no emite nada.

### Aviso de tiempo

- `tick` se emite cuando `timeTicks` pasa a valer 1200, 960, 720, 480 y 240: quedan 5, 4, 3, 2 y 1 segundos.
- Durante las esperas no baja el tiempo, así que no suena.

### Ciclo de vida del sonido

- El `AudioContext` se crea en el primer `start()`, que siempre llega tras Espacio o un clic.
- `pause()`, `end()`, `destroy()` y un nuevo `start()` cortan lo que esté sonando.
- Al perder la última vida se corta lo anterior y suena `over` entero, unos 0,54 s. Después no suena nada.
- FIN corta el sonido y no reproduce `over`.
- Al reanudar no se recupera el efecto cortado.
- Si el navegador no permite crear o reanudar el contexto, el error se ignora y la partida sigue sin sonido.

### Silencio

- Empieza activado. M lo silencia o lo activa, también para el efecto en curso, cambiando el volumen general entre 1 y 0.
- M actúa una vez por pulsación y solo durante `playing`. Se ignora con foco en un campo de texto o con Ctrl, Alt o Meta.
- El silencio se conserva tras la pausa y tras JUGAR DE NUEVO. Se pierde al salir de la ruta. No se guarda en `localStorage`.
- Con el sonido silenciado, el HUD del canvas muestra `SIN SONIDO` en `--ink-dim`, a 10 px, alineado a la derecha en `x = 660` y centrado en `y = 35`. Queda entre `NIVEL` y las vidas.

## Estructura de archivos

```
app/
  games/
    ranaria/
      sound.ts                    (nuevo: síntesis y silencio)
      rules.ts                    (modifica: onEvent)
      engine.ts                   (modifica: reproduce eventos, tecla M y SIN SONIDO)
    registry.ts                   (modifica: control M)
```

`RanariaCanvas.tsx`, `app/games/keyboard.ts`, `app/games/types.ts` y `app/components/GamePlayer.tsx` no cambian. No hay migración ni archivos de audio.

## Plan de implementación

1. Añadir `RanariaEvent` y `onEvent` a `rules.ts`, con la prioridad y el aviso de tiempo. `npx tsc --noEmit` pasa y el juego funciona igual.
2. Crear `sound.ts` con los 8 efectos, el corte, el silencio y el cierre. `npx tsc --noEmit` pasa.
3. Conectar `sound.ts` en `engine.ts` con los eventos y con `start`, `pause`, `resume`, `end` y `destroy`. Se oyen los efectos al jugar.
4. Añadir a `engine.ts` la tecla M y `SIN SONIDO`, y a `registry.ts` el control `M`. La pantalla previa lo muestra y M silencia la partida.
5. Ejecutar `npm run lint` y `npm run build`, y corregir lo que falle al recorrer los criterios de aceptación en el navegador.

## Criterios de aceptación

**Efectos**

- [ ] Saltar, morir atropellada, caer al agua, ocupar un nenúfar, atrapar una mosca y completar el nivel suenan distinto.
- [ ] En una simulación de `rules.ts`, cada paso llama a `onEvent` una vez como máximo.
- [ ] En una simulación, saltar al agua emite solo `splash`, y con la última vida emite solo `over`.
- [ ] En una simulación, ocupar el quinto nenúfar con mosca emite solo `level`.
- [ ] Un salto contra el borde no suena.
- [ ] Dejar pasar el tiempo sin saltar emite `tick` 5 veces y después `crash`.

**Silencio**

- [ ] La pantalla previa muestra `M` con la acción SONIDO, sin recortarse a 375 px de ancho.
- [ ] M silencia el juego y muestra `SIN SONIDO`; M otra vez lo activa y quita el texto.
- [ ] Mantener M pulsada cambia el sonido una sola vez.
- [ ] `SIN SONIDO` no se solapa con el nivel ni con las vidas.
- [ ] El silencio sigue tras pausar y tras JUGAR DE NUEVO, y se pierde al salir de la ruta y volver.
- [ ] Se puede escribir la letra M en el campo del nombre, sin cambiar el sonido.

**Ciclo de vida**

- [ ] En pausa no suena nada, y al reanudar los efectos nuevos vuelven a sonar.
- [ ] Perder la última vida suena como `over`, y FIN no suena.
- [ ] Salir de la ruta corta el sonido.
- [ ] En desarrollo, con Strict Mode, cada evento suena una sola vez.
- [ ] Con `AudioContext` anulado en la consola antes de entrar en la ruta, la partida se juega sin sonido y sin errores.
- [ ] El juego no pide ningún archivo de audio.

**Lo que no cambia**

- [ ] Con las mismas pulsaciones en los mismos pasos, `rules.ts` da el mismo resultado con `onEvent` y sin él.
- [ ] La puntuación, las vidas, el nivel y la dificultad funcionan como antes.
- [ ] El ranking de RANARIA conserva las marcas anteriores.
- [ ] M sigue funcionando en ARKANOID, y los demás juegos reales no cambian.
- [ ] `npm run build` y `npm run lint` terminan sin errores, y la consola no muestra errores ni warnings de hydration.

## Decisiones

El usuario permitió llevar el sonido a una ampliación. El resto son decisiones de este spec:

- **Sí:** un spec propio. **No:** incluirlo en «río vivo»; aquel cambia las reglas y este solo cómo se perciben.
- **Sí:** sintetizar con Web Audio. **No:** archivos de audio; exigen buscar y comprobar licencias.
- **Sí:** tecla M y silencio sin guardar, igual que ARKANOID. **No:** guardar la preferencia; ningún juego persiste nada fuera de `scores`.
- **Sí:** un evento por paso, con prioridad. **No:** reproducirlos todos; un salto al nenúfar sonaría como tres efectos mezclados.
- **Sí:** aviso solo en los últimos 5 s. **No:** un tictac continuo; cansa y deja de avisar.
- **Sí:** sonar `over` al perder la última vida. **No:** silencio inmediato como ARKANOID; aquí el efecto es breve y cierra la partida.
- **Sí:** `sound.ts` dentro de `ranaria`. **No:** un módulo compartido; ARKANOID usa archivos y solo habría un juego que lo aprovechara.
- **Sí:** sin música. **No:** melodía de fondo; taparía el aviso de tiempo y exige componerla.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| El navegador bloquea el audio | El contexto se crea tras Espacio o clic. Si aun así falla, se ignora. |
| Los osciladores se acumulan en partidas largas | Cada uno se detiene al terminar su nota y se quita de la lista con `onended`. |
| Cada motor de Strict Mode abre un `AudioContext` | Solo se crea en `start()` y `destroy()` lo cierra. |
| Los efectos resultan estridentes | Volumen de 0,12 por efecto y M siempre disponible. |

## Lo que **no** entra en este spec

- Música de fondo.
- Control de volumen y preferencia de sonido guardada.
- Compartir el sonido con otros juegos.
- Botón de sonido en el Reproductor.
- Controles táctiles y gamepad.
- Tests automatizados.

Cada uno, si llega, va en su propio spec.
