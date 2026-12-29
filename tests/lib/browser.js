// Serves the game and drives it in a real, invisible Chrome with an empty profile. Set CHROME to use another browser.
const { spawn } = require('child_process'), fs = require('fs'), http = require('http'), os = require('os'), path = require('path');

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
const KEYS = { Space: 32, Enter: 13, Escape: 27, ArrowLeft: 37, ArrowRight: 39 };

function findChrome() {
  const places = [
    process.env.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  ];
  const found = places.find((p) => p && fs.existsSync(p));
  if (!found) throw new Error('Chrome not found. Set CHROME to the path of a Chrome or Chromium program.');
  return found;
}

// block: part of an address the server should pretend not to have.
async function serve(root, trouble) {
  const server = http.createServer((req, res) => {
    const name = decodeURIComponent(req.url.split('?')[0]), file = path.join(root, name === '/' ? 'index.html' : name);
    if (name === '/blank') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end('<!doctype html>'); }
    if ((trouble.block && name.includes(trouble.block)) || !file.startsWith(root) || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'text/plain', 'cache-control': 'no-store' });
    res.end(fs.readFileSync(file));
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  return server;
}

async function openBrowser({ root = path.join(__dirname, '../..') } = {}) {
  const trouble = { block: '' }, server = await serve(path.resolve(root), trouble);
  const site = `http://127.0.0.1:${server.address().port}/`;
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'merge-me-test-'));
  const chrome = spawn(findChrome(), ['--headless=new', '--remote-debugging-pipe', '--no-first-run', '--no-default-browser-check', '--mute-audio', '--disable-gpu', '--disable-accelerated-2d-canvas', `--user-data-dir=${profile}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
  const exited = new Promise((done) => chrome.once('exit', done));

  const waiting = new Map(), errors = [];
  let id = 0, session, pending = '';
  chrome.stdio[4].setEncoding('utf8').on('data', (text) => {
    const messages = (pending + text).split('\0');
    pending = messages.pop();
    for (const m of messages.map((x) => JSON.parse(x))) {
      if (m.id) { waiting.get(m.id)(m); waiting.delete(m.id); }
      else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    }
  });
  const send = (method, params = {}) => new Promise((done, fail) => {
    waiting.set(++id, (m) => (m.error ? fail(new Error(`${method}: ${m.error.message}`)) : done(m.result)));
    chrome.stdio[3].write(JSON.stringify({ id, method, params, sessionId: session }) + '\0');
  });
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  session = (await send('Target.attachToTarget', { targetId, flatten: true })).sessionId;
  await Promise.all([send('Runtime.enable'), send('Page.enable')]);

  const page = {
    site, errors, send, sleep,
    block(part) { trouble.block = part; },
    async run(code) {
      const { result, exceptionDetails } = await send('Runtime.evaluate', { expression: code, returnByValue: true, awaitPromise: true });
      if (exceptionDetails) throw new Error(`${code}\n${exceptionDetails.exception?.description || exceptionDetails.text}`);
      return result.value;
    },
    // Waits until the code gives something true, and returns it.
    async until(code, ms = 8000) {
      for (const end = Date.now() + ms; Date.now() < end; await sleep(15)) {
        const value = await page.run(code);
        if (value) return value;
      }
      throw new Error(`Waited ${ms / 1000}s in vain for: ${code}`);
    },
    size: (width, height) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: false }),
    async go(address) {
      await send('Page.navigate', { url: site + address });
      await page.until(`location.href.startsWith(${JSON.stringify(site)}) && document.readyState === 'complete'`);
    },
    async ready() { await page.until('!!window.__mergeMe'); await sleep(300); },
    // Opens the game as someone with this storage would find it.
    async open(storage = {}, { width = 390, height = 844, address = '' } = {}) {
      await page.size(width, height);
      await page.go('blank');
      await page.run(`localStorage.clear(); Object.assign(localStorage, ${JSON.stringify(storage)}); 0`);
      await page.go(address);
      await page.ready();
    },
    async reload() { await page.go('blank'); await page.go(''); await page.ready(); },
    async key(code, hold = 40) {
      const text = { Enter: '\r', Space: ' ' }[code], key = { code, key: code === 'Space' ? ' ' : code, windowsVirtualKeyCode: KEYS[code] };
      await send('Input.dispatchKeyEvent', { type: 'keyDown', ...key, ...(text && { text }) });
      await sleep(hold);
      await send('Input.dispatchKeyEvent', { type: 'keyUp', ...key });
    },
    // A real click in the middle of the element, so anything covering it gets the click instead.
    async click(selector) {
      const at = await page.run(`(() => { const r = document.querySelector('${selector}').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
      for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, ...at, button: 'left', clickCount: 1 });
      await sleep(60);
    },
    text: (elementId) => page.run(`document.getElementById('${elementId}').textContent`),
    shown: (elementId) => page.run(`!document.getElementById('${elementId}').classList.contains('hidden')`),
    fits: (selector) => page.run(`(() => { const c = document.querySelector('${selector}'); return c.scrollHeight <= c.clientHeight; })()`),
    goOffline() { server.close(); server.closeAllConnections(); },
    async close() {
      server.close();
      server.closeAllConnections();
      chrome.kill();
      await exited;
      fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    },
  };
  return page;
}

module.exports = { openBrowser };
