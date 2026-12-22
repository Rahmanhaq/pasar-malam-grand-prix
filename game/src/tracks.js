// Three pasar-malam circuits. Each is a closed Catmull-Rom centreline sampled
// into arc-length points; every kart's lap, position and off-track state is
// measured against these samples. Each track hides one shortcut ribbon — a
// dirt gang between the tents that cuts a bend at 80% grip.
const SAMPLES = 720;

function catmullRomClosed(points, samples) {
  const n = points.length, out = [];
  for (let i = 0; i < samples; i++) {
    const t = (i / samples) * n, k = Math.floor(t), u = t - k;
    const p0 = points[(k - 1 + n) % n], p1 = points[k % n],
          p2 = points[(k + 1) % n], p3 = points[(k + 2) % n];
    const cr = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * u +
      (2 * a - 5 * b + 4 * c - d) * u * u + (-a + 3 * b - 3 * c + d) * u * u * u);
    out.push({ x: cr(p0[0], p1[0], p2[0], p3[0]), y: cr(p0[1], p1[1], p2[1], p3[1]) });
  }
  return out;
}

const WORLD_SCALE = 1.9; // control points are authored compact; scale to race length
function buildTrack(def) {
  const scaled = def.points.map(([x, y]) => [x * WORLD_SCALE, y * WORLD_SCALE]);
  const pts = catmullRomClosed(scaled, SAMPLES);
  let length = 0;
  for (let i = 0; i < SAMPLES; i++) {
    const a = pts[i], b = pts[(i + 1) % SAMPLES];
    a.seg = Math.hypot(b.x - a.x, b.y - a.y);
    a.s = length; length += a.seg;
    a.angle = Math.atan2(b.y - a.y, b.x - a.x);
  }
  for (let i = 0; i < SAMPLES; i++) {
    const prev = pts[(i - 6 + SAMPLES) % SAMPLES], next = pts[(i + 6) % SAMPLES];
    let d = next.angle - prev.angle;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    pts[i].curve = Math.abs(d); // radians of turn over ~12 samples
  }
  const sc = def.shortcut;
  return { ...def, pts, length, samples: SAMPLES,
    ferris: { x: def.ferris.x * WORLD_SCALE, y: def.ferris.y * WORLD_SCALE, r: def.ferris.r * 1.25 },
    shortcutA: pts[Math.floor(sc[0] * SAMPLES)],
    shortcutB: pts[Math.floor(sc[1] * SAMPLES)] };
}

export const TRACKS = [
  buildTrack({
    id: 'pasar-malam-loop', name: 'Pasar Malam Loop', width: 124,
    blurb: 'Ferris wheel + sate smoke, gang shortcut NE.',
    sky: '#1b1035', ground: '#2a1a4a', groundAlt: '#241544',
    edgeA: '#ff2e88', edgeB: '#ffd23f', asphalt: '#3a3350',
    points: [[420,1250],[360,760],[520,430],[950,330],[1400,420],[1780,300],
             [2080,560],[2020,980],[1680,1180],[1250,1060],[880,1280]],
    shortcut: [0.40, 0.547], // gang cuts the north-east sweep
    ferris: { x: 1180, y: 760, r: 210 },
  }),
  buildTrack({
    id: 'bianglala-heights', name: 'Bianglala Heights', width: 116,
    blurb: 'Hairpin under the wheel, fast ridge run.',
    sky: '#0d1b3e', ground: '#1c2a52', groundAlt: '#16223f',
    edgeA: '#22d3ee', edgeB: '#ff2e88', asphalt: '#333d5c',
    points: [[500,1300],[420,820],[760,560],[620,300],[1050,240],[1420,430],
             [1850,330],[2120,700],[1800,1020],[1960,1330],[1400,1420],[950,1200]],
    shortcut: [0.183, 0.325], // cuts the hairpin loop
    ferris: { x: 1250, y: 850, r: 240 },
  }),
  buildTrack({
    id: 'gang-sempit-sprint', name: 'Gang Sempit Sprint', width: 100,
    blurb: 'Narrow tent alleys. Brave shortcut SE.',
    sky: '#2b0f2e', ground: '#3d1738', groundAlt: '#33122e',
    edgeA: '#ffd23f', edgeB: '#3fae2a', asphalt: '#453550',
    points: [[460,1180],[700,760],[480,430],[900,300],[1250,560],[1620,330],
             [2050,520],[1900,920],[2150,1250],[1600,1400],[1150,1150],[760,1400]],
    shortcut: [0.60, 0.714], // cuts the south-east hairpin
    ferris: { x: 1240, y: 820, r: 180 },
  }),
];

export function pointAt(track, s) {
  const L = track.length;
  s = ((s % L) + L) % L;
  let lo = 0, hi = track.samples - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (track.pts[mid].s <= s) lo = mid; else hi = mid - 1; }
  const a = track.pts[lo], b = track.pts[(lo + 1) % track.samples];
  const u = a.seg > 0 ? (s - a.s) / a.seg : 0;
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, angle: a.angle, index: lo, curve: a.curve };
}

// Nearest centreline sample near a hint index (karts move continuously, so a
// local window is exact and cheap). Returns arc position + lateral distance.
export function nearestOnTrack(track, x, y, hint = 0) {
  const n = track.samples;
  let best = hint, bestD = Infinity;
  for (let k = -70; k <= 90; k++) {
    const i = ((hint + k) % n + n) % n, p = track.pts[i];
    const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  const p = track.pts[best];
  const nx = -Math.sin(p.angle), ny = Math.cos(p.angle);
  const lateral = (x - p.x) * nx + (y - p.y) * ny;
  const along = (x - p.x) * Math.cos(p.angle) + (y - p.y) * Math.sin(p.angle);
  return { index: best, s: p.s + along, lateral, dist: Math.sqrt(bestD), angle: p.angle, curve: p.curve };
}

function distToSegment(x, y, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - (a.x + dx * t), y - (a.y + dy * t));
}

// Surface under a kart: 'road' full grip, 'shortcut' dirt gang, 'grass'
// (tent ground) heavily slowed. This is what makes shortcuts a real choice.
export function surfaceAt(track, x, y, near) {
  if (Math.abs(near.lateral) <= track.width / 2) return 'road';
  if (distToSegment(x, y, track.shortcutA, track.shortcutB) <= 40) return 'shortcut';
  return 'grass';
}

export function shortcutLength(track) {
  return Math.hypot(track.shortcutB.x - track.shortcutA.x, track.shortcutB.y - track.shortcutA.y);
}
export function shortcutSaving(track) {
  const a = track.shortcutA.s, b = track.shortcutB.s;
  const road = ((b - a) % track.length + track.length) % track.length;
  return road - shortcutLength(track);
}
