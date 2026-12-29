'use strict';
// Sound, music, vibration, effects, art and themes.

function setOption(id, value) {
  $(id).querySelector('b').textContent = value;
  $(id).classList.toggle('off', value === 'Off');
}

function updateMusicBtn() { setOption('musicBtn', musicOn ? 'On' : 'Off'); }

$('musicBtn').addEventListener('click', () => {
  musicOn = !musicOn;
  localStorage.setItem('mm.music', musicOn ? '1' : '0');
  updateMusicBtn();
  unlockAudio();
  syncMusic();
});

function updateSoundBtn() { setOption('soundBtn', soundOn ? 'On' : 'Off'); }
$('soundBtn').addEventListener('click', () => {
  soundOn = !soundOn;
  localStorage.setItem('mm.sound', soundOn ? '1' : '0');
  updateSoundBtn();
  unlockAudio();
  syncMusic();
});

const isUnlocked = (th) => th.tier === 0 || openThemes.includes(th.id);

// Returns the themes that have just opened.
function unlockThemes() {
  const fresh = THEMES.filter((th) => !isUnlocked(th) && maxSeen >= th.tier && goldens >= (th.goldens || 0));
  if (fresh.length) {
    openThemes = [...openThemes, ...fresh.map((th) => th.id)];
    localStorage.setItem('mm.themes', JSON.stringify(openThemes));
  }
  return fresh;
}

function setTheme(next) {
  theme = next;
  localStorage.setItem('mm.theme', theme.id);
  $('scene').style.backgroundImage = theme.glass ? `url("themes/${theme.id}.webp")` : '';
}

function updateThemes(note) {
  $('themeName').textContent = note || `Theme: ${theme.name}`;
  $('themes').replaceChildren(...THEMES.map((th) => {
    const btn = document.createElement('button');
    const open = isUnlocked(th);
    const goal = th.goldens ? `${th.goldens} Golden Yous (${Math.min(goldens, th.goldens)}/${th.goldens})` : `a ${TIERS[th.tier].name}`;
    const how = `Make ${goal} to unlock ${th.name}`;
    btn.className = 'theme' + (th === theme ? ' on' : '') + (open ? '' : ' locked');
    btn.setAttribute('aria-label', open ? th.name : how);
    if (th.glass) btn.style.backgroundImage = `url("themes/${th.id}-thumb.webp")`;
    btn.addEventListener('click', () => {
      if (open) { setTheme(th); buildJar(); }
      updateThemes(open ? '' : how);
    });
    return btn;
  }));
}

function updateArtBtn() {
  $('artBtn').querySelector('span').textContent = cartoon ? 'Art mode: Cartoon' : 'Art mode: Real';
}
$('artBtn').addEventListener('click', () => {
  cartoon = !cartoon;
  localStorage.setItem('mm.artMode', cartoon ? 'cartoon' : 'real');
  updateArtBtn();
  resolveFaces();
  buildSprites();
});

function updateUprightBtn() {
  setOption('uprightBtn', upright ? 'Upright' : 'Rolling');
}
$('uprightBtn').addEventListener('click', () => {
  upright = !upright;
  localStorage.setItem('mm.upright', upright ? '1' : '0');
  updateUprightBtn();
});

function updateHapticBtn() {
  setOption('hapticBtn', haptics ? 'On' : 'Off');
}
$('hapticBtn').classList.toggle('hidden', !navigator.vibrate);
$('hapticBtn').addEventListener('click', () => {
  haptics = !haptics;
  localStorage.setItem('mm.haptics', haptics ? '1' : '0');
  updateHapticBtn();
  buzz(30);
});

function updateMotionBtn() {
  setOption('motionBtn', calm ? 'Gentle' : 'Full');
  document.body.classList.toggle('calm', calm);
}
$('motionBtn').addEventListener('click', () => {
  calm = !calm;
  localStorage.setItem('mm.motion', calm ? 'reduced' : 'full');
  updateMotionBtn();
});
