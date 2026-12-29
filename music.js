// Calm generated background loop: a four-chord arpeggio over a soft bass, no audio files.
window.MergeMusic = (() => {
  const BPM = 88;
  const STEP = 60 / BPM / 2;
  const CHORDS = [
    [60, 64, 67, 71],
    [57, 60, 64, 67],
    [53, 57, 60, 64],
    [55, 59, 62, 65],
  ];
  const PATTERN = [0, 2, 1, 3, 2, 1, 3, 2];
  const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

  let ctx = null, out = null, timer = null, nextTime = 0, step = 0;

  function note(midi, t, dur, type, vol) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(hz(midi), t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  function schedule() {
    while (nextTime < ctx.currentTime + 0.25) {
      const chord = CHORDS[Math.floor(step / 8) % CHORDS.length];
      const i = step % 8;
      note(chord[PATTERN[i]] + 12, nextTime, STEP * 2.2, 'triangle', 0.045);
      if (i === 0) note(chord[0] - 12, nextTime, STEP * 7.5, 'sine', 0.09);
      if (i === 4) note(chord[2] - 12, nextTime, STEP * 3.5, 'sine', 0.05);
      nextTime += STEP;
      step++;
    }
  }

  return {
    get playing() { return timer !== null; },
    start(audioCtx) {
      if (timer || !audioCtx) return;
      ctx = audioCtx;
      out = ctx.createGain();
      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 2200;
      out.gain.setValueAtTime(0.0001, ctx.currentTime);
      out.gain.exponentialRampToValueAtTime(0.8, ctx.currentTime + 1.5);
      out.connect(lowpass).connect(ctx.destination);
      nextTime = ctx.currentTime + 0.1;
      timer = setInterval(schedule, 60);
      schedule();
    },
    stop() {
      if (!timer) return;
      clearInterval(timer);
      timer = null;
      const g = out;
      g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.2);
      setTimeout(() => g.disconnect(), 1500);
    },
  };
})();
