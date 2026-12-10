import { notFound } from "next/navigation";
import { Suspense } from "react";
import { GamePlayer } from "@/app/components/GamePlayer";
import { GAMES, getGame } from "@/app/data/games";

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
  const game = getGame(id);
  if (!game) notFound();

  return <GamePlayer game={game} />;
}
