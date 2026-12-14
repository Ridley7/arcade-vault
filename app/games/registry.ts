import type { ComponentType } from "react";
import { AsteroidsCanvas } from "./asteroids/AsteroidsCanvas";
import type { GameCanvasProps, GameStats } from "./types";

export interface GameDefinition {
  Canvas: ComponentType<GameCanvasProps>;
  controls: { keys: string; action: string }[]; // textos de la pantalla previa
  initialStats?: GameStats; // si falta, { score: 0, lives: 3, level: 1 }
}

// Juegos reales por id de app/data/games.ts. Los que no están aquí son simulados.
export const GAME_REGISTRY: Partial<Record<string, GameDefinition>> = {
  asteroids: {
    Canvas: AsteroidsCanvas,
    controls: [
      { keys: "← →", action: "GIRAR" },
      { keys: "↑", action: "ACELERAR" },
      { keys: "ESPACIO", action: "DISPARAR" },
      { keys: "P", action: "PAUSAR" },
    ],
  },
};
