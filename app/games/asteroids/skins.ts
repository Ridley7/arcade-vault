// Paletas de ASTEROIDS. El motor no tiene colores, grosores ni fuentes propios: todo sale de aquí.
import type { SkinId } from "../skins";

// Familia especial: la fuente pixel del Vault, que el motor resuelve desde --pixel
export const PIXEL_FAMILY = "pixel";
// Si --pixel no da una familia
export const FALLBACK_FAMILY = "monospace";

export type AsteroidSize = 1 | 2 | 3;

// Color con brillo: glow = shadowBlur (0 = sin brillo; shadowColor es el mismo color)
export interface Paint {
  color: string;
  glow: number;
}

// Forma: relleno (fill) o trazo de lineWidth
export interface ShapePaint extends Paint {
  fill: boolean;
  lineWidth: number; // sin efecto si fill
}

// family PIXEL_FAMILY = la fuente pixel del Vault (--pixel), resuelta por el motor
export interface FontSpec {
  px: number;
  bold: boolean;
  family: string;
}

export interface AsteroidsSkin {
  background: string;
  veil: string | null; // a pantalla completa, justo antes del texto de GAME OVER
  text: Paint; // HUD SCORE y NIVEL
  title: Paint; // GAME OVER
  textDim: Paint; // PUNTAJE: <n>
  accent: Paint & { hudGlow: number }; // power-up (rombo y 3x) y HUD 3x <s>s; glow del power-up
  ship: ShapePaint;
  flame: ShapePaint;
  life: ShapePaint; // iconos de vida
  bullet: Paint & { shape: "circle" | "square" }; // círculo de r = radio o cuadrado de lado 2 × radio
  asteroid: Record<AsteroidSize, ShapePaint>;
  powerUp: { lineWidth: number }; // trazo del rombo
  // line: trazo de lineWidth = size; square: cuadrado size × size en (x, y). Nunca brillan.
  particle: { shape: "line" | "square"; size: number; color: (alpha: number) => string };
  font: Record<"hud" | "powerUp" | "title" | "sub", FontSpec>;
}

const WHITE = "#fff";

export const CLASICO: AsteroidsSkin = {
  background: "#000",
  veil: null,
  text: { color: WHITE, glow: 0 },
  title: { color: WHITE, glow: 0 },
  textDim: { color: "rgba(255,255,255,0.65)", glow: 0 },
  accent: { color: "#0ff", glow: 0, hudGlow: 0 },
  ship: { color: WHITE, glow: 0, fill: false, lineWidth: 1.5 },
  flame: { color: "rgba(255, 130, 0, 0.85)", glow: 0, fill: false, lineWidth: 1.5 },
  life: { color: WHITE, glow: 0, fill: false, lineWidth: 1.2 },
  bullet: { color: WHITE, glow: 0, shape: "circle" },
  asteroid: {
    1: { color: WHITE, glow: 0, fill: false, lineWidth: 1.5 },
    2: { color: WHITE, glow: 0, fill: false, lineWidth: 1.5 },
    3: { color: WHITE, glow: 0, fill: false, lineWidth: 1.5 },
  },
  powerUp: { lineWidth: 2 },
  particle: { shape: "line", size: 1, color: (alpha) => `rgba(255,255,255,${alpha.toFixed(2)})` },
  font: {
    hud: { px: 15, bold: false, family: "monospace" },
    powerUp: { px: 12, bold: true, family: "monospace" },
    title: { px: 46, bold: true, family: "monospace" },
    sub: { px: 18, bold: false, family: "monospace" },
  },
};

// Cartucho de consola de 8 bits: formas macizas, un color plano por tamaño, fuente pixel y sin brillo
const RETRO_INK = "#ececec";

export const RETRO: AsteroidsSkin = {
  background: "#0a0a1e",
  veil: "rgba(10,10,30,0.8)",
  text: { color: RETRO_INK, glow: 0 },
  title: { color: RETRO_INK, glow: 0 },
  textDim: { color: "#a0a0b8", glow: 0 },
  accent: { color: "#5ce0c0", glow: 0, hudGlow: 0 },
  ship: { color: RETRO_INK, glow: 0, fill: true, lineWidth: 0 },
  flame: { color: "#e8742c", glow: 0, fill: true, lineWidth: 0 },
  life: { color: RETRO_INK, glow: 0, fill: true, lineWidth: 0 },
  bullet: { color: RETRO_INK, glow: 0, shape: "square" },
  asteroid: {
    1: { color: "#5c9ce8", glow: 0, fill: true, lineWidth: 0 },
    2: { color: "#c860a0", glow: 0, fill: true, lineWidth: 0 },
    3: { color: "#c89c3c", glow: 0, fill: true, lineWidth: 0 },
  },
  powerUp: { lineWidth: 3 },
  particle: { shape: "square", size: 2, color: () => RETRO_INK }, // se apagan de golpe
  font: {
    hud: { px: 12, bold: false, family: PIXEL_FAMILY },
    powerUp: { px: 8, bold: false, family: PIXEL_FAMILY },
    title: { px: 32, bold: false, family: PIXEL_FAMILY },
    sub: { px: 12, bold: false, family: PIXEL_FAMILY },
  },
};

// Tubos de luz sobre casi negro: trazo de 2 con brillo, magenta y cian
const NEON_CYAN = "#00f0ff";
const NEON_MAGENTA = "#ff2bd6";
const NEON_ROCK: ShapePaint = { color: NEON_MAGENTA, glow: 12, fill: false, lineWidth: 2 };

export const NEON: AsteroidsSkin = {
  background: "#06040f",
  veil: "rgba(6,4,15,0.85)",
  text: { color: NEON_CYAN, glow: 8 },
  title: { color: NEON_MAGENTA, glow: 20 },
  textDim: { color: "#b8a8ff", glow: 0 },
  accent: { color: "#7dff3a", glow: 16, hudGlow: 8 },
  ship: { color: NEON_CYAN, glow: 14, fill: false, lineWidth: 2 },
  flame: { color: "#ff8a1f", glow: 12, fill: false, lineWidth: 2 },
  life: { color: NEON_CYAN, glow: 6, fill: false, lineWidth: 1.5 },
  bullet: { color: "#fff04a", glow: 10, shape: "circle" },
  asteroid: { 1: NEON_ROCK, 2: NEON_ROCK, 3: NEON_ROCK },
  powerUp: { lineWidth: 2 },
  particle: { shape: "line", size: 1.5, color: (alpha) => `rgba(255,43,214,${alpha.toFixed(2)})` },
  font: CLASICO.font,
};

// Si falta una skin, no compila
export const ASTEROIDS_SKINS: Record<SkinId, AsteroidsSkin> = { clasico: CLASICO, retro: RETRO, neon: NEON };
