// Port de references/started-games/04-arkanoid/assets/spritesheet.js
// Sprites de Petraheim
import type { BlockColor } from "./levels";

export interface SpriteFrame {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

const SPRITESHEET_URL = "/games/arkanoid/spritesheet-breakout.png";

export const PADDLE_SPRITE: SpriteFrame = { sx: 32, sy: 112, sw: 162, sh: 14 };
export const BALL_SPRITE: SpriteFrame = { sx: 32, sy: 32, sw: 16, sh: 16 };

const blockFrame = (sx: number, sy: number): SpriteFrame => ({ sx, sy, sw: 32, sh: 16 });

export const BLOCK_SPRITES: Record<BlockColor, SpriteFrame> = {
  gray: blockFrame(32, 288),
  red: blockFrame(32, 176),
  yellow: blockFrame(32, 240),
  cyan: blockFrame(32, 192),
  magenta: blockFrame(32, 224),
  hotpink: blockFrame(32, 256),
  green: blockFrame(32, 208),
};

// Si falla la imagen. Siguen el color visible del sprite, que no siempre es el de su nombre
export const BLOCK_FALLBACK_COLORS: Record<BlockColor, string> = {
  gray: "#6a6a80",
  red: "#c0283c",
  yellow: "#d8b848",
  cyan: "#48c898",
  magenta: "#6030f0",
  hotpink: "#f87820",
  green: "#48a0f0",
};

const explosionFrames = (sy: number) => [256, 288, 320, 352].map((sx) => blockFrame(sx, sy));

export const EXPLOSION_SPRITES: Record<BlockColor, readonly SpriteFrame[]> = {
  gray: explosionFrames(176), // la hoja no tiene explosión gris: usa la roja
  red: explosionFrames(176),
  yellow: explosionFrames(240),
  cyan: explosionFrames(192),
  magenta: explosionFrames(224),
  hotpink: explosionFrames(256),
  green: explosionFrames(208),
};

// La imagen es de quien la pide: aquí no se guarda ninguna referencia
export function loadSpritesheet(onLoad: () => void, onError: () => void): HTMLImageElement {
  const image = new Image();
  image.onload = onLoad;
  image.onerror = onError;
  image.src = SPRITESHEET_URL;
  return image;
}
