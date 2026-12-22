// AI becak drivers: follow a racing line (centreline + personal lateral
// offset), brake for curvature ahead, drift the fast bends, use items with
// intent, and rubber-band gently so comebacks stay possible but wins are earned.
import { pointAt } from './tracks.js';

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

export function aiInput(race, kart, dt) {
  const track = race.track;
  const speed = Math.hypot(kart.vx, kart.vy);
  // Look ahead further the faster we go; offset wanders so lines differ.
  const look = 90 + speed * 0.55;
  const wobble = Math.sin(race.time * 0.35 + kart.id * 1.7) * 0.16;
  const target = pointAt(track, kart.s + look);
  const nx = -Math.sin(target.angle), ny = Math.cos(target.angle);
  const off = (kart.aiOffset + wobble) * track.width * 0.34;
  const tx = target.x + nx * off, ty = target.y + ny * off;
  const want = Math.atan2(ty - kart.y, tx - kart.x);
  const diff = angleDiff(want, kart.angle);
  const steer = Math.max(-1, Math.min(1, diff * 2.4));

  // Brake for the tightest curve in the next stretch, scaled by skill.
  let worstCurve = 0;
  for (let ahead = 40; ahead < 320; ahead += 40) {
    worstCurve = Math.max(worstCurve, pointAt(track, kart.s + ahead).curve);
  }
  const cornerSpeed = Math.max(185, 458 - worstCurve * 430 * (1.06 - kart.aiSkill * 0.18));
  let throttle = 1;
  if (speed > cornerSpeed && Math.abs(diff) > 0.16) throttle = speed > cornerSpeed + 90 ? -0.7 : 0.15;

  // Rubber band: trailing AI gets a whisper of pace, leaders ease a touch.
  const leader = race.karts.reduce((m, k) => Math.max(m, k.progress), 0);
  const gap = leader - kart.progress;
  kart.aiPace = 1 + Math.max(-0.045, Math.min(0.11, gap / 6500)); // v2: catch-up you can feel

  // Drift long bends when charge can pay off.
  const drift = Math.abs(diff) > 0.3 && speed > 240 && worstCurve > 0.12;

  // Item intent: boosts on straights, drops when chased, fire when close.
  kart.aiItemTimer -= dt;
  let useItemNow = false;
  if (kart.item && kart.aiItemTimer <= 0) {
    const chaser = race.karts.some(k => k.id !== kart.id &&
      kart.progress - k.progress > 0 && kart.progress - k.progress < 260);
    const prey = race.karts.some(k => k.id !== kart.id &&
      k.progress - kart.progress > 0 && k.progress - kart.progress < 1500);
    if ((kart.item === 'sambal' || kart.item === 'kopi') && worstCurve < 0.14) useItemNow = true;
    else if ((kart.item === 'durian' || kart.item === 'esteh') && chaser) useItemNow = true;
    else if (kart.item === 'petasan' && prey) useItemNow = true;
    else if (kart.item === 'kerupuk') useItemNow = true;
    if (useItemNow) kart.aiItemTimer = 2.5 + (kart.id % 3);
  }
  return { throttle, steer, drift, useItem: useItemNow };
}

// Skill spread for the seven rivals: front of grid is quicker, nobody is
// unbeatable, and the player kart stats come from the garage instead.
export function aiStatsFor(gridSlot) {
  const t = gridSlot / 7; // 0 = pole rival … 1 = back marker
  return {
    speed: 0.71 - t * 0.24,
    accel: 0.67 - t * 0.22,
    handling: 0.8 - t * 0.2,
    skill: 0.96 - t * 0.14,
  };
}
