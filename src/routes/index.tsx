import { createFileRoute } from "@tanstack/react-router";
import { GameCanvas } from "@/game/World";
import { Hud } from "@/game/Hud";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Block Escape Room · Beat your own time estimate" },
      { name: "description", content: "A first-person block maze escape room that trains time management: estimate, solve, escape." },
      { property: "og:title", content: "Block Escape Room" },
      { property: "og:description", content: "Estimate your time, collect 12 eyes, crack the word and reach the portal." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Game,
});

function Game() {
  return (
    <div id="game-root" className="fixed inset-0 h-dvh w-dvw overflow-hidden bg-background">
      <GameCanvas />
      <Hud />
    </div>
  );
}
