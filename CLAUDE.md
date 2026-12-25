# Lutgarden

A card game in the browser with simple 3D cards. See `README.md` for how it's built and run.

## Language

- **Interface: Dutch as spoken in Belgium** (`lang="nl-BE"`), addressing the player with je/jij.
  All text the player sees: HUD, buttons, card names, page metadata. Card corners use A, H, D, B (aas, heer, dame, boer), matching the rules.
- **Code: English.** Identifiers, comments, commit messages, docs and engine error codes. Dutch
  only appears inside UI strings (`apps/game/src/ui/`, `apps/game/src/game/cardNames.ts`,
  player names in `store.ts`, `index.html`).

## Architecture rules

- `packages/engine` is pure TypeScript with no React or browser APIs; every rule change comes
  with tests next to it. The engine returns codes (`ApplyError`), never player-facing text.
- The UI renders only `viewFor(state, player)`, never the full `GameState`, so multiplayer can
  later run the same engine on a server.
- Card movement comes from `layout()` in `apps/game/src/game/layout.ts`; cards spring to their
  pose. Change the layout, not the animation code, to move cards somewhere new.
- Saving goes through `apps/game/src/game/save.ts` only. Bump `GameState.version` when the
  saved shape changes, so old saves are ignored instead of breaking the game.

## Checks

`bun run lint`, `bun run typecheck`, `bun run test` at the root, and for visible changes a look
in the browser (`bun run dev`, http://localhost:5180; `?deck` shows every card face, `?hub=14` the hub with made-up games).
