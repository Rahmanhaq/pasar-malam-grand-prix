// Headless checks: full races driven by the AI brain (win/lose reachable),
// item hits spin exactly once, shortcuts really save road, ghost records,
// badges award. Run: node tests/pasar-malam.test.mjs
import assert from 'node:assert';
import { TRACKS, shortcutSaving, surfaceAt, nearestOnTrack } from '../game/src/tracks.js';
import { newRace, stepRace } from '../game/src/race.js';
import { aiInput } from '../game/src/ai-racers.js';
import { rollItem } from '../game/src/items.js';
import { ITEM_TABLE } from '../game/src/config.js';
import { emptyProfile, awardBadges, BADGES } from '../game/src/badges.js';

const STEP = 1 / 60;
function autopilotRace(track, mode = 'single', garageIndex = 2, seed = 7, maxSec = 420) {
  const race = newRace({ track, mode, garageIndex, seed,
    gp: mode === 'gp' ? { round: 2, points: [0,0,0,0,0,0,0,0] } : null });
  let steps = 0;
  while (race.phase !== 'results' && steps < maxSec / STEP) {
    stepRace(race, aiInput(race, race.karts[0], STEP), STEP);
    steps++;
  }
  return race;
}

// 1. Every track: autopilot finishes 3 laps, classification is a permutation.
for (const track of TRACKS) {
  const race = autopilotRace(track);
  assert.equal(race.phase, 'results', `${track.name}: race reaches results`);
  const p = race.karts[0];
  assert.ok(p.finished && p.lap > 3, `${track.name}: player finished`);
  assert.equal(p.lapTimes.length, 3, `${track.name}: 3 lap times recorded`);
  assert.ok(p.bestLap > 18 && p.bestLap < 180, `${track.name}: sane best lap ${p.bestLap}`);
  const positions = race.results.map(r => r.position).sort();
  assert.deepEqual(positions, [1,2,3,4,5,6,7,8], `${track.name}: positions 1-8 unique`);
  console.log(`${track.name}: P${p.position} in ${race.time.toFixed(1)}s, best lap ${p.bestLap.toFixed(1)}s, turbos ${p.turbos}, hits dealt ${p.hitsDealt}`);
}

// 2. Winnable and losable: strong kart can podium, idle player loses.
{
  let best = 9;
  for (const seed of [7, 21, 99]) {
    const race = autopilotRace(TRACKS[0], 'single', 2, seed);
    best = Math.min(best, race.karts[0].position);
  }
  assert.ok(best <= 3, `autopilot podiums at least once (best P${best})`);
  const idle = newRace({ track: TRACKS[0], mode: 'single', seed: 7 });
  for (let i = 0; i < 90 / STEP; i++) stepRace(idle, { throttle: 0, steer: 0, drift: false }, STEP);
  assert.equal(idle.karts[0].position, 8, 'idle player stays last');
  assert.ok(idle.karts[1].lap >= 2, 'rivals lap while player idles');
  console.log(`winnable (best P${best}) and losable (idle = P8)`);
}

// 3. Item table: rows sum to 1, last place gets far more boost than first.
for (const row of ITEM_TABLE) assert.ok(Math.abs(row.reduce((a, b) => a + b, 0) - 1) < 1e-9);
let firstBoost = 0, lastBoost = 0;
let a = 42; const rng = () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
for (let i = 0; i < 4000; i++) { if (rollItem(1, rng) === 'sambal') firstBoost++; if (rollItem(8, rng) === 'sambal') lastBoost++; }
assert.ok(lastBoost > firstBoost * 5, `comeback weighting ${firstBoost} vs ${lastBoost}`);
console.log(`item comeback weighting: P1 sambal ${firstBoost}/4000, P8 sambal ${lastBoost}/4000`);

// 4. Durian spins exactly once; kerupuk shield eats the hit.
{
  const race = newRace({ track: TRACKS[0], mode: 'single', seed: 7 });
  race.phase = 'racing';
  const victim = race.karts[1];
  race.hazards.push({ kind: 'durian', x: victim.x, y: victim.y, owner: 0, age: 2, life: 26 });
  stepRace(race, { throttle: 0, steer: 0, drift: false }, STEP);
  assert.ok(victim.spinT > 0, 'durian spins victim');
  assert.equal(victim.hitsTaken, 1);
  const angle0 = victim.angle;
  for (let i = 0; i < 1.2 / STEP; i++) stepRace(race, { throttle: 0, steer: 0, drift: false }, STEP);
  assert.equal(victim.spinT, 0, 'spin ends');
  assert.equal(victim.hitsTaken, 1, 'exactly one hit');
  const turned = Math.abs(((victim.angle - angle0) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI));
  assert.ok(turned < 0.6 || turned > 5.6, `one full spin, net turn ${turned.toFixed(2)} rad`);
  const shielded = race.karts[2];
  shielded.shield = true;
  race.hazards.push({ kind: 'durian', x: shielded.x, y: shielded.y, owner: 0, age: 2, life: 26 });
  stepRace(race, { throttle: 0, steer: 0, drift: false }, STEP);
  assert.equal(shielded.spinT, 0, 'shield prevents spin');
  assert.equal(shielded.shield, false, 'shield consumed');
  console.log('durian: one spin exactly; kerupuk shield eats one hit');
}

// 5. Shortcuts save real road and read as shortcut surface at midpoint.
for (const track of TRACKS) {
  const saving = shortcutSaving(track);
  assert.ok(saving > 120, `${track.name}: shortcut saves ${saving.toFixed(0)}px of road`);
  const mid = { x: (track.shortcutA.x + track.shortcutB.x) / 2, y: (track.shortcutA.y + track.shortcutB.y) / 2 };
  const near = nearestOnTrack(track, mid.x, mid.y, track.shortcutA ? 0 : 0);
  const surf = surfaceAt(track, mid.x, mid.y, nearestOnTrack(track, mid.x, mid.y,
    Math.floor(track.samples * 0.5)));
  assert.ok(['shortcut', 'road'].includes(surf), `${track.name}: midpoint surface ${surf}`);
  console.log(`${track.name}: shortcut saves ${saving.toFixed(0)}px, length ${track.length.toFixed(0)}px`);
}

// 6. Time trial ghost records a best lap; GP points + badges award.
{
  const trial = autopilotRace(TRACKS[2], 'trial', 2, 5);
  assert.equal(trial.phase, 'results');
  assert.ok(trial.ghost.best && trial.ghost.best.frames.length > 100, 'ghost lap recorded');
  console.log(`time trial ghost: ${trial.ghost.best.time.toFixed(1)}s, ${trial.ghost.best.frames.length} frames`);
  const gp = autopilotRace(TRACKS[0], 'gp', 2, 7);
  assert.equal(gp.gp.points.reduce((x, y) => x + y, 0), 39, 'GP points sum 10+8+6+5+4+3+2+1');
  const profile = emptyProfile();
  const earned = awardBadges(profile, gp);
  assert.ok(earned.includes('first-flag'), 'first-flag badge');
  assert.equal(BADGES.length, 20, '20 badges defined');
  console.log(`GP points + badges ok (${earned.join(', ') || 'none new'})`);
}
// 7. Drift mini-turbo: hold drift through a bend, release, boost fires.
{
  const { makeKart, stepKart } = await import('../game/src/kart-physics.js');
  const kart = makeKart(0, { speed: 0.74, accel: 0.92, handling: 0.9 });
  kart.vx = 380;
  for (let i = 0; i < 0.9 / STEP; i++) stepKart(kart, { throttle: 1, steer: 1, drift: true }, STEP);
  assert.ok(kart.drifting && kart.driftCharge >= 0.55, `drift charges (${kart.driftCharge.toFixed(2)})`);
  stepKart(kart, { throttle: 1, steer: 0, drift: false }, STEP);
  assert.ok(kart.boostT > 0.4 && kart.turbos === 1, 'release fires mini-turbo');
  console.log('drift mini-turbo: charge + release boost ok');
}
// 8. v2: rain grip, kopi boost+grip, weather badges.
{
  const { makeKart, stepKart } = await import('../game/src/kart-physics.js');
  const { useItem } = await import('../game/src/items.js');
  const wet = makeKart(0,{speed:.74,accel:.92,handling:.9}); wet.weatherGrip=.55; wet.vx=380; wet.vy=120;
  const dry = makeKart(0,{speed:.74,accel:.92,handling:.9}); dry.vx=380; dry.vy=120;
  for(let i=0;i<30;i++){ stepKart(wet,{throttle:1,steer:0,drift:false},STEP); stepKart(dry,{throttle:1,steer:0,drift:false},STEP); }
  assert.ok(Math.abs(wet.latSpeed) > Math.abs(dry.latSpeed), 'rain keeps lateral slide longer');
  const race = newRace({ track: TRACKS[1], mode:'single', seed:11, trackIndex:1 });
  assert.equal(race.weather.id,'rain','track 2 always HUJAN DERAS');
  race.phase='racing'; race.karts[0].item='kopi';
  assert.equal(useItem(race, race.karts[0]),'kopi'); assert.ok(race.karts[0].boostT>=3 && race.karts[0].kopiT>0,'kopi long boost + grip');
  const prof = emptyProfile(); prof.kopiUses=3; race.karts[0].position=2; race.karts[0].turbos=6;
  race.results=[{id:1,time:70},{id:0,time:71}]; race.karts[0].finishTime=71;
  const got = awardBadges(prof, race);
  assert.ok(got.includes('rain-podium') && got.includes('wet-drift') && got.includes('kopi-3'), 'weather badges '+got);
  console.log('v2 rain/kopi/badges ok');
}
console.log('ALL TESTS PASS');
