# Write. Right! — Project Context

## What This Is

A single-file HTML card game (`WriteRight.html`) built with vanilla HTML/CSS/JS — no frameworks, no build tools. Hosted on GitHub Pages as a static file.

## Game Rules Summary

- Players take turns playing cards to build sentences with the structure: **Noun + Verb + Preposition + Noun**
- Cards can be played to **any open matching position** in any sentence — there is no required order
- There are always **one active sentence slot per player** on the board at all times
- When a sentence is completed, the player who finished it draws it on the in-browser canvas while others guess
- The player who completed the sentence earns points equal to the sum of all cards played in that sentence
- A completed slot is immediately replaced with a fresh empty slot
- **First to the point target wins** (picked at setup: 50 / 75 / 100, default 75). The deck never runs
  dry — `commit()` reshuffles the discards — so the game ends on score: `ackScore()` checks
  `targetReached()` after each score reveal (points only change in `endDrawing()`), highest score wins.
  Sizing: a sentence is four 1–9 pt cards (≈20 avg), so 100 ≈ 5 drawn sentences for the winner.

## Card Types

`CARD_DEFS` holds 9 nouns (2 copies each, ♠/♣), 9 verbs (♦) and 9 preps (♥), 1 copy each: 36 cards. Each
card is worth **1–9 points**, rising with how hard its category is to draw (Fruit or Vegetable 1 → Hero
or Family Member 9).

| Type | Positions                          |
| ---- | ---------------------------------- |
| Noun | NOUN 1 or NOUN 2 (first available) |
| Verb | VERB                               |
| Prep | PREP                               |

## Action Cards — DESIGNED, not built

Action cards are mostly there to make **two-player** games tense. The core interaction is already
sniping: whoever plays the last word scores the whole sentence, whoever built it. Action cards add ways
to block a snipe, bet on a sentence, share in one, and mess with the drawing. The rules work at 3–4
players too; cards with a target ask you to pick a player.

### The action slot

- Action cards are a **separate 10-card action deck**: 2 copies of each of the 5 cards below. It is
  reshuffled from its own discards when empty, like the word deck. Action cards never go into the
  3-card word hand, so they never take a word card's place.
- Each player has **one action slot**, and it starts empty. You can never hold more than one.
- **Earning (catch-up):** when a sentence is completed, every player *except the one who completed it*
  whose slot is empty draws an action card. If you keep sniping, your opponent gets armed.
- **Playing:** on your turn, in the `game` phase, you may play your action card **before** your word
  card. It doesn't end your turn, and you can play at most one per turn. Skip Turn still works.
- The current player's action card is shown face up next to their hand. Other players' slots show as
  face-down "1 action" chips on the scoreboard. The game is pass-and-play, so hands are only hidden by
  turn.

### The five cards

| Card | Icon | Target | Effect |
| ---- | ---- | ------ | ------ |
| **Eraser** | 🧽 | a played word in any unfinished sentence | Removes that word: clears `slot.pos[k]`, drops its `slot.played` entry, and sends the word card to `G.disc`. Any `!` or Co-Author tag on the sentence stays. |
| **Run-on Sentence** | 🏃 | yourself | You play **two** word cards this turn. If the first one completes a sentence, the second play comes right after the score reveal (`ackScore` doesn't advance the turn). |
| **Exclamation!** | ❗ | an unfinished sentence without a `!` | Tags the sentence `slot.bang = true`: its points are **doubled** for whoever completes it. That's a bet, because your opponent might finish it first. Shown as a big `!` on the sentence. |
| **Co-Author** | 🤝 | an unfinished sentence without a co-author | Tags `slot.coBy = playerId`. When **someone else** completes it, you get a bonus of half its points (rounded down, after any `!` doubling). This is extra on top, not taken from the completer. It is paid even if the drawer doesn't draw. If you complete it yourself, nothing extra. Shown as a name chip in your color. |
| **Shaky Hand** | 〰️ | another player | Puts a curse on them (`player.shaky = true`, shown as a badge on the scoreboard). The next time they draw, their pen strokes wobble; then the curse clears. It's a comedy card: guessing still isn't scored. |

### Implementation notes

- **State:** `G.actDeck`, `G.actDisc`; `player.act` (the card or null) and `player.shaky`; `slot.bang`,
  `slot.coBy`; `G.extraPlay` for Run-on. `mkSlot` starts with `bang:false, coBy:null`.
- **Choosing a target** uses a new `act-target` phase, the same pattern as `word-choice`. Clicking a
  sentence (or a played word, for Eraser) or a player chip resolves the card. Cancel returns the card to
  the slot.
- **Scoring:** `commit()` computes `ptsEarned` and doubles it if `slot.bang`. `endDrawing()` pays the
  Co-Author bonus beside the normal payout, so the existing `prevScores` count-up animates it with no
  extra work. The score reveal names the bonus ("+7 co-author → Sam").
- **Shaky Hand jitter** goes in the canvas `pointermove` handler. Before each `lineTo`, the point gets
  smoothed random-walk noise of about ±(1.5 × brush size), so lines look nervous instead of speckled.
  The flag is read when the drawing starts and cleared in `endDrawing()`.
- **Icons:** add ❗ 🤝 🧽 🏃 〰️ to the `WRITE_RIGHT` list in `bake-emoji-sprites.py` and re-run it.
  The cards get a distinct dark-ink style so they never look like word cards.
- **SFX:** reuse the existing cues (`wildCard` for playing an action, `cancel` for cancelling) unless
  something feels missing in play.

### Milestones

1. **M1:** action deck, action slot, catch-up earning, the `act-target` phase; **Eraser** and
   **Run-on Sentence**.
2. **M2:** sentence tags with **Exclamation!** and **Co-Author**, scoring, badges and the score-reveal
   line.
3. **M3:** **Shaky Hand**, with the curse badge and the canvas jitter.

## File Structure

Everything lives in `WriteRight.html` — styles, game logic, and canvas drawing are all inline. There are no external dependencies except two Google Fonts (`Bangers`, `Patrick Hand`).

**Icons** are pixelated emoji PNGs (16×16, drawn at 16 or 32px nearest-neighbour), same look as Inklings'
menu. Most live in `sprites/write-right/`, baked by `python3 bake-emoji-sprites.py write-right` (add an
emoji to the `WRITE_RIGHT` list and re-run; never hand-edit the PNGs). A few reuse other games' sprites:
fox (Animal), drum (Loud Action), 💬 (Communication), 📝 (Active Sentences). `PX` maps an icon name → path,
`ic(name,size)` renders it, and `CARD_ICON` gives **every** card label a corner icon.

## Key State Objects

- `G` — global game state (players, deck, slots, phase, timer)
- `DS` — drawing state (color, size, tool, undo history); kept separate so timer ticks don't wipe the canvas
- `SS` — setup screen state (player count, names)

## Game Phases

`game` → `word-choice` or `wild-choice` → (sentence completes) → `drawing` → `score-reveal` → back to `game`

## Rendering

The app uses a manual `render()` function that tears down and rebuilds `#app` innerHTML each call. The drawing overlay (`.draw-ov`) is appended directly to `<body>` and removed on `endDrawing()` or `resetGame()` to avoid losing canvas content during timer re-renders. Timer ticks use `tickTimer()` to patch only the DOM nodes that change, not a full re-render.

**Card-play animation:** because `render()` rebuilds the DOM, played cards are animated with a fly-a-clone (FLIP-style) trick instead of CSS transitions. `commit()` snapshots the played `.card`'s `getBoundingClientRect()` + a `cloneNode` **before** the rebuild (cards carry `data-c`, filled slot cells carry `data-slot`/`data-pos`), then after `render()` calls `flyCardToSlot(node, srcRect, destEl)` which fixed-positions the clone at the source and uses the Web Animations API (`element.animate`) to arc it to the slot with a scale-down/pop, hiding the destination cell until it lands. Skipped on `prefers-reduced-motion` (`PREFERS_REDUCED`) and when the play completes a sentence (the drawing overlay takes over). This mirrors the canvas card-move animation in the exquisite-corpse game.

## Things to Keep in Mind

- Do not add a framework — keep it vanilla JS, single file
- Canvas sizing happens in `initCanvas()` via `requestAnimationFrame` after the overlay renders
- `x()` is the HTML escape helper — always use it when rendering user-supplied strings
- Slot positions are keyed as `n1`, `v`, `p`, `n2` internally
- The deck is 36 cards (see Card Types). Wild-card code (`wild-choice` phase, `commitWild`) still exists, but no wild is in `CARD_DEFS`

## Kept drawings & score count-up

- `endDrawing()` snapshots the canvas (`snapDrawing()`: ≤320px-wide JPEG, taken *before* the overlay is
  removed) into `G.gallery` as `{img, sent, by, pts}`; `img` is null when nothing was drawn.
  `galCard()` renders one entry — big and tilted on the score reveal, in a grid on Game Over.
- `endDrawing()` also saves `G.prevScores`. The score reveal renders totals at their old value and
  `countUp()` animates the big "+N" first, then every changed total (with `SFX.countTick`); it jumps
  straight to the final number on `PREFERS_REDUCED`.
