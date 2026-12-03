"use client";

import { createContext, useCallback, useContext, useMemo, useSyncExternalStore } from "react";

export type User = { name: string };

type AuthContextValue = {
  user: User | null;
  login: (u: User | null) => void; // null = jugar como invitado
  signOut: () => void;
};

const STORAGE_KEY = "av_user";

// ---- store externo sobre localStorage ----
const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedUser: User | null = null;

function readUser(): User | null {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    raw = null;
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try {
      cachedUser = raw ? (JSON.parse(raw) as User | null) : null;
    } catch {
      cachedUser = null;
    }
  }
  return cachedUser;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) cb();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

function emit() {
  listeners.forEach((cb) => cb());
}

// En el servidor (y en la hidratación) no hay sesión: evita hydration mismatch.
const getServerSnapshot = () => null;

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const user = useSyncExternalStore(subscribe, readUser, getServerSnapshot);

  const login = useCallback((u: User | null) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(u));
    } catch {}
    emit();
  }, []);

  const signOut = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {}
    emit();
  }, []);

  const value = useMemo(() => ({ user, login, signOut }), [user, login, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth debe usarse dentro de <AuthProvider>");
  return ctx;
}
