// 02-tide-engine.js — the twist, as a system: a 4-minute tide cycle that trades
// water between roads and rivers, plus the route graph that re-plans around it.
// Pure logic (no DOM) so tests can simulate a full day and a full night.

import { LANDMARKS, LM, ROAD_EDGES, RIVERS } from './01-world-data.js';

// Deterministic RNG (mulberry32): same seed, same island, every screenshot.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);
export const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// ---- The tide clock -------------------------------------------------------
// One cycle = 240s: day 90s (roads dry), dusk 30s (water rising),
// night 90s (roads are canals, riverbeds dry), dawn 30s (water draining).
export const CYCLE = 240;
export const PHASES = [
  { id: 'day',   until: 90,  label: 'Day — roads dry',        icon: '✦' },
  { id: 'dusk',  until: 120, label: 'Dusk — tide rising!',    icon: '◑' },
  { id: 'night', until: 210, label: 'Night — roads are rivers', icon: '🌙' },
  { id: 'dawn',  until: 240, label: 'Dawn — tide draining',   icon: '🌅' },
];
export function tideAt(t) {
  const ct = ((t % CYCLE) + CYCLE) % CYCLE;
  let phase = PHASES[0], prev = 0;
  for (const p of PHASES) { if (ct < p.until) { phase = p; break; } prev = p.until; }
  // flood: 0 = dry roads / wet rivers, 1 = drowned roads / dry riverbeds.
  let flood = 0;
  if (phase.id === 'dusk') flood = smooth((ct - 90) / 30);
  else if (phase.id === 'night') flood = 1;
  else if (phase.id === 'dawn') flood = 1 - smooth((ct - 210) / 30);
  const nextFlip = phase.until - ct;               // seconds until the bell rings
  const warn = nextFlip <= 15 && (phase.id === 'day' || phase.id === 'night');
  return { t: ct, phase: phase.id, label: phase.label, icon: phase.icon, flood, nextFlip, warn };
}

// ---- Wind + tide forecast: planning is a system, not a guess -------------
// Wind rotates slowly all day; tailwinds speed boat & glider, headwinds bite.
export function windAt(t) {
  const angle = (t / CYCLE) * Math.PI * 2 + Math.sin(t * 0.011) * 0.7;
  const strength = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 0.017 + 1.3));
  const dirs = ['E','SE','S','SW','W','NW','N','NE'];
  return { angle, strength, label: dirs[Math.round(((angle % (Math.PI*2)) + Math.PI*2) % (Math.PI*2) / (Math.PI/4)) % 8] };
}
export function windMul(mover, heading, wind) {
  if (mover !== 'boat' && mover !== 'glider') return 1;
  return 1 + Math.cos(heading - wind.angle) * 0.22 * wind.strength;
}
// What the bell does next, and which vehicle the next world wants.
export function tideForecast(tide) {
  const next = { day:'dusk — water rising', dusk:'NIGHT — canals',
                 night:'dawn — water draining', dawn:'DAY — dry roads' }[tide.phase];
  const ride = tide.flood > 0.55 ? '⛵ sail streets'
             : tide.phase === 'dusk' ? '⛵ find a boat'
             : tide.phase === 'dawn' ? '🏎 wheels soon'
             : '🏎 buggy & bike';
  return { next, ride };
}
// Delivery streak: consecutive completions pay a growing shell bonus.
export const streakBonus = streak => Math.min(Math.max(streak - 1, 0), 5) * 3;

// ---- Surface passability: the rule the whole game pivots on ---------------
// surface: 'road' | 'river' | 'sea' | 'land' | 'sand' | 'steep'
// mover:   'foot' | 'bike' | 'buggy' | 'boat' | 'glider'
// Returns a speed multiplier; 0 means "cannot go this way (yet)".
export function passability(surface, mover, flood) {
  if (mover === 'glider') return 1;                       // the sky ignores tides
  const flooded = flood > 0.55, shallow = flood > 0.2;
  switch (surface) {
    case 'sea':   return mover === 'boat' ? 1 : mover === 'foot' ? 0.32 : 0;
    case 'river': // wet by day (ford / sail), dry bed shortcut by night
      if (mover === 'boat') return flooded ? 0.12 : 0.9;
      if (flooded) return mover === 'foot' ? 1.05 : 0.75; // dry riverbed highway
      return mover === 'foot' ? 0.45 : 0.35;              // shallow ford, slow
    case 'road':  // dry by day, canal by night
      if (mover === 'boat') return flooded ? 1 : shallow ? 0.45 : 0.08;
      if (flooded) return mover === 'foot' ? 0.4 : 0.16;  // wading / bogged down
      if (shallow) return 0.7;
      return mover === 'bike' ? 1.15 : 1;
    case 'sand':  return mover === 'boat' ? 0.05 : mover === 'buggy' ? 0.95 : 0.62;
    case 'steep': return mover === 'foot' ? 0.5 : mover === 'bike' ? 0.55 : 0.8;
    default:      return mover === 'boat' ? 0.05 : mover === 'buggy' ? 0.9 : mover === 'bike' ? 0.8 : 0.92;
  }
}

// ---- Route graph -----------------------------------------------------------
// Nodes are landmarks; edges are roads (sailable at night) — plus river links
// between landmarks a river passes near, walkable when the bed dries out.
const RIVER_LINKS = [['pinewatch','windmill'],['windmill','orchard'],['quarry','belltower'],
  ['belltower','ferry'],['observatory','chapel'],['chapel','marsh'],['orchard','ferry']];
export function buildGraph() {
  const adj = new Map(LANDMARKS.map(l => [l.id, []]));
  const add = (a, b, kind) => {
    const w = dist(LM[a].x, LM[a].y, LM[b].x, LM[b].y);
    adj.get(a).push({ to: b, kind, w }); adj.get(b).push({ to: a, kind, w });
  };
  for (const [a, b] of ROAD_EDGES) add(a, b, 'road');
  for (const [a, b] of RIVER_LINKS) add(a, b, 'river');
  return adj;
}
const GRAPH = buildGraph();

// Dijkstra where edge cost depends on mover + flood: the same trip plans a
// different route at noon and at midnight. Returns {path:[ids], cost} or null.
export function findRoute(fromId, toId, mover, flood) {
  if (fromId === toId) return { path: [fromId], cost: 0 };
  const best = new Map([[fromId, 0]]), prev = new Map(), open = [[0, fromId]];
  while (open.length) {
    open.sort((a, b) => a[0] - b[0]);
    const [cost, id] = open.shift();
    if (id === toId) {
      const path = [id]; let cur = id;
      while (prev.has(cur)) { cur = prev.get(cur); path.unshift(cur); }
      return { path, cost };
    }
    if (cost > (best.get(id) ?? Infinity)) continue;
    for (const e of GRAPH.get(id)) {
      const speed = passability(e.kind, mover, flood);
      if (speed <= 0.05) continue;                       // impassable right now
      const nc = cost + e.w / speed;
      if (nc < (best.get(e.to) ?? Infinity)) { best.set(e.to, nc); prev.set(e.to, id); open.push([nc, e.to]); }
    }
  }
  return null;
}
export const nearestLandmark = (x, y) =>
  LANDMARKS.reduce((b, l) => dist(x, y, l.x, l.y) < dist(x, y, b.x, b.y) ? l : b);

// ---- Save shape (localStorage in the browser, plain object in tests) ------
export function freshSave() {
  return { v: 1, shells: 25, bells: [], questsDone: [], codex: [], upgrades: { engine:0, sails:0, wings:0, lantern:0 },
           kits: 1, pos: [1080, 2640], tideT: 20, playtime: 0, ending: null, photos: 0,
           discovered: [], streak: 0, bestStreak: 0 };
}
export function serializeSave(s) { return JSON.stringify(s); }
export function parseSave(text) {
  try {
    const s = JSON.parse(text);
    if (!s || s.v !== 1 || !Array.isArray(s.questsDone)) return null;
    return Object.assign(freshSave(), s);
  } catch { return null; }
}
export { RIVERS };
