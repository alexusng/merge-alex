'use strict';
// Sound effects, and telling the music what is going on.

// iOS only lets audio start or resume inside a touchend/click, and leaves the context
// 'interrupted' (not just 'suspended') after the app goes to the background.
function unlockAudio() {
  if (!soundOn) return;
  try {
    // 'ambient': respects the silent switch and mixes with music from other apps.
    if (navigator.audioSession && navigator.audioSession.type !== 'ambient') navigator.audioSession.type = 'ambient';
    if (!audio) {
      audio = new (window.AudioContext || window.webkitAudioContext)();
      speaker = audio.createDynamicsCompressor();
      speaker.threshold.value = -12;
      speaker.ratio.value = 8;
      speaker.connect(audio.destination);
    }
    if (audio.state !== 'running') audio.resume().then(syncMusic, () => {});
  } catch (_) { audio = null; }
}
for (const type of ['pointerup', 'touchend', 'click']) {
  document.addEventListener(type, unlockAudio, { capture: true, passive: true });
}

function tone(freq, start, dur, type, vol) {
  if (!soundOn || !audio) return;
  const t0 = audio.currentTime + start;
  const o = audio.createOscillator(), g = audio.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(speaker);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

// Bigger fruit land lower, harder landings land louder.
function thud(b, speed) {
  if (!soundOn || !audio || speed < THUD_MIN_SPEED || now - lastThudAt < THUD_GAP) return;
  lastThudAt = now;
  tone(clamp(4200 / b.r, 55, 260), 0, 0.1, 'sine', clamp(speed * 0.04, 0.05, 0.2));
}

function boom() {
  if (!soundOn || !audio) return;
  const len = audio.sampleRate * 0.5;
  const buf = audio.createBuffer(1, len, audio.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.5);
  const src = audio.createBufferSource(), g = audio.createGain(), lp = audio.createBiquadFilter();
  src.buffer = buf;
  lp.type = 'lowpass'; lp.frequency.value = 900;
  g.gain.value = 0.6;
  src.connect(lp).connect(g).connect(speaker);
  src.start();
  tone(55, 0, 0.5, 'sine', 0.4);
}

function fanfare(notes = [523, 659, 784, 1047]) {
  notes.forEach((f, i) => tone(f, i * 0.11, i === notes.length - 1 ? 0.6 : 0.18, 'triangle', 0.2));
}

// The same kind of note several times, gap seconds apart; no gap makes a chord.
const run = (notes, start, gap, dur, type, vol) => notes.forEach((f, i) => tone(f, start + i * gap, dur, type, vol));

// A harp run up into a long, bright chord. Nothing else in the game sounds like it.
function goldenSound() {
  run([523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760, 2093], 0, 0.05, 0.4, 'sine', 0.1);
  run([262, 392, 523, 659, 784, 1175], 0.55, 0, 2.2, 'triangle', 0.08);
  run([2093, 2637, 3136, 2637, 3136], 0.7, 0.16, 0.5, 'sine', 0.035);
}

// A new best score: a short tune with a bass under it.
function victorySound() {
  const beat = 0.15;
  [[67, 0], [72, 1], [76, 2], [79, 3], [76, 5], [79, 6], [84, 7]].forEach(([m, at], i) => tone(MergeMusic.hz(m), 0.2 + at * beat, i === 6 ? 1.4 : 0.3, 'triangle', 0.17));
  [[48, 0], [53, 3], [55, 5], [48, 7]].forEach(([m, at]) => tone(MergeMusic.hz(m), 0.2 + at * beat, at === 7 ? 1.4 : 0.4, 'triangle', 0.16));
  run([76, 79, 88].map(MergeMusic.hz), 0.2 + 7 * beat, 0, 1.6, 'sine', 0.07);
}

// The blast, then three rising chords home to C.
function supernovaSound() {
  boom();
  run([65, 98, 131], 0, 0, 2.6, 'triangle', 0.14);
  const chords = [[349, 440, 523], [392, 494, 587, 784], [523, 659, 784, 1047, 1319, 1568]];
  chords.forEach((c, i) => run(c, 0.3 + i * 0.35, 0, i === 2 ? 2.4 : 0.45, 'triangle', 0.08));
  run([1568, 2093, 2637, 3136, 4186], 1.1, 0.09, 0.8, 'sine', 0.04);
}

function sound(tier, big, n) {
  if (!soundOn || !audio) return;
  // Merges play the notes of the chord in the music. A chain climbs with every merge, whatever the chord does;
  // single merges walk through the chord, so a busy spell sounds like a tune.
  lastNote = n > 1 ? Math.min(TOP_NOTE, MergeMusic.chordNote(lastNote + 1)) : MergeMusic.chordNote(FIRST_NOTE + (singles++ % 3) * 3);
  const note = MergeMusic.hz(lastNote);
  tone(note, 0, 0.35, 'triangle', n > 1 ? 0.22 : 0.12);
  if (n > 1) tone(note * 2, 0.02, 0.25, 'sine', 0.06);
  if (big || tier >= 6) tone(big ? 70 : 140 - tier * 6, 0, 0.35, 'triangle', 0.35);
  const t0 = audio.currentTime;
  const o = audio.createOscillator(), g = audio.createGain();
  const f = big ? 220 : 900 * Math.pow(0.86, tier);
  o.type = 'sine';
  o.frequency.setValueAtTime(f, t0);
  o.frequency.exponentialRampToValueAtTime(f * 1.9, t0 + 0.09);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(n > 1 ? 0.1 : 0.17, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + (big ? 0.6 : 0.25));
  o.connect(g).connect(speaker);
  o.start(t0);
  o.stop(t0 + 0.7);
}

function syncMusic() {
  if (soundOn && musicOn && audio) MergeMusic.start(audio, speaker);
  else MergeMusic.stop();
}

// The soundtrack grows with this game's biggest fruit and tightens as the pile nears the line.
function steerMusic() {
  const playing = !over && !viewing;
  const level = playing ? gameStage() : 0;
  const tension = !playing || paused ? 0 : alarm ? 2 : lineAlpha > 0.95 ? 1 : 0;
  MergeMusic.set(level, tension);
}
