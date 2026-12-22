// Race state machine: starting grid, countdown, laps measured against the
// centreline, live positions, finish order, Grand Prix points and the
// time-trial ghost. Pure simulation — render.js only draws this state.
import { LAPS, RACERS, GARAGE, GP_POINTS, weatherFor } from './config.js';
import { pointAt, nearestOnTrack, surfaceAt } from './tracks.js';
import { makeKart, stepKart, collideKarts } from './kart-physics.js';
import { makeItemBoxes, stepItemBoxes, rollItem, useItem, stepHazards, stepProjectiles } from './items.js';
import { aiInput, aiStatsFor } from './ai-racers.js';

export function seededRng(seed) {
  let a = seed >>> 0 || 1;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

// Grid: two columns behind the finish line, player starts 8th (comeback
// story) in races, alone on pole in time trial.
export function gridSlot(track, slot) {
  const row = Math.floor(slot / 2), col = slot % 2;
  const s = track.length - 70 - row * 78;
  const p = pointAt(track, s);
  const nx = -Math.sin(p.angle), ny = Math.cos(p.angle);
  const off = (col === 0 ? -1 : 1) * track.width * 0.24;
  return { x: p.x + nx * off, y: p.y + ny * off, angle: p.angle, s };
}

export function newRace({ track, mode = 'single', garageIndex = 0, seed = 7, gp = null, trackIndex = 0, weather = null }) {
  const wx = weather || weatherFor(seed, trackIndex);
  const rng = seededRng(seed);
  const solo = mode === 'trial';
  const karts = [];
  const count = solo ? 1 : 8;
  for (let i = 0; i < count; i++) {
    const isPlayer = i === 0;
    const stats = isPlayer
      ? { speed: GARAGE[garageIndex].speed, accel: GARAGE[garageIndex].accel, handling: GARAGE[garageIndex].handling }
      : aiStatsFor(i - 1);
    const kart = makeKart(i, stats);
    kart.name = RACERS[i].name;
    kart.aiSkill = isPlayer ? 1 : stats.skill;
    kart.weatherGrip = wx.grip;
    kart.aiOffset = isPlayer ? 0 : (rng() * 1.4 - 0.7);
    kart.aiItemTimer = 3 + rng() * 5;
    const slot = solo ? 0 : (isPlayer ? 7 : i - 1);
    const g = gridSlot(track, slot);
    kart.x = g.x; kart.y = g.y; kart.angle = g.angle;
    kart.s = g.s; kart.prevS = g.s;
    kart.nearIndex = pointAt(track, g.s).index;
    kart.progress = g.s - track.length; // negative until first crossing
    kart.position = slot + 1; kart.worstPosition = slot + 1;
    karts.push(kart);
  }
  return {
    track, mode, garageIndex, seed, rng, karts, weather: wx,
    boxes: solo ? [] : makeItemBoxes(track),
    hazards: [], projectiles: [], events: [],
    phase: 'countdown', countdown: 3.2, time: 0,
    gp, // {round, points:[8]} when mode==='gp'
    ghost: { recording: [], best: null, lapT: 0 },
    message: '', messageT: 0, playerItemFlash: 0,
  };
}

function updateProgress(race, kart) {
  const track = race.track;
  const near = nearestOnTrack(track, kart.x, kart.y, kart.nearIndex);
  kart.nearIndex = near.index;
  kart.lateral = near.lateral;
  kart.surface = surfaceAt(track, kart.x, kart.y, near);
  if (kart.surface === 'shortcut') kart.shortcutUsed = true;
  const prevS = kart.s;
  kart.s = near.s;
  // Lap crossing: s wraps from near length to near 0 while moving forward.
  // The grid sits behind the line, so the first crossing starts lap 1.
  if (prevS > track.length * 0.8 && kart.s < track.length * 0.2 && !kart.finished) {
    if (!kart.started) {
      kart.started = true; kart.lap = 1; kart.lapStart = race.time;
    } else {
      const lapTime = race.time - kart.lapStart;
      kart.lapTimes.push(lapTime);
      if (lapTime < kart.bestLap) kart.bestLap = lapTime;
      kart.lapStart = race.time;
      if (kart.id === 0 && race.mode === 'trial') finishGhostLap(race, lapTime);
      kart.lap++;
      if (kart.lap > LAPS) {
        kart.finished = true;
        kart.finishTime = race.time;
        race.events.push({ type: 'finish', kart: kart.id, time: race.time });
      } else if (kart.id === 0 && kart.lap === LAPS) {
        race.message = 'FINAL LAP!'; race.messageT = 2.2; race.events.push({ type: 'lap', kart: 0 });
      } else if (kart.id === 0) {
        race.message = `LAP ${kart.lap}/${LAPS}`; race.messageT = 1.6; race.events.push({ type: 'lap', kart: 0 });
      }
    }
  }
  if (prevS < track.length * 0.2 && kart.s > track.length * 0.8 && kart.lap > 1 && !kart.finished) {
    kart.lap--; // reversed over the line: no free lap
  }
  kart.progress = kart.started
    ? (kart.lap - 1) * track.length + kart.s
    : kart.s - track.length;
  if (kart.finished) kart.progress += 1e7 - kart.finishTime; // freeze order
}

function updatePositions(race) {
  const sorted = [...race.karts].sort((a, b) => b.progress - a.progress);
  sorted.forEach((k, i) => {
    k.position = i + 1;
    if (k.position > k.worstPosition) k.worstPosition = k.position;
  });
  return sorted;
}

function finishGhostLap(race, lapTime) {
  const g = race.ghost;
  if (!g.best || lapTime < g.best.time) g.best = { time: lapTime, frames: g.recording };
  g.recording = []; g.lapT = 0;
}

// One fixed simulation step. playerInput: {throttle, steer, drift, useItem}
export function stepRace(race, playerInput, dt) {
  race.events = [];
  if (race.phase === 'countdown') {
    race.countdown -= dt;
    if (race.countdown <= 0) { race.phase = 'racing'; race.message = 'GO!'; race.messageT = 1.1; }
    return race.events;
  }
  if (race.phase !== 'racing') return race.events;
  race.time += dt;
  race.messageT = Math.max(0, race.messageT - dt);
  race.playerItemFlash = Math.max(0, race.playerItemFlash - dt);

  for (const kart of race.karts) {
    if (kart.finished && kart.id !== 0) {
      // Finished rivals cruise home so the podium scene stays alive.
      stepKart(kart, aiInput(race, kart, dt), dt);
      continue;
    }
    let input;
    if (kart.id === 0) {
      input = playerInput;
      if (input.useItem) {
        const ev = useItem(race, kart);
        if (ev) race.events.push({ type: 'use', kind: ev, kart: 0 });
      }
    } else {
      input = aiInput(race, kart, dt);
      if (input.useItem) {
        const ev = useItem(race, kart);
        if (ev) race.events.push({ type: 'use', kind: ev, kart: kart.id });
      }
    }
    stepKart(kart, input, dt);
  }
  for (let i = 0; i < race.karts.length; i++)
    for (let j = i + 1; j < race.karts.length; j++)
      collideKarts(race.karts[i], race.karts[j]);

  for (const kart of race.karts) updateProgress(race, kart);
  const standings = updatePositions(race);

  // Item box pickups (empty hands only, brief cooldown after use).
  stepItemBoxes(race.boxes, dt);
  for (const kart of race.karts) {
    if (kart.item || kart.finished || kart.itemCooldown > 0) continue;
    for (const box of race.boxes) {
      if (!box.active) continue;
      if (Math.hypot(kart.x - box.x, kart.y - box.y) < 40) {
        box.active = false; box.respawnT = 6;
        kart.item = rollItem(kart.position, race.rng);
        kart.itemCooldown = 0.4;
        if (kart.id === 0) race.playerItemFlash = 0.6;
        race.events.push({ type: 'pickup', kart: kart.id, item: kart.item });
        break;
      }
    }
  }
  stepHazards(race, dt, race.events);
  stepProjectiles(race, dt, race.events);

  // Time-trial ghost recording at 20 Hz.
  if (race.mode === 'trial') {
    const p = race.karts[0], g = race.ghost;
    g.lapT += dt;
    if (g.recording.length === 0 || g.lapT - g.recording[g.recording.length - 1].t >= 0.05) {
      g.recording.push({ t: g.lapT, x: p.x, y: p.y, angle: p.angle });
    }
  }

  // Race ends for the player on finish; rivals get classified by progress.
  const player = race.karts[0];
  if (player.finished) {
    race.phase = 'results';
    race.results = standings.map((k, i) => ({
      id: k.id, name: k.name, position: i + 1,
      time: k.finished ? k.finishTime : null,
      bestLap: k.bestLap, points: race.mode === 'gp' ? GP_POINTS[i] : 0,
    }));
    if (race.mode === 'gp' && race.gp) {
      for (const r of race.results) race.gp.points[r.id] += r.points;
    }
  }
  return race.events;
}

export function ghostPose(race) {
  const g = race.ghost;
  if (!g.best || race.mode !== 'trial') return null;
  const frames = g.best.frames, t = g.lapT % g.best.time;
  let lo = 0, hi = frames.length - 1;
  if (!frames.length) return null;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (frames[mid].t <= t) lo = mid; else hi = mid - 1; }
  return frames[lo];
}

export function formatTime(sec) {
  if (!isFinite(sec) || sec == null) return '--:--.-';
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}
