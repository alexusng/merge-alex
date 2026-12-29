// Saved games to start tests from. A fruit is [x, y, size]; sizes run from 0 (Blueberry) to 10 (Golden You).
const RADIUS = [17, 23, 31, 39, 47, 57, 68, 79];

const savedGame = ({ balls = [], ...rest } = {}) => JSON.stringify({
  v: 2, score: 812, held: 0, nextTier: 1, hold: 2, shakes: 1, nextShakeAt: 1500, bombs: 1, rainbows: 0, gameMax: 7, bag: [2, 0],
  balls: balls.map((b) => [...b, 0, 0, 0, 10, 999]), ...rest,
});

// One fruit of each size on top of the next, smallest on top: a Blueberry dropped at x = 200 sets off a chain of `merges`.
function ladder(merges) {
  const balls = [];
  let y = 632;
  for (let size = merges - 1; size >= 0; size--) {
    y -= RADIUS[size];
    balls.push([200, y, size]);
    y -= RADIUS[size];
  }
  return balls;
}

module.exports = {
  savedGame, ladder,
  TWO_PINEAPPLES: [[115, 525, 9], [285, 365, 9]],
  TWO_GOLDENS: [[131, 509, 10], [269, 270, 10]],
  SMALL_FRUIT: [[290, 600, 0], [345, 590, 1], [320, 540, 2], [350, 480, 3], [290, 560, 1]],
  FULL_JAR: [[87, 553, 7], [312, 553, 7], [200, 430, 5], [80, 395, 6], [320, 395, 6], [200, 300, 6], [75, 262, 5], [325, 262, 5], [200, 190, 4], [110, 170, 3], [285, 165, 4]],
};
