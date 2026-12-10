import { connection } from "next/server";
import { getSupabaseEnv } from "@/app/lib/supabase/env";

type SupabaseHealth = { ok: boolean };

const TIMEOUT_MS = 5000;

function respond(ok: boolean) {
  const body: SupabaseHealth = { ok };
  return Response.json(body, {
    status: ok ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}

// No se registra el message de los errores de fetch: con una cabecera inválida
// incluiría el valor de la key.
function describeFetchError(error: unknown): string {
  if (!(error instanceof Error)) return "Error desconocido";
  const { cause } = error;
  const code =
    cause instanceof Error && "code" in cause ? ` (${String(cause.code)})` : "";
  return `${error.name}${code}`;
}

export async function GET() {
  // Fuera del try/catch: evita que Next prerenderice la respuesta en build.
  await connection();

  let env: ReturnType<typeof getSupabaseEnv>;
  try {
    env = getSupabaseEnv();
  } catch (error) {
    console.error(
      "[health/supabase]",
      error instanceof Error ? error.message : "Error desconocido",
    );
    return respond(false);
  }

  try {
    const res = await fetch(`${env.url}/auth/v1/health`, {
      headers: { apikey: env.publishableKey },
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (!res.ok) {
      console.error(`[health/supabase] Supabase respondió ${res.status}`);
    }
    return respond(res.ok);
  } catch (error) {
    console.error(
      "[health/supabase] Falló la petición:",
      describeFetchError(error),
    );
    return respond(false);
  }
}
