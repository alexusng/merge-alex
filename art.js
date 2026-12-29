// Fruit artwork. Everything is drawn in units where the fruit's radius is 1 and its centre is (0, 0).
// Props may stick out past 1 (up to PAD); collisions only ever use the plain circle.
window.FruitArt = (() => {
  'use strict';

  const TAU = Math.PI * 2;
  const PAD = 1.45;
  const LEAF = ['#8fdc5a', '#2f8f3a', '#1d5a2a'];

  const at = (a, d) => [Math.cos(a) * d, Math.sin(a) * d];

  function disc(g, x, y, r, fill) {
    g.fillStyle = fill;
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }

  function line(g, color, width, path) {
    g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); path(); g.stroke();
  }

  function linear(g, x0, y0, x1, y1, stops) {
    const s = g.createLinearGradient(x0, y0, x1, y1);
    stops.forEach((c, i) => s.addColorStop(i / (stops.length - 1), c));
    return s;
  }

  function ball(g, x, y, r, light, color, outline) {
    const s = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    s.addColorStop(0, light); s.addColorStop(1, color);
    disc(g, x, y, r, s);
    line(g, outline, r * 0.14, () => g.arc(x, y, r * 0.95, 0, TAU));
    g.fillStyle = 'rgba(255, 255, 255, 0.85)';
    g.beginPath(); g.ellipse(x - r * 0.35, y - r * 0.42, r * 0.22, r * 0.13, -0.7, 0, TAU); g.fill();
  }

  function local(g, x, y, angle, size, draw) {
    g.save(); g.translate(x, y); g.rotate(angle); g.scale(size, size); draw(); g.restore();
  }

  // Grows from (x, y) towards the angle.
  function leaf(g, x, y, len, angle, [light, color, dark] = LEAF, fat = 0.3) {
    local(g, x, y, angle, len, () => {
      const shape = () => { g.moveTo(0, 0); g.bezierCurveTo(0.2, -fat * 1.4, 0.7, -fat * 1.2, 1, 0); g.bezierCurveTo(0.7, fat * 1.2, 0.2, fat * 1.4, 0, 0); };
      g.fillStyle = linear(g, 0, -fat, 0, fat, [light, color]);
      g.beginPath(); shape(); g.fill();
      line(g, dark, 0.07, () => { shape(); });
      line(g, 'rgba(255, 255, 255, 0.45)', 0.04, () => { g.moveTo(0.12, 0); g.lineTo(0.8, 0); });
    });
  }

  function stem(g, x0, y0, cx, cy, x1, y1, width = 0.09) {
    const path = () => { g.moveTo(x0, y0); g.quadraticCurveTo(cx, cy, x1, y1); };
    line(g, '#4a2a12', width + 0.035, path);
    line(g, '#9a6233', width - 0.02, path);
  }

  // The dip where the stem meets the fruit.
  function cleft(g, color) {
    line(g, color, 0.035, () => { g.moveTo(0, -0.99); g.quadraticCurveTo(-0.05, -0.92, 0, -0.85); });
  }

  function calyx(g, x, y, r, angle) {
    local(g, x, y, angle, r, () => {
      const star = () => {
        for (let i = 0; i <= 10; i++) {
          const [px, py] = at(-Math.PI / 2 + (i * Math.PI) / 5, i % 2 ? 0.55 : 1);
          if (i) g.lineTo(px, py); else g.moveTo(px, py);
        }
      };
      g.fillStyle = '#3b4bb8'; g.beginPath(); star(); g.fill();
      line(g, '#1a2160', 0.18, star);
      disc(g, 0, 0, 0.36, '#141a4d');
    });
  }

  // A slice of the band between two radii.
  function wedge(g, a0, a1, r0, r1) {
    g.beginPath(); g.arc(0, 0, r1, a0, a1); g.arc(0, 0, r0, a1, a0, true); g.closePath();
  }

  const fill = (g, stops) => { g.fillStyle = linear(g, -0.6, -0.8, 0.6, 0.8, stops); g.fillRect(-1, -1, 2, 2); };

  // One idea per fruit: a clean rim topped with what really grows there, so a full jar stays easy to read.
  // face = how much of the fruit the face fills. Layers: back (behind the fruit), rim (the band), front (on top).
  const FRUIT = {
    Blueberry: {
      face: 0.84, outline: '#1d2670',
      rim(g) { fill(g, ['#8fa4ff', '#5468e6', '#3440b0']); },
      front(g) { calyx(g, 0, -0.95, 0.25, 0); },
    },
    Cherry: {
      face: 0.84, outline: '#6b0420',
      rim(g) { fill(g, ['#ff6b86', '#e3153f', '#a80833']); },
      front(g) {
        stem(g, 0, -0.95, -0.02, -1.15, 0.12, -1.3, 0.08);
        stem(g, 0.6, -0.96, 0.5, -1.24, 0.12, -1.3, 0.08);
        ball(g, 0.63, -0.85, 0.2, '#ff8ba0', '#d30f3a', '#6b0420');
      },
    },
    Lime: {
      face: 0.82, outline: '#2f6b14',
      back(g) { leaf(g, 0, -0.93, 0.46, -0.75); },
      rim(g) { fill(g, ['#a5ea55', '#74c936', '#4c9f25']); disc(g, 0, 0, 0.875, '#f3ffd6'); },
    },
    Plum: {
      face: 0.84, outline: '#3a1059',
      back(g) { stem(g, 0, -0.93, 0.01, -1.1, -0.06, -1.24, 0.08); leaf(g, 0, -1.02, 0.5, -0.3, LEAF, 0.2); },
      rim(g) { fill(g, ['#c77af2', '#8a35bd', '#551b85']); },
      front(g) { cleft(g, '#3a1059'); },
    },
    Orange: {
      face: 0.84, outline: '#a84a00',
      back(g) { leaf(g, 0.03, -0.93, 0.44, -0.5); leaf(g, -0.03, -0.93, 0.44, -2.64); },
      rim(g) {
        fill(g, ['#ffbe55', '#ff9320', '#f27405']);
        for (let i = 0; i < 40; i++) disc(g, ...at((i / 40) * TAU, i % 2 ? 0.89 : 0.94), 0.011, 'rgba(170, 70, 0, 0.45)');
      },
      front(g) { ball(g, 0, -0.95, 0.075, '#a5d86a', '#4f8f2f', '#2b5a1c'); },
    },
    Apple: {
      face: 0.85, outline: '#7a0d10',
      back(g) { stem(g, 0, -0.93, 0, -1.12, 0.1, -1.26, 0.09); leaf(g, 0.04, -1.03, 0.48, -0.35); },
      rim(g) { fill(g, ['#ff7a52', '#e8262f', '#b01024']); },
    },
    Mango: {
      face: 0.85, outline: '#a5400c',
      back(g) { leaf(g, 0.02, -1.0, 0.66, -0.2, LEAF, 0.15); leaf(g, -0.02, -1.0, 0.58, -2.9, LEAF, 0.15); stem(g, 0, -0.93, 0, -1.1, 0.03, -1.22, 0.1); },
      rim(g) { fill(g, ['#b5dc4a', '#ffc02e', '#ff4f55']); },
    },
    Peach: {
      face: 0.85, outline: '#b9493f',
      back(g) { leaf(g, 0.02, -0.96, 0.5, -0.35); },
      rim(g) { fill(g, ['#ffd9b0', '#ffa58c', '#f7738a']); },
      front(g) { cleft(g, '#c9584f'); },
    },
    Coconut: {
      face: 0.82, outline: '#3a1f0d',
      rim(g) {
        fill(g, ['#a8713f', '#7a4a24', '#553015']);
        for (let i = 0; i < 48; i++) line(g, 'rgba(50, 25, 8, 0.45)', 0.012, () => { const a = (i / 48) * TAU; g.moveTo(...at(a, 0.9)); g.lineTo(...at(a + (i % 3 - 1) * 0.05, 0.97)); });
        disc(g, 0, 0, 0.895, '#fffaf0');
      },
    },
    Pineapple: {
      face: 0.83, outline: '#7a4a00',
      back(g) {
        for (const [a, len] of [[-2.2, 0.42], [-0.94, 0.42], [-1.9, 0.48], [-1.24, 0.48], [-1.57, 0.52]]) {
          leaf(g, Math.cos(a) * 0.25, -0.9, len, a, ['#a4e85c', '#2f9a45', '#145a2c'], 0.26);
        }
      },
      rim(g) {
        fill(g, ['#ffe98a', '#ffc931', '#f0a01c']);
        const n = 20, w = TAU / n;
        for (const dir of [1, -1]) line(g, 'rgba(168, 100, 0, 0.45)', 0.02, () => { for (let i = 0; i < n; i++) { g.moveTo(...at(i * w, 0.82)); g.lineTo(...at((i + dir) * w, 1)); } });
      },
    },
    'Golden You': {
      face: 0.84, outline: '#7a5200',
      rim(g) {
        const n = 120;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU, k = 0.5 + 0.5 * Math.sin(a * 3 + 0.6);
          g.fillStyle = `rgb(${Math.round(215 + 40 * k)}, ${Math.round(155 + 75 * k)}, ${Math.round(25 + 115 * k * k)})`;
          wedge(g, a, a + TAU / n + 0.01, 0.7, 1); g.fill();
        }
      },
      front(g) {
        const crown = () => {
          g.moveTo(-0.38, -0.88); g.lineTo(-0.45, -1.24); g.lineTo(-0.22, -1.07); g.lineTo(0, -1.36); g.lineTo(0.22, -1.07); g.lineTo(0.45, -1.24); g.lineTo(0.38, -0.88);
          g.quadraticCurveTo(0, -0.79, -0.38, -0.88);
        };
        g.fillStyle = linear(g, -0.4, 0, 0.4, 0, ['#ffe26a', '#fff8c9', '#ffc91f', '#e59a00']);
        g.beginPath(); crown(); g.fill();
        line(g, '#7a5200', 0.035, crown);
        ball(g, 0, -0.98, 0.08, '#ff9db0', '#d4143c', '#7a0d20');
      },
    },
  };

  function clipBand(g, f) {
    g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.arc(0, 0, f, 0, TAU, true); g.clip();
  }

  function unit(g, cx, cy, R, draw) {
    g.save(); g.translate(cx, cy); g.scale(R, R); draw(); g.restore();
  }

  function draw(g, cx, cy, R, name, face) {
    const art = FRUIT[name], f = art.face;
    unit(g, cx, cy, R, () => {
      if (art.back) art.back(g);
      g.save();
      clipBand(g, f - 0.01);
      art.rim(g);
      // Rounds the band off like a tube.
      const tube = g.createRadialGradient(0, 0, f, 0, 0, 1);
      for (const [p, c] of [[0, 'rgba(40, 10, 20, 0.4)'], [0.22, 'rgba(40, 10, 20, 0)'], [0.5, 'rgba(255, 255, 255, 0.2)'], [0.72, 'rgba(40, 10, 20, 0)'], [1, 'rgba(40, 10, 20, 0.42)']]) tube.addColorStop(p, c);
      g.fillStyle = tube; g.fillRect(-1, -1, 2, 2);
      g.restore();

      g.save();
      g.beginPath(); g.arc(0, 0, f, 0, TAU); g.clip();
      g.drawImage(face, -f, -f, f * 2, f * 2);
      const well = g.createRadialGradient(0, 0.03, f * 0.84, 0, 0, f);
      well.addColorStop(0, 'rgba(20, 5, 20, 0)'); well.addColorStop(1, 'rgba(20, 5, 20, 0.5)');
      g.fillStyle = well; g.fillRect(-f, -f, f * 2, f * 2);
      g.restore();

      line(g, art.outline, 0.022, () => g.arc(0, 0, f, 0, TAU));
      line(g, art.outline, 0.04, () => g.arc(0, 0, 0.98, 0, TAU));
    });
  }

  // Props that sit on the rim, drawn above the light.
  function props(g, cx, cy, R, name) {
    const { front } = FRUIT[name];
    if (front) unit(g, cx, cy, R, () => front(g));
  }

  // Shine and shade on the rim. Kept apart from the fruit so the light stays put while the fruit rolls.
  function light(g, cx, cy, R, name) {
    const f = FRUIT[name].face, mid = (1 + f) / 2, band = 1 - f;
    unit(g, cx, cy, R, () => {
      g.save();
      clipBand(g, f);
      g.fillStyle = linear(g, -0.7, -0.75, 0.7, 0.75, ['rgba(255, 255, 255, 0.3)', 'rgba(255, 255, 255, 0)', 'rgba(30, 0, 30, 0)', 'rgba(30, 0, 30, 0.35)']);
      g.fillRect(-1, -1, 2, 2);
      g.restore();
      line(g, 'rgba(255, 255, 255, 0.85)', band * 0.26, () => g.arc(0, 0, mid + band * 0.12, Math.PI * 1.08, Math.PI * 1.3));
    });
  }

  return { PAD, draw, light, props };
})();
