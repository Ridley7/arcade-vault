"use client";

import Link from "next/link";
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Game } from "@/app/data/games";
import { isForeignKey, SCROLL_KEYS } from "@/app/games/keyboard";
import { GAME_REGISTRY } from "@/app/games/registry";
import type { GamePhase, GameStats } from "@/app/games/types";
import { filterName, insertScore, sanitizeName } from "@/app/lib/leaderboard";
import { useGameSkin } from "@/app/lib/skin-store";
import { createClient } from "@/app/lib/supabase/client";
import { useCoarsePointer } from "@/app/lib/use-coarse-pointer";
import { useAuth } from "./AuthProvider";
import { SkinPicker } from "./SkinPicker";
import { TouchPad } from "./TouchPad";

type SavedScore = { game: string; score: number; name: string; at: number };
// idle → saving → saved | error (error permite reintentar)
type SaveState = "idle" | "saving" | "saved" | "error";

const SCORES_KEY = "av_scores";

function saveScore(entry: Omit<SavedScore, "at">) {
  try {
    const all = JSON.parse(localStorage.getItem(SCORES_KEY) || "[]") as SavedScore[];
    all.push({ ...entry, at: Date.now() });
    localStorage.setItem(SCORES_KEY, JSON.stringify(all));
  } catch {}
}

// Por defecto, si el juego no declara initialStats en el registro
const INITIAL_STATS: GameStats = { score: 0, lives: 3, level: 1 };

// Fuera de jugar y pausa no cambian nada
const pausePhase = (p: GamePhase): GamePhase => (p === "playing" ? "paused" : p);
const togglePhase = (p: GamePhase): GamePhase => (p === "paused" ? "playing" : pausePhase(p));

export function GamePlayer({ game }: { game: Game }) {
  const { user } = useAuth();
  const [skin, setSkin] = useGameSkin(game.id);
  // Móvil o tablet: mando virtual sobre el canvas (SPEC 14)
  const coarse = useCoarsePointer();
  // undefined = juego sin implementar: se simula la partida
  const realGame = GAME_REGISTRY[game.id];
  const simulated = !realGame;
  // referencia estable: sale del registro a nivel de módulo
  const initialStats = realGame?.initialStats ?? INITIAL_STATS;
  // juntos: el nivel sube en el mismo tick en que el score cruza el umbral
  const [stats, setStats] = useState(initialStats);
  const [phase, setPhase] = useState<GamePhase>(simulated ? "playing" : "ready");
  // null = aún no editado: usa el nombre de la sesión (o INVITADO)
  const [nameInput, setNameInput] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  // Bloquea un segundo clic antes de que React pinte el botón deshabilitado
  const savingRef = useRef(false);
  // Menú de skin del reproductor táctil
  const [skinMenu, setSkinMenu] = useState(false);
  const skinMenuRef = useRef<HTMLDivElement>(null);

  const name = nameInput ?? (user ? user.name : "INVITADO");
  // Pantalla previa: textos del mando si es táctil y el juego lo declara; si no, los de teclado
  const touch = coarse ? realGame?.touch : undefined;
  const readyControls = touch?.controls ?? realGame?.controls ?? [];
  const { score, lives, level } = stats;

  useEffect(() => {
    if (!simulated || phase !== "playing") return;
    const t = setInterval(() => {
      setStats((s) => {
        const next = s.score + Math.floor(10 + Math.random() * 90);
        return { ...s, score: next, level: next % 2500 < 100 ? s.level + 1 : s.level };
      });
    }, 220);
    return () => clearInterval(t);
  }, [simulated, phase]);

  // Pantalla previa: Espacio empieza la partida
  useEffect(() => {
    if (phase !== "ready") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (!SCROLL_KEYS.has(e.code) || isForeignKey(e)) return;
      e.preventDefault();
      if (e.code === "Space" && !e.repeat) setPhase("playing");
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase]);

  // Tecla P, solo en juegos reales
  useEffect(() => {
    if (simulated || (phase !== "playing" && phase !== "paused")) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "p" || e.repeat) return;
      // Con el foco en el selector de skin, P también pausa y reanuda
      const onRadio = e.target instanceof HTMLInputElement && e.target.type === "radio";
      if (!onRadio && isForeignKey(e)) return;
      setPhase(togglePhase);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [simulated, phase]);

  // Pausa automática al cambiar de ventana o de pestaña. Nunca reanuda sola.
  useEffect(() => {
    if (simulated || phase !== "playing") return;
    const onBlur = () => setPhase(pausePhase);
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") setPhase(pausePhase);
    };
    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [simulated, phase]);

  // Reproductor táctil en pantalla: oculta la navbar (CSS de .av-touch-player).
  // Clase en <html> y no :has(): <Activity> deja la ruta oculta en el DOM al salir,
  // pero sí ejecuta el cleanup.
  useEffect(() => {
    if (!touch) return;
    const root = document.documentElement;
    root.classList.add("av-touch-player");
    return () => root.classList.remove("av-touch-player");
  }, [touch]);

  // Menú de skin abierto: tocar fuera de él (o de su botón) lo cierra
  useEffect(() => {
    if (!skinMenu) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!skinMenuRef.current?.contains(e.target as Node)) setSkinMenu(false);
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => document.removeEventListener("pointerdown", onPointerDown, true);
  }, [skinMenu]);

  // Salir de la ruta abandona la partida. Next la oculta con <Activity> sin
  // desmontarla, así que el estado sobreviviría: se reinicia al ocultarse.
  useLayoutEffect(() => {
    if (simulated) return;
    return () => {
      setStats(initialStats);
      setPhase("ready");
      setSaveState("idle");
      setSkinMenu(false);
    };
  }, [simulated, initialStats]);

  const restart = () => {
    setStats(initialStats);
    setPhase("playing");
    setSaveState("idle");
  };

  const save = async () => {
    // Juego simulado: sigue en av_scores, como antes
    if (simulated) {
      saveScore({ game: game.id, score, name });
      setSaveState("saved");
      return;
    }
    if (savingRef.current) return;
    savingRef.current = true;
    setSaveState("saving");
    try {
      await insertScore(createClient(), { gameId: game.id, name: sanitizeName(name), score });
      setSaveState("saved");
    } catch (err) {
      console.error(err);
      setSaveState("error");
    } finally {
      savingRef.current = false;
    }
  };

  const pauseButton = (
    <button
      className="btn yellow disabled:pointer-events-none disabled:opacity-35"
      disabled={phase === "ready"}
      onClick={() => setPhase(togglePhase)}
    >
      {phase === "paused" ? "REANUDAR" : "PAUSA"}
    </button>
  );
  const endButton = (
    <button
      className="btn magenta disabled:pointer-events-none disabled:opacity-35"
      disabled={phase === "ready"}
      onClick={() => setPhase("over")}
    >
      FIN
    </button>
  );
  const exitLink = (
    <Link href={`/juegos/${game.id}`} className="btn ghost">
      SALIR
    </Link>
  );

  const crt = (
    <div
      className={phase === "ready" ? "crt cursor-pointer" : "crt"}
      onClick={phase === "ready" ? () => setPhase("playing") : undefined}
    >
      <div className="crt-screen">
        {realGame ? (
          <realGame.Canvas phase={phase} skin={skin} onStats={setStats} onGameOver={() => setPhase("over")} />
        ) : (
          <div className="game-arena">
            <div className="grid-floor" />
            <div className="enemy e1" />
            <div className="enemy e2" />
            <div className="enemy e3" />
            <div className="player-ship" />
          </div>
        )}
        {realGame && phase === "ready" && (
          <div className="crt-content flex-col gap-[clamp(16px,4vw,48px)]">
            <dl className="mono m-0 grid grid-cols-2 items-center gap-x-[clamp(12px,2vw,24px)] gap-y-[clamp(6px,1.4vw,16px)] text-[clamp(10px,1.5vw,16px)] text-ink">
              {readyControls.map(({ keys, action }) => (
                <Fragment key={keys}>
                  <dt className="flex justify-end gap-1.5">
                    {keys.split(" ").map((k) => (
                      <kbd key={k} className="mono min-w-[2.2em] border border-ink px-[0.6em] py-[0.2em] text-center">
                        {k}
                      </kbd>
                    ))}
                  </dt>
                  <dd className="m-0 text-left">{action}</dd>
                </Fragment>
              ))}
            </dl>
            {/* El clic llega al .crt, que empieza la partida */}
            <button className="pixel neon-yellow cursor-pointer text-[clamp(9px,1.6vw,18px)] motion-safe:animate-[blink_1.2s_steps(1)_infinite]">
              {touch ? "TOCA PARA EMPEZAR" : "PULSA ESPACIO PARA EMPEZAR"}
            </button>
          </div>
        )}
        {phase === "paused" && (
          <div className="crt-content z-5 bg-black/60">
            <div>
              <div className="pixel neon-yellow text-[22px]">EN PAUSA</div>
              <div className="mono mt-2.5 text-[11px] tracking-[0.16em] text-ink-dim">
                PULSA REANUDAR PARA CONTINUAR
              </div>
            </div>
          </div>
        )}
      </div>
      <div className="crt-bottom">
        <span className="led">SEÑAL OK</span>
        <span>{game.title} · CRT-83 · 60 HZ</span>
        <span>CARGA · 1MB</span>
      </div>
    </div>
  );

  return (
    <div className={touch ? "av-player is-touch fade-in" : "av-player fade-in"}>
      {touch ? (
        // Táctil (SPEC 14): sin HUD ni navbar; pads fuera del canvas y barra bajo ellos
        <div className="touch-stage">
          {crt}
          <TouchPad controls={touch} active={phase === "playing"} />
          <div className="touch-bar touch-bar-l">
            {pauseButton}
            {endButton}
          </div>
          <div className="touch-bar touch-bar-r" ref={skinMenuRef}>
            {realGame?.skins && (
              <>
                <button
                  className="btn"
                  aria-expanded={skinMenu}
                  aria-controls="touch-skin-menu"
                  onClick={() => {
                    // Elegir skin jugando haría perder la partida: se pausa al abrir
                    if (!skinMenu) setPhase(pausePhase);
                    setSkinMenu(!skinMenu);
                  }}
                >
                  SKIN
                </button>
                {skinMenu && (
                  <div id="touch-skin-menu" className="touch-skin-menu">
                    <SkinPicker
                      gameId={game.id}
                      swatches={realGame.skins}
                      value={skin}
                      onChange={(next) => {
                        setSkin(next);
                        setSkinMenu(false);
                      }}
                    />
                  </div>
                )}
              </>
            )}
            {exitLink}
          </div>
        </div>
      ) : (
        <>
          <div className="player-hud">
            <div className="flex flex-wrap gap-6">
              <div className="hud-stat">
                <div className="l">Jugador</div>
                <div className="v text-ink!">{name}</div>
              </div>
              <div className="hud-stat">
                <div className="l">Puntuación</div>
                <div className="v">{score.toLocaleString("es-ES")}</div>
              </div>
              <div className="hud-stat lives">
                <div className="l">Vidas</div>
                <div className="v">{"♥ ".repeat(lives).trim() || "—"}</div>
              </div>
              <div className="hud-stat level">
                <div className="l">Nivel</div>
                <div className="v">{String(level).padStart(2, "0")}</div>
              </div>
            </div>
            <div className="hud-actions">
              {pauseButton}
              {endButton}
              {exitLink}
            </div>
          </div>

          {/* Fuera del CRT: en ready, un clic dentro empieza la partida */}
          {realGame?.skins && (
            <SkinPicker
              gameId={game.id}
              swatches={realGame.skins}
              value={skin}
              onChange={(next) => {
                setSkin(next);
                // Jugando, el foco sale del selector: flechas y Espacio vuelven al juego.
                // Mover el foco no dispara el blur de window, así que no pausa.
                if (phase === "playing" && document.activeElement instanceof HTMLElement) document.activeElement.blur();
              }}
            />
          )}

          {crt}
        </>
      )}

      {phase === "over" && (
        <div className="modal-bd">
          <div className="modal">
            <h2>FIN DEL JUEGO</h2>
            <div className="final-label">PUNTUACIÓN FINAL</div>
            <div className="final">{score.toLocaleString("es-ES")}</div>
            {saveState !== "saved" ? (
              <>
                <div className="input-row">
                  <input
                    value={name}
                    onChange={(e) => setNameInput(filterName(e.target.value))}
                    placeholder="TUS INICIALES"
                    disabled={saveState === "saving"}
                    className="disabled:opacity-50"
                  />
                  <button
                    className="btn yellow disabled:pointer-events-none disabled:opacity-50"
                    disabled={saveState === "saving"}
                    onClick={save}
                  >
                    {saveState === "saving" ? "GUARDANDO…" : "GUARDAR PUNTUACIÓN"}
                  </button>
                </div>
                {saveState === "error" && (
                  <div role="alert" className="mono neon-magenta mt-3.5 text-[13px] font-bold tracking-[0.14em]">
                    ▸ NO SE PUDO GUARDAR
                  </div>
                )}
              </>
            ) : (
              <div className="toast-saved">▸ PUNTUACIÓN GUARDADA_</div>
            )}
            <div className="actions">
              <button className="btn" onClick={restart}>
                JUGAR DE NUEVO
              </button>
              <Link href="/" className="btn magenta">
                VOLVER AL VAULT
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
