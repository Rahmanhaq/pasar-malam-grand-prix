// PASAR MALAM GRAND PRIX — Becak Kart Chaos: entry point. Menu flow (track /
// mode / garage), fixed-step race loop, event sounds + badges, Grand Prix
// progression, pause, touch controls and screenshot presets (?shot=cover…).
import { W, H, GARAGE, MODES } from './config.js';
import { TRACKS } from './tracks.js';
import { newRace, stepRace } from './race.js';
import { aiInput } from './ai-racers.js';
import { drawRace, drawTitle, drawResults } from './render.js';
import { loadProfile, saveProfile, awardBadges, awardEventBadge } from './badges.js';
import { makeInput } from './input.js';
import { unlockAudio, toggleMute, engineSound, sfx } from './audio.js';
import { shotPreset } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const input = makeInput();
const profile = loadProfile(window.localStorage);

let screen = 'title'; // title | race | results
let menu = { tracks: TRACKS, trackIndex: 0, modeIndex: 1, garageIndex: 0, focus: 'track' };
let race = null, view = null, coverTitle = false;
let paused = false, awarded = false, earnedBadges = [];
let lastCountdown = 4, simTime = 0;

const preset = shotPreset(params.get('shot'));
const frozen = !!preset; // screenshot presets pose a state; never simulate it
if (preset) {
  screen = preset.screen;
  if (preset.race) race = preset.race;
  if (preset.view) view = preset.view;
  if (preset.menu) menu = preset.menu;
  if (preset.profile) Object.assign(profile, preset.profile);
  if (preset.earned) earnedBadges = preset.earned;
  coverTitle = !!preset.coverTitle;
}

function fit() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
}
addEventListener('resize', fit); fit();

function startRace(trackIndex, modeId, gp = null) {
  race = newRace({ track: TRACKS[trackIndex], mode: modeId,
    garageIndex: menu.garageIndex, seed: seed + trackIndex * 131, gp, trackIndex });
  screen = 'race'; view = null; coverTitle = false;
  paused = false; awarded = false; earnedBadges = []; lastCountdown = 4;
  status.textContent = `Race started: ${TRACKS[trackIndex].name}, ${modeId}. Lap 1 of 3.`;
  unlockAudio();
}

function handleEvents(events) {
  for (const ev of events) {
    if (ev.type === 'pickup' && ev.kart === 0) sfx.pickup();
    if (ev.type === 'use' && ev.kart === 0) {
      if (ev.kind === 'boost') { sfx.boost(); profile.sambalUses++; }
      else if (ev.kind === 'kopi') { sfx.boost(); profile.kopiUses = (profile.kopiUses||0)+1; }
      else if (ev.kind === 'shield') sfx.shield();
      else if (ev.kind === 'fire') sfx.fire();
      else sfx.drop();
    }
    if (ev.type === 'hit') {
      if (ev.victim === 0) { ev.result === 'shielded' ? sfx.shieldSave() : sfx.hit(); }
      if (ev.owner === 0 && ev.result === 'spun') {
        race.message = ev.kind === 'durian' ? 'DURIAN HIT!' : 'PETASAN HIT!';
        race.messageT = 1.6; sfx.hit();
      }
      const badge = awardEventBadge(profile, ev);
      if (badge) earnedBadges.push(badge);
    }
    if (ev.type === 'lap' && ev.kart === 0) sfx.lap();
    if (ev.type === 'finish' && ev.kart === 0) sfx.finish(race.karts[0].position === 1);
  }
}

function finishRace() {
  if (awarded) return;
  awarded = true;
  earnedBadges.push(...awardBadges(profile, race));
  saveProfile(window.localStorage, profile);
  screen = 'results';
  const p = race.karts[0];
  status.textContent = `Finished ${p.position} of ${race.karts.length} on ${race.track.name}.`;
}

function menuKeys() {
  const rows = ['track', 'mode', 'garage'];
  if (input.consume('arrowdown', 's')) { menu.focus = rows[Math.min(2, rows.indexOf(menu.focus) + 1)]; sfx.click(); }
  if (input.consume('arrowup', 'w')) { menu.focus = rows[Math.max(0, rows.indexOf(menu.focus) - 1)]; sfx.click(); }
  const dir = (input.consume('arrowright', 'd') ? 1 : 0) + (input.consume('arrowleft', 'a') ? -1 : 0);
  if (dir) {
    sfx.click();
    if (menu.focus === 'track') menu.trackIndex = (menu.trackIndex + dir + 3) % 3;
    if (menu.focus === 'mode') menu.modeIndex = (menu.modeIndex + dir + 3) % 3;
    if (menu.focus === 'garage') menu.garageIndex = (menu.garageIndex + dir + 3) % 3;
  }
  if (input.consume('1')) menu.trackIndex = 0;
  if (input.consume('2')) menu.trackIndex = 1;
  if (input.consume('3')) menu.trackIndex = 2;
  if (input.consume('enter', ' ')) {
    unlockAudio();
    if (profile.stars < GARAGE[menu.garageIndex].stars) menu.garageIndex = 0; // locked: fall back
    const modeId = MODES[menu.modeIndex].id;
    if (modeId === 'gp') startRace(0, 'gp', { round: 0, points: [0,0,0,0,0,0,0,0] });
    else startRace(menu.trackIndex, modeId);
  }
}

function resultsKeys() {
  if (input.consume('escape')) { screen = 'title'; race = null; }
  if (input.consume('enter', ' ')) {
    if (race.mode === 'gp' && race.gp && race.gp.round < 2) {
      const gp = { round: race.gp.round + 1, points: race.gp.points };
      startRace(gp.round, 'gp', gp);
    } else if (race.mode === 'gp') {
      screen = 'title'; race = null;
    } else {
      startRace(TRACKS.indexOf(race.track), race.mode);
    }
  }
}

const STEP = 1 / 60;
let acc = 0, last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - last) / 1000); last = now;
  simTime = frozen ? 2.0 : simTime + dt;
  if (input.consume('m')) toggleMute();
  if (frozen) { /* posed frame */ }
  else if (screen === 'title') menuKeys();
  else if (screen === 'results') resultsKeys();
  else if (screen === 'race' && race) {
    if (input.consume('p', 'escape')) paused = !paused;
    if (!paused) {
      acc += dt;
      while (acc >= STEP) {
        acc -= STEP;
        const before = race.phase;
        const events = stepRace(race, input.drive(), STEP);
        handleEvents(events);
        if (race.phase === 'countdown') {
          const n = Math.ceil(race.countdown);
          if (n < lastCountdown && n > 0) { sfx.countBeep(); lastCountdown = n; }
        }
        if (before === 'countdown' && race.phase === 'racing') sfx.goBeep();
        if (race.phase === 'results') { finishRace(); break; }
      }
      const p = race.karts[0];
      engineSound(Math.min(1, Math.hypot(p.vx, p.vy) / 620), race.phase === 'racing');
    }
  }
  draw();
}

function draw() {
  const scale = Math.min(canvas.width / W, canvas.height / H);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#120826'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale,
    (canvas.width - W * scale) / 2, (canvas.height - H * scale) / 2);
  if (screen === 'title') drawTitle(ctx, menu, profile, simTime);
  else if (screen === 'results' && race) drawResults(ctx, race, profile, earnedBadges, simTime);
  else if (race) {
    drawRace(ctx, race, simTime, view);
    if (coverTitle) {
      ctx.font = '44px "Arial Black", Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(10,4,24,0.92)';
      const title = '★ PASAR MALAM GRAND PRIX ★';
      ctx.strokeText(title, W / 2, 178); ctx.fillStyle = '#ffd23f'; ctx.fillText(title, W / 2, 178);
      ctx.font = '24px "Arial Black", Arial';
      const sub = 'Becak Kart Chaos — drift · sambal boost · durian drop';
      ctx.strokeText(sub, W / 2, 216); ctx.fillStyle = '#ffffff'; ctx.fillText(sub, W / 2, 216);
    }
    if (paused) {
      ctx.fillStyle = 'rgba(10,4,24,0.6)'; ctx.fillRect(0, 0, W, H);
      ctx.font = '64px "Arial Black", Arial'; ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd23f'; ctx.fillText('PAUSED — [P] resume', W / 2, H / 2);
    }
  }
}

// Touch: left/right steer bottom-left, gas/drift/item bottom-right.
canvas.addEventListener('pointerdown', (e) => { unlockAudio(); touchAt(e, true); });
canvas.addEventListener('pointerup', (e) => touchAt(e, false));
canvas.addEventListener('pointercancel', () => {
  Object.keys(input.touch).forEach(k => input.touch[k] = false);
});
function touchAt(e, down) {
  const r = canvas.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
  if (screen === 'title' && down) { input.consume(); menuKeysEnter(); return; }
  if (y < 0.55) return;
  if (x < 0.16) input.touch.left = down;
  else if (x < 0.32) input.touch.right = down;
  else if (x > 0.86) input.touch.gas = down;
  else if (x > 0.72) input.touch.drift = down;
  else if (x > 0.58) input.touch.item = down;
}
function menuKeysEnter() {
  if (profile.stars < GARAGE[menu.garageIndex].stars) menu.garageIndex = 0;
  const modeId = MODES[menu.modeIndex].id;
  if (modeId === 'gp') startRace(0, 'gp', { round: 0, points: [0,0,0,0,0,0,0,0] });
  else startRace(menu.trackIndex, modeId);
}

// Headless test API: drive the real simulation without a human.
window.__pasar = {
  get screen() { return screen; },
  get race() { return race; },
  get profile() { return profile; },
  start(trackIndex = 0, mode = 'single') { startRace(trackIndex, mode); },
  autopilot(seconds) {
    // Player kart driven by the AI brain: proves a full race can be won/lost.
    const steps = Math.floor(seconds / STEP);
    for (let i = 0; i < steps && race && race.phase !== 'results'; i++) {
      const brain = aiInput(race, race.karts[0], STEP);
      handleEvents(stepRace(race, brain, STEP));
    }
    if (race && race.phase === 'results') finishRace();
    draw();
    return race ? { phase: race.phase, position: race.karts[0].position,
      lap: race.karts[0].lap, time: race.time } : null;
  },
  draw,
};
draw();
requestAnimationFrame(frame);
