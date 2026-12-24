// 03-terrain.js — one hand-authored island, procedurally dressed: biomes,
// curved roads, rivers with bridges, seeded forests and villages, and a
// pre-rendered ground painting the camera glides over. Surface queries here
// feed the tide engine (road? river? sea? steep?) every frame.

import { WORLD, LANDMARKS, LM, ROAD_EDGES, RIVERS } from './01-world-data.js';
import { rng, clamp, lerp, dist } from './02-tide-engine.js';

// Island silhouette: an ellipse whose rim wobbles by angle, so the coast
// has bays and headlands instead of reading as a perfect oval.
const CX = 2600, CY = 1900, RX = 2580, RY = 1840;
export function coastR(x, y) {
  const dx = (x - CX) / RX, dy = (y - CY) / RY;
  const ang = Math.atan2(dy, dx);
  const wob = 1 + 0.055 * Math.sin(ang * 3 + 1.2) + 0.04 * Math.sin(ang * 5 + 4) + 0.025 * Math.sin(ang * 9);
  return Math.hypot(dx, dy) / wob;
}
export const isLand = (x, y) => coastR(x, y) < 1;

// Height: soft gaussian hills. Drives shading, climb speed and glider launches.
const HILLS = [[1250,820,620,1],[4480,1420,520,0.8],[1380,1780,430,0.55],[2780,1120,480,0.6],[650,3040,380,0.45],[3560,1920,420,0.5]];
export function heightAt(x, y) {
  let h = 0;
  for (const [hx, hy, r, a] of HILLS) { const d = dist(x, y, hx, hy) / r; if (d < 2.2) h += a * Math.exp(-d * d * 1.6); }
  return h;
}

const ZONES = [ // [biome, x, y, radius]
  ['salt',4140,830,720],['marsh',4320,2920,760],['marsh',3940,1700,370],
  ['quarry',2780,1120,500],['orchard',2620,2880,580],['festival',2680,1980,480],
  ['harbor',980,2720,470],['pine',1300,850,900],['pine',4480,1420,560],['pine',2020,640,520],
];
export function biomeAt(x, y) {
  const r = coastR(x, y);
  if (r >= 1) return 'sea';
  if (r > 0.945) return 'beach';
  let best = 'meadow', bd = 1e9;
  for (const [b, zx, zy, zr] of ZONES) {
    const d = dist(x, y, zx, zy) / zr;
    if (d < 1 && d < bd) { bd = d; best = b; }
  }
  if (best === 'meadow' && x < 2150 && y < 1500) return 'pine';
  return best;
}
const PALETTE = {
  meadow:['#92d173','#8ac96b','#9bd67c'], pine:['#5fae67','#4f9c5c','#6fbc74'],
  harbor:['#dcc79e','#d6bf95','#e3d0a9'], orchard:['#a5da7c','#9ed475','#ade082'],
  festival:['#9cdb79','#94d471','#a5e083'], quarry:['#c2a37e','#b3946e','#cfb28c'],
  salt:['#f4ecd8','#ece0c4','#faf4e2'], marsh:['#7fc48a','#6db47c','#8fd098'],
  beach:['#f0dda8','#e8d096','#f6e6b8'],
};

// Curved road polylines between landmarks (quadratic beziers, seeded bow).
function curveRoad(a, b, rand) {
  const A = LM[a], B = LM[b], mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2;
  const dx = B.x - A.x, dy = B.y - A.y, len = Math.hypot(dx, dy);
  const bow = (rand() - 0.5) * 0.34 * len;
  const cxp = mx - dy / len * bow, cyp = my + dx / len * bow;
  const pts = [], n = Math.max(8, Math.round(len / 85));
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    pts.push([u*u*A.x + 2*u*t*cxp + t*t*B.x, u*u*A.y + 2*u*t*cyp + t*t*B.y]);
  }
  return pts;
}
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, L2 = dx*dx + dy*dy || 1;
  const t = clamp(((px-ax)*dx + (py-ay)*dy) / L2, 0, 1);
  return Math.hypot(px - (ax + dx*t), py - (ay + dy*t));
}
export function polyDist(pts, x, y) {
  let m = 1e9;
  for (let i = 0; i < pts.length - 1; i++) {
    const d = segDist(x, y, pts[i][0], pts[i][1], pts[i+1][0], pts[i+1][1]);
    if (d < m) m = d;
  }
  return m;
}

export function buildWorld(seed = 1) {
  const rand = rng(seed * 7919 + 13);
  const roads = ROAD_EDGES.map(([a, b]) => ({ a, b, pts: curveRoad(a, b, rand) }));
  const rivers = RIVERS.map(r => ({ name: r.name, pts: r.pts }));
  // Bridges: wherever a road segment crosses a river segment.
  const bridges = [];
  const cross = (p1, p2, p3, p4) => {
    const d = (p2[0]-p1[0])*(p4[1]-p3[1]) - (p2[1]-p1[1])*(p4[0]-p3[0]);
    if (!d) return null;
    const t = ((p3[0]-p1[0])*(p4[1]-p3[1]) - (p3[1]-p1[1])*(p4[0]-p3[0])) / d;
    const u = ((p3[0]-p1[0])*(p2[1]-p1[1]) - (p3[1]-p1[1])*(p2[0]-p1[0])) / d;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [p1[0] + t*(p2[0]-p1[0]), p1[1] + t*(p2[1]-p1[1]), Math.atan2(p2[1]-p1[1], p2[0]-p1[0])] : null;
  };
  for (const road of roads) for (let i = 0; i < road.pts.length - 1; i++)
    for (const river of rivers) for (let j = 0; j < river.pts.length - 1; j++) {
      const hit = cross(road.pts[i], road.pts[i+1], river.pts[j], river.pts[j+1]);
      if (hit && !bridges.some(b => dist(b[0], b[1], hit[0], hit[1]) < 160)) bridges.push(hit);
    }

  const roadDist = (x, y) => Math.min(...roads.map(r => polyDist(r.pts, x, y)));
  const riverDist = (x, y) => Math.min(...rivers.map(r => polyDist(r.pts, x, y)));
  function surfaceAt(x, y) {
    const r = coastR(x, y);
    if (r >= 1.005) return 'sea';
    if (riverDist(x, y) < 52 && r < 1) return 'river';
    if (roadDist(x, y) < 42) return 'road';
    if (r > 0.945) return 'sand';
    const b = biomeAt(x, y);
    if (b === 'salt') return 'sand';
    const slope = Math.abs(heightAt(x + 40, y) - heightAt(x - 40, y)) + Math.abs(heightAt(x, y + 40) - heightAt(x, y - 40));
    if (slope > 0.16) return 'steep';
    return 'land';
  }

  // ---- Dressing: forests, villages, lamps, clutter (all seeded) ----
  const decor = [], houses = [], lamps = [];
  const clear = (x, y, pad = 60) => isLand(x, y) && roadDist(x, y) > pad && riverDist(x, y) > 75 &&
    !LANDMARKS.some(l => dist(x, y, l.x, l.y) < 130);
  let guard = 0;
  while (decor.length < 2400 && guard++ < 30000) {
    const x = rand() * WORLD.w, y = rand() * WORLD.h, b = biomeAt(x, y);
    if (b === 'sea' || b === 'beach' || b === 'harbor' || b === 'festival') continue;
    if (!clear(x, y)) continue;
    const roll = rand();
    if (b === 'pine') decor.push({ kind: roll < 0.82 ? 'pine' : 'rock', x, y, s: 0.8 + rand() * 0.7, v: rand() });
    else if (b === 'marsh') decor.push({ kind: roll < 0.7 ? 'reed' : 'tree', x, y, s: 0.7 + rand() * 0.6, v: rand() });
    else if (b === 'salt') { if (roll < 0.4) decor.push({ kind: 'crystal', x, y, s: 0.6 + rand(), v: rand() }); }
    else if (b === 'quarry') decor.push({ kind: roll < 0.6 ? 'block' : 'rock', x, y, s: 0.7 + rand() * 0.9, v: rand() });
    else if (b === 'orchard') { /* rows planted below */ }
    else decor.push({ kind: roll < 0.62 ? 'tree' : roll < 0.8 ? 'bush' : 'rock', x, y, s: 0.75 + rand() * 0.75, v: rand() });
  }
  // Orchard rows: plum trees on a jittered grid read as "farmed" instantly.
  for (let gx = -4; gx <= 4; gx++) for (let gy = -3; gy <= 3; gy++) {
    const x = 2620 + gx * 118 + (rand() - 0.5) * 26, y = 2880 + gy * 118 + (rand() - 0.5) * 26;
    if (clear(x, y, 46)) decor.push({ kind: 'plum', x, y, s: 0.9 + rand() * 0.35, v: rand() });
  }
  // Houses: a proper town at the harbor, hamlets at other landmarks.
  const ROOFS = ['#c65d4e','#4e7fa8','#e0a458','#7a9e5f','#9e5f8a','#5f8a8a'];
  for (const l of LANDMARKS) {
    const n = l.id === 'harbor' ? 26 : l.id === 'festival' ? 0 : 3 + Math.floor(rand() * 4);
    for (let i = 0; i < n; i++) {
      const ang = rand() * Math.PI * 2, rad = l.id === 'harbor' ? 120 + rand() * 300 : 130 + rand() * 190;
      const x = l.x + Math.cos(ang) * rad, y = l.y + Math.sin(ang) * rad * 0.82;
      if (!isLand(x, y) || riverDist(x, y) < 80) continue;
      houses.push({ x, y, w: 54 + rand() * 34, h: 44 + rand() * 26, roof: ROOFS[Math.floor(rand() * ROOFS.length)],
                    wall: ['#f6ead2','#f2ddc0','#e8f0e2','#f6e2e2'][Math.floor(rand() * 4)], v: rand() });
    }
  }
  // Festival tents + harbor clutter + lamps along town roads.
  for (let i = 0; i < 9; i++) {
    const ang = i / 9 * Math.PI * 2;
    decor.push({ kind: 'tent', x: 2680 + Math.cos(ang) * (210 + rand() * 130), y: 1980 + Math.sin(ang) * (170 + rand() * 110),
                 s: 1, v: rand(), roof: ROOFS[i % ROOFS.length] });
  }
  for (let i = 0; i < 46; i++) {
    const x = 700 + rand() * 620, y = 2450 + rand() * 560;
    if (isLand(x, y) && roadDist(x, y) > 48) decor.push({ kind: rand() < 0.5 ? 'crate' : 'barrel', x, y, s: 0.8 + rand() * 0.5, v: rand() });
  }
  for (const road of roads) for (let i = 1; i < road.pts.length - 1; i += 2) {
    const [x, y] = road.pts[i];
    if (dist(x, y, 980, 2720) < 560 || LANDMARKS.some(l => dist(x, y, l.x, l.y) < 240))
      lamps.push({ x: x + 34, y: y - 10, v: rand() });
  }
  decor.sort((a, b) => a.y - b.y); houses.sort((a, b) => a.y - b.y);
  return { roads, rivers, bridges, decor, houses, lamps, surfaceAt, roadDist, riverDist };
}

// ---- Ground painting (browser only): the island as one big illustration ----
export function paintGround(world, seed = 1) {
  if (typeof document === 'undefined') return null;
  const S = 0.4, c = document.createElement('canvas');
  c.width = WORLD.w * S; c.height = WORLD.h * S;
  const g = c.getContext('2d'); g.scale(S, S);
  const rand = rng(seed * 104729 + 7);
  // Sea with depth rings.
  const sea = g.createRadialGradient(CX, CY, 600, CX, CY, 3400);
  sea.addColorStop(0, '#3d97bd'); sea.addColorStop(0.62, '#2e7fa8'); sea.addColorStop(1, '#1d5a80');
  g.fillStyle = sea; g.fillRect(0, 0, WORLD.w, WORLD.h);
  g.strokeStyle = 'rgba(255,255,255,0.10)'; g.lineWidth = 3;
  for (let i = 0; i < 260; i++) { const x = rand() * WORLD.w, y = rand() * WORLD.h;
    if (coastR(x, y) > 1.02) { g.beginPath(); g.arc(x, y, 14 + rand() * 30, rand() * 3, rand() * 3 + 1.6); g.stroke(); } }
  // Island silhouette first, so jittered biome cells never show sea through gaps.
  const coastPt = ang => {
    const wob = 1 + 0.055 * Math.sin(ang * 3 + 1.2) + 0.04 * Math.sin(ang * 5 + 4) + 0.025 * Math.sin(ang * 9);
    return [CX + Math.cos(ang) * RX * wob, CY + Math.sin(ang) * RY * wob];
  };
  g.fillStyle = '#8fce6e'; g.beginPath();
  for (let i = 0; i <= 140; i++) { const [x, y] = coastPt(i / 140 * Math.PI * 2);
    i ? g.lineTo(x, y) : g.moveTo(x, y); }
  g.closePath(); g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 7; g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 18; g.stroke();
  // Land: biome cells with jittered edges + texture speckles.
  const cell = 34;
  for (let y = 0; y < WORLD.h; y += cell) for (let x = 0; x < WORLD.w; x += cell) {
    const b = biomeAt(x + cell / 2, y + cell / 2);
    if (b === 'sea') continue;
    const pal = PALETTE[b] || PALETTE.meadow;
    g.fillStyle = pal[Math.floor(rand() * pal.length)];
    const j = () => (rand() - 0.5) * 7;
    g.beginPath();
    g.moveTo(x - 4 + j(), y - 4 + j()); g.lineTo(x + cell + 4 + j(), y - 4 + j());
    g.lineTo(x + cell + 4 + j(), y + cell + 4 + j()); g.lineTo(x - 4 + j(), y + cell + 4 + j());
    g.closePath(); g.fill();
  }
  // Hill shading: soft light from the north-west.
  for (const [hx, hy, r] of HILLS) {
    const gr = g.createRadialGradient(hx - r * 0.3, hy - r * 0.3, 40, hx, hy, r * 1.25);
    gr.addColorStop(0, 'rgba(255,250,220,0.20)'); gr.addColorStop(0.7, 'rgba(0,0,0,0)');
    gr.addColorStop(1, 'rgba(30,60,40,0.16)');
    g.fillStyle = gr; g.beginPath(); g.arc(hx, hy, r * 1.25, 0, 7); g.fill();
  }
  // Special ground: salt cracks, quarry terraces, festival rings, plaza.
  g.strokeStyle = 'rgba(180,160,120,0.5)'; g.lineWidth = 2;
  for (let i = 0; i < 90; i++) { const x = 4140 + (rand() - 0.5) * 1100, y = 830 + (rand() - 0.5) * 800;
    if (biomeAt(x, y) === 'salt') { g.beginPath(); g.moveTo(x, y);
      g.lineTo(x + (rand() - 0.5) * 130, y + (rand() - 0.5) * 130); g.stroke(); } }
  for (let r = 90; r < 460; r += 62) { g.strokeStyle = r % 124 ? 'rgba(120,90,60,0.35)' : 'rgba(255,240,210,0.30)';
    g.lineWidth = 16; g.beginPath(); g.arc(2780, 1120, r, 0, 7); g.stroke(); }
  for (let r = 70; r < 400; r += 55) { g.strokeStyle = ['rgba(230,120,110,0.30)','rgba(90,160,220,0.30)','rgba(240,200,90,0.34)'][r % 3];
    g.lineWidth = 13; g.beginPath(); g.arc(2680, 1980, r, 0, 7); g.stroke(); }
  g.fillStyle = '#e3d3ac'; g.beginPath(); g.arc(980, 2720, 150, 0, 7); g.fill();
  g.strokeStyle = 'rgba(150,125,85,0.55)'; g.lineWidth = 3;
  for (let r = 34; r < 150; r += 29) { g.beginPath(); g.arc(980, 2720, r, 0, 7); g.stroke(); }
  // Rivers: sandy banks, then water with a lighter heart-line.
  const strokePts = (pts, w, style) => { g.strokeStyle = style; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); };
  for (const river of world.rivers) {
    strokePts(river.pts, 118, '#e6d29e'); strokePts(river.pts, 96, '#57a8c4');
    strokePts(river.pts, 58, '#6fbcd6'); strokePts(river.pts, 20, 'rgba(220,245,255,0.55)');
  }
  // Roads: pale edge, packed earth, wheel ruts, centre dashes.
  for (const road of world.roads) {
    strokePts(road.pts, 76, '#c9b184'); strokePts(road.pts, 62, '#e8d9b0'); strokePts(road.pts, 44, '#efe0ba');
  }
  g.setLineDash([26, 30]);
  for (const road of world.roads) strokePts(road.pts, 5, 'rgba(160,130,85,0.65)');
  g.setLineDash([]);
  // Bridges over the fords.
  for (const [x, y, ang] of world.bridges) {
    g.save(); g.translate(x, y); g.rotate(ang);
    g.fillStyle = '#a97c50'; g.fillRect(-78, -34, 156, 68);
    g.fillStyle = '#bf8f5e';
    for (let i = -70; i < 78; i += 18) g.fillRect(i, -34, 12, 68);
    g.fillStyle = '#8a6238'; g.fillRect(-78, -40, 156, 9); g.fillRect(-78, 31, 156, 9);
    g.restore();
  }
  // Landmark clearings + speckle texture everywhere.
  for (const l of LANDMARKS) { g.fillStyle = 'rgba(240,226,188,0.85)';
    g.beginPath(); g.arc(l.x, l.y, 86, 0, 7); g.fill(); }
  for (let i = 0; i < 9000; i++) { const x = rand() * WORLD.w, y = rand() * WORLD.h;
    if (!isLand(x, y)) continue;
    g.fillStyle = rand() < 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(40,80,40,0.10)';
    g.beginPath(); g.arc(x, y, 2 + rand() * 5, 0, 7); g.fill(); }
  // Flower drifts in meadows.
  const FC = ['#ff9db0','#ffd166','#c3a6f0','#ffffff','#ff8a6b'];
  for (let i = 0; i < 130; i++) { const x = rand() * WORLD.w, y = rand() * WORLD.h;
    if (biomeAt(x, y) !== 'meadow' && biomeAt(x, y) !== 'festival') continue;
    for (let k = 0; k < 14; k++) { g.fillStyle = FC[Math.floor(rand() * FC.length)];
      g.beginPath(); g.arc(x + (rand() - 0.5) * 120, y + (rand() - 0.5) * 80, 3.4, 0, 7); g.fill(); } }
  return c;
}
