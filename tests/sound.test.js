// The soundtrack and the loudest effects, rendered to numbers: nothing crackles, and the music follows the game.
const { test, before, after } = require('node:test'), assert = require('node:assert/strict');
const { openBrowser } = require('./lib/browser'), { savedGame, TWO_PINEAPPLES, TWO_GOLDENS } = require('./lib/states');

let page;
before(async () => { page = await openBrowser(); });
after(() => page.close());

test('the music grows with the game, tightens in danger, never clips, and the golden theme ends', async () => {
  await page.go('blank');
  await page.run(`new Promise((done) => { const s = document.createElement('script'); s.src = 'music.js'; s.onload = () => done(1); document.head.append(s); })`);
  // Renders the music while the game does what the plan says, a list of [second, action]; measures the same bars each time.
  const listen = (plan) => page.run(`(async () => {
    const RATE = 22050, LENGTH = 76, off = new OfflineAudioContext(1, RATE * LENGTH, RATE), plan = ${plan};
    let clock = 0, tick;
    const ctx = new Proxy(off, { get: (o, k) => (k === 'currentTime' ? clock : typeof o[k] === 'function' ? o[k].bind(o) : o[k]) });
    const realInterval = window.setInterval;
    window.setInterval = (f) => { tick = f; return 1; };
    MergeMusic.set(0, 0);
    MergeMusic.start(ctx, off.destination);
    window.setInterval = realInterval;
    const golden = [];
    let badSteps = 0;
    for (; clock < LENGTH - 1; clock += 0.06) {
      while (plan.length && plan[0][0] <= clock) plan.shift()[1]();
      tick();
      if (MergeMusic.info.golden) golden.push(clock);
      for (let k = 0, note = 71; k < 8; k++) {
        const next = MergeMusic.chordNote(note + 1);
        if (next <= note || next - note > 5) badSteps++;
        note = next;
      }
    }
    const data = (await off.startRendering()).getChannelData(0);
    MergeMusic.stop();
    const loudness = (from, to) => Math.sqrt(data.subarray(from * RATE, to * RATE).reduce((sum, v) => sum + v * v, 0) / ((to - from) * RATE));
    return { peak: data.reduce((m, v) => Math.max(m, Math.abs(v)), 0), apple: loudness(14, 22), coconut: loudness(25, 33), danger: loudness(37, 39), golden: [golden[0], golden.at(-1)], badSteps };
  })()`);
  const quiet = await listen('[]');
  const heard = await listen(`[[11, () => MergeMusic.set(1, 0)], [22, () => MergeMusic.set(2, 0)], [36, () => MergeMusic.set(2, 2)], [39, () => MergeMusic.set(2, 0)], [49, () => { MergeMusic.set(3, 0); MergeMusic.golden(); }]]`);
  const gain = Object.fromEntries(['apple', 'coconut', 'danger'].map((part) => [part, heard[part] / quiet[part]]));
  assert.ok(heard.peak > 0.02 && heard.peak < 0.9, `peak ${heard.peak}`);
  assert.ok(gain.apple > 1.03 && gain.coconut > gain.apple && gain.danger > gain.coconut * 1.25, `louder than the plain tune by ${JSON.stringify(gain)}`);
  assert.ok(heard.golden[0] >= 48.9 && heard.golden[1] < 75, `golden theme from ${heard.golden}`);
  assert.equal(heard.badSteps, 0, 'the notes of a chain always rise, in small steps');
});

for (const [name, balls, happened] of [['Golden You', TWO_PINEAPPLES, 'goldens === 1'], ['Golden Supernova', TWO_GOLDENS, 'supernovas === 1']]) {
  test(`the ${name} sound is loud but does not clip`, async () => {
    const { identifier } = await page.send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.AudioContext = function () { return (window.recording = new OfflineAudioContext(1, 44100 * 4, 44100)); };' });
    await page.open({ 'mm.maxSeen': '10', 'mm.goldens': '0', 'mm.music': '0', 'mm.state': savedGame({ balls, gameMax: 10 }) });
    await page.click('#continueBtn');
    await page.until(`__mergeMe.golden.${happened}`);
    const peak = await page.run('recording.startRendering().then((b) => b.getChannelData(0).reduce((m, v) => Math.max(m, Math.abs(v)), 0))');
    assert.ok(peak > 0.1 && peak < 1, `peak ${peak}`);
    await page.send('Page.removeScriptToEvaluateOnNewDocument', { identifier });
  });
}

test('music and sound can be switched off and on', async () => {
  await page.open({ 'mm.state': savedGame() });
  await page.click('#continueBtn');
  await page.until('MergeMusic.playing');
  await page.click('#settingsBtn');
  await page.click('#musicBtn');
  assert.equal(await page.run('MergeMusic.playing'), false);
  await page.click('#musicBtn');
  assert.equal(await page.run('MergeMusic.playing'), true);
  await page.click('#soundBtn');
  assert.equal(await page.run('MergeMusic.playing'), false);
});
