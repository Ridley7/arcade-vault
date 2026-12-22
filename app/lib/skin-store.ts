"use client";

import { useCallback, useSyncExternalStore } from "react";
import { DEFAULT_SKIN, isSkinId, type SkinId } from "@/app/games/skins";

// Skin elegida por juego: localStorage["av_skins"] = { [gameId]: SkinId }
const STORAGE_KEY = "av_skins";

type SkinMap = Record<string, unknown>;

// Elecciones de esta sesión: valen aunque localStorage no deje guardar
let memory: Partial<Record<string, SkinId>> = {};
const listeners = new Set<() => void>();

// null = no hay mapa válido (vacío, JSON inválido, no es objeto o storage bloqueado)
function readStoredMap(): SkinMap | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return null;
    return parsed as SkinMap;
  } catch {
    return null;
  }
}

// Devuelve un string: React compara el snapshot por valor
function getSkin(gameId: string): SkinId {
  const remembered = memory[gameId];
  if (remembered) return remembered;
  const stored = readStoredMap()?.[gameId];
  return isSkinId(stored) ? stored : DEFAULT_SKIN;
}

function setSkin(gameId: string, skin: SkinId) {
  memory = { ...memory, [gameId]: skin };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...readStoredMap(), [gameId]: skin }));
  } catch {}
  listeners.forEach((cb) => cb());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  // Otra pestaña cambió la elección: manda lo guardado sobre la memoria de esta
  const onStorage = (e: StorageEvent) => {
    if (e.key !== STORAGE_KEY) return;
    memory = {};
    cb();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

// En el servidor y en la hidratación siempre vale la skin por defecto
const getServerSnapshot = () => DEFAULT_SKIN;

export function useGameSkin(gameId: string): [SkinId, (skin: SkinId) => void] {
  const skin = useSyncExternalStore(subscribe, () => getSkin(gameId), getServerSnapshot);
  const set = useCallback((next: SkinId) => setSkin(gameId, next), [gameId]);
  return [skin, set];
}
