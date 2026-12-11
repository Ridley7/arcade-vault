import type { SupabaseClient } from "@supabase/supabase-js";
import type { ScoreRow } from "@/app/data/scores";
import type { Database } from "./supabase/database.types";

// Lectura e inserción de puntuaciones de los juegos reales (los de GAME_REGISTRY).
// Recibe el cliente como parámetro: sirve con el de navegador y con el de servidor.

type Client = SupabaseClient<Database>;
type LeaderboardRow = Database["public"]["Views"]["leaderboard"]["Row"];

export interface LeaderboardEntry {
  rank: number; // 1-based, según el orden de la consulta
  name: string;
  score: number;
  createdAt: string; // ISO de Postgres
}

// "DD/MM/AAAA", igual que ScoreRow.date
export function formatScoreDate(iso: string): string {
  return new Date(iso).toLocaleDateString("es-ES", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

// Adapta una entrada al formato de fila que pintan Leaderboard y HallOfFame
export function toScoreRow(entry: LeaderboardEntry): ScoreRow {
  return { rank: entry.rank, name: entry.name, score: entry.score, date: formatScoreDate(entry.createdAt) };
}

const NAME_MAX = 10;
const DEFAULT_NAME = "INVITADO";

// Filtro por pulsación: mayúsculas, solo A-Z 0-9 _ -, máximo 10. No sustituye el vacío.
export function filterName(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "")
    .slice(0, NAME_MAX);
}

// Nombre final para guardar o buscar: como filterName, y vacío → "INVITADO".
export function sanitizeName(raw: string): string {
  return filterName(raw) || DEFAULT_NAME;
}

// Las columnas de una vista llegan como nullables en los tipos generados.
function toEntry(row: LeaderboardRow, rank: number): LeaderboardEntry | null {
  if (row.name === null || row.score === null || row.created_at === null) return null;
  return { rank, name: row.name, score: row.score, createdAt: row.created_at };
}

export async function getLeaderboard(
  db: Client,
  gameId: string,
  limit: number,
): Promise<LeaderboardEntry[]> {
  const { data, error } = await db
    .from("leaderboard")
    .select("game_id, name, score, created_at")
    .eq("game_id", gameId)
    .order("score", { ascending: false })
    .order("created_at", { ascending: true })
    .limit(limit);

  if (error) throw new Error(`getLeaderboard(${gameId}): ${error.message}`);

  const entries: LeaderboardEntry[] = [];
  for (const row of data) {
    const entry = toEntry(row, entries.length + 1);
    if (entry) entries.push(entry);
  }
  return entries;
}

export async function getPlayerBest(
  db: Client,
  gameId: string,
  name: string,
): Promise<LeaderboardEntry | null> {
  const { data, error } = await db
    .from("leaderboard")
    .select("game_id, name, score, created_at")
    .eq("game_id", gameId)
    .eq("name", name)
    .maybeSingle();

  if (error) throw new Error(`getPlayerBest(${gameId}, ${name}): ${error.message}`);
  if (!data) return null;

  const best = toEntry(data, 0);
  if (!best) return null;

  // Posición: 1 + filas del mismo juego con más puntos, o con los mismos y anteriores.
  const { count, error: countError } = await db
    .from("leaderboard")
    .select("name", { count: "exact", head: true })
    .eq("game_id", gameId)
    .or(
      `score.gt.${best.score},and(score.eq.${best.score},created_at.lt."${best.createdAt}")`,
    );

  if (countError) throw new Error(`getPlayerBest(${gameId}, ${name}): ${countError.message}`);

  return { ...best, rank: (count ?? 0) + 1 };
}

export async function insertScore(
  db: Client,
  entry: { gameId: string; name: string; score: number },
): Promise<void> {
  const { error } = await db
    .from("scores")
    .insert({ game_id: entry.gameId, name: entry.name, score: entry.score });

  if (error) throw new Error(`insertScore(${entry.gameId}): ${error.message}`);
}
