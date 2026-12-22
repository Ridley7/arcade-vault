// Paletas de ARKANOID. El motor no tiene colores, grosores ni fuentes propios: todo sale de aquí.
import type { SkinId } from "../skins";
import type { BlockColor } from "./levels";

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
  bold: boolean;
  family: string;
}

// sprite: recorte de la hoja (o rectángulo de reserva si falla); flat: macizo; tube: marco con brillo
export interface ArkanoidSkin {
  background: string;
  veil: string; // a pantalla completa, justo antes de GAME OVER
  text: Paint; // HUD (SCORE, NIVEL, SIN SONIDO) y CARGANDO…
  title: Paint; // GAME OVER
  textDim: Paint; // PUNTAJE: <n>
  font: Record<"hud" | "hint" | "loading" | "title" | "sub", FontSpec>;
  blocks: {
    style: "sprite" | "flat" | "tube";
    colors: Record<BlockColor, string>; // en sprite, los de reserva: siguen el color visible del sprite
    lineWidth: number;
    glow: number;
    innerAlpha: number; // relleno interior de tube
    highlight: string | null; // banda superior de flat
    highlightH: number;
  };
  paddle: {
    style: "sprite" | "flat" | "tube";
    color: string; // en sprite, el de reserva
    caps: string | null; // extremos de flat
    capW: number;
    lineWidth: number;
    glow: number;
    radius: number;
  };
  // También los iconos de vida
  ball: { style: "sprite" | "pixel" | "disc"; color: string; radius: number; glow: number };
  // Nunca brillan
  explosion: { style: "sprite" | "flash" | "ring"; flash: string | null; lineWidth: number; grow: number };
}

const MONO = FALLBACK_FAMILY;
const WHITE = "#fff";

// La hoja de Petraheim, tal cual
export const CLASICO: ArkanoidSkin = {
  background: "#000",
  veil: "rgba(0,0,0,0.6)",
  text: { color: WHITE, glow: 0 },
  title: { color: WHITE, glow: 0 },
  textDim: { color: "rgba(255,255,255,0.65)", glow: 0 },
  font: {
    hud: { px: 18, bold: true, family: MONO },
    hint: { px: 14, bold: false, family: MONO },
    loading: { px: 18, bold: true, family: MONO },
    title: { px: 46, bold: true, family: MONO },
    sub: { px: 18, bold: false, family: MONO },
  },
  blocks: {
    style: "sprite",
    colors: {
      gray: "#6a6a80",
      red: "#c0283c",
      yellow: "#d8b848",
      cyan: "#48c898",
      magenta: "#6030f0",
      hotpink: "#f87820",
      green: "#48a0f0",
    },
    lineWidth: 0,
    glow: 0,
    innerAlpha: 0,
    highlight: null,
    highlightH: 0,
  },
  paddle: { style: "sprite", color: "#e0e0e8", caps: null, capW: 0, lineWidth: 0, glow: 0, radius: 0 },
  ball: { style: "sprite", color: "#c8c8d0", radius: 0, glow: 0 },
  explosion: { style: "sprite", flash: null, lineWidth: 0, grow: 0 },
};

// La recreativa vista en una consola de 8 bits: tonos NES, bloques macizos con
// una banda clara arriba, Vaus gris con extremos rojos, fuente pixel y sin brillo
const RETRO_INK = "#fcfcfc";
const RETRO_RED = "#e40058";
const RETRO_GRAY = "#bcbcbc";
const RETRO_YELLOW = "#f8b800";

export const RETRO: ArkanoidSkin = {
  background: "#08081a",
  veil: "rgba(8,8,26,0.8)",
  text: { color: RETRO_INK, glow: 0 },
  title: { color: RETRO_YELLOW, glow: 0 },
  textDim: { color: "#a4a4c8", glow: 0 },
  font: {
    hud: { px: 14, bold: false, family: PIXEL_FAMILY },
    hint: { px: 10, bold: false, family: PIXEL_FAMILY },
    loading: { px: 14, bold: false, family: PIXEL_FAMILY },
    title: { px: 32, bold: false, family: PIXEL_FAMILY },
    sub: { px: 12, bold: false, family: PIXEL_FAMILY },
  },
  blocks: {
    style: "flat",
    colors: {
      gray: RETRO_GRAY,
      red: RETRO_RED,
      yellow: RETRO_YELLOW,
      cyan: "#58d854",
      magenta: "#9878f8",
      hotpink: "#f87858",
      green: "#3cbcfc",
    },
    lineWidth: 0,
    glow: 0,
    innerAlpha: 0,
    highlight: "rgba(255,255,255,0.25)",
    highlightH: 4,
  },
  paddle: { style: "flat", color: RETRO_GRAY, caps: RETRO_RED, capW: 12, lineWidth: 0, glow: 0, radius: 0 },
  ball: { style: "pixel", color: RETRO_INK, radius: 0, glow: 0 },
  explosion: { style: "flash", flash: RETRO_INK, lineWidth: 2, grow: 0 },
};

// Tubos de luz sobre casi negro: marcos huecos con brillo y relleno tenue
const NEON_CYAN = "#00f0ff";

export const NEON: ArkanoidSkin = {
  background: "#05030c",
  veil: "rgba(5,3,12,0.85)",
  text: { color: NEON_CYAN, glow: 8 },
  title: { color: "#ff2bd6", glow: 20 },
  textDim: { color: "#b8a8ff", glow: 0 },
  font: CLASICO.font,
  blocks: {
    style: "tube",
    colors: {
      gray: "#d0d0ff",
      red: "#ff2d55",
      yellow: "#ffe600",
      cyan: "#00ffc3",
      magenta: "#b44dff",
      hotpink: "#ff8a00",
      green: "#2fa8ff",
    },
    lineWidth: 2,
    glow: 10,
    innerAlpha: 0.18,
    highlight: null,
    highlightH: 0,
  },
  paddle: { style: "tube", color: NEON_CYAN, caps: null, capW: 0, lineWidth: 3, glow: 14, radius: 5.5 },
  ball: { style: "disc", color: "#ffffff", radius: 7, glow: 12 },
  explosion: { style: "ring", flash: null, lineWidth: 2, grow: 8 },
};

// Si falta una skin, no compila
export const ARKANOID_SKINS: Record<SkinId, ArkanoidSkin> = { clasico: CLASICO, retro: RETRO, neon: NEON };
