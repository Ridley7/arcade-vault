// Port de references/started-games/04-arkanoid/levels.js
export type BlockColor = "gray" | "red" | "yellow" | "cyan" | "magenta" | "hotpink" | "green";

export interface BlockDef {
  col: number;
  row: number;
  color: BlockColor;
}

export const BLOCK_COLS = 10;
export const BLOCK_ROWS = 6;

// Recorre la rejilla por filas; null = hueco
function buildPattern(colorAt: (col: number, row: number) => BlockColor | null): BlockDef[] {
  const blocks: BlockDef[] = [];
  for (let row = 0; row < BLOCK_ROWS; row++) {
    for (let col = 0; col < BLOCK_COLS; col++) {
      const color = colorAt(col, row);
      if (color) blocks.push({ col, row, color });
    }
  }
  return blocks;
}

const WALL_COLORS: BlockColor[] = ["red", "yellow", "cyan", "magenta", "hotpink", "green"];
const PYRAMID_COLORS: BlockColor[] = ["gray", "cyan", "hotpink", "yellow", "magenta", "green"];
const GAPS_COLORS: BlockColor[] = ["cyan", "magenta", "green", "yellow", "hotpink", "red"];

// Primera columna de cada fila de la pirámide; la última es su simétrica
const PYRAMID_START = [4, 3, 2, 1, 0, 0];

// Columnas vacías de cada fila
const GAPS = [
  [2, 5, 8],
  [0, 4, 7, 9],
  [1, 3, 6],
  [2, 5, 8, 9],
  [0, 4, 7],
  [1, 3, 6, 9],
];

export const PATTERNS: readonly (readonly BlockDef[])[] = [
  // 1: muro completo
  buildPattern((_col, row) => WALL_COLORS[row]),
  // 2: pirámide
  buildPattern((col, row) => {
    const start = PYRAMID_START[row];
    return col >= start && col < BLOCK_COLS - start ? PYRAMID_COLORS[row] : null;
  }),
  // 3: tablero de ajedrez
  buildPattern((col, row) => {
    if ((col + row) % 2 !== 0) return null;
    return row < 3 ? "yellow" : "magenta";
  }),
  // 4: muro con huecos
  buildPattern((col, row) => (GAPS[row].includes(col) ? null : GAPS_COLORS[row])),
  // 5: marco con cruz
  buildPattern((col, row) => {
    if (col === 0 || col === BLOCK_COLS - 1 || row === 0 || row === BLOCK_ROWS - 1) return "cyan";
    return col === 4 || row === 2 ? "hotpink" : null;
  }),
];

// Los niveles no acaban: tras el último patrón vuelve el primero
export function patternFor(level: number): readonly BlockDef[] {
  return PATTERNS[(level - 1) % PATTERNS.length];
}

// Niveles 1–5: valores de la referencia, redondeados a dos decimales
const REFERENCE_SPEEDS = [1, 1.1, 1.21, 1.33, 1.46];
const SPEED_GROWTH = 1.1;
const MAX_SPEED = 2;

// Factor que multiplica la velocidad de la bola
export function speedFor(level: number): number {
  return REFERENCE_SPEEDS[level - 1] ?? Math.min(MAX_SPEED, SPEED_GROWTH ** (level - 1));
}
