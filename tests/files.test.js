// Catches release mistakes: forgotten version numbers and files that aren't there.
const { test } = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), vm = require('vm');

const root = path.join(__dirname, '..'), read = (name) => fs.readFileSync(path.join(root, name), 'utf8');
const lists = vm.runInNewContext(`${read('sw.js')}; ({ CACHE, SHELL, EXTRAS })`, { self: { addEventListener() {} } });
const exists = (name) => fs.existsSync(path.join(root, name));

test('sw.js and index.html carry the same version', () => {
  const inPage = [...read('index.html').matchAll(/(?:src|href)="[^"]+\?v=(\d+)"/g)].map((m) => m[1]);
  const scripts = [...read('index.html').matchAll(/<script src=/g)].length;
  assert.equal(inPage.length, scripts + 1, 'every script and the style sheet have a version');
  assert.deepEqual(new Set(inPage), new Set([lists.CACHE.match(/v(\d+)$/)[1]]));
});

test('every file the page asks for exists and works offline', () => {
  const offline = [...lists.SHELL, ...lists.EXTRAS].map((name) => name.replace('./', ''));
  for (const [, name] of read('index.html').matchAll(/(?:src|href)="([^":#]+?)(?:\?[^"]*)?"/g)) {
    assert.ok(exists(name), `${name} is missing`);
    assert.ok(offline.includes(name), `${name} is not in the offline lists of sw.js`);
  }
});

test('every file of the game is on the page, with boot.js last', () => {
  const onPage = [...read('index.html').matchAll(/src="(game\/[^?"]+)/g)].map((m) => m[1]);
  assert.deepEqual([...onPage].sort(), fs.readdirSync(path.join(root, 'game')).map((name) => `game/${name}`).sort());
  assert.equal(onPage.at(-1), 'game/boot.js');
});

test('every file listed for offline use exists', () => {
  const optional = './face.jpg';  // one photo for every fruit without its own
  assert.deepEqual([...lists.SHELL, ...lists.EXTRAS].filter((name) => name !== optional && !exists(name)), []);
});

test('all 11 fruit have a photo and a drawing', () => {
  for (let i = 1; i <= 11; i++) for (const name of [`faces/${i}.jpg`, `cartoons/${i}.svg`]) assert.ok(exists(name), `${name} is missing`);
});

test('the app can be installed: its manifest and icons are in order', () => {
  const { icons, start_url: start } = JSON.parse(read('manifest.webmanifest'));
  assert.ok(start && icons.length);
  for (const { src } of icons) assert.ok(exists(src), `${src} is missing`);
});
