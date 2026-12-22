// Paletas de SNAKE. El motor no tiene colores, grosores ni fuentes propios: todo sale de aquí.
import type { SkinId } from "../skins";

// Familia especial: la fuente pixel del Vault, que el motor resuelve desde --pixel
export const PIXEL_FAMILY = "pixel";
// Si --pixel no da una familia
export const FALLBACK_FAMILY = "monospace";

// Color con brillo: glow = shadowBlur (0 = sin brillo; shadowColor es el mismo color)
export interface Paint {
  color: string;
  glow: number;
}

// family PIXEL_FAMILY = la fuente pixel del Vault (--pixel), resuelta por el motor
export interface FontSpec {
  px: number;
  family: string;
}

export interface SnakeSkin {
  background: string;
  grid: { color: string; alpha: number; lineWidth: number } | null; // rejilla interior; null = sin rejilla
  border: Paint & { lineWidth: number }; // muro del tablero
  // Un solo trazado por la serpiente; core = segundo trazado encima, sin brillo
  body: Paint & {
    width: number;
    cap: CanvasLineCap;
    join: CanvasLineJoin;
    core: { color: string; width: number } | null;
  };
  // Cuadrado de lado size y esquinas de radio radius; crashed sustituye a color tras chocar (mismo brillo)
  head: Paint & { crashed: string; size: number; radius: number; eye: string };
  // sprites: dibuja fruits.png si está lista; si no, la forma por código
  // circle: círculo de radio radius; diamond: rombo de semidiagonal radius; ring: anillo de radio radius y trazo lineWidth
  fruit: Paint & { sprites: boolean; shape: "circle" | "diamond" | "ring"; radius: number; lineWidth: number };
  hud: { label: string; value: Paint }; // value también para CARGANDO…, sin brillo
  veil: string; // a pantalla completa al acabar la partida
  // title: color del título final; glow* = shadowColor del título según el desenlace, con shadowBlur blur
  // outline: strokeText del color y grosor dados antes del relleno; null = sin contorno
  result: {
    title: string;
    glowOver: string;
    glowCompleted: string;
    blur: number;
    sub: Paint; // PUNTAJE: <n>
    outline: { color: string; width: number } | null;
  };
  font: Record<"hud" | "title" | "sub", FontSpec>;
}

// Tubo de neón verde con frutas de pixel art: el aspecto original
export const CLASICO: SnakeSkin = {
  background: "#0a0a0f",
  grid: { color: "rgba(0, 245, 255, 0.18)", alpha: 0.45, lineWidth: 1 },
  border: { color: "rgba(0, 245, 255, 0.18)", glow: 0, lineWidth: 2 },
  body: {
    color: "#00ff88",
    glow: 14,
    width: 20, // deja 10 px entre dos tramos contiguos: se lee el recorrido
    cap: "round",
    join: "round",
    core: { color: "rgba(10, 10, 15, 0.4)", width: 8 }, // núcleo oscuro, como las piezas de CAÍDA
  },
  head: { color: "#00ff88", glow: 14, crashed: "#ff006e", size: 26, radius: 8, eye: "#0a0a0f" },
  fruit: { color: "#ff006e", glow: 0, sprites: true, shape: "circle", radius: 11, lineWidth: 0 },
  hud: { label: "#8a8fb5", value: { color: "#e6e9ff", glow: 0 } },
  veil: "rgba(10, 10, 15, 0.7)",
  result: {
    title: "#e6e9ff",
    glowOver: "#ff006e",
    glowCompleted: "#00ff88",
    blur: 18,
    sub: { color: "#e6e9ff", glow: 0 },
    outline: null,
  },
  font: {
    hud: { px: 14, family: PIXEL_FAMILY },
    title: { px: 32, family: PIXEL_FAMILY },
    sub: { px: 14, family: PIXEL_FAMILY },
  },
};

// Monitor de fósforo ámbar de los 80: un solo tono sobre negro cálido, sin brillo y en ángulo recto
export const RETRO: SnakeSkin = {
  background: "#0c0802",
  grid: { color: "#2a1d08", alpha: 1, lineWidth: 1 },
  border: { color: "#b07a1e", glow: 0, lineWidth: 2 },
  body: { color: "#ffb000", glow: 0, width: 20, cap: "square", join: "miter", core: null },
  head: { color: "#ffd36b", glow: 0, crashed: "#ff6a1a", size: 26, radius: 0, eye: "#0c0802" },
  fruit: { color: "#ffe9b0", glow: 0, sprites: false, shape: "diamond", radius: 12, lineWidth: 0 },
  hud: { label: "#c08a2e", value: { color: "#ffcc66", glow: 0 } },
  veil: "rgba(12, 8, 2, 0.8)",
  result: {
    title: "#ffcc66",
    glowOver: "#ffcc66",
    glowCompleted: "#ffcc66",
    blur: 0,
    sub: { color: "#ffcc66", glow: 0 },
    outline: { color: "#0c0802", width: 6 }, // se lee aunque la cabeza quede debajo
  },
  font: {
    hud: { px: 14, family: PIXEL_FAMILY },
    title: { px: 32, family: PIXEL_FAMILY },
    sub: { px: 14, family: PIXEL_FAMILY },
  },
};

// Tubo de luz hueco: dos raíles cian con el interior negro, sin rejilla y muro violeta luminoso
export const NEON: SnakeSkin = {
  background: "#05030c",
  grid: null,
  border: { color: "#9a6bff", glow: 12, lineWidth: 2 },
  body: {
    color: "#00f0ff",
    glow: 20,
    width: 20,
    cap: "round",
    join: "round",
    core: { color: "#05030c", width: 12 }, // del color del fondo: dos raíles de 4 px
  },
  head: { color: "#ff2bd6", glow: 18, crashed: "#ff5c33", size: 26, radius: 4, eye: "#05030c" },
  fruit: { color: "#fff04a", glow: 16, sprites: false, shape: "ring", radius: 9, lineWidth: 3 },
  hud: { label: "#b8a8ff", value: { color: "#00f0ff", glow: 6 } },
  veil: "rgba(5, 3, 12, 0.8)",
  result: {
    title: "#ffe6fb",
    glowOver: "#ff2bd6",
    glowCompleted: "#00f0ff",
    blur: 24,
    sub: { color: "#b8a8ff", glow: 0 },
    outline: { color: "#05030c", width: 6 }, // se lee aunque la cabeza quede debajo
  },
  font: {
    hud: { px: 14, family: PIXEL_FAMILY },
    title: { px: 32, family: PIXEL_FAMILY },
    sub: { px: 14, family: PIXEL_FAMILY },
  },
};

// Si falta una skin, no compila
export const SNAKE_SKINS: Record<SkinId, SnakeSkin> = { clasico: CLASICO, retro: RETRO, neon: NEON };
