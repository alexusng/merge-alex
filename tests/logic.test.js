// The rules of the game and what it saves, without a browser.
const { test, describe } = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const { start } = require('./lib/sim'), { savedGame, ladder, TWO_PINEAPPLES, TWO_GOLDENS } = require('./lib/states');

const BOMB = 12, RAINBOW = 11;
const load = (balls, storage = {}, more = {}) => start({ 'mm.state': savedGame({ balls, ...more }), ...storage });
// A new game refuses drops for its first moment.
function newGame(game) { game.newGame(); game.fastForward(0.5); }
const reload = (game) => { game.save(); return start(game.storage, { seed: 77 }); };
const put = (game, fruit) => { for (const [x, y, tier] of fruit) game.put(tier, x, y); };
const sizes = (game) => [...game.balls].map((b) => b.tier);
function dropAt(game, x, seconds = 0) { game.setAim(x); game.drop(); game.fastForward(seconds); }

// Drops a Blueberry on a ladder, for a chain of n merges.
function chain(n, storage, more) {
  const game = load(ladder(n), storage, more);
  dropAt(game, 200, 4);
  return game;
}

// Keeps one fruit over the line for some seconds.
function holdOverLine(game, seconds) {
  const fruit = game.balls.find((b) => b.held) || Object.assign(game.put(4, 60, 120), { held: true });
  for (let i = 0; i < seconds * 240 && !game.over; i++) {
    Object.assign(fruit, { x: 60, px: 60, y: 120, py: 120, born: -10 });
    game.fastForward(1 / 240);
  }
  return fruit;
}

describe('chains', () => {
  for (const n of [2, 3, 4, 5, 6]) {
    test(`one drop that sets off ${n} merges is a chain of ${n}`, () => assert.equal(chain(n).chain.game, n));
  }

  test('later merges in a chain are worth more', () => {
    const gained = [2, 3, 4, 5].map((n) => chain(n).score - 812);
    const steps = gained.slice(1).map((g, i) => g - gained[i]);
    assert.ok(steps.every((s, i) => s > 0 && (!i || s > steps[i - 1])), gained.join());
  });

  test('two quick separate drops are not a chain', () => {
    const game = load([[60, 600, 0], [340, 590, 1]]);
    dropAt(game, 60, 0.4);
    dropAt(game, 340, 4);
    assert.equal(game.results.stats.merges, 2);
    assert.ok(game.chain.game < 2);
  });

  test('replays are kept from 4 merges on', () => {
    assert.equal(chain(3).chain.replay, null);
    assert.equal(chain(4).chain.replay.n, 4);
  });

  test('the replay shows every merge, closes by itself and leaves the game alone', () => {
    const game = chain(5);
    game.save();
    const saved = game.storage['mm.state'], before = game.everything, clock = game.clock;
    game.watchReplay();
    let most = 0;
    for (let i = 1; i < 4000 && game.chain.viewing; i++) {
      game.frame(i * 16.7);
      game.save();
      most = Math.max(most, game.chain.running[0] || 0);
    }
    assert.equal(most, 5);
    assert.equal(game.chain.viewing, false);
    assert.deepEqual([game.everything, game.clock, game.storage['mm.state']], [before, clock, saved]);
  });
});

describe('powers', () => {
  test('a bomb clears small fruit in reach, pushes big ones and spares the rest', () => {
    const game = load([[200, 600, 3], [320, 575, 6], [30, 620, 1]], {}, { score: 100 });
    dropAt(game, 390, 1);
    const farAway = game.balls.length;
    game.bomb();
    assert.equal(game.held, BOMB);
    dropAt(game, 200, 1.5);
    assert.ok(!game.balls.some((b) => b.tier === 3), 'the Plum is gone');
    assert.ok(game.balls.some((b) => b.tier === 6), 'the Mango stays');
    assert.ok(game.balls.some((b) => b.tier === 1 && b.x < 60), 'out of reach');
    assert.ok(game.balls.length < farAway);
    assert.equal(game.powers.bomb, 0);
    assert.ok(game.particles.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)));
  });

  test('a rainbow makes the fruit it touches one size bigger', () => {
    const game = load([[200, 600, 3]]);
    game.give(RAINBOW, 1);
    game.rainbow();
    dropAt(game, 200, 2);
    assert.deepEqual(sizes(game), [4]);
    assert.equal(game.powers.rainbow, 0);
  });

  test('choosing a power and putting it back keeps the fruit in hand', () => {
    const game = load([]), held = game.held;
    game.bomb();
    game.bomb();
    assert.deepEqual([game.held, game.powers.bomb], [held, 1]);
  });

  test('a shake is used up and moves the pile', () => {
    const game = load([[200, 600, 3]]), before = game.everything;
    game.useShake();
    game.fastForward(0.1);
    assert.equal(game.shakes, 0);
    assert.notEqual(game.everything, before);
    const after = game.everything;
    game.useShake();
    assert.equal(game.everything, after, 'none left');
  });

  test('the hold slot swaps once per drop', () => {
    const game = load([]);
    game.swapHold();
    assert.deepEqual([game.held, game.hold], [2, 0]);
    game.swapHold();
    assert.deepEqual([game.held, game.hold], [2, 0]);
    dropAt(game, 200, 1);
    const held = game.held;
    game.swapHold();
    assert.deepEqual([game.held, game.hold], [0, held]);
  });
});

describe('Golden You and Golden Supernova', () => {
  test('two Pineapples make a Golden You, counted for good', () => {
    const game = load(TWO_PINEAPPLES, { 'mm.goldens': '0' });
    game.fastForward(2);
    assert.deepEqual(sizes(game), [10]);
    assert.equal(game.golden.goldens, 1);
    assert.equal(reload(game).golden.goldens, 1);
  });

  test('two Golden Yous clear small fruit, keep big ones and give the bonus', () => {
    const game = load([...TWO_GOLDENS, [30, 600, 0], [350, 560, 5]]), before = game.score;
    game.fastForward(3);
    assert.deepEqual(sizes(game), [5]);
    assert.ok(game.score >= before + 1000);
    assert.equal(game.golden.supernovas, 1);
    assert.ok(game.balls.every((b) => b.x > 0 && b.x < 400 && b.y < 640), 'nothing is blown out of the jar');
    game.newGame();
    assert.equal(game.golden.supernovas, 1, 'a new game keeps the count');
  });

  test('undo in the middle of the shockwave takes it back', () => {
    const game = load([]);
    dropAt(game, 390);
    put(game, TWO_GOLDENS);
    game.fastForward(0.6);
    assert.equal(game.golden.supernovas, 1);
    game.undo();
    assert.deepEqual([game.golden.supernovas, game.golden.nova, game.storage['mm.supernovas']], [0, null, '0']);
  });
});

describe('danger', () => {
  test('a short bounce over the line raises no alarm, staying there does', () => {
    const game = load([]);
    holdOverLine(game, 0.3);
    assert.equal(game.danger.alarm, false);
    holdOverLine(game, 0.4);
    assert.equal(game.danger.alarm, true);
  });

  test('getting out late is a close call, getting out early is not', () => {
    for (const [seconds, expected] of [[1.6, true], [0.45, false]]) {
      const game = load([]), fruit = holdOverLine(game, seconds);
      fruit.y = fruit.py = 400;
      game.fastForward(1.3);
      assert.equal(game.danger.alarm, false);
      assert.equal(game.messages.includes('CLOSE CALL!'), expected, `${seconds}s`);
    }
  });

  test('the game ends after 4 seconds, not before', () => {
    const game = load([]);
    holdOverLine(game, 3.9);
    assert.equal(game.over, false);
    holdOverLine(game, 0.2);
    assert.equal(game.over, true);
  });

  test('losing in the middle of a chain settles it', () => {
    const game = load(ladder(3));
    dropAt(game, 200, 1);
    game.end();
    assert.deepEqual([...game.chain.running], []);
  });
});

describe('undo', () => {
  test('brings back everything the drop changed, records included', () => {
    const game = load(ladder(5), { 'mm.best': '812', 'mm.chain': '2' }), before = game.everything, next = game.peek;
    dropAt(game, 200, 4);
    assert.ok(game.score > 812 && game.chain.best === 5 && game.chain.replay);
    game.undo();
    assert.equal(game.everything, before);
    assert.equal(game.peek, next);
    assert.equal(game.chain.replay, null);
    assert.deepEqual(['best', 'chain', 'goldens', 'supernovas'].map((k) => game.storage['mm.' + k]), ['812', '2', '0', '0']);
  });

  test('works once per game', () => {
    const game = load([]);
    dropAt(game, 60, 0.6);
    game.undo();
    dropAt(game, 60, 0.6);
    const after = game.everything;
    game.undo();
    assert.equal(game.everything, after);
    game.newGame();
    assert.equal(game.undos, 1);
  });

  test('is still there after closing the app', () => {
    const game = load(ladder(5)), before = game.score;
    dropAt(game, 200, 4);
    const again = reload(game);
    assert.equal(again.score, game.score);
    again.undo();
    assert.deepEqual([again.score, again.balls.length, again.chain.best, again.chain.replay], [before, 5, 0, null]);
    assert.equal(reload(again).undos, 0, 'and stays used');
  });

  test('saves a lost game, once, with time to look before the countdown', () => {
    const game = load([]);
    dropAt(game, 300, 1);
    holdOverLine(game, 4.5);
    assert.equal(game.over, true);
    game.undoGameOver();
    assert.deepEqual([game.over, game.undos, game.danger.time], [false, 0, 0]);
    holdOverLine(game, 1.4);
    assert.equal(game.danger.time, 0, 'grace');
    holdOverLine(game, 5);
    assert.equal(game.over, true);
    game.undoGameOver();
    assert.equal(game.over, true);
    assert.equal(game.storage['mm.state'], undefined);
  });

  test('closing the app on the results screen keeps the unused undo', () => {
    const game = load([[200, 600, 3]]);
    dropAt(game, 390, 1);
    holdOverLine(game, 4.5);
    const again = start(game.storage);
    assert.deepEqual([again.over, again.undos, again.balls.length], [false, 0, 1]);
  });

  test('what a drop unlocked stays unlocked', () => {
    const game = load([], { 'mm.maxSeen': '10', 'mm.goldens': '2' });
    assert.ok(!game.openThemes.includes('cosmic'));
    dropAt(game, 390);
    put(game, TWO_PINEAPPLES);
    game.fastForward(2);
    game.undo();
    assert.equal(game.golden.goldens, 2);
    assert.ok(game.openThemes.includes('cosmic') && reload(game).openThemes.includes('cosmic'));
  });
});

describe('scores and achievements', () => {
  test('matching the best score is not a new best, beating it is', () => {
    const game = start({ 'mm.best': '100' });
    game.newGame();
    game.addScore(100, 1, 1, 1);
    assert.equal(game.newBest, false);
    game.addScore(1, 1, 1, 1);
    assert.equal(game.newBest, true);
    assert.equal(reload(game).newBest, true);
    game.newGame();
    assert.equal(game.newBest, false);
  });

  test('a six-merge chain earns Chain Master', () => {
    const game = chain(6);
    assert.ok(game.results.earned.includes('chain') && game.results.gameEarned.includes('chain'));
    assert.deepEqual([game.results.stats.merges, game.results.stats.drops], [6, 1]);
  });

  test('feats from before achievements existed are recognised quietly', () => {
    const game = start({ 'mm.chain': '7', 'mm.goldens': '2', 'mm.maxSeen': '10' });
    assert.equal(game.results.earned.join(), 'chain,golden');
    assert.deepEqual([game.results.gameEarned.length, game.messages.length], [0, 0]);
  });

  test('a player who had a Golden You before they were counted starts from one', () => {
    assert.equal(start({ 'mm.maxSeen': '10' }).golden.goldens, 1);
    assert.equal(start({ 'mm.maxSeen': '10', 'mm.goldens': '0' }).golden.goldens, 0);
  });
});

describe('order of the fruit', () => {
  const order = (link, seed) => {
    const game = start({ 'mm.challenge': link }, { seed });
    newGame(game);
    const fruit = [game.held, game.next];
    for (let i = 0; i < 14 && !game.over; i++) {
      dropAt(game, 30 + (i * seed * 37) % 340, 0.4);
      if (i === 7) { game.undo(); dropAt(game, 200, 0.4); }
      fruit.push(game.next);
    }
    return fruit.join();
  };

  test('a challenge gives everyone the same fruit, whatever happens in the jar', () => {
    assert.equal(order('beat=50&seed=abc', 5), order('beat=50&seed=abc', 99));
    assert.notEqual(order('beat=50&seed=abc', 5), order('beat=50&seed=abd', 5));
  });

  test('the two fruit shown always come next, also after a reload', () => {
    for (let seed = 1; seed <= 5; seed++) {
      let game = start({}, { seed });
      newGame(game);
      for (let i = 0; i < 40 && !game.over; i++) {
        if (i % 7 === 3) game.swapHold();
        if (i % 10 === 9) { game = reload(game); game.fastForward(0.5); }
        const { next, peek } = game;
        dropAt(game, 30 + (i * 83) % 340);
        assert.deepEqual([game.held, game.next], [next, peek], `seed ${seed}, drop ${i}`);
        game.fastForward(0.5);
      }
    }
  });

  test('only a game started for the challenge can win it', () => {
    const game = load([], { 'mm.challenge': 'beat=30&seed=abc' }, { score: 0 });
    game.addScore(35);
    assert.equal(game.results.challengeWon, 0);
    game.newGame();
    game.addScore(31);
    assert.deepEqual([game.results.challengeWon, game.results.challenge], [30, null]);
  });
});

describe('saved games', () => {
  test('a game in full motion comes back as it was', () => {
    const game = start();
    newGame(game);
    for (let i = 0; i < 12; i++) dropAt(game, 40 + (i * 83) % 320, i < 11 ? 0.6 : 0.2);
    game.setDanger(1.4);
    const again = reload(game);
    assert.equal(again.danger.time, 1.4);
    assert.equal(again.balls.length, game.balls.length);
    game.balls.forEach((a, i) => {
      const b = again.balls[i];
      for (const [name, was, is, within] of [['x', a.x, b.x, 0.01], ['y', a.y, b.y, 0.01], ['speed', a.y - a.py, b.y - b.py, 0.001], ['size', a.r, b.r, 0.06]]) {
        assert.ok(Math.abs(was - is) <= within, `${name} of fruit ${i}: ${was} became ${is}`);
      }
    });
  });

  test('saving again without playing changes nothing', () => {
    const game = reload(chain(5)), parsed = (g) => { g.save(); return JSON.parse(g.storage['mm.state']); };
    const first = parsed(game), second = parsed(start(game.storage));
    for (const s of [first, second]) delete s.played;
    assert.deepEqual(second, first);
  });

  test('a save made by v31 opens with its undo, replay and records', () => {
    const { storage, expected } = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/v31-save.json')));
    const game = start(storage);
    const seen = (g) => ({ score: g.score, tiers: sizes(g), best: g.chain.best, replay: g.chain.replay && g.chain.replay.n, goldens: g.golden.goldens, merges: g.results.stats.merges, held: g.held, next: g.next, peek: g.peek });
    assert.deepEqual(seen(game), expected.before);
    game.undo();
    assert.deepEqual(seen(game), expected.afterUndo);
  });

  test('a save from long ago opens', () => {
    const old = { score: 3000, held: 2, nextTier: 1, shakes: 1, nextShakeAt: 4000, gameMax: 7, bag: [1, 2], balls: [[100, 600, 3]] };
    const game = start({ 'mm.best': '3000', 'mm.state': JSON.stringify(old) });
    game.fastForward(1);
    assert.deepEqual([game.score, game.balls.length, game.newBest], [3000, 1, true]);
  });

  const good = JSON.parse(savedGame({ balls: [[100, 600, 2]] }));
  const damaged = {
    'cut-off save': { 'mm.state': '{"v":2,"sco' },
    'empty save': { 'mm.state': 'null' },
    'impossible fruit': { 'mm.state': JSON.stringify({ ...good, dangerTime: 'x', grace: 1e9, balls: [[null, 'a', 3, 1e9, null, 'q', -4, -1], [100, 600, 99, 0, 0, 0, 1, 1e9]] }) },
    'impossible numbers': { 'mm.state': JSON.stringify({ ...good, score: 'x', held: 99, shakes: 1e9, bag: 'x', stats: 7, dice: 'x' }), 'mm.best': 'x', 'mm.chain': '{}' },
    'empty undo': { 'mm.state': JSON.stringify({ ...good, undo: {} }) },
    'broken undo': { 'mm.state': JSON.stringify({ ...good, undo: { balls: [[null]], dare: '<b>', replay: { n: 5 } } }) },
    'broken replay': { 'mm.replay': JSON.stringify({ n: 5, points: 9, frames: [[0, 1, 99, 1, 1, 1, 1], [9]], merges: [] }) },
    'broken achievements and challenge': { 'mm.achievements': '{bad', 'mm.challenge': 'x' },
  };
  for (const [name, storage] of Object.entries(damaged)) {
    test(`damaged storage still gives a playable game: ${name}`, () => {
      const game = start(storage);
      game.fastForward(0.5);
      dropAt(game, 200, 1);
      game.undo();
      game.fastForward(0.5);
      dropAt(game, 200, 1);
      assert.ok(Number.isFinite(game.score) && game.balls.length > 0);
      for (const b of game.balls) assert.ok([b.x, b.y, b.px, b.py, b.r].every(Number.isFinite));
    });
  }
});

test('ten whole games run without anything going wrong', () => {
  for (let seed = 1; seed <= 10; seed++) {
    const game = start({}, { seed });
    newGame(game);
    let drops = 0;
    for (; drops < 400 && !game.over; drops++) {
      if (drops % 23 === 22) game.bomb();
      if (drops % 31 === 30) game.useShake();
      dropAt(game, 20 + (drops * 97 * seed) % 360, 0.5);
      for (const b of game.balls) {
        assert.ok(Number.isFinite(b.x + b.y), `seed ${seed}, drop ${drops}`);
        assert.ok(b.x > 0 && b.x < 400 && b.y < 640, `seed ${seed}, drop ${drops}: fruit outside the jar`);
      }
    }
    assert.ok(game.over && drops > 20, `seed ${seed} ended after ${drops} drops`);
  }
});
