import { useState } from "react";
import { useBotTurns } from "./game/useBotTurns";
import { GameCanvas } from "./scene/GameCanvas";
import { DeckPreview } from "./ui/DeckPreview";
import { Hud } from "./ui/Hud";
import { RulesDialog } from "./ui/RulesDialog";

function Game() {
  const [rulesOpen, setRulesOpen] = useState(false);
  // The computer waits while you read the rules.
  useBotTurns({ paused: rulesOpen });

  return (
    <main className="relative h-dvh w-full overflow-hidden bg-table">
      <GameCanvas />
      <Hud onOpenRules={() => setRulesOpen(true)} />
      <RulesDialog open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </main>
  );
}

export function App() {
  if (new URLSearchParams(window.location.search).has("deck")) {
    return <DeckPreview />;
  }
  return <Game />;
}
