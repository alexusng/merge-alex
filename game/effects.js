'use strict';
// Sparks, rings and messages.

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

// Messages hold still below the chain counter, each under the ones already there.
function announce(text, life, { size = 28, color = '#ffb27a', tip = false } = {}) {
  const top = Math.max(248, ...popups.filter((p) => p.still).map((p) => p.y + 7));
  popups.push({ x: W / 2, y: top + size, text, life, size, color, still: true, tip });
}

function tip(text) {
  popups = popups.filter((p) => !p.tip);
  announce(text, 2, { size: 19, tip: true });
}
