import { createFileRoute } from "@tanstack/react-router";
import { GameCanvas } from "@/game/World";
import { Hud } from "@/game/Hud";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Speedrun · Beat your own time estimate" },
      { name: "description", content: "Speedrun is a first-person block maze escape game that trains time management: estimate, solve, escape." },
      { property: "og:title", content: "Speedrun · Beat your own time estimate" },
      { property: "og:description", content: "Speedrun: estimate your time, collect 12 eyes, crack the word and reach the portal." },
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
