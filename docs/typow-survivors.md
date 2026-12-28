# Typow! Survivors — TENTATIVE design (nothing built)

A short-run survivors-style roguelite (the Vampire Survivors genre) starring **Typow**, a ninja.
Typing letters makes him **dash** across the arena. The letters he gathers fill a **rack**, the rack
spells **words**, and the **punctuation mark** you end a word with decides what the word does.
**Editing shortcuts** are his ninja techniques.

Page: `typow-survivors.html` _(not yet created)_. It is a new, self-contained page, separate from
`typing.html`, and reuses that page's hero art (`images/*.png`) and sounds. The working title can change.

**How it differs from Glyphica:** in Glyphica you type words that are shown over enemies. Here no
word is ever shown to you. Typing moves you, you find the words yourself, and shortcuts and
punctuation are the build.

Everything below is a first draft, open to change. Questions still to settle are collected at the end.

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
upgrade track: you find a **technique scroll** at a level-up, and each scroll has its own cooldown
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
  Six technique slots, matching the genre's six-weapon cap.
- **Affix passives** (borrowed from Affix Aliens): `re-` echoes every 5th word, `-est` crits your
  longest word of each wave, `un-` gives a dodge on taking damage.
- **Between runs:** ink pays for permanent upgrades and unlocks. A personal **dictionary** records
  every word you've cast, and a word cast for the first time pays bonus ink. Store lookups in a `Set`/`Map`.

---

## 6. Milestones (tentative)

| M | Scope |
|---|---|
| **M1** | arena, a placeholder Typow, letterlings that drop letters, dash-typing, the chain, plain Space casts, HP, a 10-minute timer |
| **M2** | rack, enable1 checking, letter scores, level-ups, the first heroes (`.` `!` `?`) |
| **M3** | technique scrolls: the selection/movement set plus Cut/Copy/Paste/Undo/Find |
| **M4** | the rest of the enemies, the Run-On and the Passive Voice, evolutions |
| **M5** | meta progression, dictionary, the formatting techniques, combos, polish and audio |

---

## 7. Open questions

1. **Can typed letters come from the rack?** The draft lets a typed letter come from the floor
   (dash) or the rack (spend, no move). The alternative keeps the rack for casting only, with a
   separate key such as Enter for typing a word straight from the rack. The draft keeps one input stream.
2. **Typow's art.** He needs a ninja sprite (idle, dash, slash). Use a placeholder until art exists?
3. **Does dash target the nearest copy or the one in front?** Nearest is simpler. Facing direction
   would give more control.
4. **What does a stumble cost?** Only a broken chain, or a brief stun as well?
5. **How many shortcuts?** About 25 are listed. A run would see roughly 6 of them. Is that enough, or
   should a few core ones (Word Slash, Undo, Paste) always be available?
6. **Teaching or play?** Should techniques show the real shortcut's meaning when you pick them up
   ("⌥+Shift+→ selects one word in a document")?
