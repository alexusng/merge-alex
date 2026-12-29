'use strict';
// The course of a game: drops, danger, achievements, the end, a new game.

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

// A fruit that has had time to settle and still reaches the danger line, or comes within margin px of it.
const nearLine = (b, margin = 0) => now - b.born > 1.2 && b.y - b.r < DANGER_Y + margin;

function checkDanger(dt) {
  const above = balls.some((b) => nearLine(b));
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
  if (lastDrop) store({ ...pack(lastDrop), undosLeft: 0, dangerTime: 0, grace: UNDO_GRACE });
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
