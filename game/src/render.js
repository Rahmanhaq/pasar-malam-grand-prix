// Canvas rendering: night-market world (ferris wheel, tents, string lights),
// neon-edged asphalt, becak-karts with canopies, item boxes that read before
// they hit, HUD (lap / position / item / minimap / speed), title, podium.
import { W, H, LAPS, RACERS, GARAGE, MODES, ITEMS } from './config.js';
import { pointAt } from './tracks.js';
import { formatTime, ghostPose } from './race.js';
import { BADGES } from './badges.js';

const FONT = '"Arial Black", Arial, sans-serif';
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function text(ctx, str, x, y, size, colour, align = 'left', font = FONT) {
  ctx.font = `${size}px ${font}`; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = colour; ctx.fillText(str, x, y);
}
function outlined(ctx, str, x, y, size, colour, align = 'center') {
  ctx.font = `${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.lineWidth = size / 6; ctx.strokeStyle = 'rgba(10,4,24,0.9)';
  ctx.strokeText(str, x, y); ctx.fillStyle = colour; ctx.fillText(str, x, y);
}

// Deterministic market dressing: stalls, tents, lamps offset from centreline.
function dressing(track) {
  if (track._dressing) return track._dressing;
  const items = [];
  let seed = track.id.length * 7919;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const stallColours = ['#ff5d8f','#ffd23f','#22d3ee','#3fae2a','#ff8c1a','#d6339e','#12b5a5'];
  for (let i = 0; i < track.samples; i += 17) {
    const p = track.pts[i];
    for (const side of [-1, 1]) {
      if (rnd() < 0.16) continue;
      const off = side * (track.width / 2 + 56 + rnd() * 120);
      const x = p.x - Math.sin(p.angle) * off, y = p.y + Math.cos(p.angle) * off;
      items.push({ kind: rnd() < 0.72 ? 'stall' : 'tree', x, y,
        angle: p.angle + (rnd() - 0.5) * 0.7, colour: stallColours[Math.floor(rnd() * stallColours.length)],
        scale: 0.85 + rnd() * 0.5 });
    }
  }
  track._dressing = items;
  return items;
}

function drawGround(ctx, track, cam) {
  ctx.fillStyle = track.ground; ctx.fillRect(cam.x - W, cam.y - H, W * 3, H * 3);
  // Checker mown stripes for speed sensation.
  ctx.fillStyle = track.groundAlt;
  const step = 180;
  for (let gx = Math.floor((cam.x - W) / step); gx < (cam.x + W) / step; gx++)
    for (let gy = Math.floor((cam.y - H) / step); gy < (cam.y + H) / step; gy++)
      if ((gx + gy) % 2 === 0) ctx.fillRect(gx * step, gy * step, step, step);
  // Confetti / fallen petals so the market ground never reads empty.
  const dots = ['rgba(255,210,63,0.5)', 'rgba(255,93,143,0.5)', 'rgba(34,211,238,0.45)'];
  for (let gx = Math.floor((cam.x - W) / 90); gx < (cam.x + W) / 90; gx++)
    for (let gy = Math.floor((cam.y - H) / 90); gy < (cam.y + H) / 90; gy++) {
      const h = Math.abs(Math.sin(gx * 127.1 + gy * 311.7) * 43758.5) % 1;
      ctx.fillStyle = dots[Math.floor(h * 3)];
      ctx.beginPath(); ctx.arc(gx * 90 + h * 70, gy * 90 + ((h * 7) % 1) * 70, 3.2, 0, 6.29); ctx.fill();
    }
}

function trackPath(ctx, track) {
  ctx.beginPath();
  track.pts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
  ctx.closePath();
}

function drawTrack(ctx, track, time) {
  // Shortcut dirt gang first (under the asphalt joins).
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#8a6a3b'; ctx.lineWidth = 84;
  ctx.beginPath(); ctx.moveTo(track.shortcutA.x, track.shortcutA.y);
  ctx.lineTo(track.shortcutB.x, track.shortcutB.y); ctx.stroke();
  ctx.strokeStyle = '#a8844c'; ctx.lineWidth = 66; ctx.setLineDash([26, 20]);
  ctx.beginPath(); ctx.moveTo(track.shortcutA.x, track.shortcutA.y);
  ctx.lineTo(track.shortcutB.x, track.shortcutB.y); ctx.stroke(); ctx.setLineDash([]);
  const mid = { x: (track.shortcutA.x + track.shortcutB.x) / 2, y: (track.shortcutA.y + track.shortcutB.y) / 2 };
  text(ctx, 'GANG →', mid.x, mid.y, 30, '#ffe9b0', 'center');

  // Neon edges, then asphalt, then centre dashes.
  trackPath(ctx, track); ctx.strokeStyle = track.edgeA; ctx.lineWidth = track.width + 22; ctx.stroke();
  trackPath(ctx, track); ctx.strokeStyle = track.edgeB; ctx.lineWidth = track.width + 10;
  ctx.setLineDash([34, 34]); ctx.lineDashOffset = -time * 60; ctx.stroke(); ctx.setLineDash([]);
  trackPath(ctx, track); ctx.strokeStyle = track.asphalt; ctx.lineWidth = track.width; ctx.stroke();
  trackPath(ctx, track); ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 5;
  ctx.setLineDash([30, 42]); ctx.stroke(); ctx.setLineDash([]);

  // String-light bulbs along both edges.
  const bulbColours = ['#ffd23f', '#ff5d8f', '#22d3ee', '#7CFC00'];
  for (let i = 0; i < track.samples; i += 9) {
    const p = track.pts[i];
    for (const side of [-1, 1]) {
      const off = side * (track.width / 2 + 16);
      const x = p.x - Math.sin(p.angle) * off, y = p.y + Math.cos(p.angle) * off;
      ctx.fillStyle = bulbColours[(i / 9 + (side > 0 ? 2 : 0)) % 4];
      ctx.beginPath(); ctx.arc(x, y, 5.5, 0, 6.29); ctx.fill();
    }
  }
  drawFinish(ctx, track);
}

function drawFinish(ctx, track) {
  const p = pointAt(track, 0);
  const nx = -Math.sin(p.angle), ny = Math.cos(p.angle);
  // Checkered line.
  const cols = 8, rows = 2, cw = track.width / cols;
  for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
    const off = -track.width / 2 + c * cw;
    const x = p.x + nx * off + Math.cos(p.angle) * (r * 16 - 8);
    const y = p.y + ny * off + Math.sin(p.angle) * (r * 16 - 8);
    ctx.save(); ctx.translate(x, y); ctx.rotate(p.angle);
    ctx.fillStyle = (c + r) % 2 ? '#111' : '#fff';
    ctx.fillRect(-8, 0, 16, cw); ctx.restore();
  }
  // FINISH banner band across the road, text readable from the grid.
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle + Math.PI / 2);
  ctx.fillStyle = '#e63b2e'; rr(ctx, -track.width / 2 - 26, -64, track.width + 52, 44, 10); ctx.fill();
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 4; ctx.stroke();
  text(ctx, '🏁 FINISH 🏁', 0, -41, 30, '#ffffff', 'center');
  ctx.restore();
  // Posts.
  for (const side of [-1, 1]) {
    const x = p.x + nx * side * (track.width / 2 + 30), y = p.y + ny * side * (track.width / 2 + 30);
    ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(x, y, 13, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#e63b2e'; ctx.beginPath(); ctx.arc(x, y, 7, 0, 6.29); ctx.fill();
  }
}

function drawFerris(ctx, track, time) {
  const f = track.ferris;
  ctx.save(); ctx.translate(f.x, f.y);
  ctx.strokeStyle = 'rgba(255,210,63,0.85)'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(0, 0, f.r, 0, 6.29); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,93,143,0.7)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(0, 0, f.r * 0.72, 0, 6.29); ctx.stroke();
  const cabins = ['#ff5d8f','#22d3ee','#ffd23f','#3fae2a','#ff8c1a','#d6339e'];
  for (let i = 0; i < 12; i++) {
    const a = time * 0.14 + i * Math.PI / 6;
    const x = Math.cos(a) * f.r, y = Math.sin(a) * f.r;
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(x, y); ctx.stroke();
    ctx.fillStyle = cabins[i % cabins.length];
    rr(ctx, x - 17, y - 13, 34, 26, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; rr(ctx, x - 10, y - 7, 20, 10, 4); ctx.fill();
  }
  ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(0, 0, 20, 0, 6.29); ctx.fill();
  text(ctx, '🎡', 0, 1, 26, '#7a2d12', 'center');
  ctx.restore();
}

function drawStall(ctx, d) {
  ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.angle); ctx.scale(d.scale, d.scale);
  if (d.kind === 'tree') {
    ctx.fillStyle = '#14532d'; ctx.beginPath(); ctx.arc(0, 0, 34, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#1e7a3c'; ctx.beginPath(); ctx.arc(-10, -8, 24, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffd23f';
    for (const [x, y] of [[-14, 6], [10, -14], [16, 12], [-4, -20]]) {
      ctx.beginPath(); ctx.arc(x, y, 4, 0, 6.29); ctx.fill();
    }
  } else {
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; rr(ctx, -46, -26, 96, 62, 8); ctx.fill();
    ctx.fillStyle = '#5b3a1e'; rr(ctx, -48, -30, 96, 60, 8); ctx.fill();
    // Striped awning.
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#ffffff' : d.colour;
      ctx.fillRect(-48 + i * 16, -30, 16, 34);
    }
    ctx.fillStyle = '#ffe9b0'; rr(ctx, -40, 8, 80, 16, 4); ctx.fill();
    ctx.fillStyle = d.colour;
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(-30 + i * 15, 16, 5, 0, 6.29); ctx.fill(); }
  }
  ctx.restore();
}

export function drawKart(ctx, kart, time, opts = {}) {
  const r = RACERS[kart.id];
  ctx.save(); ctx.translate(kart.x, kart.y);
  if (opts.ghost) ctx.globalAlpha = 0.45;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(3, 6, 32, 20, kart.angle, 0, 6.29); ctx.fill();
  ctx.rotate(kart.angle);
  // Boost flame (orange sambal, blue drift-turbo).
  if (kart.boostT > 0) {
    const flick = 26 + Math.sin(time * 40 + kart.id) * 9;
    ctx.fillStyle = kart.turboFlame ? '#38bdf8' : '#ff7a1a';
    ctx.beginPath(); ctx.moveTo(-26, -9); ctx.lineTo(-26 - flick, 0); ctx.lineTo(-26, 9);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe066';
    ctx.beginPath(); ctx.moveTo(-26, -5); ctx.lineTo(-26 - flick * 0.55, 0); ctx.lineTo(-26, 5);
    ctx.closePath(); ctx.fill();
  }
  // Wheels.
  ctx.fillStyle = '#14141c';
  for (const [x, y] of [[17, -19], [17, 19], [-17, -19], [-17, 19]]) rr(ctx, x - 8, y - 5, 16, 10, 4), ctx.fill();
  // Body + nose.
  ctx.fillStyle = r.body; rr(ctx, -28, -17, 56, 34, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)'; rr(ctx, 12, -11, 15, 22, 6); ctx.fill();
  text(ctx, String(kart.position || kart.id + 1), 19, 1, 15, '#1b1035', 'center');
  // Becak canopy with stripes over the driver.
  ctx.fillStyle = r.canopy;
  ctx.beginPath(); ctx.ellipse(-10, 0, 15, 17, 0, 0, 6.29); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.ellipse(-10, 0, 15, 17, 0, 0, 6.29); ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = -2; i <= 2; i++) ctx.fillRect(-10 + i * 8 - 2, -18, 4, 36);
  ctx.restore();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(-10, 0, 15, 17, 0, 0, 6.29); ctx.stroke();
  // Helmet + klakson lamps.
  ctx.fillStyle = r.helmet; ctx.beginPath(); ctx.arc(-7, 0, 9.5, 0, 6.29); ctx.fill();
  ctx.fillStyle = r.body; ctx.beginPath(); ctx.arc(-7, 0, 9.5, -0.7, 0.7); ctx.fill();
  ctx.fillStyle = '#fff7ae';
  ctx.beginPath(); ctx.arc(27, -10, 4.5, 0, 6.29); ctx.arc(27, 10, 4.5, 0, 6.29); ctx.fill();
  ctx.restore();
  // Shield bubble + spin stars + name plate (screen-aligned).
  if (kart.shield) {
    ctx.strokeStyle = 'rgba(255,217,138,0.95)'; ctx.lineWidth = 4;
    ctx.fillStyle = 'rgba(255,217,138,0.18)';
    ctx.beginPath(); ctx.arc(kart.x, kart.y, 40, 0, 6.29); ctx.fill(); ctx.stroke();
  }
  if (kart.spinT > 0) {
    for (let i = 0; i < 3; i++) {
      const a = time * 9 + i * 2.1;
      text(ctx, '✦', kart.x + Math.cos(a) * 30, kart.y - 34 + Math.sin(a) * 7, 22, '#ffd23f', 'center');
    }
  }
  if (!opts.noName) {
    ctx.font = `bold 15px Arial`; const w = ctx.measureText(r.short).width + 16;
    ctx.fillStyle = kart.id === 0 ? 'rgba(230,59,46,0.92)' : 'rgba(15,8,32,0.78)';
    rr(ctx, kart.x - w / 2, kart.y - 58, w, 21, 10); ctx.fill();
    text(ctx, r.short, kart.x, kart.y - 47, 14, '#ffffff', 'center', 'Arial');
  }
}

function drawItemBox(ctx, box, time) {
  if (!box.active) return;
  const bob = Math.sin(time * 3 + box.phase) * 5;
  const squash = Math.abs(Math.cos(time * 2.2 + box.phase));
  ctx.save(); ctx.translate(box.x, box.y + bob); ctx.scale(0.45 + squash * 0.55, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(0, 24 - bob, 20, 7, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#ff2e88'; rr(ctx, -21, -21, 42, 42, 8); ctx.fill();
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#ffd23f'; ctx.fillRect(-5, -21, 10, 42); ctx.fillRect(-21, -5, 42, 10);
  text(ctx, '?', 0, 1, 30, '#ffffff', 'center');
  ctx.restore();
}

function drawHazards(ctx, race, time) {
  for (const hz of race.hazards) {
    if (hz.kind === 'durian') {
      ctx.save(); ctx.translate(hz.x, hz.y);
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(2, 8, 20, 8, 0, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#6d9c2a'; ctx.beginPath(); ctx.arc(0, 0, 19, 0, 6.29); ctx.fill();
      ctx.strokeStyle = '#4a6d1a'; ctx.lineWidth = 3;
      for (let i = 0; i < 10; i++) {
        const a = i * 0.63 + hz.age * 0.2;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * 12, Math.sin(a) * 12);
        ctx.lineTo(Math.cos(a) * 25, Math.sin(a) * 25); ctx.stroke();
      }
      ctx.fillStyle = '#8fce3a'; ctx.beginPath(); ctx.arc(-5, -6, 8, 0, 6.29); ctx.fill();
      ctx.restore();
    } else {
      ctx.fillStyle = 'rgba(255,150,40,0.55)';
      ctx.beginPath(); ctx.ellipse(hz.x, hz.y, 46, 34, hz.age * 0.1, 0, 6.29); ctx.fill();
      ctx.fillStyle = 'rgba(255,210,120,0.8)';
      ctx.beginPath(); ctx.ellipse(hz.x - 8, hz.y - 6, 24, 15, 0, 0, 6.29); ctx.fill();
      text(ctx, '🧋', hz.x, hz.y, 24, '#fff', 'center');
    }
  }
  for (const p of race.projectiles) {
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
    ctx.fillStyle = '#e63b2e'; rr(ctx, -16, -8, 32, 16, 6); ctx.fill();
    ctx.fillStyle = '#ffd23f'; ctx.fillRect(6, -8, 6, 16);
    ctx.fillStyle = '#ff7a1a';
    ctx.beginPath(); ctx.moveTo(-16, -6); ctx.lineTo(-16 - 18 - Math.sin(time * 50) * 6, 0);
    ctx.lineTo(-16, 6); ctx.closePath(); ctx.fill();
    ctx.restore();
    text(ctx, '🧨', p.x, p.y - 24, 20, '#fff', 'center');
  }
}

function drawMinimap(ctx, race, x, y, w, h) {
  const pts = race.track.pts;
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const p of pts) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); }
  const sc = Math.min(w / (maxX - minX), h / (maxY - minY));
  const px = (p) => x + (p.x - minX) * sc + (w - (maxX - minX) * sc) / 2;
  const py = (p) => y + (p.y - minY) * sc + (h - (maxY - minY) * sc) / 2;
  ctx.fillStyle = 'rgba(12,6,28,0.72)'; rr(ctx, x - 8, y - 8, w + 16, h + 16, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); pts.forEach((p, i) => i === 0 ? ctx.moveTo(px(p), py(p)) : ctx.lineTo(px(p), py(p)));
  ctx.closePath(); ctx.strokeStyle = '#e8e4ff'; ctx.lineWidth = 5; ctx.stroke();
  ctx.strokeStyle = '#a8844c'; ctx.lineWidth = 3; ctx.setLineDash([4, 4]);
  ctx.beginPath(); ctx.moveTo(px(race.track.shortcutA), py(race.track.shortcutA));
  ctx.lineTo(px(race.track.shortcutB), py(race.track.shortcutB)); ctx.stroke(); ctx.setLineDash([]);
  for (const k of race.karts) {
    ctx.fillStyle = RACERS[k.id].body;
    ctx.beginPath(); ctx.arc(px(k), py(k), k.id === 0 ? 7 : 5, 0, 6.29); ctx.fill();
    if (k.id === 0) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke(); }
  }
}

function drawHud(ctx, race, time) {
  const p = race.karts[0];
  // Lap counter (top-left, huge — a required readable element).
  ctx.fillStyle = 'rgba(12,6,28,0.78)'; rr(ctx, 18, 16, 252, 104, 16); ctx.fill();
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, `LAP ${Math.min(p.lap, LAPS)}/${LAPS}`, 36, 50, 44, '#ffd23f');
  text(ctx, `⏱ ${formatTime(race.time)}   BEST ${formatTime(p.bestLap)}`, 36, 94, 19, '#ffffff', 'left', 'Arial');
  if (race.weather && race.weather.id !== 'clear') { ctx.fillStyle='rgba(10,30,60,0.85)'; rr(ctx,18,128,252,40,12); ctx.fill(); ctx.strokeStyle='#38bdf8'; ctx.lineWidth=2.5; ctx.stroke(); text(ctx, `🌧 ${race.weather.name} · grip ${Math.round(race.weather.grip*100)}%`, 36, 154, 19, '#bfe9ff', 'left', 'Arial'); }
  // Position (top-right) + live standings.
  ctx.fillStyle = 'rgba(12,6,28,0.78)'; rr(ctx, W - 270, 16, 252, 104, 16); ctx.fill();
  ctx.strokeStyle = '#ff2e88'; ctx.stroke();
  const suffix = ['st','nd','rd'][p.position - 1] || 'th';
  text(ctx, race.mode === 'trial' ? 'TIME TRIAL' : `${p.position}${suffix} / 8`, W - 252, 50, race.mode === 'trial' ? 32 : 46, '#ffffff');
  text(ctx, race.track.name.toUpperCase(), W - 252, 94, 17, '#ffd23f', 'left', 'Arial');
  if (race.mode !== 'trial') {
    const sorted = [...race.karts].sort((a, b) => a.position - b.position);
    ctx.fillStyle = 'rgba(12,6,28,0.66)'; rr(ctx, W - 196, 130, 178, 8 * 27 + 14, 12); ctx.fill();
    sorted.forEach((k, i) => {
      const y = 152 + i * 27;
      ctx.fillStyle = RACERS[k.id].body; ctx.beginPath(); ctx.arc(W - 172, y, 8, 0, 6.29); ctx.fill();
      text(ctx, `${i + 1}. ${RACERS[k.id].short}`, W - 156, y, 16, k.id === 0 ? '#ffd23f' : '#e8e4ff', 'left', 'Arial');
      if (k.shield) text(ctx, '🛡', W - 42, y, 15, '#fff', 'center', 'Arial');
      if (k.item) text(ctx, ITEMS[k.item].icon, W - 66, y, 15, '#fff', 'center', 'Arial');
    });
  }
  // Item slot (bottom-left, big icon + name + tell).
  const flash = race.playerItemFlash > 0 ? 1 + race.playerItemFlash * 0.25 : 1;
  ctx.save(); ctx.translate(18 + 105, H - 18 - 62); ctx.scale(flash, flash); ctx.translate(-105, -62);
  ctx.fillStyle = 'rgba(12,6,28,0.82)'; rr(ctx, 0, 0, 248, 124, 16); ctx.fill();
  ctx.strokeStyle = p.item ? ITEMS[p.item].colour : 'rgba(255,255,255,0.3)'; ctx.lineWidth = 4; ctx.stroke();
  if (p.item) {
    text(ctx, ITEMS[p.item].icon, 52, 52, 58, '#fff', 'center', 'Arial');
    text(ctx, ITEMS[p.item].name, 96, 38, 16.5, ITEMS[p.item].colour);
    text(ctx, '[SPACE] use', 96, 66, 16, '#ffffff', 'left', 'Arial');
    text(ctx, ITEMS[p.item].tell, 16, 104, 14.5, '#e8e4ff', 'left', 'Arial');
  } else {
    text(ctx, '?', 52, 52, 52, 'rgba(255,255,255,0.4)', 'center');
    text(ctx, race.mode === 'trial' ? 'NO ITEMS' : 'ITEM BOX →', 96, 44, 19, '#e8e4ff');
    text(ctx, p.shield ? '🛡 shield up' : 'drive through a gift box', 16, 104, 14.5, '#e8e4ff', 'left', 'Arial');
  }
  ctx.restore();
  // Speedometer (bottom-right).
  const kmh = Math.round(Math.hypot(p.vx, p.vy) * 0.36);
  ctx.fillStyle = 'rgba(12,6,28,0.78)'; rr(ctx, W - 218, H - 122, 200, 104, 16); ctx.fill();
  ctx.strokeStyle = p.boostT > 0 ? '#38bdf8' : 'rgba(255,255,255,0.3)'; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, String(kmh), W - 128, H - 84, 52, p.boostT > 0 ? '#38bdf8' : '#ffffff', 'center');
  text(ctx, 'km/h', W - 128, H - 40, 17, '#ffd23f', 'center', 'Arial');
  if (p.drifting) {
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; rr(ctx, W - 200, H - 140, 164, 12, 6); ctx.fill();
    ctx.fillStyle = p.driftCharge >= 0.55 ? '#38bdf8' : '#ffd23f';
    rr(ctx, W - 200, H - 140, 164 * Math.min(1, p.driftCharge / 0.55), 12, 6); ctx.fill();
    text(ctx, p.driftCharge >= 0.55 ? 'RELEASE = TURBO!' : 'DRIFT…', W - 118, H - 156, 16, '#38bdf8', 'center');
  }
  drawMinimap(ctx, race, W / 2 - 95, 22, 190, 128);
  // Countdown / messages.
  if (race.phase === 'countdown') {
    const n = Math.ceil(race.countdown);
    outlined(ctx, n > 0 ? String(n) : 'GO!', W / 2, H / 2 - 40, 150, '#ffd23f');
    outlined(ctx, race.track.name.toUpperCase(), W / 2, H / 2 + 52, 40, '#ffffff');
    outlined(ctx, race.mode === 'trial' ? 'Beat your ghost!' : '8 becak-karts · 3 laps · items on', W / 2, H / 2 + 100, 26, '#ff9ecb');
  } else if (race.messageT > 0 && race.message) {
    outlined(ctx, race.message, W / 2, 196, 64, race.message === 'GO!' ? '#3fae2a' : '#ffd23f');
  }
  if (p.surface === 'grass' && race.phase === 'racing') {
    outlined(ctx, 'OFF TRACK!', W / 2, H - 70, 30, '#ff8c1a');
  } else if (p.surface === 'shortcut' && race.phase === 'racing') {
    outlined(ctx, 'GANG SHORTCUT!', W / 2, H - 70, 30, '#ffd23f');
  }
}

export function drawRace(ctx, race, time, view = null) {
  const p = race.karts[0];
  const cam = view || { x: p.x + Math.cos(p.angle) * 90, y: p.y + Math.sin(p.angle) * 90, zoom: 1.02 };
  ctx.fillStyle = race.track.sky; ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.scale(cam.zoom, cam.zoom); ctx.translate(-cam.x, -cam.y);
  drawGround(ctx, race.track, cam);
  drawFerris(ctx, race.track, time);
  for (const d of dressing(race.track)) {
    if (Math.abs(d.x - cam.x) < W && Math.abs(d.y - cam.y) < H) drawStall(ctx, d);
  }
  drawTrack(ctx, race.track, time);
  for (const box of race.boxes) drawItemBox(ctx, box, time);
  drawHazards(ctx, race, time);
  const ghost = ghostPose(race);
  if (ghost) drawKart(ctx, { ...p, x: ghost.x, y: ghost.y, angle: ghost.angle, boostT: 0, shield: false, spinT: 0 }, time, { ghost: true, noName: true });
  const order = [...race.karts].sort((a, b) => a.y - b.y);
  for (const k of order) drawKart(ctx, k, time);
  ctx.restore();
  // Vignette.
  const grad = ctx.createRadialGradient(W/2, H/2, H/2.1, W/2, H/2, H);
  grad.addColorStop(0, 'rgba(0,0,0,0)'); grad.addColorStop(1, 'rgba(5,2,16,0.42)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  if (race.weather && race.weather.id !== 'clear') { ctx.strokeStyle='rgba(150,210,255,0.5)'; ctx.lineWidth=2; ctx.beginPath(); const n=race.weather.id==='rain'?150:70; for(let i=0;i<n;i++){ const x=((i*173+time*420)%(W+80))-40, y=((i*311+time*900)%(H+60))-30; ctx.moveTo(x,y); ctx.lineTo(x-7,y+22);} ctx.stroke(); }
  drawHud(ctx, race, time);
}

// ---- Title / menu -------------------------------------------------------
function miniTrack(ctx, track, x, y, w, h) {
  const pts = track.pts;
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const p of pts) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); }
  const sc = Math.min(w / (maxX - minX), h / (maxY - minY));
  const px = (p) => x + (p.x - minX) * sc + (w - (maxX - minX) * sc) / 2;
  const py = (p) => y + (p.y - minY) * sc + (h - (maxY - minY) * sc) / 2;
  ctx.beginPath(); pts.forEach((p, i) => i === 0 ? ctx.moveTo(px(p), py(p)) : ctx.lineTo(px(p), py(p)));
  ctx.closePath(); ctx.strokeStyle = track.edgeA; ctx.lineWidth = 11; ctx.stroke();
  ctx.strokeStyle = '#f4f1ff'; ctx.lineWidth = 6; ctx.stroke();
  ctx.strokeStyle = '#a8844c'; ctx.lineWidth = 3; ctx.setLineDash([4, 4]);
  ctx.beginPath(); ctx.moveTo(px(track.shortcutA), py(track.shortcutA));
  ctx.lineTo(px(track.shortcutB), py(track.shortcutB)); ctx.stroke(); ctx.setLineDash([]);
}

export function drawTitle(ctx, menu, profile, time) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#1b1035'); g.addColorStop(0.6, '#2a1450'); g.addColorStop(1, '#3d0f3a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // String lights across the top.
  const cols = ['#ffd23f', '#ff5d8f', '#22d3ee', '#3fae2a'];
  for (let row = 0; row < 2; row++) {
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 32) {
      const y = 18 + row * 34 + Math.sin(x / 180 + row) * 16;
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
    for (let x = 24; x < W; x += 64) {
      const y = 18 + row * 34 + Math.sin(x / 180 + row) * 16;
      ctx.fillStyle = cols[(x / 64 + row) % 4];
      ctx.beginPath(); ctx.arc(x, y + 8, 6, 0, 6.29); ctx.fill();
    }
  }
  outlined(ctx, '★ PASAR MALAM GRAND PRIX ★', W / 2, 104, 56, '#ffd23f');
  outlined(ctx, 'BECAK KART CHAOS — 8 karts · 3 tracks · 6 items · drift turbos · gang shortcuts', W / 2, 150, 23, '#ff9ecb');
  // Track cards.
  menu.tracks.forEach((track, i) => {
    const x = 60 + i * 400, y = 182, w = 368, h = 238;
    const sel = menu.trackIndex === i;
    ctx.fillStyle = sel ? 'rgba(255,210,63,0.16)' : 'rgba(255,255,255,0.06)';
    rr(ctx, x, y, w, h, 18); ctx.fill();
    ctx.strokeStyle = sel ? '#ffd23f' : 'rgba(255,255,255,0.3)'; ctx.lineWidth = sel ? 5 : 2; ctx.stroke();
    miniTrack(ctx, track, x + 24, y + 16, w - 48, 128);
    text(ctx, `${i + 1}. ${track.name}`, x + w / 2, y + 166, 25, sel ? '#ffd23f' : '#ffffff', 'center');
    text(ctx, track.blurb, x + w / 2, y + 198, 15.5, '#e8e4ff', 'center', 'Arial');
    text(ctx, '3 laps · shortcut gang · item boxes', x + w / 2, y + 222, 14, '#9fd8ff', 'center', 'Arial');
  });
  // Mode + garage row.
  const mode = MODES[menu.modeIndex], kart = GARAGE[menu.garageIndex];
  const locked = profile.stars < kart.stars;
  ctx.fillStyle = 'rgba(255,255,255,0.06)'; rr(ctx, 60, 444, 560, 150, 18); ctx.fill();
  ctx.strokeStyle = menu.focus === 'mode' ? '#ff2e88' : 'rgba(255,255,255,0.3)'; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, 'MODE  ◀ ▶', 88, 474, 20, '#ff9ecb');
  text(ctx, mode.name, 88, 512, 36, '#ffffff');
  text(ctx, mode.blurb, 88, 552, 17, '#e8e4ff', 'left', 'Arial');
  ctx.fillStyle = 'rgba(255,255,255,0.06)'; rr(ctx, 660, 444, 560, 150, 18); ctx.fill();
  ctx.strokeStyle = menu.focus === 'garage' ? '#ff2e88' : 'rgba(255,255,255,0.3)'; ctx.stroke();
  text(ctx, `GARAGE  ◀ ▶   ★ ${profile.stars} stars`, 688, 474, 20, '#ff9ecb');
  text(ctx, locked ? `🔒 ${kart.name} — needs ${kart.stars}★` : kart.name, 688, 512, 32, locked ? '#8b87a8' : '#ffffff');
  const bars = [['SPD', kart.speed], ['ACC', kart.accel], ['HND', kart.handling]];
  bars.forEach(([label, v], i) => {
    const x = 688 + i * 176;
    text(ctx, label, x, 552, 15, '#ffd23f', 'left', 'Arial');
    ctx.fillStyle = 'rgba(255,255,255,0.2)'; rr(ctx, x + 44, 545, 104, 13, 6); ctx.fill();
    ctx.fillStyle = kart.colour; rr(ctx, x + 44, 545, 104 * v, 13, 6); ctx.fill();
  });
  // Badges strip + rivals + start.
  const earned = BADGES.filter(b => profile.badges[b.id]).length;
  const badgeNames = BADGES.map(b => (profile.badges[b.id] ? '★' : '☆') + b.name);
  text(ctx, `🏅 BADGES ${earned}/${BADGES.length}:  ` + badgeNames.slice(0, 8).join('  ·  '),
    W / 2, 620, 15.5, '#e8e4ff', 'center', 'Arial');
  text(ctx, badgeNames.slice(8).join('  ·  '), W / 2, 644, 15.5, '#e8e4ff', 'center', 'Arial');
  text(ctx, 'RIVALS: Sate King · Ratu Bianglala · Nona Durian · Kapten Kerupuk · Mbak Es Teh · Pak Petasan · Dek Jagung Bakar',
    W / 2, 668, 16, '#9fd8ff', 'center', 'Arial');
  const pulse = 1 + Math.sin(time * 4) * 0.03;
  ctx.save(); ctx.translate(W / 2, 712); ctx.scale(pulse, pulse);
  ctx.fillStyle = '#e63b2e'; rr(ctx, -230, -34, 460, 68, 34); ctx.fill();
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 4; ctx.stroke();
  text(ctx, '🏁  START RACE  [ENTER]', 0, 1, 32, '#ffffff', 'center');
  ctx.restore();
  text(ctx, 'Drive ↑↓←→ / WASD · Drift SHIFT (release = turbo) · Item SPACE · Pause P · Mute M · ↑↓ switch row, ←→ choose',
    W / 2, 770, 16.5, '#cbbfff', 'center', 'Arial');
}

// ---- Results / podium ---------------------------------------------------
export function drawResults(ctx, race, profile, earnedBadges, time) {
  drawRace(ctx, race, time);
  ctx.fillStyle = 'rgba(10,4,24,0.72)'; ctx.fillRect(0, 0, W, H);
  const p = race.karts[0];
  const title = race.mode === 'trial' ? '⏱ TIME TRIAL DONE'
    : p.position === 1 ? '🏆 YOU WIN THE PASAR MALAM!' :
      p.position <= 3 ? `🎉 PODIUM — ${p.position}${['st','nd','rd'][p.position-1]} PLACE` :
      `FINISHED ${p.position}th — sambal revenge next race`;
  outlined(ctx, title, W / 2, 74, 46, p.position === 1 ? '#ffd23f' : '#ffffff');
  // Podium blocks with the top three karts.
  const sorted = [...race.karts].sort((a, b) => a.position - b.position);
  const spots = [{ i: 1, x: W/2 - 300, h: 92 }, { i: 0, x: W/2 - 95, h: 140 }, { i: 2, x: W/2 + 110, h: 64 }];
  for (const spot of spots) {
    const k = sorted[spot.i];
    if (!k) continue;
    const baseY = 430;
    ctx.fillStyle = ['#ffd23f', '#c0c8d8', '#e08a4c'][spot.i];
    rr(ctx, spot.x, baseY - spot.h, 190, spot.h, 10); ctx.fill();
    text(ctx, String(spot.i + 1), spot.x + 95, baseY - spot.h / 2, 54, '#1b1035', 'center');
    const fake = { ...k, x: spot.x + 95, y: baseY - spot.h - 44, angle: -Math.PI / 2, boostT: 0, spinT: 0 };
    drawKart(ctx, fake, time);
    text(ctx, RACERS[k.id].name, spot.x + 95, baseY + 26, 17, k.id === 0 ? '#ffd23f' : '#ffffff', 'center', 'Arial');
  }
  // Full classification table.
  const tx = W / 2 - 330, ty = 478;
  ctx.fillStyle = 'rgba(12,6,28,0.85)'; rr(ctx, tx, ty, 660, 8 * 27 + 14, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,63,0.6)'; ctx.lineWidth = 2; ctx.stroke();
  (race.results || []).forEach((r, i) => {
    const y = ty + 22 + i * 27;
    ctx.fillStyle = RACERS[r.id].body; ctx.beginPath(); ctx.arc(tx + 34, y, 9, 0, 6.29); ctx.fill();
    text(ctx, `${r.position}. ${r.name}`, tx + 56, y, 18, r.id === 0 ? '#ffd23f' : '#e8e4ff', 'left', 'Arial');
    text(ctx, r.time ? formatTime(r.time) : 'DNF +' , tx + 400, y, 17, '#ffffff', 'left', 'Arial');
    text(ctx, `best ${formatTime(r.bestLap)}`, tx + 486, y, 15, '#9fd8ff', 'left', 'Arial');
    if (race.mode === 'gp') text(ctx, `+${r.points} pts`, tx + 644, y, 16, '#ffd23f', 'right', 'Arial');
  });
  if (race.mode === 'gp' && race.gp) {
    const standings = race.gp.points.map((pts, id) => ({ id, pts })).sort((a, b) => b.pts - a.pts);
    text(ctx, `GRAND PRIX after race ${race.gp.round + 1}/3:  ` +
      standings.map(s => `${RACERS[s.id].short} ${s.pts}`).join(' · '),
      W / 2, ty + 8 * 27 + 36, 17, '#ff9ecb', 'center', 'Arial');
  }
  if (earnedBadges && earnedBadges.length) {
    const names = earnedBadges.map(id => BADGES.find(b => b.id === id)?.name).filter(Boolean);
    outlined(ctx, `🏅 NEW BADGE: ${names.join(' · ')}`, W / 2, 140, 28, '#ffd23f');
  }
  const next = race.mode === 'gp' && race.gp && race.gp.round < 2
    ? '[ENTER] next Grand Prix track   ·   [ESC] menu'
    : '[ENTER] race again   ·   [ESC] menu';
  outlined(ctx, next, W / 2, H - 34, 24, '#ffffff');
}
