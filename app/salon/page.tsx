import { Suspense } from "react";
import { HallOfFame } from "@/app/components/HallOfFame";
import { loadCatalog } from "@/app/lib/catalog";

export default function SalonPage() {
  return (
    <Suspense fallback={<HallOfFame catalog="loading" />}>
      <CatalogHall />
    </Suspense>
  );
}

// Pestañas = juegos de la tabla `games`
async function CatalogHall() {
  const games = await loadCatalog();
  return <HallOfFame catalog={games ?? "error"} />;
}
