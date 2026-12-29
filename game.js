(() => {
  'use strict';

  const W = 400, H = 640;
  const LEFT = 8, RIGHT = W - 8, FLOOR = H - 8;
  const DANGER_Y = 118;
  const JAR = { x: LEFT - 4, y: 30, w: RIGHT - LEFT + 8, h: FLOOR - 26 };
  const GRAVITY = 1400;
  const SUB = 1 / 240;
  const ITER = 6;                  // collision passes per substep; fewer lets piled fruit overlap
  const DANGER_LIMIT = 2.5;
  const TAU = Math.PI * 2;
  const SPRITE_PAD = 1.3;
  const FACE_RATIO = 0.94;         // face radius as a share of the fruit radius; the rest is the coloured rim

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
  const COMBO_WINDOW = 1.2;       // seconds between merges to keep a combo going
  const MAX_COMBO = 5;
  const REVEAL_SECONDS = 3;
  const SPECIAL_CHANCE = 1 / 40;  // per drop, once unlocked
  const SPECIAL_MIN_GAP = 20;     // normal drops between specials
  const BOMB_RADIUS = 120;        // small fruit inside this are destroyed, bigger ones blasted away
  const BOMB_MAX_TIER = 3;        // Blueberry..Plum get destroyed
  const SHAKE_EVERY = 1000;       // points per earned jar shake
  const MAX_SHAKES = 3;

  const bounceOff = (v, allowBounce) => (allowBounce && Math.abs(v) > BOUNCE_MIN_SPEED ? -v * WALL_BOUNCE : 0);

  const TIERS = [
    { name: 'Blueberry',  r: 15,  color: '#4f63d8', light: '#8fa0ff', dark: '#28348a', decor: 'calyx' },
    { name: 'Cherry',     r: 21,  color: '#e0233c', light: '#ff7184', dark: '#8a0f20', decor: 'leaf' },
    { name: 'Lime',       r: 28,  color: '#7ccf3a', light: '#c4f28b', dark: '#3e7d14', decor: 'none' },
    { name: 'Plum',       r: 35,  color: '#8e3fa8', light: '#c98ae0', dark: '#4e1b61', decor: 'leaf' },
    { name: 'Orange',     r: 43,  color: '#ff9420', light: '#ffc47a', dark: '#b35a00', decor: 'leaf' },
    { name: 'Apple',      r: 52,  color: '#e8433a', light: '#ff8f84', dark: '#8f1c15', decor: 'leaf' },
    { name: 'Mango',      r: 62,  color: '#ffc23d', light: '#ffe49a', dark: '#c77d00', decor: 'leaf' },
    { name: 'Peach',      r: 72,  color: '#ffab8a', light: '#ffd8c6', dark: '#c4603c', decor: 'leaf' },
    { name: 'Coconut',    r: 84,  color: '#8a5a35', light: '#c08a5e', dark: '#4a2c14', decor: 'none' },
    { name: 'Pineapple',  r: 97,  color: '#f2c93a', light: '#fff09a', dark: '#a87b00', decor: 'spikes' },
    { name: 'Golden You', r: 112, color: '#f5c518', light: '#fff3a6', dark: '#9c7400', decor: 'crown' },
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
  const dropY = (tier) => JAR.y + 8 + KINDS[tier].r;
  const POINTS = TIERS.map((_, i) => ((i + 1) * (i + 2)) / 2);
  const BAG_COUNTS = [5, 4, 3, 2, 1];  // how many of each starting fruit are in a full bag

  const $ = (id) => document.getElementById(id);
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  const stage = $('stage');
  const nextCanvas = $('nextCanvas');
  const strip = $('strip');

  let ppu = 1, viewScale = 1, dpr = 1;
  let faces = [], ownFaces = TIERS.map(() => null), defaultFace = null;
  let sprites = [];
  let balls = [], particles = [], popups = [], rings = [];
  let held = 0, nextTier = 0, aimX = W / 2, canDropAt = 0, aiming = false;
  let score = 0, best = Number(localStorage.getItem('mm.best')) || 0;
  let over = false, paused = false, dangerTime = 0, now = 0;
  let soundOn = localStorage.getItem('mm.sound') !== '0';
  let upright = localStorage.getItem('mm.upright') === '1';
  let maxSeen = Math.max(4, Number(localStorage.getItem('mm.maxSeen')) || 0);
  let reveal = null, swallowTap = false;
  let combo = 0, lastMergeAt = -10, shake = 0;
  let shakes = 0, nextShakeAt = SHAKE_EVERY, dangerGraceUntil = 0, gameMax = 0;
  let musicOn = localStorage.getItem('mm.music') !== '0';
  let shareFile = null;
  let sinceSpecial = 0, flash = 0;
  let bag = [];
  let audio = null, lastThudAt = -1;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // Fruit come from a shuffled bag that refills when empty, so no fruit stays away for long.
  function randTier() {
    if (!bag.length) {
      bag = BAG_COUNTS.flatMap((n, tier) => Array(n).fill(tier));
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
    }
    return bag.pop();
  }

  function makeBall(tier, x, y) {
    const r = KINDS[tier].r;
    return { tier, x, y, px: x, py: y, r, tr: r, angle: Math.random() * TAU, born: now, dead: false, sq: 0, sqv: 0 };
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

  function drawDecor(g, cx, cy, R, t) {
    if (t.decor === 'leaf') {
      g.strokeStyle = '#6b4320'; g.lineWidth = Math.max(1.5, R * 0.07); g.lineCap = 'round';
      g.beginPath(); g.moveTo(cx, cy - R * 0.88); g.quadraticCurveTo(cx + R * 0.02, cy - R * 1.08, cx + R * 0.1, cy - R * 1.18); g.stroke();
      g.fillStyle = '#4fb348';
      g.beginPath(); g.ellipse(cx + R * 0.3, cy - R * 1.08, R * 0.24, R * 0.1, -0.45, 0, TAU); g.fill();
    } else if (t.decor === 'calyx') {
      g.fillStyle = t.dark;
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const rr = i % 2 === 0 ? R * 0.22 : R * 0.09;
        g.lineTo(cx + Math.cos(a) * rr, cy - R * 0.86 + Math.sin(a) * rr);
      }
      g.closePath(); g.fill();
    } else if (t.decor === 'spikes') {
      g.fillStyle = '#3f9a3a';
      for (let i = -2; i <= 2; i++) {
        const a = -Math.PI / 2 + i * 0.32;
        const bx = cx + i * R * 0.09, by = cy - R * 0.88;
        g.beginPath();
        g.moveTo(bx - R * 0.07, by);
        g.lineTo(bx + Math.cos(a) * R * (0.42 - Math.abs(i) * 0.05), by + Math.sin(a) * R * (0.42 - Math.abs(i) * 0.05));
        g.lineTo(bx + R * 0.07, by);
        g.closePath(); g.fill();
      }
    } else if (t.decor === 'crown') {
      const w = R * 0.62, base = cy - R * 0.86, top = cy - R * 1.27;
      g.fillStyle = '#ffd700'; g.strokeStyle = '#9c7400'; g.lineWidth = Math.max(1.5, R * 0.03);
      g.beginPath();
      g.moveTo(cx - w / 2, base);
      g.lineTo(cx - w / 2, top + R * 0.08);
      g.lineTo(cx - w / 4, base - R * 0.18);
      g.lineTo(cx, top);
      g.lineTo(cx + w / 4, base - R * 0.18);
      g.lineTo(cx + w / 2, top + R * 0.08);
      g.lineTo(cx + w / 2, base);
      g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#e0233c';
      g.beginPath(); g.arc(cx, base - R * 0.09, R * 0.05, 0, TAU); g.fill();
    }
  }

  function drawFruit(g, cx, cy, R, t, face) {
    const body = g.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
    body.addColorStop(0, t.light);
    body.addColorStop(1, t.color);
    g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.fillStyle = body; g.fill();

    const fr = R * FACE_RATIO;
    g.save();
    g.beginPath(); g.arc(cx, cy, fr, 0, TAU); g.clip();
    g.drawImage(face, cx - fr, cy - fr, fr * 2, fr * 2);
    g.globalCompositeOperation = 'multiply';
    g.globalAlpha = t.decor === 'crown' ? 0.45 : 0.25;
    g.fillStyle = t.color;
    g.fillRect(cx - fr, cy - fr, fr * 2, fr * 2);
    g.restore();

    g.lineWidth = Math.max(1, R * 0.02);
    g.strokeStyle = t.dark;
    g.beginPath(); g.arc(cx, cy, fr, 0, TAU); g.stroke();
    g.globalAlpha = 0.6;
    g.beginPath(); g.arc(cx, cy, R - g.lineWidth / 2, 0, TAU); g.stroke();
    g.globalAlpha = 1;

    g.save();
    g.globalAlpha = 0.35; g.fillStyle = '#fff';
    g.beginPath(); g.ellipse(cx - R * 0.5, cy - R * 0.55, R * 0.2, R * 0.1, -0.7, 0, TAU); g.fill();
    g.restore();

    drawDecor(g, cx, cy, R, t);
  }

  function resolveFaces() {
    let carry = null;
    faces = TIERS.map((_, i) => {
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
      else drawFruit(c.getContext('2d'), size / 2, size / 2, t.r * ppu, t, faces[i]);
      const shadow = document.createElement('canvas');
      shadow.width = shadow.height = size;
      const sg = shadow.getContext('2d');
      const R = t.r * ppu;
      const grad = sg.createRadialGradient(size / 2, size / 2, R * 0.55, size / 2, size / 2, R * 1.15);
      grad.addColorStop(0, 'rgba(10, 0, 20, 0.4)');
      grad.addColorStop(1, 'rgba(10, 0, 20, 0)');
      sg.fillStyle = grad;
      sg.fillRect(0, 0, size, size);
      return { c, size, shadow };
    });
    drawNext();
    drawStrip();
  }

  function blit(g, tier, x, y, radius, angle) {
    const s = sprites[tier];
    if (!s) return;
    const d = (s.size * radius) / (KINDS[tier].r * ppu);
    g.save();
    g.translate(x, y);
    if (angle) g.rotate(angle);
    g.drawImage(s.c, -d / 2, -d / 2, d, d);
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
    ownFaces = await Promise.all(TIERS.map((_, i) => tryLoad(`faces/${i + 1}.jpg`)));
    resolveFaces();
    buildSprites();
  }

  // ---------- layout ----------

  function resize() {
    viewScale = Math.min(stage.clientWidth / W, (stage.clientHeight - 18) / H);
    dpr = Math.min(window.devicePixelRatio || 1, 3);
    ppu = viewScale * dpr;
    canvas.style.width = W * viewScale + 'px';
    canvas.style.height = H * viewScale + 'px';
    canvas.width = Math.round(W * ppu);
    canvas.height = Math.round(H * ppu);
    nextCanvas.width = nextCanvas.height = Math.round(30 * dpr);
    strip.width = Math.round(strip.clientWidth * dpr);
    strip.height = Math.round(40 * dpr);
    buildSprites();
  }

  function drawNext() {
    const g = nextCanvas.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, 30, 30);
    blit(g, nextTier, 15, 16, isSpecial(nextTier) ? 11 : 9 + nextTier * 1.2, 0);
  }

  function drawStrip() {
    drawStripOn(strip);
    if (!$('startModal').classList.contains('hidden')) drawStripOn($('startStrip'));
  }

  function drawStripOn(cv) {
    const g = cv.getContext('2d');
    const w = cv.width / dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, cv.height / dpr);
    const step = w / TIERS.length;
    TIERS.forEach((_, i) => {
      const r = Math.min(step * 0.42, 7 + i * 0.9);
      const x = step * (i + 0.5);
      if (i <= maxSeen) {
        blit(g, i, x, 24, r, 0);
        return;
      }
      g.fillStyle = 'rgba(255, 255, 255, 0.08)';
      g.strokeStyle = 'rgba(255, 255, 255, 0.2)';
      g.lineWidth = 1.5;
      g.beginPath(); g.arc(x, 24, r, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = 'rgba(255, 255, 255, 0.45)';
      g.font = `bold ${Math.round(r * 1.1)}px ui-rounded, system-ui, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('?', x, 25);
    });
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

  function bumpCombo() {
    combo = now - lastMergeAt < COMBO_WINDOW ? combo + 1 : 1;
    lastMergeAt = now;
    return Math.min(combo, MAX_COMBO);
  }

  function merge(a, b) {
    a.dead = b.dead = true;
    promote(a.tier, (a.x + b.x) / 2, (a.y + b.y) / 2, ((a.x - a.px) + (b.x - b.px)) / 2, ((a.y - a.py) + (b.y - b.py)) / 2);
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
    promote(fruit.tier, fruit.x, fruit.y, fruit.x - fruit.px, fruit.y - fruit.py);
    return true;
  }

  function explode(bomb) {
    bomb.dead = true;
    let gained = 0;
    for (const o of balls) {
      if (o.dead) continue;
      const dx = o.x - bomb.x, dy = o.y - bomb.y;
      const d = Math.hypot(dx, dy) || 0.001;
      if (d - o.r > BOMB_RADIUS) continue;
      if (o.tier <= BOMB_MAX_TIER || isSpecial(o.tier)) {
        o.dead = true;
        if (!isSpecial(o.tier)) gained += POINTS[o.tier] * 2;
        burst(o.x, o.y, KINDS[o.tier], 12);
      } else {
        const push = 3 * Math.max(0.3, 1 - d / (BOMB_RADIUS + o.r));
        o.px -= (dx / d) * push;
        o.py -= (dy / d) * push;
        o.sqv += 4;
      }
    }
    burst(bomb.x, bomb.y, { light: '#ffd23f', color: '#ff7a1a' }, 50);
    popups.push({ x: bomb.x, y: bomb.y - 20, text: 'BOOM!', life: 1.2, big: true });
    if (gained) addScore(gained, bomb.x, bomb.y + 10, 1);
    shake = Math.max(shake, 16);
    flash = 1;
    dangerGraceUntil = Math.max(dangerGraceUntil, now + 1.5);
    boom();
    if (navigator.vibrate) navigator.vibrate([30, 30, 90]);
  }

  function promote(fromTier, x, y, vx, vy) {
    const mult = bumpCombo();
    gameMax = Math.max(gameMax, Math.min(LAST, fromTier + 1));
    if (fromTier === LAST) {
      addScore(POINTS[LAST] * 2 * mult, x, y, mult);
      burst(x, y, TIERS[LAST], 60);
      rings.push({ x, y, r: TIERS[LAST].r, to: TIERS[LAST].r * 2, color: TIERS[LAST].light, life: 0.5 });
      sound(LAST, true);
      shake = Math.max(shake, 14);
      return;
    }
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
    }
    nb.sqv = -3;
    nb.glow = 1;
    balls.push(nb);
    addScore(POINTS[t] * mult, x, y, mult);
    burst(x, y, TIERS[t], 12 + t * 3);
    rings.push({ x, y, r: TIERS[fromTier].r, to: TIERS[t].r * 1.6, color: TIERS[t].light, life: 0.35 });
    sound(t, false);
    if (t >= 5) shake = Math.max(shake, (t - 3) * 1.5);
    if (mult >= 3) shake = Math.max(shake, 4);
    if (t > maxSeen) {
      maxSeen = t;
      localStorage.setItem('mm.maxSeen', String(t));
      drawStrip();
      reveal = { tier: t, start: performance.now() / 1000 };
      aiming = false;
      fanfare();
    }
    if (navigator.vibrate) navigator.vibrate(t >= 6 ? 40 : 12);
  }

  // ---------- effects ----------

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

  function addScore(n, x, y, mult) {
    score += n;
    popups.push({ x, y, text: '+' + n, life: 0.9 });
    if (mult > 1) popups.push({ x, y: y - 28, text: `x${mult} combo!`, life: 1.1, big: true });
    if (score > best) {
      best = score;
      localStorage.setItem('mm.best', String(best));
    }
    while (score >= nextShakeAt) {
      nextShakeAt += SHAKE_EVERY;
      if (shakes < MAX_SHAKES) {
        shakes++;
        popups.push({ x: W / 2, y: 210, text: '🫨 Shake earned!', life: 1.5, big: true });
      }
    }
    updateShakeBtn();
    updateHud();
  }

  function updateShakeBtn() {
    $('shakeBtn').classList.toggle('hidden', shakes === 0 || over);
    $('shakeCount').textContent = shakes > 1 ? `×${shakes}` : '';
  }

  function useShake() {
    if (!shakes || over || paused || reveal) return;
    shakes--;
    updateShakeBtn();
    for (const b of balls) {
      b.px += (Math.random() - 0.5) * 5;
      b.py += 2 + Math.random() * 2;
      b.sqv += 4;
    }
    shake = Math.max(shake, 12);
    dangerGraceUntil = now + 2.5;
    if (soundOn && audio) { tone(90, 0, 0.4, 'triangle', 0.35); tone(60, 0.05, 0.5, 'sine', 0.3); }
    if (navigator.vibrate) navigator.vibrate(80);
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
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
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
    o.connect(g).connect(audio.destination);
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
    src.connect(lp).connect(g).connect(audio.destination);
    src.start();
    tone(55, 0, 0.5, 'sine', 0.4);
  }

  function fanfare() {
    if (!soundOn || !audio) return;
    [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, i === 3 ? 0.5 : 0.18, 'triangle', 0.2));
  }

  function sound(tier, big) {
    if (!soundOn || !audio) return;
    if (big || tier >= 6) tone(big ? 70 : 140 - tier * 6, 0, 0.35, 'triangle', 0.35);
    const t0 = audio.currentTime;
    const o = audio.createOscillator(), g = audio.createGain();
    const f = big ? 220 : 900 * Math.pow(0.86, tier);
    o.type = 'sine';
    o.frequency.setValueAtTime(f, t0);
    o.frequency.exponentialRampToValueAtTime(f * 1.9, t0 + 0.09);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.25, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + (big ? 0.6 : 0.25));
    o.connect(g).connect(audio.destination);
    o.start(t0);
    o.stop(t0 + 0.7);
  }

  // ---------- game flow ----------

  function drop() {
    if (over || paused || now < canDropAt) return;
    const r = KINDS[held].r;
    balls.push(makeBall(held, clamp(aimX, LEFT + r, RIGHT - r), dropY(held)));
    held = nextTier;
    nextTier = pickNext();
    canDropAt = now + DROP_COOLDOWN;
    drawNext();
  }

  function pickNext() {
    sinceSpecial++;
    // Specials unlock only after every normal fruit has been discovered at least once.
    if (maxSeen >= LAST && sinceSpecial > SPECIAL_MIN_GAP && Math.random() < SPECIAL_CHANCE) {
      sinceSpecial = 0;
      const kind = Math.random() < 0.6 ? RAINBOW : BOMB;
      const key = 'mm.seen.' + KINDS[kind].special;
      if (!localStorage.getItem(key)) {
        localStorage.setItem(key, '1');
        const tip = kind === RAINBOW ? '🌈 Rainbow next: merges with any fruit!' : '💣 Bomb next: clears small fruit!';
        popups.push({ x: W / 2, y: 250, text: tip, life: 3, big: true, small: true });
      }
      return kind;
    }
    return randTier();
  }

  function checkDanger(dt) {
    if (now < dangerGraceUntil) { dangerTime = Math.max(0, dangerTime - dt * 2); return; }
    const above = balls.some((b) => now - b.born > 1.2 && b.y - b.r < DANGER_Y);
    dangerTime = above ? dangerTime + dt : Math.max(0, dangerTime - dt * 2);
    if (dangerTime > DANGER_LIMIT) gameOver();
  }

  function gameOver() {
    over = true;
    localStorage.removeItem('mm.state');
    $('finalScore').textContent = score;
    $('finalBest').textContent = score >= best && score > 0 ? '🎉 New best!' : 'Best: ' + best;
    $('overModal').classList.remove('hidden');
    updateShakeBtn();
    shareFile = null;
    buildShareFile().then((f) => { shareFile = f; }).catch(() => {});
    if (navigator.vibrate) navigator.vibrate([60, 60, 120]);
  }

  function newGame() {
    balls = []; particles = []; popups = []; rings = [];
    score = 0; over = false; dangerTime = 0;
    combo = 0; shake = 0; reveal = null;
    shakes = 0; nextShakeAt = SHAKE_EVERY; dangerGraceUntil = 0; gameMax = 0; sinceSpecial = 0;
    updateShakeBtn();
    bag = [];
    held = randTier(); nextTier = randTier();
    canDropAt = now + 0.2;
    $('overModal').classList.add('hidden');
    updateHud();
    drawNext();
    save();
  }

  function save() {
    if (over) return;
    const state = {
      score, held, nextTier, shakes, nextShakeAt, gameMax, bag,
      balls: balls.map((b) => [Math.round(b.x * 10) / 10, Math.round(b.y * 10) / 10, b.tier]),
    };
    localStorage.setItem('mm.state', JSON.stringify(state));
  }

  function restore() {
    try {
      const s = JSON.parse(localStorage.getItem('mm.state'));
      if (!s || !Array.isArray(s.balls)) return false;
      score = s.score | 0;
      const spawnable = (t) => (isSpecial(t) && t <= BOMB) || (t >= 0 && t <= 4) ? t : 0;
      held = spawnable(s.held | 0);
      nextTier = spawnable(s.nextTier | 0);
      shakes = clamp(s.shakes | 0, 0, MAX_SHAKES);
      nextShakeAt = Math.max(SHAKE_EVERY, s.nextShakeAt | 0);
      gameMax = clamp(s.gameMax | 0, 0, LAST);
      bag = Array.isArray(s.bag) ? s.bag.filter((t) => Number.isInteger(t) && t >= 0 && t < BAG_COUNTS.length) : [];
      balls = s.balls.map(([x, y, t]) => {
        const b = makeBall(clamp(t | 0, 0, BOMB), x, y);
        b.born = -10;
        return b;
      });
      return true;
    } catch (_) {
      return false;
    }
  }

  // ---------- render ----------

  function render() {
    ctx.setTransform(ppu, 0, 0, ppu, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (shake > 0.3) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);

    drawJarBack();

    const warn = clamp(dangerTime / DANGER_LIMIT, 0, 1);
    if (lineAlpha > 0.01) {
      ctx.save();
      ctx.setLineDash([8, 8]);
      ctx.lineWidth = 2;
      if (warn > 0) {
        const pulse = 0.4 + 0.6 * Math.abs(Math.sin(now * 10)) * warn;
        ctx.strokeStyle = `rgba(255, 70, 70, ${pulse})`;
        ctx.shadowColor = 'rgba(255, 60, 60, 0.9)';
        ctx.shadowBlur = 12 * warn;
      } else {
        ctx.strokeStyle = `rgba(255, 238, 214, ${0.35 * lineAlpha})`;
      }
      ctx.beginPath(); ctx.moveTo(LEFT, DANGER_Y); ctx.lineTo(RIGHT, DANGER_Y); ctx.stroke();
      ctx.restore();
    }

    const ready = !over && now >= canDropAt;

    for (const b of balls) {
      const s = sprites[b.tier];
      if (!s) continue;
      const d = (s.size * b.r) / (KINDS[b.tier].r * ppu);
      ctx.drawImage(s.shadow, b.x - d / 2 + b.r * 0.06, b.y - d / 2 + b.r * 0.16, d, d);
    }
    const landing = ready ? findLanding() : null;
    if (landing) drawGhost(landing);
    for (const b of balls) drawBall(b, warn);
    if (landing && landing.match) drawMatchGlow(landing.match);
    drawJarFront();
    if (!over) {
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
      ctx.lineWidth = 6 * (1 - k) + 1;
      ctx.beginPath(); ctx.arc(g.x, g.y, g.r + (g.to - g.r) * k, 0, TAU); ctx.stroke();
    }
    for (const p of particles) {
      ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
      ctx.fillStyle = p.color;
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
      ctx.font = p.small ? 'bold 19px ui-rounded, system-ui, sans-serif' : p.big ? 'bold 28px ui-rounded, system-ui, sans-serif' : 'bold 22px ui-rounded, system-ui, sans-serif';
      ctx.fillStyle = p.big ? '#ffb27a' : '#fff6ea';
      ctx.strokeStyle = '#2b1d3a';
      ctx.lineWidth = 4;
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;

    if (flash > 0.02) {
      ctx.setTransform(ppu, 0, 0, ppu, 0, 0);
      ctx.fillStyle = `rgba(255, 240, 200, ${flash * 0.55})`;
      ctx.fillRect(0, 0, W, H);
    }
    if (reveal) drawReveal();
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
    if (overLine) {
      ctx.globalAlpha = 0.45 + 0.55 * Math.abs(Math.sin(now * 8)) * warn;
      ctx.strokeStyle = '#ff4646';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, b.r + 2, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (b.glow > 0) {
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

  function drawGhost({ x, y }) {
    const r = KINDS[held].r;
    if (y <= dropY(held) + r) return;
    ctx.globalAlpha = 0.22;
    blit(ctx, held, x, y, r, 0);
    ctx.globalAlpha = 1;
  }

  function drawMatchGlow(b) {
    ctx.save();
    ctx.globalAlpha = 0.75 + 0.25 * Math.sin(now * 6);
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
    ctx.rotate(el * 0.6);
    ctx.fillStyle = t.light;
    ctx.globalAlpha = 0.18;
    for (let i = 0; i < 12; i++) {
      ctx.rotate(TAU / 12);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-24, -260); ctx.lineTo(24, -260); ctx.closePath(); ctx.fill();
    }
    ctx.restore();

    const p = Math.min(1, el / 0.55);
    const pop = 1 + Math.sin(p * Math.PI) * 0.25 * (1 - p) - (1 - p) * (1 - p);
    blit(ctx, reveal.tier, cx, cy, 120 * Math.max(0.01, pop), Math.sin(el * 3) * 0.06);

    ctx.textAlign = 'center';
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#2b1d3a';
    ctx.font = 'bold 34px ui-rounded, system-ui, sans-serif';
    ctx.fillStyle = '#ffb27a';
    ctx.strokeText('NEW FRUIT!', cx, cy - 165);
    ctx.fillText('NEW FRUIT!', cx, cy - 165);
    ctx.font = 'bold 28px ui-rounded, system-ui, sans-serif';
    ctx.fillStyle = '#fff6ea';
    ctx.strokeText(t.name, cx, cy + 170);
    ctx.fillText(t.name, cx, cy + 170);
    if (el > 0.8) {
      ctx.globalAlpha = 0.5 + 0.5 * Math.sin(el * 5);
      ctx.font = '16px ui-rounded, system-ui, sans-serif';
      ctx.fillText('tap to continue', cx, cy + 205);
      ctx.globalAlpha = 1;
    }
    if (el > REVEAL_SECONDS) dismissReveal();
  }

  function dismissReveal() {
    reveal = null;
    canDropAt = Math.max(canDropAt, now + 0.25);
  }


  function drawJarBack() {
    const glass = ctx.createLinearGradient(JAR.x, 0, JAR.x + JAR.w, 0);
    glass.addColorStop(0, 'rgba(255, 255, 255, 0.13)');
    glass.addColorStop(0.45, 'rgba(255, 255, 255, 0.04)');
    glass.addColorStop(1, 'rgba(255, 255, 255, 0.10)');
    ctx.fillStyle = glass;
    roundRect(ctx, JAR.x, JAR.y, JAR.w, JAR.h, 26);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
    roundRect(ctx, JAR.x - 6, JAR.y - 7, JAR.w + 12, 14, 7);
    ctx.fill();
  }

  function drawJarFront() {
    const sheen = ctx.createLinearGradient(JAR.x, 0, JAR.x + JAR.w * 0.22, 0);
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.07)');
    sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sheen;
    roundRect(ctx, JAR.x + 2, JAR.y + 2, JAR.w * 0.22, JAR.h - 4, 24);
    ctx.fill();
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

  let lastT = performance.now(), acc = 0, lineAlpha = 0;
  function frame(t) {
    const dt = Math.min((t - lastT) / 1000, 0.1);
    lastT = t;
    shake *= Math.pow(0.001, dt);
    flash *= Math.pow(0.002, dt);
    if (!paused && !reveal) {
      now += dt;
      if (!over) {
        acc += dt;
        while (acc >= SUB) { step(SUB); acc -= SUB; }
        checkDanger(dt);
      }
      const near = dangerTime > 0 || balls.some((b) => now - b.born > 1.2 && b.y - b.r < DANGER_Y + 90);
      lineAlpha = clamp(lineAlpha + (near ? dt * 3 : -dt * 1.5), 0, 1);
      for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 600 * dt; p.life -= dt; }
      for (const p of popups) { p.y -= 40 * dt; p.life -= dt; }
      for (const g of rings) { if (g.max === undefined) g.max = g.life; g.life -= dt; }
      rings = rings.filter((g) => g.life > 0);
      for (const b of balls) if (b.glow) b.glow = Math.max(0, b.glow - dt * 4);
      particles = particles.filter((p) => p.life > 0);
      popups = popups.filter((p) => p.life > 0);
    }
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

  const shakeBtn = $('shakeBtn');
  shakeBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
  shakeBtn.addEventListener('pointerup', (e) => e.stopPropagation());
  shakeBtn.addEventListener('click', (e) => { e.stopPropagation(); unlockAudio(); useShake(); });

  function showStart() {
    paused = true;
    aiming = false;
    save();
    const hasGame = !over && (balls.length > 0 || score > 0);
    $('continueBtn').classList.toggle('hidden', !hasGame);
    $('playBtn').textContent = hasGame ? 'New game' : 'Play';
    $('playBtn').classList.toggle('primary', !hasGame);
    $('startBest').textContent = best;
    updateMusicBtn();
    $('overModal').classList.add('hidden');
    $('startModal').classList.remove('hidden');
    const c = $('startStrip');
    c.width = Math.round(c.clientWidth * dpr);
    c.height = Math.round(44 * dpr);
    drawStripOn(c);
  }

  function startPlaying(fresh) {
    if (fresh) newGame();
    $('startModal').classList.add('hidden');
    paused = false;
    lastT = performance.now();
    unlockAudio();
    syncMusic();
  }

  function syncMusic() {
    if (soundOn && musicOn && audio) MergeMusic.start(audio);
    else MergeMusic.stop();
  }

  function updateMusicBtn() { $('musicBtn').textContent = musicOn ? '🎵 Music: on' : '🎵 Music: off'; }

  $('menuBtn').addEventListener('click', showStart);
  $('overMenuBtn').addEventListener('click', showStart);
  $('continueBtn').addEventListener('click', () => startPlaying(false));
  $('playBtn').addEventListener('click', () => startPlaying(true));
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

  function updateSoundBtn() { $('soundBtn').textContent = soundOn ? '🔊' : '🔇'; }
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

  function updateUprightBtn() {
    $('uprightBtn').textContent = upright ? '🙂 Faces: upright' : '🙃 Faces: rolling';
  }
  $('uprightBtn').addEventListener('click', () => {
    upright = !upright;
    localStorage.setItem('mm.upright', upright ? '1' : '0');
    updateUprightBtn();
  });

  // ---------- boot ----------

  updateSoundBtn();
  updateUprightBtn();
  resize();
  if (!restore()) {
    held = randTier();
    nextTier = randTier();
  }
  updateHud();
  updateShakeBtn();
  initFaces().then(showStart);
  showStart();
  requestAnimationFrame(frame);

  window.__mergeMe = {
    get balls() { return balls; }, get score() { return score; }, get over() { return over; },
    drop, newGame, setAim: (x) => { aimX = x; },
    play: () => startPlaying(false),
    shareImage: () => buildShareFile(),
    get shakes() { return shakes; }, useShake,
    get held() { return held; }, get landing() { return findLanding(); }, get next() { return nextTier; },
    fastForward(seconds) {
      for (let i = 0; i < seconds / SUB && !over; i++) { now += SUB; step(SUB); checkDanger(SUB); }
      reveal = null;
    },
  };
})();
