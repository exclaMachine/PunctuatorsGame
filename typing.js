// typing.js — standalone Typing Game (refined spawn + second-sprite shoot anim)

import { buildHole, mountCursorGolf } from "./cursor-golf.js";

const CANVAS = document.getElementById("tg-canvas");
const CTX = CANVAS.getContext("2d");
const HUD = {
  score: document.getElementById("tg-score"),
  streak: document.getElementById("tg-streak"),
  count: document.getElementById("tg-count"),
};
const HERO_NAME_EL = document.getElementById("tg-hero-name");
const copySfx = new Howl({ src: ["./sounds/click.mp3"], volume: 0.7 });
const saveSfx = new Howl({
  src: ["./sounds/click.mp3"],
  rate: 1.15,
  volume: 0.7,
});
const slashSfx = new Howl({ src: ["./sounds/whoosh.mp3"], volume: 0.9 });

// ─── Synthesized Sound Effects ────────────────────────────────────────────────
let _AC = null;
function ac() {
  if (!_AC) _AC = new (window.AudioContext || window.webkitAudioContext)();
  if (_AC.state === "suspended") _AC.resume();
  return _AC;
}
function tone(freq, dur, type = "sine", vol = 0.2, t0 = 0) {
  const ctx = ac(),
    o = ctx.createOscillator(),
    g = ctx.createGain();
  o.connect(g);
  g.connect(ctx.destination);
  o.type = type;
  o.frequency.setValueAtTime(freq, ctx.currentTime + t0);
  g.gain.setValueAtTime(0, ctx.currentTime + t0);
  g.gain.linearRampToValueAtTime(vol, ctx.currentTime + t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t0 + dur);
  o.start(ctx.currentTime + t0);
  o.stop(ctx.currentTime + t0 + dur + 0.01);
}
function sweep(f0, f1, dur, type = "sine", vol = 0.16, t0 = 0) {
  const ctx = ac(),
    o = ctx.createOscillator(),
    g = ctx.createGain();
  o.connect(g);
  g.connect(ctx.destination);
  o.type = type;
  o.frequency.setValueAtTime(f0, ctx.currentTime + t0);
  o.frequency.exponentialRampToValueAtTime(f1, ctx.currentTime + t0 + dur);
  g.gain.setValueAtTime(vol, ctx.currentTime + t0);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t0 + dur);
  o.start(ctx.currentTime + t0);
  o.stop(ctx.currentTime + t0 + dur + 0.01);
}

// Each printable key: tight mechanical tap
function sndKey() {
  tone(1300, 0.04, "square", 0.04);
}

// Backspace: short downward tick (reverse of key)
function sndBackspace() {
  sweep(620, 300, 0.07, "sine", 0.07);
}

// Correct word: quick rising laser-ping then warm bell ring
function sndCorrect() {
  sweep(240, 960, 0.09, "sine", 0.2);
  tone(960, 0.32, "triangle", 0.18, 0.07);
  tone(1920, 0.18, "sine", 0.09, 0.14);
}

// Wrong word: flat low thud + brief descending groan
function sndWrong() {
  tone(160, 0.14, "sawtooth", 0.26);
  sweep(300, 110, 0.22, "triangle", 0.14, 0.06);
}

// New word appears: soft upward shimmer (subtle, non-intrusive)
function sndNewWord() {
  sweep(320, 580, 0.16, "sine", 0.09);
}

// Streak milestone sounds — each one escalates in energy
function sndStreak5() {
  // Double bright ping — "nice!"
  tone(1047, 0.18, "sine", 0.2);
  tone(1319, 0.22, "sine", 0.2, 0.12);
}
function sndStreak10() {
  // 3-note ascending arpeggio — "getting hot!"
  [
    [880, 0],
    [1047, 0.1],
    [1319, 0.2],
  ].forEach(([f, t]) => tone(f, 0.28, "sine", 0.22, t));
  tone(1568, 0.22, "sine", 0.16, 0.3);
}
function sndStreak20() {
  // Sweep + chord blast — "on fire!"
  sweep(440, 1760, 0.2, "sine", 0.18);
  [880, 1047, 1319, 1568].forEach((f) => tone(f, 0.4, "sine", 0.14, 0.18));
}
function sndStreak30() {
  // Full epic: bass-to-high sweep + chord explosion + shimmer
  sweep(180, 1760, 0.3, "sine", 0.2);
  [1047, 1319, 1568, 2093].forEach((f) => tone(f, 0.5, "sine", 0.14, 0.28));
  [
    [1568, 0.6],
    [2093, 0.7],
    [1568, 0.8],
    [2093, 0.9],
  ].forEach(([f, t]) => tone(f, 0.14, "triangle", 0.12, t));
}
function sndStreakMilestone(streak) {
  if (streak >= 30) sndStreak30();
  else if (streak >= 20) sndStreak20();
  else if (streak >= 10) sndStreak10();
  else if (streak >= 5) sndStreak5();
}
// ─────────────────────────────────────────────────────────────────────────────

function fitCanvas() {
  const cssW = CANVAS.clientWidth,
    cssH = CANVAS.clientHeight;
  const dpr = window.devicePixelRatio || 1;
  CANVAS.width = Math.floor(cssW * dpr);
  CANVAS.height = Math.floor(cssH * dpr);
  CTX.setTransform(dpr, 0, 0, dpr, 0, 0);
  // keep hero pinned to bottom-center on resize so offsets stay correct
  //if (hero && hero.width) hero.centerBottom();
}
window.addEventListener("resize", fitCanvas);
fitCanvas();

const IDB_DB = "tg-vocab";
const IDB_STORE = "handles";

function idbOpen() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(IDB_STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
function idbGet(key) {
  return idbOpen().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, "readonly");
        const store = tx.objectStore(IDB_STORE);
        const r = store.get(key);
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      }),
  );
}
function idbSet(key, val) {
  return idbOpen().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, "readwrite");
        const store = tx.objectStore(IDB_STORE);
        const r = store.put(val, key);
        r.onsuccess = () => resolve();
        r.onerror = () => reject(r.error);
      }),
  );
}

/* ---------- Hero / Projectiles ---------- */

class Hero {
  constructor({
    heroImage,
    secondHeroImage = null,
    heroScale = 0.5,
    symbol,
    color = "black",
    projectileImage,
    projectileScale = 0.2,
    projectileStartOffsetX = 118,
    shootSrc,
    hitSrc,
    useTongue = false,
  }) {
    this.symbol = symbol;
    this.color = color;
    this.projectileImage = projectileImage || null;
    this.projectileScale = projectileScale;
    this.projectileStartOffsetX = projectileStartOffsetX;
    this.useTongue = useTongue;

    this.image = new Image();
    this.image.src = heroImage;
    this.image2 = null;
    if (secondHeroImage && secondHeroImage !== "white") {
      this.image2 = new Image();
      this.image2.src = secondHeroImage;
    }

    this.scale = heroScale;
    this.width = 0;
    this.height = 0;
    this.pos = { x: 0, y: 0 };
    this.drawSecondFrame = false;

    this.sfx = {
      shoot: shootSrc ? new Howl({ src: [shootSrc] }) : null,
      hit: hitSrc ? new Howl({ src: [hitSrc] }) : null,
    };

    this.image.onload = () => {
      this.width = this.image.width * this.scale;
      this.height = this.image.height * this.scale;
      this.centerBottom();
    };
  }
  centerBottom() {
    this.pos.x = CANVAS.clientWidth / 2 - this.width / 2;
    this.pos.y = CANVAS.clientHeight - this.height + 20;
  }
  draw() {
    if (!this.width) return;
    const sprite =
      this.drawSecondFrame && this.image2 ? this.image2 : this.image;
    CTX.drawImage(sprite, this.pos.x, this.pos.y, this.width, this.height);
  }
  shootSound() {
    try {
      this.sfx.shoot?.play();
    } catch {}
  }
  hitSound() {
    try {
      this.sfx.hit?.play();
    } catch {}
  }
}

class Projectile {
  constructor(hero) {
    this.vx = 0;
    this.vy = -10;
    // NORMAL PROJECTILE SPAWN — use width - offset to match your desired alignment
    this.x = hero.pos.x + hero.projectileStartOffsetX;
    this.y = hero.pos.y;
    this.w = 3;
    this.h = 18;
    this.img = null;
    if (hero.projectileImage) {
      const im = new Image();
      im.src = hero.projectileImage;
      im.onload = () => {
        this.img = im;
        this.w = im.width * hero.projectileScale;
        this.h = im.height * hero.projectileScale;
      };
    }
  }
  update() {
    this.y += this.vy;
  }
  draw() {
    if (this.img) CTX.drawImage(this.img, this.x, this.y, this.w, this.h);
    else {
      CTX.fillStyle = "#f33";
      CTX.fillRect(this.x, this.y, this.w, this.h);
    }
  }
}

class CommaTongue {
  constructor(hero) {
    this.vx = 0;
    this.vy = -10;
    this.w = 5;
    this.h = 100;
    // Tongue/paint spawn matches your main game rule
    this.x = hero.pos.x + hero.width - hero.projectileStartOffsetX;
    this.y = hero.pos.y;
  }
  update() {
    this.y += this.vy;
  }
  draw() {
    CTX.fillStyle = "pink";
    CTX.fillRect(this.x, this.y - this.h, this.w, this.h);
  }
}

/* ---------- Roster (same as before; omitted here for brevity) ---------- */
/* Paste the same HEROES array you already have (with secondHeroImage filled). */

const HEROES = [
  // Full Stop
  {
    heroImage: "./images/fs.png",
    secondHeroImage: undefined,
    heroScale: 0.5,
    symbol: "Full Stop .",
    color: "red",
    projectileImage: "./images/Laser.png",
    projectileScale: 0.2,
    projectileStartOffsetX: 110,
    shootSrc: "./sounds/laser-bolt.mp3",
    hitSrc: "./sounds/projectile-hit/laser-hit.mp3",
  },

  // Full Stop (Capitalize)
  {
    heroImage: "./images/FS_capital1.png",
    secondHeroImage: "./images/FS_capital2.png",
    heroScale: 0.5,
    symbol: "Full Stop (Capitalize)",
    color: "red",
    projectileImage: "./images/Grenade.png",
    projectileScale: 0.2,
    projectileStartOffsetX: 110,
    shootSrc: "./sounds/whoosh.mp3",
  },

  // Excla Machine
  {
    heroImage: "./images/EM.png",
    secondHeroImage: "./images/EM_Belt2.png",
    heroScale: 0.6,
    symbol: "Excla Machine !",
    color: "yellow",
    projectileImage: "./images/EM_Belt.png",
    projectileScale: 0.5,
    projectileStartOffsetX: 118,
    shootSrc: "./sounds/whoosh.mp3",
  },

  // Question Markswoman
  {
    heroImage: "./images/qm.png",
    secondHeroImage: "./images/QM2.png",
    heroScale: 0.7,
    symbol: "Question Markswoman ?",
    color: "blue",
    projectileImage: "./images/Arrow.png",
    projectileScale: 0.2,
    projectileStartOffsetX: 126,
    shootSrc: "./sounds/arrow-shot.mp3",
  },

  // Master Asterisk
  {
    heroImage: "./images/Asterisk.png",
    secondHeroImage: "./images/Asterisk2.png",
    heroScale: 0.35,
    symbol: "Master Asterisk *",
    color: "gold",
    projectileImage: "./images/Asterisk_Star.png",
    projectileScale: 0.1,
    projectileStartOffsetX: 50,
    hitSrc: "./sounds/projectile-hit/asterisk-hit.mp3",
  },

  // Comma Chameleon (tongue)
  {
    heroImage: "./images/CC1.png",
    secondHeroImage: "./images/cc.png",
    heroScale: 0.5,
    symbol: "Comma Chameleon ,",
    color: "pink",
    projectileImage: null,
    projectileScale: 0.2,
    projectileStartOffsetX: 70,
    shootSrc: "./sounds/lick.mp3",
    useTongue: true,
  },

  // HashTagger (tongue/paint)
  {
    heroImage: "./images/Octo.png",
    secondHeroImage: "./images/Octo2.png",
    heroScale: 0.5,
    symbol: "HashTagger #",
    color: "turquoise",
    projectileImage: null,
    projectileScale: 0.1,
    projectileStartOffsetX: 110,
    shootSrc: "./sounds/spray_paint.mp3",
    useTongue: true,
  },

  // Ms. Hyphen
  {
    heroImage: "./images/Hyphenol_1.png",
    secondHeroImage: "./images/Hyphenol_2.png",
    heroScale: 0.6,
    symbol: "Ms. Hyphen -",
    color: "turquoise",
    projectileImage: "./images/Flask.png",
    projectileScale: 0.25,
    projectileStartOffsetX: 118,
    shootSrc: "./sounds/whoosh.mp3",
  },

  // Sergeant Colon
  {
    heroImage: "./images/Colon1.png",
    secondHeroImage: "./images/Colon.png",
    heroScale: 0.9,
    symbol: "Sergeant Colon :",
    color: "brown",
    projectileImage: "./images/Colon_Wave.png",
    projectileScale: 0.1,
    projectileStartOffsetX: 126,
  },

  // Semicolonel
  {
    heroImage: "./images/Semicolonel-profile.png",
    secondHeroImage: "white",
    heroScale: 0.9,
    symbol: "Semicolonel ;",
    color: "orange",
    projectileImage: "./images/Semicolonel.png",
    projectileScale: 0.5,
    projectileStartOffsetX: 100,
  },

  // Apostrophantom
  {
    heroImage: "./images/Apostrophantom.png",
    secondHeroImage: "white",
    heroScale: 0.8,
    symbol: "Apostrophantom '",
    color: "purple",
    projectileImage: "./images/Ectoplasm.png",
    projectileScale: 0.2,
    projectileStartOffsetX: 118,
    shootSrc: "./sounds/spirit-sound.mp3",
  },

  // Article
  {
    heroImage: "./images/Article.png",
    secondHeroImage: "./images/Article2.png",
    heroScale: 0.4,
    symbol: "Art The Tickler (Article)",
    color: "black",
    projectileImage: "./images/Ectoplasm.png",
    projectileScale: 0.2,
    projectileStartOffsetX: 118,
    shootSrc: "./sounds/featherSwish.mp3",
    hitSrc: "./sounds/article-laughing.mp3",
  },

  // Betar
  {
    heroImage: "./images/Betar_1.png",
    secondHeroImage: "./images/Betar_2.png",
    heroScale: 0.4,
    symbol: "Betar (Alphabet Slots)",
    color: "gray",
    projectileImage: "./images/Ectoplasm.png",
    projectileScale: 0.2,
    projectileStartOffsetX: 118,
    shootSrc: "./sounds/featherSwish.mp3",
  },

  // Ambigrambador
  {
    heroImage: "./images/Ambigram.png",
    secondHeroImage: "./images/Ambigram2.png",
    heroScale: 0.3,
    symbol: "Ambigrambador",
    color: "violet",
    projectileImage: "./images/Colon_Wave.png",
    projectileScale: 0.1,
    projectileStartOffsetX: 118,
  },

  // The Foon
  {
    heroImage: "./images/Foon_.png",
    secondHeroImage: "./images/Foon_2.png",
    heroScale: 0.35,
    symbol: "The Foon (Spoonerism)",
    color: "green",
    projectileImage: "./images/Foon_Projectile.png",
    projectileScale: 0.1,
    projectileStartOffsetX: 70,
    shootSrc: "./sounds/whoosh.mp3",
    hitSrc: "./sounds/foon_hit.mp3",
  },

  // Phonia
  {
    heroImage: "./images/Phonia.png",
    secondHeroImage: "./images/Phonia2.png",
    heroScale: 0.3,
    symbol: "Phonia (Homophones)",
    color: "seagreen",
    projectileImage: "./images/Bubble.png",
    projectileScale: 0.1,
    projectileStartOffsetX: 100,
    shootSrc: "./sounds/bubble.mp3",
    hitSrc: "./sounds/projectile-hit/bubble-hit.mp3",
  },

  // Parents of the Seas
  {
    heroImage: "./images/Parents.png",
    secondHeroImage: undefined,
    heroScale: 0.35,
    symbol: "Parents of the Seas ( )",
    color: "lightblue",
    projectileImage: "./images/Bubble.png",
    projectileScale: 0.1,
    projectileStartOffsetX: 50,
    shootSrc: "./sounds/bubble.mp3",
    hitSrc: "./sounds/projectile-hit/bubble-hit.mp3",
  },

  // QuetzalQuotel
  {
    heroImage: "./images/Qq_2.png",
    secondHeroImage: "./images/Qq.png",
    heroScale: 0.7,
    symbol: "QuetzalQuotel",
    color: "green",
    projectileImage: "./images/Feather.png",
    projectileScale: 0.1,
    projectileStartOffsetX: 126,
    shootSrc: "./sounds/wings.mp3",
  },

  // Roundabout
  {
    heroImage: "./images/Roundabout1.png",
    secondHeroImage: "./images/Roundabout2.png",
    heroScale: 0.4,
    symbol: "Roundabout",
    color: "cyan",
    projectileImage: "./images/Colon_Wave.png",
    projectileScale: 0.2,
    projectileStartOffsetX: 80,
  },

  // Space-el
  {
    heroImage: "./images/Spacel.png",
    secondHeroImage: "./images/Spacel2.png",
    heroScale: 0.5,
    symbol: "Space-el",
    color: "violet",
    projectileImage: "./images/Colon_Wave.png",
    projectileScale: 0.1,
    projectileStartOffsetX: 126,
    shootSrc: "./sounds/523467__tv_ling__perfect-fart.mp3",
  },

  // Sir Dele of Dallying
  {
    heroImage: "./images/Whiteknight1.png",
    secondHeroImage: "./images/Whiteknight2.png",
    heroScale: 0.5,
    symbol: "Sir Dele of Dallying",
    color: "brown",
    projectileImage: "images/Colon_Wave.png",
    projectileScale: 0.2,
    projectileStartOffsetX: 80,
  },

  // Zana
  {
    heroImage: "./images/Zana.png",
    secondHeroImage: "./images/Zana2.png",
    heroScale: 0.5,
    symbol: "Zana (caret)",
    color: "whitesmoke",
    projectileImage: "images/Caret.png",
    projectileScale: 0.05,
    projectileStartOffsetX: 80,
  },
];

/* ---------- Game State ---------- */

let hero = null;
let projectile = null;

const STATE = {
  words: [],
  current: "",
  buffer: "",
  score: 0,
  streak: 0,
  count: 0,
  wordY: 50,
  bufferY: 100,
  paused: false,
  canShoot: false,
  shortcutPending: false, // set right after a long word is typed correctly
  shortcutActive: false, // true while we’re teaching copy/paste
  shortcut: { copied: false, pasteCount: 0, slots: 2 },
  savedCount: 0,
  savedWords: new Set(), // fallback store
  saveHandle: null, // File System Access API handle (when available)
  advanceLock: false, // (from your earlier fix)
  lessonWord: "", // (from your earlier fix)
  recent: [], // last words shot, oldest first (Cursor Golf builds its line from these)
  golf: null, // mounted Cursor Golf hole while one is running
};

Object.assign(STATE, {
  findLesson: {
    active: false, // lesson running
    finding: false, // player has pressed Ctrl/⌘+F and is typing
    target: "", // the word to find (current word)
    query: "", // player's find input
    copies: 0, // how many hidden copies are in the jumble
    area: { x: 0, y: 0, w: 0, h: 0 }, // draw region for the jumble
    lines: [], // array of row strings (monospace layout)
    charWidth: 0, // monospace character width in pixels
    lineHeight: 22, // row step
    font: '600 18px ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace',
  },
});
Object.assign(STATE, {
  cutLesson: {
    active: false,
    words: [], // falling words [{text,x,y,vy,w}]
    targetCuts: 5, // how many to cut to finish
    cutsMade: 0,
    spawnEveryMs: 800, // spawn cadence
    lastSpawn: 0,
    maxOnScreen: 6, // cap concurrent words
    area: { x: 0, y: 0, w: 0, h: 0 }, // draw bounds
    font: "700 26px Palanquin, sans-serif",
    phase: "watch", // "watch" (waiting to cut target) -> "paste" (waiting to paste)
    clipboard: "", // holds the cut target after a correct cut
    target: "", // cache of the current word for this lesson
    queue: [], // words scheduled to spawn (staggered)
    spawnGapMs: 280, // base gap between spawns
    spawnJitterMs: 150, // ± jitter per spawn
  },
});

Object.assign(STATE, {
  selectAllLesson: {
    active: false,
    phase: "select", // "select" -> "delete"
    area: { x: 0, y: 0, w: 0, h: 0 },
    lines: [], // rows of text covering the screen
    font: '600 18px ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace',
    lineHeight: 22,
    charWidth: 0,
    selected: false, // turns on the blue highlight overlay
  },
});

async function loadWords() {
  try {
    const txt = await fetch("./2of12.txt", { cache: "no-store" }).then((r) =>
      r.text(),
    );
    STATE.words = txt
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
  } catch {
    STATE.words = [
      "punctuate",
      "syntax",
      "vector",
      "pixel",
      "palindrome",
      "grammar",
      "oracle",
    ];
  }
}
function updateCutProgress() {
  const el = document.getElementById("tg-cut-progress");
  const t = document.getElementById("tg-cut-target");
  const CL = STATE.cutLesson;
  if (t) t.textContent = CL.target || STATE.current || "";
  if (!el) return;
  el.textContent =
    CL.phase === "watch"
      ? "Step 1: Cut the target when it appears (Ctrl/⌘+X)"
      : "Step 2: Paste it into the input (Ctrl/⌘+V)";
}

function buildCutQueue() {
  const CL = STATE.cutLesson;
  const specs = [];
  const pad = 20;

  // measure with lesson font
  CTX.save();
  CTX.font = CL.font;
  const measure = (s) => CTX.measureText(s).width;

  // 5 random words
  for (let i = 0; i < 5; i++) {
    const txt = STATE.words[(Math.random() * STATE.words.length) | 0] || "word";
    const w = measure(txt);
    const x =
      CL.area.x + pad + Math.random() * Math.max(20, CL.area.w - w - pad * 2);
    const y = CL.area.y - (20 + Math.random() * 120); // staggered entry height
    specs.push({
      text: txt,
      x,
      y,
      vy: 2.2 + Math.random() * 1.6,
      w,
      isTarget: false,
    });
  }

  // 1 target (current word)
  const target = CL.target || STATE.current;
  const tw = measure(target);
  const tx =
    CL.area.x + pad + Math.random() * Math.max(20, CL.area.w - tw - pad * 2);
  const ty = CL.area.y - (20 + Math.random() * 120);
  specs.push({
    text: target,
    x: tx,
    y: ty,
    vy: 2.2 + Math.random() * 1.6,
    w: tw,
    isTarget: true,
  });

  CTX.restore();

  // shuffle order so target arrival is unpredictable
  for (let i = specs.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [specs[i], specs[j]] = [specs[j], specs[i]];
  }

  // assign spawn times
  const now = performance.now();
  const q = [];
  for (let i = 0; i < specs.length; i++) {
    const jitter = (Math.random() * 2 - 1) * STATE.cutLesson.spawnJitterMs; // ± jitter
    q.push({
      ...specs[i],
      spawnAt: now + i * STATE.cutLesson.spawnGapMs + jitter,
    });
  }
  return q;
}

function startCutLesson() {
  const CL = STATE.cutLesson;
  CL.active = true;
  CL.phase = "watch";
  CL.clipboard = "";
  CL.target = STATE.current; // lock current word
  CL.words = [];
  CL.queue = []; // << NEW

  const margin = 24;
  CL.area.x = margin;
  CL.area.w = CANVAS.clientWidth - margin * 2;
  CL.area.y = STATE.bufferY + 60;
  CL.area.h = Math.min(260, CANVAS.clientHeight - CL.area.y - 40);

  // show prompt
  const box = document.getElementById("tg-cut");
  if (box) box.classList.remove("tg-hidden");
  updateCutProgress();

  // build staggered queue (6 items)
  CL.queue = buildCutQueue(); // << NEW

  // pause normal completion
  STATE.canShoot = false;
  STATE.advanceLock = false;
}

function endCutLesson() {
  const CL = STATE.cutLesson;
  const box = document.getElementById("tg-cut");
  if (box) box.classList.add("tg-hidden");

  // clear lesson-specific state
  CL.active = false;
  CL.phase = "watch";
  CL.clipboard = "";
  CL.target = "";
  CL.words = [];

  // re-enable gameplay (player now has pasted the word; they can press Enter to shoot)
  STATE.canShoot = true;
  STATE.advanceLock = false;
  nextWord();
}

function drawCutLesson() {
  const CL = STATE.cutLesson;
  if (!CL.active) return;

  // panel
  CTX.save();
  CTX.fillStyle = "#f7f7f7";
  CTX.fillRect(CL.area.x, CL.area.y, CL.area.w, CL.area.h);
  CTX.strokeStyle = "#ddd";
  CTX.strokeRect(CL.area.x, CL.area.y, CL.area.w, CL.area.h);

  // STAGGERED SPAWN: move due items from queue -> on-screen words
  const now = performance.now();
  while (CL.queue.length && CL.queue[0].spawnAt <= now) {
    CL.words.push(CL.queue.shift());
  }

  // advance words
  CTX.font = CL.font;
  CTX.fillStyle = "#111";
  CTX.textBaseline = "top";
  CTX.textAlign = "left";

  for (let i = CL.words.length - 1; i >= 0; i--) {
    const w = CL.words[i];
    w.y += w.vy;

    if (w.y > CL.area.y + CL.area.h) {
      CL.words.splice(i, 1);
    } else {
      CTX.fillText(w.text, w.x, w.y);
    }
  }

  // If target is gone and no target is queued → rebuild a fresh staggered queue
  if (CL.phase === "watch") {
    const targetOnScreen = CL.words.some((w) => w.isTarget);
    const targetPending = CL.queue.some((w) => w.isTarget);
    if (!targetOnScreen && !targetPending) {
      CL.queue = buildCutQueue();
    }
  }

  CTX.restore();
}

function updateSelectAllProgress() {
  const el = document.getElementById("tg-select-progress");
  if (!el) return;
  const SL = STATE.selectAllLesson;
  el.textContent =
    SL.phase === "select"
      ? "Step 1: Press Ctrl/⌘+A to select everything"
      : "Step 2: Press Delete/Backspace to clear";
}

function startSelectAllLesson() {
  const SL = STATE.selectAllLesson;
  SL.active = true;
  SL.phase = "select";
  SL.selected = false;
  SL.lines = [];

  // Cover nearly the whole canvas (hide the target word)
  const margin = 10;
  SL.area.x = margin;
  SL.area.y = margin;
  SL.area.w = CANVAS.clientWidth - margin * 2;
  SL.area.h = CANVAS.clientHeight - margin * 2;

  // monospace metrics
  CTX.save();
  CTX.font = SL.font;
  SL.charWidth = CTX.measureText("M").width;
  CTX.restore();

  // build dense “wall” of words
  const cols = Math.max(10, Math.floor(SL.area.w / SL.charWidth) - 1);
  const rows = Math.max(8, Math.floor(SL.area.h / SL.lineHeight));
  const pool = STATE.words.length
    ? STATE.words
    : ["syntax", "vector", "oracle", "grammar", "palindrome", "punctuate"];

  SL.lines = new Array(rows).fill("").map(() => {
    // create a row of random words with spaces
    let row = "";
    while (row.length < cols) {
      const w = pool[(Math.random() * pool.length) | 0];
      if (row.length + w.length + 1 > cols) break;
      row += (row ? " " : "") + w;
    }
    // pad with random chars if short
    while (row.length < cols) row += Math.random() < 0.1 ? " " : "#";
    return row.slice(0, cols);
  });

  // show the prompt
  const box = document.getElementById("tg-select");
  if (box) box.classList.remove("tg-hidden");
  updateSelectAllProgress();

  // pause normal completion while lesson runs
  STATE.canShoot = false;
  STATE.advanceLock = false;
}

function endSelectAllLesson() {
  const SL = STATE.selectAllLesson;
  const box = document.getElementById("tg-select");
  if (box) box.classList.add("tg-hidden");

  SL.active = false;
  SL.lines = [];
  SL.selected = false;
  SL.phase = "select";

  // resume normal play; now the word is visible again
  STATE.canShoot = true;
  STATE.advanceLock = false;

  // small confirmation
  showFoundToast("Cleared!");
}

function drawSelectAllLesson() {
  const SL = STATE.selectAllLesson;
  if (!SL.active) return;

  // panel fill
  CTX.save();
  CTX.fillStyle = "#f0f0f0";
  CTX.fillRect(SL.area.x, SL.area.y, SL.area.w, SL.area.h);
  CTX.strokeStyle = "#ddd";
  CTX.strokeRect(SL.area.x, SL.area.y, SL.area.w, SL.area.h);

  // rows
  CTX.font = SL.font;
  CTX.fillStyle = "#222";
  CTX.textAlign = "left";
  CTX.textBaseline = "top";
  const left = SL.area.x + 8;
  for (let r = 0; r < SL.lines.length; r++) {
    const y = SL.area.y + 6 + r * SL.lineHeight;
    CTX.fillText(SL.lines[r], left, y);
  }

  // “selected” blue overlay when Ctrl/⌘+A is pressed
  if (SL.selected) {
    CTX.globalAlpha = 0.35;
    CTX.fillStyle = "#9cc3ff";
    CTX.fillRect(SL.area.x, SL.area.y, SL.area.w, SL.area.h);
    CTX.globalAlpha = 1;
    // subtle border
    CTX.strokeStyle = "#3a78ff";
    CTX.lineWidth = 3;
    CTX.strokeRect(SL.area.x + 2, SL.area.y + 2, SL.area.w - 4, SL.area.h - 4);
  }
  CTX.restore();
}

function chooseHero() {
  const spec = HEROES[(Math.random() * HEROES.length) | 0];

  hero = new Hero(spec);

  const nameEl = document.getElementById("tg-hero-name");
  if (nameEl) nameEl.textContent = spec.symbol || "";

  hero.vanishOnShoot = spec.secondHeroImage === "white";

  HERO_NAME_EL.textContent = spec.symbol || "";
  // re-center once the first frame has sized
  setTimeout(() => hero?.centerBottom(), 0);
}

async function restoreSavedHandle() {
  try {
    const h = await idbGet("vocabHandle");
    if (!h) return;
    // Ensure we have permission
    const q = await h.queryPermission({ mode: "readwrite" });
    if (q === "granted") {
      STATE.saveHandle = h;
      return;
    }
    if (q !== "denied") {
      const p = await h.requestPermission({ mode: "readwrite" });
      if (p === "granted") STATE.saveHandle = h;
    }
  } catch (e) {
    console.warn("restoreSavedHandle failed:", e);
  }
}

function updateSavedHUD() {
  const el = document.getElementById("tg-saved-count");
  if (el) el.textContent = STATE.savedCount;
}

// Fallback: rebuild a Blob URL for download link
function refreshVocabDownloadLink() {
  const link = document.getElementById("tg-vocab-download");
  if (!link) return;
  // If we’re using FS Access API, keep this hidden
  if (STATE.saveHandle) {
    link.classList.add("tg-hidden");
    return;
  }

  const words = Array.from(STATE.savedWords);
  if (words.length === 0) {
    link.classList.add("tg-hidden");
    return;
  }

  const blob = new Blob([words.join("\n") + "\n"], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.classList.remove("tg-hidden");

  // Clean previous object URL on rebuild
  if (link.dataset.url) URL.revokeObjectURL(link.dataset.url);
  link.dataset.url = url;
}

async function saveCurrentWord() {
  // Pick the word to save (locked during the lesson)
  const word = (STATE.shortcutActive ? STATE.lessonWord : STATE.current) || "";
  const w = word.trim();
  if (!w) return;

  // --- tiny IndexedDB helpers (scoped here so you don’t need extra globals) ---
  const IDB_DB = "tg-vocab";
  const IDB_STORE = "handles";

  function idbOpen() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(IDB_DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(IDB_STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  function idbGet(key) {
    return idbOpen().then(
      (db) =>
        new Promise((resolve, reject) => {
          const tx = db.transaction(IDB_STORE, "readonly");
          const store = tx.objectStore(IDB_STORE);
          const r = store.get(key);
          r.onsuccess = () => resolve(r.result);
          r.onerror = () => reject(r.error);
        }),
    );
  }
  function idbSet(key, val) {
    return idbOpen().then(
      (db) =>
        new Promise((resolve, reject) => {
          const tx = db.transaction(IDB_STORE, "readwrite");
          const store = tx.objectStore(IDB_STORE);
          const r = store.put(val, key);
          r.onsuccess = () => resolve();
          r.onerror = () => reject(r.error);
        }),
    );
  }
  function idbDel(key) {
    return idbOpen().then(
      (db) =>
        new Promise((resolve, reject) => {
          const tx = db.transaction(IDB_STORE, "readwrite");
          const store = tx.objectStore(IDB_STORE);
          const r = store.delete(key);
          r.onsuccess = () => resolve();
          r.onerror = () => reject(r.error);
        }),
    );
  }

  async function appendLine(handle, line) {
    // Ensure permission
    try {
      const q = await handle.queryPermission?.({ mode: "readwrite" });
      if (q !== "granted") {
        const p = await handle.requestPermission?.({ mode: "readwrite" });
        if (p !== "granted") throw new Error("permission denied");
      }
    } catch (_) {
      // Some Chrome builds don’t support queryPermission; continue to try writing.
    }

    // Append at EOF
    const file = await handle.getFile();
    const writable = await handle.createWritable({ keepExistingData: true });
    await writable.seek(file.size);
    await writable.write(line + "\n");
    await writable.close();
  }

  // --- Preferred path: File System Access API (Chrome/Edge) ---
  if ("showSaveFilePicker" in window) {
    try {
      // If we don’t have a handle this session, try to restore from IDB
      if (!STATE.saveHandle) {
        try {
          const restored = await idbGet("vocabHandle");
          if (restored) STATE.saveHandle = restored;
        } catch (e) {
          // ignore restore failures
        }
      }

      // If still no handle, prompt once and remember it
      if (!STATE.saveHandle) {
        const handle = await window.showSaveFilePicker({
          suggestedName: "vocabulary.txt",
          types: [
            { description: "Text File", accept: { "text/plain": [".txt"] } },
          ],
        });
        STATE.saveHandle = handle;
        try {
          await idbSet("vocabHandle", handle);
        } catch (e) {}
      }

      // Append
      try {
        await appendLine(STATE.saveHandle, w);
      } catch (err) {
        // If append fails (file moved/perms changed), re-prompt once
        console.warn("Append failed; re-prompting Save As…", err);
        try {
          await idbDel("vocabHandle");
        } catch (e) {}
        STATE.saveHandle = await window.showSaveFilePicker({
          suggestedName: "vocabulary.txt",
          types: [
            { description: "Text File", accept: { "text/plain": [".txt"] } },
          ],
        });
        try {
          await idbSet("vocabHandle", STATE.saveHandle);
        } catch (e) {}
        await appendLine(STATE.saveHandle, w);
      }

      // HUD + SFX
      STATE.savedCount += 1;
      if (typeof updateSavedHUD === "function") updateSavedHUD();
      try {
        saveSfx?.play?.();
        showSavedToast();
      } catch {}
      return;
    } catch (err) {
      // User canceled or API not usable → fall through to fallback
      console.warn("Save picker error or canceled; using fallback:", err);
    }
  }

  // --- Fallback path: accumulate in memory + offer download link ---
  if (!STATE.savedWords.has(w)) {
    STATE.savedWords.add(w);
    STATE.savedCount += 1;
    if (typeof updateSavedHUD === "function") updateSavedHUD();
    if (typeof refreshVocabDownloadLink === "function")
      refreshVocabDownloadLink();
    try {
      saveSfx?.play?.();
    } catch {}
  }
}

function showFoundToast(text) {
  const el = document.getElementById("tg-found");
  if (!el) return;
  el.textContent = text;
  el.classList.remove("tg-hidden", "tg-found--anim");
  void el.offsetWidth;
  el.classList.add("tg-found--anim");
  setTimeout(() => {
    el.classList.add("tg-hidden");
    el.classList.remove("tg-found--anim");
  }, 700);
}
function showNoMatchToast() {
  showFoundToast("No match");
}

function randInt(min, max) {
  return ((Math.random() * (max - min + 1)) | 0) + min;
}

function startFindLesson() {
  const FL = STATE.findLesson;
  FL.active = true;
  FL.finding = false;
  FL.target = STATE.current;
  FL.query = "";
  FL.copies = ((Math.random() * 3) | 0) + 2; // 2–4

  const margin = 24;
  FL.area.x = margin;
  FL.area.w = CANVAS.clientWidth - margin * 2;
  FL.area.y = STATE.bufferY + 60;
  FL.area.h = Math.min(260, CANVAS.clientHeight - FL.area.y - 40);

  CTX.save();
  CTX.font = FL.font;
  FL.charWidth = CTX.measureText("M").width;
  CTX.restore();

  const cols = Math.max(10, Math.floor(FL.area.w / FL.charWidth) - 1);
  const rows = Math.max(4, Math.floor(FL.area.h / FL.lineHeight));
  const alphabet =
    "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*()-_=+[]{};:,.<>/?";

  FL.lines = new Array(rows).fill("").map(() => {
    let s = "";
    for (let i = 0; i < cols; i++)
      s +=
        Math.random() < 0.08
          ? " "
          : alphabet[(Math.random() * alphabet.length) | 0];
    return s;
  });

  const tlen = FL.target.length,
    used = new Set();
  for (let c = 0; c < FL.copies; c++) {
    const r = (Math.random() * rows) | 0;
    const col = (Math.random() * Math.max(1, cols - tlen)) | 0;
    const key = r + ":" + col;
    if (used.has(key)) {
      c--;
      continue;
    }
    used.add(key);
    const line = FL.lines[r];
    FL.lines[r] = line.slice(0, col) + FL.target + line.slice(col + tlen);
  }
  FL.totalMatches = countOccurrences(FL.lines, FL.target);

  const box = document.getElementById("tg-find");
  if (box) box.classList.remove("tg-hidden");

  // ensure the input is hidden until Ctrl/⌘+F
  const input = document.getElementById("tg-find-input");
  if (input) {
    input.value = "";
    input.classList.add("tg-hidden");
  }

  STATE.canShoot = false; // pause normal completion during the lesson
  STATE.advanceLock = false; // safety
}

function endFindLesson(success = true) {
  const FL = STATE.findLesson;
  const box = document.getElementById("tg-find");
  if (box) box.classList.add("tg-hidden");

  const input = document.getElementById("tg-find-input");
  if (input) {
    input.blur();
    input.value = "";
    input.classList.add("tg-hidden");
  }

  const found = countOccurrences(FL.lines, FL.target);

  // reset lesson state
  FL.active = false;
  FL.finding = false;
  FL.query = "";
  FL.lines = [];
  FL.totalMatches = found;

  // re-enable core gameplay and advance to a fresh word
  STATE.buffer = "";
  STATE.canShoot = true;
  STATE.advanceLock = false;
  if (typeof projectile !== "undefined") projectile = null;

  showFoundToast(`${found} found`);
  nextWord(); // pick a brand-new word right away
}

function initFindInput() {
  const input = document.getElementById("tg-find-input");
  if (!input) return;
  input.addEventListener("input", () => {
    STATE.findLesson.query = input.value;
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      // success when query equals the word (case-insensitive)
      if (
        STATE.findLesson.query.trim().toLowerCase() ===
        STATE.findLesson.target.toLowerCase()
      ) {
        endFindLesson(true);
      } else {
        showNoMatchToast();
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      // cancel typing but keep the lesson visible
      input.blur();
      input.classList.add("tg-hidden");
      STATE.findLesson.finding = false;
      STATE.findLesson.query = "";
    }
  });
}

// Draw the jumble box + highlights
function drawFindLesson() {
  const FL = STATE.findLesson;
  if (!FL.active) return;

  // Panel
  CTX.save();
  CTX.fillStyle = "#f7f7f7";
  CTX.fillRect(FL.area.x, FL.area.y, FL.area.w, FL.area.h);
  CTX.strokeStyle = "#ddd";
  CTX.strokeRect(FL.area.x, FL.area.y, FL.area.w, FL.area.h);

  // Text rows
  CTX.font = FL.font;
  CTX.fillStyle = "#222";
  CTX.textAlign = "left";
  CTX.textBaseline = "top";
  for (let r = 0; r < FL.lines.length; r++) {
    const y = FL.area.y + 6 + r * FL.lineHeight;
    CTX.fillText(FL.lines[r], FL.area.x + 8, y);
  }

  // Highlights for current query
  const q = FL.query.trim();
  if (q) {
    const tlen = q.length;
    for (let r = 0; r < FL.lines.length; r++) {
      const line = FL.lines[r];
      let idx = 0;
      while ((idx = line.toLowerCase().indexOf(q.toLowerCase(), idx)) !== -1) {
        const x = FL.area.x + 8 + idx * FL.charWidth;
        const y = FL.area.y + 6 + r * FL.lineHeight;
        CTX.fillStyle =
          q.toLowerCase() === FL.target.toLowerCase()
            ? "rgba(255,235,59,0.85)" // full-strength highlight when exact match
            : "rgba(255,235,59,0.5)"; // lighter while typing
        CTX.fillRect(x - 2, y - 2, tlen * FL.charWidth + 4, FL.lineHeight);
        idx += tlen;
      }
    }
  }

  // Tip / query indicator
  CTX.fillStyle = "rgba(0,0,0,.55)";
  CTX.font = "600 14px Palanquin, sans-serif";
  CTX.textAlign = "right";
  const tip = FL.finding
    ? "Find: " + (FL.query || "…")
    : "Press Ctrl/⌘+F to start finding";
  CTX.fillText(tip, FL.area.x + FL.area.w - 8, FL.area.y + FL.area.h - 20);
  CTX.restore();
}

function countOccurrences(lines, needle) {
  const n = (needle || "").toLowerCase();
  let count = 0;
  for (const line of lines || []) {
    let idx = 0,
      low = line.toLowerCase();
    while ((idx = low.indexOf(n, idx)) !== -1) {
      count++;
      idx += n.length;
    }
  }
  return count;
}

function showSavedToast() {
  const el = document.getElementById("tg-saved");
  if (!el) return;
  el.classList.remove("tg-hidden", "tg-saved--anim");
  void el.offsetWidth; // restart animation
  el.classList.add("tg-saved--anim");
  try {
    saveSfx.play();
  } catch {}
  setTimeout(() => {
    el.classList.add("tg-hidden");
    el.classList.remove("tg-saved--anim");
  }, 700);
}

function showCopiedToast() {
  const el = document.getElementById("tg-copied");
  if (!el) return;

  // reset animation if it just ran
  el.classList.remove("tg-hidden", "tg-copied--anim");
  // force reflow so the animation restarts
  void el.offsetWidth;
  el.classList.add("tg-copied--anim");

  // sound!
  try {
    copySfx.play();
  } catch {}

  // hide after animation
  setTimeout(() => {
    el.classList.add("tg-hidden");
    el.classList.remove("tg-copied--anim");
  }, 700);
}

function startShortcutLesson() {
  STATE.shortcutActive = true;
  STATE.shortcut.copied = false;
  STATE.shortcut.pasteCount = 0;
  const box = document.getElementById("tg-shortcut");
  box && box.classList.remove("tg-hidden");
}

function endShortcutLesson() {
  STATE.shortcutActive = false;
  const box = document.getElementById("tg-shortcut");
  box && box.classList.add("tg-hidden");
  nextWord();
}

function nextWord() {
  STATE.current = STATE.words[(Math.random() * STATE.words.length) | 0];
  STATE.buffer = "";
  HUD.count.textContent = ++STATE.count;
  STATE.canShoot = true;
  sndNewWord();
  rollLesson();
}

/* ---------- Shared lesson roll ----------
   One roll per word: LESSON_CHANCE of words get a pop-up lesson, picked by weight, never the
   same one twice in a row. Copy & Paste keeps its own long-word trigger outside the roll.
   ?lesson=<id> forces that lesson on every word (dev/testing). */
const LESSON_CHANCE = 0.35;
const LESSONS = new Map([
  ["find", { weight: 1, start: startFindLesson }],
  ["cut", { weight: 1, start: startCutLesson }],
  ["selectAll", { weight: 1, start: startSelectAllLesson }],
  ["golf", { weight: 1, start: startGolfLesson }],
]);
const FORCED_LESSON = new URLSearchParams(location.search).get("lesson");
let lastLesson = null;

function rollLesson() {
  if (FORCED_LESSON && LESSONS.has(FORCED_LESSON)) {
    LESSONS.get(FORCED_LESSON).start();
    return;
  }
  if (Math.random() >= LESSON_CHANCE) return;
  const ids = [...LESSONS.keys()].filter((id) => id !== lastLesson);
  let r = Math.random() * ids.reduce((t, id) => t + LESSONS.get(id).weight, 0);
  const id = ids.find((id) => (r -= LESSONS.get(id).weight) < 0) || ids[0];
  if (LESSONS.get(id).start() !== false) lastLesson = id;
}

function rememberWord(w) {
  STATE.recent.push(w);
  if (STATE.recent.length > 12) STATE.recent.shift();
}

/* ---------- Cursor Golf lesson (cursor-golf.js) ---------- */
function startGolfLesson() {
  const opts = { recent: STATE.recent.slice(-7), pool: STATE.words };
  // half typo holes, half doubled-word holes; a word with no letter to misspell gets the double
  const hole =
    (Math.random() < 0.5 && buildHole(STATE.current, { ...opts, kind: "typo" })) ||
    buildHole(STATE.current, { ...opts, kind: "double" });
  if (!hole) return false;
  STATE.canShoot = false;
  STATE.advanceLock = false;
  STATE.buffer = "";
  STATE.golf = mountCursorGolf(document.querySelector(".tg-main"), {
    hole,
    onComplete: endGolfLesson,
  });
}

function endGolfLesson(r) {
  STATE.golf?.destroy();
  STATE.golf = null;
  STATE.score += r.points;
  HUD.score.textContent = STATE.score;
  showFoundToast(`${r.grade} +${r.points}${r.eagleStreak > 1 ? ` · ${r.eagleStreak} eagles in a row` : ""}`);
  // fixing the word counts as typing it: the hero fires (streak untouched)
  STATE.buffer = STATE.current;
  rememberWord(STATE.current);
  hero?.shootSound();
  projectile = hero?.useTongue ? new CommaTongue(hero) : new Projectile(hero);
  STATE.canShoot = false;
}

function drawWordAndBuffer() {
  const cx = CANVAS.clientWidth / 2;
  CTX.save();
  CTX.fillStyle = "#111";
  CTX.textAlign = "center";
  CTX.textBaseline = "middle";
  CTX.font = "700 48px Palanquin, sans-serif";
  CTX.fillText(STATE.current, cx, STATE.wordY);
  CTX.font = "600 48px Palanquin, sans-serif";
  CTX.globalAlpha = 0.9;
  CTX.fillText(STATE.buffer || "…", cx, STATE.bufferY);
  CTX.globalAlpha = 1;
  CTX.restore();
}

function openShortcutsDialog() {
  const dlg = document.getElementById("tg-help");
  if (!dlg || !(dlg instanceof HTMLDialogElement)) return;
  dlg.showModal();
  const btn = document.getElementById("tg-help-close");
  if (btn) setTimeout(() => btn.focus(), 0);

  // click outside to close
  dlg.addEventListener(
    "click",
    function onClick(e) {
      const card = dlg.querySelector(".tg-help__card");
      const r = card.getBoundingClientRect();
      if (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      ) {
        dlg.close("ok");
      }
    },
    { once: true },
  );
}

function drawShortcutSlots() {
  if (!STATE.shortcutActive) return;

  const cx = CANVAS.clientWidth / 2;
  const y1 = STATE.wordY + 70;
  const y2 = STATE.wordY + 120;

  CTX.save();
  CTX.strokeStyle = "#444";
  CTX.lineWidth = 2;

  // slot 1 frame
  CTX.strokeRect(cx - 140, y1 - 22, 280, 44);
  if (STATE.shortcut.pasteCount >= 1) {
    CTX.fillStyle = "#111";
    CTX.textAlign = "center";
    CTX.textBaseline = "middle";
    CTX.font = "700 32px Palanquin, sans-serif";
    CTX.fillText(STATE.current, cx, y1);
  }

  // slot 2 frame
  CTX.strokeRect(cx - 140, y2 - 22, 280, 44);
  if (STATE.shortcut.pasteCount >= 2) {
    CTX.fillStyle = "#111";
    CTX.textAlign = "center";
    CTX.textBaseline = "middle";
    CTX.font = "700 32px Palanquin, sans-serif";
    CTX.fillText(STATE.current, cx, y2);
  }

  const w = STATE.shortcutActive ? STATE.lessonWord : STATE.current;

  // slot 1
  if (STATE.shortcut.pasteCount >= 1) {
    CTX.fillText(w, cx, y1);
  }
  // slot 2
  if (STATE.shortcut.pasteCount >= 2) {
    CTX.fillText(w, cx, y2);
  }

  CTX.restore();
}

function flashHit() {
  CTX.save();
  CTX.fillStyle = "rgba(156,255,180,0.25)";
  CTX.fillRect(0, 0, CANVAS.clientWidth, CANVAS.clientHeight);
  CTX.restore();
}

function update() {
  CTX.fillStyle = "#fff";
  CTX.fillRect(0, 0, CANVAS.clientWidth, CANVAS.clientHeight);

  drawWordAndBuffer();
  drawFindLesson();
  drawCutLesson();
  drawShortcutSlots();
  drawSelectAllLesson();

  // second-sprite during shot
  if (hero) {
    const hideNow = Boolean(projectile && hero.vanishOnShoot);
    if (!hideNow) {
      hero.drawSecondFrame = Boolean(projectile && hero.image2);
      hero.draw();
    }
  }

  if (projectile) {
    projectile.update();
    projectile.draw();
    const projTop =
      projectile instanceof CommaTongue
        ? projectile.y - projectile.h
        : projectile.y;
    if (projTop <= STATE.wordY) {
      if (!STATE.advanceLock) {
        STATE.advanceLock = true; // << prevent double-advance
        projectile.vy = 0;
        hero?.hitSound();
        flashHit();

        setTimeout(() => {
          projectile = null;
        }, 60);
        setTimeout(() => {
          if (STATE.shortcutPending) {
            STATE.shortcutPending = false;
            startShortcutLesson(); // << do NOT change STATE.current here
            STATE.advanceLock = false; // lesson is active; allow future advance
          } else {
            nextWord(); // normal flow
            STATE.advanceLock = false;
          }
        }, 180);
      }
    } else if (projTop <= -40) {
      projectile = null;
    }
  }

  if (!STATE.paused) requestAnimationFrame(update);
}

function submitBuffer() {
  const typed = STATE.buffer.trim();
  STATE.buffer = "";
  if (!typed || !STATE.canShoot) return;

  const isLong = STATE.current.length >= 9;
  if (isLong) {
    STATE.shortcutPending = true;
    STATE.lessonWord = STATE.current; // lock the exact word we just typed
  }

  if (typed.toLowerCase() === STATE.current.toLowerCase()) {
    STATE.score += 10 + STATE.streak * 2;
    STATE.streak += 1;
    HUD.score.textContent = STATE.score;
    HUD.streak.textContent = STATE.streak;

    sndCorrect();
    rememberWord(STATE.current);
    if (STATE.streak % 5 === 0) sndStreakMilestone(STATE.streak);

    hero?.shootSound();
    projectile = hero?.useTongue ? new CommaTongue(hero) : new Projectile(hero);
    STATE.canShoot = false;
  } else {
    STATE.streak = 0;
    HUD.streak.textContent = STATE.streak;
    sndWrong();
  }
}

/* ---------- Input (typing only) ---------- */

window.addEventListener(
  "keydown",
  (e) => {
    const printable =
      e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey;

    // If shortcuts dialog is open, let it handle keys
    const _help = document.getElementById("tg-help");
    if (_help instanceof HTMLDialogElement && _help.open) {
      return;
    }

    // === CURSOR GOLF ===
    // The golf <input> must get every key natively (its caret IS the lesson), so never
    // preventDefault while it has focus; anything that lands elsewhere just refocuses it.
    if (STATE.golf) {
      if (document.activeElement !== STATE.golf.input) {
        e.preventDefault();
        e.stopPropagation();
        STATE.golf.focus();
      }
      return;
    }

    // Open shortcuts dialog on ? (Shift+/) OR Ctrl/Cmd + /
    const isSlash = e.key === "/" || e.key === "?";
    const mod = e.ctrlKey || e.metaKey;
    if (
      (isSlash && e.shiftKey && !e.altKey && !mod) || // presses '?' (Shift + /)
      (isSlash && mod && !e.altKey)
    ) {
      // Ctrl+/ or Cmd+/
      e.preventDefault();
      e.stopPropagation();
      openShortcutsDialog();
      return;
    }

    // === FIND LESSON INPUT FLOW ===
    if (STATE.findLesson.active) {
      const FL = STATE.findLesson;
      const input = document.getElementById("tg-find-input");
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key;

      // When the input has focus, let it handle everything
      if (input && document.activeElement === input) return;

      // Ctrl/⌘ + F → show the input, focus it, start capturing
      if (mod && key.toLowerCase() === "f") {
        e.preventDefault();
        e.stopPropagation();
        if (input) {
          input.classList.remove("tg-hidden");
          input.value = "";
          input.focus();
          FL.finding = true;
          FL.query = "";
        }
        return;
      }

      // Swallow other keys while the lesson is visible
      e.preventDefault();
      e.stopPropagation();
      return;
    }

    if (STATE.shortcutActive) {
      const key = e.key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;

      if (mod && key === "c") {
        STATE.shortcut.copied = true;
        showCopiedToast(); // << add this line
        return;
      }
      if (mod && key === "v" && STATE.shortcut.copied) {
        if (STATE.shortcut.pasteCount < STATE.shortcut.slots) {
          STATE.shortcut.pasteCount += 1;
          if (STATE.shortcut.pasteCount >= STATE.shortcut.slots) {
            // Small delay so they see the second paste appear
            setTimeout(endShortcutLesson, 250);
          }
        }
        return;
      }

      // While in the lesson, ignore normal typing keys
      return;
    }

    // Ctrl/⌘ + S — save current/lesson word
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
      e.preventDefault();
      e.stopPropagation();
      saveCurrentWord();
      return;
    }

    // === SELECT-ALL LESSON INPUT ===
    if (STATE.selectAllLesson.active) {
      const SL = STATE.selectAllLesson;
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key;

      // Step 1: Ctrl/⌘ + A → mark as selected
      if (mod && key.toLowerCase() === "a") {
        e.preventDefault();
        e.stopPropagation();
        SL.selected = true;
        SL.phase = "delete";
        updateSelectAllProgress();
        try {
          copySfx.play();
        } catch {} // click/confirm sound
        showFoundToast("Selected!");
        return;
      }

      // Step 2: Delete / Backspace → clear the overlay
      if (key === "Delete" || key === "Backspace") {
        e.preventDefault();
        e.stopPropagation();
        if (SL.phase === "delete" && SL.selected) {
          endSelectAllLesson();
        } else {
          showFoundToast("Press Ctrl/⌘+A first");
        }
        return;
      }

      // swallow everything else while the lesson is visible
      e.preventDefault();
      e.stopPropagation();
      return;
    }

    // === CUT LESSON INPUT ===
    if (STATE.cutLesson.active) {
      const CL = STATE.cutLesson;
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();

      // CUT: only valid in "watch" phase and only when cutting the TARGET
      if (mod && key === "x") {
        e.preventDefault();
        e.stopPropagation();

        if (CL.phase !== "watch") return;

        // find any visible TARGET word (pick the lowest so timing matters)
        const targetLC = (CL.target || "").toLowerCase();
        let idx = -1,
          bestY = -Infinity;
        for (let i = 0; i < CL.words.length; i++) {
          const w = CL.words[i];
          if (w.text.toLowerCase() === targetLC && w.y > bestY) {
            bestY = w.y;
            idx = i;
          }
        }

        if (idx >= 0) {
          const hit = CL.words.splice(idx, 1)[0];
          try {
            slashSfx.play();
          } catch {}

          // quick visual slash accent
          CTX.save();
          CTX.strokeStyle = "#9cf";
          CTX.lineWidth = 5;
          CTX.beginPath();
          CTX.moveTo(hit.x - 30, hit.y + 10);
          CTX.lineTo(hit.x + hit.w + 30, hit.y - 20);
          CTX.stroke();
          CTX.restore();

          // move to paste phase with the target on our clipboard
          CL.clipboard = CL.target;
          CL.phase = "paste";
          updateCutProgress();
          showFoundToast("Cut! Now press Ctrl/⌘+V");
        } else {
          // wrong word (no target present)
          showFoundToast("Cut the target word!");
        }
        return;
      }

      // PASTE: only valid in "paste" phase
      if (mod && key === "v") {
        e.preventDefault();
        e.stopPropagation();
        if (CL.phase !== "paste" || !CL.clipboard) return;

        // paste into the typed buffer (replace whatever is there)
        STATE.buffer = CL.clipboard;

        showFoundToast("Pasted!");
        // finish lesson; user can now press Enter/Space to shoot
        setTimeout(endCutLesson, 320);
        return;
      }

      // Swallow all other keys while lesson is active
      e.preventDefault();
      e.stopPropagation();
      return;
    }

    if (
      printable ||
      e.key === "Backspace" ||
      e.key === " " ||
      e.key === "Enter" ||
      e.key === "Escape"
    ) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (printable) {
      STATE.buffer += e.key;
      sndKey();
      return;
    }
    if (e.key === "Backspace") {
      STATE.buffer = STATE.buffer.slice(0, -1);
      sndBackspace();
      return;
    }
    if (e.key === " " || e.key === "Enter") {
      submitBuffer();
      return;
    }
    // if (e.key === "Escape") {
    //   STATE.paused = !STATE.paused;
    //   if (!STATE.paused) requestAnimationFrame(update);
    // }
  },
  true,
);

/* ---------- Boot ---------- */

(async function boot() {
  await loadWords();
  await restoreSavedHandle();
  initFindInput();
  chooseHero();
  nextWord();
  requestAnimationFrame(update);
})();
