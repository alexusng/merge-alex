// Installing the game and playing without a connection.
const { test } = require('node:test'), assert = require('node:assert/strict');
const { openBrowser } = require('./lib/browser');

test('installs with an icon missing, then plays offline, themes and challenge links included', async () => {
  const page = await openBrowser();
  try {
    page.block('icon-512');
    await page.open({ 'mm.maxSeen': '10', 'mm.goldens': '3' });
    await page.run('navigator.serviceWorker.ready.then(() => 1)');
    await page.until('!!navigator.serviceWorker.controller');

    for (const link of ['?beat=30&seed=abc', '?beat=31&seed=abd', '?beat=32&seed=abe']) { await page.go(link); await page.ready(); }
    const stored = await page.run(`caches.keys().then((names) => Promise.all(names.map((n) => caches.open(n).then((c) => c.keys())))).then((all) => all.flat().map((r) => r.url))`);
    assert.deepEqual(stored.filter((url) => url.includes('beat=')), [], 'one stored page for all links');
    for (const theme of ['orchard', 'reef', 'snow', 'cosmic']) assert.ok(stored.some((url) => url.endsWith(`themes/${theme}.webp`)), theme);

    page.goOffline();
    await page.reload().catch(() => {});  // the blank page itself needs the connection
    await page.go('');
    await page.ready();
    assert.equal(await page.run(`getComputedStyle(document.getElementById('tools')).display`), 'flex', 'styles are there');
    await page.go('?beat=77&seed=abc');
    await page.ready();
    assert.equal(await page.text('challengeScore'), '77');
    assert.deepEqual(page.errors, []);
  } finally { await page.close(); }
});
