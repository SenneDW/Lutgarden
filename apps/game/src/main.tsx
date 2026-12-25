import "@fontsource/alegreya/400.css";
import "@fontsource/alegreya/400-italic.css";
import "@fontsource/alegreya/700.css";
import "@fontsource/fredericka-the-great/400.css";
import "@fontsource/reenie-beanie/400.css";
import { Analytics } from "@vercel/analytics/react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { followGame } from "./audio/gameSounds";
import { initSound } from "./audio/sound";
import { followAddress } from "./game/hub";
import { rejoinFromUrl, useTables } from "./game/tables";
import "./index.css";

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root element");

initSound();
followGame();
followAddress(() => useTables.getState().table?.code ?? null);
rejoinFromUrl();

/**
 * The cards are drawn on a canvas, which only uses a font that has already loaded. Wait for
 * the fonts (but not forever), so the first cards aren't drawn in a fallback font.
 */
function fontsReady(): Promise<unknown> {
  const fonts = [
    "700 84px Alegreya",
    "400 16px Alegreya",
    '400 30px "Fredericka the Great"',
    '400 30px "Reenie Beanie"',
  ];
  const loading = Promise.all(fonts.map((font) => document.fonts.load(font)));
  const timeout = new Promise((resolve) => setTimeout(resolve, 2500));
  return Promise.race([loading, timeout]).catch(() => undefined);
}

fontsReady().then(() => {
  createRoot(root).render(
    <StrictMode>
      <App />
      {/* Vercel Web Analytics: counts visits and pages, without cookies. */}
      <Analytics />
    </StrictMode>,
  );
});
