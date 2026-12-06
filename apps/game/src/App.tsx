import { type ReactNode, useState } from "react";
import { useGame } from "./game/store";
import { useTables } from "./game/tables";
import { useBotTurns } from "./game/useBotTurns";
import { GameCanvas } from "./scene/GameCanvas";
import { CardsDialog } from "./ui/CardsDialog";
import { DeckPreview } from "./ui/DeckPreview";
import { HomeScreen } from "./ui/HomeScreen";
import { Hud } from "./ui/Hud";
import { PrivacyDialog } from "./ui/PrivacyDialog";
import { RulesDialog } from "./ui/RulesDialog";
import { TableNotices } from "./ui/TableBits";
import { WaitingRoom } from "./ui/WaitingRoom";

type Dialog = "rules" | "cards" | "privacy" | null;

function Game() {
  const screen = useGame((s) => s.screen);
  const together = useGame((s) => s.mode === "table");
  // The waiting room once the table has answered; until then "Samen spelen" stays up.
  const seated = useTables((s) => s.table !== null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const home = screen === "home";
  const close = () => setDialog(null);
  // The computer waits on the home screen, while you read the rules or the cards, and while
  // you play at a table (where the table plays the grandmothers).
  useBotTurns({ paused: home || dialog !== null || together });

  let screenContent: ReactNode;
  if (home && seated) {
    screenContent = <WaitingRoom onOpenPrivacy={() => setDialog("privacy")} />;
  } else if (home) {
    screenContent = (
      <HomeScreen
        onOpenRules={() => setDialog("rules")}
        onOpenCards={() => setDialog("cards")}
        onOpenPrivacy={() => setDialog("privacy")}
      />
    );
  } else {
    screenContent = <Hud onOpenRules={() => setDialog("rules")} />;
  }

  return (
    <main className="relative h-dvh w-full overflow-hidden bg-wood-dark">
      <GameCanvas home={home} />
      {screenContent}
      <TableNotices />
      <RulesDialog
        open={dialog === "rules"}
        onClose={close}
        backLabel={home ? "Terug naar het menu" : undefined}
      />
      <CardsDialog open={dialog === "cards"} onClose={close} view={null} />
      <PrivacyDialog open={dialog === "privacy"} onClose={close} />
    </main>
  );
}

export function App() {
  if (new URLSearchParams(window.location.search).has("deck")) {
    return <DeckPreview />;
  }
  return <Game />;
}
