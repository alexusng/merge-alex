'use strict';
// Moves the fruit.

function step(dt) {
  const g = GRAVITY * dt * dt;
  for (const b of balls) {
    if (!(b.slump > 0) && b.wall && b.support && !b.support.dead && b.support.wall === b.wall && b.support !== b.slumpGaveUp) {
      b.slump = SLUMP_TIME; b.slumpDir = -b.wall; b.slumpOn = b.support;
    }
    if (b.slump > 0 && (b.slumpOn.dead || (b.x - b.slumpOn.x) * b.slumpDir > 0)) b.slump = 0;
  }
  for (const b of balls) {
    let vx = (b.x - b.px) * AIR_DAMPING;
    let vy = (b.y - b.py) * AIR_DAMPING;
    if (b.slump > 0) {
      b.slump -= dt;
      vx += b.slumpDir * SLUMP_ACCEL * dt * dt;
      if (b.slump <= 0) b.slumpGaveUp = b.slumpOn;
    }
    else if (Math.hypot(vx, vy) < REST_SPEED) { vx *= 0.9; vy *= 0.9; }
    b.wall = 0; b.support = null;
    const sp = Math.hypot(vx, vy);
    if (sp > 12) { vx *= 12 / sp; vy *= 12 / sp; }
    if (vy < -MAX_UP_SPEED) vy = -MAX_UP_SPEED;
    b.px = b.x; b.py = b.y;
    b.sx = b.x;
    b.x += vx; b.y += vy + g;
    if (b.r < b.tr) b.r = Math.min(b.tr, b.r + b.tr * dt * 6);
  }

  for (let it = 0; it < ITER; it++) {
    const n = balls.length;
    for (let i = 0; i < n; i++) {
      const a = balls[i];
      if (a.dead) continue;
      for (let j = i + 1; j < n; j++) {
        const b = balls[j];
        if (b.dead) continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        const rs = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        const reach = a.tier === b.tier && !isSpecial(a.tier) ? rs + MERGE_GAP : rs;
        if (d2 >= reach * reach) continue;
        if (isSpecial(a.tier) || isSpecial(b.tier)) {
          if (special(a, b)) { if (a.dead) break; continue; }
        } else if (a.tier === b.tier) {
          if (now < Math.max(a.readyAt, b.readyAt)) continue;
          merge(a, b);
          break;
        }
        const d = Math.sqrt(d2) || 0.001;
        const nx = dx / d, ny = dy / d;
        const overlap = rs - d;
        const ma = a.r * a.r, mb = b.r * b.r;
        const wa = mb / (ma + mb), wb = ma / (ma + mb);
        // Separate without adding velocity (move x and px together); bounce comes from the impulse below.
        a.x -= nx * overlap * wa; a.y -= ny * overlap * wa;
        a.px -= nx * overlap * wa; a.py -= ny * overlap * wa;
        b.x += nx * overlap * wb; b.y += ny * overlap * wb;
        b.px += nx * overlap * wb; b.py += ny * overlap * wb;

        if (it === 0) { if (ny > 0.5) a.support = b; else if (ny < -0.5) b.support = a; }
        const vn = ((b.x - b.px) - (a.x - a.px)) * nx + ((b.y - b.py) - (a.y - a.py)) * ny;
        if (vn < 0) {
          const e = it === 0 && -vn > BOUNCE_MIN_SPEED ? BOUNCE : 0;
          if (e) {
            const dir = Math.abs(ny) > Math.abs(nx) ? 1 : -1;
            impact(a, -vn, dir);
            impact(b, -vn, dir);
            touch(a, b);
          }
          const jn = -(1 + e) * vn;
          a.px += nx * jn * wa; a.py += ny * jn * wa;
          b.px -= nx * jn * wb; b.py -= ny * jn * wb;
          if (e) {
            const k = (Math.random() - 0.5) * 2 * GLANCE * -vn;
            a.px += ny * k * wa; a.py -= nx * k * wa;
            b.px -= ny * k * wb; b.py += nx * k * wb;
          }
        }

        const tx = -ny, ty = nx;
        const rvt = ((b.x - b.px) - (a.x - a.px)) * tx + ((b.y - b.py) - (a.y - a.py)) * ty;
        const f = rvt * FRICTION;
        a.px -= tx * f * wa; a.py -= ty * f * wa;
        b.px += tx * f * wb; b.py += ty * f * wb;
      }
    }
    for (const b of balls) {
      let vx = b.x - b.px, vy = b.y - b.py;
      let hit = false;
      const first = it === 0;
      if (b.x - b.r < LEFT + 0.5) b.wall = -1;
      if (b.x + b.r > RIGHT - 0.5) b.wall = 1;
      if (b.x - b.r < LEFT) { b.x = LEFT + b.r; if (vx < 0) { if (first) impact(b, -vx, -1); vx = bounceOff(vx, first); } hit = true; }
      if (b.x + b.r > RIGHT) { b.x = RIGHT - b.r; if (vx > 0) { if (first) impact(b, vx, -1); vx = bounceOff(vx, first); } hit = true; }
      if (b.y + b.r > FLOOR) { b.y = FLOOR - b.r; if (vy > 0) { if (first) impact(b, vy, 1); const v0 = vy; vy = bounceOff(vy, first); if (vy) vx += (Math.random() - 0.5) * 2 * GLANCE * v0; } vx *= FLOOR_FRICTION; hit = true; }
      if (hit) { b.px = b.x - vx; b.py = b.y - vy; }
      if (hit && b.tier === BOMB && !b.dead) explode(b);
    }
  }
  // Spin from how far the fruit actually rolled; a fruit wedged in a pile can keep velocity it can't use.
  for (const b of balls) {
    if (b.sx !== undefined) b.angle += (b.x - b.sx) / b.r;
    b.sqv += (-SQUASH_STIFFNESS * b.sq - SQUASH_DAMPING * b.sqv) * dt;
    b.sq += b.sqv * dt;
  }
  if (balls.some((b) => b.dead)) balls = balls.filter((b) => !b.dead);
}

// Positive dir squashes (wider), negative stretches (taller).
function impact(b, speed, dir) {
  if (speed > BOUNCE_MIN_SPEED) b.sqv += dir * Math.min(5, (speed - 0.4) * 1.0);
  thud(b, speed);
}
