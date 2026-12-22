// Twenty badges + star bank that unlocks the garage. Stored in localStorage
// when available; pure evaluation function so node tests can verify unlocks.
export const BADGES = [
  { id: 'first-flag',    name: 'First Flag',       tell: 'Finish any race' },
  { id: 'podium',        name: 'Podium Becak',     tell: 'Finish top 3' },
  { id: 'champion',      name: 'Pasar Champion',   tell: 'Win a race from 8th on the grid' },
  { id: 'gp-champion',   name: 'Grand Prix Raja',  tell: 'Win the 3-track Grand Prix' },
  { id: 'comeback',      name: 'Comeback King',    tell: 'Podium after running last' },
  { id: 'drift-10',      name: 'Drift Sepuluh',    tell: '10 mini-turbos in one race' },
  { id: 'sambal-5',      name: 'Sambal Addict',    tell: 'Use 5 Sambal Boosts (career)' },
  { id: 'durian-hit',    name: 'Durian Sniper',    tell: 'Spin a rival with a Durian Drop' },
  { id: 'petasan-hit',   name: 'Petasan Pilot',    tell: 'Spin a rival with a homing petasan' },
  { id: 'shield-save',   name: 'Kerupuk Saved Me', tell: 'Shield eats a hit' },
  { id: 'shortcut',      name: 'Gang Runner',      tell: 'Use a shortcut gang' },
  { id: 'shortcut-all',  name: 'All Three Gangs',  tell: 'Shortcut on every track' },
  { id: 'clean-race',    name: 'Clean Becak',      tell: 'Finish without being spun' },
  { id: 'photo-finish',  name: 'Photo Finish',     tell: 'Win by under 1 second' },
  { id: 'trial-ghost',   name: 'Ghost Chaser',     tell: 'Set a time-trial ghost lap' },
  { id: 'star-collector',name: 'Star Collector',   tell: 'Bank 5 stars, unlock Bianglala GT' },
  { id: 'rain-podium',   name: 'Rain Becak',       tell: 'Podium in HUJAN DERAS rain' },
  { id: 'kopi-3',        name: 'Kopi Tubruk Fan',  tell: 'Use 3 Kopi Tubruk (career)' },
  { id: 'wet-drift',     name: 'Wet Drift Raja',   tell: '5 mini-turbos in one rainy race' },
  { id: 'cup-sweep',     name: 'Cup Sweep',        tell: 'Win a GP race on every track' },
];

export function emptyProfile() {
  return { badges: {}, stars: 0, sambalUses: 0, kopiUses: 0, shortcuts: {}, gpWins: {}, races: 0, wins: 0 };
}

export function loadProfile(storage) {
  try {
    const raw = storage && storage.getItem('pasar-malam-gp');
    if (raw) return { ...emptyProfile(), ...JSON.parse(raw) };
  } catch { /* private mode: play without saving */ }
  return emptyProfile();
}
export function saveProfile(storage, profile) {
  try { storage && storage.setItem('pasar-malam-gp', JSON.stringify(profile)); } catch { /* ignore */ }
}

// Evaluate a finished race against the profile. Returns newly earned badge ids.
export function awardBadges(profile, race) {
  const earned = [];
  const give = (id) => { if (!profile.badges[id]) { profile.badges[id] = true; earned.push(id); } };
  const player = race.karts[0];
  const pos = player.position;
  profile.races++;
  if (pos === 1) profile.wins++;
  if (pos <= 3) profile.stars += 4 - pos; // 3/2/1 stars for 1st/2nd/3rd
  give('first-flag');
  if (pos <= 3) give('podium');
  if (pos === 1 && race.mode !== 'trial') give('champion');
  if (pos <= 3 && player.worstPosition >= 8) give('comeback');
  if (player.turbos >= 10) give('drift-10');
  if (profile.sambalUses >= 5) give('sambal-5');
  if (player.shortcutUsed) {
    give('shortcut');
    profile.shortcuts[race.track.id] = true;
    if (Object.keys(profile.shortcuts).length >= 3) give('shortcut-all');
  }
  if (player.hitsTaken === 0 && race.mode !== 'trial') give('clean-race');
  const second = race.results && race.results[1];
  if (pos === 1 && second && second.time && second.time - player.finishTime < 1) give('photo-finish');
  if (race.mode === 'trial' && race.ghost.best) give('trial-ghost');
  if (profile.stars >= 5) give('star-collector');
  if (race.weather && race.weather.id === 'rain' && pos <= 3) give('rain-podium');
  if (race.weather && race.weather.id !== 'clear' && player.turbos >= 5) give('wet-drift');
  if ((profile.kopiUses||0) >= 3) give('kopi-3');
  if (race.mode === 'gp' && pos === 1) { profile.gpWins = profile.gpWins || {}; profile.gpWins[race.track.id] = true; if (Object.keys(profile.gpWins).length >= 3) give('cup-sweep'); }
  if (race.mode === 'gp' && race.gp && race.gp.round >= 2) {
    const best = Math.max(...race.gp.points);
    if (race.gp.points[0] === best) give('gp-champion');
  }
  return earned;
}

// Event-driven badges (hits, shield saves) awarded mid-race.
export function awardEventBadge(profile, event) {
  const give = (id) => { if (!profile.badges[id]) { profile.badges[id] = true; return id; } return null; };
  if (event.type === 'hit' && event.owner === 0 && event.result === 'spun') {
    if (event.kind === 'durian') return give('durian-hit');
    if (event.kind === 'petasan') return give('petasan-hit');
  }
  if (event.type === 'hit' && event.victim === 0 && event.result === 'shielded') return give('shield-save');
  return null;
}
