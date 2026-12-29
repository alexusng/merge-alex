// Runs the real game without a browser: drawing and sound do nothing, time only moves when a test says so.
const fs = require('fs'), path = require('path'), vm = require('vm');

const HOOK = 'window.__mergeMe = {';
const INSIDE = `${HOOK}
  save, addScore, frame, clearChains, endReplay, end: gameOver,
  get undos() { return undosLeft; }, get newBest() { return newBest; }, get gameMax() { return gameMax; },
  get particles() { return particles; }, get messages() { return popups.map((p) => p.text); }, get clock() { return now; },
  setDanger(v) { dangerTime = v; },
  give(power, n) { powers[power] = n; },
  put(tier, x, y) { const b = makeBall(tier, x, y); b.born = -10; balls.push(b); return b; },
  get everything() {
    return JSON.stringify({ score, best, held, nextTier, stash, hold, holdUsed, shakes, nextShakeAt, gameMax, gameChain, bestChain, goldens, supernovas, stats, bag, dice, powers, balls: balls.map((b) => [b.x, b.y, b.tier]) });
  },`;

function random(seed) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Stands in for any page element or canvas: every property is another one, every call returns one.
function anything() {
  const p = new Proxy(function () {}, {
    get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : p),
    set: () => true, apply: () => p, construct: () => p,
  });
  return p;
}

// storage: what the browser had saved. The returned game's `storage` is the live copy.
function start(storage = {}, { seed = 5, root = path.join(__dirname, '../..') } = {}) {
  const listed = [...fs.readFileSync(path.join(root, 'index.html'), 'utf8').matchAll(/<script src="([^?"]+)/g)].map((m) => m[1]);
  const files = listed.filter((name) => !['music.js', 'art.js'].includes(name)).map((name) => ({ name, source: fs.readFileSync(path.join(root, name), 'utf8') }));
  if (files.filter((f) => f.source.includes(HOOK)).length !== 1) throw new Error('the game no longer has its test hook');
  const store = { 'mm.sound': '0', 'mm.music': '0', ...storage };
  const math = Object.create(Math, { random: { value: random(seed) } });
  const element = anything(), nothing = () => {};
  const page = {
    Math: math, console, navigator: {}, location: { host: 'x', href: 'x', search: '', pathname: '/' }, history: { replaceState: nothing },
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } },
    document: {
      getElementById: () => element, createElement: () => element, querySelector: () => element, querySelectorAll: () => [], addEventListener: nothing,
      body: { dataset: {}, classList: { toggle: nothing, contains: () => true } }, documentElement: element, hidden: false,
    },
    getComputedStyle: () => ({ marginLeft: '14px', marginRight: '14px', marginTop: '-10px', marginBottom: '26px' }),
    performance: { now: () => 0 }, devicePixelRatio: 1, matchMedia: () => element,
    requestAnimationFrame: nothing, setTimeout: nothing, clearTimeout: nothing, setInterval: nothing, clearInterval: nothing, addEventListener: nothing,
    Image: nothing, Path2D: element, File: nothing, Blob: nothing, ResizeObserver: class { observe() {} },
    MergeMusic: { start: nothing, stop: nothing, set: nothing, golden: nothing, chordNote: (n) => n, hz: () => 440 },
    FruitArt: { PAD: 1.45, draw: nothing, light: nothing, props: nothing },
  };
  page.window = page.self = page.globalThis = page;
  vm.createContext(page);
  for (const { name, source } of files) vm.runInContext(source.replace(HOOK, INSIDE), page, { filename: name });
  const game = page.__mergeMe;
  game.storage = store;
  game.play();
  return game;
}

module.exports = { start };
