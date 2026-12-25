import {
  type Action,
  type Build,
  builtBy,
  type GameView,
  type KnownCard,
  type MoveProblem,
  mySituation,
  numberOf,
  type PotView,
  stacksOf,
} from "@lutgarden/wippen";
import { cardName } from "../../game/cardNames";
import { myHand } from "../../game/wippen/choice";
import { cardsWord } from "../HudBits";

/** What Wippen says to the player, as plain text, tested. */

/** "wip" or "2 wips". */
export const wipsWord = (count: number) =>
  `${count} ${count === 1 ? "wip" : "wips"}`;

/** What a build is, in one breath: "bouw voor 7", "dubbele bouw voor 7". */
export const buildName = ({ value, double }: Build) =>
  `${double ? "dubbele " : ""}bouw voor ${value}`;

/** What the button for a move says: exactly what happens when you press it. */
export function moveLabel(view: GameView, action: Action): string {
  if (action.type === "lay") return "Leg in de pot";
  if (action.type === "take") return `Neem ${cardsWord(action.potIds.length)}`;
  const now = mySituation(view);
  const built = now && builtBy(now, action);
  if (built?.raised) return `Bouw boven tot ${action.value}`;
  const joins = view.pot.some(
    (s) =>
      s.build?.value === action.value &&
      s.cards.some((c) => action.potIds.includes(c.id)),
  );
  return (built?.groups ?? 1) > 1 || joins
    ? `Bouw dubbel voor ${action.value}`
    : `Bouw voor ${action.value}`;
}

/** What your card and these stacks add up to, when that is a build you lack the card for. */
function missingFor(view: GameView, action: Action): number | null {
  if (action.type !== "take") return null;
  const hand = myHand(view);
  const card = hand.find((c) => c.id === action.cardId);
  const stacks = stacksOf(view.pot, action.potIds);
  const mine = card && numberOf(card.face);
  if (!stacks || !mine) return null;
  let sum = mine;
  for (const { build, cards } of stacks) {
    const worth = build ? build.value : cards[0] && numberOf(cards[0].face);
    if (!worth || build?.double) return null;
    sum += worth;
  }
  const held = hand.some((c) => c.id !== card.id && c.face.rank === sum);
  return sum <= 10 && !held ? sum : null;
}

/** The build of yours that would be left without its card. */
function strandedBuild(view: GameView, action: Action): Build | null {
  const rest = myHand(view).filter((c) => c.id !== action.cardId);
  const used = action.type === "lay" ? [] : action.potIds;
  const stack = view.pot.find(
    ({ build, cards }) =>
      build?.owner === view.me &&
      !cards.some((c) => used.includes(c.id)) &&
      !rest.some((c) => c.face.rank === build.value),
  );
  return stack?.build ?? null;
}

/** Why your move isn't allowed. It never says which cards you could have played instead. */
export function refusalText(
  view: GameView,
  action: Action,
  problem: MoveProblem,
): string {
  switch (problem) {
    case "unknown-card":
      return "Die kaart ligt er niet meer. Kies opnieuw.";
    case "no-match": {
      const sum = missingFor(view, action);
      const reason =
        "Die kaarten zijn samen niet evenveel waard als jouw kaart.";
      return sum
        ? `${reason} Om voor ${sum} te bouwen, moet je zelf nog een ${sum} in je hand hebben.`
        : reason;
    }
    case "face-count":
      return "Met een boer, dame of heer neem je één gelijke kaart. Liggen er drie open, dan neem je ze alle drie.";
    case "no-card-for-build":
      return "Je bouwt alleen voor een kaart die je nog in je hand hebt.";
    case "double-is-fixed":
      return "Op een dubbele bouw kan je niet meer bovenbouwen.";
    case "faces-dont-build":
      return "Met een boer, dame of heer kan je niet bouwen.";
    case "keep-for-build": {
      const value = strandedBuild(view, action)?.value;
      return value
        ? `Jouw bouw voor ${value} ligt nog in de pot: hou je laatste ${value} in je hand.`
        : "Die kaart heb je nog nodig voor je bouw.";
    }
    case "must-take":
      return "Je kan nog iets nemen. Een kaart in de pot leggen mag alleen als geen enkele kaart iets kan nemen.";
  }
}

/** A stack in the pot for who can't see the table: "ruiten 4", "dubbele bouw voor 7 (…)". */
export function stackName({ build, cards }: PotView): string {
  const names = cards.map((c: KnownCard) => cardName(c.face)).join(", ");
  return build ? `${buildName(build)} (${names})` : names;
}
