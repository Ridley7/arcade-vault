import type { SkinId } from "./skins";

export type GamePhase = "ready" | "playing" | "paused" | "over";

export interface GameStats {
  score: number;
  lives: number;
  level: number;
}

export interface GameCanvasProps {
  phase: GamePhase;
  onStats: (stats: GameStats) => void; // solo cuando cambia algún valor
  onGameOver: () => void; // una vez por partida, al perder la última vida
  skin: SkinId; // skin activa; los juegos sin skins la ignoran
}
