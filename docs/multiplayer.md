# Multiplayer

Playing the café's games with other people at one table, each on their own device: with invite
codes, a 120-second hourglass per turn, and the grandmothers filling in where people are missing.
It works the same for Lutgarde, Presidenten, Koehandel and Wippen; how a table drives a game
without knowing its rules is in [hub.md](hub.md).

Tables with an invite code are built. The café floor with numbered tables, and knocking, are still
a plan (see [Steps](#steps)).

## What players see

- **Tafels.** A café floor with numbered tables (Tafel 1, Tafel 2, …). Each table shows its
  chairs (taken or free) and how far it is: *wacht op spelers*, *bezig, ronde 3*, *gepauzeerd*.
  No names in this list: only numbers and chairs.
- **Sitting down.** Who opens a table chooses how others get in:
  - *Open*: click the table and sit down.
  - *Op aankloppen*: click to knock; whoever opened the table lets you in or not.
  - *Privé*: not in the list at all; only with the invite code or link.
- **Invite code.** Every table has a short code (five letters, such as `KLAVR`) and a link,
  `lutgarden.sennedewever.be/t/KLAVR`. The code always lets you straight in, whatever the access.
- **Waiting.** The table waits for people. Whoever opened it (the host) starts when they want,
  and can fill the empty chairs with grandmothers. A table is opened for one game: Lutgarde
  and Wippen have 2, 3 or 4 chairs, Presidenten and Koehandel 3, 4 or 5. It plays *Makkelijk* or *Standaard*, and the
  grandmothers play *Makkelijk*, *Gemiddeld*, *Moeilijk* or *Grootmeester* (tables opened before
  there was a choice play *Moeilijk*). Koehandel also has a quick game. The host can change all of
  this in the waiting room, the game too. It can't start with fewer at the table than the game
  needs (a grandmother counts).
- **The hourglass.** Every turn of a person lasts at most 120 seconds. The sand runs at the
  player whose turn it is, for everyone to see; the last 15 seconds stand out.
- **Too late.** When the sand runs out, the game does the most ordinary thing for the player and
  goes on:
  - *Lutgarde*: they take one card from the draw pile. While opening, that also counts as passing.
  - *Presidenten*: they pass, lead with their lowest card, or give away their worst cards.
  - *Koehandel*: they auction, pass, sell, pay as cheaply as they can or accept the offer; when an
    offer is due, they offer their lowest card.
  - *Wippen*: they take what they can, their own build first and otherwise the most cards; with
    nothing to take, their lowest card goes into the pot. It never builds for them.
- **Not responding.** After a player has been too late twice in a row, the others are asked:
  *"Annie reageert niet. Laat je een oma overnemen?"* **Ja** / **Nee, wacht nog**.
  - Everyone else at the table says yes: a grandmother takes the chair. When the player comes
    back, they get their chair back at once. Someone who let their own turns pass has no say in
    the vote until they do something again.
  - Someone says no: the player gets another 120 seconds next time. After every turn they miss,
    the question comes back.
- **Pausing.** Any player can ask for a pause; the others vote. The game pauses when everyone
  agrees, and the hourglass stops. It goes on when everyone has pressed *Verder*.
- **Next round.** After a round, the next one starts when everyone has pressed *Volgende ronde*,
  or after 30 seconds. Koehandel is one long match without rounds.
- **After the match.** Everyone at the table can agree to play again, or the host takes the table
  back to the waiting room, where it can be changed (another game, more chairs) and others can
  still sit down.
- **Leaving.** *Tafel verlaten* gives the chair to a grandmother. If the host leaves, the next
  person at the table becomes host. The table closes when no people are left. A host who is away
  for a minute while the others wait for them (in the waiting room or after a match) also makes
  way.
- **No account.** You type a name (2 to 16 characters). Only the players at your table see it,
  and the host when you knock. A random key in your browser gives you your chair back after a
  refresh or a lost connection.
- **Falling silent.** The browser sends a sign of life every 10 seconds and connects again when
  no answer comes. After 90 seconds without one, the table shows the player as away.

Assumptions in the above, to check: votes (pause, resume, replacing someone) need every other
person at the table, not a majority; and a player who missed two turns gets their chair back
from the grandmother automatically.

## How it's built

```
apps/game/             the game, on Vercel; at a table it draws the views it receives
apps/tables/           a Cloudflare Worker with Durable Objects (the table server)
packages/table/        the table logic as pure functions, with a GameModule per game
packages/engine/       Lutgarde's rules; the same code runs in the browser and on the server
packages/presidenten/  Presidenten's rules, likewise
packages/koehandel/    Koehandel's rules, likewise
packages/wippen/       Wippen's rules, likewise
```

### Why Cloudflare, not Vercel alone

Vercel Functions can hold WebSockets now, but a connection closes when the function reaches its
maximum duration, and players at one table can land on different instances that share nothing.
That needs a database and pub/sub in between, and still has no timer for the hourglass.

A Cloudflare Durable Object is one small server per table that keeps the game, every player's
connection and an alarm together. The game site stays on Vercel; only the tables run on
Cloudflare. It fits the free plan, and with the WebSocket Hibernation API an idle table costs
nothing. The tables run in Cloudflare's EU jurisdiction, so the data stays in the EU.

### Durable Objects

- **`Table`**, one per table. Holds which game it plays and that game's `GameState`, the chairs
  (person or grandmother, name, player key, connected or not), the host, the settings (chairs,
  level, and later access), the invite code, the phase (*waiting*, *playing*, *paused*,
  *closed*), the turn deadline, missed turns per chair and open votes. It stores itself in its SQLite
  storage, so it survives being evicted, and uses one alarm for whatever comes first: the
  hourglass, a grandmother's turn (with the same thinking time as now) or closing an idle table.
- **`Lobby`** (not built yet), one in total. Keeps the public list (number, chairs taken and
  free, phase, access), hands out the lowest free table number, and maps invite codes to tables.
  Tables tell the lobby when something in that list changes; the lobby sends the list to everyone
  looking at the *Tafels* screen.

### The server is the boss

Only the table sees the full `GameState`. Each person gets `viewFor(state, chair)`, which hides
the other hands, the draw pile and the random generator, as it does now. A person sends an
action; the server checks its shape, and the table checks with the game's `applyAction` that it is
allowed (Lutgarde with `{ unchecked: true }` at a table on hard) and sends everyone their new
view. Grandmothers' turns are played on the server with `chooseAction`, at the strength the table
was opened with. The hourglass is the server's alarm;
the client only draws the deadline it gets, so a changed clock in a browser changes nothing.

### Messages (JSON over one WebSocket per player)

| From the player | Meaning |
|---|---|
| `hello { key, name }` | Sit down, or take your chair back |
| `start { fillWithGrandmothers }` | Host starts the game |
| `action { Action }` | A move of the table's game: play, pass, bid, counter … |
| `vote { kind: "pause" \| "resume" \| "replace" \| "rematch", yes }` | Votes |
| `ready` | *Volgende ronde* |
| `reopen` | After a match, the host takes the table back to the waiting room |
| `settings { NewTable }` | The host changes the table there: game, chairs, levels |
| `leave` | Leave the table |

| From the table | Meaning |
|---|---|
| `table { TableView }` | Everything at once: who sits where, what the table is doing, the hourglass, an open vote, which game it is (`gameId`) and your own view of it (`game`) |
| `left` | You left the table |
| `error { code }` | A code, as the engines do; the client says it in Dutch |

Every `table` message is a full snapshot, so a client that reconnects just takes the
latest one. The client animates from one view to the next, as it does now.

Knocking adds `knock` and `answer { knockId, yes }` from the player, and `knocked { knockId, name }`
to the host.

### In the games' packages

- `timeOut(state, player)` is only for the server; a player can't send it. The state says that it
  was the hourglass, so the game can tell the others: *"Annie was te laat en nam een kaart."*

### In the game

- **Samen spelen**: open a table, or fill in a code. Later a **Tafels** screen, the café floor with
  the numbered tables.
- A **waiting room**: the chairs, the code with a copy button and the link, and *Start* for the
  host.
- Each game's store has two sources: your own game, or a table. At a table it draws the views it
  receives and sends the moves; choosing cards stays local.
- The **hourglass** at the player whose turn it is, a **pause** button, the vote questions, and
  *Verbinding kwijt, opnieuw verbinden…* while it reconnects.
- A **Privacy** page (see below), linked from the *Tafels* screen.

### Limits

- A name of 2 to 16 characters; one knock per table per minute; a cap on messages per second
  per connection.
- At most 50 public tables at once.
- A table with no person connected closes after 10 minutes, and any table 6 hours after its
  last move.

## Privacy

What the tables keep, and the text for the in-game Privacy page.

### The rules

- **No accounts, no e-mail, no cookies, no tracking.** Nothing is measured or analysed.
- **Only what a table needs:** the name you type, the game at your table (cards, turns,
  points), and per chair a random key that your browser also keeps.
- **Only for as long as the table exists.** When a table closes, its storage is deleted
  entirely. There is no history of who played where or with whom.
- **In the EU.** The tables run in Cloudflare's EU jurisdiction.
- **No IP addresses kept by us.** Cloudflare uses them to make the connection; the table code
  never stores or logs them, and Worker logs stay off.
- **Names stay at the table.** The public list shows table numbers and chairs, never names.
- **The key in your browser** is strictly needed to get your chair back, so it needs no
  consent banner. Clearing this site's data in your browser removes it.

### Text for the Privacy page (in the game)

> **Privacy**
>
> Lutgarden heeft geen accounts. Om samen aan een tafel te spelen, bewaart de tafel alleen wat
> daarvoor nodig is:
>
> - de naam die je kiest. Die zien alleen de spelers aan je tafel, en wie de tafel opende als je
>   aanklopt;
> - het spel aan je tafel: de kaarten, de beurten en de punten;
> - een willekeurige sleutel, die ook in je browser staat, zodat je na het herladen je plaats
>   terugkrijgt.
>
> Dat staat op servers van Cloudflare in de EU. Sluit de tafel, dan wordt alles gewist, en een
> tafel sluit ten laatste zes uur na de laatste zet. We houden niet bij wie waar of met wie
> speelde, zetten geen cookies en volgen je niet. Cloudflare gebruikt je IP-adres om de
> verbinding te maken; wij bewaren het niet.
>
> Wil je je sleutel kwijt? Wis de gegevens van deze site in je browser.

## Steps

1. **Tables with an invite code.** *Live since December 2026, at
   `lutgarden-tafels.sennedewever.be`.* The engine's timeout action; `packages/table` with the
   table logic and its tests; the `Table` object; opening a table, joining with the code or
   link, the waiting room, starting with grandmothers, the game over the network, the
   hourglass, too late, pausing, replacing someone who doesn't respond, reconnecting, leaving,
   and the Privacy page. Built and tested locally with `wrangler dev` and two browsers.
2. **The Tafels screen.** The `Lobby` object, numbered tables, open / op aankloppen / privé,
   knocking and letting in.
3. **Extras.** Playing again at the same table and changing it in the waiting room (*built*), and
   watching a table.
4. **Every game of the café.** *Built.* Tables play Presidenten and Koehandel too, for up to five
   people, and Wippen for up to four. The server has to be deployed before the game (see [hub.md](hub.md)).

The Worker runs on the free Cloudflare plan, only at `lutgarden-tafels.sennedewever.be` (a
custom domain on the `sennedewever.be` zone; no `workers.dev` address). Deploy it with
`bun run deploy` in `apps/tables` after `wrangler login`. The game has that address built in
(`apps/game/src/game/tables.ts`); local development uses `wrangler dev` instead.
