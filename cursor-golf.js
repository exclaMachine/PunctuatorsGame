// cursor-golf.js — Cursor Golf: fix a typo far behind the caret in the fewest keystrokes.
// Mountable lesson (see docs/paper-formatting.md §6). The host builds the hole (buildHole) and
// mounts it; the module plays it in a REAL focused <input> so the caret moves exactly as on the
// player's OS, counts strokes, grades them against a BFS par, then replays the short route.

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
 * Build a hole around `word`: kind "typo" (one letter misspelled) or "double" (the word repeats).
 * `recent` = the player's last words (used first, in order), `pool` = filler words.
 * The bad spot lands in the first ~60% of the line, far from the caret (which starts at the end).
 * Returns null when the hole can't be built (a typo needs a letter with keyboard neighbours).
 */
export function buildHole(word, { kind = "typo", recent = [], pool = [], maxChars = 72 } = {}) {
  let bad;
  if (kind === "double") bad = `${word} ${word}`;
  else {
    const t = makeTypo(word);
    if (!t) return null;
    bad = t.typo;
  }
  const fill = pool.filter((w) => /^[a-z]{2,6}$/.test(w));
  const words = [];
  let len = bad.length;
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
  lineWords.splice(slot, 0, bad);
  return { kind, line: lineWords.join(" "), fixed: fixedWords.join(" ") };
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

const K = IS_MAC
  ? { left: "←", right: "→", home: "⌘←", end: "⌘→", wl: "⌥←", wr: "⌥→", bs: "⌫", del: "⌦", dw: "⌥⌫" }
  : { left: "←", right: "→", home: "Home", end: "End", wl: "Ctrl←", wr: "Ctrl→", bs: "⌫", del: "Del", dw: "Ctrl⌫" };

/** The one-key deletes from caret `p`: [chip, text after, caret after]. */
function deletes(s, p) {
  const out = [];
  if (p > 0) out.push([K.bs, s.slice(0, p - 1) + s.slice(p), p - 1]);
  if (p < s.length) out.push([K.del, s.slice(0, p) + s.slice(p + 1), p]);
  const w = wordLeft(s, p);
  if (w < p - 1) out.push([K.dw, s.slice(0, w) + s.slice(p), w]);
  return out;
}

/** What must be typed at caret `c` of `r` so it matches `nf` (normalized); null if nothing fits. */
function insertFor(r, c, nf) {
  if (norm(r) === nf) return "";
  const a = r.slice(0, c).replace(/\s+/g, " ").replace(/^ /, "").toLowerCase();
  const b = r.slice(c).replace(/\s+/g, " ").replace(/ $/, "").toLowerCase();
  if (nf.length < a.length + b.length || !nf.startsWith(a) || !nf.endsWith(b)) return null;
  const x = nf.slice(a.length, nf.length - b.length);
  return norm(r.slice(0, c) + x + r.slice(c)) === nf ? x : null;
}

/**
 * The fewest strokes from the line's end to the fixed line, and that route (for the replay):
 * BFS over caret positions with this OS's moves, then one delete + typing at the goal.
 * Route steps: { keys, strokes, text, caret } (state after the step).
 */
export function bestRoute(hole) {
  const s = hole.line;
  const L = s.length;
  const nf = norm(hole.fixed);
  const dist = new Array(L + 1).fill(Infinity);
  const prev = new Array(L + 1).fill(null);
  dist[L] = 0;
  const q = [L];
  while (q.length) {
    const p = q.shift();
    const moves = [
      [p - 1, K.left], [p + 1, K.right], [0, K.home], [L, K.end],
      [wordLeft(s, p), K.wl], [wordRight(s, p), K.wr],
    ];
    for (const [np, keys] of moves) {
      if (np < 0 || np > L || dist[np] <= dist[p] + 1) continue;
      dist[np] = dist[p] + 1;
      prev[np] = [p, keys];
      q.push(np);
    }
  }
  let best = null;
  for (let p = 0; p <= L; p++) {
    if (dist[p] === Infinity || (best && dist[p] + 1 >= best.strokes)) continue;
    for (const [keys, r, c] of deletes(s, p)) {
      const x = insertFor(r, c, nf);
      if (x === null) continue;
      const strokes = dist[p] + 1 + x.length;
      if (!best || strokes < best.strokes) best = { strokes, p, del: [keys, r, c], x };
    }
  }
  if (!best) return { strokes: L * 2, route: [] }; // unreachable for built holes
  const route = [];
  for (let p = best.p; prev[p]; p = prev[p][0]) route.unshift({ keys: prev[p][1], strokes: 1, text: s, caret: p });
  const [dk, r, c] = best.del;
  route.push({ keys: dk, strokes: 1, text: r, caret: c });
  if (best.x)
    route.push({
      keys: [...best.x].map((ch) => (ch === " " ? "␣" : ch)).join("-"),
      strokes: best.x.length,
      text: r.slice(0, c) + best.x + r.slice(c),
      caret: c + best.x.length,
    });
  return { strokes: best.strokes, route };
}

export function grade(strokes, optimal) {
  const par = optimal + 2;
  if (strokes <= optimal) return { grade: "Eagle!", points: 40 };
  if (strokes === optimal + 1) return { grade: "Birdie!", points: 30 };
  if (strokes === par) return { grade: "Par", points: 20 };
  if (strokes <= par + 5) return { grade: "Bogey", points: 10 };
  return { grade: "Over par", points: 5 };
}

/* ---------- Feel: hole sounds + the eagle streak ---------- */

// Real CC0 clips fetched by fetch-golf-sounds.sh; a missing file just stays silent. Web Audio (not
// <audio>) so the cheer can be scheduled from inside the final keystroke's gesture (Safari autoplay).
const SOUND_DIR = new URL("./sounds/golf/", import.meta.url);
let audio = null; // { ctx, buffers: Map<name, AudioBuffer> }, shared by every hole
function loadSounds() {
  if (audio) return audio;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  audio = { ctx: new AC(), buffers: new Map() };
  for (const name of ["putt", "cheer"])
    fetch(new URL(`${name}.mp3`, SOUND_DIR))
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
      .then((b) => audio.ctx.decodeAudioData(b))
      .then((buf) => audio.buffers.set(name, buf))
      .catch(() => {});
  return audio;
}
function play(name, delay = 0, volume = 1) {
  const buf = audio?.buffers.get(name);
  if (!buf) return;
  const src = audio.ctx.createBufferSource();
  src.buffer = buf;
  const gain = audio.ctx.createGain();
  gain.gain.value = volume;
  src.connect(gain).connect(audio.ctx.destination);
  src.start(audio.ctx.currentTime + delay);
}

// The "best round": eagles in a row, kept per OS (the keys differ, so the records do too).
const STREAK_KEY = "cursorGolf.eagleStreak";
const OS = IS_MAC ? "mac" : "other";
function readStreaks() {
  try {
    return JSON.parse(localStorage.getItem(STREAK_KEY)) || {};
  } catch {
    return {};
  }
}
export function loadStreak() {
  return { streak: 0, best: 0, ...readStreaks()[OS] };
}
/** Record one hole; returns { streak, best, prev, newBest }. */
export function recordHole(eagle) {
  const { streak: prev, best } = loadStreak();
  const streak = eagle ? prev + 1 : 0;
  const s = { streak, best: Math.max(best, streak) };
  try {
    localStorage.setItem(STREAK_KEY, JSON.stringify({ ...readStreaks(), [OS]: s }));
  } catch {}
  return { ...s, prev, newBest: streak > best };
}

/* ---------- The hole ---------- */

const KEYS = IS_MAC
  ? [["⌥ ← →", "jump a word"], ["⌘ ← →", "line start / end"], ["⌥ Delete", "delete a word"]]
  : [["Ctrl ← →", "jump a word"], ["Home / End", "line start / end"], ["Ctrl Backspace", "delete a word"]];

const norm = (s) => s.replace(/\s+/g, " ").trim().toLowerCase();
const MODIFIERS = new Set(["Shift", "Control", "Alt", "Meta", "CapsLock", "Fn", "OS"]);

export function mountCursorGolf(host, { hole, onComplete, sound = true, persist = true } = {}) {
  injectStyles();
  const snd = sound ? loadSounds() : null;
  const { strokes: optimal, route } = bestRoute(hole);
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
    <div class="cg-streak" hidden></div>
    <div class="cg-hint">${
      hole.kind === "double" ? "Delete the doubled word" : "Fix the typo"
    } in the fewest keystrokes. The cursor starts at the end of the line.</div>
    <input class="cg-line" type="text" spellcheck="false" autocomplete="off" autocapitalize="off" />
    <div class="cg-line cg-replay" hidden><span class="cg-rtext"></span><span class="cg-ghost"></span></div>
    <div class="cg-chips" hidden></div>
    <div class="cg-keys">${KEYS.map(([k, d]) => `<span><kbd>${k}</kbd> ${d}</span>`).join("")}</div>`;
  host.appendChild(root);

  const input = root.querySelector(".cg-line");
  const scoreEl = root.querySelector(".cg-score");
  const streakEl = root.querySelector(".cg-streak");
  const showStreak = (text) => {
    streakEl.textContent = text;
    streakEl.hidden = !text;
  };
  if (persist) {
    const { streak, best } = loadStreak();
    if (streak) showStreak(`🦅 Eagle streak ${streak} · best ${best}`);
  }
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
    if (snd && snd.ctx.state !== "running") snd.ctx.resume(); // inside a gesture, so it may start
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
    const eagle = strokes <= optimal;
    // the final keystroke is the putt; an eagle gets the gallery once the ball has dropped
    play("putt", 0, 0.9);
    if (eagle) play("cheer", 0.9, 0.8);
    let st = null;
    if (persist) {
      st = recordHole(eagle);
      if (eagle)
        showStreak(
          `🦅 Eagle streak ${st.streak} · best ${st.best}${st.newBest && st.streak > 1 ? " · new best!" : ""}`,
        );
      else if (st.prev) showStreak(`Eagle streak ended at ${st.prev} · best ${st.best}`);
    }
    root.classList.add("cg-done");
    scoreEl.textContent = `${g.grade} · you ${strokes} · best ${optimal} (par ${par})`;
    input.blur();
    const result = { strokes, optimal, par, ...g, eagleStreak: st?.streak ?? 0, bestStreak: st?.best ?? 0 };
    timer = setTimeout(() => replay(() => onComplete?.(result)), 600);
  });

  // ≈1.5 s: a ghost caret runs the short route over the original line, one key chip per hop
  let timer = 0;
  function replay(then) {
    const box = root.querySelector(".cg-replay");
    const textEl = box.querySelector(".cg-rtext");
    const ghost = box.querySelector(".cg-ghost");
    const chipsEl = root.querySelector(".cg-chips");
    if (!route.length) return then();
    box.style.width = `${input.offsetWidth}px`;
    input.hidden = true;
    box.hidden = chipsEl.hidden = false;
    chipsEl.innerHTML =
      `<span class="cg-rlabel">Short route</span>` + route.map((st) => `<kbd>${st.keys}</kbd>`).join("");
    const chips = [...chipsEl.querySelectorAll("kbd")];
    const show = (text, caret) => {
      textEl.textContent = text;
      ghost.style.left = `calc(10px + ${caret}ch)`;
    };
    show(hole.line, hole.line.length);
    const hop = Math.max(110, Math.min(300, 1500 / route.length));
    let i = 0;
    const step = () => {
      if (!root.isConnected) return;
      if (i === route.length) return void (timer = setTimeout(then, 600));
      chips.forEach((c, j) => c.classList.toggle("cg-on", j === i));
      chips[i].classList.add("cg-seen");
      show(route[i].text, route[i].caret);
      i++;
      timer = setTimeout(step, hop);
    };
    timer = setTimeout(step, 250);
  }

  return {
    input,
    focus,
    destroy() {
      done = true;
      clearTimeout(timer);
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
.cg-streak{font-size:.9rem;font-weight:700;color:#8a6a00;margin-top:2px}
.cg-line{display:block;max-width:100%;box-sizing:border-box;font:600 20px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;
  padding:8px 10px;border:1px solid #bbb;border-radius:8px;background:#fafafa;color:#111;caret-color:#d22;cursor:default}
.cg-line:focus{outline:2px solid #3a78ff;outline-offset:1px}
.cg-keys{display:flex;flex-wrap:wrap;gap:6px 16px;margin-top:10px;font-size:.88rem}
.cg-keys kbd{background:#222;color:#fff;border-radius:6px;padding:1px 7px;font-family:ui-monospace,Menlo,Consolas,monospace}
.cg-root [hidden]{display:none!important}
.cg-replay{position:relative;white-space:pre;overflow:hidden;min-height:1.5em}
.cg-ghost{position:absolute;top:6px;bottom:6px;width:2px;margin-left:-1px;background:#3a78ff;
  box-shadow:0 0 6px #3a78ff;transition:left .12s ease-out}
.cg-chips{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:10px;font-size:.9rem}
.cg-rlabel{font-weight:700;opacity:.7;margin-right:4px}
.cg-chips kbd{background:#eee;color:#888;border-radius:6px;padding:1px 7px;
  font-family:ui-monospace,Menlo,Consolas,monospace;transition:background .1s,color .1s}
.cg-chips kbd.cg-seen{background:#cfe3cf;color:#0b4f0b}
.cg-chips kbd.cg-on{background:#0b4f0b;color:#fff}
.cg-done{border-color:#d8a400}
.cg-done .cg-score{color:#0b4f0b}`;
  document.head.appendChild(st);
}
