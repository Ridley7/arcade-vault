"use client";

import { useEffect, useEffectEvent, useLayoutEffect, useRef } from "react";
import type { GameCanvasProps, GamePhase } from "../types";
import { CANVAS_HEIGHT, CANVAS_WIDTH, createAsteroidsEngine, type AsteroidsEngine } from "./engine";

export function AsteroidsCanvas({ phase, skin, onStats, onGameOver }: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<AsteroidsEngine | null>(null);
  const prevPhaseRef = useRef<GamePhase>("ready");

  // El motor vive más que un render: siempre debe llamar a los callbacks actuales
  const handleStats = useEffectEvent(onStats);
  const handleGameOver = useEffectEvent(onGameOver);
  // El motor nace con la skin del momento; los cambios llegan por setSkin
  const currentSkin = useEffectEvent(() => skin);

  // De layout por dos motivos: el motor existe antes del efecto de phase, y al
  // ocultarse la ruta se destruye a la vez que GamePlayer reinicia su estado,
  // sin un último frame que vuelva a enviar los datos de la partida abandonada
  useLayoutEffect(() => {
    if (!canvasRef.current) return;
    const engine = createAsteroidsEngine(
      canvasRef.current,
      {
        onStats: (stats) => handleStats(stats),
        onGameOver: () => handleGameOver(),
      },
      currentSkin(),
    );
    engineRef.current = engine;
    prevPhaseRef.current = "ready"; // un motor nuevo no tiene partida que reanudar
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  // Cambiar de skin nunca recrea el motor
  useEffect(() => {
    engineRef.current?.setSkin(skin);
  }, [skin]);

  useEffect(() => {
    const engine = engineRef.current;
    const prevPhase = prevPhaseRef.current;
    prevPhaseRef.current = phase;
    if (!engine) return;

    if (phase === "playing") {
      if (prevPhase === "paused") engine.resume();
      else engine.start();
      // Quita el foco del botón recién pulsado: si no, Espacio lo activaría
      canvasRef.current?.focus({ preventScroll: true });
    } else if (phase === "paused") {
      engine.pause();
    } else if (phase === "over") {
      engine.end(); // sin efecto si la partida ya terminó sola
    }
  }, [phase]);

  return (
    <canvas
      ref={canvasRef}
      width={CANVAS_WIDTH}
      height={CANVAS_HEIGHT}
      tabIndex={-1}
      aria-label="Pantalla de juego de Asteroids"
      // En ready aún puede contener el último frame de una partida abandonada
      className={`absolute inset-0 block size-full outline-none ${phase === "ready" ? "invisible" : ""}`}
    />
  );
}
