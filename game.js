(() => {
  'use strict';

  const W = 400, H = 640;
  const LEFT = 8, RIGHT = W - 8, FLOOR = H - 8;
  const DANGER_Y = 118;
  const JAR = { x: LEFT - 4, y: 30, w: RIGHT - LEFT + 8, h: FLOOR - 26 };
  const JAR_CORNER = 28;
  const GRAVITY = 1400;
  const SUB = 1 / 240;
  const ITER = 6;                  // collision passes per substep; fewer lets piled fruit overlap
  const DANGER_LIMIT = 2.5;
  const ALARM_FROM = 0.35;         // seconds over the line before the countdown shows, so a bounce doesn't set it off
  const CLOSE_CALL_FROM = 0.6;     // seconds over the line that make an escape worth celebrating
  const SAFE_FOR = 0.5;            // seconds back under the line that count as an escape
  const OVER_GUARD = 600;          // ms the game over screen ignores taps meant for the jar
  const LINE_ALPHA = 0.45;         // how visible the danger line is while the pile is well below it
  const TAU = Math.PI * 2;
  const SPRITE_PAD = FruitArt.PAD;

  // Bounce tuning. Speeds are in pixels per physics substep (1/240 s).
  const BOUNCE = 0.25;            // fruit vs fruit, 0 = dead stop, 1 = superball
  const WALL_BOUNCE = 0.3;        // walls and floor
  const BOUNCE_MIN_SPEED = 0.6;   // slower impacts don't bounce, so piles can settle
  const FRICTION = 0.008;         // fruit rubbing on fruit; lower = slides and rolls off piles more
  const FLOOR_FRICTION = 0.9993;  // lower = stops sooner on the floor
  const AIR_DAMPING = 0.9997;     // general slowdown every substep; lower = everything stops sooner
  const MERGE_POP = 0.4;          // shove neighbours get when two fruit merge
  const MERGE_POP_PER_TIER = 0.06;
  const MAX_POP = 1.1;
  const MAX_UP_SPEED = 1.6;       // caps any upward launch (1.6 = about a 55px rise)
  // Fruit leaning on a wall while sitting on another wall fruit get eased off it, so towers can't climb the glass.
  const SLUMP_ACCEL = 0.7 * GRAVITY;
  const SLUMP_TIME = 1.2;         // gives up after this if something blocks the way
  const REST_SPEED = 0.05;        // slower than this (px per substep) gets damped so settled fruit don't tremble
  const GLANCE = 0.12;            // fruit aren't perfect balls: bounces kick a little sideways

  const MERGE_GAP = 2;            // matching fruit this close (px) merge without quite touching
  const DROP_COOLDOWN = 0.35;     // seconds between drops

  const FALLING_SPEED = 1;        // px per substep; the landing preview ignores fruit still dropping faster than this
  const THUD_MIN_SPEED = 1.2;     // px per substep; softer landings are silent
  const THUD_GAP = 0.06;          // seconds between landing sounds, so a pile doesn't rattle

  const SQUASH_STIFFNESS = 300;   // how fast a squashed face springs back
  const SQUASH_DAMPING = 14;      // lower = more jiggle
  const CHAIN_BEAT = 0.15;        // a fruit made by a merge waits this long before merging again, so each step of a chain is seen and heard
  const CHAIN_GAP = 1;            // seconds after its last merge until a chain is over
  const DROP_REACH = 2;           // seconds a dropped fruit has to set something off
  const MAX_MULT = 5;             // the nth merge of a chain scores n times its points, up to this
  const RECORD_FROM = 3;          // shorter chains aren't announced as a record
  const REPLAY_FROM = 4;          // chains this long are kept to watch again
  const REPLAY_STEP = 0.05;       // seconds between recorded moments
  const REPLAY_LEAD = 0.6;        // seconds shown before the chain starts
  const REPLAY_MAX = 15;          // seconds
  const GLORY_SECONDS = 2.2;      // rays and dimmed jar on the rarest chains
  const SLOW_PACE = 0.35;         // how fast time runs in their slow motion
  const REVEAL_SECONDS = 3;
  const BOMB_FROM = 7;            // making a Peach earns a bomb
  const RAINBOW_FROM = 8;         // making a Coconut earns a rainbow
  const MAX_POWERS = 2;           // of each kind held at once
  const UNDO_GRACE = 1.5;         // seconds to look around after undoing a lost game
  const UNDOS = 1;                // per game
  const BOMB_RADIUS = 120;        // small fruit inside this are destroyed, bigger ones blasted away
  const BOMB_MAX_TIER = 3;        // Blueberry..Plum get destroyed
  const NOVA_BONUS = 1000;        // points for merging two Golden Yous, on top of the merge itself
  const NOVA_REACH = 760;         // px its shockwave travels: the whole jar
  const NOVA_SPEED = 800;         // px per second
  const FIRST_SHAKE = 500;        // points for the first jar shake
  const SHAKE_EVERY = 1000;       // points for each one after that
  const MAX_SHAKES = 3;
  const AIM_SPEED = 340;          // px per second when aiming with the keyboard
  const SAVE_VERSION = 2;         // saves without a version are from before v25

  const bounceOff = (v, allowBounce) => (allowBounce && Math.abs(v) > BOUNCE_MIN_SPEED ? -v * WALL_BOUNCE : 0);

  const TIERS = [
    { name: 'Blueberry',  r: 15,  color: '#4f63d8', light: '#8fa0ff', dark: '#28348a' },
    { name: 'Cherry',     r: 21,  color: '#e0233c', light: '#ff7184', dark: '#8a0f20' },
    { name: 'Lime',       r: 28,  color: '#7ccf3a', light: '#c4f28b', dark: '#3e7d14' },
    { name: 'Plum',       r: 35,  color: '#8e3fa8', light: '#c98ae0', dark: '#4e1b61' },
    { name: 'Orange',     r: 43,  color: '#ff9420', light: '#ffc47a', dark: '#b35a00' },
    { name: 'Apple',      r: 52,  color: '#e8433a', light: '#ff8f84', dark: '#8f1c15' },
    { name: 'Mango',      r: 62,  color: '#ffc23d', light: '#ffe49a', dark: '#c77d00' },
    { name: 'Peach',      r: 72,  color: '#ffab8a', light: '#ffd8c6', dark: '#c4603c' },
    { name: 'Coconut',    r: 84,  color: '#8a5a35', light: '#c08a5e', dark: '#4a2c14' },
    { name: 'Pineapple',  r: 97,  color: '#f2c93a', light: '#fff09a', dark: '#a87b00' },
    { name: 'Golden You', r: 112, color: '#f5c518', light: '#fff3a6', dark: '#9c7400' },
  ];
  // Fruit size relative to the box is the main difficulty lever: bigger fruit leave less room to sort things out.
  const FRUIT_SCALE = 1.10;
  for (const t of TIERS) t.r = Math.round(t.r * FRUIT_SCALE);
  const LAST = TIERS.length - 1;
  const RAINBOW = TIERS.length, BOMB = TIERS.length + 1;
  const KINDS = TIERS.concat([
    { name: 'Rainbow', r: Math.round(24 * FRUIT_SCALE), color: '#ff6fd8', light: '#ffffff', dark: '#7a3cff', special: 'rainbow' },
    { name: 'Bomb', r: Math.round(26 * FRUIT_SCALE), color: '#2b2f4a', light: '#6d7399', dark: '#11131f', special: 'bomb' },
  ]);
  const isSpecial = (tier) => tier > LAST;
  // Undo rewinds the game and every count and record in it, but never takes away what has been unlocked:
  // discovered fruit, themes and achievements are for keeps.

  // Each theme unlocks for good once its fruit has been made (goldens = that many Golden Yous, across all games).
  // glass and edge colour the jar.
  const THEMES = [
    { id: 'classic', name: 'Classic', tier: 0 },
    { id: 'orchard', name: 'Sunset Orchard', tier: 8, glass: 'rgba(22, 30, 58, 0.72)', edge: '#f3e3bd' },
    { id: 'reef', name: 'Coral Reef', tier: 9, glass: 'rgba(4, 26, 50, 0.74)', edge: '#8fe9ff' },
    { id: 'snow', name: 'Cozy Knit', tier: 10, glass: 'rgba(18, 24, 56, 0.76)', edge: '#ffffff' },
    { id: 'cosmic', name: 'Cosmic Groove', tier: 10, goldens: 3, glass: 'rgba(35, 16, 74, 0.84)', edge: '#ffc531' },
  ];
  const NEXT_W = 80, NEXT_H = 44;  // the "Up next" picture, in CSS pixels
  const dropY = (tier) => JAR.y + 8 + KINDS[tier].r;
  const POINTS = TIERS.map((_, i) => ((i + 1) * (i + 2)) / 2);
  // What a chain is called by its number of merges; the last entry covers everything longer.
  const CHAIN_LEVELS = [null, null,
    { title: 'Double Merge!', color: '#ffb27a', size: 25 },
    { title: 'Triple Merge!', color: '#ffe08a', size: 29 },
    { title: 'MEGA MERGE!', color: '#ffc531', size: 34 },
    { title: 'LEGENDARY CHAIN!', color: '#ff9a5c', size: 36 },
    { title: 'UNREAL CHAIN!', color: '#ffffff', size: 40 },
  ];
  const chainLevel = (n) => CHAIN_LEVELS[Math.min(n, CHAIN_LEVELS.length - 1)];
  const COUNT_WORDS = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
  const FIRST_NOTE = 72, TOP_NOTE = 103;  // the range of the merge notes, as MIDI numbers
  const GOLD = ['#fff3a6', '#ffd23f', '#f5b518'];
  const GOLD_PARTY = [...GOLD, '#ffffff'];
  const PARTY = ['#ff6f91', '#ffd23f', '#6fe3a1', '#6fc3ff', '#c49bff'];
  const ACHIEVEMENTS = [
    { id: 'chain', name: 'Chain Master', how: 'Six merges in a single chain', done: () => bestChain >= 6 },
    { id: 'steel', name: 'Nerves of Steel', how: 'Escape with under half a second left', done: () => stats.tightest < 0.5 },
    { id: 'merges', name: 'Merge Machine', how: '250 merges in one game', done: () => stats.merges >= 250 },
    { id: 'score', name: 'High Scorer', how: '5,000 points in one game', done: () => Math.max(score, best) >= 5000 },
    { id: 'golden', name: 'Golden Touch', how: 'Make a Golden You', done: () => goldens > 0 },
    { id: 'nova', name: 'Golden Supernova', how: 'Merge two Golden Yous', done: () => supernovas > 0, secret: true },
  ];
  const freshStats = () => ({ merges: 0, drops: 0, calls: 0, tightest: DANGER_LIMIT });
  const BAG_COUNTS = [5, 4, 3, 2, 1];  // how many of each starting fruit are in a full bag

  const $ = (id) => document.getElementById(id);
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  const stage = $('stage');
  const nextCanvas = $('nextCanvas');
  const strip = $('strip');

  let ppu = 1, viewScale = 1, dpr = 1;
  let faces = [], ownFaces = TIERS.map(() => null), cartoonFaces = TIERS.map(() => null), defaultFace = null;
  let sprites = [];
  let balls = [], particles = [], popups = [], rings = [];
  let held = 0, nextTier = 0, aimX = W / 2, canDropAt = 0, aiming = false;
  let score = 0, best = Number(localStorage.getItem('mm.best')) || 0;
  let over = false, paused = false, dangerTime = 0, now = 0;
  let soundOn = localStorage.getItem('mm.sound') !== '0';
  let upright = localStorage.getItem('mm.upright') === '1';
  let cartoon = localStorage.getItem('mm.artMode') === 'cartoon';
  let maxSeen = Math.max(4, Number(localStorage.getItem('mm.maxSeen')) || 0);
  let reveal = null, swallowTap = false;
  let theme = THEMES[0];
  // Before golden counting existed, having found the last fruit meant at least one.
  let goldens = localStorage.getItem('mm.goldens') === null ? (maxSeen >= LAST ? 1 : 0) : Number(localStorage.getItem('mm.goldens')) || 0;
  let openThemes = readList('mm.themes');
  let shake = 0;
  let chains = [];                       // reactions still going: { n, points, dropped, start, last }
  let banner = null;                     // the result of the last chain, while it shows
  let gameChain = 0, bestChain = Number(localStorage.getItem('mm.chain')) || 0;
  let supernovas = Number(localStorage.getItem('mm.supernovas')) || 0;
  let stats = freshStats(), played = 0;  // this game's numbers for the results; played is in seconds
  let startBest = best;                  // the best score when this game began; null when unknown
  let earned = readList('mm.achievements'), gameEarned = [];
  let challenge = readChallenge(localStorage.getItem('mm.challenge')), challengeWon = 0;  // a friend's score to beat, with their fruit order
  let inspecting = false;                // looking at the final pile
  let alarm = false, dangerPeak = 0, safeTime = 0, overAt = 0;
  let nova = null;                       // the shockwave crossing the jar
  let slow = 0, glory = null;            // slow motion (seconds left) and light rays for the rarest chains
  let nextId = 1, frames = [], mergeLog = [];  // the last few seconds, in case they become a replay
  let replay = null, viewing = null;
  let shakes = 0, nextShakeAt = FIRST_SHAKE, dangerGraceUntil = 0, gameMax = 0;
  let musicOn = localStorage.getItem('mm.music') !== '0';
  let shareFile = null;
  let flash = 0;
  let powers = { [BOMB]: 0, [RAINBOW]: 0 };
  let stash = null;                      // the fruit set aside while a power is in hand
  let hold = null, holdUsed = false;     // the hold slot allows one swap per drop
  let undosLeft = UNDOS, lastDrop = null;
  let bag = [];
  let seed = 1, dice = 1;                // which order the fruit come in, and how far along it this game is
  let newBest = false;                   // this game has beaten the old best
  let haptics = localStorage.getItem('mm.haptics') !== '0';
  let calm = localStorage.getItem('mm.motion') ? localStorage.getItem('mm.motion') === 'reduced' : matchMedia('(prefers-reduced-motion: reduce)').matches;
  const aimKeys = new Set();
  let audio = null, speaker = null, lastThudAt = -1;  // speaker: everything goes through one limiter, so loud moments don't crackle
  let lastNote = 0, singles = 0;

  function readList(key) {
    try {
      const list = JSON.parse(localStorage.getItem(key));
      return Array.isArray(list) ? list.filter((v) => typeof v === 'string') : [];
    } catch (_) { return []; }
  }

  function readChallenge(text) {
    const found = /(?:^|[?&])beat=(\d{1,7})&seed=([0-9a-z]{1,6})(?:&|$)/.exec(text || '');
    return found ? { score: Number(found[1]), seed: parseInt(found[2], 36) } : null;
  }

  const fmt = (n) => n.toLocaleString('en-US');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const buzz = (pattern) => { if (haptics && navigator.vibrate) navigator.vibrate(pattern); };
  // 0..1 blink for warnings and glows; holds steady when motion is reduced.
  const blink = (rate) => (calm ? 1 : Math.abs(Math.sin(now * rate)));

  // Fruit come from a shuffled bag that refills when empty, so no fruit stays away for long.
  // Their order comes from the game's seed alone; bounces, sparks and the rest use Math.random and can't disturb it.
  function fruitRandom() {
    dice = (dice + 0x6d2b79f5) | 0;
    let t = Math.imul(dice ^ (dice >>> 15), 1 | dice);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  const newSeed = () => Math.floor(Math.random() * 0x7fffffff) + 1;

  function fillBag() {
    if (bag.length) return;
    bag = BAG_COUNTS.flatMap((n, tier) => Array(n).fill(tier));
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(fruitRandom() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
  }

  function randTier() {
    fillBag();
    return bag.pop();
  }

  // The fruit after nextTier, without taking it out of the bag.
  function peekTier() {
    fillBag();
    return bag[bag.length - 1];
  }

  function makeBall(tier, x, y) {
    const r = KINDS[tier].r;
    return { id: nextId++, tier, x, y, px: x, py: y, r, tr: r, angle: Math.random() * TAU, born: now, dead: false, sq: 0, sqv: 0, chain: null, readyAt: 0 };
  }

  // ---------- face + sprites ----------

  const EXPRESSIONS = ['smile', 'wink', 'grin', 'surprised', 'tongue', 'happy', 'smirk', 'kiss', 'cool', 'laugh', 'stars'];

  function placeholderFace(tier) {
    const kind = EXPRESSIONS[tier % EXPRESSIONS.length];
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    const ink = '#2b1d3a';
    g.fillStyle = '#ffd9b3';
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = 'rgba(255,120,140,0.45)';
    g.beginPath(); g.arc(70, 160, 22, 0, TAU); g.arc(186, 160, 22, 0, TAU); g.fill();
    g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = 11; g.lineCap = 'round'; g.lineJoin = 'round';

    const dotEye = (x) => {
      g.fillStyle = ink; g.beginPath(); g.arc(x, 112, 16, 0, TAU); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 5, 106, 5, 0, TAU); g.fill();
    };
    const arcEye = (x) => { g.beginPath(); g.arc(x, 120, 16, 1.1 * Math.PI, 1.9 * Math.PI); g.stroke(); };
    const lineEye = (x) => { g.beginPath(); g.moveTo(x - 16, 114); g.lineTo(x + 16, 114); g.stroke(); };
    const star = (x, y, r) => {
      g.fillStyle = '#ffcc00'; g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r;
        g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      }
      g.closePath(); g.fill(); g.strokeStyle = ink; g.lineWidth = 4; g.stroke(); g.lineWidth = 11;
    };
    const smile = () => { g.beginPath(); g.arc(128, 140, 48, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke(); };
    const openMouth = (h) => {
      g.fillStyle = ink; g.beginPath(); g.moveTo(78, 160); g.quadraticCurveTo(128, 160 + h * 2, 178, 160); g.closePath(); g.fill();
    };

    switch (kind) {
      case 'smile': dotEye(88); dotEye(168); smile(); break;
      case 'wink': dotEye(88); arcEye(168); smile(); break;
      case 'grin': dotEye(88); dotEye(168); openMouth(30); break;
      case 'surprised':
        dotEye(88); dotEye(168);
        g.fillStyle = ink; g.beginPath(); g.ellipse(128, 182, 18, 24, 0, 0, TAU); g.fill(); break;
      case 'tongue':
        arcEye(88); arcEye(168); openMouth(22);
        g.fillStyle = '#ff6f91'; g.beginPath(); g.ellipse(140, 186, 18, 16, 0, 0, TAU); g.fill(); break;
      case 'happy': arcEye(88); arcEye(168); openMouth(34); break;
      case 'smirk':
        lineEye(88); lineEye(168);
        g.beginPath(); g.moveTo(96, 176); g.quadraticCurveTo(150, 186, 174, 156); g.stroke(); break;
      case 'kiss':
        arcEye(88); arcEye(168);
        g.lineWidth = 9;
        g.beginPath(); g.arc(132, 164, 12, 1.4 * Math.PI, 0.5 * Math.PI); g.stroke();
        g.beginPath(); g.arc(132, 188, 12, 1.5 * Math.PI, 0.6 * Math.PI); g.stroke(); break;
      case 'cool':
        g.fillStyle = ink;
        g.beginPath(); g.roundRect ? g.roundRect(52, 92, 66, 40, 12) : g.rect(52, 92, 66, 40); g.fill();
        g.beginPath(); g.roundRect ? g.roundRect(138, 92, 66, 40, 12) : g.rect(138, 92, 66, 40); g.fill();
        g.fillRect(110, 100, 36, 8); smile(); break;
      case 'laugh':
        g.beginPath(); g.moveTo(72, 100); g.lineTo(100, 114); g.lineTo(72, 128); g.stroke();
        g.beginPath(); g.moveTo(184, 100); g.lineTo(156, 114); g.lineTo(184, 128); g.stroke();
        openMouth(40); break;
      case 'stars': star(88, 112, 26); star(168, 112, 26); openMouth(34); break;
    }
    return c;
  }

  function resolveFaces() {
    let carry = null;
    faces = TIERS.map((_, i) => {
      if (cartoon && cartoonFaces[i]) return cartoonFaces[i];
      if (ownFaces[i]) carry = ownFaces[i];
      return carry || defaultFace || placeholderFace(i);
    });
  }

  function drawSpecial(g, cx, cy, R, kind) {
    if (kind === 'rainbow') {
      const bands = ['#ff4d4d', '#ff9f1a', '#ffe14d', '#4cd964', '#3fa9ff', '#a46bff'];
      bands.forEach((col, i) => {
        g.beginPath();
        g.arc(cx, cy, R * (1 - i * 0.1), 0, TAU);
        g.fillStyle = col;
        g.fill();
      });
      const core = g.createRadialGradient(cx, cy, 0, cx, cy, R * 0.42);
      core.addColorStop(0, '#ffffff');
      core.addColorStop(1, '#fff3fb');
      g.beginPath(); g.arc(cx, cy, R * 0.42, 0, TAU); g.fillStyle = core; g.fill();
      g.fillStyle = '#ffcc00';
      g.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 4, rr = i % 2 ? R * 0.1 : R * 0.32;
        g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      }
      g.closePath(); g.fill();
    } else {
      const body = g.createRadialGradient(cx - R * 0.35, cy - R * 0.35, R * 0.1, cx, cy, R);
      body.addColorStop(0, '#6d7399');
      body.addColorStop(1, '#1a1d2e');
      g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.fillStyle = body; g.fill();
      g.fillStyle = '#3a3f5c';
      g.fillRect(cx - R * 0.22, cy - R * 1.08, R * 0.44, R * 0.25);
      g.strokeStyle = '#a0703a'; g.lineWidth = R * 0.09; g.lineCap = 'round';
      g.beginPath(); g.moveTo(cx, cy - R * 1.05); g.quadraticCurveTo(cx + R * 0.15, cy - R * 1.3, cx + R * 0.38, cy - R * 1.22); g.stroke();
      g.fillStyle = '#ffd23f';
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5, rr = i % 2 ? R * 0.07 : R * 0.18;
        g.lineTo(cx + R * 0.42 + Math.cos(a) * rr, cy - R * 1.22 + Math.sin(a) * rr);
      }
      g.closePath(); g.fill();
      g.fillStyle = 'rgba(255, 255, 255, 0.35)';
      g.beginPath(); g.ellipse(cx - R * 0.4, cy - R * 0.45, R * 0.22, R * 0.12, -0.7, 0, TAU); g.fill();
      g.fillStyle = '#ff5a5a';
      g.font = `900 ${Math.round(R * 0.9)}px ui-rounded, system-ui, sans-serif`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('!', cx, cy + R * 0.08);
    }
  }

  function buildSprites() {
    if (!faces.length) return;
    sprites = KINDS.map((t, i) => {
      const size = Math.ceil(t.r * 2 * SPRITE_PAD * ppu);
      const c = document.createElement('canvas');
      c.width = c.height = size;
      if (t.special) drawSpecial(c.getContext('2d'), size / 2, size / 2, t.r * ppu, t.special);
      else FruitArt.draw(c.getContext('2d'), size / 2, size / 2, t.r * ppu, t.name, faces[i]);
      let light = null, props = null;
      if (!t.special) {
        light = document.createElement('canvas');
        light.width = light.height = Math.ceil(t.r * 2 * ppu);
        FruitArt.light(light.getContext('2d'), light.width / 2, light.width / 2, t.r * ppu, t.name);
        props = document.createElement('canvas');
        props.width = props.height = size;
        FruitArt.props(props.getContext('2d'), size / 2, size / 2, t.r * ppu, t.name);
      }
      const shadow = document.createElement('canvas');
      shadow.width = shadow.height = size;
      const sg = shadow.getContext('2d');
      const R = t.r * ppu;
      const grad = sg.createRadialGradient(size / 2, size / 2, R * 0.55, size / 2, size / 2, R * 1.15);
      grad.addColorStop(0, 'rgba(10, 0, 20, 0.4)');
      grad.addColorStop(1, 'rgba(10, 0, 20, 0)');
      sg.fillStyle = grad;
      sg.fillRect(0, 0, size, size);
      return { c, size, shadow, light, props };
    });
    drawNext();
    drawStrip();
    updateTools();
  }

  function blit(g, tier, x, y, radius, angle) {
    const s = sprites[tier];
    if (!s) return;
    const d = (s.size * radius) / (KINDS[tier].r * ppu);
    g.save();
    g.translate(x, y);
    if (angle) g.rotate(angle);
    g.drawImage(s.c, -d / 2, -d / 2, d, d);
    if (s.light) {
      g.drawImage(s.light, -radius, -radius, radius * 2, radius * 2);
      g.drawImage(s.props, -d / 2, -d / 2, d, d);
    }
    g.restore();
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
  }

  const tryLoad = (src) => (src ? loadImage(src).catch(() => null) : Promise.resolve(null));

  async function initFaces() {
    defaultFace = await tryLoad('face.jpg');
    [ownFaces, cartoonFaces] = await Promise.all([
      Promise.all(TIERS.map((_, i) => tryLoad(`faces/${i + 1}.jpg`))),
      Promise.all(TIERS.map((_, i) => tryLoad(`cartoons/${i + 1}.svg`))),
    ]);
    resolveFaces();
    buildSprites();
  }

  // ---------- layout ----------

  function resize() {
    // The board's margins leave room for the shelf.
    const board = getComputedStyle($('board')), margin = (side) => parseFloat(board['margin' + side]);
    viewScale = Math.min((stage.clientWidth - margin('Left') - margin('Right')) / W, (stage.clientHeight - margin('Top') - margin('Bottom')) / H);
    dpr = Math.min(window.devicePixelRatio || 1, 3);
    ppu = viewScale * dpr;
    canvas.style.width = W * viewScale + 'px';
    canvas.style.height = H * viewScale + 'px';
    canvas.width = Math.round(W * ppu);
    canvas.height = Math.round(H * ppu);
    buildJar();
    buildSprites();
  }

  // Sets a canvas to a size in CSS pixels, sharp on this screen, and clears it.
  function sizeCanvas(cv, w, h = w) {
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    return g;
  }

  function drawNext() {
    const g = sizeCanvas(nextCanvas, NEXT_W, NEXT_H);
    blit(g, nextTier, 24, 24, isSpecial(nextTier) ? 16 : 17 + nextTier * 0.4, 0);
    const after = peekTier();
    g.globalAlpha = 0.75;
    blit(g, after, 62, 27, 12 + after * 0.4, 0);
    g.globalAlpha = 1;
  }

  function drawStrip() {
    drawStripOn(strip);
    if (!$('startModal').classList.contains('hidden')) drawStripOn($('startStrip'));
    $('evoCount').textContent = foundText();
    $('evoBar').style.transform = `scaleX(${(maxSeen + 1) / TIERS.length})`;
    $('evo').setAttribute('aria-label', `Fruit collection, ${foundText()}`);
  }

  const foundText = () => `${maxSeen + 1} / ${TIERS.length} discovered`;

  // Every fruit at the same size, joined in order, with a ring round the latest discovery.
  function drawStripOn(cv) {
    const w = cv.clientWidth, h = cv.clientHeight, g = sizeCanvas(cv, w, h);
    const step = w / TIERS.length, y = h * 0.55, r = Math.min(step * 0.39, h * 0.36);
    TIERS.forEach((_, i) => {
      const x = step * (i + 0.5);
      if (i < LAST && step - 2 * r > 5) {
        g.strokeStyle = i < maxSeen ? 'rgba(255, 208, 138, 0.6)' : 'rgba(255, 255, 255, 0.2)';
        g.lineWidth = 2;
        g.beginPath(); g.moveTo(x + r + 2, y); g.lineTo(x + step - r - 2, y); g.stroke();
      }
      if (i <= maxSeen) {
        blit(g, i, x, y, r, 0);
      } else {
        g.fillStyle = 'rgba(255, 255, 255, 0.06)';
        g.strokeStyle = 'rgba(255, 255, 255, 0.18)';
        g.lineWidth = 1.5;
        g.beginPath(); g.arc(x, y, r - 1, 0, TAU); g.fill(); g.stroke();
        g.fillStyle = 'rgba(255, 255, 255, 0.4)';
        g.font = `bold ${Math.round(r)}px ui-rounded, system-ui, sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('?', x, y + 1);
      }
      if (i === maxSeen) {
        g.strokeStyle = '#ffd08a';
        g.lineWidth = 2;
        g.beginPath(); g.arc(x, y, r + 2, 0, TAU); g.stroke();
      }
    });
  }

  // ---------- collection ----------

  const NOVA_PAGE = TIERS.length;
  let shownFruit = 0;

  function showFruit(i) {
    shownFruit = clamp(i, 0, NOVA_PAGE);
    $('prevFruit').disabled = shownFruit === 0;
    $('nextFruit').disabled = shownFruit === NOVA_PAGE;
    document.querySelectorAll('#fruitGrid button').forEach((b, n) => b.classList.toggle('on', n === shownFruit));
    if (shownFruit === NOVA_PAGE) { showNova(); return; }
    const t = TIERS[shownFruit], known = shownFruit <= maxSeen;
    const g = sizeCanvas($('bigFruit'), 230);
    if (known && faces.length) {
      // Drawn fresh from the photo: the in-game pictures are too small to enlarge.
      for (const part of ['draw', 'light', 'props']) FruitArt[part](g, 115, 122, 82, t.name, faces[shownFruit]);
    } else drawUnknown(g, '?');
    const from = shownFruit > 0 ? TIERS[shownFruit - 1].name : '';
    $('fruitName').textContent = known ? t.name : 'Not discovered yet';
    $('fruitInfo').textContent = known
      ? (from ? `${from} + ${from} · ${POINTS[shownFruit]} points` : 'The smallest fruit')
      : (shownFruit === maxSeen + 1 ? `Merge ${from} + ${from} to discover it` : 'Keep merging to find out');
    if (known && shownFruit === LAST && goldens) $('fruitInfo').textContent += ` · made ${times(goldens)}`;
  }

  const times = (n) => (n === 1 ? 'once' : `${n} times`);

  // The achievement sits after the last fruit. Its name shows once the player has a Golden You to aim it with.
  function showNova() {
    const g = sizeCanvas($('bigFruit'), 230);
    const has = earned.includes('nova');
    if (has) drawNova(g, 115, 118, 105);
    else drawUnknown(g, '🏆');
    $('fruitName').textContent = has || maxSeen === LAST ? 'Golden Supernova' : 'Secret achievement';
    $('fruitInfo').textContent = has ? `Two Golden Yous merged${supernovas ? ` · ${times(supernovas)}` : ''}`
      : maxSeen === LAST ? `Merge two Golden Yous for +${NOVA_BONUS}` : 'Find the last fruit to learn more';
  }

  function drawUnknown(g, mark) {
    g.fillStyle = 'rgba(255, 255, 255, 0.07)';
    g.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    g.lineWidth = 3;
    g.setLineDash([9, 8]);
    g.beginPath(); g.arc(115, 122, 80, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255, 255, 255, 0.45)';
    g.font = 'bold 80px ui-rounded, system-ui, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(mark, 115, 126);
  }

  function openCollection(i) {
    openPanel('collectionModal');
    $('collectionCount').textContent = foundText();
    $('awardsBtn').querySelector('span').textContent = `Achievements ${earned.length}/${ACHIEVEMENTS.length}`;
    $('fruitGrid').replaceChildren(...TIERS.map((t, n) => {
      const btn = document.createElement('button'), known = n <= maxSeen;
      btn.setAttribute('aria-label', known ? t.name : 'Not discovered yet');
      if (known) {
        const cv = document.createElement('canvas');
        blit(sizeCanvas(cv, 44), n, 22, 24, 15, 0);
        btn.append(cv);
      } else btn.textContent = '?';
      btn.addEventListener('click', () => showFruit(n));
      return btn;
    }));
    const star = document.createElement('button'), hasNova = earned.includes('nova');
    star.setAttribute('aria-label', hasNova ? 'Golden Supernova' : 'Achievement, not earned yet');
    if (hasNova) {
      const cv = document.createElement('canvas');
      drawNova(sizeCanvas(cv, 44), 22, 22, 20);
      star.append(cv);
    } else star.textContent = '🏆';
    star.classList.toggle('unearned', !hasNova);
    star.addEventListener('click', () => showFruit(NOVA_PAGE));
    $('fruitGrid').append(star);
    showFruit(i);
  }

  // Opens on the fruit that was tapped, or on the latest one when the tap missed the strip.
  function tappedFruit(e, cv) {
    const box = cv.getBoundingClientRect();
    if (!e.detail || e.clientY < box.top) return maxSeen;
    return clamp(Math.floor(((e.clientX - box.left) / box.width) * TIERS.length), 0, LAST);
  }

  // ---------- physics ----------

  function step(dt) {
    const g = GRAVITY * dt * dt;
    for (const b of balls) {
      if (!(b.slump > 0) && b.wall && b.support && !b.support.dead && b.support.wall === b.wall && b.support !== b.slumpGaveUp) {
        b.slump = SLUMP_TIME; b.slumpDir = -b.wall; b.slumpOn = b.support;
      }
      if (b.slump > 0 && (b.slumpOn.dead || (b.x - b.slumpOn.x) * b.slumpDir > 0)) b.slump = 0;
    }
    for (const b of balls) {
      let vx = (b.x - b.px) * AIR_DAMPING;
      let vy = (b.y - b.py) * AIR_DAMPING;
      if (b.slump > 0) {
        b.slump -= dt;
        vx += b.slumpDir * SLUMP_ACCEL * dt * dt;
        if (b.slump <= 0) b.slumpGaveUp = b.slumpOn;
      }
      else if (Math.hypot(vx, vy) < REST_SPEED) { vx *= 0.9; vy *= 0.9; }
      b.wall = 0; b.support = null;
      const sp = Math.hypot(vx, vy);
      if (sp > 12) { vx *= 12 / sp; vy *= 12 / sp; }
      if (vy < -MAX_UP_SPEED) vy = -MAX_UP_SPEED;
      b.px = b.x; b.py = b.y;
      b.sx = b.x;
      b.x += vx; b.y += vy + g;
      if (b.r < b.tr) b.r = Math.min(b.tr, b.r + b.tr * dt * 6);
    }

    for (let it = 0; it < ITER; it++) {
      const n = balls.length;
      for (let i = 0; i < n; i++) {
        const a = balls[i];
        if (a.dead) continue;
        for (let j = i + 1; j < n; j++) {
          const b = balls[j];
          if (b.dead) continue;
          const dx = b.x - a.x, dy = b.y - a.y;
          const rs = a.r + b.r;
          const d2 = dx * dx + dy * dy;
          const reach = a.tier === b.tier && !isSpecial(a.tier) ? rs + MERGE_GAP : rs;
          if (d2 >= reach * reach) continue;
          if (isSpecial(a.tier) || isSpecial(b.tier)) {
            if (special(a, b)) { if (a.dead) break; continue; }
          } else if (a.tier === b.tier) {
            if (now < Math.max(a.readyAt, b.readyAt)) continue;
            merge(a, b);
            break;
          }
          const d = Math.sqrt(d2) || 0.001;
          const nx = dx / d, ny = dy / d;
          const overlap = rs - d;
          const ma = a.r * a.r, mb = b.r * b.r;
          const wa = mb / (ma + mb), wb = ma / (ma + mb);
          // Separate without adding velocity (move x and px together); bounce comes from the impulse below.
          a.x -= nx * overlap * wa; a.y -= ny * overlap * wa;
          a.px -= nx * overlap * wa; a.py -= ny * overlap * wa;
          b.x += nx * overlap * wb; b.y += ny * overlap * wb;
          b.px += nx * overlap * wb; b.py += ny * overlap * wb;

          if (it === 0) { if (ny > 0.5) a.support = b; else if (ny < -0.5) b.support = a; }
          const vn = ((b.x - b.px) - (a.x - a.px)) * nx + ((b.y - b.py) - (a.y - a.py)) * ny;
          if (vn < 0) {
            const e = it === 0 && -vn > BOUNCE_MIN_SPEED ? BOUNCE : 0;
            if (e) {
              const dir = Math.abs(ny) > Math.abs(nx) ? 1 : -1;
              impact(a, -vn, dir);
              impact(b, -vn, dir);
              touch(a, b);
            }
            const jn = -(1 + e) * vn;
            a.px += nx * jn * wa; a.py += ny * jn * wa;
            b.px -= nx * jn * wb; b.py -= ny * jn * wb;
            if (e) {
              const k = (Math.random() - 0.5) * 2 * GLANCE * -vn;
              a.px += ny * k * wa; a.py -= nx * k * wa;
              b.px -= ny * k * wb; b.py += nx * k * wb;
            }
          }

          const tx = -ny, ty = nx;
          const rvt = ((b.x - b.px) - (a.x - a.px)) * tx + ((b.y - b.py) - (a.y - a.py)) * ty;
          const f = rvt * FRICTION;
          a.px -= tx * f * wa; a.py -= ty * f * wa;
          b.px += tx * f * wb; b.py += ty * f * wb;
        }
      }
      for (const b of balls) {
        let vx = b.x - b.px, vy = b.y - b.py;
        let hit = false;
        const first = it === 0;
        if (b.x - b.r < LEFT + 0.5) b.wall = -1;
        if (b.x + b.r > RIGHT - 0.5) b.wall = 1;
        if (b.x - b.r < LEFT) { b.x = LEFT + b.r; if (vx < 0) { if (first) impact(b, -vx, -1); vx = bounceOff(vx, first); } hit = true; }
        if (b.x + b.r > RIGHT) { b.x = RIGHT - b.r; if (vx > 0) { if (first) impact(b, vx, -1); vx = bounceOff(vx, first); } hit = true; }
        if (b.y + b.r > FLOOR) { b.y = FLOOR - b.r; if (vy > 0) { if (first) impact(b, vy, 1); const v0 = vy; vy = bounceOff(vy, first); if (vy) vx += (Math.random() - 0.5) * 2 * GLANCE * v0; } vx *= FLOOR_FRICTION; hit = true; }
        if (hit) { b.px = b.x - vx; b.py = b.y - vy; }
        if (hit && b.tier === BOMB && !b.dead) explode(b);
      }
    }
    // Spin from how far the fruit actually rolled; a fruit wedged in a pile can keep velocity it can't use.
    for (const b of balls) {
      if (b.sx !== undefined) b.angle += (b.x - b.sx) / b.r;
      b.sqv += (-SQUASH_STIFFNESS * b.sq - SQUASH_DAMPING * b.sqv) * dt;
      b.sq += b.sqv * dt;
    }
    if (balls.some((b) => b.dead)) balls = balls.filter((b) => !b.dead);
  }

  // Positive dir squashes (wider), negative stretches (taller).
  function impact(b, speed, dir) {
    if (speed > BOUNCE_MIN_SPEED) b.sqv += dir * Math.min(5, (speed - 0.4) * 1.0);
    thud(b, speed);
  }

  // ---------- chains ----------

  // A chain is one reaction: a drop, the merges it sets off, and the merges those set off.
  // It travels on the fruit themselves, so quick drops with nothing in common stay separate.
  // Where two chains meet the newer one takes over: the latest drop is what caused it.
  function startChain(dropped) {
    const chain = { n: 0, points: 0, dropped, start: now, last: now, done: false };
    chains.push(chain);
    return chain;
  }

  const liveChain = (b) => (b.chain && !b.chain.done ? b.chain : null);
  const newer = (p, q) => (p && q ? (p.start > q.start ? p : q) : p || q);

  function touch(a, b) {
    const chain = newer(liveChain(a), liveChain(b));
    if (chain) a.chain = b.chain = chain;
  }

  function endChains(all) {
    for (const c of chains) if (all || now - c.last > (c.n ? CHAIN_GAP : DROP_REACH)) endChain(c);
    chains = chains.filter((c) => !c.done);
  }

  function endChain(c) {
    c.done = true;
    if (c.n < 2) return;
    gameChain = Math.max(gameChain, c.n);
    const record = c.n > bestChain;
    if (record) {
      bestChain = c.n;
      localStorage.setItem('mm.chain', String(bestChain));
    }
    if (c.n >= REPLAY_FROM && (!replay || c.n > replay.n || (c.n === replay.n && c.points > replay.points))) keepReplay(c);
    showBanner(c, record && c.n >= RECORD_FROM);
  }

  function clearChains() {
    for (const c of chains) c.done = true;
    chains = []; frames = []; mergeLog = [];
    banner = null; glory = null; slow = 0; nova = null;
  }

  function showBanner({ n, points, dropped }, record) {
    if (banner && banner.n > n && now - banner.at < 1.2) return;
    banner = { n, points, dropped, record, at: now, life: (n > 3 ? 2.2 : n > 2 ? 1.6 : 1.1) + (record ? 0.8 : 0) };
  }

  function merge(a, b) {
    a.dead = b.dead = true;
    promote(newer(liveChain(a), liveChain(b)) || startChain(false), a.tier, (a.x + b.x) / 2, (a.y + b.y) / 2, ((a.x - a.px) + (b.x - b.px)) / 2, ((a.y - a.py) + (b.y - b.py)) / 2);
  }

  // Returns true when the contact was consumed by a special.
  function special(a, b) {
    if (a.tier === BOMB) { explode(a); return true; }
    if (b.tier === BOMB) { explode(b); return true; }
    if (a.tier === RAINBOW && b.tier === RAINBOW) return false;
    const rainbow = a.tier === RAINBOW ? a : b;
    const fruit = rainbow === a ? b : a;
    rainbow.dead = fruit.dead = true;
    burst(rainbow.x, rainbow.y, KINDS[RAINBOW], 24);
    promote(newer(liveChain(rainbow), liveChain(fruit)) || startChain(false), fruit.tier, fruit.x, fruit.y, fruit.x - fruit.px, fruit.y - fruit.py);
    return true;
  }

  const bombClears = (o) => o.tier <= BOMB_MAX_TIER || isSpecial(o.tier);

  function explode(bomb) {
    bomb.dead = true;
    let gained = 0;
    for (const o of balls) {
      if (o.dead) continue;
      const dx = o.x - bomb.x, dy = o.y - bomb.y;
      const d = Math.hypot(dx, dy) || 0.001;
      if (d - o.r > BOMB_RADIUS) continue;
      if (bombClears(o)) {
        o.dead = true;
        if (!isSpecial(o.tier)) gained += POINTS[o.tier] * 2;
        burst(o.x, o.y, KINDS[o.tier], 12);
      } else {
        const push = 3 * Math.max(0.3, 1 - d / (BOMB_RADIUS + o.r));
        o.px -= (dx / d) * push;
        o.py -= (dy / d) * push;
        o.sqv += 4;
        touch(bomb, o);
      }
    }
    dangerGraceUntil = Math.max(dangerGraceUntil, now + 1.5);
    mergeLog.push({ at: now, chain: null, n: 0, tier: BOMB, x: bomb.x, y: bomb.y, points: gained });
    showBlast(bomb.x, bomb.y, gained);
    if (gained) addScore(gained);
  }

  function showBlast(x, y, points) {
    burst(x, y, { r: KINDS[BOMB].r, light: '#ffd23f', color: '#ff7a1a' }, 50);
    popups.push({ x, y: y - 20, text: 'BOOM!', life: 1.2, big: true });
    if (points) popups.push({ x, y: y + 10, text: '+' + points, life: 0.9 });
    shake = Math.max(shake, 16);
    flash = 1;
    boom();
    buzz([30, 30, 90]);
  }

  function promote(chain, fromTier, x, y, vx, vy) {
    chain.n++;
    chain.last = now;
    stats.merges++;
    const points = (fromTier === LAST ? POINTS[LAST] * 2 : POINTS[fromTier + 1]) * Math.min(chain.n, MAX_MULT) + (fromTier === LAST ? NOVA_BONUS : 0);
    chain.points += points;
    gameMax = Math.max(gameMax, Math.min(LAST, fromTier + 1));
    mergeLog.push({ at: now, chain, n: chain.n, tier: fromTier, x, y, points });
    showMerge(fromTier, x, y, points, chain.n);
    if (fromTier === LAST) { startNova(chain, x, y); addScore(points); return; }
    const t = fromTier + 1;
    const nb = makeBall(t, x, y);
    nb.r = TIERS[fromTier].r;
    nb.px = x - vx * 0.5;
    nb.py = y - vy * 0.5;
    for (const o of balls) {
      if (o.dead) continue;
      const dx = o.x - x, dy = o.y - y;
      const d = Math.hypot(dx, dy) || 0.001;
      const reach = nb.tr + o.r + 24;
      if (d >= reach) continue;
      const push = Math.min(MAX_POP, (MERGE_POP + MERGE_POP_PER_TIER * t) * (1 - d / reach));
      o.px -= (dx / d) * push;
      o.py -= (dy / d) * push;
      o.chain = newer(chain, liveChain(o));
    }
    if (t === LAST) nb.angle = 0;  // arrives with its crown on top
    nb.chain = chain;
    nb.readyAt = now + CHAIN_BEAT;
    nb.sqv = -3;
    nb.glow = 1;
    balls.push(nb);
    if (t === BOMB_FROM) earn(BOMB, '💣 Bomb earned!');
    if (t === RAINBOW_FROM) earn(RAINBOW, '🌈 Rainbow earned!');
    if (t === LAST) {
      goldens++;
      localStorage.setItem('mm.goldens', String(goldens));
      const won = unlockThemes().find((th) => th.goldens);
      announce(goldens === 1 ? 'Your very first' : `Your ${ordinal(goldens)} of all time`, 3, { size: 19, color: '#fff6ea' });
      if (won) announce(`🎨 New theme: ${won.name}`, 3, { size: 19 });
    }
    if (t > maxSeen) {
      maxSeen = t;
      unlockThemes();
      localStorage.setItem('mm.maxSeen', String(t));
      drawStrip();
      reveal = { tier: t, start: performance.now() / 1000 };
      aiming = false;
      if (t !== LAST) fanfare();
    }
    addScore(points);
  }

  // Two Golden Yous together: a shockwave rolls through the jar, clearing small fruit and pushing the rest aside.
  function startNova(chain, x, y) {
    supernovas++;
    localStorage.setItem('mm.supernovas', String(supernovas));
    announce(`+${NOVA_BONUS} bonus`, 3.2, { size: 24, color: '#fff6ea' });
    announce(supernovas === 1 ? '🏆 Achievement unlocked' : `Your ${ordinal(supernovas)} of all time`, 3.2, { size: 19 });
    nova = { chain, x, y, r: TIERS[LAST].r, passed: new Set() };
    dangerGraceUntil = Math.max(dangerGraceUntil, now + 2.5);
  }

  function moveNova(dt) {
    if (!nova) return;
    nova.r += NOVA_SPEED * dt;
    let gained = 0;
    for (const o of balls) {
      if (o.dead || nova.passed.has(o)) continue;
      const dx = o.x - nova.x, dy = o.y - nova.y, d = Math.hypot(dx, dy) || 0.001;
      if (d > nova.r) continue;
      nova.passed.add(o);
      if (o.tier <= BOMB_MAX_TIER) {
        o.dead = true;
        gained += POINTS[o.tier] * 2;
        burst(o.x, o.y, KINDS[o.tier], 12);
        sparkle(o.x, o.y, 8, GOLD, 'star');
        continue;
      }
      const push = 3.5 * Math.max(0.3, 1 - d / NOVA_REACH);
      o.px -= (dx / d) * push;
      o.py -= (dy / d) * push;
      o.sqv += 4;
      o.chain = newer(nova.chain, liveChain(o));
    }
    balls = balls.filter((o) => !o.dead);
    if (gained) addScore(gained);
    if (nova.r > NOVA_REACH) nova = null;
  }

  function ordinal(n) {
    const end = n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th';
    return n + end;
  }

  // ---------- effects ----------

  // Everything seen and heard when two fruit merge. Replays use it too, so it must not touch the game.
  function showMerge(fromTier, x, y, points, n) {
    const top = fromTier === LAST, t = Math.min(LAST, fromTier + 1), { r, light } = TIERS[t];
    popups.push({ x, y, text: '+' + points, life: 0.9 });
    burst(x, y, TIERS[t], top ? 60 : 12 + t * 3);
    rings.push({ x, y, r: TIERS[fromTier].r, to: r * (top ? 2 : 1.6), color: light, life: top ? 0.5 : 0.35 });
    sound(t, top, n);
    shake = Math.max(shake, top ? 14 : t >= 5 ? (t - 3) * 1.5 : 0, n >= 3 ? Math.min(12, n * 2 - 2) : 0);
    buzz(n >= 5 ? [30, 30, 60] : t >= 6 || n >= 3 ? 40 : 12);
    if (n >= 3) sparkle(x, y, n * 6, n === 3 ? ['#ffffff', light] : GOLD, 'star');
    if (n === 4) sparkle(x, y, 30, GOLD);
    if (n >= 5) {
      sparkle(x, y, 50, GOLD);
      rings.push({ x, y, r: 20, to: 260, color: '#ffd23f', life: 0.7 });
      flash = Math.max(flash, 0.35);
      if (t < LAST) fanfare(n === 5 ? [523, 659, 784, 1047, 784, 1047, 1319] : [784, 1047, 1319, 1568, 2093]);
    }
    if (n >= 6) {
      for (const side of [50, W - 50]) sparkle(side, 190, 45, PARTY, 'paper');
      if (!calm) { slow = 0.9; glory = { x, y, age: 0, colors: PARTY }; }
    }
    if (t === LAST) showGolden(x, y, top);
  }

  // The two biggest moments in the game: making a Golden You, and merging two of them.
  function showGolden(x, y, isNova) {
    announce(isNova ? 'GOLDEN SUPERNOVA!' : 'GOLDEN YOU!', isNova ? 3.2 : 3, { size: isNova ? 34 : 38, color: '#ffd23f' });
    for (const side of [40, W / 2, W - 40]) sparkle(side, 150, isNova ? 70 : 35, GOLD_PARTY, 'paper');
    sparkle(x, y, isNova ? 90 : 40, GOLD_PARTY, 'star');
    const { r } = TIERS[LAST];
    if (isNova) {
      const life = (NOVA_REACH - r) / NOVA_SPEED;
      rings.push({ x, y, r, to: NOVA_REACH, color: '#ffd23f', life, width: 34 });
      rings.push({ x, y, r: 10, to: NOVA_REACH - 90, color: '#ffffff', life, width: 14 });
      shake = Math.max(shake, 20);
      buzz([60, 40, 60, 40, 200]);
      supernovaSound();
    } else {
      rings.push({ x, y, r, to: 320, color: '#ffd23f', life: 0.8, width: 12 });
      buzz([40, 40, 120]);
      goldenSound();
    }
    MergeMusic.golden();
    flash = Math.max(flash, isNova ? 1 : 0.5);
    if (!calm) { slow = isNova ? 1.4 : 0.8; glory = { x, y, age: 0, colors: GOLD_PARTY }; }
  }

  function sparkle(x, y, count, colors, shape) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU, s = 60 + Math.random() * 340;
      particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 160,
        life: 0.7 + Math.random() * 0.8, max: 1, shape, spin: Math.random() * TAU,
        r: shape ? 4 + Math.random() * 5 : 2 + Math.random() * 3,
        color: colors[i % colors.length],
      });
    }
  }

  function burst(x, y, t, count) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU, s = 80 + Math.random() * 260;
      const big = Math.random() < 0.3;
      particles.push({
        x: x + Math.cos(a) * t.r * 0.5, y: y + Math.sin(a) * t.r * 0.5,
        vx: Math.cos(a) * s, vy: Math.sin(a) * s - 90,
        life: 0.5 + Math.random() * 0.4, max: 0.9,
        r: big ? 4 + Math.random() * 3 : 2 + Math.random() * 2.5,
        color: Math.random() < 0.5 ? t.light : t.color,
      });
    }
  }

  function addScore(n) {
    score += n;
    if (score > best) {
      best = score;
      newBest = true;
      localStorage.setItem('mm.best', String(best));
    }
    if (inChallenge() && score > challenge.score) {
      challengeWon = challenge.score;
      setChallenge(null);
      announce('🎯 Challenge beaten!', 2.5, { size: 26, color: '#8df0b4' });
      fanfare();
    }
    while (score >= nextShakeAt) {
      nextShakeAt += SHAKE_EVERY;
      if (shakes < MAX_SHAKES) {
        shakes++;
        announce('🫨 Shake earned!', 1.5);
      }
    }
    updateTools();
    updateHud();
  }

  // ---------- power-ups ----------

  function earn(kind, text) {
    if (powers[kind] >= MAX_POWERS) return;
    powers[kind]++;
    announce(text, 1.8);
    updateTools();
  }

  // Messages hold still below the chain counter, each under the ones already there.
  function announce(text, life, { size = 28, color = '#ffb27a', tip = false } = {}) {
    const top = Math.max(248, ...popups.filter((p) => p.still).map((p) => p.y + 7));
    popups.push({ x: W / 2, y: top + size, text, life, size, color, still: true, tip });
  }

  function tip(text) {
    popups = popups.filter((p) => !p.tip);
    announce(text, 2, { size: 19, tip: true });
  }

  const busy = () => over || paused || reveal;

  function updateTools() {
    const badge = (id, count, on) => {
      $(id).classList.toggle('empty', !count);
      $(id).classList.toggle('on', !!on);
      $(id).querySelector('b').textContent = count > 1 ? count : '';
    };
    badge('bombBtn', powers[BOMB], stash !== null && held === BOMB);
    badge('rainbowBtn', powers[RAINBOW], stash !== null && held === RAINBOW);
    badge('undoBtn', undosLeft && lastDrop ? 1 : 0);
    $('holdBtn').classList.toggle('empty', holdUsed);
    $('holdBtn').classList.toggle('full', hold !== null);
    const from = Math.max(0, nextShakeAt - SHAKE_EVERY);
    const got = score - from, need = nextShakeAt - from;
    $('shakeBtn').classList.toggle('ready', shakes > 0);
    $('shakeText').textContent = !shakes ? `${got} / ${need}` : shakes > 1 ? `Ready × ${shakes}` : 'Ready';
    $('shakeBar').style.transform = `scaleX(${shakes ? 1 : clamp(got / need, 0, 1)})`;
    const g = sizeCanvas($('holdCanvas'), 30);
    if (hold !== null && sprites.length) blit(g, hold, 15, 17, isSpecial(hold) ? 9 : 8 + hold, 0);
  }

  // Puts a bomb or rainbow in hand instead of the current fruit; tapping it again puts it back.
  function arm(kind) {
    if (busy()) return;
    if (stash !== null && held === kind) {
      held = stash; stash = null;
    } else if (!powers[kind]) {
      tip(kind === BOMB ? '💣 Make a Peach to earn one' : '🌈 Make a Coconut to earn one');
      return;
    } else {
      if (stash === null) stash = held;
      held = kind;
      tip(kind === BOMB ? '💣 Clears small fruit in the circle' : '🌈 Upgrades any fruit it touches');
    }
    updateTools();
  }

  function swapHold() {
    if (busy()) return;
    if (holdUsed) { tip('One swap per drop'); return; }
    if (stash !== null) { held = stash; stash = null; }
    if (hold === null) {
      hold = held; held = nextTier; nextTier = randTier();
      drawNext();
    } else {
      [hold, held] = [held, hold];
    }
    holdUsed = true;
    updateTools();
  }

  function snapshot() {
    return {
      score, best, newBest, goldens, supernovas, held, nextTier, stash, hold, holdUsed, shakes, nextShakeAt, gameMax, gameChain, bestChain, replay, challenge, challengeWon,
      stats: { ...stats }, dice, bag: [...bag], powers: { ...powers },
      balls: balls.map((b) => ({ ...b, chain: null, slump: 0, slumpOn: null, slumpGaveUp: null, support: null, wall: 0 })),
    };
  }

  // Takes back the last drop and everything it caused. Unlocks stay.
  function undo() {
    if (busy()) return;
    if (!undosLeft) { tip('Undo already used this game'); return; }
    if (!lastDrop) { tip('Drop a fruit first'); return; }
    takeBack();
  }

  // The unused undo also works once the game is lost. The grace gives time to look before the countdown can start again.
  function undoGameOver() {
    if (!over || !undosLeft || !lastDrop) return;
    over = false;
    $('overModal').classList.add('hidden');
    dropFocus();
    takeBack();
    dangerGraceUntil = now + UNDO_GRACE;
  }

  function takeBack() {
    ({ score, best, newBest, goldens, supernovas, held, nextTier, stash, hold, holdUsed, shakes, nextShakeAt, gameMax, gameChain, bestChain, challengeWon, stats, dice, bag, powers, balls } = lastDrop);
    if (challenge !== lastDrop.challenge) setChallenge(lastDrop.challenge);
    localStorage.setItem('mm.best', String(best));
    localStorage.setItem('mm.goldens', String(goldens));
    localStorage.setItem('mm.supernovas', String(supernovas));
    localStorage.setItem('mm.chain', String(bestChain));
    if (replay !== lastDrop.replay) storeReplay(lastDrop.replay);
    clearChains();
    lastDrop = null;
    undosLeft--;
    dangerTime = 0; setAlarm(false);
    particles = []; rings = []; popups = [];
    canDropAt = now + 0.2;
    tip('↩️ Last drop undone');
    updateHud();
    drawNext();
    updateTools();
    save();
  }

  function useShake() {
    if (busy()) return;
    if (!shakes) { tip(`🫨 Next shake at ${nextShakeAt} points`); return; }
    shakes--;
    updateTools();
    endChains(true);
    for (const b of balls) b.chain = null;
    for (const b of balls) {
      b.px += (Math.random() - 0.5) * 5;
      b.py += 2 + Math.random() * 2;
      b.sqv += 4;
    }
    shake = Math.max(shake, 12);
    dangerGraceUntil = now + 2.5;
    if (soundOn && audio) { tone(90, 0, 0.4, 'triangle', 0.35); tone(60, 0.05, 0.5, 'sine', 0.3); }
    buzz(80);
  }

  let shownScore = -1;
  function updateHud() {
    const el = $('score');
    if (score !== shownScore) {
      el.textContent = score;
      if (score > shownScore && shownScore >= 0) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
      shownScore = score;
    }
    $('best').textContent = best;
    updateSky();
  }

  // The sky gets later in the day as this game's biggest fruit grows.
  let skyShown = -1;
  function updateSky() {
    const layer = gameMax >= LAST ? 4 : gameMax >= 8 ? 3 : gameMax >= 5 ? 2 : 1;
    if (layer === skyShown) return;
    skyShown = layer;
    document.querySelectorAll('#sky i').forEach((el, i) => el.classList.toggle('on', i + 1 === layer));
  }

  // iOS only lets audio start or resume inside a touchend/click, and leaves the context
  // 'interrupted' (not just 'suspended') after the app goes to the background.
  function unlockAudio() {
    if (!soundOn) return;
    try {
      // 'ambient': respects the silent switch and mixes with music from other apps.
      if (navigator.audioSession && navigator.audioSession.type !== 'ambient') navigator.audioSession.type = 'ambient';
      if (!audio) {
        audio = new (window.AudioContext || window.webkitAudioContext)();
        speaker = audio.createDynamicsCompressor();
        speaker.threshold.value = -12;
        speaker.ratio.value = 8;
        speaker.connect(audio.destination);
      }
      if (audio.state !== 'running') audio.resume().then(syncMusic, () => {});
    } catch (_) { audio = null; }
  }
  for (const type of ['pointerup', 'touchend', 'click']) {
    document.addEventListener(type, unlockAudio, { capture: true, passive: true });
  }

  function tone(freq, start, dur, type, vol) {
    const t0 = audio.currentTime + start;
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(speaker);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }

  // Bigger fruit land lower, harder landings land louder.
  function thud(b, speed) {
    if (!soundOn || !audio || speed < THUD_MIN_SPEED || now - lastThudAt < THUD_GAP) return;
    lastThudAt = now;
    tone(clamp(4200 / b.r, 55, 260), 0, 0.1, 'sine', clamp(speed * 0.04, 0.05, 0.2));
  }

  function boom() {
    if (!soundOn || !audio) return;
    const len = audio.sampleRate * 0.5;
    const buf = audio.createBuffer(1, len, audio.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.5);
    const src = audio.createBufferSource(), g = audio.createGain(), lp = audio.createBiquadFilter();
    src.buffer = buf;
    lp.type = 'lowpass'; lp.frequency.value = 900;
    g.gain.value = 0.6;
    src.connect(lp).connect(g).connect(speaker);
    src.start();
    tone(55, 0, 0.5, 'sine', 0.4);
  }

  function fanfare(notes = [523, 659, 784, 1047]) {
    if (!soundOn || !audio) return;
    notes.forEach((f, i) => tone(f, i * 0.11, i === notes.length - 1 ? 0.6 : 0.18, 'triangle', 0.2));
  }

  // A harp run up into a long, bright chord. Nothing else in the game sounds like it.
  function goldenSound() {
    if (!soundOn || !audio) return;
    [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760, 2093].forEach((f, i) => tone(f, i * 0.05, 0.4, 'sine', 0.1));
    [262, 392, 523, 659, 784, 1175].forEach((f) => tone(f, 0.55, 2.2, 'triangle', 0.08));
    [2093, 2637, 3136, 2637, 3136].forEach((f, i) => tone(f, 0.7 + i * 0.16, 0.5, 'sine', 0.035));
  }

  // A new best score: a short tune with a bass under it.
  function victorySound() {
    if (!soundOn || !audio) return;
    const beat = 0.15;
    [[67, 0], [72, 1], [76, 2], [79, 3], [76, 5], [79, 6], [84, 7]].forEach(([m, at], i) => tone(MergeMusic.hz(m), 0.2 + at * beat, i === 6 ? 1.4 : 0.3, 'triangle', 0.17));
    [[48, 0], [53, 3], [55, 5], [48, 7]].forEach(([m, at]) => tone(MergeMusic.hz(m), 0.2 + at * beat, at === 7 ? 1.4 : 0.4, 'triangle', 0.16));
    [76, 79, 88].forEach((m) => tone(MergeMusic.hz(m), 0.2 + 7 * beat, 1.6, 'sine', 0.07));
  }

  // The blast, then three rising chords home to C.
  function supernovaSound() {
    if (!soundOn || !audio) return;
    boom();
    [65, 98, 131].forEach((f) => tone(f, 0, 2.6, 'triangle', 0.14));
    const chords = [[349, 440, 523], [392, 494, 587, 784], [523, 659, 784, 1047, 1319, 1568]];
    chords.forEach((c, i) => c.forEach((f) => tone(f, 0.3 + i * 0.35, i === 2 ? 2.4 : 0.45, 'triangle', 0.08)));
    [1568, 2093, 2637, 3136, 4186].forEach((f, i) => tone(f, 1.1 + i * 0.09, 0.8, 'sine', 0.04));
  }

  function sound(tier, big, n) {
    if (!soundOn || !audio) return;
    // Merges play the notes of the chord in the music. A chain climbs with every merge, whatever the chord does;
    // single merges walk through the chord, so a busy spell sounds like a tune.
    lastNote = n > 1 ? Math.min(TOP_NOTE, MergeMusic.chordNote(lastNote + 1)) : MergeMusic.chordNote(FIRST_NOTE + (singles++ % 3) * 3);
    const note = MergeMusic.hz(lastNote);
    tone(note, 0, 0.35, 'triangle', n > 1 ? 0.22 : 0.12);
    if (n > 1) tone(note * 2, 0.02, 0.25, 'sine', 0.06);
    if (big || tier >= 6) tone(big ? 70 : 140 - tier * 6, 0, 0.35, 'triangle', 0.35);
    const t0 = audio.currentTime;
    const o = audio.createOscillator(), g = audio.createGain();
    const f = big ? 220 : 900 * Math.pow(0.86, tier);
    o.type = 'sine';
    o.frequency.setValueAtTime(f, t0);
    o.frequency.exponentialRampToValueAtTime(f * 1.9, t0 + 0.09);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(n > 1 ? 0.1 : 0.17, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + (big ? 0.6 : 0.25));
    o.connect(g).connect(speaker);
    o.start(t0);
    o.stop(t0 + 0.7);
  }

  // ---------- game flow ----------

  function drop() {
    if (over || paused || now < canDropAt) return;
    if (undosLeft) lastDrop = snapshot();
    if (!isSpecial(held)) gameMax = Math.max(gameMax, held);
    stats.drops++;
    const r = KINDS[held].r;
    const b = makeBall(held, clamp(aimX, LEFT + r, RIGHT - r), dropY(held));
    b.chain = startChain(true);
    balls.push(b);
    if (stash !== null) {
      powers[held]--;
      held = stash; stash = null;
    } else {
      held = nextTier;
      nextTier = randTier();
    }
    holdUsed = false;
    updateTools();
    canDropAt = now + DROP_COOLDOWN;
    drawNext();
  }

  function checkDanger(dt) {
    const above = balls.some((b) => now - b.born > 1.2 && b.y - b.r < DANGER_Y);
    const before = dangerTime;
    dangerTime = above && now >= dangerGraceUntil ? dangerTime + dt : Math.max(0, dangerTime - dt * 2);
    if (dangerTime > DANGER_LIMIT) { gameOver(); return; }
    if (above && dangerTime > ALARM_FROM) setAlarm(true);
    if (!alarm) return;
    dangerPeak = Math.max(dangerPeak, dangerTime);
    // A tick every half second, while time is running out.
    if (dangerTime > before && Math.floor(dangerTime * 2) > Math.floor(before * 2)) dangerTick();
    safeTime = above ? 0 : safeTime + dt;
    if (safeTime < SAFE_FOR) return;
    if (dangerPeak >= CLOSE_CALL_FROM) closeCall();
    setAlarm(false);
  }

  function checkAchievements(inGame) {
    for (const a of ACHIEVEMENTS) {
      if (earned.includes(a.id) || !a.done()) continue;
      earned.push(a.id);
      localStorage.setItem('mm.achievements', JSON.stringify(earned));
      if (!inGame) continue;
      gameEarned.push(a.id);
      if (a.id !== 'nova') announce(`🏆 ${a.name}`, 2.5, { size: 22, color: '#ffe08a' });  // the supernova announces its own
    }
  }

  function setAlarm(on) {
    if (on === alarm) return;
    alarm = on;
    dangerPeak = safeTime = 0;
    $('tools').classList.toggle('alarm', on);
  }

  function dangerTick() {
    buzz(25);
    if (!soundOn || !audio) return;
    const urgency = dangerTime / DANGER_LIMIT;
    tone(70, 0, 0.14, 'sine', 0.35);
    tone(62, 0.16, 0.16, 'sine', 0.28);
    tone(440 + 440 * urgency, 0, 0.09, 'triangle', 0.08 + 0.08 * urgency);
  }

  function closeCall() {
    stats.calls++;
    stats.tightest = Math.min(stats.tightest, DANGER_LIMIT - dangerPeak);
    announce('CLOSE CALL!', 2, { size: 38, color: '#8df0b4' });
    announce(`${(DANGER_LIMIT - dangerPeak).toFixed(1)}s to spare`, 2, { size: 19, color: '#fff6ea' });
    for (const x of [90, W / 2, W - 90]) sparkle(x, DANGER_Y + 20, 16, ['#8df0b4', '#ffffff', '#ffe08a'], 'star');
    rings.push({ x: W / 2, y: DANGER_Y + 140, r: 40, to: 240, color: '#8df0b4', life: 0.6 });
    buzz([20, 40, 60]);
    if (!soundOn || !audio) return;
    // A breath out: two falling notes, then a bright lift.
    [[392, 0], [330, 0.1], [523, 0.24], [659, 0.32], [784, 0.4]].forEach(([f, t]) => tone(f, t, t > 0.3 ? 0.7 : 0.2, 'triangle', 0.16));
    tone(1568, 0.5, 0.6, 'sine', 0.05);
  }

  function gameOver() {
    over = true;
    overAt = performance.now();
    setAlarm(false);
    endChains(true);
    checkAchievements(true);
    // If the app closes on the results screen, the unused undo is still there next time: the game continues from it.
    if (undosLeft && lastDrop) store({ ...pack(lastDrop), undosLeft: 0, dangerTime: 0, grace: UNDO_GRACE });
    else localStorage.removeItem('mm.state');
    // Leave a clean picture of the final pile, for the share image and for looking at.
    popups = []; banner = null; glory = null;
    render();
    showResults();
    updateTools();
    shareFile = null;
    buildShareFile().then((f) => { shareFile = f; }).catch(() => {});
    buzz([60, 60, 120]);
    if (newBest) {
      for (const x of [60, W - 60]) sparkle(x, 170, 45, PARTY, 'paper');
      victorySound();
    }
  }

  function clock(seconds) {
    const s = Math.floor(seconds), two = (n) => String(n).padStart(2, '0');
    const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
    return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
  }

  function showResults() {
    const gap = startBest === null ? 0 : score - startBest;
    $('overTitle').textContent = newBest ? 'New personal best!' : challengeWon ? 'Challenge beaten!' : 'Game over';
    $('overModal').classList.toggle('won', newBest || challengeWon > 0);
    $('finalScore').textContent = fmt(score);
    $('finalBest').textContent = !newBest ? `Best ${fmt(best)}${best > score ? ` · ${fmt(best - score)} short` : ' · you matched it!'}`
      : startBest > 0 ? `+${fmt(gap)} above your previous best` : 'The score to beat from now on';
    $('finalChallenge').textContent = challengeWon ? `🎯 You beat the ${fmt(challengeWon)} challenge` : inChallenge() ? `🎯 ${fmt(challenge.score - score + 1)} more to win the challenge` : '';
    blit(sizeCanvas($('overFruit'), 34), gameMax, 17, 18, 13, 0);
    $('statFruit').textContent = TIERS[gameMax].name;
    $('statMerges').textContent = fmt(stats.merges);
    $('statChain').textContent = gameChain > 1 ? `${gameChain}×` : '–';
    $('statTime').textContent = clock(played);
    $('statDrops').textContent = fmt(stats.drops);
    $('statCalls').textContent = fmt(stats.calls);
    $('overAwards').replaceChildren(...ACHIEVEMENTS.filter((a) => gameEarned.includes(a.id)).map((a) => awardRow(a, true)));
    $('overAwardBox').classList.toggle('hidden', !gameEarned.length);
    $('overReplayBtn').classList.toggle('hidden', !replay);
    const canUndo = undosLeft > 0 && lastDrop !== null;
    $('overUndoBtn').classList.toggle('hidden', !canUndo);
    $('againBtn').classList.toggle('primary', !canUndo);
    $('challengeBtn').querySelector('span').textContent = 'Challenge';
    $('overModal').classList.remove('hidden');
    $('overModal').querySelector('.card').scrollTop = 0;
  }

  function awardRow(a, has) {
    const row = document.createElement('div'), text = document.createElement('div');
    const name = document.createElement('b'), how = document.createElement('small');
    const hidden = a.secret && !has && maxSeen < LAST;
    row.className = has ? 'award' : 'award locked';
    name.textContent = hidden ? 'Secret achievement' : a.name;
    how.textContent = hidden ? 'Find the last fruit to learn more' : a.how;
    text.append(name, how);
    const icon = document.createElement('i');
    icon.textContent = has ? '🏆' : '🔒';
    row.append(icon, text);
    return row;
  }

  function openAwards() {
    $('awardCount').textContent = `${earned.length} / ${ACHIEVEMENTS.length} earned`;
    $('awardList').replaceChildren(...ACHIEVEMENTS.map((a) => awardRow(a, earned.includes(a.id))));
    $('collectionModal').classList.add('hidden');
    $('awardsModal').classList.remove('hidden');
    panel = 'awardsModal';
  }

  // Sends a link that carries this score; opening it shows the friend what to beat.
  async function sendChallenge() {
    const url = `${location.origin}${location.pathname}?${challengeQuery({ score, seed })}`;
    const text = `I scored ${fmt(score)} in Merge Me. Can you beat me with the same fruit?`;
    try {
      if (navigator.share) { await navigator.share({ text, url }); return; }
      await navigator.clipboard.writeText(`${text} ${url}`);
      $('challengeBtn').querySelector('span').textContent = 'Link copied';
    } catch (_) { /* share sheet dismissed, or no clipboard access */ }
  }

  function setChallenge(next) {
    challenge = next;
    localStorage.setItem('mm.challenge', next ? challengeQuery(next) : '');
  }

  const challengeQuery = (c) => `beat=${c.score}&seed=${c.seed.toString(36)}`;
  const inChallenge = () => challenge !== null && challenge.seed === seed;

  function updateChallenge() {
    $('intro').classList.toggle('hidden', challenge !== null);
    $('challengeLine').classList.toggle('hidden', !challenge);
    $('challengeScore').textContent = challenge ? fmt(challenge.score) : '';
  }

  function newGame() {
    balls = []; particles = []; popups = []; rings = [];
    score = 0; newBest = false; startBest = best; stats = freshStats(); played = 0; gameEarned = []; challengeWon = 0; over = false; dangerTime = 0; setAlarm(false);
    clearChains(); gameChain = 0; shake = 0; reveal = null;
    shakes = 0; nextShakeAt = FIRST_SHAKE; dangerGraceUntil = 0; gameMax = 0;
    powers = { [BOMB]: 0, [RAINBOW]: 0 }; stash = null; hold = null; holdUsed = false; undosLeft = UNDOS; lastDrop = null;
    updateTools();
    bag = [];
    seed = dice = challenge ? challenge.seed : newSeed();
    held = randTier(); nextTier = randTier();
    canDropAt = now + 0.2;
    $('overModal').classList.add('hidden');
    updateHud();
    drawNext();
    save();
  }

  // The parts of a game that a save and an undo step have in common, made small for storage.
  function pack(s) {
    const round = (v, k) => Math.round(v * k) / k;
    return {
      score: s.score, newBest: s.newBest, held: s.held, nextTier: s.nextTier, stash: s.stash, hold: s.hold, holdUsed: s.holdUsed,
      shakes: s.shakes, nextShakeAt: s.nextShakeAt, gameMax: s.gameMax, gameChain: s.gameChain, challengeWon: s.challengeWon,
      stats: s.stats, dice: s.dice, bag: s.bag, bombs: s.powers[BOMB], rainbows: s.powers[RAINBOW],
      balls: s.balls.map((b) => [
        round(b.x, 100), round(b.y, 100), b.tier,
        round(b.x - b.px, 1e4), round(b.y - b.py, 1e4), round(b.angle % TAU, 100), round(Math.min(10, now - b.born), 100), round(b.r, 10),
      ]),
    };
  }

  const num = (v, d, lo, hi) => (Number.isFinite(v) ? clamp(v, lo, hi) : d);

  // Turns stored data back into a game, replacing anything damaged or missing with something playable.
  function unpack(s) {
    const spawnable = (t) => (isSpecial(t) && t <= BOMB) || (t >= 0 && t <= 4) ? t : 0;
    const fruit = (t) => (Number.isInteger(t) && t >= 0 && t <= BOMB ? spawnable(t) : null);
    const g = {
      score: s.score | 0, held: spawnable(s.held | 0), nextTier: spawnable(s.nextTier | 0),
      hold: fruit(s.hold), holdUsed: !!s.holdUsed,
      shakes: clamp(s.shakes | 0, 0, MAX_SHAKES), nextShakeAt: Math.max(FIRST_SHAKE, s.nextShakeAt | 0),
      gameMax: clamp(s.gameMax | 0, 0, LAST), gameChain: num(s.gameChain, 0, 0, 999), challengeWon: num(s.challengeWon, 0, 0, 1e7),
      powers: { [BOMB]: clamp(s.bombs | 0, 0, MAX_POWERS), [RAINBOW]: clamp(s.rainbows | 0, 0, MAX_POWERS) },
      dice: Number.isInteger(s.dice) ? s.dice | 0 : newSeed(),
      bag: Array.isArray(s.bag) ? s.bag.filter((t) => Number.isInteger(t) && t >= 0 && t < BAG_COUNTS.length) : [],
      stats: freshStats(),
    };
    g.newBest = s.newBest === undefined ? g.score > 0 && g.score >= best : !!s.newBest;
    g.stash = isSpecial(g.held) && g.powers[g.held] ? fruit(s.stash) : null;
    for (const k in g.stats) g.stats[k] = num(s.stats && s.stats[k], g.stats[k], 0, 1e6);
    g.balls = s.balls.map(([x, y, t, vx, vy, angle, age, r]) => {
      const b = makeBall(clamp(t | 0, 0, BOMB), num(x, W / 2, LEFT, RIGHT), num(y, H / 2, 0, FLOOR));
      b.px = b.x - num(vx, 0, -12, 12);
      b.py = b.y - num(vy, 0, -12, 12);
      b.angle = num(angle, b.angle, -TAU, TAU);
      b.born = now - num(age, 10, 0, 10);
      b.r = num(r, b.tr, 1, b.tr);
      return b;
    });
    return g;
  }

  function save() {
    if (over || viewing) return;
    store({ ...pack(snapshot()), undosLeft, dangerTime, grace: Math.max(0, dangerGraceUntil - now), undo: packUndo() });
  }

  function store(game) {
    localStorage.setItem('mm.state', JSON.stringify({ v: SAVE_VERSION, seed, startBest, played: Math.round(played), gameEarned, ...game }));
  }

  // The undo step also remembers the records it would bring back; the old replay only when the last drop replaced it.
  function packUndo() {
    if (!undosLeft || !lastDrop) return null;
    const { best: top, goldens: made, supernovas: novas, bestChain: chain, challenge: dare, replay: old } = lastDrop;
    return { ...pack(lastDrop), best: top, goldens: made, supernovas: novas, bestChain: chain, dare: dare && challengeQuery(dare), ...(old === replay ? {} : { replay: old }) };
  }

  function unpackUndo(u) {
    if (!u || !Array.isArray(u.balls)) return null;
    return {
      ...unpack(u),
      best: num(u.best, best, 0, best), goldens: num(u.goldens, goldens, 0, goldens), supernovas: num(u.supernovas, supernovas, 0, supernovas),
      bestChain: num(u.bestChain, bestChain, 0, bestChain), challenge: readChallenge(u.dare),
      replay: u.replay === undefined ? replay : goodReplay(u.replay),
    };
  }

  function restore() {
    try {
      const s = JSON.parse(localStorage.getItem('mm.state'));
      if (!s || !Array.isArray(s.balls)) return false;
      const game = unpack(s);
      const undoStep = unpackUndo(s.undo);
      ({ score, newBest, held, nextTier, stash, hold, holdUsed, shakes, nextShakeAt, gameMax, gameChain, challengeWon, stats, dice, bag, powers, balls } = game);
      undosLeft = s.undosLeft === undefined ? UNDOS : clamp(s.undosLeft | 0, 0, UNDOS);
      lastDrop = undosLeft ? undoStep : null;
      if (Number.isInteger(s.seed)) seed = s.seed;
      startBest = Number.isFinite(s.startBest) ? s.startBest : newBest ? null : best;
      played = num(s.played, 0, 0, 1e7);
      gameEarned = Array.isArray(s.gameEarned) ? ACHIEVEMENTS.map((a) => a.id).filter((id) => s.gameEarned.includes(id)) : [];
      dangerTime = num(s.dangerTime, 0, 0, DANGER_LIMIT);
      dangerGraceUntil = now + num(s.grace, 0, 0, 3);
      return true;
    } catch (_) {
      return false;
    }
  }

  // ---------- render ----------

  function render() {
    ctx.setTransform(ppu, 0, 0, ppu, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (shake > 0.3 && !calm) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);

    ctx.drawImage(jarBack, 0, 0, W, H);
    if (glory) drawGlory();

    const warn = clamp(dangerTime / DANGER_LIMIT, 0, 1);
    ctx.save();
    ctx.setLineDash([8, 8]);
    ctx.lineWidth = 2;
    if (warn > 0) {
      const pulse = 0.4 + 0.6 * blink(10) * warn;
      ctx.strokeStyle = `rgba(255, 70, 70, ${pulse})`;
      ctx.shadowColor = 'rgba(255, 60, 60, 0.9)';
      ctx.shadowBlur = 12 * warn;
    } else {
      ctx.strokeStyle = `rgba(255, 190, 190, ${0.5 * lineAlpha})`;
    }
    ctx.beginPath(); ctx.moveTo(LEFT, DANGER_Y); ctx.lineTo(RIGHT, DANGER_Y); ctx.stroke();
    ctx.restore();

    const ready = !over && !viewing && now >= canDropAt;

    for (const b of balls) {
      const s = sprites[b.tier];
      if (!s) continue;
      const d = (s.size * b.r) / (KINDS[b.tier].r * ppu);
      ctx.drawImage(s.shadow, b.x - d / 2 + b.r * 0.06, b.y - d / 2 + b.r * 0.16, d, d);
    }
    for (const b of balls) if (b.tier === LAST) drawAura(b.x, b.y, b.r);
    const landing = ready ? findLanding() : null;
    if (landing) drawAim(landing);
    // Leaves and stems stop at the glass instead of poking through it.
    ctx.save();
    ctx.beginPath(); ctx.rect(JAR.x + 1, 0, JAR.w - 2, JAR.y + JAR.h - 1); ctx.clip();
    for (const b of balls) drawBall(b, warn);
    ctx.restore();
    if (landing && landing.match) drawMatchGlow(landing.match);
    if (landing && held === BOMB) drawBlast(landing);
    ctx.drawImage(jarFront, 0, 0, W, H);
    if (!over && !viewing) {
      // The waiting fruit grows in, faded, until it can be dropped.
      const r = KINDS[held].r;
      const k = ready ? 1 : clamp(1 - (canDropAt - now) / DROP_COOLDOWN, 0, 1);
      ctx.globalAlpha = ready ? 1 : 0.15 + 0.35 * k;
      blit(ctx, held, clamp(aimX, LEFT + r, RIGHT - r), dropY(held), r * (0.5 + 0.5 * k), 0);
      ctx.globalAlpha = 1;
    }

    for (const g of rings) {
      const k = 1 - g.life / g.max;
      ctx.globalAlpha = (1 - k) * 0.7;
      ctx.strokeStyle = g.color;
      ctx.lineWidth = (g.width || 6) * (1 - k) + 1;
      ctx.beginPath(); ctx.arc(g.x, g.y, g.r + (g.to - g.r) * k, 0, TAU); ctx.stroke();
    }
    for (const p of particles) {
      ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
      ctx.fillStyle = p.color;
      if (p.shape) { drawConfetti(p); continue; }
      const sp = Math.hypot(p.vx, p.vy);
      const stretch = 1 + Math.min(1.5, sp / 300);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.atan2(p.vy, p.vx));
      ctx.beginPath(); ctx.ellipse(0, 0, p.r * stretch, p.r / Math.sqrt(stretch), 0, 0, TAU); ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    ctx.textAlign = 'center';
    ctx.font = 'bold 22px ui-rounded, system-ui, sans-serif';
    for (const p of popups) {
      ctx.globalAlpha = clamp(p.life / 0.9, 0, 1);
      ctx.font = `bold ${p.size || (p.big ? 28 : 22)}px ui-rounded, system-ui, sans-serif`;
      ctx.fillStyle = p.color || (p.big ? '#ffb27a' : '#fff6ea');
      ctx.strokeStyle = '#2b1d3a';
      ctx.lineWidth = 4;
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;
    drawChain();
    if (alarm && !viewing && dangerTime > 0) drawCountdown(warn);

    if (flash > 0.02 && !calm) {
      ctx.setTransform(ppu, 0, 0, ppu, 0, 0);
      ctx.fillStyle = `rgba(255, 240, 200, ${flash * 0.55})`;
      ctx.fillRect(0, 0, W, H);
    }
    if (reveal) drawReveal();
  }

  // A soft golden glow that breathes, with a few glints wandering round the rim.
  function drawAura(x, y, r) {
    const t = calm ? 0 : performance.now() / 1000;
    const reach = r * (1.3 + 0.05 * Math.sin(t * 1.8));
    const glow = ctx.createRadialGradient(x, y, r * 0.85, x, y, reach);
    glow.addColorStop(0, 'rgba(255, 214, 80, 0.6)');
    glow.addColorStop(0.4, 'rgba(255, 200, 60, 0.25)');
    glow.addColorStop(1, 'rgba(255, 190, 40, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y, reach, 0, TAU); ctx.fill();
    if (calm) return;
    for (let i = 0; i < 5; i++) {
      const a = t * 0.35 + (i * TAU) / 5, twinkle = Math.sin(t * 2.2 + i * 2.4);
      if (twinkle <= 0) continue;
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = '#fff8c9';
      drawConfetti({ x: x + Math.cos(a) * r * 1.13, y: y + Math.sin(a) * r * 1.13, r: 6 * twinkle, spin: 0, life: 0 });
      ctx.globalAlpha = 1;
    }
  }

  // The crown drops onto a new Golden You, then keeps gently bobbing. Drawn in the fruit's own space, so it stays on the head.
  function drawCrown(crown, d, r, age) {
    const t = performance.now() / 1000, p = clamp(age / 0.7, 0, 1);
    const drop = calm ? 0 : 1.1 * (1 - p) * (1 - p);
    ctx.save();
    ctx.translate(0, -r * (0.88 + drop + (calm ? 0 : 0.025 + 0.025 * Math.sin(t * 2.6))));
    if (!calm) ctx.rotate(Math.sin(t * 1.7) * 0.06);
    ctx.drawImage(crown, -d / 2, -d / 2 + r * 0.88, d, d);
    ctx.restore();
  }

  // Merging two Golden Yous earns this star in the collection.
  function drawNova(g, x, y, R) {
    const glow = g.createRadialGradient(x, y, R * 0.2, x, y, R);
    glow.addColorStop(0, 'rgba(255, 214, 80, 0.9)'); glow.addColorStop(1, 'rgba(255, 190, 40, 0)');
    g.fillStyle = glow;
    g.beginPath(); g.arc(x, y, R, 0, TAU); g.fill();
    for (const [size, inner, color, turn] of [[1, 0.42, '#f5b518', 0], [0.76, 0.5, '#ffd23f', Math.PI / 12], [0.5, 0.6, '#fffbe0', 0]]) {
      g.fillStyle = color;
      g.beginPath();
      for (let i = 0; i < 24; i++) {
        const a = turn + (i * TAU) / 24, r = R * size * (i % 2 ? inner : 1);
        g.lineTo(x + Math.sin(a) * r, y - Math.cos(a) * r);
      }
      g.fill();
    }
  }

  function drawConfetti(p) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.spin + p.life * 5);
    if (p.shape === 'paper') {
      ctx.scale(1, Math.cos(p.spin + p.life * 12));
      ctx.fillRect(-p.r * 0.7, -p.r * 0.45, p.r * 1.4, p.r * 0.9);
    } else {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4, r = i % 2 ? p.r * 0.3 : p.r;
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.fill();
    }
    ctx.restore();
  }

  // The rarest chains dim the jar and send light out from behind the merge.
  function drawGlory() {
    const k = clamp(Math.min(glory.age * 5, (GLORY_SECONDS - glory.age) * 1.5), 0, 1);
    ctx.save();
    roundRect(ctx, JAR.x, JAR.y, JAR.w, JAR.h, JAR_CORNER);
    ctx.clip();
    ctx.fillStyle = `rgba(12, 4, 28, ${0.6 * k})`;
    ctx.fillRect(0, 0, W, H);
    ctx.translate(glory.x, glory.y);
    ctx.rotate(glory.age * 0.5);
    ctx.globalAlpha = 0.3 * k;
    for (let i = 0; i < 14; i++) {
      ctx.rotate(TAU / 14);
      ctx.fillStyle = glory.colors[i % glory.colors.length];
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-45, -700); ctx.lineTo(45, -700); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  function drawText(text, y, size, color, alpha = 1, scale = 1) {
    ctx.save();
    ctx.translate(W / 2, y);
    ctx.scale(scale, scale);
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.font = `900 ${size}px ui-rounded, system-ui, sans-serif`;
    ctx.strokeStyle = '#2b1d3a';
    ctx.lineWidth = 3 + size / 9;
    ctx.fillStyle = color;
    ctx.strokeText(text, 0, 0);
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }

  function levelColor(n) {
    if (n < 6) return chainLevel(n).color;
    const grad = ctx.createLinearGradient(-150, 0, 150, 0);
    PARTY.forEach((c, i) => grad.addColorStop(i / (PARTY.length - 1), c));
    return grad;
  }

  // While a chain runs: its count and name. Once it ends: what it was worth.
  function drawChain() {
    const run = chains.reduce((a, c) => (c.n > (a ? a.n : 1) ? c : a), null);
    if (banner && now - banner.at > banner.life) banner = null;
    if (run && !(banner && banner.n > run.n && now - banner.at < 1.2)) {
      const since = now - run.last;
      const pop = calm ? 1 : 1 + 0.45 * Math.max(0, 1 - since / 0.22);
      const { title, size } = chainLevel(run.n);
      drawText(`${run.n}`, 172, 34 + size * 0.5, levelColor(run.n), 1, pop);
      drawText(title, 178 + size, size * 0.8, levelColor(run.n), 1, 1 + (pop - 1) * 0.3);
    } else if (banner) {
      const { n, points, record, dropped } = banner, age = now - banner.at;
      const { title, size } = chainLevel(n);
      const alpha = clamp((banner.life - age) * 3, 0, 1);
      const pop = calm ? 1 : 1 + 0.25 * Math.max(0, 1 - age / 0.2);
      if (n >= 3 && dropped) drawText(`One drop. ${COUNT_WORDS[n] || n} merges.`, 148, 16, '#fff6ea', alpha);
      drawText(title, 152 + size, size, levelColor(n), alpha, pop);
      drawText(`+${points}`, 184 + size, 26, '#fff6ea', alpha, pop);
      if (record) drawText('NEW CHAIN RECORD', 208 + size, 17, '#ffd36e', alpha * (0.6 + 0.4 * blink(4)));
    }
  }

  // The edges of the jar redden and a clock runs down to the end of the game.
  function drawCountdown(warn) {
    const x = W / 2, y = 356, left = Math.max(0, DANGER_LIMIT - dangerTime);
    ctx.save();
    roundRect(ctx, JAR.x, JAR.y, JAR.w, JAR.h, JAR_CORNER);
    ctx.clip();
    const edge = ctx.createRadialGradient(x, H / 2, 170, x, H / 2, 390);
    edge.addColorStop(0, 'rgba(255, 30, 40, 0)');
    edge.addColorStop(1, `rgba(255, 30, 40, ${(0.25 + 0.5 * warn) * (0.6 + 0.4 * blink(6))})`);
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = 0.88;
    roundRect(ctx, x - 130, y, 260, 142, 20);
    ctx.fillStyle = '#2a0f22';
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = `rgba(255, 90, 90, ${0.5 + 0.5 * blink(6)})`;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    const red = `hsl(${Math.round(45 * (1 - warn))}, 100%, 66%)`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    roundRect(ctx, x - 105, y + 98, 210, 8, 4); ctx.fill();
    ctx.fillStyle = red;
    roundRect(ctx, x - 105, y + 98, Math.max(8, 210 * warn), 8, 4); ctx.fill();
    ctx.restore();
    // The number jumps at every tick.
    const beat = calm ? 0 : Math.max(0, 1 - (dangerTime % 0.5) / 0.18);
    drawText('JAR ALMOST FULL!', y + 30, 20, '#ffd9d0');
    drawText(`${left.toFixed(1)}s`, y + 82, 46, red, 1, 1 + 0.15 * beat);
    const help = [shakes > 0 && 'Shake', undosLeft && lastDrop && 'Undo'].filter(Boolean);
    drawText(help.length ? `Tap ${help.join(' or ')}!` : 'Merge something, quick!', y + 128, 15, '#fff6ea');
  }

  function drawBall(b, warn) {
    const s = sprites[b.tier];
    if (!s) return;
    const d = (s.size * b.r) / (KINDS[b.tier].r * ppu);
    const q = clamp(b.sq, -0.3, 0.3);
    const ang = upright ? 0 : b.angle;
    const overLine = warn > 0 && now - b.born > 1.2 && b.y - b.r < DANGER_Y;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.scale(1 + q, 1 - q);
    if (ang) ctx.rotate(ang);
    ctx.drawImage(s.c, -d / 2, -d / 2, d, d);
    if (s.light) {
      if (ang) ctx.rotate(-ang);
      ctx.drawImage(s.light, -b.r, -b.r, b.r * 2, b.r * 2);
      if (ang) ctx.rotate(ang);
      if (b.tier === LAST) drawCrown(s.props, d, b.r, now - b.born);
      else ctx.drawImage(s.props, -d / 2, -d / 2, d, d);
    }
    if (overLine) {
      ctx.globalAlpha = 0.45 + 0.55 * blink(8) * warn;
      ctx.strokeStyle = '#ff4646';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, b.r + 2, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (b.glow > 0 && !calm) {
      ctx.globalAlpha = b.glow * 0.75;
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  const canMerge = (tier, b) => (tier === RAINBOW ? !isSpecial(b.tier) : tier === b.tier && !isSpecial(tier));

  // Where the waiting fruit would first touch something if dropped straight down, and the fruit it would merge with there.
  function findLanding() {
    const r = KINDS[held].r;
    const x = clamp(aimX, LEFT + r, RIGHT - r);
    let y = FLOOR - r, match = null;
    for (const b of balls) {
      if (b.y - b.py > FALLING_SPEED) continue;
      const fits = canMerge(held, b);
      const dx = Math.abs(b.x - x), rs = r + b.r + (fits && held !== RAINBOW ? MERGE_GAP : 0);
      if (dx >= rs) continue;
      const top = b.y - Math.sqrt(rs * rs - dx * dx);
      if (top < y) { y = top; match = fits ? b : null; }
    }
    return { x, y, match };
  }

  // A dashed line down to a dashed circle where the waiting fruit would land.
  function drawAim({ x, y }) {
    const r = KINDS[held].r, from = dropY(held) + r + 6;
    if (y <= dropY(held) + r) return;
    ctx.save();
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 8]);
    ctx.strokeStyle = 'rgba(255, 236, 226, 0.5)';
    if (y - r > from) { ctx.beginPath(); ctx.moveTo(x, from); ctx.lineTo(x, y - r); ctx.stroke(); }
    ctx.beginPath(); ctx.arc(x, y, r - 1, 0, TAU);
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = KINDS[held].color;
    ctx.fill();
    ctx.globalAlpha = 0.85;
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = KINDS[held].light;
    ctx.stroke();
    ctx.restore();
  }

  // The bomb's reach where it would land, with the fruit it would clear ringed.
  function drawBlast({ x, y }) {
    ctx.save();
    ctx.fillStyle = 'rgba(255, 90, 60, 0.16)';
    ctx.strokeStyle = 'rgba(255, 200, 120, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, BOMB_RADIUS, 0, TAU); ctx.fill();
    ctx.setLineDash([7, 6]); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = '#ff5a3c';
    ctx.lineWidth = 4;
    for (const b of balls) {
      if (!bombClears(b) || Math.hypot(b.x - x, b.y - y) - b.r > BOMB_RADIUS) continue;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 1, 0, TAU); ctx.stroke();
    }
    ctx.restore();
  }

  function drawMatchGlow(b) {
    ctx.save();
    ctx.globalAlpha = 0.5 + 0.5 * blink(3);
    ctx.strokeStyle = '#fff3a6';
    ctx.lineWidth = 4;
    ctx.shadowColor = '#ffd23f';
    ctx.shadowBlur = 16 * ppu;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 2, 0, TAU); ctx.stroke();
    ctx.restore();
  }

  function drawReveal() {
    const el = performance.now() / 1000 - reveal.start;
    const t = TIERS[reveal.tier];
    const cx = W / 2, cy = H * 0.47;
    ctx.save();
    ctx.setTransform(ppu, 0, 0, ppu, 0, 0);
    ctx.fillStyle = `rgba(20, 10, 30, ${Math.min(0.75, el * 3)})`;
    ctx.fillRect(0, 0, W, H);

    ctx.translate(cx, cy);
    if (!calm) ctx.rotate(el * 0.6);
    ctx.fillStyle = t.light;
    ctx.globalAlpha = 0.18;
    for (let i = 0; i < 12; i++) {
      ctx.rotate(TAU / 12);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-24, -260); ctx.lineTo(24, -260); ctx.closePath(); ctx.fill();
    }
    ctx.restore();

    const p = calm ? 1 : Math.min(1, el / 0.55);
    if (reveal.tier === LAST) drawAura(cx, cy, 120);
    const pop = 1 + Math.sin(p * Math.PI) * 0.25 * (1 - p) - (1 - p) * (1 - p);
    blit(ctx, reveal.tier, cx, cy, 120 * Math.max(0.01, pop), calm ? 0 : Math.sin(el * 3) * 0.06);

    ctx.textAlign = 'center';
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#2b1d3a';
    ctx.font = 'bold 34px ui-rounded, system-ui, sans-serif';
    ctx.fillStyle = '#ffb27a';
    const heading = reveal.tier === LAST ? 'THE FINAL EVOLUTION!' : 'NEW FRUIT!';
    ctx.strokeText(heading, cx, cy - 175);
    ctx.fillText(heading, cx, cy - 175);
    ctx.font = 'bold 28px ui-rounded, system-ui, sans-serif';
    ctx.fillStyle = '#fff6ea';
    ctx.strokeText(t.name, cx, cy + 170);
    ctx.fillText(t.name, cx, cy + 170);
    const unlocked = THEMES.find((th) => th.tier === reveal.tier && isUnlocked(th));
    if (unlocked) {
      ctx.font = 'bold 19px ui-rounded, system-ui, sans-serif';
      ctx.fillStyle = '#ffd36e';
      ctx.strokeText(`🎨 New theme: ${unlocked.name}`, cx, cy + 203);
      ctx.fillText(`🎨 New theme: ${unlocked.name}`, cx, cy + 203);
      ctx.fillStyle = '#fff6ea';
    }
    if (el > 0.8) {
      ctx.globalAlpha = calm ? 1 : 0.5 + 0.5 * Math.sin(el * 5);
      ctx.font = '16px ui-rounded, system-ui, sans-serif';
      ctx.fillText('tap to continue', cx, cy + (unlocked ? 235 : 205));
      ctx.globalAlpha = 1;
    }
    if (el > REVEAL_SECONDS) dismissReveal();
  }

  function dismissReveal() {
    reveal = null;
    canDropAt = Math.max(canDropAt, now + 0.25);
  }


  // The jar is drawn once per size and theme: one picture behind the fruit, one in front.
  const jarBack = document.createElement('canvas'), jarFront = document.createElement('canvas');

  function buildJar() {
    for (const [c, paint] of [[jarBack, paintJarBack], [jarFront, paintJarFront]]) {
      c.width = canvas.width; c.height = canvas.height;
      const g = c.getContext('2d');
      g.setTransform(ppu, 0, 0, ppu, 0, 0);
      paint(g);
    }
  }

  const fade = (g, x0, y0, x1, y1, stops) => {
    const grad = g.createLinearGradient(x0, y0, x1, y1);
    for (const [at, color] of stops) grad.addColorStop(at, color);
    return grad;
  };

  function paintJarBack(g) {
    const { x, y, w, h } = JAR;
    roundRect(g, x, y, w, h, JAR_CORNER);
    g.fillStyle = theme.glass || fade(g, 0, y, 0, y + h, [[0, 'rgba(24, 12, 38, 0.38)'], [1, 'rgba(18, 8, 30, 0.62)']]);
    g.fill();
    // The curved sides catch light; the middle stays clear.
    g.fillStyle = fade(g, x, 0, x + w, 0, [
      [0, 'rgba(255, 255, 255, 0.2)'], [0.07, 'rgba(255, 255, 255, 0.1)'], [0.22, 'rgba(255, 255, 255, 0)'],
      [0.8, 'rgba(255, 255, 255, 0)'], [0.94, 'rgba(255, 255, 255, 0.07)'], [1, 'rgba(255, 255, 255, 0.15)'],
    ]);
    g.fill();
    g.save();
    g.clip();
    g.fillStyle = fade(g, 0, y + 6, 0, y + 46, [[0, 'rgba(8, 2, 16, 0.4)'], [1, 'rgba(8, 2, 16, 0)']]);
    g.fillRect(x, y, w, 46);
    g.fillStyle = fade(g, 0, y + h - 60, 0, y + h, [[0, 'rgba(8, 2, 16, 0)'], [1, 'rgba(8, 2, 16, 0.45)']]);
    g.fillRect(x, y + h - 60, w, 60);
    g.restore();
    // Far side of the glass, seen through the jar.
    roundRect(g, x + 7, y + 9, w - 14, h - 15, JAR_CORNER - 6);
    g.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    g.lineWidth = 1.5;
    g.stroke();
  }

  function paintJarFront(g) {
    const { x, y, w, h } = JAR;
    g.lineCap = 'round';
    const shine = (color, width, path) => {
      g.strokeStyle = color; g.lineWidth = width;
      g.beginPath(); path(); g.stroke();
    };
    // Long reflection down the left, with a short break, and a thin one on the right.
    const left = fade(g, 0, y + 60, 0, y + 430, [[0, 'rgba(255, 255, 255, 0.3)'], [1, 'rgba(255, 255, 255, 0.05)']]);
    shine(left, 7, () => { g.moveTo(x + 17, y + 76); g.lineTo(x + 17, y + 330); g.moveTo(x + 17, y + 350); g.lineTo(x + 17, y + 382); });
    shine('rgba(255, 255, 255, 0.13)', 3, () => { g.moveTo(x + w - 13, y + 90); g.lineTo(x + w - 13, y + 250); });
    // Light bending round the shoulders and the base.
    shine('rgba(255, 255, 255, 0.34)', 3, () => { g.arc(x + 32, y + 40, 20, Math.PI * 1.05, Math.PI * 1.42); });
    shine('rgba(255, 255, 255, 0.2)', 2.5, () => { g.arc(x + w - 32, y + 40, 20, Math.PI * 1.6, Math.PI * 1.92); });
    shine('rgba(255, 255, 255, 0.28)', 2.5, () => { g.arc(x + w - 28, y + h - 28, 21, Math.PI * 0.1, Math.PI * 0.42); });
    shine('rgba(255, 255, 255, 0.16)', 2.5, () => { g.arc(x + 28, y + h - 28, 21, Math.PI * 0.58, Math.PI * 0.9); });

    roundRect(g, x + 1, y + 1, w - 2, h - 2, JAR_CORNER);
    g.strokeStyle = theme.edge || fade(g, 0, y, 0, y + h, [[0, 'rgba(236, 220, 248, 0.85)'], [1, 'rgba(206, 182, 226, 0.6)']]);
    g.lineWidth = 2;
    g.stroke();

    // The lip.
    roundRect(g, 1, y - 8, W - 2, 16, 8);
    g.fillStyle = 'rgba(40, 24, 60, 0.55)';
    g.fill();
    g.fillStyle = fade(g, 0, y - 8, 0, y + 8, [[0, 'rgba(255, 255, 255, 0.5)'], [0.45, 'rgba(255, 255, 255, 0.2)'], [1, 'rgba(255, 255, 255, 0.32)']]);
    g.fill();
    g.strokeStyle = theme.edge || 'rgba(236, 220, 248, 0.7)';
    g.lineWidth = 1.2;
    g.stroke();
    shine('rgba(255, 255, 255, 0.65)', 1.8, () => { g.moveTo(14, y - 3.5); g.lineTo(120, y - 3.5); g.moveTo(134, y - 3.5); g.lineTo(150, y - 3.5); });
  }

  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  // ---------- replays ----------

  // Notes where every fruit is a few times a second, keeping only what a running chain could still need.
  function record() {
    if (frames.length && now - frames[frames.length - 1].at < REPLAY_STEP) return;
    frames.push({ at: now, data: balls.flatMap((b) => [b.id, b.tier, Math.round(b.x * 10), Math.round(b.y * 10), Math.round(b.r * 10), Math.round(b.angle * 50)]) });
    const from = Math.max(now - REPLAY_MAX, Math.min(now - 1.5, ...chains.map((c) => c.start - REPLAY_LEAD)));
    while (frames[0].at < from) frames.shift();
    while (mergeLog.length && mergeLog[0].at < from) mergeLog.shift();
  }

  function keepReplay(c) {
    const from = Math.max(c.start - REPLAY_LEAD, now - REPLAY_MAX);
    const ms = (at) => Math.round((at - from) * 1000);
    storeReplay({
      n: c.n, points: c.points, dropped: c.dropped,
      frames: frames.filter((f) => f.at >= from).map((f) => [ms(f.at), ...f.data]),
      // n is 0 for merges that belonged to something else going on at the same time.
      merges: mergeLog.filter((m) => m.at >= from).map((m) => [ms(m.at), m.chain === c ? m.n : 0, m.tier, Math.round(m.x), Math.round(m.y), m.points]),
    });
  }

  function storeReplay(r) {
    replay = r;
    try {
      if (r) localStorage.setItem('mm.replay', JSON.stringify(r));
      else localStorage.removeItem('mm.replay');
    } catch (_) { /* storage is full: it can still be watched until the game closes */ }
  }

  function loadReplay() {
    try { replay = goodReplay(JSON.parse(localStorage.getItem('mm.replay'))); } catch (_) { /* damaged */ }
  }

  // The replay itself, or null when any part of it can't be played.
  function goodReplay(r) {
    try {
      const numbers = (a) => Array.isArray(a) && a.every(Number.isFinite);
      const good = r && r.n >= 2 && Number.isFinite(r.points) && r.frames.length > 1
        && r.frames.every((f) => numbers(f) && f.length % 6 === 1 && f.every((v, i) => i % 6 !== 2 || KINDS[v]))
        && r.merges.every((m) => numbers(m) && m.length === 6 && KINDS[m[2]]);
      return good ? r : null;
    } catch (_) { return null; }
  }

  // Plays over the paused or finished game, which is put aside and brought back untouched.
  function watchReplay() {
    if (!replay || viewing) return;
    const modal = $('overModal').classList.contains('hidden') ? 'startModal' : 'overModal';
    viewing = { t: 0, frame: 0, merge: 0, ended: 0, modal, game: { balls, particles, popups, rings, chains, banner, dangerTime, now } };
    balls = []; particles = []; popups = []; rings = []; chains = []; banner = null; dangerTime = 0;
    glory = null; slow = 0; shake = 0; flash = 0;
    openViewer(`Longest chain · ${replay.n} merges`, 'Tap to close', modal);
  }

  function endReplay() {
    ({ balls, particles, popups, rings, chains, banner, dangerTime, now } = viewing.game);
    glory = null; slow = 0; shake = 0; flash = 0;
    closeViewer(viewing.modal);
    viewing = null;
  }

  function openViewer(title, hint, modal) {
    $('replayTitle').textContent = title;
    $('replayHint').textContent = hint;
    $(modal).classList.add('hidden');
    $('replayBar').style.height = `${stage.getBoundingClientRect().top}px`;
    $('replayView').classList.remove('hidden');
    dropFocus();
  }

  function closeViewer(modal) {
    $('replayView').classList.add('hidden');
    $(modal).classList.remove('hidden');
  }

  function inspectPile() {
    inspecting = true;
    openViewer('Your final pile', 'Tap to go back', 'overModal');
  }

  function leaveViewer() {
    if (viewing) endReplay();
    else if (inspecting) { inspecting = false; closeViewer('overModal'); }
  }

  function stepReplay(dt) {
    const v = viewing, { frames: shots, merges, n, points, dropped } = replay;
    v.t += dt * 1000;
    while (v.frame < shots.length - 2 && shots[v.frame + 1][0] <= v.t) v.frame++;
    const a = shots[v.frame], b = shots[v.frame + 1];
    const k = clamp((v.t - a[0]) / (b[0] - a[0] || 1), 0, 1);
    const later = new Map(), known = new Map(balls.map((o) => [o.id, o]));
    for (let i = 1; i < b.length; i += 6) later.set(b[i], i);
    balls = [];
    for (let i = 1; i < a.length; i += 6) {
      const j = later.get(a[i]), mix = (d) => (j ? a[i + d] + (b[j + d] - a[i + d]) * k : a[i + d]);
      const o = known.get(a[i]) || { ...makeBall(a[i + 1], 0, 0), id: a[i], glow: v.frame ? 1 : 0 };
      o.x = mix(2) / 10; o.y = mix(3) / 10; o.r = mix(4) / 10; o.angle = mix(5) / 50;
      balls.push(o);
    }
    while (v.merge < merges.length && merges[v.merge][0] <= v.t) {
      const [, count, tier, x, y, gained] = merges[v.merge++];
      if (tier === BOMB) { showBlast(x, y, gained); continue; }
      showMerge(tier, x, y, gained, count || 1);
      if (count) chains = [{ n: count, last: now }];
    }
    if (v.t < shots[shots.length - 1][0]) return;
    if (!v.ended) { chains = []; showBanner({ n, points, dropped }, false); }
    v.ended += dt;
    if (v.ended > 2.4) endReplay();
  }

  // ---------- game loop ----------

  let lastT = performance.now(), acc = 0, lineAlpha = LINE_ALPHA;

  function afterSteps(dt) {
    record();
    endChains();
    moveNova(dt);
    played += dt;
    checkDanger(dt);
    checkAchievements(true);
  }

  function updateEffects(dt) {
    for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 600 * dt; p.life -= dt; }
    for (const p of popups) { if (!p.still) p.y -= 40 * dt; p.life -= dt; }
    for (const g of rings) { if (g.max === undefined) g.max = g.life; g.life -= dt; }
    rings = rings.filter((g) => g.life > 0);
    for (const b of balls) if (b.glow) b.glow = Math.max(0, b.glow - dt * 4);
    particles = particles.filter((p) => p.life > 0);
    popups = popups.filter((p) => p.life > 0);
    if (glory && (glory.age += dt) > GLORY_SECONDS) glory = null;
  }

  function frame(t) {
    const real = Math.min((t - lastT) / 1000, 0.1);
    lastT = t;
    shake *= Math.pow(0.001, real);
    flash *= Math.pow(0.002, real);
    if (viewing || (!paused && !reveal)) {
      const dt = slow > 0 ? real * SLOW_PACE : real;
      slow = Math.max(0, slow - real);
      now += dt;
      if (viewing) {
        stepReplay(dt);
      } else if (!over) {
        if (aimKeys.size) moveAim(real);
        acc += dt;
        while (acc >= SUB) { step(SUB); acc -= SUB; }
        afterSteps(dt);
      }
      const near = dangerTime > 0 || balls.some((b) => now - b.born > 1.2 && b.y - b.r < DANGER_Y + 90);
      lineAlpha = clamp(lineAlpha + (near ? dt * 3 : -dt * 1.5), LINE_ALPHA, 1);
      updateEffects(dt);
    }
    steerMusic();
    render();
    requestAnimationFrame(frame);
  }

  // ---------- input ----------

  function setAim(e) {
    const rect = canvas.getBoundingClientRect();
    aimX = ((e.clientX - rect.left) / rect.width) * W;
  }

  stage.addEventListener('pointerdown', (e) => {
    unlockAudio();
    if (reveal) {
      if (performance.now() / 1000 - reveal.start > 0.4) dismissReveal();
      swallowTap = true;
      return;
    }
    aiming = true;
    setAim(e);
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', setAim);
  stage.addEventListener('pointerup', (e) => {
    if (swallowTap) { swallowTap = false; return; }
    if (!aiming) return;
    aiming = false;
    setAim(e);
    drop();
  });
  stage.addEventListener('pointercancel', () => { aiming = false; });

  // After a mouse or touch click the button gives up focus, so Space drops fruit instead of pressing it again.
  const onTool = (id, use) => $(id).addEventListener('click', (e) => { unlockAudio(); use(); if (e.detail) $(id).blur(); });
  onTool('holdBtn', swapHold);
  onTool('shakeBtn', useShake);
  onTool('bombBtn', () => arm(BOMB));
  onTool('rainbowBtn', () => arm(RAINBOW));
  onTool('undoBtn', undo);

  const KEY_AIM = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };
  const DROP_KEYS = ['Space', 'ArrowDown', 'KeyS', 'Enter'];

  function moveAim(dt) {
    let dir = 0;
    for (const code of aimKeys) dir += KEY_AIM[code];
    const r = KINDS[held].r;
    aimX = clamp(clamp(aimX, LEFT + r, RIGHT - r) + dir * AIM_SPEED * dt, LEFT + r, RIGHT - r);
  }

  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (viewing || inspecting) { if (!e.repeat && [...DROP_KEYS, 'Escape', 'KeyP'].includes(e.code)) { e.preventDefault(); leaveViewer(); } return; }
    const onButton = document.activeElement && document.activeElement.tagName === 'BUTTON';
    const pauseKey = e.code === 'Escape' || e.code === 'KeyP';
    if (panel) {
      if (panel === 'collectionModal' && e.code in KEY_AIM) showFruit(shownFruit + KEY_AIM[e.code]);
      if (!e.repeat && (pauseKey || (e.code === 'Enter' && !onButton))) closePanel();
      return;
    }
    if (over || paused) {
      const menuOpen = !$('startModal').classList.contains('hidden');
      const canContinue = menuOpen && !$('continueBtn').classList.contains('hidden');
      if (e.repeat || (over && !menuOpen && tooSoon())) return;
      if (pauseKey && canContinue) startPlaying(false);
      else if (e.code === 'Enter' && !onButton) startPlaying(!canContinue);
      return;
    }
    if (pauseKey) { if (!e.repeat) showStart(); return; }
    if (e.code in KEY_AIM) {
      aimKeys.add(e.code);
      e.preventDefault();
    } else if (DROP_KEYS.includes(e.code) && !(onButton && (e.code === 'Space' || e.code === 'Enter'))) {
      e.preventDefault();
      if (e.repeat) return;
      unlockAudio();
      if (reveal) { if (performance.now() / 1000 - reveal.start > 0.4) dismissReveal(); }
      else drop();
    }
  });
  document.addEventListener('keyup', (e) => aimKeys.delete(e.code));
  window.addEventListener('blur', () => aimKeys.clear());

  const dropFocus = () => { if (document.activeElement) document.activeElement.blur(); };

  function pauseGame() {
    paused = true;
    aiming = false;
    aimKeys.clear();
    dropFocus();
    save();
  }

  function showStart() {
    pauseGame();
    const hasGame = !over && (balls.length > 0 || score > 0);
    $('continueBtn').classList.toggle('hidden', !hasGame);
    $('playBtn').textContent = challenge ? (hasGame && inChallenge() ? 'Restart the challenge' : 'Take the challenge') : hasGame ? 'New game' : 'Play';
    $('playBtn').classList.toggle('primary', !hasGame);
    $('startBest').textContent = fmt(best);
    updateChallenge();
    $('goldLine').classList.toggle('hidden', !goldens);
    $('goldLine').querySelector('b').textContent = goldens;
    $('goldLine').setAttribute('aria-label', `Golden Yous made: ${goldens}`);
    $('chainLine').classList.toggle('hidden', bestChain < 2);
    $('chainLine').disabled = !replay;
    $('startChain').textContent = bestChain;
    updateMusicBtn();
    updateThemes();
    $('overModal').classList.add('hidden');
    $('startModal').classList.remove('hidden');
    drawStripOn($('startStrip'));
  }

  function startPlaying(fresh) {
    // On a slow connection the photos may still be loading; drawn faces stand in until they arrive.
    if (!faces.length) { resolveFaces(); buildSprites(); }
    if (fresh) newGame();
    dropFocus();
    $('startModal').classList.add('hidden');
    paused = false;
    lastT = performance.now();
    unlockAudio();
    syncMusic();
  }

  function syncMusic() {
    if (soundOn && musicOn && audio) MergeMusic.start(audio, speaker);
    else MergeMusic.stop();
  }

  // The soundtrack grows with this game's biggest fruit and tightens as the pile nears the line.
  function steerMusic() {
    const playing = !over && !viewing;
    const level = !playing ? 0 : gameMax >= LAST ? 3 : gameMax >= 8 ? 2 : gameMax >= 5 ? 1 : 0;
    const tension = !playing || paused ? 0 : alarm ? 2 : lineAlpha > 0.95 ? 1 : 0;
    MergeMusic.set(level, tension);
  }

  function setOption(id, value) {
    $(id).querySelector('b').textContent = value;
    $(id).classList.toggle('off', value === 'Off');
  }

  function updateMusicBtn() { setOption('musicBtn', musicOn ? 'On' : 'Off'); }

  // Settings and the collection open over the game or the menu, and close back to where they came from.
  let panel = null, panelFromMenu = false;
  function openPanel(id) {
    panel = id;
    panelFromMenu = paused;
    pauseGame();
    $('startModal').classList.add('hidden');
    $(id).classList.remove('hidden');
  }

  function closePanel() {
    $(panel).classList.add('hidden');
    panel = null;
    if (panelFromMenu) showStart();
    else startPlaying(false);
  }

  // As with the power buttons: a mouse or touch click gives up focus, so Enter closes the panel.
  for (const id of ['settingsModal', 'collectionModal', 'awardsModal']) {
    $(id).addEventListener('click', (e) => { if (e.detail) dropFocus(); });
  }

  const openSettings = () => openPanel('settingsModal');
  $('evo').addEventListener('click', (e) => openCollection(tappedFruit(e, strip)));
  $('startStrip').addEventListener('click', (e) => openCollection(tappedFruit(e, $('startStrip'))));
  $('prevFruit').addEventListener('click', () => showFruit(shownFruit - 1));
  $('nextFruit').addEventListener('click', () => showFruit(shownFruit + 1));
  $('collectionDone').addEventListener('click', closePanel);
  $('settingsBtn').addEventListener('click', openSettings);
  $('menuSettingsBtn').addEventListener('click', openSettings);
  $('settingsDone').addEventListener('click', closePanel);
  $('menuBtn').addEventListener('click', showStart);
  $('overMenuBtn').addEventListener('click', showStart);
  $('continueBtn').addEventListener('click', () => startPlaying(false));
  $('playBtn').addEventListener('click', () => startPlaying(true));
  for (const id of ['chainLine', 'overReplayBtn']) $(id).addEventListener('click', watchReplay);
  $('replayView').addEventListener('click', leaveViewer);
  $('pileBtn').addEventListener('click', inspectPile);
  $('challengeBtn').addEventListener('click', sendChallenge);
  $('awardsBtn').addEventListener('click', openAwards);
  $('awardsDone').addEventListener('click', closePanel);
  $('challengeClose').addEventListener('click', () => { setChallenge(null); showStart(); });
  const tooSoon = () => performance.now() - overAt < OVER_GUARD;
  $('overModal').addEventListener('click', (e) => { if (tooSoon()) { e.stopPropagation(); e.preventDefault(); dropFocus(); } }, true);
  $('overUndoBtn').addEventListener('click', undoGameOver);
  $('againBtn').addEventListener('click', () => startPlaying(true));
  $('musicBtn').addEventListener('click', () => {
    musicOn = !musicOn;
    localStorage.setItem('mm.music', musicOn ? '1' : '0');
    updateMusicBtn();
    unlockAudio();
    syncMusic();
  });

  async function buildShareFile() {
    const SW = 1080, SH = 1350;
    const c = document.createElement('canvas');
    c.width = SW; c.height = SH;
    const g = c.getContext('2d');
    const bg = g.createLinearGradient(0, 0, 0, SH);
    bg.addColorStop(0, '#4a2f63');
    bg.addColorStop(1, '#2b1d3a');
    g.fillStyle = bg;
    g.fillRect(0, 0, SW, SH);
    g.textAlign = 'center';
    g.fillStyle = '#ffb27a';
    g.font = '900 104px ui-rounded, system-ui, sans-serif';
    g.fillText('Merge Me', SW / 2, 140);
    g.fillStyle = '#fff6ea';
    g.font = '700 44px ui-rounded, system-ui, sans-serif';
    g.fillText('I scored', SW / 2, 230);
    g.font = '900 150px ui-rounded, system-ui, sans-serif';
    g.fillText(String(score), SW / 2, 380);

    const bh = 800, bw = (bh * W) / H, bx = 90, by = 440;
    g.save();
    roundRect(g, bx, by, bw, bh, 36);
    g.clip();
    g.fillStyle = '#2b1d3a';
    g.fillRect(bx, by, bw, bh);
    g.drawImage(canvas, bx, by, bw, bh);
    g.restore();

    const fx = bx + bw + (SW - bx - bw) / 2;
    g.fillStyle = 'rgba(255, 246, 234, 0.75)';
    g.font = '700 38px ui-rounded, system-ui, sans-serif';
    g.fillText('Biggest fruit', fx, 600);
    blit(g, gameMax, fx, 800, 150, 0);
    g.fillStyle = '#fff6ea';
    g.font = '800 48px ui-rounded, system-ui, sans-serif';
    g.fillText(TIERS[gameMax].name, fx, 1020);
    g.fillStyle = 'rgba(255, 246, 234, 0.6)';
    g.font = '600 36px ui-rounded, system-ui, sans-serif';
    g.fillText('Can you beat me? ' + location.host + location.pathname.replace(/\/(index\.html)?$/, ''), SW / 2, SH - 50);

    const blob = await new Promise((res) => c.toBlob(res, 'image/png'));
    return new File([blob], 'merge-me-score.png', { type: 'image/png' });
  }

  $('shareBtn').addEventListener('click', async () => {
    const text = `I scored ${score} in Merge Me! Can you beat me? ${location.href}`;
    try {
      if (shareFile && navigator.canShare && navigator.canShare({ files: [shareFile] })) {
        await navigator.share({ files: [shareFile], text });
      } else if (navigator.share) {
        await navigator.share({ text });
      } else if (shareFile) {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(shareFile);
        a.download = shareFile.name;
        a.click();
      }
    } catch (_) { /* share sheet dismissed */ }
  });

  function updateSoundBtn() { setOption('soundBtn', soundOn ? 'On' : 'Off'); }
  $('soundBtn').addEventListener('click', () => {
    soundOn = !soundOn;
    localStorage.setItem('mm.sound', soundOn ? '1' : '0');
    updateSoundBtn();
    unlockAudio();
    syncMusic();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      save();
      if (audio) audio.suspend();
    } else if (audio && soundOn) {
      audio.resume();
    }
  });
  window.addEventListener('pagehide', save);
  setInterval(save, 3000);
  window.addEventListener('resize', resize);
  // iOS applies the notch and home bar padding after load without a window resize.
  new ResizeObserver(resize).observe(stage);

  const isUnlocked = (th) => th.tier === 0 || openThemes.includes(th.id);

  // Returns the themes that have just opened.
  function unlockThemes() {
    const fresh = THEMES.filter((th) => !isUnlocked(th) && maxSeen >= th.tier && goldens >= (th.goldens || 0));
    if (fresh.length) {
      openThemes = [...openThemes, ...fresh.map((th) => th.id)];
      localStorage.setItem('mm.themes', JSON.stringify(openThemes));
    }
    return fresh;
  }

  function setTheme(next) {
    theme = next;
    localStorage.setItem('mm.theme', theme.id);
    $('scene').style.backgroundImage = theme.glass ? `url("themes/${theme.id}.webp")` : '';
  }

  function updateThemes(note) {
    $('themeName').textContent = note || `Theme: ${theme.name}`;
    $('themes').replaceChildren(...THEMES.map((th) => {
      const btn = document.createElement('button');
      const open = isUnlocked(th);
      const goal = th.goldens ? `${th.goldens} Golden Yous (${Math.min(goldens, th.goldens)}/${th.goldens})` : `a ${TIERS[th.tier].name}`;
      const how = `Make ${goal} to unlock ${th.name}`;
      btn.className = 'theme' + (th === theme ? ' on' : '') + (open ? '' : ' locked');
      btn.setAttribute('aria-label', open ? th.name : how);
      if (th.glass) btn.style.backgroundImage = `url("themes/${th.id}-thumb.webp")`;
      btn.addEventListener('click', () => {
        if (open) { setTheme(th); buildJar(); }
        updateThemes(open ? '' : how);
      });
      return btn;
    }));
  }

  function updateArtBtn() {
    $('artBtn').querySelector('span').textContent = cartoon ? 'Art mode: Cartoon' : 'Art mode: Real';
  }
  $('artBtn').addEventListener('click', () => {
    cartoon = !cartoon;
    localStorage.setItem('mm.artMode', cartoon ? 'cartoon' : 'real');
    updateArtBtn();
    resolveFaces();
    buildSprites();
  });

  function updateUprightBtn() {
    setOption('uprightBtn', upright ? 'Upright' : 'Rolling');
  }
  $('uprightBtn').addEventListener('click', () => {
    upright = !upright;
    localStorage.setItem('mm.upright', upright ? '1' : '0');
    updateUprightBtn();
  });

  function updateHapticBtn() {
    setOption('hapticBtn', haptics ? 'On' : 'Off');
  }
  $('hapticBtn').classList.toggle('hidden', !navigator.vibrate);
  $('hapticBtn').addEventListener('click', () => {
    haptics = !haptics;
    localStorage.setItem('mm.haptics', haptics ? '1' : '0');
    updateHapticBtn();
    buzz(30);
  });

  function updateMotionBtn() {
    setOption('motionBtn', calm ? 'Gentle' : 'Full');
    document.body.classList.toggle('calm', calm);
  }
  $('motionBtn').addEventListener('click', () => {
    calm = !calm;
    localStorage.setItem('mm.motion', calm ? 'reduced' : 'full');
    updateMotionBtn();
  });

  // ---------- boot ----------

  updateSoundBtn();
  unlockThemes();
  setTheme(THEMES.find((th) => th.id === localStorage.getItem('mm.theme') && isUnlocked(th)) || THEMES[0]);
  updateArtBtn();
  updateUprightBtn();
  updateHapticBtn();
  updateMotionBtn();
  resize();
  loadReplay();
  if (readChallenge(location.search)) {
    setChallenge(readChallenge(location.search));
    history.replaceState(null, '', location.pathname);
  }
  seed = dice = newSeed();
  if (!restore()) {
    held = randTier();
    nextTier = randTier();
  }
  checkAchievements(false);
  updateHud();
  updateTools();
  showStart();
  initFaces();
  requestAnimationFrame(frame);

  window.__mergeMe = {
    get balls() { return balls; }, get score() { return score; }, get over() { return over; },
    drop, newGame, setAim: (x) => { aimX = x; },
    play: () => startPlaying(false),
    shareImage: () => buildShareFile(),
    get shakes() { return shakes; }, useShake,
    get chain() { return { game: gameChain, best: bestChain, running: chains.map((c) => c.n), banner, replay, viewing: !!viewing }; }, watchReplay,
    get seed() { return seed; }, get openThemes() { return openThemes; },
    get results() { return { stats, played, startBest, earned, gameEarned, challenge, challengeWon, inspecting }; },
    get danger() { return { time: dangerTime, alarm, peak: dangerPeak }; }, undoGameOver,
    get golden() { return { goldens, supernovas, nova, slow, glory }; },
    get powers() { return { bomb: powers[BOMB], rainbow: powers[RAINBOW] }; }, get hold() { return hold; },
    bomb: () => arm(BOMB), rainbow: () => arm(RAINBOW), swapHold, undo,
    get held() { return held; }, get landing() { return findLanding(); }, get next() { return nextTier; }, get peek() { return peekTier(); },
    fastForward(seconds) {
      for (let i = 0; i < seconds / SUB && !over; i++) { now += SUB; step(SUB); afterSteps(SUB); }
      reveal = null;
    },
  };
})();
