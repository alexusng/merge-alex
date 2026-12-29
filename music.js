// Generated soundtrack, no audio files. The game says how far along and how dangerous things are, and layers fade in and out.
window.MergeMusic = (() => {
  const BPM = 88;
  const STEP = 60 / BPM / 2;
  const BAR = 8;                    // steps
  const C = [60, 64, 67, 71], AM = [57, 60, 64, 67], F = [53, 57, 60, 64], G = [55, 59, 62, 65], EM = [52, 55, 59, 62];
  const _ = null;

  // One entry per bar. The calm tune is two phrases over the same four chords.
  const LOOP = {
    chords: [C, AM, F, G, C, AM, F, G],
    tune: [
      [76, _, _, 79, _, _, 74, _], [72, _, _, 76, _, _, _, _], [69, _, _, 72, _, _, 77, _], [74, _, _, _, 71, _, _, _],
      [76, _, _, 79, _, _, 83, _], [81, _, _, 76, _, _, _, _], [77, _, 76, _, 72, _, _, _], [74, _, _, 79, _, _, _, _],
    ],
  };
  const GOLDEN = {
    chords: [C, G, AM, F, C, G, F, C],
    tune: [
      [72, _, 76, 79, 84, _, 83, 84], [86, _, _, 83, 79, _, _, _], [84, _, 81, 84, 88, _, 86, 84], [81, _, _, 84, 77, _, _, _],
      [79, _, 84, 88, 91, _, 88, 84], [86, _, 88, 86, 83, _, 79, _], [81, _, 84, _, 89, _, 86, _], [88, _, _, _, 84, _, _, _],
    ],
  };
  const ARPEGGIO = [0, 2, 1, 3, 2, 1, 3, 2];
  const PULSE = [33, 33, 34, 33, 33, 33, 34, 32];   // low A rubbing against its neighbours
  const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

  // How loud each layer is. Layers join as the fruit grow: the arpeggio, then plucks and a shaker, then high bells.
  function mix({ level, tension }, golden) {
    const calm = 1 - tension * 0.35;
    return {
      tune: (golden ? 1.5 : 1) * (tension > 1 ? 0.15 : calm),
      bass: level > 0 || golden ? 1 : 0.55,
      arpeggio: level > 0 || golden ? calm : 0,
      pluck: level > 1 || golden ? calm : 0,
      bells: level > 2 || golden ? calm : 0,
      tense: [0, 0.4, 1][tension],
    };
  }

  let ctx = null, out = null, tone = null, timer = null, nextTime = 0, step = 0;
  let buses = {}, levels = {}, state = { level: 0, tension: 0 };
  let song = LOOP, goldenNext = false, bars = [], hiss = null;

  function note(bus, midi, t, dur, type, vol) {
    if (!levels[bus]) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(hz(midi), t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(buses[bus]);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  function shaker(t, vol) {
    if (!levels.pluck) return;
    const s = ctx.createBufferSource(), g = ctx.createGain(), high = ctx.createBiquadFilter();
    s.buffer = hiss;
    high.type = 'highpass';
    high.frequency.value = 5000;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    s.connect(high).connect(g).connect(buses.shaker);
    s.start(t);
    s.stop(t + 0.08);
  }

  function schedule() {
    while (nextTime < ctx.currentTime + 0.25) {
      const i = step % BAR;
      if (i === 0) {
        if (goldenNext) { song = GOLDEN; step = 0; goldenNext = false; blend(0.15); }
        else if (song === GOLDEN && step >= GOLDEN.chords.length * BAR) { song = LOOP; step = 0; blend(1.5); }
      }
      const bar = Math.floor(step / BAR) % song.chords.length, chord = song.chords[bar], t = nextTime;
      if (i === 0) {
        bars.push({ at: t, chord });
        if (bars.length > 3) bars.shift();
        note('bass', chord[0] - 12, t, STEP * 7.5, 'sine', 0.09);
      }
      if (i === 4) note('bass', chord[2] - 12, t, STEP * 3.5, 'sine', 0.05);
      const tune = song.tune[bar][i];
      if (tune) note('tune', tune, t, STEP * 3.2, song === GOLDEN ? 'triangle' : 'sine', 0.07);
      note('arpeggio', chord[ARPEGGIO[i]] + 12, t, STEP * 2.2, 'triangle', 0.04);
      if (i % 4 === 2) for (const n of chord.slice(1)) note('pluck', n, t, STEP * 0.9, 'triangle', 0.05);
      shaker(t, i % 2 ? 0.03 : 0.05);
      if (i === 0 || i === 3 || i === 6) note('bells', chord[(i / 3 + bar) % 4] + 24, t, STEP * 4, 'sine', 0.022);
      if (state.tension > 1 || i % 2 === 0) {
        note('tense', PULSE[i] + 12, t, STEP * 0.95, 'triangle', 0.15);
        note('tense', PULSE[i] + 24, t, STEP * 0.95, 'triangle', 0.07);  // an octave up, for phone speakers
      }
      if (state.tension > 1 && i % 4 === 0) { note('tense', 57, t, STEP * 3.5, 'sine', 0.035); note('tense', 58, t, STEP * 3.5, 'sine', 0.03); }
      nextTime += STEP;
      step++;
    }
  }

  // Moves every layer to its new loudness over about this many seconds.
  function blend(seconds) {
    if (!timer) return;
    levels = mix(state, song === GOLDEN);
    const t = ctx.currentTime;
    for (const name in levels) buses[name].gain.setTargetAtTime(levels[name], t, seconds / 3);
    tone.frequency.setTargetAtTime(state.tension > 1 ? 1100 : 2400, t, seconds / 3);
  }

  return {
    get playing() { return timer !== null; },
    get info() { return { ...state, golden: song === GOLDEN || goldenNext, levels }; },

    start(audioCtx, destination) {
      if (timer || !audioCtx) return;
      ctx = audioCtx;
      out = ctx.createGain();
      tone = ctx.createBiquadFilter();
      tone.type = 'lowpass';
      tone.frequency.value = 2400;
      out.gain.setValueAtTime(0.0001, ctx.currentTime);
      out.gain.exponentialRampToValueAtTime(0.8, ctx.currentTime + 1.5);
      song = LOOP; goldenNext = false; bars = []; step = 0;
      levels = mix(state, false);
      buses = {};
      for (const name in levels) {
        buses[name] = ctx.createGain();
        buses[name].gain.value = levels[name];
        buses[name].connect(tone);
      }
      // The shaker is all high notes, so it goes round the lowpass.
      buses.shaker = ctx.createGain();
      buses.shaker.connect(out);
      tone.connect(out).connect(destination || ctx.destination);
      if (!hiss || hiss.sampleRate !== ctx.sampleRate) {
        hiss = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.1), ctx.sampleRate);
        const data = hiss.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      }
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

    // level: 0 start, 1 first large fruit, 2 very large, 3 Golden You. tension: 0 calm, 1 pile near the line, 2 running out of time.
    set(level, tension) {
      if (level === state.level && tension === state.tension) return;
      const quick = tension > state.tension;
      state = { level, tension };
      blend(quick ? 0.3 : 1.5);
    },

    // Plays the Golden You theme once, from the next bar.
    golden() { if (timer) goldenNext = true; },

    // The lowest note of the chord sounding now that is at or above this one, so other sounds stay in harmony.
    chordNote(from) {
      let chord = C;
      if (timer) for (const b of bars) if (b.at <= ctx.currentTime) chord = b.chord;
      for (let midi = from; ; midi++) if (chord.some((n) => (midi - n) % 12 === 0)) return midi;
    },
    hz,
  };
})();
