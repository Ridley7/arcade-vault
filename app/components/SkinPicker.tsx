"use client";

import { SKIN_IDS, SKIN_LABELS, type SkinId, type SkinSwatch } from "@/app/games/skins";

type Props = {
  gameId: string;
  swatches: Record<SkinId, SkinSwatch>;
  value: SkinId;
  onChange: (skin: SkinId) => void;
};

// Radios nativos: Tab entra por la opción marcada y las flechas cambian de skin.
// GamePlayer ignora las teclas que llegan a un input (isForeignKey), salvo P.
// Activo en todas las fases: jugando, GamePlayer quita el foco tras cada cambio.
export function SkinPicker({ gameId, swatches, value, onChange }: Props) {
  return (
    <fieldset className="m-0 mb-4.5 min-w-0 border-0 p-0">
      {/* float: así la leyenda entra en el flujo y se alinea con las opciones */}
      <legend className="mono float-left mb-2 w-full p-0 text-[10px] tracking-[0.14em] text-ink-dim sm:mr-4 sm:mb-0 sm:w-auto sm:leading-[40px]">
        SKIN
      </legend>
      <div className="clear-both grid grid-cols-3 gap-2 sm:clear-none sm:flex sm:gap-2.5">
        {SKIN_IDS.map((id) => {
          const { bg, colors } = swatches[id];
          const selected = id === value;
          return (
            <label
              key={id}
              className="pixel relative flex min-w-0 cursor-pointer flex-col items-center gap-2 border border-line px-1.5 py-2.5 text-[9px] tracking-[0.04em] text-ink-dim transition-colors hover:text-ink has-checked:border-cyan has-checked:text-cyan has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-yellow sm:h-10 sm:flex-row sm:gap-2.5 sm:px-3 sm:py-0 sm:tracking-[0.12em]"
            >
              <input
                type="radio"
                name={`skin-${gameId}`}
                value={id}
                checked={selected}
                onChange={() => onChange(id)}
                className="sr-only"
              />
              {/* Mini pantalla: el canvas está oculto en ready, esto es lo que se ve de la skin */}
              <span
                aria-hidden
                className="flex shrink-0 items-center gap-0.75 rounded-[2px] px-1.25 py-1 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]"
                style={{ background: bg }}
              >
                {colors.map((c, i) => (
                  <span key={i} className="block size-2.5" style={{ background: c }} />
                ))}
              </span>
              <span className="whitespace-nowrap">
                <span aria-hidden className={selected ? "" : "invisible"}>
                  ▸{" "}
                </span>
                {SKIN_LABELS[id]}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
