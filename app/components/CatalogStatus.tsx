// Estados del catálogo (carga, error, vacío) en el hueco de la rejilla de juegos:
// una ranura de cartucho vacía que ocupa todo el ancho.

type Status = "loading" | "error" | "empty";

const MESSAGE: Record<Status, { text: string; className: string }> = {
  loading: {
    text: "CARGANDO…",
    className: "pixel neon-cyan text-[12px] motion-safe:animate-[blink_1.2s_steps(1)_infinite]",
  },
  error: {
    text: "▸ CATÁLOGO NO DISPONIBLE",
    className: "mono neon-magenta text-[14px] font-bold tracking-[0.14em]",
  },
  empty: {
    text: "NO HAY JUEGOS DISPONIBLES",
    className: "pixel neon-yellow text-[12px]",
  },
};

export function CatalogStatus({ status, compact = false }: { status: Status; compact?: boolean }) {
  const { text, className } = MESSAGE[status];
  return (
    <div
      role={status === "error" ? "alert" : "status"}
      aria-busy={status === "loading" || undefined}
      className={
        "col-span-full flex items-center justify-center border border-dashed border-line bg-bg-2/60 text-center " +
        (compact ? "min-h-40 px-6 py-10" : "min-h-72 px-6 py-20")
      }
    >
      <p className={"m-0 leading-relaxed " + className}>{text}</p>
    </div>
  );
}
