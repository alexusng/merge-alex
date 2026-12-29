'use strict';
// The fruit collection.

const NOVA_PAGE = TIERS.length;
let shownFruit = 0;

function showFruit(i) {
  shownFruit = clamp(i, 0, NOVA_PAGE);
  $('prevFruit').disabled = shownFruit === 0;
  $('nextFruit').disabled = shownFruit === NOVA_PAGE;
  document.querySelectorAll('#fruitGrid button').forEach((b, n) => b.classList.toggle('on', n === shownFruit));
  if (shownFruit === NOVA_PAGE) { showNova(); return; }
  const t = TIERS[shownFruit], known = shownFruit <= maxSeen;
  const g = sizeCanvas($('bigFruit'), 230);
  if (known && faces.length) {
    // Drawn fresh from the photo: the in-game pictures are too small to enlarge.
    for (const part of ['draw', 'light', 'props']) FruitArt[part](g, 115, 122, 82, t.name, faces[shownFruit]);
  } else drawUnknown(g, '?');
  const from = shownFruit > 0 ? TIERS[shownFruit - 1].name : '';
  $('fruitName').textContent = known ? t.name : 'Not discovered yet';
  $('fruitInfo').textContent = known
    ? (from ? `${from} + ${from} · ${POINTS[shownFruit]} points` : 'The smallest fruit')
    : (shownFruit === maxSeen + 1 ? `Merge ${from} + ${from} to discover it` : 'Keep merging to find out');
  if (known && shownFruit === LAST && goldens) $('fruitInfo').textContent += ` · made ${times(goldens)}`;
}

const times = (n) => (n === 1 ? 'once' : `${n} times`);

// The achievement sits after the last fruit. Its name shows once the player has a Golden You to aim it with.
function showNova() {
  const g = sizeCanvas($('bigFruit'), 230);
  const has = earned.includes('nova');
  if (has) drawNova(g, 115, 118, 105);
  else drawUnknown(g, '🏆');
  $('fruitName').textContent = has || maxSeen === LAST ? 'Golden Supernova' : 'Secret achievement';
  $('fruitInfo').textContent = has ? `Two Golden Yous merged${supernovas ? ` · ${times(supernovas)}` : ''}`
    : maxSeen === LAST ? `Merge two Golden Yous for +${NOVA_BONUS}` : 'Find the last fruit to learn more';
}

function drawUnknown(g, mark) {
  g.fillStyle = 'rgba(255, 255, 255, 0.07)';
  g.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  g.lineWidth = 3;
  g.setLineDash([9, 8]);
  g.beginPath(); g.arc(115, 122, 80, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = 'rgba(255, 255, 255, 0.45)';
  g.font = 'bold 80px ui-rounded, system-ui, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(mark, 115, 126);
}

// A button for one page of the collection: a small picture, or a mark while there is nothing to show.
function gridTile(page, label, mark, draw) {
  const btn = document.createElement('button');
  btn.setAttribute('aria-label', label);
  if (draw) {
    const cv = document.createElement('canvas');
    draw(sizeCanvas(cv, 44));
    btn.append(cv);
  } else btn.textContent = mark;
  btn.addEventListener('click', () => showFruit(page));
  return btn;
}

function openCollection(i) {
  openPanel('collectionModal');
  $('collectionCount').textContent = foundText();
  $('awardsBtn').querySelector('span').textContent = `Achievements ${earned.length}/${ACHIEVEMENTS.length}`;
  const hasNova = earned.includes('nova');
  const star = gridTile(NOVA_PAGE, hasNova ? 'Golden Supernova' : 'Achievement, not earned yet', '🏆', hasNova && ((g) => drawNova(g, 22, 22, 20)));
  star.classList.toggle('unearned', !hasNova);
  $('fruitGrid').replaceChildren(...TIERS.map((t, n) => {
    const known = n <= maxSeen;
    return gridTile(n, known ? t.name : 'Not discovered yet', '?', known && ((g) => blit(g, n, 22, 24, 15, 0)));
  }), star);
  showFruit(i);
}

// Opens on the fruit that was tapped, or on the latest one when the tap missed the strip.
function tappedFruit(e, cv) {
  const box = cv.getBoundingClientRect();
  if (!e.detail || e.clientY < box.top) return maxSeen;
  return clamp(Math.floor(((e.clientX - box.left) / box.width) * TIERS.length), 0, LAST);
}
