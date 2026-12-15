import Link from "next/link";
import { notFound } from "next/navigation";
import { cache, Suspense } from "react";
import { Leaderboard } from "@/app/components/Leaderboard";
import { GameUnavailable } from "@/app/components/GameUnavailable";
import { GAMES } from "@/app/data/games";
import { loadCatalog } from "@/app/lib/catalog";
import { seededScores } from "@/app/data/scores";
import { GAME_REGISTRY } from "@/app/games/registry";
import { getLeaderboard, type LeaderboardEntry, toScoreRow } from "@/app/lib/leaderboard";
import { createClient } from "@/app/lib/supabase/server";

// La navegación puede esperar a params: evita el aviso de Next en desarrollo
export const instant = false;

export function generateStaticParams() {
  return GAMES.map((g) => ({ id: g.id }));
}

// Top 10 real, una sola consulta por petición aunque lo lean ranking y MEJOR.
// null = Supabase falló (el motivo va a la consola del servidor).
const getTop10 = cache(async (gameId: string): Promise<LeaderboardEntry[] | null> => {
  // Fuera del try: cookies() interrumpe el prerender a propósito y Next debe recibirlo
  const db = await createClient();
  try {
    return await getLeaderboard(db, gameId, 10);
  } catch (err) {
    console.error(err);
    return null;
  }
});

async function RealLeaderboard({ gameId }: { gameId: string }) {
  const top = await getTop10(gameId);
  if (!top) return <Leaderboard status="error" />;
  return <Leaderboard rows={top.map(toScoreRow)} />;
}

async function RealBest({ gameId }: { gameId: string }) {
  const top = await getTop10(gameId);
  if (!top) return "---";
  return (top[0]?.score ?? 0).toLocaleString("es-ES");
}

type Props = PageProps<"/juegos/[id]">;

// El catálogo se lee con cookies: la ficha entera va dentro de <Suspense>
export default function GameDetailPage({ params }: Props) {
  return (
    <Suspense fallback={null}>
      <GameDetail params={params} />
    </Suspense>
  );
}

async function GameDetail({ params }: Pick<Props, "params">) {
  const { id } = await params;
  const catalog = await loadCatalog();
  if (!catalog) return <GameUnavailable />;
  // Solo los juegos con fila en `games` existen en la app
  const game = catalog.find((g) => g.id === id);
  if (!game) notFound();

  // Juego real (en GAME_REGISTRY): ranking y MEJOR desde Supabase. Simulado: datos ficticios.
  const isReal = Boolean(GAME_REGISTRY[id]);

  return (
    <div className="av-detail fade-in">
      <div>
        <div className="detail-cover">
          <div className={"cover-bg " + game.cover} />
        </div>
        <div className="detail-info mt-5">
          <div className="detail-tags">
            <span>{game.cat}</span>
            <span>1 JUGADOR</span>
            <span>{game.controls ?? "TECLADO / TÁCTIL"}</span>
            <span>RETRO 1985</span>
          </div>
          <h2 className="neon-cyan">{game.title}</h2>
          <p>{game.long}</p>
          {game.credits && (
            <div className="-mt-2 font-mono text-[11px] tracking-[0.12em] text-ink-dim">{game.credits}</div>
          )}
          <div className="stat-strip">
            <div>
              <div className="l">Partidas</div>
              <div className="v">{game.plays}</div>
            </div>
            <div>
              <div className="l">Mejor global</div>
              <div className="v text-magenta! [text-shadow:0_0_6px_rgba(255,0,110,0.5)]!">
                {isReal ? (
                  <Suspense fallback="---">
                    <RealBest gameId={id} />
                  </Suspense>
                ) : (
                  game.best.toLocaleString("es-ES")
                )}
              </div>
            </div>
            <div>
              <div className="l">Dificultad</div>
              <div className="v text-yellow! [text-shadow:0_0_6px_rgba(245,255,0,0.5)]!">★ ★ ★ ☆ ☆</div>
            </div>
          </div>
          <div className="detail-actions">
            <Link href={`/juegos/${game.id}/jugar`} className="btn xl pulse">
              ▶  JUGAR AHORA
            </Link>
            <Link href="/" className="btn ghost lg">
              VOLVER AL VAULT
            </Link>
          </div>
        </div>
      </div>

      <aside>
        {isReal ? (
          <Suspense fallback={<Leaderboard status="loading" />}>
            <RealLeaderboard gameId={id} />
          </Suspense>
        ) : (
          <Leaderboard rows={seededScores(id.length * 17 + 3, 10)} />
        )}
      </aside>
    </div>
  );
}
