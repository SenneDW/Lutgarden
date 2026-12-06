import { type ReactNode, useEffect, useRef } from "react";
import { Chip } from "./CardChip";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="font-serif text-lg font-semibold tracking-tight text-wine text-balance">
        {title}
      </h3>
      <div className="space-y-2 text-pretty">{children}</div>
    </section>
  );
}

function Example({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-lg bg-felt/10 px-3 py-2 text-sm">
      <span className="mr-1 font-semibold">Voorbeeld:</span>
      {children}
    </div>
  );
}

function RulesContent() {
  return (
    <div className="space-y-6 text-[15px] leading-relaxed">
      <Section title="Start van het spel">
        <ul className="list-disc space-y-1 pl-5">
          <li>Je speelt met een standaard kaartspel van 52 kaarten.</li>
          <li>
            Elke speler krijgt 7 kaarten. De deler deelt verplicht in drie
            rondes: eerst 2 kaarten per speler, dan 3, dan weer 2.
          </li>
          <li>
            Deelt de deler anders dan 2 - 3 - 2, dan krijgt die zelf 3
            strafkaarten. In dit spel deelt de computer altijd correct, dus die
            straf komt hier niet voor.
          </li>
          <li>De overige kaarten vormen de trekstapel.</li>
          <li>
            De bovenste kaart van de trekstapel gaat open: dat is de startkaart.
          </li>
          <li>De speler links van de deler begint.</li>
        </ul>
      </Section>

      <Section title="Als niemand kan starten">
        <p>
          De startspeler moet een kaart leggen die op de startkaart past: één
          hoger of één lager, of met hetzelfde symbool ook twee hoger of lager
          (zie <em>Jouw beurt</em>). Lukt dat niet, dan krijgt de volgende
          speler de kans, en zo verder tot iemand kan openen.
        </p>
        <p>
          Kan niemand een geldige kaart leggen, dan deelt dezelfde deler
          opnieuw.
        </p>
      </Section>

      <Section title="Jouw beurt">
        <p>Tijdens je beurt probeer je één of meer kaarten af te leggen.</p>
        <p>
          Leg je meer kaarten, dan kies je zelf de volgorde.{" "}
          <strong>De kaart die bovenaan de aflegstapel komt te liggen</strong>{" "}
          is de kaart waarop de volgende speler verder speelt.
        </p>

        <h4 className="pt-1 font-semibold">1. Opeenvolgende kaarten</h4>
        <p>
          Leg een kaart die één waarde hoger of lager is dan de bovenste kaart
          van de aflegstapel.
        </p>
        <Example>
          op een <Chip rank="4" /> mag een <Chip rank="3" /> of een{" "}
          <Chip rank="5" />; op een <Chip rank="10" /> mag een <Chip rank="9" />{" "}
          of een boer <Chip rank="B" />.
        </Example>

        <h4 className="pt-1 font-semibold">
          2. Twee verder met hetzelfde symbool
        </h4>
        <p>
          Heeft je kaart <strong>hetzelfde symbool</strong> als de bovenste
          kaart, dan mag ze ook twee waarden hoger of lager zijn. Dat mag
          altijd, ook als je maar één kaart legt.
        </p>
        <Example>
          op <Chip rank="7" suit="♣" /> mag <Chip rank="5" suit="♣" /> of{" "}
          <Chip rank="9" suit="♣" />, en natuurlijk een 6 of 8 van elk symbool.
        </Example>

        <h4 className="pt-1 font-semibold">Rondspelen</h4>
        <p>
          De waarden lopen rond: na de heer komt de aas, en na de aas weer de 2.
          Je kunt dus altijd verder spelen.
        </p>
        <Example>
          op een <Chip rank="H" /> mag een <Chip rank="D" /> of een{" "}
          <Chip rank="A" />; op een <Chip rank="A" /> mag een <Chip rank="H" />{" "}
          of een <Chip rank="2" />. Met hetzelfde symbool mag op{" "}
          <Chip rank="H" suit="♥" /> ook <Chip rank="2" suit="♥" />.
        </Example>

        <h4 className="pt-1 font-semibold">3. Dubbelleggen</h4>
        <p>
          Heb je meer kaarten met dezelfde waarde, dan mag je ze tegelijk
          afleggen.
        </p>
        <Example>
          op een <Chip rank="4" /> mag je twee vijven tegelijk leggen:{" "}
          <Chip rank="5" suit="♣" />
          <Chip rank="5" suit="♦" />. Leg je eerst <Chip rank="5" suit="♣" /> en
          dan <Chip rank="5" suit="♦" />, dan ligt <Chip rank="5" suit="♦" />{" "}
          bovenaan en speelt de volgende speler verder op ruiten.
        </Example>

        <h4 className="pt-1 font-semibold">4. Een straat leggen</h4>
        <p>
          Je mag een opeenvolgende reeks van hetzelfde symbool leggen, zo lang
          als je zelf kunt.
        </p>
        <Example>
          ligt er <Chip rank="4" suit="♥" />, dan mag je{" "}
          <Chip rank="5" suit="♥" />
          <Chip rank="6" suit="♥" />
          <Chip rank="7" suit="♥" /> in één beurt afleggen.
        </Example>
        <p>
          Omdat een straat hetzelfde symbool heeft, mag je ook daarin telkens
          twee verder gaan, en stappen van één en twee door elkaar gebruiken.
        </p>
        <Example>
          <Chip rank="7" suit="♣" />
          <Chip rank="9" suit="♣" />
          <Chip rank="B" suit="♣" />
          <Chip rank="H" suit="♣" /> of <Chip rank="7" suit="♣" />
          <Chip rank="9" suit="♣" />
          <Chip rank="10" suit="♣" />
          <Chip rank="B" suit="♣" />
          <Chip rank="H" suit="♣" />
        </Example>
        <p>
          Omdat de waarden rondlopen, kan een straat na de heer gewoon verder
          met de aas en de 2.
        </p>
        <Example>
          <Chip rank="7" suit="♣" />
          <Chip rank="9" suit="♣" />
          <Chip rank="B" suit="♣" />
          <Chip rank="H" suit="♣" />
          <Chip rank="A" suit="♣" />
          <Chip rank="2" suit="♣" />
        </Example>

        <h4 className="pt-1 font-semibold">5. Combineren</h4>
        <p>
          Je mag dubbelleggen en een straat combineren in één beurt. Elke kaart
          moet passen op de kaart die je net legde. Een straat gaat wel altijd
          in één richting: omhoog of omlaag.
        </p>
        <Example>
          op een <Chip rank="4" suit="♥" /> mag <Chip rank="5" suit="♣" />
          <Chip rank="5" suit="♦" />
          <Chip rank="6" suit="♦" />
          <Chip rank="8" suit="♦" />. Dan ligt <Chip rank="8" suit="♦" />{" "}
          bovenaan.
        </Example>
      </Section>

      <Section title="Springen">
        <p>
          Kun je geen geldige kaart spelen, dan moet je springen: je legt een
          willekeurige kaart op de aflegstapel en trekt daarna strafkaarten.
        </p>
        <table className="w-full overflow-hidden rounded-lg text-sm">
          <thead className="bg-felt text-cream">
            <tr>
              <th className="px-3 py-2 text-left font-semibold">Je sprong</th>
              <th className="px-3 py-2 text-right font-semibold">
                Strafkaarten
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink/10 bg-white/60">
            <tr>
              <td className="px-3 py-2">Zelfde symbool, hoe groot ook</td>
              <td className="px-3 py-2 text-right font-semibold tabular-nums">
                1
              </td>
            </tr>
            <tr>
              <td className="px-3 py-2">Ander symbool, maximaal 5 waarden</td>
              <td className="px-3 py-2 text-right font-semibold tabular-nums">
                2
              </td>
            </tr>
            <tr>
              <td className="px-3 py-2">Ander symbool, meer dan 5 waarden</td>
              <td className="px-3 py-2 text-right font-semibold tabular-nums">
                3
              </td>
            </tr>
          </tbody>
        </table>
        <Example>
          van een <Chip rank="2" suit="♣" /> naar een <Chip rank="8" suit="♥" />{" "}
          is een sprong van 6 waarden met een ander symbool: je trekt 3 kaarten.
        </Example>
        <p>
          Omdat de waarden rondlopen, tel je de sprong altijd langs de kortste
          weg. De grootste sprong is dus 6 waarden.
        </p>
        <Example>
          van een <Chip rank="D" suit="♦" /> naar een <Chip rank="2" suit="♠" />{" "}
          is 3 waarden (D, H, A, 2), niet 10: met een ander symbool trek je 2
          kaarten.
        </Example>
      </Section>

      <Section title="Als de trekstapel op is">
        <p>
          Moet je kaarten trekken en is de trekstapel op, dan schud je de
          aflegstapel, behalve de bovenste kaart. Die geschudde kaarten worden
          de nieuwe trekstapel; de bovenste kaart blijft liggen.
        </p>
      </Section>

      <Section title="Speciale kaarten">
        <h4 className="font-semibold">
          Rode dames <Chip rank="D" suit="♥" />
          <Chip rank="D" suit="♦" />
        </h4>
        <p>
          De speler links van jou moet 2 kaarten trekken. Dat geldt voor elke
          rode dame die je legt: ook in een straat, in een dubbel, als
          springkaart en als laatste kaart van de ronde. Leg je er twee, dan
          trekt die speler er 4.
        </p>

        <h4 className="pt-1 font-semibold">
          Zwarte dames <Chip rank="D" suit="♠" />
          <Chip rank="D" suit="♣" />
        </h4>
        <p>
          Een zwarte dame werkt als joker voor een kaart van{" "}
          <strong>haar eigen symbool</strong>: de schoppen dame vervangt een
          schoppenkaart, de klaveren dame een klaverenkaart. Ze vervangt dus
          nooit een harten- of ruitenkaart en hoort niet in een rode straat. Je
          mag haar gebruiken:
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>als vervangkaart in een straat van haar eigen symbool;</li>
          <li>als opeenvolgende kaart;</li>
          <li>
            in een dubbel, als kaart van haar symbool met dezelfde waarde.
          </li>
        </ul>
        <Example>
          op <Chip rank="7" suit="♥" /> mag <Chip rank="D" suit="♠" /> als{" "}
          <Chip rank="6" suit="♠" /> of <Chip rank="8" suit="♠" />.{" "}
          <Chip rank="6" suit="♣" />
          <Chip rank="7" suit="♣" />
          <Chip rank="D" suit="♣" />
          <Chip rank="9" suit="♣" /> mag (de dame is dan{" "}
          <Chip rank="8" suit="♣" />
          ), maar <Chip rank="6" suit="♥" />
          <Chip rank="7" suit="♥" />
          <Chip rank="D" suit="♠" />
          <Chip rank="9" suit="♥" /> mag niet.
        </Example>
        <p>
          Ligt een zwarte dame bovenaan, dan speelt de volgende speler erop als
          op een gewone dame van dat symbool. Je mag een zwarte dame ook als
          laatste kaart uitspelen om de ronde te winnen.
        </p>
      </Section>

      <Section title="Einde van een ronde en van het spel">
        <p>
          Een ronde eindigt zodra iemand geen kaarten meer heeft. Dan tellen
          jullie de strafpunten (zie <em>Puntentelling</em>) en schuift de deler
          een plaats door voor de volgende ronde.
        </p>
        <p>
          Jullie spelen door tot een speler <strong>100 strafpunten</strong> of
          meer heeft. Na die ronde stopt het spel, en wie dan de minste
          strafpunten heeft, wint.
        </p>
      </Section>

      <Section title="Puntentelling">
        <p>
          De kaarten die je na afloop nog in je hand hebt, tellen als
          strafpunten.
        </p>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Elke gewone kaart telt voor 1 punt.</li>
          <li>
            Schoppenkaarten tellen voor hun waarde: <Chip rank="A" suit="♠" /> =
            1 punt (tenzij jullie iets anders afspreken),{" "}
            <Chip rank="5" suit="♠" /> = 5 punten, <Chip rank="10" suit="♠" /> =
            10 punten, <Chip rank="B" suit="♠" /> = 11,{" "}
            <Chip rank="D" suit="♠" /> = 12 en <Chip rank="H" suit="♠" /> = 13
            punten.
          </li>
          <li>
            Heb je 2 of meer schoppen, dan verdubbelt je totaal voor elke
            schoppen vanaf de tweede.
          </li>
        </ol>
        <table className="w-full overflow-hidden rounded-lg text-sm">
          <thead className="bg-felt text-cream">
            <tr>
              <th className="px-3 py-2 text-left font-semibold">
                Schoppen in je hand
              </th>
              <th className="px-3 py-2 text-right font-semibold">Je totaal</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink/10 bg-white/60">
            <tr>
              <td className="px-3 py-2">0 of 1</td>
              <td className="px-3 py-2 text-right font-semibold tabular-nums">
                × 1
              </td>
            </tr>
            <tr>
              <td className="px-3 py-2">2</td>
              <td className="px-3 py-2 text-right font-semibold tabular-nums">
                × 2
              </td>
            </tr>
            <tr>
              <td className="px-3 py-2">3</td>
              <td className="px-3 py-2 text-right font-semibold tabular-nums">
                × 4
              </td>
            </tr>
            <tr>
              <td className="px-3 py-2">4</td>
              <td className="px-3 py-2 text-right font-semibold tabular-nums">
                × 8
              </td>
            </tr>
          </tbody>
        </table>
        <Example>
          je houdt <Chip rank="7" suit="♥" />
          <Chip rank="3" suit="♠" />
          <Chip rank="2" suit="♠" />
          <Chip rank="A" suit="♠" /> over. Dat is 1 + 3 + 2 + 1 = 7 punten. Met
          3 schoppen verdubbel je twee keer: 7 × 2 × 2 = 28 strafpunten.
        </Example>
        <p>
          Wie na het afgesproken aantal rondes de laagste totaalscore heeft,
          wint.
        </p>
      </Section>
    </div>
  );
}

interface RulesDialogProps {
  open: boolean;
  onClose: () => void;
}

/** The rules of Lutgarde in a modal the player can open from the HUD. */
export function RulesDialog({ open, onClose }: RulesDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the click only closes on the backdrop; keyboard users close with Esc (native to <dialog>) or the buttons.
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        // A click on the backdrop lands on the dialog itself, not on its content.
        if (e.target === e.currentTarget) onClose();
      }}
      aria-labelledby="rules-title"
      className="m-auto max-h-[90dvh] w-[min(42rem,calc(100%-2rem))] overflow-hidden rounded-2xl bg-paper p-0 text-ink shadow-2xl ring-1 ring-gold/40 backdrop:bg-black/60 backdrop:backdrop-blur-[2px]"
    >
      <div className="flex max-h-[90dvh] flex-col select-text">
        <header className="flex items-center justify-between gap-4 border-b border-ink/10 bg-wine px-5 py-4 text-cream sm:px-7">
          <div>
            <p className="text-xs font-semibold tracking-widest text-gold uppercase">
              Lutgarden
            </p>
            <h2
              id="rules-title"
              className="font-serif text-2xl font-semibold tracking-tight"
            >
              Spelregels
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Spelregels sluiten"
            className="flex size-10 items-center justify-center rounded-full text-2xl leading-none text-cream/80 transition-colors hover:bg-cream/10 hover:text-cream focus-visible:outline-2 focus-visible:outline-gold"
          >
            ×
          </button>
        </header>
        <div className="overflow-y-auto px-5 py-6 sm:px-7">
          <RulesContent />
        </div>
        <footer className="border-t border-ink/10 px-5 py-3 text-right sm:px-7">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-felt px-5 py-2.5 text-sm font-semibold text-cream transition-colors hover:bg-table focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-felt"
          >
            Terug naar het spel
          </button>
        </footer>
      </div>
    </dialog>
  );
}
