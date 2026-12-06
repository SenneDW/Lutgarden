# Lutgarden

A card game in the browser, with simple 3D cards. Single player against the computer for now;
multiplayer comes later.

> The rules in `packages/engine` are a placeholder (match the suit or the number, first to an
> empty hand wins) until the real Lutgarden rules are written.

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
  `legalActions` and `viewFor(state, player)` are pure functions on a plain JSON `GameState`.
  Shuffling uses a seeded generator stored in the state, so every game can be replayed.
- **The UI only draws a view.** `viewFor` hides other players' hands and the draw pile. Card ids
  say nothing about the card, so hidden cards can still be animated. A multiplayer server can
  later run the same engine and send each player their own view.
- **Animation follows layout.** `apps/game/src/game/layout.ts` turns a view into a target pose
  per card; each card springs towards its pose. New animations are mostly a change in `layout`.
- **Menus and text are HTML** on top of the 3D canvas (`apps/game/src/ui`).
- **Saving** goes through `apps/game/src/game/save.ts` (localStorage).
