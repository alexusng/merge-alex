'use strict';
// The results screen, achievements, challenges and the share picture.

function clock(seconds) {
  const s = Math.floor(seconds), two = (n) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}

function showResults() {
  $('overTitle').textContent = newBest ? 'New personal best!' : challengeWon ? 'Challenge beaten!' : 'Game over';
  $('overModal').classList.toggle('won', newBest || challengeWon > 0);
  $('finalScore').textContent = fmt(score);
  $('finalBest').textContent = !newBest ? `Best ${fmt(best)}${best > score ? ` · ${fmt(best - score)} short` : ' · you matched it!'}`
    : startBest > 0 ? `+${fmt(score - startBest)} above your previous best` : 'The score to beat from now on';
  $('finalChallenge').textContent = challengeWon ? `🎯 You beat the ${fmt(challengeWon)} challenge` : inChallenge() ? `🎯 ${fmt(challenge.score - score + 1)} more to win the challenge` : '';
  blit(sizeCanvas($('overFruit'), 34), gameMax, 17, 18, 13, 0);
  $('statFruit').textContent = TIERS[gameMax].name;
  $('statMerges').textContent = fmt(stats.merges);
  $('statChain').textContent = gameChain > 1 ? `${gameChain}×` : '–';
  $('statTime').textContent = clock(played);
  $('statDrops').textContent = fmt(stats.drops);
  $('statCalls').textContent = fmt(stats.calls);
  $('overAwards').replaceChildren(...ACHIEVEMENTS.filter((a) => gameEarned.includes(a.id)).map((a) => awardRow(a, true)));
  $('overAwardBox').classList.toggle('hidden', !gameEarned.length);
  $('overReplayBtn').classList.toggle('hidden', !replay);
  $('overUndoBtn').classList.toggle('hidden', !lastDrop);
  $('againBtn').classList.toggle('primary', !lastDrop);
  $('challengeBtn').querySelector('span').textContent = 'Challenge';
  $('overModal').classList.remove('hidden');
  $('overModal').querySelector('.card').scrollTop = 0;
}

function awardRow(a, has) {
  const row = document.createElement('div'), text = document.createElement('div');
  const name = document.createElement('b'), how = document.createElement('small');
  const hidden = a.secret && !has && maxSeen < LAST;
  row.className = has ? 'award' : 'award locked';
  name.textContent = hidden ? 'Secret achievement' : a.name;
  how.textContent = hidden ? 'Find the last fruit to learn more' : a.how;
  text.append(name, how);
  const icon = document.createElement('i');
  icon.textContent = has ? '🏆' : '🔒';
  row.append(icon, text);
  return row;
}

function openAwards() {
  $('awardCount').textContent = `${earned.length} / ${ACHIEVEMENTS.length} earned`;
  $('awardList').replaceChildren(...ACHIEVEMENTS.map((a) => awardRow(a, earned.includes(a.id))));
  openPanel('awardsModal');
}

// Sends a link that carries this score; opening it shows the friend what to beat.
async function sendChallenge() {
  const url = `${location.origin}${location.pathname}?${challengeQuery({ score, seed })}`;
  const text = `I scored ${fmt(score)} in Merge Me. Can you beat me with the same fruit?`;
  try {
    if (navigator.share) { await navigator.share({ text, url }); return; }
    await navigator.clipboard.writeText(`${text} ${url}`);
    $('challengeBtn').querySelector('span').textContent = 'Link copied';
  } catch (_) { /* share sheet dismissed, or no clipboard access */ }
}

function setChallenge(next) {
  challenge = next;
  localStorage.setItem('mm.challenge', next ? challengeQuery(next) : '');
}

const challengeQuery = (c) => `beat=${c.score}&seed=${c.seed.toString(36)}`;
const inChallenge = () => challenge !== null && challenge.seed === seed;

function updateChallenge() {
  $('intro').classList.toggle('hidden', challenge !== null);
  $('challengeLine').classList.toggle('hidden', !challenge);
  $('challengeScore').textContent = challenge ? fmt(challenge.score) : '';
}

async function buildShareFile() {
  const SW = 1080, SH = 1350;
  const c = document.createElement('canvas');
  c.width = SW; c.height = SH;
  const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, SH);
  bg.addColorStop(0, '#4a2f63');
  bg.addColorStop(1, '#2b1d3a');
  g.fillStyle = bg;
  g.fillRect(0, 0, SW, SH);
  g.textAlign = 'center';
  g.fillStyle = '#ffb27a';
  g.font = '900 104px ui-rounded, system-ui, sans-serif';
  g.fillText('Merge Me', SW / 2, 140);
  g.fillStyle = '#fff6ea';
  g.font = '700 44px ui-rounded, system-ui, sans-serif';
  g.fillText('I scored', SW / 2, 230);
  g.font = '900 150px ui-rounded, system-ui, sans-serif';
  g.fillText(String(score), SW / 2, 380);

  const bh = 800, bw = (bh * W) / H, bx = 90, by = 440;
  g.save();
  roundRect(g, bx, by, bw, bh, 36);
  g.clip();
  g.fillStyle = '#2b1d3a';
  g.fillRect(bx, by, bw, bh);
  g.drawImage(canvas, bx, by, bw, bh);
  g.restore();

  const fx = bx + bw + (SW - bx - bw) / 2;
  g.fillStyle = 'rgba(255, 246, 234, 0.75)';
  g.font = '700 38px ui-rounded, system-ui, sans-serif';
  g.fillText('Biggest fruit', fx, 600);
  blit(g, gameMax, fx, 800, 150, 0);
  g.fillStyle = '#fff6ea';
  g.font = '800 48px ui-rounded, system-ui, sans-serif';
  g.fillText(TIERS[gameMax].name, fx, 1020);
  g.fillStyle = 'rgba(255, 246, 234, 0.6)';
  g.font = '600 36px ui-rounded, system-ui, sans-serif';
  g.fillText('Can you beat me? ' + location.host + location.pathname.replace(/\/(index\.html)?$/, ''), SW / 2, SH - 50);

  const blob = await new Promise((res) => c.toBlob(res, 'image/png'));
  return new File([blob], 'merge-me-score.png', { type: 'image/png' });
}

$('shareBtn').addEventListener('click', async () => {
  const text = `I scored ${score} in Merge Me! Can you beat me? ${location.href}`;
  try {
    if (shareFile && navigator.canShare && navigator.canShare({ files: [shareFile] })) {
      await navigator.share({ files: [shareFile], text });
    } else if (navigator.share) {
      await navigator.share({ text });
    } else if (shareFile) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(shareFile);
      a.download = shareFile.name;
      a.click();
    }
  } catch (_) { /* share sheet dismissed */ }
});
