import type { ComponentType } from "react";
import { ArkanoidCanvas } from "./arkanoid/ArkanoidCanvas";
import { ARKANOID_SKINS } from "./arkanoid/skins";
import { AsteroidsCanvas } from "./asteroids/AsteroidsCanvas";
import { ASTEROIDS_SKINS } from "./asteroids/skins";
import { CaidaCanvas } from "./caida/CaidaCanvas";
import { CAIDA_SKINS } from "./caida/skins";
import { SnakeCanvas } from "./snake/SnakeCanvas";
import { SNAKE_SKINS } from "./snake/skins";
import { SKIN_IDS, type SkinId, type SkinSwatch } from "./skins";
import type { TouchControls } from "./touch";
import type { GameCanvasProps, GameStats } from "./types";

export interface GameDefinition {
  Canvas: ComponentType<GameCanvasProps>;
  controls: { keys: string; action: string }[]; // textos de la pantalla previa
  initialStats?: GameStats; // si falta, { score: 0, lives: 3, level: 1 }
  skins?: Record<SkinId, SkinSwatch>; // muestras del selector; sin ellas no hay selector
  touch?: TouchControls; // mando táctil con (pointer: coarse); sin él no hay mando
}

// Muestras del selector derivadas de las paletas: sin hex repetidos
const swatches = <T,>(skins: Record<SkinId, T>, pick: (skin: T) => SkinSwatch) =>
  Object.fromEntries(SKIN_IDS.map((id) => [id, pick(skins[id])])) as Record<SkinId, SkinSwatch>;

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
    skins: swatches(ASTEROIDS_SKINS, (s) => ({
      bg: s.background,
      colors: [s.ship.color, s.asteroid[3].color, s.accent.color],
    })),
    touch: {
      dpad: ["ArrowLeft", "ArrowRight", "ArrowUp"],
      buttons: [{ slot: "right", label: "FUEGO", code: "Space" }],
      controls: [
        { keys: "◀ ▶", action: "GIRAR" },
        { keys: "▲", action: "ACELERAR" },
        { keys: "FUEGO", action: "DISPARAR" },
        { keys: "PAUSA", action: "PAUSAR" },
      ],
    },
  },
  caida: {
    Canvas: CaidaCanvas,
    controls: [
      { keys: "← →", action: "MOVER" },
      { keys: "↑ X", action: "ROTAR" },
      { keys: "↓", action: "BAJAR" },
      { keys: "ESPACIO", action: "SOLTAR" },
      { keys: "P", action: "PAUSAR" },
    ],
    initialStats: { score: 0, lives: 1, level: 1 },
    // T, J y L: con I, T y O, clasico y neon saldrían casi iguales
    skins: swatches(CAIDA_SKINS, (s) => ({
      bg: s.background,
      colors: [s.pieces[3], s.pieces[6], s.pieces[7]],
    })),
    touch: {
      dpad: ["ArrowLeft", "ArrowRight", "ArrowDown"],
      buttons: [
        { slot: "right", label: "ROTAR", code: "ArrowUp" },
        { slot: "bottom", label: "SOLTAR", code: "Space" },
      ],
      controls: [
        { keys: "◀ ▶", action: "MOVER" },
        { keys: "▼", action: "BAJAR" },
        { keys: "ROTAR", action: "ROTAR" },
        { keys: "SOLTAR", action: "SOLTAR" },
        { keys: "PAUSA", action: "PAUSAR" },
      ],
    },
  },
  arkanoid: {
    Canvas: ArkanoidCanvas,
    controls: [
      { keys: "← → RATÓN", action: "MOVER" },
      { keys: "ESPACIO CLIC", action: "LANZAR" },
      { keys: "M", action: "SONIDO" },
      { keys: "P", action: "PAUSAR" },
    ],
    skins: swatches(ARKANOID_SKINS, (s) => ({
      bg: s.background,
      colors: [s.blocks.colors.red, s.blocks.colors.yellow, s.paddle.color],
    })),
    touch: {
      dpad: ["ArrowLeft", "ArrowRight"],
      buttons: [
        { slot: "right", label: "LANZAR", code: "Space" },
        { slot: "top", label: "SONIDO", code: "KeyM" },
      ],
      controls: [
        { keys: "◀ ▶", action: "MOVER" },
        { keys: "LANZAR", action: "LANZAR" },
        { keys: "SONIDO", action: "SONIDO" },
        { keys: "PAUSA", action: "PAUSAR" },
      ],
    },
  },
  snake: {
    Canvas: SnakeCanvas,
    controls: [
      { keys: "← → ↑ ↓", action: "MOVER" },
      { keys: "W A S D", action: "MOVER" },
      { keys: "P", action: "PAUSAR" },
    ],
    initialStats: { score: 0, lives: 1, level: 1 },
    touch: {
      dpad: ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"],
      buttons: [],
      controls: [
        { keys: "◀ ▶ ▲ ▼", action: "MOVER" },
        { keys: "PAUSA", action: "PAUSAR" },
      ],
    },
  },
};
