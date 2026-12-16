import { isForeignKey, SCROLL_KEYS } from "../keyboard";
import type { GameCanvasProps, GameStats } from "../types";
import { COLS, createSnakeRules, ROWS, stepMs, type Cell, type Dir } from "./rules";
import { FRUIT_SPRITES, loadFruits } from "./sprites";

export interface SnakeEngine {
  start(): void; // arranca el bucle de una partida nueva
  pause(): void; // detiene el bucle y vacía la cola de giros
  resume(): void; // reanuda sin contar el tiempo en pausa; conserva dir y stepAccum
  end(): void; // fuerza el fin de partida (botón FIN)
  destroy(): void; // cancela requestAnimationFrame y quita los listeners
}

// ── Constantes ────────────────────────────────────────────────────────────────
export const CANVAS_WIDTH = 800;
export const CANVAS_HEIGHT = 600;

const MAX_DT = 50; // ms: tope por frame tras un parón (pestaña en segundo plano)

// Por posición física (e.code): WASD vale también en otros teclados
const KEY_DIRS: Partial<Record<string, Dir>> = {
  ArrowUp: "up",
  KeyW: "up",
  ArrowDown: "down",
  KeyS: "down",
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
};

// ── Estética ──────────────────────────────────────────────────────────────────
// Tokens de app/globals.css
const BG = "#0a0a0f";
const LINE = "rgba(0, 245, 255, 0.18)";
const INK = "#e6e9ff";
const INK_DIM = "#8a8fb5";
const GREEN = "#00ff88";
const MAGENTA = "#ff006e";

const CELL = 30;
const BOARD_X = 40;
const BOARD_Y = 60;
const BOARD_W = COLS * CELL; // 720
const BOARD_H = ROWS * CELL; // 510

const BODY_W = 20; // deja 10 px entre dos tramos contiguos: se lee el recorrido
const HEAD_SIZE = 26;
const FRUIT_SIZE = 28; // lado mayor
const GLOW = 14;

const HUD_Y = 36; // centro de la franja y = 20–50
const HUD_SIZE = 14;

// Ojos: avance hacia la dirección y separación a cada lado
const EYE_FORWARD = 4;
const EYE_SIDE = 6;
const FACING: Record<Dir, { x: number; y: number }> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

// Mismo formato que el HUD de la plataforma
const formatScore = (n: number) => n.toLocaleString("es-ES");
const formatLevel = (n: number) => String(n).padStart(2, "0");

const cellCenter = ({ col, row }: Cell) => ({
  x: BOARD_X + col * CELL + CELL / 2,
  y: BOARD_Y + row * CELL + CELL / 2,
});

// ── Partida ───────────────────────────────────────────────────────────────────
// Añade a las reglas el tiempo y el fin forzado. Cada partida es independiente.
function createGame() {
  const rules = createSnakeRules();
  let stepAccum = 0; // ms acumulados hacia el siguiente paso
  let finished = false; // botón FIN

  const isOver = () => finished || rules.state.outcome !== "playing";

  return {
    turn: rules.turn,

    // Conserva el sobrante para no depender de los Hz
    advance(dtMs: number) {
      if (isOver()) return;
      stepAccum += dtMs;
      let interval = stepMs(rules.state.level);
      while (stepAccum >= interval && !isOver()) {
        stepAccum -= interval;
        rules.step();
        interval = stepMs(rules.state.level); // comer puede subir de nivel
      }
    },

    clearTurns() {
      rules.state.turns.length = 0;
    },

    // Fin forzado: conserva la puntuación del momento y gasta la vida
    finish() {
      finished = true;
    },

    // Para dibujar
    get state() {
      return rules.state;
    },

    get over() {
      return isOver();
    },

    // Con el tablero completado la vida no se pierde
    get stats(): GameStats {
      const { score, level, outcome } = rules.state;
      return { score, lives: finished || outcome === "crashed" ? 0 : 1, level };
    },
  };
}

// ── Motor ─────────────────────────────────────────────────────────────────────
export function createSnakeEngine(
  canvas: HTMLCanvasElement,
  callbacks: Pick<GameCanvasProps, "onStats" | "onGameOver">,
): SnakeEngine {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D no disponible");
  const ctx: CanvasRenderingContext2D = context;

  let game: ReturnType<typeof createGame> | null = null; // null = aún no hay partida
  let paused = false;
  let rafId: number | null = null;
  let lastTime: number | null = null;
  let lastStats: GameStats | null = null;

  // ── Frutas ──────────────────────────────────────────────────────────────────
  let sprites: "loading" | "ready" | "failed" = "loading";
  const fruits = loadFruits(
    () => onSpritesSettled("ready"),
    () => {
      console.error("No se pudo cargar la hoja de sprites de SNAKE");
      onSpritesSettled("failed"); // se juega con círculos
    },
  );

  function onSpritesSettled(result: "ready" | "failed") {
    sprites = result;
    draw(); // en pausa no hay bucle que quite CARGANDO…
  }

  // ── Input ───────────────────────────────────────────────────────────────────
  function onKeyDown(e: KeyboardEvent) {
    const dir = KEY_DIRS[e.code];
    if ((!dir && !SCROLL_KEYS.has(e.code)) || isForeignKey(e)) return;
    if (SCROLL_KEYS.has(e.code)) e.preventDefault();
    // Mientras carga la imagen la serpiente no avanza: tampoco guarda giros
    if (dir && !e.repeat && sprites !== "loading") game?.turn(dir);
  }

  // Solo se escucha mientras se juega. En fase de captura, la pulsación que
  // provoca start() o resume() ya ha pasado por window y no llega al juego.
  function listen() {
    window.addEventListener("keydown", onKeyDown, true);
  }

  function unlisten() {
    window.removeEventListener("keydown", onKeyDown, true);
    game?.clearTurns();
  }

  // ── Dibujo ──────────────────────────────────────────────────────────────────
  // Familia real de next/font: el canvas no entiende var(--pixel)
  const pixelFamily = getComputedStyle(canvas).getPropertyValue("--pixel").trim() || "monospace";
  const font = (size: number) => `${size}px ${pixelFamily}`;

  function drawBoard() {
    ctx.save();
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.45; // cuadrícula tenue
    ctx.beginPath();
    for (let c = 1; c < COLS; c++) {
      const x = BOARD_X + c * CELL + 0.5;
      ctx.moveTo(x, BOARD_Y);
      ctx.lineTo(x, BOARD_Y + BOARD_H);
    }
    for (let r = 1; r < ROWS; r++) {
      const y = BOARD_Y + r * CELL + 0.5;
      ctx.moveTo(BOARD_X, y);
      ctx.lineTo(BOARD_X + BOARD_W, y);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 2;
    ctx.strokeRect(BOARD_X - 1, BOARD_Y - 1, BOARD_W + 2, BOARD_H + 2);
    ctx.restore();
  }

  // Sin imagen, un círculo magenta
  function drawFruit(cell: Cell, spriteIndex: number) {
    const { x, y } = cellCenter(cell);
    if (sprites === "ready") {
      const { sx, sy, sw, sh } = FRUIT_SPRITES[spriteIndex];
      const scale = FRUIT_SIZE / Math.max(sw, sh);
      const w = sw * scale;
      const h = sh * scale;
      ctx.imageSmoothingQuality = "high"; // se reduce de 160 a 28 px
      ctx.drawImage(fruits, sx, sy, sw, sh, x - w / 2, y - h / 2, w, h);
      return;
    }
    ctx.fillStyle = MAGENTA;
    ctx.beginPath();
    ctx.arc(x, y, FRUIT_SIZE / 2 - 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tubo de neón continuo. El cuerpo es un solo trazado: shadowBlur se aplica
  // una vez, mida lo que mida la serpiente.
  function drawBody(snake: readonly Cell[]) {
    ctx.save();
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    snake.forEach((cell, i) => {
      const { x, y } = cellCenter(cell);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = GREEN;
    ctx.lineWidth = BODY_W;
    ctx.shadowColor = GREEN;
    ctx.shadowBlur = GLOW;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(10, 10, 15, 0.4)"; // núcleo oscuro, como las piezas de CAÍDA
    ctx.lineWidth = BODY_W - 12;
    ctx.stroke();
    ctx.restore();
  }

  function drawHead(cell: Cell, dir: Dir, crashed: boolean) {
    const head = cellCenter(cell);
    ctx.save();
    ctx.fillStyle = crashed ? MAGENTA : GREEN;
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = GLOW;
    ctx.beginPath();
    ctx.roundRect(head.x - HEAD_SIZE / 2, head.y - HEAD_SIZE / 2, HEAD_SIZE, HEAD_SIZE, 8);
    ctx.fill();
    ctx.shadowBlur = 0;

    const { x: fx, y: fy } = FACING[dir];
    ctx.fillStyle = BG;
    ctx.beginPath();
    for (const side of [-EYE_SIDE, EYE_SIDE]) {
      const x = head.x + fx * EYE_FORWARD + fy * side;
      const y = head.y + fy * EYE_FORWARD + fx * side;
      ctx.rect(x - 2.5, y - 2.5, 5, 5);
    }
    ctx.fill();
    ctx.restore();
  }

  // Etiqueta tenue y valor claro en una línea. x es el borde o el centro según align
  function drawStat(label: string, value: string, x: number, align: "left" | "center" | "right") {
    const text = `${label} `;
    const labelW = ctx.measureText(text).width;
    const total = labelW + ctx.measureText(value).width;
    const left = align === "left" ? x : align === "right" ? x - total : x - total / 2;
    ctx.fillStyle = INK_DIM;
    ctx.fillText(text, left, HUD_Y);
    ctx.fillStyle = INK;
    ctx.fillText(value, left + labelW, HUD_Y);
  }

  function drawHud(score: number, level: number, eaten: number) {
    ctx.font = font(HUD_SIZE);
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    drawStat("PUNTOS", formatScore(score), BOARD_X, "left");
    drawStat("NIVEL", formatLevel(level), CANVAS_WIDTH / 2, "center");
    drawStat("FRUTAS", String(eaten), BOARD_X + BOARD_W, "right");
  }

  function drawVeil() {
    ctx.fillStyle = "rgba(10, 10, 15, 0.7)";
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  }

  function drawResult(title: string, glow: string, score: number) {
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = INK;
    ctx.shadowColor = glow;
    ctx.shadowBlur = 18;
    ctx.font = font(32);
    ctx.fillText(title, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 22);
    ctx.shadowBlur = 0;
    ctx.font = font(14);
    ctx.fillText(`PUNTAJE: ${formatScore(score)}`, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 26);
    ctx.restore();
  }

  function draw() {
    if (!game) return;
    const { over, state } = game;
    const { snake, dir, fruit, fruitSprite, eaten, score, level, outcome } = state;

    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    if (sprites === "loading" && !over) {
      ctx.fillStyle = INK;
      ctx.font = font(HUD_SIZE);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("CARGANDO…", CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2);
      return;
    }

    drawBoard();
    if (fruit) drawFruit(fruit, fruitSprite);
    drawBody(snake);
    drawHud(score, level, eaten);
    if (over) drawVeil();
    drawHead(snake[0], dir, outcome === "crashed"); // sobre el velo: señala dónde acabó

    if (outcome === "completed") drawResult("¡COMPLETADO!", GREEN, score);
    else if (over) drawResult("GAME OVER", MAGENTA, score);
  }

  // Si la fuente pixel aún no estaba lista, se redibuja al cargar
  document.fonts.load(font(HUD_SIZE)).then(draw, () => {});

  // ── Bucle ───────────────────────────────────────────────────────────────────
  function emitStats() {
    if (!game) return;
    const stats = game.stats;
    if (
      lastStats &&
      lastStats.score === stats.score &&
      lastStats.lives === stats.lives &&
      lastStats.level === stats.level
    )
      return;
    lastStats = stats;
    callbacks.onStats(stats);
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
    if (!game) return;
    const dt = lastTime === null ? 0 : Math.min(ts - lastTime, MAX_DT);
    lastTime = ts;

    if (sprites !== "loading") game.advance(dt);
    draw();
    const { over } = game;
    if (over) unlisten();
    rafId = over ? null : requestAnimationFrame(frame);

    // Al final: los callbacks pueden llamar al motor
    emitStats();
    if (over) callbacks.onGameOver();
  }

  return {
    start() {
      unlisten();
      game = createGame();
      paused = false;
      listen();
      runLoop();
      emitStats();
    },

    pause() {
      if (paused || !game || game.over) return;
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

    // No llama a onGameOver: quien la pide ya sabe que la partida ha terminado
    end() {
      if (!game || game.over) return;
      game.finish();
      paused = false;
      stopLoop();
      unlisten();
      draw();
      emitStats();
    },

    destroy() {
      fruits.onload = null;
      fruits.onerror = null;
      stopLoop();
      unlisten();
      game = null; // la carga de la fuente puede terminar después
    },
  };
}
