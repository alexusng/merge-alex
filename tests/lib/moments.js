// Common starting points for browser tests. getPage returns the page from browser.js.
const { savedGame, FULL_JAR, SMALL_FRUIT } = require('./states');

const G = '__mergeMe', PROGRESS = { 'mm.maxSeen': '8', 'mm.best': '9120' };

function moments(getPage) {
  const jar = (more = {}) => ({ ...PROGRESS, 'mm.state': savedGame({ balls: SMALL_FRUIT, ...more }) });
  // Keeps one Plum over the line while window.stuck is set.
  const stickOverLine = () => getPage().run(`window.stuck = true; (function hold() {
    const b = ${G}.balls.find((b) => b.tier === 3);
    if (b && window.stuck) Object.assign(b, { x: 110, px: 110, y: 130, py: 130, born: -10 });
    requestAnimationFrame(hold);
  })(); 0`);
  async function lose(more = {}, storage = {}, options) {
    await getPage().open({ ...PROGRESS, 'mm.state': savedGame({ balls: FULL_JAR, score: 3120, nextShakeAt: 3500, ...more }), ...storage }, options);
    await getPage().key('Enter');
    await stickOverLine();
    await getPage().run(`${G}.setAim(390); ${G}.drop()`);
    await getPage().until(`${G}.over`, 12000);
    await getPage().sleep(700);
  }

  return { jar, stickOverLine, lose };
}

module.exports = { moments, PROGRESS };
