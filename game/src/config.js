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

// Five original pasar-malam items. Every one reads before it hits: icon,
// colour and a one-line tell in the HUD slot.
export const ITEMS = {
  sambal:  { name: 'SAMBAL BOOST',  icon: '🌶', colour: '#ff4b2e', tell: 'Chilli fire — big boost now' },
  durian:  { name: 'DURIAN DROP',   icon: '🦔', colour: '#8fce3a', tell: 'Spiky durian dropped behind you' },
  kerupuk: { name: 'KERUPUK SHIELD',icon: '🛡', colour: '#ffd98a', tell: 'Cracker shield eats one hit' },
  esteh:   { name: 'ES TEH PUDDLE', icon: '🧋', colour: '#ffb84d', tell: 'Sweet-tea slick — rivals crawl' },
  petasan: { name: 'PETASAN HOMING',icon: '🧨', colour: '#ff5d8f', tell: 'Firecracker hunts the kart ahead' },
};
export const ITEM_KEYS = Object.keys(ITEMS);

// Comeback weighting: the further back you run, the stronger the box.
// Position 1 mostly gets defence; position 8 mostly gets fire.
export const ITEM_TABLE = [
  // pos:   sambal durian kerupuk esteh petasan
  /* 1 */ [ 0.05,  0.35,  0.40,   0.20, 0.00 ],
  /* 2 */ [ 0.10,  0.30,  0.30,   0.20, 0.10 ],
  /* 3 */ [ 0.18,  0.24,  0.22,   0.18, 0.18 ],
  /* 4 */ [ 0.26,  0.18,  0.16,   0.16, 0.24 ],
  /* 5 */ [ 0.34,  0.14,  0.12,   0.14, 0.26 ],
  /* 6 */ [ 0.42,  0.10,  0.08,   0.12, 0.28 ],
  /* 7 */ [ 0.50,  0.06,  0.06,   0.10, 0.28 ],
  /* 8 */ [ 0.58,  0.04,  0.04,   0.08, 0.26 ],
];

export const GP_POINTS = [10, 8, 6, 5, 4, 3, 2, 1];
export const MODES = [
  { id: 'gp',     name: 'GRAND PRIX',  blurb: '3 tracks back to back · points 10-8-6-5-4-3-2-1' },
  { id: 'single', name: 'SINGLE RACE', blurb: 'One track, 8 becak-karts, 3 laps, items on' },
  { id: 'trial',  name: 'TIME TRIAL',  blurb: 'Solo vs your best-lap ghost · no items' },
];
