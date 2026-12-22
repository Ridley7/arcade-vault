// Skins de los juegos reales: tipos comunes. Cada juego define sus paletas en app/games/<id>/skins.ts.
export type SkinId = "clasico" | "retro" | "neon";

export const SKIN_IDS: readonly SkinId[] = ["clasico", "retro", "neon"]; // orden del selector

export const SKIN_LABELS: Record<SkinId, string> = { clasico: "CLÁSICO", retro: "RETRO", neon: "NEON" };

export const DEFAULT_SKIN: SkinId = "clasico";

export const isSkinId = (v: unknown): v is SkinId => typeof v === "string" && (SKIN_IDS as readonly string[]).includes(v);

// Muestra del selector: fondo y tres colores representativos de la skin
export interface SkinSwatch {
  bg: string;
  colors: readonly [string, string, string];
}
