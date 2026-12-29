'use strict';
// Draws one picture of the game.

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
  for (const p of popups) {
    ctx.globalAlpha = clamp(p.life / 0.9, 0, 1);
    ctx.font = `bold ${p.size || 22}px ui-rounded, system-ui, sans-serif`;
    ctx.fillStyle = p.color || '#fff6ea';
    ctx.strokeStyle = '#2b1d3a';
    ctx.lineWidth = 4;
    ctx.strokeText(p.text, p.x, p.y);
    ctx.fillText(p.text, p.x, p.y);
  }
  ctx.globalAlpha = 1;
  drawChain();
  updateCountdown();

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
    starPath(g, x, y, R * size, inner, 12, turn);
    g.fill();
  }
}

function starPath(g, x, y, R, inner, points, turn = 0) {
  g.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = turn + (i * Math.PI) / points, r = i % 2 ? R * inner : R;
    g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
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
    starPath(ctx, 0, 0, p.r, 0.3, 4);
    ctx.fill();
  }
  ctx.restore();
}

// Light rays all round the current origin.
function drawRays(count, halfWidth, length, colors) {
  for (let i = 0; i < count; i++) {
    ctx.rotate(TAU / count);
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-halfWidth, -length); ctx.lineTo(halfWidth, -length); ctx.closePath(); ctx.fill();
  }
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
  drawRays(14, 45, 700, glory.colors);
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

function drawBall(b, warn) {
  const s = sprites[b.tier];
  if (!s) return;
  const d = (s.size * b.r) / (KINDS[b.tier].r * ppu);
  const q = clamp(b.sq, -0.3, 0.3);
  const ang = upright ? 0 : b.angle;
  const overLine = warn > 0 && nearLine(b);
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
  ctx.globalAlpha = 0.18;
  drawRays(12, 24, 260, [t.light]);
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
