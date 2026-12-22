// Becak-kart physics: arcade drift model. Velocity is split into forward and
// lateral parts; grip kills the lateral part. Holding drift lowers grip and
// charges a mini-turbo — release it and the boost fires (blue flame).
// A hit spins the kart exactly once (spinT), then control returns.
export const BASE_MAX_SPEED = 402; // px/s at speed stat 0.62

export function makeKart(id, stats) {
  return {
    id, x: 0, y: 0, angle: 0, vx: 0, vy: 0,
    stats, // {speed, accel, handling} 0..1
    lap: 1, s: 0, prevS: 0, nearIndex: 0, lateral: 0, surface: 'road',
    progress: 0, position: id + 1, finished: false, finishTime: 0,
    item: null, shield: false, boostT: 0, kopiT: 0, weatherGrip: 1, spinT: 0, slowT: 0,
    drifting: false, driftCharge: 0, driftDir: 0,
    itemCooldown: 0, aiSkill: 1, aiOffset: 0, aiItemTimer: 0,
    bestLap: Infinity, lapStart: 0, lapTimes: [], hitsTaken: 0, hitsDealt: 0,
    turbos: 0, shortcutUsed: false, worstPosition: id + 1, name: '',
  };
}

export function maxSpeed(kart) {
  let v = BASE_MAX_SPEED * (0.82 + kart.stats.speed * 0.42) * (kart.aiPace || 1);
  if (kart.boostT > 0) v *= 1.45;
  if (kart.surface === 'grass') v *= 0.42;
  else if (kart.surface === 'shortcut') v *= 0.82;
  if (kart.slowT > 0) v *= 0.45;
  return v;
}

// input: {throttle -1..1, steer -1..1, drift bool}
export function stepKart(kart, input, dt) {
  kart.boostT = Math.max(0, kart.boostT - dt);
  kart.kopiT = Math.max(0, (kart.kopiT||0) - dt);
  kart.slowT = Math.max(0, kart.slowT - dt);
  kart.itemCooldown = Math.max(0, kart.itemCooldown - dt);
  if (kart.spinT > 0) {
    kart.spinT = Math.max(0, kart.spinT - dt);
    kart.angle += dt * Math.PI * 2 / 0.85; // exactly one full spin
    kart.vx *= Math.pow(0.12, dt); kart.vy *= Math.pow(0.12, dt);
    kart.x += kart.vx * dt; kart.y += kart.vy * dt;
    return;
  }
  const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
  let fwd = kart.vx * fx + kart.vy * fy;
  let lat = -kart.vx * fy + kart.vy * fx;
  const speedRatio = Math.min(1, Math.abs(fwd) / maxSpeed(kart));

  // Steering: sharper with handling stat, calmer at full speed, wider in drift.
  const wantDrift = input.drift && Math.abs(input.steer) > 0.1 && fwd > 150;
  if (wantDrift && !kart.drifting) { kart.drifting = true; kart.driftDir = Math.sign(input.steer); kart.driftCharge = 0; }
  if (kart.drifting) {
    if (!input.drift || fwd < 90) {
      if (kart.driftCharge >= 0.55) { kart.boostT = Math.max(kart.boostT, 0.55 + kart.driftCharge * 0.5); kart.turboFlame = true; kart.turbos++; }
      kart.drifting = false; kart.driftCharge = 0;
    } else {
      kart.driftCharge = Math.min(1.4, kart.driftCharge + dt);
    }
  }
  const steerRate = (1.55 + kart.stats.handling * 1.15) * (kart.drifting ? 1.28 : 1) *
    (0.35 + 0.65 * Math.min(1, Math.abs(fwd) / 220)) * (1 - speedRatio * 0.22);
  kart.angle += input.steer * steerRate * dt * (fwd < -5 ? -1 : 1);

  // Engine / brake / reverse. Engine force tapers to zero at the surface
  // cap, so top speed is the cap (boost raises the cap, not the force).
  const cap = maxSpeed(kart);
  const accel = 300 + kart.stats.accel * 340;
  if (input.throttle > 0) {
    const taper = Math.max(0, 1 - Math.max(0, fwd) / cap);
    fwd += accel * input.throttle * dt * Math.pow(taper, 0.55) * (kart.boostT > 0 ? 1.35 : 1);
  } else if (input.throttle < 0) fwd += (fwd > 20 ? -560 : -210) * dt;
  // Drag toward the surface cap (soft, so boosts decay instead of snapping).
  if (fwd > cap) fwd -= (fwd - cap) * Math.min(1, dt * 3.2);
  fwd -= fwd * dt * 0.28;
  if (Math.abs(fwd) < 2 && input.throttle === 0) fwd = 0;

  // Grip: lateral velocity dies fast on road, slowly while drifting.
  const wg = kart.kopiT > 0 ? 1 : (kart.weatherGrip ?? 1);
  const grip = (kart.drifting ? 2.1 : 9.5) * wg;
  lat *= Math.exp(-grip * dt);

  const nfx = Math.cos(kart.angle), nfy = Math.sin(kart.angle);
  kart.vx = nfx * fwd - nfy * lat;
  kart.vy = nfy * fwd + nfx * lat;
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.fwdSpeed = fwd;
  kart.latSpeed = lat;
}

// Circle push-apart so the grid feels physical; faster kart keeps momentum.
export function collideKarts(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const d2 = dx * dx + dy * dy, min = 44;
  if (d2 >= min * min || d2 === 0) return false;
  const d = Math.sqrt(d2), push = (min - d) / 2, nx = dx / d, ny = dy / d;
  a.x -= nx * push; a.y -= ny * push;
  b.x += nx * push; b.y += ny * push;
  const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (rel < 0) {
    const j = -rel * 0.42;
    a.vx -= nx * j; a.vy -= ny * j;
    b.vx += nx * j; b.vy += ny * j;
  }
  return true;
}

// One hit = one spin, unless the kerupuk shield eats it. Returns what happened.
export function applyHit(kart, kind) {
  if (kart.spinT > 0 || kart.finished) return 'immune';
  if (kart.shield) { kart.shield = false; return 'shielded'; }
  if (kind === 'esteh') { kart.slowT = 2.2; kart.hitsTaken++; return 'slowed'; }
  kart.spinT = 0.85;
  kart.drifting = false; kart.driftCharge = 0;
  kart.hitsTaken++;
  return 'spun';
}
