# Card-game hub and Presidenten: plan

Turning Lutgarden from one game (Lutgarde) into a café with several card games, starting with
Presidenten. Phases 1, 3, 4 and 5 are built on `feat/presidenten` (Presidenten plays against
the grandmothers); phases 2, 6 and 7 are still to do.

## What players see

- **The menu becomes the bar.** The home screen first asks which game: *Lutgarde* or
  *Presidenten*, each with one line on what it is and its own rules. The grandmothers stay the
  same four people in every game, each at her own level.
- **Every game has its own address.** `/lutgarde` and `/presidenten`; `/` opens the choice.
  Existing `/t/KLAVR` links keep working: a table knows its own game.
- **Playing together works for every game.** Opening a table starts with the game. Codes,
  the hourglass, votes and grandmothers filling in stay exactly as they are.
- **Saves stay apart.** Each game keeps its own saved game and its own "beaten" grandmothers.
  An existing Lutgarde save carries over.

## Presidenten: the rules we build

The base rules from the Dutch Wikipedia page
([Presidenten (kaartspel)](https://nl.wikipedia.org/wiki/Presidenten_(kaartspel))), without
its variants. Variants can come later as settings, the way Lutgarde has *Makkelijk* and
*Standaard*.

- **Players and deal.** 3 to 5 players (the app offers 3 or 4: you and two or three
  grandmothers). The whole deck of 52 is dealt; leftover cards go to the players with the
  fewest 2s.
- **Ranks.** 3 low, then 4 … 10, B, D, H, A. Suits don't matter.
- **The 2 is wild** (*combinatiekaart*): it joins any cards and counts as their rank. Only 2s
  count as aces.
- **A trick.** The leader plays one or more cards of the same rank. Each next player plays the
  same number of cards of an equal or higher rank, or passes.
- **Passing is final** for the rest of the trick. When everyone else has passed, the pile is
  cleared and the last player to play leads; if that player is out, the next player still in.
- **Going out.** Players go out one by one until one is left. Titles: with 3 players
  *president*, *burger*, *foet*; with 4 *president*, *vicepresident*, *vicefoet*, *foet*; with 5
  a *burger* in the middle.
- **Exchange** from the second round, automatic: the foet gives the two best cards (2s best)
  to the president and gets the president's two worst; vicefoet and vicepresident swap one.
- **Who starts.** Round 1: the player with the most 3s. Later rounds: the foet, who also deals.
- **Score and end.** Each round the first out gets (players − 1) points, down to 0 for the
  foet. The match ends after the round in which someone reaches 10 points; the most points
  wins. (Wikipedia gives no scoring; this is our choice.)

Variants for later, from the same page: a round may not end on a 2, four of a kind reverses
the order (*revolutie*), the 10 as *aflegkaart* that clears the pile.

## How it's built

```
packages/cards/        new: Card, Suit, Rank, standardDeck, random (moved out of engine)
packages/engine/       Lutgarde rules, unchanged apart from importing from cards
packages/presidenten/  new: Presidenten rules and bot, pure TypeScript with tests
packages/table/        table logic, now generic over a GameModule
apps/tables/           the Worker, picks the module from the table's game
apps/game/             a game choice, a router, and a per-game HUD, layout and rules
```

### The game interface

Each game is a module the table and the app can drive without knowing its rules. In
`packages/table` (or a small `packages/game-kit`):

```ts
interface GameModule<State, Action, View, Options> {
  id: "lutgarde" | "presidenten";
  seats: { min: number; max: number };
  create(options: Options, seed: number): State;
  apply(state: State, player: number, action: Action): ApplyResult<State>;
  timeOut(state: State, player: number): ApplyResult<State>;
  nextRound(state: State): State;
  view(state: State, player: number): View;
  bot(view: View, options: { strength: Strength }): Action | null;
  parseAction(value: unknown): Action | null;
  currentPlayer(state: State): number | null;
  phase(state: State): "playing" | "round-over" | "match-over";
}
```

Lutgarde's existing functions fill this in almost directly (`createGame`, `applyAction`,
`timeOut`, `startNextRound`, `viewFor`, `chooseAction`). The bot strengths (`easy` … `master`)
stay shared, so each grandmother keeps her level in every game.

### Presidenten engine

Same rules as `packages/engine`: pure, seeded, error codes not text, the UI sees only
`view(state, player)`.

- `types.ts`: state with hands, the pile (`{ player, cards }[]`), who passed this trick, the
  finishing order, the exchange phase, places from last round, scores.
- `ranks.ts`: rank order 3 … 2 (`power(rank)`), separate from Lutgarde's wrapping ranks.
- `game.ts`: `createGame`, `applyAction` (`play`, `pass`, `give` during the exchange),
  `timeOut` (pass; during the exchange, give the lowest cards), `startNextRound`, `viewFor`.
- `bot.ts`, four strengths:
  - *easy*: lowest legal play, passes at random.
  - *medium*: plays from the bottom up, keeps pairs together, saves 2s.
  - *hard*: counts cards played, passes to keep sets intact, plays 2s and aces to win the lead
    when that empties the hand faster.
  - *master*: plans how many leads the hand needs (number of separate sets) and plays the
    trick to win the lead exactly when it can then go out; guesses what's left in other hands.
- Tests for every rule above, and a bot test where *master* beats *easy* clearly over a few
  hundred seeded games.

### Table and server

- `TableState` gets `game: "lutgarde" | "presidenten"` and stores the state as the module's
  `State`. `newTable` takes the game; `reduce`, `viewOf` and the bot turn call the module
  instead of `@lutgarden/engine` directly.
- `TableView.game` becomes `{ id, view }`. The protocol's `action` message goes through the
  module's `parseAction`.
- Seat limits come from the module (Presidenten allows 5 chairs).
- Tables that already exist have no `game` and read as `"lutgarde"`.
- The Worker needs no other change: it already just runs `reduce`.

### App

- **Routing.** A small router (or `history` by hand: three routes) for `/`, `/lutgarde`,
  `/presidenten` and `/t/:code`. Add the routes to the Vercel rewrites.
- **Store.** `store.ts` splits into a shared part (screen, mode, settings, table connection)
  and a per-game part. Each game has its own `useXGame` store or one store keyed by game.
- **Layout.** `layout()` becomes per game: Lutgarde keeps its draw and discard piles;
  Presidenten has one pile in the middle where each play lies slightly on top of the last, and
  a cleared pile slides off to the side. `Card3D`, `CardPose`, `Seat`, `stackPose`,
  `handOrder` and `seatsOf` stay shared.
- **Choreography.** Deal and gather become per game (Presidenten deals the whole deck, one by
  one, and has the exchange animation: two cards sliding between two seats).
- **HUD.** `Hud.tsx` is Lutgarde's. Presidenten gets its own: select cards, *Leg*, *Pas*, the
  place of each player once out, and the exchange step (*Geef deze twee*). Shared bits (turn
  marker, hourglass, settings, sound, table notices) move into small components first.
- **Rules and hints.** `RulesDialog` takes the game; Presidenten gets its own rules and
  examples. `JumpReason` and `cardOverview` stay Lutgarde's.
- **Saves.** `save.ts` keys by game (`lutgarden:save:lutgarde`, `…:presidenten`); the old key
  is read once as Lutgarde.
- **Site and README.** The Lab entry and README describe the café with two games; new
  screenshots.

## Phases

Each phase is its own branch and leaves the live game working.

1. **Shared card package.** Move Card, Suit, Rank, deck and random into `packages/cards`.
   No behaviour change; all tests stay green.
2. **Game interface, Lutgarde only.** Add `GameModule`, wrap Lutgarde in it, make the table
   package and Worker generic, add `game` to tables. Check in the browser that playing alone
   and together still works, including an open table from before the change.
3. **Presidenten engine and bot.** `packages/presidenten` with tests. No UI yet. Settle the
   open questions above first.
4. **App made generic.** Router, store split, per-game layout and choreography, HUD split into
   shared pieces and `LutgardeHud`. Lutgarde still the only game; it must look and play the same.
5. **Presidenten in the app.** Its layout, HUD, exchange, rules dialog, saves and the game
   choice on the home screen. Check it on desktop and mobile.
6. **Presidenten together.** Open a Presidenten table, 3 to 5 chairs, grandmothers filling in.
7. **Readme, screenshots, Lab entry.** Then release.

**As built (phases 4 and 5).** Lighter than planned: no store split. The 3D table reads a
`TableSource` (`apps/game/src/scene/tableSource.ts`) that each game fills in; Presidenten
maps its view onto Lutgarde's places (cleared tricks on the draw pile's spot, the trick on the
discard pile), so layout and choreography stay as they are. Presidenten has its own store,
bots hook, HUD and rules in `apps/game/src/game/presidenten/` and `apps/game/src/ui/`; the
HUD pieces both games use are in `ui/HudBits.tsx`. `game/hub.ts` keeps the chosen game and
the address. Playing together stays Lutgarde-only until phases 2 and 6.

Phases 1 and 2 are the riskiest for what's live, so they come before anything new; 3 can run
alongside 2 since it touches only its own package.
