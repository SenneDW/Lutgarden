# Lutgarden

A card game in the browser, with simple 3D cards. You play against one, two or three of the
café's grandmothers (Lut, Annie, Lilianne and Janine, played by the computer); beat all
four to win. Or play together at one table, each on your own device: open a table under
**Samen spelen** and send the others its code or link (see [docs/multiplayer.md](docs/multiplayer.md)).

The grandmothers play at four levels. One to one, each has her own: Janine plays **Makkelijk**,
Lilianne **Gemiddeld**, Annie **Moeilijk** and Lut **Grootmeester**, the final boss. With two or
three grandmothers at the table you choose the level for all of them. None of them cheats: each
sees only her own view of the game, so the deal is fair and luck still counts.

Opening works the same on every level: only cards that fit the start card go down (a black queen
opens on a start card of her own suit), and who can't open passes. When nobody can open, the
same dealer deals again, whatever the number of players.

For your own play there are two levels, chosen under the gear icon. **Standaard** (the default)
plays like a real table: no help, and a mistake costs you. **Makkelijk** lifts the cards that
fit, greys out the rest and says when you have to jump.

The rules are in `packages/engine`; the players read them in the game (`apps/game/src/ui/RulesDialog.tsx`).

## Run it

```sh
bun install
bun run dev        # http://localhost:5180
```

`bun run lint`, `bun run typecheck` and `bun run test` check the whole repo.

To play together locally, also start the table server in a second terminal:

```sh
bun run --filter '@lutgarden/tables' dev   # http://127.0.0.1:8787, no Cloudflare account needed
```

In development the game uses that local table server; a build uses the deployed one at
`lutgarden-tafels.sennedewever.be` (`bun run deploy` in `apps/tables`, with `wrangler login`
first). `VITE_TABLES_URL` overrides the address.

## How it's built

```
packages/engine/   the rules: pure TypeScript, no React, tested with Vitest
packages/table/    a table for playing together: seats, hourglass, votes (pure, tested)
apps/game/         Vite + React + React Three Fiber; deployed on Vercel (Root Directory apps/game)
apps/tables/       the table server: a Cloudflare Worker with one Durable Object per table
```

- **The engine owns the truth.** `createGame`, `applyAction(state, player, action)`,
  `turnOptions` and `viewFor(state, player)` are pure functions on a plain JSON `GameState`.
  Shuffling uses a seeded generator stored in the state, so every game can be replayed.
  On Standaard (level code `hard`) the game passes `{ unchecked: true }` to `applyAction`:
  nothing is checked beforehand. Playing and jumping are one action, as at a real table: the
  cards that fit go down as a play (the rest go back in the hand), and only a first card that
  doesn't fit is a jump. Except while opening: there cards that don't fit are refused.
  Makkelijk keeps the older code `standard`, so saved games and tables keep their meaning; see
  `apps/game/src/game/settings.ts`.
- **The UI only draws a view.** `viewFor` hides other players' hands and the draw pile. Card ids
  say nothing about the card, so hidden cards can still be animated. A multiplayer server can
  later run the same engine and send each player their own view.
- **Animation follows layout.** `apps/game/src/game/layout.ts` turns a view into a target pose
  per card; each card springs towards its pose. New animations are mostly a change in `layout`.
- **The grandmothers** are in `packages/engine/src/bot.ts`: `chooseAction` gets only a
  `GameView` and a strength (`easy`, `medium`, `hard`, `master`). Who plays at which level is in
  `apps/game/src/game/opponents.ts`.
- **Menus and text are HTML** on top of the 3D canvas (`apps/game/src/ui`).
- **Saving** goes through `apps/game/src/game/save.ts` (localStorage).
- **Link previews.** `apps/game/index.html` has the Open Graph tags; the picture,
  `apps/game/public/og-image.jpg` (1200 × 630), is made by `bun scripts/og-image.ts` in
  `apps/game` from the café art in `scripts/og/hero.svg` (it needs Chrome and ffmpeg).

## Sound

- **Card sounds** are real recordings from Kenney's
  [54 Casino sound effects](https://opengameart.org/content/54-casino-sound-effects-cards-dice-chips)
  (CC0, [kenney.nl](https://www.kenney.nl)).
- `apps/game/scripts/convert-sounds.ts` turns that download into the small MP3s in
  `apps/game/src/audio/sounds/` (it needs ffmpeg). The knock on the table and the glasses are
  made in the browser with the Web Audio API.
- **The music** is a slow jazz ballad for a quiet piano trio, written with
  [Strudel](https://strudel.cc) (`apps/game/src/audio/music.ts`). Strudel and the recordings
  load only once the music is switched on: the library from the site itself, the recordings from
  GitHub.
  - Piano, and the bass (the piano's low notes, muffled and plucked short like an upright):
    [Salamander Grand Piano V3](https://archive.org/details/SalamanderGrandPianoV3) by
    Alexander Holm, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), through
    [felixroos/dough-samples](https://github.com/felixroos/dough-samples).
  - Hi-hat: [Versilian Community Sample Library](https://github.com/sgossner/VCSL), CC0.
  - Brushes: soft noise, made in the browser.

## Pictures

- **The tabletop** is [Wood Table 001](https://polyhaven.com/a/wood_table_001) by Dimitrios
  Savva and Rico Cilliers on Poly Haven (CC0): the 2K colour map, toned down to a less red brown
  and saved smaller as `apps/game/src/scene/pub-table.jpg`. The cards (worn like an old café
  deck), the mat and the floor are drawn in the browser (`apps/game/src/scene/cardTextures.ts`).

## Licence

[AGPL-3.0-or-later](LICENSE). The game includes Strudel, which is AGPL, so the whole game is
too: whoever runs a changed version for other people must offer them its source code.
