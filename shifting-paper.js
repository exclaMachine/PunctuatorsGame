// shifting-paper.js — "The Shifting Paper": the page-break lesson.
//
// Headings like "Works Cited" must start at the top of a page. You can push one down by
// mashing Enter (blank ¶ lines) or with a real page break (Ctrl/⌘+Enter). Then the paper is
// "turned in" and revisions land ABOVE the heading: blank lines slide with the text, page
// breaks hold. See docs/paper-formatting.md.
//
// Self-contained on purpose so it can be hosted two ways:
//   standalone — shifting-paper.html mounts it with every level + a level picker;
//   as a lesson — any page can do
//       import { mountShiftingPaper } from "./shifting-paper.js";
//       const game = mountShiftingPaper(el, { levels: ["works-cited"], lesson: true,
//                                             onComplete: (r) => { game.destroy(); ... } });
//   It injects its own <style>, listens for keys on window in the CAPTURE phase and stops
//   propagation of the keys it handles, so a host's own keydown handlers stay quiet while it
//   is mounted. destroy() removes the listener and the DOM.

const LPP = 16; // lines per page
const WRAP = 44; // characters per line (the paper font is sized so this fits)
const IS_MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
const MOD = IS_MAC ? "⌘" : "Ctrl";
const STORE_KEY = "shiftingPaper.progress";

// ─── Text ─────────────────────────────────────────────────────────────────────
const BODY = [
  "The semicolon is the most misunderstood mark in the English language.",
  "It is stronger than a comma, yet softer than a period; it joins two thoughts that belong together.",
  "Many writers avoid it entirely, fearing that they will use it wrong.",
  "Others scatter it everywhere, like pepper on a dish that did not need any.",
  "Used well, the semicolon lets an argument breathe without stopping.",
  "Consider a list that already contains commas: Paris, France; Lagos, Nigeria; and Lima, Peru.",
  "Without the semicolon, that sentence collapses into a pile of cities.",
  "Critics call the mark pretentious, but clarity is never pretentious.",
  "A comma splice, after all, is simply a semicolon that lost its nerve.",
  "Teachers who ban the mark often mean well; they simply want fewer errors to grade.",
  "Yet a writer who never takes the risk never learns the rhythm.",
  "The semicolon asks the reader to hold two ideas at once and see how they connect.",
  "That is not decoration; that is thinking made visible on the page.",
  "In the end, the semicolon deserves a place in every writer's toolkit.",
];
const ADDED = [
  "For example, Dickens stacked clause upon clause with semicolons until the sentence hummed.",
  "This point deserves one more piece of evidence, so here it is in full.",
  "A survey of style guides found the mark recommended far more often than banned.",
  "Even text messages, famously informal, have quietly adopted the winking semicolon.",
  "Here the argument needs a bridge, and the semicolon builds it.",
];
const ENTRIES = [
  "Comma, Oxford. Lists I Have Ended. Serial Press, 2019.",
  "Dash, Em. “Interrupting, Politely.” Journal of Pauses, vol. 12, no. 3, 2021, pp. 44–58.",
  "Period, Full. The Last Word. Endstop Books, 2015.",
  "Colon, Semi. “Half a Stop, Twice the Nerve.” Punctuation Quarterly, vol. 8, 2022, pp. 3–19.",
];
const SURVEY = [
  "1. How often do you use semicolons?",
  "2. Has a teacher ever told you not to?",
  "3. Can you define a comma splice?",
  "4. Which mark do you overuse most?",
  "5. Would you defend the semicolon in public?",
  "6. Do you read your writing aloud?",
];
const TITLE_PAGE = ["", "", "", "", "The Semicolon: A Defense", "", "Your Name", "Professor Grammaticus", "ENG 101", "5 December 2026"];
const MLA_HEADER = ["Your Name", "Professor Grammaticus", "ENG 101", "5 December 2026"];

function wrap(text, width) {
  const out = [];
  let line = "";
  for (const w of text.split(/\s+/)) {
    if (!line) line = w;
    else if ((line + " " + w).length <= width) line += " " + w;
    else { out.push(line); line = w; }
  }
  if (line) out.push(line);
  return out;
}
function trimTo(t, max) {
  if (t.length <= max) return t;
  const cut = t.lastIndexOf(" ", max);
  return t.slice(0, cut > 0 ? cut : max);
}
function endSentence(t) {
  return t.replace(/[\s,;:—–-]+$/, "").replace(/[.!?”]?$/, (m) => (m === "”" ? "”" : "."));
}
// A writer hands out exact line counts from an endless stream of a pool's text.
function makeWriter(pool) {
  const lines = wrap(pool.concat(pool, pool).join(" "), WRAP);
  let i = 0;
  return (n, added = false) => {
    const out = [];
    for (let k = 0; k < n; k++) {
      let t = lines[i++ % lines.length];
      if (k === 0 && !added) t = trimTo(t, WRAP - 6); // first-line indent
      if (k === n - 1) t = endSentence(trimTo(t, 16 + ((i * 7) % 18)));
      out.push({ t, added });
    }
    return out;
  };
}

// ─── Blocks ───────────────────────────────────────────────────────────────────
// kinds: meta (left lines) · title (centered lines) · heading · para · entry · list · blank · break
const L = (arr) => arr.map((t) => ({ t }));
const meta = () => ({ kind: "meta", lines: L(MLA_HEADER) });
const titlePage = () => ({ id: "title", kind: "title", lines: L(TITLE_PAGE) });
const heading = (id, text, required = true) => ({ id, kind: "heading", text, required });
const entries = (n) =>
  ENTRIES.slice(0, n).map((e) => {
    const first = wrap(e, WRAP)[0];
    const rest = wrap(e.slice(first.length).trim(), WRAP - 5);
    return { kind: "entry", lines: L([first, ...rest]) };
  });
const survey = (n) => ({ kind: "list", lines: L(SURVEY.slice(0, n)) });
const PAD = { kind: "pad" }; // replaced at build time with exactly enough blanks (roommate level)

// Each level builds fresh blocks from a writer, plus the revision rounds that hit it.
export const LEVELS = [
  {
    id: "works-cited",
    title: "Works Cited",
    goal: "Your essay is done. Get <b>Works Cited</b> to start at the top of a new page, then turn it in.",
    build: (p) => [meta(), heading("t", "The Semicolon: A Defense", false), para("p1", p(7)), para("p2", p(8)), para("p3", p(9)),
      heading("wc", "Works Cited"), ...entries(3)],
    rounds: [
      { by: "Professor Grammaticus", revisions: [{ target: "p2", add: 3, note: "Give an example here." }] },
    ],
  },
  {
    id: "title-page",
    title: "Title Page",
    goal: "The title page sits alone on page 1. Start the <b>essay</b> on page 2 and <b>Works Cited</b> on a page of its own.",
    build: (p) => [titlePage(), heading("body", "The Semicolon: A Defense"), para("p1", p(8)), para("p2", p(10)), para("p3", p(7)),
      heading("wc", "Works Cited"), ...entries(3)],
    rounds: [
      { by: "Professor Grammaticus", revisions: [
        { target: "title", lines: ["Section 004"], note: "Add your course section." },
        { target: "p1", add: 2, note: "Your thesis needs one more sentence." },
      ] },
    ],
  },
  {
    id: "appendix",
    title: "The Appendix",
    goal: "Four parts, four pages to start: the <b>essay</b>, <b>Works Cited</b> and <b>Appendix A</b>. Two rounds of feedback are coming.",
    build: (p) => [titlePage(), heading("body", "The Semicolon: A Defense"), para("p1", p(9)), para("p2", p(12)), para("p3", p(10)),
      heading("wc", "Works Cited"), ...entries(3), heading("app", "Appendix A: Survey"), survey(6)],
    rounds: [
      { by: "Professor Grammaticus", revisions: [{ target: "p2", add: 4, note: "Develop this paragraph." }] },
      { by: "Your peer reviewer", revisions: [
        { target: "title", lines: ["Draft 2"], note: "Mark which draft this is." },
        { target: "p1", cut: 3, note: "Wordy. Cut this down." },
        { target: "p3", add: 1, note: "Needs a concluding sentence." },
      ] },
    ],
  },
  {
    id: "roommate",
    title: "Roommate's Draft",
    goal: "Your roommate “formatted” this paper by mashing Enter. <b>Backspace every blank ¶ line</b> and use page breaks instead.",
    cleanup: true,
    build: (p) => [titlePage(), PAD, heading("body", "The Semicolon: A Defense"), para("p1", p(10)), para("p2", p(9)), para("p3", p(8)),
      PAD, heading("wc", "Works Cited"), ...entries(4)],
    rounds: [
      { by: "Professor Grammaticus", revisions: [
        { target: "p2", add: 2, note: "Explain the comma splice." },
        { target: "p3", cut: 1, note: "Trim the ending." },
      ] },
    ],
  },
  {
    id: "final-draft",
    title: "Final Draft",
    goal: "The whole paper: title page, <b>Abstract</b>, <b>essay</b>, <b>Works Cited</b>, <b>Appendix A</b>. Three rounds of feedback.",
    build: (p) => [titlePage(), heading("abs", "Abstract"), para("pa", p(6)), heading("body", "The Semicolon: A Defense"),
      para("p1", p(10)), para("p2", p(9)), para("p3", p(11)), para("p4", p(7)),
      heading("wc", "Works Cited"), ...entries(4), heading("app", "Appendix A: Survey"), survey(5)],
    rounds: [
      { by: "Professor Grammaticus", revisions: [
        { target: "pa", add: 2, note: "State your method." },
        { target: "p2", add: 3, note: "Give a real example." },
      ] },
      { by: "Your peer reviewer", revisions: [{ target: "p3", cut: 4, note: "This repeats paragraph 1." }] },
      { by: "The Writing Center", revisions: [
        { target: "title", lines: ["Word count: 1,512"], note: "Add your word count." },
        { target: "p4", add: 2, note: "End with a call to action." },
      ] },
    ],
  },
];
function para(id, lines) { return { id, kind: "para", lines }; }

function linesOf(b) {
  if (b.kind === "heading") return [{ t: b.text }];
  if (b.kind === "blank") return [{ t: "" }];
  return b.lines;
}

// Flow blocks into pages of LPP lines. A page break ends its page (unless the page is still
// empty, so a break never makes a blank page) and takes no line of its own.
function layout(blocks) {
  const pages = [{ rows: [], n: 0 }];
  let cur = pages[0];
  const pos = new Map();
  const newPage = () => { cur = { rows: [], n: 0 }; pages.push(cur); };
  blocks.forEach((b, i) => {
    if (b.kind === "break") {
      pos.set(b, { page: pages.length - 1, line: cur.n });
      cur.rows.push({ b, i, kind: "break" });
      if (cur.n > 0) newPage();
      return;
    }
    const ls = linesOf(b);
    ls.forEach((ln, k) => {
      if (cur.n >= LPP) newPage();
      if (k === 0) pos.set(b, { page: pages.length - 1, line: cur.n });
      cur.rows.push({ b, i, k, kind: b.kind, ln, last: k === ls.length - 1 });
      cur.n++;
    });
  });
  return { pages, pos };
}

function resolvePads(blocks) {
  let idx;
  while ((idx = blocks.findIndex((b) => b.kind === "pad")) >= 0) {
    blocks.splice(idx, 1);
    const { pos } = layout(blocks);
    const line = pos.get(blocks[idx]).line;
    if (line > 0) blocks.splice(idx, 0, ...Array.from({ length: LPP - line }, () => ({ kind: "blank" })));
  }
  return blocks;
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const CSS = `
.sp-root{ --sp-ink:var(--ink,#15131f); --sp-red:#c8102e; --sp-ok:#1d6fe0; --sp-desk:#c9b79a; --sp-gold:var(--accent-2,#ffc62e);
  position:relative; font-family:var(--font-body,'Palanquin',system-ui,sans-serif); color:var(--sp-ink); }
.sp-root *{ box-sizing:border-box; }
.sp-root [hidden]{ display:none !important; } /* the modal/toast set display, which would beat [hidden] */
.sp-bar{ display:flex; flex-wrap:wrap; gap:10px 16px; align-items:center; margin-bottom:12px; }
.sp-levels{ display:flex; flex-wrap:wrap; gap:6px; }
.sp-levels button{ font:inherit; font-size:.85rem; padding:4px 10px; border:2px solid var(--sp-ink); border-radius:999px; background:#fff; cursor:pointer; }
.sp-levels button[aria-current="true"]{ background:var(--sp-ink); color:#fff; }
.sp-levels button:disabled{ opacity:.35; cursor:not-allowed; }
.sp-goal{ flex:1 1 320px; font-size:1rem; line-height:1.35; background:#fff; border:2px solid var(--sp-ink); border-radius:10px; padding:8px 12px; box-shadow:3px 3px 0 var(--sp-ink); }
.sp-main{ display:flex; gap:16px; align-items:flex-start; }
.sp-side{ flex:0 0 270px; display:flex; flex-direction:column; gap:10px; }
.sp-card{ background:#fff; border:2px solid var(--sp-ink); border-radius:10px; padding:10px 12px; box-shadow:3px 3px 0 var(--sp-ink); }
.sp-card h3{ margin:0 0 6px; font-size:.8rem; letter-spacing:.06em; text-transform:uppercase; opacity:.7; }
.sp-chip{ display:flex; gap:6px; align-items:baseline; width:100%; text-align:left; font:inherit; font-size:.88rem; padding:4px 6px; margin:2px 0;
  border:1px solid transparent; border-radius:6px; background:none; cursor:pointer; }
.sp-chip[aria-current="true"]{ border-color:var(--sp-ink); background:#fff8dc; }
.sp-chip .sp-mark{ font-weight:700; width:1em; flex:none; }
.sp-chip.ok .sp-mark{ color:var(--sp-ok); } .sp-chip.bad .sp-mark{ color:var(--sp-red); }
.sp-chip small{ opacity:.7; }
.sp-keys{ display:flex; flex-direction:column; gap:4px; }
.sp-key{ display:flex; gap:8px; align-items:center; font:inherit; font-size:.85rem; text-align:left; background:none; border:1px solid transparent; border-radius:6px; padding:3px 4px; cursor:pointer; }
.sp-key:hover{ border-color:#ccc; background:#fafafa; }
.sp-key .sp-kbds{ flex:none; min-width:94px; }
.sp-key.new{ animation:sp-glow 1.6s ease-out 2; }
.sp-root kbd{ display:inline-block; font:600 .78rem/1 ui-monospace,Menlo,monospace; padding:3px 6px; border:1px solid #888; border-bottom-width:3px; border-radius:5px; background:#f6f6f6; color:#111; margin-right:2px; }
.sp-turnin{ font:inherit; font-weight:700; font-size:1rem; padding:10px; border:2px solid var(--sp-ink); border-radius:10px; background:var(--accent,#d62828); color:#fff; cursor:pointer; box-shadow:3px 3px 0 var(--sp-ink); }
.sp-turnin:disabled{ background:#bbb; cursor:not-allowed; }
.sp-why{ font-size:.8rem; opacity:.75; margin-top:-4px; }
.sp-notes{ display:flex; flex-direction:column; gap:6px; }
.sp-note{ font-family:'Segoe Print','Bradley Hand','Comic Sans MS',cursive; color:var(--sp-red); font-size:.92rem; background:#fff; border:2px dashed var(--sp-red); border-radius:8px; padding:6px 8px; animation:sp-drop .35s ease-out; }
.sp-note b{ font-family:var(--font-body,system-ui,sans-serif); font-size:.72rem; text-transform:uppercase; letter-spacing:.05em; display:block; color:var(--sp-ink); opacity:.7; }
.sp-desk{ flex:1 1 auto; min-width:0; background:var(--sp-desk); border:2px solid var(--sp-ink); border-radius:12px; padding:16px; max-height:78vh; overflow:auto; }
.sp-pages{ display:flex; flex-wrap:wrap; gap:16px; justify-content:flex-start; }
.sp-desk.shake{ animation:sp-shake .5s; }
.sp-page{ position:relative; flex:none; width:270px; height:336px; padding:22px 24px; background:#fff; box-shadow:0 2px 0 #0002,3px 4px 10px #0003;
  font:11px/17px 'Times New Roman',Times,serif; color:#111; overflow:hidden; }
.sp-pnum{ position:absolute; right:14px; bottom:6px; font-size:9px; opacity:.55; }
.sp-line{ height:17px; white-space:nowrap; overflow:hidden; }
.sp-line.title{ text-align:center; }
.sp-line.heading{ text-align:center; font-weight:700; cursor:pointer; }
.sp-line.heading.req{ border-radius:3px; }
.sp-line.heading.bad{ background:#ffe3e6; box-shadow:inset 3px 0 0 var(--sp-red); }
.sp-line.heading.cur{ background:#fff3b8; }
.sp-line.heading.bad.cur{ background:#ffd6c2; }
.sp-line.para.first{ text-indent:2.2em; }
.sp-line.entry.cont{ padding-left:2.2em; }
.sp-line .added{ color:var(--sp-red); text-decoration:underline; text-decoration-color:#c8102e66; }
.sp-line.cut{ text-decoration:line-through; color:var(--sp-red); opacity:.6; }
.sp-line.flash{ animation:sp-flash 1s ease-out; }
.sp-pil{ color:#1d6fe0; font-family:system-ui,sans-serif; font-size:10px; margin-left:2px; opacity:.85; }
.sp-hide-marks .sp-pil, .sp-hide-marks .sp-break span{ visibility:hidden; }
.sp-line.blank .sp-pil{ color:var(--sp-red); font-weight:700; opacity:1; }
.sp-caret{ display:inline-block; width:2px; height:13px; background:#111; vertical-align:-2px; margin-right:3px; animation:sp-blink 1s steps(1) infinite; }
.sp-break{ height:8px; display:flex; align-items:center; justify-content:center; font:600 7.5px/1 system-ui,sans-serif; color:#1d6fe0; letter-spacing:.08em;
  background:repeating-linear-gradient(90deg,#1d6fe0 0 3px,transparent 3px 6px) center/100% 1px no-repeat; }
.sp-break span{ background:#fff; padding:0 4px; }
.sp-break.cur-before{ outline:1px dashed #999; }
.sp-toast{ position:fixed; left:50%; bottom:24px; transform:translateX(-50%); background:var(--sp-ink); color:#fff; padding:8px 14px; border-radius:8px; font-size:.95rem; z-index:50; pointer-events:none; }
.sp-modal{ position:absolute; inset:0; display:grid; place-items:center; background:#15131f66; z-index:40; border-radius:12px; padding:16px; }
.sp-modal-card{ max-width:500px; width:100%; background:#fff; border:3px solid var(--sp-ink); border-radius:14px; box-shadow:5px 5px 0 var(--sp-ink); padding:18px 20px; animation:sp-drop .3s ease-out; }
.sp-modal-card h2{ margin:0 0 8px; font-family:var(--font-display,'Bangers',system-ui,sans-serif); font-size:1.9rem; letter-spacing:.04em; font-weight:400; }
.sp-modal-card ul{ margin:6px 0 10px; padding-left:0; list-style:none; }
.sp-modal-card li{ padding:2px 0; }
.sp-modal-card p{ line-height:1.45; margin:8px 0; }
.sp-modal-btns{ display:flex; flex-wrap:wrap; gap:8px; margin-top:12px; }
.sp-modal-btns button{ font:inherit; font-weight:600; padding:8px 14px; border:2px solid var(--sp-ink); border-radius:8px; background:#fff; cursor:pointer; }
.sp-modal-btns button.primary{ background:var(--sp-ink); color:#fff; }
.sp-lesson .sp-desk{ max-height:60vh; }
@keyframes sp-blink{ 50%{ opacity:0; } }
@keyframes sp-flash{ from{ background:#ffd3d9; } to{ background:transparent; } }
@keyframes sp-drop{ from{ transform:translateY(-8px); opacity:0; } to{ transform:none; opacity:1; } }
@keyframes sp-glow{ 0%{ background:#fff3b8; } 100%{ background:transparent; } }
@keyframes sp-shake{ 0%,100%{ transform:none; } 20%{ transform:translate(-4px,1px) rotate(-.3deg); } 40%{ transform:translate(4px,-1px) rotate(.3deg); }
  60%{ transform:translate(-3px,0); } 80%{ transform:translate(2px,1px); } }
@media (max-width:760px){ .sp-main{ flex-direction:column; } .sp-side{ flex:none; width:100%; } .sp-desk{ width:100%; } }
`;
function injectStyles() {
  if (document.getElementById("sp-styles")) return;
  const s = document.createElement("style");
  s.id = "sp-styles";
  s.textContent = CSS;
  document.head.appendChild(s);
}

function loadProgress() {
  try { return Object.assign({ unlocked: 0, learned: false }, JSON.parse(localStorage.getItem(STORE_KEY) || "{}")); }
  catch { return { unlocked: 0, learned: false }; }
}
function saveProgress(p) { try { localStorage.setItem(STORE_KEY, JSON.stringify(p)); } catch {} }

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const kbd = (...keys) => keys.map((k) => `<kbd>${esc(k)}</kbd>`).join("");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ─── Mount ────────────────────────────────────────────────────────────────────
/**
 * @param {HTMLElement} host
 * @param {{levels?: (string|object)[], lesson?: boolean, persist?: boolean,
 *          onComplete?: (r:{levelId:string, keystrokes:number, par:number}) => void}} opts
 *   levels  — level ids (or level objects) to play; default every level.
 *   lesson  — compact mode: no level picker; after the last level passes, the result card's
 *             button calls onComplete instead of offering a next level.
 *   persist — remember unlocked levels in localStorage (default: !lesson).
 */
export function mountShiftingPaper(host, opts = {}) {
  injectStyles();
  const levels = (opts.levels || LEVELS).map((l) => (typeof l === "string" ? LEVELS.find((x) => x.id === l) : l)).filter(Boolean);
  const lesson = !!opts.lesson;
  const persist = opts.persist ?? !lesson;
  const progress = persist ? loadProgress() : { unlocked: levels.length - 1, learned: false };

  const root = document.createElement("div");
  root.className = "sp-root" + (lesson ? " sp-lesson" : "");
  root.innerHTML = `
    <div class="sp-bar">
      <div class="sp-levels" ${lesson ? "hidden" : ""}></div>
      <div class="sp-goal"></div>
    </div>
    <div class="sp-main">
      <div class="sp-side">
        <div class="sp-card"><h3>Must start a page</h3><div class="sp-status"></div></div>
        <div class="sp-card"><h3>Keys</h3><div class="sp-keys"></div></div>
        <button class="sp-turnin" type="button"></button>
        <div class="sp-why"></div>
        <div class="sp-notes"></div>
      </div>
      <div class="sp-desk"><div class="sp-pages"></div></div>
    </div>
    <div class="sp-modal" hidden><div class="sp-modal-card"></div></div>
    <div class="sp-toast" hidden></div>`;
  host.appendChild(root);
  const $ = (sel) => root.querySelector(sel);

  const S = {
    li: Math.min(progress.unlocked, levels.length - 1),
    blocks: [],
    history: [],
    cursor: 0,
    marks: true,
    phase: "edit", // edit | tremor | done
    keystrokes: 0,
    par: 0,
    learned: progress.learned,
    failedOnce: false,
    newKey: false,
  };
  const level = () => levels[S.li];
  const required = () => S.blocks.filter((b) => b.kind === "heading" && b.required);

  function startLevel(i) {
    S.li = i;
    const p = makeWriter(BODY);
    S.blocks = resolvePads(level().build(p));
    S.history = [];
    S.cursor = 0;
    S.phase = "edit";
    S.keystrokes = 0;
    const { pos } = layout(S.blocks);
    const blanks = S.blocks.filter((b) => b.kind === "blank").length;
    // par: one break per heading that needs one; the roommate level also deletes every blank
    S.par = level().cleanup ? blanks + required().length : required().filter((h) => pos.get(h).line > 0).length;
    $(".sp-notes").innerHTML = "";
    closeModal();
    render();
  }

  // ─── Editing ──
  function snapshot() { S.history.push(S.blocks.map((b) => ({ ...b, lines: b.lines && b.lines.map((l) => ({ ...l })) }))); }
  function curHeading() { return required()[S.cursor]; }
  function insert(kind) {
    if (kind === "break" && !S.learned) { S.learned = true; S.newKey = true; saveLearned(); }
    snapshot();
    S.blocks.splice(S.blocks.indexOf(curHeading()), 0, { kind });
    S.keystrokes++;
    render();
  }
  function del() {
    const i = S.blocks.indexOf(curHeading());
    const prev = S.blocks[i - 1];
    if (!prev || (prev.kind !== "blank" && prev.kind !== "break")) {
      toast("Nothing to delete. Backspace only removes the ¶ or page break right before the cursor.");
      return;
    }
    snapshot();
    S.blocks.splice(i - 1, 1);
    S.keystrokes++;
    render();
  }
  function undo() {
    if (!S.history.length) return toast("Nothing to undo.");
    S.blocks = S.history.pop();
    render();
  }
  function moveCursor(d) {
    const n = required().length;
    S.cursor = (S.cursor + d + n) % n;
    render();
    scrollToCursor();
  }
  function toggleMarks() {
    S.marks = !S.marks;
    toast(S.marks ? "Formatting marks shown (¶)." : "Formatting marks hidden. The blank lines are still there!");
    render();
  }
  function saveLearned() { if (persist) { progress.learned = true; saveProgress(progress); } }

  function status() {
    const { pos } = layout(S.blocks);
    const req = required().map((h) => ({ h, ...pos.get(h), ok: pos.get(h).line === 0 }));
    const blanks = S.blocks.filter((b) => b.kind === "blank").length;
    return { req, blanks, allOk: req.every((r) => r.ok) };
  }
  function canTurnIn(st) {
    if (!st.allOk) return "Every heading in the list must start at the top of a page.";
    if (level().cleanup && st.blanks) return `${st.blanks} blank ¶ line${st.blanks > 1 ? "s" : ""} left. Your roommate's mess has to go.`;
    return "";
  }

  // ─── Rendering ──
  function render() {
    const { pages } = layout(S.blocks);
    const st = status();
    const cur = curHeading();
    const badSet = new Set(st.req.filter((r) => !r.ok).map((r) => r.h));
    const lv = level();

    $(".sp-levels").innerHTML = levels.map((l, i) =>
      `<button type="button" data-l="${i}" aria-current="${i === S.li}" ${i > progress.unlocked ? "disabled" : ""}>${i + 1}. ${esc(l.title)}</button>`).join("");
    $(".sp-goal").innerHTML = `<b>${lesson ? "" : `Level ${S.li + 1}: `}${esc(lv.title)}.</b> ${lv.goal}`;

    $(".sp-status").innerHTML = st.req.map((r, i) =>
      `<button type="button" class="sp-chip ${r.ok ? "ok" : "bad"}" data-c="${i}" aria-current="${i === S.cursor}">
        <span class="sp-mark">${r.ok ? "✓" : "✗"}</span>
        <span>${esc(r.h.text)} <small>${r.ok ? `top of page ${r.page + 1}` : `line ${r.line + 1} of page ${r.page + 1}`}</small></span></button>`).join("") +
      (lv.cleanup ? `<div class="sp-chip ${st.blanks ? "bad" : "ok"}" style="cursor:default"><span class="sp-mark">${st.blanks ? "✗" : "✓"}</span><span>Stray blank lines: ${st.blanks}</span></div>` : "");

    const keyRows = [
      { k: kbd("↑") + kbd("↓"), label: "Choose a heading", act: "down" },
      { k: kbd("Enter"), label: "Insert a blank line (¶)", act: "blank" },
      S.learned || S.failedOnce || S.li > 0 ? { k: kbd(MOD) + kbd("Enter"), label: "<b>Insert a page break</b>", act: "break", isNew: S.newKey } : null,
      { k: kbd("Backspace"), label: "Delete the ¶ or break before the cursor", act: "del" },
      { k: kbd(MOD) + kbd("Z"), label: "Undo", act: "undo" },
      { k: kbd(MOD) + kbd("Shift") + kbd("8"), label: "Show / hide ¶ marks", act: "marks" },
    ].filter(Boolean);
    $(".sp-keys").innerHTML = keyRows.map((r) =>
      `<button type="button" class="sp-key${r.isNew ? " new" : ""}" data-a="${r.act}"><span class="sp-kbds">${r.k}</span><span>${r.label}</span></button>`).join("");
    S.newKey = false;

    const why = S.phase === "edit" ? canTurnIn(st) : "";
    const btn = $(".sp-turnin");
    btn.textContent = S.phase === "done" ? "Try this level again" : `Turn it in (${MOD}+S)`;
    btn.disabled = S.phase === "tremor" || (S.phase === "edit" && !!why);
    $(".sp-why").textContent = why;

    root.classList.toggle("sp-hide-marks", !S.marks);
    const pil = (cls = "") => `<span class="sp-pil ${cls}">¶</span>`;
    $(".sp-pages").innerHTML = pages.map((pg, pi) => {
      const rows = pg.rows.map((r) => {
        const b = r.b;
        if (r.kind === "break") return `<div class="sp-break"><span>PAGE BREAK ¶</span></div>`;
        const flash = b.flash ? " flash" : "";
        if (r.kind === "blank") return `<div class="sp-line blank${flash}">${pil()}</div>`;
        if (r.kind === "heading") {
          const isCur = b === cur && S.phase === "edit";
          const cls = ["heading", b.required ? "req" : "", badSet.has(b) ? "bad" : "", isCur ? "cur" : ""].join(" ");
          const idx = b.required ? required().indexOf(b) : -1;
          return `<div class="sp-line ${cls}" ${idx >= 0 ? `data-c="${idx}"` : ""}>${isCur ? '<span class="sp-caret"></span>' : ""}${esc(b.text)}${pil()}</div>`;
        }
        const t = r.ln.added ? `<span class="added">${esc(r.ln.t)}</span>` : esc(r.ln.t);
        const cls = [r.kind, r.k === 0 ? "first" : "cont", r.ln.cut ? "cut" : "", flash].join(" ");
        const end = r.last || r.kind === "title" || r.kind === "meta" || r.kind === "list";
        return `<div class="sp-line ${cls}">${t}${end ? pil() : ""}</div>`;
      }).join("");
      return `<div class="sp-page" data-p="${pi}">${rows}<div class="sp-pnum">${pi + 1}</div></div>`;
    }).join("");
  }

  function scrollToCursor() {
    const el = root.querySelector(".sp-line.cur");
    if (el) el.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
  }

  let toastTimer = 0;
  function toast(msg) {
    const t = $(".sp-toast");
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (t.hidden = true), 2400);
  }

  // ─── Turn in → revisions land → verdict ──
  async function turnIn() {
    if (S.phase === "done") return startLevel(S.li);
    if (S.phase !== "edit" || canTurnIn(status())) return;
    S.phase = "tremor";
    render();
    const add = makeWriter(ADDED);
    const notes = $(".sp-notes");
    notes.innerHTML = "";
    const desk = $(".sp-desk");
    for (const round of level().rounds) {
      for (const rev of round.revisions) {
        if (!root.isConnected) return;
        const b = S.blocks.find((x) => x.id === rev.target);
        const delta = rev.lines ? `+${rev.lines.length} line` : rev.add ? `+${rev.add} lines` : `−${rev.cut} lines`;
        notes.insertAdjacentHTML("beforeend", `<div class="sp-note"><b>${esc(round.by)} · ${delta}</b>“${esc(rev.note)}”</div>`);
        b.flash = true;
        if (rev.cut) {
          const keep = Math.max(1, b.lines.length - rev.cut);
          b.lines.slice(keep).forEach((l) => (l.cut = true));
          render();
          scrollTo(b);
          await sleep(900);
          b.lines = b.lines.slice(0, keep);
          b.lines[keep - 1] = { ...b.lines[keep - 1], t: endSentence(b.lines[keep - 1].t) };
        } else {
          const extra = rev.lines ? rev.lines.map((t) => ({ t, added: true })) : add(rev.add, true);
          b.lines = b.lines.concat(extra);
        }
        desk.classList.remove("shake");
        void desk.offsetWidth;
        desk.classList.add("shake");
        render();
        scrollTo(b);
        b.flash = false;
        await sleep(1100);
      }
    }
    if (!root.isConnected) return;
    S.phase = "done";
    render();
    verdict();
  }
  function scrollTo(b) {
    const { pos } = layout(S.blocks);
    const p = pos.get(b);
    const el = p && root.querySelector(`.sp-page[data-p="${p.page}"]`);
    if (el) el.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
  }

  function verdict() {
    const st = status();
    const pass = st.allOk;
    const blanksUsed = S.blocks.some((b) => b.kind === "blank");
    const isLast = S.li === levels.length - 1;
    let body = `<ul>${st.req.map((r) => r.ok
      ? `<li>✓ <b>${esc(r.h.text)}</b> held at the top of page ${r.page + 1}</li>`
      : `<li style="color:#c8102e">✗ <b>${esc(r.h.text)}</b> slid to line ${r.line + 1} of page ${r.page + 1}</li>`).join("")}</ul>`;
    if (pass) {
      body += `<p>The writing above every heading changed, and every page break held. That's why you use ${kbd(MOD) + kbd("Enter")} and not a stack of Enters.</p>
        <p style="opacity:.75">Keystrokes: ${S.keystrokes} · par ${S.par}</p>`;
      if (S.li + 1 > progress.unlocked && S.li + 1 < levels.length) { progress.unlocked = S.li + 1; if (persist) saveProgress(progress); }
    } else if (S.li === 0 && !S.learned) {
      S.failedOnce = true;
      S.newKey = true;
      body += `<p>Those blank lines (<b style="color:#c8102e">¶</b>) are part of your text. When your professor added sentences above them, they slid down with everything else, and Works Cited landed in the middle of a page.</p>
        <p>A <b>page break</b> means “start a new page here,” no matter what changes above it:<br>
        <span style="font-size:1.2rem">${kbd(MOD)} + ${kbd("Enter")}</span> &nbsp;(also <i>Insert → Page Break</i> in Word and Google Docs)</p>`;
    } else {
      body += `<p>${blanksUsed ? "Blank ¶ lines move with the text. Every edit above them pushes the heading somewhere new." : "Something above a heading moved it."}
        A page break (${kbd(MOD) + kbd("Enter")}) holds its place no matter what changes above it.</p>`;
    }
    const btns = [];
    if (pass && lesson && isLast) btns.push(`<button class="primary" data-m="complete">Continue</button>`);
    else if (pass && !isLast) btns.push(`<button class="primary" data-m="next">Next level →</button>`);
    btns.push(`<button class="${!pass || (isLast && !lesson) ? "primary" : ""}" data-m="retry">${pass ? "Play again" : "Try again"}</button>`);
    btns.push(`<button data-m="look">Look at the paper</button>`);
    openModal(`<h2>${pass ? "A+ · Every page held!" : "The paper shifted!"}</h2>${body}<div class="sp-modal-btns">${btns.join("")}</div>`);
  }

  function openModal(html) {
    $(".sp-modal-card").innerHTML = html;
    $(".sp-modal").hidden = false;
  }
  function closeModal() { $(".sp-modal").hidden = true; }
  const modalOpen = () => !$(".sp-modal").hidden;

  // ─── Input ──
  const SHORTCUT_HINT = { blank: [kbd("Enter")], break: [kbd(MOD), kbd("Enter")], del: [kbd("Backspace")], undo: [kbd(MOD), kbd("Z")], marks: [kbd(MOD), kbd("Shift"), kbd("8")] };
  function act(a, fromClick) {
    if (S.phase !== "edit" && a !== "marks") return;
    if (fromClick && SHORTCUT_HINT[a]) toast("Faster: " + SHORTCUT_HINT[a].join(" + ").replace(/<[^>]+>/g, ""));
    if (a === "down") moveCursor(1);
    else if (a === "up") moveCursor(-1);
    else if (a === "blank") insert("blank");
    else if (a === "break") insert("break");
    else if (a === "del") del();
    else if (a === "undo") undo();
    else if (a === "marks") toggleMarks();
  }

  function onClick(e) {
    const t = e.target.closest("button, [data-c]");
    if (!t || !root.contains(t)) return;
    if (t.dataset.l != null) { startLevel(+t.dataset.l); }
    else if (t.dataset.m) {
      const m = t.dataset.m;
      if (m === "next") startLevel(S.li + 1);
      else if (m === "retry") startLevel(S.li);
      else if (m === "look") closeModal();
      else if (m === "complete") opts.onComplete?.({ levelId: level().id, keystrokes: S.keystrokes, par: S.par });
    }
    else if (t.dataset.a) act(t.dataset.a, true);
    else if (t.dataset.c != null && S.phase === "edit") { S.cursor = +t.dataset.c; render(); }
    else if (t.classList.contains("sp-turnin")) turnIn();
    if (t.blur) t.blur();
  }

  function onKey(e) {
    if (!root.isConnected) return;
    const mod = e.ctrlKey || e.metaKey;
    let handled = true;
    if (modalOpen()) {
      if (e.key === "Enter" || e.key === "Escape") {
        const b = e.key === "Enter" ? root.querySelector(".sp-modal-btns .primary") : root.querySelector('[data-m="look"]');
        if (b) b.click();
      } else handled = false;
    } else if (e.key === "Enter" && mod) act("break");
    else if (e.key === "Enter") act("blank");
    else if (e.key === "Backspace") act("del");
    else if (e.key === "ArrowDown" || (e.key === "Tab" && !e.shiftKey)) act("down");
    else if (e.key === "ArrowUp" || (e.key === "Tab" && e.shiftKey)) act("up");
    else if (mod && e.shiftKey && e.code === "Digit8") act("marks");
    else if (mod && !e.shiftKey && e.key.toLowerCase() === "z") act("undo");
    else if (mod && e.key.toLowerCase() === "s") turnIn();
    else handled = false;
    if (handled) { e.preventDefault(); e.stopImmediatePropagation(); }
  }

  root.addEventListener("click", onClick);
  window.addEventListener("keydown", onKey, true);
  startLevel(S.li);

  return {
    destroy() {
      window.removeEventListener("keydown", onKey, true);
      clearTimeout(toastTimer);
      root.remove();
    },
  };
}
