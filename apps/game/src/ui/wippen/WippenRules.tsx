import { POINTS, SCORE_TARGET } from "@lutgarden/wippen";
import type { ReactNode } from "react";
import { Chip } from "../CardChip";
import { PaperDialog } from "../PaperDialog";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="font-chalk text-xl text-maroon text-balance">{title}</h3>
      <div className="space-y-2 text-pretty">{children}</div>
    </section>
  );
}

function Example({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-r-md border-l-4 border-mat bg-mat/10 px-3 py-2 text-sm">
      <span className="mr-1 font-semibold">Voorbeeld:</span>
      {children}
    </div>
  );
}

const points = (n: number) => `${n} ${n === 1 ? "punt" : "punten"}`;

/** What gives points after a round, as the score card counts it. */
const WORTH: readonly [what: ReactNode, points: string][] = [
  ["De meeste kaarten", points(POINTS.mostCards)],
  ["De meeste schoppen", points(POINTS.mostSpades)],
  [<Chip key="10" rank="10" suit="♦" />, points(POINTS.tenOfDiamonds)],
  [<Chip key="2" rank="2" suit="♠" />, points(POINTS.twoOfSpades)],
  ["Elke aas", points(POINTS.ace)],
  ["Elke wip", points(1)],
];

/** The rules of Wippen as this game plays them (see docs/hub.md). */
function RulesContent() {
  return (
    <div className="space-y-6 text-[15px] leading-relaxed">
      <Section title="Het doel">
        <p>
          Neem met de kaarten uit je hand zo veel mogelijk kaarten uit de{" "}
          <strong>pot</strong>, de open kaarten op tafel. Na elke ronde tel je
          je punten. Het spel stopt na de ronde waarin iemand {SCORE_TARGET}{" "}
          punten haalt, en wie dan de meeste punten heeft, wint.
        </p>
      </Section>

      <Section title="Start van een ronde">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Je speelt met 52 kaarten, met 2, 3 of 4 spelers. Iedereen krijgt
            vier kaarten en er liggen er vier open in de pot.
          </li>
          <li>De speler links van de deler begint.</li>
          <li>
            Zijn alle handen leeg, dan krijgt iedereen vier nieuwe kaarten. In
            de pot komen er geen meer bij. Zo gaat het door tot de stapel op is.
          </li>
        </ul>
      </Section>

      <Section title="Je beurt">
        <p>
          Je speelt altijd één kaart uit je hand. Je neemt er iets mee, je bouwt
          ermee, of je legt ze in de pot. In de pot leggen mag altijd, ook als
          je iets kan nemen: zo hou je een kaart bij voor later.
        </p>
      </Section>

      <Section title="Nemen">
        <p>
          Een aas telt voor 1, een 2 voor 2 en zo verder tot 10. Je neemt een
          kaart die evenveel waard is als de jouwe, of kaarten die samen
          evenveel waard zijn. Kan het meer dan één keer, dan mag je alles in
          één keer nemen.
        </p>
        <Example>
          met <Chip rank="9" suit="♣" /> neem je <Chip rank="9" suit="♥" />, en
          ook <Chip rank="5" suit="♦" />
          <Chip rank="4" suit="♠" />, want 5 + 4 = 9.
        </Example>
        <p>
          Een boer, dame of heer kan je niet optellen. Daarmee neem je één
          gelijke kaart. Liggen er drie gelijke open, dan neem je ze alle drie.
        </p>
        <Example>
          met <Chip rank="D" suit="♠" /> neem je <Chip rank="D" suit="♥" />.
        </Example>
      </Section>

      <Section title="Bouwen">
        <p>
          Je mag je kaart ook op kaarten uit de pot leggen, om ze later samen te
          nemen. Je bouwt altijd voor een kaart die je nog in je hand hebt, en
          voor hoogstens 10.
        </p>
        <Example>
          je hebt <Chip rank="3" suit="♣" /> en <Chip rank="8" suit="♥" />. Je
          legt je 3 op <Chip rank="5" suit="♦" /> en bouwt zo voor 8. In een
          volgende beurt neem je alles met je 8.
        </Example>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Een bouw ligt vast: je neemt hem in zijn geheel, met een kaart van
            die waarde. Ook een andere speler mag dat doen.
          </li>
          <li>
            Zolang jouw bouw er ligt, hou je een kaart van die waarde in je
            hand.
          </li>
        </ul>
      </Section>

      <Section title="Bovenbouwen">
        <p>
          Op een bouw mag je een kaart uit je hand leggen, zodat hij meer waard
          wordt. Je moet dan wel de kaart voor de nieuwe waarde hebben. De bouw
          is vanaf dan van jou, ook als iemand anders hem begon.
        </p>
        <Example>
          er ligt een bouw voor 8. Je legt er <Chip rank="A" suit="♦" /> op en
          bouwt zo tot 9, want je hebt nog <Chip rank="9" suit="♠" />.
        </Example>
      </Section>

      <Section title="Dubbel bouwen">
        <p>
          Leg je meer groepjes van dezelfde waarde samen, dan is de bouw{" "}
          <strong>dubbel</strong>. Op een dubbele bouw kan niemand nog
          bovenbouwen. Er ligt nooit meer dan één bouw van dezelfde waarde.
        </p>
        <Example>
          er ligt een bouw voor 7. Je legt <Chip rank="2" suit="♥" /> met{" "}
          <Chip rank="5" suit="♣" /> uit de pot erbij: een dubbele bouw voor 7.
        </Example>
      </Section>

      <Section title="Een wip">
        <p>
          Neem je de laatste kaart uit de pot, dan heb je een{" "}
          <strong>wip</strong>. Dat is een extra punt. Er gaat dan één kaart
          dwars in je stapel, zodat iedereen je wips kan tellen. Met de
          allerlaatste kaarten van een ronde telt een wip niet meer.
        </p>
      </Section>

      <Section title="Einde van een ronde">
        <p>
          Zijn alle kaarten gespeeld, dan gaat wat nog in de pot ligt naar wie
          het laatst iets nam. Daarna tel je je punten:
        </p>
        <table className="w-full max-w-xs">
          <tbody>
            {WORTH.map(([what, worth], i) => (
              <tr
                // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list.
                key={i}
                className="border-t border-dashed border-ink/25 first:border-0"
              >
                <th scope="row" className="py-1 text-left font-normal">
                  {what}
                </th>
                <td className="py-1 text-right font-bold">{worth}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          Hebben twee spelers er evenveel, dan krijgt niemand de punten voor de
          meeste kaarten of de meeste schoppen. Voor de volgende ronde deelt de
          volgende speler.
        </p>
      </Section>
    </div>
  );
}

/** The rules of Wippen in a modal the player can open from the HUD or the menu. */
export function WippenRules({
  open,
  onClose,
  backLabel,
}: {
  open: boolean;
  onClose: () => void;
  backLabel?: string;
}) {
  return (
    <PaperDialog
      open={open}
      onClose={onClose}
      title="Spelregels Wippen"
      closeLabel="Spelregels sluiten"
      backLabel={backLabel}
    >
      <RulesContent />
    </PaperDialog>
  );
}
