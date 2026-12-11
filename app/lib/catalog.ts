import type { SupabaseClient } from "@supabase/supabase-js";
import { cache } from "react";
import { GAMES, type Game } from "@/app/data/games";
import { createClient } from "./supabase/server";
import type { Database } from "./supabase/database.types";

// Catálogo visible = juegos con fila en la tabla `games`. Los metadatos de la UI
// siguen en app/data/games.ts; un id sin metadatos allí se ignora.

type Client = SupabaseClient<Database>;

export async function getCatalog(db: Client): Promise<Game[]> {
  const { data, error } = await db.from("games").select("id");
  if (error) throw new Error(`getCatalog: ${error.message}`);
  const ids = new Set(data.map((row) => row.id));
  return GAMES.filter((g) => ids.has(g.id));
}

// Solo Server Components, dentro de <Suspense>: una consulta por petición.
// null = Supabase falló (el motivo va a la consola del servidor).
export const loadCatalog = cache(async (): Promise<Game[] | null> => {
  // Fuera del try: cookies() interrumpe el prerender a propósito y Next debe recibirlo
  const db = await createClient();
  try {
    return await getCatalog(db);
  } catch (err) {
    console.error(err);
    return null;
  }
});
