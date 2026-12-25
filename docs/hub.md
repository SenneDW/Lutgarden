# The café: several card games

Lutgarden is a café with four card games: **Lutgarde**, **Presidenten**, **Koehandel** and
**Wippen**.
(Players see the first one under the name of the café, *Lutgarden*; in the code, its address and
these docs it is `lutgarde`, so the two don't get mixed up.) You
play each of them against the grandmothers, or together with friends at a table. This is how the
games fit in, which rules we build, and what to do to add another.

## What players see

- **The home screen is the bar.** At `/` every game is a box on the shelf behind the bar,
  printed like the box of a real game: its name, someone from its cards, one line on what you do in
  it, and a strip with the age, the number of players and the playing time. The ticket on the shelf
  says which grandmothers you beat, or that your last game is still there. On the bar lie the cards of the game you
  played last, with *Speel verder*. Pointing at a box lays that game's cards there. Next to them
  you open a table with friends or fill in their code. See [The hub](#the-hub).
- **A game's page welcomes you.** Its box stands in front of you, one of the grandmothers keeps a
  chair free, and the rules are there in short: the goal, your turn and what makes the game special.
  One press starts it: on a grandmother where one is enough, or on *Speel met …* where the table is
  filled already. The table with its mat only comes once you play.
- **The grandmothers** are the same four people in every game, each at her own level.
- **Every game has its own address:** `/lutgarde`, `/presidenten`, `/koehandel` and `/wippen`, with
  its own menu and rules.
- **Playing together works for every game.** Whoever opens a table chooses the game, and can
  change it in the waiting room. Invite codes, the hourglass, votes and grandmothers filling in
  work the same everywhere (see [multiplayer.md](multiplayer.md)). A link such as `/t/KLAVR` says
  nothing about the game: the table knows.
- **Saves stay apart.** Each game keeps its own saved game and its own list of grandmothers you
  have beaten.

| | Chairs at a table | Against the grandmothers | Length |
|---|---|---|---|
| Lutgarde | 2 to 4 | one to three | rounds, until someone has 100 penalty points |
| Presidenten | 3 to 5 | two or three | rounds, until someone has 10 points |
| Koehandel | 3 to 5 | two to four | one long match, with a shorter version |
| Wippen | 2 to 4 | one to three | rounds, until someone has 21 points |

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

## Presidenten: the rules we build

The rules of the Dutch Wikibooks page
([Kaartspel/Presidenten](https://nl.wikibooks.org/wiki/Kaartspel/Presidenten)). Variants can come
later as settings, the way Lutgarde has *Makkelijk* and *Standaard*.

- **Players and deal.** 3 to 5 players (3 or 4 against the grandmothers, up to 5 at a
  table with friends). The whole deck of 52 and two jokers is dealt; leftover cards go to the
  players with the fewest 2s.
- **Ranks.** 3 low, then 4 … 10, B, D, H, A. Suits don't matter.
- **The 2 is wild**: it only goes down with other cards and counts as their rank. Someone with
  nothing but 2s left may play them on their own, as aces.
- **The joker** beats everything, however many cards there are to beat, and is always played
  alone. Nothing beats it, so the trick is cleared at once and its player leads.
- **A trick.** The leader plays one or more cards of the same rank. Each next player plays at
  least as many cards of a higher rank (equal isn't enough) or a joker, or passes. So a pair of
  8s goes on a single 7, and then the next player needs at least two cards as well.
- **Passing is final** for the rest of the trick. When everyone else has passed, the pile is
  cleared and the last player to play leads; if that player is out, the next player still in.
- **Going out.** Players go out one by one until one is left. Titles: with 3 players
  *president*, *burger*, *grote stront*; with 4 *president*, *vicepresident*, *vicestront*, *grote stront*; with 5
  a *burger* in the middle.
- **Exchange** from the second round: the grote stront gives the two best cards (jokers, then 2s, then
  aces) to the president, who chooses which two go back; vicestront and vicepresident swap one the
  same way. Everyone gives at the same time: the president and the vicepresident choose before
  they see what they get. In the engine this is the phase `exchange`, with the action `give`.
- **Who starts.** Round 1: the player with the most 3s. Later rounds: the grote stront, who also deals.
- **Score and end.** Each round the first out gets (players − 1) points, down to 0 for the
  grote stront. The match ends after the round in which someone reaches 10 points; the most points
  wins.

Where the page leaves something open or we do it differently:

- It wants exactly as many cards as the last play. We let more cards beat fewer when they are
  higher, the way it is played here at home; [Pagat](https://www.pagat.com/climbing/president.html)
  lists it as a variation.
- It gives no scoring, no number of jokers and no first starter: the points, the two jokers and
  the most 3s are our choice. So is playing 2s alone when nothing else is left, because otherwise
  you could never get rid of them.
- It calls the last two *slaaf* and *stront*, and says the names differ; ours are *vicestront* and
  *grote stront* (`vicestront` and `stront` in the code).
- It has everyone change seats by title after each round. We don't: at our table a chair belongs
  to a person or a grandmother, and they would be hard to follow.

Variants for later, from Wikipedia
([Presidenten (kaartspel)](https://nl.wikipedia.org/wiki/Presidenten_(kaartspel))): a round may
not end on a 2, four of a kind reverses the order (*revolutie*), the 10 as *aflegkaart* that
clears the pile.

## Wippen: the rules we build

The rules of the Dutch Wikibooks page
([Kaartspel/Wippen](https://nl.wikibooks.org/wiki/Kaartspel/Wippen)). The rules are in
`packages/wippen`; the texts are our own.

- **Players and deal.** 2 to 4 players and the 52 cards. Everyone gets four cards, two at a time,
  and four lie open in the middle: the pot. When all hands are empty everyone gets four new ones,
  until the stock is gone; the pot gets no more. The player left of the dealer starts.
- **A turn** plays one card from your hand: take with it, build with it, or lay it in the pot.
- **Taking.** An ace is 1 and number cards are worth their number. You take cards of the same value,
  or cards that add up to it, as many groups at once as there are. A jack, queen or king takes one
  of the same rank, or all three when three lie open.
- **Building.** You put your card with cards from the pot, for a value up to 10 that you still hold.
  The build can only be taken whole, by anyone with that value. While your build lies there you
  keep a card for it in your hand.
- **Raising** (*bovenbouwen*). You add a card from your hand to a single build, yours or someone
  else's, for a higher value that you hold. The build is then yours.
- **Doubling** (*dubbel bouwen*). Several groups of the same value in one build. Its value is fixed.
- **Laying down** is always allowed, except with the last card for a build of your own.
- **A wip**: you take the last card out of the pot. One card goes crosswise in your pile.
- **The end of a round.** What is left in the pot goes to whoever took last; that is no wip.
- **Score.** Most cards 2, most spades 2, ♦10 2, ♠2 1, each ace 1, each wip 1.

Where the page leaves something open, our choices (`packages/wippen/src/game.ts` has the numbers):

- **The match ends** after the round in which someone reaches 21 points; the most points wins, and a
  tie is a shared win.
- **A tie for the most cards or spades** gives nobody those points.
- **No wips on the last deal**: with the last hands of a round, emptying the pot gives no point.
- **Nobody has to take.** The page says who can take a card must, so nobody saves cards for the last
  trick. We let you build or lay a card down instead, as in Cassino, so you can keep a card for
  later.
- **One build per value.** Building for a value that already lies there joins that build and makes
  it double.
- **A pot that starts with four of a kind** is shuffled and dealt again.
- **The same dealer** deals the whole round; the next round it is the player on their left.
- **Too late at a table:** the table takes what it can, your own build first and otherwise the most
  cards, or lays your lowest card down. It never builds for you.

Variants for later: two decks for five or six players, only the most cards count, no building.

## How it's built

```
packages/cards/        Card, Suit, Rank, a deck and the seeded random generator
packages/engine/       Lutgarde: rules and grandmothers
packages/presidenten/  Presidenten: rules and grandmothers
packages/koehandel/    Koehandel: rules and grandmothers, with its own animals and money
packages/wippen/       Wippen: rules and grandmothers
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
- **When you last played a game** is kept by `save.ts` under `lutgarden:played`, next to the saved
  games and not in them: older saves stay good, they just come last until you play them again.
- **Stores.** `store.ts` has what every game shares (the screen, sitting at a table) and Lutgarde;
  Presidenten, Koehandel and Wippen have their own store in `game/presidenten/`,
  `game/koehandel/` and `game/wippen/`.
  Each shows either your own game or your view of the table's game.
- **The 3D table** reads a `TableSource` (`scene/tableSource.ts`) that each game fills in.
  Wippen's open pot and piles of won cards are an optional part of it; where they lie, on a wide
  screen and on a phone, is in `game/wippen/shape.ts`.
- **HUD and rules** are per game; the pieces they share are in `ui/HudBits.tsx`.

### The hub

`ui/home/Hub.tsx` shows a list of `ShelfGame`s and knows none of them by name. `useShelfGames()`
in `ui/home/games.ts` makes that list out of `GAME_INTROS`, `SEATS` and the saved games.

- **The rules without a screen** are in `ui/home/shelves.ts`, with tests: what comes first on the
  bar, choosing by players and length, and how the boxes are divided over the shelves.
- **The shelves** (`Shelf.tsx`) measure their room and make the boxes as large as fits. They are
  divided as evenly as possible, and bottles fill what is left. When they can't all fit, the
  shelves scroll; the bar always stays on the screen.
- **The wood** (`WallShelf.tsx`) is one drawing for every shelf, on the hub and on a game's page. It
  gets its length and where the boxes stand, and draws the top, the grain, the brackets and the shadow
  under each box. Its ends lean the way the side of a box does, so the two look right together.
- **Choosing by players and length** comes up from seven games (`FILTER_FROM`), with only the
  choices some game has.
- **A box** (`GameBox.tsx`) is HTML and CSS around one picture. From 208 × 270 px on it gets the
  print of a large box (`data-big`), with the units under the numbers and the name on its side.
- **The pictures** (`cover.ts`) are figures from the cards, cut out: `drawFigure` for a boer, dame,
  heer or joker, `drawAnimalPortrait` for an animal. Any other card is shown whole. They are drawn
  after the screen is there, one by one while the browser has nothing else to do, and only for boxes
  on the screen or close to it.
- **The bar** (`Bar.tsx`) is the 3D table, one row high on a wide screen. It keeps a place
  free for the cards and passes it on in `scene/barSpot.ts`; the camera (`hubSpot`) puts the deck there. When you go on with your game the
  shelves go up and the camera glides to the table.
- **A game's page** (`GameWelcome.tsx`) hangs in front of the same wall (`wall.ts`), so the 3D table
  behind it stays out of sight until the wall goes up. What it says, with the short rules, is in
  `welcomes.ts`. `PlayWith.tsx` starts the game; `firstCompany` (`game/opponents.ts`) says who sits
  ready: first the grandmothers you still have to beat.
- **At a table** the game is chosen from a switch, or from a list with more than three games
  (`GameChoice.tsx`).

To see it with more games: `http://localhost:5180/?hub=14`, and `?hub=14&bezig=2` with two games to
go on with. The extra games are made up. They are in `ui/HubPreview.tsx`, which only loads while
developing and isn't in a build.

## Adding a game

1. A package with the rules, the grandmothers and tests, like `packages/presidenten`.
2. Its id, chairs and types in `packages/table/src/games.ts`, and a module in `src/modules/`. The
   tests in `games.test.ts` run for every game in the list.
3. In the app: a store (which calls `markPlayed` when it saves), a `TableSource`, a HUD and a rules
   dialog.
4. On the hub: its name in `GAME_NAMES` (`game/hub.ts`), one entry in `WELCOMES`
   (`ui/home/welcomes.ts`), how many grandmothers sit ready (`READY` in `game/opponents.ts`), and one
   entry in `GAME_INTROS`
   (`ui/home/games.ts`): the line, the longer text, about how many minutes a match takes,
   from which age you can play it, the colour of its box, and who is on the front with which ground
   behind them. How many can play comes from `SEATS`, and how far
   you are from its status next to it. There is no layout to change.
5. Its address in `apps/game/vercel.json`.

## Still to do

- New screenshots for the README and a new text for the Lab entry, with all four games.
- Deploying: the table server first, then the game.
