// Paletas de CAÍDA. El motor no tiene colores, grosores ni fuentes propios: todo sale de aquí.
import type { SkinId } from "../skins";

export type PieceType = 1 | 2 | 3 | 4 | 5 | 6 | 7; // I O T S Z J L, como Cell del motor

// Si --pixel no da una familia
export const FALLBACK_FAMILY = "monospace";

// Trazo con brillo: glow = shadowBlur con shadowColor = color (0 = sin brillo)
export interface Stroke {
  color: string;
  lineWidth: number;
  glow: number;
}

// Bloque de inset i = rect(x + i, y + i, BLOCK − 2i, BLOCK − 2i)
export interface CaidaSkin {
  background: string;
  wellFill: string | null; // relleno del pozo, encima del fondo
  grid: { color: string; alpha: number; lineWidth: number };
  border: Stroke; // borde del pozo
  nextBox: Stroke; // recuadro SIGUIENTE
  pieces: Record<PieceType, string>;
  block: { mode: "fill" | "stroke"; inset: number; lineWidth: number; glow: number }; // brillo en el color de la pieza; lineWidth sin efecto si fill
  mark: { color: string; x: number; y: number; size: number } | null; // cuadrado dentro de cada bloque
  ghost: { alpha: number; lineWidth: number; inset: number }; // color = el de la pieza
  text: { color: string; glow: number }; // valores del panel
  textDim: string; // etiquetas del panel
  veil: string; // a pantalla completa, antes del GAME OVER
  title: { color: string; glowColor: string; glow: number }; // GAME OVER
  sub: string; // PUNTAJE: <n>
  font: Record<"label" | "value" | "title" | "sub", number>; // px, siempre en la familia de --pixel
}

// Tokens de app/globals.css
const LINE = "rgba(0, 245, 255, 0.18)";

// Aspecto original de CAÍDA, sin cambios
const CLASICO: CaidaSkin = {
  background: "#0a0a0f",
  wellFill: null,
  grid: { color: LINE, alpha: 0.45, lineWidth: 1 },
  border: { color: LINE, lineWidth: 2, glow: 0 },
  nextBox: { color: LINE, lineWidth: 2, glow: 0 },
  pieces: {
    1: "#00f5ff", // I --cyan
    2: "#f5ff00", // O --yellow
    3: "#ff006e", // T --magenta
    4: "#00ff88", // S --green
    5: "#d97a3a", // Z --bronze
    6: "#c7d0e0", // J --silver
    7: "#ffcf3a", // L --gold
  },
  block: { mode: "fill", inset: 2, lineWidth: 0, glow: 12 },
  mark: { color: "rgba(10, 10, 15, 0.4)", x: 8, y: 8, size: 11 },
  ghost: { alpha: 0.6, lineWidth: 1.5, inset: 2.75 },
  text: { color: "#e6e9ff", glow: 0 },
  textDim: "#8a8fb5",
  veil: "rgba(10, 10, 15, 0.78)",
  title: { color: "#e6e9ff", glowColor: "#ff006e", glow: 18 },
  sub: "#e6e9ff",
  font: { label: 10, value: 18, title: 32, sub: 14 },
};

// Recreativa de 8 bits, paleta NES: colores planos, brillo de píxel blanco y sin brillo
const RETRO: CaidaSkin = {
  background: "#000000",
  wellFill: null,
  grid: { color: "#1c1c1c", alpha: 1, lineWidth: 1 },
  border: { color: "#bcbcbc", lineWidth: 4, glow: 0 },
  nextBox: { color: "#bcbcbc", lineWidth: 2, glow: 0 },
  pieces: {
    1: "#3cbcfc", // I
    2: "#f8d878", // O
    3: "#f83800", // T
    4: "#00b800", // S
    5: "#d800cc", // Z
    6: "#0058f8", // J
    7: "#f8b800", // L
  },
  block: { mode: "fill", inset: 1, lineWidth: 0, glow: 0 },
  mark: { color: "#fcfcfc", x: 4, y: 4, size: 4 },
  ghost: { alpha: 1, lineWidth: 2, inset: 3 },
  text: { color: "#fcfcfc", glow: 0 },
  textDim: "#bcbcbc",
  veil: "rgba(0, 0, 0, 0.8)",
  title: { color: "#f8b800", glowColor: "#f8b800", glow: 0 },
  sub: "#bcbcbc",
  font: { label: 10, value: 18, title: 32, sub: 14 },
};

// Tubos de luz: bloques huecos con brillo y pozo violeta oscuro
const NEON: CaidaSkin = {
  background: "#05030c",
  wellFill: "#0a0618",
  grid: { color: "#b44dff", alpha: 0.14, lineWidth: 1 },
  border: { color: "#00f0ff", lineWidth: 2, glow: 12 },
  nextBox: { color: "#b44dff", lineWidth: 2, glow: 10 },
  pieces: {
    1: "#00f0ff", // I
    2: "#ffe600", // O
    3: "#b44dff", // T
    4: "#39ff14", // S
    5: "#ff2d55", // Z
    6: "#3d7bff", // J
    7: "#ff8a00", // L
  },
  block: { mode: "stroke", inset: 3, lineWidth: 2, glow: 14 },
  mark: null,
  ghost: { alpha: 0.8, lineWidth: 1.5, inset: 7 },
  text: { color: "#00f0ff", glow: 8 },
  textDim: "#b8a8ff",
  veil: "rgba(5, 3, 12, 0.9)",
  title: { color: "#ff2d55", glowColor: "#ff2d55", glow: 20 },
  sub: "#00f0ff",
  font: { label: 10, value: 18, title: 32, sub: 14 },
};

export const CAIDA_SKINS: Record<SkinId, CaidaSkin> = {
  clasico: CLASICO,
  retro: RETRO,
  neon: NEON,
};
