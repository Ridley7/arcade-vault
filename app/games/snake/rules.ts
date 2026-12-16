// Reglas puras de SNAKE: sin canvas, teclado ni reloj.

export const COLS = 24;
export const ROWS = 17;
export const FRUIT_COUNT = 22; // dibujos de FRUIT_SPRITES

const MAX_TURNS = 2; // giros pendientes como máximo
const FRUITS_PER_LEVEL = 5;

export type Dir = "up" | "down" | "left" | "right";
export interface Cell {
  col: number;
  row: number;
}
export type Outcome = "playing" | "crashed" | "completed";

export interface SnakeState {
  snake: Cell[]; // [0] = cabeza
  dir: Dir; // dirección del último paso
  turns: Dir[]; // giros pendientes, 2 como máximo
  fruit: Cell | null; // null solo con el tablero lleno
  fruitSprite: number; // índice en FRUIT_SPRITES
  eaten: number; // frutas comidas
  score: number;
  level: number;
  outcome: Outcome;
}

const DELTAS: Record<Dir, Cell> = {
  up: { col: 0, row: -1 },
  down: { col: 0, row: 1 },
  left: { col: -1, row: 0 },
  right: { col: 1, row: 0 },
};

const OPPOSITE: Record<Dir, Dir> = { up: "down", down: "up", left: "right", right: "left" };

const sameCell = (a: Cell, b: Cell) => a.col === b.col && a.row === b.row;

// Intervalo entre pasos en ms
export const stepMs = (level: number) => Math.max(60, 150 - (level - 1) * 10);

// Estado y reglas de una partida. Cada instancia es independiente.
export function createSnakeRules(random: () => number = Math.random) {
  const s: SnakeState = {
    snake: [
      { col: 7, row: 8 },
      { col: 6, row: 8 },
      { col: 5, row: 8 },
    ],
    dir: "right",
    turns: [],
    fruit: null,
    fruitSprite: Math.floor(random() * FRUIT_COUNT),
    eaten: 0,
    score: 0,
    level: 1,
    outcome: "playing",
  };
  s.fruit = randomFreeCell();

  // Casilla libre al azar, todas con la misma probabilidad; null si no queda ninguna
  function randomFreeCell(): Cell | null {
    const taken = new Set(s.snake.map(({ col, row }) => row * COLS + col));
    const free: Cell[] = [];
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        if (!taken.has(row * COLS + col)) free.push({ col, row });
      }
    }
    return free.length > 0 ? free[Math.floor(random() * free.length)] : null;
  }

  function eat() {
    s.score += 10 * s.level; // con el nivel anterior a contar esta fruta
    s.eaten++;
    s.level = Math.floor(s.eaten / FRUITS_PER_LEVEL) + 1;
    s.fruit = randomFreeCell();
    if (!s.fruit) {
      s.outcome = "completed";
      return;
    }
    // Salto de 1 a FRUIT_COUNT - 1: nunca repite el dibujo anterior
    s.fruitSprite = (s.fruitSprite + 1 + Math.floor(random() * (FRUIT_COUNT - 1))) % FRUIT_COUNT;
  }

  return {
    get state() {
      return s;
    },

    // Encola un giro; descarta los repetidos, los contrarios y los que no caben
    turn(dir: Dir) {
      if (s.outcome !== "playing" || s.turns.length >= MAX_TURNS) return;
      const last = s.turns.at(-1) ?? s.dir;
      if (dir === last || dir === OPPOSITE[last]) return;
      s.turns.push(dir);
    },

    // Avanza una casilla
    step() {
      if (s.outcome !== "playing") return;
      s.dir = s.turns.shift() ?? s.dir;

      const delta = DELTAS[s.dir];
      const head: Cell = { col: s.snake[0].col + delta.col, row: s.snake[0].row + delta.row };
      const eating = s.fruit !== null && sameCell(head, s.fruit);
      // La cola deja libre su casilla en este paso, salvo al comer
      const body = eating ? s.snake : s.snake.slice(0, -1);
      const outside = head.col < 0 || head.col >= COLS || head.row < 0 || head.row >= ROWS;
      if (outside || body.some((cell) => sameCell(cell, head))) {
        s.outcome = "crashed"; // la serpiente se queda en su última posición válida
        return;
      }

      s.snake.unshift(head);
      if (eating) eat();
      else s.snake.pop();
    },
  };
}
