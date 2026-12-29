'use strict';
// Draws the fruit with their faces.

const EXPRESSIONS = ['smile', 'wink', 'grin', 'surprised', 'tongue', 'happy', 'smirk', 'kiss', 'cool', 'laugh', 'stars'];

function placeholderFace(tier) {
  const kind = EXPRESSIONS[tier % EXPRESSIONS.length];
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const ink = '#2b1d3a';
  g.fillStyle = '#ffd9b3';
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = 'rgba(255,120,140,0.45)';
  g.beginPath(); g.arc(70, 160, 22, 0, TAU); g.arc(186, 160, 22, 0, TAU); g.fill();
  g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = 11; g.lineCap = 'round'; g.lineJoin = 'round';

  const dotEye = (x) => {
    g.fillStyle = ink; g.beginPath(); g.arc(x, 112, 16, 0, TAU); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 5, 106, 5, 0, TAU); g.fill();
  };
  const arcEye = (x) => { g.beginPath(); g.arc(x, 120, 16, 1.1 * Math.PI, 1.9 * Math.PI); g.stroke(); };
  const lineEye = (x) => { g.beginPath(); g.moveTo(x - 16, 114); g.lineTo(x + 16, 114); g.stroke(); };
  const star = (x, y, r) => {
    g.fillStyle = '#ffcc00'; g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r;
      g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    g.closePath(); g.fill(); g.strokeStyle = ink; g.lineWidth = 4; g.stroke(); g.lineWidth = 11;
  };
  const smile = () => { g.beginPath(); g.arc(128, 140, 48, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke(); };
  const openMouth = (h) => {
    g.fillStyle = ink; g.beginPath(); g.moveTo(78, 160); g.quadraticCurveTo(128, 160 + h * 2, 178, 160); g.closePath(); g.fill();
  };

  switch (kind) {
    case 'smile': dotEye(88); dotEye(168); smile(); break;
    case 'wink': dotEye(88); arcEye(168); smile(); break;
    case 'grin': dotEye(88); dotEye(168); openMouth(30); break;
    case 'surprised':
      dotEye(88); dotEye(168);
      g.fillStyle = ink; g.beginPath(); g.ellipse(128, 182, 18, 24, 0, 0, TAU); g.fill(); break;
    case 'tongue':
      arcEye(88); arcEye(168); openMouth(22);
      g.fillStyle = '#ff6f91'; g.beginPath(); g.ellipse(140, 186, 18, 16, 0, 0, TAU); g.fill(); break;
    case 'happy': arcEye(88); arcEye(168); openMouth(34); break;
    case 'smirk':
      lineEye(88); lineEye(168);
      g.beginPath(); g.moveTo(96, 176); g.quadraticCurveTo(150, 186, 174, 156); g.stroke(); break;
    case 'kiss':
      arcEye(88); arcEye(168);
      g.lineWidth = 9;
      g.beginPath(); g.arc(132, 164, 12, 1.4 * Math.PI, 0.5 * Math.PI); g.stroke();
      g.beginPath(); g.arc(132, 188, 12, 1.5 * Math.PI, 0.6 * Math.PI); g.stroke(); break;
    case 'cool':
      g.fillStyle = ink;
      g.beginPath(); g.roundRect ? g.roundRect(52, 92, 66, 40, 12) : g.rect(52, 92, 66, 40); g.fill();
      g.beginPath(); g.roundRect ? g.roundRect(138, 92, 66, 40, 12) : g.rect(138, 92, 66, 40); g.fill();
      g.fillRect(110, 100, 36, 8); smile(); break;
    case 'laugh':
      g.beginPath(); g.moveTo(72, 100); g.lineTo(100, 114); g.lineTo(72, 128); g.stroke();
      g.beginPath(); g.moveTo(184, 100); g.lineTo(156, 114); g.lineTo(184, 128); g.stroke();
      openMouth(40); break;
    case 'stars': star(88, 112, 26); star(168, 112, 26); openMouth(34); break;
  }
  return c;
}

function resolveFaces() {
  let carry = null;
  faces = TIERS.map((_, i) => {
    if (cartoon && cartoonFaces[i]) return cartoonFaces[i];
    if (ownFaces[i]) carry = ownFaces[i];
    return carry || defaultFace || placeholderFace(i);
  });
}

function drawSpecial(g, cx, cy, R, kind) {
  if (kind === 'rainbow') {
    const bands = ['#ff4d4d', '#ff9f1a', '#ffe14d', '#4cd964', '#3fa9ff', '#a46bff'];
    bands.forEach((col, i) => {
      g.beginPath();
      g.arc(cx, cy, R * (1 - i * 0.1), 0, TAU);
      g.fillStyle = col;
      g.fill();
    });
    const core = g.createRadialGradient(cx, cy, 0, cx, cy, R * 0.42);
    core.addColorStop(0, '#ffffff');
    core.addColorStop(1, '#fff3fb');
    g.beginPath(); g.arc(cx, cy, R * 0.42, 0, TAU); g.fillStyle = core; g.fill();
    g.fillStyle = '#ffcc00';
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 4, rr = i % 2 ? R * 0.1 : R * 0.32;
      g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    }
    g.closePath(); g.fill();
  } else {
    const body = g.createRadialGradient(cx - R * 0.35, cy - R * 0.35, R * 0.1, cx, cy, R);
    body.addColorStop(0, '#6d7399');
    body.addColorStop(1, '#1a1d2e');
    g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.fillStyle = body; g.fill();
    g.fillStyle = '#3a3f5c';
    g.fillRect(cx - R * 0.22, cy - R * 1.08, R * 0.44, R * 0.25);
    g.strokeStyle = '#a0703a'; g.lineWidth = R * 0.09; g.lineCap = 'round';
    g.beginPath(); g.moveTo(cx, cy - R * 1.05); g.quadraticCurveTo(cx + R * 0.15, cy - R * 1.3, cx + R * 0.38, cy - R * 1.22); g.stroke();
    g.fillStyle = '#ffd23f';
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5, rr = i % 2 ? R * 0.07 : R * 0.18;
      g.lineTo(cx + R * 0.42 + Math.cos(a) * rr, cy - R * 1.22 + Math.sin(a) * rr);
    }
    g.closePath(); g.fill();
    g.fillStyle = 'rgba(255, 255, 255, 0.35)';
    g.beginPath(); g.ellipse(cx - R * 0.4, cy - R * 0.45, R * 0.22, R * 0.12, -0.7, 0, TAU); g.fill();
    g.fillStyle = '#ff5a5a';
    g.font = `900 ${Math.round(R * 0.9)}px ui-rounded, system-ui, sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('!', cx, cy + R * 0.08);
  }
}

function buildSprites() {
  if (!faces.length) return;
  sprites = KINDS.map((t, i) => {
    const size = Math.ceil(t.r * 2 * SPRITE_PAD * ppu);
    const c = document.createElement('canvas');
    c.width = c.height = size;
    if (t.special) drawSpecial(c.getContext('2d'), size / 2, size / 2, t.r * ppu, t.special);
    else FruitArt.draw(c.getContext('2d'), size / 2, size / 2, t.r * ppu, t.name, faces[i]);
    let light = null, props = null;
    if (!t.special) {
      light = document.createElement('canvas');
      light.width = light.height = Math.ceil(t.r * 2 * ppu);
      FruitArt.light(light.getContext('2d'), light.width / 2, light.width / 2, t.r * ppu, t.name);
      props = document.createElement('canvas');
      props.width = props.height = size;
      FruitArt.props(props.getContext('2d'), size / 2, size / 2, t.r * ppu, t.name);
    }
    const shadow = document.createElement('canvas');
    shadow.width = shadow.height = size;
    const sg = shadow.getContext('2d');
    const R = t.r * ppu;
    const grad = sg.createRadialGradient(size / 2, size / 2, R * 0.55, size / 2, size / 2, R * 1.15);
    grad.addColorStop(0, 'rgba(10, 0, 20, 0.4)');
    grad.addColorStop(1, 'rgba(10, 0, 20, 0)');
    sg.fillStyle = grad;
    sg.fillRect(0, 0, size, size);
    return { c, size, shadow, light, props };
  });
  drawNext();
  drawStrip();
  updateTools();
}

function blit(g, tier, x, y, radius, angle) {
  const s = sprites[tier];
  if (!s) return;
  const d = (s.size * radius) / (KINDS[tier].r * ppu);
  g.save();
  g.translate(x, y);
  if (angle) g.rotate(angle);
  g.drawImage(s.c, -d / 2, -d / 2, d, d);
  if (s.light) {
    g.drawImage(s.light, -radius, -radius, radius * 2, radius * 2);
    g.drawImage(s.props, -d / 2, -d / 2, d, d);
  }
  g.restore();
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

const tryLoad = (src) => (src ? loadImage(src).catch(() => null) : Promise.resolve(null));

async function initFaces() {
  defaultFace = await tryLoad('face.jpg');
  [ownFaces, cartoonFaces] = await Promise.all([
    Promise.all(TIERS.map((_, i) => tryLoad(`faces/${i + 1}.jpg`))),
    Promise.all(TIERS.map((_, i) => tryLoad(`cartoons/${i + 1}.svg`))),
  ]);
  resolveFaces();
  buildSprites();
}
