import {
  applyAction,
  type Card,
  type CardId,
  createGame,
  type GameState,
  isJoker,
  isValidSequence,
  sameCard,
  standardDeck,
  turnOptions,
} from "@lutgarden/engine";
import { describe, expect, it } from "vitest";
import {
  card,
  forcedCards,
  penaltyCards,
  RULE_EXAMPLES,
  type RuleMove,
} from "./ruleExamples";

/** A two-player game where it is your turn with the example's hand and table card. */
function tableFor(m: RuleMove): GameState {
  const base = createGame({ seed: 1, playerNames: ["Jij", "Oma"] });
  const cards: Record<CardId, Card> = {};
  let n = 0;
  const add = (c: Card) => {
    const id = `x${n++}`;
    cards[id] = c;
    return id;
  };
  const used = [m.top, ...m.hand];
  const rest = standardDeck().filter((c) => !used.some((u) => sameCard(u, c)));
  const hand = m.hand.map(add);
  const discardPile = [add(m.top)];
  const opponent = rest.slice(0, 7).map(add);
  const drawPile = rest.slice(7).map(add);
  return {
    ...base,
    cards,
    players: [
      { name: "Jij", hand },
      { name: "Oma", hand: opponent },
    ],
    discardPile,
    drawPile,
    phase: "playing",
    current: 0,
  };
}

function idOf(state: GameState, c: Card): CardId {
  const id = state.players[0]?.hand.find((h) => {
    const held = state.cards[h];
    return held !== undefined && sameCard(held, c);
  });
  if (!id) throw new Error(`Not in hand: ${c.rank} ${c.suit}`);
  return id;
}

const SUIT_ORDER = { hearts: 0, clubs: 1, diamonds: 2, spades: 3 };

describe("the examples in the rules", () => {
  for (const [name, m] of Object.entries(RULE_EXAMPLES)) {
    describe(name, () => {
      it("plays cards from the hand, each once", () => {
        for (const c of m.play) {
          expect(m.hand.filter((h) => sameCard(h, c))).toHaveLength(1);
        }
      });

      it("shows the hand sorted by suit, like the game", () => {
        const sorted = [...m.hand].sort(
          (a, b) => SUIT_ORDER[a.suit] - SUIT_ORDER[b.suit] || a.rank - b.rank,
        );
        expect(m.hand).toEqual(sorted);
      });

      if (m.wrong !== null) {
        const wrong = m.wrong;
        it("is refused by the engine from the crossed card on", () => {
          expect(isValidSequence(m.top, m.play)).toBe(false);
          for (let n = 1; n <= m.play.length; n++) {
            expect(isValidSequence(m.top, m.play.slice(0, n))).toBe(n <= wrong);
          }
        });
        return;
      }

      it("is a legal move for the engine", () => {
        const state = tableFor(m);
        const options = turnOptions(state, 0);
        const [first] = m.play;
        if (!first) throw new Error("An example plays at least one card");

        const result = m.jump
          ? applyAction(state, 0, { type: "jump", cardId: idOf(state, first) })
          : applyAction(state, 0, {
              type: "play",
              cardIds: m.play.map((c) => idOf(state, c)),
            });

        expect(options.kind).toBe(m.jump ? "jump" : "play");
        expect(result.ok).toBe(true);
        if (!result.ok) return;
        const last = result.state.lastMove;
        expect(last?.drew).toBe(penaltyCards(m));
        expect(last?.forced?.count ?? 0).toBe(forcedCards(m));
      });

      if (m.standIn) {
        it("names a card the black queen can stand in for", () => {
          const standIn = m.standIn as Card;
          expect(m.play.filter(isJoker)).toHaveLength(1);
          const real = m.play.map((c) => (isJoker(c) ? standIn : c));
          expect(isValidSequence(m.top, real)).toBe(true);
        });
      }
    });
  }

  it("reads cards the way the rules write them", () => {
    expect(card("10♥")).toEqual({ suit: "hearts", rank: 10 });
    expect(card("D♠")).toEqual({ suit: "spades", rank: 12 });
    expect(() => card("X♣")).toThrow();
  });
});
