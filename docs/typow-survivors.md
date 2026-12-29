# Typow! Survivors — M1 prototype BUILT; direction changing (§0)

A short-run survivors-style roguelite (the Vampire Survivors genre) starring **Typow**, a ninja.
Typing letters makes him **dash** across the arena. The letters he gathers fill a **rack**, the rack
spells **words**, and the **punctuation mark** you end a word with decides what the word does.
**Editing shortcuts** are his ninja techniques.

Page: `typow-survivors.html` (M1 built; not yet linked from the hub). It is a new, self-contained page, separate from
`typing.html`, and reuses that page's hero art (`images/*.png`) and sounds. The working title can change.

**How it differs from Glyphica:** in Glyphica you type words that are shown over enemies. Here no
word is ever shown to you. Typing moves you, you find the words yourself, and shortcuts and
punctuation are the build.

Everything below is a first draft, open to change. Decisions made so far are in §7.

## 0. Direction change — 2026-12-28 (TENTATIVE, still being brainstormed)

M1 (dash-typing, §1 onward) works as designed, but in play it has **too much going on**. Moving with
the arrow keys takes the right hand off the letters. Survivors-genre games move and attack for you,
so the player should only have to think about **typing and shortcuts**.

M1 stays in `typow-survivors.html` as the prototype. Sections 1–7 describe it and will be rewritten
once the new direction settles.

### The new idea: the ninja is the cursor
- Typow is on a **page of text**. He *is* the text cursor (or rides it), and he moves **to the right
  on his own**, all the time.
- The player **times a key press** to match the letter he's passing over. A correct, well-timed
  press does something (slash, collect, score). It plays more like a rhythm game on top of a line of text.
- The ninja's attacks and most other actions happen automatically, as in the genre.

### Rack as Tetris
- Letters you collect go into the rack.
- When the letters in the rack spell **any word** (not only the word in the text), that word
  **scores and its tiles clear**, like a line clearing in Tetris.
- The letters left over can spell another word, which clears too. That **cascade is a chain**, and
  chains score more.

### Still open
1. **Where do shortcuts fit** now that movement is automatic? (The user isn't sure yet.)
2. What does a correct key press do: attack an enemy, collect the letter into the rack, or both?
   What does a miss or a wrong key cost?
3. Where are the enemies: on the line of text, coming at the cursor, or around the page?
4. What happens at the end of a line (wrap to the next line, scroll the page)? Does the speed ramp up?
5. When does the rack check for words: on every new letter, or when you press a key? Which word wins
   when several fit (the longest)?
6. Do the punctuation heroes and their end marks (§2) still fit, and how?

---

## 1. Core loop

### Dash-typing (movement)
- Letter-creatures leave their **letter** on the floor when they die. These letters are the genre's XP gems.
- **Typing a letter** dashes Typow to the **nearest floor copy** of that letter within dash range. He
  picks it up, and everything along his path is **slashed**. He can't be hit while dashing.
- If no copy is in range but the letter is in his **rack**, the rack tile is spent instead. He
  "inks" the letter where he stands and doesn't move.
- If neither has it, he **stumbles**: a short whiff, and the chain breaks. Mashing gets punished,
  but only lightly.
- **Plain arrow keys** take a slow walking step. They're for nudging, not travel. Modified arrows
  are techniques (§3).

### The chain becomes a word
- The letters you type in a row form the **chain**, shown over Typow's head.
- When the chain spells a word (checked against `enable1.txt`), ending it **casts** that word:
  - **Space** casts it plain: a small blast, no effect.
  - A **punctuation key** casts it with that hero's effect (§2).
- Power grows with **word length** and **letter rarity** (Scrabble-style values). Rough idea:
  `len² × avg letter value`.
- A chain that isn't a word, or goes idle for about 1.5 s, **drops**. Its letters go into the rack,
  and when the rack is full the extras scatter back onto the floor.
- So a word's route across the arena is the attack. Pick a word whose letters lie through the
  thickest part of the swarm.

### The rack
- Holds 7 letters to start; upgrades add more. Shown at the bottom like a Scrabble rack.
- It fills in the letters the floor can't supply, so you can finish a word you're already committed to.
- It creates the genre's greed-versus-safety choice: hold Q, Z and X for a big word, or spend them now.

---

## 2. Punctuation heroes = what a word does

Typow begins alone. At level-ups you **recruit** punctuation heroes, which unlocks their end mark as
a way to cast. Each hero also gives a small passive. Art comes from the existing roster
(`typing.js` `HEROES`).

| End mark | Hero (existing art) | Cast effect (draft) |
|---|---|---|
| `.` | Full Stop (`fs.png`) | one precise piercing bolt toward the densest group |
| `!` | Exclamation (`EM.png`) | explosion centered on Typow |
| `?` | Question Mark (`qm.png`) | homing arrows, one per letter |
| `*` | Asterisk (`Asterisk.png`) | stars that orbit him for a few seconds |
| `-` | Hyphenol (`Hyphenol_1.png`) | a flask whose puddle links nearby enemies so they share damage |
| `:` | Colon (`Colon1.png`) | a wave that runs out ahead of him |
| `,` | Comma | no blast. The next word cast within 2 s gets +50% (combo builder) |
| `;` | Semicolonel | reached only by evolution (below) |

### Evolutions (punctuation fusions)
The genre's weapon evolution, done as punctuation. Max out two heroes (or one hero three times)
and they fuse:
- `.` + `,` → **Semicolonel** `;`: casts the word twice, the second copy with the other effect.
- `?` + `!` → **Interrobang** `‽`: homing missiles that explode.
- `.` ×3 → **Ellipsis** `…`: the word keeps re-casting, more weakly each time.
- `-` + `-` → **Em Dash** `—`: the dash line itself stays behind as a damaging trail.
- `,` + `,` → **Quotation Marks** `" "`: summons a decoy that speaks the word and draws aggro.

---

## 3. Shortcuts = ninja techniques

Techniques use modifier keys, so they never collide with dash letters. They are the run's other
upgrade track. Word Slash, Undo and Paste are always available (§7); the rest are found as a **technique scroll** at a level-up, and each scroll has its own cooldown
and can be upgraded. Where possible, each one teaches what the real shortcut does.

Mac shows ⌘/⌥, Windows shows Ctrl/Alt. Note the real difference between platforms in the first row:
selecting **by word** is ⌥+Shift+→ on Mac but Ctrl+Shift+→ on Windows. **To the line's end** is
⌘+Shift+→ on Mac but Shift+End on Windows.

### Selection and cursor movement (movement techniques)
| Shortcut | Real meaning | Technique |
|---|---|---|
| ⌥/Ctrl + Shift + ←/→ | select by word | **Word Slash**: highlights the nearest enemy cluster in that direction and dashes through it |
| ⌘ + Shift + ←/→ (Shift+End/Home) | select to line end | **Line Cut**: dashes all the way to the arena edge, slashing the whole row |
| ⌥/Ctrl + ←/→ | jump a word | **Shadow Step**: blinks over one cluster without slashing (escape) |
| ⌘ + ↑/↓ (Ctrl+Home/End) | top/bottom of document | **Scroll Jump**: teleports to the top or bottom of the arena |
| ⌘/Ctrl + A | select all | **Mark All**: marks everything on screen. The next Backspace deletes every marked weak enemy (a screen bomb) |

### Editing (attack and utility techniques)
| Shortcut | Real meaning | Technique |
|---|---|---|
| ⌘/Ctrl + X | cut | **Cut**: slashes the nearest enemy and steals its letter into the clipboard |
| ⌘/Ctrl + C | copy | **Copy**: copies your last cast word |
| ⌘/Ctrl + V | paste | **Paste**: recasts the clipboard word without spending letters (long cooldown). Upgrades add more paste charges, echoing Typow's paste slots |
| ⌘/Ctrl + Shift + V | paste without formatting | **Plain Paste**: also strips "formatting", meaning debuffs such as slow, poison and smudge |
| Backspace | delete a character | takes back the last chain letter and dashes him back to where he was |
| ⌥/Ctrl + Backspace | delete a word | **Delete Word**: kills one whole enemy word-chain (§4) |
| ⌘/Ctrl + Z | undo | **Undo**: rewinds Typow 2 s (position and HP). Cooldown about 60 s |
| ⌘/Ctrl + Shift + Z | redo | **Redo**: replays the last technique for free |
| ⌘/Ctrl + F | find | **Find**: type a letter to pull every floor copy of it toward you (the genre's magnet) |

### Formatting (buffs)
| Shortcut | Real meaning | Technique |
|---|---|---|
| ⌘/Ctrl + B | bold | the next word deals heavy damage and knockback |
| ⌘/Ctrl + I | italic | dashes go faster and farther for 5 s |
| ⌘/Ctrl + U | underline | lays a wall line under Typow that blocks enemies |
| Caps Lock | caps | **Capital Rage**: casts count as capitalized, which damages Lowercase enemies (§4) |
| Tab / Shift+Tab | indent / outdent | pushes enemies away / pulls letters in |
| ⌘/Ctrl + Enter | page break | **Page Break**: once per run, clears the screen and skips ahead to the next wave (borrowed from The Shifting Paper) |
| ⌘/Ctrl + Shift + 8 | show ¶ marks | **Reveal**: shows invisible enemies (needed against the Passive Voice boss) |
| ⌘/Ctrl + K | insert link | **Hyperlink**: tethers two enemies so damage to one hurts both |
| ⌘/Ctrl + S | save | **Save**: a shield, plus banking the run's best word into the permanent dictionary |

### Browser limits (see `docs/paper-formatting.md`)
The browser keeps ⌘/Ctrl + T/W/N/Q/Tab for itself, so never use them. Test in Chrome and Safari on
macOS 12 that `preventDefault` really holds for ⌘+←/→ (Back/Forward when no text field has focus),
⌘+F, ⌘+S, ⌘+K and ⌘+Shift+8. Any that leak get a different key.

### Shortcut combos (later)
Sequences give bonuses. **⌘A → ⌘X** cuts every marked enemy's letter into the rack at once.
**⌘C → ⌘V ×3** chains three pastes. These are found by experimenting and recorded in a combo log.

---

## 4. Enemies = grammar crimes

| Enemy | Behavior |
|---|---|
| **Letterlings** | the basic swarm. Each one carries a letter and drops it on death |
| **Word-chains** | a few letterlings linked into a real word, moving as a snake. Delete Word or a long slash takes them out |
| **Lowercase horde** | fragile, but only damaged by capitalized casts (Shift + first letter, or Caps Lock) |
| **Stray Apostrophes** | latch onto rack tiles and spoil them. A spoiled tile counts as blank until cleaned |
| **Comma Splice twins** | heal each other while tethered. Cut the tether with `.` or `;` |
| **Typos** | smudge floor letters into wrong ones (e → c) |
| **The Run-On** (mini-boss) | a giant centipede. Each `.` cast cuts it, and the pieces shrink |
| **The Passive Voice** (final boss) | invisible, "mistakes were made". Reveal (⌘+Shift+8) shows it |

---

## 5. Run shape and meta

- **Runs last about 10 minutes.** Waves ramp up, the Run-On appears around 5:00, and the Passive
  Voice at 10:00. Beat it and the run is won.
- **Level-ups** (from collected letters) offer 3 choices from: recruit or level a hero, a new or
  upgraded technique scroll, or a passive (rack size, dash range, letter magnet, the affixes below).
  Six technique slots for found scrolls, matching the genre's six-weapon cap. The three core techniques (§7) are on top of these.
- **Affix passives** (borrowed from Affix Aliens): `re-` echoes every 5th word, `-est` crits your
  longest word of each wave, `un-` gives a dodge on taking damage.
- **Between runs:** ink pays for permanent upgrades and unlocks. A personal **dictionary** records
  every word you've cast, and a word cast for the first time pays bonus ink. Store lookups in a `Set`/`Map`.

---

## 6. Milestones (tentative)

| M | Scope |
|---|---|
| **M1** — **BUILT** | arena, a placeholder ninja Typow (canvas-drawn), letterlings that drop letters, dash-typing, the chain, plain Space casts, HP, a 10-minute timer |
| **M2** | rack, level-ups, the first heroes (`.` `!` `?`) |
| **M3** | technique scrolls: the selection/movement set plus Cut/Copy/Paste/Undo/Find |
| **M4** | the rest of the enemies, the Run-On and the Passive Voice, evolutions |
| **M5** | meta progression, dictionary, the formatting techniques, combos, polish and audio |

---

### What M1 settled
- **Pulled forward from M2:** the `enable1.txt` check, since casting needs it. Words of 2+ letters
  count, and the chain tiles turn gold with a `SPACE ▸ damage` preview once they spell one.
- **Pulled forward from §3:** Backspace (take back the last letter, dash back to where you were,
  slashing on the way). Players reach for it by reflex.
- **No rack yet.** Until M2, a letter with no floor copy in range just stumbles, and a dropped chain
  scatters its letters back onto the floor around Typow.
- **The floor never runs dry:** 70 seed letters, plus 18 near the start, plus an ambient letter every
  1.1 s (half of them vowels). Floor letters fade after 45 s and are capped at 220.
- **Numbers to tune** (all in `TUNE` at the top of the script): dash range 380 px, slash damage 3,
  enemy HP 2 rising by 1 every 90 s, chain idle 2.5 s (the draft said ~1.5 s, which was too tight
  while hunting a letter), contact damage 8 out of 100 HP. Spawns ramp from one every 1.0 s to one
  every 0.18 s, in batches that grow every 2 minutes.
- **Arena:** a 2400×1600 dark ruled page with a red margin. The camera follows Typow, letters in dash
  range are drawn bright, and the range is a dashed circle.
- Keys with ⌘/Ctrl/⌥ are left alone, kept free for the techniques in M3. Winning at 10:00 is a plain
  "You survived" screen until the bosses arrive in M4.

## 7. Decided

- **Typed letters can come from the rack** (decided 2026-12-27). There's one input stream: a typed
  letter comes from the floor (dash) or, if none is in range, from the rack (spent, no move). There
  is no separate cast-from-rack key.
- **Typow uses a placeholder ninja sprite** for now (a simple canvas-drawn ninja with idle, dash and
  slash poses). Real art replaces it later.
- **A dash goes to the nearest copy** of the letter in range. Aiming in a direction is left to the
  techniques (Word Slash, Line Cut).
- **A stumble only breaks the chain**, with no stun. A mistake costs the word in progress but never
  stops the action.
- **Three core techniques are always available:** Word Slash (⌥/Ctrl+Shift+←/→), Undo (⌘/Ctrl+Z) and
  Paste (⌘/Ctrl+V, recasting the last cast word, which is copied automatically). About 6 more are found
  as scrolls during a run.
- **Techniques teach.** Picking one up shows a short card with the real shortcut's meaning ("⌥+Shift+→
  selects one word in a document"), as Typow does.

## 8. Open questions

None yet. New ones go here as M1 is built.
