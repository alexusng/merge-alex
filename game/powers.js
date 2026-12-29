'use strict';
// Bomb, rainbow, shake and the hold slot.

function earn(kind, text) {
  if (powers[kind] >= MAX_POWERS) return;
  powers[kind]++;
  announce(text, 1.8);
  updateTools();
}

const busy = () => over || paused || reveal;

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
  tone(90, 0, 0.4, 'triangle', 0.35);
  tone(60, 0.05, 0.5, 'sine', 0.3);
  buzz(80);
}
