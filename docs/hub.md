# The café: several card games

Lutgarden is a café with two card games: **Lutgarde** and **Koehandel**. You
play each of them against the grandmothers, or together with friends at a table. This is how the
games fit in, which rules we build, and what to do to add a third.

## What players see

- **The home screen is the bar.** At `/` every game is on the chalkboard, with one line on what
  you do in it. The grandmothers are the same four people in every game, each at her own level.
- **Every game has its own address:** `/lutgarde` and `/koehandel`, with its own
  menu and rules.
- **Playing together works for every game.** Whoever opens a table chooses the game, and can
  change it in the waiting room. Invite codes, the hourglass, votes and grandmothers filling in
  work the same everywhere (see [multiplayer.md](multiplayer.md)). A link such as `/t/KLAVR` says
  nothing about the game: the table knows.
- **Saves stay apart.** Each game keeps its own saved game and its own list of grandmothers you
  have beaten.

| | Chairs at a table | Against the grandmothers | Length |
|---|---|---|---|
| Lutgarde | 2 to 4 | one to three | rounds, until someone has 100 penalty points |
| Koehandel | 3 to 5 | two to four | one long match, with a shorter version |

## Koehandel: the rules we build

After the card game by Rüdiger Koltze (Ravensburger). The rules are in `packages/koehandel`; the
pictures and texts are our own.

- **Cards.** Forty animals: ten kinds, four of each. A complete quartet is worth 10 (rooster), 40
  (goose), 90 (cat), 160 (dog), 250 (sheep), 350 (goat), 500 (donkey), 650 (pig), 800 (cow) or
  1000 (horse). And 55 money cards: 0, 10, 50, 100, 200 and 500.
- **Start.** Everyone gets two 0s, four 10s and a 50. Money is hidden, animals lie open.
- **A turn** is one of two things: auction the top animal, or offer someone a trade
  (*koehandel*) for an animal you both have.
- **Auction.** The others bid; the auctioneer doesn't. The highest bidder gets the animal and pays
  the auctioneer, unless the auctioneer uses the right to buy: then they pay that amount to the
  highest bidder and keep the animal. When nobody bids, the auctioneer has it for free.
- **No change.** Who can't pay exactly pays more. Who bid more than they have shows all their
  money, and the auction is done over.
- **Donkeys.** Each donkey that turns up gives everyone money from the bank before it is
  auctioned: 50, 100, 200 and then 500.
- **Trade.** The challenger lays money cards face down. The other takes them unseen and hands over
  the animal, or lays a hidden offer of their own: then the money changes hands, and whoever
  offered most gets the animal. When both have two of that animal it goes for two at once,
  otherwise for one. After equal offers the challenger offers again; equal a second time, and the
  challenger gets the animal for nothing.
- **When the pile is empty** you have to trade. Who only has complete quartets is skipped.
- **The end** comes when every quartet is complete. Your score is the value of your quartets
  together, times how many you have. Money is worth nothing by then.
- **Quick game.** Two animals at a time under the hammer.

### What a computer version has to decide

The printed rules leave some things to the people at the table. Our choices:

- **Bidding goes around the table**, from the auctioneer's left, in steps of 10 or more. A pass is
  final for that auction. So nobody has to be the fastest to click, and the hourglass and the
  grandmothers work as in the other games.
- **You may bid more than you have**, up to all the money in the game (4700): bluffing is allowed.
  Whoever is caught can bid no more than what they showed when that auction is done over.
- **The right to buy** is only there for who can pay.
- **An offer is one card or more.** Laying down nothing is only for who has no money at all.
- **Paying:** you pick the cards yourself; the game suggests the cheapest way.
- **What you can know, you may look up.** Everyone sees what is paid in an auction, but only the
  two who trade see those amounts. The game keeps for every player what they could know of the
  others' money, and marks where a trade made it a guess. On *Makkelijk* it is shown.
- **The draw decides who starts**, and the turn goes clockwise.
- **Too late at a table:** the table does the most ordinary thing. It auctions, passes, sells, pays
  as cheaply as it can, accepts an offer, and offers its lowest card where an offer is due.

## How it's built

```
packages/cards/        Card, Suit, Rank, a deck and the seeded random generator
packages/engine/       Lutgarde: rules and grandmothers
packages/koehandel/    Koehandel: rules and grandmothers, with its own animals and money
packages/table/        a table for playing together, for every game (a GameModule per game)
apps/tables/           the table server: a Worker that runs packages/table
apps/game/             the hub, and per game a store, a HUD, a rules dialog and its place in 3D
```

Every game is a package of its own, with the same few pure functions on a plain JSON state:
`createGame`, `applyAction`, `timeOut`, `viewFor` and `chooseAction` (and `startNextRound` where
there are rounds). They return codes, never text, and nobody but the table server and the game's
own store ever sees more than `viewFor`. The bot strengths (`easy` … `master`) are shared, so each
grandmother keeps her level in every game.

### At a table: `GameModule`

`packages/table` knows no rules. For each game it has a module (`src/modules/`) that fills in
the `GameModule` interface from `src/module.ts`:

- `create`, `again` (another match for the same chairs, seeded by the old game's hidden random
  state), `nextRound`;
- `apply`, `timeOut`, `view`, `bot`;
- `currentPlayer` and `phase`, so the table knows who the hourglass is for and when a round or
  the match is over. Koehandel goes from playing straight to *match-over*: it has no next round;
- `parseAction`, which builds a move out of a message, checked field by field;
- `dealMs`, `settleMs` and `thinkMs`: how long the cards are dealt, how long those of the last
  move need to lie still, and how long a grandmother thinks. A bid takes her 1.1 seconds, a choice
  or an answer 2, laying cards 1.6.

What goes over the line:

- `NewTable` has `game` and `quick`. `TableView` is a union on `gameId`, and `game` is that game's
  own view.
- A message with a move doesn't say which game it is for. `parseClientMessage` lets through any
  well-formed move of any game; the table then refuses one that isn't its own game's.
- The host may change the game in the waiting room. The number of chairs moves to the nearest that
  the new game has and everyone fits on; when there are too many people for it, the table answers
  `seats-taken`.
- A game starts with at least its smallest number of chairs taken, by people or grandmothers.

### Old tables and old browsers

The game and the table server are deployed apart, so both keep understanding the other's older
version:

- A stored table without `gameId` plays Lutgarde, and one without `quick` the full game. It goes on
  mid-game.
- A client that sends no `game` opens a Lutgarde table, and reads `table.game` as before. Everything
  new in the view is an addition.
- An older server knows nothing of other games and opens a Lutgarde table instead. So **deploy
  `apps/tables` first**, then the game.

### In the app

- **Where you are** in the café, and its address, is in `apps/game/src/game/hub.ts`.
- **Stores.** `store.ts` has what every game shares (the screen, sitting at a table) and Lutgarde;
  Koehandel has its own store in `game/koehandel/`.
  Each shows either your own game or your view of the table's game.
- **The 3D table** reads a `TableSource` (`scene/tableSource.ts`) that each game fills in.
- **HUD and rules** are per game; the pieces they share are in `ui/HudBits.tsx`.

## Adding a game

1. A package with the rules, the grandmothers and tests, like `packages/koehandel`.
2. Its id, chairs and types in `packages/table/src/games.ts`, and a module in `src/modules/`. The
   tests in `games.test.ts` run for every game in the list.
3. In the app: a store, a `TableSource`, a HUD, a rules dialog, and its line on the home screen.
4. Its address in `apps/game/vercel.json`.

## Still to do

- New screenshots for the README and a new text for the Lab entry, with both games.
- Deploying: the table server first, then the game.
