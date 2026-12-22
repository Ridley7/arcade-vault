// Port de references/started-games/03-tetris/game.js
import { isForeignKey, SCROLL_KEYS } from "../keyboard";
import type { SkinId } from "../skins";
import type { GameCanvasProps, GameStats } from "../types";
import { CAIDA_SKINS, FALLBACK_FAMILY } from "./skins";

export interface CaidaEngine {
  start(): void; // arranca el bucle de una partida nueva
  pause(): void; // detiene el bucle y descarta las pulsaciones pendientes
  resume(): void; // reanuda sin contar el tiempo en pausa; conserva dropAccum
  end(): void; // fuerza el fin de partida (botón FIN)
  destroy(): void; // cancela requestAnimationFrame y quita los listeners
  setSkin(skin: SkinId): void; // cambia la paleta; con el bucle parado redibuja en el acto
}

// ── Constantes ────────────────────────────────────────────────────────────────
export const CANVAS_WIDTH = 800;
export const CANVAS_HEIGHT = 600;

const COLS = 10;
const ROWS = 20;
const MAX_SCORE = 99_999_999; // límite de scores.score

type Cell = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7; // 0 = vacía; 1–7 = I O T S Z J L
type Board = Cell[][]; // ROWS × COLS
type Piece = { type: Cell; shape: Cell[][]; x: number; y: number };

// Sin la pieza N ("tuerca") de la referencia
const PIECES: Record<Exclude<Cell, 0>, readonly (readonly Cell[])[]> = {
  1: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]], // I
  2: [[2, 2], [2, 2]], // O
  3: [[0, 3, 0], [3, 3, 3], [0, 0, 0]], // T
  4: [[0, 4, 4], [4, 4, 0], [0, 0, 0]], // S
  5: [[5, 5, 0], [0, 5, 5], [0, 0, 0]], // Z
  6: [[6, 0, 0], [6, 6, 6], [0, 0, 0]], // J
  7: [[0, 0, 7], [7, 7, 7], [0, 0, 0]], // L
};
const PIECE_COUNT = 7;

const LINE_SCORES = [0, 100, 300, 500, 800];
const KICKS = [0, -1, 1, -2, 2];

// ── Utils ─────────────────────────────────────────────────────────────────────
export const dropIntervalFor = (level: number) => Math.max(100, 1000 - (level - 1) * 90);

function createBoard(): Board {
  return Array.from({ length: ROWS }, () => new Array<Cell>(COLS).fill(0));
}

// Azar uniforme entre las 7 piezas, como la referencia
function randomPiece(): Piece {
  const type = (Math.floor(Math.random() * PIECE_COUNT) + 1) as Exclude<Cell, 0>;
  const shape = PIECES[type].map((row) => [...row]);
  return { type, shape, x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2), y: 0 };
}

function rotateCW(shape: Cell[][]): Cell[][] {
  const rows = shape.length;
  const cols = shape[0].length;
  const result = Array.from({ length: cols }, () => new Array<Cell>(rows).fill(0));
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) result[c][rows - 1 - r] = shape[r][c];
  return result;
}

function collides(board: Board, shape: Cell[][], ox: number, oy: number) {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const nx = ox + c;
      const ny = oy + r;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx]) return true;
    }
  }
  return false;
}

// ── Reglas ────────────────────────────────────────────────────────────────────
export interface CaidaState {
  board: Board;
  current: Piece;
  next: Piece;
  score: number;
  lines: number;
  level: number;
  lives: number;
  dropAccum: number; // ms acumulados hacia la siguiente caída automática
  over: boolean;
}

// Estado y reglas de una partida, sin canvas ni teclado. Cada instancia es independiente.
export function createCaidaRules() {
  const s = {} as CaidaState;

  function reset() {
    s.board = createBoard();
    s.score = 0;
    s.lines = 0;
    s.level = 1;
    s.lives = 1;
    s.dropAccum = 0;
    s.over = false;
    s.next = randomPiece();
    spawn();
  }

  function addScore(points: number) {
    s.score = Math.min(MAX_SCORE, s.score + points);
  }

  function fits(shape: Cell[][], x: number, y: number) {
    return !collides(s.board, shape, x, y);
  }

  function spawn() {
    s.current = s.next;
    s.next = randomPiece();
    // Fin: la pieza nueva aparece sobre casillas ocupadas. Se pierde la única vida.
    if (!fits(s.current.shape, s.current.x, s.current.y)) {
      s.lives = 0;
      s.over = true;
    }
  }

  function merge() {
    const { shape, x, y } = s.current;
    for (let r = 0; r < shape.length; r++)
      for (let c = 0; c < shape[r].length; c++) if (shape[r][c]) s.board[y + r][x + c] = shape[r][c];
  }

  function clearLines() {
    let cleared = 0;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (s.board[r].every((v) => v !== 0)) {
        s.board.splice(r, 1);
        s.board.unshift(new Array<Cell>(COLS).fill(0));
        cleared++;
        r++;
      }
    }
    if (cleared) {
      s.lines += cleared;
      // Multiplica el nivel anterior a sumar las líneas
      addScore(LINE_SCORES[cleared] * s.level);
      s.level = Math.floor(s.lines / 10) + 1;
    }
  }

  // Bloqueo inmediato
  function lockPiece() {
    merge();
    clearLines();
    spawn();
  }

  function ghostY() {
    let gy = s.current.y;
    while (fits(s.current.shape, s.current.x, gy + 1)) gy++;
    return gy;
  }

  function move(dx: -1 | 1) {
    if (s.over) return;
    if (fits(s.current.shape, s.current.x + dx, s.current.y)) s.current.x += dx;
  }

  function rotate() {
    if (s.over) return;
    const rotated = rotateCW(s.current.shape);
    for (const kick of KICKS) {
      if (fits(rotated, s.current.x + kick, s.current.y)) {
        s.current.shape = rotated;
        s.current.x += kick;
        return;
      }
    }
  }

  function softDrop() {
    if (s.over) return;
    if (fits(s.current.shape, s.current.x, s.current.y + 1)) {
      s.current.y++;
      addScore(1);
    } else {
      lockPiece();
    }
  }

  function hardDrop() {
    if (s.over) return;
    const gy = ghostY();
    addScore((gy - s.current.y) * 2);
    s.current.y = gy;
    lockPiece();
  }

  // Caída automática. Conserva el sobrante para no depender de los Hz.
  function tick(dtMs: number) {
    if (s.over) return;
    s.dropAccum += dtMs;
    let interval = dropIntervalFor(s.level);
    while (s.dropAccum >= interval && !s.over) {
      s.dropAccum -= interval;
      if (fits(s.current.shape, s.current.x, s.current.y + 1)) s.current.y++;
      else lockPiece();
      interval = dropIntervalFor(s.level);
    }
  }

  // Fin forzado (botón FIN): conserva la puntuación del momento y gasta la vida
  function finish() {
    s.lives = 0;
    s.over = true;
  }

  reset();

  return {
    state: s as Readonly<CaidaState>,
    reset,
    finish,
    ghostY,
    move,
    rotate,
    softDrop,
    hardDrop,
    tick,
  };
}

export type CaidaRules = ReturnType<typeof createCaidaRules>;

// ── Teclado ───────────────────────────────────────────────────────────────────
type Action = "left" | "right" | "down" | "rotate" | "drop";

// ← → ↓ siguen la repetición del sistema; ↑, X y Espacio, una vez por pulsación
const KEY_ACTIONS: Record<string, { action: Action; repeat: boolean }> = {
  ArrowLeft: { action: "left", repeat: true },
  ArrowRight: { action: "right", repeat: true },
  ArrowDown: { action: "down", repeat: true },
  ArrowUp: { action: "rotate", repeat: false },
  KeyX: { action: "rotate", repeat: false },
  Space: { action: "drop", repeat: false },
};

// ── Maquetación ───────────────────────────────────────────────────────────────
// Colores, grosores y tamaños de fuente: en la skin (./skins.ts)
const BLOCK = 27;
const BOARD_X = 265;
const BOARD_Y = 30;
const BOARD_W = COLS * BLOCK; // 270
const BOARD_H = ROWS * BLOCK; // 540
const PANEL_GAP = 30; // entre tablero y paneles
const LEFT_PANEL_X = BOARD_X - PANEL_GAP; // borde derecho del panel izquierdo
const RIGHT_PANEL_X = BOARD_X + BOARD_W + PANEL_GAP; // borde izquierdo del panel derecho
const PANEL_Y = BOARD_Y + 30;
const NEXT_BOX = 4 * BLOCK;

// Mismo formato que el HUD de la plataforma
const formatScore = (n: number) => n.toLocaleString("es-ES");
const formatLevel = (n: number) => String(n).padStart(2, "0");

// ── Motor ─────────────────────────────────────────────────────────────────────
const MAX_DT = 50; // ms: tope por frame tras un parón (pestaña en segundo plano)

export function createCaidaEngine(
  canvas: HTMLCanvasElement,
  callbacks: Pick<GameCanvasProps, "onStats" | "onGameOver">,
  initialSkin: SkinId,
): CaidaEngine {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D no disponible");
  const ctx = context;

  const rules = createCaidaRules();
  const s = rules.state;
  let started = false;
  let paused = false;
  let rafId: number | null = null;
  let lastTime: number | null = null;
  let lastStats: GameStats | null = null;
  let skin = CAIDA_SKINS[initialSkin];

  // ── Input ───────────────────────────────────────────────────────────────────
  // Las pulsaciones se encolan y se aplican al principio del siguiente frame
  let queue: Action[] = [];

  function onKeyDown(e: KeyboardEvent) {
    const binding = KEY_ACTIONS[e.code];
    if (!binding || isForeignKey(e)) return;
    if (SCROLL_KEYS.has(e.code)) e.preventDefault();
    if (e.repeat && !binding.repeat) return;
    queue.push(binding.action);
  }

  // Solo se escucha mientras se juega. En fase de captura, la pulsación que
  // provoca start() o resume() ya ha pasado por window y no llega al juego.
  function listen() {
    window.addEventListener("keydown", onKeyDown, true);
  }

  function unlisten() {
    window.removeEventListener("keydown", onKeyDown, true);
    queue = [];
  }

  function applyInput() {
    for (const action of queue) {
      if (s.over) break;
      if (action === "left") rules.move(-1);
      else if (action === "right") rules.move(1);
      else if (action === "down") rules.softDrop();
      else if (action === "rotate") rules.rotate();
      else rules.hardDrop();
    }
    queue = [];
  }

  // ── Dibujo ──────────────────────────────────────────────────────────────────
  // Familia real de next/font: el canvas no entiende var(--pixel)
  const pixelFamily = getComputedStyle(canvas).getPropertyValue("--pixel").trim() || FALLBACK_FAMILY;
  const font = (size: number) => `${size}px ${pixelFamily}`;

  type CellPx = { x: number; y: number; color: Exclude<Cell, 0> };

  function pieceCells(shape: Cell[][], ox: number, oy: number, size = BLOCK): CellPx[] {
    const cells: CellPx[] = [];
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        const color = shape[r][c];
        if (color) cells.push({ x: ox + c * size, y: oy + r * size, color });
      }
    }
    return cells;
  }

  // Bloques con brillo en su color y, si la skin la tiene, una marca interior. Se
  // agrupa por color para fijar shadowBlur una vez por color y pintar un solo trazado.
  function drawBlocks(cells: CellPx[]) {
    const byColor = new Map<Exclude<Cell, 0>, CellPx[]>();
    for (const cell of cells) {
      const group = byColor.get(cell.color);
      if (group) group.push(cell);
      else byColor.set(cell.color, [cell]);
    }

    const { block, mark } = skin;
    const i = block.inset;
    ctx.save();
    for (const [color, group] of byColor) {
      const paint = skin.pieces[color];
      ctx.shadowColor = paint;
      ctx.shadowBlur = block.glow;
      ctx.beginPath();
      for (const { x, y } of group) ctx.rect(x + i, y + i, BLOCK - 2 * i, BLOCK - 2 * i);
      if (block.mode === "fill") {
        ctx.fillStyle = paint;
        ctx.fill();
      } else {
        ctx.strokeStyle = paint;
        ctx.lineWidth = block.lineWidth;
        ctx.stroke();
      }
    }
    ctx.shadowBlur = 0;
    if (mark) {
      ctx.fillStyle = mark.color;
      ctx.beginPath();
      for (const { x, y } of cells) ctx.rect(x + mark.x, y + mark.y, mark.size, mark.size);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawWell() {
    const { grid, border } = skin;
    ctx.save();
    ctx.strokeStyle = grid.color;
    ctx.lineWidth = grid.lineWidth;
    ctx.globalAlpha = grid.alpha;
    ctx.beginPath();
    for (let c = 1; c < COLS; c++) {
      const x = BOARD_X + c * BLOCK + 0.5;
      ctx.moveTo(x, BOARD_Y);
      ctx.lineTo(x, BOARD_Y + BOARD_H);
    }
    for (let r = 1; r < ROWS; r++) {
      const y = BOARD_Y + r * BLOCK + 0.5;
      ctx.moveTo(BOARD_X, y);
      ctx.lineTo(BOARD_X + BOARD_W, y);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = border.color;
    ctx.lineWidth = border.lineWidth;
    ctx.shadowColor = border.color;
    ctx.shadowBlur = border.glow;
    ctx.strokeRect(BOARD_X - 1, BOARD_Y - 1, BOARD_W + 2, BOARD_H + 2);
    ctx.shadowBlur = 0;
    ctx.restore();
  }

  function drawGhost() {
    const gy = rules.ghostY();
    if (gy === s.current.y) return;
    const cells = pieceCells(s.current.shape, BOARD_X + s.current.x * BLOCK, BOARD_Y + gy * BLOCK);
    const { ghost } = skin;
    const i = ghost.inset;
    ctx.save();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = skin.pieces[s.current.type as Exclude<Cell, 0>];
    ctx.globalAlpha = ghost.alpha;
    ctx.lineWidth = ghost.lineWidth;
    for (const { x, y } of cells) ctx.strokeRect(x + i, y + i, BLOCK - 2 * i, BLOCK - 2 * i);
    ctx.restore();
  }

  function drawStat(label: string, value: string, y: number) {
    ctx.shadowBlur = 0;
    ctx.fillStyle = skin.textDim;
    ctx.font = font(skin.font.label);
    ctx.fillText(label, LEFT_PANEL_X, y);
    ctx.fillStyle = skin.text.color;
    ctx.shadowColor = skin.text.color;
    ctx.shadowBlur = skin.text.glow;
    ctx.font = font(skin.font.value);
    ctx.fillText(value, LEFT_PANEL_X, y + 20);
    ctx.shadowBlur = 0;
  }

  function drawPanels() {
    ctx.textBaseline = "top";

    // Izquierdo: alineado a la derecha, pegado al tablero
    ctx.textAlign = "right";
    drawStat("PUNTOS", formatScore(s.score), PANEL_Y);
    drawStat("LÍNEAS", String(s.lines), PANEL_Y + 72);
    drawStat("NIVEL", formatLevel(s.level), PANEL_Y + 144);

    // Derecho: pieza siguiente centrada en un recuadro de 4×4 casillas
    ctx.textAlign = "left";
    ctx.shadowBlur = 0;
    ctx.fillStyle = skin.textDim;
    ctx.font = font(skin.font.label);
    ctx.fillText("SIGUIENTE", RIGHT_PANEL_X, PANEL_Y);

    const boxY = PANEL_Y + 22;
    const { nextBox } = skin;
    ctx.strokeStyle = nextBox.color;
    ctx.lineWidth = nextBox.lineWidth;
    ctx.shadowColor = nextBox.color;
    ctx.shadowBlur = nextBox.glow;
    ctx.strokeRect(RIGHT_PANEL_X, boxY, NEXT_BOX, NEXT_BOX);
    ctx.shadowBlur = 0;

    // Centra por las casillas ocupadas, no por la matriz (la I deja filas vacías)
    const { shape } = s.next;
    let minR = Infinity, maxR = -1, minC = Infinity, maxC = -1;
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (!shape[r][c]) continue;
        minR = Math.min(minR, r);
        maxR = Math.max(maxR, r);
        minC = Math.min(minC, c);
        maxC = Math.max(maxC, c);
      }
    }
    const w = (maxC - minC + 1) * BLOCK;
    const h = (maxR - minR + 1) * BLOCK;
    const ox = RIGHT_PANEL_X + (NEXT_BOX - w) / 2 - minC * BLOCK;
    const oy = boxY + (NEXT_BOX - h) / 2 - minR * BLOCK;
    drawBlocks(pieceCells(shape, ox, oy));
  }

  function drawGameOver() {
    const { title } = skin;
    ctx.fillStyle = skin.veil;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = title.color;
    ctx.shadowColor = title.glowColor;
    ctx.shadowBlur = title.glow;
    ctx.font = font(skin.font.title);
    ctx.fillText("GAME OVER", CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 22);
    ctx.shadowBlur = 0;
    ctx.fillStyle = skin.sub;
    ctx.font = font(skin.font.sub);
    ctx.fillText(`PUNTAJE: ${formatScore(s.score)}`, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 26);
    ctx.restore();
  }

  function draw() {
    ctx.fillStyle = skin.background;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    if (skin.wellFill) {
      ctx.fillStyle = skin.wellFill;
      ctx.fillRect(BOARD_X, BOARD_Y, BOARD_W, BOARD_H);
    }

    drawWell();

    const cells: CellPx[] = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const color = s.board[r][c];
        if (color) cells.push({ x: BOARD_X + c * BLOCK, y: BOARD_Y + r * BLOCK, color });
      }
    }
    if (!s.over) {
      drawGhost();
      cells.push(...pieceCells(s.current.shape, BOARD_X + s.current.x * BLOCK, BOARD_Y + s.current.y * BLOCK));
    }
    drawBlocks(cells);

    drawPanels();

    if (s.over) drawGameOver();
  }

  // Si la fuente pixel aún no estaba lista, se redibuja al cargar
  let destroyed = false;
  document.fonts.load(font(skin.font.label)).then(
    () => {
      if (!destroyed && started) draw();
    },
    () => {},
  );

  // ── Bucle ───────────────────────────────────────────────────────────────────
  function emitStats() {
    const { score, lives, level } = s;
    if (lastStats && lastStats.score === score && lastStats.lives === lives && lastStats.level === level) return;
    lastStats = { score, lives, level };
    callbacks.onStats(lastStats);
  }

  function runLoop() {
    stopLoop();
    lastTime = null;
    rafId = requestAnimationFrame(frame);
  }

  function stopLoop() {
    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = null;
  }

  function frame(ts: number) {
    const dt = lastTime === null ? 0 : Math.min(ts - lastTime, MAX_DT);
    lastTime = ts;

    const wasOver = s.over;
    if (!wasOver) {
      applyInput();
      rules.tick(dt);
    }
    draw();
    const justEnded = !wasOver && s.over;
    if (justEnded) unlisten();

    // Tras el GAME OVER no hay nada que animar: basta el último frame
    rafId = s.over ? null : requestAnimationFrame(frame);

    // Al final: los callbacks pueden llamar al motor
    emitStats();
    if (justEnded) callbacks.onGameOver();
  }

  return {
    start() {
      unlisten();
      rules.reset();
      started = true;
      paused = false;
      listen();
      runLoop();
      emitStats();
    },

    pause() {
      if (paused || !started || s.over) return;
      paused = true;
      stopLoop();
      unlisten();
    },

    resume() {
      if (!paused) return;
      paused = false;
      listen();
      runLoop();
    },

    end() {
      if (!started || s.over) return;
      rules.finish();
      paused = false;
      unlisten();
      runLoop(); // un frame para dibujar el overlay final
    },

    // Solo dibujo: no toca reglas, cola de teclas, dropAccum ni bucle. Con el
    // bucle activo (rafId !== null), el siguiente frame ya usa la skin nueva.
    setSkin(next) {
      skin = CAIDA_SKINS[next];
      if (rafId === null && !destroyed) draw();
    },

    destroy() {
      destroyed = true;
      stopLoop();
      unlisten();
    },
  };
}
