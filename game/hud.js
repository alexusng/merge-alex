'use strict';
// The page around the jar: sizes, scores, tools, what comes next, the evolution bar and the sky.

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
  // The countdown strip ends just above the fruit waiting to be dropped, whatever room that leaves.
  const waitingTop = canvas.getBoundingClientRect().top - stage.getBoundingClientRect().top + (JAR.y + 8) * viewScale;
  $('countdown').style.setProperty('--height', `${clamp(waitingTop + 4, 16, 42)}px`);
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

function updateTools() {
  const badge = (id, count, on) => {
    $(id).classList.toggle('empty', !count);
    $(id).classList.toggle('on', !!on);
    $(id).querySelector('b').textContent = count > 1 ? count : '';
  };
  badge('bombBtn', powers[BOMB], stash !== null && held === BOMB);
  badge('rainbowBtn', powers[RAINBOW], stash !== null && held === RAINBOW);
  badge('undoBtn', lastDrop ? 1 : 0);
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

// How far this game has come, by its biggest fruit; moves the sky and the music on.
const STAGES = [5, 8, LAST];
const gameStage = () => STAGES.filter((t) => gameMax >= t).length;

// The sky gets later in the day as this game's biggest fruit grows.
let skyShown = -1;
function updateSky() {
  const layer = gameStage() + 1;
  if (layer === skyShown) return;
  skyShown = layer;
  document.querySelectorAll('#sky i').forEach((el, i) => el.classList.toggle('on', i + 1 === layer));
}

// Above the jar, so the pile stays in view while time runs out.
function updateCountdown() {
  const show = alarm && !viewing && dangerTime > 0, left = clamp(1 - dangerTime / DANGER_LIMIT, 0, 1);
  $('countdown').classList.toggle('hidden', !show);
  if (!show) return;
  $('countdown').style.setProperty('--left', left);
  $('countdownTime').textContent = `${(left * DANGER_LIMIT).toFixed(1)}s`;
}
