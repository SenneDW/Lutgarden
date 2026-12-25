import type { ReactNode } from "react";
import { Chip } from "./CardChip";
import { PaperDialog } from "./PaperDialog";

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

/** The rules of Presidenten as this game plays them (see docs/hub.md). */
function RulesContent() {
  return (
    <div className="space-y-6 text-[15px] leading-relaxed">
      <Section title="Het doel">
        <p>
          Raak als eerste al je kaarten kwijt. Wie eerst uit is, wordt{" "}
          <strong>president</strong>; wie als laatste nog kaarten heeft, is de{" "}
          <strong>grote stront</strong>. Je titel telt in de volgende ronde.
        </p>
      </Section>

      <Section title="Start van het spel">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Je speelt met een kaartspel van 52 kaarten en 2 jokers, met 3, 4 of
            5 spelers.
          </li>
          <li>
            Alle kaarten worden gedeeld. Blijven er kaarten over, dan gaan die
            naar wie de minste 2's heeft.
          </li>
          <li>
            In de eerste ronde begint wie de meeste 3's heeft. Daarna begint de
            grote stront, die ook deelt.
          </li>
        </ul>
      </Section>

      <Section title="De waarde van de kaarten">
        <p>
          Van laag naar hoog: 3, 4, 5, 6, 7, 8, 9, 10, boer, dame, heer, aas. De
          kleur telt niet.
        </p>
        <p>
          De <strong>2</strong> leg je altijd bij een andere kaart, en dan telt
          hij als die kaart. Heb je alleen nog 2's, dan mag je ze wel zonder
          andere kaart leggen. Ze tellen dan als azen.
        </p>
        <p>
          De <strong>joker</strong> slaat alles, ook twee of meer azen. Je legt
          hem altijd alleen. Niemand kan erboven, dus de slag is meteen voor
          jou.
        </p>
        <Example>
          <Chip rank="9" suit="♣" />
          <Chip rank="2" suit="♥" /> is een paar negens. Op{" "}
          <Chip rank="A" suit="♠" />
          <Chip rank="A" suit="♦" /> kan alleen nog een{" "}
          <Chip rank="Joker" red />.
        </Example>
      </Section>

      <Section title="Een slag">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Wie begint, legt één kaart of meer kaarten van dezelfde waarde: een
            enkele, een paar, drie of vier gelijke.
          </li>
          <li>
            De volgende legt gelijke kaarten die hoger zijn, of een joker. Even
            hoog is niet genoeg. Wil of kan je niet, dan pas je.
          </li>
          <li>
            Meer kaarten leggen mag, minder niet. Ligt er één kaart en leg jij
            een paar, dan moet de volgende er ook minstens twee leggen.
          </li>
          <li>
            Wie past, doet niet meer mee in die slag. Je mag pas weer leggen in
            de volgende slag.
          </li>
          <li>
            Als iedereen gepast heeft, gaat de stapel weg. Wie het laatst legde,
            begint de nieuwe slag. Is die al uit, dan begint de volgende speler
            die nog kaarten heeft.
          </li>
        </ul>
        <Example>
          op <Chip rank="7" suit="♥" />
          <Chip rank="7" suit="♠" /> mag <Chip rank="8" suit="♦" />
          <Chip rank="8" suit="♣" /> of <Chip rank="B" suit="♥" />
          <Chip rank="2" suit="♣" />, maar niet <Chip rank="7" suit="♦" />
          <Chip rank="7" suit="♣" />, want dat is even hoog. Ook{" "}
          <Chip rank="H" suit="♥" /> alleen mag niet: je moet er minstens twee
          leggen.
        </Example>
      </Section>

      <Section title="Uit en de titels">
        <p>
          Wie geen kaarten meer heeft, is uit. De anderen spelen door tot er nog
          één speler kaarten heeft. De volgorde waarin je uit bent, geeft je
          titel:
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Met 3 spelers: president, burger en grote stront.</li>
          <li>
            Met 4 spelers: president, vicepresident, vicestront en grote stront.
          </li>
          <li>
            Met 5 spelers: president, vicepresident, burger, vicestront en grote
            stront.
          </li>
        </ul>
      </Section>

      <Section title="Kaarten ruilen">
        <p>
          Vanaf de tweede ronde ruilen de spelers na het delen kaarten, allemaal
          tegelijk:
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            De grote stront geeft de twee beste kaarten aan de president. De
            president kiest zelf welke twee kaarten de grote stront terugkrijgt.
          </li>
          <li>
            Met 4 of 5 spelers geeft de vicestront de beste kaart aan de
            vicepresident, en die kiest welke kaart de vicestront terugkrijgt.
          </li>
          <li>De burger ruilt niet.</li>
        </ul>
        <p>
          De jokers zijn de beste kaarten, dan de 2's, de azen, de heren
          enzovoort. Moet jij je beste kaarten geven, dan doet het spel dat voor
          je.
        </p>
      </Section>

      <Section title="Punten">
        <p>
          Na elke ronde krijg je punten voor je plaats: met 4 spelers krijgt de
          president 3 punten, de vicepresident 2, de vicestront 1 en de grote
          stront 0. Met 5 spelers is dat 4, 3, 2, 1 en 0, met 3 spelers 2, 1 en
          0. Wie als eerste 10 punten heeft, wint het spel.
        </p>
      </Section>
    </div>
  );
}

interface PresidentenRulesProps {
  open: boolean;
  onClose: () => void;
  backLabel?: string;
}

/** The rules of Presidenten in a modal the player can open from the HUD or the menu. */
export function PresidentenRules({
  open,
  onClose,
  backLabel,
}: PresidentenRulesProps) {
  return (
    <PaperDialog
      open={open}
      onClose={onClose}
      title="Spelregels Presidenten"
      closeLabel="Spelregels sluiten"
      backLabel={backLabel}
    >
      <RulesContent />
    </PaperDialog>
  );
}
