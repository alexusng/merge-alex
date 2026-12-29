// Did a clean-up change anything you can see or hear? Plays the same moments in an older version and in this folder,
// with time and chance under control, and compares every picture and every note.
//   node tests/compare.js            against the last commit
//   node tests/compare.js 09da819    against any other commit
const { execFileSync } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const { openBrowser } = require('./lib/browser'), { savedGame, ladder, TWO_PINEAPPLES, TWO_GOLDENS, SMALL_FRUIT, FULL_JAR } = require('./lib/states');

const root = path.join(__dirname, '..'), commit = process.argv[2] || 'HEAD';

// Time moves only when playOn() is called, and chance is the same every run.
const CONTROL = `(() => {
  let clock = 0, seed = 1, next = null;
  Math.random = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
  performance.now = () => clock;
  window.requestAnimationFrame = (f) => { next = f; return 1; };
  window.restart = () => { seed = 1; };
  window.notes = [];
  const start = OscillatorNode.prototype.start, set = AudioParam.prototype.setValueAtTime, ramp = AudioParam.prototype.exponentialRampToValueAtTime;
  Object.defineProperty(BaseAudioContext.prototype, 'currentTime', { get: () => clock / 1000 });
  const log = (...x) => notes.push(x.map((v) => (typeof v === 'number' ? +v.toFixed(4) : v)).join(' '));
  OscillatorNode.prototype.start = function (t = 0) { log('start', this.type, this.frequency.value, t); return start.call(this, 0); };
  AudioParam.prototype.setValueAtTime = function (v, t) { log('set', v, t); return this; };
  AudioParam.prototype.exponentialRampToValueAtTime = function (v, t) { log('ramp', v, t); return this; };
  const print = (canvas) => {
    if (!canvas.width || !canvas.height) return 0;
    const px = new Uint32Array(canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data.buffer);
    let h = 2166136261;
    for (let i = 0; i < px.length; i++) h = Math.imul(h ^ px[i], 16777619);
    return h >>> 0;
  };
  // A fingerprint of every canvas on the page after every few frames.
  window.playOn = (count, every) => {
    const prints = [];
    for (let i = 1; i <= count; i++) {
      clock += 1000 / 60;
      const f = next;
      next = null;
      f(clock);
      if (i % every === 0) prints.push([...document.querySelectorAll('canvas')].map(print).join());
    }
    return prints;
  };
})();`;

const G = '__mergeMe', COLLECTION = { 'mm.maxSeen': '10', 'mm.goldens': '4', 'mm.achievements': '["nova"]', 'mm.supernovas': '1' };
const MOMENTS = [
  { name: 'first Golden You', balls: TWO_PINEAPPLES, storage: { 'mm.maxSeen': '9' }, count: 420 },
  { name: 'Golden You, then the jar at rest', balls: [...TWO_PINEAPPLES, ...SMALL_FRUIT], storage: { 'mm.maxSeen': '10', 'mm.goldens': '4' }, count: 480 },
  { name: 'Golden Supernova', balls: [...TWO_GOLDENS, ...SMALL_FRUIT], storage: { 'mm.maxSeen': '10', 'mm.goldens': '4' }, count: 420 },
  { name: 'Golden Supernova, gentle effects', balls: [...TWO_GOLDENS, ...SMALL_FRUIT], storage: { 'mm.maxSeen': '10', 'mm.goldens': '4', 'mm.motion': 'reduced' }, count: 240 },
  { name: 'chain of 6', balls: ladder(6), act: `${G}.setAim(200); ${G}.drop()`, count: 420 },
  { name: 'chain of 5 with drawn faces', balls: ladder(5), storage: { 'mm.art': 'cartoon' }, act: `${G}.setAim(200); ${G}.drop()`, count: 300 },
  { name: 'bomb', balls: [[200, 600, 3], ...SMALL_FRUIT, [90, 555, 7]], act: `${G}.bomb(); ${G}.setAim(240); ${G}.drop()`, count: 180 },
  { name: 'rainbow and shake', balls: SMALL_FRUIT, more: { rainbows: 1 }, act: `${G}.useShake(); ${G}.rainbow(); ${G}.setAim(300); ${G}.drop()`, count: 180 },
  { name: 'countdown and close call', balls: [[110, 130, 3], [200, 600, 6]], hold: 110, count: 300 },
  { name: 'losing with a new best score', balls: [[110, 130, 3], [200, 600, 6]], storage: { 'mm.best': '700' }, more: { newBest: true, startBest: 700 }, hold: 999, count: 260 },
  { name: 'losing from a full jar', balls: FULL_JAR, hold: 999, count: 260 },
  { name: 'collection', balls: [], storage: COLLECTION, after: `document.getElementById('evo').click()`, count: 6 },
];

// Everything seen and heard in one moment.
async function record(page, { balls, storage, more, act = '', hold = 0, after = '', count }) {
  await page.open({ 'mm.maxSeen': '8', 'mm.best': '9120', 'mm.music': '0', 'mm.goldens': '0', ...storage, 'mm.state': savedGame({ balls, ...more }) });
  await page.until(`performance.getEntriesByType('resource').filter((r) => /(faces|cartoons)\\//.test(r.name)).length >= 22`);
  await page.sleep(400);  // faces are drawn onto the fruit after they arrive
  await page.click('#continueBtn');
  await page.run(`restart(); notes.length = 0; ${act}; 0`);
  const stuck = `(() => { const b = ${G}.balls.find((b) => b.tier === 3); if (b) Object.assign(b, { x: 110, px: 110, y: 130, py: 130, born: -10 }); })()`;
  const seen = [];
  for (let done = 0; done < count; done += 2) {
    if (done < hold) await page.run(stuck);
    seen.push(...await page.run('playOn(2, 2)'));
  }
  if (after) { await page.run(`${after}; 0`); seen.push(...await page.run('playOn(2, 1)')); }
  return { seen, heard: await page.run('notes'), saved: await page.run(`({ score: ${G}.score, over: ${G}.over, goldens: ${G}.golden.goldens, supernovas: ${G}.golden.supernovas, chain: ${G}.chain.best })`) };
}

async function recordAll(folder) {
  const page = await openBrowser({ root: folder });
  try {
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: CONTROL });
    const all = [];
    for (const moment of MOMENTS) all.push(await record(page, moment));
    if (page.errors.length) throw new Error(page.errors.join('\n'));
    return all;
  } finally { await page.close(); }
}

(async () => {
  const older = fs.mkdtempSync(path.join(os.tmpdir(), 'merge-me-older-'));
  try {
    const archive = execFileSync('git', ['archive', commit], { cwd: root, maxBuffer: 1 << 28 });
    execFileSync('tar', ['-x', '-C', older], { input: archive });
    const [was, is] = await Promise.all([recordAll(older), recordAll(root)]);
    let different = 0;
    MOMENTS.forEach(({ name }, i) => {
      const picture = was[i].seen.findIndex((p, k) => p !== is[i].seen[k]), note = was[i].heard.findIndex((n, k) => n !== is[i].heard[k]);
      const problems = [
        picture >= 0 && `pictures differ from frame ${picture * 2 + 2}`,
        (note >= 0 || was[i].heard.length !== is[i].heard.length) && `sounds differ (${was[i].heard.length} and ${is[i].heard.length} notes)`,
        JSON.stringify(was[i].saved) !== JSON.stringify(is[i].saved) && `results differ: ${JSON.stringify(was[i].saved)} and ${JSON.stringify(is[i].saved)}`,
      ].filter(Boolean);
      different += problems.length > 0;
      console.log(problems.length ? `DIFFERENT  ${name}: ${problems.join('; ')}` : `same       ${name} (${new Set(is[i].seen).size} different pictures, ${is[i].heard.length} sound events)`);
    });
    process.exitCode = different ? 1 : 0;
  } finally { fs.rmSync(older, { recursive: true, force: true }); }
})();
