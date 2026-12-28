"use client";

import { useSyncExternalStore } from "react";

// Puntero principal táctil (móvil, tablet). Decide si se muestra el mando (SPEC 14).
const QUERY = "(pointer: coarse)";

function subscribe(onChange: () => void) {
  const mql = window.matchMedia(QUERY);
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
}

const getSnapshot = () => window.matchMedia(QUERY).matches;

// El HTML del servidor es siempre el de escritorio: sin desajuste de hidratación
const getServerSnapshot = () => false;

export function useCoarsePointer(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
