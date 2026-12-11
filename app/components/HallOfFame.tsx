"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { GAMES } from "@/app/data/games";
import { seededScores, type ScoreRow } from "@/app/data/scores";
import { GAME_REGISTRY } from "@/app/games/registry";
import { getLeaderboard, getPlayerBest, sanitizeName, toScoreRow } from "@/app/lib/leaderboard";
import { createClient } from "@/app/lib/supabase/client";
import { useAuth } from "./AuthProvider";

const TOP_CLASS = [" top1", " top2", " top3"];
const TABLE_SIZE = 12;
const fmt = (n: number) => n.toLocaleString("es-ES");
const rankLabel = (n: number) => `#${String(n).padStart(2, "0")}`;

// Ranking de un juego real. `key` identifica la consulta (pestaña + selección + usuario):
// si no coincide con la actual, la consulta en curso aún no ha respondido → carga.
type RealResult =
  | { key: string; status: "ready"; rows: ScoreRow[]; you: ScoreRow | null }
  | { key: string; status: "error" };

type TableState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; rows: ScoreRow[]; you: ScoreRow | null };

export function HallOfFame() {
  const { user } = useAuth();
  const [tab, setTab] = useState(GAMES[0].id);
  // Cada clic en una pestaña (aunque sea la misma) vuelve a consultar
  const [selection, setSelection] = useState(0);
  const [real, setReal] = useState<RealResult | null>(null);

  const game = GAMES.find((g) => g.id === tab) ?? GAMES[0];
  const isReal = Boolean(GAME_REGISTRY[tab]);
  const playerName = user ? sanitizeName(user.name) : null;
  const queryKey = `${tab}:${selection}:${playerName ?? ""}`;

  useEffect(() => {
    if (!isReal) return;
    let cancelled = false;
    const db = createClient();

    getLeaderboard(db, tab, TABLE_SIZE)
      .then(async (top) => {
        let you: ScoreRow | null = null;
        if (playerName) {
          try {
            const best = await getPlayerBest(db, tab, playerName);
            you = best && toScoreRow(best);
          } catch (err) {
            // Sin su marca el ranking sigue siendo válido: solo se oculta la fila
            console.error(err);
          }
        }
        if (!cancelled) setReal({ key: queryKey, status: "ready", rows: top.map(toScoreRow), you });
      })
      .catch((err: unknown) => {
        console.error(err);
        if (!cancelled) setReal({ key: queryKey, status: "error" });
      });

    return () => {
      cancelled = true;
    };
  }, [isReal, tab, playerName, queryKey]);

  // Juegos simulados: datos ficticios de siempre
  const simulated = useMemo(() => seededScores(tab.length * 23 + 7, TABLE_SIZE), [tab]);

  let table: TableState;
  if (!isReal) {
    const youScore = simulated[5] ? simulated[5].score - 2400 : 0;
    table = {
      status: "ready",
      rows: simulated,
      you: user
        ? { rank: Math.floor(8 + (tab.length % 4)), name: user.name, score: youScore || 9999, date: "11/05/2026" }
        : null,
    };
  } else if (!real || real.key !== queryKey) {
    table = { status: "loading" };
  } else {
    table = real;
  }

  const rows = table.status === "ready" ? table.rows : [];

  const selectTab = (id: string) => {
    setTab(id);
    setSelection((n) => n + 1);
  };

  return (
    <div className="av-hall fade-in">
      <div className="hall-head">
        <h1>SALÓN DE LA FAMA</h1>
        <p className="pixel text-[10px]">LOS NOMBRES QUE NUNCA SE BORRAN DE LA PANTALLA</p>
      </div>

      <div className="hall-tabs">
        {GAMES.map((g) => (
          <button key={g.id} className={"chip" + (tab === g.id ? " active" : "")} onClick={() => selectTab(g.id)}>
            {g.title}
          </button>
        ))}
      </div>

      <div className="podium">
        <div className="podium-slot silver">
          <div className="rank-num">02</div>
          <PodiumEntry row={rows[1]} />
        </div>
        <div className="podium-slot gold">
          <div className="pixel text-[9px] tracking-[0.18em] text-gold">CAMPEÓN</div>
          <div className="rank-num mt-1 text-[36px]!">01</div>
          <PodiumEntry row={rows[0]} champion />
        </div>
        <div className="podium-slot bronze">
          <div className="rank-num">03</div>
          <PodiumEntry row={rows[2]} />
        </div>
      </div>

      <div className="hall-table">
        <div className="th">
          <div>RANGO</div>
          <div>JUGADOR</div>
          <div>PUNTUACIÓN</div>
          <div>FECHA</div>
        </div>
        <TableBody table={table} />
        {table.status === "ready" && table.you && (
          <>
            <div className="tr you-label">▸ TU MEJOR MARCA EN {game.title}</div>
            <div className="tr you" style={{ animationDelay: `${rows.length * 50 + 50}ms` }}>
              <div className="rk text-yellow!">{rankLabel(table.you.rank)}</div>
              <div className="pl text-yellow!">{table.you.name}</div>
              <div className="sc text-yellow! [text-shadow:0_0_6px_rgba(245,255,0,0.5)]!">
                {fmt(table.you.score)}
              </div>
              <div className="dt">{table.you.date}</div>
            </div>
          </>
        )}
      </div>

      <div className="mt-8 text-center">
        <Link href="/juegos" className="btn lg">
          VOLVER A LA BIBLIOTECA
        </Link>
      </div>
    </div>
  );
}

// Hueco sin jugador (carga, error o menos de 3 marcas): todo "---"
function PodiumEntry({ row, champion = false }: { row?: ScoreRow; champion?: boolean }) {
  return (
    <>
      <div className="name">{row ? row.name : "---"}</div>
      <div className={"score" + (champion ? " text-[20px]!" : "")}>{row ? fmt(row.score) : "---"}</div>
      <div className="date">{row ? row.date : "---"}</div>
    </>
  );
}

function TableBody({ table }: { table: TableState }) {
  if (table.status === "loading") {
    // Filas fantasma: la tabla no cambia de alto al llegar los datos
    return (
      <div aria-busy="true">
        <p
          role="status"
          className="pixel neon-cyan m-0 border-b border-line-2 px-[18px] py-3 text-[10px] motion-safe:animate-[blink_1.2s_steps(1)_infinite]"
        >
          CARGANDO…
        </p>
        {Array.from({ length: TABLE_SIZE }, (_, i) => (
          <div key={i} aria-hidden="true" className="tr opacity-40! animate-none!">
            <div className="rk">{rankLabel(i + 1)}</div>
            <div className="h-2 w-2/3 bg-line" />
            <div className="sc text-ink-faint! [text-shadow:none]!">---</div>
            <div className="dt">---</div>
          </div>
        ))}
      </div>
    );
  }

  if (table.status === "error") {
    return (
      <p role="alert" className="mono neon-magenta m-0 px-[18px] py-8 text-[13px] font-bold tracking-[0.14em]">
        ▸ RANKING NO DISPONIBLE
      </p>
    );
  }

  if (table.rows.length === 0) {
    return (
      <p className="mono neon-yellow m-0 px-[18px] py-8 text-center text-[13px] font-bold tracking-[0.14em]">
        SIN PUNTUACIONES — SÉ EL PRIMERO
      </p>
    );
  }

  return table.rows.map((r, i) => (
    <div
      key={r.name + i}
      className={"tr" + (TOP_CLASS[i] ?? "")}
      // retardo escalonado dinámico: no expresable como clase Tailwind estática
      style={{ animationDelay: `${i * 50}ms` }}
    >
      <div className="rk">{rankLabel(r.rank)}</div>
      <div className="pl">{r.name}</div>
      <div className="sc">{fmt(r.score)}</div>
      <div className="dt">{r.date}</div>
    </div>
  ));
}
