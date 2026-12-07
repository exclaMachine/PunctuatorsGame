// cursor-golf.js — Cursor Golf: fix a typo far behind the caret in the fewest keystrokes.
// Mountable lesson (see docs/paper-formatting.md §6). The host builds the hole (buildTypoHole)
// and mounts it; the module plays it in a REAL focused <input> so the caret moves exactly as
// on the player's OS, counts strokes, and grades them against a BFS par.

export const IS_MAC = /Mac|iPhone|iPad/.test(navigator.userAgent);

const NEIGHBORS = new Map(
  Object.entries({
    q: "wa", w: "qes", e: "wrd", r: "etf", t: "ryg", y: "tuh", u: "yij", i: "uok", o: "ipl",
    p: "ol", a: "qsz", s: "awdzx", d: "serfcx", f: "drtgvc", g: "ftyhbv", h: "gyujnb",
    j: "huikmn", k: "jiolm", l: "kop", z: "asx", x: "zsdc", c: "xdfv", v: "cfgb", b: "vghn",
    n: "bhjm", m: "njk",
  }),
);

const pick = (arr) => arr[(Math.random() * arr.length) | 0];

/** Misspell one letter of `word` with a keyboard neighbour; null if it has no letter to swap. */
export function makeTypo(word) {
  const idx = [];
  for (let i = 0; i < word.length; i++) if (NEIGHBORS.has(word[i].toLowerCase())) idx.push(i);
  if (!idx.length) return null;
  const i = pick(idx);
  const ch = word[i].toLowerCase();
  const sub = pick([...NEIGHBORS.get(ch)].filter((c) => c !== ch));
  return { typo: word.slice(0, i) + sub + word.slice(i + 1), index: i };
}

/**
 * Build a typo hole around `word`.
 * `recent` = the player's last words (used first, in order), `pool` = filler words.
 * The misspelled word lands in the first ~60% of the line, far from the caret (which starts at the end).
 */
export function buildTypoHole(word, { recent = [], pool = [], maxChars = 72 } = {}) {
  const t = makeTypo(word);
  if (!t) return null;
  const fill = pool.filter((w) => /^[a-z]{2,6}$/.test(w));
  const words = [];
  let len = word.length;
  const add = (w) => {
    if (!w || len + 1 + w.length > maxChars) return false;
    words.push(w);
    len += 1 + w.length;
    return true;
  };
  for (const w of recent) if (w !== word && words.length < 7) add(w);
  let guard = 0;
  while (words.length < 10 && guard++ < 200 && fill.length) add(pick(fill));
  if (words.length < 4) return null;
  const n = words.length + 1;
  const slot = (Math.random() * Math.max(1, Math.floor(n * 0.6))) | 0;
  const fixedWords = [...words];
  fixedWords.splice(slot, 0, word);
  const lineWords = [...words];
  lineWords.splice(slot, 0, t.typo);
  const start = lineWords.slice(0, slot).reduce((s, w) => s + w.length + 1, 0);
  return {
    line: lineWords.join(" "),
    fixed: fixedWords.join(" "),
    wordStart: start,
    wordLen: word.length,
    typoIndex: t.index,
  };
}

/* ---------- Par: BFS over caret positions with this OS's moves ---------- */

const isW = (c) => c !== undefined && !/\s/.test(c);
function wordLeft(s, p) {
  while (p > 0 && !isW(s[p - 1])) p--;
  while (p > 0 && isW(s[p - 1])) p--;
  return p;
}
function wordRight(s, p) {
  const L = s.length;
  if (IS_MAC) {
    // ⌥→ lands on the END of the word
    while (p < L && !isW(s[p])) p++;
    while (p < L && isW(s[p])) p++;
  } else {
    // Ctrl→ lands on the START of the next word
    while (p < L && isW(s[p])) p++;
    while (p < L && !isW(s[p])) p++;
  }
  return p;
}

/** Fewest strokes from the line's end to a fixed line, plus the route (for the M2 replay). */
export function optimalStrokes(hole) {
  const s = hole.line;
  const L = s.length;
  const dist = new Array(L + 1).fill(Infinity);
  dist[L] = 0;
  const q = [L];
  while (q.length) {
    const p = q.shift();
    for (const np of [p - 1, p + 1, 0, L, wordLeft(s, p), wordRight(s, p)]) {
      if (np < 0 || np > L || dist[np] <= dist[p] + 1) continue;
      dist[np] = dist[p] + 1;
      q.push(np);
    }
  }
  const bad = hole.wordStart + hole.typoIndex;
  return Math.min(
    dist[bad + 1] + 2, // Backspace + the right letter
    dist[bad] + 2, // Delete + the right letter
    dist[hole.wordStart + hole.wordLen] + 1 + hole.wordLen, // delete-word + retype
  );
}

export function grade(strokes, optimal) {
  const par = optimal + 2;
  if (strokes <= optimal) return { grade: "Eagle!", points: 40 };
  if (strokes === optimal + 1) return { grade: "Birdie!", points: 30 };
  if (strokes === par) return { grade: "Par", points: 20 };
  if (strokes <= par + 5) return { grade: "Bogey", points: 10 };
  return { grade: "Over par", points: 5 };
}

/* ---------- The hole ---------- */

const KEYS = IS_MAC
  ? [["⌥ ← →", "jump a word"], ["⌘ ← →", "line start / end"], ["⌥ Delete", "delete a word"]]
  : [["Ctrl ← →", "jump a word"], ["Home / End", "line start / end"], ["Ctrl Backspace", "delete a word"]];

const norm = (s) => s.replace(/\s+/g, " ").trim().toLowerCase();
const MODIFIERS = new Set(["Shift", "Control", "Alt", "Meta", "CapsLock", "Fn", "OS"]);

export function mountCursorGolf(host, { hole, onComplete } = {}) {
  injectStyles();
  const optimal = optimalStrokes(hole);
  const par = optimal + 2;
  let strokes = 0;
  let done = false;

  const root = document.createElement("div");
  root.className = "cg-root";
  root.innerHTML = `
    <div class="cg-head">
      <span class="cg-title">⛳ Cursor Golf</span>
      <span class="cg-score"></span>
    </div>
    <div class="cg-hint">Fix the typo in the fewest keystrokes. The cursor starts at the end of the line.</div>
    <input class="cg-line" type="text" spellcheck="false" autocomplete="off" autocapitalize="off" />
    <div class="cg-keys">${KEYS.map(([k, d]) => `<span><kbd>${k}</kbd> ${d}</span>`).join("")}</div>`;
  host.appendChild(root);

  const input = root.querySelector(".cg-line");
  const scoreEl = root.querySelector(".cg-score");
  input.value = hole.line;
  input.size = Math.max(20, hole.line.length + 2);
  const showScore = () => (scoreEl.textContent = `Strokes ${strokes} · Par ${par}`);
  showScore();

  const focus = () => {
    if (done) return;
    input.focus();
  };
  focus();
  input.setSelectionRange(hole.line.length, hole.line.length);

  input.addEventListener("keydown", (e) => {
    if (done) return e.preventDefault();
    if (MODIFIERS.has(e.key)) return;
    if (e.key === "Enter" || e.key === "Tab") e.preventDefault();
    strokes++;
    showScore();
  });
  // keys lesson: no mouse caret placement, no pasting the answer in
  input.addEventListener("mousedown", (e) => e.preventDefault());
  input.addEventListener("beforeinput", (e) => {
    if (done || e.inputType === "insertFromPaste" || e.inputType === "insertFromDrop") e.preventDefault();
  });
  input.addEventListener("blur", () => setTimeout(focus, 0));
  input.addEventListener("input", () => {
    if (done || norm(input.value) !== norm(hole.fixed)) return;
    done = true;
    const g = grade(strokes, optimal);
    root.classList.add("cg-done");
    scoreEl.textContent = `${g.grade} · ${strokes} strokes (par ${par})`;
    input.blur();
    setTimeout(() => onComplete?.({ strokes, optimal, par, ...g }), 700);
  });

  return {
    input,
    focus,
    destroy() {
      done = true;
      root.remove();
    },
  };
}

function injectStyles() {
  if (document.getElementById("cg-styles")) return;
  const st = document.createElement("style");
  st.id = "cg-styles";
  st.textContent = `
.cg-root{position:absolute;left:50%;top:150px;transform:translateX(-50%);z-index:12;
  max-width:calc(100% - 32px);background:#fff;color:#111;border:2px solid #0b4f0b;border-radius:12px;
  padding:12px 16px;box-shadow:0 8px 24px rgba(0,0,0,.22);font-family:Palanquin,system-ui,sans-serif}
.cg-head{display:flex;justify-content:space-between;gap:16px;align-items:baseline;flex-wrap:wrap}
.cg-title{font-weight:800;font-size:1.15rem;color:#0b4f0b}
.cg-score{font-weight:700;font-variant-numeric:tabular-nums}
.cg-hint{font-size:.9rem;opacity:.75;margin:4px 0 10px}
.cg-line{display:block;max-width:100%;box-sizing:border-box;font:600 20px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;
  padding:8px 10px;border:1px solid #bbb;border-radius:8px;background:#fafafa;color:#111;caret-color:#d22;cursor:default}
.cg-line:focus{outline:2px solid #3a78ff;outline-offset:1px}
.cg-keys{display:flex;flex-wrap:wrap;gap:6px 16px;margin-top:10px;font-size:.88rem}
.cg-keys kbd{background:#222;color:#fff;border-radius:6px;padding:1px 7px;font-family:ui-monospace,Menlo,Consolas,monospace}
.cg-done{border-color:#d8a400}
.cg-done .cg-score{color:#0b4f0b}`;
  document.head.appendChild(st);
}
