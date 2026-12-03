import { notFound } from "next/navigation";
import { GamePlayer } from "@/app/components/GamePlayer";
import { GAMES, getGame } from "@/app/data/games";

export function generateStaticParams() {
  return GAMES.map((g) => ({ id: g.id }));
}

export default async function GamePlayerPage({ params }: PageProps<"/juegos/[id]/jugar">) {
  const { id } = await params;
  const game = getGame(id);
  if (!game) notFound();

  return <GamePlayer game={game} />;
}
