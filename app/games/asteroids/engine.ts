// Port de references/started-games/02-asteroids/game.js
import { isForeignKey, SCROLL_KEYS } from "../keyboard";
import type { GameCanvasProps, GameStats } from "../types";
import type { SkinId } from "../skins";
import {
  ASTEROIDS_SKINS,
  FALLBACK_FAMILY,
  PIXEL_FAMILY,
  type AsteroidSize,
  type AsteroidsSkin,
  type FontSpec,
  type Paint,
  type ShapePaint,
} from "./skins";

export interface AsteroidsEngine {
  start(): void; // arranca el bucle de una partida nueva
  pause(): void; // detiene el bucle y suelta todas las teclas
  resume(): void; // reanuda sin contar el tiempo en pausa
  end(): void; // fuerza el fin de partida (botón FIN)
  setSkin(skin: SkinId): void; // cambia la skin; si el bucle está parado, redibuja ya
  destroy(): void; // cancela requestAnimationFrame y quita los listeners
}

type Ctx = CanvasRenderingContext2D;
type Keys = ReadonlySet<string>;
type Point = { x: number; y: number };

// ── Constantes ────────────────────────────────────────────────────────────────
export const CANVAS_WIDTH = 800;
export const CANVAS_HEIGHT = 600;
const W = CANVAS_WIDTH;
const H = CANVAS_HEIGHT;

const POWERUP_DROP_CHANCE = 0.15;
const POWERUP_DURATION = 5;
const POWERUP_TTL = 12;
const TRIPLE_SPREAD = 0.18;

// ── Utils ─────────────────────────────────────────────────────────────────────
const wrap = (v: number, max: number) => ((v % max) + max) % max;
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const rand = (min: number, max: number) => min + Math.random() * (max - min);
const randInt = (min: number, max: number) => Math.floor(rand(min, max + 1));

// ── Pintura desde la skin ─────────────────────────────────────────────────────
// Cada grupo de dibujo fija su brillo y lo deja a 0 al terminar
function setGlow(ctx: Ctx, paint: Paint, glow = paint.glow) {
  ctx.shadowColor = paint.color;
  ctx.shadowBlur = glow;
}

function clearGlow(ctx: Ctx) {
  ctx.shadowBlur = 0;
}

// Rellena o traza el trazado actual según la forma de la skin
function paintShape(ctx: Ctx, paint: ShapePaint) {
  if (paint.fill) {
    ctx.fillStyle = paint.color;
    ctx.fill();
  } else {
    ctx.strokeStyle = paint.color;
    ctx.lineWidth = paint.lineWidth;
    ctx.stroke();
  }
}

// pixelFamily: familia real de --pixel, resuelta por el motor
const fontOf = (f: FontSpec, pixelFamily: string) =>
  `${f.bold ? "bold " : ""}${f.px}px ${f.family === PIXEL_FAMILY ? pixelFamily : f.family}`;

// ── Bala ──────────────────────────────────────────────────────────────────────
class Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ttl = 1.1;
  radius = 2;
  dead = false;

  constructor(x: number, y: number, angle: number) {
    this.x = x;
    this.y = y;
    const SPEED = 520;
    this.vx = Math.cos(angle) * SPEED;
    this.vy = Math.sin(angle) * SPEED;
  }

  update(dt: number) {
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  // Añade su subtrazado: todas las balas se rellenan juntas
  draw(ctx: Ctx, skin: AsteroidsSkin) {
    const r = this.radius;
    if (skin.bullet.shape === "square") {
      ctx.rect(this.x - r, this.y - r, r * 2, r * 2);
    } else {
      ctx.moveTo(this.x + r, this.y);
      ctx.arc(this.x, this.y, r, 0, Math.PI * 2);
    }
  }
}

// ── Asteroide ─────────────────────────────────────────────────────────────────

const RADII: Record<AsteroidSize, number> = { 1: 16, 2: 30, 3: 50 };
const SPEEDS: Record<AsteroidSize, number> = { 1: 85, 2: 55, 3: 32 };
const POINTS: Record<AsteroidSize, number> = { 1: 100, 2: 50, 3: 20 };

class Asteroid {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: AsteroidSize;
  radius: number;
  rot: number;
  rotSpeed: number;
  verts: [number, number][] = [];
  dead = false;

  constructor(x: number, y: number, size: AsteroidSize) {
    this.x = x;
    this.y = y;
    this.size = size;
    this.radius = RADII[size];

    const angle = rand(0, Math.PI * 2);
    const speed = SPEEDS[size] + rand(-15, 15);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.rotSpeed = rand(-1.2, 1.2);
    this.rot = rand(0, Math.PI * 2);

    // Polígono irregular
    const n = randInt(8, 13);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = this.radius * rand(0.6, 1.0);
      this.verts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
  }

  update(dt: number) {
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
    this.rot += this.rotSpeed * dt;
  }

  split(): Asteroid[] {
    if (this.size === 1) return [];
    const size = this.size === 3 ? 2 : 1;
    return [new Asteroid(this.x, this.y, size), new Asteroid(this.x, this.y, size)];
  }

  // Añade su subtrazado: los asteroides del mismo color se pintan juntos.
  // No lee la skin: la forma es la misma en todas.
  draw(ctx: Ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rot);
    this.verts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
    ctx.restore();
  }
}

// ── Power-up ──────────────────────────────────────────────────────────────────
class PowerUp {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius = 12;
  ttl = POWERUP_TTL;
  dead = false;

  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
    const angle = rand(0, Math.PI * 2);
    const speed = rand(20, 40);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
  }

  update(dt: number) {
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  // font: skin.font.powerUp ya resuelta por el motor
  draw(ctx: Ctx, skin: AsteroidsSkin, font: string) {
    if (this.ttl < 2 && Math.floor(this.ttl * 8) % 2 === 0) return;
    const pulse = 0.85 + Math.sin(performance.now() / 150) * 0.15;
    setGlow(ctx, skin.accent);
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(Math.PI / 4);
    ctx.strokeStyle = skin.accent.color;
    ctx.lineWidth = skin.powerUp.lineWidth;
    const r = this.radius * pulse;
    ctx.strokeRect(-r, -r, r * 2, r * 2);
    ctx.restore();
    ctx.fillStyle = skin.accent.color;
    ctx.font = font;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle"; // el HUD lo hereda, como en el original
    ctx.fillText("3x", this.x, this.y);
    clearGlow(ctx);
  }
}

// ── Nave ──────────────────────────────────────────────────────────────────────
class Ship {
  x = W / 2;
  y = H / 2;
  angle = -Math.PI / 2;
  vx = 0;
  vy = 0;
  radius = 12;
  thrusting = false;
  invincible = 3;
  shootCooldown = 0;
  tripleShot = 0;
  dead = false;

  // Reaparición: conserva tripleShot
  reset() {
    this.x = W / 2;
    this.y = H / 2;
    this.angle = -Math.PI / 2;
    this.vx = 0;
    this.vy = 0;
    this.thrusting = false;
    this.invincible = 3;
    this.shootCooldown = 0;
    this.dead = false;
  }

  update(dt: number, keys: Keys) {
    if (this.dead) return;
    if (this.invincible > 0) this.invincible -= dt;
    if (this.shootCooldown > 0) this.shootCooldown -= dt;
    if (this.tripleShot > 0) this.tripleShot -= dt;

    const ROT = 3.5; // rad/s
    const THRUST = 260; // px/s²
    const DRAG = 0.987; // por frame a 60 Hz

    if (keys.has("ArrowLeft")) this.angle -= ROT * dt;
    if (keys.has("ArrowRight")) this.angle += ROT * dt;

    this.thrusting = keys.has("ArrowUp");
    if (this.thrusting) {
      this.vx += Math.cos(this.angle) * THRUST * dt;
      this.vy += Math.sin(this.angle) * THRUST * dt;
    }

    // Según el tiempo y no por frame: frena igual a cualquier tasa de refresco
    const drag = DRAG ** (dt * 60);
    this.vx *= drag;
    this.vy *= drag;
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
  }

  tryShoot(): Bullet[] {
    if (this.shootCooldown > 0 || this.dead) return [];
    this.shootCooldown = 0.2;
    const NOSE = 21;
    const ox = this.x + Math.cos(this.angle) * NOSE;
    const oy = this.y + Math.sin(this.angle) * NOSE;
    if (this.tripleShot > 0) {
      return [
        new Bullet(ox, oy, this.angle - TRIPLE_SPREAD),
        new Bullet(ox, oy, this.angle),
        new Bullet(ox, oy, this.angle + TRIPLE_SPREAD),
      ];
    }
    return [new Bullet(ox, oy, this.angle)];
  }

  draw(ctx: Ctx, skin: AsteroidsSkin) {
    if (this.dead) return;
    // Parpadeo durante invencibilidad de reaparición
    if (this.invincible > 0 && Math.floor(this.invincible * 8) % 2 === 0) return;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    ctx.lineJoin = "round";

    // Silueta clásica: triángulo con muesca trasera
    ctx.beginPath();
    ctx.moveTo(20, 0); // nariz
    ctx.lineTo(-12, -9); // ala izquierda
    ctx.lineTo(-7, 0); // muesca trasera
    ctx.lineTo(-12, 9); // ala derecha
    ctx.closePath();
    setGlow(ctx, skin.ship);
    paintShape(ctx, skin.ship);

    // Llama del propulsor
    if (this.thrusting && Math.random() > 0.35) {
      ctx.beginPath();
      ctx.moveTo(-8, -4);
      ctx.lineTo(-8 - rand(6, 14), 0);
      ctx.lineTo(-8, 4);
      setGlow(ctx, skin.flame);
      paintShape(ctx, skin.flame);
    }

    clearGlow(ctx);
    ctx.restore();
  }
}

// ── Partículas (explosión) ────────────────────────────────────────────────────
class Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  ttl: number;
  dead = false;

  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
    const angle = rand(0, Math.PI * 2);
    const speed = rand(30, 130);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.life = rand(0.4, 1.1);
    this.ttl = this.life;
  }

  update(dt: number) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  // Sin brillo: drawParticles lo deja a 0 antes
  draw(ctx: Ctx, skin: AsteroidsSkin) {
    const { shape, size, color } = skin.particle;
    const alpha = this.ttl / this.life;
    if (shape === "square") {
      ctx.fillStyle = color(alpha);
      ctx.fillRect(this.x, this.y, size, size);
      return;
    }
    ctx.strokeStyle = color(alpha);
    ctx.lineWidth = size;
    ctx.beginPath();
    ctx.moveTo(this.x, this.y);
    ctx.lineTo(this.x - this.vx * 0.05, this.y - this.vy * 0.05);
    ctx.stroke();
  }
}

// ── Motor ─────────────────────────────────────────────────────────────────────
export function createAsteroidsEngine(
  canvas: HTMLCanvasElement,
  callbacks: Pick<GameCanvasProps, "onStats" | "onGameOver">,
  initialSkin: SkinId,
): AsteroidsEngine {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D no disponible");
  const ctx: Ctx = context;
  // Skin activa de esta instancia. Solo la leen las funciones de dibujo.
  let skin: AsteroidsSkin = ASTEROIDS_SKINS[initialSkin];
  // Familia real de next/font: el canvas no entiende var(--pixel)
  const pixelFamily = getComputedStyle(canvas).getPropertyValue("--pixel").trim() || FALLBACK_FAMILY;

  let ship = new Ship();
  let bullets: Bullet[] = [];
  let asteroids: Asteroid[] = [];
  let particles: Particle[] = [];
  let powerUps: PowerUp[] = [];
  let score = 0;
  let lives = 3;
  let level = 1;
  let state: "idle" | "playing" | "dead" | "gameover" = "idle";
  let deadTimer = 0;
  let powerUpSpawned = false;
  let killsSinceSpawn = 0;

  let paused = false;
  let rafId: number | null = null;
  let lastTime: number | null = null;
  let lastStats: GameStats | null = null;

  // ── Input ───────────────────────────────────────────────────────────────────
  const keys = new Set<string>();
  let shotQueued = false;

  function onKeyDown(e: KeyboardEvent) {
    if (!SCROLL_KEYS.has(e.code) || isForeignKey(e)) return;
    e.preventDefault();
    // e.repeat: un Espacio ya pulsado al empezar o reanudar no dispara
    if (e.code === "Space" && !e.repeat && !keys.has("Space")) shotQueued = true;
    keys.add(e.code);
  }

  function onKeyUp(e: KeyboardEvent) {
    keys.delete(e.code);
  }

  // Solo se escucha mientras se juega. En fase de captura, la pulsación que
  // provoca start() o resume() ya ha pasado por window y no llega al juego.
  function listen() {
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp, true);
  }

  function unlisten() {
    window.removeEventListener("keydown", onKeyDown, true);
    window.removeEventListener("keyup", onKeyUp, true);
    keys.clear();
    shotQueued = false;
  }

  // ── Reglas ──────────────────────────────────────────────────────────────────
  function spawnAsteroids(count: number) {
    const SAFE_DIST = 130;
    for (let i = 0; i < count; i++) {
      let x: number, y: number;
      do {
        x = rand(0, W);
        y = rand(0, H);
      } while (Math.hypot(x - W / 2, y - H / 2) < SAFE_DIST);
      asteroids.push(new Asteroid(x, y, 3));
    }
  }

  function initGame() {
    ship = new Ship();
    bullets = [];
    asteroids = [];
    particles = [];
    powerUps = [];
    powerUpSpawned = false;
    killsSinceSpawn = 0;
    score = 0;
    lives = 3;
    level = 1;
    state = "playing";
    spawnAsteroids(4);
  }

  function nextLevel() {
    level++;
    bullets = [];
    particles = [];
    powerUps = [];
    powerUpSpawned = false;
    killsSinceSpawn = 0;
    ship.reset();
    spawnAsteroids(3 + level);
  }

  function explode(x: number, y: number, count: number) {
    for (let i = 0; i < count; i++) particles.push(new Particle(x, y));
  }

  function killShip() {
    explode(ship.x, ship.y, 14);
    ship.dead = true;
    lives--;
    if (lives <= 0) {
      state = "gameover";
    } else {
      state = "dead";
      deadTimer = 2;
    }
  }

  function updateParticles(dt: number) {
    particles.forEach((p) => p.update(dt));
    particles = particles.filter((p) => !p.dead);
  }

  function updateBullets(dt: number) {
    bullets.forEach((b) => b.update(dt));
    bullets = bullets.filter((b) => !b.dead);
  }

  // Bala vs asteroide. No depende de la nave: también corre mientras está destruida.
  function resolveBulletHits() {
    const newAsteroids: Asteroid[] = [];
    for (const b of bullets) {
      for (const a of asteroids) {
        if (!a.dead && !b.dead && dist(b, a) < a.radius) {
          b.dead = true;
          a.dead = true;
          score += POINTS[a.size];
          explode(a.x, a.y, a.size * 5);
          newAsteroids.push(...a.split());
          if (!powerUpSpawned) {
            killsSinceSpawn++;
            const guaranteed = killsSinceSpawn >= 5;
            if (guaranteed || Math.random() < POWERUP_DROP_CHANCE) {
              powerUps.push(new PowerUp(a.x, a.y));
              powerUpSpawned = true;
            }
          }
        }
      }
    }
    asteroids = asteroids.filter((a) => !a.dead).concat(newAsteroids);
    bullets = bullets.filter((b) => !b.dead);
  }

  function update(dt: number) {
    if (state === "gameover") {
      updateParticles(dt);
      return;
    }

    if (state === "dead") {
      deadTimer -= dt;
      // Las balas en vuelo son independientes de la nave: siguen moviéndose y golpeando.
      // El paso de nivel espera a que reaparezca (rama "playing").
      updateBullets(dt);
      asteroids.forEach((a) => a.update(dt));
      updateParticles(dt);
      resolveBulletHits();
      if (deadTimer <= 0) {
        state = "playing";
        ship.reset();
      }
      return;
    }

    if (shotQueued) {
      shotQueued = false;
      bullets.push(...ship.tryShoot());
    }

    ship.update(dt, keys);
    updateBullets(dt);
    asteroids.forEach((a) => a.update(dt));
    updateParticles(dt);
    powerUps.forEach((p) => p.update(dt));

    powerUps = powerUps.filter((p) => !p.dead);

    for (const p of powerUps) {
      if (dist(ship, p) < ship.radius + p.radius) {
        p.dead = true;
        ship.tripleShot = POWERUP_DURATION;
      }
    }

    resolveBulletHits();

    // Nave vs asteroide
    if (ship.invincible <= 0) {
      for (const a of asteroids) {
        if (dist(ship, a) < ship.radius + a.radius * 0.82) {
          killShip();
          break;
        }
      }
    }

    // Nivel completado
    if (asteroids.length === 0) nextLevel();
  }

  // ── Dibujo ──────────────────────────────────────────────────────────────────
  function drawLifeIcon(x: number, y: number) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-Math.PI / 2);
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(-6, -5);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-6, 5);
    ctx.closePath();
    paintShape(ctx, skin.life);
    ctx.restore();
  }

  function drawHUD() {
    setGlow(ctx, skin.text);
    ctx.fillStyle = skin.text.color;
    ctx.font = fontOf(skin.font.hud, pixelFamily);

    ctx.textAlign = "left";
    ctx.fillText(`SCORE  ${score}`, 14, 26);

    ctx.textAlign = "center";
    ctx.fillText(`NIVEL ${level}`, W / 2, 26);

    setGlow(ctx, skin.life);
    for (let i = 0; i < lives; i++) drawLifeIcon(W - 16 - i * 22, 18);

    if (ship.tripleShot > 0) {
      setGlow(ctx, skin.accent, skin.accent.hudGlow);
      ctx.textAlign = "left";
      ctx.fillStyle = skin.accent.color;
      ctx.fillText(`3x  ${ship.tripleShot.toFixed(1)}s`, 14, 46);
    }
    clearGlow(ctx);
  }

  function drawOverlay(title: string, sub: string) {
    ctx.textAlign = "center";
    setGlow(ctx, skin.title);
    ctx.fillStyle = skin.title.color;
    ctx.font = fontOf(skin.font.title, pixelFamily);
    ctx.fillText(title, W / 2, H / 2 - 18);
    setGlow(ctx, skin.textDim);
    ctx.font = fontOf(skin.font.sub, pixelFamily);
    ctx.fillStyle = skin.textDim.color;
    ctx.fillText(sub, W / 2, H / 2 + 22);
    clearGlow(ctx);
  }

  function drawParticles() {
    clearGlow(ctx); // las partículas nunca brillan
    particles.forEach((p) => p.draw(ctx, skin));
  }

  // Un trazado por pintura: un beginPath, un subtrazado por asteroide y un fill o stroke
  function drawAsteroids() {
    const groups = new Map<string, { paint: ShapePaint; list: Asteroid[] }>();
    for (const a of asteroids) {
      const paint = skin.asteroid[a.size];
      const key = `${paint.color}|${paint.fill}|${paint.lineWidth}|${paint.glow}`;
      const group = groups.get(key);
      if (group) group.list.push(a);
      else groups.set(key, { paint, list: [a] });
    }
    ctx.save();
    ctx.lineJoin = "round";
    for (const { paint, list } of groups.values()) {
      ctx.beginPath();
      list.forEach((a) => a.draw(ctx));
      setGlow(ctx, paint);
      paintShape(ctx, paint);
    }
    clearGlow(ctx);
    ctx.restore();
  }

  function drawBullets() {
    if (bullets.length === 0) return;
    ctx.beginPath();
    bullets.forEach((b) => b.draw(ctx, skin));
    setGlow(ctx, skin.bullet);
    ctx.fillStyle = skin.bullet.color;
    ctx.fill();
    clearGlow(ctx);
  }

  function draw() {
    clearGlow(ctx);
    ctx.fillStyle = skin.background;
    ctx.fillRect(0, 0, W, H);

    drawParticles();
    drawAsteroids();
    const powerUpFont = fontOf(skin.font.powerUp, pixelFamily);
    powerUps.forEach((p) => p.draw(ctx, skin, powerUpFont));
    drawBullets();
    ship.draw(ctx, skin);

    drawHUD();

    if (state === "gameover") {
      // Velo: el texto final no cae sobre trazos claros
      if (skin.veil) {
        ctx.fillStyle = skin.veil;
        ctx.fillRect(0, 0, W, H);
      }
      drawOverlay("GAME OVER", `PUNTAJE: ${score}`);
    }
  }

  // ── Bucle ───────────────────────────────────────────────────────────────────
  function emitStats() {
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
    const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, 0.05);
    lastTime = ts;

    const wasOver = state === "gameover";
    update(dt);
    draw();
    const justEnded = !wasOver && state === "gameover";
    if (justEnded) unlisten();

    // Tras el GAME OVER solo quedan por animar las partículas
    const finished = state === "gameover" && particles.length === 0;
    rafId = finished ? null : requestAnimationFrame(frame);

    // Al final: los callbacks pueden llamar al motor
    emitStats();
    if (justEnded) callbacks.onGameOver();
  }

  return {
    start() {
      unlisten();
      initGame();
      paused = false;
      listen();
      runLoop();
      emitStats();
    },

    pause() {
      if (paused || state === "idle" || state === "gameover") return;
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
      if (state === "idle" || state === "gameover") return;
      state = "gameover";
      paused = false;
      unlisten();
      runLoop();
    },

    // No toca la partida, las teclas ni el bucle
    setSkin(next) {
      skin = ASTEROIDS_SKINS[next];
      if (rafId === null) draw(); // pausa, antes de empezar o tras terminar
    },

    destroy() {
      stopLoop();
      unlisten();
    },
  };
}
