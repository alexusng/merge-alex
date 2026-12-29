'use strict';
// Aiming, dropping and the tool buttons, by touch, mouse and keyboard.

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
