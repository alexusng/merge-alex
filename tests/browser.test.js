// The real page in Chrome: buttons, keys, screens, links and playing offline.
const { test, before, after, afterEach } = require('node:test'), assert = require('node:assert/strict');
const { openBrowser } = require('./lib/browser'), { savedGame, ladder, FULL_JAR } = require('./lib/states'), { moments, PROGRESS } = require('./lib/moments');

const G = '__mergeMe';
let page;
before(async () => { page = await openBrowser(); });
after(() => page.close());
afterEach(() => assert.deepEqual(page.errors.splice(0), [], 'errors on the page'));

const { jar, stickOverLine, lose } = moments(() => page);

test('playing with the keyboard', async () => {
  await page.open(jar());
  assert.ok(await page.shown('startModal'));
  await page.key('Enter');
  assert.ok(!await page.shown('startModal'));
  const aim = () => page.run(`${G}.landing.x`), start = await aim();
  await page.key('ArrowRight', 400);
  const right = await aim();
  assert.ok(right > start + 40, `${start} to ${right}`);
  await page.key('ArrowLeft', 150);
  assert.ok(await aim() < right);
  const drops = await page.run(`${G}.results.stats.drops`);
  await page.key('Space');
  assert.equal(await page.run(`${G}.results.stats.drops`), drops + 1);
  await page.key('Escape');
  assert.ok(await page.shown('startModal'));
});

test('Space after clicking a button drops the fruit instead of pressing the button again', async () => {
  await page.open(jar());
  await page.key('Enter');
  await page.click('#holdBtn');
  const [held, drops] = await page.run(`[${G}.hold, ${G}.results.stats.drops]`);
  await page.key('Space');
  assert.deepEqual(await page.run(`[${G}.hold, ${G}.results.stats.drops]`), [held, drops + 1]);
});

test('settings work, are remembered and return to where you were', async () => {
  await page.open(jar());
  await page.click('#menuSettingsBtn');
  await page.click('#motionBtn');
  assert.ok(await page.run(`document.body.classList.contains('calm')`));
  await page.key('Escape');
  assert.ok(await page.shown('startModal'), 'back in the menu');
  await page.key('Enter');
  await page.click('#settingsBtn');
  assert.ok(await page.shown('settingsModal'));
  await page.click('#settingsDone');
  assert.ok(!await page.shown('settingsModal') && !await page.shown('startModal'), 'back in the game');
  await page.reload();
  assert.ok(await page.run(`document.body.classList.contains('calm')`));
});

test('collection and achievements: open, step through, and back to where you were', async () => {
  await page.open(jar());
  await page.click('#startStrip');
  assert.equal(await page.run(`document.querySelectorAll('#fruitGrid button').length`), 12);
  assert.equal(await page.run(`document.querySelectorAll('#fruitGrid canvas').length`), 9, 'pictures only of fruit found so far');
  await page.click('#fruitGrid button:last-child');
  assert.equal(await page.text('fruitName'), 'Secret achievement');
  await page.click('#awardsBtn');
  assert.ok(await page.shown('awardsModal') && !await page.shown('collectionModal'));
  assert.equal(await page.run(`document.querySelectorAll('#awardList .award').length`), 6);
  await page.click('#awardsDone');
  assert.ok(await page.shown('startModal') && !await page.shown('awardsModal'), 'back in the menu');
  await page.key('Enter');
  await page.click('#evo');
  await page.click('#awardsBtn');
  await page.key('Escape');
  assert.ok(!await page.shown('awardsModal') && !await page.shown('startModal'), 'back in the game');
});

test('the game is saved when the page closes, and a paused game is not lost', async () => {
  await page.open(jar());
  await page.key('Enter');
  await page.run(`${G}.setAim(60); ${G}.drop(); ${G}.fastForward(2)`);
  await page.key('Escape');
  const state = () => page.run(`${G}.score + '/' + ${G}.balls.map((b) => b.tier)`), before = await state();
  await page.sleep(3300);
  await page.reload();
  assert.equal(await state(), before);
});

test('countdown, then results, then undo brings the game back once', async () => {
  await page.open({ ...PROGRESS, 'mm.state': savedGame({ balls: FULL_JAR }) });
  await page.key('Enter');
  await stickOverLine();
  await page.run(`${G}.setAim(390); ${G}.drop()`);
  await page.until(`${G}.danger.alarm`);
  await page.click('#shakeBtn');
  assert.equal(await page.run(`${G}.shakes`), 0, 'tools work during the countdown');
  await page.until(`${G}.over`, 12000);
  await page.key('Enter');
  assert.ok(await page.run(`${G}.over`), 'a hasty Enter does not skip the results');
  await page.sleep(700);
  await page.click('#overUndoBtn');
  assert.ok(!await page.run(`${G}.over`) && !await page.shown('overModal'));
  await page.until(`${G}.over`, 12000);
  await page.sleep(700);
  assert.ok(!await page.shown('overUndoBtn'));
  await page.click('#againBtn');
  assert.deepEqual(await page.run(`[${G}.over, ${G}.score]`), [false, 0]);
});

test('results: new best, awards, the final pile and the best chain', async () => {
  const replay = JSON.stringify({ n: 6, points: 350, dropped: true, frames: [[0, 1, 3, 1000, 5000, 390, 0], [50, 1, 3, 1000, 5000, 390, 0]], merges: [] });
  await lose({ score: 3842, newBest: true, startBest: 3214, played: 757, gameEarned: ['chain'], undosLeft: 0, nextShakeAt: 4500 },
    { 'mm.best': '3842', 'mm.chain': '6', 'mm.achievements': '["chain"]', 'mm.replay': replay });
  assert.equal(await page.text('overTitle'), 'New personal best!');
  const score = await page.run(`${G}.score`);
  assert.equal(await page.text('finalBest'), `+${(score - 3214).toLocaleString('en-US')} above your previous best`);
  assert.match(await page.text('overAwards'), /Chain Master/);
  await page.click('#pileBtn');
  assert.ok(await page.run(`${G}.results.inspecting`));
  await page.key('Enter');
  assert.ok(await page.shown('overModal'));
  await page.click('#overReplayBtn');
  assert.ok(await page.run(`${G}.chain.viewing`));
  await page.key('Escape');
  assert.ok(!await page.run(`${G}.chain.viewing`) && await page.shown('overModal'));
});

test('a challenge: send it, open it, win it', async () => {
  await lose({ undosLeft: 0 });
  await page.run(`Object.defineProperty(navigator, 'share', { value: (d) => { window.sent = d; return Promise.resolve(); } }); 0`);
  await page.click('#challengeBtn');
  const { url } = await page.run('sent');
  assert.equal(url, `${page.site}?beat=${await page.run(`${G}.score`)}&seed=${await page.run(`${G}.seed.toString(36)`)}`);

  await page.open({}, { address: '?beat=30&seed=abc' });
  assert.equal(await page.text('challengeScore'), '30');
  assert.equal(await page.run('location.search'), '', 'a reload does not start it again');
  assert.equal(await page.text('playBtn'), 'Take the challenge');
  await page.key('Enter');
  await page.run(`for (let i = 0; i < 60 && ${G}.results.challenge; i++) { ${G}.setAim(200); ${G}.fastForward(0.6); ${G}.drop(); }`);
  assert.equal(await page.run(`${G}.results.challengeWon`), 30);
});

test('a challenge can be dismissed, and a nonsense link is ignored', async () => {
  await page.open({}, { address: '?beat=99999&seed=zz' });
  await page.click('#challengeClose');
  assert.equal(await page.run(`${G}.results.challenge`), null);
  await page.open({}, { address: '?beat=%3Cb%3E&seed=1' });
  assert.equal(await page.run(`${G}.results.challenge`), null);
});

test('a chain replay opens from the menu and ends by itself', async () => {
  await page.open({ ...PROGRESS, 'mm.state': savedGame({ balls: ladder(4) }) });
  await page.key('Enter');
  await page.run(`${G}.setAim(200); ${G}.drop(); ${G}.fastForward(4)`);
  await page.key('Escape');
  await page.click('#chainLine');
  assert.ok(await page.run(`${G}.chain.viewing`));
  await page.until(`!${G}.chain.viewing`, 14000);
  assert.ok(await page.shown('startModal'));
});

test('follows the reduced motion setting of the phone', async () => {
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await page.open(jar());
  assert.ok(await page.run(`document.body.classList.contains('calm')`));
  await page.send('Emulation.setEmulatedMedia', { features: [] });
});
