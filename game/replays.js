'use strict';
// Recording and showing the longest chain, and looking at the final pile.

// Notes where every fruit is a few times a second, keeping only what a running chain could still need.
function record() {
  if (recent.length && now - recent[recent.length - 1].at < REPLAY_STEP) return;
  recent.push({ at: now, data: balls.flatMap((b) => [b.id, b.tier, Math.round(b.x * 10), Math.round(b.y * 10), Math.round(b.r * 10), Math.round(b.angle * 50)]) });
  const from = Math.max(now - REPLAY_MAX, Math.min(now - 1.5, ...chains.map((c) => c.start - REPLAY_LEAD)));
  while (recent[0].at < from) recent.shift();
  while (mergeLog.length && mergeLog[0].at < from) mergeLog.shift();
}

function keepReplay(c) {
  const from = Math.max(c.start - REPLAY_LEAD, now - REPLAY_MAX);
  const ms = (at) => Math.round((at - from) * 1000);
  storeReplay({
    n: c.n, points: c.points, dropped: c.dropped,
    frames: recent.filter((f) => f.at >= from).map((f) => [ms(f.at), ...f.data]),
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
