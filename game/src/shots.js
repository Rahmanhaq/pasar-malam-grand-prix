// Screenshot staging (?shot=cover|title|action|podium). Each preset builds a
// real race state through the same constructors the game uses, then poses it
// so every required element reads at thumbnail size: track, grid, items,
// lap counter, finish. Cover packs all five into one frame.
import { TRACKS, pointAt } from './tracks.js';
import { newRace, gridSlot } from './race.js';
import { emptyProfile } from './badges.js';

function poseOnTrack(race, kart, s, lateralOff, angleKick = 0) {
  const p = pointAt(race.track, s);
  const nx = -Math.sin(p.angle), ny = Math.cos(p.angle);
  kart.x = p.x + nx * lateralOff; kart.y = p.y + ny * lateralOff;
  kart.angle = p.angle + angleKick;
  kart.s = s; kart.nearIndex = p.index; kart.lateral = lateralOff;
  kart.vx = Math.cos(kart.angle) * 320; kart.vy = Math.sin(kart.angle) * 320;
}

export function coverShot() {
  const race = newRace({ track: TRACKS[0], mode: 'gp', garageIndex: 2, seed: 7, gp: { round: 1, points: [18,14,20,9,11,5,7,3] }, weather: { id:'rain', name:'HUJAN DERAS', grip:0.55 } });
  race.phase = 'racing'; race.time = 4.2; race.message = ''; race.messageT = 0;
  // Whole grid just launched toward the FINISH banner, player surging to 3rd.
  const order = [1, 2, 0, 3, 4, 5, 6, 7];
  race.karts.forEach((kart) => {
    const slot = order.indexOf(kart.id);
    const g = gridSlot(race.track, slot);
    // Roll the grid forward so the banner + checkers sit inside the frame.
    const s = race.track.length - 150 - Math.floor(slot / 2) * 82;
    poseOnTrack(race, kart, s, (slot % 2 === 0 ? -1 : 1) * race.track.width * 0.24);
    kart.position = slot + 1; kart.lap = 1;
    kart.progress = s - race.track.length;
  });
  race.karts[0].item = 'kopi'; race.karts[0].kopiT = 5; race.karts[0].boostT = 1.4; race.playerItemFlash = 0.4;
  race.karts[2].item = 'petasan'; race.karts[4].shield = true; race.karts[5].item = 'durian';
  // Bring a row of gift boxes into the frame just past the finish line.
  race.boxes.slice(0, 3).forEach((box, i) => {
    const p = pointAt(race.track, 130);
    const nx = -Math.sin(p.angle), ny = Math.cos(p.angle);
    box.x = p.x + nx * (i - 1) * 40; box.y = p.y + ny * (i - 1) * 40; box.active = true;
  });
  const finish = pointAt(race.track, 0);
  const view = { x: finish.x + 130, y: finish.y - 55, zoom: 0.86 };
  return { screen: 'race', race, view, coverTitle: true };
}

export function titleShot() {
  const profile = emptyProfile();
  profile.stars = 5; profile.races = 9; profile.wins = 3;
  for (const id of ['first-flag','podium','champion','comeback','drift-10','durian-hit','shortcut','clean-race'])
    profile.badges[id] = true;
  return { screen: 'title', profile,
    menu: { tracks: TRACKS, trackIndex: 0, modeIndex: 0, garageIndex: 2, focus: 'garage' } };
}

export function actionShot() {
  const race = newRace({ track: TRACKS[1], mode: 'single', garageIndex: 1, seed: 11, trackIndex: 1 });
  race.phase = 'racing'; race.time = 54.6;
  race.message = 'DURIAN HIT!'; race.messageT = 2;
  const base = race.track.length * 0.42;
  const poses = [
    { id: 0, ds: 0, off: -18, kick: -0.38 },   // player mid-drift
    { id: 1, ds: 150, off: 22, kick: 0.9 },    // rival spinning on the durian
    { id: 2, ds: 330, off: -26, kick: 0 },
    { id: 3, ds: -170, off: 26, kick: 0.1 },
    { id: 4, ds: -320, off: -20, kick: 0 },
    { id: 5, ds: 520, off: 14, kick: 0 },
    { id: 6, ds: -480, off: 8, kick: 0 },
    { id: 7, ds: -640, off: -28, kick: 0 },
  ];
  for (const pose of poses) {
    const kart = race.karts[pose.id];
    poseOnTrack(race, kart, base + pose.ds, pose.off, pose.kick);
    kart.lap = 2; kart.progress = race.track.length + base + pose.ds;
  }
  const p = race.karts[0];
  p.position = 3; p.drifting = true; p.driftCharge = 0.9; p.boostT = 1.2; p.turboFlame = true;
  p.item = 'petasan'; p.shield = true; p.bestLap = 25.8;
  race.karts[1].position = 2; race.karts[1].spinT = 0.6;
  race.karts[2].position = 1; race.karts[3].position = 4; race.karts[4].position = 5;
  race.karts[5].position = 6; race.karts[6].position = 7; race.karts[7].position = 8;
  race.karts[3].item = 'sambal'; race.karts[3].boostT = 1;
  // The durian that just spun the rival + a petasan already in flight.
  const victim = race.karts[1];
  race.hazards.push({ kind: 'durian', x: victim.x - 30, y: victim.y + 26, owner: 0, age: 2, life: 26 });
  race.hazards.push({ kind: 'esteh', x: race.karts[3].x - 70, y: race.karts[3].y + 30, owner: 3, age: 3, life: 18 });
  race.projectiles.push({ x: p.x + 190, y: p.y - 60, angle: p.angle, speed: 620, owner: 0, target: 2, age: 0.4 });
  // Gift boxes in frame ahead.
  race.boxes.slice(0, 3).forEach((box, i) => {
    const q = pointAt(race.track, base + 260);
    const nx = -Math.sin(q.angle), ny = Math.cos(q.angle);
    box.x = q.x + nx * (i - 1) * 40; box.y = q.y + ny * (i - 1) * 40; box.active = true;
  });
  return { screen: 'race', race, view: { x: p.x + 60, y: p.y - 10, zoom: 1.04 } };
}

export function podiumShot() {
  const race = newRace({ track: TRACKS[0], mode: 'gp', garageIndex: 2, seed: 7,
    gp: { round: 0, points: [10, 8, 6, 5, 4, 3, 2, 1] } });
  race.phase = 'results'; race.time = 68.8;
  const order = [0, 2, 1, 4, 3, 6, 5, 7];
  race.results = order.map((id, i) => ({
    id, name: race.karts[id].name, position: i + 1,
    time: 68.8 + i * 1.8, bestLap: 21.8 + i * 0.7, points: [10,8,6,5,4,3,2,1][i],
  }));
  race.karts.forEach((k) => { k.position = order.indexOf(k.id) + 1; k.lap = 3; k.finished = true; });
  race.karts[0].bestLap = 21.8; race.karts[0].item = null;
  const profile = emptyProfile(); profile.stars = 8;
  return { screen: 'results', race, profile, earned: ['champion', 'comeback'] };
}

export function shotPreset(name) {
  if (name === 'cover') return coverShot();
  if (name === 'title') return titleShot();
  if (name === 'action') return actionShot();
  if (name === 'podium') return podiumShot();
  return null;
}
