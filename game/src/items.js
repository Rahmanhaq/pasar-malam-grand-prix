// Item boxes, hazards and the homing petasan. Boxes sit in rows across the
// track and respawn; what you get is weighted by race position (comeback
// table in config.js) so last place gets fire and first place gets defence.
import { ITEM_KEYS, ITEM_TABLE } from './config.js';
import { pointAt } from './tracks.js';
import { applyHit } from './kart-physics.js';

export function rollItem(position, rng) {
  const row = ITEM_TABLE[Math.max(0, Math.min(7, position - 1))];
  let r = rng();
  for (let i = 0; i < ITEM_KEYS.length; i++) {
    r -= row[i];
    if (r <= 0) return ITEM_KEYS[i];
  }
  return ITEM_KEYS[ITEM_KEYS.length - 1];
}

// Rows of three gift boxes across the road, spaced round the lap.
export function makeItemBoxes(track) {
  const boxes = [];
  const rows = 7;
  for (let i = 0; i < rows; i++) {
    const s = track.length * (0.09 + i / rows);
    for (const off of [-0.3, 0, 0.3]) {
      const p = pointAt(track, s);
      const nx = -Math.sin(p.angle), ny = Math.cos(p.angle);
      boxes.push({ x: p.x + nx * off * track.width, y: p.y + ny * off * track.width,
                   s, active: true, respawnT: 0, phase: (i * 3 + off * 10) % 6.28 });
    }
  }
  return boxes;
}

export function stepItemBoxes(boxes, dt) {
  for (const b of boxes) {
    if (!b.active) { b.respawnT -= dt; if (b.respawnT <= 0) b.active = true; }
  }
}

// Use the held item. Mutates race hazards/projectiles; returns an event string
// the HUD/audio layer can announce ('boost', 'drop', 'shield', 'puddle', 'fire').
export function useItem(race, kart) {
  const item = kart.item;
  if (!item || kart.spinT > 0 || kart.finished) return null;
  kart.item = null;
  const behind = { x: kart.x - Math.cos(kart.angle) * 46, y: kart.y - Math.sin(kart.angle) * 46 };
  if (item === 'sambal') { kart.boostT = Math.max(kart.boostT, 1.9); kart.turboFlame = false; return 'boost'; }
  if (item === 'kopi') { kart.boostT = Math.max(kart.boostT, 3.2); kart.kopiT = 6; return 'kopi'; }
  if (item === 'kerupuk') { kart.shield = true; return 'shield'; }
  if (item === 'durian') {
    race.hazards.push({ kind: 'durian', x: behind.x, y: behind.y, owner: kart.id, age: 0, life: 26 });
    return 'drop';
  }
  if (item === 'esteh') {
    race.hazards.push({ kind: 'esteh', x: behind.x, y: behind.y, owner: kart.id, age: 0, life: 18 });
    return 'puddle';
  }
  if (item === 'petasan') {
    // Target: the kart directly ahead in the standings, if any.
    const ahead = race.karts.filter(k => k.id !== kart.id && !k.finished && k.progress > kart.progress)
      .sort((a, b) => a.progress - b.progress)[0];
    race.projectiles.push({ x: kart.x + Math.cos(kart.angle) * 34, y: kart.y + Math.sin(kart.angle) * 34,
      angle: kart.angle, speed: 620, owner: kart.id, target: ahead ? ahead.id : -1, age: 0 });
    return 'fire';
  }
  return null;
}

// Hazards: durian spins once and is consumed; es-teh puddle slows anyone
// rolling through (owner immune for the first second so drops are fair).
export function stepHazards(race, dt, events) {
  for (const hz of race.hazards) {
    hz.age += dt;
    for (const kart of race.karts) {
      if (kart.finished || kart.spinT > 0) continue;
      if (hz.owner === kart.id && hz.age < 1.2) continue;
      const d = Math.hypot(kart.x - hz.x, kart.y - hz.y);
      if (hz.kind === 'durian' && d < 34) {
        const res = applyHit(kart, 'durian');
        if (res !== 'immune') {
          hz.life = 0;
          if (res === 'spun') race.karts[hz.owner].hitsDealt++;
          events.push({ type: 'hit', kind: 'durian', victim: kart.id, owner: hz.owner, result: res, x: hz.x, y: hz.y });
        }
      } else if (hz.kind === 'esteh' && d < 44 && kart.slowT <= 0) {
        const res = applyHit(kart, 'esteh');
        if (res === 'slowed') events.push({ type: 'hit', kind: 'esteh', victim: kart.id, owner: hz.owner, result: res, x: hz.x, y: hz.y });
      }
    }
  }
  race.hazards = race.hazards.filter(h => h.age < h.life);
}

// Petasan: steers toward its target, faster than any kart, one spin on contact.
export function stepProjectiles(race, dt, events) {
  for (const p of race.projectiles) {
    p.age += dt;
    const target = race.karts[p.target];
    if (target && !target.finished) {
      const want = Math.atan2(target.y - p.y, target.x - p.x);
      let d = want - p.angle;
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      p.angle += Math.max(-3.4 * dt, Math.min(3.4 * dt, d));
    }
    p.x += Math.cos(p.angle) * p.speed * dt;
    p.y += Math.sin(p.angle) * p.speed * dt;
    for (const kart of race.karts) {
      if (kart.id === p.owner || kart.finished) continue;
      if (Math.hypot(kart.x - p.x, kart.y - p.y) < 36) {
        const res = applyHit(kart, 'petasan');
        if (res === 'spun') race.karts[p.owner].hitsDealt++;
        events.push({ type: 'hit', kind: 'petasan', victim: kart.id, owner: p.owner, result: res, x: p.x, y: p.y });
        p.age = 99;
        break;
      }
    }
  }
  race.projectiles = race.projectiles.filter(p => p.age < 7);
}
