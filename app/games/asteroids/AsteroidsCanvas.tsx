"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import type { GameCanvasProps, GamePhase } from "../types";
import { CANVAS_HEIGHT, CANVAS_WIDTH, createAsteroidsEngine, type AsteroidsEngine } from "./engine";

export function AsteroidsCanvas({ phase, onStats, onGameOver }: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<AsteroidsEngine | null>(null);
  const prevPhaseRef = useRef<GamePhase>("ready");

  // El motor vive más que un render: siempre debe llamar a los callbacks actuales
  const handleStats = useEffectEvent(onStats);
  const handleGameOver = useEffectEvent(onGameOver);

  // Va antes que el efecto de phase, que necesita el motor ya creado
  useEffect(() => {
    if (!canvasRef.current) return;
    const engine = createAsteroidsEngine(canvasRef.current, {
      onStats: (stats) => handleStats(stats),
      onGameOver: () => handleGameOver(),
    });
    engineRef.current = engine;
    prevPhaseRef.current = "ready"; // un motor nuevo no tiene partida que reanudar
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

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
      className="absolute inset-0 block size-full outline-none"
    />
  );
}
