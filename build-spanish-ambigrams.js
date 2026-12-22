// build-spanish-ambigrams.js — offline generator for the cross-language 180° ambigram maps.
//
//   node build-spanish-ambigrams.js            English -> Spanish  (englishToSpanishAmbigrams.js)
//   node build-spanish-ambigrams.js --spanish  Spanish -> Spanish  (spanishToSpanishAmbigrams.js)
//
// Options:
//   --english=<file>  English word list (default 2of12.txt — common words on purpose; enable1.txt for all)
//   --no-proper       drop Spanish entries that are capitalized in 2of12Espagnol.txt (Aarón, Jorge…)
//   --out=<file>      write somewhere other than the default output file
//
// A word flips when every letter (or digraph like "uu") has a 180° reading and the
// reversed sequence of readings spells a real Spanish word. Letters have several
// readings each, so trying every combination is ~4^n per word (≈19 billion candidates
// for 2of12 — the old POJOcreatorFunc.js version had to be run one letter at a time).
// Instead the search keeps only partial results that are an ENDING of some Spanish word
// (the flip builds the result back to front), which prunes almost every branch within
// two or three letters; the full run takes well under a second. Output is identical to
// the exhaustive search for the same map.

const fs = require("fs");

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const opt = (name, def) => {
  const a = args.find((x) => x.startsWith(`--${name}=`));
  return a ? a.slice(name.length + 3) : def;
};

const SPANISH_MODE = flag("spanish");
const ENGLISH_FILE = opt("english", "2of12.txt");
const SPANISH_FILE = "2of12Espagnol.txt";
const OUT = opt(
  "out",
  SPANISH_MODE ? "spanishToSpanishAmbigrams.js" : "englishToSpanishAmbigrams.js",
);

// ── 180° readings for English input letters (copied from AmbigramPairs in POJOcreatorFunc.js).
const ENGLISH_PAIRS = {
  a: ["e", "v", "h", "o"],
  b: ["q", "g", "e"],
  d: ["p", "g"],
  e: ["a", "e", "d", "b"],
  g: ["d", "g", "s", "b"],
  h: ["y", "h", "a", "m"],
  i: ["r", "e", "i"],
  j: ["l", "r"],
  l: ["j", "l", "t"],
  m: ["w", "uu", "h"],
  n: ["u", "n", "o"],
  o: ["e", "o", "n", "a"],
  p: ["d"],
  q: ["b"],
  r: ["j", "d", "y", "w"],
  s: ["e", "g", "s"],
  t: ["t", "l"],
  u: ["n"],
  v: ["a"],
  w: ["m", "nn", "y", "r"],
  x: ["x", "o"],
  y: ["h", "t", "r", "w"],
  z: ["z"],
};

// ── 180° readings for Spanish input letters, accents included (copied from
// AmbigramSpanishPairs in POJOcreatorFunc.js). Letters missing here (c, f, g, k, v, ü)
// have no reading, so Spanish words containing them never flip.
const SPANISH_PAIRS = {
  a: ["é", "e", "v", "h"],
  á: ["é", "e", "v", "h"],
  b: ["q", "g", "e"],
  d: ["p", "g"],
  e: ["a", "á", "e", "é", "ó", "o"],
  é: ["é", "e", "a", "ó", "o"],
  h: ["y", "h", "a"],
  i: ["r", "e", "i", "é", "í"],
  í: ["r", "e", "i", "é", "í"],
  j: ["l", "r"],
  l: ["j", "l", "t"],
  m: ["w", "uu"],
  n: ["u", "n", "ñ", "ú"],
  ñ: ["ñ", "n", "u", "ú"],
  o: ["e", "o", "é", "ó"],
  ó: ["ó", "o", "é", "e"],
  p: ["d"],
  q: ["b"],
  r: ["j", "d", "r"],
  s: ["e", "g", "s", "é"],
  t: ["t", "l"],
  u: ["n", "ñ"],
  ú: ["n", "ñ"],
  w: ["m", "nn"],
  x: ["x", "o", "ó"],
  y: ["h", "t", "r"],
  z: ["z"],
  uu: ["m"],
  nn: ["w"],
};

// English letters carry no accents, but the Spanish word they flip into may: any
// single-letter reading of a vowel or n may also be read with its mark.
const ACCENT = { a: "á", e: "é", i: "í", o: "ó", u: "ú", n: "ñ" };
const withAccents = (pairs) => {
  const out = {};
  for (const [k, outs] of Object.entries(pairs)) {
    const s = new Set(outs);
    for (const o of outs) if (ACCENT[o]) s.add(ACCENT[o]);
    out[k] = [...s];
  }
  return out;
};

const PAIRS = new Map(
  Object.entries(SPANISH_MODE ? SPANISH_PAIRS : withAccents(ENGLISH_PAIRS)),
);

// ── word lists
const readList = (file) =>
  fs.readFileSync(file, "utf8").split(/\r?\n/).map((w) => w.trim()).filter(Boolean);

let spanishRaw = readList(SPANISH_FILE);
if (flag("no-proper")) spanishRaw = spanishRaw.filter((w) => w === w.toLowerCase());
const SPANISH = new Set(spanishRaw.map((w) => w.toLowerCase()));

const inputWords = SPANISH_MODE
  ? [...SPANISH]
  : [...new Set(readList(ENGLISH_FILE).map((w) => w.toLowerCase()))];

// Every ending of every Spanish word ("" included) — the pruning set.
const ENDINGS = new Set();
for (const w of SPANISH) for (let i = 0; i <= w.length; i++) ENDINGS.add(w.slice(i));

// ── flip one word: all Spanish words reachable by a 180° rotation
const flip = (word) => {
  const results = new Set();
  const len = word.length;
  const dfs = (pos, ending) => {
    if (pos === len) {
      if (SPANISH.has(ending)) results.add(ending);
      return;
    }
    const tryReadings = (key, step) => {
      for (const reading of PAIRS.get(key)) {
        const next = reading + ending;
        if (ENDINGS.has(next)) dfs(pos + step, next);
      }
    };
    const digraph = word.slice(pos, pos + 2);
    if (digraph.length === 2 && PAIRS.has(digraph)) tryReadings(digraph, 2);
    if (PAIRS.has(word[pos])) tryReadings(word[pos], 1);
  };
  dfs(0, "");
  return [...results].sort();
};

// ── build + write
const t0 = Date.now();
const map = new Map();
for (const word of inputWords) {
  const partners = flip(word);
  if (partners.length) map.set(word, partners);
}
const keys = [...map.keys()].sort();

const header =
  `// AUTO-GENERATED by build-spanish-ambigrams.js${SPANISH_MODE ? " --spanish" : ""} — do not hand-edit.\n` +
  `// ${SPANISH_MODE ? "Spanish" : `English (${ENGLISH_FILE})`} word -> Spanish (${SPANISH_FILE}) words it reads as when rotated 180°.\n` +
  `// ${keys.length} words.\n`;
const body = keys.map((k) => `  ${JSON.stringify(k)}: ${JSON.stringify(map.get(k))},`).join("\n");
fs.writeFileSync(OUT, `${header}const data = {\n${body}\n};\n\nexport default data;\n`);

console.log(`wrote ${OUT}: ${keys.length} words with partners (${Date.now() - t0} ms)`);
const perLetter = {};
for (const k of keys) perLetter[k[0]] = (perLetter[k[0]] || 0) + 1;
console.log(Object.entries(perLetter).map(([l, n]) => `${l}:${n}`).join(" "));
