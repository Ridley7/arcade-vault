import type { ScoreRow } from "@/app/data/scores";

const TOP_CLASS = [" top1", " top2", " top3"];
const GHOST_ROWS = 10;

type LeaderboardProps =
  | { status?: "ready"; rows: ScoreRow[] }
  | { status: "loading" | "error"; rows?: never };

const rank = (n: number) => `#${String(n).padStart(2, "0")}`;

export function Leaderboard(props: LeaderboardProps) {
  return (
    <div className="leaderboard">
      <h3>MEJORES PUNTUACIONES</h3>
      <LeaderboardBody {...props} />
    </div>
  );
}

function LeaderboardBody({ status = "ready", rows }: LeaderboardProps) {
  if (status === "loading") {
    // Filas fantasma con la misma rejilla: el bloque no cambia de alto al llegar los datos
    return (
      <div aria-busy="true">
        <p
          role="status"
          className="pixel neon-cyan m-0 border-b border-line-2 px-4 py-3 text-[10px] motion-safe:animate-[blink_1.2s_steps(1)_infinite]"
        >
          CARGANDO…
        </p>
        {Array.from({ length: GHOST_ROWS }, (_, i) => (
          <div key={i} aria-hidden="true" className="lb-row opacity-40">
            <div className="rk">{rank(i + 1)}</div>
            <div className="pl h-2 w-2/3 bg-line" />
            <div className="sc text-ink-faint!">---</div>
          </div>
        ))}
      </div>
    );
  }

  if (status === "error") {
    return (
      <p role="alert" className="mono neon-magenta m-0 px-4 py-8 text-[13px] font-bold tracking-[0.14em]">
        ▸ RANKING NO DISPONIBLE
      </p>
    );
  }

  if (!rows || rows.length === 0) {
    // El #01 vacío espera al primer jugador
    return (
      <div className="px-4 py-6">
        <div className="lb-row top1 border border-dashed border-gold/60 px-3!">
          <div className="rk">{rank(1)}</div>
          <div className="pl text-ink-faint!">???</div>
          <div className="sc">---</div>
        </div>
        <p className="mono neon-yellow m-0 mt-5 text-center text-[13px] font-bold tracking-[0.14em]">
          SIN PUNTUACIONES — SÉ EL PRIMERO
        </p>
      </div>
    );
  }

  return rows.map((r, i) => (
    <div key={r.name} className={"lb-row" + (TOP_CLASS[i] ?? "")}>
      <div className="rk">{rank(r.rank)}</div>
      <div className="pl">
        {r.name}
        <div className="text-[10px] tracking-[0.1em] text-ink-faint">{r.date}</div>
      </div>
      <div className="sc">{r.score.toLocaleString("es-ES")}</div>
    </div>
  ));
}
