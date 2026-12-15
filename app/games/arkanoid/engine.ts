// Port de references/started-games/04-arkanoid/game.js
import { isForeignKey, SCROLL_KEYS } from "../keyboard";
import type { GameCanvasProps, GameStats } from "../types";
import { type BlockColor, patternFor, speedFor } from "./levels";
import {
  BALL_SPRITE,
  BLOCK_FALLBACK_COLORS,
  BLOCK_SPRITES,
  EXPLOSION_SPRITES,
  loadSpritesheet,
  PADDLE_SPRITE,
  type SpriteFrame,
} from "./sprites";

export interface ArkanoidEngine {
  start(): void; // arranca el bucle de una partida nueva
  pause(): void; // detiene el bucle y suelta todas las teclas
  resume(): void; // reanuda sin contar el tiempo en pausa
  end(): void; // fuerza el fin de partida (botón FIN)
  destroy(): void; // cancela requestAnimationFrame y quita los listeners
}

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
const HUD_MARGIN = 24;

const SOUND_URLS: Record<SoundName, string> = {
  bounce: "/games/arkanoid/ball-bounce.mp3",
  break: "/games/arkanoid/break-sound.mp3",
};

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

// ── Motor ─────────────────────────────────────────────────────────────────────
export function createArkanoidEngine(
  canvas: HTMLCanvasElement,
  callbacks: Pick<GameCanvasProps, "onStats" | "onGameOver">,
): ArkanoidEngine {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D no disponible");
  const ctx: CanvasRenderingContext2D = context;

  let game: ReturnType<typeof createGame> | null = null; // null = aún no hay partida
  let paused = false;
  let rafId: number | null = null;
  let lastTime: number | null = null;
  let lastStats: GameStats | null = null;

  // ── Sprites ─────────────────────────────────────────────────────────────────
  let sprites: "loading" | "ready" | "failed" = "loading";
  const spritesheet = loadSpritesheet(
    () => onSpritesSettled("ready"),
    () => {
      console.error("No se pudo cargar la hoja de sprites de ARKANOID");
      onSpritesSettled("failed"); // se juega con rectángulos de color
    },
  );

  function onSpritesSettled(result: "ready" | "failed") {
    sprites = result;
    draw(); // en pausa no hay bucle que quite CARGANDO…
  }

  // ── Sonido ──────────────────────────────────────────────────────────────────
  const sounds: Record<SoundName, HTMLAudioElement> = {
    bounce: new Audio(SOUND_URLS.bounce),
    break: new Audio(SOUND_URLS.break),
  };
  const playing = new Set<HTMLAudioElement>(); // copias en curso
  let muted = false; // del motor y no de la partida: sigue tras JUGAR DE NUEVO

  // Cada sonido es una copia para que se puedan solapar. En silencio también
  // se reproduce, sin volumen: así M puede activar el que esté en curso.
  function playSound(name: SoundName) {
    const sound = sounds[name].cloneNode() as HTMLAudioElement;
    const release = () => playing.delete(sound);
    sound.muted = muted;
    sound.onended = release;
    playing.add(sound);
    sound.play().catch(release); // el navegador puede rechazarlo: se sigue sin sonido
  }

  function stopSounds() {
    for (const sound of playing) sound.pause();
    playing.clear();
  }

  function toggleMuted() {
    muted = !muted;
    for (const sound of playing) sound.muted = muted;
  }

  // ── Input ───────────────────────────────────────────────────────────────────
  const keys = new Set<string>();

  function onKeyDown(e: KeyboardEvent) {
    if (isForeignKey(e)) return;
    if (e.code === "KeyM" && !e.repeat) toggleMuted();
    if (!SCROLL_KEYS.has(e.code)) return;
    e.preventDefault();
    // e.repeat: un Espacio ya pulsado al empezar o reanudar no lanza la bola
    if (e.code === "Space" && !e.repeat) launch();
    keys.add(e.code);
  }

  function onKeyUp(e: KeyboardEvent) {
    keys.delete(e.code);
  }

  function launch() {
    if (sprites !== "loading") game?.launch();
  }

  function onMouseMove(e: MouseEvent) {
    if (sprites === "loading") return;
    const rect = canvas.getBoundingClientRect();
    game?.centerPaddleAt(((e.clientX - rect.left) * W) / rect.width);
  }

  // mousedown y no click: el clic que empieza o reanuda ya ha pasado esta fase
  function onMouseDown(e: MouseEvent) {
    if (e.button === 0) launch();
  }

  // Solo se escucha mientras se juega. En fase de captura, la pulsación que
  // provoca start() o resume() ya ha pasado por window y no llega al juego.
  function listen() {
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp, true);
    canvas.addEventListener("mousemove", onMouseMove);
    canvas.addEventListener("mousedown", onMouseDown);
  }

  function unlisten() {
    window.removeEventListener("keydown", onKeyDown, true);
    window.removeEventListener("keyup", onKeyUp, true);
    canvas.removeEventListener("mousemove", onMouseMove);
    canvas.removeEventListener("mousedown", onMouseDown);
    keys.clear();
  }

  // ── Dibujo ──────────────────────────────────────────────────────────────────
  // Sin imagen dibuja un rectángulo del color indicado
  function drawSprite(sprite: SpriteFrame, fallback: string, x: number, y: number, w: number, h: number) {
    if (sprites === "ready") {
      ctx.drawImage(spritesheet, sprite.sx, sprite.sy, sprite.sw, sprite.sh, x, y, w, h);
    } else {
      ctx.fillStyle = fallback;
      ctx.fillRect(x + 1, y + 1, w - 2, h - 2); // separa los bloques contiguos
    }
  }

  function drawBall(x: number, y: number) {
    drawSprite(BALL_SPRITE, "#c8c8d0", x, y, BALL_SIZE, BALL_SIZE);
  }

  // Franja y = 20–60 con margen lateral: las esquinas del CRT recortan
  function drawHUD(score: number, lives: number, level: number) {
    ctx.fillStyle = "#fff";
    ctx.font = "bold 18px monospace";
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "left";
    ctx.fillText(`SCORE  ${score}`, HUD_MARGIN, 36);
    ctx.textAlign = "center";
    ctx.fillText(`NIVEL ${level}`, W / 2, 36);
    if (muted) {
      ctx.textAlign = "left";
      ctx.font = "14px monospace";
      ctx.fillText("SIN SONIDO", HUD_MARGIN, 56);
    }
    for (let i = 0; i < lives; i++) drawBall(W - HUD_MARGIN - BALL_SIZE - i * (BALL_SIZE + 4), 22);
  }

  function drawGameOver(score: number) {
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#fff";
    ctx.font = "bold 46px monospace";
    ctx.fillText("GAME OVER", W / 2, H / 2 - 18);
    ctx.font = "18px monospace";
    ctx.fillStyle = "rgba(255,255,255,0.65)";
    ctx.fillText(`PUNTAJE: ${score}`, W / 2, H / 2 + 22);
  }

  function draw() {
    if (!game) return;
    const { paddleX, ball, blocks, explosions, score, lives, level, over } = game.state;

    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);

    if (sprites === "loading" && !over) {
      ctx.fillStyle = "#fff";
      ctx.font = "bold 18px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("CARGANDO…", W / 2, H / 2);
      return;
    }

    for (const { x, y, color, alive } of blocks) {
      if (alive) drawSprite(BLOCK_SPRITES[color], BLOCK_FALLBACK_COLORS[color], x, y, BLOCK_W, BLOCK_H);
    }
    if (sprites === "ready") {
      for (const { x, y, color, elapsed } of explosions) {
        const frames = EXPLOSION_SPRITES[color];
        const sprite = frames[Math.min(Math.floor((elapsed / EXPLOSION_DURATION) * frames.length), frames.length - 1)];
        ctx.drawImage(spritesheet, sprite.sx, sprite.sy, sprite.sw, sprite.sh, x, y, BLOCK_W, BLOCK_H);
      }
    }
    drawSprite(PADDLE_SPRITE, "#e0e0e8", paddleX, PADDLE_Y, PADDLE_W, PADDLE_H);
    if (!over) drawBall(ball.x, ball.y);

    drawHUD(score, lives, level);
    if (over) drawGameOver(score);
  }

  // ── Bucle ───────────────────────────────────────────────────────────────────
  function emitStats() {
    if (!game) return;
    const { score, lives, level } = game.state;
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
    if (!game) return;
    const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, 0.05);
    lastTime = ts;

    const wasOver = game.state.over;
    if (sprites !== "loading") {
      game.advance(dt, Number(keys.has("ArrowRight")) - Number(keys.has("ArrowLeft")));
    }
    draw();
    const { over, explosions } = game.state;
    const justEnded = !wasOver && over;
    if (justEnded) {
      unlisten();
      stopSounds();
    }

    // Tras el GAME OVER solo quedan por animar las explosiones
    const finished = over && explosions.length === 0;
    rafId = finished ? null : requestAnimationFrame(frame);

    // Al final: los callbacks pueden llamar al motor
    emitStats();
    if (justEnded) callbacks.onGameOver();
  }

  return {
    start() {
      unlisten();
      stopSounds();
      game = createGame(playSound);
      paused = false;
      listen();
      runLoop();
      emitStats();
    },

    pause() {
      if (paused || !game || game.state.over) return;
      paused = true;
      stopLoop();
      unlisten();
      stopSounds();
    },

    resume() {
      if (!paused) return;
      paused = false;
      listen();
      runLoop();
    },

    end() {
      if (!game || game.state.over) return;
      game.finish();
      paused = false;
      unlisten();
      stopSounds();
      runLoop();
    },

    destroy() {
      spritesheet.onload = null;
      spritesheet.onerror = null;
      stopLoop();
      unlisten();
      stopSounds();
    },
  };
}
