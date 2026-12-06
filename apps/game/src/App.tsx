import { useState } from "react";
import { useGame } from "./game/store";
import { useBotTurns } from "./game/useBotTurns";
import { GameCanvas } from "./scene/GameCanvas";
import { DeckPreview } from "./ui/DeckPreview";
import { HomeScreen } from "./ui/HomeScreen";
import { Hud } from "./ui/Hud";
import { RulesDialog } from "./ui/RulesDialog";

function Game() {
  const screen = useGame((s) => s.screen);
  const [rulesOpen, setRulesOpen] = useState(false);
  const home = screen === "home";
  // The computer waits on the home screen and while you read the rules.
  useBotTurns({ paused: home || rulesOpen });

  return (
    <main className="relative h-dvh w-full overflow-hidden bg-wood-dark">
      <GameCanvas home={home} />
      {home ? (
        <HomeScreen onOpenRules={() => setRulesOpen(true)} />
      ) : (
        <Hud onOpenRules={() => setRulesOpen(true)} />
      )}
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
