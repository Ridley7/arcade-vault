// Port de references/started-games/04-arkanoid/game.js
import { type BlockColor, patternFor, speedFor } from "./levels";

type Block = { x: number; y: number; color: BlockColor; alive: boolean };
type Ball = { x: number; y: number; vx: number; vy: number; stuck: boolean }; // stuck = pegada a la pala
type Explosion = { x: number; y: number; color: BlockColor; elapsed: number }; // ms
type SoundName = "bounce" | "break";

// ── Constantes ────────────────────────────────────────────────────────────────
export const CANVAS_WIDTH = 800;
export const CANVAS_HEIGHT = 600;
const W = CANVAS_WIDTH;
const H = CANVAS_HEIGHT;

const STEP = 1 / 240; // s; la física avanza siempre en pasos iguales

const PADDLE_W = 81;
const PADDLE_H = 14;
const PADDLE_Y = 560;
const PADDLE_SPEED = 400; // px/s con teclado
const PADDLE_MARGIN = 8; // px bajo la pala en los que aún devuelve la bola
const MAX_BOUNCE_ANGLE = Math.PI / 3; // respecto a la vertical

const BALL_SIZE = 16;
const SERVE_VX = 200;
const SERVE_VY = -300;
const BALL_SPEED = Math.hypot(SERVE_VX, SERVE_VY);

const BLOCK_W = 64;
const BLOCK_H = 24;
const BLOCKS_X = 80;
const BLOCKS_Y = 80;
const BLOCK_POINTS = 10;

const EXPLOSION_DURATION = 150; // ms
const INITIAL_LIVES = 3;

// ── Utils ─────────────────────────────────────────────────────────────────────
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

// Longitud común de dos segmentos; 0 o menos = no se solapan
const overlap = (a: number, aSize: number, b: number, bSize: number) =>
  Math.min(a + aSize, b + bSize) - Math.max(a, b);

// ── Reglas ────────────────────────────────────────────────────────────────────
// Una partida, sin canvas ni DOM. El motor le pasa el tiempo y la entrada.
function createGame(onSound: (name: SoundName) => void) {
  let paddleX = (W - PADDLE_W) / 2;
  let blocks: Block[] = [];
  let explosions: Explosion[] = [];
  let score = 0;
  let lives = INITIAL_LIVES;
  let level = 1;
  let over = false;
  let accumulator = 0; // s pendientes de simular
  const ball: Ball = { x: 0, y: 0, vx: 0, vy: 0, stuck: true };

  function stickBall() {
    ball.stuck = true;
    ball.vx = 0;
    ball.vy = 0;
    followPaddle();
  }

  function followPaddle() {
    ball.x = paddleX + (PADDLE_W - BALL_SIZE) / 2;
    ball.y = PADDLE_Y - BALL_SIZE;
  }

  function loadLevel(n: number) {
    level = n;
    blocks = patternFor(n).map(({ col, row, color }) => ({
      x: BLOCKS_X + col * BLOCK_W,
      y: BLOCKS_Y + row * BLOCK_H,
      color,
      alive: true,
    }));
    explosions = [];
    stickBall();
  }

  function movePaddle(x: number) {
    paddleX = clamp(x, 0, W - PADDLE_W);
    if (ball.stuck) followPaddle();
  }

  function bounceOnWalls() {
    let bounced = false;
    if (ball.x <= 0 && ball.vx < 0) {
      ball.x = 0;
      ball.vx = -ball.vx;
      bounced = true;
    } else if (ball.x + BALL_SIZE >= W && ball.vx > 0) {
      ball.x = W - BALL_SIZE;
      ball.vx = -ball.vx;
      bounced = true;
    }
    if (ball.y <= 0 && ball.vy < 0) {
      ball.y = 0;
      ball.vy = -ball.vy;
      bounced = true;
    }
    if (bounced) onSound("bounce");
  }

  // El punto de impacto decide el ángulo; la rapidez depende solo del nivel
  function bounceOnPaddle() {
    const bottom = ball.y + BALL_SIZE;
    if (ball.vy <= 0 || bottom < PADDLE_Y || bottom > PADDLE_Y + PADDLE_H + PADDLE_MARGIN) return;
    if (overlap(ball.x, BALL_SIZE, paddleX, PADDLE_W) <= 0) return;

    const distance = ball.x + BALL_SIZE / 2 - (paddleX + PADDLE_W / 2);
    const offset = clamp(distance / ((PADDLE_W + BALL_SIZE) / 2), -1, 1);
    const angle = offset * MAX_BOUNCE_ANGLE;
    const speed = BALL_SPEED * speedFor(level);
    ball.y = PADDLE_Y - BALL_SIZE;
    ball.vx = Math.sin(angle) * speed;
    ball.vy = -Math.cos(angle) * speed;
    onSound("bounce");
  }

  // Como máximo un bloque por paso: el de mayor área de solape
  function hitBlocks() {
    let hit: { block: Block; dx: number; dy: number } | null = null;
    for (const block of blocks) {
      if (!block.alive) continue;
      const dx = overlap(ball.x, BALL_SIZE, block.x, BLOCK_W);
      const dy = overlap(ball.y, BALL_SIZE, block.y, BLOCK_H);
      if (dx <= 0 || dy <= 0) continue;
      if (!hit || dx * dy > hit.dx * hit.dy) hit = { block, dx, dy };
    }
    if (!hit) return;

    // Sale por el eje con menor penetración, siempre alejándose del bloque
    const { block, dx, dy } = hit;
    if (dx < dy) {
      const toLeft = ball.x + BALL_SIZE / 2 < block.x + BLOCK_W / 2;
      ball.x = toLeft ? block.x - BALL_SIZE : block.x + BLOCK_W;
      ball.vx = toLeft ? -Math.abs(ball.vx) : Math.abs(ball.vx);
    } else {
      const toTop = ball.y + BALL_SIZE / 2 < block.y + BLOCK_H / 2;
      ball.y = toTop ? block.y - BALL_SIZE : block.y + BLOCK_H;
      ball.vy = toTop ? -Math.abs(ball.vy) : Math.abs(ball.vy);
    }

    block.alive = false;
    explosions.push({ x: block.x, y: block.y, color: block.color, elapsed: 0 });
    score += BLOCK_POINTS;
    onSound("break");
    if (blocks.every((b) => !b.alive)) loadLevel(level + 1);
  }

  function loseBall() {
    lives--;
    if (lives <= 0) over = true;
    else stickBall();
  }

  function step(direction: number) {
    if (direction !== 0) movePaddle(paddleX + direction * PADDLE_SPEED * STEP);
    if (ball.stuck) return;

    ball.x += ball.vx * STEP;
    ball.y += ball.vy * STEP;
    bounceOnWalls();
    bounceOnPaddle();
    hitBlocks();
    if (ball.y > H) loseBall();
  }

  function updateExplosions(dt: number) {
    for (const e of explosions) e.elapsed += dt * 1000;
    explosions = explosions.filter((e) => e.elapsed < EXPLOSION_DURATION);
  }

  loadLevel(1);

  return {
    // direction: −1 izquierda, 1 derecha, 0 quieta
    advance(dt: number, direction: number) {
      updateExplosions(dt);
      accumulator += dt;
      while (accumulator >= STEP && !over) {
        accumulator -= STEP;
        step(direction);
      }
    },

    centerPaddleAt(x: number) {
      movePaddle(x - PADDLE_W / 2);
    },

    launch() {
      if (!ball.stuck || over) return;
      const factor = speedFor(level);
      ball.stuck = false;
      ball.vx = SERVE_VX * factor;
      ball.vy = SERVE_VY * factor;
    },

    finish() {
      over = true;
    },

    // Foto para dibujar e informar al Reproductor
    get state() {
      return { paddleX, ball, blocks, explosions, score, lives, level, over };
    },
  };
}
