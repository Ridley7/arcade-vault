// Port de references/started-games/04-arkanoid/game.js
import { isForeignKey, SCROLL_KEYS } from "../keyboard";
import type { SkinId } from "../skins";
import type { GameCanvasProps, GameStats } from "../types";
import { type BlockColor, patternFor, speedFor } from "./levels";
import { ARKANOID_SKINS, type ArkanoidSkin, FALLBACK_FAMILY, type FontSpec, type Paint, PIXEL_FAMILY } from "./skins";
import {
  BALL_SPRITE,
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
  setSkin(skin: SkinId): void; // solo cambia el dibujo; con el bucle parado redibuja al momento
}

type Block = { x: number; y: number; color: BlockColor; alive: boolean };
type Ball = { x: number; y: number; vx: number; vy: number; stuck: boolean }; // stuck = pegada a la pala
type Explosion = { x: number; y: number; color: BlockColor; elapsed: number }; // ms
type SoundName = "bounce" | "break";
type Box = { x: number; y: number }; // esquina superior izquierda de un elemento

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

// pixelFamily: familia real de --pixel, resuelta por el motor
const fontOf = (f: FontSpec, pixelFamily: string) =>
  `${f.bold ? "bold " : ""}${f.px}px ${f.family === PIXEL_FAMILY ? pixelFamily : f.family}`;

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
  initialSkin: SkinId,
): ArkanoidEngine {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D no disponible");
  const ctx: CanvasRenderingContext2D = context;

  // Skin activa de esta instancia. Solo la leen las funciones de dibujo.
  let skin: ArkanoidSkin = ARKANOID_SKINS[initialSkin];
  // Familia real de next/font: el canvas no entiende var(--pixel)
  const pixelFamily = getComputedStyle(canvas).getPropertyValue("--pixel").trim() || FALLBACK_FAMILY;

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
  // Todo color, grosor y fuente sale de la skin activa

  function setGlow(color: string, blur: number) {
    ctx.shadowColor = color;
    ctx.shadowBlur = blur;
  }

  function clearGlow() {
    ctx.shadowBlur = 0;
  }

  function setText(paint: Paint, font: FontSpec) {
    setGlow(paint.color, paint.glow);
    ctx.fillStyle = paint.color;
    ctx.font = fontOf(font, pixelFamily);
  }

  function drawFrame(sprite: SpriteFrame, x: number, y: number, w: number, h: number) {
    ctx.drawImage(spritesheet, sprite.sx, sprite.sy, sprite.sw, sprite.sh, x, y, w, h);
  }

  // Estilo sprite: el recorte de la hoja o, sin ella, rectángulos del color de
  // reserva en un solo trazado. El margen de 1 px separa los bloques contiguos.
  function drawSprites(sprite: SpriteFrame, fallback: string, boxes: readonly Box[], w: number, h: number) {
    if (sprites === "ready") {
      for (const { x, y } of boxes) drawFrame(sprite, x, y, w, h);
      return;
    }
    ctx.beginPath();
    for (const { x, y } of boxes) ctx.rect(x + 1, y + 1, w - 2, h - 2);
    setGlow(fallback, 0);
    ctx.fillStyle = fallback;
    ctx.fill();
  }

  // Un grupo de bloques del mismo color, en un trazado
  function drawBlockGroup(color: BlockColor, group: readonly Block[]) {
    const { blocks: b } = skin;
    const paint = b.colors[color];
    if (b.style === "sprite") {
      drawSprites(BLOCK_SPRITES[color], paint, group, BLOCK_W, BLOCK_H);
    } else if (b.style === "flat") {
      ctx.beginPath();
      for (const { x, y } of group) ctx.rect(x + 1, y + 1, BLOCK_W - 2, BLOCK_H - 2);
      setGlow(paint, b.glow);
      ctx.fillStyle = paint;
      ctx.fill();
      if (b.highlight) {
        ctx.beginPath();
        for (const { x, y } of group) ctx.rect(x + 1, y + 1, BLOCK_W - 2, b.highlightH);
        setGlow(b.highlight, 0);
        ctx.fillStyle = b.highlight;
        ctx.fill();
      }
    } else {
      // Metido 3 px: los marcos contiguos no se funden
      ctx.beginPath();
      for (const { x, y } of group) ctx.rect(x + 3, y + 3, BLOCK_W - 6, BLOCK_H - 6);
      setGlow(paint, b.glow);
      ctx.strokeStyle = paint;
      ctx.lineWidth = b.lineWidth;
      ctx.stroke();
      clearGlow();
      ctx.globalAlpha = b.innerAlpha;
      ctx.fillStyle = paint;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    clearGlow();
  }

  function drawBlocks(blocks: readonly Block[]) {
    const groups = new Map<BlockColor, Block[]>();
    for (const block of blocks) {
      if (!block.alive) continue;
      const group = groups.get(block.color);
      if (group) group.push(block);
      else groups.set(block.color, [block]);
    }
    for (const [color, group] of groups) drawBlockGroup(color, group);
  }

  // Nunca brillan
  function drawExplosions(explosions: readonly Explosion[]) {
    const { explosion: e } = skin;
    clearGlow();
    if (e.style === "sprite") {
      if (sprites !== "ready") return;
      for (const { x, y, color, elapsed } of explosions) {
        const frames = EXPLOSION_SPRITES[color];
        drawFrame(frames[Math.min(Math.floor((elapsed / EXPLOSION_DURATION) * frames.length), frames.length - 1)], x, y, BLOCK_W, BLOCK_H);
      }
      return;
    }
    ctx.lineWidth = e.lineWidth;
    for (const { x, y, color, elapsed } of explosions) {
      const t = elapsed / EXPLOSION_DURATION;
      const paint = skin.blocks.colors[color];
      if (e.style === "flash") {
        if (t < 0.5 && e.flash) {
          ctx.fillStyle = e.flash;
          ctx.fillRect(x + 1, y + 1, BLOCK_W - 2, BLOCK_H - 2);
        } else {
          ctx.strokeStyle = paint;
          ctx.strokeRect(x + 2, y + 2, BLOCK_W - 4, BLOCK_H - 4);
        }
      } else {
        const g = e.grow * t;
        ctx.globalAlpha = 1 - t;
        ctx.strokeStyle = paint;
        ctx.strokeRect(x + 3 - g, y + 3 - g, BLOCK_W - 6 + 2 * g, BLOCK_H - 6 + 2 * g);
        ctx.globalAlpha = 1;
      }
    }
  }

  function drawPaddle(x: number) {
    const { paddle: p } = skin;
    if (p.style === "sprite") {
      drawSprites(PADDLE_SPRITE, p.color, [{ x, y: PADDLE_Y }], PADDLE_W, PADDLE_H);
    } else if (p.style === "flat") {
      setGlow(p.color, p.glow);
      ctx.fillStyle = p.color;
      ctx.fillRect(x, PADDLE_Y, PADDLE_W, PADDLE_H);
      if (p.caps) {
        setGlow(p.caps, 0);
        ctx.fillStyle = p.caps;
        ctx.fillRect(x, PADDLE_Y, p.capW, PADDLE_H);
        ctx.fillRect(x + PADDLE_W - p.capW, PADDLE_Y, p.capW, PADDLE_H);
      }
    } else {
      const inset = p.lineWidth / 2;
      ctx.beginPath();
      ctx.roundRect(x + inset, PADDLE_Y + inset, PADDLE_W - 2 * inset, PADDLE_H - 2 * inset, p.radius);
      setGlow(p.color, p.glow);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.lineWidth;
      ctx.stroke();
    }
    clearGlow();
  }

  // Bola e iconos de vida, en un trazado
  function drawBalls(balls: readonly Box[]) {
    if (balls.length === 0) return;
    const { ball: b } = skin;
    if (b.style === "sprite") {
      drawSprites(BALL_SPRITE, b.color, balls, BALL_SIZE, BALL_SIZE);
    } else {
      ctx.beginPath();
      for (const { x, y } of balls) {
        if (b.style === "pixel") {
          // Círculo de píxeles de 16: tres rectángulos que se solapan
          ctx.rect(x + 4, y, 8, 16);
          ctx.rect(x, y + 4, 16, 8);
          ctx.rect(x + 2, y + 2, 12, 12);
        } else {
          const cx = x + BALL_SIZE / 2;
          const cy = y + BALL_SIZE / 2;
          ctx.moveTo(cx + b.radius, cy); // sin línea desde el círculo anterior
          ctx.arc(cx, cy, b.radius, 0, Math.PI * 2);
        }
      }
      setGlow(b.color, b.glow);
      ctx.fillStyle = b.color;
      ctx.fill();
    }
    clearGlow();
  }

  // Franja y = 20–60 con margen lateral: las esquinas del CRT recortan
  function drawHUD(score: number, lives: number, level: number) {
    setText(skin.text, skin.font.hud);
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "left";
    ctx.fillText(`SCORE  ${score}`, HUD_MARGIN, 36);
    ctx.textAlign = "center";
    ctx.fillText(`NIVEL ${level}`, W / 2, 36);
    if (muted) {
      ctx.textAlign = "left";
      ctx.font = fontOf(skin.font.hint, pixelFamily);
      ctx.fillText("SIN SONIDO", HUD_MARGIN, 56);
    }
    clearGlow();
    drawBalls(Array.from({ length: lives }, (_, i) => ({ x: W - HUD_MARGIN - BALL_SIZE - i * (BALL_SIZE + 4), y: 22 })));
  }

  function drawGameOver(score: number) {
    clearGlow();
    ctx.fillStyle = skin.veil;
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    setText(skin.title, skin.font.title);
    ctx.fillText("GAME OVER", W / 2, H / 2 - 18);
    setText(skin.textDim, skin.font.sub);
    ctx.fillText(`PUNTAJE: ${score}`, W / 2, H / 2 + 22);
    clearGlow();
  }

  function draw() {
    if (!game) return;
    const { paddleX, ball, blocks, explosions, score, lives, level, over } = game.state;

    clearGlow();
    ctx.fillStyle = skin.background;
    ctx.fillRect(0, 0, W, H);

    if (sprites === "loading" && !over) {
      setText(skin.text, skin.font.loading);
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("CARGANDO…", W / 2, H / 2);
      clearGlow();
      return;
    }

    drawBlocks(blocks);
    drawExplosions(explosions);
    drawPaddle(paddleX);
    if (!over) drawBalls([ball]);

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

    setSkin(id) {
      skin = ARKANOID_SKINS[id];
      // Pausa, antes de empezar o tras terminar: no hay frame siguiente que la aplique
      if (rafId === null) draw();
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
