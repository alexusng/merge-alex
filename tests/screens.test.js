// Every screen on small and large phones and on a computer: nothing cut off, nothing overlapping.
const { test, before, after } = require('node:test'), assert = require('node:assert/strict');
const { openBrowser } = require('./lib/browser'), { moments } = require('./lib/moments'), { savedGame, FULL_JAR } = require('./lib/states');

let page;
before(async () => { page = await openBrowser(); });
after(() => page.close());
const { jar, lose, stickOverLine } = moments(() => page);

for (const [width, height] of [[320, 568], [390, 667], [390, 844], [1148, 800]]) {
  test(`every screen fits ${width}×${height}`, async () => {
    const small = { width, height };
    await lose({ newBest: false, startBest: 9120 }, { 'mm.chain': '6' }, small);
    assert.ok(await page.fits('.over'), 'results');
    await page.open({ ...jar(), 'mm.chain': '6', 'mm.goldens': '4', 'mm.maxSeen': '10' }, small);
    await page.run(`document.querySelector('.keys').style.display = 'none'; 0`);  // phones don't show the keyboard help
    assert.ok(await page.fits('.card.start'), 'menu');
    await page.click('#startStrip');
    assert.ok(await page.fits('#collectionModal .card'), 'collection');
    await page.key('Escape');
    await page.key('Enter');
    await page.run(`document.getElementById('score').textContent = '12,480'; document.getElementById('best').textContent = '24,310'; 0`);
    const overlaps = await page.run(`(() => {
      const boxes = [...document.querySelectorAll('header > *')].filter((e) => e.offsetWidth).map((e) => e.getBoundingClientRect());
      return boxes.some((a, i) => boxes.slice(i + 1).some((b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 5 && b.top < a.bottom - 5));
    })()`);
    assert.ok(!overlaps, 'top bar');
    assert.deepEqual(page.errors, []);
  });

  test(`the countdown leaves the jar and the scores in view at ${width}×${height}`, async () => {
    await page.open({ ...jar(), 'mm.state': savedGame({ balls: FULL_JAR }) }, { width, height });
    await page.key('Enter');
    await stickOverLine();
    await page.until(`!document.getElementById('countdown').classList.contains('hidden')`);
    const at = await page.run(`(() => {
      const box = (s) => document.querySelector(s).getBoundingClientRect(), canvas = box('#game'), strip = box('#countdown > div'), text = box('#countdown p');
      return { bottom: strip.bottom, waitingFruit: canvas.top + 38 * canvas.height / 640, top: strip.top, scores: box('#score').bottom, textFits: text.top >= strip.top && text.bottom <= strip.bottom };
    })()`);
    assert.ok(at.bottom <= at.waitingFruit + 1 && at.top >= at.scores && at.textFits, JSON.stringify(at));
  });
}
