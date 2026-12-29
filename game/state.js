'use strict';
// What the game is doing right now, and small helpers used everywhere.

const $ = (id) => document.getElementById(id);
const canvas = $('game');
const ctx = canvas.getContext('2d');
const stage = $('stage');
const nextCanvas = $('nextCanvas');
const strip = $('strip');

let ppu = 1, viewScale = 1, dpr = 1;
let faces = [], ownFaces = TIERS.map(() => null), cartoonFaces = TIERS.map(() => null), defaultFace = null;
let sprites = [];
let balls = [], particles = [], popups = [], rings = [];
let held = 0, nextTier = 0, aimX = W / 2, canDropAt = 0, aiming = false;
let score = 0, best = Number(localStorage.getItem('mm.best')) || 0;
let over = false, paused = false, dangerTime = 0, now = 0;
let soundOn = localStorage.getItem('mm.sound') !== '0';
let upright = localStorage.getItem('mm.upright') === '1';
let cartoon = localStorage.getItem('mm.artMode') === 'cartoon';
let maxSeen = Math.max(4, Number(localStorage.getItem('mm.maxSeen')) || 0);
let reveal = null, swallowTap = false;
let theme = THEMES[0];
// Before golden counting existed, having found the last fruit meant at least one.
let goldens = localStorage.getItem('mm.goldens') === null ? (maxSeen >= LAST ? 1 : 0) : Number(localStorage.getItem('mm.goldens')) || 0;
let openThemes = readList('mm.themes');
let shake = 0;
let chains = [];                       // reactions still going: { n, points, dropped, start, last }
let banner = null;                     // the result of the last chain, while it shows
let gameChain = 0, bestChain = Number(localStorage.getItem('mm.chain')) || 0;
let supernovas = Number(localStorage.getItem('mm.supernovas')) || 0;
let stats = freshStats(), played = 0;  // this game's numbers for the results; played is in seconds
let startBest = best;                  // the best score when this game began; null when unknown
let earned = readList('mm.achievements'), gameEarned = [];
let challenge = readChallenge(localStorage.getItem('mm.challenge')), challengeWon = 0;  // a friend's score to beat, with their fruit order
let inspecting = false;                // looking at the final pile
let alarm = false, dangerPeak = 0, safeTime = 0, overAt = 0;
let nova = null;                       // the shockwave crossing the jar
let slow = 0, glory = null;            // slow motion (seconds left) and light rays for the rarest chains
let nextId = 1, recent = [], mergeLog = [];  // the last few seconds, in case they become a replay
let replay = null, viewing = null;
let shakes = 0, nextShakeAt = FIRST_SHAKE, dangerGraceUntil = 0, gameMax = 0;
let musicOn = localStorage.getItem('mm.music') !== '0';
let shareFile = null;
let flash = 0;
let powers = { [BOMB]: 0, [RAINBOW]: 0 };
let stash = null;                      // the fruit set aside while a power is in hand
let hold = null, holdUsed = false;     // the hold slot allows one swap per drop
let undosLeft = UNDOS, lastDrop = null;  // lastDrop is only kept while an undo is left
let bag = [];
let seed = 1, dice = 1;                // which order the fruit come in, and how far along it this game is
let newBest = false;                   // this game has beaten the old best
let haptics = localStorage.getItem('mm.haptics') !== '0';
let calm = localStorage.getItem('mm.motion') ? localStorage.getItem('mm.motion') === 'reduced' : matchMedia('(prefers-reduced-motion: reduce)').matches;
const aimKeys = new Set();
let audio = null, speaker = null, lastThudAt = -1;  // speaker: everything goes through one limiter, so loud moments don't crackle
let lastNote = 0, singles = 0;

function readList(key) {
  try {
    const list = JSON.parse(localStorage.getItem(key));
    return Array.isArray(list) ? list.filter((v) => typeof v === 'string') : [];
  } catch (_) { return []; }
}

function readChallenge(text) {
  const found = /(?:^|[?&])beat=(\d{1,7})&seed=([0-9a-z]{1,6})(?:&|$)/.exec(text || '');
  return found ? { score: Number(found[1]), seed: parseInt(found[2], 36) } : null;
}

const fmt = (n) => n.toLocaleString('en-US');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const buzz = (pattern) => { if (haptics && navigator.vibrate) navigator.vibrate(pattern); };
// 0..1 blink for warnings and glows; holds steady when motion is reduced.
const blink = (rate) => (calm ? 1 : Math.abs(Math.sin(now * rate)));

// Fruit come from a shuffled bag that refills when empty, so no fruit stays away for long.
// Their order comes from the game's seed alone; bounces, sparks and the rest use Math.random and can't disturb it.
function fruitRandom() {
  dice = (dice + 0x6d2b79f5) | 0;
  let t = Math.imul(dice ^ (dice >>> 15), 1 | dice);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const newSeed = () => Math.floor(Math.random() * 0x7fffffff) + 1;

function fillBag() {
  if (bag.length) return;
  bag = BAG_COUNTS.flatMap((n, tier) => Array(n).fill(tier));
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(fruitRandom() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
}

function randTier() {
  fillBag();
  return bag.pop();
}

// The fruit after nextTier, without taking it out of the bag.
function peekTier() {
  fillBag();
  return bag[bag.length - 1];
}

function makeBall(tier, x, y) {
  const r = KINDS[tier].r;
  return { id: nextId++, tier, x, y, px: x, py: y, r, tr: r, angle: Math.random() * TAU, born: now, dead: false, sq: 0, sqv: 0, chain: null, readyAt: 0 };
}
