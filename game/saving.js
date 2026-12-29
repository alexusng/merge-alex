'use strict';
// Undo, and keeping the game on the device.

function snapshot() {
  return {
    score, best, newBest, goldens, supernovas, held, nextTier, stash, hold, holdUsed, shakes, nextShakeAt, gameMax, gameChain, bestChain, replay, challenge, challengeWon,
    stats: { ...stats }, dice, bag: [...bag], powers: { ...powers },
    balls: balls.map((b) => ({ ...b, chain: null, slump: 0, slumpOn: null, slumpGaveUp: null, support: null, wall: 0 })),
  };
}

// Puts a snapshot, or a game read back from storage, in play.
function load(game) {
  ({ score, newBest, held, nextTier, stash, hold, holdUsed, shakes, nextShakeAt, gameMax, gameChain, challengeWon, stats, dice, bag, powers, balls } = game);
}

// Undo puts these back too, so they are saved together.
function saveRecords() {
  for (const [key, value] of Object.entries({ best, goldens, supernovas, chain: bestChain })) localStorage.setItem('mm.' + key, String(value));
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
  if (!over || !lastDrop) return;
  over = false;
  $('overModal').classList.add('hidden');
  dropFocus();
  takeBack();
  dangerGraceUntil = now + UNDO_GRACE;
}

function takeBack() {
  load(lastDrop);
  ({ best, goldens, supernovas, bestChain } = lastDrop);
  saveRecords();
  if (challenge !== lastDrop.challenge) setChallenge(lastDrop.challenge);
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

// The parts of a game that a save and an undo step have in common, made small for storage.
function pack(game) {
  const round = (v, k) => Math.round(v * k) / k;
  const packed = {
    ...game, bombs: game.powers[BOMB], rainbows: game.powers[RAINBOW],
    balls: game.balls.map((b) => [
      round(b.x, 100), round(b.y, 100), b.tier,
      round(b.x - b.px, 1e4), round(b.y - b.py, 1e4), round(b.angle % TAU, 100), round(Math.min(10, now - b.born), 100), round(b.r, 10),
    ]),
  };
  // Records and the replay have storage of their own.
  for (const key of ['powers', 'best', 'goldens', 'supernovas', 'bestChain', 'replay', 'challenge']) delete packed[key];
  return packed;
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
  if (!lastDrop) return null;
  const { best, goldens, supernovas, bestChain, challenge: dare } = lastDrop;
  return { ...pack(lastDrop), best, goldens, supernovas, bestChain, dare: dare && challengeQuery(dare), ...(lastDrop.replay === replay ? {} : { replay: lastDrop.replay }) };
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
    load(game);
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
