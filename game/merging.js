'use strict';
// What happens when fruit meet: merges, chains, bombs, rainbows, the supernova, points.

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
    saveRecords();
  }
  if (c.n >= REPLAY_FROM && (!replay || c.n > replay.n || (c.n === replay.n && c.points > replay.points))) keepReplay(c);
  showBanner(c, record && c.n >= RECORD_FROM);
}

function clearChains() {
  for (const c of chains) c.done = true;
  chains = []; recent = []; mergeLog = [];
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

function shove(o, dx, dy, d, push) {
  o.px -= (dx / d) * push;
  o.py -= (dy / d) * push;
}

// What a blast at (dx, dy) from a fruit does to it: destroyed, or pushed away. Returns the points it was worth.
function blastFruit(o, dx, dy, d, destroy, power, reach) {
  if (destroy) {
    o.dead = true;
    burst(o.x, o.y, KINDS[o.tier], 12);
    return isSpecial(o.tier) ? 0 : POINTS[o.tier] * 2;
  }
  shove(o, dx, dy, d, power * Math.max(0.3, 1 - d / reach));
  o.sqv += 4;
  return 0;
}

function explode(bomb) {
  bomb.dead = true;
  let gained = 0;
  for (const o of balls) {
    if (o.dead) continue;
    const dx = o.x - bomb.x, dy = o.y - bomb.y;
    const d = Math.hypot(dx, dy) || 0.001;
    if (d - o.r > BOMB_RADIUS) continue;
    gained += blastFruit(o, dx, dy, d, bombClears(o), 3, BOMB_RADIUS + o.r);
    if (!o.dead) touch(bomb, o);
  }
  dangerGraceUntil = Math.max(dangerGraceUntil, now + 1.5);
  mergeLog.push({ at: now, chain: null, n: 0, tier: BOMB, x: bomb.x, y: bomb.y, points: gained });
  showBlast(bomb.x, bomb.y, gained);
  if (gained) addScore(gained);
}

function showBlast(x, y, points) {
  burst(x, y, { r: KINDS[BOMB].r, light: '#ffd23f', color: '#ff7a1a' }, 50);
  popups.push({ x, y: y - 20, text: 'BOOM!', life: 1.2, size: 28, color: '#ffb27a' });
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
    shove(o, dx, dy, d, push);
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
    saveRecords();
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
  saveRecords();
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
    gained += blastFruit(o, dx, dy, d, o.tier <= BOMB_MAX_TIER, 3.5, NOVA_REACH);
    if (o.dead) sparkle(o.x, o.y, 8, GOLD, 'star');
    else o.chain = newer(nova.chain, liveChain(o));
  }
  balls = balls.filter((o) => !o.dead);
  if (gained) addScore(gained);
  if (nova.r > NOVA_REACH) nova = null;
}

function ordinal(n) {
  const end = n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th';
  return n + end;
}

function addScore(n) {
  score += n;
  if (score > best) {
    best = score;
    newBest = true;
    saveRecords();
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
