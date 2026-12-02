import { Leaderboard } from "@/components/wiut/leaderboard";
import { getBoard } from "@/lib/wiut/data";

export default async function WiutPage() {
  const board = await getBoard();
  return (
    <main>
      <Leaderboard board={board} />
    </main>
  );
}
