import { notFound } from "next/navigation";
import { Suspense } from "react";
import { GamePlayer } from "@/app/components/GamePlayer";
import { GameUnavailable } from "@/app/components/GameUnavailable";
import { GAMES } from "@/app/data/games";
import { loadCatalog } from "@/app/lib/catalog";

export function generateStaticParams() {
  return GAMES.map((g) => ({ id: g.id }));
}

type Props = PageProps<"/juegos/[id]/jugar">;

export default function GamePlayerPage({ params }: Props) {
  return (
    <Suspense fallback={null}>
      <Player params={params} />
    </Suspense>
  );
}

async function Player({ params }: Pick<Props, "params">) {
  const { id } = await params;
  const catalog = await loadCatalog();
  if (!catalog) return <GameUnavailable />;
  // Solo los juegos con fila en `games` existen en la app
  const game = catalog.find((g) => g.id === id);
  if (!game) notFound();

  return <GamePlayer game={game} />;
}
