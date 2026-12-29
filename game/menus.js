'use strict';
// The start screen, and opening and closing panels.

function pauseGame() {
  paused = true;
  aiming = false;
  aimKeys.clear();
  dropFocus();
  save();
}

function showStart() {
  pauseGame();
  const hasGame = !over && (balls.length > 0 || score > 0);
  $('continueBtn').classList.toggle('hidden', !hasGame);
  $('playBtn').textContent = challenge ? (hasGame && inChallenge() ? 'Restart the challenge' : 'Take the challenge') : hasGame ? 'New game' : 'Play';
  $('playBtn').classList.toggle('primary', !hasGame);
  $('startBest').textContent = fmt(best);
  updateChallenge();
  $('goldLine').classList.toggle('hidden', !goldens);
  $('goldLine').querySelector('b').textContent = goldens;
  $('goldLine').setAttribute('aria-label', `Golden Yous made: ${goldens}`);
  $('chainLine').classList.toggle('hidden', bestChain < 2);
  $('chainLine').disabled = !replay;
  $('startChain').textContent = bestChain;
  updateMusicBtn();
  updateThemes();
  $('overModal').classList.add('hidden');
  $('startModal').classList.remove('hidden');
  drawStripOn($('startStrip'));
}

function startPlaying(fresh) {
  // On a slow connection the photos may still be loading; drawn faces stand in until they arrive.
  if (!faces.length) { resolveFaces(); buildSprites(); }
  if (fresh) newGame();
  dropFocus();
  $('startModal').classList.add('hidden');
  paused = false;
  lastT = performance.now();
  unlockAudio();
  syncMusic();
}

// Settings and the collection open over the game or the menu, and close back to where they came from.
let panel = null, panelFromMenu = false;
function openPanel(id) {
  if (panel) $(panel).classList.add('hidden');  // one panel leading to another keeps the way back
  else panelFromMenu = paused;
  panel = id;
  pauseGame();
  $('startModal').classList.add('hidden');
  $(id).classList.remove('hidden');
}

function closePanel() {
  $(panel).classList.add('hidden');
  panel = null;
  if (panelFromMenu) showStart();
  else startPlaying(false);
}

// As with the power buttons: a mouse or touch click gives up focus, so Enter closes the panel.
for (const id of ['settingsModal', 'collectionModal', 'awardsModal']) {
  $(id).addEventListener('click', (e) => { if (e.detail) dropFocus(); });
}

const openSettings = () => openPanel('settingsModal');
$('evo').addEventListener('click', (e) => openCollection(tappedFruit(e, strip)));
$('startStrip').addEventListener('click', (e) => openCollection(tappedFruit(e, $('startStrip'))));
$('prevFruit').addEventListener('click', () => showFruit(shownFruit - 1));
$('nextFruit').addEventListener('click', () => showFruit(shownFruit + 1));
$('collectionDone').addEventListener('click', closePanel);
$('settingsBtn').addEventListener('click', openSettings);
$('menuSettingsBtn').addEventListener('click', openSettings);
$('settingsDone').addEventListener('click', closePanel);
$('menuBtn').addEventListener('click', showStart);
$('overMenuBtn').addEventListener('click', showStart);
$('continueBtn').addEventListener('click', () => startPlaying(false));
$('playBtn').addEventListener('click', () => startPlaying(true));
for (const id of ['chainLine', 'overReplayBtn']) $(id).addEventListener('click', watchReplay);
$('replayView').addEventListener('click', leaveViewer);
$('pileBtn').addEventListener('click', inspectPile);
$('challengeBtn').addEventListener('click', sendChallenge);
$('awardsBtn').addEventListener('click', openAwards);
$('awardsDone').addEventListener('click', closePanel);
$('challengeClose').addEventListener('click', () => { setChallenge(null); showStart(); });
const tooSoon = () => performance.now() - overAt < OVER_GUARD;
$('overModal').addEventListener('click', (e) => { if (tooSoon()) { e.stopPropagation(); e.preventDefault(); dropFocus(); } }, true);
$('overUndoBtn').addEventListener('click', undoGameOver);
$('againBtn').addEventListener('click', () => startPlaying(true));
