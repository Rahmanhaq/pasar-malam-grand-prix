// PASAR MALAM GRAND PRIX — Becak Kart Chaos: shared constants, racer roster,
// garage karts and item catalogue. Pure data, no DOM, so node tests import it.
export const W = 1280, H = 800;
export const LAPS = 3;
export const RACER_COUNT = 8;

// Eight becak-karts, distinct by colour first (judges read colour at thumbnail
// size), then by canopy pattern and driver name.
export const RACERS = [
  { name: 'YOU · Bang Becak', short: 'YOU',   body: '#e63b2e', canopy: '#ffd23f', helmet: '#fff3d6' },
  { name: 'Sate King',        short: 'SATE',  body: '#ff8c1a', canopy: '#7a2d12', helmet: '#ffe9c9' },
  { name: 'Ratu Bianglala',   short: 'RATU',  body: '#d6339e', canopy: '#5ee1ff', helmet: '#ffffff' },
  { name: 'Nona Durian',      short: 'DURI',  body: '#3fae2a', canopy: '#f7e463', helmet: '#fffbe0' },
  { name: 'Kapten Kerupuk',   short: 'KRPK',  body: '#2470e0', canopy: '#ffffff', helmet: '#ffd23f' },
  { name: 'Mbak Es Teh',      short: 'ESTEH', body: '#12b5a5', canopy: '#ff5d8f', helmet: '#eafffb' },
  { name: 'Pak Petasan',      short: 'PTSN',  body: '#7b3fe4', canopy: '#ffb300', helmet: '#ffe6ff' },
  { name: 'Dek Jagung Bakar', short: 'JAGNG', body: '#f2c618', canopy: '#c22f2f', helmet: '#fff6d8' },
];

// Garage: three becak-karts with honest trade-offs. Stars (podium finishes)
// unlock the faster frames; the starter is always available.
export const GARAGE = [
  { id: 'becak-klasik', name: 'Becak Klasik', stars: 0,
    blurb: 'Balanced market workhorse. Forgiving in the gang.',
    speed: 0.62, accel: 0.66, handling: 0.78, colour: '#e63b2e' },
  { id: 'sate-express', name: 'Sate Express', stars: 2,
    blurb: 'Charcoal-hot top speed, lazy launch, wide drifts.',
    speed: 0.88, accel: 0.48, handling: 0.58, colour: '#ff8c1a' },
  { id: 'bianglala-gt', name: 'Bianglala GT', stars: 5,
    blurb: 'Ferris-wheel gearing: snaps off the line, darty steering.',
    speed: 0.74, accel: 0.92, handling: 0.9, colour: '#d6339e' },
];

// Six original pasar-malam items. Every one reads before it hits: icon,
// colour and a one-line tell in the HUD slot.
export const ITEMS = {
  sambal:  { name: 'SAMBAL BOOST',  icon: '🌶', colour: '#ff4b2e', tell: 'Chilli fire — big boost now' },
  durian:  { name: 'DURIAN DROP',   icon: '🦔', colour: '#8fce3a', tell: 'Spiky durian dropped behind you' },
  kerupuk: { name: 'KERUPUK SHIELD',icon: '🛡', colour: '#ffd98a', tell: 'Cracker shield eats one hit' },
  esteh:   { name: 'ES TEH PUDDLE', icon: '🧋', colour: '#ffb84d', tell: 'Sweet-tea slick — rivals crawl' },
  petasan: { name: 'PETASAN HOMING',icon: '🧨', colour: '#ff5d8f', tell: 'Firecracker hunts the kart ahead' },
  kopi:    { name: 'KOPI TUBRUK',   icon: '☕', colour: '#c98a4b', tell: 'Coffee surge — long boost + rain grip' },
};
export const ITEM_KEYS = Object.keys(ITEMS);

// Comeback weighting: the further back you run, the stronger the box.
// Position 1 mostly gets defence; position 8 mostly gets fire.
export const ITEM_TABLE = [
  // pos:   sambal durian kerupuk esteh petasan kopi
  /* 1 */ [ 0.046, 0.322, 0.368, 0.184, 0.000, 0.080 ],
  /* 2 */ [ 0.090, 0.270, 0.270, 0.180, 0.090, 0.100 ],
  /* 3 */ [ 0.159, 0.211, 0.194, 0.158, 0.158, 0.120 ],
  /* 4 */ [ 0.223, 0.155, 0.138, 0.138, 0.206, 0.140 ],
  /* 5 */ [ 0.285, 0.118, 0.101, 0.118, 0.218, 0.160 ],
  /* 6 */ [ 0.344, 0.082, 0.066, 0.098, 0.230, 0.180 ],
  /* 7 */ [ 0.400, 0.048, 0.048, 0.080, 0.224, 0.200 ],
  /* 8 */ [ 0.453, 0.031, 0.031, 0.062, 0.203, 0.220 ],
];

export const GP_POINTS = [10, 8, 6, 5, 4, 3, 2, 1];
export const MODES = [
  { id: 'gp',     name: 'GRAND PRIX',  blurb: '3 tracks back to back · points 10-8-6-5-4-3-2-1' },
  { id: 'single', name: 'SINGLE RACE', blurb: 'One track, 8 becak-karts, 3 laps, items on' },
  { id: 'trial',  name: 'TIME TRIAL',  blurb: 'Solo vs your best-lap ghost · no items' },
];

// Weather per race (seeded): rain cuts grip for everyone, kopi restores it.
export const WEATHERS = [
  { id:'clear', name:'CERAH', grip:1, tell:'Dry night-market tarmac' },
  { id:'rain', name:'HUJAN DERAS', grip:0.55, tell:'Rain! Grip down — drift early, kopi helps' },
  { id:'drizzle', name:'GERIMIS', grip:0.78, tell:'Drizzle — slightly slick corners' },
];
export function weatherFor(seed,trackIndex=0){ const r=((seed*2654435761)>>>0)%10; if(trackIndex===1) return WEATHERS[1]; return r<3?WEATHERS[1]:r<5?WEATHERS[2]:WEATHERS[0]; }
