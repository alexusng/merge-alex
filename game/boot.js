'use strict';
// Starts everything. The only file that has to come last.

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    save();
    if (audio) audio.suspend();
  } else if (audio && soundOn) {
    audio.resume();
  }
});
window.addEventListener('pagehide', save);
setInterval(() => { if (!paused) save(); }, 3000);  // pausing has already saved
window.addEventListener('resize', resize);
// iOS applies the notch and home bar padding after load without a window resize.
new ResizeObserver(resize).observe(stage);

updateSoundBtn();
unlockThemes();
setTheme(THEMES.find((th) => th.id === localStorage.getItem('mm.theme') && isUnlocked(th)) || THEMES[0]);
updateArtBtn();
updateUprightBtn();
updateHapticBtn();
updateMotionBtn();
resize();
loadReplay();
const dare = readChallenge(location.search);
if (dare) {
  setChallenge(dare);
  history.replaceState(null, '', location.pathname);
}
seed = dice = newSeed();
if (!restore()) {
  held = randTier();
  nextTier = randTier();
}
checkAchievements(false);
updateHud();
updateTools();
showStart();
initFaces();
requestAnimationFrame(frame);

window.__mergeMe = {
  get balls() { return balls; }, get score() { return score; }, get over() { return over; },
  drop, newGame, setAim: (x) => { aimX = x; },
  play: () => startPlaying(false),
  shareImage: () => buildShareFile(),
  get shakes() { return shakes; }, useShake,
  get chain() { return { game: gameChain, best: bestChain, running: chains.map((c) => c.n), banner, replay, viewing: !!viewing }; }, watchReplay,
  get seed() { return seed; }, get openThemes() { return openThemes; },
  get results() { return { stats, played, startBest, earned, gameEarned, challenge, challengeWon, inspecting }; },
  get danger() { return { time: dangerTime, alarm, peak: dangerPeak }; }, undoGameOver,
  get golden() { return { goldens, supernovas, nova, slow, glory }; },
  get powers() { return { bomb: powers[BOMB], rainbow: powers[RAINBOW] }; }, get hold() { return hold; },
  bomb: () => arm(BOMB), rainbow: () => arm(RAINBOW), swapHold, undo,
  get held() { return held; }, get landing() { return findLanding(); }, get next() { return nextTier; }, get peek() { return peekTier(); },
  fastForward(seconds) {
    for (let i = 0; i < seconds / SUB && !over; i++) { now += SUB; step(SUB); afterSteps(SUB); }
    reveal = null;
  },
};
