# SPEC NN — RANARIA: río vivo

> **Estado:** Borrador
> **Depende de:** `juego-ranaria.md`
> **Fecha:** 2026-12-17
> **Tema de la jam:** RANARIA, juego elegido por el usuario (cruce tipo Frogger)
> **Orden en la jam:** 2 de 3
> **Objetivo:** Añadir a RANARIA tortugas que se hunden, cocodrilos y moscas, para que el río exija decidir cuándo esperar y cuándo arriesgar.

## Por qué existe este spec

En el juego base, el río es predecible: toda plataforma visible es segura y todo nenúfar libre vale lo mismo.
Esta ampliación rompe las dos certezas con peligros que siempre se avisan o se ven, y con una recompensa que tienta a esperar.
Los elementos llegan por niveles, para que el primer nivel siga siendo fácil de entender.

## Alcance

**Dentro:**

- Mosca en un nenúfar libre, con 200 puntos extra, desde el nivel 1.
- Un grupo de tortugas que se hunde en cada fila de tortugas, desde el nivel 2.
- Un cocodrilo en lugar de un tronco en la fila 1, desde el nivel 3.
- Un cocodrilo que asoma en un nenúfar libre, desde el nivel 3.
- Dibujo por código de los cuatro elementos y de sus avisos.
- Descripción de la ficha actualizada.

**Fuera de alcance (para futuros specs):**

- Sonido: va en la ampliación «sonido».
- Vidas extra.
- Serpientes, nutrias y rana que se rescata.
- Cambios en la carretera.
- Rankings separados por versión o temporada.
- Controles táctiles y gamepad.
- Tests automatizados.

## Modelo de datos

Sin cambios en Supabase ni en `GAME_REGISTRY`: RANARIA ya está dada de alta.

### `app/data/games.ts` (modifica)

| Campo | Valor |
| --- | --- |
| `long` | `"Salta entre carriles de coches a toda velocidad y cruza el río sobre troncos y tortugas que se hunden. Atrapa moscas, esquiva cocodrilos y llega a los nenúfares antes de que se acabe el tiempo."` |

### `app/games/ranaria/rules.ts` (modifica)

```ts
export type DeathCause = "car" | "water" | "screen" | "pad" | "time" | "croc"; // croc es nuevo
export type TurtleState = "up" | "warning" | "down";

export interface Visitor {
  kind: "fly" | "crocWarning" | "croc";
  pad: number; // índice del nenúfar, 0–4
}

// Campos nuevos de RanariaState
visitor: Visitor | null;
visitIndex: number; // posición en PAD_ORDER desde la que se busca el siguiente nenúfar

export const PAD_ORDER = [2, 0, 4, 1, 3];
export function turtleState(row: number, index: number, level: number, ticks: number): TurtleState;
export function isCroc(row: number, index: number, level: number): boolean;
```

## Comportamiento

### Qué aparece en cada nivel

| Elemento | Nivel 1 | Nivel 2 | Nivel 3 y siguientes |
| --- | --- | --- | --- |
| Mosca | Sí | Sí | Sí |
| Tortugas que se hunden | No | Sí | Sí |
| Cocodrilo en la fila 1 | No | No | Sí |
| Cocodrilo en un nenúfar | No | No | Sí |

Los tiempos de esta ampliación no cambian con el nivel. La velocidad y los huecos siguen creciendo como en el base.

### Reglas del base que cambian

1. Un grupo de tortugas hundido deja de ser un apoyo.
2. El objeto 0 de la fila 1 es un cocodrilo desde el nivel 3, y su cabeza mata.
3. Un nenúfar libre con un cocodrilo asomado mata.
4. Ocupar un nenúfar con mosca suma 200 puntos más.
5. Hay una causa de muerte nueva, `croc`.
6. Cambia el `long` de la ficha.

Todo lo demás sigue igual: campo, carretera, velocidades, huecos, tiempo por rana, vidas, esperas, controles, pausa y el resto de puntos.

### Tortugas que se hunden

- En las filas 5 y 2, solo se hunde el grupo con índice 0. Los demás siempre flotan.
- El ciclo dura 6 s (1440 pasos): `c = (ticks + desfase) mod 1440`.

| Estado | `c` | Duración | Apoyo |
| --- | --- | --- | --- |
| `up` | 0–839 | 3,5 s | Sí |
| `warning` | 840–1079 | 1 s | Sí |
| `down` | 1080–1439 | 1,5 s | No |

- Desfase: 0 en la fila 5 y 720 en la fila 2. Así no se hunden a la vez.
- Todo el grupo se hunde junto.
- Si la rana está encima cuando el grupo pasa a `down`, cae al agua en ese paso, con causa `water`.
- Un grupo hundido sigue avanzando y reaparece en su sitio.

En el tope de dificultad, saltar de la fila 3 a la 2 con un grupo hundido exige esperar como mucho 1,93 s, con un arrastre de unos 231 px.
Desde el centro de la pantalla hay margen suficiente, y el grupo solo está hundido 1,5 s.

### Cocodrilo en la fila 1

- Mide 160 px, igual que el tronco al que sustituye, y se mueve igual.
- Avanza hacia la izquierda, con la cabeza delante. La cabeza ocupa sus primeros 40 px y el lomo, los otros 120.
- Si `x` es su borde izquierdo, el centro de la rana muere en `x − 8` hasta `x + 40`, sin incluir este último.
- Desde `x + 40` hasta `x + 168`, la rana viaja sobre el lomo como en un tronco.
- La cabeza siempre mata; no abre ni cierra la boca.
- La causa de muerte es `croc`.

### Visitas a los nenúfares

Un solo ciclo de 10 s (2400 pasos) reparte las visitas: `v = ticks mod 2400`. Nunca hay dos a la vez.

| `v` | Visita | Efecto al saltar a ese nenúfar |
| --- | --- | --- |
| 0–479 | Ninguna | Normal |
| 480–1679 (5 s) | `fly` | Ocupa el nenúfar y suma 200 puntos extra |
| 1680–1919 (1 s) | `crocWarning` | Normal: ocupa el nenúfar y el cocodrilo se va |
| 1920–2399 (2 s) | `croc` | Pierde una vida; el nenúfar sigue libre |

- En los niveles 1 y 2, el tramo de cocodrilo queda vacío.
- El nenúfar se elige al empezar `fly` y al empezar `crocWarning`.
- Es el primer nenúfar libre de `PAD_ORDER`, empezando en `visitIndex` y dando la vuelta. Después, `visitIndex` pasa a la posición siguiente a la elegida.
- El paso de `crocWarning` a `croc` mantiene el mismo nenúfar.
- Si la rana ocupa el nenúfar de la visita, `visitor` pasa a `null` hasta la siguiente visita.
- Al subir de nivel, `visitor` pasa a `null` y `visitIndex` a 0.
- Perder una vida no cambia la visita en curso. El ciclo sigue durante las esperas.
- No hay azar, como en el base.

### Orden dentro de un paso

Se mantiene el orden del base, con dos añadidos:

- En el punto 1, tras avanzar `ticks`, se actualizan los estados de las tortugas y la visita.
- En el punto 6, las causas se comprueban así: nenúfar fallado, cocodrilo, vehículo, agua y salir de la pantalla. Saltar a un nenúfar libre con `croc` es causa `croc`.

Si la mosca se va en el mismo paso en que llega la rana, no suma los 200.

### Puntos

| Evento | Puntos |
| --- | --- |
| Ocupar un nenúfar con mosca | 50 + 10 por segundo entero restante + 200 |

Esperar a una mosca cuesta 10 puntos por segundo, así que compensa solo si llega en menos de 20 s.
Un nivel da como máximo 4.200 puntos. Superar 99.999.999 exigiría más de 23.000 niveles y más de 50 horas perfectas.

### Marcas ya guardadas

- Las marcas anteriores se conservan y comparten ranking con las nuevas.
- No se borran ni se ajustan: `scores` no tiene `UPDATE` ni `DELETE` para la app.
- Los peligros restan ventaja y las moscas la devuelven, pero las puntuaciones no son equivalentes.

### Dibujo

| Elemento | Forma | Color |
| --- | --- | --- |
| Tortugas en `warning` | Parpadean entre opacidad 1 y 0,35 cada 0,125 s | `--silver` |
| Tortugas en `down` | Solo ondas tenues en su posición | `--cyan` |
| Cocodrilo de la fila 1 | Lomo con crestas y cabeza triangular con dientes | Lomo `--cyan`, cabeza `--magenta` |
| Mosca | Cuerpo de 10 px y dos alas, centrada en el nenúfar | `--yellow` |
| Cocodrilo en aviso | Dos ojos de 6 px en el nenúfar | `--magenta` |
| Cocodrilo asomado | Cabeza de 32 px sobre el nenúfar | `--magenta` |

- Al atrapar una mosca se ve `+200` junto al nenúfar durante la espera, en `--yellow` y 10 px. Si es el quinto nenúfar, también se ve durante la espera de nivel.
- El golpe por `croc` usa el destello `--magenta` del base.
- Los ajustes finos se hacen con `/frontend-design`, sin cambiar la paleta ni las medidas de choque.

## Estructura de archivos

```
app/
  games/
    ranaria/
      rules.ts                    (modifica: tortugas, cocodrilos y moscas)
      engine.ts                   (modifica: dibujo de los elementos nuevos)
  data/games.ts                   (modifica: long de ranaria)
```

`RanariaCanvas.tsx`, `app/games/registry.ts` y `app/components/GamePlayer.tsx` no cambian. No hay migración ni assets.

## Plan de implementación

1. Añadir a `rules.ts` `turtleState` y su efecto en el apoyo. Añadir al dibujo de `engine.ts` el parpadeo y las ondas. `npx tsc --noEmit` pasa y en el nivel 2 se hunde un grupo por fila.
2. Añadir a `rules.ts` `isCroc`, la causa `croc` y la zona de la cabeza, y dibujar el cocodrilo en `engine.ts`. `npx tsc --noEmit` pasa y en el nivel 3 aparece en la fila 1.
3. Añadir a `rules.ts` `visitor`, `visitIndex` y el ciclo de visitas, con la mosca y sus 200 puntos. Dibujar la mosca y `+200` en `engine.ts`. `npx tsc --noEmit` pasa.
4. Añadir al ciclo el cocodrilo de los nenúfares, con su aviso y su dibujo. `npx tsc --noEmit` pasa.
5. Cambiar `long` en `app/data/games.ts`. La ficha muestra el texto nuevo.
6. Ejecutar `npm run lint` y `npm run build`, y corregir lo que falle al recorrer los criterios de aceptación en el navegador.

## Criterios de aceptación

**Tortugas**

- [ ] En el nivel 1 no se hunde ninguna tortuga.
- [ ] Desde el nivel 2 se hunde un solo grupo en la fila 5 y otro en la fila 2.
- [ ] `turtleState(5, 0, 2, t)` devuelve `up` en 0 y 839, `warning` en 840 y 1079, y `down` en 1080 y 1439.
- [ ] `turtleState(2, 0, 2, 0)` devuelve `up` y `turtleState(2, 0, 2, 120)` devuelve `warning`.
- [ ] El grupo parpadea durante 1 s antes de hundirse, y en ese tiempo aún sostiene a la rana.
- [ ] La rana que sigue encima al hundirse pierde una vida, y saltar sobre un grupo hundido también.

**Cocodrilos**

- [ ] En los niveles 1 y 2 no aparece ningún cocodrilo.
- [ ] Desde el nivel 3 hay exactamente uno en la fila 1, en lugar de un tronco.
- [ ] Caer sobre su cabeza quita una vida; caer sobre su lomo no, y arrastra a la rana.
- [ ] Desplazarse por el lomo hasta la cabeza quita una vida.
- [ ] El cocodrilo del nenúfar muestra los ojos durante 1 s y asoma durante 2 s.
- [ ] Saltar durante el aviso ocupa el nenúfar y el cocodrilo no llega a asomar.
- [ ] Saltar con el cocodrilo asomado quita una vida, no suma puntos y deja el nenúfar libre.

**Moscas**

- [ ] La primera mosca aparece a los 2 s de empezar el nivel en el nenúfar central y dura 5 s.
- [ ] Ocupar el nenúfar con la mosca suma 50, 200 y 10 por segundo entero restante.
- [ ] Ocupar otro nenúfar no suma los 200 y la mosca sigue en su sitio.
- [ ] Una visita nunca aparece en un nenúfar ocupado, y nunca hay dos a la vez.
- [ ] Con un solo nenúfar libre, las visitas aparecen siempre en él y el nivel se puede completar.

**Simulación de `rules.ts`**

- [ ] Un jugador automático, con un salto cada 0,1 s como máximo, completa los 5 nenúfares del nivel 11 sin agotar los 30 s de ninguna rana.
- [ ] Con las mismas pulsaciones en los mismos pasos, dos partidas dan el mismo resultado.
- [ ] Al subir de nivel, `ticks` y `visitIndex` valen 0 y `visitor` es `null`.

**Lo que no cambia**

- [ ] `laneFor` devuelve los mismos valores que en el base para todas las filas en los niveles 1, 6 y 11.
- [ ] Fila nueva, nenúfar sin mosca, segundos y nivel completado suman lo mismo que en el base.
- [ ] Se sigue empezando con 3 vidas y 30 s por rana, y no hay forma de ganar vidas.
- [ ] Pausar congela las tortugas y las visitas; reanudar las continúa desde el mismo punto.
- [ ] Perder la última vida por un cocodrilo muestra GAME OVER y abre el modal con la misma puntuación.
- [ ] JUGAR DE NUEVO empieza en el nivel 1, sin tortugas que se hunden ni cocodrilos.
- [ ] `select count(*) from scores where game_id = 'ranaria'` no disminuye, y las marcas anteriores siguen en el ranking.
- [ ] Los demás juegos reales se siguen jugando, pausando y guardando igual que antes.

**Integración**

- [ ] `npm run build` y `npm run lint` terminan sin errores.
- [ ] `/juegos/ranaria` muestra la descripción nueva.
- [ ] El canvas no pide ningún archivo de imagen ni de audio.
- [ ] La consola no muestra errores ni warnings de hydration.

## Decisiones

El usuario permitió llevar moscas y cocodrilos a una ampliación. El resto son decisiones de este spec:

- **Sí:** agrupar los tres elementos en un spec. **No:** uno por elemento; juntos cambian la misma zona, el río, y se equilibran entre sí.
- **Sí:** dejar fuera las vidas extra. **No:** añadirlas aquí; la descripción dice «3 vidas, sin vidas extra» y alargan partidas que ya no tienen límite.
- **Sí:** aparición gradual en los niveles 1, 2 y 3. **No:** todo desde el nivel 1; es demasiado que aprender a la vez.
- **Sí:** un solo grupo de tortugas por fila. **No:** toda la fila; podría no quedar ninguna plataforma.
- **Sí:** tortugas y cocodrilos con posiciones y tiempos fijos. **No:** azar; el ranking dependería de la suerte.
- **Sí:** la cabeza del cocodrilo siempre mata. **No:** boca que se abre y se cierra; añade un segundo ritmo difícil de ver en 40 px.
- **Sí:** aviso de 1 s antes de cada peligro que aparece. **No:** aparición directa; la muerte parecería injusta.
- **Sí:** mosca de 200 puntos. Equivale a 20 s de bonus y crea una duda real. **No:** más; convendría siempre esperarla.
- **Sí:** un solo ciclo para moscas y cocodrilos. **No:** dos independientes; podrían coincidir en el mismo nenúfar.
- **Sí:** conservar las marcas y el ranking. **No:** borrarlas con una migración; destruye datos de jugadores. **No:** un id nuevo; duplicaría el juego en el catálogo.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Las marcas del base y las de esta versión no son equivalentes | Aceptado y explicado en «Marcas ya guardadas». Implementar esta ampliación poco después del base reduce las mezclas. |
| El nivel 11 resulta demasiado difícil con todo junto | El criterio del jugador automático lo comprueba. Si falla, se acorta el estado `down` de las tortugas y se actualiza este spec. |
| El cocodrilo se confunde con un tronco | Cabeza en `--magenta`, color que en el río solo indica peligro. Comprobarlo a 375 px. |
| El parpadeo molesta a jugadores sensibles | Cuatro destellos por segundo en una zona pequeña y sin cambio de color. |

## Lo que **no** entra en este spec

- Sonido.
- Vidas extra.
- Serpientes, nutrias y rana que se rescata.
- Cambios en la carretera.
- Rankings separados por versión o temporada.
- Controles táctiles y gamepad.
- Tests automatizados.

Cada uno, si llega, va en su propio spec.
