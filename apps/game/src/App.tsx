import { lazy, type ReactNode, Suspense, useEffect, useState } from "react";
import { GAME_NAMES, type GameId, useHub } from "./game/hub";
import { useKoehandelBots } from "./game/koehandel/useBots";
import { usePresidentenBots } from "./game/presidenten/useBots";
import { useGame } from "./game/store";
import { useTables } from "./game/tables";
import { useBotTurns } from "./game/useBotTurns";
import { useWippenBots } from "./game/wippen/useBots";
import { GameCanvas } from "./scene/GameCanvas";
import { DeckPreview } from "./ui/DeckPreview";
import { HomeScreen } from "./ui/HomeScreen";
import { Hud } from "./ui/Hud";
import { KoehandelHud } from "./ui/koehandel/KoehandelHud";
import { KoehandelRules } from "./ui/koehandel/KoehandelRules";
import { PresidentenHud } from "./ui/PresidentenHud";
import { PresidentenRules } from "./ui/PresidentenRules";
import { PrivacyDialog } from "./ui/PrivacyDialog";
import { RulesDialog } from "./ui/RulesDialog";
import { TableNotices } from "./ui/TableBits";
import { WaitingRoom } from "./ui/WaitingRoom";
import { WippenHud } from "./ui/wippen/WippenHud";
import { WippenRules } from "./ui/wippen/WippenRules";

type Dialog = "rules" | "privacy" | null;

/** The name of the tab at the hub, the same as in index.html. */
const TITLE = "Lutgarden: kaartspellen in het bruin café";

/** The name of the tab at a game; the game that shares the café's name says it once. */
const titleOf = (game: GameId) =>
  game === "lutgarde" ? GAME_NAMES[game] : `${GAME_NAMES[game]} · Lutgarden`;

function Game() {
  const screen = useGame((s) => s.screen);
  const together = useGame((s) => s.mode === "table");
  // The waiting room once the table has answered; until then "Samen spelen" stays up.
  const seated = useTables((s) => s.table !== null);
  // At a table with other people this is the table's game (see game/tables.ts).
  const chosen = useHub((s) => s.game);
  const presidenten = chosen === "presidenten";
  const koehandel = chosen === "koehandel";
  const wippen = chosen === "wippen";
  const [dialog, setDialog] = useState<Dialog>(null);
  const home = screen === "home";
  const close = () => setDialog(null);
  // The tab, and each place in the browser's history, is named after the game you are at.
  const menu = useHub((s) => s.menu);
  const at = home && !seated ? menu : chosen;
  useEffect(() => {
    document.title = at ? titleOf(at) : TITLE;
  }, [at]);
  // The browser's back button closes what lies over the screen as well.
  useEffect(() => {
    const onBack = () => setDialog(null);
    window.addEventListener("popstate", onBack);
    return () => window.removeEventListener("popstate", onBack);
  }, []);
  // The computer waits on the home screen, while you read the rules, and while
  // you play at a table (where the table plays the grandmothers).
  useBotTurns({
    paused: home || dialog !== null || together || chosen !== "lutgarde",
  });
  usePresidentenBots({
    paused: home || dialog !== null || together || !presidenten,
  });
  useKoehandelBots({
    paused: home || dialog !== null || together || !koehandel,
  });
  useWippenBots({
    paused: home || dialog !== null || together || !wippen,
  });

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
  } else if (koehandel) {
    screenContent = <KoehandelHud onOpenRules={() => setDialog("rules")} />;
  } else if (presidenten) {
    screenContent = <PresidentenHud onOpenRules={() => setDialog("rules")} />;
  } else if (wippen) {
    screenContent = <WippenHud onOpenRules={() => setDialog("rules")} />;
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
      <KoehandelRules
        open={dialog === "rules" && koehandel}
        onClose={close}
        backLabel={home ? "Terug naar het menu" : undefined}
      />
      <WippenRules
        open={dialog === "rules" && wippen}
        onClose={close}
        backLabel={home ? "Terug naar het menu" : undefined}
      />
      <RulesDialog
        open={dialog === "rules" && chosen === "lutgarde"}
        onClose={close}
        backLabel={home ? "Terug naar het menu" : undefined}
      />
      <PrivacyDialog open={dialog === "privacy"} onClose={close} />
    </main>
  );
}

/** The hub with made-up games (`?hub=14`), only while developing: a build leaves it out. */
const HubPreview = import.meta.env.DEV
  ? lazy(async () => ({
      default: (await import("./ui/HubPreview")).HubPreview,
    }))
  : null;

export function App() {
  const query = new URLSearchParams(window.location.search);
  if (query.has("deck")) return <DeckPreview />;
  if (HubPreview && query.has("hub")) {
    return (
      <Suspense>
        <HubPreview query={query} />
      </Suspense>
    );
  }
  return <Game />;
}
