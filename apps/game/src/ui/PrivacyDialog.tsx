import { PaperDialog } from "./PaperDialog";

/** What the tables keep about you when you play together, and for how long (docs/multiplayer.md). */
export function PrivacyDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  return (
    <PaperDialog
      open={open}
      onClose={onClose}
      title="Privacy"
      closeLabel="Privacy sluiten"
      backLabel="Terug"
    >
      <div className="max-w-2xl space-y-3 text-[16px] leading-relaxed text-pretty">
        <p>
          Lutgarden heeft geen accounts. Om samen aan een tafel te spelen,
          bewaart de tafel alleen wat daarvoor nodig is:
        </p>
        <ul className="list-disc space-y-1 pl-6">
          <li>
            de naam die je kiest. Die zien alleen de spelers aan je tafel;
          </li>
          <li>
            het spel aan je tafel: de kaarten, de beurten en de strafpunten;
          </li>
          <li>
            een willekeurige sleutel, die ook in je browser staat, zodat je na
            het herladen je plaats terugkrijgt.
          </li>
        </ul>
        <p>
          Dat staat op servers van Cloudflare in de EU. Sluit de tafel, dan
          wordt alles gewist, en een tafel sluit ten laatste zes uur na de
          laatste zet. We houden niet bij wie waar of met wie speelde, zetten
          geen cookies en volgen je niet. Cloudflare gebruikt je IP-adres om de
          verbinding te maken; wij bewaren het niet.
        </p>
        <p>
          Wil je je sleutel kwijt? Wis de gegevens van deze site in je browser.
        </p>
        <p>
          Speel je alleen tegen de oma's, dan blijft alles in je browser: je
          spel, je instellingen en welke oma's je al versloeg.
        </p>
        <p>
          We tellen bezoeken anoniem met Vercel Web Analytics: hoeveel mensen
          Lutgarden openen en welke pagina's, zonder cookies en zonder te weten
          wie je bent.
        </p>
      </div>
    </PaperDialog>
  );
}
