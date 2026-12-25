import { PaperDialog } from "../PaperDialog";
import { AnimalTable, Cards, Example, List, Section, Steps } from "./RulesBits";

function Auctions() {
  return (
    <>
      <Section title="Een dier veilen">
        <Steps>
          <li>
            Je draait de bovenste dierkaart om. Jij bent nu de veilingmeester en
            biedt zelf niet mee.
          </li>
          <li>
            De anderen bieden om de beurt, met de klok mee. Een bod is een
            veelvoud van 10 en ligt hoger dan het vorige.
          </li>
          <li>
            Wil je niet hoger, dan pas je. Je doet dan niet meer mee in deze
            veiling.
          </li>
          <li>
            Blijft er één bieder over, dan beslist de veilingmeester: verkopen
            of zelf kopen.
          </li>
        </Steps>
        <List>
          <li>
            <strong>Verkopen:</strong> de hoogste bieder krijgt het dier en
            betaalt de veilingmeester.
          </li>
          <li>
            <strong>Zelf kopen</strong> (het kooprecht): de veilingmeester houdt
            het dier en betaalt het bod aan de hoogste bieder. Dat kan alleen
            met genoeg geld.
          </li>
          <li>Biedt niemand, dan krijgt de veilingmeester het dier gratis.</li>
        </List>
      </Section>

      <Section title="Betalen zonder wisselgeld">
        <p>
          Je krijgt nooit geld terug. Kan je niet gepast betalen, dan betaal je
          te veel.
        </p>
        <Example>
          <p>Je kocht een hond voor 70 en je hebt deze kaarten:</p>
          <Cards cards={[50, 50, 10, 0]} />
          <p>Je legt 50 en 50. Dat is 30 te veel, en die ben je kwijt.</p>
        </Example>
      </Section>

      <Section title="Meer bieden dan je hebt">
        <p>
          Dat mag, maar het is gevaarlijk. Moet je betalen en lukt dat niet, dan
          ziet iedereen hoeveel geld je hebt en begint de veiling opnieuw. In
          die nieuwe veiling kan je niet meer bieden dan je hebt.
        </p>
      </Section>

      <Section title="De ezel brengt geld">
        <p>
          Komt er een ezel boven, dan krijgt iedereen eerst geld van de bank.
          Daarna wordt de ezel geveild zoals elk ander dier.
        </p>
        <Cards
          cards={["donkey", 50, 100, 200, 500]}
          caption="50 bij de eerste ezel, dan 100, dan 200, en 500 bij de vierde."
        />
      </Section>
    </>
  );
}

function Trades() {
  return (
    <>
      <Section title="Koehandel">
        <p>
          Heb jij een dier dat iemand anders ook heeft, dan kan je op jouw beurt
          dat dier proberen te kopen, met een verborgen bod.
        </p>
        <Steps>
          <li>
            Je kiest het dier en de speler, en legt een of meer geldkaarten
            gesloten op tafel. De ander ziet hoeveel kaarten er liggen, maar
            niet hoeveel ze waard zijn.
          </li>
          <li>
            De ander neemt je geld aan en geeft je het dier, of legt een
            gesloten tegenbod.
          </li>
          <li>
            Bij een tegenbod wisselen jullie het geld. Wie het meest bood,
            krijgt het dier. Wat je van de ander kreeg, hou je.
          </li>
        </Steps>
        <p>Alleen jullie twee zien de bedragen.</p>
        <Example>
          <p>
            Jij en Annie hebben elk één koe. Jij biedt 100, met twee kaarten van
            0 erbij om het duurder te laten lijken. Annie ziet alleen dit:
          </p>
          <Cards cards={["money-back", "money-back", "money-back"]} />
          <p>Ze gelooft het niet en legt een tegenbod van 110:</p>
          <Cards cards={[50, 50, 10]} />
          <p>
            Annie bood het meest en krijgt jouw koe. Jij houdt haar 110, zij
            houdt jouw 100.
          </p>
        </Example>
        <Example>
          <p>De volgende keer leg je dit, zonder te blozen:</p>
          <Cards cards={[0, 0, 10]} />
          <p>
            Annie denkt dat er veel ligt en neemt het aan. Je hebt een koe voor
            10.
          </p>
        </Example>
      </Section>

      <Section title="Evenveel geboden">
        <p>
          Zijn bod en tegenbod gelijk, dan wisselen jullie het geld en doet wie
          begon een nieuw bod op hetzelfde dier. Is het daarna weer gelijk, dan
          krijgt wie begon het dier.
        </p>
      </Section>

      <Section title="De grote klapper">
        <p>
          Hebben jullie allebei twee dezelfde dieren, dan gaat de koehandel
          altijd over twee dieren tegelijk. De winnaar heeft meteen het kwartet.
        </p>
        <Cards cards={["pig", "pig", "pig", "pig"]} />
      </Section>
    </>
  );
}

function Ending() {
  return (
    <>
      <Section title="Als de stapel op is">
        <p>
          Dan wordt er niet meer geveild, alleen nog gehandeld. Op je beurt moet
          je een koehandel beginnen. Heb je alleen volledige kwartetten of geen
          dieren, dan word je overgeslagen.
        </p>
      </Section>

      <Section title="Einde en punten">
        <p>
          Het spel is uit als alle kwartetten volledig zijn. Tel de waarde van
          je kwartetten op en doe dat maal het aantal kwartetten. Je geld telt
          niet meer mee.
        </p>
        <Example>
          <Cards cards={["goose", "goat", "cow"]} />
          <p>
            Een kwartet ganzen, een kwartet geiten en een kwartet koeien: 40 +
            350 + 800 = 1190. Maal 3 kwartetten is dat{" "}
            <strong>3570 punten</strong>. Alleen een kwartet paarden is 1000
            punten.
          </p>
        </Example>
        <p>Wie de meeste punten heeft, wint.</p>
      </Section>

      <Section title="Het vluggertje">
        <p>
          Voor een korter spel kies je het vluggertje. Dan worden er telkens
          twee dieren samen geveild, voor één prijs. De andere regels blijven
          gelijk.
        </p>
      </Section>

      <Section title="Anders dan aan een echte tafel">
        <List>
          <li>
            Aan een echte tafel roept iedereen zijn bod door elkaar. Hier gaat
            het bieden om de beurt.
          </li>
          <li>Het lot bepaalt wie begint.</li>
          <li>
            Het spel deelt het geld van de ezel uit en telt de punten voor je.
          </li>
          <li>
            Speel je op Makkelijk, dan zie je hoeveel geld iedereen heeft, voor
            zover je dat kan weten.
          </li>
          <li>
            Speel je samen en is je zandloper leeg, dan doet de tafel een gewone
            zet voor je.
          </li>
        </List>
      </Section>
    </>
  );
}

function RulesContent() {
  return (
    <div className="space-y-6 text-[15px] leading-relaxed">
      <Section title="Het doel">
        <p>
          Verzamel <strong>kwartetten</strong>: vier dezelfde dieren. Je koopt
          ze op de veiling of haalt ze bij een ander met een koehandel. Alleen
          volledige kwartetten tellen, en hoe meer je er hebt, hoe meer ze samen
          waard zijn.
        </p>
      </Section>

      <Section title="De dieren">
        <p>
          Er zijn tien soorten, van elk vier kaarten. Dit is een volledig
          kwartet waard:
        </p>
        <AnimalTable />
      </Section>

      <Section title="Start van het spel">
        <p>
          Je speelt met 3 tot 5 spelers. De 40 dierkaarten liggen gesloten op
          een stapel. Iedereen begint met 90 aan geld:
        </p>
        <Cards
          cards={[0, 0, 10, 10, 10, 10, 50]}
          caption="De kaarten van 0 zijn niets waard. Je gebruikt ze om te bluffen."
        />
        <p>
          De dieren die je wint, liggen open voor je. Je geld hou je verborgen.
        </p>
      </Section>

      <Section title="Jouw beurt">
        <p>Je kiest één van deze twee:</p>
        <List>
          <li>
            <strong>Veilen:</strong> je veilt de bovenste dierkaart van de
            stapel.
          </li>
          <li>
            <strong>Koehandel:</strong> je biedt een andere speler geld voor een
            dier dat jullie allebei hebben.
          </li>
        </List>
        <p>Daarna is de volgende speler aan de beurt, met de klok mee.</p>
      </Section>

      <Auctions />
      <Trades />
      <Ending />

      <p className="border-t border-ink/10 pt-3 text-sm text-ink/70">
        Koehandel is een spel van Rüdiger Koltze, uitgegeven door Ravensburger.
        Dit is onze eigen versie voor onder vrienden, met eigen tekeningen.
      </p>
    </div>
  );
}

/** The rules of Koehandel as this game plays them, in our own words. */
export function KoehandelRules({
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
      title="Spelregels Koehandel"
      closeLabel="Spelregels sluiten"
      backLabel={backLabel}
    >
      {/* The pictures are only drawn once somebody opens the rules. */}
      {open && <RulesContent />}
    </PaperDialog>
  );
}
