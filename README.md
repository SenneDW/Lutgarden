# Lutgarden

A card game in the browser, with simple 3D cards. You play against one, two or three of the
café's grandmothers (Lutgarde, Annie, Lilianne and Janine, played by the computer); beat all
four to win. Playing against other people comes later.

The rules are in `packages/engine`; the players read them in the game (`apps/game/src/ui/RulesDialog.tsx`).

## Run it

```sh
bun install
bun run dev        # http://localhost:5180
```

`bun run lint`, `bun run typecheck` and `bun run test` check the whole repo.

## How it's built

```
packages/engine/   the rules: pure TypeScript, no React, tested with Vitest
apps/game/         Vite + React + React Three Fiber; deployed on Vercel (Root Directory apps/game)
```

- **The engine owns the truth.** `createGame`, `applyAction(state, player, action)`,
  `turnOptions` and `viewFor(state, player)` are pure functions on a plain JSON `GameState`.
  Shuffling uses a seeded generator stored in the state, so every game can be replayed.
  Hard mode passes `{ unchecked: true }` to `applyAction`: nothing is checked beforehand, and
  cards that don't fit become a jump with the first of them.
- **The UI only draws a view.** `viewFor` hides other players' hands and the draw pile. Card ids
  say nothing about the card, so hidden cards can still be animated. A multiplayer server can
  later run the same engine and send each player their own view.
- **Animation follows layout.** `apps/game/src/game/layout.ts` turns a view into a target pose
  per card; each card springs towards its pose. New animations are mostly a change in `layout`.
- **Menus and text are HTML** on top of the 3D canvas (`apps/game/src/ui`).
- **Saving** goes through `apps/game/src/game/save.ts` (localStorage).

## Sound

- **Card sounds** are real recordings from Kenney's
  [54 Casino sound effects](https://opengameart.org/content/54-casino-sound-effects-cards-dice-chips)
  (CC0, [kenney.nl](https://www.kenney.nl)).
- **The café** is a nearly empty bar, one loop mixed from two recordings: a few people talking,
  from three quiet stretches of
  [Drunk German neighbors party](https://commons.wikimedia.org/wiki/File:Drunk_german_neighbors_party_01.ogg)
  by stephan (public domain, from PDSounds), without their music, and under them the hum of the
  room: [a large crowd](https://commons.wikimedia.org/wiki/File:360703_eguobyte_large-crowd-medium-distance-stereo.wav)
  by eguobyte (CC0, from Freesound), muffled and turned down until it is no longer a crowd.
- `apps/game/scripts/convert-sounds.ts` turns those downloads into the small MP3s in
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

## Licence

[AGPL-3.0-or-later](LICENSE). The game includes Strudel, which is AGPL, so the whole game is
too: whoever runs a changed version for other people must offer them its source code.
