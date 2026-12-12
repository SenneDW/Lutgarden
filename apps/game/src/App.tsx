import { type ReactNode, useState } from "react";
import { useHub } from "./game/hub";
import { usePresidentenBots } from "./game/presidenten/useBots";
import { useGame } from "./game/store";
import { useTables } from "./game/tables";
import { useBotTurns } from "./game/useBotTurns";
import { GameCanvas } from "./scene/GameCanvas";
import { DeckPreview } from "./ui/DeckPreview";
import { HomeScreen } from "./ui/HomeScreen";
import { Hud } from "./ui/Hud";
import { PresidentenHud } from "./ui/PresidentenHud";
import { PresidentenRules } from "./ui/PresidentenRules";
import { PrivacyDialog } from "./ui/PrivacyDialog";
import { RulesDialog } from "./ui/RulesDialog";
import { TableNotices } from "./ui/TableBits";
import { WaitingRoom } from "./ui/WaitingRoom";

type Dialog = "rules" | "privacy" | null;

function Game() {
  const screen = useGame((s) => s.screen);
  const together = useGame((s) => s.mode === "table");
  // The waiting room once the table has answered; until then "Samen spelen" stays up.
  const seated = useTables((s) => s.table !== null);
  // At a table with other people the game is always Lutgarde, for now.
  const presidenten = useHub((s) => s.game) === "presidenten" && !together;
  const [dialog, setDialog] = useState<Dialog>(null);
  const home = screen === "home";
  const close = () => setDialog(null);
  // The computer waits on the home screen, while you read the rules, and while
  // you play at a table (where the table plays the grandmothers).
  useBotTurns({ paused: home || dialog !== null || together || presidenten });
  usePresidentenBots({ paused: home || dialog !== null || !presidenten });

  let screenContent: ReactNode;
  if (home && seated) {
    screenContent = <WaitingRoom onOpenPrivacy={() => setDialog("privacy")} />;
  } else if (home) {
    screenContent = (
      <HomeScreen
        onOpenRules={() => setDialog("rules")}
        onOpenPrivacy={() => setDialog("privacy")}
      />
    );
  } else if (presidenten) {
    screenContent = <PresidentenHud onOpenRules={() => setDialog("rules")} />;
  } else {
    screenContent = <Hud onOpenRules={() => setDialog("rules")} />;
  }

  return (
    <main className="relative h-dvh w-full overflow-hidden bg-wood-dark">
      <GameCanvas home={home} />
      {screenContent}
      <TableNotices />
      <PresidentenRules
        open={dialog === "rules" && presidenten}
        onClose={close}
        backLabel={home ? "Terug naar het menu" : undefined}
      />
      <RulesDialog
        open={dialog === "rules" && !presidenten}
        onClose={close}
        backLabel={home ? "Terug naar het menu" : undefined}
      />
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
