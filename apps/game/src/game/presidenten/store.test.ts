import {
  type Action,
  applyAction,
  chooseAction,
  createGame,
  type GameState,
  isWild,
  startNextRound,
  viewFor,
} from "@lutgarden/presidenten";
import { beforeEach, describe, expect, it } from "vitest";
import { pictureOf } from "./source";
import { usePresidenten } from "./store";

const store = () => usePresidenten.getState();

/** Plays the game on until `done`, with the bots in every chair. */
function playUntil(
  state: GameState,
  done: (state: GameState) => boolean,
): GameState {
  let s = state;
  while (!done(s)) {
    if (s.phase === "round-over") {
      s = startNextRound(s);
      continue;
    }
    const action = chooseAction(viewFor(s, s.current), { strength: "easy" });
    const result = action && applyAction(s, s.current, action);
    if (!result?.ok) throw new Error("the bot got stuck");
    s = result.state;
  }
  return s;
}

const table = () =>
  createGame({ seed: 7, playerNames: ["An", "Bea", "Cis", "Lut", "Annie"] });

describe("sorting your hand", () => {
  it("is up to you, every round again", () => {
    store().rematch();
    expect(store().sorted).toBe(false);
    store().sortHand();
    expect(store().sorted).toBe(true);
    store().rematch();
    expect(store().sorted).toBe(false);
  });

  it("lasts for the round at a table too", () => {
    const first = table();
    const show = (state: GameState) =>
      store().showTable(viewFor(state, 1), () => {});
    show(first);
    store().sortHand();
    const later = playUntil(first, (s) => s.turn > first.turn);
    show(later);
    expect(store().sorted).toBe(true);
    show(playUntil(later, (s) => s.round > first.round));
    expect(store().sorted).toBe(false);
    store().leaveTable();
  });
});

describe("Presidenten at a table", () => {
  const sent: Action[] = [];
  const send = (action: Action) => {
    sent.push(action);
  };
  const show = (state: GameState, me = 1) =>
    store().showTable(viewFor(state, me), send);

  beforeEach(() => {
    store().leaveTable();
    sent.length = 0;
  });

  it("shows the table's game, and your own again after leaving", () => {
    const own = store().state;
    const { dealId } = store();
    show(table());
    expect(store().remote).toBe(true);
    expect(store().view.players).toHaveLength(5);
    expect(store().view.me).toBe(1);
    expect(store().dealId).toBe(dealId + 1);
    expect(store().state).toBe(own);

    store().leaveTable();
    expect(store().remote).toBe(false);
    expect(store().state).toBe(own);
    expect(store().view).toEqual(viewFor(own, 0));
  });

  it("sends your move to the table instead of making it here", () => {
    const state = playUntil(table(), (s) => s.current === 1);
    show(state);
    // Not a 2, which can't go down alone.
    const card = store().view.players[1]?.hand.find(
      (c) => c.face && !isWild(c.face),
    )?.id as string;
    store().toggleCard(card);
    expect(store().selected).toEqual([card]);
    const pass = store().view.options.kind === "follow";
    if (pass) store().pass();
    else store().playSelection();
    expect(sent).toEqual([
      pass ? { type: "pass" } : { type: "play", cardIds: [card] },
    ]);
    expect(store().selected).toEqual([]);
    expect(store().view).toEqual(viewFor(state, 1));
  });

  it("keeps your choice while only the table around the game changes", () => {
    const state = playUntil(table(), (s) => s.current === 1);
    show(state);
    const { view, dealId } = store();
    store().toggleCard(view.players[1]?.hand[0]?.id as string);
    show(state);
    expect(store().selected).toHaveLength(1);
    expect(store().view).toBe(view);
    expect(store().dealId).toBe(dealId);
  });

  it("deals a new round, and shows the exchange once everyone gave", () => {
    const over = playUntil(table(), (s) => s.phase === "round-over");
    show(over);
    const { dealId } = store();

    const next = startNextRound(over);
    show(next);
    expect(store().view.phase).toBe("exchange");
    expect(store().dealId).toBe(dealId + 1);
    expect(store().exchangePending).toBe(false);
    expect(store().recent).toEqual([]);

    // The president gave; the vicepresident still has to.
    const half = playUntil(next, (s) => s.turn > next.turn);
    show(half);
    expect(store().exchangePending).toBe(false);
    const given = playUntil(half, (s) => s.phase === "playing");
    show(given);
    expect(store().exchangePending).toBe(true);
    const picture = pictureOf(store().view, true);
    expect(picture.drawPile).toHaveLength(6);
    expect(picture.players.flatMap((p) => p.hand)).toHaveLength(48);
    expect(pictureOf(store().view).drawPile).toEqual([]);

    show(playUntil(given, (s) => s.turn > given.turn));
    expect(store().dealId).toBe(dealId + 1);
    expect(store().exchangePending).toBe(false);
    expect(store().recent).toHaveLength(1);
  });

  it("lets the president choose no more cards than have to be given", () => {
    const over = playUntil(table(), (s) => s.phase === "round-over");
    const next = startNextRound(over);
    show(next, next.current);
    const hand = store().view.players[next.current]?.hand ?? [];
    const [a, b, c] = hand.map((h) => h.id) as [string, string, string];
    store().toggleCard(a);
    expect(store().playSelection()).toBe("illegal-move");
    expect(store().refused).toBe("wrong-count");
    store().toggleCard(b);
    store().toggleCard(c);
    expect(store().selected).toEqual([b, c]);
    expect(store().playSelection()).toBeNull();
    expect(sent).toEqual([{ type: "give", cardIds: [b, c] }]);
  });

  it("doesn't show the exchange again to someone who comes back halfway", () => {
    const over = playUntil(table(), (s) => s.phase === "round-over");
    const next = startNextRound(over);
    show(playUntil(next, (s) => s.phase === "playing"));
    expect(store().exchangePending).toBe(false);
  });

  it("shows a joker on the pile before the trick is put aside", () => {
    const played = playUntil(table(), (s) => {
      const move = s.lastMove;
      return move?.cleared === true && move.cards.length > 0;
    });
    const picture = pictureOf(viewFor(played, 1));
    expect(picture.discardPile).toEqual([]);
    expect(picture.shown).toEqual([picture.drawPile.at(-1)?.id]);
    expect(picture.drawPile.at(-1)?.face).toEqual(played.lastMove?.cards[0]);
    expect(picture.drawPile.slice(0, -1).every((c) => !c.face)).toBe(true);
  });

  it("deals another match at the same table, though it is round 1 again", () => {
    const over = playUntil(table(), (s) => s.phase === "match-over");
    show(over);
    const { dealId } = store();
    show(createGame({ seed: 8, playerNames: over.players.map((p) => p.name) }));
    expect(store().dealId).toBe(dealId + 1);
    expect(store().view.round).toBe(1);
  });
});
