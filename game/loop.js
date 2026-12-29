'use strict';
// The clock: moves everything on and draws it, many times a second.

let lastT = performance.now(), acc = 0, lineAlpha = LINE_ALPHA;

function afterSteps(dt) {
  record();
  endChains();
  moveNova(dt);
  played += dt;
  checkDanger(dt);
  checkAchievements(true);
}

function updateEffects(dt) {
  for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 600 * dt; p.life -= dt; }
  for (const p of popups) { if (!p.still) p.y -= 40 * dt; p.life -= dt; }
  for (const g of rings) { if (g.max === undefined) g.max = g.life; g.life -= dt; }
  rings = rings.filter((g) => g.life > 0);
  for (const b of balls) if (b.glow) b.glow = Math.max(0, b.glow - dt * 4);
  particles = particles.filter((p) => p.life > 0);
  popups = popups.filter((p) => p.life > 0);
  if (glory && (glory.age += dt) > GLORY_SECONDS) glory = null;
}

function frame(t) {
  const real = Math.min((t - lastT) / 1000, 0.1);
  lastT = t;
  shake *= Math.pow(0.001, real);
  flash *= Math.pow(0.002, real);
  if (viewing || (!paused && !reveal)) {
    const dt = slow > 0 ? real * SLOW_PACE : real;
    slow = Math.max(0, slow - real);
    now += dt;
    if (viewing) {
      stepReplay(dt);
    } else if (!over) {
      if (aimKeys.size) moveAim(real);
      acc += dt;
      while (acc >= SUB) { step(SUB); acc -= SUB; }
      afterSteps(dt);
    }
    const near = dangerTime > 0 || balls.some((b) => nearLine(b, 90));
    lineAlpha = clamp(lineAlpha + (near ? dt * 3 : -dt * 1.5), LINE_ALPHA, 1);
    updateEffects(dt);
  }
  steerMusic();
  render();
  requestAnimationFrame(frame);
}
