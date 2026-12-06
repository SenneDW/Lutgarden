import { useState } from "react";
import { useGame } from "./game/store";
import { useBotTurns } from "./game/useBotTurns";
import { GameCanvas } from "./scene/GameCanvas";
import { CardsDialog } from "./ui/CardsDialog";
import { DeckPreview } from "./ui/DeckPreview";
import { HomeScreen } from "./ui/HomeScreen";
import { Hud } from "./ui/Hud";
import { RulesDialog } from "./ui/RulesDialog";

type Dialog = "rules" | "cards" | null;

function Game() {
  const screen = useGame((s) => s.screen);
  const view = useGame((s) => s.view);
  const [dialog, setDialog] = useState<Dialog>(null);
  const home = screen === "home";
  const close = () => setDialog(null);
  // The computer waits on the home screen and while you read the rules or the cards.
  useBotTurns({ paused: home || dialog !== null });

  return (
    <main className="relative h-dvh w-full overflow-hidden bg-wood-dark">
      <GameCanvas home={home} />
      {home ? (
        <HomeScreen
          onOpenRules={() => setDialog("rules")}
          onOpenCards={() => setDialog("cards")}
        />
      ) : (
        <Hud
          onOpenRules={() => setDialog("rules")}
          onOpenCards={() => setDialog("cards")}
        />
      )}
      <RulesDialog
        open={dialog === "rules"}
        onClose={close}
        backLabel={home ? "Terug naar het menu" : undefined}
      />
      <CardsDialog
        open={dialog === "cards"}
        onClose={close}
        view={home ? null : view}
      />
    </main>
  );
}

export function App() {
  if (new URLSearchParams(window.location.search).has("deck")) {
    return <DeckPreview />;
  }
  return <Game />;
}
