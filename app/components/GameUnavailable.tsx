import Link from "next/link";

// Ficha o partida cuando el catálogo (tabla `games`) no se pudo leer
export function GameUnavailable() {
  return (
    <div className="mx-auto my-20 max-w-xl px-6">
      <div
        role="alert"
        className="flex flex-col items-center gap-8 border border-dashed border-line bg-bg-2/60 px-6 py-16 text-center"
      >
        <p className="mono neon-magenta m-0 text-[14px] font-bold tracking-[0.14em]">▸ JUEGO NO DISPONIBLE</p>
        <Link href="/" className="btn ghost lg">
          VOLVER AL VAULT
        </Link>
      </div>
    </div>
  );
}
