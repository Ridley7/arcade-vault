"use client";

import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";
import {
  pressKey,
  releaseKey,
  REPEAT_DELAY_MS,
  REPEAT_INTERVAL_MS,
  type PadDir,
  type PadSlot,
  type TouchControls,
} from "@/app/games/touch";

// Flecha de la cruceta: slot fijo y nombre accesible. El triángulo es CSS:
// la fuente pixel no trae ▲ ◀ y el respaldo los dibuja de tamaños distintos.
const ARROWS: Record<PadDir, { slot: PadSlot; name: string }> = {
  ArrowUp: { slot: "top", name: "Arriba" },
  ArrowLeft: { slot: "left", name: "Izquierda" },
  ArrowRight: { slot: "right", name: "Derecha" },
  ArrowDown: { slot: "bottom", name: "Abajo" },
};

const DPAD_ORDER: PadDir[] = ["ArrowUp", "ArrowLeft", "ArrowRight", "ArrowDown"];

// Pulsación en curso de un botón: su dedo, su temporizador y el elemento pintado como pulsado
interface Held {
  code: string;
  pointerId: number;
  timer: ReturnType<typeof setTimeout>;
  el: HTMLElement;
}

// Fuera del canvas: devuelve cruceta y rombo como dos elementos que coloca la
// rejilla de GamePlayer (.touch-stage). Siempre montado; activo solo en playing.
export function TouchPad({ controls, active }: { controls: TouchControls; active: boolean }) {
  // Por id de botón (no por code): cada botón sigue su propio pointerId
  const held = useRef(new Map<string, Held>());

  function release(id: string) {
    const h = held.current.get(id);
    if (!h) return;
    clearTimeout(h.timer);
    held.current.delete(id);
    delete h.el.dataset.pressed;
    releaseKey(h.code);
  }

  function press(id: string, code: string, e: ReactPointerEvent<HTMLElement>) {
    e.preventDefault();
    if (!active || held.current.has(id)) return; // inactivo, u otro dedo sobre el mismo botón
    const el = e.currentTarget;
    // Deslizar el dedo fuera no cambia de botón: el puntero queda capturado
    el.setPointerCapture(e.pointerId);
    el.dataset.pressed = "";
    pressKey(code, false);
    // Autorrepetición como la del teclado: primera a los 200 ms, luego cada 50 ms
    const repeat = () => {
      pressKey(code, true);
      const h = held.current.get(id);
      if (h) h.timer = setTimeout(repeat, REPEAT_INTERVAL_MS);
    };
    held.current.set(id, { code, pointerId: e.pointerId, timer: setTimeout(repeat, REPEAT_DELAY_MS), el });
  }

  // Al dejar de estar activo (pausa, fin) o al desmontar (cambio de ruta): suelta
  // todo lo pulsado. Va antes que el pause() del motor, que corre en el efecto del canvas.
  useEffect(() => {
    if (!active) return;
    const map = held.current;
    return () => {
      for (const h of map.values()) {
        clearTimeout(h.timer);
        delete h.el.dataset.pressed;
        releaseKey(h.code);
      }
      map.clear();
    };
  }, [active]);

  const handlers = (id: string, code: string) => ({
    onPointerDown: (e: ReactPointerEvent<HTMLElement>) => press(id, code, e),
    onPointerUp: () => release(id),
    onPointerCancel: () => release(id),
    onLostPointerCapture: () => release(id),
  });

  const dpad = DPAD_ORDER.filter((d) => controls.dpad.includes(d));

  const groupProps = {
    role: "group",
    "aria-disabled": !active || undefined,
    "data-inactive": active ? undefined : "",
    onContextMenu: (e: { preventDefault(): void }) => e.preventDefault(),
  };

  return (
    <>
      <div className="touch-dpad" aria-label="Cruceta" {...groupProps}>
        {/* Núcleo de la cruz: decorativo, une los brazos visibles */}
        {dpad.length > 0 && <span className="touch-hub" aria-hidden="true" />}
        {dpad.map((dir) => {
          const { slot, name } = ARROWS[dir];
          return (
            <button
              key={dir}
              type="button"
              tabIndex={-1}
              aria-label={name}
              className="touch-btn touch-arrow"
              data-slot={slot}
              {...handlers(`dpad-${dir}`, dir)}
            >
              <span className="touch-tri" aria-hidden="true" />
            </button>
          );
        })}
      </div>

      <div className="touch-actions" aria-label="Botones" {...groupProps}>
        {controls.buttons.map(({ slot, label, code }) => (
          <button
            key={slot}
            type="button"
            tabIndex={-1}
            className="touch-btn touch-action"
            data-slot={slot}
            {...handlers(`btn-${slot}`, code)}
          >
            {label}
          </button>
        ))}
      </div>
    </>
  );
}
