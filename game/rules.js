'use strict';
// Every number and table of the game: sizes, physics, points, themes, achievements.

const W = 400, H = 640;
const LEFT = 8, RIGHT = W - 8, FLOOR = H - 8;
const DANGER_Y = 118;
const JAR = { x: LEFT - 4, y: 30, w: RIGHT - LEFT + 8, h: FLOOR - 26 };
const JAR_CORNER = 28;
const GRAVITY = 1400;
const SUB = 1 / 240;
const ITER = 6;                  // collision passes per substep; fewer lets piled fruit overlap
const DANGER_LIMIT = 4;          // seconds the pile may stay over the line
const ALARM_FROM = 0.35;         // seconds over the line before the countdown shows, so a bounce doesn't set it off
const CLOSE_CALL_FROM = 0.6;     // seconds over the line that make an escape worth celebrating
const SAFE_FOR = 0.5;            // seconds back under the line that count as an escape
const OVER_GUARD = 600;          // ms the game over screen ignores taps meant for the jar
const LINE_ALPHA = 0.45;         // how visible the danger line is while the pile is well below it
const TAU = Math.PI * 2;
const SPRITE_PAD = FruitArt.PAD;

// Bounce tuning. Speeds are in pixels per physics substep (1/240 s).
const BOUNCE = 0.25;            // fruit vs fruit, 0 = dead stop, 1 = superball
const WALL_BOUNCE = 0.3;        // walls and floor
const BOUNCE_MIN_SPEED = 0.6;   // slower impacts don't bounce, so piles can settle
const FRICTION = 0.008;         // fruit rubbing on fruit; lower = slides and rolls off piles more
const FLOOR_FRICTION = 0.9993;  // lower = stops sooner on the floor
const AIR_DAMPING = 0.9997;     // general slowdown every substep; lower = everything stops sooner
const MERGE_POP = 0.4;          // shove neighbours get when two fruit merge
const MERGE_POP_PER_TIER = 0.06;
const MAX_POP = 1.1;
const MAX_UP_SPEED = 1.6;       // caps any upward launch (1.6 = about a 55px rise)
// Fruit leaning on a wall while sitting on another wall fruit get eased off it, so towers can't climb the glass.
const SLUMP_ACCEL = 0.7 * GRAVITY;
const SLUMP_TIME = 1.2;         // gives up after this if something blocks the way
const REST_SPEED = 0.05;        // slower than this (px per substep) gets damped so settled fruit don't tremble
const GLANCE = 0.12;            // fruit aren't perfect balls: bounces kick a little sideways

const MERGE_GAP = 2;            // matching fruit this close (px) merge without quite touching
const DROP_COOLDOWN = 0.35;     // seconds between drops

const FALLING_SPEED = 1;        // px per substep; the landing preview ignores fruit still dropping faster than this
const THUD_MIN_SPEED = 1.2;     // px per substep; softer landings are silent
const THUD_GAP = 0.06;          // seconds between landing sounds, so a pile doesn't rattle

const SQUASH_STIFFNESS = 300;   // how fast a squashed face springs back
const SQUASH_DAMPING = 14;      // lower = more jiggle
const CHAIN_BEAT = 0.15;        // a fruit made by a merge waits this long before merging again, so each step of a chain is seen and heard
const CHAIN_GAP = 1;            // seconds after its last merge until a chain is over
const DROP_REACH = 2;           // seconds a dropped fruit has to set something off
const MAX_MULT = 5;             // the nth merge of a chain scores n times its points, up to this
const RECORD_FROM = 3;          // shorter chains aren't announced as a record
const REPLAY_FROM = 4;          // chains this long are kept to watch again
const REPLAY_STEP = 0.05;       // seconds between recorded moments
const REPLAY_LEAD = 0.6;        // seconds shown before the chain starts
const REPLAY_MAX = 15;          // seconds
const GLORY_SECONDS = 2.2;      // rays and dimmed jar on the rarest chains
const SLOW_PACE = 0.35;         // how fast time runs in their slow motion
const REVEAL_SECONDS = 3;
const BOMB_FROM = 7;            // making a Peach earns a bomb
const RAINBOW_FROM = 8;         // making a Coconut earns a rainbow
const MAX_POWERS = 2;           // of each kind held at once
const UNDO_GRACE = 1.5;         // seconds to look around after undoing a lost game
const UNDOS = 1;                // per game
const BOMB_RADIUS = 120;        // small fruit inside this are destroyed, bigger ones blasted away
const BOMB_MAX_TIER = 3;        // Blueberry..Plum get destroyed
const NOVA_BONUS = 1000;        // points for merging two Golden Yous, on top of the merge itself
const NOVA_REACH = 760;         // px its shockwave travels: the whole jar
const NOVA_SPEED = 800;         // px per second
const FIRST_SHAKE = 500;        // points for the first jar shake
const SHAKE_EVERY = 1000;       // points for each one after that
const MAX_SHAKES = 3;
const AIM_SPEED = 340;          // px per second when aiming with the keyboard
const SAVE_VERSION = 2;         // saves without a version are from before v25

const bounceOff = (v, allowBounce) => (allowBounce && Math.abs(v) > BOUNCE_MIN_SPEED ? -v * WALL_BOUNCE : 0);

const TIERS = [
  { name: 'Blueberry',  r: 15,  color: '#4f63d8', light: '#8fa0ff', dark: '#28348a' },
  { name: 'Cherry',     r: 21,  color: '#e0233c', light: '#ff7184', dark: '#8a0f20' },
  { name: 'Lime',       r: 28,  color: '#7ccf3a', light: '#c4f28b', dark: '#3e7d14' },
  { name: 'Plum',       r: 35,  color: '#8e3fa8', light: '#c98ae0', dark: '#4e1b61' },
  { name: 'Orange',     r: 43,  color: '#ff9420', light: '#ffc47a', dark: '#b35a00' },
  { name: 'Apple',      r: 52,  color: '#e8433a', light: '#ff8f84', dark: '#8f1c15' },
  { name: 'Mango',      r: 62,  color: '#ffc23d', light: '#ffe49a', dark: '#c77d00' },
  { name: 'Peach',      r: 72,  color: '#ffab8a', light: '#ffd8c6', dark: '#c4603c' },
  { name: 'Coconut',    r: 84,  color: '#8a5a35', light: '#c08a5e', dark: '#4a2c14' },
  { name: 'Pineapple',  r: 97,  color: '#f2c93a', light: '#fff09a', dark: '#a87b00' },
  { name: 'Golden You', r: 112, color: '#f5c518', light: '#fff3a6', dark: '#9c7400' },
];
// Fruit size relative to the box is the main difficulty lever: bigger fruit leave less room to sort things out.
const FRUIT_SCALE = 1.10;
for (const t of TIERS) t.r = Math.round(t.r * FRUIT_SCALE);
const LAST = TIERS.length - 1;
const RAINBOW = TIERS.length, BOMB = TIERS.length + 1;
const KINDS = TIERS.concat([
  { name: 'Rainbow', r: Math.round(24 * FRUIT_SCALE), color: '#ff6fd8', light: '#ffffff', dark: '#7a3cff', special: 'rainbow' },
  { name: 'Bomb', r: Math.round(26 * FRUIT_SCALE), color: '#2b2f4a', light: '#6d7399', dark: '#11131f', special: 'bomb' },
]);
const isSpecial = (tier) => tier > LAST;
// Undo rewinds the game and every count and record in it, but never takes away what has been unlocked:
// discovered fruit, themes and achievements are for keeps.

// Each theme unlocks for good once its fruit has been made (goldens = that many Golden Yous, across all games).
// glass and edge colour the jar.
const THEMES = [
  { id: 'classic', name: 'Classic', tier: 0 },
  { id: 'orchard', name: 'Sunset Orchard', tier: 8, glass: 'rgba(22, 30, 58, 0.72)', edge: '#f3e3bd' },
  { id: 'reef', name: 'Coral Reef', tier: 9, glass: 'rgba(4, 26, 50, 0.74)', edge: '#8fe9ff' },
  { id: 'snow', name: 'Cozy Knit', tier: 10, glass: 'rgba(18, 24, 56, 0.76)', edge: '#ffffff' },
  { id: 'cosmic', name: 'Cosmic Groove', tier: 10, goldens: 3, glass: 'rgba(35, 16, 74, 0.84)', edge: '#ffc531' },
];
const NEXT_W = 80, NEXT_H = 44;  // the "Up next" picture, in CSS pixels
const dropY = (tier) => JAR.y + 8 + KINDS[tier].r;
const POINTS = TIERS.map((_, i) => ((i + 1) * (i + 2)) / 2);
// What a chain is called by its number of merges; the last entry covers everything longer.
const CHAIN_LEVELS = [null, null,
  { title: 'Double Merge!', color: '#ffb27a', size: 25 },
  { title: 'Triple Merge!', color: '#ffe08a', size: 29 },
  { title: 'MEGA MERGE!', color: '#ffc531', size: 34 },
  { title: 'LEGENDARY CHAIN!', color: '#ff9a5c', size: 36 },
  { title: 'UNREAL CHAIN!', size: 40 },  // coloured by levelColor
];
const chainLevel = (n) => CHAIN_LEVELS[Math.min(n, CHAIN_LEVELS.length - 1)];
const COUNT_WORDS = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
const FIRST_NOTE = 72, TOP_NOTE = 103;  // the range of the merge notes, as MIDI numbers
const GOLD = ['#fff3a6', '#ffd23f', '#f5b518'];
const GOLD_PARTY = [...GOLD, '#ffffff'];
const PARTY = ['#ff6f91', '#ffd23f', '#6fe3a1', '#6fc3ff', '#c49bff'];
const ACHIEVEMENTS = [
  { id: 'chain', name: 'Chain Master', how: 'Six merges in a single chain', done: () => bestChain >= 6 },
  { id: 'steel', name: 'Nerves of Steel', how: 'Escape with under half a second left', done: () => stats.tightest < 0.5 },
  { id: 'merges', name: 'Merge Machine', how: '250 merges in one game', done: () => stats.merges >= 250 },
  { id: 'score', name: 'High Scorer', how: '5,000 points in one game', done: () => Math.max(score, best) >= 5000 },
  { id: 'golden', name: 'Golden Touch', how: 'Make a Golden You', done: () => goldens > 0 },
  { id: 'nova', name: 'Golden Supernova', how: 'Merge two Golden Yous', done: () => supernovas > 0, secret: true },
];
const freshStats = () => ({ merges: 0, drops: 0, calls: 0, tightest: DANGER_LIMIT });
const BAG_COUNTS = [5, 4, 3, 2, 1];  // how many of each starting fruit are in a full bag
