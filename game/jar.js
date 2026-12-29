'use strict';
// Draws the empty jar.

// The jar is drawn once per size and theme: one picture behind the fruit, one in front.
const jarBack = document.createElement('canvas'), jarFront = document.createElement('canvas');

function buildJar() {
  for (const [c, paint] of [[jarBack, paintJarBack], [jarFront, paintJarFront]]) {
    c.width = canvas.width; c.height = canvas.height;
    const g = c.getContext('2d');
    g.setTransform(ppu, 0, 0, ppu, 0, 0);
    paint(g);
  }
}

const fade = (g, x0, y0, x1, y1, stops) => {
  const grad = g.createLinearGradient(x0, y0, x1, y1);
  for (const [at, color] of stops) grad.addColorStop(at, color);
  return grad;
};

function paintJarBack(g) {
  const { x, y, w, h } = JAR;
  roundRect(g, x, y, w, h, JAR_CORNER);
  g.fillStyle = theme.glass || fade(g, 0, y, 0, y + h, [[0, 'rgba(24, 12, 38, 0.38)'], [1, 'rgba(18, 8, 30, 0.62)']]);
  g.fill();
  // The curved sides catch light; the middle stays clear.
  g.fillStyle = fade(g, x, 0, x + w, 0, [
    [0, 'rgba(255, 255, 255, 0.2)'], [0.07, 'rgba(255, 255, 255, 0.1)'], [0.22, 'rgba(255, 255, 255, 0)'],
    [0.8, 'rgba(255, 255, 255, 0)'], [0.94, 'rgba(255, 255, 255, 0.07)'], [1, 'rgba(255, 255, 255, 0.15)'],
  ]);
  g.fill();
  g.save();
  g.clip();
  g.fillStyle = fade(g, 0, y + 6, 0, y + 46, [[0, 'rgba(8, 2, 16, 0.4)'], [1, 'rgba(8, 2, 16, 0)']]);
  g.fillRect(x, y, w, 46);
  g.fillStyle = fade(g, 0, y + h - 60, 0, y + h, [[0, 'rgba(8, 2, 16, 0)'], [1, 'rgba(8, 2, 16, 0.45)']]);
  g.fillRect(x, y + h - 60, w, 60);
  g.restore();
  // Far side of the glass, seen through the jar.
  roundRect(g, x + 7, y + 9, w - 14, h - 15, JAR_CORNER - 6);
  g.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  g.lineWidth = 1.5;
  g.stroke();
}

function paintJarFront(g) {
  const { x, y, w, h } = JAR;
  g.lineCap = 'round';
  const shine = (color, width, path) => {
    g.strokeStyle = color; g.lineWidth = width;
    g.beginPath(); path(); g.stroke();
  };
  // Long reflection down the left, with a short break, and a thin one on the right.
  const left = fade(g, 0, y + 60, 0, y + 430, [[0, 'rgba(255, 255, 255, 0.3)'], [1, 'rgba(255, 255, 255, 0.05)']]);
  shine(left, 7, () => { g.moveTo(x + 17, y + 76); g.lineTo(x + 17, y + 330); g.moveTo(x + 17, y + 350); g.lineTo(x + 17, y + 382); });
  shine('rgba(255, 255, 255, 0.13)', 3, () => { g.moveTo(x + w - 13, y + 90); g.lineTo(x + w - 13, y + 250); });
  // Light bending round the shoulders and the base.
  shine('rgba(255, 255, 255, 0.34)', 3, () => { g.arc(x + 32, y + 40, 20, Math.PI * 1.05, Math.PI * 1.42); });
  shine('rgba(255, 255, 255, 0.2)', 2.5, () => { g.arc(x + w - 32, y + 40, 20, Math.PI * 1.6, Math.PI * 1.92); });
  shine('rgba(255, 255, 255, 0.28)', 2.5, () => { g.arc(x + w - 28, y + h - 28, 21, Math.PI * 0.1, Math.PI * 0.42); });
  shine('rgba(255, 255, 255, 0.16)', 2.5, () => { g.arc(x + 28, y + h - 28, 21, Math.PI * 0.58, Math.PI * 0.9); });

  roundRect(g, x + 1, y + 1, w - 2, h - 2, JAR_CORNER);
  g.strokeStyle = theme.edge || fade(g, 0, y, 0, y + h, [[0, 'rgba(236, 220, 248, 0.85)'], [1, 'rgba(206, 182, 226, 0.6)']]);
  g.lineWidth = 2;
  g.stroke();

  // The lip.
  roundRect(g, 1, y - 8, W - 2, 16, 8);
  g.fillStyle = 'rgba(40, 24, 60, 0.55)';
  g.fill();
  g.fillStyle = fade(g, 0, y - 8, 0, y + 8, [[0, 'rgba(255, 255, 255, 0.5)'], [0.45, 'rgba(255, 255, 255, 0.2)'], [1, 'rgba(255, 255, 255, 0.32)']]);
  g.fill();
  g.strokeStyle = theme.edge || 'rgba(236, 220, 248, 0.7)';
  g.lineWidth = 1.2;
  g.stroke();
  shine('rgba(255, 255, 255, 0.65)', 1.8, () => { g.moveTo(14, y - 3.5); g.lineTo(120, y - 3.5); g.moveTo(134, y - 3.5); g.lineTo(150, y - 3.5); });
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
