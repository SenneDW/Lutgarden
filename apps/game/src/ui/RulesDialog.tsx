import type { ReactNode } from "react";
import { Chip } from "./CardChip";
import { PaperDialog } from "./PaperDialog";
import { RuleExample } from "./RuleExample";
import { RULE_EXAMPLES } from "./ruleExamples";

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

/** Opens the caption of an example that is not allowed. */
function Wrong() {
  return <strong className="text-card-red">Mag niet:</strong>;
}

function RulesContent() {
  return (
    <div className="space-y-6 text-[15px] leading-relaxed">
      <Section title="Start van het spel">
        <ul className="list-disc space-y-1 pl-5">
          <li>Je speelt met een standaard kaartspel van 52 kaarten.</li>
          <li>
            Je speelt met 2 tot 4 spelers: jij en één, twee of drie oma's. Na
            jou is de speler links van je aan de beurt.
          </li>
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

      <Section title="Openen">
        <p>
          De startspeler moet een kaart leggen die op de startkaart past: één
          hoger of lager in elk symbool, twee hoger of lager in hetzelfde
          symbool, of met dezelfde waarde (zie <em>Jouw beurt</em>). Lukt dat
          niet, dan past hij en krijgt de volgende speler de kans, en zo verder
          tot iemand kan openen. Wie kan openen, moet openen, ook met een dame.
        </p>
        <Example>
          op <Chip rank="4" suit="♥" /> mag <Chip rank="3" suit="♥" />,{" "}
          <Chip rank="5" suit="♥" />, <Chip rank="3" suit="♠" /> of{" "}
          <Chip rank="5" suit="♦" />, en ook <Chip rank="4" suit="♣" />. Op{" "}
          <Chip rank="D" suit="♦" /> mag <Chip rank="H" suit="♥" /> of{" "}
          <Chip rank="B" suit="♣" />.
        </Example>
        <p>
          Kan niemand openen? Dan deelt dezelfde deler opnieuw, met hoeveel je
          ook speelt. Niemand krijgt strafkaarten voor een spel dat niemand kon
          openen.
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
          Je eerste kaart is één waarde hoger of lager dan de bovenste kaart van
          de aflegstapel, <strong>in elk symbool</strong>. Opeenvolgend is
          opeenvolgend: het symbool maakt hier niet uit.
        </p>
        <p>
          Je mag ook gewoon een kaart met <strong>dezelfde waarde</strong>{" "}
          leggen: een vier op een vier mag altijd (zie <em>Dubbelleggen</em>).
        </p>
        <RuleExample move={RULE_EXAMPLES.open}>
          Op <Chip rank="4" suit="♥" /> leg je <Chip rank="5" suit="♣" />: één
          hoger, het symbool maakt niet uit.
        </RuleExample>
        <Example>
          op <Chip rank="4" suit="♥" /> mag <Chip rank="3" suit="♥" />,{" "}
          <Chip rank="5" suit="♥" />, <Chip rank="3" suit="♠" /> of{" "}
          <Chip rank="5" suit="♦" />, en ook <Chip rank="4" suit="♣" />. Op{" "}
          <Chip rank="D" suit="♦" /> mag <Chip rank="H" suit="♥" /> of{" "}
          <Chip rank="B" suit="♣" />.
        </Example>

        <h4 className="pt-1 font-semibold">2. Twee verder</h4>
        <p>
          Je kaart mag ook twee waarden hoger of lager zijn, maar{" "}
          <strong>alleen in hetzelfde symbool</strong> als de kaart die bij het
          begin van je beurt bovenaan lag. Dat mag altijd, ook als je maar één
          kaart legt.
        </p>
        <RuleExample move={RULE_EXAMPLES.twoOn}>
          Op <Chip rank="7" suit="♣" /> leg je <Chip rank="9" suit="♣" />:
          hetzelfde symbool, twee hoger.
        </RuleExample>
        <Example>
          op <Chip rank="7" suit="♣" /> mag <Chip rank="5" suit="♣" /> of{" "}
          <Chip rank="9" suit="♣" />, en natuurlijk <Chip rank="6" suit="♣" />{" "}
          of <Chip rank="8" suit="♣" />.
        </Example>
        <RuleExample move={RULE_EXAMPLES.twoOnOtherSuit}>
          <Wrong /> <Chip rank="9" suit="♥" /> op <Chip rank="7" suit="♣" />:
          twee verder in een ander symbool.
        </RuleExample>

        <h4 className="pt-1 font-semibold">Rondspelen</h4>
        <p>
          De waarden lopen rond: na de heer komt de aas, en na de aas weer de 2.
          Je kunt dus altijd verder spelen.
        </p>
        <Example>
          op <Chip rank="H" suit="♥" /> mag <Chip rank="D" suit="♥" /> of{" "}
          <Chip rank="A" suit="♥" />, en twee verder ook{" "}
          <Chip rank="2" suit="♥" />. Op <Chip rank="A" suit="♠" /> mag{" "}
          <Chip rank="H" suit="♠" /> of <Chip rank="2" suit="♠" />.
        </Example>

        <h4 className="pt-1 font-semibold">3. Dubbelleggen</h4>
        <p>
          Heb je meer kaarten met dezelfde waarde, dan mag je ze na elkaar
          afleggen. Zo kun je van symbool wisselen.
        </p>
        <p>
          Dat mag ook meteen op de bovenste kaart van de aflegstapel: heeft je
          eerste kaart <strong>dezelfde waarde</strong>, dan leg je er dubbel
          op. Daarna mag je alleen nog meer kaarten met die waarde leggen. Een
          straat leg je alleen als je beurt begint in het symbool van de kaart
          die bovenaan lag. Leg je één hoger of lager in een ander symbool, dan
          mag je daarna ook alleen nog dubbels leggen.
        </p>
        <RuleExample move={RULE_EXAMPLES.double}>
          <Chip rank="7" suit="♣" /> en <Chip rank="7" suit="♦" /> op{" "}
          <Chip rank="7" suit="♥" />: een dubbel. Nu ligt{" "}
          <Chip rank="7" suit="♦" /> bovenaan.
        </RuleExample>
        <Example>
          op <Chip rank="7" suit="♥" /> mag <Chip rank="7" suit="♣" />, en ook{" "}
          <Chip rank="7" suit="♣" />
          <Chip rank="7" suit="♦" />. Maar <Chip rank="7" suit="♣" />
          <Chip rank="8" suit="♣" /> mag niet: die straat is in klaveren, en er
          lag een harten.
        </Example>
        <Example>
          op <Chip rank="4" suit="♣" /> mag je twee vijven leggen:{" "}
          <Chip rank="5" suit="♣" />
          <Chip rank="5" suit="♦" />. Dan ligt <Chip rank="5" suit="♦" />{" "}
          bovenaan en speelt de volgende speler verder op ruiten. Op{" "}
          <Chip rank="4" suit="♥" /> mag dat ook: een vijf is één hoger, in elk
          symbool.
        </Example>
        <RuleExample move={RULE_EXAMPLES.straightOtherSuit}>
          <Wrong /> <Chip rank="5" suit="♣" />
          <Chip rank="6" suit="♣" /> op <Chip rank="4" suit="♥" />. Na een kaart
          in een ander symbool leg je alleen nog dubbels, geen straat.
        </RuleExample>

        <h4 className="pt-1 font-semibold">4. Een straat leggen</h4>
        <p>
          Je mag een opeenvolgende reeks leggen in het symbool van de kaart die
          bovenaan lag, zo lang als je zelf kunt. Ook je eerste kaart heeft dan
          dat symbool. Een straat blijft{" "}
          <strong>altijd in hetzelfde symbool</strong> en{" "}
          <strong>begint bij de kaart die bovenaan lag</strong>. Van daar ga je
          omhoog of omlaag, maar je keert niet om.
        </p>
        <RuleExample move={RULE_EXAMPLES.straight}>
          Op <Chip rank="4" suit="♥" /> leg je <Chip rank="5" suit="♥" />
          <Chip rank="6" suit="♥" />
          <Chip rank="7" suit="♥" />: een straat, telkens één hoger.
        </RuleExample>
        <RuleExample move={RULE_EXAMPLES.straightDown}>
          Op <Chip rank="D" suit="♣" /> leg je <Chip rank="B" suit="♣" />
          <Chip rank="10" suit="♣" />
          <Chip rank="9" suit="♣" />: een straat omlaag mag ook.
        </RuleExample>
        <RuleExample move={RULE_EXAMPLES.straightTurn}>
          <Wrong /> <Chip rank="B" suit="♣" />
          <Chip rank="H" suit="♣" /> op <Chip rank="D" suit="♣" />: eerst omlaag
          en dan weer omhoog mag niet.
        </RuleExample>
        <p>
          In een straat mag je ook telkens twee verder gaan, en stappen van één
          en twee door elkaar gebruiken.
        </p>
        <RuleExample move={RULE_EXAMPLES.stepOfTwo}>
          Op <Chip rank="6" suit="♣" /> leg je <Chip rank="8" suit="♣" />
          <Chip rank="9" suit="♣" />
          <Chip rank="B" suit="♣" />: je mag ook twee verder.
        </RuleExample>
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
        <p>
          Na een straat leg je geen dubbel meer: dat zou van symbool wisselen.
        </p>
        <RuleExample move={RULE_EXAMPLES.doubleAfterStraight}>
          <Wrong /> <Chip rank="5" suit="♣" />
          <Chip rank="6" suit="♣" />
          <Chip rank="7" suit="♣" /> en dan <Chip rank="7" suit="♦" />. De
          straat mag wel, de dubbel erna niet.
        </RuleExample>
      </Section>

      <Section title="Standaard of makkelijk">
        <p>
          Bij <strong>Standaard</strong> speel je zoals aan een echte tafel. Je
          kiest zelf je kaarten en legt ze neer, en het spel zegt niet welke
          passen of of je kan openen. Leggen en springen is hetzelfde: past je
          kaart, dan is het een gewone zet, zonder strafkaarten. Leg je er meer,
          dan blijven de kaarten liggen die op elkaar volgen, en de rest neem je
          terug. Past je eerste kaart niet, dan spring je ermee en neem je de
          strafkaarten die bij die sprong horen. Alleen bij het openen kan je
          geen fout maken: dan leg je enkel kaarten die op de startkaart passen,
          en kan je niet openen, dan pas je. Een zwarte dame opent op een
          startkaart van haar eigen symbool.
        </p>
        <p>
          Bij <strong>Makkelijk</strong> helpt het spel je: de kaarten die
          passen, komen omhoog, en de rest wordt grijs. Past er niets, dan zegt
          het spel dat je moet springen. Je kiest het niveau bij de instellingen
          (het tandwiel).
        </p>
      </Section>

      <Section title="Springen">
        <p>
          Kun je geen geldige kaart spelen, dan moet je springen: je legt een
          willekeurige kaart op de aflegstapel en trekt daarna strafkaarten. Een
          kaart trekken zonder te springen mag niet.
        </p>
        <RuleExample move={RULE_EXAMPLES.jump}>
          Op <Chip rank="9" suit="♠" /> past niets. Je springt met{" "}
          <Chip rank="B" suit="♦" />: ander symbool, 2 waarden verder, dus 2
          strafkaarten.
        </RuleExample>
        <p>
          Past alleen een <strong>zwarte dame</strong>? Dan mag je ook springen
          met een andere kaart, om de dame voor later te houden. Bij het openen
          van een ronde mag dat niet: wie kan openen, moet openen.
        </p>
        <table className="w-full overflow-hidden rounded-lg text-sm">
          <thead className="bg-mat text-cream">
            <tr>
              <th className="px-3 py-2 text-left font-semibold">Je sprong</th>
              <th className="px-3 py-2 text-right font-semibold">
                Strafkaarten
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink/10 bg-beermat/70">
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
        <RuleExample move={RULE_EXAMPLES.redQueen}>
          <Chip rank="D" suit="♥" /> op <Chip rank="B" suit="♥" />: de speler
          links van je trekt 2 kaarten.
        </RuleExample>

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
          <li>als opeenvolgende kaart van haar eigen symbool.</li>
        </ul>
        <RuleExample move={RULE_EXAMPLES.blackQueen}>
          Op <Chip rank="7" suit="♠" /> leg je <Chip rank="D" suit="♠" />
          <Chip rank="9" suit="♠" />
          <Chip rank="10" suit="♠" />: de schoppen dame is hier{" "}
          <Chip rank="8" suit="♠" />.
        </RuleExample>
        <p>
          Vervangt ze een andere kaart, dan kun je met haar{" "}
          <strong>niet dubbelleggen</strong>: een straat met een joker blijft in
          haar symbool. Als gewone dame mag ze wel in een dubbel met een andere
          dame.
        </p>
        <Example>
          op <Chip rank="7" suit="♠" /> mag <Chip rank="D" suit="♠" /> als{" "}
          <Chip rank="6" suit="♠" /> of <Chip rank="8" suit="♠" />, maar op{" "}
          <Chip rank="7" suit="♥" /> niet. Op <Chip rank="5" suit="♣" /> mag{" "}
          <Chip rank="6" suit="♣" />
          <Chip rank="7" suit="♣" />
          <Chip rank="D" suit="♣" />
          <Chip rank="9" suit="♣" /> (de dame is dan <Chip rank="8" suit="♣" />
          ), maar <Chip rank="6" suit="♥" />
          <Chip rank="7" suit="♥" />
          <Chip rank="D" suit="♠" />
          <Chip rank="9" suit="♥" /> mag niet.
        </Example>
        <Example>
          op <Chip rank="B" suit="♠" /> mag <Chip rank="D" suit="♠" />
          <Chip rank="H" suit="♠" />
          <Chip rank="A" suit="♠" />, en ook <Chip rank="D" suit="♠" />
          <Chip rank="D" suit="♦" /> (twee echte dames). Maar{" "}
          <Chip rank="D" suit="♠" />
          <Chip rank="H" suit="♦" />
          <Chip rank="A" suit="♦" /> mag niet: dan zou de dame{" "}
          <Chip rank="H" suit="♠" /> zijn en met een dubbel naar ruiten
          wisselen.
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
        <p>
          Elke oma die na het spel meer strafpunten heeft dan jij, heb je
          verslagen. Versla ze alle vier: één voor één, of met meer tegelijk aan
          tafel. Tegen één oma speelt ze op haar eigen niveau: Janine makkelijk,
          Lilianne gemiddeld, Annie moeilijk en Lut als grootmeester, de
          eindbaas. Speel je met meer oma's tegelijk, dan kies je zelf hoe goed
          ze spelen. Bij <em>Samen spelen</em> kiest wie de tafel opent hoe goed
          de oma's aan die tafel spelen. Ze zien alleen hun eigen kaarten, net
          als jij: de kaarten worden eerlijk gedeeld, dus geluk speelt altijd
          mee.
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
            1 punt, <Chip rank="5" suit="♠" /> = 5 punten,{" "}
            <Chip rank="10" suit="♠" /> = 10 punten. Ook{" "}
            <Chip rank="B" suit="♠" />, <Chip rank="D" suit="♠" /> en{" "}
            <Chip rank="H" suit="♠" /> tellen elk voor 10 punten.
          </li>
          <li>
            Heb je 2 of meer schoppen, dan verdubbelt je totaal voor elke
            schoppen vanaf de tweede.
          </li>
          <li>
            Eén ronde kost je nooit meer dan <strong>50 strafpunten</strong>,
            ook niet met veel schoppen. Zo beslist één slechte hand het spel
            niet.
          </li>
        </ol>
        <table className="w-full overflow-hidden rounded-lg text-sm">
          <thead className="bg-mat text-cream">
            <tr>
              <th className="px-3 py-2 text-left font-semibold">
                Schoppen in je hand
              </th>
              <th className="px-3 py-2 text-right font-semibold">Je totaal</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink/10 bg-beermat/70">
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
        <Example>
          je houdt <Chip rank="A" suit="♠" />
          <Chip rank="2" suit="♠" />
          <Chip rank="3" suit="♠" />
          <Chip rank="4" suit="♠" /> over. Dat is 1 + 2 + 3 + 4 = 10 punten, met
          4 schoppen × 8 = 80, maar meer dan 50 strafpunten kan niet: je krijgt
          er 50.
        </Example>
      </Section>
    </div>
  );
}

interface RulesDialogProps {
  open: boolean;
  onClose: () => void;
  backLabel?: string;
}

/** The rules of the game in a modal the player can open from the HUD. */
export function RulesDialog({ open, onClose, backLabel }: RulesDialogProps) {
  return (
    <PaperDialog
      open={open}
      onClose={onClose}
      title="Spelregels"
      closeLabel="Spelregels sluiten"
      backLabel={backLabel}
    >
      <RulesContent />
    </PaperDialog>
  );
}
